# Coding Conventions

**Analysis Date:** 2026-12-07

## Naming Patterns

**Files:**
- Python modules: `snake_case` (`backend/app/store/memory.py`, `ai/trackwise_ai/forecast.py`). Packages are directories with `__init__.py` that re-export via `__all__` (`backend/app/store/__init__.py`, `ai/trackwise_ai/__init__.py`).
- TypeScript components: `kebab-case` (`frontend/src/components/task-card.tsx`, `frontend/src/components/event-feed.tsx`). UI primitives use a single lowercase word (`frontend/src/components/ui/button.tsx`, `badge.tsx`, `card.tsx`).
- Next.js App Router files use the framework-mandated names `page.tsx` and `layout.tsx` (`frontend/src/app/tasks/page.tsx`, `frontend/src/app/layout.tsx`).
- TS libraries/stores: lowercase (`frontend/src/lib/api.ts`, `frontend/src/lib/utils.ts`, `frontend/src/store/ops.ts`).

**Functions:**
- Python: verb-first `snake_case` (`get_engine`, `save_inventory`, `recommend_transfer`, `risk_band`). Internal helpers are prefixed with a single underscore (`_compute`, `_plan`, `_demand_for` in `backend/app/services/engine.py`; `_task_row` in `backend/app/store/sql.py`).
- TypeScript: `camelCase` (`computeState`, `seedDemoState`, `bandTone`, `withEvents`). Store actions are verbs (`triggerSurge`, `advanceTask`, `dismissNotice`) in `frontend/src/store/ops.ts`.

**Variables:**
- Python: `snake_case`. Short domain loop names are preferred (`item`, `cell`, `rec`, `task`, `loc`, `cat`) in `backend/app/services/engine.py`.
- TypeScript: `camelCase` for locals, but API-shaped data fields stay `snake_case` to mirror the backend JSON (`location_id`, `risk_before`, `expected_demand`) as defined in `frontend/src/lib/types.ts`.
- Module constants: `UPPER_SNAKE` in both languages (`TASK_FLOW`, `FEATURE_NAMES`, `HEALTHY_MAX` in Python; `NAV`, `STEPS`, `PRIORITY_TONE`, `SEED_STOCK` in `frontend/src/components/task-card.tsx` and `frontend/src/lib/domain.ts`).

**Types:**
- Python: `PascalCase` classes for Pydantic models and SQLAlchemy rows (`DashboardState`, `RiskCell` in `backend/app/schemas.py`; `AssetRow`, `InventoryRow` in `backend/app/models.py`) and dataclasses (`Category`, `Location` in `ai/trackwise_ai/catalog.py`; `ForecastResult`, `RiskBreakdown`, `RecommendationPlan`).
- String-union aliases are `PascalCase` `Literal`s declared at the top of the schema module: `TaskStatus`, `RiskBand` (`backend/app/schemas.py:10-11`).
- TypeScript: `PascalCase` `interface`/`type` (`DashboardState`, `RiskCell`, `TaskStatus`, `RiskBand`) in `frontend/src/lib/types.ts`.

## Code Style

**Formatting:**
- No formatter is configured in the repository: there is no `.prettierrc`, `eslint.config.*`, `biome.json`, `.editorconfig`, `ruff.toml`, `pyproject.toml`, `setup.cfg` or `mypy.ini`.
- Python (observed convention): 4-space indentation, double quotes, trailing commas in multi-line calls, two blank lines between top-level definitions. Lines are mostly under ~120 characters; no strict limit is enforced (`backend/app/services/engine.py` has some long lines).
- TypeScript (observed convention): 2-space indentation, double quotes, semicolons, trailing commas, long Tailwind `className` strings (Prettier-style output without a Prettier config).
- Every Python module (except trivial `__init__` re-exports) starts with `from __future__ import annotations` (`backend/app/main.py:1`, `ai/trackwise_ai/risk.py:17`, `demo/run_demo.py:12`).
- Time is always timezone-aware UTC: `datetime.now(timezone.utc)` via local `_now()` / `utcnow()` helpers (`backend/app/services/engine.py:62-63`, `backend/app/schemas.py:14-15`). Never naive datetimes.

**Linting:**
- TypeScript is checked by the compiler only: `"strict": true` in `frontend/tsconfig.json:7`, run with `npm run typecheck` (`tsc --noEmit`) from `frontend/package.json:9`.
- Python has no configured linter/type checker. Type hints are comprehensive and `# type: ignore[arg-type]` is used sparingly (5 occurrences, e.g. `backend/app/services/engine.py:146`).
- No pre-commit hooks or CI lint stage exist.

## Import Organization

**Order (Python):**
1. Standard library (`import logging`, `from datetime import datetime`)
2. Blank line, third-party (`from fastapi import APIRouter`, `import numpy as np`)
3. Blank line, first-party (`from app.schemas import ...`, `from trackwise_ai.risk import RiskEngine`)

Example: `backend/app/services/engine.py:12-49`.

**Order (TypeScript):**
1. Framework/third-party (`next/link`, `lucide-react`, `zustand`, `react`)
2. Blank line
3. Local `@/` imports (`@/components/...`, `@/lib/...`, `@/store/ops`)

Example: `frontend/src/app/page.tsx:3-26`.

**Path Aliases:**
- `@/*` maps to `./src/*` (`frontend/tsconfig.json:17`). All cross-directory imports in the frontend use it; relative imports appear only within `lib` (`frontend/src/lib/api.ts:1`).

**Python specifics:**
- Absolute imports only inside the backend (`from app.store.memory import MemoryStore`), never relative.
- Local (function-scope) imports are used deliberately to keep optional dependencies lazy: `from app.models import Base` inside `init_engine` (`backend/app/db.py:36`), `from app.store.sql import SqlStore` inside `get_store` (`backend/app/store/__init__.py:28`), `import joblib` inside `_load`/`main` (`ai/trackwise_ai/forecast.py:104`, `ai/trackwise_ai/train.py:191`).
- Type-only imports in TS use `import type` (`frontend/src/lib/api.ts:1`, `frontend/src/components/task-card.tsx:8`).

## Error Handling

**Patterns (Python):**
- The service layer raises `ValueError` with a human-readable message; routers translate it to HTTP:
  ```python
  try:
      return await get_engine().create_task(payload)
  except ValueError as exc:
      raise HTTPException(status_code=400, detail=str(exc)) from exc
  ```
  (`backend/app/routers/workflow.py:21-27`)
- 404 vs 400 is decided by inspecting the message: `code = 404 if "not found" in message else 400` (`backend/app/routers/workflow.py:35`).
- Illegal workflow transitions are guarded by the `TASK_FLOW` state machine (`backend/app/services/engine.py:53-59`) and raise `ValueError(f"illegal transition ...")` (`backend/app/services/engine.py:482-484`).
- Graceful degradation for optional infrastructure uses broad `except Exception` plus logging, never a crash: PostgreSQL fallback to memory (`backend/app/db.py:43-47`), missing/broken model artifact to heuristic (`ai/trackwise_ai/forecast.py:110-112`), WebSocket transport errors (`backend/app/routers/ws.py:36-37`, `backend/app/services/broadcast.py:44-47`).
- Validation errors in routers raise `HTTPException` directly (`backend/app/routers/demo.py:43-44`).

**Patterns (TypeScript):**
- A single `request<T>` fetch wrapper throws on non-OK responses with status and a truncated body (`frontend/src/lib/api.ts:10-28`); every call has a 4 s `AbortController` timeout.
- Zustand actions catch failures and degrade to the local demo engine or set `lastError` (`frontend/src/store/ops.ts:105-107`, `frontend/src/store/ops.ts:114-116`).
- UI code guards on missing state with an early return: `if (!state) return null;` (`frontend/src/app/page.tsx:30`, `frontend/src/app/tasks/page.tsx:22`).

## Logging

**Framework:** Python standard library `logging` (no structured logging library). The frontend has no logging.

**Patterns:**
- One namespaced logger per area: `trackwise.engine`, `trackwise.ws`, `trackwise.db`, `trackwise.store` (`backend/app/services/engine.py:51`, `backend/app/services/broadcast.py:15`, `backend/app/db.py:13`, `backend/app/store/__init__.py:9`).
- Global config once in `backend/app/main.py:14`: `logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")`.
- `logger.info` for lifecycle/state changes, `logger.debug` for per-request detail (`backend/app/services/engine.py:239`), `logger.warning` for degraded fallbacks (`backend/app/db.py:44`).

## Comments

**When to Comment:**
- Comments explain *why*, usually calibration rationale, demo constraints, or a deliberate trade-off (e.g. `backend/app/services/engine.py:220-221`, `backend/app/services/seed.py:95-96`, `ai/trackwise_ai/forecast.py:150-151`).
- Module docstrings are narrative and carry the design rationale (`backend/app/store/base.py:1-8`, `ai/trackwise_ai/catalog.py:1-5`, `frontend/src/lib/domain.ts:1-8`).
- Sphinx-style `#:` comments document dataclass/settings fields (`ai/trackwise_ai/catalog.py:18-24`, `backend/app/config.py:18`).
- Section banner comments organize long files: `# ------------------------------------------------------------------- startup` (`backend/app/services/engine.py:75`, `backend/app/store/...`).
- There are no `TODO`/`FIXME`/`HACK`/`XXX` comments in the repository.

**JSDoc/TSDoc:**
- Minimal. One file-level block comment in `frontend/src/lib/domain.ts:1-8` and one field-level `/** ... */` on `history` in `frontend/src/lib/types.ts:175`. Components and helpers are uncommented.

## Function Design

**Size:** The engine class is large (`backend/app/services/engine.py`, 684 lines) but organized into private helpers (`_compute`, `_plan`, `_assemble`, `_apply_transfer`, `_log`) and section banners. Utility modules stay small (`frontend/src/lib/utils.ts`, 40 lines).

**Parameters:**
- Explicit type hints on every parameter and return value.
- Keyword-only arguments for optional knobs after `*` (`ai/trackwise_ai/recommend.py:96`, `ai/trackwise_ai/risk.py:74-79`).
- Pydantic models are passed as whole request objects rather than many scalars (`TaskCreate`, `ScanEvent`, `SurgeRequest`) in `backend/app/services/engine.py`.

**Return Values:**
- Python functions always declare return types, including `-> None`.
- Core logic returns typed models or dataclasses (`DashboardState`, `RiskBreakdown`, `ForecastResult`, `RecommendationPlan | None`), not raw dicts. Dataclasses expose `as_dict()` for serialization at the JSON boundary (`ai/trackwise_ai/forecast.py:65`, `ai/trackwise_ai/risk.py:48`, `ai/trackwise_ai/recommend.py:59`).
- Ad-hoc endpoints (`health`, `meta`, `profiles`) return plain `dict` (`backend/app/main.py:54`, `backend/app/routers/demo.py:37`).

## Module Design

**Exports:**
- Python packages declare `__all__` (`backend/app/store/__init__.py:44`, `ai/trackwise_ai/__init__.py:19-31`).
- TypeScript components use named exports (`export function TaskCard`); Next.js pages/layouts use default exports (`export default function DashboardPage`, `frontend/src/app/layout.tsx:12`).
- No barrel files in the frontend; imports point directly at the owning module.

**Component structure (frontend):**
- `"use client"` is the first line only when the file uses hooks, browser APIs or the Zustand store (`frontend/src/app/page.tsx:1`, `frontend/src/components/app-shell.tsx:1`, `frontend/src/store/ops.ts:1`). Presentational components stay server-compatible with no directive (`risk-gauge.tsx`, `coverage-bar.tsx`, `sparkline.tsx`, `ui/*`).
- Props are typed inline in the destructured signature rather than via a named interface:
  ```tsx
  export function Sparkline({ points, stroke = "#2563eb", ... }: {
    points: number[];
    stroke?: string;
  }) { ... }
  ```
  (`frontend/src/components/sparkline.tsx:1-13`)
- UI variants use `class-variance-authority` (`frontend/src/components/ui/button.tsx:6-27`, `frontend/src/components/ui/badge.tsx:6-20`).
- Conditional classes go through `cn()` (`clsx` + `tailwind-merge`) from `frontend/src/lib/utils.ts:4-6`.
- Design tokens are semantic Tailwind v4 theme variables declared in `frontend/src/app/globals.css:3-24` (`text-critical`, `bg-brand-soft`, `border-line`); never raw hex classes in components. Utility classes `.num`, `.card`, `.animate-rise`, `.scroll-thin` are defined in the same file.

**Backend layout:**
- Routers are thin (`backend/app/routers/read.py`, `workflow.py`, `demo.py`, `ws.py`): each declares `router = APIRouter(tags=[...])` (with `prefix="/demo"` for demo), annotates `response_model`, and delegates to the engine. Both bare and `/api`-prefixed mounts are registered in `backend/app/main.py:47-49`.
- Routes are `def` for pure reads and `async def` for mutations/IO (`backend/app/routers/read.py` vs `backend/app/routers/workflow.py:22`).

**Store pattern:**
- `Store` is an ABC with `@abstractmethod` `...` bodies (`backend/app/store/base.py:28-57`); `MemoryStore` and `SqlStore` implement identical semantics. The service layer only talks to the port.

## SQL Conventions

- Uppercase keywords, aligned column types, `snake_case` identifiers.
- `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` everywhere (`database/schema.sql`).
- `TIMESTAMPTZ` for timestamps, `JSONB` with explicit defaults (`'[]'::jsonb`, `'{}'::jsonb`), `DOUBLE PRECISION` for floats.
- Index naming: `ix_<table>_<column>` (e.g. `ix_risk_band`, `ix_tasks_created`).
- Header comment explains the file's relationship to `backend/app/models.py` (`database/schema.sql:1-4`).

---

*Convention analysis: 2026-12-07*
