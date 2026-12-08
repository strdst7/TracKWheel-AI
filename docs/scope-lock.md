# TrackWise AI — Scope Lock

**Locked:** 2026-12-08 · **Milestone:** v1.0 · **Owner:** Nur Amirah Mohd Kamil

This document freezes what TrackWise AI is for AI NXT 2026. Anything not listed here is out of scope until the north-star flow is complete.

## The one problem

Preventing hospital wheelchair shortages before they affect operations. (Not a general inventory product, not a chatbot.)

## Users

- **Primary:** Operations Manager
- **Secondary:** Inventory Controller, Nurse Supervisor

## Product lock (v1)

Wheelchairs only · four zones (Ward A, Ward B, Ward C, Emergency Department) · AI workflow forecast → risk → recommendation → workforce task · Ultra5G real-time asset events · demo flow "Ward B shortage prevented".

The frozen items from the roadmap's Scope Freeze section:

- ✅ **Problem** — wheelchair shortages discovered too late
- ✅ **User** — Operations Manager (primary), Inventory Controller, Nurse Supervisor
- ✅ **Asset type** — wheelchairs only
- ✅ **AI workflow** — forecast → risk → recommendation
- ✅ **5G story** — real-time asset events, device density, mobile workforce over Ultra5G
- ✅ **Demo flow** — Ward B shortage prevented

## North-star demo story

```
Patient surge → Wheelchair demand spikes → Availability falls → AI forecasts shortage
→ Risk score 91% → Transfer 4 wheelchairs → Task assigned → Task completed
→ Risk score 11% → Shortage prevented
```

Every artifact, view and demo step must strengthen this flow.

## Architecture in one screen

```
Frontend (Next.js 15 control room) → FastAPI (OpsEngine mutation loop, store port, WS hub)
→ PostgreSQL with in-memory fallback → AI package (trackwise_ai) → Ultra5G-connected asset events
```

- **Frontend (Next.js 15 control room)** — renders the five views from one pushed state snapshot; no local patching in live mode.
- **FastAPI (`OpsEngine` mutation loop, store port, WS hub)** — the single orchestration point: ingest → recompute → plan → persist → broadcast.
- **PostgreSQL with in-memory fallback** — persistence behind one `Store` port so the demo survives without Docker.
- **AI package (`trackwise_ai`)** — pure domain logic: demand forecast, calibrated risk, redistribution planning.
- **Ultra5G-connected asset events** — RFID/QR reads and simulator ticks entering through one transport-agnostic pipeline.

## Team composition

- **Nur Amirah Mohd Kamil** — Product Lead, Solution Architect, AI Lead, Pitch Lead, Project Manager. Owns problem definition, solution architecture, AI strategy, Ultra5G narrative, README, PRD, pitch deck, demo story, judge Q&A. Decision authority: product, architecture, priority, scope.
- **Nik Harith Sharifuddin Bin Mohd Suhaimi** — Engineering Lead, Backend Lead, Integration Lead. Owns FastAPI, database, API design, recommendation engine, task service, deployment. Primary goal: make the demo work.
- **Chia Wen-Howe** — UX/UI Lead, Visual Design Lead. Owns dashboard design, digital twin, design system, pitch visuals, screenshots, hero image. Primary goal: make the product look real.
- **Oscar Kong Jian Fung** — QA Lead, Business Validation Lead. Owns testing, challenge alignment, assumptions, impact metrics, mentor feedback, demo validation. Primary goal: make sure the team solves the challenge.

## Operating model

```
Nur Amirah (product direction) → Nik Harith (technical execution)
→ Chia Wen-Howe (UX / visual experience) → Oscar Kong (QA / validation)
```

## Ownership matrix

| Area | Owner |
|------|-------|
| Problem definition | Nur Amirah |
| Solution architecture | Nur Amirah |
| AI narrative | Nur Amirah |
| Ultra5G narrative | Nur Amirah |
| Backend development | Nik Harith |
| Database | Nik Harith |
| API design | Nik Harith |
| Dashboard design | Chia Wen-Howe |
| Digital twin | Chia Wen-Howe |
| Presentation visuals | Chia Wen-Howe |
| Testing | Oscar Kong |
| Business metrics | Oscar Kong |
| Sustainability | Oscar Kong |
| Pitch | Nur Amirah |
| Q&A lead | Nur Amirah |
| Demo | All |

## Scope rules

- Anything that does not strengthen the north-star flow is out of scope.
- No patient data; synthetic hospital telemetry only.
- Every claim in the pitch must be demonstrable in the working prototype.

## Source of truth

This file is the source of truth for Phase 1 scope. When a planning document conflicts with it, this file wins until the Operations Manager and Product Lead deliberately re-lock it.
