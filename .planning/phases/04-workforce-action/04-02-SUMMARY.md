---
phase: 04-workforce-action
plan: 02
subsystem: ui
tags: [nextjs, react, zustand, workforce, task-lifecycle, ux]

# Dependency graph
requires:
  - phase: 04-workforce-action
    provides: Honest task lifecycle API and the pytest-proven Ward B task arc (04-01)
  - phase: 03-recommendations
    provides: Recommendation plans with donor/target risk that the dispatch card renders
  - phase: 02-ai-risk-forecasting
    provides: Risk scores shown on the dashboard next to the workforce queue
  - phase: 01-foundation
    provides: App shell, design tokens, Card/Badge/Button primitives and the Zustand store
provides:
  - Live Workforce view with filters, counts, task cards and transition controls
  - TaskCard transition timestamps and honest cancelled state
  - Dispatch-to-task action from the Recommendations view
  - Dashboard workforce panel with a link to the full view
affects: [05-role-views, 07-demo, 08-submission]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Views read state.tasks from the WebSocket-pushed snapshot; no per-page /api/tasks fetch"
    - "timeAgo is only called behind a non-null timestamp guard"

key-files:
  created: []
  modified:
    - frontend/src/app/tasks/page.tsx
    - frontend/src/components/task-card.tsx
    - frontend/src/app/recommendations/page.tsx
    - frontend/src/app/page.tsx

key-decisions:
  - "The Workforce view derives every count and row from state.tasks, so it can never diverge from the WebSocket snapshot"
  - "Cancelled tasks render a critical badge and no advance footer; transition entries render only when the backend timestamp exists"

patterns-established:
  - "Task views sort open work first, newest first, so a growing surge queue stays actionable"

requirements-completed: [WF-01, WF-02, UX-04]

# Metrics
duration: 4min
completed: 2026-12-09
---

# Phase 4 Plan 2: Workforce Action UI Summary

**Live Workforce view fed by the pushed snapshot with assign/accept/complete controls, TaskCard transition timestamps, dispatch-to-task wiring from Recommendations, and a real workforce panel on the dashboard**

## Performance

- **Duration:** 4 min
- **Started:** 2026-12-09T17:55:00Z
- **Completed:** 2026-12-09T17:59:00Z
- **Tasks:** 3
- **Files modified:** 4

## Accomplishments

- `frontend/src/app/tasks/page.tsx` is now a real client view: it reads `state.tasks` from `useOps`, shows open / in-progress / completed counts, filters Open/All/Done, sorts open work first and renders `TaskCard` with `onAdvance={advanceTask}` and per-task busy state. It never calls `/api/tasks` directly.
- `TaskCard` renders a created → assigned → accepted → done trail with `timeAgo` guarded per timestamp, gives cancelled tasks a critical badge and no advance controls, and keeps the backend assignee/role line.
- The Recommendations page passes `onDispatch={createTask}` and `busy={busy === rec.id}` to every plan card, so a plan can be dispatched into a task from the UI.
- The dashboard's "Arrives in Phase 4" placeholder is replaced by a workforce panel listing the three oldest open tasks with status badge, assignee and a "View all →" link to `/tasks`; the empty state dispatches the user to the AI plan.
- Gates: `npm run typecheck` and `npm run build` both pass.

## Task Commits

Each task was committed atomically:

1. **task 1: Workforce view from the pushed snapshot** - `6573755` (feat)
2. **task 2: Task card timestamps and assignment state** - `3262f27` (feat)
3. **task 3: Dispatch from the recommendation and dashboard workforce panel** - `65056d3` (feat)

**Plan metadata:** docs commit for this SUMMARY and state updates

## Files Created/Modified

- `frontend/src/app/tasks/page.tsx` - Workforce view: counts strip, Open/All/Done tabs, sorted `TaskCard` list, offline banner and per-tab empty states.
- `frontend/src/components/task-card.tsx` - Transition trail with null-guarded `timeAgo`, critical cancelled badge, no advance footer for cancelled tasks.
- `frontend/src/app/recommendations/page.tsx` - Wires `createTask` into every `RecommendationCard` with per-plan busy state.
- `frontend/src/app/page.tsx` - Dashboard workforce panel from `state.tasks` with a `View all →` link, replacing the placeholder.

## Decisions Made

- The Workforce view keeps no local task list: `state.tasks` is the single source, updated by the WebSocket push (plan requirement, and the store already re-fetches after each mutation).
- `Mode` in this codebase is `"live" | "offline"` (the plan's interface note also mentioned `"demo"`); the view guards on `mode !== "live"` exactly as specified, so offline shows the labelled banner while the store blocks mutations.
- Sorting is open-status-first then newest `created_at`, so the queue stays readable while a surge keeps adding tasks.
- The summary strip counts open, assigned-or-accepted and completed separately, all computed from `state.tasks`.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- `next build` prints a pre-existing ESLint resolution warning (`Cannot find package 'eslint' imported from .../eslint.config.mjs`) because root dev dependencies are not installed. It does not fail the build (exit 0) and is unrelated to this plan; logged in `deferred-items.md`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Workforce experience is complete for v1: dispatch, assign, accept and complete are all reachable from the UI and every number comes from the pushed snapshot.
- Manual UAT from `04-VALIDATION.md` (surge → dispatch → assign → accept → complete, risk drops without reload) is the remaining verification step.

---
*Phase: 04-workforce-action*
*Completed: 2026-12-09*

## Self-Check: PASSED
