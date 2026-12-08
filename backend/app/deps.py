from __future__ import annotations

from app.config import get_settings
from app.services.engine import OpsEngine
from app.store import get_store

_engine: OpsEngine | None = None


def get_engine() -> OpsEngine:
    global _engine
    if _engine is None:
        _engine = OpsEngine(get_store(), get_settings().ai_artifacts)
    return _engine


def reset_engine() -> OpsEngine:
    global _engine
    _engine = None
    return get_engine()
