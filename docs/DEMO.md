# Demo script — TrackWise AI

**Length:** 4–6 minutes including the task handoff.
**Starting state:** dashboard open, no surge, all zones green.

> Run `python3 demo/run_demo.py` once before going on stage to confirm the API and the expected numbers.

---

## Before the room fills

```bash
# terminal 1
PYTHONPATH=ai:backend \
TRACKWISE_STORE=memory \
TRACKWISE_AI_ARTIFACTS=ai/artifacts \
uvicorn app.main:app --port 8000

# terminal 2
cd frontend && npm run dev

# terminal 3 (optional smoke test)
python3 demo/run_demo.py
```

Open **http://localhost:3000** and press **Reset scenario** to guarantee the baseline.

---

## The seven beats

### 1. Baseline — "This is Ward B on a normal shift"

Point at the **Risk zones** panel and the **Digital twin**.

| Evidence | Expected |
| --- | --- |
| Ward B wheelchairs | **8 available** |
| Ward B risk | **~11–12%**, green |
| Open tasks | **0** |
| AI recommendations | **none** |
| Facility health | **~98/100** |

**Say:** "Every monitored cell is inside its safe coverage band. The system has nothing to do — yet."

### 2. Patient surge — "Then 30 patients arrive"

Click **Trigger Ward B surge** in the header.

**Say:** "A surge signal says 30 patients are expected in Ward B over the next two hours. That is not an inventory event; it is a demand event. The AI has to translate it."

The red surge banner appears and the request is broadcast over the WebSocket.

### 3. Live inventory — "The ward is still being read"

Point at **LIVE TELEMETRY** and the **5G edge loop**.

| Evidence | Expected |
| --- | --- |
| New event | `Surge signal received: 30 arrivals expected in Ward B over 2h` |
| Radio profile | **5G SA**, ~11 ms RTT, 99.93% reliable |
| Scan chain | `RFID → 11 ms → edge AI 4.5 ms → 17.5 ms` |

**Say:** "The same loop handles every RFID and QR read. The 5G slice is why the state is current before the next request."

### 4. AI detects the pattern — "Eight available, fifteen needed"

Open **Recommendations** or stay on the dashboard.

| Evidence | Expected |
| --- | --- |
| Ward B wheelchairs risk | **91%**, red, critical |
| Expected demand | **15** (30 arrivals × 0.50 wheelchairs per arrival) |
| Available | **8** |
| Coverage | **53%** |
| Stage 1 model | gradient-boosted routine demand |
| Stage 2 model | event demand from the surge |

**Say:** "It is not a threshold alarm. The model translated arrivals into clinical demand, then scored coverage on a curve fitted to 90 days of shortage incidents."

### 5. AI recommends — "Move four, not eight"

On the recommendation card:

| Evidence | Expected |
| --- | --- |
| Action | **Transfer 4 wheelchairs from Ward C to Ward B** |
| Confidence | **92%** |
| Risk now → after move | **91% → 11%** |
| Coverage | **53% → 80%** |
| Donor surplus | 8 after keeping demand + safety |
| Handling | 24 minutes |
| Priority | **P1** |

**Say:** "It did not empty Ward C. It solved for the smallest transfer that returns Ward B below a 15% residual-risk target, and it proves the result with the same model that raised the alert."

### 6. Task created → assigned → accepted → completed

Click **Dispatch task**.

| Step | Where | Expected |
| --- | --- | --- |
| Created / assigned | Recommendation card → toast; **Workforce** | Task for **Nur Aisyah Rahman**, status **assigned**, SLA 20 min |
| Accepted | **Workforce** → **Accept task** | Status **accepted**; event: technician en route |
| Completed | **Workforce** → **Confirm transfer** | Status **completed**; RFID event confirms movement |

**Say:** "A prediction is only worth the action it triggers. The plan becomes a dispatched task with an owner, an ETA and an SLA — accepted and closed on the ward."

### 7. Outcome — "Shortage prevented"

Return to **Dashboard**.

| Evidence | Expected |
| --- | --- |
| Ward B wheelchairs | **12 available** |
| Ward B risk | **11%**, green |
| Critical alerts | **0** |
| Shortages prevented | **1** |
| Recommendation list | empty (closed loop) |
| Event feed | transfer completed + RFID confirmation |

**Say:** "Twelve available, eleven percent risk, no critical alerts. The shortage never reached a patient."

---

## If the API is down

The header shows **Local engine** instead of **Live API**. The same seven beats run against `frontend/src/lib/domain.ts`, which mirrors the calibrated risk curve and planner. The numbers are the same; only the transport changes.

## Reset between rehearsals

Press **Reset scenario** in the header, or:

```bash
curl -X POST http://localhost:8000/api/demo/reset
```

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Dashboard stuck on "Synchronising" | Check `http://localhost:8000/api/health`; restart the API |
| Recommendations empty after surge | Press **Reset scenario**, then surge again; confirm the seed includes Ward B wheelchairs at 8 |
| Confidence shows 91% instead of 92% | Telemetry is older than 12 minutes in the simulated clock; reset the scenario |
| Port 3000 already used | `cd frontend && npm run dev -- -p 3001` and set `NEXT_PUBLIC_API_URL` if needed |
| Docker database not ready | The API retries and falls back to memory; `docker compose logs backend` |

---

## Exact terminal verification

```bash
python3 demo/run_demo.py
```

Expected tail:

```
STEP 7  Outcome
  available wheelchairs        12
  expected demand              15
  risk                         11% (healthy)
  ward risk                    11%
  critical alerts              0
  shortages prevented          1
  open recommendations         0

PASS — shortage prevented: 8 available / 91% risk → 12 available / 11% risk
```
