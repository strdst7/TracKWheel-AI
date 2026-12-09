<!-- generated-by: gsd-doc-writer -->
# Development — TrackWise AI

How to set up, run, and contribute to TrackWise AI locally. For prerequisites and the shortest path to a running demo, see the [README](../README.md); for the test commands, see the Testing section there.

---

## Local setup

1. Clone the repository and enter it:

   ```bash
   git clone <repository-url> trackwise-ai
   cd trackwise-ai
   ```

2. Create the backend virtualenv with runtime + test requirements (uses [`uv`](https://docs.astral.sh/uv/)):

   ```bash
   make setup
   ```

   This runs `uv venv .venv` and installs `backend/requirements.txt` + `backend/requirements-dev.txt` into `backend/.venv`. Without `uv`:

   ```bash
   python3 -m venv backend/.venv
   backend/.venv/bin/pip install -r backend/requirements.txt -r backend/requirements-dev.txt
   ```

3. Install frontend dependencies:

   ```bash
   cd frontend && npm install && cd ..
   ```

4. Optionally copy the environment template. The backend works without it — every setting has a default:

   ```bash
   cp .env.example .env
   ```

   `.env` and `.env.local` are gitignored. See [CONFIGURATION.md](CONFIGURATION.md) for every variable.

### Running locally

Two terminals, no Docker or database needed:

```bash
# terminal 1 — API on :8000 with the in-memory store
make backend

# terminal 2 — web app on :3000
make frontend
```

`make backend` sets `PYTHONPATH=../ai:.`, `TRACKWISE_STORE=memory` and `TRACKWISE_AI_ARTIFACTS=../ai/artifacts` before starting uvicorn with `--reload`.

For the full stack with PostgreSQL and Redis:

```bash
make up     # docker compose up --build
make logs   # follow backend + frontend logs
make down   # stop
```

### Training the demand model

The forecaster loads `ai/artifacts/demand_model.joblib` and falls back to a heuristic if it is missing. To (re)train:

```bash
make train
```

---

## Build commands

Makefile targets:

| Command | Description |
| --- | --- |
| `make setup` | Create `backend/.venv` and install runtime + dev requirements with `uv` |
| `make backend` | Run the API on port 8000 with the in-memory store and reload |
| `make frontend` | Run the Next.js dev server on port 3000 |
| `make up` / `make down` | Start / stop the Docker Compose stack (Postgres, Redis, backend, frontend) |
| `make logs` | Follow backend and frontend container logs |
| `make train` | Train the demand model into `ai/artifacts` |
| `make test` | Run the backend pytest suite |
| `make test-all` | Backend suite plus the frontend TypeScript typecheck |
| `make reset` | POST `/api/demo/reset` to restore the baseline scenario |
| `make demo` | Run `demo/surge.py` against a running API |

Frontend scripts (`frontend/package.json`):

| Command | Description |
| --- | --- |
| `npm run dev` | Next.js dev server on port 3000 |
| `npm run build` | Production build (standalone output) |
| `npm run start` | Serve the production build on port 3000 |
| `npm run typecheck` | `tsc --noEmit` — the only frontend check |

---

## Code style

There is **no configured linter or formatter** in this repository (no ESLint, Prettier, Biome, Ruff, or `.editorconfig`). Follow the conventions already in the code:

- **Python** (`backend/`, `ai/`): 4-space indent, double quotes, full type hints, `from __future__ import annotations` at the top of every module, timezone-aware UTC datetimes. Absolute imports inside the backend (`from app.store.memory import MemoryStore`).
- **TypeScript** (`frontend/`): 2-space indent, double quotes, semicolons. `strict` mode is on (`frontend/tsconfig.json`); use the `@/*` path alias for cross-directory imports and `import type` for type-only imports.
- Component files are `kebab-case` (`task-card.tsx`); React components are `PascalCase` named exports.
- Design tokens are semantic Tailwind v4 variables from `frontend/src/app/globals.css` (`text-critical`, `bg-brand-soft`, `border-line`) — avoid raw hex classes.

Before opening a PR, run:

```bash
make test-all    # backend pytest + frontend typecheck
```

---

## Branch conventions

No branch convention is documented, and the repository currently has a single `main` branch. Work on a short-lived feature branch off `main` and name it after the change (for example `feat/ledger-reconciliation` or `fix/cors-wildcard`).

Commit messages in the history follow a Conventional Commits-like style with a scope and a short imperative subject:

```
fix(01): WR-11 use a composite primary key for inventory
docs(phase-01): complete phase execution
```

Prefer one focused commit per logical change, with the *why* in the body when it is not obvious.

---

## PR process

There is no `CONTRIBUTING.md`, PR template, or issue template in the repository, so the process is lightweight:

1. Open a branch off `main` with a focused change.
2. Keep `make test-all` green (backend pytest suite + frontend typecheck).
3. Update the relevant doc when behavior, configuration, or the API surface changes (`docs/`, or the `README.md` tables).
4. Write a PR description covering what changed, why, and how you verified it (commands run, demo steps).
5. Request review; address feedback with follow-up commits rather than force-push rewrites while discussion is open.
