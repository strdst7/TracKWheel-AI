<!-- refreshed: 2026-12-07 -->
# Architecture

**Analysis Date:** 2026-12-07

## System Overview

```text
┌─────────────────────────────────────────────────────────────────────┐
│                    Hospital edge (simulated)                         │
│        RFID gates · QR handset scans · IoT asset tags                │
└──────────────────────────────┬──────────────────────────────────────┘
                               │ POST /api/events/scan
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                 FastAPI service  `backend/app/`                      │
│  ┌───────────────┐   ┌────────────────────────────────────────────┐  │
│  │ Routers       │   │ OpsEngine  `services/engine.py`            │  │
│  │ `routers/`    │──▶│  ingest → compute → plan → persist → push  │  │
│  │ read/workflow │   └──────┬───────────────┬─────────────────────┘  │
│  │ demo/ws       │          │               │                        │
│  └───────┬───────┘          ▼               ▼                        │
│          │          ┌──────────────┐ ┌───────────────────┐          │
│          │          │ AI package   │ │ Store port        │          │
│          │          │ `ai/         │ │ `store/base.py`   │          │
│          │          │ trackwise_ai`│ │  ├ MemoryStore    │          │
│          │          └──────────────┘ │  └ SqlStore ──▶ PG │          │
│          │                           └───────────────────┘          │
│          ▼  WebSocket fan-out                                       │
│   ┌──────────────┐                                                  │
│   │ Hub          │  `services/broadcast.py`                         │
│   └──────┬───────┘                                                  │
└──────────┼──────────────────────────────────────────────────────────┘
           │ WS /ws  (full DashboardState JSON)
           ▼
┌─────────────────────────────────────────────────────────────────────┐
│              Next.js 15 control room  `frontend/src/`                │
│  App Router pages  ──  Zustand store `store/ops.ts`  ──  `lib/api.ts`│
│  `/` `/assets` `/recommendations` `/tasks` `/digital-twin`            │
│  Offline fallback engine: `lib/domain.ts` (mirror of the AI maths)    │
└─────────────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Ops engine | Single mutation loop: ingest → recompute demand/risk → re-plan → persist → broadcast | `backend/app/services/engine.py` |
| Store port | Abstract persistence interface plus `Snapshot` read model | `backend/app/store/base.py` |
| MemoryStore | In-process adapter used for offline demos and fallback | `backend/app/store/memory.py` |
| SqlStore | SQLAlchemy 2.0 + PostgreSQL adapter, six flat tables | `backend/app/store/sql.py` |
| Store factory | Chooses postgres vs memory, falls back on connection failure | `backend/app/store/__init__.py` |
| DB bootstrap | Creates engine/tables, returns `False` when Postgres is unreachable | `backend/app/db.py` |
| ORM models | SQLAlchemy row classes for the six tables | `backend/app/models.py` |
| Pydantic contracts | Shared request/response/domain models (`DashboardState`, `Task`, `Recommendation`, …) | `backend/app/schemas.py` |
| Read router | GET endpoints for facility, inventory, assets, risks, recommendations, tasks, events, telemetry | `backend/app/routers/read.py` |
| Workflow router | Write endpoints: tasks, RFID/QR scan ingest, ad-hoc predict | `backend/app/routers/workflow.py` |
| Demo router | Surge, reset, network-profile switching | `backend/app/routers/demo.py` |
| WebSocket router | `/ws` connect, initial state push, heartbeat, ping/state commands | `backend/app/routers/ws.py` |
| Broadcast hub | Fan-out to all WS clients with bounded send timeout and dead-client eviction | `backend/app/services/broadcast.py` |
| Telemetry | Simulated 5G SA / LTE / Wi-Fi profiles, latency sampling, loop latency | `backend/app/services/telemetry.py` |
| Seeder | Initial inventory, assets, tasks and events from the catalogue | `backend/app/services/seed.py` |
| Engine accessor | Process-wide `OpsEngine` singleton (+ reset helper) | `backend/app/deps.py` |
| Settings | Pydantic-settings config, all env-overridable with `TRACKWISE_` prefix | `backend/app/config.py` |
| Domain catalogue | Facility layout, clinical categories, calibration, seed stock | `ai/trackwise_ai/catalog.py` |
| Forecaster | Two-stage demand (routine model + event surge), artifact loading, heuristic fallback | `ai/trackwise_ai/forecast.py` |
| Risk engine | Calibrated logistic coverage curve, bands, confidence, facility health | `ai/trackwise_ai/risk.py` |
| Planner | Donor surplus, minimal safe transfer, confidence, rationale | `ai/trackwise_ai/recommend.py` |
| Training | Synthetic 90-day dataset, model fit, metrics, risk validation | `ai/trackwise_ai/train.py` |
| Frontend store | Zustand store: live mode, demo fallback mode, WebSocket + polling | `frontend/src/store/ops.ts` |
| Frontend API client | Typed fetch wrapper with 4s timeout | `frontend/src/lib/api.ts` |
| Client fallback engine | TypeScript mirror of risk + planning maths for offline demo | `frontend/src/lib/domain.ts` |
| Shared TS types | Mirrors of the Pydantic contracts | `frontend/src/lib/types.ts` |
| App shell | Sidebar navigation, demo bar, global notice handling | `frontend/src/components/app-shell.tsx` |

## Pattern Overview

**Overall:** Layered service architecture with a hexagonal storage port and push-based read models.

**Key Characteristics:**
- One orchestrating service (`OpsEngine`) owns every mutation; routers are thin wrappers.
- Persistence is behind an abstract `Store` port with interchangeable adapters (`MemoryStore`, `SqlStore`).
- The AI package is pure Python with no web dependencies; the backend imports it via `PYTHONPATH` (`Makefile`, `backend/Dockerfile` sets `PYTHONPATH=/app:/app/ai`).
- Every write recomputes the full risk/planning state and broadcasts the complete `DashboardState` over WebSocket — clients never patch state locally in live mode.
- Graceful-degradation ladder: missing model → heuristic; missing Postgres → memory store; missing API → client-side engine (`frontend/src/lib/domain.ts`).

## Layers

**Domain / AI layer:**
- Purpose: Pure domain knowledge and inference arithmetic.
- Location: `ai/trackwise_ai/`
- Contains: `catalog.py` (facility, categories, calibration), `forecast.py`, `risk.py`, `recommend.py`, `train.py`.
- Depends on: numpy/scikit-learn/joblib only (no FastAPI, no DB).
- Used by: `backend/app/services/engine.py`, `backend/app/services/seed.py`, `backend/app/main.py` (catalogue in `/api/meta`).

**Service / orchestration layer:**
- Purpose: The mutation loop, seeding, telemetry simulation, WS fan-out.
- Location: `backend/app/services/`
- Contains: `engine.py` (684 lines), `seed.py`, `telemetry.py`, `broadcast.py`.
- Depends on: the AI package, the store port, Pydantic schemas.
- Used by: routers via `get_engine()` (`backend/app/deps.py`).

**Storage layer:**
- Purpose: Persistence behind a stable interface.
- Location: `backend/app/store/`
- Contains: `base.py` (port + `Snapshot`), `memory.py`, `sql.py`, factory in `__init__.py`.
- Depends on: `app.schemas`, `app.models`, `app.db`.
- Used by: `OpsEngine` only.

**Transport / API layer:**
- Purpose: HTTP and WebSocket surface.
- Location: `backend/app/main.py`, `backend/app/routers/`
- Contains: `read.py`, `workflow.py`, `demo.py`, `ws.py`.
- Depends on: `app.deps`, `app.schemas`, `app.services`.
- Used by: the Next.js frontend and `demo/` scripts.

**Client UI layer:**
- Purpose: Operations control room.
- Location: `frontend/src/`
- Contains: App Router pages (`app/`), shared components (`components/`, `components/ui/`), Zustand store (`store/ops.ts`), API client and offline engine (`lib/`).
- Depends on: backend REST + WebSocket (or its local fallback engine).
- Used by: the browser.

## Data Flow

### Primary Mutation Path (RFID / QR scan)

1. `POST /api/events/scan` → `scan()` in `backend/app/routers/workflow.py:40`.
2. `OpsEngine.ingest()` (`backend/app/services/engine.py:575`): samples radio telemetry, mutates the inventory cell, saves it through the store, logs an event.
3. `OpsEngine.refresh()` (`backend/app/services/engine.py:230`), under `threading.RLock`:
   - `store.snapshot().inventory` → `_compute()` (`engine.py:117`) runs `DemandForecaster.forecast()` and `RiskEngine.score()` per cell;
   - `store.save_risks(cells)`;
   - `_plan()` (`engine.py:166`) calls `recommend_transfer()` per at-risk cell and dismisses stale open plans;
   - `store.save_recommendations(plans)`;
   - `state()` assembles the full `DashboardState`.
4. `OpsEngine.publish()` (`engine.py:332`) → `Hub.broadcast()` (`backend/app/services/broadcast.py:37`).
5. Frontend `useOps` WebSocket `onmessage` (`frontend/src/store/ops.ts:77`) replaces the Zustand state.

### Startup Path

1. `uvicorn app.main:app` loads `backend/app/main.py`; the `lifespan` handler (`main.py:19`) calls `get_engine()`.
2. `get_engine()` (`backend/app/deps.py:10`) → `get_store()` (`backend/app/store/__init__.py:14`): `TRACKWISE_STORE=memory` → `MemoryStore`; otherwise `db.init_engine()` and `SqlStore`, falling back to `MemoryStore` when Postgres is unreachable.
3. `OpsEngine.bootstrap()` (`engine.py:76`) seeds the store (`services/seed.py`), refreshes and publishes.

### Read Path

`GET /api/facility` → `engine.state()` (`engine.py:242`) → `_assemble()` (`engine.py:247`) builds `DashboardState` from a store snapshot (risks sorted by score, open recommendations sorted by priority/risk, wards derived from `LOCATIONS`, facility summary, telemetry stats). Other read endpoints (`backend/app/routers/read.py`) either reuse `state()` or read the store snapshot directly.

### Workforce Task Path

1. `POST /api/tasks` → `OpsEngine.create_task()` (`engine.py:419`): builds a `Task` from the recommendation (or explicit payload), marks the recommendation `accepted`, logs, refreshes, publishes.
2. `PATCH /api/tasks/{id}` → `OpsEngine.update_task()` (`engine.py:470`): validates transitions against `TASK_FLOW` (`engine.py:53`); on `completed` runs `_apply_transfer()` (`engine.py:520`) which moves inventory between donor and target cells exactly once and marks the recommendation `completed`.

### Frontend Fallback Path

1. `useOps.init()` (`frontend/src/store/ops.ts:69`) calls `api.state()` (`frontend/src/lib/api.ts:30`).
2. On failure it switches to `mode: "demo"` with `seedDemoState()` from `frontend/src/lib/domain.ts` (`ops.ts:105`).
3. In live mode, a 5-second poll runs only while the WebSocket is not open (`ops.ts:100-104`); the socket reconnects with a 4-second backoff (`ops.ts:91-96`).

**State Management:**
- Backend: in-process singletons plus `OpsEngine` in-memory fields (`surges`, `_last_state`, `_moved_units`) guarded by an `RLock`. State is not shared across workers.
- Frontend: a single Zustand store (`useOps`) with module-level `socket`, `retry`, `poll` handles in `frontend/src/store/ops.ts`.

## Key Abstractions

**Store port + Snapshot:**
- Purpose: Decouple the engine from persistence so memory and Postgres behave identically.
- Examples: `backend/app/store/base.py`, implemented by `backend/app/store/memory.py` and `backend/app/store/sql.py`.
- Pattern: Abstract base class (port) with two adapters; a `Snapshot` dataclass is the read model.

**OpsEngine:**
- Purpose: The only place where telemetry, AI and workflow meet.
- Examples: `backend/app/services/engine.py`.
- Pattern: Orchestrator/facade with a coarse-grained lock; every public mutation ends in `refresh()` + `publish()`.

**DashboardState:**
- Purpose: Complete client-facing read model pushed on every change.
- Examples: defined in `backend/app/schemas.py`, mirrored in `frontend/src/lib/types.ts`.
- Pattern: Pydantic v2 DTO serialized with `model_dump(mode="json")`.

**Forecast / Risk / Plan value objects:**
- Purpose: Auditable AI outputs with contributions and drivers.
- Examples: `ForecastInput`/`ForecastResult` (`ai/trackwise_ai/forecast.py:44-74`), `RiskBreakdown` (`ai/trackwise_ai/risk.py:36`), `Donor` + `recommend_transfer` (`ai/trackwise_ai/recommend.py`).
- Pattern: Frozen dataclasses with `as_dict()` serializers.

**Network profile:**
- Purpose: Simulated radio layer behind a single telemetry service.
- Examples: `PROFILES` and `TelemetryService` in `backend/app/services/telemetry.py:24-109`.
- Pattern: Strategy table keyed by profile name, module-level singleton.

**Hub:**
- Purpose: WebSocket fan-out isolated from the ingest path.
- Examples: `backend/app/services/broadcast.py`.
- Pattern: Observer/fan-out with per-client 1.5s send timeout.

## Entry Points

**FastAPI application:**
- Location: `backend/app/main.py`
- Triggers: `uvicorn app.main:app` (Makefile, Docker `CMD`)
- Responsibilities: lifespan bootstrap, CORS, router registration (each router mounted at both `/` and `/api`), `/health`, `/api/meta`.

**Next.js application:**
- Location: `frontend/src/app/layout.tsx` (root layout, wraps everything in `AppShell`)
- Routes: `/` (`page.tsx`), `/assets`, `/recommendations`, `/tasks`, `/digital-twin`
- Triggers: `npm run dev` / `next start`; the Next config rewrites `/api/:path*` to the backend (`frontend/next.config.ts:8-13`).

**Demo drivers:**
- Location: `demo/run_demo.py`, `demo/surge.py`
- Triggers: `python3 demo/run_demo.py`, `make demo`
- Responsibilities: Drive the whole shortage-prevention story over the REST API with assertions.

**Training CLI:**
- Location: `ai/trackwise_ai/train.py`
- Triggers: `python -m trackwise_ai.train --out ./artifacts` (`make train`), or `backend/entrypoint.sh` when the artifact is missing.

## Architectural Constraints

- **Threading:** FastAPI async event loop for HTTP/WS handlers; `OpsEngine` serializes mutations with `threading.RLock` (`engine.py:71`); `Hub` uses `asyncio.Lock`; `SqlStore` uses synchronous SQLAlchemy sessions (`backend/app/store/sql.py`).
- **Global state:** module-level singletons `_engine` (`backend/app/deps.py`), `_store` (`backend/app/store/__init__.py`), `hub` (`backend/app/services/broadcast.py`), `telemetry` plus `_rng`/`_samples` (`backend/app/services/telemetry.py`); frontend `socket`/`retry`/`poll` (`frontend/src/store/ops.ts`).
- **Single-process assumption:** surge state and recommendation bookkeeping live only in the `OpsEngine` instance; running multiple uvicorn workers would split state and WebSocket clients.
- **Python path coupling:** `backend` imports `trackwise_ai` from `ai/`; both the Makefile and the backend Dockerfile set `PYTHONPATH` accordingly.
- **Circular imports:** none observed; `app.store` defers `from app import db` into `get_store()` (`backend/app/store/__init__.py:25`) to keep import order safe.
- **Degradation ladder:** model → heuristic (`forecast.py:97-112`), Postgres → memory (`store/__init__.py:27-34`), API → client engine (`ops.ts:105-107`).

## Anti-Patterns

### Duplicated domain catalogue across languages

**What happens:** Facility layout, categories and risk calibration exist twice: `ai/trackwise_ai/catalog.py` and `frontend/src/lib/domain.ts` (`CATEGORIES` at line 33, `LOCATIONS` at line 58).
**Why it's wrong:** The offline demo engine can silently drift from the real engine; changing a midpoint or a category in Python does not update the TypeScript mirror.
**Do this instead:** Keep `frontend/src/lib/domain.ts` as a thin mirror and update both files together, or generate the TypeScript constants from the Python catalogue.

### Global mutable singletons instead of dependency injection

**What happens:** `get_engine()`/`get_store()` cache module-level objects, and `hub`/`telemetry` are module singletons (`backend/app/deps.py:7`, `backend/app/store/__init__.py:11`, `backend/app/services/broadcast.py:54`, `backend/app/services/telemetry.py:109`).
**Why it's wrong:** Tests must use `reset_engine()`/`reset_store()`; state leaks between test cases and across app instances.
**Do this instead:** Attach these to `app.state` in the lifespan and inject them through router dependencies; keep the singletons only for the zero-config demo path.

### CPU-bound AI work inside async handlers

**What happens:** Async route handlers (`backend/app/routers/workflow.py:22-44`) call synchronous `OpsEngine` methods that run forecasting, risk scoring and planning for every inventory cell while holding a thread lock.
**Why it's wrong:** At demo scale it is fine, but under concurrent scans the event loop stalls and WebSocket heartbeats can miss.
**Do this instead:** If load grows, run `refresh()` in a thread pool (`run_in_executor`/`anyio.to_thread`) or move recomputation to a background worker.

### String-matched error mapping

**What happens:** The engine raises plain `ValueError` for both "not found" and invalid input; `patch_task` decides the HTTP status with `404 if "not found" in message else 400` (`backend/app/routers/workflow.py:35`).
**Why it's wrong:** Any rewording of an error message silently changes the API status code.
**Do this instead:** Define typed exceptions (e.g. `NotFoundError`, `InvalidTransition`) and map them explicitly in the routers.

### Every router mounted twice

**What happens:** `main.py:47-49` includes each router at `/` and again at `/api`, so every endpoint exists at two paths.
**Why it's wrong:** Doubles the OpenAPI surface, and clients can depend on the unprefixed variants that exist only for convenience.
**Do this instead:** Mount once under `/api` (the frontend, demo scripts and docs all use `/api`), or keep the alias documented deliberately.

## Error Handling

**Strategy:** Optimistic degradation at the boundaries; exceptions only for invalid client input.

**Patterns:**
- Routers translate `ValueError` into `HTTPException` 400/404 (`backend/app/routers/workflow.py`, `demo.py`).
- Storage falls back to memory instead of failing startup (`backend/app/db.py:43`, `backend/app/store/__init__.py:32`).
- Model artifact load failures degrade to the heuristic (`ai/trackwise_ai/forecast.py:110`).
- WebSocket loop swallows transport errors and logs at info level (`backend/app/routers/ws.py:34-38`).
- Frontend fetch aborts after 4 seconds (`frontend/src/lib/api.ts:10`) and the store switches to demo mode on failure (`frontend/src/store/ops.ts:105`).

## Cross-Cutting Concerns

**Logging:** Standard library `logging` with namespaced loggers (`trackwise`, `trackwise.engine`, `trackwise.store`, `trackwise.ws`), configured once in `backend/app/main.py:14`.
**Validation:** Pydantic v2 models in `backend/app/schemas.py` for every request and response; TypeScript mirrors in `frontend/src/lib/types.ts`.
**Authentication:** None in the MVP (documented gap in `docs/ARCHITECTURE.md`); CORS is configured from `TRACKWISE_CORS_ORIGINS` (`backend/app/main.py:39-45`).

---

*Architecture analysis: 2026-12-07*
