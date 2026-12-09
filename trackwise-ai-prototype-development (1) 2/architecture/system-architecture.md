# TrackWheels — System & 5G Data Architecture

## 1. End-to-End Predictive Hospital Architecture

```mermaid
flowchart LR
    subgraph HospitalFloor["Hospital Clinical Floor (Ultra5G Slice <6ms)"]
        TAG["UHF RFID tags\n(wheelchairs, transport beds)"]
        RFID["UHF readers\nWard A/B/C · ED · Lift lobby · Ambulance bay · Main gate"]
        GW["5G indoor gateways\n(Ethernet patch from each reader)"]
        QR["Porter handhelds (5G)"]
        ADT["ADT / bed-management feed\n(occupancy, admissions, discharges)"]
        TAG --> RFID --> GW
    end

    subgraph DataPlane["Real-Time Telemetry & Persistence"]
        REDIS["Redis Pub/Sub Telemetry Bus"]
        PG[("PostgreSQL\nAssets • Occupancy • Risks • Tasks")]
    end

    subgraph Intelligence["TrackWise AI Engine"]
        BURN["Occupancy-derived demand\n(admissions, discharges, beds)"]
        XGB["XGBoost Risk Regressor\n(Shortage & Confidence)"]
        RULE["Clinical Redistribution\nRule Optimizer"]
    end

    subgraph Operations["Next.js Operational Command"]
        DASH["Executive & Clinical Dashboard"]
        TWIN["Live Spatial Digital Twin"]
        TASKS["Mobile 5G Workforce Tasks\nCreated → Assigned → Accepted → Completed"]
    end

    GW --> REDIS
    QR --> REDIS
    ADT --> REDIS
    REDIS --> PG
    PG --> BURN --> XGB --> RULE
    RULE --> PG
    PG --> DASH
    PG --> TWIN
    RULE --> TASKS
    TASKS -->|RFID Verification| RFID
```

## 2. Primary Ward B Surge Operational Loop

```text
[Ward B Baseline: 18/24 beds, 2 admissions pending → 7 chairs needed | 8 ready + 3 returning | Risk 12% (GREEN)]
       │
       ▼  1. Acute Patient Surge Detected via 5G Telemetry (3.8ms)
[ADT feed: 20/24 beds, 9 admissions pending, 4 discharges → 15 chairs needed | 8 ready + 3 returning | 4 short]
       │
       ▼  2. XGBoost + Time-Based Consumption Recalculation
[Ward B Risk Escalates: 12% ──► 91% (CRITICAL / RED) | Confidence: 94%]
       │
       ▼  3. Cross-Ward Redistribution Engine Scans Donor Buffers
[Ward C Surplus Verified: 11 Available vs 5 Expected (+6 Buffer)]
[Recommendation: "Transfer 4 wheelchairs from Ward C to Ward B"]
       │
       ▼  4. Workforce Task Lifecycle (5G Mobile Terminal)
[Created ──► Assigned (Marcus Vance) ──► Accepted (QR Scan Out) ──► Completed (RFID Gate B1)]
       │
       ▼  5. Closed-Loop Shortage Prevention
[Ward B: 12 ready + 3 returning = 15 | Risk 91% ──► 11% (HEALTHY / GREEN) | Shortage Prevented, nothing bought]
```
