"""Initial facility state.

The ledger is the source of truth: one record per wheelchair unit. The per-zone
counters are projected from those records with the same function every mutation
uses, so the numbers on the dashboard and the numbers inside the model cannot
disagree.
"""

from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone

from app.schemas import Asset, Event, InventoryItem, Task
from app.services.ledger import derive_inventory
from app.store.base import Snapshot, Store
from trackwise_ai.catalog import LOCATIONS

_rng = random.Random(4242)

TECHNICIANS = [
    "Nur Aisyah Rahman",
    "Daniel Lim",
    "Farah Zulkifli",
]

#: Seeded ledger composition per zone. Ward B is fixed by the demo story:
#: 12 total = 8 available + 2 in use + 1 cleaning + 1 maintenance (D-09).
SEED_COMPOSITION: dict[str, dict[str, int]] = {
    "ward-a": {"available": 9, "in_use": 3, "cleaning": 1, "maintenance": 1},
    "ward-b": {"available": 8, "in_use": 2, "cleaning": 1, "maintenance": 1},
    "ward-c": {"available": 18, "in_use": 2},
    "ed": {"available": 6, "in_use": 4, "cleaning": 1, "maintenance": 1},
}

#: Code assignment order inside a zone; Ward A gets WC-001…, Ward B follows, …
_STATUS_ORDER = ("available", "in_use", "cleaning", "maintenance", "in_transit")


def build_assets() -> list[Asset]:
    """One Asset per wheelchair unit, in a deterministic global code sequence."""
    now = datetime.now(timezone.utc)
    assets: list[Asset] = []
    index = 0
    for zone in LOCATIONS:
        composition = SEED_COMPOSITION[zone.id]
        for status in _STATUS_ORDER:
            for _ in range(composition.get(status, 0)):
                index += 1
                assets.append(
                    Asset(
                        code=f"WC-{index:03d}",
                        type="Wheelchair",
                        category_id="wheelchair",
                        location_id=zone.id,
                        location_name=zone.name,
                        status=status,  # type: ignore[arg-type]
                        last_seen_at=now - timedelta(minutes=2 + index % 8),
                    )
                )
    return assets


def build_inventory() -> list[InventoryItem]:
    """The zone projection is derived from the ledger, never counted by hand."""
    return derive_inventory(build_assets())


def build_events() -> list[Event]:
    now = datetime.now(timezone.utc)
    seeds = [
        (3, "rfid", "RFID gate WC-02 read 3 wheelchairs returning to Ward C store", "ward-c", "GATE-WC-02"),
        (12, "qr", "QR scan: wheelchair WC-047 checked out to Emergency bay 3", "ed", "WC-047"),
        (26, "rfid", "RFID sweep reconciled 58 wheelchair tags across the facility", "ward-a", "SWEEP-WA"),
    ]
    out: list[Event] = []
    for minutes, kind, message, loc, code in seeds:
        out.append(
            Event(
                id=f"evt-seed-{minutes}",
                kind=kind,  # type: ignore[arg-type]
                message=message,
                location_id=loc,
                category_id="wheelchair",
                asset_code=code,
                latency_ms=round(_rng.uniform(9, 17), 1),
                network_profile="5g",
                created_at=now - timedelta(minutes=minutes),
            )
        )
    return out


def build_tasks() -> list[Task]:
    # Phase 4 owns the workforce lifecycle; an empty seeded queue is the honest
    # Phase 1 state and keeps the Ward B baseline unambiguous.
    return []


def seed(store: Store) -> Snapshot:
    _rng.seed(4242)
    store.clear()
    assets = build_assets()
    store.save_assets(assets)
    store.save_inventory(derive_inventory(assets))
    for task in build_tasks():
        store.add_task(task)
    for event in build_events():
        store.add_event(event)
    return store.snapshot()


__all__ = [
    "seed",
    "build_inventory",
    "build_assets",
    "build_events",
    "build_tasks",
    "TECHNICIANS",
    "SEED_COMPOSITION",
]
