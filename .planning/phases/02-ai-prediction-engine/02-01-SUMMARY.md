---
phase: 02-ai-prediction-engine
plan: 01
subsystem: ai
tags: [risk-engine, demand-forecast, demand-history, pydantic, pytest]

# Dependency graph
requires:
  - phase: 01-scope-lock-live-wheelchair-visibility
    provides: wheelchair-only catalogue, Pydantic contracts, pytest harness and the live ledger
provides:
  - Pure event-to-per-zone demand history (2h count, rolling 6h mean, sample count)
  - RiskBreakdown.explanation answering "why is the risk 91%?" in plain language
  - History-aware risk driver when observed consumption is supplied
  - RiskCell forecast_confidence / explanation / contributions contracts
  - Bounded PredictRequest and SurgeRequest inputs (ge=0, le=500 / le=1.2)
  - Model-level golden tests pinning the 91/11 calibration
affects: [02-02-eingine-and-api-wiring, 02-03-frontend-risk-board]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pure service module with injected `now` (no wall clock) for event-derived features"
    - "Explanation text built from the same quantities as the score so it cannot drift"

key-files:
  created:
    - backend/app/services/history.py
    - backend/tests/test_history.py
    - backend/tests/test_ai.py
  modified:
    - ai/trackwise_ai/risk.py
    - backend/app/schemas.py

key-decisions:
  - "History counts only rfid/qr events whose payload direction is consume, inside the 6h window; zones without qualifying events are absent so the engine falls back to the catalogue baseline"
  - "rolling_6h is the 6h total divided by 3 (mean per 2h bucket), keeping the feature on the same scale as last_2h"
  - "The risk explanation is assembled from the curve's own intermediates (score, coverage, shortage, occupancy, velocity, stock-out) so it always matches the number"
  - "Arrivals are bounded 0..500 and occupancy 0..1.2 at the Pydantic boundary so bad callers get 422 before the model runs"

patterns-established:
  - "Demand features: inject `now`, never read the clock inside the module"
  - "Golden calibration pinned at the model level, not only through the API surge path"

requirements-completed: [AI-01, AI-02, AI-03, AI-04]

# Metrics
duration: 5min
completed: 2026-12-09
---

# Phase 2 Plan 1: AI Contracts and Demand History Summary

**Event-derived demand history, a self-explaining calibrated risk breakdown and bounded predict/surge contracts, with the 91/11 calibration pinned by model-level tests**

## Performance

- **Duration:** 5 min
- **Started:** 2026-12-09T08:07:54Z
- **Completed:** 2026-12-09T08:12:54Z
- **Tasks:** 3
- **Files modified:** 5 (3 created, 2 modified)

## Accomplishments
- `demand_history(events, now)` is a pure function turning consume scans into per-zone `DemandHistory(last_2h, rolling_6h, samples)`, filtering returns, transfers, system events and anything older than 6h
- `RiskBreakdown` now carries a plain-language `explanation` (e.g. `Risk 91%: 8 available against 15 expected in the next 2h (53% coverage). 7 units short of demand. ...`) plus a history driver when observed consumption is supplied
- `RiskCell` gained `forecast_confidence`, `explanation` and `contributions`; `PredictRequest`/`SurgeRequest` inputs are bounded at the Pydantic boundary
- Model-level tests pin 8/15 → ~91 critical, 12/15 → ~11 healthy, monotonicity, bounds and the calibration constants the pitch numbers depend on

## Task Commits

Each task was committed atomically:

1. **Task 1: compute demand history from consume events** - `1e8c76a` (feat)
2. **Task 2: explain risk and expose confidence contracts** - `59887b7` (feat)
3. **Task 3: lock the golden risk calibration with tests** - `4c879c7` (test)

**Plan metadata:** committed separately (docs: complete plan)

## Files Created/Modified
- `backend/app/services/history.py` - Pure event → per-zone demand history with 2h/6h windows
- `backend/tests/test_history.py` - Window, direction-filter and empty-stream tests with fixed timestamps
- `backend/tests/test_ai.py` - Golden values, monotonicity, calibration lock, explanation, history driver, confidence bounds
- `ai/trackwise_ai/risk.py` - `RiskBreakdown.explanation`, `as_dict()` entry, history-aware driver, `observed_consumption_2h`/`baseline_demand_2h` kwargs
- `backend/app/schemas.py` - `RiskCell.forecast_confidence/explanation/contributions`; bounded predict/surge fields

## Decisions Made
- Only consume-direction scans within the 6h window count; absent zones let the engine keep the catalogue baseline (no fabricated history)
- `rolling_6h` is the 6h total / 3 so it reads as the mean per 2h bucket, matching `last_2h` scale
- The explanation is generated from the same intermediates as the score, guaranteeing it explains the shown number

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- `DemandHistory` and the enriched contracts are ready to be wired into `OpsEngine._demand_for`/`_compute` and `predict()` in 02-02
- Frontend contract mirrors (`frontend/src/lib/types.ts`) must pick up `forecast_confidence`, `explanation` and `contributions` in 02-03

---
*Phase: 02-ai-prediction-engine*
*Completed: 2026-12-09*

## Self-Check: PASSED
