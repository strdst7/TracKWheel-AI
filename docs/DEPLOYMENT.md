<!-- generated-by: gsd-doc-writer -->
# Deployment

TrackWise AI deploys as two application containers (FastAPI API + Next.js web) backed by PostgreSQL and Redis, orchestrated with Docker Compose. There is no cloud hosting target declared in the repository; the container path is the deployment path.

## Deployment targets

| Target | Config file | Notes |
|--------|-------------|-------|
| Docker Compose (full stack) | `docker-compose.yml` | `db` (postgres:16-alpine), `cache` (redis:7-alpine), `backend`, `frontend` |
| Backend container | `backend/Dockerfile` | `python:3.13-slim`, Uvicorn on port `8000` |
| Frontend container | `frontend/Dockerfile` | `node:22-alpine`, Next.js 15 standalone output, port `3000` |
| Zero-dependency local demo | `Makefile` (`make backend`) | `TRACKWISE_STORE=memory`, no Postgres, Redis or Docker |

No platform configs (`vercel.json`, `netlify.toml`, `fly.toml`, `railway.json`, `serverless.yml`) exist in the repository. Any hosted deployment is container-based on an external platform.

<!-- VERIFY: hosted deployment platform, domain names and public URLs are not defined in the repository -->

### Compose service layout

| Service | Container | Host port | Image / build |
|---------|-----------|-----------|----------------|
| `db` | `trackwise-db` | `5433` → 5432 | `postgres:16-alpine` |
| `cache` | `trackwise-cache` | `6380` → 6379 | `redis:7-alpine` |
| `backend` | `trackwise-api` | `8000` | built from `backend/Dockerfile` |
| `frontend` | `trackwise-web` | `3000` | built from `frontend/Dockerfile` |

The Postgres data directory is persisted in the named volume `trackwise_pgdata`. `database/init/001_bootstrap.sql` is mounted into `/docker-entrypoint-initdb.d` to enable `pgcrypto` on first initialization.

## Build pipeline

No CI/CD pipeline is detected: there are no `.github/workflows/` files or other CI configuration in the repository. Builds are manual.

```bash
# Full stack (builds both images and starts all four services)
docker compose up --build

# or via the Makefile
make up
```

Build details worth knowing:

1. **Backend** (`backend/Dockerfile`): installs `backend/requirements.txt`, copies `ai/` and `backend/app/`, sets `PYTHONPATH=/app:/app/ai`. The entrypoint (`backend/entrypoint.sh`) trains the demand model on first boot if `$TRACKWISE_AI_ARTIFACTS/demand_model.joblib` is missing; training failure falls back to the heuristic forecaster.
2. **Frontend** (`frontend/Dockerfile`): three-stage build (`deps` → `builder` → `runner`). `NEXT_PUBLIC_API_URL` is a **build argument baked into the bundle** (default `http://localhost:8000`), so changing the API URL requires a rebuild, not just an env change at runtime.
3. **Startup ordering**: `backend` waits for healthy `db` and `cache`; `frontend` waits for a healthy `backend` (the backend image defines a `HEALTHCHECK` against `/health`).

The AI artifact `ai/artifacts/demand_model.joblib` is bind-mounted into the backend at `/app/ai/artifacts`; a prebuilt artifact can be produced with `make train`.

## Environment setup

The Compose file sets these backend variables inline:

| Variable | Compose value |
|----------|---------------|
| `TRACKWISE_ENVIRONMENT` | `demo` |
| `TRACKWISE_STORE` | `postgres` |
| `TRACKWISE_DATABASE_URL` | `postgresql+psycopg://trackwise:trackwise@db:5432/trackwise` |
| `TRACKWISE_REDIS_URL` | `redis://cache:6379/0` |
| `TRACKWISE_AI_ARTIFACTS` | `/app/ai/artifacts` |
| `TRACKWISE_NETWORK_PROFILE` | `5g` |
| `TRACKWISE_CORS_ORIGINS` | `*` |

The frontend receives `NEXT_PUBLIC_API_URL=http://localhost:8000` at build time and runtime.

See [CONFIGURATION.md](CONFIGURATION.md) for the full variable reference and defaults.

For a production-style deployment:

- Replace the default database credentials (`trackwise`/`trackwise`) and set them via the platform's secret manager.
- Set `TRACKWISE_CORS_ORIGINS` to the real frontend origin instead of `*` (the API only enables credentialed CORS for explicit origins).
- Keep `TRACKWISE_STORE=postgres` for persistence; `memory` loses all state on restart.
- Redis is deployed in Compose, but no backend code imports it; only `TRACKWISE_REDIS_URL` / `TRACKWISE_CACHE_ENABLED` exist in settings.

<!-- VERIFY: production secret names, database cluster names and platform-specific environment configuration -->

**Scaling constraint:** the `OpsEngine` keeps surge state, recommendation bookkeeping and WebSocket clients in process memory. Run a single backend replica/worker only; multiple workers would split state and WebSocket fan-out.

## Rollback procedure

No rollback automation exists in the repository (no deploy workflow to revert). The general approach for the Compose deployment:

1. Stop the stack: `docker compose down` (`make down`).
2. Revert to the previous release: `git checkout <previous-tag-or-commit>`.
3. Rebuild and restart: `docker compose up --build`.

The `trackwise_pgdata` volume is not removed by `docker compose down`, so database state survives a rollback. Use `docker compose down -v` only when discarding data is intended.

For a hosted container platform, redeploy the previous image tag through the platform dashboard or CLI.

<!-- VERIFY: hosted platform rollback mechanism (dashboard, CLI command, image registry) is not defined in the repository -->

## Monitoring

No external monitoring integration is configured: there are no Sentry, Datadog, New Relic, OpenTelemetry or Prometheus dependencies or config files.

What the repository does provide:

| Mechanism | Where | What it checks |
|-----------|-------|----------------|
| Backend `HEALTHCHECK` | `backend/Dockerfile` | `GET /health` every 10s (4s timeout, 12 retries, 20s start period) |
| Postgres healthcheck | `docker-compose.yml` | `pg_isready -U trackwise -d trackwise` |
| Redis healthcheck | `docker-compose.yml` | `redis-cli ping` |
| Structured logs | `backend/app/main.py` | `logging.basicConfig(level=INFO)` with per-area loggers (`trackwise.engine`, `trackwise.ws`, `trackwise.db`, `trackwise.store`) |

The `/health` endpoint returns `{"status": "ok", "environment": ..., "store": ...}` and is mounted at both `/health` and `/api/health`.

```bash
# Follow application logs
docker compose logs -f backend frontend   # or: make logs

# Probe the API health endpoint
curl -fsS http://localhost:8000/health
```

<!-- VERIFY: monitoring dashboards, alerting endpoints and log aggregation are deployment-specific and not configured in the repository -->
