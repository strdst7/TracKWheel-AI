/**
 * Display metadata shared across the frontend.
 *
 * The domain engine (demand forecast, risk curve, planner, demo seeding) lives
 * in the backend (`ai/trackwise_ai`) and reaches the browser as a complete
 * `DashboardState` snapshot. This module only carries the facility layout used
 * for labels, ordering and twin geometry - it never computes domain numbers.
 */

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
