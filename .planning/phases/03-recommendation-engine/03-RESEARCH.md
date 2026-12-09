# Phase 3 Research: Recommendation Engine

**Researched:** 2026-12-09
**Phase goal:** Turn AI into action: a safe redistribution recommendation with a projected impact.
**Requirements:** REC-01, REC-02, REC-03, REC-04, UX-03
**Context:** No CONTEXT.md exists for this phase; planning proceeds from the roadmap, requirements and codebase (yolo mode, no user decisions to honour).

## Summary

The recommendation pipeline already exists end-to-end in skeleton form: `ai/trackwise_ai/recommend.py` solves for the smallest transfer with `recommend_transfer`, `OpsEngine._plan()` persists `Recommendation` rows on every refresh, `GET /api/recommendations` serves them, and a full-featured `RecommendationCard` React component sits unused. What Phase 3 must add is the part the pitch actually claims: **a safe plan with a projected impact on both ends**. Today the plan only proves the shortage zone improves; it never scores the donor before/after, never refuses a plan that would push the donor into the next shortage, never renders in any view, and has no explicit Ward B smoke test.

**Primary recommendation:** extend the plan contract with donor-side projections (`donor_risk_before/after`, donor availability), make donor selection risk-aware with a hard refusal threshold, mirror the contract in TypeScript, build the Recommendations view (and dashboard card) from the pushed snapshot only, and pin the whole Ward B arc (reset → surge → plan with generated numbers) in pytest.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Plan computation (donor surplus, quantity, target/donor risk projection, confidence) | API / Backend (`ai/trackwise_ai/recommend.py` via `OpsEngine`) | — | Pure domain maths; the client must never re-derive it |
| Recommendation contract serialization and read endpoints | API / Backend (`backend/app/schemas.py`, `routers/read.py`) | — | One authoritative JSON shape for REST and WebSocket |
| Persistence of plans | Database / Storage (`SqlStore`) | API / Backend (`MemoryStore` fallback) | The store port owns storage; the engine owns semantics |
| Rendering plans and projections | Browser / Client (`frontend/src`) | Frontend Server (Next.js App Router) | Display only, fed by the pushed snapshot |
| Demo triggers (surge/reset) | API / Backend (`routers/demo.py`) | Browser / Client (AppShell buttons) | The scenario is engine state, not UI state |

## What Already Exists (verified in code)

| Capability | Where | Status |
|---|---|---|
| Transfer planner (minimal safe quantity, target risk before/after, confidence, rationale, title, description) | `ai/trackwise_ai/recommend.py` | Real. `TARGET_RESIDUAL_RISK = 15`; gates at target risk >= 45. |
| Donor surplus model | `recommend.py::Donor.surplus` | Partial. `available - expected_demand - safety_units`; no risk check. |
| Plan persistence with stable ids, accepted-plan retention, closed-id suffixing, stale dismissal | `backend/app/services/engine.py::_plan` | Real. Ids are `rec-{category}-{target}-{donor}` (+ `-N` suffix). |
| Recommendation contract | `backend/app/schemas.py::Recommendation` | Real, 29 fields, status `open/accepted/completed/dismissed`. |
| Read API | `GET /api/recommendations?status=open` (`routers/read.py:62`) | Real. |
| State projection | `DashboardState.recommendations` (open, priority-sorted) + `history` (non-open) | Real. |
| Persistence adapters | `MemoryStore` / `SqlStore` (`RecommendationRow(**rec.model_dump())`) | Real. Contract fields are DB columns. |
| Demo controls | `POST /api/demo/surge`, `/surge/clear`, `/reset` (`routers/demo.py`) | Real. Surge never touches the ledger. |
| Plan card UI | `frontend/src/components/recommendation-card.tsx` | Real but **unused**. Renders title, priority, confidence, target risk before/after, coverage, donor→target, handling, rationale, dispatch button. |
| Recommendations view | `frontend/src/app/recommendations/page.tsx` | **Placeholder** ("arrives in Phase 3"). |
| Dashboard recommendations | `frontend/src/app/page.tsx:117` | **Placeholder** ("Arrives in Phase 3"). |
| Ward B locked numbers | `backend/tests/test_api.py::test_surge_keeps_the_locked_demo_numbers` | Real. Asserts 8 available, 15 expected, risk 91, transfer 4, risk-after 11 via the surge path. |
| Unit tests for the planner | none | **Missing.** No test imports `recommend_transfer`. |

## Gaps Against the Success Criteria

1. **Projected impact only covers the shortage zone** (SC2, REC-03) — `RecommendationPlan` has `risk_before/risk_after` for the target but nothing for the donor. The donor's risk is never even computed, so the API cannot show "Ward C 18% → 31%".
2. **No risk-based donor safety** (SC3) — surplus selecton guarantees the donor keeps its forecast demand + 1 safety unit, but a donor can still be pushed to a critical risk by the transfer (its own occupancy/velocity/coverage can be poor). Nothing refuses that plan and no test proves refusal.
3. **The recommendation card renders nowhere** (SC1, SC5) — the component exists; the Recommendations page and the dashboard both show placeholders. UX-03 is unfulfilled.
4. **No explicit Ward B smoke path** (SC4) — the locked-numbers test starts from whatever state the previous test left and never proves the reset → surge → plan arc, nor that the numbers are generated rather than fixed.
5. **Contract drift risk** — any new field must be added to the Pydantic model **and** `RecommendationRow` **and** `database/schema.sql`, or `SqlStore.save_recommendations` fails on `RecommendationRow(**rec.model_dump())`.

## Findings and Recommended Approach

### Recommendation contract (REC-01, REC-02, REC-04)

Keep the existing fields (they already satisfy title/quantity/confidence/rationale) and add the donor-side projection:

- `donor_risk_before: float`, `donor_risk_after: float`
- `donor_available_before: int`, `donor_available_after: int`
- `donor_expected_demand: int`

`recommend_transfer` already has the donor's `available` and `expected_demand`; it needs the donor's occupancy/velocity/freshness to score it with the same `RiskEngine`. Extend `Donor` with `occupancy_ratio`, `velocity_ratio`, `freshness_minutes` (defaults keep old callers working) and compute:

```python
donor_before = RiskEngine.score(category, donor.available, donor.expected_demand, ...)
donor_after  = RiskEngine.score(category, donor.available - qty, donor.expected_demand, ...)
```

Confidence stays bounded `[0.62, 0.95]` and deterministic; add the donor-safety margin into the rationale (a line like "Ward C stays healthy: 18% → 31% after the move").

### Donor safety and refusal (SC3)

Define one constant in `recommend.py`:

```python
MAX_DONOR_RISK_AFTER = 45.0   # same gate the engine uses to create a plan
```

Rationale: the engine only raises plans for zones at >= 45, so a donor that stays below 45 cannot become the next shortage in the same refresh. Selection algorithm (deterministic):

1. Build eligible donors (surplus > 0, not the target).
2. For each donor, solve the smallest quantity that brings the target to `TARGET_RESIDUAL_RISK`, capped by donor surplus and by the largest quantity whose donor-after risk stays < `MAX_DONOR_RISK_AFTER`.
3. If the cap is 0 for every donor → return `None` (refused).
4. Choose the donor with the lowest `donor_risk_after`, then the largest target risk reduction, then the largest surplus (stable ordering).

Refusal is provable at the unit level: a donor with `available=2, expected_demand=1` and a high occupancy ratio can have surplus > 0 while its post-transfer risk crosses 45 → `recommend_transfer(... ) is None`.

### Ward B smoke path (SC4)

New API test in `backend/tests/test_api.py`:

```
POST /api/demo/reset  → no ward-b plan whose risk_before >= 45 (baseline is healthy)
POST /api/demo/surge {location_id: "ward-b", arrivals_2h: 30}
→ plan exists for ward-b; title starts "Transfer 4 wheelchair"
→ quantity == 4, donor == ward-c, 0 < confidence <= 1
→ risk_before == ward-b risk cell score, risk_after ~ 11
→ donor_risk_after < 45
POST /api/demo/surge {location_id: "ward-b", arrivals_2h: 10}
→ the ward-b plan numbers differ from the 30-arrival plan (numbers are generated, not fixed)
```

The last assertion is the cheap proof of "generated numbers" without waiting for Phase 7's DEMO-04 sweep.

### Recommendations view (UX-03, SC1, SC5)

- Convert `frontend/src/app/recommendations/page.tsx` to a `"use client"` page that reads `useOps()` (the store already pushes `DashboardState` over WS and replays a cached snapshot offline). Render one full `RecommendationCard` per `state.recommendations` entry; empty state when there are none; offline pill when `mode === "offline"`.
- Extend `RecommendationCard` with the donor projection row ("Ward C: 18% → 31% risk, 6 → 2 available") and keep it presentational (no maths beyond formatting).
- Dashboard (`page.tsx`): replace the "AI recommendations" placeholder with the top plan in `compact` mode (or the empty state). The card's `onDispatch` stays unset in Phase 3 (workforce dispatch is Phase 4).
- Mirror all new fields in `frontend/src/lib/types.ts`.

### Persistence

`RecommendationRow` and `database/schema.sql` gain the five new columns (`DOUBLE PRECISION`/`INTEGER`). `Base.metadata.create_all` does not alter existing tables, so the research notes an explicit `ALTER TABLE` block in the schema file comment and the plan's validator runs against the memory store by default (the test suite uses `TRACKWISE_STORE=memory`).

## Pitfalls

- **`RecommendationRow(**rec.model_dump())` breaks the moment a Pydantic field has no column** — update `models.py` and `schema.sql` in the same commit as `schemas.py`.
- **Locked demo numbers**: donor-risk filtering must not change Ward B's 4-unit plan (Ward C keeps enough surplus). Assert 8/15/91/4/11 stays green.
- **Plan flapping**: recomputing donor risk on every refresh can make a plan appear/disappear; stable ids plus the existing dismissal logic must remain, and tests should assert idempotence (same surge twice → same plan id).
- **Frontend maths**: the donor projection must arrive from the API; the UI only formats percentages. No `RiskEngine`-like arithmetic in TS.
- **Sorting**: `recs.sort(key=lambda r: (r.priority, -r.risk_before))` sorts P1..P4 correctly as strings; keep it and don't "improve" it to numeric priority without a test.
- **`tsconfig.tsbuildinfo`** is tracked and rewritten by typecheck (known hygiene issue) — restore it rather than committing it.
- **Empty states must stop claiming "Phase 3"** once the view exists.

## Validation Architecture

- **Framework:** pytest (`backend/requirements-dev.txt`), run via `make test` (`cd backend && .venv/bin/python -m pytest -q`). Frontend has no JS test runner; its gate is `npm run typecheck` + `npm run build` (do not add a runner this phase).
- **Unit level (new `backend/tests/test_recommend.py`):**
  - contract fields populated and bounded (`quantity >= 1`, `0 <= confidence <= 1`, `risk_after < risk_before`, donor fields present);
  - minimal quantity: one unit less would leave the target above `TARGET_RESIDUAL_RISK`;
  - refusal: donor whose post-transfer risk crosses 45 → `None`;
  - safety choice: two donors, the riskier one has more surplus → the safer donor is chosen;
  - no donor with surplus → `None`; healthy target → `None`.
- **API level (`backend/tests/test_api.py`):**
  - Ward B smoke path (above);
  - `GET /api/recommendations` entries carry the donor projection;
  - surge idempotence: same surge twice → identical plan id and numbers.
- **Frontend level:** typecheck + production build; grep gates: `RecommendationCard` imported by both the recommendations page and the dashboard; no `Math.exp|riskScore|computeState` under `frontend/src`; no hardcoded `risk_before` literals in TSX.
- **Sampling:** run the touched test file after each task; the full backend suite + typecheck + build after each plan.
- **Manual-only:** the visual check of the rendered view (defer full visual polish to Phase 5/7, but the view must build and render from snapshot data).

## File Map

| File | Change |
|---|---|
| `ai/trackwise_ai/recommend.py` | Donor risk fields, `MAX_DONOR_RISK_AFTER`, risk-aware selection/refusal, donor rationale |
| `backend/app/schemas.py` | `Recommendation` donor fields |
| `backend/app/models.py`, `database/schema.sql` | Columns for the new fields |
| `backend/app/services/engine.py` | Pass donor occupancy/velocity/freshness into `Donor` |
| `backend/tests/test_recommend.py` | New unit suite for the planner |
| `backend/tests/test_api.py` | Ward B smoke path, donor projection, idempotence |
| `frontend/src/lib/types.ts` | Mirror the new contract |
| `frontend/src/components/recommendation-card.tsx` | Donor projection row |
| `frontend/src/app/recommendations/page.tsx` | Real view (client, store-driven) |
| `frontend/src/app/page.tsx` | Dashboard top plan instead of the placeholder |
| `.planning/phases/03-recommendation-engine/03-VALIDATION.md` | Validation contract |

---

*Phase: 03-recommendation-engine*
*Research completed: 2026-12-09*
*Ready for planning: yes*
