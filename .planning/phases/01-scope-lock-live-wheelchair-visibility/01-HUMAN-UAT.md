---
status: partial
phase: 01-scope-lock-live-wheelchair-visibility
source: [01-VERIFICATION.md]
started: 2026-12-08T02:14:45Z
updated: 2026-12-08T02:14:45Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Dashboard visual check
test: Run `make backend` and `make frontend`, open http://localhost:3000/
expected: Four zone cards (Ward A, Ward B, Ward C, Emergency Department) show available / in use / total wheelchairs with Ward B at 8 available of 12 total; the status explainer, placeholder cards and event feed render without layout breakage.
result: [pending]

### 2. Live update in a real browser
test: With both servers running, POST /api/events/scan (ward-b, wheelchair, consume) or press the demo surge control while watching the dashboard.
expected: Ward B available drops by one and the card updates without a page reload (WebSocket push).
result: [pending]

### 3. Registry and placeholder pages
test: Open /assets, /recommendations, /tasks, /digital-twin; use the zone/status filters.
expected: Registry lists 58 wheelchair units with asset ID, zone, five-state status and last-seen; filters work; the three unowned views look intentional (header, icon, muted explanation) with no dead buttons.
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps
