from __future__ import annotations

import pytest

from trackwise_ai.catalog import CATEGORY_BY_ID
from trackwise_ai.recommend import (
    MAX_DONOR_RISK_AFTER,
    TARGET_RESIDUAL_RISK,
    Donor,
    recommend_transfer,
)
from trackwise_ai.risk import RiskEngine

CAT = CATEGORY_BY_ID["wheelchair"]


def _donor(location_id: str, available: int, expected: int, **kw) -> Donor:
    return Donor(
        location_id=location_id,
        location_name=location_id.title(),
        available=available,
        expected_demand=expected,
        safety_units=CAT.safety_units,
        **kw,
    )


def _plan(target_available: int, target_expected: int, donors: list[Donor]):
    return recommend_transfer(
        category=CAT,
        target_location_id="ward-b",
        target_location_name="Ward B",
        available=target_available,
        expected_demand=target_expected,
        donors=donors,
    )


def test_plan_exposes_both_projections():
    plan = _plan(8, 15, [_donor("ward-c", 18, 9)])

    assert plan is not None
    assert plan.risk_after < plan.risk_before
    # The donor gives units away, so its risk can only rise; the hard bound is
    # that it never crosses the threshold that would make it the next shortage.
    assert plan.donor_risk_after >= plan.donor_risk_before
    assert plan.donor_available_before == 18
    assert plan.donor_available_after == 18 - plan.quantity
    assert plan.donor_expected_demand == 9
    assert plan.donor_risk_after <= MAX_DONOR_RISK_AFTER
    assert 0 < plan.confidence <= 1
    assert plan.quantity >= 1

    payload = plan.as_dict()
    assert {
        "donor_risk_before",
        "donor_risk_after",
        "donor_available_before",
        "donor_available_after",
        "donor_expected_demand",
    } <= set(payload)
    assert payload["donor_risk_before"] == round(plan.donor_risk_before, 1)
    assert payload["donor_risk_after"] == round(plan.donor_risk_after, 1)


def test_quantity_is_minimal():
    plan = _plan(8, 15, [_donor("ward-c", 30, 5)])

    assert plan is not None
    assert plan.quantity == 4
    # One unit less must leave the target above the residual-risk target.
    one_less = RiskEngine.score(CAT, 8 + plan.quantity - 1, 15)
    assert one_less.score > TARGET_RESIDUAL_RISK


@pytest.mark.parametrize(("available", "expected"), [(18, 9), (12, 4), (9, 6), (20, 10)])
def test_donor_keeps_its_demand_and_safety_units(available, expected):
    plan = _plan(8, 15, [_donor("ward-c", available, expected)])

    assert plan is not None
    assert plan.donor_available_after >= plan.donor_expected_demand + CAT.safety_units


def test_unsafe_donor_is_refused():
    # No surplus: giving anything would eat the donor's own demand or safety stock.
    assert _plan(8, 15, [_donor("ward-c", 6, 6)]) is None
    # Control: a donor with surplus can serve the same shortage.
    assert _plan(8, 15, [_donor("ward-c", 6, 2)]) is not None


def test_prefers_the_plan_that_best_relieves_the_target():
    plan = _plan(8, 15, [_donor("ward-a", 10, 6), _donor("ward-c", 18, 9)])

    assert plan is not None
    # Ward C can drive the target to ~11 while Ward A's smaller surplus stops at ~27.
    assert plan.donor_location_id == "ward-c"
    assert round(plan.risk_after) == 11


def test_healthy_target_gets_no_plan():
    assert _plan(12, 15, [_donor("ward-c", 18, 9)]) is None


@pytest.mark.parametrize(
    ("available", "expected", "donors"),
    [
        (8, 15, [_donor("ward-c", 18, 9)]),
        (6, 15, [_donor("ward-c", 18, 9)]),
        (10, 15, [_donor("ward-a", 10, 6), _donor("ward-c", 18, 9)]),
        (8, 15, [_donor("ward-c", 6, 2)]),
    ],
)
def test_confidence_is_bounded(available, expected, donors):
    plan = _plan(available, expected, donors)

    assert plan is not None
    assert 0 < plan.confidence <= 1
