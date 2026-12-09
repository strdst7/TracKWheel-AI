import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { wardOccupancy } from "@/db/schema";
import { asc } from "drizzle-orm";
import { adjustOccupancy, ensureSeeded } from "@/lib/hospital-service";
import { demandFromOccupancy, isSurge } from "@/lib/readers";
import { HOSPITAL_ZONES, type HospitalZone } from "@/lib/ai-engine";

export const dynamic = "force-dynamic";

/** Live patient occupancy per zone (ADT / bed-management integration point). */
export async function GET() {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(wardOccupancy)
      .orderBy(asc(wardOccupancy.id));
    return NextResponse.json(
      rows.map((o) => ({
        ...o,
        derivedDemand: demandFromOccupancy(o),
        surge: isSurge(o),
      }))
    );
  } catch (error) {
    console.error("GET /api/occupancy error:", error);
    return NextResponse.json(
      { error: "Failed to fetch occupancy" },
      { status: 500 }
    );
  }
}

/** Push an occupancy change (e.g. admissions pending) and let the AI re-forecast. */
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const location = String(body.location ?? "");
    if (!HOSPITAL_ZONES.includes(location as HospitalZone)) {
      return NextResponse.json({ error: "Unknown zone" }, { status: 400 });
    }
    const updated = await adjustOccupancy({
      location: location as HospitalZone,
      pendingAdmissionsDelta: Number(body.pendingAdmissionsDelta ?? 0),
      occupiedBedsDelta: Number(body.occupiedBedsDelta ?? 0),
      expectedDischargesDelta: Number(body.expectedDischargesDelta ?? 0),
    });
    if (!updated) {
      return NextResponse.json({ error: "Zone not found" }, { status: 404 });
    }
    return NextResponse.json({
      ...updated,
      derivedDemand: demandFromOccupancy(updated),
      surge: isSurge(updated),
    });
  } catch (error) {
    console.error("PATCH /api/occupancy error:", error);
    return NextResponse.json(
      { error: "Failed to update occupancy" },
      { status: 500 }
    );
  }
}
