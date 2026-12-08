# TrackWise AI — pitch script

**Deck:** open `presentation/deck.html` in a browser. Arrow keys navigate, `P` prints (landscape pages).
**Live product:** `http://localhost:3000` (or the deployed URL).
**Total time:** 5–6 minutes, leaving 2–3 minutes for questions.

---

## 1. Team & challenge — 30 s

> "We are Team TrackWise. Our challenge is not healthcare digitisation, and it is not inventory management. It is one specific failure: **hospital teams discover critical equipment shortages only after patient demand has already increased**."

Show the cover. Name the three users: Operations Manager, Inventory Controller, Nurse Supervisor.

**One sentence:** TrackWise AI predicts shortages before they happen and coordinates the action that prevents them.

---

## 2. Problem & users — 45 s

> "A ward needs a wheelchair. There are none on the rack. A nurse walks the corridor, calls another department, checks a storage room, then verifies stock by hand. Twenty minutes later the patient is still waiting."

The equipment exists. The visibility is late.

> "That is the problem we chose. Not 'smart hospitals'. Not 'healthcare AI'. **Late discovery of hospital resource shortages.**"

Call out the four categories: wheelchairs, emergency carts, PPE, portable medical equipment.

---

## 3. Solution & user flow — 60 s

Walk the five-step flow on slide 3:

1. Ward B baseline: 8 wheelchairs, risk 11–12%, green.
2. A surge of 30 arrivals is signalled.
3. RFID/QR/IoT updates arrive over the 5G slice.
4. AI translates demand to 15 needed against 8 available → **91% risk**.
5. AI recommends moving **4 wheelchairs from Ward C to Ward B** at **92% confidence**.

> "The recommendation is not a threshold alert. It is the smallest transfer that restores safe coverage, solved against the same model that raised the risk."

Show the five pages briefly: Dashboard, Inventory, Recommendations, Workforce, Digital twin.

---

## 4. Meaningful AI — 60 s

Use the four questions on slide 4:

- **What?** Category × zone with lowest coverage.
- **When?** Projected stock-out hours at the current draw rate.
- **How risky?** Calibrated 0–100 score plus confidence.
- **What to do?** Smallest transfer, named donor, quantity, route.

> "Stage one forecasts routine demand with a gradient-boosted model: R² 0.77, MAE 0.61 units. Stage two converts arrivals into clinical demand: 30 arrivals × 0.5 wheelchairs = 15. Stage three scores coverage on a calibrated logistic curve: 8 of 15 is 91, 12 of 15 is 11. Stage four searches for the smallest move under a 15% residual-risk target."

> "The risk model separates shortage incidents with an AUC of 0.935 and a Brier score of 0.091. The numbers are on the screen, not just on the slide."

Close with the scope line: **no chatbot, no generated content, no silent agent.**

---

## 5. Purposeful 5G — 45 s

> "5G is here because the loop has to close before the next patient needs the equipment."

Trace slide 5: asset event → Ultra5G slice → platform update → AI recalculation → user action.

> "A scan hits the edge in 11 milliseconds. Inference adds 4.5. The state reaches every screen over a WebSocket. A technician accepts the task on a handset and the ward sees the stock move."

Switch the profile live to LTE or Wi-Fi and point at the latency and reliability change.

> "Same product, worse loop. That is why the private slice matters."

---

## 6. Working demo — 90 s

Open the dashboard. Press **Reset scenario**, then **Trigger Ward B surge**.

Narrate the seven beats from `docs/DEMO.md`:

| Beat | What to point at |
| --- | --- |
| Baseline | Ward B 8 wheelchairs, green, no recommendations |
| Surge | Red surge banner, 30 arrivals |
| Live data | Event feed, 5G edge loop, 11 ms |
| AI detects | Ward B risk 91%, critical, expected 15 vs 8 |
| AI recommends | Move 4, Ward C → B, 92% confidence, 91 → 11 |
| Workflow | Dispatch → Workforce → Accept → Confirm transfer |
| Outcome | 12 available, 11% risk, shortages prevented 1 |

> "No mock data, no edited recording. The API recalculated on the surge, the completion moved stock between wards, and the risk fell because coverage changed."

If time is tight, run `python3 demo/run_demo.py` and show the PASS line.

---

## 7. Benefit & sustainability — 45 s

> "Twelve searches a week at twenty minutes each is roughly four hours of clinical time returned. One prevented shortage is a patient moved on time. The intervention is four units already in the building, not an emergency purchase."

Key points:

- Fewer stock-outs because risk is seen before zero.
- Less search time because the task names the donor and destination.
- Better utilisation of existing assets (592 of 917 available across zones).
- Full audit trail: rationale, owner, ETA, SLA, timestamps.
- Sustainable: commodity hardware, reusable tags, existing 5G slice, synthetic training data for the pilot.

---

## 8. Scale & next step — 30 s

> "We proved one loop in one facility. The next step is a pilot on one 5G slice with RFID on the highest-turnover categories and a read-only arrivals feed. Then more wards, more categories, and only then multi-site coordination."

Explicitly exclude ERP, HIS, multi-tenancy, agentic AI, chatbot, cross-hospital transfers and warehouse/retail modes.

Close on the tagline:

> "Predict shortages before they happen. Coordinate action before operations are affected."

---

## Likely questions

**"Is the AI real or a rules engine?"**
Both stages are real: a gradient-boosted demand model plus a calibrated logistic risk curve, then a constrained search for the smallest safe transfer. The artifact and metrics are in the repo; the rules are the constraints, not the prediction.

**"Where does the training data come from?"**
Synthetic but latent-process based: 90 days, four zones, six categories, occupancy/time/weekend/outbreak effects. No patient data. A pilot replaces it with site telemetry.

**"Why not just set a minimum stock level?"**
A minimum is static and late. It cannot see a surge, occupancy, or the difference between 8 available for 10 expected and 8 available for 15 expected. TrackWise predicts the demand first.

**"What if the network fails?"**
The API falls back to the last snapshot, then to memory; the UI falls back to an identical client engine. Confidence drops, action does not stop.

**"How is this different from an inventory platform?"**
It does not stop at counting. It predicts a shortage, recommends a specific intervention, and coordinates the workforce task that prevents it.

**"What is the business model?"**
Per-facility subscription for the software plus integration; hardware (tags/readers) is commodity and can be leased. The pilot is scoped to one slice and the highest-turnover categories.

---

## Rehearsal checklist

- [ ] API running on `:8000`, web on `:3000`
- [ ] `python3 demo/run_demo.py` passes
- [ ] Dashboard reset, all zones green
- [ ] Deck opens full-screen, `P` print preview looks correct
- [ ] Backup: local engine (API down) still runs the seven beats
- [ ] Timer: 5:30 target, 6:00 hard stop
