---
phase: 01-scope-lock-live-wheelchair-visibility
verified: 2026-12-08T02:13:07Z
status: human_needed
score: 15/15 must-haves verified
overrides_applied: 0
deferred:
  - truth: "UX-01 full wording: dashboard displays facility health, risk score, open tasks and recommendations"
    addressed_in: "Phase 2 (risk score), Phase 3 (recommendations), Phase 4 (workforce tasks)"
    evidence: "CONTEXT D-13 defers the risk/recommendation/task panels; Phase 2 goal 'Generate real AI outputs: expected demand, a 0–100 risk score', Phase 3 goal 'Turn AI into action: a safe redistribution recommendation', Phase 4 goal 'the recommendation becomes a task'. Facility health is already displayed in the app shell sidebar, and task/recommendation counts appear as nav badges."
human_verification:
  - test: "Run the backend (make backend, memory store) and frontend (make frontend), open http://localhost:3000/"
    expected: "Four zone cards (Ward A, Ward B, Ward C, Emergency Department) show available / in use / total wheelchairs with Ward B at 8 available of 12 total; the status explainer, placeholder cards and event feed render without layout breakage."
    why_human: "Visual appearance and browser rendering cannot be verified programmatically from code and a production build."
  - test: "With both servers running, POST /api/events/scan (ward-b, wheelchair, consume) or press the demo surge control while watching the dashboard"
    expected: "Ward B available drops by one and the card updates without a page reload (WebSocket push)."
    why_human: "Real-time behaviour in a real browser is proven at the protocol level by tests but the end-user experience needs a human check."
  - test: "Open /assets and /recommendations, /tasks, /digital-twin"
    expected: "Registry lists 58 wheelchair units with asset ID, zone, five-state status and last-seen; filters work; the three unowned views look intentional (header, icon, muted explanation) with no dead buttons."
    why_human: "Filter interaction and visual intent are subjective/visual checks."
---

# Phase 1: Scope Lock & Live Wheelchair Visibility Verification Report

**Phase Goal:** Lock the one-problem story (wheelchair shortages, Operations Manager as primary user) and stand up a live wheelchair ledger across Ward A, Ward B, Ward C and the Emergency Department.
**Verified:** 2026-12-08T02:13:07Z
**Status:** human_needed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

Merged from ROADMAP Phase 1 Success Criteria and the `must_haves` of plans 01-01…01-04 (deduplicated).

| #   | Truth   | Status     | Evidence       |
| --- | ------- | ---------- | -------------- |
| 1   | Wheelchairs are the only seeded category, across Ward A, Ward B, Ward C and ED | ✓ VERIFIED | `ai/trackwise_ai/catalog.py:67-83` one `Category`; `LOCATIONS` = ward-a/b/c/ed; `SEED_STOCK` four rows; `test_catalogue_is_wheelchair_only` passes |
| 2   | A wheelchair unit has exactly one of five lifecycle states: available, in_use, in_transit, cleaning, maintenance | ✓ VERIFIED | `backend/app/schemas.py:12` `AssetStatus` Literal; `Asset.status: AssetStatus`; TS mirror `frontend/src/lib/types.ts:3` |
| 3   | Per-zone counts are derived from individual assets and satisfy total = available + in_use + in_transit + cleaning + maintenance | ✓ VERIFIED | `backend/app/services/ledger.py:9-44` raises on broken invariant; `test_derive_inventory_rows_reconcile`; seed spot-check `derive_inventory(assets) == snapshot.inventory` |
| 4   | Only units in the available state contribute to the available count | ✓ VERIFIED | `ledger.py:16-19` counts per status, `available=counts["available"]`; `test_non_available_states_never_count_as_available` |
| 5   | Ward B seeds at 12 total / 8 available / 2 in use / 1 cleaning / 1 maintenance and reset restores exactly that | ✓ VERIFIED | `backend/app/services/seed.py:29-34`; live spot-check printed `ward-b: 12 8 2 1 1`; `test_reset_restores_ward_b_baseline` |
| 6   | A scan or operator adjustment changes one asset and the pushed snapshot in the same mutation loop | ✓ VERIFIED | `engine.py:277-342` `_apply_scan`/`adjust_asset` → `_transition` → `_sync_inventory` → `refresh` → `publish`; `test_scan_consumes_exactly_one_unit` asserts exactly one asset changed |
| 7   | Connected clients receive the updated state over WebSocket without issuing another read (INV-04) | ✓ VERIFIED | `backend/app/services/engine.py:468-475` publish; `frontend/src/store/ops.ts:74-97` WS handler sets state; `test_ws_receives_state_after_mutation`, `test_ws_broadcast_after_adjust`, `test_ws_ping_pong` pass |
| 8   | The dashboard shows the four zones each with available, in-use and total wheelchair counts | ✓ VERIFIED | `frontend/src/app/page.tsx:51-89` zone board mapping `state.inventory`; all six counts rendered |
| 9   | The inventory view lists individual wheelchairs with asset ID, zone, status and last-seen time | ✓ VERIFIED | `frontend/src/app/assets/page.tsx:127-165` registry table (Asset / Zone / Status / Last seen) over `api.assets()` |
| 10  | Views not owned by Phase 1 show honest empty states instead of fake AI output | ✓ VERIFIED | recommendations → "Phase 3", tasks → "Phase 4", digital-twin → "Phase 5"; no `RecommendationCard`/`TaskCard`/`FacilityMap` imports |
| 11  | The scope-lock artifact records the problem, users, demo story, architecture summary and team roles | ✓ VERIFIED | `docs/scope-lock.md` (95 lines) contains Operations Manager, all four team names, 91%→11% story, architecture and ownership matrix |
| 12  | The dashboard and inventory view render from the live inventory API | ✓ VERIFIED | dashboard reads `useOps().state` (from `/api/facility` + WS); assets page fetches `api.assets()`; `GET /api/inventory` and `GET /api/assets` served by `backend/app/routers/read.py:27-51` |
| 13  | After any sequence of scans, adjustments and reset, the zone projection equals the derivation from the asset ledger | ✓ VERIFIED | `backend/tests/test_consistency.py:20-30` asserts equality after each of 7 operations; passes |
| 14  | The backend suite and the frontend production build both pass from clean commands | ✓ VERIFIED | `cd backend && .venv/bin/python -m pytest -q` → 24 passed; `cd frontend && npm run typecheck` → exit 0; `cd frontend && npm run build` → success (7 routes) |
| 15  | Honors the locked CONTEXT decisions (D-01…D-13) | ✓ VERIFIED | Next.js shell kept (D-01), FastAPI loop + store port + thin routers kept (D-02/03), HTTP ingress (D-04), WS full snapshot (D-05), asset-level ledger (D-06), five states (D-07), available-only (D-08), Ward B composition (D-09), three event sources incl. simulator (D-10), shared pipeline (D-11), five-view shell (D-12), honest placeholders (D-13) |

**Score:** 15/15 truths verified

### Required Artifacts

All 21 artifacts declared across the four plans exist, meet their line/pattern thresholds, and are substantive (read and verified, not stubs). `gsd-sdk query verify.artifacts` reports `all_passed` for every plan (6/6, 5/5, 6/6, 4/4).

| Artifact | Plan | Expected | Status | Details |
| -------- | ---- | -------- | ------ | ------- |
| `backend/app/services/ledger.py` | 01 | `derive_inventory()` projection | ✓ VERIFIED | 44 lines; pure projection; invariant enforced |
| `backend/tests/conftest.py` | 01 | isolated TestClient fixture | ✓ VERIFIED | 30 lines; memory store + simulator off + singleton resets |
| `backend/requirements-dev.txt` | 01 | pytest + httpx | ✓ VERIFIED | `pytest>=8.0,<9.0`, `httpx>=0.27,<1.0` |
| `backend/app/schemas.py` | 01 | `AssetStatus`, `AssetAdjust` | ✓ VERIFIED | lines 12, 140-155 |
| `frontend/src/lib/types.ts` | 01 | five-state TS mirror | ✓ VERIFIED | `AssetStatus`, `cleaning`, `AssetAdjust` |
| `database/schema.sql` | 01 | inventory `cleaning` column | ✓ VERIFIED | line 29 |
| `backend/app/services/simulator.py` | 02 | background event source | ✓ VERIFIED | 88 lines; `LedgerSimulator`, seeded, exception-guarded |
| `backend/tests/test_seed.py` | 02 | ledger seed proof | ✓ VERIFIED | 31 lines; Ward B baseline, 58 units, code format |
| `backend/tests/test_api.py` | 02 | ingest/adjust API proof | ✓ VERIFIED | 64 lines; scan, adjust, 404, 422 |
| `backend/tests/test_realtime.py` | 02/04 | WS push proof incl. ping/pong | ✓ VERIFIED | 69 lines; state, pong, broadcast-after-adjust |
| `backend/app/services/engine.py` | 02 | asset-level ingest/adjust/transfer | ✓ VERIFIED | `_apply_scan`, `adjust_asset`, `_apply_transfer`, `derive_inventory` |
| `docs/scope-lock.md` | 03 | official scope-lock artifact | ✓ VERIFIED | 95 lines; problem, users, story, architecture, team, ownership |
| `frontend/src/app/page.tsx` | 03 | availability dashboard | ✓ VERIFIED | 177 lines; zone board, explainer, placeholders, event feed |
| `frontend/src/app/assets/page.tsx` | 03 | registry + zone summary | ✓ VERIFIED | 177 lines; filters, summary strip, registry table |
| `frontend/src/app/recommendations/page.tsx` | 03 | honest placeholder | ✓ VERIFIED | names Phase 3, no dead buttons |
| `frontend/src/app/tasks/page.tsx` | 03 | honest placeholder | ✓ VERIFIED | names Phase 4 |
| `frontend/src/app/digital-twin/page.tsx` | 03 | honest placeholder | ✓ VERIFIED | names Phase 5 |
| `backend/tests/test_consistency.py` | 04 | reconciliation over sequences | ✓ VERIFIED | 2 real tests; 39 newline-terminated lines vs min_lines 40 heuristic — content is substantive and the SDK check passes |
| `Makefile` | 01/04 | test / test-all / setup targets | ✓ VERIFIED | `.venv/bin/python -m pytest`, `test-all`, `setup` |
| `README.md` | 04 | Phase 1 runbook | ✓ VERIFIED | "Phase 1 developer quick start", `TRACKWISE_SIMULATOR_ENABLED`, `make test-all` |

### Key Link Verification

| From | To  | Via | Status | Details |
| ---- | --- | --- | ------ | ------- |
| `backend/app/services/ledger.py` | `backend/app/schemas.py` | InventoryItem construction | ✓ WIRED | `from app.schemas import Asset, InventoryItem` (line 5) |
| `ai/trackwise_ai/catalog.py` | `backend/app/services/ledger.py` | zone/category metadata | ✓ WIRED | `from trackwise_ai.catalog import CATEGORY_BY_ID, LOCATIONS` (line 6) |
| `database/schema.sql` | `backend/app/models.py` | mirrored `cleaning` column | ✓ WIRED | schema.sql:29 and models.py:44 |
| `backend/app/services/engine.py` | `backend/app/services/ledger.py` | projection after mutation | ✓ WIRED | imports `derive_inventory` (line 42) and calls it in `_sync_inventory` (line 253) |
| `backend/app/services/simulator.py` | `backend/app/services/engine.py` | same pipeline as HTTP ingest | ✓ WIRED | `await get_engine().apply_simulated_event(...)` (line 80) → `_transition` + `_sync_inventory` + refresh + publish |
| `backend/app/services/engine.py` | `backend/app/services/broadcast.py` | full-snapshot publish | ✓ WIRED | `await hub.broadcast(...)` inside `publish` (lines 468-475), awaited by every mutation |
| `frontend/src/app/page.tsx` | `frontend/src/store/ops.ts` | Zustand live state | ✓ WIRED | `const { state } = useOps()` (line 28) |
| `frontend/src/app/assets/page.tsx` | `frontend/src/lib/api.ts` | registry fetch | ✓ WIRED | `api.assets()` in effect keyed on `state?.generated_at` (lines 36-38) |
| `backend/tests/test_consistency.py` | `backend/app/services/ledger.py` | derive_inventory comparison | ✓ WIRED | imports and asserts equality against snapshot inventory |
| `backend/tests/test_realtime.py` | `backend/app/routers/ws.py` | websocket_connect | ✓ WIRED | `/ws` used in four tests |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| `frontend/src/app/page.tsx` | `state.inventory` | WS snapshot / `GET /api/facility` → `engine.state()` → store snapshot → `derive_inventory(assets)` | Yes — 58 seeded assets, no static fallback in live mode | ✓ FLOWING |
| `frontend/src/app/assets/page.tsx` | `assets` | `GET /api/assets` → store snapshot assets | Yes — 58 unit records re-fetched on every pushed snapshot | ✓ FLOWING |
| `backend/app/services/seed.py` | `build_inventory()` | `derive_inventory(build_assets())` | Yes — no hand-built counters | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Backend suite | `cd backend && .venv/bin/python -m pytest -q` | 24 passed | ✓ PASS |
| Type contract | `cd frontend && npm run typecheck` | exit 0 | ✓ PASS |
| Production build | `cd frontend && npm run build` | 7 routes built | ✓ PASS |
| Ledger ↔ projection | python one-liner seeding MemoryStore | `ward-b: 12 8 2 1 1`, 58 assets, `derive_inventory == snapshot.inventory` | ✓ PASS |
| Artifact thresholds | `gsd-sdk query verify.artifacts` on all 4 plans | all_passed (21/21) | ✓ PASS |
| Simulator disabled under tests | `test_simulator_is_disabled_under_tests` | passes | ✓ PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ---------- | ----------- | ------ | -------- |
| INV-01 | 01-01, 01-02 | Wheelchair registry maintains asset ID, location, status, last-seen | ✓ SATISFIED | `Asset` model + `GET /api/assets` + registry page columns |
| INV-02 | 01-02, 01-04 | Availability for Ward A/B/C and ED | ✓ SATISFIED | four zone cards from `state.inventory`; `test_inventory_is_four_wheelchair_rows` |
| INV-03 | 01-01, 01-02, 01-04 | Live projection maintains available, in-use, total | ✓ SATISFIED | `InventoryItem` + `derive_inventory`; dashboard renders all |
| INV-04 | 01-02, 01-04 | Changes update dashboard without refresh | ✓ SATISFIED | WS publish + store handler; three realtime tests |
| UX-01 | 01-03, 01-04 | Dashboard displays facility health, risk score, open tasks, recommendations | ? PARTIAL — deferred | Facility health shown in shell sidebar; risk score / open tasks / recommendations panels are honest placeholders per D-13, covered by Phases 2–4 |
| UX-02 | 01-03, 01-04 | Inventory view displays availability and inventory by ward | ✓ SATISFIED | zone summary strip + per-unit registry |

No orphaned requirements: every ID mapped to Phase 1 in REQUIREMENTS.md appears in at least one plan's `requirements` frontmatter.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |
| — | — | — | — | None. No TODO/FIXME/placeholder markers in phase-changed files; the three placeholder pages are declared intentional empty states (D-12/D-13), not undeclared stubs; `if (!state) return null` is a loading guard, not a stub; no hardcoded empty props or fake numbers on the dashboard. |

### Human Verification Required

1. **Dashboard visual check**
   **Test:** Run `make backend` and `make frontend`, open http://localhost:3000/
   **Expected:** Four zone cards with Ward B at 8 available / 2 in use / 12 total; explainer, placeholders and event feed render cleanly.
   **Why human:** Visual appearance and browser rendering cannot be verified programmatically.

2. **Live update in a real browser**
   **Test:** Trigger a scan (`POST /api/events/scan`, ward-b, wheelchair, consume) or the surge control while watching the dashboard.
   **Expected:** Ward B availability drops and the card updates without a page reload.
   **Why human:** The WebSocket protocol is proven by tests; the end-user real-time experience needs a human check.

3. **Registry and placeholder pages**
   **Test:** Open `/assets`, `/recommendations`, `/tasks`, `/digital-twin`; use the zone/status filters.
   **Expected:** 58 units listed with correct badges; filters work; the three unowned views look intentional with no dead buttons.
   **Why human:** Interaction and visual intent are subjective checks.

### Gaps Summary

No blocking gaps. Every must-have truth from the ROADMAP success criteria and the four plans is verified against the codebase, the 24-test backend suite is green, the frontend typecheck and production build pass, and the ledger↔projection reconciliation holds after every mutation. The only open item is UX-01's full wording (risk score / open tasks / recommendations on the dashboard), which the approved phase context (D-13) deliberately defers to Phases 2–4 and which those phases' goals explicitly cover. Visual/browser confirmation remains for a human.

---

_Verified: 2026-12-08T02:13:07Z_
_Verifier: OpenCode (gsd-verifier)_
