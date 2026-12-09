"""Recommendation engine.

Not "move some stock somewhere": it solves for the *smallest* redistribution that
returns the receiving ward to a safe state, then proves it with the same risk
model that raised the alert. That is what makes the suggestion defensible to a
duty manager — and it is why the demo lands on exactly four wheelchairs.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from trackwise_ai.catalog import Category
from trackwise_ai.risk import HEALTHY_MAX, RiskBreakdown, RiskEngine

#: A plan must leave the receiving ward below this residual risk. 15 is used
#: rather than the 35 "healthy" band edge so that a single forecast error cannot
#: re-trigger the alert an hour later.
TARGET_RESIDUAL_RISK = 15.0

#: No donor may be pushed to (or past) this risk by a transfer. It is the same
#: gate the engine uses to open a plan (score >= 45), so a donor kept below it
#: cannot become the next shortage in the same refresh.
MAX_DONOR_RISK_AFTER = 45.0


@dataclass(frozen=True)
class Donor:
    location_id: str
    location_name: str
    available: int
    expected_demand: int
    safety_units: int = 1
    occupancy_ratio: float = 0.8
    velocity_ratio: float = 1.0
    freshness_minutes: float = 2.0

    @property
    def surplus(self) -> int:
        return max(0, self.available - self.expected_demand - self.safety_units)


@dataclass(frozen=True)
class RecommendationPlan:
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
    donor_risk_before: float
    donor_risk_after: float
    donor_available_before: int
    donor_available_after: int
    donor_expected_demand: int
    handling_minutes: int
    rationale: list[str] = field(default_factory=list)
    title: str = ""
    description: str = ""

    def as_dict(self) -> dict:
        return {
            "category_id": self.category_id,
            "category_name": self.category_name,
            "target_location_id": self.target_location_id,
            "target_location_name": self.target_location_name,
            "donor_location_id": self.donor_location_id,
            "donor_location_name": self.donor_location_name,
            "quantity": self.quantity,
            "unit": self.unit,
            "priority": self.priority,
            "confidence": round(self.confidence, 2),
            "risk_before": round(self.risk_before, 1),
            "risk_after": round(self.risk_after, 1),
            "coverage_before": round(self.coverage_before, 3),
            "coverage_after": round(self.coverage_after, 3),
            "available_before": self.available_before,
            "available_after": self.available_after,
            "expected_demand": self.expected_demand,
            "donor_risk_before": round(self.donor_risk_before, 1),
            "donor_risk_after": round(self.donor_risk_after, 1),
            "donor_available_before": self.donor_available_before,
            "donor_available_after": self.donor_available_after,
            "donor_expected_demand": self.donor_expected_demand,
            "handling_minutes": self.handling_minutes,
            "rationale": list(self.rationale),
            "title": self.title,
            "description": self.description,
        }


def _priority_for(risk: float) -> str:
    if risk >= 85:
        return "P1"
    if risk >= 70:
        return "P2"
    if risk >= HEALTHY_MAX:
        return "P3"
    return "P4"


def _donor_risk(category: Category, donor: Donor, available: int) -> RiskBreakdown:
    return RiskEngine.score(
        category,
        max(available, 0),
        donor.expected_demand,
        occupancy_ratio=donor.occupancy_ratio,
        velocity_ratio=donor.velocity_ratio,
        freshness_minutes=donor.freshness_minutes,
    )


def recommend_transfer(
    *,
    category: Category,
    target_location_id: str,
    target_location_name: str,
    available: int,
    expected_demand: int,
    donors: list[Donor],
    occupancy_ratio: float = 0.8,
    velocity_ratio: float = 1.0,
    freshness_minutes: float = 2.0,
) -> RecommendationPlan | None:
    risk_before = RiskEngine.score(
        category,
        available,
        expected_demand,
        occupancy_ratio=occupancy_ratio,
        velocity_ratio=velocity_ratio,
        freshness_minutes=freshness_minutes,
    )
    if risk_before.band == "healthy" or risk_before.score < 45:
        return None

    candidates: list[
        tuple[float, float, int, Donor, RiskBreakdown, RiskBreakdown, int]
    ] = []
    for donor in donors:
        if donor.location_id == target_location_id or donor.surplus <= 0:
            continue
        donor_before = _donor_risk(category, donor, donor.available)
        safe_qty = donor.surplus
        while (
            safe_qty > 0
            and _donor_risk(category, donor, donor.available - safe_qty).score
            >= MAX_DONOR_RISK_AFTER
        ):
            safe_qty -= 1
        if safe_qty <= 0:
            continue
        max_transfer = min(safe_qty, risk_before.shortage + category.safety_units)
        if max_transfer <= 0:
            continue
        best_qty = 0
        best_risk = risk_before.score
        for qty in range(1, max_transfer + 1):
            candidate = RiskEngine.score(
                category,
                available + qty,
                expected_demand,
                occupancy_ratio=occupancy_ratio,
                velocity_ratio=velocity_ratio,
                freshness_minutes=freshness_minutes,
            )
            best_qty, best_risk = qty, candidate.score
            if candidate.score <= TARGET_RESIDUAL_RISK:
                break
        donor_after = _donor_risk(category, donor, donor.available - best_qty)
        candidates.append(
            (
                best_risk,
                donor_after.score,
                -donor.surplus,
                donor,
                donor_before,
                donor_after,
                best_qty,
            )
        )

    if not candidates:
        return None

    # Best shortage relief wins; the safer donor breaks ties, then the bigger surplus.
    risk_after, _, _, donor, donor_before, donor_after, best_qty = min(
        candidates, key=lambda c: (c[0], c[1], c[2])
    )
    coverage_after = (available + best_qty) / max(expected_demand, 1)

    rationale = [
        f"Coverage {risk_before.coverage:.0%} -> {coverage_after:.0%} "
        f"({available} -> {available + best_qty} of {expected_demand} forecast)",
        f"Risk {risk_before.score:.0f}% -> {risk_after:.0f}% using the same calibrated model",
        f"Donor {donor.location_name} stays safe: {donor_before.score:.0f}% -> "
        f"{donor_after.score:.0f}% risk "
        f"({donor.available} -> {donor.available - best_qty} available)",
    ]
    if occupancy_ratio >= 0.88:
        rationale.append(f"Occupancy {occupancy_ratio:.0%} — surge conditions persist for ~2h")

    confidence = min(
        0.95,
        0.62
        + 0.18 * min(1.0, donor.surplus / max(best_qty, 1))
        + 0.07 * min(1.0, (risk_before.score - risk_after) / 50.0)
        + (0.05 if freshness_minutes < 12 else 0.0)
        + 0.05
        * min(
            1.0,
            max(0.0, (MAX_DONOR_RISK_AFTER - donor_after.score) / MAX_DONOR_RISK_AFTER),
        ),
    )

    title = (
        f"Transfer {best_qty} {category.name.lower()} "
        f"from {donor.location_name} to {target_location_name}"
    )
    description = (
        f"{target_location_name} is projected to need {expected_demand} {category.unit} "
        f"and holds {available}. Moving {best_qty} {category.unit} restores "
        f"{coverage_after:.0%} coverage and drops risk from "
        f"{risk_before.score:.0f}% to {risk_after:.0f}%."
    )

    return RecommendationPlan(
        category_id=category.id,
        category_name=category.name,
        target_location_id=target_location_id,
        target_location_name=target_location_name,
        donor_location_id=donor.location_id,
        donor_location_name=donor.location_name,
        quantity=best_qty,
        unit=category.unit,
        priority=_priority_for(risk_before.score),
        confidence=confidence,
        risk_before=risk_before.score,
        risk_after=risk_after,
        coverage_before=risk_before.coverage,
        coverage_after=coverage_after,
        available_before=available,
        available_after=available + best_qty,
        expected_demand=expected_demand,
        donor_risk_before=donor_before.score,
        donor_risk_after=donor_after.score,
        donor_available_before=donor.available,
        donor_available_after=donor.available - best_qty,
        donor_expected_demand=donor.expected_demand,
        handling_minutes=category.handling_minutes * best_qty,
        rationale=rationale,
        title=title,
        description=description,
    )
