import type { HospitalZone } from "./ai-engine";

/** Reader sites that are not wards. Assets seen here are in transit or leaving the building. */
export type ReaderSite =
  | "Elevator Lobby L2"
  | "ED Ambulance Bay"
  | "Main Gate";

export type AssetLocation = HospitalZone | ReaderSite;

export const READER_SITES: ReaderSite[] = [
  "Elevator Lobby L2",
  "ED Ambulance Bay",
  "Main Gate",
];

/** Readers where an asset must have a transfer order; otherwise it is an unauthorized exit. */
export const CONTROLLED_EXITS: ReaderSite[] = ["Main Gate", "ED Ambulance Bay"];

export interface ReaderNode {
  readerId: string;
  gatewayId: string;
  location: AssetLocation;
  placement: string;
  kind: "ward" | "transit" | "exit";
}

/** One UHF RFID reader per doorway, each on a short Ethernet patch into a 5G indoor gateway. */
export const READER_NETWORK: ReaderNode[] = [
  { readerId: "UHF-WA-DOOR", gatewayId: "5G-GW-A1", location: "Ward A", placement: "Ward A doorway", kind: "ward" },
  { readerId: "UHF-WB-DOOR", gatewayId: "5G-GW-B1", location: "Ward B", placement: "Ward B doorway", kind: "ward" },
  { readerId: "UHF-WC-DOOR", gatewayId: "5G-GW-C1", location: "Ward C", placement: "Ward C doorway", kind: "ward" },
  { readerId: "UHF-ED-DOOR", gatewayId: "5G-GW-ED1", location: "Emergency Department", placement: "ED triage entrance", kind: "ward" },
  { readerId: "UHF-LIFT-L2", gatewayId: "5G-GW-L2", location: "Elevator Lobby L2", placement: "Level 2 elevator lobby", kind: "transit" },
  { readerId: "UHF-AMB-BAY", gatewayId: "5G-GW-AMB", location: "ED Ambulance Bay", placement: "Ambulance bay doors", kind: "exit" },
  { readerId: "UHF-MAIN-GATE", gatewayId: "5G-GW-GATE", location: "Main Gate", placement: "Main entrance gate", kind: "exit" },
];

export function readerFor(location: string): ReaderNode {
  return (
    READER_NETWORK.find((r) => r.location === location) ?? READER_NETWORK[4]
  );
}

export function isReaderSite(location: string): location is ReaderSite {
  return (READER_SITES as string[]).includes(location);
}

/**
 * Wheelchair demand derived from live occupancy.
 * Every pending admission and discharge needs a chair for the move,
 * plus ~1 chair per 10 occupied beds for in-ward mobility.
 */
export function demandFromOccupancy(o: {
  occupiedBeds: number;
  pendingAdmissions: number;
  expectedDischarges: number;
}): number {
  return Math.max(
    1,
    Math.round(o.pendingAdmissions + o.expectedDischarges + o.occupiedBeds * 0.1)
  );
}

/** A zone is in surge when admissions pending exceed what its free beds can absorb. */
export function isSurge(o: {
  bedCapacity: number;
  occupiedBeds: number;
  pendingAdmissions: number;
}): boolean {
  const freeBeds = Math.max(0, o.bedCapacity - o.occupiedBeds);
  return o.pendingAdmissions >= 6 || (o.pendingAdmissions > freeBeds && o.pendingAdmissions >= 3);
}
