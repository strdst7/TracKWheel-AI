# Testing Patterns

**Analysis Date:** 2026-12-07

## Test Framework

**Runner:**
- Not configured. The only declared test entry point is the Makefile target:
  ```make
  test:
  	cd backend && python -m pytest -q
  ```
  (`Makefile:23-24`)
- `pytest` is **not** listed in `backend/requirements.txt`, there is no `pyproject.toml`, `pytest.ini`, `setup.cfg` or `conftest.py`, and no test files exist anywhere in the repository.
- Frontend: no test runner. `frontend/package.json` scripts are only `dev`, `build`, `start`, `typecheck`; there is no `jest`, `vitest`, `playwright` or `@testing-library/*` dependency.

**Assertion Library:**
- Not detected. The scripted checks use plain `if` + `raise DemoError(...)` (`demo/run_demo.py:25-26`) and exit codes.

**Run Commands:**
```bash
make test                                   # declared target; no tests exist to collect
python3 demo/run_demo.py                     # E2E scenario with assertions (API must run on :8000)
python3 demo/run_demo.py --keep-open          # stop before task completion
python demo/surge.py                        # narrative walkthrough, exits non-zero on regression
cd ai && python -m trackwise_ai.train --out ./artifacts   # model metrics + risk calibration
cd frontend && npm run typecheck             # tsc --noEmit (strict)
cd frontend && npm run build                # Next.js production build
```

## Test File Organization

**Location:**
- None. No `tests/`, `__tests__/`, `*.test.*` or `*.spec.*` files exist in the repository. `.gitignore` anticipates them (`.pytest_cache/`, `playwright-report/`, `test-results/` in `.gitignore:7,29-30`) but nothing has been written yet.

**Naming:**
- No convention established by example. The Makefile implies `pytest`'s default discovery (`test_*.py` / `*_test.py`) under `backend/`.

**Structure:**
- Not applicable.

## Test Structure

**Suite Organization:**
- No test suite exists. The closest executable verification is the step-based assertion script `demo/run_demo.py`, which drives the real API over HTTP:

```python
def wheelchair(state: dict) -> dict:
    for item in state["inventory"]:
        if item["location_id"] == TARGET and item["category_id"] == WHEELCHAIR:
            return item
    raise DemoError("Ward B wheelchair row missing from state")

...
if cell["score"] < 85:
    raise DemoError(f"surge did not create a critical risk (got {cell['score']})")
if cell["expected_demand"] != 15:
    raise DemoError(f"expected demand should be 15, got {cell['expected_demand']}")
```

(`demo/run_demo.py:50-61`, `demo/run_demo.py:124-127`)

**Patterns:**
- Setup is a network call, not a fixture: `request(base, "POST", "/api/demo/reset")` restores deterministic baseline state (`demo/run_demo.py:89`).
- Each step asserts invariants and prints observed values: baseline risk 5–20 and no open recommendations (`:101-104`), surge risk ≥ 85 and demand == 15 (`:124-127`), plan quantity == 4, donor == `ward-c`, confidence ≥ 0.90 (`:146-151`), final available == 12 and residual risk ≤ 15 (`:198-201`).
- No teardown; the process returns an exit code (`raise SystemExit(main())`, `demo/run_demo.py:211-212`).
- `demo/surge.py` repeats the same story with colored terminal output and `return 0 if passed else 1` (`demo/surge.py:126-128`).

## Mocking

**Framework:** Not detected. No `unittest.mock`, `pytest-mock` or MSW usage.

**Patterns:**
- Testability is achieved through seams instead of mocks:
  - Storage port + in-memory implementation: `Store` ABC (`backend/app/store/base.py:28`) with `MemoryStore` (`backend/app/store/memory.py:9`).
  - Module-level factories that can be reset: `get_store()` / `reset_store()` (`backend/app/store/__init__.py:14,38`), `get_engine()` / `reset_engine()` (`backend/app/deps.py:10,17`).
  - Environment-driven settings: pydantic-settings `Settings` with `TRACKWISE_` prefix and cached `get_settings()` (`backend/app/config.py:11-40`).
  - Deterministic randomness, so seeded runs are reproducible: `random.Random(4242)` re-seeded in `seed()` (`backend/app/services/seed.py:22,179`), `random.Random(2026)` in telemetry (`backend/app/services/telemetry.py:54`), `np.random.default_rng(seed)` in training (`ai/trackwise_ai/train.py:41,137`).
- The AI layer degrades instead of failing when the model artifact is absent (heuristic backend), so tests can run with `TRACKWISE_AI_ARTIFACTS` unset (`ai/trackwise_ai/forecast.py:97-112`).

**What to Mock:**
- Prefer `TRACKWISE_STORE=memory` (or `reset_store()`) over mocking the database; `MemoryStore` is the documented test path ("process memory (offline demos, tests, laptop fallback)", `backend/app/store/base.py:4`).
- No network mocking library is installed; `demo/run_demo.py` calls a live server.

**What NOT to Mock:**
- The risk/forecast/planner maths in `ai/trackwise_ai/` is pure and deterministic; exercise it directly (`RiskEngine.score`, `recommend_transfer`, `DemandForecaster.forecast`).

## Fixtures and Factories

**Test Data:**
- `backend/app/services/seed.py` is the de facto fixture factory:
  - `build_inventory()` → 24 inventory cells from `SEED_STOCK`
  - `build_assets(inventory)` → tagged assets with deterministic timestamps
  - `build_events()` → 6 seeded events
  - `build_tasks()` → 2 completed tasks
  - `seed(store)` → `store.clear()` + all of the above (`backend/app/services/seed.py:178-188`)
- Domain constants live in `ai/trackwise_ai/catalog.py` (`SEED_STOCK`, `LOCATIONS`, `CATEGORIES`, `FACILITY`).
- A client-side mirror of the same data exists in `frontend/src/lib/domain.ts` (`SEED_STOCK:69-94`, `seedDemoState():304-435`).

**Location:**
- `backend/app/services/seed.py`, `ai/trackwise_ai/catalog.py`, `frontend/src/lib/domain.ts`.

## Coverage

**Requirements:** None enforced. No coverage tool, threshold or report is configured. `.pytest_cache/` is ignored in `.gitignore:7`, and there are 6 `# pragma: no cover` annotations in Python source (e.g. `backend/app/db.py:43`, `backend/app/routers/ws.py:36`, `backend/app/__init__.py:16`), implying `pytest-cov` is intended once tests exist.

**View Coverage:**
```bash
# No coverage command is configured.
```

## Test Types

**Unit Tests:**
- None exist.

**Integration Tests:**
- None exist.

**E2E Tests:**
- Scripted, not browser-driven:
  - `demo/run_demo.py` — full HTTP scenario: reset → baseline assertions → surge → plan assertions → task create/accept/complete → outcome assertions.
  - `demo/surge.py` — same flow with a progress narrative.
  - `ai/trackwise_ai/train.py:135-160` `validate_risk_calibration()` computes a rank-based AUC and Brier score for the risk curve; `main()` computes R² and MAE on an 85/15 split (`ai/trackwise_ai/train.py:169-187`) and writes them into the artifact metrics.
- Operational checks: backend Docker `HEALTHCHECK` curls `/health` (`backend/Dockerfile`); compose healthchecks for Postgres (`pg_isready`) and Redis (`redis-cli ping`) in `docker-compose.yml:16-20,28-32`.

**CI/CD:**
- None. There is no `.github/workflows` or any CI configuration; the git repository (`main` branch) currently has no commits.

## Common Patterns

**Async Testing:**
- Engine mutations are `async` (`create_task`, `update_task`, `ingest`, `set_surge`, `publish` in `backend/app/services/engine.py`). No async test plugin (`pytest-asyncio`, `anyio`) is installed, so async coverage would need one added.

**HTTP Testing:**
- FastAPI's `TestClient` requires `httpx`, which is not in `backend/requirements.txt`. The existing alternative is the live-server approach used by `demo/run_demo.py` (`urllib.request` only, stdlib).

**Error Testing:**
- No test code yet. The API's error contract to assert against: `400` for invalid payloads/transitions, `404` for unknown tasks (`backend/app/routers/workflow.py:29-36`), `400` for unknown network profile (`backend/app/routers/demo.py:43-44`).

**Recommended placement for new tests (prescriptive):**
- Backend: `backend/tests/test_<area>.py`, run with `cd backend && python -m pytest -q` to match the Makefile. Add `pytest` (and `pytest-asyncio`, `httpx` if needed) to a dev requirements file rather than the runtime `backend/requirements.txt`.
- Use `TRACKWISE_STORE=memory`, `reset_store()` and `reset_engine()` between cases for isolation (`backend/app/store/__init__.py:38`, `backend/app/deps.py:17`).
- Frontend: add a runner (e.g. Vitest) plus a `test` script to `frontend/package.json`; none exists today. `npm run typecheck` is the only automated frontend check.

---

*Testing analysis: 2026-12-07*
