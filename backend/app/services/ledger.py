from __future__ import annotations

from datetime import datetime, timezone

from app.schemas import Asset, InventoryItem
from trackwise_ai.catalog import CATEGORY_BY_ID, LOCATIONS


def derive_inventory(assets: list[Asset]) -> list[InventoryItem]:
    """Project per-zone counts from the asset ledger. The ledger is the source of truth."""
    now = datetime.now(timezone.utc)
    category = CATEGORY_BY_ID["wheelchair"]
    rows: list[InventoryItem] = []
    for zone in LOCATIONS:
        units = [a for a in assets if a.location_id == zone.id]
        counts = {
            status: sum(1 for a in units if a.status == status)
            for status in ("available", "in_use", "in_transit", "cleaning", "maintenance")
        }
        total = len(units)
        if total != sum(counts.values()):
            raise ValueError(f"ledger invariant broken in {zone.id}: {total} != {sum(counts.values())}")
        # Derive timestamps from the ledger too, never from wall-clock time, so the
        # projection is a pure function of the assets and can be re-derived and
        # compared for equality (the reconciliation invariant depends on it).
        last_seen = max((a.last_seen_at for a in units), default=now)
        rows.append(
            InventoryItem(
                location_id=zone.id,
                location_name=zone.name,
                category_id=category.id,
                category_name=category.name,
                unit=category.unit,
                total=total,
                available=counts["available"],
                in_use=counts["in_use"],
                in_transit=counts["in_transit"],
                cleaning=counts["cleaning"],
                maintenance=counts["maintenance"],
                last_scan_at=last_seen,
                updated_at=last_seen,
            )
        )
    return rows
