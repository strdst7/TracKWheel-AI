---
phase: 01-scope-lock-live-wheelchair-visibility
plan: 02
subsystem: api
tags: [fastapi, pydantic, websocket, asyncio, pytest, ledger, wheelchair]

# Dependency graph
requires:
  - phase: 01-01
    provides: "Five-state asset contracts, derive_inventory() projection and the isolated pytest harness"
provides:
  - "58-unit wheelchair ledger seeded as the single source of truth (Ward B = 12/8/2/1/1)"
  - "Asset-level scan ingest, operator adjustment API and transfer application"
  - "Background LedgerSimulator as a third event source through the same pipeline"
  - "Full-snapshot WebSocket push proven by test"
affects: [01-03, 01-04, 02, 03, 04, 05, 06]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Ledger-first mutation: every path changes one Asset then re-derives inventory via _sync_inventory()"
    - "One pipeline for all producers (HTTP scan, simulator tick, operator surge/adjust) with no source branching"
    - "Scan directions map onto a fixed (required source state → target state) table"

key-files:
  created:
    - backend/app/services/simulator.py
    - backend/tests/test_seed.py
    - backend/tests/test_api.py
    - backend/tests/test_realtime.py
  modified:
    - backend/app/services/seed.py
    - backend/app/services/ledger.py
    - backend/app/services/engine.py
    - backend/app/routers/workflow.py
    - backend/app/config.py
    - backend/app/main.py

key-decisions:
  - "adjust_asset() is async so an operator adjustment can await the same WebSocket publish as every other mutation (the plan sketch showed a sync handler)"
  - "derive_inventory() timestamps derive from the ledger instead of wall-clock now(), making the projection a pure function that can be re-derived and compared for equality"
  - "The simulator's asset choice is deterministic: seeded Random(2026), zone picked first, transition order shuffled, lowest-code eligible unit chosen"

patterns-established:
  - "Counter drift is impossible by construction: derive_inventory() is the only writer of zone counts"
  - "Every mutation ends in refresh() + publish(full snapshot)"

requirements-completed: [INV-01, INV-02, INV-03, INV-04]

# Metrics
duration: 3min
completed: 2026-12-08
---

# Phase 1 Plan 2: Live Wheelchair Ledger Summary

**58-unit wheelchair ledger with Ward B at 12/8/2/1/1, asset-level scan/adjust/transfer/simulator event sources sharing one pipeline, and full-snapshot WebSocket push proven end to end**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-12-08T01:28:33Z
- **Completed:** 2026-12-08T01:31:54Z
- **Tasks:** 3
- **Files modified:** 10 (4 created, 6 modified)

## Accomplishments

- Seeder rewritten around the ledger: exactly one `Asset` per unit, 58 units, global `WC-001`…`WC-058` codes in zone order, and `build_inventory()` now just calls `derive_inventory(build_assets())`. Ward B seeds at exactly 12 total / 8 available / 2 in use / 1 cleaning / 1 maintenance and reset restores it.
- Asset-level ingestion: `_apply_scan()` resolves a unit (explicit code or lowest-code eligible), maps `consume/return/transfer_out/transfer_in` onto lifecycle transitions, and `_transition()` persists each change with a fresh `last_seen_at`. `_apply_transfer()` moves asset records between zones instead of doing counter arithmetic. `POST /api/assets/adjust` exposes operator lifecycle changes with 400/404 mapping.
- Third event source: `LedgerSimulator` (config-toggled, seeded, exception-guarded) applies one transition per tick through `apply_simulated_event()`, and `set_surge()` now consumes up to two available units via `_transition`. A WebSocket test proves a scan reaches a connected client without another read.

## Task Commits

Each task was committed atomically:

1. **task 1: seed the ledger one record per wheelchair** - `c0a0c40` (feat)
2. **task 2: asset-level ingest and operator adjustment** - `586ba3e` (feat)
3. **task 3: simulator loop, operator controls and WebSocket push** - `d2193e9` (feat)

**Plan metadata:** committed with the SUMMARY (docs: complete plan)

## Files Created/Modified

- `backend/app/services/seed.py` - ledger seeding (58 units), derived inventory, wheelchair-only events, empty seeded task queue
- `backend/app/services/ledger.py` - projection timestamps derived from the ledger (pure projection)
- `backend/app/services/engine.py` - `_find_asset`, `_sync_inventory`, `_transition`, `_apply_scan`, `adjust_asset`, `apply_simulated_event`, ledger-based `ingest`/`_apply_transfer`, surge consumption, hardened `predict`
- `backend/app/routers/workflow.py` - `POST /assets/adjust`
- `backend/app/config.py` - `simulator_enabled`, `simulator_interval`
- `backend/app/main.py` - simulator start/stop in lifespan
- `backend/app/services/simulator.py` - `LedgerSimulator` background event source
- `backend/tests/test_seed.py` - Ward B projection, 58-unit count, code format, wheelchair-only ledger
- `backend/tests/test_api.py` - inventory/assets reads, scan consume, adjust to cleaning, 404/422
- `backend/tests/test_realtime.py` - simulator disabled under tests, WS state push after mutation

## Decisions Made

- `adjust_asset()` is async: the plan sketch showed a sync router handler, but every mutation must `await publish(...)`, so both the engine method and the route are async.
- `derive_inventory()` now derives `last_scan_at`/`updated_at` from the assets instead of `datetime.now()`, so the plan-level reconciliation check (`derive_inventory(snap.assets) == snap.inventory`) is meaningful and passes.
- Simulator selection is fully deterministic under the seeded RNG so a demo tick is reproducible.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Non-deterministic projection timestamps broke ledger reconciliation**
- **Found during:** task 1 (seed the ledger)
- **Issue:** `derive_inventory()` stamped `updated_at` with wall-clock `now()`, so re-deriving the projection could never equal the stored one; the plan's verification one-liner would always fail.
- **Fix:** derive `last_scan_at` and `updated_at` from the assets' `last_seen_at` so the projection is a pure function of the ledger.
- **Files modified:** `backend/app/services/ledger.py`
- **Verification:** `derive_inventory(snap.assets) == snap.inventory` passes; `test_ledger.py` stays green.
- **Committed in:** `c0a0c40`

**2. [Rule 3 - Blocking] Async adjustment handler**
- **Found during:** task 2 (asset-level ingest and operator adjustment)
- **Issue:** the plan's router sketch was a sync `def`, but the engine mutation must await `publish()` to push the snapshot over WebSocket.
- **Fix:** made `OpsEngine.adjust_asset` and the route `async def`.
- **Files modified:** `backend/app/services/engine.py`, `backend/app/routers/workflow.py`
- **Verification:** `test_api.py` covers adjust and the WS push still works in `test_realtime.py`.
- **Committed in:** `586ba3e`

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** Both were required for the plan's own verification and for the "push after every mutation" success criterion. No scope creep.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- The ledger is now the only source of truth and every producer mutates through one pipeline, ready for the frontend live views (plan 01-03) and the demo polish (01-04).
- `ScanEvent.quantity` is intentionally ignored at the asset level: one scan moves one unit.
- No blockers.

## Self-Check: PASSED

All 4 created files exist on disk; all 3 task commits (`c0a0c40`, `586ba3e`, `d2193e9`) exist in git history; the full backend suite (19 tests) and the plan-level ledger reconciliation check pass.
