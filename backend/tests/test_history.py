from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from app.schemas import Event
from app.services.history import demand_history

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=timezone.utc)


def _event(
    kind: str,
    minutes_ago: float,
    *,
    location: str | None = "ward-b",
    direction: str | None = "consume",
) -> Event:
    return Event(
        id=f"evt-{kind}-{minutes_ago}-{location}-{direction}",
        kind=kind,  # type: ignore[arg-type]
        message="scan",
        location_id=location,
        payload={"direction": direction} if direction is not None else {},
        created_at=NOW - timedelta(minutes=minutes_ago),
    )


def test_counts_only_consume_scans_in_the_window():
    events = [_event("rfid", 60), _event("qr", 300)]

    history = demand_history(events, now=NOW)

    assert history["ward-b"].last_2h == 1
    assert history["ward-b"].rolling_6h == pytest.approx(2 / 3)
    assert history["ward-b"].samples == 2


def test_ignores_old_returns_transfers_and_system_events():
    events = [
        _event("rfid", 30, direction="return"),
        _event("rfid", 30, direction="transfer_out"),
        _event("system", 30, direction=None),
        _event("rfid", 420),  # 7h ago: outside the 6h window
    ]

    assert demand_history(events, now=NOW) == {}


def test_empty_stream_has_no_history():
    assert demand_history([], now=NOW) == {}
