# Phase 4 Research: Workforce Action

**Researched:** 2026-12-10
**Phase goal:** Close the loop: the recommendation becomes a task that is assigned, accepted and completed, moving stock exactly once.
**Requirements:** WF-01, WF-02, WF-03, UX-04
**Context:** No CONTEXT.md exists for this phase; planning proceeds from the roadmap, requirements and codebase (yolo mode, no user decisions to honour).

## Summary

The workforce loop already exists in the backend in nearly complete form: `Task` carries the full lifecycle contract, `OpsEngine` enforces a `TASK_FLOW` state machine, dispatch from a recommendation closes the plan, completion moves real asset records through `_apply_transfer`, a repeated completion is a guarded no-op, and `MemoryStore`/`SqlStore` both persist it. `demo/run_demo.py` even drives the whole arc over REST. What Phase 4 must deliver is the **proof and the experience**: the loop is never proven in pytest for the Ward B path, transition timestamps are untested (and `assigned_at` is stamped dishonestly at creation), the WebSocket push of task changes is untested, and the Workforce view is still a placeholder even though `TaskCard` and the Zustand `createTask`/`advanceTask` actions already exist unused.

**Primary recommendation:** keep the engine as the single mutation point (no new store constraints), make assignment state truthful, pin the Ward B task arc (surge → plan → dispatch → accept → complete → stock reconciled → risk drops → second complete no-op) and the task WS push in a new `backend/tests/test_workforce.py`, then build the Workforce view from the pushed snapshot and wire the existing dispatch actions into the Recommendations and dashboard views.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Task lifecycle, assignment, exactly-once transfer | API / Backend (`OpsEngine`) | — | The engine owns every mutation and holds the lock; the store only persists |
| Task persistence | Database / Storage (`SqlStore`, `MemoryStore`) | API / Backend | Behind the `Store` port; both adapters must behave identically |
| Task contract serialization | API / Backend (`backend/app/schemas.py`) | Browser / Client (`frontend/src/lib/types.ts`) | One JSON shape mirrored by hand in TypeScript |
| Live push | API / Backend (`services/broadcast.py` + `publish()`) | Browser / Client (Zustand `ops.ts` socket) | Every mutation publishes the full `DashboardState` |
| Workforce view, dispatch and advance controls | Browser / Client (`frontend/src`) | API / Backend (REST actions) | Display and intent only; all numbers and state come from the backend |
| Ward B demo path | API / Backend (`routers/demo.py`, `engine`) | Demo script | Scenario state lives in the engine |

## What Already Exists (verified in code)

| Capability | Where | Status |
|---|---|---|
| `TaskStatus` = created/assigned/accepted/completed/cancelled | `backend/app/schemas.py:10` | Real |
| `Task` contract: assignee, role, `created_at/assigned_at/accepted_at/completed_at`, ETA/SLA, `recommendation_id` | `backend/app/schemas.py:106-131` | Real |
| `TASK_FLOW` state machine (created→assigned/accepted/cancelled, assigned→accepted/cancelled, accepted→completed/cancelled) | `backend/app/services/engine.py:59-65` | Real |
| Dispatch from a recommendation; closes the plan (`rec.status = accepted`, `rec.task_id`) | `engine.py:649-709` | Real |
| Illegal-transition guard | `engine.py:729-730` | Real |
| Idempotent PATCH: same status returns before side effects | `engine.py:725-728` | Real |
| Transition timestamps | `engine.py:733-746` | Real but `assigned_at` is stamped at creation even when status stays `created` (`engine.py:685`) |
| Completion transfers real asset records; short transfers stay `accepted` | `engine.py:738-745`, `789-836` | Real |
| Cancel reopens the recommendation | `engine.py:747-754` | Real |
| Persistence: `Snapshot.tasks`, `MemoryStore`, `TaskRow`, `tasks` DDL with all timestamp columns | `backend/app/store/*`, `backend/app/models.py:111-135`, `database/schema.sql:106-129` | Real |
| Read API `GET /api/tasks?status=` | `backend/app/routers/read.py:70-73` | Real |
| Write API `POST /api/tasks`, `PATCH /api/tasks/{id}` | `backend/app/routers/workflow.py:23-38` | Real |
| `DashboardState.tasks` + `facility.open_tasks` | `backend/app/schemas.py:187`, `engine.py:522,537` | Real |
| Task events in the audit trail | `engine.py:698-706, 773-781` | Real |
| Frontend `TaskCard` (status stepper, assignee, SLA, advance buttons) | `frontend/src/components/task-card.tsx` | Real but **unused** |
| Zustand `createTask` / `advanceTask`, API `createTask` / `patchTask` | `frontend/src/store/ops.ts:60-61,165-195`, `frontend/src/lib/api.ts:41-50` | Real but **unused** |
| TS `Task` type mirror | `frontend/src/lib/types.ts:83-104` | Real |
| Backend tests: double-complete moves stock once; short transfer; cancel reopens the plan; dispatch of an accepted plan is 400 | `backend/tests/test_api.py:73,174,214,225` | Real |
| Ward B smoke path (reset → surge → plan numbers) | `backend/tests/test_api.py:385` | Real but **stops at the plan** — no task, no reconciliation, no risk drop |
| WS tests | `backend/tests/test_realtime.py` | Real for scans/adjust; **no task frame test** |
| Workforce view | `frontend/src/app/tasks/page.tsx` | **Placeholder** ("arrives in Phase 4") |
| Dashboard workforce panel | `frontend/src/app/page.tsx:125` | **Placeholder** ("Arrives in Phase 4") |
| Dispatch button wiring | `frontend/src/app/recommendations/page.tsx` | **Missing** — `RecommendationCard` supports `onDispatch`, no page passes it |
| Demo script task loop | `demo/run_demo.py:158-185` | Real (REST, not pytest, not UI) |

## Gaps Against the Success Criteria

1. **SC1 (timestamp on every transition)** — the fields exist and are set, but nothing tests them, and `create_task` stamps `assigned_at` on a task that is still `created` (`engine.py:685`). Assignment state is therefore dishonest before any transition happens.
2. **SC2 (exactly once)** — implemented (status guard + engine `RLock`) and covered for a manual task, but not proven for the recommendation-driven Ward B task, and there is no concurrency/retry test at the API level.
3. **SC3 (Workforce view)** — `frontend/src/app/tasks/page.tsx` is a placeholder; `TaskCard`, `createTask` and `advanceTask` are dead code. UX-04 is unfulfilled.
4. **SC4 (Ward B task reconciles inventory and drops risk)** — the pytest smoke path stops at the plan. Only `demo/run_demo.py` proves the task half, and it is not part of the test suite.
5. **SC5 (live push)** — every task mutation calls `publish()`, but no test asserts a task frame arrives over `/ws`.
6. **WF-01/WF-02 in the UI** — no view can dispatch a task from a recommendation or advance it; the API client actions exist but no page calls them.
7. **Assignment UX** — a `created` task is pre-filled with a technician by rotation at creation, so "created" and "assigned" are visually indistinguishable; a `PATCH {status: assigned}` on an unassigned task leaves `assigned_to` null.

## Findings and Recommended Approach

### Exactly-once stock movement (SC2, WF-03)

Keep the existing design: idempotency lives in `OpsEngine.update_task` as the `target == task.status` early return **inside** the `RLock`, before `_apply_transfer` and before `save_task`. The persisted task status is the ledger of record. Do not add a store-level unique constraint for v1 — the architecture explicitly assumes a single engine process (`ARCHITECTURE.md` "Single-process assumption"), and the lock already serializes concurrent retries. Prove it with:

- a second `PATCH {status: completed}` returning 200 and leaving inventory identical (exists at `test_api.py:73`, extend to the Ward B path),
- an illegal backward transition (`completed → accepted`) returning 400,
- the completion moving exactly `quantity` asset records (`ward-b +4`, `ward-c −4`).

### Assignment semantics (WF-02, UX-04)

Make the lifecycle honest with a small engine change:

- `create_task`: status is `assigned` only when the caller supplied `assigned_to`; otherwise `created`, `assigned_to=None`, `assigned_at=None`. Drop the rotation fallback at creation.
- `update_task`: when transitioning to `assigned` and `assigned_to` is still null, pick the next technician from `seeder.TECHNICIANS` and stamp `assigned_at`; when transitioning to `accepted`/`completed` stamp `accepted_at`/`completed_at` (already done).
- `demo/run_demo.py` passes an explicit `assigned_to`, so it keeps expecting `assigned` and is unaffected. No test asserts the old pre-assignment behavior.

### Ward B task arc (SC4, WF-01)

One test that starts from `POST /api/demo/reset`, runs the surge, takes the Ward B plan (risk ≈ 91, quantity 4, donor Ward C), dispatches it, accepts it, completes it, and then asserts from `GET /api/facility`:

- Ward B available 8 → 12, Ward C −4, total unchanged,
- Ward B risk ≤ 15 (≈ 11) and the plan is `completed`,
- `completed_at` is set, and a second completion changes nothing.

### Live push (SC5)

Because each mutation publishes exactly one frame, the test can connect `/ws`, drain the initial frame, perform surge → dispatch → accept and read one frame per request, asserting the task id appears with the new status and timestamp in each frame. This mirrors `test_realtime.py::test_ws_receives_state_after_mutation`.

### Workforce view (UX-04)

Build `frontend/src/app/tasks/page.tsx` as a client component that reads `state.tasks` from `useOps` (the WS-pushed snapshot is the single source; no separate fetch), filters by status, renders `TaskCard` with `onAdvance={advanceTask}` and `busy={busy}`, and shows counts plus an offline notice. `TaskCard` already has a status stepper, assignee/role line and advance buttons; extend it to surface the transition timestamps and cancelled state. Wire `onDispatch` in the Recommendations page (and a compact workforce panel on the dashboard, replacing the placeholder) through the existing store actions.

### Pitfalls

- **Contract drift:** the TS `Task` mirror and the Python `Task` must stay field-identical; any new field also needs `TaskRow` + `database/schema.sql` (the SQL adapter does `TaskRow(**task.model_dump())`).
- **Snapshot freshness:** the tasks page must not fetch `/api/tasks` separately and then diverge from the pushed snapshot; read `state.tasks`.
- **Offline mode:** mutations must stay disabled with a labelled notice, matching the other views (`mode !== "live"` guard in the store already handles it).
- **Re-planning churn:** completing a plan while the ward is still critical intentionally produces a new plan (test at `test_api.py:117`); the Workforce view must tolerate a task list that keeps growing during a surge.
- **Don't move stock on accept:** only `completed` calls `_apply_transfer`.

## Validation Architecture

| Requirement | Observable behavior | Automated proof | Risk if untested |
|---|---|---|---|
| WF-01 | Dispatching a recommendation creates a task linked to it and closes the plan | `pytest backend/tests/test_workforce.py -q -k dispatch` | Double dispatch or orphaned plan |
| WF-02 | Assignment names a technician and stamps `assigned_at`; created tasks are unassigned | `pytest backend/tests/test_workforce.py -q -k assignment` | UI lies about assignment state |
| WF-03 | Every transition stamps its timestamp; illegal transitions are 400; repeat completion is a no-op | `pytest backend/tests/test_workforce.py -q -k lifecycle` | Stock moved twice or silently stuck |
| WF-03 / SC4 | Completing the Ward B task reconciles inventory and drops risk | `pytest backend/tests/test_workforce.py -q -k ward_b` | The pitch claim is not demonstrable |
| SC5 | Task mutations arrive over `/ws` | `pytest backend/tests/test_workforce.py -q -k websocket` | Views stale without a refresh |
| UX-04 | Workforce view renders tasks with status, assignee and timestamps; dispatch works from the UI | `cd frontend && npm run typecheck && npm run build` (automated) + manual UAT steps | The view is a placeholder on stage |

Frontend has no test framework in this repo; typecheck/build is the automated gate and the interactive flow is a documented manual UAT step.

## File Map

| Action | File | Purpose |
|---|---|---|
| Modify | `backend/app/services/engine.py` | Honest assignment semantics (`create_task`, `update_task`) |
| Create | `backend/tests/test_workforce.py` | Lifecycle, exactly-once, Ward B arc, WS push |
| Rewrite | `frontend/src/app/tasks/page.tsx` | Workforce view (UX-04) |
| Modify | `frontend/src/components/task-card.tsx` | Timestamps, cancelled state, assignment display |
| Modify | `frontend/src/app/recommendations/page.tsx` | Dispatch action (WF-01) |
| Modify | `frontend/src/app/page.tsx` | Dashboard workforce panel from real tasks |
