from __future__ import annotations

import os
import sys
from pathlib import Path

os.environ["TRACKWISE_STORE"] = "memory"
os.environ["TRACKWISE_SIMULATOR_ENABLED"] = "false"

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "ai"))
sys.path.insert(0, str(ROOT / "backend"))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import app.store as store_module  # noqa: E402
from app.deps import reset_engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture()
def client():
    # Reset the store first: reset_engine() builds an engine around whatever
    # store is current, so the reverse order would leave the engine pointing
    # at a discarded store.
    store_module.reset_store()
    reset_engine()
    with TestClient(app) as test_client:
        yield test_client
