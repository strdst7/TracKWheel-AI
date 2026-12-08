from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.deps import get_engine
from app.routers import demo, read, workflow, ws
from app.services.simulator import simulator
from trackwise_ai.catalog import CATEGORIES, FACILITY, LOCATIONS

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    engine = get_engine()
    await engine.bootstrap()
    if settings.simulator_enabled:
        simulator.start()
    logging.getLogger("trackwise").info(
        "TrackWise AI ready — store=%s model=%s", type(engine.store).__name__, engine.forecaster.backend
    )
    yield
    await simulator.stop()


app = FastAPI(
    title="TrackWise AI",
    description=(
        "Real-time goods and inventory tracking with shortage prediction, "
        "calibrated risk scoring and workforce coordination."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (read.router, workflow.router, demo.router, ws.router):
    app.include_router(router)
    app.include_router(router, prefix="/api")


@app.get("/health", tags=["ops"])
@app.get("/api/health", tags=["ops"])
def health() -> dict:
    return {"status": "ok", "environment": settings.environment, "store": settings.store}


@app.get("/api/meta", tags=["ops"])
def meta() -> dict:
    engine = get_engine()
    return {
        "facility": FACILITY,
        "locations": [loc.__dict__ for loc in LOCATIONS],
        "categories": [cat.__dict__ for cat in CATEGORIES],
        "ai": {
            "backend": engine.forecaster.backend,
            "metrics": engine.forecaster.metrics,
            "model": "gradient-boosted routine-demand regression + calibrated logistic risk curve",
            "risk_thresholds": {"healthy": "<35", "at_risk": "35-70", "critical": ">=70"},
        },
        "network": engine.network().model_dump(mode="json"),
    }
