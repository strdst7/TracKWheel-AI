from __future__ import annotations

import pytest

from trackwise_ai.catalog import CATEGORY_BY_ID
from trackwise_ai.forecast import DemandForecaster, ForecastInput
from trackwise_ai.risk import RiskEngine


def test_explanation_answers_why_for_the_golden_point():
    breakdown = RiskEngine.score(CATEGORY_BY_ID["wheelchair"], 8, 15)

    assert "Risk 91%" in breakdown.explanation
    assert "8 available" in breakdown.explanation
    assert "15 expected" in breakdown.explanation
    assert "7 units short" in breakdown.explanation


def test_history_driver_appears_when_history_is_supplied():
    breakdown = RiskEngine.score(
        CATEGORY_BY_ID["wheelchair"],
        8,
        15,
        observed_consumption_2h=4,
        baseline_demand_2h=10,
    )

    assert "2h consumption 4 vs 10 baseline" in breakdown.drivers


def test_confidence_is_bounded():
    breakdown = RiskEngine.score(CATEGORY_BY_ID["wheelchair"], 8, 15)

    assert 0.35 <= breakdown.confidence <= 0.99


def test_risk_curve_matches_the_documented_golden_values():
    cat = CATEGORY_BY_ID["wheelchair"]

    critical = RiskEngine.score(cat, 8, 15)
    assert critical.score == pytest.approx(91, abs=0.5)
    assert critical.band == "critical"

    healthy = RiskEngine.score(cat, 12, 15)
    assert healthy.score == pytest.approx(11, abs=0.5)
    assert healthy.band == "healthy"


def test_risk_is_monotonic_and_bounded():
    cat = CATEGORY_BY_ID["wheelchair"]
    scores = [RiskEngine.score(cat, available, 15).score for available in range(0, 31)]

    # More available units can never raise the score.
    assert all(later <= earlier for earlier, later in zip(scores, scores[1:]))
    assert all(0 <= score <= 99 for score in scores)
    assert scores[0] >= 97


def test_calibration_constants_are_locked():
    cat = CATEGORY_BY_ID["wheelchair"]

    # The pitch numbers (8/15 -> 91, 12/15 -> 11) depend on these constants.
    assert cat.risk_midpoint == pytest.approx(0.673)
    assert cat.risk_steepness == pytest.approx(16.5)


def test_forecast_confidence_is_bounded_and_reported():
    result = DemandForecaster().forecast(
        ForecastInput(category=CATEGORY_BY_ID["wheelchair"], occupancy_ratio=0.9)
    )

    assert result.expected_demand >= 1
    assert 0 < result.confidence <= 1
    assert result.backend in {"heuristic", "xgboost", "sklearn-hgb"}
