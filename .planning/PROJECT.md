# TrackWise AI

## What This Is

TrackWise AI is an AI-powered hospital resource shortage prevention platform. It combines real-time asset tracking over Ultra5G with demand forecasting and calibrated risk scoring to recommend the exact redistribution of equipment, then coordinates the workforce task that carries it out. v1 of the rebuild focuses on wheelchairs across four hospital zones, with a live digital twin and a pitch-ready demo.

## Core Value

Predict shortages before they happen and coordinate the action that prevents them, so no patient waits while staff search for equipment the hospital already owns.

## Requirements

### Validated

<!-- Shipped and confirmed valuable in the pre-rebuild prototype (see .planning/codebase/). -->

- ✓ Live inventory state across four zones, pushed over WebSocket
- ✓ Calibrated shortage risk scoring per category × zone
- ✓ Transfer recommendations with donor, quantity and confidence
- ✓ Task lifecycle: created → assigned → accepted → completed
- ✓ 5G / LTE / Wi-Fi telemetry profiles with latency and reliability
- ✓ Digital twin with zone-level risk colours
- ✓ Offline fallback so the demo survives a dead API
- ✓ Wheelchair-only domain model across Ward A, Ward B, Ward C and the Emergency Department — Validated in Phase 1
- ✓ Live wheelchair ledger: one record per unit, per-zone counts derived (available / in use / in transit / cleaning / maintenance) and reconciled on every mutation — Validated in Phase 1
- ✓ Availability dashboard and per-unit inventory registry (58 units, zone/state filters) fed by the live API and WebSocket push — Validated in Phase 1
- ✓ Scope-lock artifact documenting the problem, users, demo story, architecture and team roles (`docs/scope-lock.md`) — Validated in Phase 1

### Active

<!-- Milestone 1 of the rebuild. -->

- [ ] Choose the stack for the rebuild (fresh start; research proposes options)
- [ ] Wheelchair-only domain model across Ward A, Ward B, Ward C and the Emergency Department
- [ ] Real Ultra5G integration for live asset updates and mobile task actions
- [ ] Demand forecast + calibrated risk engine with measured metrics
- [ ] Redistribution planner: smallest safe transfer, named donor, confidence
- [ ] Dashboard, Inventory, Recommendations, Workforce and Digital Twin rebuilt around the pitch story
- [ ] Ward B demo scenario: 8 available → surge → 91% risk → move 4 → 11% risk
- [ ] Pitch deck and speaker notes matching the 8-slide outline in `.planning/BRIEF.md`
- [ ] Automated tests for the core workflow and AI outputs
- [ ] Deployed demo (web + API) and a complete submission package

### Out of Scope

- Non-wheelchair categories in v1 (emergency carts, PPE, portable equipment, infusion pumps, oxygen) — the pitch frames these as "tomorrow"; v1 is wheelchairs only
- ERP / HIS integration
- Multi-tenancy
- Agentic AI and chatbot / copilot experiences
- Advanced MLOps
- Multi-facility coordination and cross-hospital transfers
- Warehouse / retail inventory modes

## Context

- Hackathon: AI NXT 2026, 7–10 Dec 2026 (Malaysia time). Virtual briefing 7 Dec, build days 8–9 Dec, in-person finale at U Mobile EIP Hub 10 Dec. Submission cut-off 10 Dec 2026, 12:00 noon. Pitch format: 5 minutes + 3 minutes Q&A.
- Judging rubric: Problem fit and user understanding 20%, Meaningful AI 15%, Purposeful 5G 15%, Working prototype/usability/demo 35%, Practical benefit and sustainability 10%, Presentation 5%.
- Challenge: 03 / Goods & Movable Assets — Real-Time Goods and Inventory Tracking.
- Submission package: pitch deck (8–10 slides, PDF preferred), AI tool usage proof (Tencent CodeBuddy and/or WorkBuddy), and a demo link with no sign-in barriers.
- Both AI and 5G must be meaningfully used; simulations must be labelled.
- Users: Nurse Supervisor, Inventory Controller, Operations Manager.
- Official event facts captured in `.planning/EVENT.md`.
- The existing prototype lives in this repo and will be replaced after a baseline commit; its codebase map is in `.planning/codebase/`.
- Pitch outline (8 slides): The Moment It Matters; Problem & Users; Our Solution; Meaningful AI; Why Ultra5G; Live Demo; Practical Benefit & Sustainability; Scale & Next Step. Full outline saved in `.planning/BRIEF.md`.
- The prototype may use simulated operational data to demonstrate decision-making, but the rebuild targets real 5G integration.

## Constraints

- **Event**: AI NXT 2026 hackathon deadline and pitch format (5 min + 3 min Q&A) — shapes scope.
- **Submission**: Deck (8–10 slides) + AI tool usage proof (CodeBuddy/WorkBuddy) + demo link by 10 Dec 2026, 12:00 noon.
- **Network**: Ultra5G is the connectivity story; the rebuild must integrate a real 5G / MEC path, not just label a simulated profile.
- **Data**: No real patient data; hospital telemetry is simulated or synthetic.
- **Location**: Rebuild happens in `/Users/vstrdvst/trackwise-ai`; the existing implementation is replaced.
- **Verification**: Every v1 claim in the pitch must be demonstrable in the working prototype.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Rebuild from the pitch instead of polishing the prototype | User chose a clean-slate product shaped by the pitch narrative | — Pending |
| Fresh stack | User chose "Start fresh" | — Pending |
| Wheelchairs-only v1 | The pitch demos wheelchairs; other categories are explicitly "tomorrow" | — Pending |
| Replace the existing implementation | User chose delete-and-replace; a git baseline preserves history | — Pending |
| Real 5G integration | User chose it over simulated profiles | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-08 after initialization*
