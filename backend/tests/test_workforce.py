"""Workforce loop proofs: assignment, lifecycle, exactly-once stock, Ward B arc, WS push."""

from __future__ import annotations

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
