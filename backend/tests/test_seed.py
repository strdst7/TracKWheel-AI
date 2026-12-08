from __future__ import annotations

import re

from app.services.ledger import derive_inventory
from app.services.seed import build_assets, build_inventory


def test_ward_b_projection_matches_the_demo_baseline():
    row = next(r for r in derive_inventory(build_assets()) if r.location_id == "ward-b")
    assert (row.total, row.available, row.in_use, row.cleaning, row.maintenance) == (12, 8, 2, 1, 1)


def test_one_asset_record_per_wheelchair_unit():
    assets = build_assets()
    inventory = build_inventory()
    assert len(assets) == 58
    assert sum(row.total for row in inventory) == 58


def test_asset_codes_are_unique_and_well_formed():
    codes = [asset.code for asset in build_assets()]
    assert len(codes) == len(set(codes))
    assert all(re.fullmatch(r"WC-\d{3}", code) for code in codes)


def test_every_asset_is_a_wheelchair_with_aware_timestamp():
    for asset in build_assets():
        assert asset.category_id == "wheelchair"
        assert asset.type == "Wheelchair"
        assert asset.last_seen_at.tzinfo is not None
