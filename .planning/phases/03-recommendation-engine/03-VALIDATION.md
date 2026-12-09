---
phase: 3
slug: recommendation-engine
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-09
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest >= 8 (`backend/requirements-dev.txt`); no frontend test runner |
| **Config file** | none — tests live in `backend/tests/` with `conftest.py` fixtures |
| **Quick run command** | `cd backend && .venv/bin/python -m pytest tests/test_recommend.py tests/test_api.py -q` |
| **Full suite command** | `cd backend && .venv/bin/python -m pytest -q` |
| **Frontend gate** | `cd frontend && npm run typecheck && npm run build` |
| **Estimated runtime** | ~10 seconds backend; ~90 seconds frontend build |

---

## Sampling Rate

- **After every task commit:** Run the quick command (or the touched test file)
- **After every plan wave:** Run the full backend suite + frontend gate
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 120 seconds

---

## Per-task Verification Map

| task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 3-01-01 | 03-01 | 1 | REC-03 | T-03-01 | Donor projection inputs are bounded ints/floats, never attacker-controlled strings | unit | `cd backend && .venv/bin/python -m pytest tests/test_recommend.py -q -k donor_projection` | ❌ W0 | ⬜ pending |
| 3-01-02 | 03-01 | 1 | REC-04 | T-03-01 | Confidence stays in [0,1] for every plan | unit | `cd backend && .venv/bin/python -m pytest tests/test_recommend.py -q -k confidence` | ❌ W0 | ⬜ pending |
| 3-01-03 | 03-01 | 1 | REC-02 | T-03-02 | Unsafe donor plans are refused (donor risk after < 45) | unit | `cd backend && .venv/bin/python -m pytest tests/test_recommend.py -q -k safety` | ❌ W0 | ⬜ pending |
| 3-02-01 | 03-02 | 2 | REC-01, REC-03 | T-03-01 | API contract carries title + both projections; callers cannot inject negative values | API | `cd backend && .venv/bin/python -m pytest tests/test_api.py -q -k recommendation` | ✅ | ⬜ pending |
| 3-02-02 | 03-02 | 2 | REC-02, REC-04 | T-03-02 | Ward B smoke path: generated numbers, donor safe, idempotent surge | API | `cd backend && .venv/bin/python -m pytest tests/test_api.py -q -k ward_b` | ✅ | ⬜ pending |
| 3-02-03 | 03-02 | 2 | REC-01..04 | T-03-03 | Persistence round-trips the new contract fields without column drift | integration | `cd backend && .venv/bin/python -m pytest tests/test_api.py tests/test_consistency.py -q` | ✅ | ⬜ pending |
| 3-03-01 | 03-03 | 3 | UX-03 | T-03-04 | View renders escaped text nodes only (no `dangerouslySetInnerHTML`) from the pushed snapshot | build + grep | `cd frontend && npm run typecheck` then grep gate in the plan | ⚠ partial | ⬜ pending |
| 3-03-02 | 03-03 | 3 | UX-03, REC-01 | T-03-04 | Card and page consume backend fields only; no client-side risk maths | build + grep | `cd frontend && npm run build && ! grep -rEn "Math\.exp\|riskScore\|computeState" frontend/src` | ⚠ partial | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_recommend.py` — new unit suite for the planner (donor projection, minimal quantity, refusal, donor choice, confidence bounds)
- [ ] Extend `backend/tests/test_api.py` with the Ward B smoke path and donor-projection assertions
- [ ] Frontend: no runner to install; `npm run typecheck` is the gate

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Recommendations view visual check | UX-03 | Browser rendering cannot be asserted without a JS test runner | Run API + `npm run dev`, open `/recommendations`, trigger a Ward B surge, confirm the card shows title, donor, quantity, confidence, rationale and both projections; stop the API and confirm the offline snapshot renders read-only |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
