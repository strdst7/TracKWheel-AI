"""Database bootstrap. The app starts even when PostgreSQL is unreachable: it
falls back to the in-memory store so the demo never dies on stage."""

from __future__ import annotations

import logging

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import get_settings

logger = logging.getLogger("trackwise.db")

_engine = None
_SessionLocal: sessionmaker[Session] | None = None


def init_engine() -> bool:
    """Create the engine and tables. Returns False when Postgres is unavailable."""
    global _engine, _SessionLocal
    if _engine is not None:
        return True

    settings = get_settings()
    try:
        engine = create_engine(
            settings.database_url,
            pool_pre_ping=True,
            pool_size=5,
            max_overflow=10,
            future=True,
        )
        with engine.connect() as conn:
            conn.exec_driver_sql("SELECT 1")
        from app.models import Base

        Base.metadata.create_all(engine)
        _engine = engine
        _SessionLocal = sessionmaker(bind=engine, expire_on_commit=False, future=True)
        logger.info("connected to postgres")
        return True
    except Exception as exc:  # pragma: no cover - depends on environment
        logger.warning("postgres unavailable (%s); using memory store", exc)
        _engine = None
        _SessionLocal = None
        return False


def session() -> Session:
    if _SessionLocal is None:
        raise RuntimeError("database is not initialised")
    return _SessionLocal()
