---
phase: 4
slug: workforce-action
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-10
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 8.x (backend), TypeScript compiler (frontend) |
| **Config file** | none — `backend/requirements-dev.txt` declares pytest; `frontend/tsconfig.json` enables strict mode |
| **Quick run command** | `cd backend && .venv/bin/python -m pytest tests/test_workforce.py -q` |
| **Full suite command** | `cd backend && .venv/bin/python -m pytest -q` |
| **Frontend gate** | `cd frontend && npm run typecheck && npm run build` |
| **Estimated runtime** | ~40 seconds backend, ~60 seconds frontend build |

---

## Sampling Rate

- **After every task commit:** Run `cd backend && .venv/bin/python -m pytest tests/test_workforce.py -q`
- **After every plan wave:** Run `cd backend && .venv/bin/python -m pytest -q` and `cd frontend && npm run typecheck`
- **Before `/gsd-verify-work`:** Full suite must be green and `npm run build` must pass
- **Max feedback latency:** 60 seconds

---

## Per-task Verification Map

| task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 04-01-01 | 01 | 1 | WF-02 | T-04-01 | Assignment stamps `assigned_at` only on the real transition; created tasks stay unassigned | integration | `cd backend && .venv/bin/python -m pytest tests/test_workforce.py -q -k assignment` | ❌ W0 | ⬜ pending |
| 04-01-02 | 01 | 1 | WF-01, WF-03 | T-04-02 | Repeat completion is a no-op; Ward B plan reconciles stock once and risk drops | integration | `cd backend && .venv/bin/python -m pytest tests/test_workforce.py -q -k "ward_b or lifecycle"` | ❌ W0 | ⬜ pending |
| 04-01-03 | 01 | 1 | WF-03 | T-04-03 | Task mutations are broadcast to WS clients | integration | `cd backend && .venv/bin/python -m pytest tests/test_workforce.py -q -k websocket` | ❌ W0 | ⬜ pending |
| 04-02-01 | 02 | 1 | UX-04 | — | Workforce view renders the pushed snapshot only | typecheck | `cd frontend && npm run typecheck` | ✅ | ⬜ pending |
| 04-02-02 | 02 | 1 | UX-04, WF-02 | — | Assignment state and timestamps rendered honestly | typecheck | `cd frontend && npm run typecheck` | ✅ | ⬜ pending |
| 04-02-03 | 02 | 1 | WF-01 | T-04-04 | Dispatch from a recommendation goes through the store action, not a bespoke fetch | build | `cd frontend && npm run typecheck && npm run build` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_workforce.py` — new module with fixtures from `backend/tests/conftest.py` (already provides the `client` fixture with a memory store)

*Existing infrastructure covers the rest: `conftest.py` resets the store/engine per test and disables the simulator.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Workforce view visual/interactive flow (stepper, assign/accept/complete buttons, live update without reload) | UX-04 | No frontend test framework exists in the repo | 1. `make up` (or backend `make backend` + `make frontend`). 2. Trigger the Ward B surge from the demo bar. 3. Open `/recommendations`, press "Dispatch task". 4. Open `/tasks`: the task appears with assignee and status; click Assign → Accept → Confirm transfer. 5. Ward B risk drops on the dashboard and the task shows Done with timestamps, without a page reload. |
| Dispatch from the dashboard recommendation card | WF-01 | Same reason | On `/`, trigger the surge and dispatch the top plan; the Workforce panel and sidebar count update. |

*All backend behaviors have automated verification.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
