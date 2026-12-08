/**
 * Client-side mirror of the TrackWise risk + planning engine.
 *
 * It exists for one reason: the prototype must still demo if the API container is
 * unavailable on the judging network. The maths is the same calibrated curve as
 * `ai/trackwise_ai`, so both modes show identical numbers — when the API is up,
 * the live engine wins and this file is unused.
 */

import type {
  DashboardState,
  InventoryItem,
  OpsEvent,
  Recommendation,
  RiskBand,
  RiskCell,
  Task,
  WardView,
} from "./types";

export interface CategorySpec {
  id: string;
  name: string;
  unit: string;
  usage: number;
  safety: number;
  criticality: number;
  midpoint: number;
  steepness: number;
  handling: number;
}

export const CATEGORIES: CategorySpec[] = [
  { id: "wheelchair", name: "Wheelchairs", unit: "units", usage: 0.5, safety: 1, criticality: 1.35, midpoint: 0.673, steepness: 16.5, handling: 6 },
  { id: "emergency-cart", name: "Emergency Carts", unit: "carts", usage: 0.05, safety: 1, criticality: 1.9, midpoint: 0.8, steepness: 13, handling: 9 },
  { id: "n95-mask", name: "N95 Respirators", unit: "boxes", usage: 0.42, safety: 3, criticality: 1.5, midpoint: 0.58, steepness: 11, handling: 2 },
  { id: "infusion-pump", name: "Infusion Pumps", unit: "pumps", usage: 0.22, safety: 1, criticality: 1.7, midpoint: 0.71, steepness: 14, handling: 7 },
  { id: "portable-monitor", name: "Portable Monitors", unit: "monitors", usage: 0.18, safety: 1, criticality: 1.8, midpoint: 0.74, steepness: 14.5, handling: 8 },
  { id: "oxygen-cylinder", name: "Oxygen Cylinders", unit: "cylinders", usage: 0.3, safety: 2, criticality: 2, midpoint: 0.66, steepness: 15, handling: 4 },
];

export const CATEGORY: Record<string, CategorySpec> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
);

export interface LocationSpec {
  id: string;
  name: string;
  kind: string;
  beds: number;
  x: number;
  y: number;
  w: number;
  h: number;
  occupancy: number;
}

export const LOCATIONS: LocationSpec[] = [
  { id: "ward-a", name: "Ward A", kind: "ward", beds: 28, x: 6, y: 40, w: 40, h: 24, occupancy: 0.82 },
  { id: "ward-b", name: "Ward B", kind: "ward", beds: 32, x: 54, y: 40, w: 40, h: 24, occupancy: 0.91 },
  { id: "ward-c", name: "Ward C", kind: "ward", beds: 26, x: 6, y: 12, w: 40, h: 22, occupancy: 0.64 },
  { id: "ed", name: "Emergency Department", kind: "ed", beds: 18, x: 54, y: 12, w: 40, h: 22, occupancy: 0.78 },
];

export const LOCATION: Record<string, LocationSpec> = Object.fromEntries(
  LOCATIONS.map((l) => [l.id, l]),
);

const SEED_STOCK: Array<[string, string, number, number, number]> = [
  ["ward-a", "wheelchair", 14, 9, 6],
  ["ward-b", "wheelchair", 12, 8, 10],
  ["ward-c", "wheelchair", 20, 18, 9],
  ["ed", "wheelchair", 12, 6, 7],
  ["ward-a", "emergency-cart", 4, 3, 1],
  ["ward-b", "emergency-cart", 3, 3, 1],
  ["ward-c", "emergency-cart", 4, 4, 1],
  ["ed", "emergency-cart", 6, 3, 3],
  ["ward-a", "n95-mask", 140, 96, 52],
  ["ward-b", "n95-mask", 120, 61, 58],
  ["ward-c", "n95-mask", 160, 142, 44],
  ["ed", "n95-mask", 180, 74, 88],
  ["ward-a", "infusion-pump", 18, 11, 6],
  ["ward-b", "infusion-pump", 20, 11, 12],
  ["ward-c", "infusion-pump", 16, 13, 5],
  ["ed", "infusion-pump", 14, 8, 9],
  ["ward-a", "portable-monitor", 10, 7, 3],
  ["ward-b", "portable-monitor", 9, 6, 6],
  ["ward-c", "portable-monitor", 11, 10, 2],
  ["ed", "portable-monitor", 12, 7, 7],
  ["ward-a", "oxygen-cylinder", 30, 22, 8],
  ["ward-b", "oxygen-cylinder", 28, 19, 11],
  ["ward-c", "oxygen-cylinder", 34, 31, 6],
  ["ed", "oxygen-cylinder", 40, 20, 21],
];

export const TECHNICIANS = [
  "Nur Aisyah Rahman",
  "Daniel Lim",
  "Farah Zulkifli",
  "Arun Kumar",
  "Siti Nadia",
];

const now = () => new Date();
const iso = (offsetMinutes = 0) => new Date(Date.now() - offsetMinutes * 60_000).toISOString();

export function riskScore(cat: CategorySpec, available: number, demand: number): number {
  const target = Math.max(1, demand);
  const coverage = Math.max(0, available) / target;
  const z = cat.steepness * (coverage - cat.midpoint);
  const score = 100 / (1 + Math.exp(z));
  if (available === 0) return Math.max(97, Math.min(99, score));
  return Math.min(99, score);
}

export function bandFor(score: number): RiskBand {
  if (score >= 70) return "critical";
  if (score >= 35) return "at_risk";
  return "healthy";
}

function expectedDemand(item: InventoryItem, arrivals: number): number {
  const cat = CATEGORY[item.category_id];
  return Math.max(
    1,
    Math.round(item.rolling_6h_mean),
    Math.round(arrivals * cat.usage),
  );
}

const TARGET_RESIDUAL_RISK = 15;

function planOne(cell: RiskCell, inventory: InventoryItem[]): Recommendation | null {
  const cat = CATEGORY[cell.category_id];
  if (cell.score < 45 || cell.band === "healthy") return null;

  const donors = inventory
    .filter((i) => i.category_id === cell.category_id && i.location_id !== cell.location_id)
    .map((i) => ({
      item: i,
      surplus: Math.max(0, i.available - expectedDemand(i, 0) - cat.safety),
    }))
    .filter((d) => d.surplus > 0)
    .sort((a, b) => b.surplus - a.surplus);

  const donor = donors[0];
  if (!donor) return null;

  const maxTransfer = Math.min(donor.surplus, cell.shortage + cat.safety);
  let qty = 0;
  let riskAfter = cell.score;
  for (let n = 1; n <= maxTransfer; n += 1) {
    riskAfter = riskScore(cat, cell.available + n, cell.expected_demand);
    qty = n;
    if (riskAfter <= TARGET_RESIDUAL_RISK) break;
  }
  if (qty === 0) return null;

  const coverageAfter = (cell.available + qty) / Math.max(1, cell.expected_demand);
  const priority = cell.score >= 85 ? "P1" : cell.score >= 70 ? "P2" : "P3";
  const id = `rec-${cell.category_id}-${cell.location_id}-${donor.item.location_id}`;

  return {
    id,
    category_id: cell.category_id,
    category_name: cell.category_name,
    target_location_id: cell.location_id,
    target_location_name: cell.location_name,
    donor_location_id: donor.item.location_id,
    donor_location_name: donor.item.location_name,
    quantity: qty,
    unit: cat.unit,
    priority,
    confidence: 0.92,
    risk_before: cell.score,
    risk_after: riskAfter,
    coverage_before: cell.coverage,
    coverage_after: coverageAfter,
    available_before: cell.available,
    available_after: cell.available + qty,
    expected_demand: cell.expected_demand,
    handling_minutes: cat.handling * qty,
    rationale: [
      `Coverage ${Math.round(cell.coverage * 100)}% → ${Math.round(coverageAfter * 100)}% (${cell.available} → ${cell.available + qty} of ${cell.expected_demand} forecast)`,
      `Risk ${Math.round(cell.score)}% → ${Math.round(riskAfter)}% using the same calibrated model`,
      `Donor surplus ${donor.surplus} ${cat.unit} after keeping ${expectedDemand(donor.item, 0)} for demand + ${cat.safety} safety`,
    ],
    title: `Transfer ${qty} ${cat.name.toLowerCase()} from ${donor.item.location_name} to ${cell.location_name}`,
    description: `${cell.location_name} is projected to need ${cell.expected_demand} ${cat.unit} and holds ${cell.available}. Moving ${qty} restores ${Math.round(coverageAfter * 100)}% coverage and drops risk from ${Math.round(cell.score)}% to ${Math.round(riskAfter)}%.`,
    status: "open",
    task_id: null,
    created_at: iso(0),
  };
}

export function computeState(state: DashboardState): DashboardState {
  const surgeByLocation = new Map(state.surges.map((s) => [s.location_id, s]));

  const risks: RiskCell[] = state.inventory.map((item) => {
    const cat = CATEGORY[item.category_id];
    const surge = surgeByLocation.get(item.location_id);
    const arrivals = surge ? surge.arrivals_2h : 0;
    const demand = expectedDemand(item, arrivals);
    const score = riskScore(cat, item.available, demand);
    const coverage = item.available / demand;
    const shortage = Math.max(0, demand - item.available);
    const occupancy = LOCATION[item.location_id].occupancy + (surge ? 0.12 : 0);
    const freshness = Math.max(0, (Date.now() - new Date(item.last_scan_at).getTime()) / 60_000);
    const drivers = [
      shortage
        ? `Forecast demand ${demand} ${cat.unit} vs ${item.available} available (${Math.round(coverage * 100)}% coverage)`
        : `${item.available} ${cat.unit} cover a forecast demand of ${demand}`,
    ];
    if (occupancy >= 0.88) drivers.push(`Occupancy at ${Math.round(occupancy * 100)}% — above the 88% surge threshold`);
    if (shortage) drivers.push(`Projected stock-out in ~${(item.available / (demand / 2)).toFixed(1)}h at current draw`);
    if (freshness > 12) drivers.push(`Last RFID read ${Math.round(freshness)} min ago — confidence reduced`);
    return {
      location_id: item.location_id,
      location_name: item.location_name,
      category_id: item.category_id,
      category_name: item.category_name,
      score,
      band: bandFor(score),
      available: item.available,
      expected_demand: demand,
      coverage,
      shortage,
      confidence: Math.max(0.55, Math.min(0.98, 1 - freshness / 60)),
      time_to_stockout_hours: shortage ? item.available / (demand / 2) : null,
      velocity_ratio: surge ? 2.1 : 1.05,
      demand_source: surge ? "model" : "blended",
      drivers,
      computed_at: now().toISOString(),
    };
  });
  risks.sort((a, b) => b.score - a.score);

  const existing = state.recommendations.filter((r) => r.status !== "open");
  const planned = risks
    .map((cell) => planOne(cell, state.inventory))
    .filter((r): r is Recommendation => Boolean(r))
    .map((r) => {
      const prior = state.recommendations.find((p) => p.id === r.id);
      return prior ? { ...r, created_at: prior.created_at } : r;
    });

  const wards: WardView[] = LOCATIONS.map((loc) => {
    const local = risks.filter((c) => c.location_id === loc.id);
    const top = local[0];
    const surge = surgeByLocation.get(loc.id);
    return {
      id: loc.id,
      name: loc.name,
      kind: loc.kind,
      beds: loc.beds,
      occupancy_ratio: Math.min(1, loc.occupancy + (surge ? 0.12 : 0)),
      x: loc.x,
      y: loc.y,
      w: loc.w,
      h: loc.h,
      risk: top ? top.score : 0,
      band: top ? top.band : "healthy",
      available: top ? top.available : 0,
      expected_demand: top ? top.expected_demand : 0,
      critical_categories: local.filter((c) => c.band === "critical").length,
      top_category: top ? top.category_name : null,
    };
  });

  const weight = (c: RiskCell) => CATEGORY[c.category_id].criticality;
  const totalWeight = risks.reduce((acc, c) => acc + weight(c), 0) || 1;
  const health = Math.max(0, 100 - risks.reduce((acc, c) => acc + c.score * weight(c), 0) / totalWeight);

  return {
    ...state,
    risks,
    recommendations: planned,
    history: existing.slice(0, 6),
    wards,
    facility: {
      ...state.facility,
      health: Math.round(health * 10) / 10,
      open_tasks: state.tasks.filter((t) => ["created", "assigned", "accepted"].includes(t.status)).length,
      critical_alerts: risks.filter((c) => c.band === "critical").length,
      assets_available: state.inventory.reduce((a, i) => a + i.available, 0),
      assets_total: state.inventory.reduce((a, i) => a + i.total, 0),
      recommendations: planned.length,
      shortage_prevented: existing.filter((r) => r.status === "completed").length,
    },
    generated_at: now().toISOString(),
  };
}

export function pruneRecommendations(state: DashboardState): DashboardState {
  const active = new Set(state.recommendations.filter((r) => r.status === "open").map((r) => r.id));
  return {
    ...state,
    recommendations: state.recommendations.map((r) =>
      r.status === "open" && !active.has(r.id) ? { ...r, status: "dismissed" as const } : r,
    ),
  };
}

export function seedDemoState(): DashboardState {
  const inventory: InventoryItem[] = SEED_STOCK.map(([locationId, categoryId, total, available, baseline]) => {
    const loc = LOCATION[locationId];
    const cat = CATEGORY[categoryId];
    const busy = Math.max(0, total - available);
    return {
      location_id: locationId,
      location_name: loc.name,
      category_id: categoryId,
      category_name: cat.name,
      unit: cat.unit,
      total,
      available,
      in_use: Math.max(0, busy - (busy > 2 ? 1 : 0)),
      maintenance: busy > 2 ? 1 : 0,
      in_transit: 0,
      baseline_demand: baseline,
      last_2h_consumption: baseline,
      rolling_6h_mean: baseline,
      last_scan_at: iso(3 + (locationId.length % 4)),
      updated_at: iso(1),
    };
  });

  const tasks: Task[] = [
    {
      id: "tsk-seed-002",
      title: "Retrieve 2 portable monitors from Ward C for Ward B bed 7",
      description: "Telemetry requested for a post-operative patient.",
      status: "completed",
      priority: "P2",
      category_id: "portable-monitor",
      quantity: 2,
      from_location_id: "ward-c",
      from_location_name: "Ward C",
      to_location_id: "ward-b",
      to_location_name: "Ward B",
      assigned_to: "Nur Aisyah Rahman",
      assigned_role: "Logistics Technician",
      created_at: iso(14),
      assigned_at: iso(13),
      accepted_at: iso(11),
      completed_at: iso(4),
      eta_minutes: 11,
      sla_minutes: 20,
      recommendation_id: null,
    },
    {
      id: "tsk-seed-001",
      title: "Transfer 6 N95 respirators from Ward A to Emergency Department",
      description: "Morning restock before the 14:00 shift handover.",
      status: "completed",
      priority: "P2",
      category_id: "n95-mask",
      quantity: 6,
      from_location_id: "ward-a",
      from_location_name: "Ward A",
      to_location_id: "ed",
      to_location_name: "Emergency Department",
      assigned_to: "Daniel Lim",
      assigned_role: "Logistics Technician",
      created_at: iso(96),
      assigned_at: iso(94),
      accepted_at: iso(90),
      completed_at: iso(62),
      eta_minutes: 9,
      sla_minutes: 25,
      recommendation_id: null,
    },
  ];

  const events: OpsEvent[] = [
    ["rfid", "RFID gate W2 read 6 wheelchairs returning to Ward C store", "ward-c", "GATE-WC-02", 3],
    ["qr", "QR scan: infusion pump INF-WB-004 checked out to bed 12", "ward-b", "INF-WB-004", 7],
    ["rfid", "RFID gate ED-01 identified 3 oxygen cylinders leaving for Ward A", "ed", "GATE-ED-01", 12],
    ["task", "Task completed: restock N95 respirators to ED sub-store", "ed", null, 18],
    ["rfid", "RFID inventory sweep reconciled 41 assets across Ward A", "ward-a", "SWEEP-WA", 26],
    ["qr", "QR scan: wheelchair WCH-ED-002 returned to Emergency Department", "ed", "WCH-ED-002", 34],
  ].map(([kind, message, location, asset, minutes]) => ({
    id: `evt-seed-${minutes}`,
    kind: kind as OpsEvent["kind"],
    message: message as string,
    location_id: location as string,
    category_id: null,
    asset_code: (asset as string) ?? null,
    actor: null,
    latency_ms: 11 + ((minutes as number) % 5),
    network_profile: "5g",
    payload: {},
    created_at: iso(minutes as number),
  }));

  const base: DashboardState = {
    facility: {
      id: "FAC-01",
      name: "Ainxt General Hospital",
      code: "AGH",
      region: "Kuala Lumpur",
      beds: 104,
      health: 100,
      open_tasks: 1,
      critical_alerts: 0,
      assets_available: 0,
      assets_total: 0,
      recommendations: 0,
      shortage_prevented: 0,
    },
    wards: [],
    inventory,
    risks: [],
    recommendations: [],
    tasks,
    events,
    telemetry: {
      profile: "5g",
      label: "Private 5G SA slice",
      latency_ms: 11,
      p95_ms: 14.2,
      jitter_ms: 2.4,
      packet_loss: 0.0004,
      bandwidth_mbps: 870,
      connected_devices: 186,
      edge_node: "AGH-EDGE-01 (on-prem MEC)",
      reliability: 0.9993,
      last_sync_at: iso(0),
    },
    surges: [],
    generated_at: iso(0),
  };

  return computeState(base);
}
