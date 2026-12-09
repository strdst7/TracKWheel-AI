<!-- generated-by: gsd-doc-writer -->
# Testing — TrackWise AI

How the TrackWise AI test suite is organized, how to run it, and how to add new tests.

---

## Test framework and setup

| Tool | Version | Purpose |
|------|---------|---------|
| `pytest` | `>=8.0,<9.0` | Backend test runner (`backend/requirements-dev.txt`) |
| `httpx` | `>=0.27,<1.0` | Transport used by FastAPI's `TestClient` for API-level tests |

There is no separate test framework for the frontend: the only frontend check is the TypeScript compiler (`npm run typecheck` → `tsc --noEmit`).

Setup: install the backend runtime + test requirements into `backend/.venv`:

```bash
make setup
```

Without `uv`:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt -r backend/requirements-dev.txt
```

No database or Docker is needed. `backend/tests/conftest.py` configures the suite before the app is imported:

- `TRACKWISE_STORE=memory` — tests run against the in-memory store, never PostgreSQL.
- `TRACKWISE_SIMULATOR_ENABLED=false` — the realtime simulator is off so WebSocket tests are deterministic.
- `sys.path` is extended with the `ai/` and `backend/` directories, so `trackwise_ai` and `app` import without setting `PYTHONPATH` manually.

There is no `pytest.ini`, `pyproject.toml`, `setup.cfg` or `tox.ini` in the repository, so pytest defaults apply.

---

## Running tests

```bash
# Full backend suite (what the Makefile runs)
make test
# equivalent to: cd backend && .venv/bin/python -m pytest -q

# Backend suite + frontend TypeScript typecheck
make test-all

# One test file
cd backend && .venv/bin/python -m pytest tests/test_api.py -q

# One test by name
cd backend && .venv/bin/python -m pytest -k test_scan_consumes_exactly_one_unit -q

# Verbose output for a failure you are chasing
cd backend && .venv/bin/python -m pytest tests/test_realtime.py -vv
```

There is no watch mode script configured.

### Test files

| File | Covers |
|------|--------|
| `backend/tests/conftest.py` | Shared `client` fixture: resets the store and engine, then yields a `TestClient` bound to the app lifespan |
| `backend/tests/test_api.py` | End-to-end API behaviour: scans, adjustments, task workflow, transfers, surges, recommendation lifecycle, validation errors |
| `backend/tests/test_consistency.py` | Inventory projection reconciliation after every mutation; demo reset baseline |
| `backend/tests/test_health.py` | `/health` and CORS header behaviour |
| `backend/tests/test_ledger.py` | Pure `derive_inventory` arithmetic and catalogue invariants (no app needed) |
| `backend/tests/test_realtime.py` | WebSocket state pushes, ping/pong, `state` command, simulator settings validation |
| `backend/tests/test_seed.py` | Seeded asset registry: counts, unique well-formed codes, timezone-aware timestamps |

---

## Writing new tests

- **Location:** put new tests in `backend/tests/` next to the closest existing file.
- **Naming:** files follow `test_<area>.py`; test functions follow `test_<behaviour>` (e.g. `test_completing_a_task_twice_moves_stock_once`).
- **Prefer the `client` fixture** from `conftest.py` for anything that touches the app. It resets the store *before* the engine (the order matters: `reset_engine()` builds an engine around whatever store is current), so each test starts from the seeded demo baseline.
- **No mocking framework is used.** Tests assert on real behaviour of the in-memory store and the real AI package (with the heuristic/model fallback), not mocks.
- **Local helpers** are plain module-level functions, e.g. `_inventory_by_zone(client)` and `_assets_by_code(client)` in `test_api.py`. Pure-function tests (like `test_ledger.py`) build their own fixtures, e.g. the `ward_b_assets` fixture.
- **Assertions encode invariants, not just snapshots** where possible: reconciliation (`total == available + in_use + in_transit + cleaning + maintenance`), idempotency (a retried completion moves stock once), and monotonicity are preferred over exact numbers. Exact numbers (e.g. the locked demo figures in `test_surge_keeps_the_locked_demo_numbers`) exist only where the demo depends on them.

---

## Coverage requirements

No coverage tool or threshold is configured (no `pytest-cov`, `.coveragerc`, `.nycrc`, or `coverageThreshold` anywhere in the repository), and no coverage gate exists in any workflow.

---

## CI integration

There is no CI pipeline in this repository: no `.github/workflows/` directory and no other CI configuration. Tests are run locally via `make test` / `make test-all` before committing.

<!-- VERIFY: if a CI provider is added later (e.g. GitHub Actions), update this section with the workflow name, trigger and test command -->
