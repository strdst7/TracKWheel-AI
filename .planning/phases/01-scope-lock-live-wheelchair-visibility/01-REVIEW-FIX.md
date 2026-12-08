---
phase: 01-scope-lock-live-wheelchair-visibility
fixed_at: 2026-12-08T03:12:00Z
review_path: .planning/phases/01-scope-lock-live-wheelchair-visibility/01-REVIEW.md
iteration: 1
findings_in_scope: 20
fixed: 20
skipped: 0
status: all_fixed
---

# Phase 1: Code Review Fix Report

**Fixed at:** 2026-12-08T03:12:00Z
**Source review:** `.planning/phases/01-scope-lock-live-wheelchair-visibility/01-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 20 (4 Critical, 16 Warning; Info findings excluded by `fix_scope: critical_warning`)
- Fixed: 20
- Skipped: 0

**Verification after the fixes:**
- `cd backend && .venv/bin/python -m pytest -q` → **39 passed**
- `cd frontend && npm run typecheck` → **clean**
- `demo/run_demo.py` against a live server → **PASS** with the locked story: 8 available / 91% → move 4 → 12 available / 11%

## Fixed Issues

### CR-01: Completing an already-completed task re-applies the transfer

**Files modified:** `backend/app/services/engine.py`, `backend/tests/test_api.py`
**Commit:** 66d0ca5
**Status:** fixed: requires human verification (logic)
**Applied fix:** `update_task` now returns early when the requested status equals the current status, so a retried/double-clicked `completed` PATCH has no side effects. Regression test patches `completed` twice and asserts inventory is unchanged the second time.

### CR-02: Cross-zone `transfer_in` cannot find the in-transit asset

**Files modified:** `backend/app/services/engine.py`, `backend/tests/test_api.py`
**Commit:** 0b4fee7
**Status:** fixed: requires human verification (logic)
**Applied fix:** For `transfer_in` without `asset_code`, candidates are resolved by category alone (any `in_transit` unit) instead of requiring the receiving zone; the destination zone is still validated. Test: `transfer_out` in Ward C then `transfer_in` in Ward B moves one unit C → B.

### CR-03: Completed recommendations permanently suppress future plans

**Files modified:** `backend/app/services/engine.py`, `backend/tests/test_api.py`
**Commit:** f214178
**Status:** fixed: requires human verification (logic)
**Applied fix:** `_plan` only carries an `accepted` record forward while its task is still active; closed records are kept as history and a new open plan is created with a sequence suffix (`rec-...-2`). Test: a still-critical Ward B gets a new plan after a completed 1-unit transfer.

### CR-04: Surge consumption changes the locked demo numbers

**Files modified:** `backend/app/services/engine.py`, `backend/tests/test_api.py`
**Commit:** 4b0b0f4
**Status:** fixed: requires human verification (behaviour decision)
**Applied fix:** Chose the locked story as canonical: `set_surge` no longer moves two units to `in_use` (a surge is a demand signal, not a movement). README/scope-lock already documented 91% → move 4 → 11%, so no doc change was needed. Engine-level test now asserts 8 available / expected 15 / risk 91 / quantity 4 / risk-after 11.

### WR-01: `seed_on_start` is ignored and every startup wipes the store

**Files modified:** `backend/app/services/engine.py`, `backend/tests/test_api.py`
**Commit:** 03e0313
**Status:** fixed: requires human verification (logic)
**Applied fix:** `bootstrap` seeds only when `seed_on_start` is set *and* the store is empty; otherwise it refreshes in place. `/demo/reset` remains the explicit re-seed path. Test: a consumed unit survives `bootstrap()`.

### WR-02: Surge consumption is not idempotent and is never restored

**Files modified:** `backend/app/services/engine.py`, `backend/app/routers/demo.py`, `backend/tests/test_api.py`
**Commit:** a6e131f
**Status:** fixed: requires human verification (logic)
**Applied fix:** With the consumption removed under CR-04 there is no stock to restore; repeated surge requests now only update the signal (the `since` timestamp is preserved), and `POST /api/demo/surge/clear` exposes `clear_surge`.

### WR-03: A short transfer is still marked completed

**Files modified:** `backend/app/services/engine.py`, `backend/tests/test_api.py`
**Commit:** 8402714
**Status:** fixed: requires human verification (logic)
**Applied fix:** `_apply_transfer` returns the number moved and only completes the recommendation when the full quantity moved. `update_task` keeps the task `accepted` on a shortfall and logs moved/shortfall in the event payload. Test: an ED task for 10 units with only 6 available stays `accepted` with no `completed_at`.

### WR-04: `TaskCreate` input is unvalidated and can 500

**Files modified:** `backend/app/schemas.py`, `backend/app/services/engine.py`, `backend/tests/test_api.py`
**Commit:** bdac321
**Status:** fixed
**Applied fix:** Unknown from/to locations now raise `ValueError` (→ 400) via `LOCATION_BY_ID.get`; `quantity` is `Field(ge=1)` and `sla_minutes` is `Field(gt=0)` (→ 422). Tests cover `from_location_id="nope"`, quantity 0/-3 and `sla_minutes=0`.

### WR-05: `ScanEvent.quantity` is accepted but ignored

**Files modified:** `backend/app/schemas.py`
**Commit:** f984fe9
**Status:** fixed
**Applied fix:** Removed the ignored `quantity` field and documented that the ledger is per-unit: one scan moves exactly one asset.

### WR-06: `occupancy_ratio=0.0` is silently replaced by the ward baseline

**Files modified:** `backend/app/services/engine.py`, `backend/tests/test_api.py`
**Commit:** 80572b0
**Status:** fixed: requires human verification (logic)
**Applied fix:** `predict` now distinguishes `None` from an explicit `0.0`. Test asserts the routine forecast changes when `occupancy_ratio=0.0` is sent.

### WR-07: Read paths and task mutations bypass the engine lock

**Files modified:** `backend/app/services/engine.py`
**Commit:** 55464cd
**Status:** fixed: requires human verification (concurrency)
**Applied fix:** `state()` takes the reentrant engine lock around snapshot + assembly, and `create_task`/`update_task` run their whole read-modify-write section under it (publish stays outside the lock). The full suite exercises these paths.

### WR-08: Task/recommendation lifecycle leaves records stuck or re-openable

**Files modified:** `backend/app/services/engine.py`, `backend/tests/test_api.py`
**Commit:** c40aa48
**Status:** fixed: requires human verification (logic)
**Applied fix:** Cancelling a task reopens its accepted recommendation (clears `task_id`), and `create_task` rejects a recommendation that is not `open`. Tests cover both holes.

### WR-09: `simulator_interval` has no lower bound

**Files modified:** `backend/app/config.py`, `backend/app/services/simulator.py`, `backend/tests/test_realtime.py`
**Commit:** 50a1052
**Status:** fixed
**Applied fix:** `simulator_interval: float = Field(default=8.0, gt=0)` plus a `max(0.5, ...)` clamp in `LedgerSimulator._run`. Test asserts `Settings(simulator_interval=0)` raises `ValidationError`.

### WR-10: Wildcard CORS combined with credentials

**Files modified:** `backend/app/main.py`, `backend/tests/test_health.py`
**Commit:** 890cdb1
**Status:** fixed
**Applied fix:** `allow_credentials` is now only enabled for an explicit origin list; with the `*` wildcard it is disabled. Test asserts `Access-Control-Allow-Origin: *` without `Access-Control-Allow-Credentials`.

### WR-11: `schema.sql` declares two primary keys on `inventory`

**Files modified:** `database/schema.sql`
**Commit:** a51f0b3
**Status:** fixed: requires human verification (no SQL checker in this environment)
**Applied fix:** Both columns are `NOT NULL` with one composite `PRIMARY KEY (location_id, category_id)`.

### WR-12: `make backend` cannot import the AI package

**Files modified:** `Makefile`
**Commit:** 56e04b3
**Status:** fixed
**Applied fix:** The target now sets `PYTHONPATH=../ai:.` and runs `.venv/bin/uvicorn` (the venv created by `make setup`). Verified that `import trackwise_ai, app.main` succeeds with that environment.

### WR-13: Ledger projection discards demand history and skews donor surplus

**Files modified:** `backend/app/services/ledger.py`, `backend/app/services/engine.py`, `backend/tests/test_api.py`
**Commit:** dccb370
**Status:** fixed: requires human verification (logic)
**Applied fix:** `derive_inventory` now carries the catalogue demand baseline (`SEED_STOCK`) into `baseline_demand` / `last_2h_consumption` / `rolling_6h_mean`, so live inventory matches the frontend mirror and the documented ~11% baseline risk. `predict` computes donor demand with the same `_demand_for` the planner uses. Test asserts Ward B baseline fields (10) and the 5–20 baseline risk band.

### WR-14: Assets page silently empties on API failure

**Files modified:** `frontend/src/app/assets/page.tsx`
**Commit:** ae3c400
**Status:** fixed
**Applied fix:** The fetch effect keeps the last good registry on failure and sets an error flag; a visible “Asset registry unavailable” notice is rendered instead of an empty table.

### WR-15: `pruneRecommendations` is a no-op

**Files modified:** `frontend/src/lib/domain.ts`
**Commit:** 1c520e9 (shared with WR-16)
**Status:** fixed
**Applied fix:** Deleted the uncalled no-op helper (it could never dismiss anything).

### WR-16: Demo mode re-opens an accepted recommendation

**Files modified:** `frontend/src/lib/domain.ts`
**Commit:** 1c520e9 (shared with WR-15)
**Status:** fixed: requires human verification (logic)
**Applied fix:** `computeState` now excludes ids already accepted/completed/dismissed when re-planning, matching the backend's carry-forward behaviour, so the same transfer cannot be dispatched twice in demo mode.

## Skipped Issues

None.

---

_Fixed: 2026-12-08T03:12:00Z_
_Fixer: gsd-code-fixer (SubQ Savant 1.4 Free)_
_Iteration: 1_
