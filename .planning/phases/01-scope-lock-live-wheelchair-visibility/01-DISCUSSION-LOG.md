# Phase 1: Scope Lock & Live Wheelchair Visibility - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-08
**Phase:** 1-Scope Lock & Live Wheelchair Visibility
**Areas discussed:** Rebuild stack & persistence, Wheelchair ledger model, Live event source, Phase 1 UI scope

---

## Rebuild Stack & Persistence

| Option | Description | Selected |
|--------|-------------|----------|
| Vite + React SPA | Vite 8 + React 19 control-room SPA per research | |
| Keep Next.js 15 shell | Prune the existing App Router frontend to v1 | ✓ |
| You decide | | |

**User's choice:** Keep Next.js 15 shell
**Notes:** User chose to stay on the existing frontend rather than migrate to the researched Vite SPA.

| Option | Description | Selected |
|--------|-------------|----------|
| Prune existing FastAPI app | Keep engine, store port, routers, WS hub; delete non-v1 | ✓ |
| Clean-slate FastAPI scaffold | Rebuild from research architecture | |
| You decide | | |

**User's choice:** Prune existing FastAPI app

| Option | Description | Selected |
|--------|-------------|----------|
| Postgres + memory fallback | Real store, demo survives DB outage | ✓ |
| Postgres only | Stronger system story, fragile demo | |
| In-memory only | Zero infra, no persistence | |

**User's choice:** Postgres + memory fallback

| Option | Description | Selected |
|--------|-------------|----------|
| HTTP scan endpoint now | MQTT deferred to Phase 6 | ✓ |
| MQTT from day 1 | Mosquitto + aiomqtt immediately | |
| Both HTTP + MQTT | Most flexible, most moving parts | |

**User's choice:** HTTP scan endpoint now (later re-confirmed after a freeform answer suggested MQTT)

---

## Wheelchair Ledger Model

**User's freeform answer** (no option selected):

> Option A asset-level ledger vs Option B aggregate counts. Recommendation: asset-level.
> Example: WC-001 Ward B Available, WC-002 Ward B Available, WC-003 Ward C In Transit.
> Asset-level wins on realism, digital twin, 5G story, AI and demo. Aggregates are simple but weak.

**User's choice:** Asset-level records
**Notes:** User later locked five lifecycle states: `available`, `in_use`, `in_transit`, `cleaning`, `maintenance`. Only `available` counts toward availability. Cleaning/maintenance units stay visible but excluded. Example locked: Ward B 12 total = 8 available + 2 in use + 1 cleaning + 1 maintenance.

---

## Live Event Source

**User's freeform answer** (no option selected):

> Build all three: MQTT + simulator + operator controls, so a real RFID reader update follows exactly the same pipeline.

**User's choice:** Operator controls + background simulator + HTTP event ingestion
**Notes:** After the MQTT timing question the user locked HTTP ingestion for Phases 1–5 and MQTT for Phase 6. The transport swaps; no business logic changes. Rationale: the challenge is preventing wheelchair shortages, not building MQTT; judges score problem, AI, 5G and demo.

---

## Phase 1 UI Scope

**User's freeform answer** (no option selected):

> Option A only Phase 1 views vs Option B final shell. Recommendation: build the final shell on day one (Dashboard, Inventory, Recommendations, Tasks, Digital Twin) even if a screen temporarily says "No Recommendations Yet". Navigation is stable immediately, no redesign later.

**User's choice:** Full final shell
**Notes:** Placeholder views must use honest empty states.

---

## OpenCode's Discretion

- Seed stock per zone, simulator cadence, and Inventory layout (cards / table / map) were not discussed; implementer decides within the Ward B demo baseline.

## Deferred Ideas

- MQTT, real Ultra5G path and mobile workforce notifications → Phase 6
- Risk/forecast panels → Phase 2; recommendations → Phase 3; tasks → Phase 4; twin and role views → Phase 5
- Status history / audit trail → v2
- Requirement ID additions (`INV-02.1`, `NET-00`) → only with user approval
