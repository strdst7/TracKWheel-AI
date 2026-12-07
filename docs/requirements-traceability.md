# Requirements → Phase Traceability

**Project:** TrackWise AI · AI NXT 2026 · Real-Time Goods & Inventory Tracking
**Version:** 1.0 · 2026-12-08
**Purpose:** prove that every requirement belongs to a phase, delivers business value and supports the demo.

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

Frozen: problem (wheelchair shortages discovered too late), primary user (Operations Manager), asset type (wheelchairs), AI workflow (forecast → risk → recommendation), 5G story (real-time asset events, device density, mobile workforce), demo flow (Ward B shortage prevented).

North-star flow:

```
Patient surge → Wheelchair demand spikes → Availability falls → AI forecasts shortage
→ Risk 91% → Transfer 4 wheelchairs → Task assigned → Task completed → Risk 11% → Shortage prevented
```

---

## Phase 1 — Scope Lock & Live Wheelchair Visibility

**Goal:** Lock the one-problem story and create a live wheelchair ledger across hospital wards.

| Requirement | Description |
|---|---|
| INV-01 | Wheelchair registry: asset ID, location, status, last seen |
| INV-02 | Availability by ward: Ward A, Ward B, Ward C, ER |
| INV-03 | Live inventory projection: available, in use, total |
| INV-04 | Real-time WebSocket dashboard updates |
| UX-01 | Dashboard: facility health, risk, open tasks, recommendations |
| UX-02 | Inventory view by ward |

**Deliverables:** ✅ Inventory API · ✅ Dashboard counters · ✅ Asset registry · ✅ Live updates

---

## Phase 2 — AI Prediction Engine

**Goal:** Generate meaningful AI outputs.

| Requirement | Description |
|---|---|
| AI-01 | Demand forecast |
| AI-02 | Risk score (0–100) |
| AI-03 | Confidence score |
| AI-04 | Historical demand analysis feeding forecast and explanation |

**Deliverables:** ✅ Forecast engine · ✅ Risk API · ✅ Confidence score · ✅ Risk explanation

> V2 note: calibration (Brier score, reliability curve) is post-hackathon.

---

## Phase 3 — Recommendation Engine

**Goal:** Turn prediction into action.

| Requirement | Description |
|---|---|
| REC-01 | Generate recommendation title |
| REC-02 | Generate transfer quantity |
| REC-03 | Calculate projected impact |
| REC-04 | Generate confidence score |
| UX-03 | Recommendations view |

**Deliverables:** ✅ Recommendation card · ✅ Impact calculation · ✅ Confidence

---

## Phase 4 — Workforce Action

**Goal:** Close the loop.

| Requirement | Description |
|---|---|
| WF-01 | Create task from recommendation |
| WF-02 | Assign task |
| WF-03 | Track lifecycle: created → assigned → accepted → completed |
| UX-04 | Workforce view: open tasks, status, assignment |

**Deliverables:** ✅ Task service · ✅ Task board · ✅ Complete action · ✅ Exactly-once stock transfer

---

## Phase 5 — Digital Twin & Experience

**Goal:** Visualise risk.

| Requirement | Description |
|---|---|
| UX-05 | Digital twin: Ward A, Ward B, Ward C, ER |
| UX-06 | Basic role-oriented views (no complex auth) |
| UX-07 | Accessibility: label + icon, not colour alone |
| DT-01 | Risk visualisation: green healthy, orange at risk, red critical |
| DT-02 | Live updates without refresh |

**Deliverables:** ✅ Digital twin · ✅ Dashboard · ✅ Recommendations page · ✅ Task board

---

## Phase 6 — Real-Time Connectivity & Ultra5G Validation

**Goal:** Validate meaningful 5G.

| Requirement | Description |
|---|---|
| NET-01 | Ultra5G data path: asset event → platform update |
| NET-02 | Connected devices / mobile asset visibility |
| NET-03 | Real-time propagation to the dashboard |
| NET-04 | Workforce mobility: mobile task notifications |
| NET-05 | Device density demonstration |

**AINXT scope:** RFID update → Ultra5G → risk recalculation → task notification.

**V2 scope:** CAMARA · QoD · advanced telemetry · edge tunnel.

**Deliverables:** ✅ Ultra5G architecture · ✅ Live update demo · ✅ Mobile coordination narrative

---

## Phase 7 — Demo Hardening

**Goal:** Make every number real.

| Requirement | Description |
|---|---|
| UX-08 | Presentation-ready views |
| DEMO-01 | Ward B scenario: 8 → 91% → recommendation → task → 11% |
| DEMO-02 | ED surge scenario |
| DEMO-03 | Reset scenario |
| DEMO-04 | Generated metrics, no hardcoded slide values |

**Deliverables:** ✅ Demo script · ✅ Seed data · ✅ Generated risk · ✅ Surge scenarios

---

## Phase 8 — Submission Package

**Goal:** Prepare the judging package.

| Requirement | Description |
|---|---|
| INV-05 | Delivery readiness: deployed demo, README, PRD, SDD, pitch deck, demo video, tool proofs, GitHub repo |

**Deliverables:** ✅ README · ✅ PRD · ✅ SDD · ✅ Pitch deck · ✅ Demo video · ✅ CodeBuddy proof · ✅ WorkBuddy proof · ✅ GitHub repo

---

## V2 Backlog (post-AI NXT)

| Area | Items |
|---|---|
| Advanced 5G | CAMARA APIs, QoD, network telemetry, edge gateway |
| Enterprise platform | Multi-facility, multi-tenant, cross-hospital |
| MLOps | Drift detection, model registry, automated retraining, calibration reporting |
| Additional assets | Emergency carts, PPE, portable equipment |
| Advanced operations | Offline mode, CSV export, OpenAPI portal, advanced analytics, PDF/executive/sustainability dashboards |
| Platform | Audit trail, par-level alerts, EHR/ERP integration, RTLS tags, native app, SSO |

## Coverage

| Area | Covered |
|---|---|
| Inventory | ✅ |
| Forecasting | ✅ |
| AI | ✅ |
| Recommendations | ✅ |
| Workforce | ✅ |
| 5G | ✅ |
| Digital Twin | ✅ |
| Demo | ✅ |
| Submission | ✅ |

**AI NXT MVP coverage: 100% of judging-critical requirements.**
