# Architecture — TrackWise AI

## System view

```mermaid
flowchart TB
    subgraph Edge["Hospital edge — Ultra5G slice"]
        RFID[RFID gates]
        QR[QR handset scans]
        IOT[IoT asset tags]
    end

    subgraph API["FastAPI service"]
        REST[REST routers]
        WS[WebSocket hub]
        ENG[Ops engine]
        AI[Demand forecaster · Risk engine · Planner]
        TEL[Network telemetry]
    end

    subgraph Data["Persistence"]
        PG[(PostgreSQL)]
        MEM[(In-memory fallback)]
    end

    subgraph UI["Next.js control room"]
        DASH[Dashboard]
        INV[Inventory]
        REC[Recommendations]
        TASK[Workforce]
        TWIN[Digital twin]
    end

    RFID --> REST
    QR --> REST
    IOT --> REST
    REST --> ENG
    ENG --> AI
    AI --> ENG
    ENG --> TEL
    ENG --> PG
    ENG -.-> MEM
    ENG --> WS
    WS --> DASH & INV & REC & TASK & TWIN
    DASH & REC & TWIN -->|dispatch / accept| REST
    TASK -->|advance status| REST
```

## Components

| Layer | Location | Responsibility |
| --- | --- | --- |
| Domain catalogue | `ai/trackwise_ai/catalog.py` | Facility layout, categories, conversion rates, safety stock, seed stock |
| Forecaster | `ai/trackwise_ai/forecast.py` | Routine + event demand, feature construction, artifact loading |
| Risk engine | `ai/trackwise_ai/risk.py` | Logistic coverage curve, bands, confidence, facility health |
| Planner | `ai/trackwise_ai/recommend.py` | Donor surplus, minimal safe transfer, confidence, rationale |
| Training | `ai/trackwise_ai/train.py` | Synthetic dataset, model fit, metrics, risk validation |
| Ops engine | `backend/app/services/engine.py` | The single mutation loop: ingest → compute → plan → persist → publish |
| Stores | `backend/app/store/` | Identical semantics over PostgreSQL and memory |
| Telemetry | `backend/app/services/telemetry.py` | Simulated 5G / LTE / Wi-Fi profiles and per-event latency |
| Routers | `backend/app/routers/` | Read, workflow, demo and WebSocket endpoints |
| UI | `frontend/src/` | App-router pages, shared components, Zustand store, offline engine |

## The mutation loop

Every write endpoint funnels through the same sequence:

```
ingest event
  → recompute forecast for every affected cell
  → score risk on the calibrated curve
  → re-plan recommendations (open plans that no longer hold are dismissed)
  → persist the snapshot
  → push the full state to all WebSocket clients
```

This is why the dashboard, inventory, recommendations, workforce and digital twin never disagree.

## Recommendation lifecycle

```mermaid
stateDiagram-v2
    [*] --> open: AI plan created
    open --> accepted: dispatcher creates task
    open --> dismissed: condition no longer holds
    accepted --> completed: technician confirms transfer
    completed --> [*]
```

A completed task applies the physical transfer exactly once:

- donor `available` and `total` decrease by `quantity`,
- target `available` and `total` increase by `quantity`,
- target `last_scan_at` is refreshed from the confirming RFID event,
- the recommendation is marked `completed` and `shortage_prevented` increments.

## Task state machine

```
created → assigned → accepted → completed
    └──────────┴──────────┴──────→ cancelled
```

Illegal transitions are rejected with `400`. Unknown tasks return `404`.

## Storage

`backend/app/store/base.py` defines the port. Two implementations satisfy it:

- **SqlStore** — SQLAlchemy 2.0 + PostgreSQL; six flat tables (`inventory`, `assets`, `risk_assessments`, `recommendations`, `tasks`, `events`).
- **MemoryStore** — process memory for offline demos, tests and judges' laptops.

`get_store()` tries PostgreSQL when `TRACKWISE_STORE=postgres` (the default) and falls back to memory if the database is unreachable. The UI's local engine is a third fallback if the API itself is down.

## Realtime transport

- `/ws` sends the full dashboard state on connect.
- Every mutation broadcasts `{type: "state", notice, data}`.
- 30-second heartbeat keeps proxies from closing the socket.
- The client reconnects with a 4-second backoff and polls REST while the socket is unavailable.

## Configuration

All runtime settings are environment-overridable (`backend/app/config.py`):

| Variable | Default | Notes |
| --- | --- | --- |
| `TRACKWISE_STORE` | `postgres` | `memory` for a zero-dependency demo |
| `TRACKWISE_DATABASE_URL` | `postgresql+psycopg://trackwise:trackwise@db:5432/trackwise` | SQLAlchemy URL |
| `TRACKWISE_AI_ARTIFACTS` | `/app/ai/artifacts` | Directory containing `demand_model.joblib` |
| `TRACKWISE_NETWORK_PROFILE` | `5g` | Initial simulated radio profile |
| `TRACKWISE_CORS_ORIGINS` | `*` | Comma-separated origins |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Browser → API base |
| `BACKEND_INTERNAL_URL` | `http://localhost:8000` | Next.js rewrite target |

## Design decisions

1. **One engine, two stores.** The UI cannot drift between database and demo modes because the service layer never talks to a database directly.
2. **Calibration in the catalogue.** Tuning a category never touches scoring code, and the same parameters drive risk, recommendations and the client fallback.
3. **No hidden AI.** Every recommendation ships with rationale, coverage arithmetic and confidence.
4. **Graceful degradation.** Missing model → heuristic; missing database → memory; missing API → client engine. The demo survives an unreliable venue network.
5. **Push, don't poll.** The WebSocket broadcast is the primary update path; polling is only a fallback.

## Security and production gaps (known)

- No authentication or role-based access control in the MVP.
- No PHI is processed; inventory and asset data only.
- No audit export or retention policy yet.
- TLS termination and API rate limiting are deployment concerns, not implemented in the prototype.
