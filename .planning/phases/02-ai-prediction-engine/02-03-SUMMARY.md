---
phase: 02-ai-prediction-engine
plan: 03
subsystem: frontend
tags: [nextjs, react, zustand, offline, localstorage, risk-board]

# Dependency graph
requires:
  - phase: 02-ai-prediction-engine
    provides: Enriched RiskCell contract (forecast_confidence, explanation, contributions) from 02-01 and 02-02
provides:
  - Dashboard risk board rendering backend forecast, risk, band, both confidences, explanation and factors per zone
  - Live-only frontend store that replays a cached snapshot read-only when the API is unreachable
  - Honest offline labels and blocked mutations without a backend
affects: [03-recommendation-engine, 05-digital-twin-experience, 07-demo-hardening]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Offline mode replays the last backend snapshot from localStorage; the client never recomputes domain numbers"
    - "Presentational RiskBoard fed entirely by backend RiskCells (no store, no maths)"

key-files:
  created:
    - frontend/src/components/risk-board.tsx
  modified:
    - frontend/src/lib/types.ts
    - frontend/src/lib/domain.ts
    - frontend/src/lib/api.ts
    - frontend/src/store/ops.ts
    - frontend/src/app/page.tsx
    - frontend/src/components/demo-bar.tsx
    - frontend/src/components/app-shell.tsx

key-decisions:
  - "Offline mode replays the cached snapshot instead of recomputing numbers, so the browser never mirrors the domain engine"
  - "The snapshot cache lives under trackwise:last-state and is written on every live state assignment (init, WebSocket frames, refresh, mutation responses)"
  - "api.createTask omits assigned_to so the backend seeder assigns the technician; the frontend TECHNICIANS list is gone"

patterns-established:
  - "Offline read-only mode: cache-on-live, replay-on-failure, guard every mutation on mode === live"

requirements-completed: [AI-01, AI-02, AI-03]

# Metrics
duration: 26min
completed: 2026-12-09
---

# Phase 2 Plan 3: Visible AI outputs, no client maths Summary

**The dashboard now renders the backend's forecast, 0-100 risk, band, forecast/risk confidences, explanation and model factors per zone, while the client-side domain engine is retired in favour of a read-only cached-snapshot offline mode.**

## Performance

- **Duration:** 26 min
- **Started:** 2026-12-09T09:41:48Z
- **Completed:** 2026-12-09T10:07:43Z
- **Tasks:** 3
- **Files modified:** 8 (1 created, 7 modified)

## Accomplishments
- `RiskCell` mirrors the backend contract (`forecast_confidence`, `explanation`, `contributions`) and the new `RiskBoard` renders every AI output as escaped React text nodes.
- `frontend/src/lib/domain.ts` is display metadata only; `Math.exp`, `riskScore`, `computeState` and `seedDemoState` are gone from `frontend/src`.
- The store is live-only: offline mode replays the last snapshot from `trackwise:last-state`, mutations are guarded, and the UI labels the offline state honestly.
- Phase gate green: `npm run typecheck` and `npm run build` both pass (9 static pages generated).

## Task Commits

Each task was committed atomically:

1. **Task 1: mirror the AI contract and render the risk board** - `fd22c81` (feat)
2. **Task 2: remove client domain maths from the store** - `4028f5c` (feat)
3. **Task 3: honest offline labels and the phase gate** - `1020b39` (feat)

**Plan metadata:** committed after this file (docs: complete plan)

## Files Created/Modified
- `frontend/src/components/risk-board.tsx` - Presentational per-zone AI risk cards (gauge, coverage, confidences, explanation, drivers, model factors)
- `frontend/src/lib/types.ts` - RiskCell gains `forecast_confidence`, `explanation`, `contributions`; `Mode` becomes `"live" | "offline"`
- `frontend/src/lib/domain.ts` - Metadata only: `LocationSpec`, `LOCATIONS`, `LOCATION`
- `frontend/src/lib/api.ts` - `createTask` takes an optional assignee and omits `assigned_to` when absent
- `frontend/src/store/ops.ts` - Snapshot cache helpers, offline switch, mutation guards, no local compute branches
- `frontend/src/app/page.tsx` - Renders `<RiskBoard cells={state.risks} />`; Risk placeholder and `Gauge` import removed
- `frontend/src/components/demo-bar.tsx` - "Offline snapshot" pill, truthful title, surge/reset disabled when not live
- `frontend/src/components/app-shell.tsx` - "offline snapshot" footer and a "Backend unreachable" panel when no state exists offline

## Decisions Made
- Kept `LOCATION` (the id→spec lookup) alongside `LOCATIONS` as pure display metadata for future views; no engine code depends on it.
- Cached mutation responses as well as the three listed assignment paths, since they are equally fresh backend snapshots and keep the offline replay current.
- `setProfile` keeps its local label patch in offline mode because it only rewrites presentation labels, not domain numbers.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Legacy domain mirror broke typecheck after the RiskCell contract grew**
- **Found during:** Task 1 (mirror the AI contract and render the risk board)
- **Issue:** Extending `RiskCell` with required fields made `computeState` in `domain.ts` fail `tsc` (missing `forecast_confidence`, `explanation`, `contributions`).
- **Fix:** Added neutral values (`0`, `""`, `[]`) to the legacy cell construction - code that Task 2 deletes entirely.
- **Files modified:** `frontend/src/lib/domain.ts`
- **Verification:** `npm run typecheck` exits 0.
- **Committed in:** `fd22c81` (Task 1 commit)

**2. [Rule 3 - Blocking] `api.createTask` required the removed `TECHNICIANS` list**
- **Found during:** Task 2 (remove client domain maths from the store)
- **Issue:** The live createTask path passed `TECHNICIANS[0]`, but `TECHNICIANS` is deleted from `domain.ts`.
- **Fix:** Made `assignedTo` optional in the API client and let the backend seeder assign the technician (`assigned_to` omitted); the notice is now "Task dispatched to the logistics team".
- **Files modified:** `frontend/src/lib/api.ts`, `frontend/src/store/ops.ts`
- **Verification:** `npm run typecheck` and `npm run build` pass; backend `TaskCreate.assigned_to` is optional.
- **Committed in:** `4028f5c` (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** Both fixes are direct consequences of the plan's own changes; no scope creep.

## Issues Encountered
- `tsc` rewrites the tracked `frontend/tsconfig.tsbuildinfo`; it was restored with `git checkout --` before each commit, per the plan's note.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Frontend is a pure consumer of the backend snapshot, so Phase 3 (Recommendation Engine) UI can render `state.recommendations` without touching client maths.
- Offline mode is honest and mutation-safe for the demo; reconnection currently requires a page reload (same as before this plan).

## Self-Check: PASSED

- `frontend/src/components/risk-board.tsx` exists on disk
- Commits `fd22c81`, `4028f5c`, `1020b39` exist in git log
- `npm run typecheck` and `npm run build` exit 0; the domain-maths grep gate is clean

---
*Phase: 02-ai-prediction-engine*
*Completed: 2026-12-09*
