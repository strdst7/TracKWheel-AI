from __future__ import annotations

import asyncio
from pathlib import Path

import joblib
import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.deps import get_engine, reset_engine
from app.main import app
from app.models import RecommendationRow
from app.schemas import Recommendation
from app.store import reset_store

ROOT = Path(__file__).resolve().parents[2]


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


def test_completing_a_task_twice_moves_stock_once(client):
    before = _inventory_by_zone(client)
    task = client.post(
        "/api/tasks",
        json={
            "title": "Move 2 wheelchairs",
            "quantity": 2,
            "from_location_id": "ward-c",
            "to_location_id": "ward-b",
        },
    ).json()
    assert client.patch(f"/api/tasks/{task['id']}", json={"status": "accepted"}).status_code == 200
    assert client.patch(f"/api/tasks/{task['id']}", json={"status": "completed"}).status_code == 200

    after_first = _inventory_by_zone(client)
    assert after_first["ward-b"]["available"] == before["ward-b"]["available"] + 2
    assert after_first["ward-c"]["available"] == before["ward-c"]["available"] - 2

    # A retried completion must be a no-op, not another transfer.
    assert client.patch(f"/api/tasks/{task['id']}", json={"status": "completed"}).status_code == 200
    assert _inventory_by_zone(client) == after_first


def test_cross_zone_transfer_pair_moves_one_unit(client):
    before = _inventory_by_zone(client)
    out = client.post(
        "/api/events/scan",
        json={"kind": "rfid", "location_id": "ward-c", "category_id": "wheelchair", "direction": "transfer_out"},
    )
    assert out.status_code == 200
    assert _inventory_by_zone(client)["ward-c"]["in_transit"] == 1

    inbound = client.post(
        "/api/events/scan",
        json={"kind": "rfid", "location_id": "ward-b", "category_id": "wheelchair", "direction": "transfer_in"},
    )
    assert inbound.status_code == 200

    after = _inventory_by_zone(client)
    assert after["ward-b"]["available"] == before["ward-b"]["available"] + 1
    assert after["ward-c"]["available"] == before["ward-c"]["available"] - 1
    assert after["ward-c"]["in_transit"] == 0


def test_completed_recommendation_does_not_suppress_the_next_plan(client):
    client.post("/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30})
    rec = next(
        r for r in client.get("/api/recommendations").json() if r["target_location_id"] == "ward-b"
    )
    task = client.post(
        "/api/tasks", json={"recommendation_id": rec["id"], "quantity": 1}
    ).json()
    assert client.patch(f"/api/tasks/{task['id']}", json={"status": "accepted"}).status_code == 200
    assert client.patch(f"/api/tasks/{task['id']}", json={"status": "completed"}).status_code == 200

    # Ward B is still critical after only one unit moved: a new plan must exist.
    client.post("/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30})
    plans = [r for r in client.get("/api/recommendations").json() if r["target_location_id"] == "ward-b"]
    assert plans, "a still-critical ward must keep a plan after a completed transfer"
    assert all(plan["id"] != rec["id"] for plan in plans)


def test_surge_keeps_the_locked_demo_numbers(client):
    state = client.post(
        "/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30}
    ).json()
    ward_b = next(i for i in state["inventory"] if i["location_id"] == "ward-b")
    cell = next(c for c in state["risks"] if c["location_id"] == "ward-b")
    rec = next(r for r in state["recommendations"] if r["target_location_id"] == "ward-b")
    assert ward_b["available"] == 8
    assert cell["expected_demand"] == 15
    assert round(cell["score"]) == 91
    assert rec["quantity"] == 4
    assert round(rec["risk_after"]) == 11


def test_bootstrap_does_not_wipe_an_existing_store(client):
    client.post(
        "/api/events/scan",
        json={"kind": "rfid", "location_id": "ward-b", "category_id": "wheelchair", "direction": "consume"},
    )
    engine = get_engine()
    before = next(i for i in engine.store.snapshot().inventory if i.location_id == "ward-b")

    asyncio.run(engine.bootstrap())

    after = next(i for i in engine.store.snapshot().inventory if i.location_id == "ward-b")
    assert (after.available, after.in_use) == (before.available, before.in_use)


def test_surge_is_idempotent_and_clearable(client):
    before = _inventory_by_zone(client)
    first = client.post("/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30}).json()
    second = client.post("/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30}).json()
    assert _inventory_by_zone(client) == before
    assert first["surges"] == second["surges"]

    cleared = client.post("/api/demo/surge/clear").json()
    assert cleared["surges"] == []


def test_short_transfer_is_not_marked_completed(client):
    task = client.post(
        "/api/tasks",
        json={
            "title": "Move 10 from ED",
            "quantity": 10,
            "from_location_id": "ed",
            "to_location_id": "ward-b",
        },
    ).json()
    assert client.patch(f"/api/tasks/{task['id']}", json={"status": "accepted"}).status_code == 200
    response = client.patch(f"/api/tasks/{task['id']}", json={"status": "completed"})
    assert response.status_code == 200
    body = response.json()
    # ED only had 6 available: the task must stay open, not report a full transfer.
    assert body["status"] == "accepted"
    assert body["completed_at"] is None


def test_task_with_unknown_location_is_400(client):
    response = client.post(
        "/api/tasks", json={"from_location_id": "nope", "to_location_id": "ward-b"}
    )
    assert response.status_code == 400


def test_task_rejects_non_positive_quantity(client):
    assert client.post("/api/tasks", json={"quantity": 0}).status_code == 422
    assert client.post("/api/tasks", json={"quantity": -3}).status_code == 422
    assert client.post("/api/tasks", json={"sla_minutes": 0}).status_code == 422


def test_predict_respects_explicit_zero_occupancy(client):
    payload = {"category_id": "wheelchair", "location_id": "ward-c"}
    baseline = client.post("/api/predict", json=payload).json()
    empty = client.post("/api/predict", json={**payload, "occupancy_ratio": 0.0}).json()
    # 0.0 is a real value (empty ward), not "missing": it must change the forecast.
    assert empty["forecast"]["routine_demand"] != baseline["forecast"]["routine_demand"]


def test_cancelled_task_reopens_its_recommendation(client):
    client.post("/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30})
    rec = next(
        r for r in client.get("/api/recommendations").json() if r["target_location_id"] == "ward-b"
    )
    task = client.post("/api/tasks", json={"recommendation_id": rec["id"]}).json()
    assert client.patch(f"/api/tasks/{task['id']}", json={"status": "cancelled"}).status_code == 200
    open_ids = {r["id"] for r in client.get("/api/recommendations").json()}
    assert rec["id"] in open_ids


def test_dispatching_an_accepted_recommendation_is_rejected(client):
    client.post("/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30})
    rec = next(
        r for r in client.get("/api/recommendations").json() if r["target_location_id"] == "ward-b"
    )
    assert client.post("/api/tasks", json={"recommendation_id": rec["id"]}).status_code == 201
    assert client.post("/api/tasks", json={"recommendation_id": rec["id"]}).status_code == 400


def test_live_inventory_carries_the_demand_baseline(client):
    ward_b = _inventory_by_zone(client)["ward-b"]
    assert ward_b["baseline_demand"] == 10
    assert ward_b["rolling_6h_mean"] == 10

    state = client.get("/api/facility").json()
    cell = next(c for c in state["risks"] if c["location_id"] == "ward-b")
    assert 5 <= cell["score"] <= 20  # the documented ~11-12% baseline


def test_adjust_unknown_asset_is_404(client):
    response = client.post("/api/assets/adjust", json={"asset_code": "WC-999", "status": "cleaning"})
    assert response.status_code == 404


def test_adjust_unknown_status_is_422(client):
    response = client.post("/api/assets/adjust", json={"asset_code": "WC-001", "status": "broken"})
    assert response.status_code == 422


def _ward_b_cell(client) -> dict:
    state = client.get("/api/facility").json()
    return next(cell for cell in state["risks"] if cell["location_id"] == "ward-b")


def test_consume_scan_feeds_history_into_the_demand_path(client):
    before = _ward_b_cell(client)

    response = client.post(
        "/api/events/scan",
        json={"kind": "rfid", "location_id": "ward-b", "category_id": "wheelchair", "direction": "consume"},
    )
    assert response.status_code == 200

    after = _ward_b_cell(client)
    assert after["available"] == before["available"] - 1
    assert after["score"] > before["score"]
    # The observed draw replaces the catalogue lag, so velocity drops below 1.
    assert after["velocity_ratio"] < before["velocity_ratio"]


def test_risk_cells_expose_the_ai_contract(client):
    state = client.get("/api/facility").json()
    assert state["risks"]
    for cell in state["risks"]:
        assert {
            "score",
            "band",
            "expected_demand",
            "coverage",
            "confidence",
            "forecast_confidence",
            "explanation",
            "drivers",
            "contributions",
        } <= set(cell)
        assert 0 <= cell["score"] <= 100
        assert 0 < cell["confidence"] <= 1
        assert 0 < cell["forecast_confidence"] <= 1
        assert cell["explanation"].startswith("Risk ")
        assert len(cell["contributions"]) >= 1


def test_consume_scan_explains_itself_with_history(client):
    client.post(
        "/api/events/scan",
        json={"kind": "rfid", "location_id": "ward-b", "category_id": "wheelchair", "direction": "consume"},
    )

    assert "2h consumption 1 vs 10 baseline" in _ward_b_cell(client)["explanation"]


def test_predict_exposes_both_confidences_and_explanation(client):
    body = client.post(
        "/api/predict", json={"category_id": "wheelchair", "location_id": "ward-b"}
    ).json()

    assert 0 < body["forecast"]["confidence"] <= 1
    assert 0 < body["risk"]["confidence"] <= 1
    assert body["risk"]["explanation"].startswith("Risk ")


def test_meta_publishes_the_golden_values(client):
    ai = client.get("/api/meta").json()["ai"]

    assert ai["golden_values"]["surge"]["risk"] == 91


def test_artifact_backed_model_loads(client, monkeypatch):
    artifact_dir = ROOT / "ai" / "artifacts"
    artifact = artifact_dir / "demand_model.joblib"
    if not artifact.exists():
        pytest.skip("demand model artifact not shipped")
    try:
        joblib.load(artifact)
    except Exception as exc:  # e.g. the native OpenMP runtime is missing on this host
        pytest.skip(f"artifact cannot be deserialized in this environment: {exc}")

    monkeypatch.setenv("TRACKWISE_AI_ARTIFACTS", str(artifact_dir))
    get_settings.cache_clear()
    reset_store()
    reset_engine()
    try:
        with TestClient(app) as c:
            meta = c.get("/api/meta").json()
            assert meta["ai"]["backend"] != "heuristic"
            assert "r2" in meta["ai"]["metrics"]
    finally:
        # Restore the default environment so later tests never see the artifact.
        monkeypatch.delenv("TRACKWISE_AI_ARTIFACTS", raising=False)
        get_settings.cache_clear()
        reset_store()
        reset_engine()


def test_recommendation_contract_matches_the_sql_row():
    # The SQL adapter persists Recommendation with RecommendationRow(**model_dump()),
    # so a Pydantic field without a matching column is a runtime failure waiting
    # to happen. Pin both sides plus the reference DDL to one another.
    assert set(Recommendation.model_fields) == {
        column.name for column in RecommendationRow.__table__.columns
    }

    schema = (ROOT / "database" / "schema.sql").read_text()
    recommendations_ddl = schema.split("CREATE TABLE IF NOT EXISTS tasks")[0]
    for name in Recommendation.model_fields:
        assert name in recommendations_ddl, f"{name} missing from database/schema.sql"


def test_recommendation_carries_both_projections(client):
    client.post("/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30})
    rec = next(
        r for r in client.get("/api/recommendations").json() if r["target_location_id"] == "ward-b"
    )

    assert rec["title"].startswith("Transfer 4 wheelchair")
    assert rec["quantity"] == 4
    assert rec["donor_location_id"] == "ward-c"
    assert 0 < rec["confidence"] <= 1
    assert rec["rationale"]

    # Both projections are served, not computed in the client.
    assert rec["risk_after"] < rec["risk_before"]
    # Giving units away can only raise donor risk; the guarantee is that it
    # stays under the plan-opening gate (45) rather than becoming the next alert.
    assert rec["donor_risk_after"] >= rec["donor_risk_before"]
    assert rec["donor_risk_after"] <= 45
    assert rec["donor_available_after"] == rec["donor_available_before"] - rec["quantity"]
    assert rec["donor_available_after"] >= rec["donor_expected_demand"] + 1


def test_ward_b_smoke_path_runs_from_reset(client):
    baseline = client.post("/api/demo/reset").json()
    assert not [r for r in baseline["recommendations"] if r["target_location_id"] == "ward-b"]

    state = client.post(
        "/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30}
    ).json()
    cell = next(c for c in state["risks"] if c["location_id"] == "ward-b")
    rec = next(r for r in state["recommendations"] if r["target_location_id"] == "ward-b")
    assert rec["risk_before"] == pytest.approx(cell["score"], abs=0.1)
    assert rec["quantity"] == 4
    assert rec["risk_after"] == pytest.approx(11, abs=1)

    # A different surge re-scores the same path: the numbers are generated, not
    # fixed. 40 (not a smaller value) keeps Ward B above the plan-opening gate,
    # so there is still a plan to compare against.
    bigger = client.post(
        "/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 40}
    ).json()
    rec_bigger = next(r for r in bigger["recommendations"] if r["target_location_id"] == "ward-b")
    assert (rec_bigger["risk_before"], rec_bigger["quantity"]) != (
        rec["risk_before"],
        rec["quantity"],
    )


def test_surge_is_idempotent_for_the_plan(client):
    first = client.post(
        "/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30}
    ).json()
    second = client.post(
        "/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30}
    ).json()
    rec_first = next(r for r in first["recommendations"] if r["target_location_id"] == "ward-b")
    rec_second = next(r for r in second["recommendations"] if r["target_location_id"] == "ward-b")

    assert rec_second["id"] == rec_first["id"]
    assert rec_second["quantity"] == rec_first["quantity"]
    assert rec_second["risk_before"] == rec_first["risk_before"]
    assert rec_second["donor_risk_after"] == rec_first["donor_risk_after"]


def test_no_plan_when_every_donor_is_under_surge(client):
    for zone in ("ward-a", "ward-c", "ed"):
        client.post("/api/demo/surge", json={"location_id": zone, "arrivals_2h": 60})
    state = client.post(
        "/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30}
    ).json()
    assert not [r for r in state["recommendations"] if r["target_location_id"] == "ward-b"]

    restored = client.post("/api/demo/surge/clear?location_id=ward-c").json()
    assert [r for r in restored["recommendations"] if r["target_location_id"] == "ward-b"]
