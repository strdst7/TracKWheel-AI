# Roadmap: TrackWise AI

## Judging Alignment

| Phase | AI NXT Criterion |
|-------|------------------|
| Phase 1 | Problem fit and user understanding (20%) |
| Phase 2 | Meaningful AI use (15%) |
| Phase 3 | Meaningful AI use (15%) |
| Phase 4 | Working prototype, usability & demonstration (35%) |
| Phase 5 | Working prototype, usability & demonstration (35%) |
| Phase 6 | Purposeful 5G integration (15%) |
| Phase 7 | Working prototype (35%) + Presentation and storytelling (5%) |
| Phase 8 | Submission readiness |

## Scope Freeze

Frozen as of 2026-12-08:

- ✅ **Problem** — wheelchair shortages discovered too late
- ✅ **User** — Operations Manager (primary), Inventory Controller, Nurse Supervisor
- ✅ **Asset type** — wheelchairs only
- ✅ **AI workflow** — forecast → risk → recommendation
- ✅ **5G story** — real-time asset events, device density, mobile workforce over Ultra5G
- ✅ **Demo flow** — Ward B shortage prevented

The final story every artifact must support:

```
Patient surge → Wheelchair demand spikes → Availability falls → AI forecasts shortage
→ Risk score 91% → Transfer 4 wheelchairs → Task assigned → Task completed
→ Risk score 11% → Shortage prevented
```

## Overview

TrackWise AI is rebuilt lean for AI NXT 2026. Eight phases take it from a locked one-problem story to a live wheelchair ledger, a real prediction engine, a safe recommendation, a closed workforce loop, a digital twin, a validated Ultra5G path, a hardened demo and the final submission package. If a feature does not strengthen the north-star flow above, it is out of scope.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

- [x] **Phase 1: Scope Lock & Live Wheelchair Visibility** - Lock the one-problem story and stand up a live wheelchair ledger across four zones (completed 2026-12-09)
- [x] **Phase 2: AI Prediction Engine** - Real expected demand, risk score and confidence from the backend model (completed 2026-12-09)
- [x] **Phase 3: Recommendation Engine** - Turn risk into a safe, specific transfer with expected impact (completed 2026-12-09)
- [x] **Phase 4: Workforce Action** - Close the loop: task created, assigned, completed, stock reconciled exactly once (completed 2026-12-09)
- [ ] **Phase 5: Digital Twin & Experience** - Five views and a risk-coloured twin from one projection
- [ ] **Phase 6: Real-Time Connectivity & Ultra5G Validation** - Validate the 5G data path, device density and mobile workforce
- [ ] **Phase 7: Demo Hardening** - Ward B and ED scenarios, atomic reset and generated numbers
- [ ] **Phase 8: Submission Package** - Deployed demo, documented API, exports and pitch deliverables

## Phase Details

### Phase 1: Scope Lock & Live Wheelchair Visibility
**Goal**: Lock the one-problem story (wheelchair shortages, Operations Manager as primary user) and stand up a live wheelchair ledger across Ward A, Ward B, Ward C and the Emergency Department.
**Depends on**: Nothing (first phase)
**Requirements**: INV-01, INV-02, INV-03, INV-04, UX-01, UX-02
**Success Criteria** (what must be TRUE):
  1. Scope-lock artifacts exist: problem statement, demo story, final architecture and team roles.
  2. Ward A, Ward B, Ward C and ER each show available, in use and total counts, updating without a reload.
  3. The wheelchair registry shows asset ID, location, status and last-seen time.
  4. The dashboard and inventory view render from the live inventory API.
  5. Changes are pushed over WebSocket and reflected on the dashboard without a page refresh.
**Plans**: 4 plans

Plans:
- [x] 01-01-PLAN.md — Ledger foundation: test harness, wheelchair-only catalogue, five-state contracts, derived per-zone projection
- [x] 01-02-PLAN.md — Live ledger engine: one-record-per-unit seed, asset-level ingest/adjust, simulator, operator controls, WebSocket push
- [x] 01-03-PLAN.md — Dashboard availability board, inventory registry, honest placeholder views, scope-lock artifact
- [x] 01-04-PLAN.md — Verification: ledger/projection reconciliation, realtime proof, developer runbook

### Phase 2: AI Prediction Engine
**Goal**: Generate real AI outputs: expected demand, a 0–100 risk score, confidence and a plain-language explanation.
**Depends on**: Phase 1
**Requirements**: AI-01, AI-02, AI-03, AI-04
**Success Criteria** (what must be TRUE):
  1. A demand forecast per zone is shown, produced by the backend model.
  2. A 0–100 risk score per zone is shown with its contributing factors.
  3. A confidence value accompanies the forecast and risk.
  4. The risk explanation answers "why is the risk 91%?" in plain language.
  5. Golden values come from the model: 8 available with 15 expected demand yields ~91 risk, and 12 available yields ~11; no domain math is re-implemented in the client.
**Plans**: 3 plans

Plans:
- [x] 02-01-PLAN.md — AI contracts and demand history: risk explanation, forecast/risk confidence, event-derived history windows, golden-value tests
- [x] 02-02-PLAN.md — Engine and API wiring: history into the forecast, enriched risk cells and predict contract, artifact-backed model proof
- [x] 02-03-PLAN.md — Frontend risk board from the backend snapshot and removal of the client-side domain engine

Wave structure: Wave 1 → 02-01 · Wave 2 → 02-02 *(blocked on Wave 1)* · Wave 3 → 02-03 *(blocked on Waves 1–2)*

### Phase 3: Recommendation Engine
**Goal**: Turn AI into action: a safe redistribution recommendation with a projected impact.
**Depends on**: Phase 2
**Requirements**: REC-01, REC-02, REC-03, REC-04, UX-03
**Success Criteria** (what must be TRUE):
  1. The recommendation card shows title, donor zone, quantity, confidence and rationale.
  2. Projected impact shows risk before → after for the shortage zone and the donor.
  3. Unsafe plans (donor would become the next shortage) are refused.
  4. The Ward B smoke path runs: reset → surge → recommendation appears with generated numbers.
  5. The Recommendations view renders the plan detail and confidence.
**Plans**: 3 plans

Plans:
- [x] 03-01-PLAN.md — Safe donor planning core: donor projections, risk-aware selection, refusal and unit proof
- [x] 03-02-PLAN.md — Contract, persistence and engine wiring: donor telemetry, Ward B smoke path, refusal and idempotence API tests
- [x] 03-03-PLAN.md — Recommendations view: contract mirror, donor impact card, store-driven page and dashboard top plan

Wave structure: Wave 1 → 03-01 · Wave 2 → 03-02 *(blocked on Wave 1)* · Wave 3 → 03-03 *(blocked on Waves 1–2)*

Cross-cutting constraints:
- Both projections (shortage zone and donor) must survive every layer: planner → API → UI (03-01, 03-02, 03-03)
- Unsafe donor plans are refused at the planner level and proven again at the API level (03-01, 03-02)
- No client-side risk maths: the browser only formats backend numbers (03-03)

### Phase 4: Workforce Action
**Goal**: Close the loop: the recommendation becomes a task that is assigned, accepted and completed, moving stock exactly once.
**Depends on**: Phase 3
**Requirements**: WF-01, WF-02, WF-03, UX-04
**Success Criteria** (what must be TRUE):
  1. Task lifecycle runs created → assigned → accepted → completed with a timestamp on every transition.
  2. Completing a task applies the transfer exactly once; a second complete is a no-op and stock is unchanged.
  3. The Workforce view shows open tasks, task status and assignment state.
  4. Completing the Ward B task reconciles inventory and drops risk.
  5. Every task change is pushed live to connected views.
**Plans**: 2 plans

Plans:
- [x] 04-01-PLAN.md — Workforce loop proof: honest assignment, timestamped lifecycle, exactly-once completion, Ward B arc and WS push
- [x] 04-02-PLAN.md — Workforce view and dispatch: live task board, task card timestamps, dispatch from recommendation, dashboard panel

### Phase 5: Digital Twin & Experience
**Goal**: Show the problem visually: a zone map coloured green / orange / red from the same projection the API serves, with the full five-view experience.
**Depends on**: Phase 4
**Requirements**: UX-05, UX-06, UX-07, DT-01, DT-02
**Success Criteria** (what must be TRUE):
  1. Ward B turns red when its risk crosses the critical threshold.
  2. The twin reads the shared projection, not a second engine, and its numbers match the dashboard.
  3. Risk state updates on the twin without a refresh.
  4. Basic role-oriented views exist for Operations Manager, Inventory Controller and Nurse Supervisor without complex authentication.
  5. Risk is encoded accessibly: label and icon as well as colour.
**Plans**: TBD
**UI hint**: yes

### Phase 6: Real-Time Connectivity & Ultra5G Validation
**Goal**: Validate meaningful 5G: asset event → Ultra5G → platform update → risk recalculation → worker notification, with honest path labelling.
**Depends on**: Phase 5
**Requirements**: NET-01, NET-02, NET-03, NET-04, NET-05
**Success Criteria** (what must be TRUE):
  1. The data path is demonstrated end-to-end: an asset event arrives over the Ultra5G path and the platform updates.
  2. Continuously moving wheelchairs remain visible (mobile asset visibility and connected devices).
  3. State propagates in real time to the dashboard.
  4. Mobile staff receive and act on task notifications.
  5. Device density is demonstrated (RFID readers, scanners, staff devices) and the active path is labelled honestly.
**Plans**: TBD

### Phase 7: Demo Hardening
**Goal**: The demo never fails, and every number in it is generated.
**Depends on**: Phase 6
**Requirements**: UX-08, DEMO-01, DEMO-02, DEMO-03, DEMO-04
**Success Criteria** (what must be TRUE):
  1. Ward B scenario runs end-to-end: 8 wheelchairs → surge → 91% risk → transfer 4 from Ward C → task → 11% risk.
  2. ED surge scenario runs end-to-end and shows risk responding.
  3. One-command reset returns the demo to its initial state.
  4. Every number in the pitch deck, speaker notes and README is generated by the application, not typed.
  5. Presentation-ready views are rehearsed and timed for the live pitch.
**Plans**: TBD

### Phase 8: Submission Package
**Goal**: Everything ready for judges by the 10 December 12:00 noon cut-off.
**Depends on**: Phase 7
**Requirements**: INV-05
**Success Criteria** (what must be TRUE):
  1. The deployed demo (web + API) is reachable with no sign-in barrier.
  2. The pitch deck (8 slides, PDF), README, PRD and SDD are complete.
  3. CodeBuddy and WorkBuddy usage proof and a backup demo video are ready.
  4. The GitHub repository is clean and the submission is checked against the AI NXT checklist.
**Plans**: TBD

## Progress

**Execution Order:**

Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Scope Lock & Live Wheelchair Visibility | 4/4 | Complete    | 2026-12-09 |
| 2. AI Prediction Engine | 3/3 | Complete   | 2026-12-09 |
| 3. Recommendation Engine | 3/3 | Complete    | 2026-12-09 |
| 4. Workforce Action | 2/2 | Complete   | 2026-12-09 |
| 5. Digital Twin & Experience | 0/TBD | Not started | - |
| 6. Real-Time Connectivity & Ultra5G Validation | 0/TBD | Not started | - |
| 7. Demo Hardening | 0/TBD | Not started | - |
| 8. Submission Package | 0/TBD | Not started | - |
