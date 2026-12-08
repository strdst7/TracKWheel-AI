from __future__ import annotations

from app.config import get_settings


def test_simulator_is_disabled_under_tests():
    # conftest sets TRACKWISE_SIMULATOR_ENABLED=false so realtime tests are deterministic.
    assert get_settings().simulator_enabled is False


def test_ws_receives_state_after_mutation(client):
    with client.websocket_connect("/ws") as ws:
        first = ws.receive_json()
        assert first["type"] == "state"
        before = {r["location_id"]: r["available"] for r in first["data"]["inventory"]}["ward-b"]

        response = client.post(
            "/api/events/scan",
            json={
                "kind": "rfid",
                "location_id": "ward-b",
                "category_id": "wheelchair",
                "direction": "consume",
            },
        )
        assert response.status_code == 200

        frame = ws.receive_json()
        assert frame["type"] == "state"
        after = {r["location_id"]: r["available"] for r in frame["data"]["inventory"]}["ward-b"]
        assert after == before - 1
