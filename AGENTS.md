<!-- GSD:project-start source:PROJECT.md -->
## Project

**TrackWise AI**

TrackWise AI is an AI-powered hospital resource shortage prevention platform. It combines real-time asset tracking over Ultra5G with demand forecasting and calibrated risk scoring to recommend the exact redistribution of equipment, then coordinates the workforce task that carries it out. v1 of the rebuild focuses on wheelchairs across four hospital zones, with a live digital twin and a pitch-ready demo.

**Core Value:** Predict shortages before they happen and coordinate the action that prevents them, so no patient waits while staff search for equipment the hospital already owns.

### Constraints

- **Event**: AI NXT 2026 hackathon deadline and pitch format (5 min + 3 min Q&A) — shapes scope.
- **Submission**: Deck (8–10 slides) + AI tool usage proof (CodeBuddy/WorkBuddy) + demo link by 10 Dec 2026, 12:00 noon.
- **Network**: Ultra5G is the connectivity story; the rebuild must integrate a real 5G / MEC path, not just label a simulated profile.
- **Data**: No real patient data; hospital telemetry is simulated or synthetic.
- **Location**: Rebuild happens in `/Users/vstrdvst/trackwise-ai`; the existing implementation is replaced.
- **Verification**: Every v1 claim in the pitch must be demonstrable in the working prototype.
<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->
## Technology Stack

## Languages
- Python 3.10+ (local dev; container uses 3.13 via `backend/Dockerfile`) - FastAPI backend, AI/ML engine, demo drivers. Code uses `X | None` unions and `from __future__ import annotations`, which requires 3.10+.
- TypeScript 5.8 - Next.js frontend (`frontend/src/`), strict mode (`frontend/tsconfig.json`).
- SQL (PostgreSQL dialect) - schema in `database/schema.sql`, ORM models in `backend/app/models.py`.
- CSS - Tailwind CSS 4 with `@theme` tokens in `frontend/src/app/globals.css`.
- HTML - presentation deck `presentation/deck.html`.
## Runtime
- Python interpreter for API + AI package (`backend/app/`, `ai/trackwise_ai/`).
- Node.js 20+ (dev) / Node 22 (container, `frontend/Dockerfile`) for the Next.js app.
- macOS dev environment observed; no platform-specific code.
- pip / venv - `backend/requirements.txt` (unpinned ranges, no lockfile).
- npm - `frontend/package.json` (no `package-lock.json`, `yarn.lock` or `pnpm-lock.yaml` committed).
## Frameworks
- FastAPI `>=0.115,<1.0` - REST + WebSocket API (`backend/app/main.py`).
- Uvicorn `[standard] >=0.30,<1.0` - ASGI server (`backend/entrypoint.sh`, `Makefile`).
- Pydantic `>=2.9,<3.0` + pydantic-settings `>=2.5,<3.0` - request/response schemas (`backend/app/schemas.py`) and env config (`backend/app/config.py`).
- SQLAlchemy `>=2.0,<3.0` + psycopg `[binary] >=3.2,<4.0` - PostgreSQL persistence (`backend/app/db.py`, `backend/app/store/sql.py`).
- Next.js `15.3.9` (App Router, `output: "standalone"`) + React `19.1` - frontend (`frontend/src/app/`, `frontend/next.config.ts`).
- Zustand `4.5.7` - client state store with offline fallback engine (`frontend/src/store/ops.ts`).
- Tailwind CSS `4.1` via `@tailwindcss/postcss` - styling (`frontend/postcss.config.mjs`).
- XGBoost `>=2.1,<4.0` - preferred regressor for demand forecasting (`ai/trackwise_ai/train.py`).
- scikit-learn `>=1.5,<2.0` - `HistGradientBoostingRegressor` fallback when XGBoost is unavailable.
- NumPy `>=1.26,<3.0` - feature arrays and metrics.
- joblib `>=1.4,<2.0` - model artifact serialization (`ai/artifacts/demand_model.joblib`).
- pandas `>=2.2,<3.0` - declared in `backend/requirements.txt` but not imported anywhere in the codebase.
- pytest `>=8.0,<9.0` - test framework for `backend/tests/` (6 test modules: `test_api.py`, `test_consistency.py`, `test_health.py`, `test_ledger.py`, `test_realtime.py`, `test_seed.py`), declared in `backend/requirements-dev.txt`; `Makefile` target `test` runs `cd backend && .venv/bin/python -m pytest -q`.
- Docker Compose - orchestrates `db` (postgres:16-alpine), `cache` (redis:7-alpine), `backend`, `frontend` (`docker-compose.yml`).
- Multi-stage Docker builds - `backend/Dockerfile` (python:3.13-slim) and `frontend/Dockerfile` (node:22-alpine, Next.js standalone).
- Makefile - `up`, `down`, `logs`, `backend`, `frontend`, `train`, `test`, `reset`, `demo` targets (`Makefile`).
## Key Dependencies
- `fastapi` / `uvicorn` - the entire API surface (REST + `/ws`).
- `sqlalchemy` + `psycopg` - PostgreSQL store; the app falls back to an in-memory store when the DB is unreachable (`backend/app/store/__init__.py`).
- `xgboost` / `scikit-learn` / `joblib` - demand model training and loading (`ai/trackwise_ai/forecast.py`, `ai/trackwise_ai/train.py`).
- `next` / `react` / `zustand` - control-room UI and its client-side fallback engine (`frontend/src/lib/domain.ts`).
- `redis >=5.0,<6.0` - declared in `backend/requirements.txt` and deployed in `docker-compose.yml` (`cache` service), but no backend code imports it; only `TRACKWISE_REDIS_URL` / `TRACKWISE_CACHE_ENABLED` exist in `backend/app/config.py`.
- `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge` - frontend UI utilities (`frontend/package.json`).
## Configuration
- Backend reads env vars with prefix `TRACKWISE_` through pydantic-settings, optionally from `.env` (`backend/app/config.py`). Key vars: `TRACKWISE_STORE` (`postgres` default | `memory`), `TRACKWISE_DATABASE_URL`, `TRACKWISE_REDIS_URL`, `TRACKWISE_CACHE_ENABLED`, `TRACKWISE_AI_ARTIFACTS`, `TRACKWISE_NETWORK_PROFILE` (`5g` | `4g` | `wifi`), `TRACKWISE_CORS_ORIGINS`, `TRACKWISE_SEED_ON_START`, `TRACKWISE_ENVIRONMENT`.
- Frontend: `NEXT_PUBLIC_API_URL` (browser → API, default `http://localhost:8000`), `NEXT_PUBLIC_WS_URL` (optional WS override), `BACKEND_INTERNAL_URL` (Next.js rewrite target in `frontend/next.config.ts`).
- `.env.example` exists at the repo root as a template; `.env` and `.env.local` are gitignored (contents not inspected).
- `docker-compose.yml` - Postgres exposed on host port `5433`, Redis on `6380`, API `8000`, web `3000`.
- `frontend/next.config.ts` - standalone output, `/api/:path*` rewrite to the backend, `/docs-api` rewrite to FastAPI docs.
- `frontend/tsconfig.json` - strict TypeScript, path alias `@/*` → `./src/*`.
- No `next-env` lint/prettier/eslint configuration files were detected at the repo root (ESLint/Biome/Prettier not configured).
## Platform Requirements
- Python 3.10+, Node 20+ (per `README.md`); Docker optional.
- `PYTHONPATH` so the backend can import `trackwise_ai`: the Makefile `backend` target sets `PYTHONPATH=../ai:.` and `backend/Dockerfile` sets `PYTHONPATH=/app:/app/ai`.
- Postgres/Redis only when running the Docker path; the zero-dependency demo runs with `TRACKWISE_STORE=memory`.
- Container images only (`backend/Dockerfile`, `frontend/Dockerfile`); no cloud hosting target is declared.
- No TLS termination, auth, or rate limiting implemented.
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

## Naming Patterns
- Python modules: `snake_case` (`backend/app/store/memory.py`, `ai/trackwise_ai/forecast.py`). Packages are directories with `__init__.py` that re-export via `__all__` (`backend/app/store/__init__.py`, `ai/trackwise_ai/__init__.py`).
- TypeScript components: `kebab-case` (`frontend/src/components/task-card.tsx`, `frontend/src/components/event-feed.tsx`). UI primitives use a single lowercase word (`frontend/src/components/ui/button.tsx`, `badge.tsx`, `card.tsx`).
- Next.js App Router files use the framework-mandated names `page.tsx` and `layout.tsx` (`frontend/src/app/tasks/page.tsx`, `frontend/src/app/layout.tsx`).
- TS libraries/stores: lowercase (`frontend/src/lib/api.ts`, `frontend/src/lib/utils.ts`, `frontend/src/store/ops.ts`).
- Python: verb-first `snake_case` (`get_engine`, `save_inventory`, `recommend_transfer`, `risk_band`). Internal helpers are prefixed with a single underscore (`_compute`, `_plan`, `_demand_for` in `backend/app/services/engine.py`; `_task_row` in `backend/app/store/sql.py`).
- TypeScript: `camelCase` (`computeState`, `seedDemoState`, `bandTone`, `withEvents`). Store actions are verbs (`triggerSurge`, `advanceTask`, `dismissNotice`) in `frontend/src/store/ops.ts`.
- Python: `snake_case`. Short domain loop names are preferred (`item`, `cell`, `rec`, `task`, `loc`, `cat`) in `backend/app/services/engine.py`.
- TypeScript: `camelCase` for locals, but API-shaped data fields stay `snake_case` to mirror the backend JSON (`location_id`, `risk_before`, `expected_demand`) as defined in `frontend/src/lib/types.ts`.
- Module constants: `UPPER_SNAKE` in both languages (`TASK_FLOW`, `FEATURE_NAMES`, `HEALTHY_MAX` in Python; `NAV`, `STEPS`, `PRIORITY_TONE`, `SEED_STOCK` in `frontend/src/components/task-card.tsx` and `frontend/src/lib/domain.ts`).
- Python: `PascalCase` classes for Pydantic models and SQLAlchemy rows (`DashboardState`, `RiskCell` in `backend/app/schemas.py`; `AssetRow`, `InventoryRow` in `backend/app/models.py`) and dataclasses (`Category`, `Location` in `ai/trackwise_ai/catalog.py`; `ForecastResult`, `RiskBreakdown`, `RecommendationPlan`).
- String-union aliases are `PascalCase` `Literal`s declared at the top of the schema module: `TaskStatus`, `RiskBand` (`backend/app/schemas.py:10-11`).
- TypeScript: `PascalCase` `interface`/`type` (`DashboardState`, `RiskCell`, `TaskStatus`, `RiskBand`) in `frontend/src/lib/types.ts`.
## Code Style
- No formatter is configured in the repository: there is no `.prettierrc`, `eslint.config.*`, `biome.json`, `.editorconfig`, `ruff.toml`, `pyproject.toml`, `setup.cfg` or `mypy.ini`.
- Python (observed convention): 4-space indentation, double quotes, trailing commas in multi-line calls, two blank lines between top-level definitions. Lines are mostly under ~120 characters; no strict limit is enforced (`backend/app/services/engine.py` has some long lines).
- TypeScript (observed convention): 2-space indentation, double quotes, semicolons, trailing commas, long Tailwind `className` strings (Prettier-style output without a Prettier config).
- Every Python module (except trivial `__init__` re-exports) starts with `from __future__ import annotations` (`backend/app/main.py:1`, `ai/trackwise_ai/risk.py:17`, `demo/run_demo.py:12`).
- Time is always timezone-aware UTC: `datetime.now(timezone.utc)` via local `_now()` / `utcnow()` helpers (`backend/app/services/engine.py:78`, `backend/app/schemas.py:14-15`). Never naive datetimes.
- TypeScript is checked by the compiler only: `"strict": true` in `frontend/tsconfig.json:7`, run with `npm run typecheck` (`tsc --noEmit`) from `frontend/package.json:9`.
- Python has no configured linter/type checker. Type hints are comprehensive and `# type: ignore[arg-type]` is used sparingly (5 occurrences, e.g. `backend/app/services/engine.py:169`).
- No pre-commit hooks or CI lint stage exist.
## Import Organization
- `@/*` maps to `./src/*` (`frontend/tsconfig.json:17`). All cross-directory imports in the frontend use it; relative imports appear only within `lib` (`frontend/src/lib/api.ts:1`).
- Absolute imports only inside the backend (`from app.store.memory import MemoryStore`), never relative.
- Local (function-scope) imports are used deliberately to keep optional dependencies lazy: `from app.models import Base` inside `init_engine` (`backend/app/db.py:36`), `from app.store.sql import SqlStore` inside `get_store` (`backend/app/store/__init__.py:28`), `import joblib` inside `_load`/`main` (`ai/trackwise_ai/forecast.py:104`, `ai/trackwise_ai/train.py:191`).
- Type-only imports in TS use `import type` (`frontend/src/lib/api.ts:1`, `frontend/src/components/task-card.tsx:8`).
## Error Handling
- The service layer raises `ValueError` with a human-readable message; routers translate it to HTTP:
- 404 vs 400 is decided by inspecting the message: `code = 404 if "not found" in message else 400` (`backend/app/routers/workflow.py:37`).
- Illegal workflow transitions are guarded by the `TASK_FLOW` state machine (`backend/app/services/engine.py:58-64`) and raise `ValueError(f"illegal transition ...")` (`backend/app/services/engine.py:684-685`).
- Graceful degradation for optional infrastructure uses broad `except Exception` plus logging, never a crash: PostgreSQL fallback to memory (`backend/app/db.py:43-47`), missing/broken model artifact to heuristic (`ai/trackwise_ai/forecast.py:110-112`), WebSocket transport errors (`backend/app/routers/ws.py:36-37`, `backend/app/services/broadcast.py:44-47`).
- Validation errors in routers raise `HTTPException` directly (`backend/app/routers/demo.py:24, 49`).
- A single `request<T>` fetch wrapper throws on non-OK responses with status and a truncated body (`frontend/src/lib/api.ts:10-28`); every call has a 4 s `AbortController` timeout.
- Zustand actions catch failures and degrade to the local demo engine or set `lastError` (`frontend/src/store/ops.ts:105-107`, `frontend/src/store/ops.ts:114-116`).
- UI code guards on missing state with an early return: `if (!state) return null;` (`frontend/src/app/page.tsx:29`, `frontend/src/app/assets/page.tsx:49`).
## Logging
- One namespaced logger per area: `trackwise.engine`, `trackwise.ws`, `trackwise.db`, `trackwise.store` (`backend/app/services/engine.py:56`, `backend/app/services/broadcast.py:15`, `backend/app/db.py:13`, `backend/app/store/__init__.py:9`).
- Global config once in `backend/app/main.py:15`: `logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")`.
- `logger.info` for lifecycle/state changes, `logger.debug` for per-request detail (`backend/app/services/engine.py:407`), `logger.warning` for degraded fallbacks (`backend/app/db.py:44`).
## Comments
- Comments explain *why*, usually calibration rationale, demo constraints, or a deliberate trade-off (e.g. `backend/app/services/engine.py:252-253`, `backend/app/services/seed.py:95-96`, `ai/trackwise_ai/forecast.py:150-151`).
- Module docstrings are narrative and carry the design rationale (`backend/app/store/base.py:1-8`, `ai/trackwise_ai/catalog.py:1-5`, `frontend/src/lib/domain.ts:1-8`).
- Sphinx-style `#:` comments document dataclass/settings fields (`ai/trackwise_ai/catalog.py:18-24`, `backend/app/config.py:19`).
- Section banner comments organize long files: `# ------------------------------------------------------------------- startup` (`backend/app/services/engine.py:91`, `backend/app/store/...`).
- There are no `TODO`/`FIXME`/`HACK`/`XXX` comments in the repository.
- Minimal. One file-level block comment in `frontend/src/lib/domain.ts:1-8` and one field-level `/** ... */` on `history` in `frontend/src/lib/types.ts:183-184`. Components and helpers are uncommented.
## Function Design
- Explicit type hints on every parameter and return value.
- Keyword-only arguments for optional knobs after `*` (`ai/trackwise_ai/recommend.py:96`, `ai/trackwise_ai/risk.py:74-79`).
- Pydantic models are passed as whole request objects rather than many scalars (`TaskCreate`, `ScanEvent`, `SurgeRequest`) in `backend/app/services/engine.py`.
- Python functions always declare return types, including `-> None`.
- Core logic returns typed models or dataclasses (`DashboardState`, `RiskBreakdown`, `ForecastResult`, `RecommendationPlan | None`), not raw dicts. Dataclasses expose `as_dict()` for serialization at the JSON boundary (`ai/trackwise_ai/forecast.py:65`, `ai/trackwise_ai/risk.py:48`, `ai/trackwise_ai/recommend.py:59`).
- Ad-hoc endpoints (`health`, `meta`, `profiles`) return plain `dict` (`backend/app/main.py:61-68`, `backend/app/routers/demo.py:41-43`).
## Module Design
- Python packages declare `__all__` (`backend/app/store/__init__.py:44`, `ai/trackwise_ai/__init__.py:14-28`).
- TypeScript components use named exports (`export function TaskCard`); Next.js pages/layouts use default exports (`export default function DashboardPage`, `frontend/src/app/layout.tsx:12`).
- No barrel files in the frontend; imports point directly at the owning module.
- `"use client"` is the first line only when the file uses hooks, browser APIs or the Zustand store (`frontend/src/app/page.tsx:1`, `frontend/src/components/app-shell.tsx:1`, `frontend/src/store/ops.ts:1`). Presentational components stay server-compatible with no directive (`risk-gauge.tsx`, `coverage-bar.tsx`, `sparkline.tsx`, `ui/*`).
- Props are typed inline in the destructured signature rather than via a named interface:
- UI variants use `class-variance-authority` (`frontend/src/components/ui/button.tsx:6-27`, `frontend/src/components/ui/badge.tsx:6-20`).
- Conditional classes go through `cn()` (`clsx` + `tailwind-merge`) from `frontend/src/lib/utils.ts:4-6`.
- Design tokens are semantic Tailwind v4 theme variables declared in `frontend/src/app/globals.css:3-24` (`text-critical`, `bg-brand-soft`, `border-line`); never raw hex classes in components. Utility classes `.num`, `.card`, `.animate-rise`, `.scroll-thin` are defined in the same file.
- Routers are thin (`backend/app/routers/read.py`, `workflow.py`, `demo.py`, `ws.py`): each declares `router = APIRouter(tags=[...])` (with `prefix="/demo"` for demo), annotates `response_model`, and delegates to the engine. Both bare and `/api`-prefixed mounts are registered in `backend/app/main.py:57-58`.
- Routes are `def` for pure reads and `async def` for mutations/IO (`backend/app/routers/read.py` vs `backend/app/routers/workflow.py:24`).
- `Store` is an ABC with `@abstractmethod` `...` bodies (`backend/app/store/base.py:28-57`); `MemoryStore` and `SqlStore` implement identical semantics. The service layer only talks to the port.
## SQL Conventions
- Uppercase keywords, aligned column types, `snake_case` identifiers.
- `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` everywhere (`database/schema.sql`).
- `TIMESTAMPTZ` for timestamps, `JSONB` with explicit defaults (`'[]'::jsonb`, `'{}'::jsonb`), `DOUBLE PRECISION` for floats.
- Index naming: `ix_<table>_<column>` (e.g. `ix_risk_band`, `ix_tasks_created`).
- Header comment explains the file's relationship to `backend/app/models.py` (`database/schema.sql:1-4`).
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

## System Overview
```text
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
- One orchestrating service (`OpsEngine`) owns every mutation; routers are thin wrappers.
- Persistence is behind an abstract `Store` port with interchangeable adapters (`MemoryStore`, `SqlStore`).
- The AI package is pure Python with no web dependencies; the backend imports it via `PYTHONPATH` (`Makefile`, `backend/Dockerfile` sets `PYTHONPATH=/app:/app/ai`).
- Every write recomputes the full risk/planning state and broadcasts the complete `DashboardState` over WebSocket — clients never patch state locally in live mode.
- Graceful-degradation ladder: missing model → heuristic; missing Postgres → memory store; missing API → client-side engine (`frontend/src/lib/domain.ts`).
## Layers
- Purpose: Pure domain knowledge and inference arithmetic.
- Location: `ai/trackwise_ai/`
- Contains: `catalog.py` (facility, categories, calibration), `forecast.py`, `risk.py`, `recommend.py`, `train.py`.
- Depends on: numpy/scikit-learn/joblib only (no FastAPI, no DB).
- Used by: `backend/app/services/engine.py`, `backend/app/services/seed.py`, `backend/app/main.py` (catalogue in `/api/meta`).
- Purpose: The mutation loop, seeding, telemetry simulation, WS fan-out.
- Location: `backend/app/services/`
- Contains: `engine.py` (888 lines), `seed.py`, `telemetry.py`, `broadcast.py`.
- Depends on: the AI package, the store port, Pydantic schemas.
- Used by: routers via `get_engine()` (`backend/app/deps.py`).
- Purpose: Persistence behind a stable interface.
- Location: `backend/app/store/`
- Contains: `base.py` (port + `Snapshot`), `memory.py`, `sql.py`, factory in `__init__.py`.
- Depends on: `app.schemas`, `app.models`, `app.db`.
- Used by: `OpsEngine` only.
- Purpose: HTTP and WebSocket surface.
- Location: `backend/app/main.py`, `backend/app/routers/`
- Contains: `read.py`, `workflow.py`, `demo.py`, `ws.py`.
- Depends on: `app.deps`, `app.schemas`, `app.services`.
- Used by: the Next.js frontend and `demo/` scripts.
- Purpose: Operations control room.
- Location: `frontend/src/`
- Contains: App Router pages (`app/`), shared components (`components/`, `components/ui/`), Zustand store (`store/ops.ts`), API client and offline engine (`lib/`).
- Depends on: backend REST + WebSocket (or its local fallback engine).
- Used by: the browser.
## Data Flow
### Primary Mutation Path (RFID / QR scan)
### Startup Path
### Read Path
### Workforce Task Path
### Frontend Fallback Path
- Backend: in-process singletons plus `OpsEngine` in-memory fields (`surges`, `_last_state`, `_moved_units`) guarded by an `RLock`. State is not shared across workers.
- Frontend: a single Zustand store (`useOps`) with module-level `socket`, `retry`, `poll` handles in `frontend/src/store/ops.ts`.
## Key Abstractions
- Purpose: Decouple the engine from persistence so memory and Postgres behave identically.
- Examples: `backend/app/store/base.py`, implemented by `backend/app/store/memory.py` and `backend/app/store/sql.py`.
- Pattern: Abstract base class (port) with two adapters; a `Snapshot` dataclass is the read model.
- Purpose: The only place where telemetry, AI and workflow meet.
- Examples: `backend/app/services/engine.py`.
- Pattern: Orchestrator/facade with a coarse-grained lock; every public mutation ends in `refresh()` + `publish()`.
- Purpose: Complete client-facing read model pushed on every change.
- Examples: defined in `backend/app/schemas.py`, mirrored in `frontend/src/lib/types.ts`.
- Pattern: Pydantic v2 DTO serialized with `model_dump(mode="json")`.
- Purpose: Auditable AI outputs with contributions and drivers.
- Examples: `ForecastInput`/`ForecastResult` (`ai/trackwise_ai/forecast.py:44-74`), `RiskBreakdown` (`ai/trackwise_ai/risk.py:36`), `Donor` + `recommend_transfer` (`ai/trackwise_ai/recommend.py`).
- Pattern: Frozen dataclasses with `as_dict()` serializers.
- Purpose: Simulated radio layer behind a single telemetry service.
- Examples: `PROFILES` and `TelemetryService` in `backend/app/services/telemetry.py:24-109`.
- Pattern: Strategy table keyed by profile name, module-level singleton.
- Purpose: WebSocket fan-out isolated from the ingest path.
- Examples: `backend/app/services/broadcast.py`.
- Pattern: Observer/fan-out with per-client 1.5s send timeout.
## Entry Points
- Location: `backend/app/main.py`
- Triggers: `uvicorn app.main:app` (Makefile, Docker `CMD`)
- Responsibilities: lifespan bootstrap, CORS, router registration (each router mounted at both `/` and `/api`), `/health`, `/api/meta`.
- Location: `frontend/src/app/layout.tsx` (root layout, wraps everything in `AppShell`)
- Routes: `/` (`page.tsx`), `/assets`, `/recommendations`, `/tasks`, `/digital-twin`
- Triggers: `npm run dev` / `next start`; the Next config rewrites `/api/:path*` to the backend (`frontend/next.config.ts:8-13`).
- Location: `demo/run_demo.py`, `demo/surge.py`
- Triggers: `python3 demo/run_demo.py`, `make demo`
- Responsibilities: Drive the whole shortage-prevention story over the REST API with assertions.
- Location: `ai/trackwise_ai/train.py`
- Triggers: `python -m trackwise_ai.train --out ./artifacts` (`make train`), or `backend/entrypoint.sh` when the artifact is missing.
## Architectural Constraints
- **Threading:** FastAPI async event loop for HTTP/WS handlers; `OpsEngine` serializes mutations with `threading.RLock` (`engine.py:87`); `Hub` uses `asyncio.Lock`; `SqlStore` uses synchronous SQLAlchemy sessions (`backend/app/store/sql.py`).
- **Global state:** module-level singletons `_engine` (`backend/app/deps.py`), `_store` (`backend/app/store/__init__.py`), `hub` (`backend/app/services/broadcast.py`), `telemetry` plus `_rng`/`_samples` (`backend/app/services/telemetry.py`); frontend `socket`/`retry`/`poll` (`frontend/src/store/ops.ts`).
- **Single-process assumption:** surge state and recommendation bookkeeping live only in the `OpsEngine` instance; running multiple uvicorn workers would split state and WebSocket clients.
- **Python path coupling:** `backend` imports `trackwise_ai` from `ai/`; both the Makefile and the backend Dockerfile set `PYTHONPATH` accordingly.
- **Circular imports:** none observed; `app.store` defers `from app import db` into `get_store()` (`backend/app/store/__init__.py:25`) to keep import order safe.
- **Degradation ladder:** model → heuristic (`forecast.py:97-112`), Postgres → memory (`store/__init__.py:27-34`), API → client engine (`ops.ts:105-107`).
## Anti-Patterns
### Duplicated domain catalogue across languages
### Global mutable singletons instead of dependency injection
### CPU-bound AI work inside async handlers
### String-matched error mapping
### Every router mounted twice
## Error Handling
- Routers translate `ValueError` into `HTTPException` 400/404 (`backend/app/routers/workflow.py`, `demo.py`).
- Storage falls back to memory instead of failing startup (`backend/app/db.py:43`, `backend/app/store/__init__.py:32`).
- Model artifact load failures degrade to the heuristic (`ai/trackwise_ai/forecast.py:110`).
- WebSocket loop swallows transport errors and logs at info level (`backend/app/routers/ws.py:34-38`).
- Frontend fetch aborts after 4 seconds (`frontend/src/lib/api.ts:10`) and the store switches to demo mode on failure (`frontend/src/store/ops.ts:105`).
## Cross-Cutting Concerns
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using edit, write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
