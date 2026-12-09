---
phase: 03-recommendation-engine
plan: 02
subsystem: api
tags: [pydantic, sqlalchemy, fastapi, recommendations, donor-projection, persistence]

# Dependency graph
requires:
  - phase: 03-recommendation-engine
    provides: Donor-aware planner with risk-aware selection, refusal and donor projections (03-01)
provides:
  - Recommendation contract with donor projections, mirrored 1:1 by SQL columns and the reference DDL
  - Engine wiring that feeds donor occupancy/velocity/freshness into every plan call site (refresh and predict)
  - API-level proofs for the Ward B smoke path, refusal and plan idempotence
affects: [03-03 recommendations view, phase 4 workforce action]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Contract-vs-row lockstep test: Pydantic fields, SQLAlchemy columns and schema.sql are pinned to one another"
    - "One forecast map threaded from _compute through _plan into every Donor"

key-files:
  created: []
  modified:
    - backend/app/schemas.py
    - backend/app/models.py
    - database/schema.sql
    - backend/app/services/engine.py
    - backend/tests/test_api.py

key-decisions:
  - "Donor occupancy/velocity/freshness are taken from the same inventory and forecast the target uses, so donor and target risk cannot disagree"
  - "The API donor-risk assertion is after >= before (monotonic) with a hard <= 45 bound; the plan's '<=' was inverted relative to 03-01's corrected unit test"
  - "The smoke path's second surge uses arrivals 40, not 10: at 10 the expected demand floors at the 10-unit baseline and the plan correctly disappears, leaving nothing to compare"

patterns-established:
  - "A Pydantic field without a matching SQL column now fails a test instead of save_recommendations at runtime"

requirements-completed: [REC-01, REC-02, REC-03, REC-04]

# Metrics
duration: 8min
completed: 2026-12-09
---

# Phase 3 Plan 2: Contract, Persistence and Engine Wiring Summary

**Donor-aware Recommendation served end-to-end: contract and SQL row in lockstep, donor telemetry wired into refresh and predict, and the Ward B smoke path, refusal and idempotence pinned by API tests**

## Performance

- **Duration:** 8 min
- **Started:** 2026-12-09T13:13:33Z
- **Completed:** 2026-12-09T13:21:52Z
- **Tasks:** 3
- **Files modified:** 5

## Accomplishments
- `Recommendation` now carries `donor_risk_before/after`, `donor_available_before/after` and `donor_expected_demand`; `RecommendationRow` and `database/schema.sql` gained the matching columns plus the `ALTER TABLE` upgrade note for existing databases.
- `OpsEngine._plan` receives the forecast map and builds donors with real occupancy, velocity and freshness; `predict` unpacks the demand helper so `/api/predict` donors match the dashboard.
- New API tests prove the served plan's two projections, the reset → surge → generated plan arc, identical surges returning an identical plan, and refusal when every donor is under surge (restored by clearing one).

## Task Commits

Each task was committed atomically:

1. **Task 1: extend the Recommendation contract and its SQL row in lockstep** - `f16313c` (feat)
2. **Task 2: feed real donor telemetry into every plan call site** - `460e213` (feat)
3. **Task 3: prove the Ward B smoke path, refusal and idempotence** - `fa98cb4` (test)

**Plan metadata:** committed separately (docs: complete plan)

## Files Created/Modified
- `backend/app/schemas.py` - five donor projection fields on `Recommendation` (defaults keep old rows readable)
- `backend/app/models.py` - matching `RecommendationRow` columns
- `database/schema.sql` - reference DDL columns + `ALTER TABLE recommendations` note
- `backend/app/services/engine.py` - `_plan(..., forecasts)`, donor telemetry in `_plan` and `predict`
- `backend/tests/test_api.py` - contract-vs-row, both-projections, smoke path, idempotence and refusal tests

## Decisions Made
- Donor telemetry is sourced from the same `_compute` outputs as the target cells rather than recomputed inside the planner call, keeping donor and target risk consistent by construction.
- The donor-risk API assertion checks monotonicity (`after >= before`) plus the `MAX_DONOR_RISK_AFTER` bound, matching the invariant established in 03-01.
- The smoke path compares plan numbers across arrivals 30 vs 40 to prove generation without dropping below the plan-opening gate.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Inverted donor-risk assertion in the planned API test**
- **Found during:** Task 3 (Ward B smoke path tests)
- **Issue:** The plan asked `assert donor_risk_after <= donor_risk_before`, but a donor that gives units away can only rise in risk; 03-01 already corrected the same inversion in its unit test (`STATE.md` decision: "The plan's donor-risk assertion was inverted; the test now asserts after >= before").
- **Fix:** Assert `donor_risk_after >= donor_risk_before` plus the hard `donor_risk_after <= 45` bound.
- **Files modified:** `backend/tests/test_api.py`
- **Verification:** Full suite passes; the assertion is meaningful for any donor shape.
- **Committed in:** `fa98cb4` (task 3 commit)

**2. [Rule 1 - Bug] Smoke path's second surge produced no plan to compare**
- **Found during:** Task 3 (Ward B smoke path tests)
- **Issue:** The plan's second surge at `arrivals_2h: 10` leaves Ward B's expected demand floored at the 10-unit baseline, so risk drops to 11 (healthy) and the plan is correctly dismissed — the `(risk_before, quantity)` comparison had nothing to compare and raised `StopIteration`.
- **Fix:** Used `arrivals_2h: 40` instead (expected 20, risk 98.9, quantity 8), which still differs from the 30-arrival plan (90.9, 4) with a wide margin above the 45 gate.
- **Files modified:** `backend/tests/test_api.py`
- **Verification:** Test passes; both plans are generated by the model.
- **Committed in:** `fa98cb4` (task 3 commit)

---

**Total deviations:** 2 auto-fixed (2 bugs)
**Impact on plan:** Both fixes correct plan text that contradicted the model's actual (correct) behavior. No scope creep; every planned proof still exists.

## Issues Encountered
- Task 2's acceptance grep mentions `occupancy_ratio=self._occupancy` at "both the plan and predict sites", but the action text specifies the predict donor use the occupancy unpacked from `_demand_for` (which itself calls `_occupancy`). Implemented per the action text; the grep still matches twice (plan donor + target-side scoring call).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- 03-03 can mirror the five new fields in `frontend/src/lib/types.ts` and render the donor projection from the pushed snapshot.
- The Recommendations view is the only remaining Phase 3 plan; the API contract it needs is now served and persisted.

---
*Phase: 03-recommendation-engine*
*Completed: 2026-12-09*

## Self-Check: PASSED

- All key files exist on disk (`backend/app/schemas.py`, `backend/app/models.py`, `database/schema.sql`, `backend/app/services/engine.py`, `backend/tests/test_api.py`, this summary).
- All task commits exist in history: `f16313c`, `460e213`, `fa98cb4`.
