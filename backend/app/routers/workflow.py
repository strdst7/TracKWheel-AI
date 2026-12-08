"""Write APIs: workforce tasks, RFID/QR ingestion and ad-hoc prediction."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.deps import get_engine
from app.schemas import (
    Asset,
    AssetAdjust,
    DashboardState,
    PredictRequest,
    PredictResponse,
    ScanEvent,
    Task,
    TaskCreate,
    TaskPatch,
)

router = APIRouter(tags=["workflow"])


@router.post("/tasks", response_model=Task, status_code=201)
async def create_task(payload: TaskCreate) -> Task:
    try:
        return await get_engine().create_task(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.patch("/tasks/{task_id}", response_model=Task)
async def patch_task(task_id: str, payload: TaskPatch) -> Task:
    try:
        return await get_engine().update_task(task_id, payload)
    except ValueError as exc:
        message = str(exc)
        code = 404 if "not found" in message else 400
        raise HTTPException(status_code=code, detail=message) from exc


@router.post("/events/scan", response_model=DashboardState)
async def scan(payload: ScanEvent) -> DashboardState:
    try:
        return await get_engine().ingest(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/assets/adjust", response_model=Asset)
async def adjust_asset(payload: AssetAdjust) -> Asset:
    try:
        return await get_engine().adjust_asset(payload)
    except ValueError as exc:
        code = 404 if "not found" in str(exc) else 400
        raise HTTPException(status_code=code, detail=str(exc)) from exc


@router.post("/predict", response_model=PredictResponse)
def predict(payload: PredictRequest) -> PredictResponse:
    try:
        return get_engine().predict(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
