"""Demand forecasting.

Two stages, deliberately separated so the arithmetic is auditable in a demo:

  stage 1  routine consumption   — gradient-boosted regressor fitted on 90 days of
                                   ward telemetry (hour-of-day, occupancy, velocity)
  stage 2  event demand          — arrivals x clinical conversion rate, added when
                                   a surge / mass-casualty event is live

`expected_demand = max(routine, event)` — a rising tide of arrivals cannot be
served by routine stock, and a quiet ward does not need surge stock.

If no trained artifact is present the engine degrades to a transparent heuristic
instead of failing: the demo must never depend on a file existing.
"""

from __future__ import annotations

import math
import os
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Sequence

import numpy as np

from trackwise_ai.catalog import Category

FEATURE_NAMES: tuple[str, ...] = (
    "hour_sin",
    "hour_cos",
    "dow",
    "is_weekend",
    "occupancy_ratio",
    "category_usage",
    "criticality",
    "lag_2h",
    "rolling_6h_mean",
)

ARTIFACT_NAME = "demand_model.joblib"


@dataclass(frozen=True)
class ForecastInput:
    category: Category
    occupancy_ratio: float
    arrivals_2h: float = 0.0
    recent_consumption_2h: float | None = None
    rolling_mean_6h: float | None = None
    when: datetime | None = None
    history_days: int = 90


@dataclass(frozen=True)
class ForecastResult:
    expected_demand: int
    routine_demand: float
    event_demand: float
    confidence: float
    backend: str
    velocity_ratio: float
    contributions: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {
            "expected_demand": self.expected_demand,
            "routine_demand": round(self.routine_demand, 2),
            "event_demand": round(self.event_demand, 2),
            "confidence": round(self.confidence, 2),
            "backend": self.backend,
            "velocity_ratio": round(self.velocity_ratio, 2),
            "contributions": list(self.contributions),
        }


def _time_features(when: datetime) -> tuple[float, float, float, float]:
    hour = when.hour + when.minute / 60.0
    dow = when.weekday()
    return (
        math.sin(2 * math.pi * hour / 24.0),
        math.cos(2 * math.pi * hour / 24.0),
        float(dow),
        1.0 if dow >= 5 else 0.0,
    )


class DemandForecaster:
    def __init__(self, artifact_dir: str | None = None) -> None:
        self.artifact_dir = artifact_dir or os.environ.get("TRACKWISE_AI_ARTIFACTS", "")
        self._model: Any | None = None
        self._backend = "heuristic"
        self._metrics: dict[str, float] = {}
        self._load()

    # ------------------------------------------------------------------ loading
    def _load(self) -> None:
        if not self.artifact_dir:
            return
        path = os.path.join(self.artifact_dir, ARTIFACT_NAME)
        if not os.path.exists(path):
            return
        try:
            import joblib

            bundle = joblib.load(path)
            self._model = bundle["model"]
            self._backend = bundle.get("backend", "sklearn")
            self._metrics = bundle.get("metrics", {})
        except Exception:  # pragma: no cover - never break serving over an artifact
            self._model = None
            self._backend = "heuristic"

    @property
    def backend(self) -> str:
        return self._backend

    @property
    def metrics(self) -> dict[str, float]:
        return dict(self._metrics)

    # ---------------------------------------------------------------- inference
    def forecast(self, payload: ForecastInput) -> ForecastResult:
        when = payload.when or datetime.now()
        hour_sin, hour_cos, dow, weekend = _time_features(when)

        lag = float(payload.recent_consumption_2h or payload.category.usage_per_arrival * 8)
        rolling = float(payload.rolling_mean_6h or lag)
        features = np.array(
            [
                [
                    hour_sin,
                    hour_cos,
                    dow,
                    weekend,
                    payload.occupancy_ratio,
                    payload.category.usage_per_arrival,
                    payload.category.criticality,
                    lag,
                    rolling,
                ]
            ],
            dtype=float,
        )

        if self._model is not None:
            routine = float(self._model.predict(features)[0])
            backend = self._backend
        else:
            # Heuristic fallback: 8h-equivalent routine draw scaled by occupancy
            # and time of day, which is what the model learned on average.
            time_factor = 1.0 + 0.18 * math.cos(2 * math.pi * (when.hour - 14) / 24.0)
            routine = payload.category.usage_per_arrival * 8 * payload.occupancy_ratio * time_factor
            backend = "heuristic"

        routine = max(0.0, routine)
        event = max(0.0, payload.arrivals_2h) * payload.category.usage_per_arrival

        contributions: list[str] = []
        if event > 0:
            contributions.append(
                f"Surge model: {payload.arrivals_2h:g} arrivals x "
                f"{payload.category.usage_per_arrival:g} {payload.category.unit}/arrival = {event:.1f}"
            )
        contributions.append(
            f"Routine consumption model ({backend}): {routine:.1f} {payload.category.unit} / 2h"
        )

        expected = int(round(max(routine, event)))
        velocity = 1.0
        baseline_lag = payload.category.usage_per_arrival * 8 * payload.occupancy_ratio
        if baseline_lag > 0 and payload.recent_consumption_2h is not None:
            velocity = payload.recent_consumption_2h / baseline_lag

        r2 = self._metrics.get("r2", 0.0) if self._model is not None else 0.0
        confidence = 0.62 + 0.3 * max(0.0, min(1.0, r2))
        if payload.arrivals_2h > 0:
            confidence += 0.04
        confidence = round(min(0.97, confidence), 2)

        return ForecastResult(
            expected_demand=max(expected, 1),
            routine_demand=routine,
            event_demand=event,
            confidence=confidence,
            backend=backend,
            velocity_ratio=velocity,
            contributions=contributions,
        )
