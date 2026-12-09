from __future__ import annotations

from trackwise_ai.catalog import CATEGORY_BY_ID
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
