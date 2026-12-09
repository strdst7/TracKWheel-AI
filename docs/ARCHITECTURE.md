<!-- generated-by: gsd-doc-writer -->
# Architecture

TrackWise AI is a hospital resource shortage prevention platform: it ingests RFID / QR / IoT asset events, forecasts demand, scores calibrated risk, plans the smallest safe redistribution and coordinates the workforce task that carries it out. The architecture is a layered, push-based monolith: one FastAPI service owns every mutation, persistence sits behind a storage port, a pure-Python AI package holds the domain arithmetic, and a Next.js control room mirrors the served state or degrades to a local engine when the API is unreachable.

## System overview

- **Inputs:** RFID gates, QR handsets, IoT asset tags (ingested as REST payloads), operator actions (asset adjustments, surge signals), and a background ledger simulator.
- **Processing:** every mutation runs one loop — ingest → recompute demand and risk → re-plan recommendations → persist → broadcast.
- **Outputs:** a complete `DashboardState` pushed over a WebSocket to every connected client, plus read/write REST endpoints for the same data.
- **Style:** layered monolith with a port-and-adapter persistence boundary, an event-driven client update path (WebSocket push with polling fallback), and a deliberate graceful-degradation ladder.

The prototype models one facility (`Ainxt General Hospital`, Kuala Lumpur) with four zones (`ward-a`, `ward-b`, `ward-c`, `ed`) and one tracked category (wheelchairs), as defined in `ai/trackwise_ai/catalog.py`.

## Component diagram

```mermaid
graph TD
    EDGE["RFID / QR / IoT events"] --> REST["REST routers<br/>read · workflow · demo"]
    REST --> ENG["OpsEngine<br/>mutation loop"]
    ENG --> AI["AI package<br/>forecaster · risk · planner"]
    AI --> ENG
    ENG --> STORE["Store port<br/>PostgreSQL | memory"]
    ENG -->|full DashboardState| WS["WebSocket hub /ws"]
    WS --> Z["Zustand store<br/>frontend"]
    Z --> UI["Control-room pages"]
    UI -->|task / scan / surge| REST
    Z -.->|API offline| LOCAL["Client fallback engine"]
```

## Layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| AI domain | `ai/trackwise_ai/` | Facility catalogue, demand forecasting, risk scoring, transfer planning, training. Pure Python — no FastAPI, no database. |
| Services | `backend/app/services/` | `OpsEngine` (the mutation loop), seeding, ledger projection, telemetry simulation, WebSocket fan-out, background simulator. |
| Persistence | `backend/app/store/`, `backend/app/db.py`, `backend/app/models.py` | `Store` port with `MemoryStore` and `SqlStore` adapters over six flat PostgreSQL tables. |
| Transport | `backend/app/main.py`, `backend/app/routers/` | REST and WebSocket surface: `read`, `workflow`, `demo`, `ws`. |
| Client | `frontend/src/` | Next.js App Router pages, shared components, Zustand store, typed API client and an offline fallback engine. |
| Infrastructure | `docker-compose.yml`, `database/`, `Makefile` | PostgreSQL + Redis containers, raw SQL schema, developer targets. |

The AI package is imported by the backend via `PYTHONPATH` (`PYTHONPATH=../ai:.` in the Makefile, `PYTHONPATH=/app:/app/ai` in `backend/Dockerfile`), so it has no packaging dependency on the web service.

## Data flow

### Primary mutation path

1. **Ingest.** An event arrives through a REST endpoint: `POST /events/scan` (RFID/QR), `POST /tasks` / `PATCH /tasks/{id}` (workforce), `POST /assets/adjust` (operator), `POST /demo/surge` (demand signal), or a simulator tick.
2. **Validate and delegate.** The router validates the Pydantic payload and calls the corresponding `OpsEngine` method (`backend/app/routers/workflow.py`).
3. **Apply the ledger change.** Under a coarse `threading.RLock`, the engine resolves the unit and validates the lifecycle transition (`SCAN_TRANSITIONS`, `TASK_FLOW` in `backend/app/services/engine.py`). Per-zone counters are then re-projected from the per-unit asset ledger by `derive_inventory` (`backend/app/services/ledger.py`) — the ledger is the source of truth.
4. **Refresh.** `OpsEngine.refresh()` runs the AI pipeline for every inventory cell: forecast demand (`DemandForecaster`), score risk (`RiskEngine`), and re-plan recommendations (`recommend_transfer`). Open plans that no longer hold are marked `dismissed` rather than deleted, preserving an audit trail. Results are persisted through the `Store` port.
5. **Assemble.** `OpsEngine.state()` builds the complete `DashboardState`: facility summary, wards, inventory, risks, open and historical recommendations, tasks, events and telemetry.
6. **Publish.** `OpsEngine.publish()` hands the full state to the `Hub`, which fans it out to all WebSocket clients with a bounded 1.5 s send timeout and evicts dead connections (`backend/app/services/broadcast.py`).

### Read and realtime path

- `GET` endpoints (`/facility`, `/inventory`, `/assets`, `/risks`, `/recommendations`, `/tasks`, `/events`, `/telemetry`) read from the same engine/store state.
- `/ws` sends the full state on connect, then serves `ping`/`pong`, on-demand `state` requests, and a heartbeat every 30 seconds of silence.
- Every router is mounted twice in `backend/app/main.py` — once bare and once under `/api` — so both path shapes work.

### Workforce task path

A task is created from an open recommendation, which moves the recommendation to `accepted`. The task state machine is `created → assigned → accepted → completed`, with `cancelled` reachable from any non-terminal state. Completing a task applies the physical transfer exactly once (guarded by idempotent PATCH handling): donor assets become available in the receiving zone, the ledger projection is recomputed, and the recommendation is marked `completed`. If the donor cannot fulfil the quantity, the task stays `accepted` and records the shortfall instead of closing a half-done transfer.

### Frontend fallback path

The Zustand store (`frontend/src/store/ops.ts`) opens the WebSocket and also polls REST every 5 seconds while the socket is not open. If the API is unreachable (each request aborts after 4 seconds), the store switches to demo mode and drives the UI from `seedDemoState` plus the TypeScript mirror of the risk and planning maths in `frontend/src/lib/domain.ts`. In live mode the client never patches state locally: it replaces its whole state with each pushed frame.

## Key abstractions

| Abstraction | Location | Purpose |
| --- | --- | --- |
| `Store` port + `Snapshot` | `backend/app/store/base.py` | Abstract persistence interface; `Snapshot` is the read model. `MemoryStore` and `SqlStore` must behave identically so the service layer never knows which is active. |
| `OpsEngine` | `backend/app/services/engine.py` | The only place telemetry, AI and workflow meet. Every public mutation ends in `refresh()` + `publish()` under one coarse lock. |
| `DashboardState` | `backend/app/schemas.py` (mirrored in `frontend/src/lib/types.ts`) | The complete client-facing read model, serialized with `model_dump(mode="json")` and pushed on every change. |
| `DemandForecaster` / `ForecastInput` / `ForecastResult` | `ai/trackwise_ai/forecast.py` | Two-stage demand: gradient-boosted routine consumption plus event surge, with a transparent heuristic fallback when no artifact is loaded. |
| `RiskEngine` / `RiskBreakdown` | `ai/trackwise_ai/risk.py` | Calibrated logistic coverage curve parameterized per category (midpoint and steepness live in the catalogue), producing score, band, confidence and drivers. |
| `recommend_transfer` / `Donor` / `RecommendationPlan` | `ai/trackwise_ai/recommend.py` | Solves for the smallest redistribution that brings the receiving ward below the target residual risk, re-proving it with the same risk model. |
| `Hub` | `backend/app/services/broadcast.py` | WebSocket fan-out isolated from the ingest path; one hub, many clients, fire-and-forget sends. |
| `TelemetryService` / `PROFILES` | `backend/app/services/telemetry.py` | Simulated 5G SA / LTE / Wi-Fi radio profiles; every ingest samples latency so the dashboard reports measured p50/p95 rather than a hard-coded badge. |
| `useOps` | `frontend/src/store/ops.ts` | Single Zustand store: live mode, demo fallback mode, WebSocket lifecycle, polling fallback and all user actions. |
| Client fallback engine | `frontend/src/lib/domain.ts` | TypeScript mirror of the risk/planning arithmetic so the prototype still demos when the API container is unavailable. |

## Directory structure rationale

```text
trackwise-ai/
├── ai/trackwise_ai/        # Pure-Python domain + ML package (catalog, forecast, risk, recommend, train)
├── ai/artifacts/           # Serialized demand model (demand_model.joblib)
├── backend/app/            # FastAPI service
│   ├── routers/            # Thin HTTP/WS surface: read, workflow, demo, ws
│   ├── services/           # OpsEngine, seed, ledger, telemetry, broadcast, simulator
│   ├── store/              # Store port + memory/SQL adapters
│   ├── config.py           # pydantic-settings, TRACKWISE_ env prefix
│   ├── db.py               # SQLAlchemy bootstrap with memory fallback
│   ├── models.py           # Six flat ORM tables
│   ├── schemas.py          # Shared Pydantic contracts
│   └── main.py             # App factory, lifespan, CORS, router mounts
├── backend/tests/          # pytest suite (API, consistency, ledger, realtime, seed, health)
├── frontend/src/           # Next.js 15 App Router control room
│   ├── app/                # Routes: /, /assets, /recommendations, /tasks, /digital-twin
│   ├── components/         # Shared UI (incl. ui/ primitives)
│   ├── lib/                # API client, types, offline engine, utils
│   └── store/              # Zustand store
├── database/               # schema.sql + init SQL for the Postgres container
├── demo/                   # Scripted demo drivers (run_demo.py, surge.py)
├── architecture/           # Mermaid source for the system diagram
├── presentation/           # Pitch deck and PITCH.md
├── assets/                 # Demo screenshots
└── docs/                   # Project documentation
```

The split follows one rule: domain knowledge has no infrastructure dependencies. `ai/` can be trained and tested without a web server or database; `backend/` composes it with storage and transport; `frontend/` consumes the API and duplicates only the arithmetic it must to survive an offline demo. The backend is further split by responsibility: routers translate HTTP, services orchestrate, store persists.

## Architectural constraints

- **Single process assumed.** Surge state, recommendation bookkeeping and WebSocket clients live in the `OpsEngine` instance and the `Hub` singleton. Running multiple uvicorn workers would split state and sockets; the prototype is designed for one process.
- **Coarse locking, not fine-grained.** `OpsEngine` serializes mutations with a `threading.RLock`; reads also take it so store access is atomic. This trades throughput for correctness at demo scale.
- **CPU-bound AI in the request path.** Forecast and planning run synchronously inside the mutation loop; that is acceptable for four zones and one category but would need a queue at hospital scale.
- **Duplicated domain catalogue.** Facility layout and calibration exist in both `ai/trackwise_ai/catalog.py` and `frontend/src/lib/domain.ts`. This is intentional: the offline fallback must not depend on the API. The trade-off is that calibration changes must be applied in both places.
- **String-matched error mapping.** Routers convert `ValueError` into HTTP 400, or 404 when the message contains "not found" (`backend/app/routers/workflow.py`). Simple, but couples messages to status codes.
- **Simulated radio layer.** `Ultra5G` telemetry is a profile table (`5g`, `4g`, `wifi`) sampled per event; it models latency, jitter and packet loss rather than a real radio stack.
- **No auth or rate limiting.** There is no authentication, authorization or API rate limiting in the prototype; CORS defaults to `*` (with credentials disabled when wildcard). TLS termination is a deployment concern.
- **Redis is provisioned but unused.** `docker-compose.yml` runs a Redis container and settings exist (`TRACKWISE_REDIS_URL`, `TRACKWISE_CACHE_ENABLED`), but no backend code imports a Redis client yet.

## Design principles

1. **One engine, two stores.** The UI cannot drift between database and demo modes because the service layer never talks to a database directly.
2. **Calibration in the catalogue.** Tuning a category never touches scoring code, and the same parameters drive risk, planning and the client mirror.
3. **No hidden AI.** Every recommendation ships with rationale, coverage arithmetic, risk before/after and confidence.
4. **Graceful degradation.** Missing model → heuristic; missing PostgreSQL → memory store; missing API → client engine. The demo survives an unreliable venue network.
5. **Push, don't poll.** WebSocket broadcast is the primary update path; REST polling is only the fallback.
