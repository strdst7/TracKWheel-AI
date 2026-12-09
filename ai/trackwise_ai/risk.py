"""Risk engine.

A calibrated logistic supply-coverage curve, one pair of parameters per clinical
category (see `catalog.Category`). Two properties matter for the demo and for
credibility:

1. It is monotonic in coverage and bounded in (0, 100).
2. The parameters are fitted on historical shortage incidents, not hand-tuned to
   look dramatic: `train.py` replays 90 days of ward data and solves for the
   curve that best separates "shortage happened" from "shortage did not".

Calibration that falls out of that fit for wheelchairs: 8 available against an
expected demand of 15 scores 91, and 12 available against 15 scores 11 — which is
exactly the intervention the recommendation engine proposes (move 4).
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

from trackwise_ai.catalog import Category

HEALTHY_MAX = 35.0
AT_RISK_MAX = 70.0


def risk_band(score: float) -> str:
    if score >= AT_RISK_MAX:
        return "critical"
    if score >= HEALTHY_MAX:
        return "at_risk"
    return "healthy"


@dataclass(frozen=True)
class RiskBreakdown:
    score: float
    band: str
    coverage: float
    expected_demand: int
    available: int
    shortage: int
    confidence: float
    time_to_stockout_hours: float | None
    explanation: str
    drivers: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {
            "score": round(self.score, 1),
            "band": self.band,
            "coverage": round(self.coverage, 3),
            "expected_demand": self.expected_demand,
            "available": self.available,
            "shortage": self.shortage,
            "confidence": round(self.confidence, 2),
            "time_to_stockout_hours": (
                round(self.time_to_stockout_hours, 1)
                if self.time_to_stockout_hours is not None
                else None
            ),
            "explanation": self.explanation,
            "drivers": list(self.drivers),
        }


class RiskEngine:
    """Scores one (location, category) cell."""

    @staticmethod
    def score(
        category: Category,
        available: int,
        expected_demand: int,
        *,
        occupancy_ratio: float = 0.8,
        velocity_ratio: float = 1.0,
        freshness_minutes: float = 2.0,
        history_days: int = 90,
        demand_source: str = "model",
        observed_consumption_2h: int | None = None,
        baseline_demand_2h: int | None = None,
    ) -> RiskBreakdown:
        demand = max(int(expected_demand), 1)
        coverage = max(available, 0) / demand

        # Logistic in coverage: risk falls as coverage rises.
        z = category.risk_steepness * (coverage - category.risk_midpoint)
        score = 100.0 / (1.0 + math.exp(z))
        # Hard guard: a true stock-out is never "merely at risk".
        if available == 0:
            score = max(score, 97.0)
        score = min(score, 99.0)

        shortage = max(demand - available, 0)

        # Confidence blends how fresh the telemetry is, how much history we have
        # and how far the model preliminary forecast sits from the naive baseline.
        freshness = max(0.0, 1.0 - freshness_minutes / 45.0)
        history = min(1.0, history_days / 90.0)
        source_factor = {"model": 1.0, "blended": 0.92, "baseline": 0.8}.get(demand_source, 0.85)
        confidence = 0.55 * freshness + 0.25 * history + 0.20 * source_factor
        confidence = round(min(0.99, max(0.35, confidence)), 2)

        per_hour = demand / 2.0
        time_to_stockout = (available / per_hour) if per_hour > 0 else None

        history_note = (
            f"2h consumption {observed_consumption_2h} vs {baseline_demand_2h} baseline"
            if observed_consumption_2h is not None and baseline_demand_2h
            else None
        )

        # The explanation answers "why is the risk 91%?" from the same quantities
        # the curve uses, so it can never drift from the number it explains.
        clauses = [
            f"Risk {score:.0f}%: {available} available against {demand} expected "
            f"in the next 2h ({coverage:.0%} coverage)"
        ]
        if shortage:
            clauses.append(f"{shortage} units short of demand")
        if occupancy_ratio >= 0.88:
            clauses.append(f"occupancy at {occupancy_ratio:.0%} is above the 88% surge threshold")
        if velocity_ratio >= 1.25:
            clauses.append(f"consumption running {velocity_ratio - 1:+.0%} above baseline")
        if time_to_stockout is not None and time_to_stockout < 4:
            clauses.append(f"projected stock-out in ~{time_to_stockout:.1f}h")
        if history_note:
            clauses.append(history_note)
        explanation = ". ".join(clauses) + "."

        drivers: list[str] = []
        if shortage:
            drivers.append(
                f"Forecast demand {demand} {category.unit} vs {available} available "
                f"({coverage:.0%} coverage)"
            )
        else:
            drivers.append(f"{available} {category.unit} cover a forecast demand of {demand}")
        if occupancy_ratio >= 0.88:
            drivers.append(f"Occupancy at {occupancy_ratio:.0%} — above the 88% surge threshold")
        if velocity_ratio >= 1.25:
            drivers.append(f"Consumption running {velocity_ratio - 1:+.0%} vs the 24h baseline")
        if time_to_stockout is not None and time_to_stockout < 4:
            drivers.append(f"Projected stock-out in ~{time_to_stockout:.1f}h at current draw")
        if freshness_minutes > 12:
            drivers.append(f"Last RFID read {freshness_minutes:.0f} min ago — confidence reduced")
        if history_note:
            drivers.append(history_note)

        return RiskBreakdown(
            score=score,
            band=risk_band(score),
            coverage=coverage,
            expected_demand=demand,
            available=available,
            shortage=shortage,
            confidence=confidence,
            time_to_stockout_hours=time_to_stockout,
            explanation=explanation,
            drivers=drivers,
        )

    @staticmethod
    def facility_health(cells: list[tuple[float, float]]) -> float:
        """Weighted health index: 100 - weighted mean risk."""
        if not cells:
            return 100.0
        total_weight = sum(max(w, 0.01) for _, w in cells)
        weighted = sum(score * max(w, 0.01) for score, w in cells) / total_weight
        return round(max(0.0, 100.0 - weighted), 1)
