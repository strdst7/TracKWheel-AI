# TrackWheels — Real-Time Hospital Wheelchair & Bed Tracking (AINXT 2026)

> **Predict shortages before they happen. Coordinate action before operations are affected.**  
> **Challenge:** Real-Time Goods & Inventory Tracking

TrackWheels tracks wheelchairs and beds across the hospital with UHF RFID readers on 5G indoor gateways, and integrates **live patient occupancy** so the AI can forecast where chairs will be needed before anyone is waiting. *We didn't buy a single wheelchair. We moved four.*

## Hardware infrastructure (represented in the app)

| Layer | What | In the app |
| --- | --- | --- |
| RFID tags | UHF tag on every wheelchair and transport bed | `assets.rfid_tag` |
| UHF readers | One per ward doorway, ED triage, elevator lobby, ED ambulance bay, main gate | `src/lib/readers.ts` → `READER_NETWORK`; reader grid on `/digital-twin` |
| 5G indoor gateways | Reader → short Ethernet patch → 5G gateway → surge engine | Every telemetry event shows `UHF-… → 5G-GW-… → server` |
| Controlled exits | Main gate & ambulance-bay reads without a transfer order raise a security alert | "Gate test" on `/assets`; `Security Hold` status; `GATE_ALERT` event |
| ADT / bed-management feed | Beds occupied, admissions pending, discharges per zone | `ward_occupancy` table; `/api/occupancy`; occupancy strip on `/` |

## Scope: medical equipment only

TrackWheels tracks four classes of movable medical equipment: **wheelchairs, transport beds, crash carts and portable equipment**. Consumable supplies (PPE, kits) are deliberately out of scope: they are not tracked, shown or used in the forecast. The risk score is built from equipment and patient-occupancy signals only (demand vs. capacity gap, admissions surge, fleet utilisation, ready pool). Demand forecasting currently covers wheelchairs; the other three classes are tracked and can be moved by workforce tasks.

The interface is available in **English and Bahasa Melayu** (EN / BM switch in the top bar; `src/lib/i18n.tsx`).

## One loop of data

1. **RFID tag → UHF reader** — a wheelchair passes under the Ward B doorway reader (`UHF-WB-DOOR`).
2. **UHF reader → 5G gateway** — the tag ID goes over an Ethernet patch into the gateway beside it (`5G-GW-B1`).
3. **5G gateway → surge engine** — the scan arrives in milliseconds; the live map updates, the AI re-forecasts, and if a shortage is predicted a task is pushed to a porter's phone.

**Demand model:** `chairs needed = admissions pending + discharges + 0.1 × occupied beds`; `shortage = needed − (available + in-use returning)`; `transfer = min(shortage, donor surplus above its safety floor)`.

---

## Primary Demo Scenario: Ward B Patient Surge

1. **Baseline:** Ward B has **8 Available Wheelchairs** and a **12% Risk Score** (*Healthy — Green*).
2. **Acute Surge:** Patient demand spikes in Ward B (**Expected Demand: 15**, **Available: 8**).
3. **AI Risk Escalation:** TrackWise AI elevates Ward B's **Risk Score to 91%** (*Critical — Red*, 94% confidence).
4. **Intervention Recommendation:** Cross-ward optimizer verifies Ward C holds 11 wheelchairs (+6 surplus) and recommends:  
   **`Transfer 4 wheelchairs from Ward C to Ward B`**
5. **Closed-Loop Workforce Execution:** Task moves `Created → Assigned → Accepted (5G QR Transit) → Completed (Ultra5G RFID Gate)`.
6. **Shortage Prevented:** Ward B capacity increases to **12 wheelchairs**, and **Risk Score drops to 11%** (*Healthy — Green*).

---

## Application Pages

- `/` — **Operations Dashboard**: Facility Health KPI, Peak & Zone Risk Gauges, Critical Alerts, Fleet Utilisation, AI Recommendations, and Live Ultra5G Telemetry Bus.
- `/mobile` — **Porter phone**: the 5G handheld view (also available as a slide-in panel on every page).
- `/digital-twin` — **Live Facility Digital Twin**: Spatial floorplan of **Ward A**, **Ward B**, **Ward C**, and **Emergency Department** (`#22C55E` Healthy, `#F59E0B` At Risk, `#DC2626` Critical) with animated 5G transfer corridors and instant asset movement simulation.
- `/assets` — **Inventory & assets**: RFID-tracked medical equipment only (wheelchairs, transport beds, crash carts and portable equipment), with search, filters, reader-scan simulation and the unauthorized-exit test.
- `/recommendations` — **AI Risk & Recommendation Engine**: Explainable XGBoost feature attributions, 6-hour demand forecast curves, active transfer recommendations, and interactive `POST /predict` simulation sandbox.
- `/tasks` — **Workforce Task Management**: 4-column operational pipeline (`Created`, `Assigned`, `Accepted`, `Completed`) synchronized with physical asset movements in PostgreSQL.

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/assets` (`/assets` on FastAPI) | List all RFID-tracked hospital assets |
| `PATCH` | `/api/assets` | Simulate live 5G RFID Gate / QR Scan asset relocation |
| `GET` | `/api/recommendations` | Fetch active AI redistribution & replenishment recommendations |
| `GET` | `/api/risks` (`/risks`) | Fetch live zone risk assessments & hourly demand forecasts |
| `GET` | `/api/tasks` | List workforce tasks across all 4 lifecycle states |
| `POST` | `/api/tasks` | Create a new workforce redistribution task |
| `PATCH` | `/api/tasks/{id}` | Advance task (`Created`, `Assigned`, `Accepted`, `Completed`) |
| `POST` | `/api/predict` (`/predict`) | Run live XGBoost + Rule Engine shortage prediction |
| `GET/PATCH` | `/api/occupancy` | Live patient occupancy per zone; PATCH pushes an ADT change and the AI re-forecasts |
| `POST` | `/api/scenario` | Drive or reset the Primary Ward B Surge Demo Scenario |

---

## Repository Structure

```text
trackwise-ai/
├── src/                    # Fullstack Next.js App Router UI, Drizzle ORM & API Routes
│   ├── app/                # /, /assets, /tasks, /recommendations, /digital-twin, /api/*
│   ├── components/         # Enterprise Healthcare AppShell & RiskGauge
│   ├── db/                 # PostgreSQL Drizzle schema & connection pool
│   ├── lib/                # XGBoost/Rule AI engine & hospital telemetry service
│   └── store/              # Zustand real-time operational state store
├── backend/                # Standalone FastAPI (Python 3.13) + SQLAlchemy + Redis service
├── ai/                     # Python XGBoostRegressor & Redistribution Rule Engine
├── database/               # PostgreSQL DDL & initial seed SQL
├── architecture/           # Mermaid & dataflow system architecture diagrams
├── presentation/           # 3-minute AINXT 2026 pitch script
├── demo/                   # Step-by-step Ward B Surge demo runbook
├── docs/                   # Judging criteria alignment matrix
├── Dockerfile              # Next.js production container
└── docker-compose.yml      # Local multi-container orchestration (Postgres, Redis, FastAPI, Next.js)
```

---

## Run Locally with Docker Compose

```bash
docker compose up --build
```

- **Web Dashboard & Digital Twin:** `http://localhost:3000`
- **FastAPI + XGBoost Docs:** `http://localhost:8000/docs`
