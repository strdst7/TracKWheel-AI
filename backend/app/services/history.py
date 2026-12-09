"""Demand history from the event stream.

The ledger is the source of truth for counts; the event log is the only record of
*when* units were consumed. This module turns consume scans into per-zone demand
features (2h count and a rolling 6h mean) without touching the store, the clock
or the ledger projection: `now` is injected so the function stays pure.

Only `rfid`/`qr` events whose payload direction is `consume` count. Returns,
transfers and system events describe movement, not consumption, and events older
than the 6h window are ignored. Zones with no qualifying event are absent from
the result so the caller can fall back to the catalogue baseline.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta

from app.schemas import Event

CONSUME_KINDS = frozenset({"rfid", "qr"})
WINDOW_2H = timedelta(hours=2)
WINDOW_6H = timedelta(hours=6)
ROLLING_WINDOWS = 3


@dataclass(frozen=True)
class DemandHistory:
    """Consume scans for one zone: last 2h count and the 6h mean per 2h bucket."""

    last_2h: int
    rolling_6h: float
    samples: int


def demand_history(events: list[Event], *, now: datetime) -> dict[str, DemandHistory]:
    """Group consume scans by zone inside the rolling 6h window ending at `now`."""
    horizon = now - WINDOW_6H
    recent = now - WINDOW_2H
    stamps: dict[str, list[datetime]] = {}
    for event in events:
        if event.kind not in CONSUME_KINDS:
            continue
        if event.payload.get("direction") != "consume":
            continue
        if not event.location_id or event.created_at < horizon:
            continue
        stamps.setdefault(event.location_id, []).append(event.created_at)
    return {
        location_id: DemandHistory(
            last_2h=sum(1 for at in times if at >= recent),
            rolling_6h=len(times) / ROLLING_WINDOWS,
            samples=len(times),
        )
        for location_id, times in stamps.items()
    }
