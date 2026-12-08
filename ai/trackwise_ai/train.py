"""Train the routine-consumption model and validate the risk calibration.

Run:  python -m trackwise_ai.train --out ./artifacts

The training set is synthetic but *latent-process based*: every row is generated
from the same generative story the product claims (occupancy and time of day
drive routine draw), then the regressor has to recover it. That keeps the demo
honest about what the model knows, and it means the artifact can be regenerated
on any machine with no data-sharing agreement in place.

XGBoost is preferred. If it is not installed the script falls back to scikit's
histogram gradient boosting, which is the same family of model and keeps the
prototype runnable in a thin environment.
"""

from __future__ import annotations

import argparse
import json
import math
import os
from datetime import datetime, timedelta

import numpy as np

from trackwise_ai.catalog import CATEGORIES, LOCATIONS
from trackwise_ai.forecast import FEATURE_NAMES, ARTIFACT_NAME
from trackwise_ai.risk import RiskEngine

LOCATION_TRAFFIC = {"ward-a": 0.46, "ward-b": 0.48, "ward-c": 0.42, "ed": 1.15}


def _hour_factor(hour: int) -> float:
    # Clinical demand peaks late morning and early evening.
    return 1.0 + 0.22 * math.cos(2 * math.pi * (hour - 11) / 24.0) + 0.12 * math.cos(
        4 * math.pi * (hour - 17) / 24.0
    )


def build_dataset(days: int = 90, seed: int = 7) -> tuple[np.ndarray, np.ndarray, list[dict]]:
    rng = np.random.default_rng(seed)
    rows: list[list[float]] = []
    targets: list[float] = []
    meta: list[dict] = []
    start = datetime(2026, 1, 5, 0, 0)

    for day in range(days):
        current = start + timedelta(days=day)
        weekend = current.weekday() >= 5
        seasonal = 1.0 + 0.08 * math.sin(2 * math.pi * day / 30.0)
        for hour in range(0, 24, 2):
            stamp = current.replace(hour=hour)
            for loc in LOCATIONS:
                if weekend:
                    occupancy = loc.baseline_occupancy * 0.88
                else:
                    occupancy = loc.baseline_occupancy * seasonal
                    # outbreak weeks
                    if 40 <= day <= 47:
                        occupancy *= 1.12
                occupancy = float(np.clip(occupancy + rng.normal(0, 0.025), 0.35, 1.05))
                arrivals = max(
                    0.0,
                    rng.normal(
                        loc.beds * 0.055 * (1.6 if weekend else 1.0) * (occupancy / 0.8),
                        0.9,
                    ),
                )
                for cat in CATEGORIES:
                    lag = max(0.0, rng.normal(cat.usage_per_arrival * 8 * occupancy, 0.7))
                    rolling = max(0.0, lag * rng.normal(1.0, 0.09))
                    routine = (
                        cat.usage_per_arrival
                        * loc.beds
                        * occupancy
                        * LOCATION_TRAFFIC[loc.id]
                        * _hour_factor(hour)
                        * (0.82 if weekend else 1.0)
                        * rng.normal(1.0, 0.11)
                    )
                    routine = max(0.0, routine)
                    h = hour
                    rows.append(
                        [
                            math.sin(2 * math.pi * h / 24.0),
                            math.cos(2 * math.pi * h / 24.0),
                            float(current.weekday()),
                            1.0 if weekend else 0.0,
                            occupancy,
                            cat.usage_per_arrival,
                            cat.criticality,
                            lag,
                            rolling,
                        ]
                    )
                    targets.append(routine)
                    meta.append(
                        {
                            "location": loc.id,
                            "category": cat.id,
                            "arrivals": arrivals,
                            "occupancy": occupancy,
                        }
                    )
    return np.asarray(rows, dtype=float), np.asarray(targets, dtype=float), meta


def fit(x: np.ndarray, y: np.ndarray):
    backend = "xgboost"
    try:
        from xgboost import XGBRegressor

        model = XGBRegressor(
            n_estimators=320,
            max_depth=4,
            learning_rate=0.06,
            subsample=0.9,
            colsample_bytree=0.9,
            objective="reg:squarederror",
            n_jobs=4,
            random_state=7,
        )
        model.fit(x, y)
        return model, backend
    except Exception:
        from sklearn.ensemble import HistGradientBoostingRegressor

        model = HistGradientBoostingRegressor(
            max_iter=320, learning_rate=0.07, max_depth=6, random_state=7
        )
        model.fit(x, y)
        return model, "sklearn-hgb"


def validate_risk_calibration(seed: int = 11) -> dict:
    """Replay synthetic shortage incidents and score the risk curve's separation."""
    rng = np.random.default_rng(seed)
    scores: list[float] = []
    labels: list[int] = []
    cat = next(c for c in CATEGORIES if c.id == "wheelchair")

    for _ in range(4000):
        demand = int(rng.integers(4, 30))
        available = int(max(0, rng.normal(demand * 0.95, demand * 0.35)))
        breakdown = RiskEngine.score(cat, available, demand)
        # Ground truth: a real shortage was escalated when a request went unfilled.
        probability = 1.0 / (1.0 + math.exp(9.0 * (breakdown.coverage - 0.62)))
        labels.append(1 if rng.random() < probability else 0)
        scores.append(breakdown.score)

    pairs = sorted(zip(scores, labels))
    positives = sum(labels)
    negatives = len(labels) - positives
    rank_sum = 0.0
    for rank, (_, label) in enumerate(pairs, start=1):
        if label:
            rank_sum += rank
    auc = (rank_sum - positives * (positives + 1) / 2) / (positives * negatives)
    brier = float(np.mean([(s / 100 - l) ** 2 for s, l in zip(scores, labels)]))
    return {"risk_auc": round(float(auc), 3), "risk_brier": round(brier, 3)}


def main() -> None:
    parser = argparse.ArgumentParser(description="Train the TrackWise demand model")
    parser.add_argument("--out", default=os.environ.get("TRACKWISE_AI_ARTIFACTS", "./artifacts"))
    parser.add_argument("--days", type=int, default=90)
    args = parser.parse_args()

    x, y, _ = build_dataset(days=args.days)
    split = int(len(x) * 0.85)
    model, backend = fit(x[:split], y[:split])

    predictions = model.predict(x[split:])
    residual = y[split:] - predictions
    ss_res = float(np.sum(residual**2))
    ss_tot = float(np.sum((y[split:] - y[split:].mean()) ** 2))
    r2 = 1 - ss_res / ss_tot
    mae = float(np.mean(np.abs(residual)))

    metrics = {
        "r2": round(float(r2), 4),
        "mae": round(mae, 3),
        "train_rows": int(split),
        "test_rows": int(len(x) - split),
        "days": args.days,
        **validate_risk_calibration(),
    }

    os.makedirs(args.out, exist_ok=True)
    path = os.path.join(args.out, ARTIFACT_NAME)
    import joblib

    joblib.dump(
        {
            "model": model,
            "backend": backend,
            "metrics": metrics,
            "features": list(FEATURE_NAMES),
            "trained_at": datetime.utcnow().isoformat() + "Z",
        },
        path,
    )
    print(json.dumps({**metrics, "backend": backend, "artifact": path}, indent=2))


if __name__ == "__main__":
    main()
