import { db, pool } from "@/db";
import {
  assets,
  inventory,
  recommendations,
  riskAssessments,
  tasks,
  telemetryEvents,
  wardOccupancy,
  type WardOccupancyRow,
  type AssetRow,
  type InventoryRow,
  type RecommendationRow,
  type RiskAssessmentRow,
  type TaskRow,
  type TelemetryEventRow,
} from "@/db/schema";
import { desc, eq, asc } from "drizzle-orm";
import {
  HOSPITAL_ZONES,
  evaluateXGBoostEnsemble,
  generateRedistributionRecommendations,
  type HospitalZone,
  type ZonePredictionResult,
} from "./ai-engine";
import {
  CONTROLLED_EXITS,
  demandFromOccupancy,
  isReaderSite,
  isSurge,
  readerFor,
  type AssetLocation,
} from "./readers";

/** Calibrated so derived demand = A:5, B:7, C:5, ED:8 at baseline. */
const BASELINE_OCCUPANCY = [
  { location: "Ward A", bedCapacity: 24, occupiedBeds: 16, pendingAdmissions: 1, expectedDischarges: 2 },
  { location: "Ward B", bedCapacity: 24, occupiedBeds: 18, pendingAdmissions: 2, expectedDischarges: 3 },
  { location: "Ward C", bedCapacity: 24, occupiedBeds: 14, pendingAdmissions: 1, expectedDischarges: 3 },
  { location: "Emergency Department", bedCapacity: 20, occupiedBeds: 17, pendingAdmissions: 3, expectedDischarges: 3 },
];

/** Ward B surge: 9 admissions pending from ED, 20/24 beds, 4 discharges to make room → 15 chairs. */
const WARD_B_SURGE_OCCUPANCY = {
  occupiedBeds: 20,
  pendingAdmissions: 9,
  expectedDischarges: 4,
};

let schemaInitialized = false;

export async function ensureTablesExist(): Promise<void> {
  if (schemaInitialized) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS assets (
      id SERIAL PRIMARY KEY,
      code VARCHAR(64) NOT NULL UNIQUE,
      type VARCHAR(80) NOT NULL,
      location VARCHAR(80) NOT NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'Available',
      rfid_tag VARCHAR(64) NOT NULL,
      battery_pct INTEGER NOT NULL DEFAULT 96,
      last_scan_source VARCHAR(48) NOT NULL DEFAULT 'RFID Gate',
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS inventory (
      id SERIAL PRIMARY KEY,
      sku VARCHAR(64) NOT NULL UNIQUE,
      name VARCHAR(120) NOT NULL,
      category VARCHAR(64) NOT NULL DEFAULT 'PPE',
      quantity INTEGER NOT NULL,
      par_level INTEGER NOT NULL DEFAULT 100,
      hourly_burn_rate REAL NOT NULL DEFAULT 4.5,
      location VARCHAR(80) NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS recommendations (
      id SERIAL PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      description TEXT NOT NULL,
      confidence INTEGER NOT NULL,
      priority VARCHAR(32) NOT NULL DEFAULT 'HIGH',
      source_location VARCHAR(80) NOT NULL,
      target_location VARCHAR(80) NOT NULL,
      asset_type VARCHAR(80) NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      status VARCHAR(32) NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'Created',
      assigned_to VARCHAR(120) NOT NULL DEFAULT 'Unassigned',
      priority VARCHAR(32) NOT NULL DEFAULT 'HIGH',
      source_location VARCHAR(80) NOT NULL DEFAULT 'Ward C',
      target_location VARCHAR(80) NOT NULL DEFAULT 'Ward B',
      asset_type VARCHAR(80) NOT NULL DEFAULT 'Wheelchair',
      quantity INTEGER NOT NULL DEFAULT 4,
      recommendation_id INTEGER,
      verification_method VARCHAR(64) NOT NULL DEFAULT 'Ultra5G RFID Gate',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS risk_assessments (
      id SERIAL PRIMARY KEY,
      location VARCHAR(80) NOT NULL UNIQUE,
      asset_type VARCHAR(80) NOT NULL DEFAULT 'Wheelchair',
      available_count INTEGER NOT NULL DEFAULT 8,
      expected_demand INTEGER NOT NULL DEFAULT 7,
      predicted_shortage INTEGER NOT NULL DEFAULT 0,
      score INTEGER NOT NULL,
      confidence INTEGER NOT NULL DEFAULT 93,
      prediction TEXT NOT NULL,
      surge_active BOOLEAN NOT NULL DEFAULT false,
      mitigated BOOLEAN NOT NULL DEFAULT false,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS ward_occupancy (
      id SERIAL PRIMARY KEY,
      location VARCHAR(80) NOT NULL UNIQUE,
      bed_capacity INTEGER NOT NULL DEFAULT 24,
      occupied_beds INTEGER NOT NULL DEFAULT 18,
      pending_admissions INTEGER NOT NULL DEFAULT 2,
      expected_discharges INTEGER NOT NULL DEFAULT 3,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS telemetry_events (
      id SERIAL PRIMARY KEY,
      channel VARCHAR(48) NOT NULL,
      location VARCHAR(80) NOT NULL,
      asset_code VARCHAR(64) NOT NULL,
      latency_ms REAL NOT NULL DEFAULT 4.6,
      message TEXT NOT NULL,
      severity VARCHAR(24) NOT NULL DEFAULT 'info',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  schemaInitialized = true;
}

function buildBaselineAssets() {
  const rows: {
    code: string;
    type: string;
    location: HospitalZone;
    status: string;
    rfidTag: string;
    batteryPct: number;
    lastScanSource: string;
  }[] = [];

  // Ward A: 6 Available Wheelchairs, 2 In Use Wheelchairs, 2 Emergency Carts, 2 Portable Medical Equipment
  for (let i = 1; i <= 8; i++) {
    rows.push({
      code: `WC-A-${String(i).padStart(3, "0")}`,
      type: "Wheelchair",
      location: "Ward A",
      status: i <= 6 ? "Available" : "In Use",
      rfidTag: `5G-RFID-WA${100 + i}`,
      batteryPct: 92 + (i % 7),
      lastScanSource: "RFID Gate",
    });
  }
  rows.push(
    {
      code: "EC-A-001",
      type: "Emergency Cart",
      location: "Ward A",
      status: "Available",
      rfidTag: "5G-RFID-ECA01",
      batteryPct: 99,
      lastScanSource: "QR Scan",
    },
    {
      code: "EC-A-002",
      type: "Emergency Cart",
      location: "Ward A",
      status: "Available",
      rfidTag: "5G-RFID-ECA02",
      batteryPct: 98,
      lastScanSource: "RFID Gate",
    },
    {
      code: "PME-A-001",
      type: "Portable Medical Equipment",
      location: "Ward A",
      status: "Available",
      rfidTag: "5G-RFID-PMEA1",
      batteryPct: 94,
      lastScanSource: "RFID Gate",
    },
    {
      code: "PME-A-002",
      type: "Portable Medical Equipment",
      location: "Ward A",
      status: "In Use",
      rfidTag: "5G-RFID-PMEA2",
      batteryPct: 87,
      lastScanSource: "Mobile Workforce",
    }
  );

  // Ward B (Primary Demo Ward): EXACTLY 8 Available Wheelchairs + 2 In Use + 2 Emergency Carts + 2 Portable Medical Equipment
  for (let i = 1; i <= 11; i++) {
    rows.push({
      code: `WC-B-${String(100 + i)}`,
      type: "Wheelchair",
      location: "Ward B",
      status: i <= 8 ? "Available" : "In Use",
      rfidTag: `5G-RFID-WB${200 + i}`,
      batteryPct: 90 + (i % 9),
      lastScanSource: "RFID Gate",
    });
  }
  rows.push(
    {
      code: "EC-B-101",
      type: "Emergency Cart",
      location: "Ward B",
      status: "Available",
      rfidTag: "5G-RFID-ECB01",
      batteryPct: 100,
      lastScanSource: "RFID Gate",
    },
    {
      code: "PME-B-101",
      type: "Portable Medical Equipment",
      location: "Ward B",
      status: "Available",
      rfidTag: "5G-RFID-PMEB1",
      batteryPct: 95,
      lastScanSource: "QR Scan",
    },
    {
      code: "PME-B-102",
      type: "Portable Medical Equipment",
      location: "Ward B",
      status: "In Use",
      rfidTag: "5G-RFID-PMEB2",
      batteryPct: 84,
      lastScanSource: "Mobile Workforce",
    }
  );

  // Ward C (Donor Surplus Ward): 11 Available Wheelchairs + 1 In Use + 2 Emergency Carts + 2 Portable Medical Equipment
  for (let i = 1; i <= 12; i++) {
    rows.push({
      code: `WC-C-${String(200 + i)}`,
      type: "Wheelchair",
      location: "Ward C",
      status: i <= 11 ? "Available" : "In Use",
      rfidTag: `5G-RFID-WC${300 + i}`,
      batteryPct: 91 + (i % 8),
      lastScanSource: "RFID Gate",
    });
  }
  rows.push(
    {
      code: "EC-C-201",
      type: "Emergency Cart",
      location: "Ward C",
      status: "Available",
      rfidTag: "5G-RFID-ECC01",
      batteryPct: 99,
      lastScanSource: "RFID Gate",
    },
    {
      code: "PME-C-201",
      type: "Portable Medical Equipment",
      location: "Ward C",
      status: "Available",
      rfidTag: "5G-RFID-PMEC1",
      batteryPct: 96,
      lastScanSource: "QR Scan",
    }
  );

  // Emergency Department: 5 Available Wheelchairs, 3 In Use Wheelchairs, 3 Emergency Carts, 3 Portable Medical Equipment
  for (let i = 1; i <= 8; i++) {
    rows.push({
      code: `WC-ED-${String(300 + i)}`,
      type: "Wheelchair",
      location: "Emergency Department",
      status: i <= 5 ? "Available" : "In Use",
      rfidTag: `5G-RFID-ED${400 + i}`,
      batteryPct: 88 + (i % 10),
      lastScanSource: "RFID Gate",
    });
  }
  rows.push(
    {
      code: "EC-ED-01",
      type: "Emergency Cart",
      location: "Emergency Department",
      status: "Available",
      rfidTag: "5G-RFID-ECED1",
      batteryPct: 100,
      lastScanSource: "RFID Gate",
    },
    {
      code: "EC-ED-02",
      type: "Emergency Cart",
      location: "Emergency Department",
      status: "In Use",
      rfidTag: "5G-RFID-ECED2",
      batteryPct: 93,
      lastScanSource: "Mobile Workforce",
    },
    {
      code: "EC-ED-03",
      type: "Emergency Cart",
      location: "Emergency Department",
      status: "Available",
      rfidTag: "5G-RFID-ECED3",
      batteryPct: 97,
      lastScanSource: "QR Scan",
    },
    {
      code: "PME-ED-01",
      type: "Portable Medical Equipment",
      location: "Emergency Department",
      status: "In Use",
      rfidTag: "5G-RFID-PMED1",
      batteryPct: 82,
      lastScanSource: "RFID Gate",
    },
    {
      code: "PME-ED-02",
      type: "Portable Medical Equipment",
      location: "Emergency Department",
      status: "Available",
      rfidTag: "5G-RFID-PMED2",
      batteryPct: 95,
      lastScanSource: "RFID Gate",
    }
  );

  // RFID-tagged transport beds (movable patient beds / stretchers), 2–3 per zone
  const bedPlan: { zone: HospitalZone; prefix: string; count: number; inUse: number }[] = [
    { zone: "Ward A", prefix: "BED-A", count: 3, inUse: 1 },
    { zone: "Ward B", prefix: "BED-B", count: 3, inUse: 2 },
    { zone: "Ward C", prefix: "BED-C", count: 2, inUse: 0 },
    { zone: "Emergency Department", prefix: "BED-ED", count: 4, inUse: 3 },
  ];
  for (const plan of bedPlan) {
    for (let i = 1; i <= plan.count; i++) {
      rows.push({
        code: `${plan.prefix}-${String(i).padStart(2, "0")}`,
        type: "Transport Bed",
        location: plan.zone,
        status: i <= plan.inUse ? "In Use" : "Available",
        rfidTag: `UHF-${plan.prefix}${String(i).padStart(2, "0")}`,
        batteryPct: 100,
        lastScanSource: "RFID Gate",
      });
    }
  }

  return rows;
}

const BASELINE_INVENTORY = [
  {
    sku: "PPE-N95-WA",
    name: "N95 Surgical Respirators",
    category: "PPE",
    quantity: 168,
    parLevel: 180,
    hourlyBurnRate: 4.2,
    location: "Ward A",
  },
  {
    sku: "PPE-GWN-WA",
    name: "Level-3 Sterile Isolation Gowns",
    category: "PPE",
    quantity: 142,
    parLevel: 160,
    hourlyBurnRate: 3.6,
    location: "Ward A",
  },
  {
    sku: "PPE-N95-WB",
    name: "N95 Surgical Respirators",
    category: "PPE",
    quantity: 146,
    parLevel: 160,
    hourlyBurnRate: 4.5,
    location: "Ward B",
  },
  {
    sku: "PPE-GLV-WB",
    name: "Nitrile Exam Gloves (Boxes)",
    category: "PPE",
    quantity: 175,
    parLevel: 200,
    hourlyBurnRate: 5.0,
    location: "Ward B",
  },
  {
    sku: "MED-IV-WC",
    name: "Infusion Pump Tubing Sets",
    category: "Clinical Supplies",
    quantity: 188,
    parLevel: 200,
    hourlyBurnRate: 3.1,
    location: "Ward C",
  },
  {
    sku: "PPE-SHD-WC",
    name: "Anti-Fog Procedure Shields",
    category: "PPE",
    quantity: 112,
    parLevel: 120,
    hourlyBurnRate: 2.2,
    location: "Ward C",
  },
  {
    sku: "PPE-N95-ED",
    name: "Trauma N95 Respirator Packs",
    category: "PPE",
    quantity: 44,
    parLevel: 180,
    hourlyBurnRate: 6.2,
    location: "Emergency Department",
  },
  {
    sku: "TRM-KIT-ED",
    name: "Emergency Airway & Trauma Kits",
    category: "Emergency Consumables",
    quantity: 16,
    parLevel: 32,
    hourlyBurnRate: 1.5,
    location: "Emergency Department",
  },
];

export async function ensureSeeded(): Promise<void> {
  await ensureTablesExist();
  const existing = await db.select().from(assets).limit(1);
  if (existing.length > 0) {
    return;
  }
  await resetDemoScenario();
}

export async function resetDemoScenario(): Promise<void> {
  await ensureTablesExist();

  await db.delete(telemetryEvents);
  await db.delete(tasks);
  await db.delete(recommendations);
  await db.delete(riskAssessments);
  await db.delete(inventory);
  await db.delete(assets);
  await db.delete(wardOccupancy);

  await db.insert(assets).values(buildBaselineAssets());
  await db.insert(inventory).values(BASELINE_INVENTORY);
  await db.insert(wardOccupancy).values(BASELINE_OCCUPANCY);

  await db.insert(riskAssessments).values([
    {
      location: "Ward A",
      assetType: "Wheelchair",
      availableCount: 6,
      expectedDemand: 5,
      predictedShortage: 0,
      score: 15,
      confidence: 95,
      prediction:
        "HEALTHY OPERATIONS: Ward A maintains sufficient wheelchair capacity (6 available vs 5 forecasted demand).",
      surgeActive: false,
      mitigated: false,
    },
    {
      location: "Ward B",
      assetType: "Wheelchair",
      availableCount: 8,
      expectedDemand: 7,
      predictedShortage: 0,
      score: 12,
      confidence: 95,
      prediction:
        "HEALTHY OPERATIONS: Ward B maintains sufficient wheelchair capacity (8 available vs 7 forecasted demand).",
      surgeActive: false,
      mitigated: false,
    },
    {
      location: "Ward C",
      assetType: "Wheelchair",
      availableCount: 11,
      expectedDemand: 5,
      predictedShortage: 0,
      score: 9,
      confidence: 96,
      prediction:
        "HEALTHY OPERATIONS: Ward C holds +6 surplus wheelchair buffer ready for inter-ward redistribution.",
      surgeActive: false,
      mitigated: false,
    },
    {
      location: "Emergency Department",
      assetType: "Wheelchair",
      availableCount: 5,
      expectedDemand: 6,
      predictedShortage: 1,
      score: 52,
      confidence: 89,
      prediction:
        "ELEVATED OPERATIONAL RISK: Tightening trauma PPE & mobility buffer in Emergency Department (10.3h N95 supply horizon).",
      surgeActive: false,
      mitigated: false,
    },
  ]);

  await db.insert(tasks).values([
    {
      title: "Routine RFID Calibration & Crash Cart Seal Audit — Ward A",
      status: "Completed",
      assignedTo: "Priya Nair (Biomed Ops)",
      priority: "MEDIUM",
      sourceLocation: "Ward A",
      targetLocation: "Ward A",
      assetType: "Emergency Cart",
      quantity: 2,
      verificationMethod: "Mobile QR Scan",
    },
    {
      title: "Pre-stage 60 Trauma N95 Respirator Packs to Emergency Department",
      status: "Assigned",
      assignedTo: "Elena Rostova (Clinical Supply)",
      priority: "HIGH",
      sourceLocation: "Ward A",
      targetLocation: "Emergency Department",
      assetType: "Trauma N95 Respirator Packs",
      quantity: 60,
      verificationMethod: "Mobile QR Scan",
    },
  ]);

  await db.insert(telemetryEvents).values([
    {
      channel: "RFID_GATE",
      location: "Ward B",
      assetCode: "WC-B-108",
      latencyMs: 4.1,
      message:
        "Ultra5G RFID Gate B-North verified 8 available wheelchairs in Ward B staging bay (Risk: 12%).",
      severity: "info",
    },
    {
      channel: "QR_SCAN",
      location: "Ward C",
      assetCode: "WC-C-211",
      latencyMs: 5.3,
      message:
        "Mobile QR scan confirmed 11 available wheelchairs in Ward C (+6 surplus buffer).",
      severity: "info",
    },
    {
      channel: "AI_ENGINE",
      location: "Emergency Department",
      assetCode: "PPE-N95-ED",
      latencyMs: 6.2,
      message:
        "Time-based burn analysis flagged Trauma N95 pack velocity at 6.2/hr in Emergency Department (10.3h remaining).",
      severity: "warning",
    },
  ]);

  await recalculateHospitalState();
}

export async function recalculateHospitalState(): Promise<{
  zonePredictions: ZonePredictionResult[];
  risks: RiskAssessmentRow[];
  recommendations: RecommendationRow[];
}> {
  await ensureTablesExist();

  const [allAssets, allInventory, currentRisks, currentTasks, occupancyRows] =
    await Promise.all([
      db.select().from(assets),
      db.select().from(inventory),
      db.select().from(riskAssessments),
      db.select().from(tasks),
      db.select().from(wardOccupancy),
    ]);

  const riskMap = new Map<string, RiskAssessmentRow>();
  for (const r of currentRisks) {
    riskMap.set(r.location, r);
  }
  const occupancyMap = new Map<string, WardOccupancyRow>();
  for (const o of occupancyRows) {
    occupancyMap.set(o.location, o);
  }

  const wheelchairPoolByZone: Record<HospitalZone, number> = {
    "Ward A": 0,
    "Ward B": 0,
    "Ward C": 0,
    "Emergency Department": 0,
  };

  const baselineDemandByZone: Record<HospitalZone, number> = {
    "Ward A": 5,
    "Ward B": 7,
    "Ward C": 5,
    "Emergency Department": 8,
  };

  const zonePredictions: ZonePredictionResult[] = [];

  for (const zone of HOSPITAL_ZONES) {
    const zoneWheelchairs = allAssets.filter(
      (a) => a.location === zone && a.type === "Wheelchair"
    );
    const availWheelchairs = zoneWheelchairs.filter(
      (a) => a.status === "Available"
    ).length;
    const inUseWheelchairs = zoneWheelchairs.filter(
      (a) => a.status === "In Use" || a.status === "In Transit"
    ).length;

    wheelchairPoolByZone[zone] = availWheelchairs;

    const zoneInv = allInventory.filter((i) => i.location === zone);
    let minHoursSupply = 36;
    for (const item of zoneInv) {
      if (item.hourlyBurnRate > 0) {
        const hrs = item.quantity / item.hourlyBurnRate;
        if (hrs < minHoursSupply) minHoursSupply = hrs;
      }
    }

    const prev = riskMap.get(zone);
    const mitigated = prev?.mitigated ?? false;
    const occ = occupancyMap.get(zone);
    const derivedDemand = occ
      ? demandFromOccupancy(occ)
      : baselineDemandByZone[zone];
    const surgeActive = occ ? isSurge(occ) : (prev?.surgeActive ?? false);

    const pred = evaluateXGBoostEnsemble({
      location: zone,
      assetType: "Wheelchair",
      availableCount: availWheelchairs,
      inUseCount: inUseWheelchairs,
      baselineDemand: baselineDemandByZone[zone],
      admissionSurgeMultiplier: derivedDemand / baselineDemandByZone[zone],
      ppeHoursOfSupply: minHoursSupply,
      surgeActive,
      mitigated,
      shiftWindow: "Morning Rounds",
      occupancy: occ
        ? {
            bedCapacity: occ.bedCapacity,
            occupiedBeds: occ.occupiedBeds,
            pendingAdmissions: occ.pendingAdmissions,
            expectedDischarges: occ.expectedDischarges,
            derivedDemand,
          }
        : undefined,
    });

    zonePredictions.push(pred);

    if (prev) {
      await db
        .update(riskAssessments)
        .set({
          assetType: pred.assetType,
          availableCount: pred.availableCount,
          expectedDemand: pred.expectedDemand,
          predictedShortage: pred.predictedShortage,
          score: pred.score,
          confidence: pred.confidence,
          prediction: pred.prediction,
          surgeActive,
          updatedAt: new Date(),
        })
        .where(eq(riskAssessments.id, prev.id));
    } else {
      await db.insert(riskAssessments).values({
        location: zone,
        assetType: pred.assetType,
        availableCount: pred.availableCount,
        expectedDemand: pred.expectedDemand,
        predictedShortage: pred.predictedShortage,
        score: pred.score,
        confidence: pred.confidence,
        prediction: pred.prediction,
        surgeActive,
        mitigated,
      });
    }
  }

  // Generate AI Recommendations
  const lowPpeItems = allInventory
    .filter((i) => HOSPITAL_ZONES.includes(i.location as HospitalZone))
    .map((i) => ({
      sku: i.sku,
      name: i.name,
      location: i.location as HospitalZone,
      quantity: i.quantity,
      parLevel: i.parLevel,
      hourlyBurnRate: i.hourlyBurnRate,
    }));

  const inbound = currentTasks
    .filter((t) => t.status !== "Completed" && t.assetType === "Wheelchair")
    .map((t) => ({
      source: t.sourceLocation as HospitalZone,
      target: t.targetLocation as HospitalZone,
      quantity: t.quantity,
    }));

  const generatedSuggestions = generateRedistributionRecommendations(
    zonePredictions,
    wheelchairPoolByZone,
    lowPpeItems,
    inbound
  );

  // Sync active recommendations cleanly
  await db.delete(recommendations);
  const activeTaskTitles = new Set(
    currentTasks
      .filter((t) => t.status !== "Completed")
      .map((t) => t.title.toLowerCase())
  );

  for (const s of generatedSuggestions) {
    const isActioned = activeTaskTitles.has(s.title.toLowerCase());
    await db.insert(recommendations).values({
      title: s.title,
      description: s.description,
      confidence: s.confidence,
      priority: s.priority,
      sourceLocation: s.sourceLocation,
      targetLocation: s.targetLocation,
      assetType: s.assetType,
      quantity: s.quantity,
      status: isActioned ? "Actioned" : "Active",
    });
  }

  const [updatedRisks, updatedRecs] = await Promise.all([
    db.select().from(riskAssessments).orderBy(asc(riskAssessments.id)),
    db.select().from(recommendations).orderBy(asc(recommendations.id)),
  ]);

  return {
    zonePredictions,
    risks: updatedRisks,
    recommendations: updatedRecs,
  };
}

export async function triggerWardBSurge(): Promise<{
  message: string;
  wardBRisk: RiskAssessmentRow | undefined;
  topRecommendation: RecommendationRow | undefined;
}> {
  await ensureSeeded();

  // Ensure Ward B has exactly 8 available wheelchairs if re-triggering after another custom tweak
  const wardBWheelchairs = await db
    .select()
    .from(assets)
    .where(eq(assets.location, "Ward B"));
  const availB = wardBWheelchairs.filter(
    (a) => a.type === "Wheelchair" && a.status === "Available"
  );

  // If Ward B already had extra wheelchairs from a completed run, move the 4 Ward C wheelchairs back cleanly so the surge demo numbers match 8 available -> 15 expected -> 91% risk
  if (availB.length > 8) {
    const transferredFromC = wardBWheelchairs.filter((a) =>
      a.code.startsWith("WC-C-")
    );
    for (const unit of transferredFromC) {
      await db
        .update(assets)
        .set({
          location: "Ward C",
          status: "Available",
          lastScanSource: "RFID Gate",
          updatedAt: new Date(),
        })
        .where(eq(assets.id, unit.id));
    }
  }

  // The surge arrives as an ADT event: ED is pushing 9 admissions to Ward B.
  await db
    .update(wardOccupancy)
    .set({ ...WARD_B_SURGE_OCCUPANCY, updatedAt: new Date() })
    .where(eq(wardOccupancy.location, "Ward B"));

  await db
    .update(riskAssessments)
    .set({
      surgeActive: true,
      mitigated: false,
      updatedAt: new Date(),
    })
    .where(eq(riskAssessments.location, "Ward B"));

  await db.insert(telemetryEvents).values({
    channel: "ADT_FEED",
    location: "Ward B",
    assetCode: "BED-MGMT",
    latencyMs: 2.9,
    message: `Bed-management feed: Ward B now ${WARD_B_SURGE_OCCUPANCY.occupiedBeds}/24 beds occupied with ${WARD_B_SURGE_OCCUPANCY.pendingAdmissions} admissions pending from ED and ${WARD_B_SURGE_OCCUPANCY.expectedDischarges} discharges queued.`,
    severity: "warning",
  });

  const { risks, recommendations: recs } = await recalculateHospitalState();

  const wardBRisk = risks.find((r) => r.location === "Ward B");
  const topRecommendation = recs.find(
    (r) => r.targetLocation === "Ward B" && r.assetType === "Wheelchair"
  );

  await db.insert(telemetryEvents).values([
    {
      channel: "SURGE_DETECTOR",
      location: "Ward B",
      assetCode: "WARD-B-ADT",
      latencyMs: 3.8,
      message:
        "ALERT: Patient surge in Ward B. Occupancy-derived wheelchair demand jumped 7 → 15 against 8 available + 3 returning.",
      severity: "critical",
    },
    {
      channel: "AI_ENGINE",
      location: "Ward B",
      assetCode: "XGB-RISK-91",
      latencyMs: 4.4,
      message: `XGBoost-style Risk Score escalated 12% → ${wardBRisk?.score ?? 91}%. Generated recommendation: "${topRecommendation?.title ?? "Transfer 4 wheelchairs from Ward C to Ward B"}".`,
      severity: "critical",
    },
  ]);

  return {
    message: "Ward B Patient Surge detected and analyzed by TrackWheels.",
    wardBRisk,
    topRecommendation,
  };
}

export async function createWorkforceTask(input: {
  title: string;
  assignedTo?: string;
  priority?: string;
  sourceLocation?: string;
  targetLocation?: string;
  assetType?: string;
  quantity?: number;
  recommendationId?: number;
}): Promise<TaskRow> {
  await ensureSeeded();

  const assigned = input.assignedTo?.trim() || "Unassigned";
  const initialStatus = assigned !== "Unassigned" ? "Assigned" : "Created";

  const [created] = await db
    .insert(tasks)
    .values({
      title: input.title,
      status: initialStatus,
      assignedTo: assigned,
      priority: input.priority || "CRITICAL",
      sourceLocation: input.sourceLocation || "Ward C",
      targetLocation: input.targetLocation || "Ward B",
      assetType: input.assetType || "Wheelchair",
      quantity: input.quantity ?? 4,
      recommendationId: input.recommendationId,
      verificationMethod: "Ultra5G RFID Gate",
    })
    .returning();

  await db.insert(telemetryEvents).values({
    channel: "MOBILE_WORKFORCE",
    location: created.targetLocation,
    assetCode: `TASK-${created.id}`,
    latencyMs: 4.5,
    message: `Workforce task #${created.id} (${created.status}): "${created.title}"${assigned !== "Unassigned" ? ` dispatched to ${assigned}` : " queued for dispatch"}.`,
    severity: "info",
  });

  await recalculateHospitalState();
  return created;
}

export async function updateWorkforceTask(
  id: number,
  patch: {
    status?: "Created" | "Assigned" | "Accepted" | "Completed";
    assignedTo?: string;
  }
): Promise<TaskRow | null> {
  await ensureSeeded();

  const existingList = await db.select().from(tasks).where(eq(tasks.id, id));
  const existing = existingList[0];
  if (!existing) return null;

  const nextStatus = patch.status ?? existing.status;
  const nextAssignee =
    patch.assignedTo ??
    (existing.assignedTo === "Unassigned" && nextStatus !== "Created"
      ? "Marcus Vance (Mobility Lead)"
      : existing.assignedTo);

  // Side effects along Ultra5G operational flow
  if (nextStatus === "Assigned" && existing.status !== "Assigned") {
    await db.insert(telemetryEvents).values({
      channel: "MOBILE_WORKFORCE",
      location: existing.sourceLocation,
      assetCode: `TASK-${existing.id}`,
      latencyMs: 3.9,
      message: `5G Workforce Push: Task #${existing.id} assigned to ${nextAssignee}.`,
      severity: "info",
    });
  } else if (nextStatus === "Accepted" && existing.status !== "Accepted") {
    // Mark matching units in sourceLocation as In Transit via QR Scan
    if (
      existing.assetType === "Wheelchair" ||
      existing.assetType === "Emergency Cart" ||
      existing.assetType === "Portable Medical Equipment"
    ) {
      const donorUnits = await db
        .select()
        .from(assets)
        .where(eq(assets.location, existing.sourceLocation));
      const candidates = donorUnits
        .filter(
          (a) => a.type === existing.assetType && a.status === "Available"
        )
        .slice(0, existing.quantity);

      for (const unit of candidates) {
        await db
          .update(assets)
          .set({
            status: "In Transit",
            lastScanSource: "Mobile QR Scan",
            updatedAt: new Date(),
          })
          .where(eq(assets.id, unit.id));
      }
    }

    await db.insert(telemetryEvents).values({
      channel: "QR_SCAN",
      location: existing.sourceLocation,
      assetCode: `TASK-${existing.id}`,
      latencyMs: 4.3,
      message: `${nextAssignee} accepted Task #${existing.id} and scanned ${existing.quantity} ${existing.assetType}(s) out of ${existing.sourceLocation} (In Transit).`,
      severity: "info",
    });
  } else if (nextStatus === "Completed" && existing.status !== "Completed") {
    // Complete physical transfer in PostgreSQL!
    if (
      existing.assetType === "Wheelchair" ||
      existing.assetType === "Emergency Cart" ||
      existing.assetType === "Portable Medical Equipment"
    ) {
      const allMatching = await db
        .select()
        .from(assets)
        .where(eq(assets.location, existing.sourceLocation));

      // Prefer In Transit units first, then Available units
      const inTransit = allMatching.filter(
        (a) => a.type === existing.assetType && a.status === "In Transit"
      );
      const avail = allMatching.filter(
        (a) => a.type === existing.assetType && a.status === "Available"
      );
      const toMove = [...inTransit, ...avail].slice(0, existing.quantity);

      for (const unit of toMove) {
        await db
          .update(assets)
          .set({
            location: existing.targetLocation,
            status: "Available",
            lastScanSource: "RFID Gate",
            updatedAt: new Date(),
          })
          .where(eq(assets.id, unit.id));
      }
    } else {
      // Consumable inventory replenishment
      const targetItems = await db
        .select()
        .from(inventory)
        .where(eq(inventory.location, existing.targetLocation));
      const matchedSku = targetItems.find((item) =>
        existing.title.toLowerCase().includes(item.name.toLowerCase()) ||
        existing.assetType.toLowerCase().includes(item.name.toLowerCase())
      );
      if (matchedSku) {
        await db
          .update(inventory)
          .set({
            quantity: Math.min(
              matchedSku.parLevel,
              matchedSku.quantity + existing.quantity
            ),
            updatedAt: new Date(),
          })
          .where(eq(inventory.id, matchedSku.id));
      }
    }

    // If this resolves Ward B surge, flip surgeActive=false, mitigated=true!
    if (
      existing.targetLocation === "Ward B" &&
      existing.assetType === "Wheelchair"
    ) {
      // Surge demand is still 15 — the transfer covers it; risk falls on real capacity.
      await db
        .update(riskAssessments)
        .set({
          mitigated: true,
          updatedAt: new Date(),
        })
        .where(eq(riskAssessments.location, "Ward B"));
    }

    await db.insert(telemetryEvents).values({
      channel: "RFID_GATE",
      location: existing.targetLocation,
      assetCode: `GATE-${existing.targetLocation.replace(/\s+/g, "").toUpperCase()}`,
      latencyMs: 4.0,
      message: `Ultra5G RFID Gate verified arrival of ${existing.quantity} ${existing.assetType}(s) into ${existing.targetLocation}. Shortage prevented!`,
      severity: "success",
    });
  }

  const [updated] = await db
    .update(tasks)
    .set({
      status: nextStatus,
      assignedTo: nextAssignee,
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, id))
    .returning();

  const { risks } = await recalculateHospitalState();

  if (nextStatus === "Completed") {
    const targetRisk = risks.find(
      (r) => r.location === existing.targetLocation
    );
    if (targetRisk) {
      await db.insert(telemetryEvents).values({
        channel: "AI_ENGINE",
        location: existing.targetLocation,
        assetCode: `RISK-${targetRisk.score}`,
        latencyMs: 4.7,
        message: `AI Risk Recalculated for ${existing.targetLocation}: Risk Score dropped to ${targetRisk.score}% (${targetRisk.availableCount} available). Operations Healthy.`,
        severity: "success",
      });
    }
  }

  return updated;
}

export async function simulateAssetTelemetryMove(input: {
  assetId: number;
  targetLocation: AssetLocation;
  status?: string;
  scanChannel?: "RFID Gate" | "QR Scan" | "Mobile Workforce";
}): Promise<AssetRow | null> {
  await ensureSeeded();

  const found = await db
    .select()
    .from(assets)
    .where(eq(assets.id, input.assetId));
  const unit = found[0];
  if (!unit) return null;

  const channelLabel = input.scanChannel ?? "RFID Gate";
  const reader = readerFor(input.targetLocation);

  // Controlled exits: an asset needs an open transfer order to pass, otherwise it is flagged.
  let unauthorized = false;
  if ((CONTROLLED_EXITS as string[]).includes(input.targetLocation)) {
    const openTasks = await db.select().from(tasks);
    const hasOrder = openTasks.some(
      (t) =>
        t.status !== "Completed" &&
        t.assetType === unit.type &&
        t.sourceLocation === unit.location
    );
    unauthorized = !hasOrder;
  }

  const nextStatus = unauthorized
    ? "Security Hold"
    : isReaderSite(input.targetLocation)
      ? "In Transit"
      : (input.status ?? (unit.status === "Security Hold" ? "Available" : unit.status));

  const [updated] = await db
    .update(assets)
    .set({
      location: input.targetLocation,
      status: nextStatus,
      lastScanSource: channelLabel,
      updatedAt: new Date(),
    })
    .where(eq(assets.id, unit.id))
    .returning();

  const hop = `${reader.readerId} → ${reader.gatewayId} → surge engine`;
  await db.insert(telemetryEvents).values({
    channel: unauthorized
      ? "GATE_ALERT"
      : channelLabel === "QR Scan"
        ? "QR_SCAN"
        : channelLabel === "Mobile Workforce"
          ? "MOBILE_WORKFORCE"
          : "RFID_GATE",
    location: input.targetLocation,
    assetCode: unit.code,
    latencyMs: Number((3.6 + Math.random() * 2.4).toFixed(1)),
    message: unauthorized
      ? `UNAUTHORIZED MOVEMENT: ${unit.code} (${unit.type}) read at ${input.targetLocation} with no transfer order from ${unit.location}. Security notified; asset placed on hold. [${hop}]`
      : `${reader.readerId} read ${unit.code} (${unit.type}): ${unit.location} → ${input.targetLocation} [${nextStatus}]. [${hop}]`,
    severity: unauthorized ? "critical" : "info",
  });

  await recalculateHospitalState();
  return updated;
}

/** Live ADT / bed-management update for a zone. The AI re-forecasts from it. */
export async function adjustOccupancy(input: {
  location: HospitalZone;
  pendingAdmissionsDelta?: number;
  occupiedBedsDelta?: number;
  expectedDischargesDelta?: number;
}): Promise<WardOccupancyRow | null> {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(wardOccupancy)
    .where(eq(wardOccupancy.location, input.location));
  const occ = rows[0];
  if (!occ) return null;

  const next = {
    pendingAdmissions: Math.max(
      0,
      occ.pendingAdmissions + (input.pendingAdmissionsDelta ?? 0)
    ),
    occupiedBeds: Math.min(
      occ.bedCapacity,
      Math.max(0, occ.occupiedBeds + (input.occupiedBedsDelta ?? 0))
    ),
    expectedDischarges: Math.max(
      0,
      occ.expectedDischarges + (input.expectedDischargesDelta ?? 0)
    ),
  };

  const [updated] = await db
    .update(wardOccupancy)
    .set({ ...next, updatedAt: new Date() })
    .where(eq(wardOccupancy.id, occ.id))
    .returning();

  const demand = demandFromOccupancy(updated);
  await db.insert(telemetryEvents).values({
    channel: "ADT_FEED",
    location: input.location,
    assetCode: "BED-MGMT",
    latencyMs: 3.1,
    message: `Bed-management feed: ${input.location} ${updated.occupiedBeds}/${updated.bedCapacity} beds, ${updated.pendingAdmissions} admissions pending, ${updated.expectedDischarges} discharges → wheelchair demand ${demand}.`,
    severity: isSurge(updated) ? "warning" : "info",
  });

  await recalculateHospitalState();
  return updated;
}

export async function adjustInventoryQuantity(input: {
  inventoryId: number;
  delta: number;
}): Promise<InventoryRow | null> {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(inventory)
    .where(eq(inventory.id, input.inventoryId));
  const item = rows[0];
  if (!item) return null;

  const nextQty = Math.max(0, Math.min(item.parLevel * 2, item.quantity + input.delta));
  const [updated] = await db
    .update(inventory)
    .set({
      quantity: nextQty,
      updatedAt: new Date(),
    })
    .where(eq(inventory.id, item.id))
    .returning();

  await db.insert(telemetryEvents).values({
    channel: "QR_SCAN",
    location: item.location,
    assetCode: item.sku,
    latencyMs: 4.8,
    message: `Smart Cabinet 5G scan updated ${item.name} (${item.sku}) in ${item.location}: ${item.quantity} → ${nextQty} units.`,
    severity: nextQty < item.parLevel * 0.4 ? "warning" : "info",
  });

  await recalculateHospitalState();
  return updated;
}

export async function getFullOperationalSnapshot() {
  await ensureSeeded();
  const { zonePredictions } = await recalculateHospitalState();

  const [
    allAssets,
    allInventory,
    allRecs,
    allTasks,
    allRisks,
    recentTelemetry,
    occupancy,
  ] = await Promise.all([
    db.select().from(assets).orderBy(asc(assets.code)),
    db.select().from(inventory).orderBy(asc(inventory.sku)),
    db.select().from(recommendations).orderBy(asc(recommendations.id)),
    db.select().from(tasks).orderBy(desc(tasks.id)),
    db.select().from(riskAssessments).orderBy(asc(riskAssessments.id)),
    db
      .select()
      .from(telemetryEvents)
      .orderBy(desc(telemetryEvents.id))
      .limit(20),
    db.select().from(wardOccupancy).orderBy(asc(wardOccupancy.id)),
  ]);

  const maxRisk = allRisks.reduce((max, r) => Math.max(max, r.score), 0);
  const avgRisk =
    allRisks.length > 0
      ? Math.round(allRisks.reduce((s, r) => s + r.score, 0) / allRisks.length)
      : 12;

  // Facility Health Index reflects operational readiness (inverse weighted peak + mean risk)
  const facilityHealth = Math.max(
    18,
    Math.min(99, Math.round(100 - (maxRisk * 0.55 + avgRisk * 0.35)))
  );

  const wardBRisk = allRisks.find((r) => r.location === "Ward B");
  const activeWardBTask = allTasks.find(
    (t) =>
      t.targetLocation === "Ward B" &&
      t.assetType === "Wheelchair" &&
      t.status !== "Completed"
  );
  const completedWardBTask = allTasks.find(
    (t) =>
      t.targetLocation === "Ward B" &&
      t.assetType === "Wheelchair" &&
      t.status === "Completed"
  );

  let demoStage:
    | "baseline"
    | "surge_detected"
    | "task_created"
    | "task_accepted"
    | "mitigated" = "baseline";

  if (wardBRisk?.mitigated && completedWardBTask) {
    demoStage = "mitigated";
  } else if (
    activeWardBTask &&
    activeWardBTask.status === "Accepted"
  ) {
    demoStage = "task_accepted";
  } else if (activeWardBTask) {
    demoStage = "task_created";
  } else if (wardBRisk?.surgeActive) {
    demoStage = "surge_detected";
  }

  return {
    summary: {
      facilityHealth,
      peakRiskScore: maxRisk,
      averageRiskScore: avgRisk,
      criticalZonesCount: allRisks.filter((r) => r.score >= 75).length,
      atRiskZonesCount: allRisks.filter((r) => r.score >= 40 && r.score < 75)
        .length,
      openTasksCount: allTasks.filter((t) => t.status !== "Completed").length,
      availableAssetsCount: allAssets.filter((a) => a.status === "Available")
        .length,
      totalAssetsCount: allAssets.length,
      securityHoldCount: allAssets.filter((a) => a.status === "Security Hold")
        .length,
      demoStage,
    },
    assets: allAssets,
    inventory: allInventory,
    recommendations: allRecs,
    tasks: allTasks,
    risks: allRisks,
    zonePredictions,
    telemetry: recentTelemetry,
    occupancy: occupancy.map((o) => ({
      ...o,
      derivedDemand: demandFromOccupancy(o),
      surge: isSurge(o),
    })),
  };
}
