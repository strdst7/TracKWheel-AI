---
phase: 03-recommendation-engine
plan: 01
subsystem: ai
tags: [recommendation, donor-safety, risk-engine, pytest]

# Dependency graph
requires:
  - phase: 02-ai-prediction-engine
    provides: calibrated RiskEngine curve, wheelchair calibration and golden values
provides:
  - Donor-aware RecommendationPlan contract (donor risk/availability before and after)
  - Risk-capped donor selection with hard refusal (MAX_DONOR_RISK_AFTER)
  - Planner unit suite pinning projection, minimal quantity, refusal, donor choice and confidence
affects: [03-02, 03-03]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Donor-aware plan contract: every plan proves both ends before serialization"
    - "Risk-capped donor selection: cap quantity by donor surplus and post-transfer risk, refuse when no donor survives"
    - "Characterisation unit suite with module-level helper builders for the planner"

key-files:
  created:
    - backend/tests/test_recommend.py
  modified:
    - ai/trackwise_ai/recommend.py

key-decisions:
  - "MAX_DONOR_RISK_AFTER = 45.0 reuses the engine's plan-opening gate so a donor can never become the next shortage in the same refresh"
  - "Donor candidates rank by target risk after, then donor risk after, then surplus, keeping selection deterministic"
  - "The plan's donor-risk assertion was inverted; the test now asserts after >= before (monotonic) with a hard <= MAX_DONOR_RISK_AFTER bound"
  - "Tasks 1-2 carry tdd=true but the plan assigns the test file to task 3; the task-3 suite is the shared RED/GREEN proof, so no separate test commits were split out (config tdd_mode is false)"

patterns-established:
  - "Both-end proof: the plan contract and rationale carry target and donor projections"
  - "A donor is only usable while its post-transfer risk stays under the plan-opening threshold"

requirements-completed: [REC-02, REC-03, REC-04]

# Metrics
duration: 7min
completed: 2026-12-09
---

# Phase 3 Plan 1: Safe Donor Planning Core Summary

**Donor-aware transfer planner: risk-capped donor selection with hard refusal, both-end projections in the plan contract, and a 7-test unit suite**

## Performance

- **Duration:** 7 min
- **Started:** 2026-12-09T12:57:37Z
- **Completed:** 2026-12-09T13:05:19Z
- **Tasks:** 3
- **Files modified:** 2 (1 modified, 1 created)

## Accomplishments
- `RecommendationPlan` now proves both ends of a transfer: donor risk before/after and donor availability before/after are computed with the same `RiskEngine` as the target and serialized in `as_dict()`
- Donor selection is risk-aware: each donor is capped at the largest quantity that keeps its post-transfer risk below `MAX_DONOR_RISK_AFTER` (45, the engine's plan-opening gate), and `recommend_transfer` refuses with `None` when no donor survives
- The Ward B story is untouched: the locked 8 available / 15 expected / 91 risk / transfer 4 / 11 risk numbers still pass
- A new `backend/tests/test_recommend.py` pins projection, minimal quantity, donor demand+safety preservation, refusal with a control, best-relief donor choice, healthy-target silence and confidence bounds

## Task Commits

Each task was committed atomically:

1. **task 1: carry the donor projection in the plan contract** - `88d697e` (feat)
2. **task 2: risk-aware donor selection with refusal** - `05263e9` (feat)
3. **task 3: pin the planner properties with a unit suite** - `d07f9f9` (test)

**Plan metadata:** _(final docs commit)_

## Files Created/Modified
- `ai/trackwise_ai/recommend.py` - Donor telemetry knobs, `MAX_DONOR_RISK_AFTER`, donor projection fields on the plan, `_donor_risk`, candidate-based selection with refusal, donor rationale line and confidence margin
- `backend/tests/test_recommend.py` - 7 tests (13 collected cases) covering the planner contract and safety properties

## Decisions Made
- `MAX_DONOR_RISK_AFTER = 45.0` matches the engine's plan-opening threshold, so a donor kept below it cannot become the next shortage in the same refresh.
- Candidates rank by `(target risk after, donor risk after, -surplus)`; the first key maximizes shortage relief, the others break ties deterministically.
- Tasks 1-2 carry `tdd="true"` but the plan assigns the test file to task 3; the task-3 suite is the shared proof of both, so no separate test commits were split out (`tdd_mode` is false in config).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Inverted donor-risk assertion in the planned test**
- **Found during:** task 3 (unit suite)
- **Issue:** The plan specified `assert plan.donor_risk_after <= plan.donor_risk_before`, but a transfer removes units from the donor, so its risk can only rise (for 18/9: 0.00000003 → 0.000047). The assertion was mathematically impossible.
- **Fix:** Assert the true monotonic property `donor_risk_after >= donor_risk_before` and keep the real safety invariant `donor_risk_after <= MAX_DONOR_RISK_AFTER`.
- **Files modified:** `backend/tests/test_recommend.py`
- **Verification:** `cd backend && .venv/bin/python -m pytest -q` → 67 passed, 1 skipped
- **Committed in:** `d07f9f9` (task 3 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** The fix corrects a spec error in the test; no product behavior changed.

## Issues Encountered
- None beyond the inverted assertion above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- 03-02 can extend the Pydantic `Recommendation` contract with the five new fields (and the DB columns) because the planner now emits them.
- The engine's `_plan` still passes donor occupancy/velocity/freshness as defaults; wiring real donor telemetry into `Donor` is 03-02 work.
- Full backend suite green (67 passed, 1 skipped); the Ward B locked-numbers test passes untouched.

## Self-Check: PASSED

---
*Phase: 03-recommendation-engine*
*Completed: 2026-12-09*
