# Project Research Summary

**Project:** TrackWise AI
**Domain:** Hospital resource shortage prevention (RTLS asset tracking + predictive inventory + redistribution workflow + workforce coordination + digital twin)
**Researched:** 2026-12-08
**Confidence:** HIGH for the software stack and product shape; MEDIUM for AI-specific features and pitfalls; LOW for Ultra5G venue specifics (no public developer documentation).

## Executive Summary

TrackWise AI sits at the intersection of three mature hospital product categories: RTLS asset tracking ("where is my equipment?"), capacity command centers ("where is my bed/patient capacity?"), and porter dispatch ("who moves it?"). None of them closes the loop the pitch claims: **demand changes → AI detects risk → recommendation → task assigned → shortage prevented**. That closed loop is the product, and every research file converges on it: the awareness loop (asset moves → inventory changes → risk recalculates → twin updates) and the action loop (recommendation → task → mobile acceptance → transfer completed → inventory reconciles → risk drops). Experts build this as an event-driven operations platform with a streaming ingest layer, a projection/state model, ML prediction, and a workflow/activation layer on top.

The recommended approach is a **modular monolith**: a Vite 8 + React 19 SPA (no SSR) over a single FastAPI service that owns REST, WebSocket fan-out, MQTT ingest, scheduling and a pure Python forecasting/risk/planner package; PostgreSQL 19 as the relational source of truth with JSONB and an append-only event log; Eclipse Mosquitto for MQTT telemetry; Docker Compose on an on-site edge node (the MEC story) exposed via Caddy + Cloudflare Tunnel, running over the venue's U Mobile Ultra5G network with **measured** link telemetry and an optional CAMARA Quality-on-Demand adapter. The AI core uses statsmodels (ETS/Poisson GLM) for interpretable forecasting, MAPIE conformal intervals for honest uncertainty, and a calibration artifact so the pitch numbers emerge from the model rather than constants in the UI.

The key risks are well identified and all preventable: **calibration theater** (a hand-tuned curve presented as a trained model), **5G as a sticker** (a simulated latency profile labelled Ultra5G), **demo fragility** (a rebuild that ends with infrastructure and no demo), **inventory corruption** (non-idempotent task completion moving stock twice), and **the recommendation creating the next shortage** (donor ward never re-scored). Mitigations are concrete: one source of truth for every metric, a 5G/MEC spike in the first third of the project with an honest measured-link fallback, a walking skeleton by week one, exactly-once transfer application keyed by task ID, and a donor post-transfer risk constraint displayed on every recommendation card.

## Key Findings

### Recommended Stack

Detailed in [STACK.md](STACK.md). One architecture, five decisions: Vite 8 + React 19 SPA (the product is a real-time control room; SSR fights WebSockets); a single FastAPI service for API + AI (the "Meaningful AI" story lives in statsmodels/scikit-learn/MAPIE); Mosquitto MQTT as edge ingress with an optional CAMARA QoD adapter; PostgreSQL 19 for everything (no Redis, no Kafka at four zones); and evidence by measurement (per-hop latency timestamps, WS ping/pong) instead of hard-coded "5G profiles".

**Core technologies:**
- **Vite 8 + React 19 + TypeScript 7 + Tailwind 4** — client-rendered control-room SPA; least-ceremony React toolchain.
- **Zustand 5 + TanStack Query 5** — live WebSocket snapshot/offline queue separated from fetched REST state.
- **FastAPI + Uvicorn + Pydantic 2** — REST + native WebSocket + OpenAPI-generated typed client.
- **PostgreSQL 19 + SQLAlchemy 2 + Alembic + psycopg 3** — relational invariants (no negative stock, donor surplus) plus JSONB snapshots and an append-only event log.
- **Eclipse Mosquitto 2 + aiomqtt 2.5** — MQTT is the authentic IoT/5G telemetry protocol; QoS 1 + retain for last-known state.
- **statsmodels 0.15 + scikit-learn 1.9 + MAPIE 1.6** — interpretable count forecasting, calibration/metrics, distribution-free intervals for stock-out probability.
- **Caddy + Cloudflare Tunnel** — same-origin SPA/API/WS and a public HTTPS/WSS origin for handsets without router configuration.
- **uv + pnpm + Docker Compose** — reproducible Python/JS workspaces and one compose file for local and edge.

### Expected Features

Detailed in [FEATURES.md](FEATURES.md). The competitive read: RTLS players own "where", command centers own "capacity", porter tools own "who" — nobody ties prediction to a safe redistribution decision and then to the task that executes it.

**Must have (table stakes):**
- Live zone inventory with statuses and readiness states (clean/dirty/maintenance) pushed over WebSocket
- Asset registry with a validated status lifecycle
- Availability dashboard with risk indicators and par-level alerts
- Task lifecycle (created → assigned → accepted → completed, with reject/reassign) plus a mobile-friendly task view
- Role-based views for the three personas (+ porter)
- Audit trail and utilization/movement history
- Demo resilience (offline fallback with a clearly labelled cached state)

**Should have (competitive) — the differentiators:**
- Demand forecast per zone with a visible curve
- Calibrated shortage risk score with contributing factors and published calibration evidence
- Redistribution recommendation: donor, quantity, confidence, rationale
- Smallest-safe-transfer optimization (donor stays above its own safety threshold)
- Projected outcome preview (risk before → after)
- Closed-loop prevention: task completion mutates inventory and recomputes risk, recording the outcome
- Live digital twin (2D operational twin), surge scenario simulator
- Network-aware telemetry (5G/MEC) with a visible feed-health panel
- Impact/ROI dashboard and measured AI metrics (backtest MAPE, reliability curve/Brier)

**Defer (v2+):**
- EHR / ERP / CMMS integration (HL7/FHIR), physical RTLS tag ingestion (BLE/UWB), multi-facility coordination, model retraining/drift monitoring, native mobile app, SSO

**Anti-features (keep out):** chatbot/copilot, autonomous redistribution without staff approval, deep EHR integration, multi-tenancy, patient-level tracking, MLOps UI, sub-second "everything", native apps, physical tag hardware, staff surveillance leaderboards, custom report builder.

### Architecture Approach

Detailed in [ARCHITECTURE.md](ARCHITECTURE.md). The canonical hospital structure is event-driven: edge perception → connectivity (5G RAN/UPF/MEC) → ingestion/integration → operations data platform (event log, inventory projection, twin state) → intelligence (forecast, calibrated risk, planner) and workflow/activation (recommendation lifecycle, task state machine, audit) → experience (five views, realtime push). The recommended v1 pattern is **event-sourced-lite with CQRS read models**: commands append domain events; projections materialize inventory, risks, recommendations, tasks and the feed; the full snapshot is pushed over WebSocket on every change. Six invariants an expert will check: the AI core is pure; the server is authoritative for every number on screen; the simulator enters through the public ingestion API; derived state is rebuildable from the event log; transfers apply exactly once; one mutation loop (validate → append → project → recompute → re-plan → push).

**Major components:**
1. **Edge ingestion gateway** — device auth, payload validation, idempotency, network metadata per event; never computes inventory.
2. **Event log / in-process bus** — ordering, replay, audit; the only source of truth.
3. **Inventory projection (twin state)** — zone × category availability, freshness, per-cell risk colours, rebuilt from events.
4. **Intelligence package (pure)** — demand forecaster, calibrated risk engine, redistribution planner (+ calibration artifact).
5. **Workflow orchestrator** — recommendation lifecycle, task state machine, assignment/SLA, exactly-once transfer application.
6. **Realtime gateway + command/query API** — bounded WS fan-out with heartbeat/reconnect; thin REST routers over one OpenAPI schema.
7. **Scenario harness, link telemetry, model training CLI, web client** — simulation through the front door; honest measured/degraded network adapters; offline artifact generation; five-view React app that never re-implements domain math.

### Critical Pitfalls

Top risks from [PITFALLS.md](PITFALLS.md):

1. **Calibration theater** — a hand-tuned curve with a docstring claiming it was fitted, and metrics hard-coded in the frontend. Avoid: one source of truth served from `/api/meta`; either genuinely fit with a documented procedure + reliability diagram, or explicitly label it a heuristic curve; validate against simulator stockout events, not a logistic of the score itself.
2. **5G as a sticker, not a path** — Ultra5G as a label on a simulated latency profile. Avoid: 5G/MEC spike in the first third; abstraction reporting measured RTT/jitter/loss; honest fallback labelling; never call Wi-Fi 5G.
3. **Demo numbers become load-bearing constants** — 91%/11%/15/4 propagated by hand into script, README, slides and twin. Avoid: demo script generates every number; golden tests assert relationships (risk falls, donor stays safe, quantity is minimal) plus a second scenario.
4. **Task lifecycle races and non-idempotent stock movement** — double-complete moves stock twice; duplicate dispatch per recommendation. Avoid: transition table, idempotency key + unique `(task_id, transition)`, per-aggregate serialization, regression tests for double-complete/concurrent-accept/cancel-after-complete.
5. **The recommendation creates the next shortage** — donor selected by static surplus, never re-scored. Avoid: score donor before/after with the same engine, reject unsafe plans, show "donor 18% → 34%", search smallest safe transfer, snapshot/version the recommendation on the task.
6. **Aggregate counts that cannot represent hospital reality** — available only ever decremented by transfers; no in-use/maintenance/cleaning/in-transit states, no return loop. Avoid: explicit unit states with derived availability, asset-level events, simulation of returns and attrition.
7. **Silent realtime staleness** and **demo death in the room** (35%-weighted Working Prototype) — connection state machine with freshness timestamps; one-command demo, atomic reset, pinned deps, backup recording.

## Implications for Roadmap

Based on the architecture build order, the feature dependency graph and the pitfall-to-phase mapping, the research supports this phase structure (8 phases):

### Phase 1: Foundation & Walking Skeleton
**Rationale:** Prove the mutation loop before any AI exists; a walking skeleton in week one is the direct counter to the rebuild scope trap. Start the 5G spike here because venue integration is the highest schedule risk.
**Delivers:** pnpm + uv workspace scaffold, Docker Compose (Postgres 19, Mosquitto), FastAPI skeleton with health check, domain catalogue, in-process event bus, store adapter, inventory projection, WebSocket snapshot push, one dashboard read end-to-end; frozen stack decision; 5G credentials/endpoint investigation underway.
**Addresses:** Live zone inventory (read path), demo resilience baseline.
**Avoids:** Pitfall 10 (rebuild scope trap), Pitfall 9 (5G left to the end).

### Phase 2: Domain Model, Persistence & Ingestion
**Rationale:** Every downstream decision inherits inventory data quality; asset states and idempotent ingest must be right before risk math is meaningful.
**Delivers:** Asset registry and validated status lifecycle, explicit unit states (available / in_use / in_transit / cleaning / maintenance / unknown) with derived availability, Postgres persistence + Alembic migrations, MQTT ingest from the simulator through the public endpoint, Pydantic bounds on numeric inputs, deterministic seed fixtures.
**Addresses:** Asset registry & status lifecycle, readiness states, utilization history foundation.
**Avoids:** Pitfall 6 (aggregate counts vs reality), Pitfall 11 (unbounded inputs) partially.

### Phase 3: Intelligence Core (Forecast → Risk → Calibration)
**Rationale:** Risk is a function of expected demand over a horizon; without a forecast it degenerates to a threshold alert. The calibration must produce the pitch numbers from the model, not from UI constants.
**Delivers:** Feature/history pipeline with walk-forward splits, statsmodels ETS/Poisson demand forecast, calibrated risk curve per category with parameters served from `/api/meta`, MAPIE conformal intervals, versioned model artifact with hash check, metrics script (backtest MAPE, Brier, reliability curve), golden-value tests (8 available / 15 expected → ~91; 12 → ~11).
**Addresses:** Demand forecast, calibrated risk score with factors, measured AI metrics.
**Avoids:** Pitfall 1 (calibration theater), Pitfall 2 (forecast leakage/demo overfitting).

### Phase 4: Planner Safety & Closed-Loop Workflow
**Rationale:** This is the product differentiator and the money shot: a safe recommendation carried out exactly once. It needs Phase 3 risk and a real task lifecycle.
**Delivers:** Planner with donor pre/post-transfer risk constraint, smallest-safe-transfer search (split donors, reserve stock), projected outcome preview with counterfactual and in-transit time, recommendation lifecycle with immutable snapshot/versioning, task state machine (created → assigned → accepted → completed + reject/reassign), idempotency key + unique `(task_id, transition)`, single-writer per aggregate, mobile task view (accept/decline/complete).
**Addresses:** Redistribution recommendation, smallest-safe-transfer, projected outcome, task lifecycle, mobile task actions, closed-loop prevention.
**Avoids:** Pitfall 4 (circular proof), Pitfall 5 (donor becomes next shortage), Pitfall 7 (races/double moves).

### Phase 5: Realtime Resilience & 5G Edge Integration
**Rationale:** 15% of the rubric and the least-documented dependency; must ship as a measured path, never a sticker. Integration depends on Phases 1–4 existing.
**Delivers:** Connection state machine (connecting/live/degraded/offline) with per-panel freshness timestamps, reconnect with exponential backoff + jitter, heartbeat and client pruning, sequence-numbered idempotent state application; link-telemetry port with `Measured5G` and honest `VenueFallback` adapters; per-hop timestamps (mqtt_pub → broker_in → api_in → ai → ws_out → render); feed-health/network panel; optional CAMARA QoD adapter (OAuth2 client credentials, session create/delete); edge node deployment (Caddy + Cloudflare Tunnel) over the venue network.
**Addresses:** 5G telemetry panel, network-aware telemetry.
**Avoids:** Pitfall 8 (silent staleness), Pitfall 9 (5G sticker).

### Phase 6: Experience Completion & Digital Twin
**Rationale:** Read models are stable; the twin is a visualization of the same state, not a second engine.
**Delivers:** Five views (Dashboard, Inventory, Recommendations, Workforce, Digital Twin), D3/SVG 2D twin with zone risk colours + freshness + link quality, role-shaped views for the three personas, alert feed, audit trail, explainable recommendation detail panel, accessible risk encoding (label + icon + colour), design polish.
**Addresses:** Availability dashboard, alerts, find equipment, role-based views, digital twin, explainable detail, audit trail.
**Avoids:** Anti-pattern 7 (two engines), UX pitfalls (alarm fatigue, colour-only encoding, jargon).

### Phase 7: Demo Hardening & Pitch Artifacts
**Rationale:** The demo is a deliverable, and every number in it must be generated, not typed.
**Delivers:** Scenario harness through the public API with seeded RNG, atomic idempotent reset, Ward B golden E2E test asserting relationships, a second scenario (ED surge), generated README/slide/speaker-note numbers from the demo script, impact/ROI dashboard, offline fallback parity test, backup recording, timed rehearsal gates.
**Addresses:** Ward B scenario, surge simulator, impact dashboard, offline fallback.
**Avoids:** Pitfall 3 (load-bearing constants), Pitfall 12 (demo dies in the room).

### Phase 8: Deployment & Security Hardening
**Rationale:** The deployed demo must be bounded and safe; "it's just a demo" is true locally and false on a public URL.
**Delivers:** Token-guarded reset, CORS allowlist (no wildcard + credentials), rate-limited ingest, safe model loading (hash check), env secrets (5G key never in client bundle), no PHI-like fields, pinned dependencies + committed lockfiles, public-vs-unlisted decision, health check and pre-demo checklist, rehearsal on a venue-like network.
**Addresses:** Documented JSON API / data export, demo resilience.
**Avoids:** Pitfall 11 (open/unbounded deployment), Pitfall 12.

### Phase Ordering Rationale

- **Vertical slice first, AI second:** the architecture research's build order and the pitfalls' scope-trap advice agree that the core loop must exist before the intelligence that feeds it; risk math on top of an unproven mutation loop is unverifiable.
- **Data quality before intelligence:** aggregate counts and non-idempotent ingest would silently poison forecast, risk and planning; the asset ledger and transition rules belong in Phase 2.
- **Planner safety with the workflow, not after:** donor re-scoring and exactly-once application are two sides of the same "the recommendation is safe and executed once" claim; separating them invites the donor-shortage and double-move bugs.
- **5G spike early, 5G integration mid-project:** the spike starts in Phase 1 so that if the venue API is unavailable, the honest fallback decision is made early rather than on demo day.
- **Demo hardening as its own phase:** the golden scenario, generated numbers and reset discipline are what convert a working prototype into a reliable 5-minute pitch.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 5:** Ultra5G/MEC venue specifics are LOW confidence with no public developer documentation; confirm credentials, endpoint, SDK and what runs at the edge with the organizers. CAMARA QoD availability at the event is unconfirmed.
- **Phase 3:** Calibration and conformal intervals on four short synthetic series need careful experimental design; MAPIE time-series usage and honest labelling strategy deserve a focused research pass.
- **Phase 4:** The donor-risk planner formulation (smallest safe transfer with post-transfer re-scoring) is novel relative to standard surplus heuristics; validate the math against the golden scenario before planning.

Phases with standard patterns (skip research-phase):
- **Phase 1 and 2:** Vite/FastAPI/Postgres/Docker Compose/MQTT are well documented and verified in STACK.md.
- **Phase 6:** React/Tailwind/D3/Recharts UI work follows established patterns.
- **Phase 7:** Playwright/pytest demo tests are conventional once the scenario is fixed.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Every version verified against npm/PyPI/Docker Hub on 2026-12-08; MEDIUM only for the 5G network-API path (depends on what U Mobile exposes at the event). |
| Features | HIGH (category-level) / MEDIUM (AI-specific) | Multiple vendor and industry sources agree on table stakes; AI capabilities rest on fewer public implementations. |
| Architecture | HIGH (layered RTLS/ops shape) / MEDIUM (5G exposure) | Peer-reviewed RTLS literature and command-center patterns are solid; 5G network exposure details are uncertain. |
| Pitfalls | MEDIUM | Codebase-derived pitfalls verified in source (HIGH); general hospital-ops/forecasting pitfalls from web sources (MEDIUM); Ultra5G specifics LOW. |

**Overall confidence:** HIGH for the build plan and stack; MEDIUM for AI calibration specifics; LOW for Ultra5G venue integration until the spike confirms access.

### Gaps to Address

- **Ultra5G developer access (SDK, credentials, endpoint, edge capabilities):** unresolved and unknowable until the event. Handle with the Phase 1/2 spike; if unavailable, decide explicitly and honestly what "real integration" means (measured venue link + edge placement, labelled as such).
- **CAMARA QoD availability from U Mobile:** implement the adapter behind an interface with a measured-link fallback; never block the demo on it.
- **No hospital partner / no real shortage labels:** calibration can only be fitted or validated against simulated stockout incidents. Label this ("evaluated on simulated incidents") on the slide and in the README, and never present a hand-tuned curve as trained.
- **Aggregate counts vs full asset ledger in v1:** even a partial ledger (explicit unit states + derived availability) is preferred; if aggregates are unavoidable, make no asset-level claims.
- **TimescaleDB is not available on PostgreSQL 19** (tops out at pg18): use plain PG19, or pin PG18 if a time-series extension becomes necessary.
- **Python 3.14 wheel availability for statsmodels/scikit-learn/MAPIE on the edge node:** verify at install; Python 3.13 is the conservative fallback.

## Sources

### Primary (HIGH confidence)
- npm registry, PyPI and Docker Hub version checks (2026-12-08) — every package version in STACK.md
- This repository: `.planning/codebase/CONCERNS.md`, `ARCHITECTURE.md`, old prototype source (`risk.py`, `recommend.py`, `catalog.py`, `train.py`) — verified pitfalls and anti-patterns
- [PostgreSQL 19 release notes](https://www.postgresql.org/docs/19/release-19.html); [MQTT OASIS standard](https://mqtt.org/)
- Kamel Boulos & Berry, *RTLS in healthcare: a condensed primer* (PMC3408320) — RTLS layering
- NHS Networks & Connectivity CoE, *Implementing RTLS for asset tracking* (Princess Alexandra case study) — wheelchair search time evidence
- Gartner Peer Insights, *Patient Throughput and Capacity Management* market definition
- MDPI, *Triple A: Analytics, AI and Algorithms Improving Inventory Management in Healthcare* (2026)
- PSNet/AHRQ and CIDRAP/JAMA ED-wait framing sources

### Secondary (MEDIUM confidence)
- [CAMARA Quality on Demand](https://camaraproject.org/quality-on-demand/) (QoD v1.1.0, Fall25) and [API Overview](https://camaraproject.org/api-overview/)
- [U Mobile Developer Hub](https://opgw.u.com.my/) and Open API press release — Malaysia's first GSMA Open Gateway portal; event API availability unconfirmed
- Microsoft, *Hospital Operations Architecture With Real-Time Intelligence* (Fabric, 2026); Chen et al., *Private 5G SA Medical Network* (JMIR 2024)
- Vendor docs: Kontakt.io, CenTrak, LeanTaaS, Dexgo, Celestial Code, Silent Infotech (digital twins)
- MDPI, *Measurement-Driven Modeling of E2E Latency in Indoor Private 5G SA* (~4–8 ms mean at low load)
- Forecasting evaluation guidance (walk-forward splits, temporal leakage, horizon-wise metrics)

### Tertiary (LOW confidence)
- Ultra5G platform specifics — no public developer documentation found; validate with organizers during the 5G spike
- RTLS deployment-failure analyses (industry blogs on integration, staff resistance, inventory drift, hoarding)
- AI-Powered RTLS vendor component breakdown (Cognosos)

---
*Research completed: 2026-12-08*
*Ready for roadmap: yes*
