from datetime import datetime, timezone

import pytest

from app.schemas import Asset, AssetStatus
from app.services.ledger import derive_inventory
from trackwise_ai.catalog import CATEGORIES, LOCATIONS, SEED_STOCK


def _asset(code: str, location_id: str, status: AssetStatus) -> Asset:
    location_name = next(loc.name for loc in LOCATIONS if loc.id == location_id)
    return Asset(
        code=code,
        type="Wheelchair",
        category_id="wheelchair",
        location_id=location_id,
        location_name=location_name,
        status=status,
        last_seen_at=datetime.now(timezone.utc),
    )


@pytest.fixture()
def ward_b_assets() -> list[Asset]:
    statuses: list[AssetStatus] = ["available"] * 8 + ["in_use"] * 2 + ["cleaning", "maintenance"]
    return [_asset(f"WC-WB-{i:02d}", "ward-b", status) for i, status in enumerate(statuses, start=1)]


def test_catalogue_is_wheelchair_only():
    assert [c.id for c in CATEGORIES] == ["wheelchair"]
    assert {loc.id for loc in LOCATIONS} == {"ward-a", "ward-b", "ward-c", "ed"}


def test_seed_stock_is_four_wheelchair_rows():
    assert len(SEED_STOCK) == 4
    assert {row["location"] for row in SEED_STOCK} == {"ward-a", "ward-b", "ward-c", "ed"}
    assert all(row["category"] == "wheelchair" for row in SEED_STOCK)


def test_derive_inventory_counts_ward_b(ward_b_assets):
    row = next(r for r in derive_inventory(ward_b_assets) if r.location_id == "ward-b")
    assert (row.total, row.available, row.in_use, row.in_transit, row.cleaning, row.maintenance) == (
        12,
        8,
        2,
        0,
        1,
        1,
    )


def test_non_available_states_never_count_as_available():
    assets = [
        _asset("WC-WA-01", "ward-a", "cleaning"),
        _asset("WC-WA-02", "ward-a", "maintenance"),
        _asset("WC-WA-03", "ward-a", "in_use"),
        _asset("WC-WA-04", "ward-a", "in_transit"),
    ]
    row = next(r for r in derive_inventory(assets) if r.location_id == "ward-a")
    assert row.available == 0
    assert row.total == 4


def test_derive_inventory_returns_one_row_per_zone_in_catalogue_order():
    rows = derive_inventory([])
    assert len(rows) == 4
    assert [r.location_id for r in rows] == [loc.id for loc in LOCATIONS]


def test_derive_inventory_rows_reconcile():
    statuses: list[AssetStatus] = ["available", "in_use", "in_transit", "cleaning", "maintenance"]
    assets = [_asset(f"WC-ED-{i:02d}", "ed", status) for i, status in enumerate(statuses, start=1)]
    for row in derive_inventory(assets):
        assert row.total == (
            row.available + row.in_use + row.in_transit + row.cleaning + row.maintenance
        )
