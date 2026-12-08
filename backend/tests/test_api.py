from __future__ import annotations


def _inventory_by_zone(client) -> dict[str, dict]:
    return {row["location_id"]: row for row in client.get("/api/inventory").json()}


def _assets_by_code(client) -> dict[str, dict]:
    return {asset["code"]: asset for asset in client.get("/api/assets").json()}


def test_inventory_is_four_wheelchair_rows(client):
    rows = client.get("/api/inventory").json()
    assert len(rows) == 4
    assert all(row["category_id"] == "wheelchair" for row in rows)


def test_assets_registry_exposes_ledger_fields(client):
    rows = client.get("/api/assets").json()
    assert len(rows) == 58
    assert {"code", "location_id", "status", "last_seen_at"} <= set(rows[0])


def test_scan_consumes_exactly_one_unit(client):
    before_inventory = _inventory_by_zone(client)
    before_assets = _assets_by_code(client)

    response = client.post(
        "/api/events/scan",
        json={"kind": "rfid", "location_id": "ward-b", "category_id": "wheelchair", "direction": "consume"},
    )
    assert response.status_code == 200

    after_inventory = _inventory_by_zone(client)
    assert after_inventory["ward-b"]["available"] == before_inventory["ward-b"]["available"] - 1
    assert after_inventory["ward-b"]["in_use"] == before_inventory["ward-b"]["in_use"] + 1

    after_assets = _assets_by_code(client)
    changed = [
        code for code, asset in after_assets.items() if asset["status"] != before_assets[code]["status"]
    ]
    assert len(changed) == 1
    assert after_assets[changed[0]]["status"] == "in_use"


def test_adjust_moves_one_asset_to_cleaning(client):
    # WC-001 is the lowest-code unit, seeded available in Ward A.
    response = client.post("/api/assets/adjust", json={"asset_code": "WC-001", "status": "cleaning"})
    assert response.status_code == 200
    assert response.json()["status"] == "cleaning"

    ward_a = _inventory_by_zone(client)["ward-a"]
    assert ward_a["available"] == 8
    assert ward_a["cleaning"] == 2


def test_adjust_unknown_asset_is_404(client):
    response = client.post("/api/assets/adjust", json={"asset_code": "WC-999", "status": "cleaning"})
    assert response.status_code == 404


def test_adjust_unknown_status_is_422(client):
    response = client.post("/api/assets/adjust", json={"asset_code": "WC-001", "status": "broken"})
    assert response.status_code == 422
