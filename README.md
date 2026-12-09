<!-- generated-by: gsd-doc-writer -->
# TrackWise AI

**Predict shortages before they happen. Coordinate the action that prevents them.**

TrackWise AI is an AI-powered hospital resource shortage prevention platform. It tracks equipment in real time over Ultra5G, forecasts demand, scores calibrated risk, recommends the exact redistribution of equipment, and coordinates the workforce task that carries it out. v1 focuses on wheelchairs across four zones (Ward A, Ward B, Ward C and the Emergency Department) with a live digital twin and a pitch-ready demo.

> Built for **AI NXT 2026** — one specific problem, meaningful AI, purposeful 5G, and a working prototype.

---

## The problem

Emergency departments usually discover equipment shortages only **after** patient demand has already increased. When stock runs low, staff spend the first critical minutes searching corridors, calling other departments and verifying storage rooms.

The problem is not that hospitals lack resources. **The problem is discovering shortages too late.** TrackWise AI closes that gap by turning real-time asset events into a forecast, a calibrated risk score and a specific workforce action.

---

## The demo in one screen

| Step | What happens | What the room sees |
| --- | --- | --- |
| 1 | Baseline | Ward B has 8 wheelchairs, low risk, all zones healthy |
| 2 | Patient surge | 30 arrivals expected in 2 hours |
| 3 | Live inventory | RFID / QR / IoT events update stock over the 5G slice |
| 4 | AI detects the pattern | Expected demand 15, available 8, risk 91% |
| 5 | AI recommends | Move 4 wheelchairs from Ward C to Ward B with confidence |
| 6 | Workflow | Task created → assigned → accepted → completed |
| 7 | Outcome | Ward B has 12 wheelchairs, risk back to 11% — shortage prevented |

Colour rules across the UI: **green = healthy (< 35)**, **orange = at risk (35–70)**, **red = critical (≥ 70)**.

---

## How the AI works

The AI is a decision engine, not a chatbot. On every ingest it answers four questions: what is likely to run out, when, how risky it is, and what to do about it.

```
Stage 1  Routine demand    gradient-boosted regression
                          (hour, weekday, occupancy, category, criticality,
                           last 2h consumption, rolling 6h mean)
Stage 2  Event demand     arrivals × clinical conversion rate
Stage 3  Risk             category-calibrated logistic coverage curve
Stage 4  Recommendation   smallest transfer under a 15% residual-risk target
```

- The demand model is trained on a synthetic 90-day cohort (no patient data) and loads from `ai/artifacts/demand_model.joblib`. If the artifact is missing, the forecaster degrades to a transparent heuristic instead of failing.
- The risk curve is calibrated per category: for wheelchairs, 8 available against 15 expected scores 91; 12 against 15 scores 11.
- Documented performance from [`docs/AI.md`](docs/AI.md): demand model R² **0.771**, MAE **0.61 units / 2h**, risk curve AUC **0.935**, Brier score **0.091**.

---

## Purposeful 5G

The network layer is part of the loop, not a slide subtitle:

```
RFID / QR / IoT event → 5G slice → platform update → AI recalculation → user action
```

The simulated radio profiles drive latency, jitter, packet loss and reliability on every ingest, so judges can switch profiles live and watch the scan-to-insight chain change:

| Profile | Base RTT | Jitter | Packet loss | Reliability |
| --- | --- | --- | --- | --- |
| 5G SA (`5g`) | 11 ms | 2.4 ms | 0.04% | 99.93% |
| LTE (`4g`) | 47 ms | 14 ms | 1.1% | 98.12% |
| Wi-Fi 6 (`wifi`) | 26 ms | 19 ms | 2.8% | 97.20% |

Read more: [`docs/5G.md`](docs/5G.md).

---

## The control room

| Page | Route | Purpose |
| --- | --- | --- |
| Dashboard | `/` | Facility health, highest risk, recommendations, open tasks, 5G edge loop, live event feed |
| Inventory | `/assets` | Every inventory cell and asset, availability, risk band, one-click RFID scan simulation |
| Recommendations | `/recommendations` | AI plan, confidence, expected outcome, rationale, model card and calibration curve |
| Workforce | `/tasks` | Task board: created → assigned → accepted → completed, with SLA and owner |
| Digital twin | `/digital-twin` | Ward A, Ward B, Ward C and ED coloured by risk with live zone telemetry |

---

## Architecture

- **AI package** (`ai/trackwise_ai/`) — pure Python domain logic: facility catalogue, forecaster, risk engine, planner and training. No web or database dependencies.
- **Backend** (`backend/app/`) — FastAPI REST + WebSocket API around a single ops engine. Every mutation follows one loop: ingest → recompute demand and risk → re-plan → persist → broadcast the full dashboard state.
- **Persistence** (`backend/app/store/`) — an abstract store port with two interchangeable adapters: PostgreSQL (SQLAlchemy) and an in-memory store used for offline demos and as a fallback.
- **Frontend** (`frontend/src/`) — Next.js App Router control room backed by a Zustand store. If the API is unreachable, it falls back to an identical client-side engine so the story still runs offline.

More: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Installation

### Prerequisites

- Python **3.10+** (the backend container uses Python 3.13)
- Node.js **20+** (the frontend container uses Node 22)
- Docker and Docker Compose (optional, for the full-stack path)

### Install

```bash
git clone <repository-url> trackwise-ai
cd trackwise-ai

# Backend virtualenv with runtime + test requirements (uses uv)
make setup

# Frontend dependencies
cd frontend && npm install && cd ..
```

If `uv` is not installed, create the environment manually:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt -r backend/requirements-dev.txt
```

---

## Quick start

1. Start the API (in-memory store, no database needed):

   ```bash
   make backend
   ```

   The API is at **http://localhost:8000** and interactive docs at **http://localhost:8000/docs**.

2. Start the web app in a second terminal:

   ```bash
   make frontend
   ```

3. Open **http://localhost:3000**.

Or run everything in containers:

```bash
docker compose up --build
```

API on port **8000**, web on **3000**, PostgreSQL on host port **5433**, Redis on **6380**.

---

## Usage examples

### Run the centrepiece scenario in the UI

Open the dashboard and use the demo controls:

- **Trigger Ward B surge** — runs the shortage-prevention scenario.
- **Reset scenario** — restores the baseline.
- **5G SA / LTE / Wi-Fi** — switches the simulated radio profile.
- **Dispatch task** then **accept** / **complete** in Workforce — the transfer reconciles inventory and risk automatically.

### Drive the whole story from the terminal

With the API running:

```bash
python3 demo/run_demo.py
```

The driver uses the real API (no mocks), prints every step and asserts the expected result: **8 available / 91% risk → 12 available / 11% risk**. Use `--base-url` to point at another host and `--keep-open` to stop before completing the task.

### Query the API directly

```bash
# Inject a patient surge and recompute
curl -X POST http://localhost:8000/api/demo/surge \
  -H 'Content-Type: application/json' \
  -d '{"location_id": "ward-b", "arrivals_2h": 30}'

# Read the current dashboard state
curl http://localhost:8000/api/facility
```

---

## API surface

Each router is mounted at both `/` and `/api`, so `/api/tasks` and `/tasks` are equivalent. `/api/meta` is the exception, available only under `/api`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/facility` | Full dashboard state |
| `GET` | `/api/inventory` | Inventory cells (filter by `location_id`, `category_id`) |
| `GET` | `/api/assets` | Asset records (filter by location, category, status, `limit`) |
| `GET` | `/api/risks` | Risk cells (optional `band` filter) |
| `GET` | `/api/recommendations` | Recommendations (`status=open` by default, `all` for everything) |
| `GET` | `/api/tasks` | Workforce tasks (optional `status` filter) |
| `GET` | `/api/events` | Recent event feed (`limit`) |
| `GET` | `/api/telemetry` | Current network telemetry |
| `POST` | `/api/tasks` | Create a task from a recommendation |
| `PATCH` | `/api/tasks/{task_id}` | Advance the task workflow |
| `POST` | `/api/events/scan` | Ingest an RFID/QR movement event |
| `POST` | `/api/assets/adjust` | Adjust an asset record |
| `POST` | `/api/predict` | Ad-hoc forecast + risk + plan |
| `POST` | `/api/demo/surge` | Inject a patient surge and recompute |
| `POST` | `/api/demo/surge/clear` | Clear the surge |
| `POST` | `/api/demo/reset` | Restore the baseline scenario |
| `GET` | `/api/demo/profiles` | Active and available network profiles |
| `POST` | `/api/demo/network/{profile}` | Switch network profile (`5g`, `4g`, `wifi`) |
| `WS` | `/ws` | Live state push (initial state, heartbeat, `ping`/`state` commands) |
| `GET` | `/health` · `/api/health` · `/api/meta` | Health, environment info, facility and model metadata |

---

## Configuration

The backend reads environment variables with the `TRACKWISE_` prefix (optionally from `.env`). All settings have defaults and are defined in `backend/app/config.py`.

| Variable | Default | Description |
| --- | --- | --- |
| `TRACKWISE_ENVIRONMENT` | `demo` | Environment label reported by `/health` |
| `TRACKWISE_STORE` | `postgres` | `postgres` or `memory` (memory runs the demo with no database) |
| `TRACKWISE_DATABASE_URL` | `postgresql+psycopg://trackwise:trackwise@db:5432/trackwise` | PostgreSQL connection string |
| `TRACKWISE_REDIS_URL` | `redis://cache:6379/0` | Redis connection string |
| `TRACKWISE_CACHE_ENABLED` | `true` | Cache flag |
| `TRACKWISE_AI_ARTIFACTS` | `/app/ai/artifacts` | Directory holding `demand_model.joblib` |
| `TRACKWISE_NETWORK_PROFILE` | `5g` | Initial radio profile: `5g`, `4g` or `wifi` |
| `TRACKWISE_CORS_ORIGINS` | `*` | Comma-separated allowed origins (credentials are only sent with an explicit list) |
| `TRACKWISE_SEED_ON_START` | `true` | Seed inventory, assets, tasks and events on startup |
| `TRACKWISE_SIMULATOR_ENABLED` | `true` | Background ledger event source on/off |
| `TRACKWISE_SIMULATOR_INTERVAL` | `8.0` | Seconds between simulated asset events |

Frontend variables:

| Variable | Default | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | API base used by the browser |
| `NEXT_PUBLIC_WS_URL` | derived from the API base | Optional WebSocket override |
| `BACKEND_INTERNAL_URL` | `http://localhost:8000` | Rewrite target for `/api/*` in `frontend/next.config.ts` |

A template lives in `.env.example`.

---

## Testing

```bash
make test       # backend pytest suite
make test-all   # backend suite + frontend TypeScript typecheck
```

The backend tests live in `backend/tests/` and use pytest (plus httpx for API-level tests). The frontend has no unit-test runner; `npm run typecheck` (`tsc --noEmit`) is the frontend check.

---

## Repository layout

```
trackwise-ai/
├── ai/trackwise_ai/       # catalogue, forecaster, risk engine, planner, training
├── backend/app/           # FastAPI, ops engine, stores, routers, telemetry
├── backend/tests/         # pytest suite
├── frontend/src/          # Next.js app router, components, client store
├── demo/                  # end-to-end scenario drivers
├── docs/                  # AI, 5G, architecture, demo script, rubric
├── presentation/          # HTML deck + speaker notes
├── architecture/          # Mermaid system diagram
├── assets/                # captured screenshots
├── database/              # PostgreSQL schema and bootstrap SQL
├── docker-compose.yml
└── Makefile
```

---

## Documentation

- [`docs/AI.md`](docs/AI.md) — forecast, risk and planning design
- [`docs/5G.md`](docs/5G.md) — the network story
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system structure and data flow
- [`docs/DEMO.md`](docs/DEMO.md) — demo script
- [`docs/RUBRIC.md`](docs/RUBRIC.md) — AI NXT rubric mapping
- [`docs/scope-lock.md`](docs/scope-lock.md) and [`docs/requirements-traceability.md`](docs/requirements-traceability.md) — scope and requirement traceability

---

## License

No license file is present at the repository root. The code is unlicensed until the author adds a `LICENSE` file.
