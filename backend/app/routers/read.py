"""Read APIs: everything the dashboard, inventory and twin screens need."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.deps import get_engine
from app.schemas import (
    Asset,
    DashboardState,
    Event,
    InventoryItem,
    NetworkTelemetry,
    Recommendation,
    RiskCell,
    Task,
)

router = APIRouter(tags=["read"])


@router.get("/facility", response_model=DashboardState)
def facility_state() -> DashboardState:
    return get_engine().state()


@router.get("/inventory", response_model=list[InventoryItem])
def inventory(location_id: str | None = None, category_id: str | None = None) -> list[InventoryItem]:
    items = get_engine().state().inventory
    if location_id:
        items = [i for i in items if i.location_id == location_id]
    if category_id:
        items = [i for i in items if i.category_id == category_id]
    return items


@router.get("/assets", response_model=list[Asset])
def assets(
    location_id: str | None = None,
    category_id: str | None = None,
    status: str | None = None,
    limit: int = Query(120, ge=1, le=500),
) -> list[Asset]:
    rows = get_engine().store.snapshot().assets
    if location_id:
        rows = [a for a in rows if a.location_id == location_id]
    if category_id:
        rows = [a for a in rows if a.category_id == category_id]
    if status:
        rows = [a for a in rows if a.status == status]
    return rows[:limit]


@router.get("/risks", response_model=list[RiskCell])
def risks(band: str | None = None) -> list[RiskCell]:
    cells = get_engine().state().risks
    if band:
        cells = [c for c in cells if c.band == band]
    return cells


@router.get("/recommendations", response_model=list[Recommendation])
def recommendations(status: str = "open") -> list[Recommendation]:
    recs = get_engine().store.snapshot().recommendations
    if status != "all":
        recs = [r for r in recs if r.status == status]
    return recs


@router.get("/tasks", response_model=list[Task])
def tasks(status: str | None = None) -> list[Task]:
    rows = get_engine().state().tasks
    if status:
        rows = [t for t in rows if t.status == status]
    return rows


@router.get("/events", response_model=list[Event])
def events(limit: int = Query(30, ge=1, le=200)) -> list[Event]:
    return get_engine().store.snapshot(limit).events


@router.get("/telemetry", response_model=NetworkTelemetry)
def telemetry() -> NetworkTelemetry:
    return get_engine().network()
