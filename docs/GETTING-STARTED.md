<!-- generated-by: gsd-doc-writer -->
# Getting Started

This guide takes you from a fresh clone to a running TrackWise AI demo: the FastAPI backend on port 8000 and the Next.js control room on port 3000.

## Prerequisites

- Python `>=3.10` for the backend and AI package (local development; the backend container uses Python 3.13)
- Node.js `>=20` for the frontend (the frontend container uses Node 22)
- `uv` (optional but used by `make setup` to create the backend virtualenv)
- Docker and Docker Compose (optional, only for the full-stack container path)

No database is required for the demo: the backend can run with an in-memory store.

## Installation steps

1. Clone the repository and enter the project directory:

   ```bash
   git clone <repository-url> trackwise-ai
   cd trackwise-ai
   ```

2. Create the backend virtualenv and install runtime + test requirements:

   ```bash
   make setup
   ```

   `make setup` runs `uv venv .venv` and `uv pip install` inside `backend/`. If `uv` is not installed, do it manually:

   ```bash
   python3 -m venv backend/.venv
   backend/.venv/bin/pip install -r backend/requirements.txt -r backend/requirements-dev.txt
   ```

3. Install the frontend dependencies:

   ```bash
   cd frontend && npm install && cd ..
   ```

4. (Optional) Copy the environment template if you want to override defaults:

   ```bash
   cp .env.example .env
   ```

   The zero-dependency demo does not need this file; the settings in `backend/app/config.py` all have defaults. See [CONFIGURATION.md](CONFIGURATION.md) for the full variable list.

## First run

Start the API in one terminal (in-memory store, no Postgres, no Redis, no Docker):

```bash
make backend
```

The API is available at **http://localhost:8000** and interactive docs at **http://localhost:8000/docs**.

Start the web app in a second terminal:

```bash
make frontend
```

Then open **http://localhost:3000**.

To run the whole stack in containers instead:

```bash
docker compose up --build
```

API on port **8000**, web on **3000**, PostgreSQL on host port **5433**, Redis on **6380**.

## Common setup issues

- **`make setup` fails because `uv` is missing.** Install `uv`, or use the manual virtualenv commands above. `make backend` and `make test` run from `backend/.venv`, while `make train` and `make demo` use the system `python`.
- **`ModuleNotFoundError: trackwise_ai` when starting the API.** The backend imports the AI package from `ai/`, so `PYTHONPATH` must include both `ai` and `backend`. `make backend` sets `PYTHONPATH=../ai:.` for you; if you run `uvicorn` yourself, set it explicitly.
- **The API tries to reach PostgreSQL on startup.** `TRACKWISE_STORE` defaults to `postgres`. Without a database it falls back to the in-memory store with a warning, but `make backend` sets `TRACKWISE_STORE=memory` to skip the attempt entirely. Start Postgres/Redis with `make up` if you want the persistent path.
- **Demand forecasts look heuristic rather than model-driven.** The forecaster loads `ai/artifacts/demand_model.joblib`; if it is missing it degrades to a heuristic. Generate it with `make train`, or let the backend container train it on first boot.
- **Port already in use.** The demo uses `8000` (API), `3000` (frontend), `5433` (PostgreSQL host port) and `6380` (Redis host port). Stop whatever occupies those ports before starting.

## Next steps

- [README.md](../README.md) — what TrackWise AI does and the demo story
- [ARCHITECTURE.md](ARCHITECTURE.md) — system structure, components and data flow
- [CONFIGURATION.md](CONFIGURATION.md) — environment variables and defaults
- [DEVELOPMENT.md](DEVELOPMENT.md) — local development workflow and build commands
- [TESTING.md](TESTING.md) — running the backend test suite and frontend typecheck
