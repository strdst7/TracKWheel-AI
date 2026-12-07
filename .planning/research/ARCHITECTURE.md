# Architecture Research

**Domain:** Hospital resource shortage prevention (RTLS + predictive inventory + redistribution workflow + digital twin)
**Project:** TrackWise AI rebuild
**Researched:** 2026-12-08
**Confidence:** HIGH for the layered RTLS/operations shape; MEDIUM for 5G exposure details; the hackathon-specific compression is a recommendation, not an industry fact.

---

## Standard Architecture

### System Overview

Hospital shortage-prevention systems in the wild are **event-driven operations platforms**. The peer-reviewed RTLS literature describes four canonical layers: tags → location sensors → location engine → middleware → applications integrated with hospital systems via open APIs. Modern "command center" platforms add a streaming data layer, a digital-twin/state model, ML prediction, and an activation/workflow layer on top.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ EDGE / PERCEPTION            RFID gates · QR handset scans · IoT tags     │
│                              (mobile: porters, nurses, supervisors)      │
└──────────────────────────────────┬───────────────────────────────────────┘
                                   │ events over 5G slice / Wi-Fi / LTE
┌──────────────────────────────────▼───────────────────────────────────────┐
│ CONNECTIVITY                5G RAN → UPF → MEC local breakout            │
│                             network exposure (QoS, edge discovery)       │
└──────────────────────────────────┬───────────────────────────────────────┘
┌──────────────────────────────────▼───────────────────────────────────────┐
│ INGESTION / INTEGRATION      Edge gateway · event validation · dedupe    │
│                             ADT / HIS feed (future) · telemetry stamps   │
└──────────────────────────────────┬───────────────────────────────────────┘
┌──────────────────────────────────▼───────────────────────────────────────┐
│ OPERATIONS DATA PLATFORM     Event log / bus · inventory projection      │
│                             digital twin state · time-series metrics     │
└──────────────┬───────────────────────────────────┬───────────────────────┘
               │ read models                       │ change events
┌──────────────▼───────────────┐   ┌───────────────▼───────────────────────┐
│ INTELLIGENCE                │   │ WORKFLOW / ACTIVATION                 │
│ demand forecast             │   │ recommendation lifecycle              │
│ calibrated risk             │   │ task state machine · assignment · SLA │
│ redistribution planner      │──▶│ mobile task handset · audit           │
└──────────────┬───────────────┘   └───────────────┬───────────────────────┘
               │ recommendations                   │ transfers / completions
┌──────────────▼───────────────────────────────────▼───────────────────────┐
│ EXPERIENCE                   Dashboard · Inventory · Recommendations    │
│                             Workforce · Digital Twin · Realtime push    │
└──────────────────────────────────────────────────────────────────────────┘
```

Two loops define the product:

- **Awareness loop:** asset moves → inventory changes → risk recalculates → twin/dashboard update.
- **Action loop:** recommendation → task → mobile acceptance → transfer completed → inventory reconciles → risk drops.

A shortage-prevention system is only useful if the second loop closes *exactly once* and the first loop stays fresh.

### Component Responsibilities

| Component | Owns | Does NOT own | Typical implementation |
|-----------|------|--------------|------------------------|
| **Edge ingestion gateway** | Device auth, payload validation, idempotency keys, network metadata (RTT, profile) on each event | Inventory math, risk | REST or MQTT endpoint; thin adapter over the event bus |
| **Event log / bus** | Ordering, replay, audit trail; the only source of truth | Projections, decisions | In-process pub/sub + append-only table for v1; Kafka/NATS at scale |
| **Inventory projection (twin state)** | Available/total/in-use per zone × category, freshness, occupancy; zone-level risk colours | Recommendations, task state | Materialized table rebuilt from events; `Snapshot` read model |
| **Demand forecaster** | Expected demand per cell (routine + event surge) from history, occupancy, consumption | Fetching its own data; persistence | Pure function over a feature vector; model artifact + heuristic fallback |
| **Risk engine** | Calibrated 0–100 risk, band, confidence, facility health | Deciding what to do | Calibrated coverage curve per category, parameters in a catalogue |
| **Redistribution planner** | Donor surplus, smallest safe transfer, expected post-transfer risk, confidence, rationale | Executing the transfer | Pure function over risk + inventory + catalogue |
| **Workflow orchestrator** | Recommendation lifecycle (open/accepted/dismissed/completed), task state machine, assignment, SLA, exactly-once transfer application | Physical movement | Single service method per command; idempotent apply keyed by task ID |
| **Realtime gateway** | WebSocket/SSE fan-out, full-state snapshots, heartbeat, reconnect semantics | State ownership | Hub with bounded per-client send timeout |
| **Command/query API** | REST contracts for commands and reads; DTOs generated from one schema | Business logic | Thin routers delegating to orchestrator |
| **Scenario harness** | Synthetic events (surge, scans, reset), deterministic seeds | Any special path into state | Produces events through the *same* ingestion port as real devices |
| **Link telemetry** | 5G slice profile, measured latency/jitter/loss, scan-to-insight timing | Faking numbers when off-slice | Port with real-measurement adapter + honest degraded adapter |
| **Model training/calibration** | Synthetic dataset, fit, metrics, calibration curve, artifact | Serving | Offline CLI/job writing an artifact consumed at startup |
| **Web client** | Five views, shared store, design system, offline demo mode | Business numbers | One app; server is authoritative |

### Key boundary rules (the invariants an expert would check)

1. **The AI core is pure.** Forecast/risk/planner take plain inputs and return value objects. No framework, database, or network imports. This is what makes it testable, calibratable and explainable on a slide.
2. **The server is authoritative for every number on screen.** The client renders; it never re-implements risk or planning math. (The old prototype duplicated the catalogue in TypeScript — a drift bug waiting to happen.)
3. **The simulator is a client of the public ingestion API, never a back door.** If the demo can drive state by writing directly to the store, the demo proves nothing about the product.
4. **Derived state is always rebuildable** from the event log + catalogue. Reset = replay from the seed event.
5. **Exactly-once transfer.** Completing a task applies the physical move once; retries and double-clicks are no-ops.
6. **One mutation loop.** Every command: validate → append events → update projections → recompute intelligence → re-plan → push. All read views agree because they read the same projection.

---

## Recommended Project Structure

Stack is not yet chosen (see STACK.md), so this is the **logical** structure; map it onto whatever framework the stack research selects.

```
app/
├── domain/            # Entities, value objects, domain events, invariants (pure)
│   ├── facility.ts    # Zones, wards, categories, calibration catalogue
│   ├── inventory.ts   # InventoryCell, availability, freshness
│   ├── events.ts      # AssetMoved, AssetSeen, SurgeInjected, TaskCompleted, ...
│   └── policy.ts      # Safety stock, transfer limits, risk bands
├── ingest/            # Edge gateway: scan endpoint, validation, idempotency
├── projections/       # Read models rebuilt from events
│   ├── inventory.ts   # Zone × category state (the "digital twin" data)
│   └── feed.ts        # Event feed, timeline, audit
├── intelligence/      # Pure decision core
│   ├── forecast.ts    # Routine + event demand
│   ├── risk.ts        # Calibrated coverage curve, confidence, health
│   ├── planner.ts     # Donor selection, minimal safe transfer
│   └── calibration.ts # Parameters + artifact loading + metrics
├── workflow/          # Recommendation + task lifecycle, exactly-once apply
├── realtime/          # WebSocket hub, push contracts
├── simulation/        # Scenario harness, seeded RNG, demo controls
├── telemetry/         # 5G link metrics, network profiles, latency sampling
├── api/               # REST transport, DTOs, error mapping
└── platform/          # Store adapters (sql/memory), clock, config, logging

web/
├── app/               # Routes: /, /inventory, /recommendations, /workforce, /twin
├── components/        # Design system + shared ops components
├── stores/            # Single client store (live mode + demo mode)
└── lib/               # Generated API types, client, formatters
```

### Structure Rationale

- **`domain/` at the root of the backend:** the facility model and calibration are the vocabulary every module speaks; keeping them dependency-free prevents the "AI imports web" tangle.
- **`projections/` separate from `workflow/`:** the twin reads inventory state; the task board reads workflow state. They join only in the experience layer, so they can evolve independently.
- **`intelligence/` as a pure package:** it can be unit-tested against golden values (8 available / 15 expected → 91; 12 → 11) without a database or server.
- **`simulation/` as a peer, not a hack:** the demo harness is a first-class component in a hackathon build, and its discipline (same event path) is a selling point.
- **`telemetry/` isolated:** the 5G story is a port with real and degraded adapters, so the pitch never depends on a lie about network conditions.

---

## Architectural Patterns

### Pattern 1: Event-sourced-lite with CQRS read models

**What:** Commands append domain events; projections materialize the views the UI needs (inventory, risks, recommendations, tasks, feed). The full read model is pushed on every change.
**When to use:** Any system where a dashboard, a twin and a task board must never disagree. This is the v1 default.
**Trade-offs:** Slightly more structure than "mutate a row and re-render"; pays off immediately in demo reset/replay and auditability. Full event sourcing (versioning every aggregate) is overkill here.

```text
POST /scan ──▶ validate ──▶ append AssetMoved
                                │
                 ┌──────────────┼───────────────┐
                 ▼              ▼               ▼
          inventory proj    event feed     audit table
                 │
                 ▼
          recompute risk ──▶ re-plan ──▶ push full snapshot over WS
```

### Pattern 2: Ports & adapters for every unreliable dependency

**What:** Store, clock, network telemetry and model artifact sit behind small interfaces with a production adapter and a demo adapter.
**When to use:** Always in a live-demo system. The venue network, the database, and the 5G slice are all things that can fail in front of judges.
**Trade-offs:** A little indirection; the payoff is a demo that degrades honestly (measured Wi-Fi latency labelled as Wi-Fi, not a fake 11 ms).

```text
interface LinkTelemetry { sample(): LinkSample; profile(): Profile; }
class Measured5G implements LinkTelemetry { ... }   // real RTT over the slice
class VenueFallback implements LinkTelemetry { ... } // measured, labelled honestly
```

### Pattern 3: Pure decision core, imperative shell

**What:** `forecast → risk → plan` are pure functions; the orchestrator handles I/O, persistence and side effects.
**When to use:** Whenever AI outputs must be explained, calibrated or asserted in tests.
**Trade-offs:** Requires assembling inputs explicitly; makes the golden demo scenario a unit test instead of a prayer.

```text
inputs = snapshot + surge + catalogue + history
forecast  = forecastDemand(inputs)        // 15 expected
risk      = scoreRisk(forecast, 8)        // 91, band: critical
plan      = planTransfer(risks, cells)    // Ward C → Ward B, 4, confidence 0.92
```

### Pattern 4: Simulation through the front door

**What:** The scenario harness publishes the same events real hardware would (scan, surge, network sample), with a seeded RNG for reproducibility.
**When to use:** Hackathon demos and integration tests.
**Trade-offs:** Slightly slower than poking the store; guarantees the demo exercises the real pipeline end to end.

### Pattern 5: Snapshot push over WebSocket

**What:** On connect and on every mutation, push the complete read model; clients replace state.
**When to use:** Small state (a hospital, four zones), strong consistency needs on stage.
**Trade-offs:** Wasteful bandwidth at scale; dead simple and impossible to desync at demo scale. Move to deltas only when measured payloads hurt.

---

## Data Flow

### Flow 1 — Live asset event (awareness loop)

```
RFID gate / QR handset / IoT tag
        │  (over 5G slice)
        ▼
POST /api/events/scan  ──▶  edge gateway (validate, idempotency key, stamp link sample)
        │
        ▼
Event bus: AssetMoved { assetId, fromZone, toZone, category, at }
        │
        ├──▶ Inventory projection: donor.available--, target.available++
        ├──▶ Event feed projection
        └──▶ Intelligence refresh (debounced per zone)
                    │
                    ▼
        forecast ─▶ risk ─▶ planner ─▶ recommendations projection
                    │
                    ▼
        Realtime hub ──▶ WebSocket snapshot to dashboard, twin, inventory, workforce
```

### Flow 2 — Recommendation to completed transfer (action loop)

```
planner emits Recommendation { target: Ward B, donor: Ward C, qty: 4, confidence }
        │
        ▼
dispatcher POST /api/tasks  ──▶ Task { created, assignee, sla }
        │
        ▼
porter handset (over 5G) PATCH /api/tasks/:id { accepted } → { completed }
        │
        ▼
orchestrator.applyTransfer(taskId)   ← idempotent, keyed by task ID
        │
        ├──▶ inventory projection updated exactly once
        ├──▶ recommendation = completed; shortage_prevented++
        └──▶ intelligence refresh ─▶ new risk ─▶ push
```

### Flow 3 — Surge / scenario

```
POST /api/demo/surge { zone: "Ward B", arrivals: 30 }
        │
        ▼
SurgeInjected event ──▶ demand forecast (event component) ──▶ risk (91) ──▶ plan (C → B, 4)
        │
        ▼
same push path as Flow 1
```

### Flow 4 — Link telemetry

```
handset/gateway request ──▶ measure RTT, jitter, loss ──▶ LinkSample
        │
        ▼
telemetry projection (rolling stats) ──▶ header strip + event cards + scan-to-insight timing
```

### State ownership

```
Server projections (authoritative)
    │  full snapshot over WS
    ▼
Client store (single Zustand/Redux-like store)
    ├── live mode: replaced on every push; REST poll only while socket down
    └── demo mode: seeded local snapshot ONLY when API unreachable (clearly labelled)
```

---

## Build Order Implications

Dependencies between components suggest this phase order (roadmap should confirm):

1. **Foundation + vertical slice** — domain catalogue, event bus, store adapter, inventory projection, WebSocket push, one dashboard read. Proves the mutation loop before any AI exists.
2. **Intelligence pipeline** — forecast → risk → planner + calibration artifact + golden-value tests (8/15 → 91, 12/15 → 11). Depends on the projection read model.
3. **Workforce loop** — recommendation → task → accept → complete → exactly-once transfer → reconcile. Depends on 1 and 2; closes the action loop and produces the pitch's "risk drops to 11%" moment.
4. **Experience completion** — Inventory, Recommendations, Workforce, Digital Twin pages on the same store; polish and consistent design. Depends on the read models being stable.
5. **5G edge integration** — MEC-hosted API reachable over the slice, mobile task acceptance from a handset, measured link telemetry replacing any simulated profile. Depends on 1–3 existing; can be spiked early to de-risk.
6. **Demo hardening** — scenario harness, reset, offline fallback, golden end-to-end test, deployment, pitch controls. Depends on everything.

Critical dependency: **the calibration must produce the pitch numbers from the model, not from constants in the UI.** Make that an integration test in phase 2/3, not a phase-6 fix.

---

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| Hackathon demo (1 hospital, 4 zones, hundreds of events) | Single API process, in-memory or SQLite/Postgres, in-process bus, snapshot WS push. Keep it boring. |
| Single hospital production (dozens of categories, thousands of tagged assets) | Real MQTT ingestion with backpressure; Postgres + Redis materialized views; inference in a worker pool; per-zone partitioning of projections; auth + audit. |
| Hospital network / multi-site | Tenant (facility) partition key on every event and projection; per-facility projection workers; central planning across facilities only as a separate service; edge inference per site (MEC). |

### Scaling priorities

1. **First bottleneck: recompute-on-every-event.** Debounce/coalesce intelligence refreshes per zone; only recompute affected cells. (The old prototype recomputed everything under a coarse lock.)
2. **Second bottleneck: snapshot push size.** Switch to per-view deltas or per-page subscriptions once payloads exceed comfort.
3. **Third bottleneck: ingestion burst.** Queue in front of the projection writer; batch event appends; keep the WebSocket hub isolated from the ingest path.

---

## Anti-Patterns

### Anti-Pattern 1: Microservices/Kafka for a 5-minute demo

**What people do:** Split ingest, AI, workflow and realtime into separate deployables with a message broker because "that's how hospitals would run it".
**Why it's wrong:** Every network hop is a failure mode on stage; the pitch needs one story, not four deployment pipelines. Judges score a working prototype, not a topology diagram.
**Do this instead:** Modular monolith with hard internal boundaries (pure domain, ports/adapters). Scale-out is a slide, not a sprint.

### Anti-Pattern 2: Frontend re-implements the domain logic

**What people do:** Copy risk math and the catalogue into TypeScript for an "offline mode". (Observed in the old prototype: `frontend/lib/domain.ts` mirrors `ai/trackwise_ai/catalog.py`.)
**Why it's wrong:** Silent drift between what the demo shows and what the engine computes; two calibrations to maintain.
**Do this instead:** Offline mode serves a frozen, clearly-labelled snapshot generated by the server (or a static JSON fixture); the client never computes risk.

### Anti-Pattern 3: Hardcoded demo numbers

**What people do:** Put "91%" and "11%" on the slide and in the UI, then animate around them.
**Why it's wrong:** One judge asking "where does 91 come from?" collapses the AI story; a data change desyncs the deck from the product.
**Do this instead:** Calibrate the curve so the numbers emerge, and assert the golden scenario end-to-end in CI: `surge(Ward B) → risk == 91 ± 1 → plan == {donor: Ward C, qty: 4} → complete → risk == 11 ± 1`.

### Anti-Pattern 4: Simulator writes directly to the store

**What people do:** The surge button mutates inventory rows instead of emitting events.
**Why it's wrong:** The demo path diverges from the production path; the first real device integration breaks in ways the demo never showed.
**Do this instead:** Simulator → public ingestion API → same event pipeline.

### Anti-Pattern 5: Global mutable singletons

**What people do:** Module-level engine/store/hub instances (observed in the old prototype) that tests must reset manually.
**Why it's wrong:** State leaks between tests and app instances; parallel tests are impossible.
**Do this instead:** Construct in the app lifespan, inject through request context; singletons only in a zero-config demo entrypoint.

### Anti-Pattern 6: CPU-bound inference inside the async handler

**What people do:** Run forecast/risk/planning for every cell while holding a lock in an async route (observed in the old prototype).
**Why it's wrong:** Event loop stalls, WebSocket heartbeats miss, scans bunch up under load.
**Do this instead:** Coalesce and run inference in a worker thread/task; keep the handler to validate → enqueue → respond.

### Anti-Pattern 7: Two engines for "twin" and "operations"

**What people do:** Build a separate simulation for the digital twin and a separate engine for the dashboard.
**Why it's wrong:** They disagree, and the twin becomes decoration.
**Do this instead:** One projection feeds both; the twin is a visualisation of the same state (zone colours, freshness, link quality).

### Anti-Pattern 8: Sleep-driven demo choreography

**What people do:** `await sleep(2000)` to make the story feel real-time.
**Why it's wrong:** Flaky on stage; makes latency claims unfalsifiable.
**Do this instead:** Event-driven updates; where pacing is needed for narration, gate on explicit "next step" controls in the presenter UI.

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| 5G network (slice / MEC) | Host API at the MEC edge (local breakout via UPF); clients on 5G SA handsets | The convincing 5G story is *where the compute sits* + *measured* latency, not a label |
| 5G network exposure (NEF/SCS, CAMARA APIs) | Standard network APIs for edge discovery, QoS-on-demand, device insights | MEDIUM confidence on what the venue operator exposes; verify at the venue, keep the adapter optional |
| RFID / QR / IoT tags | HTTPS or MQTT into the ingest gateway | Event shape identical regardless of device type; simulator uses the same endpoint |
| ADT / HIS / EHR (future, out of scope v1) | Read-only HL7/FHIR feed for arrivals and occupancy | Feed the forecast event component; do not build in v1 |
| WebSocket clients | Snapshot push + heartbeat + reconnect/backoff | One contract shared by all five views |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| ingest ↔ projections | Domain events on the bus | Never let the ingest layer compute inventory |
| projections ↔ intelligence | Immutable snapshot in, value objects out | Pure, synchronous, testable |
| intelligence ↔ workflow | Recommendation value object | Planner proposes; orchestrator owns lifecycle |
| workflow ↔ projections | TaskCompleted event → idempotent apply | One writer for inventory mutations |
| API ↔ web | OpenAPI-generated types | One schema, no hand-mirrored TS |

---

## Sources

- Kamel Boulos & Berry, *Real-time locating systems (RTLS) in healthcare: a condensed primer* — https://pmc.ncbi.nlm.nih.gov/articles/PMC3408320 (RTLS layers: tags → sensors → location engine → middleware → applications; HIGH)
- Microsoft, *Hospital Operations Architecture With Real-Time Intelligence* (Fabric reference architecture, updated 2026) — https://learn.microsoft.com/en-us/fabric/real-time-intelligence/architectures/hospital-operations (ingest → stream analytics → digital twin → ML → dashboard/activation; MEDIUM)
- Chen et al., *Private 5G Standalone Medical Network in a Smart Health Environment*, JMIR 2024 — https://pmc.ncbi.nlm.nih.gov/articles/PMC11544345 (5G SA + MEC + slicing architecture; MEDIUM)
- *AI-Powered RTLS* component breakdown (beacons/tags/gateways) — https://cognosos.com/blog/how-ai-has-changed-the-game-in-rtls (LOW, vendor)
- 3GPP NEF / CAMARA network API material (QoS-on-demand, edge discovery) — e.g. https://www.mpirical.com/knowledge-base/network-apis-exposing-5gs-network-capabilities and https://camaraproject.org (MEDIUM)
- Hospital command center literature (patient flow, capacity, transport/EVS coordination) — e.g. https://pmc.ncbi.nlm.nih.gov/articles/PMC10637563 (MEDIUM)
- Existing prototype architecture and its recorded anti-patterns: `.planning/codebase/ARCHITECTURE.md` (HIGH, direct inspection)

---
*Architecture research for: hospital resource shortage prevention*
*Researched: 2026-12-08*
