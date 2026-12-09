---
phase: 02-ai-prediction-engine
plan: 02
subsystem: ai-pipeline
tags: [fastapi, demand-forecast, risk-score, event-history, xgboost, sklearn, pytest]

# Dependency graph
requires:
  - phase: 02-ai-prediction-engine
    provides: DemandHistory, RiskBreakdown.explanation, RiskCell forecast_confidence/explanation/contributions, bounded predict/surge inputs (02-01)
provides:
  - History-aware OpsEngine demand path shared by _compute, predict and planner donors
  - RiskCell carrying forecast confidence, forecast contributions and the plain-language risk explanation
  - /api/meta golden 91/11 values and the risk calibration constants
  - API tests for the AI contract, history feedback into risk, and the artifact-backed model path
affects: [frontend risk board (02-03), recommendation engine (phase 3), demo hardening (phase 7)]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - One history snapshot per mutation, injected into a pure demand-history function
    - Expected demand floored by the catalogue prior and observed draw so a consume scan can never lower risk
    - One demand-path helper reused by the dashboard, predict and donor surplus

key-files:
  created: []
  modified:
    - backend/app/services/engine.py
    - backend/app/main.py
    - backend/tests/test_api.py
    - ai/trackwise_ai/risk.py

key-decisions:
  - "History is read once per _compute/predict from the event log (event_limit=500) and shared by every cell and donor, so one mutation sees one coherent history"
  - "_demand_for accepts explicit occupancy/arrivals overrides so predict reuses the same demand path as the dashboard without losing request-level control"
  - "Expected demand is floored at the catalogue baseline, keeping risk monotone when a unit is consumed"
  - "The history line is emitted in both the explanation and the drivers, because 02-02's contract test pins it in the explanation while 02-01 pinned it in the drivers"
  - "The artifact-backed test skips only when the shipped model cannot be deserialized on the host (xgboost needs libomp); it asserts the real path wherever it loads"

patterns-established:
  - "History-aware demand: pure history function -> engine snapshot -> forecast features + risk kwargs"
  - "Contract tests assert the full RiskCell AI surface (score, band, demand, coverage, both confidences, explanation, drivers, contributions)"

requirements-completed: [AI-01, AI-02, AI-03, AI-04]

# Metrics
duration: 42min
completed: 2026-12-09
---

# Phase 2 Plan 2: Engine and API Wiring Summary

**History-aware forecasts with dual confidence, contributing factors and plain-language risk explanations now flow through the live OpsEngine API without touching the ledger projection.**

## Performance

- **Duration:** 42 min
- **Started:** 2026-12-09T08:45:00Z
- **Completed:** 2026-12-09T09:27:00Z
- **Tasks:** 3
- **Files modified:** 4 (plus 5 tests added)

## Accomplishments
- `OpsEngine._history()` derives per-zone 2h/6h consume history once per mutation and feeds it to the forecaster as `lag_2h` / `rolling_6h_mean` features.
- Expected demand is floored at the catalogue prior, so consuming a wheelchair raises risk through availability but can never lower it through a smaller rolling mean.
- Every `RiskCell` now carries `forecast_confidence`, `contributions` and the plain-language `explanation`, and `POST /api/predict` exposes both confidences plus the explanation.
- `/api/meta` publishes the golden 8/15→91 and 12/15→11 values and the risk calibration constants, so a catalogue tweak fails a contract test before it can break the pitch.
- The ledger projection (`derive_inventory` / `_sync_inventory`) is untouched; the reconciliation test stays green.

## Task Commits

Each task was committed atomically:

1. **task 1: feed event history into the demand path** - `3317abe` (feat)
2. **task 2: enrich risk cells and predict with confidence, contributions and explanation** - `9203692` (feat)
3. **task 3: prove the artifact-backed model and run the full suite** - `638c38c` (test)

**Plan metadata:** committed with the SUMMARY (docs: complete plan)

## Files Created/Modified
- `backend/app/services/engine.py` - `_history()` helper, history-aware `_demand_for`, enriched `_compute`/`predict`
- `backend/app/main.py` - `/api/meta` golden values and calibration block
- `backend/tests/test_api.py` - history feedback, AI contract, explanation, predict confidence, meta values and artifact-backed tests
- `ai/trackwise_ai/risk.py` - history note shared by the explanation and the drivers

## Decisions Made
- History is snapshotted once per `_compute`/`predict` and passed down, rather than re-read per cell.
- `_demand_for` gained keyword overrides (`occupancy_ratio`, `arrivals_2h`) so `predict` reuses the exact demand path instead of duplicating it.
- The history line lives in both `explanation` and `drivers` to satisfy the 02-02 contract test without breaking the 02-01 driver test.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] History context added to the risk explanation**
- **Found during:** task 2 (enrich risk cells and predict)
- **Issue:** The plan's `test_consume_scan_explains_itself_with_history` requires `"2h consumption 1 vs 10 baseline"` inside the Ward B `explanation`, but 02-01 only appended that text to `drivers`.
- **Fix:** Extracted a single `history_note` in `RiskEngine.score` and appended it to both the explanation clauses and the drivers list.
- **Files modified:** `ai/trackwise_ai/risk.py` (outside this plan's declared file list)
- **Verification:** `test_consume_scan_explains_itself_with_history` passes and the 02-01 explanation/driver tests still pass.
- **Committed in:** `9203692`

---

**Total deviations:** 1 auto-fixed (1 missing critical)
**Impact on plan:** Small, deliberate cross-plan reconciliation; no scope creep. The ledger projection and locked demo numbers are unchanged.

## Issues Encountered
- **Artifact deserialization blocked on this host:** the shipped `ai/artifacts/demand_model.joblib` is an xgboost bundle, and xgboost 3.4.1's macOS x86_64 wheel links `@rpath/libomp.dylib`, which is absent. Homebrew here is Tier 3 (no bottles), so `brew install libomp` builds CMake from source and had not finished during execution. The artifact test skips with that precise reason on this host and asserts the real non-heuristic backend wherever libomp exists (Docker/CI). Fix when desired: `brew install libomp`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Ready for 02-03 (frontend risk board consuming the enriched snapshot and removing client-side domain maths).
- The artifact-backed proof should be re-run in the Docker/CI environment, where the xgboost OpenMP runtime is present.

---
*Phase: 02-ai-prediction-engine*
*Completed: 2026-12-09*

## Self-Check: PASSED

- Commits verified: `3317abe`, `9203692`, `638c38c`
- `.planning/phases/02-ai-prediction-engine/02-02-SUMMARY.md` exists
