# Demo tooling

## `run_demo.py`

A dependency-free driver for the centrepiece scenario. It uses the real API, not
mocks, and asserts the expected result before exiting.

```bash
python3 demo/run_demo.py
```

Options:

| Flag | Purpose |
| --- | --- |
| `--base-url URL` | API base (default `http://localhost:8000`) |
| `--arrivals N` | Surge size (default `30`) |
| `--keep-open` | Stop after the recommendation without dispatching |

Expected result:

```
PASS — shortage prevented: 8 available / 91% risk → 12 available / 11% risk
```

## Manual walkthrough

1. Start the API and web app (see the root README).
2. Open `http://localhost:3000`.
3. Press **Reset scenario**.
4. Press **Trigger Ward B surge**.
5. Open **Recommendations** — transfer 4 wheelchairs, Ward C → Ward B, 92% confidence.
6. Press **Dispatch task**.
7. Open **Workforce** — accept, then confirm the transfer.
8. Return to **Dashboard** — 12 available, 11% risk, shortages prevented 1.
9. Press **Reset scenario** to run it again.
