# AI design — TrackWise AI

The AI is a **decision engine**, not a chat interface. It answers four operational questions:

| Question | Output |
| --- | --- |
| What is likely to run out? | Category × zone with the lowest coverage |
| When? | `time_to_stockout_hours` at the current draw rate |
| How risky is it? | Calibrated 0–100 score + confidence |
| What should we do? | Smallest transfer that restores safe coverage, with donor and quantity |

---

## 1. Demand forecast

### Stage 1 — routine consumption

A gradient-boosted regressor estimates the next 2 hours of routine draw.

Features (`ai/trackwise_ai/forecast.py`):

| Feature | Why it is there |
| --- | --- |
| `hour_sin`, `hour_cos` | Clinical demand peaks late morning and early evening |
| `dow`, `is_weekend` | Weekday and weekend operating rhythm |
| `occupancy_ratio` | Busier wards consume more |
| `category_usage` | Per-category consumption differs (wheelchair: 0.50 units per arrival) |
| `criticality` | Heavy equipment is used more carefully and less often |
| `lag_2h` | What the ward actually consumed in the last 2 hours |
| `rolling_6h_mean` | Short-term trend, resistant to one noisy read |

The training set is **synthetic but latent-process based**: 90 days × 12 two-hour windows × 4 zones × 1 category = **4,320 rows**. The generator encodes occupancy, time of day, weekend effects, an outbreak week and noise; the model has to recover that structure. This keeps the demo honest — no patient data is used — while producing a model that behaves like a real demand model.

Artifacts are stored in `ai/artifacts/demand_model.joblib`. If the artifact is missing, the forecaster degrades to a transparent heuristic instead of failing.

### Stage 2 — event demand

```
event_demand = arrivals_over_2h × usage_per_arrival
```

For wheelchairs, `usage_per_arrival = 0.50`. A surge of **30 arrivals** therefore implies **15 wheelchair requests** in the next two hours. This is the number the demo shows — not a hand-typed constant.

### Final demand

```
expected_demand = max(routine_demand, event_demand, observed_rolling_mean, 1)
```

The observed draw is a floor so a quiet model cannot hide a ward that has demonstrably been burning through stock.

### Measured performance

| Metric | Value |
| --- | --- |
| R² | **0.7708** |
| MAE | **0.61 units / 2h** |
| Train rows | 3,672 |
| Test rows | 648 |

---

## 2. Risk score

Each category has a logistic coverage curve:

```
coverage = available / expected_demand
z        = steepness × (coverage − midpoint)
risk     = 100 / (1 + e^z)
```

- `midpoint` is the coverage at which risk is 50%.
- `steepness` controls how quickly risk rises as coverage falls.
- A true stock-out (`available = 0`) is floored at 97 so it can never be labelled "merely at risk".
- Scores are bounded in `(0, 99)`.

### Bands

| Band | Score | Meaning |
| --- | --- | --- |
| Healthy | `< 35` | Stock covers forecast with headroom |
| At risk | `35–70` | Coverage thinning; rebalance may be proposed |
| Critical | `≥ 70` | Stock-out projected inside the shift |

### Why the wheelchair curve is credible

Parameters are fitted against synthetic shortage incidents (4,000 replays), then frozen in `catalog.py`:

| Available / forecast | Coverage | Risk |
| --- | --- | --- |
| 8 / 15 | 53% | **91** |
| 12 / 15 | 80% | **11** |

Those two points are the entire demo: **moving four units removes 80 risk points**.

### Risk validation

| Metric | Value |
| --- | --- |
| ROC AUC | **0.935** |
| Brier score | **0.091** |

Confidence is separate from risk. It blends telemetry freshness, history depth and whether the demand came from the model or the heuristic.

---

## 3. Recommendation planner

The planner does not "suggest stock somewhere". It solves a constrained problem:

1. Consider only cells with `risk ≥ 45` and a non-healthy band.
2. For each eligible donor, compute **surplus**:
   ```
   surplus = available − donor_expected_demand − safety_units
   ```
3. Pick the donor with the largest surplus.
4. Try transfer quantities from 1 upwards.
5. Stop at the **smallest quantity** that brings the receiving cell to **≤ 15% residual risk**.
6. Cap the transfer at the donor's surplus and at `shortage + safety_units`.

The 15% target (rather than the 35% band edge) gives a buffer so a single forecast error does not re-trigger the alert an hour later.

For the demo:

| Input | Value |
| --- | --- |
| Target | Ward B, wheelchairs |
| Available | 8 |
| Forecast | 15 |
| Donor | Ward C (surplus 8 after demand + safety) |
| Smallest safe transfer | **4** |
| Risk before → after | **91% → 11%** |
| Confidence | **92%** |

Confidence is explainable: donor adequacy (18 pts), risk reduction (7 pts), fresh telemetry (5 pts) and a base (62 pts), capped at 95%.

---

## 4. What the AI explicitly does not do

- No chatbot or free-text generation.
- No agent that acts without a human dispatcher.
- No opaque deep learning where a duty manager cannot audit the reason.
- No learned policy that hides its inputs.

Every recommendation carries its rationale, coverage arithmetic, donor surplus calculation and model confidence so a nurse supervisor can accept or reject it with evidence.

---

## 5. Retraining

```bash
PYTHONPATH=ai python -m trackwise_ai.train --out ai/artifacts
```

The command prints metrics and rewrites `demand_model.joblib`. The API picks up the new artifact on restart.

---

## 6. Limitations

- Training data is synthetic; clinical validation is a pilot-stage activity.
- Conversion rates are per-category assumptions and should be recalibrated per site.
- The risk curve is calibrated for the categories in `catalog.py`; adding a category requires new calibration data.
- The planner optimises for coverage and safety, not for travel time or staff availability; those are roadmap constraints.
