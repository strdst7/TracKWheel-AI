---
phase: 01-scope-lock-live-wheelchair-visibility
plan: 03
subsystem: ui
tags: [nextjs, react, tailwind, zustand, wheelchair, ledger, scope-lock]

# Dependency graph
requires:
  - phase: 01-01
    provides: "Five-state asset contracts, derive_inventory() projection and TypeScript mirrors"
  - phase: 01-02
    provides: "58-unit wheelchair ledger, asset-level API and full-snapshot WebSocket push"
provides:
  - "Wheelchair availability dashboard: four zone cards with available / in use / total and secondary states"
  - "Per-unit wheelchair registry with five-state badges, zone/status filters and last-seen time"
  - "Honest placeholder views for Recommendations, Workforce and Digital Twin"
  - "docs/scope-lock.md as the official Phase 1 scope record with team composition and ownership matrix"
affects: [01-04, 02, 03, 04, 05]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Views render only from the pushed snapshot; nothing is computed twice in the client"
    - "Registry re-fetches on state.generated_at so a WebSocket push refreshes per-unit rows without a reload"
    - "Unowned views stay in navigation as intentional empty states instead of fake AI output"

key-files:
  created:
    - docs/scope-lock.md
  modified:
    - frontend/src/app/page.tsx
    - frontend/src/app/assets/page.tsx
    - frontend/src/app/recommendations/page.tsx
    - frontend/src/app/tasks/page.tsx
    - frontend/src/app/digital-twin/page.tsx

key-decisions:
  - "Zone ordering comes from the shared LOCATIONS catalogue while every count comes from state.inventory, so zone ids are never duplicated in page markup"
  - "Placeholder cards name the phase that will fill them; no dead buttons or invented numbers are rendered"
  - "The registry keeps client-side filters over one api.assets() fetch (58 units) instead of re-querying per filter change"

patterns-established:
  - "Availability-first dashboard: available is the headline number; in use, total and the other three states stay individually visible"
  - "Empty states are designed (header, icon, muted explanation) rather than left blank"

requirements-completed: [UX-01, UX-02]

# Metrics
duration: 12min
completed: 2026-12-08
---

# Phase 1 Plan 3: Experience & Scope Lock Summary

**Wheelchair operations dashboard and per-unit registry driven by the live ledger, honest Phase 2–5 placeholders, and the official scope-lock artifact with team ownership**

## Performance

- **Duration:** 12 min
- **Started:** 2026-12-08T01:39:13Z
- **Completed:** 2026-12-08T01:51:27Z
- **Tasks:** 3
- **Files modified:** 6 (1 created, 5 modified)

## Accomplishments

- `docs/scope-lock.md` locks the one problem, users, product scope, north-star demo story (91% → 11%), architecture summary, team composition, operating model and ownership matrix.
- The dashboard is now availability-first: Ward A / Ward B / Ward C / ED cards with a big available count, in use, total, conditional cleaning / maintenance / transit chips and last-read time, plus a five-state explainer card and the live event feed.
- The inventory view is a true per-unit registry: asset ID, zone, five-state status badge and last-seen time, with search, zone and status filters, a zone summary strip from the projection, and a re-fetch triggered by every pushed snapshot.
- Recommendations, Workforce and Digital Twin are intentional placeholders naming the phase that will fill them.

## Task Commits

Each task was committed atomically:

1. **task 1: write the official scope-lock artifact** - `c38b94d` (docs)
2. **task 2: rebuild the dashboard around wheelchair availability** - `ad1f0e1` (feat)
3. **task 3: rebuild the inventory registry and placeholder views** - `d6e89f4` (feat)

**Plan metadata:** committed with this SUMMARY (docs: complete plan)

## Files Created/Modified

- `docs/scope-lock.md` - official Phase 1 scope record: problem, users, product lock, demo story, architecture, team, ownership
- `frontend/src/app/page.tsx` - availability-first dashboard with zone board, status explainer, placeholders and event feed
- `frontend/src/app/assets/page.tsx` - wheelchair registry with filters, zone summary strip and snapshot-driven refetch
- `frontend/src/app/recommendations/page.tsx` - honest placeholder ("The recommendation engine arrives in Phase 3")
- `frontend/src/app/tasks/page.tsx` - honest placeholder ("Task lifecycle and assignment arrive in Phase 4")
- `frontend/src/app/digital-twin/page.tsx` - honest placeholder ("Twin view arrives in Phase 5")

## Decisions Made

- The dashboard and inventory pages read zone order from `LOCATIONS` and every number from `state.inventory`, so no zone id or count is hardcoded in markup.
- The registry fetches all 58 units once and filters client-side; it re-fetches when `state.generated_at` changes, keeping the table live over WebSocket.
- Placeholder pages are server components with no store dependency: they render no data, so subscribing them to live state would be noise.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- `frontend/tsconfig.tsbuildinfo` is tracked in git and rewritten by every `npm run typecheck`; it was restored after each check to keep the tree clean. Pre-existing repo hygiene issue, out of scope here.

## Known Stubs

Intentional empty states required by the plan (not undeclared stubs):
- `frontend/src/app/recommendations/page.tsx` - no data source until Phase 3
- `frontend/src/app/tasks/page.tsx` - no data source until Phase 4
- `frontend/src/app/digital-twin/page.tsx` - no data source until Phase 5

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All four zones render from the live API, the registry is per-unit, and every unowned view is honestly labelled; plan 01-04 can now run the phase-level verification and write the developer runbook.
- Full verification green: backend suite 19 passed, `npm run typecheck` passes, scope-lock grep gate passes, `dangerouslySetInnerHTML` absent from `frontend/src`.
- No blockers.

## Self-Check: PASSED

All 6 changed files exist on disk; all 3 task commits (`c38b94d`, `ad1f0e1`, `d6e89f4`) exist in git history; typecheck and the backend suite pass.

---
*Phase: 01-scope-lock-live-wheelchair-visibility*
*Completed: 2026-12-08*
