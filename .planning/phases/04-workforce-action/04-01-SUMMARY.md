---
phase: 04-workforce-action
plan: 01
subsystem: api
tags: [fastapi, pytest, workforce, task-lifecycle, websocket, exactly-once]

# Dependency graph
requires:
  - phase: 03-recommendations
    provides: Ward B plan (quantity 4, donor Ward C, risk 91 → 11 projection) that the task arc dispatches
  - phase: 02-ai-risk-forecasting
    provides: risk scores the arc asserts on (91 before, ≤15 after)
  - phase: 01-foundation
    provides: asset ledger, memory store fixture and the /api/tasks + /ws surface
provides:
  - Honest task assignment semantics (created = unassigned, assigned stamps assigned_at)
  - Pytest proof of the full Ward B arc: surge → plan → dispatch → accept → complete → stock reconciled → risk drop
  - Exactly-once completion proof (repeat completion is a 200 no-op)
  - Lifecycle timestamp and illegal-transition proofs
  - WebSocket push proof for task mutations
affects: [04-02 workforce UI, 05 role views, 07 demo, 08 submission]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Deterministic technician assignment on the assigned transition (roster index = task count)"
    - "One HTTP mutation per WebSocket frame in realtime tests"

key-files:
  created:
    - backend/tests/test_workforce.py
  modified:
    - backend/app/services/engine.py

key-decisions:
  - "created tasks carry no assignee and no assigned_at; the technician is chosen only on the real assigned transition"
  - "The WS test is parametrized with id 'websocket' so the plan's -k websocket verify selects it while the function keeps its required name"

patterns-established:
  - "Task proofs live in one module driven only through the public REST/WS API"

requirements-completed: [WF-01, WF-02, WF-03]

# Metrics
duration: 4min
completed: 2026-12-09
---

# Phase 4 Plan 1: Workforce Action Backend Summary

**Honest task assignment semantics plus a pytest-proven Ward B task arc (surge → dispatch → accept → complete): 4 wheelchairs Ward C → Ward B, risk 91 → ≤15, second completion a no-op, all pushed over WebSocket**

## Performance

- **Duration:** 4 min
- **Started:** 2026-12-09T17:32:17Z
- **Completed:** 2026-12-09T17:36:28Z
- **Tasks:** 3
- **Files modified:** 2 (1 created, 1 modified)

## Accomplishments

- `create_task` no longer rotates a technician onto a task whose status stays `created`; `assigned_at` is stamped only when assignment really happens, and `update_task` assigns deterministically when transitioning to `assigned`.
- `backend/tests/test_workforce.py` proves the whole Ward B arc end-to-end: 8 available → surge (risk ≥85) → plan (qty 4, donor Ward C) → dispatch (plan closes, task linked) → accept → complete → Ward B +4, Ward C −4, total unchanged, risk ≤15, plan completed.
- Exactly-once completion is pinned: a repeated completion returns 200 and leaves `/api/inventory` byte-identical.
- Lifecycle timestamps are pinned per transition, illegal (created → completed) and backward (completed → accepted) transitions are 400, and a closed recommendation cannot be dispatched twice.
- A connected `/ws` client observes the dispatched task as `assigned` and then `accepted` with `accepted_at`, one frame per mutation.

## Task Commits

Each task was committed atomically (task 1 followed the TDD cycle: RED then GREEN):

1. **task 1a (RED): failing assignment tests** - `c8d2ecf` (test)
2. **task 1b (GREEN): honest assignment semantics** - `fd4f78a` (feat)
3. **task 2: Ward B arc + lifecycle timestamps** - `3034a32` (test)
4. **task 3: WebSocket task push** - `b35e13e` (test)

**Plan metadata:** (docs commit below)

## Files Created/Modified

- `backend/tests/test_workforce.py` - New proof module: 8 tests covering assignment, the Ward B arc, lifecycle timestamps, dispatch rejection and WS push.
- `backend/app/services/engine.py` - `create_task` drops the rotation fallback and conditional `assigned_at`; `update_task` assigns a roster technician on the `assigned` transition; dispatch event names the pool when unassigned.

## Decisions Made

- Created tasks are genuinely unassigned; assignment happens only on the real transition (per plan).
- The WS test is `@pytest.mark.parametrize("endpoint", ["/ws"], ids=["websocket"])`: the plan requires the function name `test_ws_pushes_task_changes` but verifies with `-k websocket`, which does not substring-match that name. The parametrize id satisfies both without renaming the function.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- The plan's `-k websocket` verify cannot select a test named `test_ws_pushes_task_changes` (pytest `-k` matches node-id components, and `ws_pushes` does not contain `websocket`; a bare run exits 5). Resolved with the parametrize id described above, verified green: `1 passed, 7 deselected`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Backend workforce loop is proven; plan 04-02 can build the Workforce view and dispatch wiring against a trustworthy API.
- Full backend suite: 80 passed, 1 skipped.

---
*Phase: 04-workforce-action*
*Completed: 2026-12-09*

## Self-Check: PASSED
