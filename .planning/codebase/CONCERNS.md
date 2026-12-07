# Codebase Concerns

**Analysis Date:** 2026-12-07

TrackWise AI is a hackathon-style prototype (FastAPI backend, Next.js frontend, Python AI package) built around a deterministic demo scenario. Most "issues" below are acceptable at demo scale but would be blocking for anything beyond a judged prototype. Items marked **[blocking]** break a documented workflow today.

---

## Tech Debt

**Redis is deployed but never used:**
- Issue: `redis` is in `backend/requirements.txt` (line 7), a `cache` service runs in `docker-compose.yml` (lines 22-32), and `TRACKWISE_REDIS_URL` / `cache_enabled` settings exist in `backend/app/config.py` (lines 22-23) — but no code ever connects to it. `OpsEngine.cache_hit_ratio` (`backend/app/services/engine.py:87-88`) is a hard-coded `return 0.0`.
- Files: `backend/app/config.py`, `backend/requirements.txt`, `docker-compose.yml`, `backend/app/services/engine.py`
- Impact: dead infrastructure, extra container and startup dependency, misleading architecture claims.
- Fix approach: either wire Redis for the WebSocket fan-out / caching, or remove the service, dependency and settings.

**Dead code and unused settings:**
- Issue: `Store.init()` is defined (`backend/app/store/base.py:29-30`) and implemented (`backend/app/store/sql.py:20-21`, `backend/app/store/memory.py:20-21`) but never called anywhere. `reset_store()` (`backend/app/store/__init__.py:38-41`) and `reset_engine()` (`backend/app/deps.py:17-20`) are never used. `OpsEngine._last_state` (`backend/app/services/engine.py:72`, assigned at line 238) and `_moved_units` (lines 73, 83, 557) are written but never read. `Settings.seed_on_start` (`backend/app/config.py:29`) is never consulted.
- Files: `backend/app/store/base.py`, `backend/app/store/__init__.py`, `backend/app/deps.py`, `backend/app/services/engine.py`, `backend/app/config.py`
- Impact: confusing surface area; `seed_on_start` implies persistence survives restarts, which it does not (see Known Bugs).
- Fix approach: delete unused members or make them functional.

**Triple duplication of the domain model:**
- Issue: Catalog data and the risk curve exist in at least three places: `ai/trackwise_ai/catalog.py` + `ai/trackwise_ai/risk.py` (source of truth), `frontend/src/lib/domain.ts` (`CATEGORIES`, `LOCATIONS`, `SEED_STOCK`, `riskScore`), and hard-coded numbers inside `frontend/src/app/recommendations/page.tsx` (calibration curve at lines 162-205) and `frontend/src/store/ops.ts` (`NETWORKS`, lines 9-13). API contracts are hand-mirrored between `backend/app/schemas.py` and `frontend/src/lib/types.ts`.
- Files: `ai/trackwise_ai/catalog.py`, `frontend/src/lib/domain.ts`, `frontend/src/lib/types.ts`, `frontend/src/app/recommendations/page.tsx`, `frontend/src/store/ops.ts`
- Impact: any tuning change must be replicated by hand; the offline "identical engine" fallback silently drifts from the live engine.
- Fix approach: generate TS types/constants from the Python source (or serve them from `/api/meta`) instead of hand-copying.

**Hard-coded model metrics in the UI:**
- Issue: `frontend/src/app/recommendations/page.tsx:101-104` hard-codes R² 0.77, AUC 0.935, MAE 0.61, Brier 0.091, and the calibration curve re-implements the wheelchair logistic constants (`16.5`, `0.673`) at lines 165 and 179. The real values live in `ai/artifacts/demand_model.joblib` and are exposed by `/api/meta` (`backend/app/main.py:58-71`).
- Impact: retraining the model makes the UI lie.
- Fix approach: read from `/api/meta` (`engine.forecaster.metrics`).

**Hard-coded workforce statistics presented as measured:**
- Issue: `frontend/src/app/tasks/page.tsx:43-44` displays "Technicians on shift: 5" and "Median accept time: 38 s · Measured from dispatch to accept" as static strings. Nothing measures accept time.
- Impact: contradicts the README claim "The UI is never faked" (`README.md:164`); a judge poking at it will notice.
- Fix approach: compute from `Task.assigned_at`/`accepted_at`, or label as illustrative.

**Generated artifacts in the working tree / VCS:**
- Issue: `frontend/tsconfig.tsbuildinfo` (95 KB) sits in the frontend root and is not covered by `.gitignore` (which ignores `.next/` but not `*.tsbuildinfo`). `ai/artifacts/demand_model.joblib` is a committed binary model artifact. `frontend/.next/` exists locally (ignored).
- Files: `frontend/tsconfig.tsbuildinfo`, `ai/artifacts/demand_model.joblib`, `.gitignore`
- Impact: noisy commits, stale artifacts, binary blob in history.
- Fix approach: add `*.tsbuildinfo` to `.gitignore`; decide whether the model artifact should be built by `backend/entrypoint.sh` instead of committed.

**`database/schema.sql` is unused and has drifted from the models:**
- Issue: only `database/init/001_bootstrap.sql` is mounted by compose (`docker-compose.yml:13`); `database/schema.sql` is never applied. It contains invalid SQL: `inventory` declares two `PRIMARY KEY` columns on separate lines (`database/schema.sql:20-21`), which PostgreSQL rejects, whereas `backend/app/models.py:35-36` defines a composite primary key via SQLAlchemy.
- Files: `database/schema.sql`, `database/init/001_bootstrap.sql`, `backend/app/models.py`
- Impact: misleading documentation; anyone provisioning the DB from it gets an error.
- Fix approach: fix the composite key syntax, or delete the file and rely on `Base.metadata.create_all`.

**`make backend` is broken without `PYTHONPATH`:**
- Issue: `Makefile` lines 13-15 run `cd backend && ... uvicorn app.main:app`, but `trackwise_ai` lives in `ai/` and is not installed (no `pyproject.toml` in `ai/`). Verified: `cd backend && python3 -c "import trackwise_ai"` → `ModuleNotFoundError`. The README quick start does it correctly with `PYTHONPATH=ai:backend` (`README.md:182-185`).
- Files: `Makefile`, `README.md`
- Impact: documented workflow fails.
- Fix approach: add `PYTHONPATH=../ai:.` to the Makefile target.

**Frontend has no lockfile:**
- Issue: `frontend/package-lock.json` does not exist; `frontend/Dockerfile:6` runs `npm install` against caret ranges. Builds are non-reproducible.
- Fix approach: commit a lockfile and use `npm ci`.

**Documentation drift:**
- Issue: `README.md:218` says "PostgreSQL on `5432`" but compose maps `5433:5432` (`docker-compose.yml:14-15`). `README.md:161` says "Reads are server-rendered", but every page under `frontend/src/app/` is `"use client"` (`page.tsx`, `tasks/page.tsx`, `recommendations/page.tsx`, `assets/page.tsx`, `digital-twin/page.tsx`).
- Impact: small credibility hits in a judged context.

---

## Known Bugs

**Frontend Docker image cannot build [blocking]:**
- Symptom: `docker compose up --build` fails on the frontend stage.
- Cause: `frontend/Dockerfile:28` copies `/app/public`, but `frontend/public/` does not exist.
- Files: `frontend/Dockerfile`
- Trigger: any frontend image build.
- Workaround: create an empty `frontend/public/` (e.g. with a `.gitkeep`) or drop the `COPY` line.

**Every backend restart wipes persisted data:**
- Symptom: with `TRACKWISE_STORE=postgres`, tasks, events and recommendations created before a restart disappear.
- Cause: `lifespan` calls `engine.bootstrap()` (`backend/app/main.py:19-26`), which calls `engine_reset()` → `seeder.seed(store)` → `store.clear()` (`backend/app/services/engine.py:76-84`, `backend/app/services/seed.py:178-188`). `Settings.seed_on_start` exists but is ignored (`backend/app/config.py:29`).
- Impact: the "durable" Postgres path is cosmetic; persistence cannot survive a deploy.
- Fix approach: honour `seed_on_start` and only seed when the store is empty.

**Completing a task twice moves stock twice:**
- Symptom: `PATCH /api/tasks/{id} {"status": "completed"}` sent twice transfers the quantity again.
- Cause: in `update_task` (`backend/app/services/engine.py:480-494`), the transition guard is skipped when `target == task.status` (`if target != task.status and ...`), so the `elif target == "completed": self._apply_transfer(task)` branch runs again.
- Files: `backend/app/services/engine.py`
- Impact: inventory corruption from a retried request; also no idempotency key on the endpoint (`backend/app/routers/workflow.py:29-36`).
- Fix approach: reject no-op transitions, or only apply the transfer on an actual `accepted → completed` transition.

**Duplicate task dispatch from one recommendation:**
- Cause: `create_task` (`backend/app/services/engine.py:419-468`) accepts any `recommendation_id` regardless of the recommendation's current status; a second POST creates a second task and overwrites `task_id`, and both tasks can later complete transfers.
- Fix approach: reject when `rec.status` is already `accepted`/`completed`/`dismissed`.

**WebSocket never reconnects after a disconnect:**
- Cause: `socket.onclose` nulls the socket and schedules `init()` (`frontend/src/store/ops.ts:91-96`), but `init()` early-returns when `get().state` is set (`ops.ts:69-70`). The 5-second polling interval (`ops.ts:100-104`) masks the loss of push updates.
- Files: `frontend/src/store/ops.ts`
- Fix approach: separate `connectSocket()` from initial state load.

**Invalid location/category IDs produce HTTP 500 instead of 400:**
- Cause: `TaskCreate` accepts arbitrary strings (`backend/app/schemas.py:211-221`), and `create_task` indexes `LOCATION_BY_ID[from_id]` / `LOCATION_BY_ID[to_id]` (`backend/app/services/engine.py:440-442`), raising `KeyError`. `predict` indexes `CATEGORY_BY_ID[request.category_id]` (`engine.py:629`). Routers only convert `ValueError` to 400 (`backend/app/routers/workflow.py:21-52`).
- Fix approach: validate IDs in the engine or Pydantic models and raise `ValueError`.

**`occupancy_ratio=0.0` is silently ignored:**
- Cause: `occupancy = request.occupancy_ratio or self._occupancy(...)` (`backend/app/services/engine.py:630`) treats an explicit 0.0 as falsy.

**Demo-mode task event text is wrong for non-terminal statuses:**
- Cause: in `frontend/src/store/ops.ts:265-272`, anything other than `accepted` falls through to "Transfer completed…" even for `assigned`/`cancelled`.

**Cancelling a completed task is allowed:**
- Cause: `target != "cancelled"` bypasses the transition table (`backend/app/services/engine.py:482-484`); a completed task can be set to `cancelled` after stock already moved, leaving task state inconsistent with inventory.

---

## Security Considerations

**No authentication or authorization anywhere:**
- Risk: every endpoint, including destructive ones, is open: `/api/demo/reset` (wipes all state), `/api/tasks` (stock movement), `/api/events/scan`, `/api/demo/network/{profile}`, and the `/ws` WebSocket that streams full facility state. Routers in `backend/app/routers/` have no dependencies/guards.
- Current mitigation: none. Acceptable only because it is a local demo.
- Recommendations: never expose this API beyond localhost; add an auth dependency before any deployment.

**CORS wildcard with credentials:**
- Risk: `allow_origins=["*"]` combined with `allow_credentials=True` (`backend/app/main.py:39-45`, default `cors_origins="*"` in `backend/app/config.py:16`). Starlette will echo arbitrary origins, so any website could drive the API from a visitor's browser.
- Recommendations: restrict origins for anything non-demo.

**Default database credentials committed:**
- Risk: `trackwise/trackwise` in `docker-compose.yml:8-10` and as defaults in `backend/app/config.py:20`. Fine for local demo, dangerous if copied.
- Current mitigation: `.env` files are gitignored (`.gitignore:17-18`); `.env.example` contains no secrets.

**Model artifact loading is code execution:**
- Risk: `joblib.load` (`ai/trackwise_ai/forecast.py:104-109`, `ai/trackwise_ai/train.py:191-202`) deserializes pickle payloads. The committed `ai/artifacts/demand_model.joblib` is trusted today, but anyone who can replace it gets code execution in the backend container.
- Recommendations: regenerate artifacts in build, verify hashes, or move to a safe serialization format.

**Unbounded inputs:**
- Risk: `ScanEvent.quantity` has no bounds (`backend/app/schemas.py:235`) and `ingest` computes `delta = max(1, scan.quantity)` (`backend/app/services/engine.py:582`), so a single `transfer_in` scan with `quantity=1000000` inflates a cell. `SurgeRequest.arrivals_2h` and `TaskCreate.quantity` are likewise unconstrained. No request size limits or rate limiting.

**WebSocket fan-out leaks full state:**
- Risk: `/ws` (`backend/app/routers/ws.py:14-39`) sends the complete `DashboardState` to any client, no origin check, no auth.

---

## Performance Bottlenecks

**Full-table snapshot on every request:**
- Problem: `SqlStore.snapshot()` loads every row of inventory, risk, recommendation, task, event and asset tables (`backend/app/store/sql.py:23-54`), and read routers call it per request: `/api/inventory` via `state()` (`backend/app/routers/read.py:29`), `/api/assets` (line 44), `/api/recommendations` (line 64), `/api/events` (line 80), plus `/api/facility` (line 24).
- Cause: no query scoping, no pagination.
- Improvement path: dedicated queries per endpoint; paginate; cache the assembled state.

**Every mutation recomputes the world:**
- Problem: `refresh()` runs on every scan/task/surge (`backend/app/services/engine.py:230-240`): one snapshot for inventory, another inside `_plan` (line 168), then `state()` snapshots again (line 243). `SqlStore.save_risks` deletes and re-inserts all risk rows on each refresh (`backend/app/store/sql.py:62-69`). Each `_find_task` / `_find_recommendation` also loads a full snapshot (`engine.py:407-417`).
- Improvement path: keep state in memory and treat the DB as a write-behind log; diff risk rows instead of delete+insert.

**Sync SQLAlchemy blocks the event loop:**
- Problem: `async` route handlers (`backend/app/routers/workflow.py`) call synchronous store operations; under Postgres latency the whole server stalls per request.
- Improvement path: use `run_in_threadpool` or an async driver.

**Sequential WebSocket broadcast in the ingest path:**
- Problem: `Hub.broadcast` sends to each client with a 1.5 s timeout one after another (`backend/app/services/broadcast.py:42-47`), and `publish` is awaited inside mutations (`backend/app/services/engine.py:332-339`). N slow clients add up to N × 1.5 s to the scan round-trip.
- Improvement path: `asyncio.gather` with per-client timeouts, or fan out via Redis pub/sub.

**Full state payload pushed on every change:**
- Problem: each mutation broadcasts the entire dashboard JSON (`engine.py:332-339`) and the client also polls `/api/facility` every 5 s when the socket is down (`frontend/src/store/ops.ts:100-104`). Payload grows with events/inventory/tasks.

---

## Fragile Areas

**Concurrency correctness in `OpsEngine`:**
- Files: `backend/app/services/engine.py`
- Why fragile: `create_task`, `update_task` and `ingest` do read-modify-write without holding `self._lock` (`engine.py:419-621`); safety depends on a single uvicorn worker and no awaits between read and write. Two workers (or a sync endpoint running in the threadpool) can double-apply transfers or lose updates. `_apply_transfer` is not idempotent (see Known Bugs).
- Safe modification: wrap mutation bodies in `self._lock`, add idempotency to completion.
- Test coverage: none.

**Divergent store semantics:**
- Files: `backend/app/store/memory.py:23-31`, `backend/app/store/sql.py:23-54`
- Why fragile: `MemoryStore.snapshot()` returns references to live stored objects, while `SqlStore` returns detached Pydantic copies. `backend/app/store/base.py:1-8` claims "behaviour cannot drift between the two", but code that mutates snapshot objects (e.g. `_apply_transfer`, `_plan`'s `rec.status = "dismissed"`) persists implicitly in memory and only by explicit `save_*` in SQL. Any new code that forgets a save works in memory mode and breaks on Postgres.
- Safe modification: deep-copy in `MemoryStore.snapshot()` or always save explicitly.

**Reset races:**
- Files: `backend/app/services/engine.py:80-84`
- Why fragile: `engine_reset()` clears and reseeds the store without the lock; a concurrent read or WS push can observe an empty or half-seeded facility. Two concurrent resets can also collide on fixed seed IDs (`backend/app/services/seed.py:116-118`, `evt-seed-{minutes}`) in Postgres.

**Demo determinism is tightly coupled to data:**
- Files: `demo/run_demo.py:101-204`, `README.md:30-42`
- Why fragile: the demo asserts exact values (demand 15, 4-unit transfer, Ward C donor, confidence ≥ 0.90, residual risk ≤ 15). Any change to `ai/trackwise_ai/catalog.py` seed stock or to the model artifact changes those numbers and breaks the script and the README table. It is good that the script asserts, but it makes the numbers effectively load-bearing constants.

**Global mutable singletons:**
- Files: `backend/app/deps.py:7` (`_engine`), `backend/app/store/__init__.py:11` (`_store`), `backend/app/services/broadcast.py:54` (`hub`), `backend/app/services/telemetry.py:109` (`telemetry`), `backend/app/services/telemetry.py:54` and `backend/app/services/seed.py:22` (module RNGs)
- Why fragile: shared mutable state across requests; `get_engine()` has no lock; the telemetry radio profile is process-wide, so one client switching to LTE changes what every other client sees, and it is not persisted.

**Frontend store module state:**
- Files: `frontend/src/store/ops.ts:57-59`
- Why fragile: `socket`, `retry` and `poll` are module-level variables with no teardown; under React StrictMode double-effects or Next.js HMR, multiple intervals and sockets can accumulate. `lastError` is set (lines 106, 115, 313) but never rendered by any component, so mutation failures are invisible.

**Error handling in store actions is inconsistent:**
- Files: `frontend/src/store/ops.ts:120-215, 217-288`
- Why fragile: `triggerSurge`, `resetScenario`, `createTask` and `advanceTask` use `try/finally` with no `catch`; failed API calls become unhandled rejections with no user feedback (only `simulateScan` catches).

---

## Scaling Limits

**Single-process architecture:**
- Current capacity: one uvicorn process; in-memory `surges` dict and `Hub` client set (`backend/app/services/engine.py:70`, `backend/app/services/broadcast.py:20`).
- Limit: cannot run multiple replicas behind a load balancer — each replica has its own WebSocket clients and surge state, and Redis (already deployed) is not used for fan-out.
- Scaling path: move hub and surge state into Redis pub/sub, make the engine stateless per request or shard by facility.

**Unbounded table growth:**
- Current capacity: `MemoryStore` caps events at 500 (`backend/app/store/memory.py:50-53`); `SqlStore` has no retention at all (`backend/app/store/sql.py:85-88`), and recommendations (including dismissed ones) are never pruned.
- Limit: snapshot cost grows linearly with every scan event forever.
- Scaling path: retention job on `events`, archival of closed recommendations.

**Serialized refresh throughput:**
- Current capacity: a single `threading.RLock` serializes all `refresh()` computations (`backend/app/services/engine.py:71, 230-240`), each of which is O(inventory × model inference + plan search) with a per-cell logistic fit loop (`ai/trackwise_ai/recommend.py:133-144`).
- Scaling path: incremental per-cell recompute; cache forecasts.

**API payload size:**
- `/api/facility` returns the entire dashboard state with no pagination (`backend/app/schemas.py:197-208`).

---

## Dependencies at Risk

**`xgboost` is a heavyweight dependency that isn't used by the shipped artifact:**
- Risk: `backend/requirements.txt:10` pins `xgboost>=2.1,<4.0`, but the committed artifact `ai/artifacts/demand_model.joblib` was trained with `sklearn-hgb` (HistGradientBoostingRegressor), and `ai/trackwise_ai/train.py:108-132` silently falls back to sklearn. Two training backends mean the model in production may differ from the one described.
- Impact: large image, ambiguous provenance of the model.
- Migration plan: pick one backend and remove the other.

**`pandas` is installed but never imported:**
- Risk: unused ~large dependency in `backend/requirements.txt:8` (verified: no `import pandas` anywhere).
- Migration plan: remove it.

**`redis` Python package unused:**
- See Tech Debt.

**No lockfile for the frontend:**
- Risk: `next`, `react`, `zustand` etc. resolve to whatever a caret range serves at build time; `zustand ^4.5.7` with React 19 can produce peer-dependency warnings/breakage.
- Migration plan: commit `package-lock.json`, use `npm ci`.

**Backend requirements use ranges, not pins:**
- `backend/requirements.txt` uses `>=,<` ranges; a fresh install can pull newer minors between demos.

---

## Missing Critical Features

**No automated tests at all:**
- Problem: there are zero test files in the repository (no `*_test.py`, `*.test.ts`, `conftest.py`, `pytest.ini`, `pyproject.toml`, `vitest.config.*`, `jest.config.*` or `playwright.config.*`), yet `Makefile:23-24` defines `make test` (`python -m pytest -q`) and `docs/ARCHITECTURE.md:111` mentions tests.
- Blocks: safe refactoring; regression detection for the demo numbers.

**No CI pipeline:**
- Problem: no `.github/` or any CI config exists. Nothing verifies `npm run typecheck`, the backend imports, or the demo script.

**No database migrations:**
- Problem: `Base.metadata.create_all` (`backend/app/db.py:38`) only creates missing tables; column changes on an existing Postgres volume are never applied. No Alembic.

**No error surface in the UI:**
- Problem: `lastError` is never displayed (see Fragile Areas); failed dispatches look like nothing happened.

**No data retention / archival:**
- Problem: events and recommendations grow forever in Postgres.

**No authentication (intentional MVP scope, but still a gap):**
- Problem: any network exposure is fully open (see Security Considerations).

---

## Test Coverage Gaps

**Entire codebase is untested:**
- What's not tested: backend engine state machine (`backend/app/services/engine.py`), task transitions and transfer application, store parity between `MemoryStore` and `SqlStore`, AI forecast/risk/planner math (`ai/trackwise_ai/`), API contracts (`backend/app/routers/`), frontend store and offline engine (`frontend/src/store/ops.ts`, `frontend/src/lib/domain.ts`).
- Files: all of `backend/`, `ai/`, `frontend/src/`
- Risk: the double-completion stock bug, store drift and the WS reconnect bug above all went unnoticed; any catalog or model change can silently break the demo.
- Priority: High for `OpsEngine` task/transfer paths and store parity; Medium for AI math golden tests; Low for UI.

**Only implicit verification:** `demo/run_demo.py` and `demo/surge.py` act as end-to-end smoke tests against a running API, but they require a live server and are not wired into `make test`.

---

*Concerns audit: 2026-12-07*
