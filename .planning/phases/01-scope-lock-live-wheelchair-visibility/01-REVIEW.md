---
phase: 01-scope-lock-live-wheelchair-visibility
reviewed: 2026-12-08T02:30:08Z
depth: standard
files_reviewed: 29
files_reviewed_list:
  - Makefile
  - README.md
  - ai/trackwise_ai/catalog.py
  - backend/app/config.py
  - backend/app/main.py
  - backend/app/models.py
  - backend/app/routers/workflow.py
  - backend/app/schemas.py
  - backend/app/services/engine.py
  - backend/app/services/ledger.py
  - backend/app/services/seed.py
  - backend/app/services/simulator.py
  - backend/requirements-dev.txt
  - backend/tests/conftest.py
  - backend/tests/test_api.py
  - backend/tests/test_consistency.py
  - backend/tests/test_health.py
  - backend/tests/test_ledger.py
  - backend/tests/test_realtime.py
  - backend/tests/test_seed.py
  - database/schema.sql
  - docs/scope-lock.md
  - frontend/src/app/assets/page.tsx
  - frontend/src/app/digital-twin/page.tsx
  - frontend/src/app/page.tsx
  - frontend/src/app/recommendations/page.tsx
  - frontend/src/app/tasks/page.tsx
  - frontend/src/lib/domain.ts
  - frontend/src/lib/types.ts
findings:
  critical: 4
  warning: 16
  info: 6
  total: 26
status: issues_found
---

# Phase 01: Code Review Report

**Reviewed:** 2026-12-08T02:30:08Z
**Depth:** standard
**Files Reviewed:** 29
**Status:** issues_found

## Summary

Phase 1 moved the backend from hand-maintained counters to a per-unit wheelchair ledger and added a simulator and operator controls on top of the same mutation loop. The ledger projection itself is sound (the consistency test proves `derive_inventory(assets) == inventory` after every operation), but the surrounding lifecycle code has several reproducible correctness defects: completing a task twice moves stock twice, a cross-zone `transfer_in` scan cannot find the unit it is receiving, completed recommendations permanently suppress future plans, and the surge control changes the locked demo numbers (91% / transfer 4 becomes ~99% / transfer 6).

Severity mapping: **Critical Issues** are BLOCKER-class findings (incorrect behaviour, security, data loss). **Warnings** are WARNING-class (robustness, maintainability, quality). **Info** items are non-blocking suggestions.

## Critical Issues

### CR-01: Completing an already-completed task re-applies the transfer (BLOCKER)

**File:** `backend/app/services/engine.py:630-644`
**Issue:** `update_task` only validates the transition when `target != task.status`, but the side-effect branch runs whenever `patch.status` is set. A repeated `PATCH /api/tasks/{id} {"status": "completed"}` (client retry, double click, stale UI) executes `_apply_transfer(task)` again and moves another `task.quantity` units. Reproduced with a 6-unit task: Ward B went 12 → 18 available and Ward C 18 → 6 after the duplicate PATCH.
**Fix:**
```python
elif patch.status:
    target = patch.status
    if target == task.status:
        return task  # nothing to do, no side effects
    if target not in TASK_FLOW[task.status] and target != "cancelled":
        raise ValueError(f"illegal transition {task.status} -> {target}")
    ...
```
Add a regression test that PATCHes `completed` twice and asserts inventory is unchanged the second time.

### CR-02: Cross-zone `transfer_in` cannot find the in-transit asset (BLOCKER)

**File:** `backend/app/services/engine.py:286-306` (transitions at `69-74`)
**Issue:** `transfer_out` keeps the asset assigned to the source zone (`destination` is only set for `transfer_in`). A subsequent `transfer_in` without `asset_code` searches for in-transit assets whose `location_id == scan.location_id` — i.e. at the destination — so the receiving scan always fails. Reproduced: transfer_out in Ward C, then transfer_in in Ward B → `ValueError: no in_transit asset in Ward B`. `test_consistency` only passes because it scans `transfer_in` at the same source zone, which is not a real transfer.
**Fix:** Resolve `transfer_in` candidates by category alone (any `in_transit` unit), or park transferred units in a neutral transit location on `transfer_out`, and validate that the destination zone exists:
```python
if scan.direction == "transfer_in":
    candidates = [a for a in assets if a.category_id == scan.category_id and a.status == "in_transit"]
else:
    candidates = [a for a in assets if a.location_id == scan.location_id and ...]
```
Add a test: `transfer_out` at A then `transfer_in` at B succeeds and moves one unit A → B.

### CR-03: Completed recommendations permanently suppress future plans (BLOCKER)

**File:** `backend/app/services/engine.py:224-228` (with `237-241`)
**Issue:** Recommendation ids are deterministic (`rec-{category}-{target}-{donor}`). When a previous record with the same id is `accepted`/`completed`, `_plan` re-inserts that record and `continue`s, so no new open recommendation is ever produced for the same target/donor pair. Reproduced: after completing one Ward B ← Ward C transfer, a second surge produced zero recommendations. A genuinely critical ward is silently left without a plan.
**Fix:** Only carry over `accepted` records whose task is still active; for `completed`/`dismissed` records create a new open plan (give it a sequence suffix, e.g. `rec-...-2`, or keep history in a separate table).

### CR-04: Surge consumption changes the locked demo numbers (BLOCKER)

**File:** `backend/app/services/engine.py:515-528`; `README.md:34-40,94`; `docs/scope-lock.md:29-35`
**Issue:** `set_surge` moves up to two available units to `in_use`. After `POST /api/demo/surge` the measured state is Ward B **6 available / expected 15 / risk 98.9 / plan quantity 6 / risk after 11**, while the locked story (`docs/scope-lock.md`, README) says **8 available / 91% / move 4**. The frontend fallback engine does not consume units on surge, so it still produces 91%/4 while live mode produces ~99%/6. `demo/run_demo.py` asserts `quantity == 4` and a baseline risk of 5–20, so it fails against the live backend (baseline risk is 0.0 with the heuristic backend).
**Fix:** Decide which behaviour is canonical. Either remove the two-unit consumption from `set_surge` (keeping the locked 91 → 4 → 11 story) or update scope-lock, README, `run_demo.py` and `frontend/src/lib/domain.ts` to 99 → 6 → 11. Add an engine-level test that asserts the published intermediate numbers so docs cannot drift again.

## Warnings

### WR-01: `seed_on_start` is ignored and every startup wipes the store (WARNING)

**File:** `backend/app/main.py:20-23` (with `backend/app/services/engine.py:91-99`, `backend/app/services/seed.py:100-105`)
**Issue:** `lifespan` always calls `engine.bootstrap()` → `engine_reset()` → `seeder.seed()` → `store.clear()`. With the PostgreSQL store every restart deletes all tasks, events and recommendations, and `Settings.seed_on_start` (`backend/app/config.py:29`) is never read.
**Fix:** In `bootstrap`, honour `get_settings().seed_on_start` and seed only when the store is empty (or on an explicit reset).

### WR-02: Surge consumption is not idempotent and is never restored (WARNING)

**File:** `backend/app/services/engine.py:505-554`
**Issue:** Each surge request consumes two more available units (reproduced: Ward B 8 → 6 → 4 across two calls). `clear_surge` removes the surge entry but leaves the units `in_use`, and no router exposes `clear_surge` at all. Repeated or retried surge requests permanently drain stock; only `/api/demo/reset` recovers.
**Fix:** Record the consumed asset codes and restore them in `clear_surge` (and expose the endpoint), or only consume on the first surge per zone.

### WR-03: A short transfer is still marked completed (WARNING)

**File:** `backend/app/services/engine.py:670-709`
**Issue:** `_apply_transfer` moves `min(task.quantity, available)` but then marks the recommendation `completed` (`708-709`) while `update_task` marks the task completed (`643`). If the donor is short, the ward can remain critical but the plan is closed and, via CR-03, never re-planned. The task still reports the full quantity.
**Fix:** Complete only when `moved == task.quantity`; otherwise keep the recommendation open (or re-plan) and record the shortfall in the event payload and task state.

### WR-04: `TaskCreate` input is unvalidated and can 500 (WARNING)

**File:** `backend/app/services/engine.py:574-598`; `backend/app/schemas.py:219-229`
**Issue:** Unknown `from_location_id`/`to_location_id` raise `KeyError` at `LOCATION_BY_ID[from_id]`, which the router does not translate → HTTP 500 (reproduced with `from_location_id="nope"`). `payload.quantity or ...` treats 0 as absent and accepts negative quantities into the Task.
**Fix:** Resolve with `.get()` and raise `ValueError` (→ 400) when missing; declare `quantity: int | None = Field(default=None, ge=1)` and `sla_minutes: int = Field(default=20, gt=0)`.

### WR-05: `ScanEvent.quantity` is accepted but ignored (WARNING)

**File:** `backend/app/schemas.py:237-244`; `backend/app/services/engine.py:277-313`
**Issue:** The contract exposes `quantity: int = 1`, but `_apply_scan` always moves exactly one asset. A client sending `quantity=5` gets a 200 and one unit moved. `test_scan_consumes_exactly_one_unit` enshrines the one-unit behaviour without documenting the ignored field.
**Fix:** Either remove `quantity` from `ScanEvent` and document one unit per scan, or resolve and validate N units atomically.

### WR-06: `occupancy_ratio=0.0` is silently replaced by the ward baseline (WARNING)

**File:** `backend/app/services/engine.py:746`
**Issue:** `occupancy = request.occupancy_ratio or self._occupancy(...)` treats an explicit 0.0 (empty ward) as missing. Reproduced: `occupancy_ratio=0.0` and omitted both forecast 3.97 routine demand, while `0.5` gives 2.18.
**Fix:** `occupancy = request.occupancy_ratio if request.occupancy_ratio is not None else self._occupancy(request.location_id)`.

### WR-07: Read paths and task mutations bypass the engine lock (WARNING)

**File:** `backend/app/services/engine.py:378-380, 569-668`
**Issue:** `state()` and `create_task`/`update_task` do not take `self._lock`, while every other mutation does. FastAPI runs sync endpoints (`GET /api/facility`, `/api/recommendations`, `POST /api/predict`, …) in a threadpool, so a read can iterate `MemoryStore` dicts or `self.surges` while the event loop (simulator, ingest, surge) mutates them → `RuntimeError: dictionary changed size during iteration` or a torn snapshot.
**Fix:** Take `self._lock` in `state()` (`RLock` is reentrant and `refresh()` already holds it) and around the task mutations, or make store snapshots return copies under a store-level lock.

### WR-08: Task/recommendation lifecycle leaves records stuck or re-openable (WARNING)

**File:** `backend/app/services/engine.py:620-668, 569-604`
**Issue:** Two holes: (1) cancelling a task leaves its recommendation `accepted` forever (reproduced); (2) `create_task` accepts any recommendation id regardless of status, so dispatching a completed/dismissed recommendation flips it back to `accepted` and a later completion can move stock again.
**Fix:** On `cancelled`, reopen or dismiss the linked recommendation; in `create_task` require `rec.status == "open"`.

### WR-09: `simulator_interval` has no lower bound (WARNING)

**File:** `backend/app/config.py:32-33`
**Issue:** `TRACKWISE_SIMULATOR_INTERVAL=0` (or negative) makes `await asyncio.sleep(...)` return immediately, turning the simulator into a busy loop that hammers the store and broadcasts state continuously.
**Fix:** `simulator_interval: float = Field(default=8.0, gt=0)` (pydantic-settings) and/or clamp in `LedgerSimulator._run`.

### WR-10: Wildcard CORS combined with credentials (WARNING)

**File:** `backend/app/main.py:43-49`; `backend/app/config.py:16`
**Issue:** The default is `allow_origins=["*"]` with `allow_credentials=True`. Starlette then reflects the request `Origin` and sends `Access-Control-Allow-Credentials: true`, so any website can make credentialed cross-origin requests as soon as cookies or auth exist. Confirmed in the installed Starlette `CORSMiddleware`.
**Fix:** Default to explicit origins (e.g. `http://localhost:3000`), or set `allow_credentials=False` when the wildcard is used.

### WR-11: `schema.sql` declares two primary keys on `inventory` (WARNING)

**File:** `database/schema.sql:19-21`
**Issue:** `location_id VARCHAR(48) PRIMARY KEY` and `category_id VARCHAR(48) PRIMARY KEY` are two separate primary-key constraints. PostgreSQL rejects this (“multiple primary keys ... are not allowed”); confirmed the same rejection with SQLite. The file header claims it can provision the data model independently, but it cannot be executed.
**Fix:**
```sql
CREATE TABLE IF NOT EXISTS inventory (
    location_id VARCHAR(48) NOT NULL,
    category_id VARCHAR(48) NOT NULL,
    ...
    PRIMARY KEY (location_id, category_id)
);
```

### WR-12: `make backend` cannot import the AI package (WARNING)

**File:** `Makefile:17-19`
**Issue:** The target runs `uvicorn app.main:app` from `backend/` without `PYTHONPATH`, but `app.main` imports `trackwise_ai` from `ai/`. Confirmed: `backend/.venv/bin/python -c "import trackwise_ai"` → `ModuleNotFoundError`. The README's Phase 1 quick start instructs developers to use this target. It also uses whatever `uvicorn` is on PATH rather than the venv created by `make setup`.
**Fix:**
```make
backend:
	cd backend && PYTHONPATH=../ai:. TRACKWISE_STORE=memory TRACKWISE_AI_ARTIFACTS=../ai/artifacts \
		.venv/bin/uvicorn app.main:app --reload --port 8000
```

### WR-13: Ledger projection discards demand history and skews donor surplus (WARNING)

**File:** `backend/app/services/ledger.py:9-44`; `backend/app/services/engine.py:769-776`
**Issue:** `derive_inventory` never populates `baseline_demand`, `last_2h_consumption` or `rolling_6h_mean` (the previous seed values were removed in this phase), so the live inventory always reports 0 while the frontend mirror still seeds 6/10/9/7. The forecaster consumes these fields, and `predict` computes donor surplus from `max(rolling_6h_mean, baseline_demand)` = 0, overestimating every donor's surplus.
**Fix:** Either carry demand history through the projection (from events or a stored counter) or stop consuming the fields; in `predict`, use the same per-donor demand calculation as `_plan`.

### WR-14: Assets page silently empties on API failure (WARNING)

**File:** `frontend/src/app/assets/page.tsx:36-38, 86`
**Issue:** The effect swallows errors with `.catch(() => setAssets([]))`. When the API is unreachable — exactly the case the app is designed to survive in demo mode — the registry shows “0 of 0 units / No wheelchairs match this filter” even though the pushed state still has 58 wheelchairs. No error is surfaced.
**Fix:** Keep the last good list (or derive rows from state), and show a notice such as “asset registry unavailable” instead of an empty table.

### WR-15: `pruneRecommendations` is a no-op (WARNING)

**File:** `frontend/src/lib/domain.ts:269-277`
**Issue:** `active` is built from the same array that is then filtered, so `r.status === "open" && !active.has(r.id)` can never be true. The exported function never dismisses anything (and is currently uncalled).
**Fix:** Compute the set of currently planned ids (e.g. from `planOne` on the new risks) and dismiss open recommendations not in it, or delete the function.

### WR-16: Demo mode re-opens an accepted recommendation (WARNING)

**File:** `frontend/src/lib/domain.ts:213-220`
**Issue:** After a recommendation is accepted, `computeState` moves it to history but immediately re-plans an identical open recommendation with the same id, so the same transfer can be dispatched twice in demo mode. The backend `_plan` avoids this by carrying the accepted record forward.
**Fix:** Exclude ids already accepted/completed from the planned output, or carry the prior status forward as the backend does.

## Info

### IN-01: Seed data is duplicated between the catalogue and the TS mirror (INFO)

**File:** `ai/trackwise_ai/catalog.py:89-95`; `frontend/src/lib/domain.ts:64-69`
**Issue:** `SEED_STOCK` exists in both languages. The backend seeder no longer reads the catalogue copy (only `test_ledger.py` does), so the two can drift silently.
**Fix:** Delete one copy or generate the TS constants from the catalogue.

### IN-02: Technician rosters diverge (INFO)

**File:** `backend/app/services/seed.py:21-25`; `frontend/src/lib/domain.ts:71-77`
**Issue:** Three technicians in the backend, five in the frontend mirror; demo mode can assign people the live system does not know.
**Fix:** Keep one shared roster.

### IN-03: Dead/stub engine surface (INFO)

**File:** `backend/app/services/engine.py:101-103, 255-275, 545-554, 694`
**Issue:** `cache_hit_ratio` always returns 0.0; `clear_surge` has no caller; `_transition(actor=...)` is never used; `_moved_units` is written but never read.
**Fix:** Remove them or wire them into an endpoint/report.

### IN-04: Ledger projection hardcodes the wheelchair category (INFO)

**File:** `backend/app/services/ledger.py:12`
**Issue:** `derive_inventory` ignores each asset's `category_id` and labels every row as wheelchair. Correct under the wheelchair-only scope lock, but a latent trap if a second category is ever added.
**Fix:** Group by `asset.category_id`, or assert every asset is a wheelchair before projecting.

### IN-05: README documents the wrong PostgreSQL port (INFO)

**File:** `README.md:218`
**Issue:** Says “PostgreSQL on 5432”, but `docker-compose.yml` maps host `5433` → container `5432` (Redis is `6380`).
**Fix:** Change to 5433 (and mention Redis 6380 if relevant).

### IN-06: `/health` reports the configured store, not the active one (INFO)

**File:** `backend/app/main.py:56-59`
**Issue:** When PostgreSQL is unreachable and `get_store()` falls back to memory, `/health` still reports `settings.store` (e.g. “postgres”), which is misleading during a demo or incident.
**Fix:** Return `type(get_engine().store).__name__` (the engine already logs this at startup).

---

_Reviewed: 2026-12-08T02:30:08Z_
_Reviewer: OpenCode (gsd-code-reviewer)_
_Depth: standard_
