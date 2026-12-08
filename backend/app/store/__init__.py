from __future__ import annotations

import logging

from app.config import get_settings
from app.store.base import Snapshot, Store
from app.store.memory import MemoryStore

logger = logging.getLogger("trackwise.store")

_store: Store | None = None


def get_store() -> Store:
    global _store
    if _store is not None:
        return _store

    settings = get_settings()
    if settings.store.lower() in ("memory", "sqlite", "inmemory"):
        _store = MemoryStore()
        logger.info("using memory store")
        return _store

    from app import db

    if db.init_engine():
        from app.store.sql import SqlStore

        _store = SqlStore()
        logger.info("using postgres store")
    else:
        _store = MemoryStore()
        logger.warning("postgres unavailable, fell back to memory store")
    return _store


def reset_store() -> Store:
    global _store
    _store = None
    return get_store()


__all__ = ["Store", "Snapshot", "get_store", "reset_store"]
