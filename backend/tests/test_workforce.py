"""Workforce loop proofs: assignment, lifecycle, exactly-once stock, Ward B arc, WS push."""

from __future__ import annotations

import pytest

from app.services.seed import TECHNICIANS


def _manual_task(client, **overrides) -> dict:
    payload = {
        "title": "Move 1 wheelchair",
        "quantity": 1,
        "from_location_id": "ward-c",
        "to_location_id": "ward-b",
    }
    payload.update(overrides)
    return client.post("/api/tasks", json=payload).json()


# --------------------------------------------------------------- assignment


def test_task_assignment_is_honest_at_creation(client):
    task = _manual_task(client)
    assert task["status"] == "created"
    assert task["assigned_to"] is None
    assert task["assigned_at"] is None


def test_assignment_patch_names_a_technician_and_stamps_the_transition(client):
    task = _manual_task(client)
    assert task["assigned_to"] is None

    assigned = client.patch(f"/api/tasks/{task['id']}", json={"status": "assigned"}).json()
    assert assigned["status"] == "assigned"
    assert assigned["assigned_to"] in TECHNICIANS
    assert assigned["assigned_at"] is not None


def test_explicit_assignment_at_creation_is_already_assigned(client):
    task = _manual_task(client, assigned_to="Nur Aisyah Rahman")
    assert task["status"] == "assigned"
    assert task["assigned_to"] == "Nur Aisyah Rahman"
    assert task["assigned_at"] is not None


def test_assignment_patch_promotes_a_created_task(client):
    task = _manual_task(client)
    promoted = client.patch(f"/api/tasks/{task['id']}", json={"assigned_to": "Daniel Lim"}).json()
    assert promoted["status"] == "assigned"
    assert promoted["assigned_to"] == "Daniel Lim"
    assert promoted["assigned_at"] is not None


# ----------------------------------------------------- Ward B arc and lifecycle


def _inventory_by_zone(client) -> dict[str, dict]:
    return {row["location_id"]: row for row in client.get("/api/inventory").json()}


def _ward_b_risk(state: dict) -> float:
    return next(cell["score"] for cell in state["risks"] if cell["location_id"] == "ward-b")


def _all_recommendations(client) -> list[dict]:
    return client.get("/api/recommendations?status=all").json()


def test_ward_b_task_arc_reconciles_stock_and_drops_risk(client):
    client.post("/api/demo/reset")
    state = client.post(
        "/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30}
    ).json()
    inventory_before = {row["location_id"]: row for row in state["inventory"]}
    ward_b_before = inventory_before["ward-b"]["available"]
    ward_c_before = inventory_before["ward-c"]["available"]
    assert ward_b_before == 8

    risk_before = _ward_b_risk(state)
    assert risk_before >= 85
    rec = next(r for r in state["recommendations"] if r["target_location_id"] == "ward-b")
    assert rec["quantity"] == 4
    assert rec["donor_location_id"] == "ward-c"

    task = client.post(
        "/api/tasks",
        json={"recommendation_id": rec["id"], "assigned_to": "Nur Aisyah Rahman"},
    ).json()
    assert task["status"] == "assigned"
    assert task["recommendation_id"] == rec["id"]
    assert task["assigned_at"] is not None

    # Dispatching closes the plan: it leaves the open pool and the history
    # records it as accepted with a link back to its task.
    open_ids = {r["id"] for r in client.get("/api/recommendations").json()}
    assert rec["id"] not in open_ids
    accepted_plan = next(r for r in _all_recommendations(client) if r["id"] == rec["id"])
    assert accepted_plan["status"] == "accepted"
    assert accepted_plan["task_id"] == task["id"]

    accepted = client.patch(f"/api/tasks/{task['id']}", json={"status": "accepted"}).json()
    assert accepted["accepted_at"] is not None
    completed = client.patch(f"/api/tasks/{task['id']}", json={"status": "completed"}).json()
    assert completed["status"] == "completed"
    assert completed["completed_at"] is not None

    after_state = client.get("/api/facility").json()
    inventory_after = {row["location_id"]: row for row in after_state["inventory"]}
    assert inventory_after["ward-b"]["available"] == ward_b_before + 4
    assert inventory_after["ward-c"]["available"] == ward_c_before - 4
    total_before = sum(row["total"] for row in inventory_before.values())
    total_after = sum(row["total"] for row in inventory_after.values())
    assert total_after == total_before
    assert _ward_b_risk(after_state) <= 15
    completed_plan = next(r for r in _all_recommendations(client) if r["id"] == rec["id"])
    assert completed_plan["status"] == "completed"

    # A retried completion is a no-op: 200, and the ledger is untouched.
    inventory_at_completion = client.get("/api/inventory").json()
    repeat = client.patch(f"/api/tasks/{task['id']}", json={"status": "completed"})
    assert repeat.status_code == 200
    assert client.get("/api/inventory").json() == inventory_at_completion


def test_lifecycle_timestamps_and_illegal_transitions(client):
    task = _manual_task(client)
    assert task["status"] == "created"
    assert task["assigned_at"] is None
    assert task["accepted_at"] is None
    assert task["completed_at"] is None

    direct = client.patch(f"/api/tasks/{task['id']}", json={"status": "completed"})
    assert direct.status_code == 400

    assigned = client.patch(f"/api/tasks/{task['id']}", json={"status": "assigned"}).json()
    assert assigned["assigned_at"] is not None
    accepted = client.patch(f"/api/tasks/{task['id']}", json={"status": "accepted"}).json()
    assert accepted["accepted_at"] is not None
    completed = client.patch(f"/api/tasks/{task['id']}", json={"status": "completed"}).json()
    assert completed["completed_at"] is not None

    backward = client.patch(f"/api/tasks/{task['id']}", json={"status": "accepted"})
    assert backward.status_code == 400


def test_dispatch_of_a_closed_recommendation_is_rejected(client):
    client.post("/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30})
    rec = next(
        r for r in client.get("/api/recommendations").json() if r["target_location_id"] == "ward-b"
    )
    assert client.post("/api/tasks", json={"recommendation_id": rec["id"]}).status_code == 201
    assert client.post("/api/tasks", json={"recommendation_id": rec["id"]}).status_code == 400


# ------------------------------------------------------------------- live push


@pytest.mark.parametrize("endpoint", ["/ws"], ids=["websocket"])
def test_ws_pushes_task_changes(client, endpoint):
    with client.websocket_connect(endpoint) as ws:
        assert ws.receive_json()["type"] == "state"

        surge = client.post(
            "/api/demo/surge", json={"location_id": "ward-b", "arrivals_2h": 30}
        ).json()
        rec = next(r for r in surge["recommendations"] if r["target_location_id"] == "ward-b")
        assert ws.receive_json()["type"] == "state"  # drain the surge frame

        task = client.post(
            "/api/tasks",
            json={"recommendation_id": rec["id"], "assigned_to": "Nur Aisyah Rahman"},
        ).json()
        frame = ws.receive_json()
        assert frame["type"] == "state"
        pushed = next(t for t in frame["data"]["tasks"] if t["id"] == task["id"])
        assert pushed["status"] == "assigned"

        client.patch(f"/api/tasks/{task['id']}", json={"status": "accepted"})
        frame = ws.receive_json()
        assert frame["type"] == "state"
        pushed = next(t for t in frame["data"]["tasks"] if t["id"] == task["id"])
        assert pushed["status"] == "accepted"
        assert pushed["accepted_at"] is not None
