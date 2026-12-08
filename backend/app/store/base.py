"""Storage ports. Two implementations, identical semantics:

* ``SqlStore``    — SQLAlchemy + PostgreSQL (the Docker path)
* ``MemoryStore`` — process memory (offline demos, tests, laptop fallback)

The service layer only ever talks to this interface, so behaviour cannot drift
between the two.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field

from app.schemas import Asset, Event, InventoryItem, Recommendation, RiskCell, Task


@dataclass
class Snapshot:
    inventory: list[InventoryItem] = field(default_factory=list)
    risks: list[RiskCell] = field(default_factory=list)
    recommendations: list[Recommendation] = field(default_factory=list)
    tasks: list[Task] = field(default_factory=list)
    events: list[Event] = field(default_factory=list)
    assets: list[Asset] = field(default_factory=list)


class Store(ABC):
    @abstractmethod
    def init(self) -> None: ...

    @abstractmethod
    def snapshot(self, event_limit: int = 40) -> Snapshot: ...

    @abstractmethod
    def save_inventory(self, items: list[InventoryItem]) -> None: ...

    @abstractmethod
    def save_risks(self, cells: list[RiskCell]) -> None: ...

    @abstractmethod
    def save_recommendations(self, recs: list[Recommendation]) -> None: ...

    @abstractmethod
    def add_task(self, task: Task) -> None: ...

    @abstractmethod
    def save_task(self, task: Task) -> None: ...

    @abstractmethod
    def add_event(self, event: Event) -> None: ...

    @abstractmethod
    def save_assets(self, assets: list[Asset]) -> None: ...

    @abstractmethod
    def clear(self) -> None: ...
