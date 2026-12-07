# Feature Research

**Domain:** Hospital resource shortage prevention (equipment logistics + workforce coordination)
**Researched:** 2026-12-08
**Confidence:** HIGH for category-level features (multiple vendor and industry sources agree); MEDIUM for AI-specific capabilities (fewer public implementations, mostly vendor claims)

## Domain Context

Three product categories overlap in this space, and TrackWise AI sits at their intersection:

1. **RTLS asset tracking** (CenTrak, Sonitor, Securitas, Kontakt.io, Midmark) — answers *"where is my equipment right now?"*
2. **Capacity command centers / patient flow** (TeleTracking, Epic, LeanTaaS iQueue, BedWatch) — answers *"where is my bed/patient capacity right now and next?"*
3. **Porter / transport dispatch** (Dexgo, Celestial Porter, Sterlocare) — answers *"who moves it and did they do it?"*

None of them close the loop that the pitch claims: **demand changes → AI detects risk → recommendation → task assigned → shortage prevented**. That gap defines the differentiator set below.

The v1 scope is wheelchairs across Ward A, Ward B, Ward C and the Emergency Department, with users Nurse Supervisor, Inventory Controller and Operations Manager (plus porters who execute tasks).

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Live zone inventory | Every RTLS/capacity product leads with real-time visibility; without it there is no product | MEDIUM | Wheelchair counts per zone with statuses (available / in use / in transit / maintenance). Push over WebSocket, not polling. |
| Asset registry & status lifecycle | Any tracked item needs identity plus a validated state machine | MEDIUM | Asset ID, category, home zone, current zone, status, last seen. Server-side transition rules; invalid transitions rejected. |
| Availability dashboard with risk indicators | Ops users need one-glance status; all capacity tools ship dashboards | LOW | Zone cards with counts and a risk colour, drill-down to asset list. |
| Threshold / par-level alerts | "Units run short when equipment drifts" — par-level alerting is standard in RTLS (Kontakt.io, CenTrak) | LOW-MEDIUM | Configurable target and critical thresholds per zone; in-app alert feed. |
| Find / search equipment | The core RTLS value proposition: locate the nearest available asset | LOW | Filter by zone/status; surface nearest donor zone. |
| Task lifecycle for staff | Porter dispatch products all have request → assign → accept → complete, with auto-reassign on reject | MEDIUM | `created → assigned → accepted → completed` (+ rejected/reassigned). Timestamps on every transition. |
| Mobile-friendly task actions | Porters and staff are constantly moving — the pitch's own 5G argument | MEDIUM | Responsive web task view: one-tap accept / decline / complete. No native app required. |
| Role-based views | Three named personas with different jobs (Nurse Supervisor, Inventory Controller, Operations Manager) plus porter | MEDIUM | Auth + role permissions. Each persona lands on a view shaped for their decisions. |
| Audit trail / activity log | Hospitals require accountability for who moved what, when; compliance is non-negotiable | MEDIUM | Append-only event log covering asset movements, task transitions, and overrides. |
| Utilization & movement history | Standard in asset-tracking suites: usage analytics, idle time, per-department trends | MEDIUM | Dwell time per zone, transfer counts, availability over time. Feeds forecasting. |
| Asset readiness states | Equipment must be clean and functional before reuse; counting dirty wheelchairs as "available" is a lie | MEDIUM | Clean / dirty / maintenance. Only ready assets count toward availability. |
| Data export / API access | Ops teams expect CSV reports and integration-ready endpoints | LOW | CSV export of inventory, tasks, events; documented JSON API. |
| Demo resilience (offline fallback) | Pitch-critical: the live demo must survive a dead API or venue network | LOW | Cached last-known snapshot + seeded state, with a visible "offline / cached" banner. Not a product feature, a deliverable feature. |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valuable. These map directly to the "prevention vs visibility" claim.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Demand forecast per zone | The pitch's core promise: "tells hospitals what they're about to run out of," not what they have | HIGH | Expected demand over a horizon from movement history + simulated activity + surge signals. Show the forecast curve, not just a number. |
| Calibrated shortage risk score | Probability of shortage per category × zone, with honest calibration — the "Meaningful AI" evidence | HIGH | Output 0–100% with contributing factors. Must be calibrated on backtested data and show a reliability curve or Brier score. Most competitors show only counts or generic "low stock" flags. |
| Redistribution recommendation | Actionable decision output: donor zone, quantity, confidence, rationale | HIGH | This is the product's answer to "so what?" A risk alert without a safe action is just noise. |
| Smallest-safe-transfer optimization | Hospitals fear robbing Peter to pay Paul; the donor must stay above its own safety threshold | HIGH | Constraint: donor risk after transfer ≤ acceptable threshold. Minimize units moved. Prefer nearest/lowest-risk donor. |
| Projected outcome preview | "Move 4 → risk drops 91% → 11%" is the pitch's money shot and a trust mechanism | MEDIUM-HIGH | Recompute risk against simulated post-transfer inventory before the user commits. |
| Closed-loop prevention workflow | Most tools stop at a dashboard or a ticket; closing the loop (recommendation → task → completion → inventory update → risk recompute → outcome recorded) is the unique claim | MEDIUM-HIGH | Task completion must mutate inventory and trigger recalculation, and the prevented-shortage outcome must be recorded for the impact view. |
| Live digital twin | Validated in the prototype and explicitly on pitch slide 3; the digital-twin category is growing for hospital operations | MEDIUM-HIGH | Zone map with risk colours and asset flow, updating on every event. Operational twin (aggregate resources), not a patient twin. |
| Surge scenario simulator | Lets the demo (and ops) stress-test: inject a patient surge and watch risk respond; also the Ward B script | MEDIUM | Scenario inject + reset. Ward B sequence: 8 available → surge → 91% risk → move 4 from Ward C → 11% risk. |
| Explainable recommendation detail | Nurses and supervisors will not act on a black box; trust is the adoption bottleneck | MEDIUM | Panel showing expected demand, available, donor stock, confidence, and the top contributing factors. |
| Network-aware telemetry (5G/MEC) | 15% of the judging rubric; mobility is the 5G story, not a dashboard on Wi-Fi | HIGH | Live asset updates over a real 5G/MEC path, plus a visible feed health panel (latency, reliability, fallback state). Degrades to cached mode gracefully. |
| Impact / ROI dashboard | Pitch slide 7 needs before/after: search time 15→5 min, utilization 60→80%, shortages prevented | MEDIUM | Baseline vs current, computed from task and movement data where possible; clearly label assumptions where simulated. |
| Measured AI metrics | "Meaningful AI" is judged; most demos hide accuracy, showing it is a differentiator | MEDIUM | Backtest MAPE, calibration curve / Brier score, decision precision. Expose in-app or in the submission docs. |
| Recommendation override with reason | Human-in-the-loop trust and change management; logged declines improve the model story | LOW-MEDIUM | Decline with reason codes; logged to audit trail; counted in metrics. |
| Category-agnostic architecture | Scale story on slide 8: wheelchairs today → emergency carts, PPE, portable equipment tomorrow | MEDIUM | Category config rather than hard-coded wheelchair logic; same risk/recommendation pipeline per category. |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems. PROJECT.md already rules several of these out of scope; they are listed here with the reasoning so they don't creep back in.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Chatbot / copilot interface | Everyone expects conversational AI | The pitch explicitly says "Not a chatbot. Not a summary generator." It adds surface area without decision value and dilutes the "AI that actually does something" story | Structured recommendation cards with plain-language explanations |
| Autonomous redistribution without human approval | Sounds efficient and futuristic | Moving equipment without staff confirmation breaks accountability; hospital staff must own the physical action and its consequences | Human-in-the-loop: AI recommends, staff accept and execute, system verifies outcome |
| Deep EHR / HIS / ERP integration | Judges and users ask "does it integrate with Epic?" | Requires hospital system access, HL7/FHIR work and weeks of scope; impossible to demonstrate at a hackathon | Clean API boundary plus CSV import/export; present integration as roadmap |
| Multi-tenancy / multi-facility management | Scale story temptation | Adds tenant isolation, auth complexity and configuration with zero demo value | Single facility, clean seams (facility ID) for a future version |
| Patient-level tracking / patient data | Feels "more real" | Privacy burden (HIPAA) with no benefit for preventing equipment shortages | Aggregate demand signals only; simulated patient activity |
| MLOps platform / model training UI | "Real AI" instinct | Not judgeable in a 5-minute pitch and consumes build time | Offline training scripts, versioned model artifact, measured metrics documented |
| Sub-second "real-time everything" | Real-time sounds better | Update storms and complexity for no decision benefit; humans act on seconds-to-minutes, not milliseconds | Event-driven updates with coalescing; push only changed aggregates |
| Native mobile apps | Porters "need an app" | App-store signing, review cycles and two codebases for a 5-minute demo | Responsive web with a focused mobile task view |
| Physical RTLS tag hardware integration | "How do you actually know where the wheelchairs are?" | Tag procurement, battery management and gateway installation are impossible at the event | Simulated movement feed over the real 5G path; ingestion API designed so tags can plug in later |
| Staff surveillance / individual performance leaderboards | Ops managers want accountability | Undermines adoption; nurses and porters resist being tracked; ethical and trust risk | Track tasks and assets, not people; report aggregate, zone-level metrics |
| Custom report builder / admin configuration framework | Power users ask for flexibility | Classic scope creep; nobody uses it in the demo | A fixed set of high-value views; export everything to CSV |

---

## Feature Dependencies

```
Live zone inventory
    ├──requires──> Asset registry & status lifecycle
    └──requires──> Telemetry ingest (5G feed or simulator)

Demand forecast
    └──requires──> Movement / demand history

Shortage risk score
    ├──requires──> Live zone inventory
    ├──requires──> Demand forecast
    └──requires──> Calibration data (backtest set)

Redistribution recommendation
    ├──requires──> Shortage risk score
    └──requires──> Donor availability (live inventory)

Projected outcome preview
    ├──requires──> Redistribution recommendation
    └──requires──> Risk score (recompute on simulated state)

Task lifecycle
    ├──requires──> Recommendation (task source)
    └──requires──> Roles / auth

Closed-loop prevention
    ├──requires──> Task lifecycle
    ├──requires──> Inventory mutation on completion
    └──requires──> Risk recompute

Digital twin
    ├──requires──> Live zone inventory
    └──requires──> Risk scores

Impact dashboard
    ├──requires──> Task outcomes (prevented shortages)
    └──requires──> Baseline snapshot

5G telemetry panel
    └──requires──> Real 5G/MEC path + event ingest API

Surge simulator ──enhances──> Digital twin, Risk score, Demo script

Offline fallback ──conflicts──> Live 5G telemetry (fallback mode is the degraded state of the same feature)
```

### Dependency Notes

- **Risk score requires demand forecast:** risk is a function of expected demand versus available supply over a horizon; without a forecast it degenerates to a threshold alert.
- **Recommendation requires risk score and donor availability:** the planner can only choose a donor if it knows the donor's current stock and its own risk.
- **Closed loop requires task lifecycle and inventory mutation:** the differentiator is that completing a task changes the world (inventory) and the model (risk), not just a ticket status.
- **Digital twin requires live inventory and risk:** it is a visualization layer over the same state, not a separate data source.
- **Impact dashboard requires task outcomes and a baseline:** before/after comparisons are only credible with a captured baseline.
- **Surge simulator enhances several features:** it is both a demo control and an operational what-if capability.
- **Offline fallback conflicts with live 5G telemetry:** they are the same feature in two states; the UI must clearly signal which state is active so the demo never lies.

---

## MVP Definition

### Launch With (v1)

Minimum viable product — what's needed to validate the concept and win the pitch.

- [ ] Live inventory across four zones (Ward A, Ward B, Ward C, ED) with statuses and readiness states
- [ ] Asset registry with validated status lifecycle
- [ ] Calibrated shortage risk score per category × zone with visible factors
- [ ] Demand forecast feeding the risk score (curve visible, not just a number)
- [ ] Redistribution recommendation: donor, quantity, confidence, rationale
- [ ] Projected outcome preview (risk before → after)
- [ ] Ward B demo scenario with reset (8 available → surge → 91% → move 4 → 11%)
- [ ] Task lifecycle with mobile task view (accept / decline / complete)
- [ ] Closed loop: task completion mutates inventory and recomputes risk
- [ ] Five core views: Dashboard, Inventory, Recommendations, Workforce, Digital Twin
- [ ] Real 5G telemetry path with feed health panel and graceful fallback
- [ ] Role-based views for the three personas (+ porter task view)
- [ ] Alert feed and audit trail
- [ ] Impact metrics backing every number claimed in the pitch

### Add After Validation (v1.x)

Features to add once core is working.

- [ ] Recommendation override with reason codes
- [ ] Measured AI metrics panel (calibration curve, Brier score, backtest MAPE)
- [ ] What-if simulator beyond the scripted surge (move N units, close a zone)
- [ ] Utilization history reports and export
- [ ] Multi-category configuration (second equipment category end-to-end)
- [ ] SLA countdown and escalation on tasks

### Future Consideration (v2+)

Features to defer until product-market fit is established.

- [ ] EHR / ERP / CMMS integration (HL7 / FHIR)
- [ ] Physical RTLS tag ingestion (BLE/UWB gateways)
- [ ] Multi-facility coordination and cross-hospital transfers
- [ ] Model retraining pipeline and drift monitoring
- [ ] Native mobile app for porters
- [ ] SSO / enterprise identity

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Live zone inventory | HIGH | MEDIUM | P1 |
| Asset registry & status lifecycle | HIGH | MEDIUM | P1 |
| Risk score + factors | HIGH | HIGH | P1 |
| Demand forecast | HIGH | HIGH | P1 |
| Redistribution recommendation | HIGH | HIGH | P1 |
| Task lifecycle + mobile view | HIGH | MEDIUM | P1 |
| Ward B demo scenario | HIGH | LOW | P1 |
| Digital twin | HIGH | MEDIUM | P1 |
| 5G telemetry path + health panel | HIGH | HIGH | P1 |
| Offline fallback | HIGH (demo) | LOW | P1 |
| Impact dashboard | MEDIUM | MEDIUM | P2 |
| Surge simulator (general) | MEDIUM | MEDIUM | P2 |
| Measured AI metrics panel | MEDIUM | MEDIUM | P2 |
| Override with reason | MEDIUM | LOW | P2 |
| Utilization history | MEDIUM | MEDIUM | P2 |
| Category-agnostic config | MEDIUM | MEDIUM | P2 |
| SLA escalation | MEDIUM | LOW | P3 |
| Native mobile app | LOW | HIGH | P3 |
| EHR integration | LOW (for v1) | HIGH | P3 |

**Priority key:** P1 = must have for launch, P2 = should have, P3 = nice to have / future.

---

## Competitor Feature Analysis

| Capability | RTLS platforms (CenTrak, Sonitor, Securitas, Kontakt.io) | Capacity command centers (TeleTracking, Epic, LeanTaaS, BedWatch) | Porter dispatch (Dexgo, Celestial Porter) | TrackWise AI Approach |
|------------|----------------------------------------------------------|-------------------------------------------------------------------|-------------------------------------------|-----------------------|
| Primary question answered | Where is the asset now? | Where is the bed/patient capacity now and next? | Who moves it, and did they? | What are we about to run out of, and what should we do? |
| Real-time visibility | Strong (tag-based location) | Strong (bed/patient status) | Weak (task status only) | Zone-level inventory over live 5G telemetry |
| Prediction | Mostly basic (utilization analytics; some AI add-ons) | Yes for beds/OR/patient volumes | None | Calibrated shortage risk from demand forecast |
| Action generation | None — staff go search | Bed assignment, transfer coordination | Dispatch existing requests | Redistribution recommendation with donor, quantity, confidence |
| Closed loop | No | Partial (bed turnover) | Task only | Yes: risk → recommendation → task → inventory change → risk recompute |
| Workforce coordination | No | Partial | Strong (accept/reject/reassign) | Task lifecycle tied to a specific AI recommendation |
| Connectivity story | BLE/Wi-Fi/IR/UWB sensor networks | Hospital network | Mobile app | Real 5G/MEC path with visible latency/reliability |
| Scope | Broad asset mix | Beds, patients | People/patients | Wheelchairs v1, category-agnostic architecture |

**Takeaway:** The RTLS players own "where", the command centers own "capacity", the porter tools own "who". Nobody ties prediction to a safe redistribution decision and then to the task that executes it. That closed loop is the product.

---

## Sources

- Kontakt.io, *10 Features Your Hospital Asset Tracking System Should Have* (2024) — https://kontakt.io/blog/best-features-in-a-hospital-asset-tracking-system/ (HIGH confidence, vendor doc)
- Kontakt.io, *Best Hospital Asset Tracking Software: US Hospitals Compare RTLS Vendors* (2026) — https://kontakt.io/blog/what-are-the-best-healthcare-asset-tracking-system-solutions/ (vendor comparison; MEDIUM confidence on competitor claims)
- Gartner Peer Insights, *Patient Throughput and Capacity Management System* market definition and mandatory features — https://www.gartner.com/reviews/market/patient-throughput-and-capacity-management-system (HIGH confidence on category feature expectations)
- CenTrak, *Most Common RTLS Use Cases in Healthcare* — https://centrak.com/resources/blog/what-are-the-most-common-use-cases-for-rtls-in-healthcare (MEDIUM, vendor)
- NHS Networks & Connectivity Centre of Excellence, *Implementing RTLS for asset tracking and capacity management* (Princess Alexandra Hospital case study) — https://digital.nhs.uk/services/networks-and-connectivity-centre-of-excellence/innovation-and-strategy/wireless-trialist-case-studies/princess-alexandra-hospital-nhs-trust (HIGH confidence, public-sector case study; wheelchair search time 5–240 min before tagging)
- Silent Infotech, *Hospital Digital Twins for Operations: A Practical Guide for Health Systems* (2026) — https://silentinfotech.com/blog/technology-solution-14/hospital-digital-twin-774 (MEDIUM; equipment twins as the recommended starting point, metrics guidance)
- LeanTaaS, *iQueue for Inpatient Flow* — https://leantaas.com/products/inpatient-flow/ (MEDIUM, vendor)
- Dexgo, *Porter Management System* and *Patient Transport Software* — https://www.dexgo.co/hospital-porter-management-system (MEDIUM, vendor; task assignment by proximity and history)
- Celestial Code, *Porter* — https://celestialcode.io/porter (MEDIUM, vendor; one-tap dispatch, auto-reassign rejected jobs)
- MDPI, *Triple A: Analytics, AI and Algorithms Improving Inventory Management in Healthcare* (2026) — https://www.mdpi.com/2305-6290/10/5/103 (HIGH for the forecasting/stockout benefit claim)
- PSNet / AHRQ, *Some Patients Can't Wait: Improving Timeliness of Emergency Department Care* — https://psnet.ahrq.gov/web-mm/some-patients-cant-wait-improving-timeliness-emergency-department-care (HIGH for the problem framing)
- CIDRAP / JAMA, *Emergency room patients often wait 4 hours or more for a hospital bed* — https://www.cidrap.umn.edu/public-health/emergency-room-patients-often-wait-4-hours-or-more-hospital-bed-some-more-day (HIGH for the problem framing)

---

*Feature research for: hospital resource shortage prevention*
*Researched: 2026-12-08*
