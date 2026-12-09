---
phase: 04-workforce-action
verified: 2026-12-10T00:00:00Z
status: human_needed
score: 11/11 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Run the app (make up, or make backend + make frontend), trigger the Ward B surge from the demo bar, open /recommendations and press Dispatch on the Ward B plan, then open /tasks and click Assign → Accept task → Confirm transfer. Watch the dashboard without reloading."
    expected: "The task appears in the Workforce view with assignee and status; each click advances the stepper and fills in the transition timestamps; on completion Ward B risk drops on the dashboard and the task shows Done with stock reconciled, all without a page reload."
    why_human: "Visual appearance, interactive flow and the no-reload feel cannot be verified with grep, typecheck or build; no frontend test framework exists in the repo (declared manual-only in 04-VALIDATION.md)."
  - test: "On / with the surge active, dispatch the top AI plan from the dashboard recommendation card."
    expected: "The Workforce tasks panel and the sidebar open-task count update from the live snapshot."
    why_human: "Interactive store-driven UI behavior; same reason as above (04-VALIDATION.md manual-only row for WF-01)."
---

# Phase 4: Workforce Action Verification Report

**Phase Goal:** Close the loop: the recommendation becomes a task that is assigned, accepted and completed, moving stock exactly once.
**Verified:** 2026-12-10
**Status:** human_needed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | ----- | ------ | -------- |
| 1 | [ROADMAP] Task lifecycle runs created → assigned → accepted → completed with a timestamp on every transition | ✓ VERIFIED | `TASK_FLOW` state machine (`engine.py:59`); `update_task` stamps `assigned_at`/`accepted_at`/`completed_at` per branch (`engine.py:733-750`); `test_lifecycle_timestamps_and_illegal_transitions` passes |
| 2 | [ROADMAP] Completing a task applies the transfer exactly once; a second complete is a no-op and stock is unchanged | ✓ VERIFIED | Idempotent early return when `target == task.status` before side effects (`engine.py:725-728`); arc test asserts repeat PATCH returns 200 and `/api/inventory` is byte-identical |
| 3 | [ROADMAP] The Workforce view shows open tasks, task status and assignment state | ✓ VERIFIED | `frontend/src/app/tasks/page.tsx` renders `state.tasks` with Open/All/Done tabs and counts; `TaskCard` shows status badge, assignee/role and transition trail |
| 4 | [ROADMAP] Completing the Ward B task reconciles inventory and drops risk | ✓ VERIFIED | `test_ward_b_task_arc_reconciles_stock_and_drops_risk` passes: Ward B +4, Ward C −4, total unchanged, Ward B risk ≤ 15, plan completed |
| 5 | [ROADMAP] Every task change is pushed live to connected views | ✓ VERIFIED | `create_task`/`update_task` call `publish(state)` (`engine.py:708, 788`); `test_ws_pushes_task_changes` observes dispatched and accepted task frames over `/ws` |
| 6 | [04-01] A created task is unassigned; assigning it names a technician and stamps assigned_at | ✓ VERIFIED | `create_task` sets `status="assigned" if payload.assigned_to else "created"` and `assigned_at=_now() if assignee else None` (`engine.py:676-685`); `update_task` assigns roster technician on the assigned transition (`engine.py:733-739`); 4 assignment tests pass |
| 7 | [04-01] Illegal transitions are rejected with 400 | ✓ VERIFIED | `raise ValueError(f"illegal transition ...")` (`engine.py:729-730`); router maps to 400; tests assert created→completed and completed→accepted are 400 |
| 8 | [04-01] Completing the Ward B task moves exactly 4 wheelchairs Ward C → Ward B and drops Ward B risk from critical (~91) to healthy (~11) | ✓ VERIFIED | Test asserts rec quantity 4, donor ward-c, Ward B 8 → 12, Ward B risk ≥ 85 before and ≤ 15 after; pytest green |
| 9 | [04-02] A task can be assigned, accepted and completed from the Workforce view | ✓ VERIFIED | `TaskCard` renders Assign / Accept task / Confirm transfer buttons wired to `onAdvance={advanceTask}` (`tasks/page.tsx:117`, `task-card.tsx:130-146`); store calls `api.patchTask` then refreshes state (`ops.ts:181-195`) |
| 10 | [04-02] A recommendation can be dispatched into a task from the UI | ✓ VERIFIED | `onDispatch={createTask}` and per-plan `busy` on every `RecommendationCard` (`recommendations/page.tsx:42-49`); store calls `api.createTask` and refreshes state |
| 11 | [04-02] The dashboard shows the workforce queue instead of a placeholder | ✓ VERIFIED | `frontend/src/app/page.tsx:138-178` renders the open-task panel from `state.tasks` with status badge, assignee and `View all →` link; `Arrives in Phase 4` text is gone from the repo |

**Score:** 11/11 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `backend/tests/test_workforce.py` | Lifecycle, exactly-once, Ward B arc and WS push proofs; 120+ lines | ✓ VERIFIED | 185 lines, 8 test cases, all pass |
| `backend/app/services/engine.py` | Honest assignment semantics; contains `def update_task` | ✓ VERIFIED | `create_task` has no rotation fallback; conditional `assigned_at`; `update_task` assigns on transition; `_apply_transfer` called only from the completion branch |
| `frontend/src/app/tasks/page.tsx` | Workforce view fed by the pushed snapshot; 70+ lines | ✓ VERIFIED | 134 lines; `useOps`, `advanceTask`, `state.tasks`; no direct `fetch(` |
| `frontend/src/components/task-card.tsx` | Transition timestamps and honest assignment display; contains `timeAgo` | ✓ VERIFIED | Null-guarded trail (renders only when `entry.at` is non-null); cancelled badge with no advance footer |
| `frontend/src/app/recommendations/page.tsx` | Dispatch-to-task action; contains `onDispatch` | ✓ VERIFIED | `onDispatch={createTask}` + `busy={busy === rec.id}` |
| `frontend/src/app/page.tsx` | Dashboard workforce panel from real tasks; contains `state.tasks` | ✓ VERIFIED | Workforce panel with `View all →` link; placeholder only as a real empty state |

### Key Link Verification

| From | To | Via | Status | Details |
| ---- | -- | --- | ------ | ------- |
| `backend/tests/test_workforce.py` | `backend/app/routers/workflow.py` | FastAPI TestClient against `/api/tasks` | ✓ WIRED | Tests call `client.post("/api/tasks")` and `client.patch(...)` only |
| `backend/app/services/engine.py` | `OpsEngine._apply_transfer` | Completion branch of `update_task` | ✓ WIRED | `engine.py:742-743` — `elif target == "completed": moved = self._apply_transfer(task)` |
| `frontend/src/app/tasks/page.tsx` | `frontend/src/store/ops.ts` | `useOps().advanceTask` | ✓ WIRED | Destructured and passed as `onAdvance` |
| `frontend/src/app/recommendations/page.tsx` | `frontend/src/store/ops.ts` | `useOps().createTask` | ✓ WIRED | Passed to every RecommendationCard |
| `frontend/src/components/task-card.tsx` | `frontend/src/lib/types.ts` | `Task` type | ✓ WIRED | `import type { Task, TaskStatus } from "@/lib/types"` |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| Workforce view | `state.tasks` | `useOps` store ← WebSocket state push or `api.state()` | Yes — backend `DashboardState` carries persisted tasks | ✓ FLOWING |
| Task advance buttons | `advanceTask` | `api.patchTask` → backend `update_task` → `refresh()` + `publish()` → state re-fetch | Yes — real mutation round-trip | ✓ FLOWING |
| Dispatch action | `createTask` | `api.createTask` → backend `create_task` → plan accepted, task persisted | Yes | ✓ FLOWING |
| Dashboard workforce panel | `state.tasks` | Same store snapshot, filtered to open statuses | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Workforce proofs (8 tests) | `cd backend && .venv/bin/python -m pytest tests/test_workforce.py -q` | 8 passed | ✓ PASS |
| Full backend suite (no regressions) | `cd backend && .venv/bin/python -m pytest -q` | 80 passed, 1 skipped | ✓ PASS |
| Frontend typecheck | `cd frontend && npm run typecheck` | exit 0 | ✓ PASS |
| Frontend production build | `cd frontend && npm run build` | exit 0; `/tasks` route emitted (3.01 kB) | ✓ PASS |
| Grep gates | `useOps`/`advanceTask`/`state.tasks` in tasks page; no `fetch(`; `onDispatch={createTask}`; no "Arrives in Phase 4" | all as specified | ✓ PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| WF-01 | 04-01, 04-02 | Create tasks from recommendations | ✓ SATISFIED | `create_task` accepts `recommendation_id`, links the plan, rejects closed plans (400); dispatch wired in `/recommendations` and dashboard; proven in tests |
| WF-02 | 04-01, 04-02 | Assign workforce tasks | ✓ SATISFIED | Honest assignment semantics in engine; Assign button in Workforce view; 4 assignment tests |
| WF-03 | 04-01 | Task lifecycle created → assigned → accepted → completed | ✓ SATISFIED | `TASK_FLOW` guard + per-transition timestamps; lifecycle test |
| UX-04 | 04-02 | Workforce view displays open tasks, task status and assignment state | ✓ SATISFIED | `tasks/page.tsx` + `TaskCard` render status, assignee and timestamps from the pushed snapshot |

No orphaned requirements: REQUIREMENTS.md maps exactly WF-01, WF-02, WF-03, UX-04 to Phase 4, and all four appear in the plans.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |
| — | — | None found | — | No TODO/FIXME/placeholder markers, no empty handlers, no hardcoded-empty props feeding renders in the six modified files. `if (!state) return null` guards are the project's established missing-state convention, not stubs. |

### Human Verification Required

1. **Workforce view interactive flow**
   - **Test:** With the app running, trigger the Ward B surge, dispatch the plan from `/recommendations`, then on `/tasks` click Assign → Accept task → Confirm transfer.
   - **Expected:** Task appears with assignee and status; each click advances the stepper and fills in timestamps; Ward B risk drops on the dashboard; task ends Done with stock reconciled — all without a reload.
   - **Why human:** Visual appearance and interactive flow; no frontend test framework exists (declared manual-only in 04-VALIDATION.md).

2. **Dispatch from the dashboard recommendation card**
   - **Test:** On `/` with the surge active, dispatch the top AI plan from the recommendation card.
   - **Expected:** The Workforce tasks panel and the sidebar open-task count update from the live snapshot.
   - **Why human:** Store-driven UI behavior, same limitation as above (04-VALIDATION.md manual-only row for WF-01).

### Gaps Summary

No gaps found. All 11 must-have truths (5 roadmap success criteria + 6 plan-specific truths after dedupe) are verified against the codebase and proven by the passing pytest suite, typecheck and production build. The two remaining items are manual-only UI checks declared in the phase's own validation contract.

---

_Verified: 2026-12-10_
_Verifier: OpenCode (gsd-verifier)_
