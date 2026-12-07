# Codebase Structure

**Analysis Date:** 2026-12-07

## Directory Layout

```text
trackwise-ai/
├── ai/                          # Pure-Python AI package (no web deps)
│   ├── artifacts/               # Trained model bundle (demand_model.joblib)
│   └── trackwise_ai/            # Catalogue, forecaster, risk, planner, training
├── backend/                     # FastAPI operations service
│   ├── app/
│   │   ├── routers/             # HTTP + WebSocket endpoints
│   │   ├── services/            # Ops engine, seeding, telemetry, broadcast hub
│   │   └── store/               # Storage port + memory/SQL adapters
│   ├── Dockerfile
│   ├── entrypoint.sh            # Trains the model on first boot if the artifact is missing
│   └── requirements.txt
├── frontend/                    # Next.js 15 control room
│   ├── src/
│   │   ├── app/                 # App Router pages (5 routes)
│   │   ├── components/          # Shared UI components (+ ui/ primitives)
│   │   ├── lib/                 # API client, types, offline engine, utils
│   │   └── store/               # Zustand operations store
│   ├── Dockerfile
│   ├── next.config.ts
│   ├── package.json
│   └── tsconfig.json
├── database/
│   ├── init/001_bootstrap.sql   # Postgres container bootstrap (pgcrypto only)
│   └── schema.sql               # Reference schema for the six tables
├── demo/                        # Terminal-driven scenario scripts
│   ├── run_demo.py              # Full end-to-end story with assertions
│   ├── surge.py                 # Surge trigger helper
│   └── README.md
├── docs/                        # Human documentation (AI, 5G, architecture, demo, rubric)
├── presentation/                # Pitch deck HTML + speaker notes
├── architecture/system.mmd      # Mermaid system diagram
├── assets/                      # Captured screenshots for the submission
├── docker-compose.yml           # db, cache, backend, frontend
├── Makefile                     # up/down/backend/frontend/train/test/reset/demo
├── README.md
└── .env.example                 # Environment template (contents not read)
```

## Directory Purposes

**`ai/trackwise_ai/`:**
- Purpose: Domain and inference core, importable as `trackwise_ai`.
- Contains: `catalog.py` (196 lines), `forecast.py` (189), `risk.py` (141), `recommend.py` (200), `train.py` (207), `__init__.py`.
- Key files: `ai/trackwise_ai/catalog.py` (facility/categories/calibration), `ai/trackwise_ai/forecast.py`, `ai/trackwise_ai/risk.py`, `ai/trackwise_ai/recommend.py`.

**`ai/artifacts/`:**
- Purpose: Trained model bundle consumed at runtime.
- Contains: `demand_model.joblib`.
- Key files: `ai/artifacts/demand_model.joblib`.

**`backend/app/`:**
- Purpose: FastAPI application package (`app`).
- Contains: `main.py` (72), `config.py` (40), `deps.py` (20), `db.py` (53), `models.py` (142), `schemas.py` (257).
- Key files: `backend/app/main.py` (app factory), `backend/app/schemas.py` (shared contracts), `backend/app/config.py` (env settings).

**`backend/app/routers/`:**
- Purpose: Transport layer, one module per concern.
- Contains: `read.py` (85), `workflow.py` (52), `demo.py` (46), `ws.py` (39).
- Key files: `backend/app/routers/read.py`, `backend/app/routers/workflow.py`, `backend/app/routers/ws.py`.

**`backend/app/services/`:**
- Purpose: Application services.
- Contains: `engine.py` (684), `seed.py` (191), `telemetry.py` (113), `broadcast.py` (54).
- Key files: `backend/app/services/engine.py` (the single mutation loop).

**`backend/app/store/`:**
- Purpose: Persistence adapters behind one port.
- Contains: `base.py` (57), `memory.py` (65), `sql.py` (100), `__init__.py` (44, factory).
- Key files: `backend/app/store/base.py`, `backend/app/store/__init__.py`.

**`frontend/src/app/`:**
- Purpose: Next.js App Router routes.
- Contains: `layout.tsx` (root shell), `page.tsx` (dashboard, 373), `assets/page.tsx` (189), `recommendations/page.tsx` (208), `tasks/page.tsx` (120), `digital-twin/page.tsx` (190), `globals.css`, `icon.svg`.

**`frontend/src/components/`:**
- Purpose: Reusable presentational and interactive components.
- Contains: `app-shell.tsx` (196), `demo-bar.tsx` (96), `facility-map.tsx` (159), `task-card.tsx` (127), `recommendation-card.tsx` (109), `risk-gauge.tsx`, `coverage-bar.tsx`, `event-feed.tsx`, `sparkline.tsx`, `page-header.tsx`.
- Key files: `frontend/src/components/app-shell.tsx` (navigation + global notices).

**`frontend/src/components/ui/`:**
- Purpose: Generic primitives.
- Contains: `badge.tsx`, `button.tsx`, `card.tsx`.

**`frontend/src/lib/`:**
- Purpose: Non-React client logic.
- Contains: `api.ts` (53, typed fetch client), `types.ts` (184, backend contract mirrors), `domain.ts` (435, offline engine), `utils.ts` (40, `cn`, formatting helpers).
- Key files: `frontend/src/lib/api.ts`, `frontend/src/lib/domain.ts`, `frontend/src/lib/types.ts`.

**`frontend/src/store/`:**
- Purpose: Client state.
- Contains: `ops.ts` (340) — Zustand store with WebSocket lifecycle, polling fallback, demo mode, and all user actions.

**`database/`:**
- Purpose: PostgreSQL bootstrap and reference schema.
- Contains: `schema.sql` (130), `init/001_bootstrap.sql` (8).
- Key files: `database/schema.sql`.

**`demo/`:**
- Purpose: Terminal demo drivers, standard library only.
- Contains: `run_demo.py` (212), `surge.py` (132), `README.md`.

**`docs/`:**
- Purpose: Narrative documentation for judges and developers.
- Contains: `ARCHITECTURE.md`, `AI.md`, `5G.md`, `DEMO.md`, `RUBRIC.md`.

**`presentation/` and `assets/`:**
- Purpose: Submission material. `presentation/deck.html` + `presentation/PITCH.md`; `assets/*.png` screenshots.

**`architecture/`:**
- Purpose: Source Mermaid diagram (`system.mmd`).

## Key File Locations

**Entry Points:**
- `backend/app/main.py`: FastAPI app, lifespan bootstrap, router registration, `/health`, `/api/meta`.
- `frontend/src/app/layout.tsx`: root layout wrapping every page in `AppShell`.
- `demo/run_demo.py`: end-to-end scenario driver.
- `ai/trackwise_ai/train.py`: training CLI (`python -m trackwise_ai.train`).
- `backend/entrypoint.sh`: container entrypoint that trains the model when missing.

**Configuration:**
- `backend/app/config.py`: all runtime settings (`TRACKWISE_*` env prefix).
- `frontend/next.config.ts`: standalone output, `/api` rewrite to the backend, `/docs-api`.
- `frontend/tsconfig.json`: path alias `@/*` → `./src/*`.
- `docker-compose.yml`: four services (db, cache, backend, frontend).
- `Makefile`: developer shortcuts.
- `.env.example`: environment template (existence noted only).

**Core Logic:**
- `backend/app/services/engine.py`: ingest → compute → plan → persist → publish.
- `ai/trackwise_ai/forecast.py`: demand model + heuristic fallback.
- `ai/trackwise_ai/risk.py`: calibrated logistic risk curve.
- `ai/trackwise_ai/recommend.py`: transfer planner.
- `frontend/src/store/ops.ts`: live/demo mode state machine.
- `frontend/src/lib/domain.ts`: offline mirror of the risk/planning maths.

**Testing:**
- No test directory or test files exist in the repository. `make test` runs `python -m pytest -q` in `backend/`, so specs would conventionally live under `backend/` (e.g. `backend/tests/`).

## Naming Conventions

**Files:**
- Python: `snake_case.py` (`engine.py`, `schemas.py`, `read.py`).
- TypeScript components: `kebab-case.tsx` (`app-shell.tsx`, `risk-gauge.tsx`).
- Next.js routes: directory per URL segment with `page.tsx` (`app/digital-twin/page.tsx`).
- Lib/store modules: short lowercase nouns (`api.ts`, `types.ts`, `domain.ts`, `utils.ts`, `ops.ts`).

**Directories:**
- Lowercase, plural for collections (`routers/`, `services/`, `store/`, `components/`, `docs/`).
- Domain packages named after the product (`trackwise_ai`).

**Code symbols:**
- Python classes PascalCase (`OpsEngine`, `MemoryStore`, `RiskBreakdown`), functions/methods snake_case (`_apply_transfer`, `recommend_transfer`).
- Private helpers prefixed with `_` (`_compute`, `_plan`, `_assemble`).
- TypeScript components/interfaces PascalCase (`AppShell`, `OpsStore`), hooks camelCase with `use` prefix (`useOps`).
- IDs use typed prefixes: `rec-…`, `tsk-…`, `evt-…` (`backend/app/services/engine.py`).

## Where to Add New Code

**New inventory category or ward:**
- Primary code: `ai/trackwise_ai/catalog.py` (`Location`, `Category`, `LOCATIONS`, `CATEGORIES`, seed stock).
- Mirror: `frontend/src/lib/domain.ts` (`CATEGORIES`, `LOCATIONS`) so the offline engine stays identical.
- No schema change needed: inventory rows are (location, category) cells.

**New AI capability (e.g. a better planner):**
- Implementation: a new module in `ai/trackwise_ai/`, imported and wired in `backend/app/services/engine.py`.
- Keep pure Python with no FastAPI/DB imports so it stays reusable by `train.py` and the demo scripts.

**New API endpoint:**
- Add to the matching router in `backend/app/routers/` (`read.py` for GETs, `workflow.py` for writes, `demo.py` for scenario controls).
- Routers are auto-mounted at both `/` and `/api` by `backend/app/main.py:47-49`; no registration change needed if you extend an existing router.
- Define request/response models in `backend/app/schemas.py` and mirror the types in `frontend/src/lib/types.ts`.

**New persistence backend:**
- Implement `Store` from `backend/app/store/base.py` in a new `backend/app/store/<adapter>.py`, then register it in `get_store()` (`backend/app/store/__init__.py`).

**New frontend page:**
- Create `frontend/src/app/<route>/page.tsx`; navigation entries live in `frontend/src/components/app-shell.tsx` (`NAV`).
- Read state via `useOps` from `frontend/src/store/ops.ts`; never fetch directly from pages.

**New UI component:**
- Shared component: `frontend/src/components/<name>.tsx`; generic primitive: `frontend/src/components/ui/<name>.tsx`.
- Use the `@/` alias (`@/components/...`, `@/lib/...`) and `cn()` from `frontend/src/lib/utils.ts`.

**Utilities:**
- Backend shared helpers: keep inside the owning service module or `backend/app/services/`.
- Frontend shared helpers: `frontend/src/lib/utils.ts`.

**Database schema changes:**
- Update `backend/app/models.py` (SQLAlchemy rows; tables are created with `Base.metadata.create_all`) and keep `database/schema.sql` in sync as the reference.

## Special Directories

**`frontend/.next/`:**
- Purpose: Next.js build output.
- Generated: Yes.
- Committed: No (gitignored).

**`frontend/node_modules/`:**
- Purpose: Installed npm dependencies.
- Generated: Yes.
- Committed: No.

**`.venv-verify/`:**
- Purpose: Local Python virtualenv used to run/verify the backend on this machine.
- Generated: Yes.
- Committed: No (gitignored as `.venv-verify/`).

**`__pycache__/` (multiple locations):**
- Purpose: Python bytecode caches.
- Generated: Yes.
- Committed: No.

**`ai/artifacts/`:**
- Purpose: Trained demand model consumed by `DemandForecaster`.
- Generated: Yes (by `trackwise_ai.train`).
- Committed: Yes (`demand_model.joblib` is present in the repo so the demo runs without training).

**`assets/`:**
- Purpose: Screenshots embedded in the submission.
- Generated: No (captured manually).
- Committed: Yes.

**`presentation/`:**
- Purpose: Static pitch deck (`deck.html`) and speaker notes (`PITCH.md`).
- Generated: No.
- Committed: Yes.

---

*Structure analysis: 2026-12-07*
