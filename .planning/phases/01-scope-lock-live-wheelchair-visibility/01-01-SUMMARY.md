---
phase: 01-scope-lock-live-wheelchair-visibility
plan: 01
subsystem: testing
tags: [pytest, fastapi, pydantic, typescript, ledger, wheelchair]

# Dependency graph
requires: []
provides:
  - "Working backend pytest harness with isolated TestClient fixture"
  - "Wheelchair-only catalogue: one category, four zones, four seed-stock rows"
  - "Five-state asset lifecycle shared by Pydantic, SQL and TypeScript"
  - "Pure derive_inventory() projection with an enforced reconciliation invariant"
affects: [01-02, 01-03, 01-04]

# Tech tracking
tech-stack:
  added: [pytest, httpx]
  patterns:
    - "Ledger-first: per-zone counts are derived from assets, never incremented"
    - "Singleton reset per test (engine + store) to prevent cross-test state leaks"
    - "Closed Literal status unions mirrored across Pydantic and TypeScript"

key-files:
  created:
    - backend/requirements-dev.txt
    - backend/tests/conftest.py
    - backend/tests/test_health.py
    - backend/tests/test_ledger.py
    - backend/app/services/ledger.py
  modified:
    - Makefile
    - ai/trackwise_ai/catalog.py
    - backend/app/schemas.py
    - frontend/src/lib/types.ts
    - frontend/src/lib/domain.ts
    - backend/app/models.py
    - database/schema.sql

key-decisions:
  - "AssetStatus is one closed Literal shared by the Asset model and the AssetAdjust request, so invalid states are rejected at the Pydantic boundary"
  - "derive_inventory raises ValueError on a broken total-vs-counts invariant instead of silently repairing it"
  - "Kept the frontend offline fallback engine in sync with the pruned catalogue so demo mode cannot reference a removed category"

patterns-established:
  - "Inventory projection: available counts only status == 'available'; every other state is preserved in its own column"
  - "Test isolation via reset_engine() + reset_store() around a TestClient context manager"

requirements-completed: [INV-01, INV-03]

# Metrics
duration: 11min
completed: 2026-12-08
---

# Phase 1 Plan 1: Scope Lock & Live Wheelchair Visibility Summary

**Wheelchair-only catalogue with a five-state asset lifecycle, a pure ledger→inventory projection that enforces total = sum of states, and a green pytest harness (7 passed)**

## Performance

- **Duration:** ~11 min (includes completing a prior partial attempt at task 1)
- **Started:** 2026-12-08T01:09:00Z (approx., from the partial task-1 files)
- **Completed:** 2026-12-08T01:20:22Z
- **Tasks:** 3
- **Files modified:** 12

## Accomplishments

- Backend pytest harness bootstrapped: dev requirements, isolated TestClient fixture (memory store, singletons reset), health smoke test, `make test` wired to `backend/.venv`.
- Catalogue locked to v1 scope: one wheelchair category, exactly Ward A / Ward B / Ward C / ED, four wheelchair seed-stock rows, unused `zone_of()` removed.
- Five-state lifecycle (`available`, `in_use`, `in_transit`, `cleaning`, `maintenance`) added to Pydantic (`AssetStatus`), the inventory ORM row, the SQL schema and the TypeScript mirrors, plus an `AssetAdjust` request contract.
- `derive_inventory()` projects per-zone counts from the asset ledger, counts availability only from `available`, and raises on a broken invariant; covered by Ward B (12 = 8+2+1+1), all-non-available, four-zone ordering and reconciliation tests.

## Task Commits

Each task was committed atomically:

1. **task 1: bootstrap the pytest harness** - `c4ce1b3` (test)
2. **task 2: prune the catalogue to wheelchairs and add five-state contracts** - `47e739d` (feat)
3. **task 3: derive zone inventory from the asset ledger** - `77385c0` (feat)

## Files Created/Modified

- `backend/requirements-dev.txt` - pytest and httpx ranges for the test env
- `backend/tests/conftest.py` - isolated TestClient fixture with engine/store resets
- `backend/tests/test_health.py` - health endpoint smoke test
- `backend/tests/test_ledger.py` - catalogue/seed-stock and `derive_inventory()` tests
- `backend/app/services/ledger.py` - pure ledger→inventory projection
- `Makefile` - test target uses the backend venv interpreter
- `ai/trackwise_ai/catalog.py` - wheelchair-only categories and seed stock
- `backend/app/schemas.py` - `AssetStatus`, five-state `Asset`, `InventoryItem.cleaning`, `AssetAdjust`
- `frontend/src/lib/types.ts` - TS mirror of the five-state ledger types
- `frontend/src/lib/domain.ts` - pruned fallback catalogue/seed and wheelchair-only demo tasks/events
- `backend/app/models.py` - `InventoryRow.cleaning`
- `database/schema.sql` - `inventory.cleaning`

## Decisions Made

- `AssetStatus` is a single closed Literal reused by both `Asset.status` and `AssetAdjust.status`, keeping the API contract and the persistence strings aligned.
- `derive_inventory` treats a mismatched total as an error (fail loudly) rather than reconciling silently; the plan's threat register (T-01-02) depends on this.

## Deviations from Plan

None - plan executed exactly as written. (Task 1 had been partially prepared in a prior session but never committed; the files matched the plan spec, were verified against all acceptance criteria, and were committed as one task commit.)

## Issues Encountered

- `frontend/tsconfig.tsbuildinfo` is tracked in git and is rewritten by every `npm run typecheck`; it was restored after each check to keep the working tree clean. Pre-existing repo hygiene issue, out of scope here.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Test harness, pruned catalogue, five-state contracts and the ledger projection are all in place for plan 01-02 to mutate the ledger and re-verify the projection.
- No blockers.

## Self-Check: PASSED

All 5 created files exist on disk; all 3 task commits (c4ce1b3, 47e739d, 77385c0) exist in git history.

---
*Phase: 01-scope-lock-live-wheelchair-visibility*
*Completed: 2026-12-08*
