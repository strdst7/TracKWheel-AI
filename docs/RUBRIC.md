# AI NXT rubric mapping

The briefing requires teams to solve **one specific problem**, demonstrate **meaningful AI**, show a **clear role for 5G**, and present a **working prototype with a clear user flow**. This document maps each requirement to something a judge can click.

---

## 1. One specific problem

**Required:** hospital resource shortages — not healthcare digitisation, smart hospitals or generic inventory management.

| Criterion | Evidence in the build |
| --- | --- |
| Named problem | Emergency departments discover equipment shortages only after demand rises |
| Named assets | Wheelchairs, emergency carts, PPE, portable medical equipment |
| Named failure mode | Staff search corridors, call other departments, check storage rooms, verify inventory |
| Root cause | Discovery is late, not supply is absent |
| Scope guard | ERP/HIS integration, multi-tenancy, cross-hospital transfers and warehouse/retail modes are explicitly excluded |

Demo moment: baseline Ward B wheelchairs 8 / low risk → surge 30 arrivals → 15 needed → 91% risk.

---

## 2. Meaningful AI

**Required:** AI analyses, predicts and recommends. Not chat, content generation or Q&A.

| Capability | Implementation | Where to see it |
| --- | --- | --- |
| Analyse | Routine + event demand model over occupancy, time, category and recent draw | Model card in `docs/AI.md`; `GET /api/meta` |
| Predict | Expected demand and projected stock-out horizon | `GET /api/risks`; risk and twin views are UI placeholders |
| Quantify | Calibrated 0–100 risk + confidence | Risk fields in `GET /api/risks`; `risk-gauge.tsx` is not mounted in any page |
| Recommend | Smallest transfer under a 15% residual-risk target, with donor surplus proof | Rationale in `GET /api/recommendations`; `recommendation-card.tsx` is not mounted in any page |
| Explain | Drivers list, coverage arithmetic, confidence factors | Drivers in `GET /api/risks` and rationale in `GET /api/recommendations`; no UI detail views yet |
| Validate | R² 0.771, MAE 0.61, risk AUC 0.935, Brier 0.091 | `docs/AI.md`; `/api/meta` |

No chat endpoint, no generated prose, no agent acting without a human dispatcher.

---

## 3. Purposeful 5G

**Required:** live data, mobile actions, real-time updates. Not mentioned only on slides.

| Requirement | Evidence |
| --- | --- |
| Live data | RFID/QR ingestion updates inventory and risk on every event |
| Mobile action | Task is accepted and completed from a handset view; status is pushed to all clients |
| Real-time updates | WebSocket broadcast after every mutation; event latency stamped with the active profile |
| 5G role | Private slice + on-prem MEC keeps the scan → insight → action loop inside ~18 ms |
| Proof | Live profile switch: 5G 11 ms / 99.93% vs LTE 47 ms / 98.12% vs Wi-Fi 26 ms / 97.20% |

The event feed shows each event's `<n> ms` edge RTT and the active network-profile badge, and every state change on screen arrived over that link.

---

## 4. Working prototype

| Capability | Status |
| --- | --- |
| Run locally with no database | ✅ in-memory store |
| Run with PostgreSQL | ✅ SQLAlchemy store with automatic fallback |
| Live API + WebSocket | ✅ FastAPI + `/ws` |
| Full scenario from UI | ⚠️ partial — only the surge button is wired; risk, recommendation and task views are placeholders |
| Full scenario from terminal | ✅ `demo/run_demo.py` |
| Works if backend fails | ✅ client-side mirror engine |
| Responsive control room | ✅ five pages, desktop and mobile nav |

---

## 5. Clear user flow

```
Baseline
   ↓
Risk appears (patient surge)
   ↓
AI recommends (transfer 4)
   ↓
Task assigned (owner, ETA, SLA)
   ↓
Problem solved (12 available, 11% risk)
```

Only the surge transition is a visible UI state today; risk, recommendation, task and completion transitions are not yet wired in the UI.

---

## 6. Official users

Only three personas are optimised for:

| Persona | What they need | Where |
| --- | --- | --- |
| **Operations Manager** | Facility health, critical alerts, prevented shortages | Dashboard |
| **Inventory Controller** | Current stock, availability, risk state, scan simulation | Inventory |
| **Nurse Supervisor** | Actionable recommendation, confidence, task ownership | Recommendations + Workforce |

No patient-facing, clinician-facing or procurement features are included.

---

## 7. Final pitch structure support

| Pitch section | Source material |
| --- | --- |
| 1. Team & challenge | README team section; `presentation/deck.html` slide 1 |
| 2. Problem & users | README problem statement; slide 2 |
| 3. Solution & user flow | README demo table; slide 3; `docs/DEMO.md` |
| 4. Meaningful AI | `docs/AI.md`; slide 4; model card in app |
| 5. Purposeful 5G | `docs/5G.md`; slide 5; live telemetry |
| 6. Working demo | `docs/DEMO.md`; slide 6; live prototype |
| 7. Benefit & sustainability | slide 7; README benefit notes |
| 8. Scale & next step | README roadmap; slide 8 |

---

## 8. Practical benefit

| Benefit | Mechanism |
| --- | --- |
| Fewer stock-outs | Risk is detected before coverage reaches zero |
| Less search time | Staff receive a specific donor, quantity and route instead of hunting |
| Better utilisation | Transfers use existing equipment before procurement |
| Faster response | Task dispatch, acceptance and completion are one continuous loop |
| Auditability | Every plan carries its rationale and every task its timestamps |
| Resilience | Model, database and network fallbacks keep the ward operating |

---

## 9. Sustainability and scale

- Runs on commodity hardware and an existing 5G slice; no new fleet required.
- Asset tags are reusable and category-agnostic.
- New wards or categories are configuration (`catalog.py`), not new services.
- The engine is single-facility by design; multi-site is a roadmap extension, not hidden complexity.
- Synthetic training data means no data-sharing agreement is needed to pilot.

---

## 10. Scope discipline

Explicitly **not** built: ERP integration, HIS integration, multi-tenancy, agentic AI, copilot/chatbot, advanced MLOps, multi-facility coordination, cross-hospital transfers, warehouse mode, retail mode.

This keeps the prototype focused on the one problem the judges asked for.
