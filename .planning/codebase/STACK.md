# Technology Stack

**Analysis Date:** 2026-12-07

## Languages

**Primary:**
- Python 3.10+ (local dev; container uses 3.13 via `backend/Dockerfile`) - FastAPI backend, AI/ML engine, demo drivers. Code uses `X | None` unions and `from __future__ import annotations`, which requires 3.10+.
- TypeScript 5.8 - Next.js frontend (`frontend/src/`), strict mode (`frontend/tsconfig.json`).

**Secondary:**
- SQL (PostgreSQL dialect) - schema in `database/schema.sql`, ORM models in `backend/app/models.py`.
- CSS - Tailwind CSS 4 with `@theme` tokens in `frontend/src/app/globals.css`.
- HTML - presentation deck `presentation/deck.html`.

## Runtime

**Environment:**
- Python interpreter for API + AI package (`backend/app/`, `ai/trackwise_ai/`).
- Node.js 20+ (dev) / Node 22 (container, `frontend/Dockerfile`) for the Next.js app.
- macOS dev environment observed; no platform-specific code.

**Package Manager:**
- pip / venv - `backend/requirements.txt` (unpinned ranges, no lockfile).
- npm - `frontend/package.json` (no `package-lock.json`, `yarn.lock` or `pnpm-lock.yaml` committed).

## Frameworks

**Core:**
- FastAPI `>=0.115,<1.0` - REST + WebSocket API (`backend/app/main.py`).
- Uvicorn `[standard] >=0.30,<1.0` - ASGI server (`backend/entrypoint.sh`, `Makefile`).
- Pydantic `>=2.9,<3.0` + pydantic-settings `>=2.5,<3.0` - request/response schemas (`backend/app/schemas.py`) and env config (`backend/app/config.py`).
- SQLAlchemy `>=2.0,<3.0` + psycopg `[binary] >=3.2,<4.0` - PostgreSQL persistence (`backend/app/db.py`, `backend/app/store/sql.py`).
- Next.js `15.3.9` (App Router, `output: "standalone"`) + React `19.1` - frontend (`frontend/src/app/`, `frontend/next.config.ts`).
- Zustand `4.5.7` - client state store with offline fallback engine (`frontend/src/store/ops.ts`).
- Tailwind CSS `4.1` via `@tailwindcss/postcss` - styling (`frontend/postcss.config.mjs`).

**AI/ML:**
- XGBoost `>=2.1,<4.0` - preferred regressor for demand forecasting (`ai/trackwise_ai/train.py`).
- scikit-learn `>=1.5,<2.0` - `HistGradientBoostingRegressor` fallback when XGBoost is unavailable.
- NumPy `>=1.26,<3.0` - feature arrays and metrics.
- joblib `>=1.4,<2.0` - model artifact serialization (`ai/artifacts/demand_model.joblib`).
- pandas `>=2.2,<3.0` - declared in `backend/requirements.txt` but not imported anywhere in the codebase.

**Testing:**
- Not detected. No test files exist, `pytest` is not in `backend/requirements.txt`, yet `Makefile` target `test` runs `cd backend && python -m pytest -q`.

**Build/Dev:**
- Docker Compose - orchestrates `db` (postgres:16-alpine), `cache` (redis:7-alpine), `backend`, `frontend` (`docker-compose.yml`).
- Multi-stage Docker builds - `backend/Dockerfile` (python:3.13-slim) and `frontend/Dockerfile` (node:22-alpine, Next.js standalone).
- Makefile - `up`, `down`, `logs`, `backend`, `frontend`, `train`, `test`, `reset`, `demo` targets (`Makefile`).

## Key Dependencies

**Critical:**
- `fastapi` / `uvicorn` - the entire API surface (REST + `/ws`).
- `sqlalchemy` + `psycopg` - PostgreSQL store; the app falls back to an in-memory store when the DB is unreachable (`backend/app/store/__init__.py`).
- `xgboost` / `scikit-learn` / `joblib` - demand model training and loading (`ai/trackwise_ai/forecast.py`, `ai/trackwise_ai/train.py`).
- `next` / `react` / `zustand` - control-room UI and its client-side fallback engine (`frontend/src/lib/domain.ts`).

**Infrastructure:**
- `redis >=5.0,<6.0` - declared in `backend/requirements.txt` and deployed in `docker-compose.yml` (`cache` service), but no backend code imports it; only `TRACKWISE_REDIS_URL` / `TRACKWISE_CACHE_ENABLED` exist in `backend/app/config.py`.
- `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge` - frontend UI utilities (`frontend/package.json`).

## Configuration

**Environment:**
- Backend reads env vars with prefix `TRACKWISE_` through pydantic-settings, optionally from `.env` (`backend/app/config.py`). Key vars: `TRACKWISE_STORE` (`postgres` default | `memory`), `TRACKWISE_DATABASE_URL`, `TRACKWISE_REDIS_URL`, `TRACKWISE_CACHE_ENABLED`, `TRACKWISE_AI_ARTIFACTS`, `TRACKWISE_NETWORK_PROFILE` (`5g` | `4g` | `wifi`), `TRACKWISE_CORS_ORIGINS`, `TRACKWISE_SEED_ON_START`, `TRACKWISE_ENVIRONMENT`.
- Frontend: `NEXT_PUBLIC_API_URL` (browser → API, default `http://localhost:8000`), `NEXT_PUBLIC_WS_URL` (optional WS override), `BACKEND_INTERNAL_URL` (Next.js rewrite target in `frontend/next.config.ts`).
- `.env.example` exists at the repo root as a template; `.env` and `.env.local` are gitignored (contents not inspected).

**Build:**
- `docker-compose.yml` - Postgres exposed on host port `5433`, Redis on `6380`, API `8000`, web `3000`.
- `frontend/next.config.ts` - standalone output, `/api/:path*` rewrite to the backend, `/docs-api` rewrite to FastAPI docs.
- `frontend/tsconfig.json` - strict TypeScript, path alias `@/*` → `./src/*`.
- No `next-env` lint/prettier/eslint configuration files were detected at the repo root (ESLint/Biome/Prettier not configured).

## Platform Requirements

**Development:**
- Python 3.10+, Node 20+ (per `README.md`); Docker optional.
- `PYTHONPATH=ai:backend` so the backend can import `trackwise_ai` (README quick start; Dockerfile sets `PYTHONPATH=/app:/app/ai`).
- Postgres/Redis only when running the Docker path; the zero-dependency demo runs with `TRACKWISE_STORE=memory`.

**Production:**
- Container images only (`backend/Dockerfile`, `frontend/Dockerfile`); no cloud hosting target is declared.
- No TLS termination, auth, or rate limiting implemented (see `docs/ARCHITECTURE.md` "Security and production gaps").

---

*Stack analysis: 2026-12-07*
