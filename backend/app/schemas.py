"""Pydantic contracts shared by the API, the store and the AI engine."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

TaskStatus = Literal["created", "assigned", "accepted", "completed", "cancelled"]
RiskBand = Literal["healthy", "at_risk", "critical"]
AssetStatus = Literal["available", "in_use", "in_transit", "cleaning", "maintenance"]


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class InventoryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    location_id: str
    location_name: str
    category_id: str
    category_name: str
    unit: str
    total: int
    available: int
    in_use: int = 0
    maintenance: int = 0
    cleaning: int = 0
    in_transit: int = 0
    baseline_demand: int = 0
    last_2h_consumption: int = 0
    rolling_6h_mean: float = 0.0
    last_scan_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)

    @property
    def key(self) -> str:
        return f"{self.location_id}:{self.category_id}"

    @property
    def utilization(self) -> float:
        return 0.0 if self.total == 0 else round((self.total - self.available) / self.total, 3)


class RiskCell(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    location_id: str
    location_name: str
    category_id: str
    category_name: str
    score: float
    band: RiskBand
    available: int
    expected_demand: int
    coverage: float
    shortage: int
    confidence: float
    forecast_confidence: float = 0.0
    time_to_stockout_hours: float | None = None
    velocity_ratio: float = 1.0
    demand_source: str = "model"
    explanation: str = ""
    contributions: list[str] = Field(default_factory=list)
    drivers: list[str] = Field(default_factory=list)
    computed_at: datetime = Field(default_factory=utcnow)


class Recommendation(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    category_id: str
    category_name: str
    target_location_id: str
    target_location_name: str
    donor_location_id: str
    donor_location_name: str
    quantity: int
    unit: str
    priority: str
    confidence: float
    risk_before: float
    risk_after: float
    coverage_before: float
    coverage_after: float
    available_before: int
    available_after: int
    expected_demand: int
    donor_risk_before: float = 0.0
    donor_risk_after: float = 0.0
    donor_available_before: int = 0
    donor_available_after: int = 0
    donor_expected_demand: int = 0
    handling_minutes: int
    rationale: list[str] = Field(default_factory=list)
    title: str
    description: str
    status: Literal["open", "accepted", "completed", "dismissed"] = "open"
    task_id: str | None = None
    created_at: datetime = Field(default_factory=utcnow)


class Task(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    description: str = ""
    status: TaskStatus = "created"
    priority: str = "P2"
    category_id: str
    quantity: int
    from_location_id: str
    from_location_name: str
    to_location_id: str
    to_location_name: str
    assigned_to: str | None = None
    assigned_role: str = "Logistics Technician"
    created_at: datetime = Field(default_factory=utcnow)
    assigned_at: datetime | None = None
    accepted_at: datetime | None = None
    completed_at: datetime | None = None
    eta_minutes: int = 12
    sla_minutes: int = 20
    recommendation_id: str | None = None


class Event(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    kind: Literal["rfid", "qr", "task", "risk", "transfer", "system"]
    message: str
    location_id: str | None = None
    category_id: str | None = None
    asset_code: str | None = None
    actor: str | None = None
    latency_ms: float = 0.0
    network_profile: str = "5g"
    payload: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=utcnow)


class Asset(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    code: str
    type: str
    category_id: str
    location_id: str
    location_name: str
    status: AssetStatus
    last_seen_at: datetime = Field(default_factory=utcnow)


class AssetAdjust(BaseModel):
    asset_code: str
    status: AssetStatus
    location_id: str | None = None


class NetworkTelemetry(BaseModel):
    profile: str
    label: str
    latency_ms: int
    p95_ms: float
    jitter_ms: float
    packet_loss: float
    bandwidth_mbps: float
    connected_devices: int
    edge_node: str
    reliability: float
    last_sync_at: datetime = Field(default_factory=utcnow)


class FacilitySummary(BaseModel):
    id: str
    name: str
    code: str
    region: str
    beds: int
    health: float
    open_tasks: int
    critical_alerts: int
    assets_available: int
    assets_total: int
    recommendations: int
    shortage_prevented: int


class WardView(BaseModel):
    id: str
    name: str
    kind: str
    beds: int
    occupancy_ratio: float
    x: float
    y: float
    w: float
    h: float
    risk: float
    band: RiskBand
    available: int
    expected_demand: int
    critical_categories: int
    top_category: str | None = None


class DashboardState(BaseModel):
    facility: FacilitySummary
    wards: list[WardView]
    inventory: list[InventoryItem]
    risks: list[RiskCell]
    recommendations: list[Recommendation]
    history: list[Recommendation] = Field(default_factory=list)
    tasks: list[Task]
    events: list[Event]
    telemetry: NetworkTelemetry
    surges: list[dict[str, Any]]
    generated_at: datetime = Field(default_factory=utcnow)


class TaskCreate(BaseModel):
    recommendation_id: str | None = None
    title: str | None = None
    description: str = ""
    priority: str | None = None
    category_id: str | None = None
    quantity: int | None = Field(default=None, ge=1)
    from_location_id: str | None = None
    to_location_id: str | None = None
    assigned_to: str | None = None
    sla_minutes: int = Field(default=20, gt=0)


class TaskPatch(BaseModel):
    status: TaskStatus | None = None
    assigned_to: str | None = None


class ScanEvent(BaseModel):
    """One physical unit per scan: the ledger is per-unit, so there is no quantity."""

    kind: Literal["rfid", "qr"] = "rfid"
    location_id: str
    category_id: str
    asset_code: str | None = None
    direction: Literal["consume", "return", "transfer_out", "transfer_in"] = "consume"
    actor: str | None = None


class PredictRequest(BaseModel):
    category_id: str
    location_id: str
    arrivals_2h: float | None = Field(default=None, ge=0, le=500)
    occupancy_ratio: float | None = Field(default=None, ge=0, le=1.2)


class PredictResponse(BaseModel):
    category_id: str
    location_id: str
    forecast: dict[str, Any]
    risk: dict[str, Any]
    recommendation: dict[str, Any] | None = None


class SurgeRequest(BaseModel):
    location_id: str = "ward-b"
    arrivals_2h: float = Field(default=30, ge=0, le=500)
    label: str = "Patient surge — Ward B"
