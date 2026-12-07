# TrackWise AI — Product Requirements Document

**AI NXT 2026 – Real-Time Goods & Inventory Tracking**

> Executive product brief. Intended to be readable by a judge in 3–5 minutes.

## Executive Summary

TrackWise AI is an AI-powered hospital resource shortage prevention system.

It helps hospitals predict wheelchair shortages before they happen and coordinate rapid intervention through Ultra5G-connected real-time tracking, risk forecasting and workforce task assignment.

Instead of reacting after shortages occur, TrackWise enables predictive operations.

## Challenge Alignment

| | |
|---|---|
| **Challenge** | Real-Time Goods & Inventory Tracking |
| **Brief** | Track goods or shared assets in real time, anticipate shortages and guide replenishment or redistribution. |

**How TrackWise responds**

- ✅ Real-time wheelchair tracking
- ✅ AI-powered shortage prediction
- ✅ Redistribution recommendations
- ✅ Workforce coordination
- ✅ Ultra5G-enabled operational visibility

## Problem Statement

Hospitals frequently discover wheelchair shortages only after patient demand increases.

Staff spend valuable time:

- Searching wards
- Calling departments
- Checking storage locations

The problem is not a lack of wheelchairs.

**The problem is discovering shortages too late.**

Current systems provide visibility. They do not provide foresight.

## Target Users

### Operations Manager

Needs: risk awareness · resource visibility · operational coordination.

### Inventory Controller

Needs: availability monitoring · shortage prevention · resource allocation.

### Nurse Supervisor

Needs: fast access to wheelchairs · reduced manual coordination.

## Solution

TrackWise AI continuously monitors wheelchair availability and predicts future shortages.

When risk is detected, the platform:

1. Forecasts demand
2. Calculates risk
3. Generates recommendations
4. Creates workforce tasks
5. Tracks execution

## User Flow

```
Patient surge → Demand increases → Live inventory updates → AI risk analysis
→ Shortage prediction → Recommendation generated → Task assigned
→ Staff executes → Shortage prevented
```

## Meaningful AI

The AI performs three functions:

| Function | What it does |
|---|---|
| **Forecast** | Predict future wheelchair demand. |
| **Risk score** | Estimate shortage probability. |
| **Recommend** | Suggest optimal redistribution actions. |

### Example output

**Ward B**

- Current wheelchairs: 8
- Expected demand: 15
- Risk score: 91%
- Recommendation: Transfer 4 wheelchairs from Ward C

### Prototype disclaimer

Forecasts and risk scores are generated using simulated operational data for demonstration purposes. The objective is validating the decision workflow.

## Purposeful Ultra5G

Ultra5G enables:

- **Mobile asset tracking** — wheelchairs move continuously across wards and departments.
- **High device density** — supports RFID readers, QR scanners and staff devices simultaneously.
- **Mobile workforce coordination** — porters receive assignments while moving across the facility.
- **Low-latency decision making**

```
Wheelchair movement → Availability update → Risk recalculated → Task generated → Action taken
```

## Working Demo

**Initial state** — Ward B: 8 available wheelchairs, risk 12%.

**Event** — Patient surge.

**AI output**
- Expected demand: 15
- Risk score: 91%
- Predicted shortage: 42 minutes
- Recommendation: Transfer 4 wheelchairs, Ward C → Ward B

**Outcome** — Task completed, risk reduced to 11%, shortage prevented.

## Practical Benefit

### Assumptions used

| Measure | Before | After | Change |
|---|---|---|---|
| Staff search time | 15 minutes | 5 minutes | 67% reduction |
| Wheelchair utilisation | 60% | 80% | 33% improvement |

### Sustainability impact

TrackWise helps hospitals make better use of assets they already own. Potential outcomes:

- Reduced idle equipment
- Reduced unnecessary purchases
- Reduced staff search effort
- Improved resource utilisation

## MVP Scope

**Included**

- ✅ Wheelchair tracking
- ✅ AI risk scoring
- ✅ Demand forecasting
- ✅ Recommendations
- ✅ Workforce task assignment
- ✅ Digital twin dashboard

**Not included** (future roadmap items)

- ❌ Emergency carts
- ❌ PPE tracking
- ❌ Multi-hospital coordination
- ❌ ERP integration
- ❌ LLM chatbot

## Future Expansion

The same architecture can be extended to:

- Emergency carts
- PPE
- Portable medical equipment
- Multi-hospital networks

## Product Vision

Move healthcare organisations from:

**Reactive operations → Predictive operations → Preventative operations**

through AI-powered operational intelligence.

## One-Line Product Definition

TrackWise AI predicts wheelchair shortages before they occur and uses Ultra5G-connected real-time tracking to coordinate rapid redistribution across hospital wards.
