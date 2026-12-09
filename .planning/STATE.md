---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: verifying
stopped_at: Completed 04-02-PLAN.md
last_updated: "2026-12-09T18:04:46.562Z"
last_activity: 2026-12-09
progress:
  total_phases: 8
  completed_phases: 4
  total_plans: 12
  completed_plans: 12
  percent: 100
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-08)

**Core value:** Predict shortages before they happen and coordinate the action that prevents them, so no patient waits while staff search for equipment the hospital already owns.
**Current focus:** Phase 4 — Workforce Action

## Current Position

Phase: 4 (Workforce Action) — EXECUTING
Plan: 2 of 2
Status: Phase complete — ready for verification
Last activity: 2026-12-09

Progress: [██████████] 100%

## Performance Metrics

**Velocity:**

- Total plans completed: 21
- Average duration: -
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01 | 4 | - | - |
| 1 | 4 | - | - |
| 02 | 3 | - | - |
| 03 | 3 | - | - |
| 3 | 3 | - | - |

**Recent Trend:**

- Last 5 plans: -
- Trend: Stable

*Updated after each plan completion*
| Phase 01 P01 | 11min | 3 tasks | 12 files |
| Phase 01 P02 | 3min | 3 tasks | 10 files |
| Phase 01 P03 | 12min | 3 tasks | 6 files |
| Phase 01 P04 | 8min | 3 tasks | 4 files |
| Phase 02 P01 | 5min | 3 tasks | 5 files |
| Phase 02 P02 | 42min | 3 tasks | 4 files |
| Phase 02 P03 | 26min | 3 tasks | 8 files |
| Phase 03 P01 | 7min | 3 tasks | 2 files |
| Phase 03 P02 | 8min | 3 tasks | 5 files |
| Phase 03 P03 | 10min | 2 tasks | 4 files |
| Phase 04 P01 | 4min | 3 tasks | 2 files |
| Phase 04 P02 | 4min | 3 tasks | 4 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Scope]: Frozen problem (wheelchair shortages), primary user (Operations Manager), asset type (wheelchairs), AI workflow, 5G story and Ward B demo flow.
- [Roadmap]: Eight-phase lean AI NXT structure. Phase 6 renamed "Real-Time Connectivity & Ultra5G Validation".
- [Roadmap]: Judging alignment added per phase (Problem fit 20%, AI 15%, 5G 15%, Working prototype 35%, Benefit 10%, Presentation 5%).
- [AI]: Model calibration (Brier score, reliability curve) is deferred to v2. V1 reports simple forecast accuracy and confidence, plus a plain-language "why is risk 91%?" explanation.
- [Roadmap]: CAMARA / QoD, advanced telemetry and edge gateway deployment are v2; v1 validates the data path, device density and workforce mobility.
- [Phase 01]: AssetStatus is one closed Literal shared by Asset and AssetAdjust so invalid states are rejected at the Pydantic boundary
- [Phase 01]: derive_inventory raises on a broken total-vs-counts invariant instead of silently repairing it
- [Phase 01]: adjust_asset is async so operator adjustments await the same WebSocket publish as every other mutation
- [Phase 01]: derive_inventory timestamps derive from the ledger, making the projection pure and re-derivable for equality checks
- [Phase 01]: Simulator selection is deterministic under a seeded Random(2026) so demo ticks are reproducible
- [Phase 01]: Zone ordering comes from the shared LOCATIONS catalogue while every count comes from state.inventory, so zone ids are never duplicated in page markup
- [Phase 01]: Placeholder views are intentional empty states naming the phase that fills them; no dead buttons or invented numbers
- [Phase 01]: The registry keeps client-side filters over one api.assets() fetch and re-fetches on state.generated_at so WebSocket pushes stay live
- [Phase 01]: The consistency test asserts the invariant after each operation instead of pinning each operation's exact counts, so operations may change but reconciliation may not
- [Phase 02]: History counts only rfid/qr consume scans inside the 6h window; zones without events keep the catalogue baseline — Returns, transfers and system events describe movement, not consumption
- [Phase 02]: rolling_6h is the 6h total divided by 3 (mean per 2h bucket) so it shares the last_2h scale
- [Phase 02]: The risk explanation is assembled from the curve's own intermediates so it cannot drift from the score it explains
- [Phase 02]: Arrivals are bounded 0..500 and occupancy 0..1.2 at the Pydantic boundary — Invalid caller input returns 422 before the model runs (T-02-01)
- [Phase 02]: History is read once per _compute/predict from the event log and shared by every cell and donor
- [Phase 02]: Expected demand is floored at the catalogue baseline so consuming a unit can never lower risk
- [Phase 02]: The artifact-backed test skips only when the shipped model cannot be deserialized on the host (xgboost needs libomp)
- [Phase 02]: Offline mode replays the cached snapshot instead of recomputing numbers, so the browser never mirrors the domain engine — frontend/src/lib/domain.ts is now metadata only; the backend owns all domain maths
- [Phase 02]: The snapshot cache lives under trackwise:last-state and is written on every live state assignment — init, WebSocket frames, refresh and mutation responses all keep the offline replay current
- [Phase 02]: api.createTask omits assigned_to so the backend seeder assigns the technician — The frontend TECHNICIANS list was removed with the client domain engine
- [Phase 03]: MAX_DONOR_RISK_AFTER = 45.0 reuses the engine's plan-opening gate so a donor can never become the next shortage in the same refresh
- [Phase 03]: Donor candidates rank by target risk after, then donor risk after, then surplus, keeping selection deterministic
- [Phase 03]: The plan's donor-risk assertion was inverted; the test now asserts after >= before (monotonic) with a hard <= MAX_DONOR_RISK_AFTER bound
- [Phase 03]: Donor telemetry comes from the same _compute outputs as the target cells, so donor and target risk cannot disagree — One forecast map threaded from _compute through _plan into every Donor; predict unpacks the same demand helper
- [Phase 03]: The API donor-risk assertion checks after >= before plus the MAX_DONOR_RISK_AFTER bound — The plan's '<=' was inverted: giving units away can only raise donor risk (same correction 03-01 made in its unit test)
- [Phase 03]: The Ward B smoke path compares plans across arrivals 30 vs 40 — At arrivals 10 the expected demand floors at the 10-unit baseline and the plan correctly disappears, leaving nothing to compare
- [Phase 03]: The Recommendations view and dashboard card render only API-provided numbers; the browser never computes risk
- [Phase 03]: Offline mode is a labelled read-only replay of the cached snapshot with no mutation controls
- [Phase 03]: History rendering is capped at 3 rows and plan text renders as React text nodes
- [Phase 04]: created tasks carry no assignee and no assigned_at; the technician is chosen only on the real assigned transition
- [Phase 04]: The WS test is parametrized with id 'websocket' so the plan's -k websocket verify selects it while the function keeps its required name
- [Phase 04]: The Workforce view derives every count and row from state.tasks, so it can never diverge from the WebSocket snapshot — One source of truth: the pushed DashboardState, never a separate /api/tasks fetch
- [Phase 04]: Cancelled tasks render a critical badge and no advance footer; transition entries render only when the backend timestamp exists — timeAgo takes a string, so every call is null-guarded

### Pending Todos

None yet.

### Blockers/Concerns

- Ultra5G developer access (SDK, credentials, endpoint) is unconfirmed; validate at the event and label honestly.
- No real shortage labels exist; evaluation uses simulated incidents and must be labelled as such.
- 72-hour build window: anything that does not strengthen the north-star flow is cut.

## Deferred Items

| Category | Item | Status | Deferred At |
|----------|------|--------|-------------|
| Assets | Emergency carts, PPE, portable equipment | v2 | 2026-12-08 |
| Enterprise | Multi-hospital, cross-facility, multi-tenant | v2 | 2026-12-08 |
| 5G | CAMARA, QoD, advanced telemetry, edge gateway | v2 | 2026-12-08 |
| AI | Model registry, drift, feature store, retraining, agentic, copilot, calibration | v2 | 2026-12-08 |
| Analytics | CSV export, PDF reports, executive/sustainability dashboards | v2 | 2026-12-08 |
| UX | Offline mode, advanced role dashboards, advanced twin analytics | v2 | 2026-12-08 |
| Platform | Audit trail, par-level alerts, EHR/ERP, RTLS tags, native app, SSO, OpenAPI portal | v2 | 2026-12-08 |

## Session Continuity

Last session: 2026-12-09T18:04:46.529Z
Stopped at: Completed 04-02-PLAN.md
Resume file: None
