#!/usr/bin/env python3
"""Drive the TrackWise AI centrepiece scenario end to end.

The script is intentionally dependency-free (standard library only) so it can run
on the judging laptop even if the frontend toolchain is not installed.

    python3 demo/run_demo.py
    python3 demo/run_demo.py --base-url http://localhost:8000
    python3 demo/run_demo.py --keep-open      # stop before completing the task
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request

DEFAULT_BASE = "http://localhost:8000"
WHEELCHAIR = "wheelchair"
TARGET = "ward-b"


class DemoError(RuntimeError):
    pass


def request(base: str, method: str, path: str, payload: dict | None = None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(
        f"{base}{path}",
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            return json.load(response)
    except urllib.error.HTTPError as exc:
        body = exc.read().decode(errors="replace")
        raise DemoError(f"{method} {path} failed: {exc.code} {body}") from exc
    except urllib.error.URLError as exc:
        raise DemoError(
            f"cannot reach {base} — start the API first "
            f"(see README quick start): {exc.reason}"
        ) from exc


def wheelchair(state: dict) -> dict:
    for item in state["inventory"]:
        if item["location_id"] == TARGET and item["category_id"] == WHEELCHAIR:
            return item
    raise DemoError("Ward B wheelchair row missing from state")


def risk(state: dict) -> dict:
    for cell in state["risks"]:
        if cell["location_id"] == TARGET and cell["category_id"] == WHEELCHAIR:
            return cell
    raise DemoError("Ward B wheelchair risk cell missing from state")


def ward(state: dict) -> dict:
    for row in state["wards"]:
        if row["id"] == TARGET:
            return row
    raise DemoError("Ward B missing from state")


def line(label: str, value) -> None:
    print(f"  {label:<28} {value}")


def step(number: int, title: str) -> None:
    print(f"\nSTEP {number}  {title}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run the TrackWise AI demo scenario")
    parser.add_argument("--base-url", default=DEFAULT_BASE)
    parser.add_argument("--arrivals", type=float, default=30)
    parser.add_argument("--keep-open", action="store_true", help="stop after the recommendation")
    args = parser.parse_args()
    base = args.base_url.rstrip("/")

    try:
        print(f"TrackWise AI — end-to-end scenario ({base})")
        request(base, "POST", "/api/demo/reset")

        # ---------------------------------------------------------------- step 1
        state = request(base, "GET", "/api/facility")
        item, cell, zone = wheelchair(state), risk(state), ward(state)
        step(1, "Initial state — Ward B on a normal shift")
        line("available wheelchairs", item["available"])
        line("expected demand", cell["expected_demand"])
        line("risk", f"{cell['score']:.0f}% ({cell['band']})")
        line("ward risk", f"{zone['risk']:.0f}%")
        line("open recommendations", len(state["recommendations"]))
        line("open tasks", state["facility"]["open_tasks"])
        if not 5 <= cell["score"] <= 20:
            raise DemoError(f"unexpected baseline risk {cell['score']} — reset the scenario")
        if state["recommendations"]:
            raise DemoError("baseline should be clean; reset the scenario")

        # ---------------------------------------------------------------- step 2
        step(2, f"Patient surge — {args.arrivals:g} arrivals in 2h")
        state = request(
            base,
            "POST",
            "/api/demo/surge",
            {
                "location_id": TARGET,
                "arrivals_2h": args.arrivals,
                "label": "Patient surge — Ward B",
            },
        )
        item, cell, zone = wheelchair(state), risk(state), ward(state)
        line("arrivals over 2h", f"{args.arrivals:g}")
        line("expected wheelchair demand", cell["expected_demand"])
        line("available", item["available"])
        line("ward risk", f"{zone['risk']:.0f}% ({zone['band']})")
        line("critical alerts", state["facility"]["critical_alerts"])
        if cell["score"] < 85:
            raise DemoError(f"surge did not create a critical risk (got {cell['score']})")
        if cell["expected_demand"] != 15:
            raise DemoError(f"expected demand should be 15, got {cell['expected_demand']}")

        # ---------------------------------------------------------------- step 3
        step(3, "AI recommendation")
        recs = [
            rec
            for rec in state["recommendations"]
            if rec["target_location_id"] == TARGET and rec["category_id"] == WHEELCHAIR
        ]
        if not recs:
            raise DemoError("no wheelchair recommendation was produced")
        rec = recs[0]
        line("action", rec["title"])
        line("quantity", rec["quantity"])
        line("donor", rec["donor_location_name"])
        line("confidence", f"{rec['confidence'] * 100:.0f}%")
        line("risk now → after", f"{rec['risk_before']:.0f}% → {rec['risk_after']:.0f}%")
        line("available now → after", f"{rec['available_before']} → {rec['available_after']}")
        line("forecast demand", rec["expected_demand"])
        if rec["quantity"] != 4:
            raise DemoError(f"expected a 4-unit transfer, got {rec['quantity']}")
        if rec["donor_location_id"] != "ward-c":
            raise DemoError(f"expected Ward C as donor, got {rec['donor_location_id']}")
        if rec["confidence"] < 0.90:
            raise DemoError(f"confidence too low: {rec['confidence']}")

        if args.keep_open:
            print("\nKept the task open (--keep-open). Recommendation is ready to dispatch.")
            return 0

        # ---------------------------------------------------------------- step 4
        step(4, "Task created and assigned")
        task = request(
            base,
            "POST",
            "/api/tasks",
            {"recommendation_id": rec["id"], "assigned_to": "Nur Aisyah Rahman"},
        )
        line("task", task["id"])
        line("status", task["status"])
        line("owner", task["assigned_to"])
        line("SLA", f"{task['sla_minutes']} min")
        if task["status"] != "assigned":
            raise DemoError(f"expected assigned status, got {task['status']}")

        # ---------------------------------------------------------------- step 5
        step(5, "Technician accepts")
        task = request(base, "PATCH", f"/api/tasks/{task['id']}", {"status": "accepted"})
        line("status", task["status"])
        if task["status"] != "accepted":
            raise DemoError("task was not accepted")

        # ---------------------------------------------------------------- step 6
        step(6, "Transfer completed")
        task = request(base, "PATCH", f"/api/tasks/{task['id']}", {"status": "completed"})
        line("status", task["status"])
        line("completed at", task["completed_at"])
        if task["status"] != "completed":
            raise DemoError("task was not completed")

        # ---------------------------------------------------------------- step 7
        state = request(base, "GET", "/api/facility")
        item, cell, zone = wheelchair(state), risk(state), ward(state)
        step(7, "Outcome")
        line("available wheelchairs", item["available"])
        line("expected demand", cell["expected_demand"])
        line("risk", f"{cell['score']:.0f}% ({cell['band']})")
        line("ward risk", f"{zone['risk']:.0f}%")
        line("critical alerts", state["facility"]["critical_alerts"])
        line("shortages prevented", state["facility"]["shortage_prevented"])
        line("open recommendations", len(state["recommendations"]))
        if item["available"] != 12:
            raise DemoError(f"expected 12 available after transfer, got {item['available']}")
        if cell["score"] > 15:
            raise DemoError(f"residual risk too high: {cell['score']}")

        print("\nPASS — shortage prevented: 8 available / 91% risk → 12 available / "
              f"{cell['score']:.0f}% risk")
        return 0
    except DemoError as exc:
        print(f"\nFAIL — {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
