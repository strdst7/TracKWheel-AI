# Phase 2 Research: AI Prediction Engine

**Researched:** 2026-12-09
**Phase goal:** Generate real AI outputs: expected demand, a 0–100 risk score, confidence and a plain-language explanation.
**Requirements:** AI-01, AI-02, AI-03, AI-04
**Context:** No CONTEXT.md exists for this phase; planning proceeds from the roadmap, requirements and codebase (yolo mode, no user decisions to honour).

## Summary

The AI maths already exists in `ai/trackwise_ai/` (calibrated logistic risk curve, two-stage demand forecaster, trained artifact at `ai/artifacts/demand_model.joblib`) and `OpsEngine._compute()` already produces a `RiskCell` per zone. What Phase 2 must add is **credibility plumbing**: real demand history instead of catalogue baselines, forecast confidence and a plain-language explanation exposed through the API, a dashboard that shows these backend numbers, and a client that no longer re-implements the domain maths.

## What Already Exists (verified in code)

| Capability | Where | Status |
|---|---|---|
| Demand forecast (model + heuristic fallback) | `ai/trackwise_ai/forecast.py` | Real. `ForecastResult` already carries `confidence`, `contributions`, `backend`. |
| Trained artifact | `ai/artifacts/demand_model.joblib` | Present. `backend/entrypoint.sh` retrains when missing. |
| Risk score 0–100 | `ai/trackwise_ai/risk.py` | Real. Calibrated logistic; `RiskBreakdown` carries `drivers`, `confidence`, `time_to_stockout_hours`. |
| Risk calibration constants | `ai/trackwise_ai/catalog.py` | `risk_midpoint=0.673`, `risk_steepness=16.5`; comment documents 8/15 → 91, 12/15 → 11. |
| Per-zone risk cells in state | `backend/app/services/engine.py::_compute` | Real. `RiskCell` served in `DashboardState.risks` and `GET /api/risks`. |
| Predict endpoint | `POST /api/predict` (`routers/workflow.py`) | Real. Returns forecast + risk + recommendation dicts. |
| Meta endpoint | `GET /api/meta` | Reports forecaster backend, metrics and risk thresholds. |
| Locked demo numbers test | `backend/tests/test_api.py::test_surge_keeps_the_locked_demo_numbers` | Real. Asserts Ward B 8 available, expected 15, risk 91, transfer 4, risk-after 11. |
| Dashboard | `frontend/src/app/page.tsx` | Availability board only. The "Risk analysis" card is a placeholder ("Arrives in Phase 2"). |

## Gaps Against the Success Criteria

1. **Demand forecast per zone shown** (AI-01) — the backend computes it (`RiskCell.expected_demand`, `WardView.expected_demand`) but the dashboard never renders it. Only the unused `facility-map.tsx` reads `ward.expected_demand`.
2. **Risk score with contributing factors** (AI-02) — `RiskCell.drivers` exists but nothing renders it, and there is no headline explanation.
3. **Confidence accompanies forecast and risk** (AI-03) — `RiskCell.confidence` is the risk confidence. `ForecastResult.confidence` is computed but dropped by `_compute`; it never reaches the API. `PredictResponse.forecast` does carry it.
4. **Plain-language explanation** (AI-04) — `RiskBreakdown.drivers` are fragments ("Forecast demand 15 units vs 8 available (53% coverage)"). There is no sentence that answers "why is the risk 91%?".
5. **Historical demand analysis** (AI-04) — `derive_inventory()` fills `last_2h_consumption` and `rolling_6h_mean` with the static catalogue baseline (`backend/app/services/ledger.py:8-11,47-48`). No event history feeds the forecast. The comment itself says "Demand history is not derivable from the per-unit ledger yet".
6. **Golden values from the model** (AI-02, AI-05) — the 91/11 numbers are asserted only through the surge API path. No direct model-level test pins the curve, so a catalogue tweak could silently break the pitch numbers.
7. **No domain maths in the client** (explicit success criterion) — `frontend/src/lib/domain.ts` re-implements `riskScore()`, `planOne()`, `computeState()` and `seedDemoState()`, and `frontend/src/store/ops.ts` uses them for the offline demo mode. This is exactly what criterion 5 forbids.

## Findings and Recommended Approach

### Demand history (AI-04)

- Events are the only history record: `Event.kind` (`rfid`/`qr`/…) plus `payload["direction"]` for scan events (`backend/app/services/engine.py` logs `{"direction": scan.direction, ...}`). Memory store keeps 500 events; SQL store keeps all and `snapshot(event_limit)` bounds the read.
- Do **not** enrich `InventoryItem` inside `derive_inventory()`: that function is deliberately pure and `backend/tests/test_consistency.py` asserts `derive_inventory(snapshot.assets) == snapshot.inventory` after every mutation. Mutating demand fields after the projection would break that invariant.
- Recommended: a pure `backend/app/services/history.py` that maps events → per-zone `{last_2h: int, rolling_6h: float, samples: int}`, counting only `rfid`/`qr` events whose payload direction is `consume`, ignoring returns/transfers/system events and anything older than 6h. `OpsEngine` computes it once per `_compute()` / `predict()` and passes it into `_demand_for()` as forecast inputs (`recent_consumption_2h`, `rolling_mean_6h`). When a zone has no history, keep the catalogue baseline so the demo baseline (Ward B 8 available → ~11–12 risk) is unchanged.
- Keep the observed history as an input, but floor expected demand at `baseline_demand` in `_demand_for()`: otherwise a single consume scan lowers the rolling mean and would *reduce* risk while a wheelchair is being taken. Consuming a unit must raise risk through availability, never lower it through demand.
- The trained forecaster's `lag_2h` / `rolling_6h_mean` features make this a genuine "historical demand analysis feeds the forecast" path, not just a driver string.

### Risk explanation and confidence (AI-02, AI-03)

- Add `explanation: str` to `RiskBreakdown`/`as_dict()` in `ai/trackwise_ai/risk.py`, built from the same quantities the curve uses: score, available, expected demand, coverage, shortage, occupancy, velocity, time-to-stockout. Example at the golden point: `"Risk 91%: 8 available against 15 expected in the next 2h (53% coverage) — 7 units short of demand."`
- Optional `observed_consumption_2h` / `baseline_demand_2h` kwargs let the explanation mention real history without coupling risk.py to the store.
- `RiskCell` gains `forecast_confidence: float`, `explanation: str` and `contributions: list[str]` (from `ForecastResult`). Existing `confidence` stays the risk confidence. Mirror all of it in `frontend/src/lib/types.ts`.
- Keep the 0–100 contract: score is bounded to `[0, 99]` (stock-out guard 97). Document that band thresholds are 35/70 (`HEALTHY_MAX`/`AT_RISK_MAX`).

### Golden values (criterion 5)

- `RiskEngine.score(cat, 8, 15).score` ≈ 90.9 and `(12, 15)` ≈ 11.0 with the current constants; assert with `pytest.approx` tolerance ±0.5 in a new `backend/tests/test_ai.py`, plus monotonicity and bounds.
- Assert the pitch numbers through the API (`test_surge_keeps_the_locked_demo_numbers` already does) and keep both tests so a calibration change fails loudly.
- Prove the real artifact loads: a test that points `TRACKWISE_AI_ARTIFACTS` at `ai/artifacts` and asserts `/api/meta` reports a non-heuristic backend (skip if the artifact is absent). Today's suite runs the heuristic because the default path is `/app/ai/artifacts` and tests do not set the env var.

### Client-side maths removal

- `frontend/src/lib/domain.ts` should shrink to display metadata only (`LOCATIONS`, and category labels if still needed).
- `frontend/src/store/ops.ts` should keep live mode and replace the demo compute path with an honest offline mode: cache the last live `DashboardState` in `localStorage`, render it read-only when the API dies, and disable mutations. No risk, coverage, recommendation or inventory arithmetic in TypeScript.
- `Mode` becomes `"live" | "offline"`; `demo-bar.tsx` and `app-shell.tsx` labels change ("Offline snapshot" instead of "Local engine").
- The grep gate for this criterion: no `Math.exp`, `riskScore`, `computeState` or `seedDemoState` anywhere under `frontend/src`.

### UI surface

- Reuse `RiskGauge`, `CoverageBar`, `Badge`, `Card`. A new presentational `risk-board.tsx` renders one card per `state.risks` entry: zone, band badge, gauge, available vs expected, coverage bar, forecast confidence, risk confidence, explanation and drivers. The dashboard replaces the "Risk analysis" placeholder with it and keeps reading only the pushed snapshot.

## Pitfalls

- **Breaking the ledger invariant** by enriching inventory in `derive_inventory()` (see above).
- **Breaking the locked demo numbers**: any change to expected-demand floors or history defaults must keep Ward B at 8 available / 15 expected / 91 risk under surge and 11 after moving 4.
- **Test-order coupling**: the conftest resets engine and store per test, but history windows depend on event timestamps; use explicit `now` in unit tests and never wall-clock sleeps.
- **TS/Pydantic drift**: `RiskCell` fields exist in two languages; update both in the same phase.
- **`frontend/tsconfig.tsbuildinfo` is tracked** and rewritten by typecheck (known Phase 1 hygiene issue) — restore it rather than committing it.
- **Do not fabricate offline numbers**: a cached snapshot is acceptable; a recomputed one is exactly the anti-pattern the criterion targets.

## Validation Architecture

- **Framework:** pytest (`backend/requirements-dev.txt`), run via `make test` (`cd backend && .venv/bin/python -m pytest -q`).
- **Unit level:** golden risk values, monotonicity/bounds, explanation content, confidence bounds (`backend/tests/test_ai.py`); history windowing and direction filtering (`backend/tests/test_history.py`).
- **API level:** `GET /api/facility` risk cells carry score/band/expected/confidence/forecast_confidence/explanation/drivers; `POST /api/predict` returns both confidences and the explanation; a consume scan changes history and raises Ward B risk; the surge golden path is unchanged (`backend/tests/test_api.py`).
- **Frontend level:** `npm run typecheck` plus grep gates (`Math.exp`, `riskScore`, `computeState`, `seedDemoState` absent from `frontend/src`). No JS test runner exists in the repo; do not add one for this phase.
- **Sampling:** run the touched test file after each task, the full backend suite + typecheck after each plan.
- **Manual-only:** none required; the dashboard is verified by build + typecheck in this phase and visually in Phase 7.

## File Map

| File | Change |
|---|---|
| `ai/trackwise_ai/risk.py` | `explanation`, history-aware drivers |
| `backend/app/services/history.py` | New: pure event → demand history |
| `backend/app/schemas.py` | `RiskCell` fields, bounded predict/surge inputs |
| `backend/app/services/engine.py` | history into `_demand_for`, enrich `RiskCell` |
| `backend/app/main.py` | meta calibration details (optional) |
| `backend/tests/test_ai.py`, `test_history.py`, `test_api.py` | New/extended tests |
| `frontend/src/lib/types.ts` | Contract mirrors, `Mode` |
| `frontend/src/components/risk-board.tsx` | New: backend-driven risk cards |
| `frontend/src/app/page.tsx` | Render the risk board |
| `frontend/src/lib/domain.ts`, `frontend/src/store/ops.ts`, `demo-bar.tsx`, `app-shell.tsx` | Remove client maths, offline snapshot mode |
