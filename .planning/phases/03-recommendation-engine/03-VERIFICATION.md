---
phase: 03-recommendation-engine
verified: 2026-12-09T14:06:38Z
status: human_needed
score: 15/15
overrides_applied: 0
human_verification:
  - test: "With the API and web app running, trigger the Ward B surge and open /recommendations, then check the dashboard top-plan card. Confirm the Donor impact strip reads legibly in both the full and compact cards (({NN}% → {NN}% risk, {N} → {N} available), no wrap/clipping at the UI-SPEC tokens), and that stopping the API shows the labelled 'Offline snapshot' note instead of mutation controls."
    expected: "Donor impact strip visible and legible on both surfaces; offline mode is labelled and read-only."
    why_human: "Visual appearance, layout fidelity and the offline-reconnect feel cannot be verified with grep, typecheck or build alone."
---

# Phase 3: Recommendation Engine Verification Report

**Phase Goal:** Turn AI into action: a safe redistribution recommendation with a projected impact.
**Verified:** 2026-12-09T14:06:38Z
**Status:** human_needed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

Merged must-haves: ROADMAP.md Success Criteria (SC1–5) plus distinct PLAN frontmatter truths (deduplicated where a plan truth restates a roadmap criterion).

| #   | Truth | Status | Evidence |
| --- | ----- | ------ | -------- |
| 1 | (SC1) The recommendation card shows title, donor zone, quantity, confidence and rationale | ✓ VERIFIED | `frontend/src/components/recommendation-card.tsx:47` title, `:76` donor → target, `:52` confidence, `:104-110` rationale, `:115` quantity; `backend/tests/test_api.py:363-382` asserts all five from `GET /api/recommendations` |
| 2 | (SC2) Projected impact shows risk before → after for the shortage zone and the donor | ✓ VERIFIED | Target strip `recommendation-card.tsx:56-71`; donor strip `:84-100` renders `donor_risk_before → donor_risk_after` and availability; `ai/trackwise_ai/recommend.py:62-66` carries the fields, `:91-95` serializes them; API test `test_api.py:376-382` |
| 3 | (SC3) Unsafe plans (donor would become the next shortage) are refused | ✓ VERIFIED | `recommend.py:154-162` decrements qty until donor risk < `MAX_DONOR_RISK_AFTER`, skips donor when none; `:193-194` returns `None` with no candidates; unit `test_recommend.py:84-88`; API `test_api.py:427-436` (all donors surged → no plan; clearing ward-c restores it) |
| 4 | (SC4) The Ward B smoke path runs: reset → surge → recommendation appears with generated numbers | ✓ VERIFIED | `backend/tests/test_api.py:385-408`: reset baseline has no ward-b rec, surge 30 yields quantity 4 and risk_after ≈ 11 with risk_before matching the risk cell, second surge 40 yields different generated numbers; passes in the suite |
| 5 | (SC5) The Recommendations view renders the plan detail and confidence | ✓ VERIFIED | `frontend/src/app/recommendations/page.tsx:40-45` maps every open plan to full `RecommendationCard` (which renders confidence at `:52`); `npm run build` emits the `/recommendations` route |
| 6 | (03-01) Every plan carries a donor projection: donor risk before/after and donor availability before/after | ✓ VERIFIED | `recommend.py:62-66` dataclass fields, populated at `:255-259`, serialized at `:91-95`; asserted in `test_recommend.py:39-63` |
| 7 | (03-01) A plan is only produced when the donor keeps at least its forecast demand plus safety stock | ✓ VERIFIED | Quantity capped by `Donor.surplus = max(0, available - expected_demand - safety_units)` (`recommend.py:38-40`, `:154`, `:163`); parametrized proof `test_recommend.py:76-81` |
| 8 | (03-01) The chosen quantity is the smallest that brings the target to the residual-risk target (or the safe donor cap) | ✓ VERIFIED | `recommend.py:166-179` loops qty upward and breaks at `TARGET_RESIDUAL_RISK`; `test_recommend.py:66-73` asserts qty 4 and that qty−1 stays above the target |
| 9 | (03-01) Confidence is bounded in (0, 1] for every plan | ✓ VERIFIED | `recommend.py:213-224` positive base terms capped by `min(0.95, …)`; parametrized `test_recommend.py:104-117` |
| 10 | (03-02) A second identical surge returns the same plan id and numbers (idempotent) | ✓ VERIFIED | `test_api.py:411-424` asserts identical id, quantity, risk_before, donor_risk_after; passes |
| 11 | (03-02) When every donor is under surge, no plan is produced for the critical zone; clearing one donor surge restores it | ✓ VERIFIED | `test_api.py:427-436`; refusal originates in `recommend.py:193-194` |
| 12 | (03-02) The persisted recommendation contract and the SQL row columns cannot drift apart | ✓ VERIFIED | `backend/app/store/sql.py:15-16` persists via `RecommendationRow(**rec.model_dump())`; `test_api.py:349-360` pins Pydantic fields == table columns and checks each name in the `database/schema.sql` DDL; passes |
| 13 | (03-03) The dashboard shows the top plan instead of a Phase 3 placeholder | ✓ VERIFIED | `frontend/src/app/page.tsx:117` `<RecommendationCard rec={state.recommendations[0]} compact />`, else honest empty message `:122`; `grep "Phase 3" frontend/src` → no matches |
| 14 | (03-03) The view works read-only from the cached snapshot in offline mode and never computes risk in the browser | ✓ VERIFIED | `recommendations/page.tsx:34-38` labelled offline note, no mutation controls; store replays `offlineSnapshot()` (`frontend/src/store/ops.ts:39-43`); `grep -rE "Math\.exp\|riskScore\|computeState" frontend/src` → no matches |
| 15 | (03-03) Every new backend field is mirrored in the TypeScript types | ✓ VERIFIED | `frontend/src/lib/types.ts:69-73` mirrors all five fields of `backend/app/schemas.py:93-97` |

**Score:** 15/15 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `ai/trackwise_ai/recommend.py` | Donor-aware plan contract, safety constant, risk-aware selection | ✓ VERIFIED | `MAX_DONOR_RISK_AFTER` at :24, `_donor_risk` at :113, refusal at :193; used by engine |
| `backend/tests/test_recommend.py` | Unit proof for projection, minimal qty, refusal, donor choice, confidence | ✓ VERIFIED | 7 test functions (13 collected cases), all pass |
| `backend/app/schemas.py` | Donor projection fields on `Recommendation` | ✓ VERIFIED | :93-97; persisted 1:1 |
| `backend/app/models.py` | Matching SQL columns | ✓ VERIFIED | :97-100 `RecommendationRow` columns |
| `database/schema.sql` | Reference DDL + ALTER note for existing DBs | ✓ VERIFIED | :83-86 columns, :99-104 `ALTER TABLE recommendations` note |
| `backend/app/services/engine.py` | Donor occupancy/velocity/freshness at every plan call site | ✓ VERIFIED | `_plan(..., forecasts)` :219-256 (called :448), predict donors :892-912 |
| `backend/tests/test_api.py` | Contract, smoke-path, refusal and idempotence tests | ✓ VERIFIED | `test_ward_b_smoke_path_runs_from_reset` :385, `test_no_plan_when_every_donor_is_under_surge` :427, contract test :349; all pass |
| `frontend/src/lib/types.ts` | Mirror of the Recommendation contract | ✓ VERIFIED | :69-73 |
| `frontend/src/components/recommendation-card.tsx` | Donor projection strip on the plan card | ✓ VERIFIED | "Donor impact" :92, donor numbers :94-99 |
| `frontend/src/app/recommendations/page.tsx` | Store-driven Recommendations view | ✓ VERIFIED | `"use client"` :1, `useOps()` :19, `RecommendationCard` :43, offline note :34-38, capped history :24, :61-76 |
| `frontend/src/app/page.tsx` | Dashboard top-plan surface | ✓ VERIFIED | `RecommendationCard` :117 compact, placeholder replaced |

### Key Link Verification

| From | To | Via | Status | Details |
| ---- | -- | --- | ------ | ------- |
| `recommend.py` | `risk.py` | `RiskEngine.score` for target and donor | ✓ WIRED | :114-121 (`_donor_risk`), :136, :169 |
| `backend/tests/test_recommend.py` | `recommend.py` | `recommend_transfer(` unit calls | ✓ WIRED | Import :6-11; `_plan` helper :28-36 calls it in every test |
| `backend/app/services/engine.py` | `ai/trackwise_ai/recommend.py` | `Donor(` built from the same inventory/forecast as the target | ✓ WIRED | :241-257 with `demand.get(donor_key, …)`, `forecasts[donor_key]`, `_occupancy`, scan freshness |
| `backend/app/schemas.py` | `backend/app/models.py` | Recommendation fields 1:1 with `RecommendationRow` columns | ✓ WIRED | `donor_available_after` in both; set equality pinned by `test_api.py:353-355` |
| `frontend/src/app/recommendations/page.tsx` | `frontend/src/store/ops.ts` | `useOps()` state | ✓ WIRED | :9 import, :19 destructure; store fills state from `api.state()` and WS pushes (`ops.ts:82, :95, :126-128`) |
| `frontend/src/components/recommendation-card.tsx` | `frontend/src/lib/types.ts` | `import type { Recommendation }` | ✓ WIRED | :8 import, :23 prop type |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| `frontend/src/app/recommendations/page.tsx` | `state.recommendations` | `useOps` ← `GET /api/state` + WS push ← `OpsEngine._plan` ← `recommend_transfer` ← `RiskEngine.score` | Yes — API tests read non-empty plans with generated numbers from the live engine | ✓ FLOWING |
| `frontend/src/components/recommendation-card.tsx` | `rec.donor_risk_before/after`, `rec.donor_available_before/after` | `RecommendationPlan.as_dict()` ← `_donor_risk`/donor fields ← engine donors | Yes — served by `/api/recommendations` (test_api.py:376-382) | ✓ FLOWING |
| `frontend/src/app/page.tsx` | `state.recommendations[0]` | Same store snapshot | Yes — same source as above, rendered compact | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Full backend suite (planner, contract, smoke path, refusal, idempotence) | `cd backend && .venv/bin/python -m pytest -q` | 72 passed, 1 skipped in 27.20s | ✓ PASS |
| Frontend types compile | `cd frontend && npm run typecheck` | exit 0, no diagnostics | ✓ PASS |
| Frontend production build (all routes, incl. `/recommendations`) | `cd frontend && npm run build` | exit 0; `/recommendations` 1.09 kB route emitted | ✓ PASS |

The single skipped test is pre-existing and unrelated: `test_api.py:330` artifact deserialization is skipped because XGBoost's `_loss` module is unavailable in this environment. It does not touch any Phase 3 must-have.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| REC-01 | 03-02, 03-03 | Generate recommendation title | ✓ SATISFIED | Title built in `recommend.py:226-229` ("Transfer N wheelchair from X to Y"); rendered `recommendation-card.tsx:47`; asserted `test_api.py:369` |
| REC-02 | 03-01, 03-02 | Generate transfer quantity | ✓ SATISFIED | Minimal safe quantity `recommend.py:166-179`; `test_quantity_is_minimal`; API asserts quantity 4 |
| REC-03 | 03-01, 03-02 | Generate projected impact | ✓ SATISFIED | `risk_before/after`, `coverage_before/after`, donor projections (`recommend.py:202-259`); rendered on both strips |
| REC-04 | 03-01, 03-02 | Generate confidence score | ✓ SATISFIED | Bounded confidence `recommend.py:213-224`; parametrized bound test; card renders `:52` |
| UX-03 | 03-03 | Recommendations view displays the recommendation, expected impact and confidence | ✓ SATISFIED | `recommendations/page.tsx` renders full cards (title, impact strips, confidence, rationale); offline-labelled |

No orphaned requirements: all five IDs mapped to Phase 3 in `REQUIREMENTS.md` appear in at least one plan's `requirements` field (REC-02/03/04 in 03-01; REC-01–04 in 03-02; UX-03 + REC-01 in 03-03).

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |
| `ai/trackwise_ai/recommend.py` | 144-145, 193-194 | `return None` early exits | ℹ️ Info | Legitimate refusals (healthy target / no safe donor), not stubs — both are covered by tests |
| `frontend/src/app/recommendations/page.tsx` | 20 | `if (!state) return null` | ℹ️ Info | Standard store-loading guard, no placeholder content |

No TODO/FIXME/placeholder markers in any file modified by this phase. One notable deviation (documented in both 03-01 and 03-02 summaries): the planned donor-risk assertion `after <= before` was mathematically inverted (a donor that gives units away can only rise in risk) and was corrected to `after >= before` plus the hard `after <= MAX_DONOR_RISK_AFTER` bound. I checked this against the code: the correction strengthens rather than weakens the proof, and the phase-level truth (impact shows before → after for the donor) is unaffected.

### Human Verification Required

### 1. Donor impact strip visual check

**Test:** With API and web running, trigger the Ward B surge, open `/recommendations`, and check the dashboard top-plan card. Then stop the API and reload.
**Expected:** The "Donor impact" strip is legible in both full and compact cards (`NN% → NN% risk`, `N → N available`, no clipping at UI-SPEC tokens); with the API down, the view shows the labelled "Offline snapshot" note and no mutation controls.
**Why human:** Visual appearance and layout fidelity cannot be verified with grep, typecheck or build.

### Gaps Summary

No gaps. Every ROADMAP.md Success Criterion for Phase 3 and every distinct PLAN must-have is backed by code that exists, is substantive, is wired end-to-end (planner → API → persistence → store → UI), and is proven by passing tests. The only non-automated item is the visual check of the donor strip, which keeps the status at `human_needed` rather than `passed`.

---

_Verified: 2026-12-09T14:06:38Z_
_Verifier: OpenCode (gsd-verifier)_
