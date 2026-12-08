---
phase: 1
slug: scope-lock-live-wheelchair-visibility
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-08
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 8.x + FastAPI TestClient (httpx) |
| **Config file** | none — Wave 0 installs (`backend/requirements-dev.txt`, `backend/tests/conftest.py`) |
| **Quick run command** | `cd backend && python -m pytest -q` |
| **Full suite command** | `cd backend && python -m pytest -q && cd ../frontend && npm run typecheck` |
| **Estimated runtime** | ~20 seconds |

---

## Sampling Rate

- **After every task commit:** Run `cd backend && python -m pytest -q`
- **After every plan wave:** Run the full suite command above
- **Before `/gsd-verify-work`:** Full suite must be green, plus `cd frontend && npm run build`
- **Max feedback latency:** 60 seconds

---

## Per-task Verification Map

| task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-01-T1 | 01 | 1 | INV-01 | T-01-01 / T-01-02 | Bad scan payloads rejected with 422/400; no unvalidated status accepted | integration | `cd backend && python -m pytest tests/test_api.py -q` | ❌ W0 | ⬜ pending |
| 01-01-T2 | 01 | 1 | INV-03 | — | N/A | unit | `cd backend && python -m pytest tests/test_ledger.py -q` | ❌ W0 | ⬜ pending |
| 01-01-T3 | 01 | 1 | INV-01 | T-01-02 | Lifecycle enum shared by API and DB; unknown status rejected | unit | `cd backend && python -m pytest tests/test_ledger.py -q` | ❌ W0 | ⬜ pending |
| 01-02-T1 | 02 | 2 | INV-02 | — | N/A | unit | `cd backend && python -m pytest tests/test_seed.py -q` | ❌ W0 | ⬜ pending |
| 01-02-T2 | 02 | 2 | INV-01 | T-01-01 | Scan/adjust inputs validated by Pydantic; illegal transitions 400 | integration | `cd backend && python -m pytest tests/test_api.py -q` | ❌ W0 | ⬜ pending |
| 01-02-T3 | 02 | 2 | INV-04 | T-01-04 | WS frames contain no unvalidated free-form payloads; snapshot only | integration | `cd backend && python -m pytest tests/test_realtime.py -q` | ❌ W0 | ⬜ pending |
| 01-03-T1 | 03 | 2 | UX-01 | T-01-03 | UI renders server data as text; no `dangerouslySetInnerHTML` | static | `cd frontend && npm run typecheck` | ✅ | ⬜ pending |
| 01-03-T2 | 03 | 2 | UX-02 | T-01-03 | Same as above | static | `cd frontend && npm run typecheck` | ✅ | ⬜ pending |
| 01-03-T3 | 03 | 2 | UX-01 | T-01-03 | Placeholder pages contain no interactive privileged actions | static | `cd frontend && npm run typecheck` | ✅ | ⬜ pending |
| 01-04-T1 | 04 | 3 | INV-02, INV-03 | T-01-02 | Registry exposes no secrets; only asset fields | integration | `cd backend && python -m pytest -q` | ❌ W0 | ⬜ pending |
| 01-04-T2 | 04 | 3 | INV-04 | T-01-04 | No CORS wildcard in production config; WS origin unchanged | smoke | `cd backend && python -m pytest tests/test_realtime.py -q` | ❌ W0 | ⬜ pending |
| 01-04-T3 | 04 | 3 | UX-01, UX-02 | — | N/A | smoke | `cd frontend && npm run build` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/requirements-dev.txt` — `pytest>=8`, `httpx>=0.27`
- [ ] `backend/tests/conftest.py` — env isolation + singleton resets + TestClient
- [ ] `backend/tests/test_ledger.py`, `test_api.py`, `test_realtime.py`, `test_seed.py` — stubs for INV-01…04
- [ ] `Makefile` `test` target points at the dev requirements

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Dashboard updates without page refresh in a real browser | INV-04 | Automated WS test covers the push path; browser rendering is visual | Open http://localhost:3000, trigger a scan/adjust, confirm counts change with no reload |
| Inventory registry looks intentional with empty/placeholder data | UX-02 | Visual judgment | Visit /assets, confirm five-state badges and last-seen render |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
