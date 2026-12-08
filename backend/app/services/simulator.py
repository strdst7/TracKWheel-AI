"""Background ledger event source.

The third producer next to HTTP ingestion and operator controls (D-10). Every
tick goes through the same engine pipeline an RFID read uses, so a simulated
event and a real scan are indistinguishable after ingestion (D-11).
"""

from __future__ import annotations

import asyncio
import logging
import random

from app.config import get_settings
from app.deps import get_engine
from app.schemas import Asset
from trackwise_ai.catalog import LOCATIONS

logger = logging.getLogger("trackwise.simulator")

#: Legal transitions the simulator may pick from: (source status, target status).
TRANSITIONS: tuple[tuple[str, str], ...] = (
    ("available", "in_use"),
    ("in_use", "available"),
    ("available", "cleaning"),
    ("cleaning", "available"),
    ("maintenance", "available"),
)


class LedgerSimulator:
    """Applies one seeded random ledger event per interval."""

    def __init__(self) -> None:
        self._task: asyncio.Task | None = None
        self._rng = random.Random(2026)

    @property
    def running(self) -> bool:
        return self._task is not None and not self._task.done()

    def start(self) -> None:
        if self.running:
            return
        self._task = asyncio.create_task(self._run())
        logger.info("ledger simulator started (tick every %.1fs)", get_settings().simulator_interval)

    async def stop(self) -> None:
        task, self._task = self._task, None
        if task is None:
            return
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass
        logger.info("ledger simulator stopped")

    def _pick(self, assets: list[Asset]) -> tuple[str, str] | None:
        zone = self._rng.choice(LOCATIONS)
        transitions = list(TRANSITIONS)
        self._rng.shuffle(transitions)
        for source, target in transitions:
            candidates = sorted(
                (a for a in assets if a.location_id == zone.id and a.status == source),
                key=lambda a: a.code,
            )
            if candidates:
                return candidates[0].code, target
        return None

    async def _run(self) -> None:
        while True:
            # Belt and braces: a non-positive interval would turn this into a busy loop.
            await asyncio.sleep(max(0.5, get_settings().simulator_interval))
            try:
                pick = self._pick(get_engine().store.snapshot().assets)
                if pick is None:
                    continue
                asset_code, target = pick
                await get_engine().apply_simulated_event(asset_code, target)
            except asyncio.CancelledError:
                raise
            except Exception:
                # One bad tick must never kill the loop.
                logger.warning("simulator tick failed", exc_info=True)


simulator = LedgerSimulator()
