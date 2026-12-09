<!-- generated-by: gsd-doc-writer -->
# Configuration

TrackWise AI is configured entirely through environment variables. The backend reads `TRACKWISE_*` settings through pydantic-settings (`backend/app/config.py`); the Next.js frontend reads `NEXT_PUBLIC_*` variables plus `BACKEND_INTERNAL_URL`. Every setting has a default, so the application boots with no configuration at all.

## Environment variables

### Backend (`TRACKWISE_` prefix)

Defined in `backend/app/config.py` (`Settings`). The prefix is applied automatically by pydantic-settings, so the field `store` maps to `TRACKWISE_STORE`.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `TRACKWISE_APP_NAME` | Optional | `TrackWise AI` | Application name held in `Settings`; not referenced elsewhere in the code. |
| `TRACKWISE_ENVIRONMENT` | Optional | `demo` | Free-form environment label, returned by `GET /health` and `GET /api/health`. Does not change behaviour. |
| `TRACKWISE_CORS_ORIGINS` | Optional | `*` | Comma-separated allowed origins. With `*`, any origin is allowed but credentials are disabled (`allow_credentials=origins != ["*"]`, `backend/app/main.py`). |
| `TRACKWISE_STORE` | Optional | `postgres` | Persistence backend. `memory` (also accepted: `sqlite`, `inmemory`, case-insensitive) uses the in-process store; any other value tries PostgreSQL (`backend/app/store/__init__.py`). |
| `TRACKWISE_DATABASE_URL` | Optional | `postgresql+psycopg://trackwise:trackwise@db:5432/trackwise` | SQLAlchemy connection URL. The default assumes the Docker Compose network (`db` service); use `localhost:5433` when running the API on the host against Compose Postgres. |
| `TRACKWISE_REDIS_URL` | Optional | `redis://cache:6379/0` | Declared in `Settings` and set by `docker-compose.yml`; no application code currently connects to Redis. |
| `TRACKWISE_CACHE_ENABLED` | Optional | `true` | Declared in `Settings`; no cache backend is wired up (`OpsEngine.cache_hit_ratio` returns `0.0`). |
| `TRACKWISE_AI_ARTIFACTS` | Optional | `/app/ai/artifacts` | Directory containing `demand_model.joblib`. Also read directly from the environment by the AI package (`ai/trackwise_ai/forecast.py`, `ai/trackwise_ai/train.py`). If the artifact is missing, the heuristic forecaster is used. |
| `TRACKWISE_NETWORK_PROFILE` | Optional | `5g` | Initial simulated radio profile: `5g`, `4g` or `wifi` (`backend/app/services/telemetry.py`). Can also be switched at runtime via `POST /api/demo/network/{profile}`. |
| `TRACKWISE_SEED_ON_START` | Optional | `true` | Seeds inventory, assets, tasks and events when the store is empty (`backend/app/services/engine.py`). |
| `TRACKWISE_SIMULATOR_ENABLED` | Optional | `true` | Starts the background ledger-event simulator on application startup (`backend/app/main.py`). |
| `TRACKWISE_SIMULATOR_INTERVAL` | Optional | `8.0` | Seconds between simulated asset events. Must be greater than `0` (Pydantic `Field(gt=0)`). |

### Frontend (Next.js)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Optional | `http://localhost:8000` | Browser → API base used by `frontend/src/lib/api.ts` (trailing slash stripped). |
| `NEXT_PUBLIC_WS_URL` | Optional | derived | WebSocket URL override. When unset, the client derives it from `NEXT_PUBLIC_API_URL` by replacing `http` with `ws` and appending `/ws`. |
| `BACKEND_INTERNAL_URL` | Optional | `http://localhost:8000` | Server-side rewrite target for `/api/:path*` and `/docs-api` (`frontend/next.config.ts`). |

`NEXT_PUBLIC_*` values are inlined into the client bundle at `next build` time. Changing them in the environment of an already-built frontend container has no effect on the browser bundle — rebuild the image or pass the value as the `NEXT_PUBLIC_API_URL` build argument (`frontend/Dockerfile`).

## Config file format

The backend reads a single `.env` file from its working directory (pydantic-settings `env_file=".env"`, `extra="ignore"`). `.env` and `.env.local` are gitignored; the repository root ships `.env.example` as the template:

```dotenv
TRACKWISE_ENVIRONMENT=demo
TRACKWISE_STORE=postgres
TRACKWISE_AI_ARTIFACTS=./ai/artifacts
TRACKWISE_NETWORK_PROFILE=5g
TRACKWISE_CORS_ORIGINS=*
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Because the file is resolved relative to the process working directory, a `.env` at the repository root is loaded when `uvicorn` is started from the root, while `make backend` (which `cd backend`) would read `backend/.env`.

There are no YAML, TOML or JSON application config files. Configuration is supplied by:

- `.env` for local `uvicorn` runs (copy `.env.example`).
- Inline environment variables in the `Makefile` (`backend` target sets `TRACKWISE_STORE=memory` and `TRACKWISE_AI_ARTIFACTS=../ai/artifacts`).
- The `environment:` blocks in `docker-compose.yml` for container runs.
- `.env.local` for the Next.js app in local development.

## Required vs optional settings

No variable is required to start the process: every field in `Settings` has a default. What you get changes with what you set:

- **PostgreSQL mode** — `TRACKWISE_STORE=postgres` (the default) attempts `TRACKWISE_DATABASE_URL`. If the connection fails, the app logs a warning and falls back to `MemoryStore` instead of crashing (`backend/app/db.py`, `backend/app/store/__init__.py`). Set `TRACKWISE_STORE=memory` to skip the connection attempt entirely.
- **Trained model** — the forecaster loads `demand_model.joblib` from `TRACKWISE_AI_ARTIFACTS`. If it is absent or fails to load, serving continues with the heuristic backend (`ai/trackwise_ai/forecast.py`).
- **Invalid values** — `TRACKWISE_SIMULATOR_INTERVAL` must be a positive number; a non-numeric or non-positive value fails Pydantic validation when settings are loaded. Booleans accept the usual Pydantic truthy/falsy strings (`true`, `false`, `1`, `0`, `yes`, `no`).
- **CORS** — `TRACKWISE_CORS_ORIGINS=*` (the default) allows every origin but disables credentialed requests. Set an explicit comma-separated origin list to enable credentials.

## Defaults

Defaults in code are container-oriented; `.env.example` overrides them for host-based development.

| Setting | Code default (`backend/app/config.py`) | `.env.example` value |
| --- | --- | --- |
| Database host | `db:5432` | `localhost:5433` |
| Redis host | `cache:6379` | `localhost:6380` |
| Artifact directory | `/app/ai/artifacts` | `./ai/artifacts` |
| Store | `postgres` | `postgres` |
| Network profile | `5g` | `5g` |
| CORS origins | `*` | `*` |

`docker-compose.yml` publishes Postgres on host port `5433`, Redis on `6380`, the API on `8000` and the web app on `3000`. Inside the Compose network the services use their default ports (`db:5432`, `cache:6379`).

Settings are cached with `@lru_cache` (`get_settings()`), so changing an environment variable requires restarting the process.

## Per-environment overrides

The backend reads only one `.env` file per process; there are no `.env.development`, `.env.production` or `.env.test` files in the repository. Next.js supports its standard env-file cascade, but only `.env` and `.env.local` are gitignored here.

`TRACKWISE_ENVIRONMENT` is a label only — it is reported by `/health` and does not select behaviour. Effective "environments" are chosen by the variables you supply:

| Scenario | Key values |
| --- | --- |
| Zero-dependency demo | `TRACKWISE_STORE=memory` (no Postgres or Redis needed) |
| API on host, dependencies in Docker | `TRACKWISE_DATABASE_URL=postgresql+psycopg://trackwise:trackwise@localhost:5433/trackwise`, `TRACKWISE_REDIS_URL=redis://localhost:6380/0` |
| Full Docker Compose | Compose-provided values: `db:5432`, `cache:6379`, `/app/ai/artifacts` |
| Test suite | `backend/tests/conftest.py` sets `TRACKWISE_STORE=memory` and `TRACKWISE_SIMULATOR_ENABLED=false` before importing the app, so tests are deterministic |

Production values are not defined in the repository: there is no hosting target or secret configuration checked in. Inject environment variables through the deployment platform's secret manager and rebuild the frontend whenever `NEXT_PUBLIC_API_URL` changes. <!-- VERIFY: production hosting platform, API base URL and secret names -->
