<div align="center">

# 🚑 TracKWheel AI

### Predict wheelchair shortages before they happen.

AI-powered hospital resource shortage prevention using Ultra5G-connected real-time tracking, predictive risk analysis, and workforce coordination.

<p align="center">
  <img src="https://img.shields.io/badge/AINXT-2026-blue" alt="AINXT 2026" />
  <img src="https://img.shields.io/badge/Challenge-Real--Time%20Goods%20%26%20Inventory%20Tracking-success" alt="Challenge" />
  <img src="https://img.shields.io/badge/AI-Meaningful%20AI-orange" alt="Meaningful AI" />
  <img src="https://img.shields.io/badge/U%20Mobile-Ultra5G-red" alt="Ultra5G" />
  <img src="https://img.shields.io/badge/Tencent-Cloud-00A4FF" alt="Tencent Cloud" />
</p>

### Track → Predict → Recommend → Act

Built for AI NXT 2026

</div>

---

<p align="center">
 

<p align="center">
 
  <img width="1344" height="756" alt="image" src="https://github.com/user-attachments/assets/488f5a83-1772-4288-a43b-bf979a7c4e5e" />

  <em>
  Live Digital Twin visualising wheelchair availability, risk scores, AI recommendations and workforce actions.
  </em>
</p>

---

# The Problem

Imagine it's 2:17 AM in a hospital emergency department.

A patient urgently needs a wheelchair.

The hospital owns enough wheelchairs, yet staff still spend valuable minutes checking storage rooms, calling departments, and searching corridors to find one.

The problem isn't a lack of wheelchairs.

The problem is discovering shortages and resource imbalances too late.

Current systems show what is available now.

They do not answer:

- Which ward is about to run out?
- How serious is the risk?
- What action should be taken?
- Who should act?

---

# Our Focus

Instead of trying to solve every inventory problem in a hospital, TracKWheel AI focuses on one specific operational challenge:

## Preventing wheelchair shortages before they disrupt hospital operations.

This focused scope allows us to demonstrate a complete AI + Ultra5G workflow that is practical, measurable and easy to validate.

Future versions can support:

- Emergency carts
- PPE
- Portable medical equipment

---

# Solution

TracKWheel AI continuously tracks wheelchair availability across hospital wards and predicts shortages before they happen.

The platform:

✅ Tracks wheelchair availability in real time

✅ Forecasts future demand

✅ Calculates shortage risk

✅ Generates redistribution recommendations

✅ Creates workforce tasks

✅ Visualises risk through a Digital Twin

---

# Demo Scenario

```text
Patient Surge

↓

Demand Spike

↓

Current Available: 8

Expected Demand: 15

↓

Risk Score: 91%

↓

Recommendation:
Transfer 4 Wheelchairs

↓

Task Assigned

↓

Task Completed

↓

Risk Score: 11%

↓

Shortage Prevented
```

---

# Meaningful AI

TracKWheel AI uses AI to perform real operational work.

## Inputs

- Wheelchair availability
- Historical usage patterns
- Simulated patient surge data
- Resource distribution across wards

## AI Processing

```text
Demand Forecasting

↓

Risk Scoring

↓

Recommendation Generation
```

## Example Output

```text
Ward B

Current Wheelchairs: 8

Expected Demand: 15

Risk Score: 91%

Recommendation:
Transfer 4 Wheelchairs From Ward C
```

### Prototype Note

This prototype uses simulated operational data to validate forecasting, risk scoring and recommendation workflows.

The objective is demonstrating the decision-making process, not claiming production-grade forecasting accuracy.

---

# Purposeful Ultra5G

TracKWheel AI does not use Ultra5G simply for dashboards or notifications.

Ultra5G enables:

## Mobile Asset Visibility

Wheelchairs continuously move between wards, corridors, lifts and storage locations.

Ultra5G supports continuous updates while assets remain mobile.

---

## High Device Density

The platform is designed for environments where multiple:

- RFID Readers
- QR Scanners
- Mobile Devices
- IoT Gateways

operate simultaneously.

---

## Mobile Workforce Coordination

Porters receive assignments while moving across the hospital.

---

## Low-Latency Decision Making

```text
Wheelchair Movement

↓

Availability Update

↓

AI Recalculates Risk

↓

Recommendation Generated

↓

Task Sent To Porter

↓

Action Taken
```

This is where Ultra5G provides operational value beyond traditional connectivity.

---

# Architecture

```mermaid
flowchart LR

A[Wheelchairs]

A --> B[RFID / QR Tracking]

B --> C[Ultra5G Network]

C --> D[Inventory Engine]

D --> E[AI Forecast Engine]

E --> F[Risk Scoring]

F --> G[Recommendation Engine]

G --> H[Task Service]

H --> I[Porter Mobile App]

G --> J[Digital Twin Dashboard]

I --> K[Transfer Completed]

K --> L[Shortage Prevented]
```

---

# Practical Benefit & Sustainability

TracKWheel AI focuses on using existing resources more effectively before additional purchases become necessary.

## Assumption-Based Evaluation

### Staff Search Time

| Metric | Before | After |
|----------|----------|----------|
| Search Time | 15 min | 5 min |

**67% reduction**

---

### Wheelchair Utilisation

| Metric | Before | After |
|----------|----------|----------|
| Utilisation | 60% | 80% |

**33% improvement**

---

### Expected Impact

- Better use of existing wheelchairs
- Reduced idle assets
- Reduced unnecessary purchases
- Reduced staff search effort
- Improved operational efficiency

---

# AI NXT Alignment

### Problem-Solution Fit

Preventing wheelchair shortages in hospital wards.

---

### Meaningful AI

Forecasting, risk scoring and redistribution recommendations.

---

### Purposeful Ultra5G

Real-time asset visibility and mobile workforce coordination.

---

### Working Prototype

End-to-end shortage prevention workflow.

---

### Practical Benefit

Better utilisation of existing hospital resources.

---

# Technology Stack

### Frontend

- Next.js
- TypeScript
- TailwindCSS
- shadcn/ui

### Backend

- FastAPI
- Python

### Database

- PostgreSQL
- Redis

### AI

- XGBoost
- Forecast Engine
- Risk Scoring Engine
- Recommendation Engine

### Infrastructure

- Docker
- Tencent Cloud

### Connectivity

- U Mobile Ultra5G

---

# Repository Structure

```text
trackwheel-ai/

├── frontend/
├── backend/
├── ai/
├── database/
├── architecture/
├── docs/
├── presentation/
├── demo/
└── assets/
```

---

# Team

| Member | Role |
|----------|----------|
| Nur Amirah Mohd Kamil | Product Lead · Solution Architect · AI Lead |
| Nik Harith Sharifuddin Bin Mohd Suhaimi | Engineering Lead |
| Chia Wen-Howe | Design Lead |
| Oscar Kong Jian Fung | QA & Business Validation |

---

# Vision

Move hospitals from:

```text
Reactive Operations

↓

Predictive Operations

↓

Preventative Operations
```

through AI-powered operational intelligence and Ultra5G-enabled real-time visibility.

---

<div align="center">

# One Less Search.
# One Less Shortage.
# One Better Outcome.

</div>






