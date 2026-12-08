"""Initial facility state.

Synthetic, but generated from the same catalogue the AI uses, so the numbers on
the dashboard and the numbers inside the model cannot disagree.
"""

from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone

from app.schemas import Asset, Event, InventoryItem, Task
from app.store.base import Snapshot, Store
from trackwise_ai.catalog import (
    ASSET_TYPE_BY_CATEGORY,
    CATEGORY_BY_ID,
    CATEGORIES,
    LOCATION_BY_ID,
    SEED_STOCK,
)

_rng = random.Random(4242)

TECHNICIANS = [
    "Nur Aisyah Rahman",
    "Daniel Lim",
    "Farah Zulkifli",
    "Arun Kumar",
    "Siti Nadia",
]


def _asset_code(location_id: str, category_id: str, index: int) -> str:
    prefix = {
        "wheelchair": "WCH",
        "emergency-cart": "CRT",
        "n95-mask": "N95",
        "infusion-pump": "INF",
        "portable-monitor": "MON",
        "oxygen-cylinder": "OXY",
    }[category_id]
    return f"{prefix}-{location_id.upper().replace('WARD-', 'W').replace('ED', 'ED')}-{index:03d}"


def build_assets(inventory: list[InventoryItem]) -> list[Asset]:
    assets: list[Asset] = []
    now = datetime.now(timezone.utc)
    for item in inventory:
        sample = min(item.total, 6 if item.total > 20 else item.total)
        busy = item.total - item.available
        for i in range(1, sample + 1):
            status = "available"
            if i <= busy:
                status = "in_use"
            if i == sample and item.category_id == "infusion-pump" and busy > 2:
                status = "maintenance"
            assets.append(
                Asset(
                    code=_asset_code(item.location_id, item.category_id, i),
                    type=ASSET_TYPE_BY_CATEGORY[item.category_id],
                    category_id=item.category_id,
                    location_id=item.location_id,
                    location_name=item.location_name,
                    status=status,  # type: ignore[arg-type]
                    last_seen_at=now - timedelta(minutes=_rng.randint(0, 11)),
                )
            )
    return assets


def build_inventory() -> list[InventoryItem]:
    now = datetime.now(timezone.utc)
    items: list[InventoryItem] = []
    for index, row in enumerate(SEED_STOCK):
        loc = LOCATION_BY_ID[row["location"]]
        cat = CATEGORY_BY_ID[row["category"]]
        total = row["total"]
        available = row["available"]
        busy = max(total - available, 0)
        items.append(
            InventoryItem(
                location_id=loc.id,
                location_name=loc.name,
                category_id=cat.id,
                category_name=cat.name,
                unit=cat.unit,
                total=total,
                available=available,
                in_use=max(busy - 1, 0) if busy else 0,
                maintenance=1 if busy > 2 else 0,
                in_transit=0,
                baseline_demand=row["baseline_demand"],
                last_2h_consumption=row["baseline_demand"],
                rolling_6h_mean=float(row["baseline_demand"]),
                # Deterministic freshness: the demo must show the same confidence
                # on every reset, not drift with random seed timing.
                last_scan_at=now - timedelta(minutes=2 + index % 8),
                updated_at=now,
            )
        )
    return items


def build_events() -> list[Event]:
    now = datetime.now(timezone.utc)
    seeds = [
        (3, "rfid", "RFID gate W2 read 6 wheelchairs returning to Ward C store", "ward-c", "wheelchair", "GATE-WC-02"),
        (7, "qr", "QR scan: infusion pump INF-WB-004 checked out to bed 12", "ward-b", "infusion-pump", "INF-WB-004"),
        (12, "rfid", "RFID gate ED-01 identified 3 oxygen cylinders leaving for Ward A", "ed", "oxygen-cylinder", "GATE-ED-01"),
        (18, "task", "Task completed: restock N95 respirators to ED sub-store", "ed", "n95-mask", None),
        (26, "rfid", "RFID inventory sweep reconciled 41 assets across Ward A", "ward-a", None, "SWEEP-WA"),
        (34, "qr", "QR scan: wheelchair WCH-ED-002 returned to Emergency Department", "ed", "wheelchair", "WCH-ED-002"),
    ]
    out: list[Event] = []
    for minutes, kind, message, loc, cat, code in seeds:
        out.append(
            Event(
                id=f"evt-seed-{minutes}",
                kind=kind,  # type: ignore[arg-type]
                message=message,
                location_id=loc,
                category_id=cat,
                asset_code=code,
                latency_ms=round(_rng.uniform(9, 17), 1),
                network_profile="5g",
                created_at=now - timedelta(minutes=minutes),
            )
        )
    return out


def build_tasks() -> list[Task]:
    now = datetime.now(timezone.utc)
    return [
        Task(
            id="tsk-seed-001",
            title="Transfer 6 N95 respirators from Ward A to Emergency Department",
            description="Morning restock before the 14:00 shift handover.",
            status="completed",
            priority="P2",
            category_id="n95-mask",
            quantity=6,
            from_location_id="ward-a",
            from_location_name="Ward A",
            to_location_id="ed",
            to_location_name="Emergency Department",
            assigned_to="Daniel Lim",
            created_at=now - timedelta(minutes=96),
            assigned_at=now - timedelta(minutes=94),
            accepted_at=now - timedelta(minutes=90),
            completed_at=now - timedelta(minutes=62),
            eta_minutes=9,
            sla_minutes=25,
        ),
        Task(
            id="tsk-seed-002",
            title="Retrieve 2 portable monitors from Ward C for Ward B bed 7",
            description="Telemetry requested for a post-operative patient.",
            status="completed",
            priority="P2",
            category_id="portable-monitor",
            quantity=2,
            from_location_id="ward-c",
            from_location_name="Ward C",
            to_location_id="ward-b",
            to_location_name="Ward B",
            assigned_to="Nur Aisyah Rahman",
            created_at=now - timedelta(minutes=14),
            assigned_at=now - timedelta(minutes=13),
            accepted_at=now - timedelta(minutes=11),
            completed_at=now - timedelta(minutes=4),
            eta_minutes=11,
            sla_minutes=20,
        ),
    ]


def seed(store: Store) -> Snapshot:
    _rng.seed(4242)
    store.clear()
    inventory = build_inventory()
    store.save_inventory(inventory)
    store.save_assets(build_assets(inventory))
    for task in build_tasks():
        store.add_task(task)
    for event in build_events():
        store.add_event(event)
    return store.snapshot()


__all__ = ["seed", "build_inventory", "build_assets", "build_events", "build_tasks", "TECHNICIANS"]
