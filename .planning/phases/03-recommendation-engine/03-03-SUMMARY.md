---
phase: 03-recommendation-engine
plan: 03
subsystem: ui
tags: [nextjs, react, typescript, tailwind, zustand]

# Dependency graph
requires:
  - phase: 03-recommendation-engine
    provides: donor projection in the Recommendation API contract (03-02)
provides:
  - Store-driven /recommendations view rendering every open plan
  - Dashboard top-plan surface using the compact RecommendationCard
  - TypeScript mirror of the donor projection fields
affects: [03-recommendation-engine, 04-workforce, 05-digital-twin]

# Tech tracking
tech-stack:
  added: []
  patterns: [read-only snapshot rendering, labelled offline replay]

key-files:
  created: []
  modified:
    - frontend/src/lib/types.ts
    - frontend/src/components/recommendation-card.tsx
    - frontend/src/app/recommendations/page.tsx
    - frontend/src/app/page.tsx

key-decisions:
  - "The Recommendations view and dashboard card render only API-provided numbers; the browser never computes risk"
  - "Offline mode is a labelled read-only replay of the cached snapshot with no mutation controls"
  - "History rendering is capped at 3 rows and plan text renders as React text nodes"

patterns-established:
  - "Store-driven read-only page: useOps() + early return + no init() call (AppShell owns init)"

requirements-completed: [UX-03, REC-01]

# Metrics
duration: 10min
completed: 2026-12-09
---

# Phase 3 Plan 3: Recommendations UI Summary

**Recommendations view and dashboard top-plan card fed purely by the pushed snapshot, with the donor projection rendered from the API contract**

## Performance

- **Duration:** 10 min
- **Started:** 2026-12-09T13:31:17Z
- **Completed:** 2026-12-09T13:41:33Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- `Recommendation` TS type now mirrors all five donor projection fields from the backend contract
- `RecommendationCard` renders a `Donor impact` strip (`NN% → NN% risk`, `N → N available`) and stays presentation-only
- `/recommendations` is a real store-driven view: full plan cards, honest empty state naming the Ward B surge, labelled offline mode, and a capped "Recently actioned" history
- The dashboard's Phase 3 placeholder is replaced by the top open plan (compact card)

## task Commits

Each task was committed atomically:

1. **task 1: mirror the contract and render the donor projection** - `dd63acd` (feat)
2. **task 2: build the Recommendations view and the dashboard top plan** - `2e0be0a` (feat)

**Plan metadata:** docs commit follows this summary

## Files Created/Modified
- `frontend/src/lib/types.ts` - Recommendation mirror extended with donor risk/availability/forecast
- `frontend/src/components/recommendation-card.tsx` - Donor impact strip between the meta row and the rationale
- `frontend/src/app/recommendations/page.tsx` - Rewritten from placeholder into the store-driven read-only view
- `frontend/src/app/page.tsx` - Top recommendation card replaces the "AI recommendations" placeholder

## Decisions Made
- Kept the donor strip inside the existing card rather than a new component: the UI-SPEC reuses local primitives only.
- Rendered `Donor impact` as a micro-label with tabular numbers; the strip wraps on narrow screens but is a single line in compact mode.
- "Recently actioned" reads `state.history` capped at 3 rows with a status badge only - no numbers, no actions.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- `next build` prints `ESLint: Cannot find package 'eslint'` from the repo-root `eslint.config.mjs`; this is a pre-existing tooling gap, the build still exits 0, and it is out of scope for this plan.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 3 UI is complete; the dispatch button stays withheld until Phase 4 owns the workforce loop.
- Both acceptance gates (`npm run typecheck`, `npm run build`) pass.

---
*Phase: 03-recommendation-engine*
*Completed: 2026-12-09*

## Self-Check: PASSED
