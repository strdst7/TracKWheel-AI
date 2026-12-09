export type RiskBand = "healthy" | "at_risk" | "critical";
export type TaskStatus = "created" | "assigned" | "accepted" | "completed" | "cancelled";
export type AssetStatus = "available" | "in_use" | "in_transit" | "cleaning" | "maintenance";

export interface InventoryItem {
  location_id: string;
  location_name: string;
  category_id: string;
  category_name: string;
  unit: string;
  total: number;
  available: number;
  in_use: number;
  maintenance: number;
  cleaning: number;
  in_transit: number;
  baseline_demand: number;
  last_2h_consumption: number;
  rolling_6h_mean: number;
  last_scan_at: string;
  updated_at: string;
}

export interface RiskCell {
  location_id: string;
  location_name: string;
  category_id: string;
  category_name: string;
  score: number;
  band: RiskBand;
  available: number;
  expected_demand: number;
  coverage: number;
  shortage: number;
  /** Risk confidence: how much the score can be trusted given scan freshness. */
  confidence: number;
  /** Forecast confidence: how much the demand forecast can be trusted. */
  forecast_confidence: number;
  time_to_stockout_hours: number | null;
  velocity_ratio: number;
  demand_source: string;
  /** Plain-language explanation of why the score is what it is. */
  explanation: string;
  /** Individual model factors with their direction and weight. */
  contributions: string[];
  drivers: string[];
  computed_at: string;
}

export interface Recommendation {
  id: string;
  category_id: string;
  category_name: string;
  target_location_id: string;
  target_location_name: string;
  donor_location_id: string;
  donor_location_name: string;
  quantity: number;
  unit: string;
  priority: string;
  confidence: number;
  risk_before: number;
  risk_after: number;
  coverage_before: number;
  coverage_after: number;
  available_before: number;
  available_after: number;
  expected_demand: number;
  donor_risk_before: number;
  donor_risk_after: number;
  donor_available_before: number;
  donor_available_after: number;
  donor_expected_demand: number;
  handling_minutes: number;
  rationale: string[];
  title: string;
  description: string;
  status: "open" | "accepted" | "completed" | "dismissed";
  task_id: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: string;
  category_id: string;
  quantity: number;
  from_location_id: string;
  from_location_name: string;
  to_location_id: string;
  to_location_name: string;
  assigned_to: string | null;
  assigned_role: string;
  created_at: string;
  assigned_at: string | null;
  accepted_at: string | null;
  completed_at: string | null;
  eta_minutes: number;
  sla_minutes: number;
  recommendation_id: string | null;
}

export interface OpsEvent {
  id: string;
  kind: "rfid" | "qr" | "task" | "risk" | "transfer" | "system";
  message: string;
  location_id: string | null;
  category_id: string | null;
  asset_code: string | null;
  actor: string | null;
  latency_ms: number;
  network_profile: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface Asset {
  code: string;
  type: string;
  category_id: string;
  location_id: string;
  location_name: string;
  status: AssetStatus;
  last_seen_at: string;
}

export interface AssetAdjust {
  asset_code: string;
  status: AssetStatus;
  location_id?: string | null;
}

export interface NetworkTelemetry {
  profile: string;
  label: string;
  latency_ms: number;
  p95_ms: number;
  jitter_ms: number;
  packet_loss: number;
  bandwidth_mbps: number;
  connected_devices: number;
  edge_node: string;
  reliability: number;
  last_sync_at: string;
}

export interface FacilitySummary {
  id: string;
  name: string;
  code: string;
  region: string;
  beds: number;
  health: number;
  open_tasks: number;
  critical_alerts: number;
  assets_available: number;
  assets_total: number;
  recommendations: number;
  shortage_prevented: number;
}

export interface WardView {
  id: string;
  name: string;
  kind: string;
  beds: number;
  occupancy_ratio: number;
  x: number;
  y: number;
  w: number;
  h: number;
  risk: number;
  band: RiskBand;
  available: number;
  expected_demand: number;
  critical_categories: number;
  top_category: string | null;
}

export interface SurgeState {
  location_id: string;
  label: string;
  arrivals_2h: number;
}

export interface DashboardState {
  facility: FacilitySummary;
  wards: WardView[];
  inventory: InventoryItem[];
  risks: RiskCell[];
  recommendations: Recommendation[];
  /** Recently closed plans (completed / dismissed) for the audit trail. */
  history?: Recommendation[];
  tasks: Task[];
  events: OpsEvent[];
  telemetry: NetworkTelemetry;
  surges: SurgeState[];
  generated_at: string;
}

export type Mode = "live" | "offline";
