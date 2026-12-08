from __future__ import annotations

from collections import OrderedDict

from app.schemas import Asset, Event, InventoryItem, Recommendation, RiskCell, Task
from app.store.base import Snapshot, Store


class MemoryStore(Store):
    """Used when TRACKWISE_STORE=memory or when PostgreSQL cannot be reached."""

    def __init__(self) -> None:
        self._inventory: "OrderedDict[str, InventoryItem]" = OrderedDict()
        self._risks: list[RiskCell] = []
        self._recs: "OrderedDict[str, Recommendation]" = OrderedDict()
        self._tasks: "OrderedDict[str, Task]" = OrderedDict()
        self._events: list[Event] = []
        self._assets: "OrderedDict[str, Asset]" = OrderedDict()

    def init(self) -> None:
        return None

    def snapshot(self, event_limit: int = 40) -> Snapshot:
        return Snapshot(
            inventory=list(self._inventory.values()),
            risks=list(self._risks),
            recommendations=list(self._recs.values()),
            tasks=list(self._tasks.values()),
            events=list(reversed(self._events[-event_limit:])),
            assets=list(self._assets.values()),
        )

    def save_inventory(self, items: list[InventoryItem]) -> None:
        for item in items:
            self._inventory[item.key] = item

    def save_risks(self, cells: list[RiskCell]) -> None:
        self._risks = list(cells)

    def save_recommendations(self, recs: list[Recommendation]) -> None:
        for rec in recs:
            self._recs[rec.id] = rec

    def add_task(self, task: Task) -> None:
        self._tasks[task.id] = task

    def save_task(self, task: Task) -> None:
        self._tasks[task.id] = task

    def add_event(self, event: Event) -> None:
        self._events.append(event)
        if len(self._events) > 500:
            self._events = self._events[-500:]

    def save_assets(self, assets: list[Asset]) -> None:
        for asset in assets:
            self._assets[asset.code] = asset

    def clear(self) -> None:
        self._inventory.clear()
        self._risks.clear()
        self._recs.clear()
        self._tasks.clear()
        self._events.clear()
        self._assets.clear()
