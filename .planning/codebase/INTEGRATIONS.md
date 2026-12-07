# External Integrations

**Analysis Date:** 2026-12-07

## APIs & External Services

**Third-party SaaS APIs:**
- None. The system is fully self-contained: no payment, auth, messaging or cloud AI providers are called.

**Fonts/CDN:**
- Google Fonts - Inter webfont loaded in `frontend/src/app/layout.tsx` from `https://fonts.googleapis.com` / `https://fonts.gstatic.com` (preconnect + stylesheet link). This is the only outbound browser dependency.

**Simulated hardware/network (no real SDK):**
- RFID gates / QR handset scans / IoT asset tags - modelled as REST ingest `POST /api/events/scan` (`backend/app/routers/workflow.py`), not a hardware integration.
- Ultra5G / LTE / Wi-Fi radio telemetry - simulated profiles in `backend/app/services/telemetry.py` (`PROFILES` dict for `5g`, `4g`, `wifi`); no modem or 5G API is contacted. Profile switching via `POST /api/demo/network/{profile}` (`backend/app/routers/demo.py`).

## Data Storage

**Databases:**
- PostgreSQL 16 (`postgres:16-alpine`) - optional primary store.
  - Connection: `TRACKWISE_DATABASE_URL` (default `postgresql+psycopg://trackwise:trackwise@db:5432/trackwise`), host port `5433` in `docker-compose.yml`.
  - Client: SQLAlchemy 2.0 ORM + psycopg3 (`backend/app/db.py`, `backend/app/store/sql.py`, models in `backend/app/models.py`).
  - Schema: six flat tables (`assets`, `inventory`, `risk_assessments`, `recommendations`, `tasks`, `events`) created by `Base.metadata.create_all()`; mirrored in `database/schema.sql`; init hook `database/init/001_bootstrap.sql` enables `pgcrypto`.
- In-memory store - `MemoryStore` in `backend/app/store/memory.py`, used when `TRACKWISE_STORE=memory` or PostgreSQL is unreachable (`backend/app/store/__init__.py`).

**File Storage:**
- Local filesystem - trained model artifact `ai/artifacts/demand_model.joblib` (joblib), volume-mounted into the backend container (`docker-compose.yml`). Regenerated on first boot if missing (`backend/entrypoint.sh`).

**Caching:**
- Redis 7 (`redis:7-alpine`) - deployed as the `cache` service (host port `6380`) and `redis` is listed in `backend/requirements.txt`, but no code uses it. `TRACKWISE_REDIS_URL` / `TRACKWISE_CACHE_ENABLED` exist in `backend/app/config.py` and `OpsEngine.cache_hit_ratio` returns `0.0` (`backend/app/services/engine.py`).

## Authentication & Identity

**Auth Provider:**
- None. No login, session, token or RBAC exists. CORS is wide open by default (`TRACKWISE_CORS_ORIGINS=*` in `backend/app/config.py`). Explicitly listed as a known production gap in `docs/ARCHITECTURE.md`.

## Monitoring & Observability

**Error Tracking:**
- None (no Sentry or equivalent).

**Logs:**
- Python `logging` to stdout (`backend/app/main.py` configures `INFO` level); Uvicorn access logs. Health endpoint `GET /health` / `GET /api/health`.

## CI/CD & Deployment

**Hosting:**
- Local Docker Compose only (`docker-compose.yml`); no cloud or hosting provider configured.

**CI Pipeline:**
- None detected (no `.github/`, no CI config). `Makefile` provides manual build/run targets.

## Environment Configuration

**Required env vars (by deployment mode):**
- Backend: `TRACKWISE_STORE`, `TRACKWISE_DATABASE_URL` (postgres mode), `TRACKWISE_AI_ARTIFACTS` (model artifact directory), `TRACKWISE_NETWORK_PROFILE`, `TRACKWISE_CORS_ORIGINS`.
- Frontend: `NEXT_PUBLIC_API_URL`; optional `NEXT_PUBLIC_WS_URL` and `BACKEND_INTERNAL_URL`.
- `.env.example` at the repo root documents the template; real `.env` / `.env.local` are gitignored.

**Secrets location:**
- Local `.env` file (gitignored, not inspected). Docker Compose carries demo-only Postgres credentials inline (`trackwise`/`trackwise`, `docker-compose.yml`).

## Webhooks & Callbacks

**Incoming:**
- None. Ingest happens through the REST API (`POST /api/events/scan`, `POST /api/demo/*`, `POST /api/tasks`, `PATCH /api/tasks/{id}`, `POST /api/predict`).

**Outgoing:**
- None. Realtime updates are pushed via WebSocket `/ws` from an in-process hub (`backend/app/services/broadcast.py`, `backend/app/routers/ws.py`) - no external broker or webhook delivery.

## Internal Integration Points

- **Frontend → backend:** REST through `NEXT_PUBLIC_API_URL` and WebSocket `wsUrl()` (`frontend/src/lib/api.ts`), plus Next.js rewrites `/api/:path*` → `BACKEND_INTERNAL_URL` (`frontend/next.config.ts`). Backend routers are mounted both at root and under `/api` (`backend/app/main.py`).
- **Backend → AI package:** direct in-process import of `trackwise_ai` (forecast, risk, recommend) in `backend/app/services/engine.py`.
- **Backend → store:** `Store` port with `SqlStore` (Postgres) and `MemoryStore` (`backend/app/store/base.py`).
- **Demo driver → backend:** `demo/run_demo.py` and `demo/surge.py` call the REST API with Python stdlib `urllib` (default `http://localhost:8000`).
- **Frontend offline fallback:** `frontend/src/lib/domain.ts` mirrors the risk/planner maths client-side when the API is unreachable; the store switches to it in `frontend/src/store/ops.ts`.

---

*Integration audit: 2026-12-07*
