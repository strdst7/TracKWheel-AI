# Stack Research

**Domain:** Hospital resource shortage prevention — real-time asset tracking, demand forecasting, workforce coordination, 5G/MEC edge integration
**Researched:** 2026-12-08
**Overall confidence:** HIGH for the software stack; MEDIUM for the 5G network-API path (depends on what U Mobile exposes at the event)

> Versions below were verified against npm, PyPI and Docker Hub on 2026-12-08, not recalled from training data.
> Local toolchain observed: Python 3.14.7, Node 22.20.0, npm 11.13.0, Docker 29.8.0 (macOS).

## Decision Summary

One architecture, five decisions:

1. **Web:** Vite 8 + React 19 SPA (no SSR) — the product is a real-time control room; SSR buys nothing and fights WebSockets.
2. **API + AI:** a single FastAPI service that owns REST, WebSocket fan-out, MQTT ingest, scheduling and the forecasting package. Python wins because the "Meaningful AI" story lives in statsmodels/scikit-learn/MAPIE.
3. **Edge ingress:** Eclipse Mosquitto as the MQTT broker for tag/gateway telemetry over the venue's U Mobile Ultra5G network, with an optional CAMARA Quality-on-Demand adapter (`opgw.u.com.my`) for a genuine 5G network API call.
4. **Data:** PostgreSQL 19 for inventory, tasks, recommendations and the event log. No Redis, no Kafka at four zones.
5. **Evidence:** measure latency/jitter/loss at every hop (MQTT PUBACK, server monotonic timestamps, WS ping/pong) instead of hard-coding a "5G profile". The 5G claim must be a live measurement, optionally backed by a CAMARA QoS session.

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended | Confidence |
|------------|---------|---------|-----------------|------------|
| Vite | 8.4.1 | Frontend build/dev server | The control room is 100% client-rendered; Vite is the default React toolchain with the least ceremony. SPA build is a static bundle that can be served from the same edge origin as the API. | HIGH |
| React | 19.3.1 | UI runtime | Every chart, UI-kit and testing library in this stack targets it. | HIGH |
| TypeScript | 7.0.2 | Type safety | Current native (Go) compiler. Vite strips types at build time, so TS is only for `tsc --noEmit` and editor feedback. Pin 5.9.x if any plugin lags. | HIGH |
| Tailwind CSS | 4.3.5 | Styling | CSS-first config via `@tailwindcss/vite`; fastest way to a polished pitch UI. | HIGH |
| Zustand | 5.1.0 | Live snapshot + offline queue | Holds the WebSocket snapshot and queued task mutations when offline. Minimal API, no provider tree. | HIGH |
| TanStack Query | 5.108.6 | Server state | REST fetch/cache; WebSocket messages invalidate queries. Separates "live" (Zustand) from "fetched" state cleanly. | HIGH |
| FastAPI | 0.165.2 | REST + WebSocket API | Standard Python AI-service framework: native WS, Pydantic validation, OpenAPI generation for the typed client. | HIGH |
| Uvicorn | 0.56.0 | ASGI server | Standard companion to FastAPI; runs the WS endpoint. | HIGH |
| Pydantic / pydantic-settings | 2.14.4 / 2.16.4 | Schemas and config | FastAPI-native; env-driven config for edge vs cloud modes. | HIGH |
| SQLAlchemy / Alembic / psycopg | 2.1.10 / 1.20.1 / 3.3.9 | Persistence | Explicit ORM and migrations; psycopg 3 is the current Postgres driver. | HIGH |
| PostgreSQL | 19 (`postgres:19-alpine`) | Primary data store | Relational invariants (stock can't go negative, donor surplus) plus JSONB for snapshots and an append-only event log. PG 19 was released 2026-11-19. | HIGH |
| Eclipse Mosquitto | 2.x (`eclipse-mosquitto:2`) | MQTT broker | MQTT is the OASIS standard for IoT telemetry and the natural "high device density over 5G" story. One Docker service, QoS 1, retain for last-known state. | HIGH |
| aiomqtt | 2.5.1 | Async MQTT client in FastAPI | asyncio-native consumer inside the API process (paho-mqtt 2.2 underneath). | HIGH |
| WebSocket (FastAPI + browser native) | websockets 17.4 | Real-time push | One native WS per client; the same state snapshot goes to dashboard, handset and twin. No Socket.IO. | HIGH |
| Caddy | 2.11.9 | Same-origin reverse proxy | Serves the SPA and proxies `/api` + `/ws`; one origin removes CORS and mixed-content failure modes. | HIGH |
| Cloudflare Tunnel (cloudflared) | 2026.12.0 | Expose the edge node | Gives handsets a public HTTPS/WSS origin pointing at the on-site edge node without router/port configuration. | HIGH |
| CAMARA QoD adapter (httpx) | QoD v1.1.0 (Fall25), httpx 0.29.0 | 5G network API | The "real 5G" differentiator: request a latency/throughput profile from U Mobile's GSMA Open Gateway portal when credentials are available. Wrap behind an interface with a measured-link fallback. | MEDIUM |
| statsmodels | 0.15.0 | ETS/Holt-Winters, Poisson GLM | Interpretable count forecasting on four short series; coefficients become the "drivers" the pitch shows. | HIGH |
| scikit-learn | 1.9.1 | Calibration and metrics | Isotonic calibration, Brier score, ROC-AUC; `HistGradientBoosting` only if data volume justifies it. | HIGH |
| MAPIE | 1.6.0 | Conformal prediction | Distribution-free intervals around demand forecasts → honest stock-out probability → calibrated risk. | HIGH |
| NumPy / SciPy / pandas | 2.5.5 / 1.18.1 / 3.1.2 | Simulation and data wrangling | Seeded Poisson arrival simulator, metrics tables, model-card artifacts. | HIGH |

### Supporting Libraries

| Library | Version | Purpose | When to Use | Confidence |
|---------|---------|---------|-------------|------------|
| Recharts | 3.11.3 | Forecast/risk charts | Dashboard and model-card line/area charts. | HIGH |
| D3 | 7.9.2 | Digital-twin geometry | Scales, path generation and zone math only; React renders the SVG. Never imperatively mutate DOM in a React tree. | HIGH |
| react-router | 8.5.3 | Client routing | Five pages (Dashboard, Inventory, Recommendations, Workforce, Twin). | HIGH |
| shadcn CLI + Radix primitives | 4.24.1 | UI components | Copy-in components on Tailwind 4 + React 19; pairs with the pitch-grade dark control-room look. | HIGH |
| lucide-react | 1.88.0 | Icons | Icon set used by shadcn. | HIGH |
| sonner | 2.0.8 | Toasts | Task accepted/completed and network-degraded notices. | HIGH |
| motion | 15.0.1 | Micro-animations | Risk gauge and transfer-card transitions; skip for anything that could jank the demo. | HIGH |
| react-hook-form + zod | 7.93.0 / 4.6.7 | Task forms + validation | Assign/accept/complete task dialogs; zod schema mirrors the Pydantic model. | HIGH |
| openapi-typescript + openapi-fetch | 7.13.0 / 0.17.0 | Typed API client | Generate TS types from FastAPI's OpenAPI schema at build time; one source of truth for the contract. | HIGH |
| vite-plugin-pwa | 2.0.0 | Installable PWA | Workforce handset experience; service worker for offline shell. | HIGH |
| idb | 8.0.4 | IndexedDB wrapper | Queue task actions while offline and replay on reconnect. | HIGH |
| APScheduler | 3.11.3 | In-process scheduler | Periodic recompute, staleness checks and forecast refresh; no Celery/Redis needed. | HIGH |
| httpx + tenacity | 0.29.0 / 9.2.1 | CAMARA HTTP calls | OAuth2 client-credentials token + QoD session create/delete with retry/backoff. | HIGH |
| structlog | 26.1.0 | Structured logs | Emit one event per hop with timestamps so the latency trail is inspectable (and pitchable). | HIGH |
| orjson | 3.13.0 | Fast JSON | WebSocket fan-out of the full snapshot at high tick rate. | HIGH |

### Development Tools

| Tool | Version | Purpose | Notes | Confidence |
|------|---------|---------|-------|------------|
| uv | 0.13.13 | Python env + lockfile | Replace pip/requirements.txt with `pyproject.toml` + `uv.lock`. Fast on the edge node. | HIGH |
| pnpm | 12.26.0 | JS workspace manager | Keep web app and shared types in one workspace; no npm lockfile drift. | HIGH |
| Turborepo | 2.11.14 | Task graph (optional) | Only if the repo gets more than one JS package; otherwise plain pnpm scripts. | HIGH |
| Vitest + Testing Library + jsdom | 5.1.2 / 16.3.3 / 31.0.1 | Frontend unit tests | Test the risk gauge, offline queue and twin color mapping. | HIGH |
| Playwright | 1.65.2 | E2E tests | Encode the Ward B demo scenario (8 → surge → 91% → move 4 → 11%) as a test. | HIGH |
| pytest + pytest-asyncio + pytest-cov | 9.2.0 / 1.5.0 / 7.1.0 | Backend tests | `httpx.ASGITransport` for API tests; run against a throwaway Postgres, not SQLite. | HIGH |
| time-machine | 3.6.0 | Deterministic clock | Freeze time for forecast/staleness tests. | HIGH |
| Ruff | 0.17.6 | Python lint/format | One tool for both; no flake8/black/isort stack. | HIGH |
| mypy | 2.4.1 | Python types (optional) | Useful on the AI package boundary; not worth blocking a hackathon on it. | HIGH |
| Biome | 2.6.10 | TS lint/format | Single fast tool. Use ESLint 10.16 + Prettier 3.10.2 instead only if shadcn snippets need ESLint rules. | HIGH |
| Docker Compose | Docker 29.8.0 | Local + edge orchestration | Postgres, Mosquitto, API, web/Caddy in one file; the edge node runs the same compose. | HIGH |

---

## 5G / Edge Topology (what "real integration" means)

There is no private 5G core at a hackathon. "Real 5G" is achieved by running the loop over the venue's actual U Mobile Ultra5G network and **measuring it**, with an optional CAMARA network-API call when U Mobile credentials are available.

```
 U Mobile Ultra5G (venue)
   ├── workforce handset (PWA over 5G) ──┐
   ├── tag/gateway simulator ────────────┤   MQTT over TLS, QoS 1
   └── 5G CPE ──────────────────────────┐│
                                        ▼▼
                       Edge node (on-site laptop/mini-PC, Docker Compose)
                       ┌──────────────────────────────────────────────┐
                       │ Mosquitto 2 ──► FastAPI                      │
                       │                  (ingest → AI → planner)     │
                       │ PostgreSQL 19 ◄── WS fan-out                 │
                       │ Caddy (SPA + /api + /ws)                      │
                       └──────────────────────┬───────────────────────┘
                                              │ Cloudflare Tunnel (HTTPS/WSS)
                                              ▼
                                    judges' phones / projector
```

The integration ladder (build all three rungs, enable in this order):

1. **Measured link (always on).** Each asset event carries `mqtt_pub_ms`, `broker_in_ms`, `api_in_ms`, `ai_ms`, `ws_out_ms`, `client_render_ms`. The UI shows p50/p95 live. This is the minimum honest 5G evidence and replaces any hard-coded profile constants.
2. **5G network API (if credentials exist).** CAMARA QoD v1.1.0 via U Mobile's Open Gateway portal: OAuth2 client credentials → create QoS session for the handset/app flow → show session ID, requested profile and granted status in the "Network" panel. Delete the session after the pitch. Also worth checking: Simple Edge Discovery (Stable) and Network Slice Assignment (Initial).
3. **Edge placement (always on).** API + broker + DB run on the on-site edge node; the 5G CPE gives it the venue uplink. This is the MEC story without owning a MEC platform.

Standards to reference in the pitch and model after: MQTT 5.0 (OASIS), CAMARA/GSMA Open Gateway, HL7 FHIR R4 RTLS Implementation Guide concepts (`Location`, `Device`) for the asset/zone schema, and 3GPP SA/URLLC framing for why latency matters.

**Measured latency expectations:** an indoor private 5G SA measurement study reports ~4–8 ms mean end-to-end latency at low load. App-level loop latency (MQTT → AI → WS → render) of tens of milliseconds over 5G is realistic and impressive; do not claim sub-millisecond radio numbers.

---

## Installation

```bash
# Web (Vite + React 19)
pnpm create vite@latest apps/web -- --template react-ts
pnpm --filter web add react react-dom zustand @tanstack/react-query recharts d3 react-router \
  lucide-react sonner motion react-hook-form zod openapi-fetch idb
pnpm --filter web add -D tailwindcss @tailwindcss/vite typescript vitest @testing-library/react \
  jsdom @playwright/test vite-plugin-pwa @biomejs/biome openapi-typescript

# API + AI (uv workspace, Python 3.14)
uv init services/api
uv add fastapi "uvicorn[standard]" pydantic pydantic-settings sqlalchemy alembic "psycopg[binary]" \
  aiomqtt apscheduler httpx tenacity structlog orjson \
  numpy scipy pandas statsmodels scikit-learn mapie websockets
uv add --dev pytest pytest-asyncio pytest-cov time-machine ruff mypy

# Edge / local infrastructure
docker compose up -d postgres mosquitto     # postgres:19-alpine, eclipse-mosquitto:2
pnpm --filter web dev                       # http://localhost:5173
uv run uvicorn app.main:app --reload        # http://localhost:8000
```

Suggested repo layout (modular monolith):

```
trackwise-ai/
├── apps/web/              # Vite + React SPA (dashboard, inventory, recs, workforce, twin)
├── services/api/          # FastAPI app: routers, ws hub, mqtt consumer, scheduler
├── packages/ai/           # pure Python package: simulate, forecast, risk, planner, metrics
├── packages/shared/       # generated OpenAPI TS types + JSON schemas
├── simulator/             # MQTT tag/gateway/surge simulator (Python)
├── infra/                 # docker-compose.yml, mosquitto.conf, Caddyfile
└── docs/
```

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Vite 8 SPA | Next.js 16.5.1 | If you also need a marketing/landing site, SSR, or a single Vercel deploy with API routes. Adds no value to an authenticated real-time control room. |
| FastAPI (Python) | Hono 4.13 + Drizzle 0.45 (TS backend) | If the team is TS-only and the forecast stays simple. You lose statsmodels/MAPIE and the AI credibility that carries 15% of the rubric. |
| FastAPI (Python) | Fastify 5.12 | If you deliberately split a thin realtime ingest service in Node. Not worth two runtimes for four zones. |
| Mosquitto + MQTT | NATS / Kafka / RabbitMQ | When replay, ordering across many consumers, or multi-facility ingest matter. Overkill now; MQTT is also the more authentic IoT/5G protocol. |
| PostgreSQL 19 | SQLite / PGlite 0.6 | PGlite for zero-install local dev or tests; SQLite only if you accept dialect drift. Keep Postgres for the deployed demo. |
| statsmodels ETS/Poisson GLM | Prophet 1.5.0 | Longer multi-season history and stakeholders who want its built-in plots. Heavy install, slow, weak on four short synthetic series. |
| MAPIE conformal intervals | Quantile regression / bootstrap | If you need model-native quantiles. Conformal gives coverage guarantees regardless of the underlying model. |
| D3 + SVG 2D twin | Three.js 0.187.0 (3D) | When the 3D hospital model *is* the product. 2D is faster to build, legible on a projector and less risky in a 5-minute demo. |
| Zustand + TanStack Query | Redux Toolkit | Large team needing strict action tracing. Unnecessary boilerplate here. |
| Native WebSocket | Socket.IO | Legacy-network reconnect/rooms needs. Native WS plus your own reconnect/backoff is lighter and honest. |
| Cloudflare Tunnel edge | Cloud-hosted API (Fly.io `sin`, Railway, AWS `ap-southeast-5`) | If the venue uplink is unreliable. Cloud hosting still lets handsets be on 5G, but the "edge inference" claim weakens. Keep it as the backup deployment. |
| Recharts 3 | ECharts / visx | ECharts for very dense multi-series; visx for fully bespoke chart visuals. Recharts is enough for forecast + risk history. |

---

## What NOT to Use

| Avoid | Why | Use Instead | Confidence |
|-------|-----|-------------|------------|
| Kafka / RabbitMQ | Operational weight and no payoff at four zones and one consumer. | Mosquitto + an in-process asyncio queue | HIGH |
| Kubernetes | One edge node and a 5-minute demo; k8s is where hackathon hours go to die. | Docker Compose | HIGH |
| Microservices split | Two runtimes is already enough; each extra service is a demo failure mode. | Modular monolith (`services/api` + `packages/ai`) | HIGH |
| MongoDB | Inventory, transfers and tasks are relational with invariants (no negative stock, donor surplus proof). | PostgreSQL 19 | HIGH |
| GraphQL | One client, one team, no aggregation need. | REST + OpenAPI → generated TS client | HIGH |
| Socket.IO | Protocol overhead and a server-side coupling you don't need. | Native WebSocket | HIGH |
| Redux Toolkit | Boilerplate for a small real-time store. | Zustand 5 + TanStack Query | HIGH |
| Create React App / Next.js Pages Router | Unmaintained/legacy; wrong mental model for a Vite SPA. | Vite 8 + React 19 | HIGH |
| Moment.js | Deprecated and heavy. | `Intl` / date-fns if dates get complex | HIGH |
| Axios | Duplicates native fetch and the typed OpenAPI client. | openapi-fetch / native fetch | HIGH |
| Prophet as the core model | Heavy dependency, slow fit, poor behavior on four short series; judges may see it as a black box. | statsmodels ETS + Poisson GLM + conformal intervals | MEDIUM |
| XGBoost/LightGBM on four zones of synthetic data | Overfits, uninterpretable, and invites "why did it predict that?" in Q&A. | Poisson GLM/ETS first; GBM only with rolling-origin CV and enough data | HIGH |
| Three.js 3D twin in v1 | Build time, projector legibility, motion-sickness risk in a 5-minute pitch. | D3 2D SVG twin | MEDIUM |
| Streamlit / Gradio | Not a product UI and no real-time control-room patterns. | React SPA | HIGH |
| Celery + Redis queue | No long-running jobs exist. | APScheduler 3.11 / asyncio background tasks | HIGH |
| Hard-coded network profiles ("5G = 11 ms") | The brief explicitly demands a real 5G/MEC path; judges can tell when it's a constant. | Live RTT/jitter/loss measurement + optional CAMARA QoD | HIGH |
| LLM/chatbot in the core loop | The pitch explicitly rejects chat and the loop must be deterministic and explainable. | Forecast + calibrated risk + deterministic planner | HIGH |
| Full auth provider (Auth0/Clerk) | Not a requirement; consumes hackathon time. | Persona switcher + signed demo session | MEDIUM |
| TimescaleDB on Postgres 19 | TimescaleDB currently tops out at pg18 (2.32.2-pg18). | Plain Postgres 19, or pin pg18 if you truly need it | HIGH |

---

## Stack Patterns by Variant

**If U Mobile Open Gateway credentials are available at the event:**
- Use the CAMARA QoD adapter live (OAuth2 client credentials → create QoS session → display session state).
- Keep a "Measured mode" toggle; if the API fails during the pitch, the demo continues with real link measurements, not a fake profile.

**If no network API credentials are available:**
- Run the edge node on-site and instrument every hop; show live p50/p95 RTT, jitter and loss.
- Show `navigator.connection.effectiveType`/`rtt` where the browser exposes it (Chrome on Android does; Safari does not).
- Phrase the claim precisely: "this loop runs over the venue's Ultra5G link" — not "we programmed the slice".

**If the venue uplink is unreliable:**
- Deploy the same compose stack to a cloud region near Kuala Lumpur (Fly.io Singapore, Railway, or AWS `ap-southeast-5` Malaysia) and keep handsets on 5G.
- Keep the on-site edge as the "MEC" story only if the tunnel is stable.

**If the network dies mid-demo:**
- PWA service worker serves the shell; IndexedDB queues task actions; Zustand holds the last snapshot; a client mirror engine keeps the twin interactive.
- Reconnect replays the queue and reconciles with the server snapshot.

**If the wheelchair domain expands (tomorrow's categories):**
- Config-driven catalog (zones, categories, safety stock, lead times) in one module; no schema or service change.

**If the team decides on a TS-only backend:**
- Hono 4.13 + Drizzle 0.45 + the same Postgres/MQTT topology. Budget extra time for implementing calibration/conformal in TS; the AI story gets weaker.

---

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| `postgres:19-alpine` | TimescaleDB 2.32.2 | TimescaleDB publishes pg18 images max; use plain PG19 or pin PG18 if time-series extensions are required. |
| Python 3.14.7 (local) | statsmodels 0.15.0, scikit-learn 1.9.1, MAPIE 1.6.0 | Verify wheels on the edge node; Python 3.13 is the conservative fallback. |
| React 19.3.1 | Recharts 3.11.3, shadcn 4.24.1, Tailwind 4.3.5 | shadcn CLI supports Tailwind v4 + React 19; Radix primitives are current. |
| Vite 8.4.1 | Vitest 5.1.2, @vitejs/plugin-react 6.3.1 | Keep them from the same workspace to avoid duplicated Vite copies. |
| TypeScript 7.0.2 | Vite 8.4.1 | Vite never type-checks; if a plugin's types lag, pin TS 5.9.x without touching the runtime. |
| Node 22.20.0 (local) | Vite 8.4.1 | Vite 8 needs Node 20.19+/22.12+. Node 24 LTS recommended for CI. |
| aiomqtt 2.5.1 | paho-mqtt 2.2.0 | aiomqtt 2.x wraps paho 2.x; do not mix in paho 1.x. |
| MAPIE 1.6.0 | scikit-learn 1.9.1 | MAPIE tracks sklearn minors; check its release notes at install time. |
| FastAPI 0.165.2 | Pydantic 2.14.4, httpx 0.29.0 | httpx also serves as the ASGI test client. |
| `eclipse-mosquitto:2` | aiomqtt 2.5.1 | MQTT 3.1.1/5.0 broker; enable TLS + auth outside localhost. |

---

## Sources

- **npm registry** (`npm view`) — every JS version in this document verified 2026-12-08.
- **PyPI** (`pip index versions`) — every Python version verified 2026-12-08.
- **Docker Hub** (`hub.docker.com/v2/repositories/...`) — `postgres:19-alpine`, `eclipse-mosquitto:2`, `redis:8-alpine`, `timescale/timescaledb:2.32.2-pg18` tags verified.
- [PostgreSQL 19 release notes](https://www.postgresql.org/docs/19/release-19.html) — release date 2026-11-19; feature set.
- [CAMARA Quality on Demand](https://camaraproject.org/quality-on-demand/) — QoD v1.1.0 (Fall25), stable; QoS session lifecycle.
- [CAMARA API Overview](https://camaraproject.org/api-overview/) and [Simple Edge Discovery](https://camaraproject.org/simple-edge-discovery/) — adjacent 5G APIs relevant to edge placement.
- [U Mobile Developer Hub](https://opgw.u.com.my/) and [U Mobile Open API press release](https://www.u.com.my/en/about-us/newsroom/press-releases/-u-mobile-is-the-first-telco-in-malaysia-to-launch-gsma-open-api) — Malaysia's first GSMA Open Gateway portal; exact API availability at the event must be confirmed (MEDIUM confidence).
- [GSMA Open Gateway](https://www.gsma.com/solutions-and-impact/gsma-open-gateway/) — network API landscape.
- [Measurement-Driven Modeling of End-to-End Latency in an Indoor Private Standalone 5G Network (MDPI)](https://www.mdpi.com/2673-8732/6/3/78) — ~4–8 ms mean E2E at low load; realistic latency expectations.
- [HL7 FHIR R5](https://hl7.org/fhir/) and [FHIR RTLS Implementation Guide](https://build.fhir.org/ig/HL7/rtls-ig/) — asset/location interoperability concepts.
- [MAPIE paper](https://ar5iv.labs.arxiv.org/html/2207.12274) and [MAPIE time-series conformal discussion](https://github.com/scikit-learn-contrib/MAPIE/issues/334) — uncertainty quantification rationale.
- [MQTT OASIS standard](https://mqtt.org/) — IoT messaging protocol.
- [RTLS in hospitals (Kontakt.io)](https://kontakt.io/blog/rtls-real-time-location-system-in-healthcare/), [Mappedin RTLS guide](https://www.mappedin.com/resources/blog/how-rtls-works-in-hospitals/), [Litum healthcare asset tracking](https://litum.com/healthcare-asset-tracking-hospital-rtls-guide/) — BLE/UWB/RFID/Wi-Fi comparison; BLE dominant for room-level asset tracking, UWB for sub-room.

---

*Stack research for: hospital resource shortage prevention platform (TrackWise AI rebuild)*
*Researched: 2026-12-08*
