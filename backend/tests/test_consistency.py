from __future__ import annotations

from app.deps import get_engine
from app.services.ledger import derive_inventory

#: A realistic mix of every producer: scans in both directions, operator
#: adjustments, a transfer pair and a reset. Reconciliation is asserted after
#: each one, so the specific operations may change but the invariant may not.
OPS = [
    ("post", "/api/events/scan", {"kind": "rfid", "location_id": "ward-b", "category_id": "wheelchair", "direction": "consume"}),
    ("post", "/api/events/scan", {"kind": "qr", "location_id": "ward-b", "category_id": "wheelchair", "direction": "return"}),
    ("post", "/api/assets/adjust", {"asset_code": "WC-001", "status": "cleaning"}),
    ("post", "/api/events/scan", {"kind": "rfid", "location_id": "ward-c", "category_id": "wheelchair", "direction": "transfer_out"}),
    ("post", "/api/events/scan", {"kind": "rfid", "location_id": "ward-c", "category_id": "wheelchair", "direction": "transfer_in"}),
    ("post", "/api/assets/adjust", {"asset_code": "WC-012", "status": "maintenance"}),
    ("post", "/api/demo/reset", {}),
]


def test_projection_reconciles_after_every_mutation(client):
    for method, path, payload in OPS:
        response = getattr(client, method)(path, json=payload)
        assert response.status_code in (200, 201), (path, response.text)
        snapshot = get_engine().store.snapshot()
        derived = derive_inventory(snapshot.assets)
        assert derived == snapshot.inventory, f"drift after {path}"
        for row in derived:
            assert row.total == (
                row.available + row.in_use + row.in_transit + row.cleaning + row.maintenance
            )


def test_reset_restores_ward_b_baseline(client):
    client.post("/api/demo/reset")
    rows = {r["location_id"]: r for r in client.get("/api/inventory").json()}
    ward_b = rows["ward-b"]
    assert (ward_b["total"], ward_b["available"], ward_b["in_use"], ward_b["cleaning"], ward_b["maintenance"]) == (12, 8, 2, 1, 1)
    assert set(rows) == {"ward-a", "ward-b", "ward-c", "ed"}
    assert all(r["category_id"] == "wheelchair" for r in rows.values())
