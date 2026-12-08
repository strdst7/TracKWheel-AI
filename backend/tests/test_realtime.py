from __future__ import annotations

from datetime import datetime

import pytest
from pydantic import ValidationError

from app.config import Settings, get_settings


def test_simulator_is_disabled_under_tests():
    # conftest sets TRACKWISE_SIMULATOR_ENABLED=false so realtime tests are deterministic.
    assert get_settings().simulator_enabled is False


def test_simulator_interval_must_be_positive():
    with pytest.raises(ValidationError):
        Settings(simulator_interval=0)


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


def test_ws_ping_pong(client):
    with client.websocket_connect("/ws") as ws:
        assert ws.receive_json()["type"] == "state"
        ws.send_text("ping")
        assert ws.receive_json() == {"type": "pong"}


def test_ws_state_command(client):
    with client.websocket_connect("/ws") as ws:
        initial = ws.receive_json()
        ws.send_text("state")
        frame = ws.receive_json()
        assert frame["type"] == "state"
        assert datetime.fromisoformat(frame["data"]["generated_at"]) >= datetime.fromisoformat(
            initial["data"]["generated_at"]
        )


def test_ws_broadcast_after_adjust(client):
    # WC-002 is seeded available in Ward A; the pushed frame must show Ward A
    # with one fewer available unit without the client asking for it.
    with client.websocket_connect("/ws") as ws:
        initial = ws.receive_json()
        before = {r["location_id"]: r["available"] for r in initial["data"]["inventory"]}["ward-a"]

        response = client.post(
            "/api/assets/adjust", json={"asset_code": "WC-002", "status": "cleaning"}
        )
        assert response.status_code == 200

        frame = ws.receive_json()
        assert frame["type"] == "state"
        after = {r["location_id"]: r["available"] for r in frame["data"]["inventory"]}["ward-a"]
        assert after == before - 1
