from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.deps import get_engine
from app.routers import demo, read, workflow, ws
from app.services.simulator import simulator
from trackwise_ai.catalog import CATEGORIES, CATEGORY_BY_ID, FACILITY, LOCATIONS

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

origins = settings.origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    # Starlette reflects the request Origin and sends credentials when the
    # wildcard is combined with allow_credentials, letting any site make
    # credentialed cross-origin calls. Credentials are only safe with an
    # explicit origin list.
    allow_credentials=origins != ["*"],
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
            "golden_values": {
                "surge": {"available": 8, "expected_demand": 15, "risk": 91},
                "after_transfer": {"available": 12, "expected_demand": 15, "risk": 11},
            },
            "calibration": {
                "risk_midpoint": CATEGORY_BY_ID["wheelchair"].risk_midpoint,
                "risk_steepness": CATEGORY_BY_ID["wheelchair"].risk_steepness,
            },
        },
        "network": engine.network().model_dump(mode="json"),
    }
