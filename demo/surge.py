"""Drive the TrackWise demo over HTTP — no browser required.

    python demo/surge.py                 # full scenario against localhost:8000
    python demo/surge.py --base http://localhost:8000 --no-reset

Steps map 1:1 to the pitch:
  1. baseline snapshot
  2. patient surge in Ward B (30 arrivals / 2h)
  3. AI re-scores risk and plans a transfer
  4. task created -> accepted -> completed
  5. risk returns to baseline
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request

RESET = "\033[0m"
BOLD = "\033[1m"
GREEN = "\033[32m"
RED = "\033[31m"
AMBER = "\033[33m"
BLUE = "\033[34m"
DIM = "\033[2m"


def call(base: str, path: str, method: str = "GET", body: dict | None = None) -> dict:
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(
        f"{base}{path}",
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return json.loads(response.read().decode())
    except urllib.error.HTTPError as exc:  # pragma: no cover - demo helper
        raise SystemExit(f"{RED}HTTP {exc.code} on {path}: {exc.read().decode()[:300]}{RESET}") from exc


def wheelchair_cell(state: dict, location_id: str = "ward-b") -> dict:
    for cell in state["risks"]:
        if cell["location_id"] == location_id and cell["category_id"] == "wheelchair":
            return cell
    raise SystemExit("wheelchair cell not found")


def banner(text: str) -> None:
    print(f"\n{BOLD}{BLUE}▌ {text}{RESET}")


def show_risk(label: str, cell: dict) -> None:
    color = RED if cell["score"] >= 70 else AMBER if cell["score"] >= 35 else GREEN
    print(
        f"  {label:<26} {color}{cell['score']:5.1f}%{RESET}  "
        f"available {cell['available']:>3}  demand {cell['expected_demand']:>3}  "
        f"coverage {cell['coverage'] * 100:5.1f}%  {DIM}{cell['band']}{RESET}"
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://localhost:8000")
    parser.add_argument("--no-reset", action="store_true")
    args = parser.parse_args()
    base = args.base.rstrip("/")

    print(f"{BOLD}TrackWise AI — shortage prevention walkthrough{RESET}")
    print(f"{DIM}API: {base}{RESET}")

    if not args.no_reset:
        state = call(base, "/api/demo/reset", "POST")
    else:
        state = call(base, "/api/facility")

    banner("1. Baseline")
    cell = wheelchair_cell(state)
    show_risk("Ward B wheelchairs", cell)
    print(f"  facility health {state['facility']['health']}  |  open plans {len(state['recommendations'])}")

    banner("2. Patient surge detected in Ward B (30 arrivals / 2h)")
    state = call(base, "/api/demo/surge", "POST", {"location_id": "ward-b", "arrivals_2h": 30})
    cell = wheelchair_cell(state)
    show_risk("Ward B wheelchairs", cell)
    print(f"  {DIM}edge round-trip: {state['telemetry']['latency_ms']} ms ({state['telemetry']['label']}){RESET}")

    plan = next((r for r in state["recommendations"] if r["category_id"] == "wheelchair"), None)
    if not plan:
        print(f"{RED}No plan produced — check the engine.{RESET}")
        return 1

    banner("3. AI plan")
    print(f"  {BOLD}{plan['title']}{RESET}  [{plan['priority']}]")
    print(f"  {plan['description']}")
    for line in plan["rationale"]:
        print(f"    · {line}")

    banner("4. Workforce action")
    task = call(
        base,
        "/api/tasks",
        "POST",
        {"recommendation_id": plan["id"], "assigned_to": "Nur Aisyah Rahman"},
    )
    print(f"  dispatched -> {task['assigned_to']}  ({task['status']}, SLA {task['sla_minutes']}m)")
    time.sleep(0.4)
    task = call(base, f"/api/tasks/{task['id']}", "PATCH", {"status": "accepted"})
    print(f"  accepted   -> {task['status']}")
    time.sleep(0.4)
    task = call(base, f"/api/tasks/{task['id']}", "PATCH", {"status": "completed"})
    print(f"  completed  -> {task['status']}")

    state = call(base, "/api/facility")
    banner("5. Outcome")
    show_risk("Ward B wheelchairs", wheelchair_cell(state))
    print(f"  facility health {state['facility']['health']}  |  shortages prevented {state['facility']['shortage_prevented']}")
    for event in state["events"][:4]:
        print(f"  {DIM}{event['kind']:<9} {event['message'][:78]} ({event['latency_ms']:.0f} ms){RESET}")

    passed = wheelchair_cell(state)["score"] < 15
    print(f"\n{'✅ shortage prevented' if passed else '❌ risk did not recover'}")
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
