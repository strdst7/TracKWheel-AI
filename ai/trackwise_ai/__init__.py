"""
TrackWise AI — prediction, risk scoring and recommendation engine.

The backend imports this package directly (see `backend/app/services/engine.py`),
so the same maths that is exercised by the training script is the maths that
serves the API. No notebook, no drift.
"""

from trackwise_ai.catalog import CATEGORIES, FACILITY, LOCATIONS, Category, Location
from trackwise_ai.forecast import ForecastInput, ForecastResult, DemandForecaster
from trackwise_ai.recommend import RecommendationPlan, recommend_transfer
from trackwise_ai.risk import RiskBreakdown, RiskEngine, risk_band

__all__ = [
    "CATEGORIES",
    "FACILITY",
    "LOCATIONS",
    "Category",
    "Location",
    "ForecastInput",
    "ForecastResult",
    "DemandForecaster",
    "RiskBreakdown",
    "RiskEngine",
    "risk_band",
    "RecommendationPlan",
    "recommend_transfer",
]
