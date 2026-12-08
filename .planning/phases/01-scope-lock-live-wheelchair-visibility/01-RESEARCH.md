# Phase 1 Research: Scope Lock & Live Wheelchair Visibility

**Researched:** 2026-12-08
**Phase requirements:** INV-01, INV-02, INV-03, INV-04, UX-01, UX-02
**Confidence:** High on data model and reuse map (read directly from the codebase); medium on simulator cadence and non-Ward-B seed composition (discretion areas).

---

## Summary

The existing TrackWise AI codebase already contains almost all of the substrate Phase 1 needs:
four hospital zones that exactly match the v1 scope (`ward-a`, `ward-b`, `ward-c`, `ed`), the
FastAPI + `OpsEngine` mutation loop, a store port with PostgreSQL and in-memory adapters, a
WebSocket hub pushing full state snapshots, a Next.js 15 shell with all five views, and a Zustand
store that already handles WebSocket + polling fallback. Phase 1 is therefore a
**prune-and-refocus** phase, not a greenfield build.

The real gaps are:

1. **The asset ledger is an afterthought.** `seed.build_assets()` samples at most 6 assets per
   zone/category cell instead of one record per unit, so the registry cannot reconcile with the
   aggregate inventory counts.
2. **Inventory is aggregate-first.** `InventoryItem` counters are mutated directly by scans; the
   asset list is never the source of truth. D-06 reverses this: per-zone counts must be derived
   from the asset ledger.
3. **The lifecycle is four-state.** `Asset.status` is `available | in_use | maintenance |
   in_transit` in Pydantic, SQL and TypeScript. D-07 requires a fifth state, `cleaning`.
4. **Six categories are seeded and rendered.** All of the non-wheelchair categories and their
   seed stock must go.
5. **The UI presents risk, recommendations and tasks as if Phases 2–4 already existed.** D-12/D-13
   require honest placeholders until those phases land.
6. **There is no test infrastructure.** `Makefile test` runs pytest, but pytest is not installed
   and no test file exists.

---

## Locked decisions (from 01-CONTEXT.md)

| ID | Decision | Planning implication |
|----|----------|----------------------|
| D-01 | Keep Next.js 15 App Router shell; do not migrate to the Vite SPA proposed in `.planning/research/` | Ignore the Vite SPA proposal; prune the existing `frontend/` |
| D-02 | Keep FastAPI app, prune to v1 flow: OpsEngine, store port, thin routers, WS hub | Do not introduce new frameworks or a second service layer |
| D-03 | PostgreSQL is source of truth with automatic in-memory fallback | Keep both `SqlStore` and `MemoryStore`; every model change lands in `models.py` **and** `database/schema.sql` |
| D-04 | Phase 1 ingress is HTTP (`POST /api/events/scan`, demo endpoints); MQTT in Phase 6 | Ingest must stay transport-agnostic (one engine method, many callers) |
| D-05 | Real-time delivery is the existing WS full-snapshot push | Never patch state locally in live mode; every mutation ends in `publish()` |
| D-06 | Asset-level ledger: one record per unit (asset ID, zone, status, last-seen); per-zone counts derived | `assets` table is the primary record; `InventoryItem` becomes a projection |
| D-07 | Five lifecycle states: `available`, `in_use`, `in_transit`, `cleaning`, `maintenance` | Extend Pydantic literal, SQL column, TS union |
| D-08 | Only `available` counts toward availability; `in_use` is the headline "in use" count; other states individually visible | Derivation rule must be explicit and tested |
| D-09 | Cleaning/maintenance stay visible but never inflate available stock; Ward B = 12 total, 8 available, 2 in use, 1 cleaning, 1 maintenance | Exact seed fixture for Ward B |
| D-10 | Three event sources: operator controls (surge/reset/manual), background simulator, HTTP ingestion | Simulator must call the same engine method as HTTP |
| D-11 | A real scan and a simulator tick are indistinguishable after ingestion | No `source` branching inside the pipeline |
| D-12 | Full five-view shell on day one; unowned views show honest empty states | Keep nav; replace page bodies with placeholders |
| D-13 | Dashboard and Inventory render from live API; risk/rec/task panels placeholder until Phases 2–4; twin is a shell until Phase 5 | Dashboard rebuild is availability-first |

---

## Current system inventory: reuse, prune, change

| Component | File | Disposition |
|-----------|------|-------------|
| Zone catalogue (4 zones) | `ai/trackwise_ai/catalog.py:58-65` | **Reuse as-is** — already exactly Ward A/B/C/ED |
| Category catalogue (6 categories) | `ai/trackwise_ai/catalog.py:67-150` | **Prune to wheelchair only** |
| Seed stock (24 rows) | `ai/trackwise_ai/catalog.py:156-182` | **Prune to 4 wheelchair rows** |
| Asset type map | `ai/trackwise_ai/catalog.py:185-192` | Prune to wheelchair |
| `OpsEngine` mutation loop | `backend/app/services/engine.py` | **Keep**, refocus mutations on the ledger |
| Store port + `Snapshot` | `backend/app/store/base.py` | Keep; add any ledger queries needed |
| `MemoryStore` / `SqlStore` | `backend/app/store/{memory,sql}.py` | Keep both (D-03) |
| DB models (6 tables) | `backend/app/models.py` | Keep; add `cleaning` column to inventory; ledger stays in `assets` |
| SQL schema | `database/schema.sql` | Mirror model changes |
| Pydantic contracts | `backend/app/schemas.py` | Extend `Asset.status`, `InventoryItem.cleaning`, add adjustment request |
| Read router | `backend/app/routers/read.py` | Keep (`/facility`, `/inventory`, `/assets`, `/events`) |
| Workflow router | `backend/app/routers/workflow.py` | Keep scan ingest; add operator adjustment endpoint |
| Demo router | `backend/app/routers/demo.py` | Keep surge/reset |
| WS router + hub | `backend/app/routers/ws.py`, `services/broadcast.py` | **Reuse unchanged** |
| Telemetry service | `backend/app/services/telemetry.py` | Keep (event latency logging); the 5G story is Phase 6 |
| Frontend shell + nav | `frontend/src/components/app-shell.tsx` | Keep five nav items |
| Zustand live store | `frontend/src/store/ops.ts` | Keep WS/polling lifecycle; prune actions not owned by Phase 1 |
| Client fallback engine | `frontend/src/lib/domain.ts` | Prune catalogue + seed to wheelchair-only; keep fallback mechanics |
| Dashboard page | `frontend/src/app/page.tsx` | **Rebuild** around wheelchair availability |
| Inventory page | `frontend/src/app/assets/page.tsx` | **Rebuild** as asset registry + zone counts |
| Recommendations / Tasks / Twin pages | `frontend/src/app/{recommendations,tasks,digital-twin}/page.tsx` | Replace bodies with honest empty states (D-12) |
| `demo-bar.tsx` network switcher | `frontend/src/components/demo-bar.tsx` | Discretion: keep surge/reset; the radio-profile switcher belongs to Phase 6 |
| AI forecast/risk/recommend modules | `ai/trackwise_ai/{forecast,risk,recommend,train}.py` | Keep for Phases 2–4; do not delete. Phase 1 UI does not present them as delivered. |

**Repository note:** all application source is currently **untracked** in git (`git status` shows
`??` for `backend/`, `frontend/`, `ai/`, …; only `.planning/` is committed). Executors must stage
explicit paths per task and never `git add -A`, or unrelated files get swept into the first commit.

---

## Target design

### 1. Asset ledger (primary record)

```python
class Asset(BaseModel):
    code: str              # "WC-001" … global sequence, stable across transfers
    type: str              # "Wheelchair"
    category_id: str       # "wheelchair"
    location_id: str       # ward-a | ward-b | ward-c | ed
    location_name: str
    status: AssetStatus    # five states
    last_seen_at: datetime # UTC, updated on every scan/adjustment
```

- Asset codes are `WC-{NNN}` (zero-padded, globally unique). The zone is a *field*, not part of
  the code, so a unit keeps its identity when transferred.
- `last_seen_at` is timezone-aware UTC (`datetime.now(timezone.utc)`), per project convention.
- The `assets` table needs no new columns; only the status domain widens.

### 2. Derived zone projection (not primary)

Keep `InventoryItem` as the read model Phase 2 will consume, but **recompute it from assets**
after every mutation:

```python
def derive_inventory(assets: list[Asset]) -> list[InventoryItem]:
    # per zone:
    #   total      = count(all assets in zone)
    #   available  = count(status == "available")
    #   in_use     = count(status == "in_use")
    #   in_transit = count(status == "in_transit")
    #   cleaning   = count(status == "cleaning")
    #   maintenance= count(status == "maintenance")
    # invariant: total == available + in_use + in_transit + cleaning + maintenance
```

- Add `cleaning: int = 0` to `InventoryItem` (Pydantic + TS + SQL column).
- The projection is persisted through `save_inventory()` so Phase 2's risk engine keeps working,
  but no code path may increment the counters directly.
- `WardView.available` currently comes from the top risk cell (`engine.py:271`); it must come from
  the ledger projection so the ward cards show ledger truth even before Phase 2.

### 3. Lifecycle transition matrix

Operator adjustments may set any valid status; scan directions map to specific transitions:

| Trigger | From | To |
|---------|------|----|
| scan `consume` | available | in_use |
| scan `return` | in_use | available |
| scan `transfer_out` | available | in_transit |
| scan `transfer_in` | in_transit | available (zone changes) |
| operator adjust | any state | any state except no-op (validated, logged) |

Invalid transitions (e.g. `consume` when no available unit exists in the zone) raise
`ValueError("...")`, which the router maps to HTTP 400/404 exactly like today
(`backend/app/routers/workflow.py:35`).

### 4. Event pipeline (D-04, D-10, D-11)

All three sources call the same engine method:

```
operator controls ─┐
simulator tick ────┼─► OpsEngine.apply_asset_event(...) ─► update asset ─► derive inventory
HTTP /events/scan ─┘                                              ─► persist ─► publish WS
```

- `POST /api/events/scan` gains asset-level semantics: if `asset_code` is provided, transition
  that unit; otherwise pick the first `available` unit in the zone (deterministic order by code).
- New `POST /api/assets/adjust` (`AssetAdjust`: `asset_code`, `status`, optional `location_id`)
  for manual operator changes covering all five states.
- Background simulator: `backend/app/services/simulator.py`, an asyncio task started in the
  FastAPI lifespan. Config: `TRACKWISE_SIMULATOR_ENABLED` (default `true`) and
  `TRACKWISE_SIMULATOR_INTERVAL` seconds (default ~8). Tests set it to `false`.
- Surge keeps its meaning as a demand spike: mark 2 available Ward B units `in_use` through the
  same pipeline and record the surge entry; reset re-seeds.

### 5. Seed composition

Ward B is fixed by D-09: **12 total = 8 available + 2 in_use + 1 cleaning + 1 maintenance**.
Other zones are discretion, guided by the existing wheelchair baseline:

| Zone | Total | Available | In use | Cleaning | Maintenance | In transit |
|------|-------|-----------|--------|----------|-------------|------------|
| Ward A | 14 | 9 | 3 | 1 | 1 | 0 |
| Ward B | 12 | 8 | 2 | 1 | 1 | 0 |
| Ward C | 20 | 18 | 2 | 0 | 0 | 0 |
| ED | 12 | 6 | 4 | 1 | 1 | 0 |

Total fleet 58 units, 41 available at baseline. `build_assets()` must emit exactly `total`
records per zone (fix the `min(item.total, 6 …)` sampling at `backend/app/services/seed.py:49`).

### 6. API surface after Phase 1

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/facility` | Full `DashboardState` snapshot |
| GET | `/api/inventory` | Derived zone projection (4 wheelchair rows) |
| GET | `/api/assets` | Registry: code, zone, status, last seen (filters kept) |
| POST | `/api/events/scan` | RFID/QR ingest (asset-level) |
| POST | `/api/assets/adjust` | Operator lifecycle adjustment (new) |
| POST | `/api/demo/surge` | Demand spike through the same pipeline |
| POST | `/api/demo/reset` | Re-seed baseline and broadcast |
| WS | `/ws` | Full-snapshot push on connect and on every mutation |

### 7. Frontend experience

- **Dashboard (`/`)**: four zone cards (Ward A/B/C/ED) each showing available / in use / total,
  plus cleaning, maintenance and in-transit chips; a registry preview; the live event feed; and
  honest placeholder panels ("Risk analysis arrives in Phase 2", "No recommendations yet",
  "No workforce tasks yet"). Updates arrive over WS with no reload.
- **Inventory (`/assets`)**: zone summary strip + the wheelchair registry table (asset, zone,
  status badge for all five states, last seen) with zone/status filters.
- **Recommendations / Workforce / Digital twin**: keep routes and nav; body is a single empty
  state card stating what arrives in which phase.
- Remove risk-score, recommendation and task content from Phase 1 pages; do not present Phase 2–4
  outputs as delivered.

---

## Validation Architecture

No test infrastructure exists today: `Makefile:23-24` runs `python -m pytest -q`, but pytest is
not in `backend/requirements.txt` and there is no `tests/` directory. Wave 0 must install the
framework and scaffold tests before any ledger code is verified.

**Framework:** pytest + FastAPI `TestClient` (httpx). Add `backend/requirements-dev.txt`
(`pytest`, `httpx`) and point the Makefile `test` target at it. Frontend gate is
`npm run typecheck`; wave-end gate adds `npm run build`.

**Test files:**

| File | Covers |
|------|--------|
| `backend/tests/conftest.py` | Env isolation (`TRACKWISE_STORE=memory`, `TRACKWISE_SIMULATOR_ENABLED=false`), singleton resets (`deps.reset_engine`, `store.reset_store`), `TestClient` fixture |
| `backend/tests/test_ledger.py` | Derivation invariants: total = sum of states; only `available` counts; Ward B seed = 12/8/2/1/1 |
| `backend/tests/test_api.py` | `/api/inventory` returns exactly 4 wheelchair zones; `/api/assets` registry fields; scan transitions a unit; adjust validates illegal states (400) |
| `backend/tests/test_realtime.py` | WS client receives a state frame after a mutation with no second GET |
| `backend/tests/test_seed.py` | One asset record per seeded unit; codes unique; fleet total 58 |

**Sampling rate:** quick run `cd backend && python -m pytest -q` after every task; full suite plus
`cd frontend && npm run typecheck` after every wave; `npm run build` before verify-work.

**Manual-only:** none required for Phase 1 acceptance if the WS test above is implemented;
the browser no-reload check remains a human-verify checkpoint for the demo polish task.

---

## Pitfalls to design against

1. **Counter drift.** If scans keep mutating `InventoryItem` counters *and* assets, the two will
   diverge. Make derivation the only writer and assert the invariant in tests.
2. **Global singletons in tests.** `_engine`, `_store`, `telemetry` are module-level; tests must
   reset them in fixtures or order-dependent failures appear.
3. **Sampled assets.** The current seed creates at most 6 assets per cell, so "12 total" cannot be
   reconciled. Emit exactly one record per unit.
4. **Random simulator flakiness.** Disable the simulator in tests and seed any RNG used by the
   demo simulator deterministically.
5. **Duplicated catalogue.** `frontend/src/lib/domain.ts` has its own copy of categories and seed
   stock; pruning only the backend leaves phantom categories in fallback mode.
6. **Stale model artifact.** `ai/artifacts/demand_model.joblib` was trained against six
   categories. Feature names are unchanged, so loading still works, but retrain
   (`make train`) after the catalogue prune; the heuristic fallback keeps the app working meanwhile.
7. **Untracked repository.** Stage explicit paths in every commit; never `git add -A`.
8. **Naive datetimes.** Always `datetime.now(timezone.utc)`; Pydantic and Postgres expect
   timezone-aware values.
9. **Next.js build vs typecheck.** `npm run typecheck` is fast but misses route/SSR issues; run
   `npm run build` at wave end.

## Don't hand-roll

- WebSocket reconnect + polling fallback: already in `frontend/src/store/ops.ts:69-118`.
- Store abstraction: extend the existing `Store` port rather than reaching into SQLAlchemy from the engine.
- Badge/card/button primitives and the semantic Tailwind tokens in `frontend/src/app/globals.css`.
- Asset table layout: adapt the existing `frontend/src/app/assets/page.tsx` table rather than inventing a new pattern.
- Risk/forecast arithmetic: leave it to Phase 2; do not re-implement it in the client for Phase 1.

## Open questions (planner discretion)

- Simulator cadence and the exact transition distribution (must be deterministic under a seed).
- Inventory layout (table vs cards vs zone map) beyond the required registry fields.
- Whether to keep the network-profile switcher in the Phase 1 demo bar (recommendation: hide it; Phase 6 owns it).
- Whether the backend risk/planning pipeline continues running in Phase 1 (recommendation: keep it running but out of the Phase 1 UI; deleting it would make Phase 2 rebuild working code).
