"""Demo controls.

These endpoints exist so the centrepiece scenario can be driven deterministically
from the UI (or from `demo/surge.py` over the network) without fake front-end
state. They are thin wrappers around the same engine the product uses.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.deps import get_engine
from app.schemas import DashboardState, NetworkTelemetry, SurgeRequest
from app.services.telemetry import PROFILES, telemetry

router = APIRouter(prefix="/demo", tags=["demo"])


@router.post("/surge", response_model=DashboardState)
async def trigger_surge(payload: SurgeRequest) -> DashboardState:
    try:
        return await get_engine().set_surge(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/surge/clear", response_model=DashboardState)
async def clear_surge(location_id: str | None = None) -> DashboardState:
    return await get_engine().clear_surge(location_id)


@router.post("/reset", response_model=DashboardState)
async def reset_scenario() -> DashboardState:
    engine = get_engine()
    state = engine.engine_reset()
    telemetry.set_profile("5g")
    await engine.publish(state, notice="Scenario reset — baseline restored")
    return state


@router.get("/profiles")
def profiles() -> dict:
    return {"active": telemetry.profile, "profiles": PROFILES}


@router.post("/network/{profile}", response_model=NetworkTelemetry)
def set_network(profile: str) -> NetworkTelemetry:
    if profile not in PROFILES:
        raise HTTPException(status_code=400, detail="unknown network profile")
    telemetry.set_profile(profile)
    return telemetry.stats()
