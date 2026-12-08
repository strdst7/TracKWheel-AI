---
phase: 01-scope-lock-live-wheelchair-visibility
plan: 04
subsystem: testing
tags: [pytest, websocket, nextjs, makefile, reconciliation, wheelchair]

# Dependency graph
requires:
  - phase: 01-01
    provides: "pytest harness, five-state contracts, derive_inventory() projection"
  - phase: 01-02
    provides: "58-unit wheelchair ledger, asset-level ingest/adjust and full-snapshot WebSocket push"
  - phase: 01-03
    provides: "Dashboard/registry experience and the scope-lock artifact"
provides:
  - "Cross-cutting reconciliation test over realistic mutation sequences (scan, adjust, transfer, reset)"
  - "End-to-end WebSocket proof: state command, ping/pong and broadcast after an operator adjustment"
  - "Makefile setup/test/test-all targets and a Phase 1 developer quick start in README"
affects: [02, 03, 04, 05, 06, 07, 08]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Reconciliation as the contract: after every mutation, assert derive_inventory(assets) == stored inventory"
    - "Realtime proof at the socket level: initial frame, command frames, then pushed mutation frames"

key-files:
  created:
    - backend/tests/test_consistency.py
  modified:
    - backend/tests/test_realtime.py
    - Makefile
    - README.md

key-decisions:
  - "The consistency test asserts the invariant after each operation instead of pinning each operation's exact counts, so operations may change but reconciliation may not"

patterns-established:
  - "Cross-cutting invariant tests drive the real router stack through the isolated TestClient fixture"

requirements-completed: [INV-02, INV-03, INV-04, UX-01, UX-02]

# Metrics
duration: 8min
completed: 2026-12-08
---

# Phase 1 Plan 4: Verification Summary

**Cross-cutting proof that the zone projection reconciles with the asset ledger after every mutation, the WebSocket pushes state/pong/updates end to end, and `make test`/`test-all` plus the README runbook make it reproducible**

## Performance

- **Duration:** ~8 min
- **Started:** ~2026-12-08T01:53Z (approx.)
- **Completed:** 2026-12-08T02:01:05Z
- **Tasks:** 3
- **Files modified:** 4 (1 created, 3 modified)

## Accomplishments

- `backend/tests/test_consistency.py` drives a realistic operation sequence through the HTTP API (consume, return, adjust to cleaning, transfer out, transfer in, adjust to maintenance, reset) and after every mutation asserts `derive_inventory(snapshot.assets) == snapshot.inventory` plus `total = available + in_use + in_transit + cleaning + maintenance` per zone. A second test proves reset restores Ward B to 12 total / 8 available / 2 in use / 1 cleaning / 1 maintenance with exactly the four wheelchair zones.
- `backend/tests/test_realtime.py` now proves INV-04 end to end: `ping` → `{"type": "pong"}`, `state` → a frame at least as fresh as the initial one, and an operator adjustment to `WC-002` reaching a connected client with Ward A availability decremented by one, without the client issuing a read.
- `Makefile` gained `setup` (uv venv + runtime/dev requirements) and `test-all` (backend suite + frontend typecheck) alongside the existing targets; `README.md` gained a "Phase 1 developer quick start" covering `make setup`/`backend`/`frontend`, `make test`/`test-all`, the `TRACKWISE_SIMULATOR_ENABLED` / `TRACKWISE_SIMULATOR_INTERVAL` controls and the wheelchair ledger rules.

## Task Commits

Each task was committed atomically:

1. **task 1: reconcile the projection across mutation sequences** - `4f32212` (test)
2. **task 2: prove realtime push and production build** - `9ad124e` (test)
3. **task 3: developer runbook and final gate** - `48a8599` (docs)

## Files Created/Modified

- `backend/tests/test_consistency.py` - ledger ↔ projection reconciliation over a mutation sequence and the Ward B reset baseline
- `backend/tests/test_realtime.py` - ping/pong, state command and broadcast-after-adjust tests
- `Makefile` - `setup` and `test-all` targets; existing targets kept
- `README.md` - Phase 1 developer quick start section (no other section rewritten)

## Decisions Made

- The consistency test checks the invariant after each operation rather than asserting exact per-op counts; the plan explicitly makes reconciliation, not the specific operation, the contract.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- `frontend/tsconfig.tsbuildinfo` is tracked in git and rewritten by `npm run typecheck`; it was restored after the check so the task commit contains only `Makefile` and `README.md`. Pre-existing repo hygiene issue, out of scope here.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 1 is complete: all four plans executed, 24 backend tests green, `npm run build` green, and the runbook makes the setup reproducible.
- Ready for Phase 2 (AI Prediction Engine): the live ledger, five-state contracts and projection are the inputs the forecast/risk engine will read.
- No blockers.

## Self-Check: PASSED

All 4 changed files exist on disk; all 3 task commits (`4f32212`, `9ad124e`, `48a8599`) exist in git history; `make test` (24 passed) and `npm run build` pass.

---
*Phase: 01-scope-lock-live-wheelchair-visibility*
*Completed: 2026-12-08*
