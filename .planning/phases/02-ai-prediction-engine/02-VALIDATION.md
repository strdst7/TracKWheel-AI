---
phase: 2
slug: ai-prediction-engine
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-09
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 8.x (backend); no frontend test runner |
| **Config file** | none — `backend/tests/conftest.py` provides the isolated TestClient fixture |
| **Quick run command** | `cd backend && .venv/bin/python -m pytest tests/test_ai.py tests/test_history.py -q` |
| **Full suite command** | `make test` (backend pytest) + `cd frontend && npm run typecheck` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run the touched test file (quick command)
- **After every plan wave:** Run `make test` and `cd frontend && npm run typecheck`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 60 seconds

---

## Per-task Verification Map

| task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 1 | AI-04 | T-02-03 | History counts only validated consume events | unit | `cd backend && .venv/bin/python -m pytest tests/test_history.py -q` | ❌ W0 | ⬜ pending |
| 02-01-02 | 01 | 1 | AI-02, AI-03 | T-02-01 | Bounded predict inputs; server-side explanation | unit | `cd backend && .venv/bin/python -m pytest tests/test_ai.py -q` | ❌ W0 | ⬜ pending |
| 02-01-03 | 01 | 1 | AI-01, AI-02 | T-02-02 | Golden values pinned to the model | unit | `cd backend && .venv/bin/python -m pytest tests/test_ai.py -q` | ❌ W0 | ⬜ pending |
| 02-02-01 | 02 | 2 | AI-01, AI-04 | T-02-05 | Server computes demand; no client input | integration | `cd backend && .venv/bin/python -m pytest tests/test_api.py -q` | ✅ | ⬜ pending |
| 02-02-02 | 02 | 2 | AI-02, AI-03 | T-02-06 | Confidence/explanation exposed from backend | integration | `cd backend && .venv/bin/python -m pytest tests/test_api.py -q` | ✅ | ⬜ pending |
| 02-02-03 | 02 | 2 | AI-01..04 | T-02-07 | Full contract + artifact-backed model test | integration | `make test` | ✅ | ⬜ pending |
| 02-03-01 | 03 | 2 | AI-01, AI-02 | T-02-08 | Risk board renders text only (no HTML injection) | static | `cd frontend && npm run typecheck` | ✅ | ⬜ pending |
| 02-03-02 | 03 | 2 | AI-03 | T-02-09, T-02-10 | Offline mode is labelled and read-only | static | `cd frontend && npm run typecheck` | ✅ | ⬜ pending |
| 02-03-03 | 03 | 2 | AI-01..04 | T-02-08 | No client-side domain maths | static | `! grep -rqE "Math\\.exp\|riskScore\|computeState\|seedDemoState" frontend/src` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_ai.py` — golden risk values, explanation, confidence (created by 02-01 task 2)
- [ ] `backend/tests/test_history.py` — history windowing and filtering (created by 02-01 task 1)

*Existing `conftest.py`, `test_api.py`, `test_seed.py`, `test_consistency.py` cover the rest.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Risk board visual hierarchy on the dashboard | AI-02 | Visual layout has no browser test runner in this repo | Open `/` with the backend running; confirm each zone card shows score, band, both confidences, explanation and drivers |

*All other phase behaviors have automated verification.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
