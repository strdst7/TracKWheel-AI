<div align="center">

# 🚑 TracKWheel AI

### Predict hospital wheelchair shortages before they happen.

AI-powered operational intelligence for healthcare using Ultra5G-connected asset tracking, risk forecasting, and workforce coordination.

<p align="center">
  <img src="https://img.shields.io/badge/AINXT-2026-blue" alt="AINXT 2026" />
  <img src="https://img.shields.io/badge/Challenge-Real--Time%20Goods%20%26%20Inventory%20Tracking-success" alt="Challenge" />
  <img src="https://img.shields.io/badge/AI-Meaningful%20AI-orange" alt="Meaningful AI" />
  <img src="https://img.shields.io/badge/U%20Mobile-Ultra5G-red" alt="Ultra5G" />
  <img src="https://img.shields.io/badge/Tencent-Cloud-00A4FF" alt="Tencent Cloud" />
  <img src="https://img.shields.io/badge/Status-Working%20Prototype-success" alt="Prototype" />
</p>

### Operational Intelligence for Resource Allocation

</div>

---

<p align="center">
  <img width="1344" height="756" alt="image" src="https://github.com/user-attachments/assets/d1680a96-e7ec-4858-a67b-ff72ad8e167e" />


<p align="center">
  <em>
  Live Digital Twin showing wheelchair availability, risk forecasting, AI recommendations and workforce task execution.
  </em>
</p>

---

# Executive Summary

TracKWheel AI is an AI-powered hospital resource shortage prevention platform built for the **AI NXT 2026 Real-Time Goods & Inventory Tracking Challenge**.

The solution focuses on a single operational problem:

> Hospitals frequently discover wheelchair shortages only after patient demand has increased.

Current systems provide visibility.

They do not provide foresight.

TracKWheel AI combines:

- RFID-enabled asset visibility
- Ultra5G-connected real-time updates
- Demand forecasting
- Risk scoring
- Redistribution recommendations
- Workforce task execution

to help hospitals anticipate shortages and act before operations are disrupted.

---

# The Problem

Imagine it's 2:17 AM in a hospital emergency department.

A patient urgently needs a wheelchair.

The hospital owns enough wheelchairs, yet staff still spend valuable minutes checking storage rooms, calling departments, and searching corridors.

The issue is not insufficient equipment.

The issue is delayed awareness.

Today, hospitals can answer:

```text
What do we have?
```

But they struggle to answer:

```text
What will we run out of next?

Which ward is at risk?

What should be done now?

Who should take action?
```

---

# Our Approach

Rather than solving every inventory challenge in a hospital, TracKWheel AI intentionally focuses on:

## Wheelchair Shortage Prevention

This focused scope enables:

- A clear user problem
- A measurable business outcome
- A meaningful AI workflow
- A realistic Ultra5G implementation
- A complete end-to-end prototype

Future versions can support:

- Emergency carts
- PPE
- Portable medical equipment

---

# Solution Overview

TracKWheel AI continuously tracks wheelchair availability across:

- Ward A
- Ward B
- Ward C
- Emergency Department

The platform then:

```text
Collects Availability Data

↓

Forecasts Demand

↓

Calculates Risk

↓

Generates Recommendation

↓

Creates Task

↓

Tracks Execution

↓

Prevents Shortage
```

---

# Meaningful AI

TracKWheel AI uses AI to perform operational decision support.

## Inputs

- Wheelchair availability
- Historical utilisation patterns
- Simulated patient demand
- Resource distribution across wards
- Movement events

## Processing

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

Current Wheelchairs:
8

Expected Demand:
15

Shortage Gap:
7

Risk Score:
91%

Confidence:
92%

Recommendation:
Transfer 4 Wheelchairs From Ward C
```

The recommendation is generated based on availability, projected demand and redistribution impact.

### Prototype Note

The current prototype uses simulated operational data to validate forecasting, risk scoring and recommendation workflows.

The objective is demonstrating operational intelligence rather than production-scale prediction accuracy.

---

# Purposeful Ultra5G

Ultra5G is not used merely for dashboard updates.

Its value comes from supporting:

### Mobile Assets

Wheelchairs continuously move between wards, corridors, storage areas and elevators.

### Mobile Workforce

Porters and operations staff remain mobile throughout the facility.

### High Device Density

The platform supports simultaneous activity from:

- RFID Readers
- QR Scanners
- Mobile Devices
- IoT Gateways

### Low-Latency Decision Making

```text
Wheelchair Movement

↓

Tag Detection

↓

Availability Update

↓

Risk Recalculation

↓

Recommendation Generated

↓

Task Delivered

↓

Action Taken
```

This enables continuous operational awareness and rapid intervention.

---

# Technical Architecture

```mermaid
flowchart LR

A[RFID Tags]

A --> B[UHF RFID Readers]

B --> C[Ultra5G Indoor Gateway]

C --> D[TrackWheel Platform]

D --> E[Inventory Engine]

E --> F[Forecast Engine]

F --> G[Risk Engine]

G --> H[Recommendation Engine]

H --> I[Task Service]

I --> J[Porter Mobile App]

G --> K[Digital Twin Dashboard]

J --> L[Transfer Completed]

L --> M[Shortage Prevented]
```

---

# Working Demo

The prototype demonstrates a complete operational workflow.

### Initial State

```text
Ward B

Available Wheelchairs:
8

Risk:
12%
```

### Event

```text
Patient Surge
```

### AI Response

```text
Expected Demand:
15

Shortage Gap:
7

Risk Score:
91%
```

### Recommendation

```text
Transfer 4 Wheelchairs

Ward C → Ward B
```

### Task Workflow

```text
Created

↓

Assigned

↓

Accepted

↓

Completed
```

### Final State

```text
Available Wheelchairs:
12

Risk Score:
11%

Shortage Prevented
```

---

# Digital Twin

The Digital Twin visualises operational status in real time.

### Zones

- Ward A
- Ward B
- Ward C
- Emergency Department

### Risk States

🟢 Healthy

🟠 At Risk

🔴 Critical

### Displayed Metrics

- Available Wheelchairs
- Demand Forecast
- Risk Score
- Open Tasks
- Recommendations

---

# Practical Benefit & Sustainability

TracKWheel AI focuses on improving utilisation before purchasing additional equipment.

## Assumption-Based Evaluation

### Staff Search Time

| Metric | Before | After |
|----------|----------|----------|
| Search Time | 15 min | 5 min |

**67% Reduction**

---

### Wheelchair Utilisation

| Metric | Before | After |
|----------|----------|----------|
| Utilisation | 60% | 80% |

**33% Improvement**

---

### Sustainability Benefits

- Better use of existing wheelchairs
- Reduced idle assets
- Reduced emergency purchases
- Reduced staff search effort
- Improved operational efficiency

---

# AI NXT Alignment

### Problem–Solution Fit

Preventing wheelchair shortages in hospital wards.

### Meaningful AI

Forecasting, risk scoring and recommendation generation.

### Purposeful Ultra5G

Real-time asset telemetry, mobility support and workforce coordination.

### Working Prototype

Complete end-to-end shortage prevention workflow.

### Practical Benefit

Improved utilisation of existing assets rather than purchasing more equipment.

---

# Technology Stack

### Frontend

- Next.js
- TypeScript
- TailwindCSS
- shadcn/ui
- Zustand

### Backend

- FastAPI
- Python
- SQLAlchemy

### Database

- PostgreSQL
- Redis

### AI

- XGBoost
- Forecast Engine
- Risk Engine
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

using operational intelligence powered by AI and Ultra5G-connected real-time visibility.

---

<div align="center">

# One Less Search.
# One Less Shortage.
# One Better Outcome.

### Predict. Recommend. Prevent.

</div>
