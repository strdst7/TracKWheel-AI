# Phase 1: Scope Lock & Live Wheelchair Visibility - Context

**Gathered:** 2026-12-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Lock the one-problem story (wheelchair shortages, Operations Manager as primary user) and stand up a live wheelchair ledger across Ward A, Ward B, Ward C and the Emergency Department.

This phase owns: the wheelchair registry (asset ID, location, status, last-seen), live per-zone availability counts, the dashboard and inventory views fed by the live inventory API, and WebSocket push without a page refresh. Risk, recommendations, tasks, the risk-coloured twin and the Ultra5G transport belong to later phases.

</domain>

<decisions>
## Implementation Decisions

### Stack & Architecture
- **D-01:** Frontend stays on the existing Next.js 15 App Router shell (React 19, Tailwind 4, Zustand), pruned to the v1 views. Do not migrate to the Vite SPA proposed in research.
- **D-02:** Backend is the existing FastAPI app, pruned: keep the single mutation loop (`OpsEngine`), the store port, thin routers and the WebSocket hub; delete everything outside the v1 flow.
- **D-03:** Persistence is PostgreSQL (Docker Compose) as the source of truth, with automatic in-memory fallback when the database is unreachable. Both adapters stay.
- **D-04:** Event ingress in Phases 1–5 is HTTP (`POST /api/events/scan` and demo endpoints). MQTT arrives in Phase 6 together with the Ultra5G validation. The ingest pipeline is transport-agnostic: MQTT plugs in as another producer without business-logic changes.
- **D-05:** Realtime delivery is the existing WebSocket full-snapshot push; clients do not patch state locally in live mode.

### Wheelchair Ledger
- **D-06:** The ledger is asset-level: one record per wheelchair unit with asset ID, current zone, status and last-seen timestamp. Per-zone counts are derived, never stored as the primary record.
- **D-07:** The unit lifecycle has five states: `available`, `in_use`, `in_transit`, `cleaning`, `maintenance`.
- **D-08:** Only `available` units count toward availability. `in_use`, `in_transit`, `cleaning` and `maintenance` are all excluded. Total = all units in the zone; the "in use" headline count reads `in_use` only, and the other states remain individually visible.
- **D-09:** Cleaning and maintenance units stay visible in the registry and zone lists but never inflate available stock. Example: Ward B = 12 total, 8 available, 2 in use, 1 cleaning, 1 maintenance.

### Live Event Sources
- **D-10:** Phase 1 runs three event sources through the same pipeline: operator controls (surge / reset / manual adjustments), a background simulator, and HTTP event ingestion.
- **D-11:** A real RFID/QR scan from a device and a simulator tick are indistinguishable after ingestion — identical pipeline, identical state changes.

### Experience
- **D-12:** Build the full five-view app shell on day one: Dashboard, Inventory, Recommendations, Tasks, Digital Twin. Views not yet owned by this phase show honest empty states (e.g. "No recommendations yet") instead of being hidden from navigation.
- **D-13:** Dashboard and Inventory render from the live inventory API. Risk, recommendation and task panels are placeholders until Phases 2–4 fill them; the twin is a shell until Phase 5.

### OpenCode's Discretion
- Exact seed stock per zone, simulator cadence, and the Inventory layout (cards vs table vs zone map) were not discussed. The implementer may choose, guided by the Ward B demo baseline (8 available in Ward B before the surge).
- Scope-lock artifacts: problem statement, demo story and architecture are already locked across `PROJECT.md`, `ROADMAP.md` and this file. Team roles still need the user's team composition.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Product & scope
- `.planning/PROJECT.md` — product definition, core value, constraints, locked decisions
- `.planning/REQUIREMENTS.md` — v1 requirement IDs (INV-01…04, UX-01, UX-02 in this phase) and traceability
- `.planning/ROADMAP.md` §Phase 1 — phase goal, requirements and success criteria
- `.planning/PRD.md` — pitch-facing product requirements and the Ward B example
- `.planning/BRIEF.md` — 8-slide pitch outline and demo story
- `.planning/EVENT.md` — AI NXT event facts, format, deadline

### Research (informs planning, may already be stale)
- `.planning/research/SUMMARY.md` — recommended stack and architecture summary
- `.planning/research/ARCHITECTURE.md` — event-driven-lite architecture and invariants
- `.planning/research/STACK.md` — researched stack versions
- `.planning/research/FEATURES.md` — feature inventory and anti-features
- `.planning/research/PITFALLS.md` — known failure modes to design against

### Existing system
- `.planning/codebase/ARCHITECTURE.md` — current component map, data flow and anti-patterns
- `.planning/codebase/STACK.md` — current technologies and configuration
- `.planning/codebase/CONVENTIONS.md` — naming, style, error handling, logging conventions
- `.planning/codebase/STRUCTURE.md` — directory layout and where to add code
- `.planning/codebase/CONCERNS.md` — known technical debt and risks
- `.planning/codebase/INTEGRATIONS.md` — external integration surface
- `.planning/codebase/TESTING.md` — current testing state

### Supporting docs
- `docs/requirements-traceability.md` — requirement-to-phase mapping
- `docs/ARCHITECTURE.md` — human-readable architecture and security gaps
- `docs/AI.md`, `docs/5G.md`, `docs/DEMO.md`, `docs/RUBRIC.md` — pitch and implementation notes

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `OpsEngine` (`backend/app/services/engine.py`): the single mutation loop (ingest → recompute → plan → persist → broadcast) to prune down to inventory-only behaviour for this phase.
- Store port + adapters (`backend/app/store/base.py`, `memory.py`, `sql.py`): keep both to satisfy Postgres-with-fallback.
- WebSocket hub (`backend/app/services/broadcast.py`) and `/ws` router: reuse for live push.
- Pydantic contracts (`backend/app/schemas.py`) and TS mirrors (`frontend/src/lib/types.ts`): extend for the five-state ledger.
- Frontend shell and primitives: `app-shell.tsx`, `page-header.tsx`, `ui/{button,badge,card}.tsx`, `event-feed.tsx`.
- Zustand store (`frontend/src/store/ops.ts`): WebSocket lifecycle plus polling fallback already implemented.
- Domain catalogue (`ai/trackwise_ai/catalog.py`): zone definitions to reduce to the four v1 zones and wheelchair-only.

### Established Patterns
- One orchestrator owns every mutation; routers are thin wrappers.
- The server is authoritative: complete state snapshot pushed on every change.
- Graceful degradation ladder: Postgres → memory, API → client fallback.
- Strict TypeScript, semantic Tailwind tokens, kebab-case component files, `@/` import alias.
- Python: `from __future__ import annotations`, timezone-aware UTC timestamps, keyword-only optional args.

### Integration Points
- `backend/app/main.py` — router registration and lifespan bootstrap.
- `backend/app/store/base.py` — persistence contract for the ledger.
- `backend/app/routers/workflow.py` — scan ingest endpoint.
- `frontend/src/app/layout.tsx` + `app-shell.tsx` — navigation for the five views.
- `frontend/src/store/ops.ts` — live state consumed by every page.

</code_context>

<specifics>
## Specific Ideas

- Asset example: `WC-001 · Ward B · Available`; a cleaning unit might read `WC-001 · Ward B · Cleaning`.
- Ward B example for the ledger: 12 total → 8 available, 2 in use, 1 cleaning, 1 maintenance.
- Availability counts only `available`; this must be visible, not just true in the data.
- The Recommendations page should be able to say "No Recommendations Yet" and still look intentional.
- The user explicitly wants architecture discussion to stop here: the next step is building Phase 1.
- The user suggested possible requirement IDs `INV-02.1` (lifecycle states) and `NET-00` (Phase 1 event ingestion) if REQUIREMENTS.md is updated later. Do not edit REQUIREMENTS.md without approval; the decisions above capture the intent.

</specifics>

<deferred>
## Deferred Ideas

- MQTT transport and real Ultra5G path → Phase 6 (NET-01…05).
- Mobile workforce notifications → Phase 6 (NET-04).
- Risk score, confidence and forecast panels → Phase 2.
- Redistribution recommendations → Phase 3.
- Task lifecycle and workforce view → Phase 4.
- Risk-coloured digital twin, role views and accessibility encoding → Phase 5.
- Status history / audit trail of unit state changes → v2 (V2-PLAT-01).
- Requirement ID additions (`INV-02.1`, `NET-00`) → pending user approval to edit REQUIREMENTS.md.

</deferred>

---

*Phase: 1-Scope Lock & Live Wheelchair Visibility*
*Context gathered: 2026-12-08*
