# TrackWise AI

**Predict shortages before they happen. Coordinate action before operations are affected.**

TrackWise AI is an AI-powered hospital resource shortage prevention system that uses Ultra5G-connected real-time tracking to predict risks, recommend interventions, and coordinate workforce action before operational disruptions occur.

> Built for **AI NXT 2026** — one specific problem, meaningful AI, purposeful 5G, and a working prototype.

---

## The problem

Emergency departments discover critical equipment shortages only **after** patient demand has increased.

| Equipment | Why it matters |
| --- | --- |
| Wheelchairs | Patient transport stalls; admissions back up |
| Emergency carts | Resuscitation readiness is compromised |
| PPE | Staff safety and infection control break down |
| Portable medical equipment | Monitoring and treatment are delayed |

When stock runs low, staff spend the first critical minutes **searching corridors, calling other departments, checking storage rooms, and verifying inventory**.

The problem is not the lack of resources. **The problem is discovering shortages too late.**

TrackWise AI closes that gap by turning real-time asset events into a forecast, a calibrated risk score, and a specific workforce action.

---

## The demo in one screen

| Step | What happens | What the room sees |
| --- | --- | --- |
| 1 | Baseline | Ward B has **8 wheelchairs**, risk **~11–12%**, all zones healthy |
| 2 | Patient surge | 30 arrivals expected in 2h |
| 3 | Live inventory | RFID / QR / IoT events update stock over the 5G slice |
| 4 | AI detects the pattern | Expected demand **15**, available **8**, risk **91%** |
| 5 | AI recommends | Move **4 wheelchairs** from **Ward C → Ward B**, confidence **92%** |
| 6 | Workflow | Task created → assigned → accepted → completed |
| 7 | Outcome | Ward B has **12 wheelchairs**, risk **11%** — **shortage prevented** |

This single workflow demonstrates problem fit, meaningful AI, purposeful 5G, a working prototype, and practical benefit.

---

## What to open

| Page | Purpose |
| --- | --- |
| **Dashboard** (`/`) | Facility health, highest risk, recommendations, open tasks, wheelchair pool, 5G edge loop, live event feed |
| **Inventory** (`/assets`) | Every inventory cell and asset, current availability, risk band, one-click RFID scan simulation |
| **Recommendations** (`/recommendations`) | AI plan, confidence, expected outcome, rationale, model card and calibration curve |
| **Workforce** (`/tasks`) | Task board: created → assigned → accepted → completed, with SLA and owner |
| **Digital twin** (`/digital-twin`) | Ward A, Ward B, Ward C and ED coloured green / orange / red with live zone telemetry |

Colour rules: **green = healthy (<35)**, **orange = at risk (35–70)**, **red = critical (≥70)**.

---

## Meaningful AI — analyse, predict, recommend

The AI is deliberately **not** a chatbot. It is a decision engine with four answers:

1. **What is likely to run out?** — category × zone with the lowest coverage.
2. **When?** — projected stock-out hours at the current draw rate.
3. **How risky is it?** — calibrated 0–100 score and confidence.
4. **What should we do?** — the smallest transfer that restores safe coverage, with a named donor.

### Inputs
- Current inventory and available assets
- Historical and current consumption
- Patient occupancy and arrival surge
- Telemetry freshness and network quality

### Pipeline
```
Stage 1  Routine demand   gradient-boosted regression
                          (hour, weekday, occupancy, category, criticality,
                           last 2h consumption, rolling 6h mean)
Stage 2  Event demand     arrivals × clinical conversion rate
Stage 3  Risk              category-calibrated logistic coverage curve
Stage 4  Recommendation    smallest transfer under a 15% residual-risk target
```

### Measured performance
| Metric | Value |
| --- | --- |
| Demand model R² | **0.771** |
| Demand model MAE | **0.61 units / 2h** |
| Risk curve AUC | **0.935** |
| Brier score | **0.091** |
| Training rows | 25,920 (90 synthetic days) |

The risk curve is calibrated, not hand-waved: for wheelchairs, **8 available against 15 expected scores 91**, and **12 against 15 scores 11** — exactly the intervention the planner proposes.

Read more: [`docs/AI.md`](docs/AI.md).

---

## Purposeful 5G — the loop judges remember

```
RFID / QR / IoT event
        ↓  Ultra5G (private slice, on-prem MEC)
Platform update
        ↓
AI recalculation
        ↓
User action (task accepted on a handset)
```

The 5G slice is not a slide decoration. It is the reason the loop is fast enough to act on:

| Profile | RTT | p95 | Reliability | Role |
| --- | --- | --- | --- | --- |
| **5G SA (demo)** | 11 ms | 14.2 ms | 99.93% | Live reads, edge inference, mobile task acceptance |
| LTE | 47 ms | 68.4 ms | 98.12% | Fallback coverage |
| Wi-Fi 6 | 26 ms | 41.8 ms | 97.20% | Indoor best-effort |

Switch profiles live in the header and watch latency, jitter, packet loss and the scan-to-insight chain change.

Read more: [`docs/5G.md`](docs/5G.md).

---

## Architecture

```mermaid
flowchart LR
    subgraph Edge["Hospital edge — Ultra5G slice"]
        RFID[RFID gates]
        QR[QR handset scans]
        IOT[IoT asset tags]
    end

    subgraph Backend["FastAPI operations engine"]
        API[REST + WebSocket]
        ENG[Ops engine]
        AI[Forecast · Risk · Planner]
        STORE[(PostgreSQL or in-memory)]
    end

    subgraph Client["Next.js control room"]
        DASH[Dashboard]
        INV[Inventory]
        REC[Recommendations]
        TASK[Workforce]
        TWIN[Digital twin]
    end

    RFID --> API
    QR --> API
    IOT --> API
    API --> ENG --> AI
    AI --> ENG --> STORE
    ENG -->|state push| API
    API -->|WebSocket| DASH & INV & REC & TASK & TWIN
    DASH -->|dispatch / accept / complete| API
```

- **Reads** are server-rendered from the engine's latest snapshot.
- **Every mutation** follows one loop: ingest → recompute demand and risk → re-plan → persist → push to all clients.
- **PostgreSQL** is used when available; the engine falls back to an in-memory store so the demo never dies on stage.
- **The UI is never faked**: the numbers a judge sees are the numbers the engine produced.

More: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Quick start (local, no database)

Requirements: Python 3.10+, Node 20+.

```bash
cd trackwise-ai

# 1. API
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt

PYTHONPATH=ai:backend \
TRACKWISE_STORE=memory \
TRACKWISE_AI_ARTIFACTS=ai/artifacts \
uvicorn app.main:app --reload --port 8000

# 2. Web app (second terminal)
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000**.

If the API is unreachable, the UI automatically falls back to an identical client-side engine, so the story still runs offline.

### Demo controls
- **Trigger Ward B surge** — runs the centrepiece scenario.
- **Reset scenario** — restores the baseline.
- **5G SA / LTE / Wi-Fi** — switches the simulated radio profile.
- **Dispatch task** — creates the workforce task from the AI plan.
- **Workforce** — accept and complete the transfer; inventory and risk reconcile automatically.

### Drive the whole story from the terminal

```bash
python3 demo/run_demo.py
```

It prints every step and asserts the expected numbers, ending with **12 available / 11% risk**.

### Docker

```bash
docker compose up --build
```

API on **http://localhost:8000**, web on **http://localhost:3000**, PostgreSQL on `5432`.

---

## Phase 1 developer quick start

The Phase 1 build runs the wheelchair ledger locally with no database at all.

```bash
make setup      # create backend/.venv and install runtime + test requirements
make backend    # API on http://localhost:8000 (in-memory store)
make frontend   # web app on http://localhost:3000 (second terminal)
```

Checks:

```bash
make test       # backend pytest suite
make test-all   # backend suite + frontend typecheck
```

Simulator controls (environment variables read by the backend):

| Variable | Default | Meaning |
| --- | --- | --- |
| `TRACKWISE_SIMULATOR_ENABLED` | `true` | background ledger event source on/off |
| `TRACKWISE_SIMULATOR_INTERVAL` | `8.0` | seconds between simulated asset events |

Phase 1 ledger facts: wheelchairs only, four zones (Ward A, Ward B, Ward C, ED), five lifecycle states (`available`, `in_use`, `in_transit`, `cleaning`, `maintenance`), and only `available` units count toward availability. Per-zone counts are derived from the per-unit ledger, never incremented by hand.

---

## API surface

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/facility` | Full dashboard state |
| `GET` | `/api/inventory` · `/api/assets` | Stock and asset records |
| `GET` | `/api/risks` · `/api/recommendations` · `/api/tasks` · `/api/events` | Read models |
| `POST` | `/api/demo/surge` | Inject a patient surge and recompute |
| `POST` | `/api/demo/reset` | Restore baseline |
| `POST` | `/api/demo/network/{profile}` | Switch 5G / LTE / Wi-Fi telemetry |
| `POST` | `/api/events/scan` | Ingest RFID/QR movement |
| `POST` | `/api/tasks` | Create a task from a recommendation |
| `PATCH` | `/api/tasks/{id}` | Advance the task workflow |
| `POST` | `/api/predict` | Ad-hoc forecast + risk + plan |
| `WS` | `/ws` | Live state push |
| `GET` | `/api/health` · `/api/meta` | Ops and model metadata |

Interactive docs: **http://localhost:8000/docs**.

---

## AINXT rubric coverage

| Requirement | How TrackWise AI satisfies it |
| --- | --- |
| **One specific problem** | Hospital resource shortages discovered too late — not healthcare digitisation |
| **Meaningful AI** | Forecasts demand, scores calibrated risk, recommends a specific transfer with confidence |
| **Purposeful 5G** | Real-time RFID/QR ingestion, edge inference and mobile task acceptance over a private slice |
| **Working prototype** | Full loop from live event to prevented shortage, runnable on a laptop |
| **Clear user flow** | Surge → risk → recommendation → task → completion → reconciled inventory |
| **Practical benefit** | Fewer stock-outs, less search time, better utilisation of existing equipment |
| **Scale story** | Category- and ward-agnostic engine; additional sites are configuration, not new code |

Detailed mapping: [`docs/RUBRIC.md`](docs/RUBRIC.md).

---

## Deliberately out of scope (MVP)

ERP integration · HIS integration · multi-tenancy · agentic AI · copilot/chatbot · advanced MLOps · multi-facility coordination · cross-hospital transfers · warehouse mode · retail mode.

These are roadmap items, not demo requirements. The MVP optimises for three users only: **Operations Manager**, **Inventory Controller**, **Nurse Supervisor**.

---

## Repository layout

```
trackwise-ai/
├── ai/trackwise_ai/       # catalogue, forecaster, risk engine, planner, training
├── backend/app/           # FastAPI, ops engine, stores, routers, telemetry
├── frontend/src/          # Next.js app router, components, client store
├── demo/run_demo.py       # end-to-end scenario driver
├── docs/                  # demo script, AI, 5G, architecture, rubric
├── presentation/          # 8-slide HTML deck + speaker notes
├── architecture/          # Mermaid system diagram
├── assets/                # captured screenshots
├── database/init/         # optional PostgreSQL bootstrap
├── docker-compose.yml
└── Makefile
```

---

## Roadmap

1. **Pilot** — one hospital, 5G slice, RFID gates on the highest-turnover categories.
2. **Integrate** — read-only ADT feed for arrivals; procurement for replenishment.
3. **Expand** — additional wards and categories; per-site calibration refresh.
4. **Scale** — multi-facility view and cross-site transfers once the single-site loop is proven.

---

## Team

Built for AI NXT 2026. Replace this section with team names, roles and contact details before submission.

**North star:** *Predict shortages before they happen. Coordinate action before operations are affected.*
