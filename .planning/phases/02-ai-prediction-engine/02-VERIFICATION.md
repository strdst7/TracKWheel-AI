---
phase: 02-ai-prediction-engine
verified: 2026-12-09T10:40:00Z
status: human_needed
score: 15/16 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Re-run test_artifact_backed_model_loads in an environment where the xgboost native runtime works (Docker/CI), then GET /api/meta with TRACKWISE_AI_ARTIFACTS=ai/artifacts"
    expected: "ai.backend != 'heuristic' and ai.metrics contains 'r2'"
    why_human: "On this host the shipped joblib artifact cannot be deserialized (ModuleNotFoundError: No module named '_loss' from the xgboost native layer), so the test skips. The artifact file exists (1.1 MB) and the test asserts the real path wherever it loads."
  - test: "Open the dashboard in a browser against the running API and inspect the risk board"
    expected: "Each zone card shows gauge, 0–100 risk badge, available/forecast/short numbers, coverage bar, Forecast % and Risk % chips, the plain-language explanation, drivers and model factors; offline mode shows the 'Offline snapshot' pill with surge/reset disabled."
    why_human: "Visual appearance and live browser rendering cannot be verified programmatically; typecheck and production build pass and the component code renders every field."
---

# Phase 2: AI Prediction Engine Verification Report

**Phase Goal:** Generate real AI outputs: expected demand, a 0–100 risk score, confidence and a plain-language explanation.
**Verified:** 2026-12-09T10:40:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

Merged from ROADMAP Success Criteria (contract, non-negotiable) and PLAN frontmatter must_haves (02-01, 02-02, 02-03).

| #   | Truth   | Status     | Evidence       |
| --- | ------- | ---------- | -------------- |
| 1   | A demand forecast per zone is shown, produced by the backend model (SC1) | ✓ VERIFIED | `RiskCell.expected_demand` comes from `OpsEngine._demand_for` → `DemandForecaster.forecast` (`backend/app/services/engine.py:125-160`); risk board renders `{cell.expected_demand} forecast` (`frontend/src/components/risk-board.tsx:45`); `test_risk_cells_expose_the_ai_contract` passes |
| 2   | A 0–100 risk score per zone is shown with its contributing factors (SC2) | ✓ VERIFIED | `score`/`band` computed by `RiskEngine.score` (bounded 0–99), `drivers` and `contributions` populated in `engine.py:195-212` and rendered in `risk-board.tsx:66-88` |
| 3   | A confidence value accompanies the forecast and risk (SC3) | ✓ VERIFIED | `RiskCell.forecast_confidence` (= `forecast.confidence`) and `confidence` (= risk confidence, clamped 0.35–0.99) in `backend/app/schemas.py:61-62`, both rendered as chips (`risk-board.tsx:54-62`) |
| 4   | The risk explanation answers "why is the risk 91%?" in plain language (SC4) | ✓ VERIFIED | Direct model run: `Risk 91%: 8 available against 15 expected in the next 2h (53% coverage). 7 units short of demand. projected stock-out in ~1.1h.` (`ai/trackwise_ai/risk.py:117-131`) |
| 5   | Golden values come from the model: 8/15 → ~91, 12/15 → ~11; no domain math re-implemented in the client (SC5) | ✓ VERIFIED | Independent spot-check: `RiskEngine.score(cat, 8, 15)` → 90.9 critical; `(cat, 12, 15)` → 11.0 healthy. Client grep gate `Math\.exp|riskScore|computeState|seedDemoState` → no matches under `frontend/src` |
| 6   | Every risk breakdown carries a plain-language explanation and a confidence between 0 and 1 | ✓ VERIFIED | `RiskBreakdown.explanation` field + `as_dict()` entry (`risk.py:46,63`); confidence clamped to `min(0.99, max(0.35, …))` (`risk.py:104`) |
| 7   | Demand history counts only consume scans inside the 2h/6h windows; old, returned, transferred or non-scan events are ignored | ✓ VERIFIED | `backend/app/services/history.py:36-56` filters `kind in {rfid,qr}`, `payload.direction == "consume"`, 6h horizon; `tests/test_history.py` passes in the full suite |
| 8   | Predict and surge inputs are bounded so no caller can drive the model with negative or absurd values | ✓ VERIFIED | `PredictRequest.arrivals_2h ge=0 le=500`, `occupancy_ratio ge=0 le=1.2`, `SurgeRequest.arrivals_2h ge=0 le=500` (`backend/app/schemas.py:254-255,268`) |
| 9   | Every zone's risk cell in GET /api/facility carries score, band, expected demand, risk confidence, forecast confidence, explanation, drivers and forecast contributions | ✓ VERIFIED | Contract test `test_risk_cells_expose_the_ai_contract` passes; fields wired in `engine.py:189-215` |
| 10  | POST /api/predict returns forecast and risk objects that both carry confidence, and the risk carries the explanation | ✓ VERIFIED | `predict()` returns `forecast.as_dict()` and `breakdown.as_dict()` (`engine.py:899-905`); `test_predict_exposes_both_confidences_and_explanation` passes |
| 11  | Ward B under surge still shows 8 available, 15 expected, 91 risk, and 11 after moving 4 | ✓ VERIFIED | `test_surge_keeps_the_locked_demo_numbers` passes untouched in the full suite |
| 12  | Scan-driven consumption feeds forecast inputs while derive_inventory stays pure and the ledger reconciliation test stays green | ✓ VERIFIED | `_history()` feeds `recent_consumption_2h`/`rolling_mean_6h` (engine.py:147-148); `_sync_inventory` is still the single-line projection `derive_inventory(snapshot().assets)` (engine.py:298-300); `test_consistency.py` passes |
| 13  | The shipped artifact is proven loadable: /api/meta reports a non-heuristic backend when TRACKWISE_AI_ARTIFACTS points at ai/artifacts | ? UNCERTAIN | `ai/artifacts/demand_model.joblib` exists (1.1 MB) but `joblib.load` fails here (`ModuleNotFoundError: No module named '_loss'`), so `test_artifact_backed_model_loads` skips. Cannot be proven on this host. |
| 14  | The dashboard renders per-zone forecast, 0-100 risk, band, both confidences, explanation and drivers from the pushed snapshot | ✓ VERIFIED | `RiskBoard` renders every field from `state.risks` (`risk-board.tsx`, 93 lines, no store, no maths); wired at `frontend/src/app/page.tsx:92-94` |
| 15  | No frontend module computes risk, demand, coverage or plans; offline mode only replays the last backend snapshot and disables mutations | ✓ VERIFIED | `domain.ts` is metadata-only (LocationSpec/LOCATIONS/LOCATION); store caches under `trackwise:last-state` on every live assignment, replays on failure (`ops.ts:38-47`), and every mutation action guards `mode !== "live"` (6 guards) |
| 16  | npm run typecheck and npm run build pass, and grep finds no Math.exp/riskScore/computeState/seedDemoState under frontend/src | ✓ VERIFIED | Both commands executed and exit 0 (build generates 9 static pages); grep gate clean |

**Score:** 15/16 truths verified (1 uncertain: artifact loadability on this host)

### Required Artifacts

| Artifact | Expected    | Status | Details |
| -------- | ----------- | ------ | ------- |
| `backend/app/services/history.py` | Pure event-to-per-zone demand history exporting `DemandHistory`, `demand_history` | ✓ VERIFIED | 56 lines; pure with injected `now`; imported by engine |
| `ai/trackwise_ai/risk.py` | `RiskBreakdown.explanation` and history-aware drivers | ✓ VERIFIED | Field, `as_dict()` entry, construction, history note in explanation + drivers |
| `backend/app/schemas.py` | RiskCell `forecast_confidence`/`explanation`/`contributions`, bounded predict/surge | ✓ VERIFIED | Lines 62-67, 254-255, 268 |
| `backend/tests/test_ai.py` | Golden-value, explanation and confidence tests | ✓ VERIFIED | Includes `test_risk_curve_matches_the_documented_golden_values`, `test_calibration_constants_are_locked`; passes |
| `backend/tests/test_history.py` | History window and filter tests | ✓ VERIFIED | `test_counts_only_consume_scans_in_the_window` etc.; passes |
| `backend/app/services/engine.py` | History-aware demand path and enriched RiskCell/predict | ✓ VERIFIED | `_history` (122-123), `_demand_for` (125-160), `_compute` (162-217), `predict` (850-905) |
| `backend/app/main.py` | `/api/meta` golden values and calibration | ✓ VERIFIED | Lines 79-86 |
| `backend/tests/test_api.py` | Contract, history and artifact-backed model tests | ✓ VERIFIED | 6 new AI tests present; all pass except the artifact test (skips on host) |
| `frontend/src/components/risk-board.tsx` | Per-zone AI risk cards fed by backend RiskCells (min 60 lines) | ✓ VERIFIED | 93 lines, presentational, escaped text nodes, no `dangerouslySetInnerHTML` |
| `frontend/src/app/page.tsx` | Dashboard wiring of the risk board from state.risks | ✓ VERIFIED | `<RiskBoard cells={state.risks} />` at line 93; Risk placeholder and Gauge import removed |
| `frontend/src/lib/domain.ts` | Display metadata only | ✓ VERIFIED | 31 lines: LocationSpec, LOCATIONS, LOCATION |
| `frontend/src/store/ops.ts` | Live-only store with cached-snapshot offline mode | ✓ VERIFIED | `CACHE_KEY = "trackwise:last-state"`, cache/replay helpers, mutation guards |

### Key Link Verification

| From | To  | Via | Status | Details |
| ---- | --- | --- | ------ | ------- |
| `ai/trackwise_ai/risk.py` | `ai/trackwise_ai/catalog.py` | risk_midpoint / risk_steepness calibration | ✓ WIRED | `z = category.risk_steepness * (coverage - category.risk_midpoint)` (risk.py:89); catalog has 0.673 / 16.5 |
| `backend/app/services/history.py` | `backend/app/schemas.py` | Event.kind and Event.payload direction filter | ✓ WIRED | `event.payload.get("direction") != "consume"` filter (history.py:44) |
| `backend/app/services/engine.py` | `backend/app/services/history.py` | `_history()` helper | ✓ WIRED | `demand_history(self.store.snapshot(event_limit=500).events, now=_now())` (engine.py:122-123) |
| `backend/app/services/engine.py` | `ai/trackwise_ai/forecast.py` | ForecastResult.confidence and contributions copied into RiskCell | ✓ WIRED | `forecast_confidence=forecast.confidence`, `contributions=list(forecast.contributions)` (engine.py:202,211) |
| `frontend/src/app/page.tsx` | `frontend/src/components/risk-board.tsx` | state.risks prop | ✓ WIRED | `<RiskBoard cells={state.risks} />` (page.tsx:93) |
| `frontend/src/store/ops.ts` | localStorage | snapshot cache on every live state and read on failure | ✓ WIRED | Cache writes at ops.ts:83,94,127,143,158,174,190,204; read in `offlineSnapshot()` |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| `risk-board.tsx` | `cells = state.risks` | Zustand store ← `api.state()` / WebSocket `state` frames ← `OpsEngine._compute` ← store snapshot + `demand_history(events)` + `DemandForecaster` | Yes | ✓ FLOWING |
| `risk-board.tsx` | `cell.forecast_confidence` | `forecast.confidence` from `DemandForecaster.forecast` | Yes | ✓ FLOWING |
| `risk-board.tsx` | `cell.explanation` | `breakdown.explanation` from `RiskEngine.score` | Yes | ✓ FLOWING |
| `risk-board.tsx` | `cell.expected_demand` | `_demand_for` expected (forecast floored by baseline and observed draw) | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Backend suite (incl. ledger reconciliation, locked demo numbers, AI contract, history tests) | `cd backend && .venv/bin/python -m pytest -q` | 54 passed, 1 skipped (artifact, host) | ✓ PASS |
| Golden risk values straight from the model | `RiskEngine.score(wheelchair, 8, 15)` / `(…, 12, 15)` | 90.9 critical / 11.0 healthy | ✓ PASS |
| Explanation is plain language at the golden point | same call | `Risk 91%: 8 available against 15 expected in the next 2h (53% coverage). 7 units short of demand. projected stock-out in ~1.1h.` | ✓ PASS |
| Frontend typecheck | `cd frontend && npm run typecheck` | exit 0 | ✓ PASS |
| Frontend production build | `cd frontend && npm run build` | exit 0, 9 static pages | ✓ PASS |
| Shipped artifact deserialization | `joblib.load('ai/artifacts/demand_model.joblib')` | `ModuleNotFoundError: No module named '_loss'` | ? SKIP (environment) |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ---------- | ----------- | ------ | -------- |
| AI-01 | 02-01, 02-02, 02-03 | Demand forecast predicts expected wheelchair demand | ✓ SATISFIED | `_demand_for` → forecaster → `RiskCell.expected_demand` served and rendered |
| AI-02 | 02-01, 02-02, 02-03 | Risk score generates shortage risk on a 0–100 range | ✓ SATISFIED | `RiskEngine.score` bounded 0–99 (0–100 range), band + factors served and rendered |
| AI-03 | 02-01, 02-02, 02-03 | Confidence score generated alongside the forecast and risk | ✓ SATISFIED | `forecast_confidence` and `confidence` on every RiskCell; both on predict |
| AI-04 | 02-01, 02-02 | Historical demand analysis feeds the forecast and the plain-language risk explanation | ✓ SATISFIED | `demand_history` → `ForecastInput.recent_consumption_2h/rolling_mean_6h` and the `2h consumption N vs M baseline` note in explanation + drivers |

No orphaned requirements: REQUIREMENTS.md maps only AI-01…AI-04 to Phase 2 and all four appear in at least one plan's `requirements` field. Traceability table marks all four Complete, consistent with this verification.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |
| — | — | No TODO/FIXME/placeholder/stub patterns in phase-modified files (`engine.py`, `history.py`, `risk.py`, `frontend/src`) | ℹ️ Info | None |

All nine commits claimed by the summaries exist in git (`1e8c76a 59887b7 4c879c7 3317abe 9203692 638c38c fd22c81 4028f5c 1020b39`).

### Human Verification Required

#### 1. Artifact-backed model path

**Test:** In an environment with a working xgboost native runtime (Docker/CI), run `TRACKWISE_AI_ARTIFACTS=ai/artifacts` and GET `/api/meta` (or `pytest tests/test_api.py::test_artifact_backed_model_loads`).
**Expected:** `ai.backend != "heuristic"` and `ai.metrics` contains `r2`.
**Why human:** On this host `joblib.load` of the shipped artifact fails with `ModuleNotFoundError: No module named '_loss'` (xgboost native layer), so the test skips. The artifact exists and the test asserts the real path wherever it loads.

#### 2. Dashboard visual check

**Test:** Run the API and frontend, open the dashboard, and inspect the risk board (also switch to offline by stopping the API).
**Expected:** Per-zone cards show gauge, 0–100 risk badge, available/forecast/short numbers, coverage bar, Forecast % and Risk % chips, explanation, drivers and "Model factors"; offline shows the "Offline snapshot" pill with surge/reset disabled and a "Backend unreachable" panel when no snapshot exists.
**Why human:** Visual rendering and browser behavior cannot be verified programmatically; typecheck, build and the component code all pass.

### Gaps Summary

No FAILED must-haves. The phase goal is achieved in the codebase: the backend model produces expected demand, a 0–100 risk score, both confidences and a plain-language explanation per zone; the API serves them; the dashboard renders them; and the client no longer re-implements domain maths. The only open item is proving the shipped xgboost artifact loads, which is blocked by the host's native runtime and is a WARNING (uncertain), not a blocker.

---

_Verified: 2026-12-09T10:40:00Z_
_Verifier: OpenCode (gsd-verifier)_
