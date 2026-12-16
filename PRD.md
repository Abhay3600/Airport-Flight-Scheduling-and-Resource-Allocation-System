# PRD — Flight Scheduling and Resource Allocation System

**Team 13** · Theme 03 – Constraint-based Timetable Scheduling · Guide: Prof. Vidya Handur
**Sources:** the team's Gate0, Gate1 and Sprint 1 submissions (kept outside this repository)
**Status:** Approved v1 (2026-11-18). Draft v1.1: Amendment A1 (2026-12-15) adds routes, distances and exemptions; it is marked **[A1]** below and waits for team sign-off.

**Legend**
- **DECISION:** answered by the team lead on 2026-11-18.
- **ASSUMPTION:** not stated in the source files. This is our choice and can be changed.
- Requirement IDs (FR-xx, NFR-xx, UC-xx, E1–E4, C1–C4) are the same as in Gate1.

---

## 1. Problem Statement

At Level 3 airports, runway capacity is first given out using WASG rule-based heuristics, without optimization. On the day of operation, when runway capacity drops, the ground delay program uses **Ration-by-Schedule (RBS)**. RBS gives landing slots strictly in order of scheduled arrival time and ignores how many passengers are on board. A 50-seat regional jet and a 300-seat widebody are treated the same, so delay is not minimized in terms of people affected.

We will build a single-airport system that:
1. creates a feasible, minimum-displacement **baseline** arrival schedule with an integer program;
2. re-rations runway-time slots after a capacity drop using **standard RBS** and **passenger-weighted RBS**, with an airline-share fairness limit;
3. checks every schedule independently and compares the methods on a dashboard.

## 2. Goals and Non-Goals

### Goals (from S0 objectives O1–O4)
| ID | Goal |
|---|---|
| G1 (O1) | Generate, store and validate synthetic airport scenarios: flights, airlines, passengers and runways. |
| G2 (O2) | Build an integer-programming allocator that respects the hard rules and the declared capacity. |
| G3 (O3) | Implement standard RBS and passenger-weighted RBS to reassign runway-time slots when capacity drops. |
| G4 (O4) | Compare both methods on 7 metrics: total flight delay, total passenger delay, delay per airline, maximum single-flight delay, runway utilization, runtime and airline share shift. |
| G5 **[A1]** | Model each arrival's route to the hub (origin, intermediate stops, leg distances) and use it for arrival timing and for distance-based exemptions in ground-delay rationing. |

### Non-Goals (from the S0 out-of-scope list, plus gaps found in review)
- Multi-airport or network-level allocation. **[A1]** Airports other than the hub appear only as route points. They have no capacity, slots or disruptions, and no flight is scheduled at them.
- Real-time or live operational data.
- Aircraft rotations and choosing routes. **[A1]** Routes are input data generated with the scenario, never optimized.
- Automatic negotiation or approval of changes with airlines, coordinators or ATC.
- **Fuel modelling.** Fuel is mentioned in the S0 problem, but no requirement covers it. **[A1]** Still a non-goal: airborne and ground delay are reported in minutes, not fuel.
- **Full WASG rule set** (new-entrant split, year-round priority, 80/20 rule). The requirements model only a higher weight for historic flights (FR-04).
- Departures. Only arrival runways are modelled (S0 assumption: "fixed set of arrival runways").
- Wake-turbulence or runway separation rules (S0 risk R6: start with independent runways).
- User self-registration. There is no use case for it.
- Cloud deployment. The system runs on one machine for the demo.

## 3. User Personas

| Persona | Type | What they do in the system | Access |
|---|---|---|---|
| **Slot Coordinator** | Primary user | Generates scenarios, defines capacity-drop events, runs all methods, reviews and re-runs results, deletes scenarios. | Full access |
| **Airline Scheduler** | Primary user | Views stored results and per-airline delay to check fair treatment. | View-only |
| Passengers | Secondary (not a user) | Their delay is the quantity weighted RBS reduces. | None |
| ATC | Secondary (not a user) | Works within the declared capacity and the capacity-drop events that the scenarios simulate. | None |

**ASSUMPTION:** An Airline Scheduler sees the results for **all** airlines. `USER_ACCOUNT` has no airline field, so per-airline filtering is not possible.

## 4. User Stories (= Gate1 Use Cases)

| ID | Actor | Story | Requirements |
|---|---|---|---|
| UC-01 | Both | As a user, I want to log in so that only authorised users can use the system and each role sees only what it is allowed to. | FR-08, NFR-04 |
| UC-02 | Coordinator | As a coordinator, I want to generate a synthetic scenario so that I can test without live airport data. **[A1]** Scenarios include airports, routes and leg distances; I choose the hub (default BLR). | FR-01, FR-02, FR-11, FR-12 |
| UC-03 | Coordinator | As a coordinator, I want to define a capacity-drop event so that I can simulate a runway closure or reduced rate. | FR-02 |
| UC-04 | Coordinator | As a coordinator, I want to run the baseline and both RBS methods on a scenario so that I can compare them on the same data. **[A1]** I can turn exemptions on and set the announcement lead, exemption distance and maximum airborne delay. | FR-03 – FR-09, FR-13 |
| UC-05 | Both (Scheduler read-only) | As a coordinator or airline scheduler, I want to see both methods' results side by side so that I can judge weighted RBS and see how delay is shared across airlines. **[A1]** I also see exempt, held and diverted flights, ground vs airborne delay, and delay by distance band. | FR-09, FR-10, FR-14 |
| UC-06 | Coordinator | As a coordinator, I want to reopen or repeat a past run so that I can check the results again later. | FR-10, NFR-02 |
| UC-07 | Coordinator | As a coordinator, I want to delete a scenario so that I can keep the list tidy. | FR-02 |

The main flows and exception flows are exactly as written in the Gate1 submission, Evidence 2. They are not repeated here.

## 5. Functional Requirements (MoSCoW)

All FRs are marked **Mandatory** in Gate1, which maps to **Must**. Items marked *Should* or *Could* are mentioned in the source files but are not FRs.

| ID | Requirement | Engine | MoSCoW |
|---|---|---|---|
| FR-01 | Generate a synthetic scenario (flights, airlines, runways) from a seed and user-given counts. Each flight gets a scheduled arrival time, a historic flag and passengers = round(seats × load factor), with a default load factor of 85%. Each runway gets a declared rate. | E1 | Must |
| FR-02 | Store and delete scenarios in a relational DB, reject records that break integrity rules, and let a scenario have capacity-drop events (runway, start, end, reduced rate; 0 = closed). | E1 | Must |
| FR-03 | Build an integer program in which each flight gets exactly one runway-time slot, no runway exceeds its declared rate per time bin, no flight is placed before its scheduled arrival, and no flight exceeds the maximum delay. | E2 | Must |
| FR-04 | Minimize total displacement, with a higher weight for historic flights. Output each flight's slot and displacement, or report "infeasible". | E2 | Must |
| FR-05 | Standard RBS: after a capacity drop, affected flights get the remaining slots in scheduled-arrival order. A flight that cannot be placed within the maximum delay is listed as unassigned. | E3 | Must |
| FR-06 | Passenger-weighted RBS: an assignment problem that minimizes total passenger-weighted delay under the same reduced rate and maximum delay. Leaving a flight unassigned costs a very large amount × its passengers. | E3 | Must |
| FR-07 | Weighted RBS keeps the airline share shift (the largest change in any airline's share of total delay compared with standard RBS) within a configurable tolerance. Default: 5 percentage points. | E3 | Must |
| FR-08 | A token-protected API with two roles: Coordinator (full access) and Airline Scheduler (view-only). It runs the baseline and both RBS methods on a chosen scenario and event. | E4 | Must |
| FR-09 | Independently verify every schedule and name each violation. Compute the 7 metrics for each method. | E4 | Must |
| FR-10 | Store each run's inputs, schedules and metrics. Allow a stored run to be re-run with its seed. Show both RBS methods side by side on a dashboard, including per-airline delay and the fairness metric. | E4 | Must |
| FR-11 **[A1]** | Store a fixed reference list of airports (code, name, coordinates from public data). Each scenario has one hub. Each flight has a route of 1–3 legs ending at the hub, with each leg's distance in whole km and its departure and arrival times. Reject routes that break the route integrity rules (§5.2). | E1 | Must |
| FR-12 **[A1]** | Work out each flight's leg times backwards from its scheduled arrival with the shared timing rule (§5.2). Generating routes must not change any existing flight field. | E1 | Must |
| FR-13 **[A1]** | When exemptions are on, mark affected flights as exempt (airborne at the announcement, or last departure point beyond the exemption distance) or held. Exempt flights are placed first, identically in both RBS methods; held flights are rationed by standard and weighted RBS as before. An exempt flight that cannot land within the maximum airborne delay is reported as diverted. | E3 | Must |
| FR-14 **[A1]** | Report for each RBS schedule: exempt count, diverted count, ground-delay minutes, airborne-delay minutes and flight delay per distance band. Verify the airborne-delay limit. | E4 | Must |
| FR-S1 | Evaluate the 5 runway-disruption scenarios, from low to extreme (Gate0, Operational Feasibility). All 5 hit one runway, starting at the scenario's busiest hour: (1) 75% of declared rate for 1 h, (2) 50% for 1 h, (3) 25% for 1 h, (4) closed for 1 h, (5) closed for 3 h. ASSUMPTION on the levels. Delivered as an evaluation script plus saved results, not a UI feature. | E4 / test | Should |
| FR-C1 | Show the complexity analysis of E3's algorithms in the documentation (DAA course). | E3 | Should |

### 5.1 Precise definitions (needed so every engine and the verifier agree)

**Time.** All times are **integer minutes from midnight**, e.g. 06:00 = 360. This avoids timezone and date bugs. Times are formatted as HH:MM only in the UI.

**Slots (DECISION for Q3, "choose accordingly"):**
- The `declared_rate` is in **arrivals per hour**, per runway.
- The day is split into time bins of `bin_minutes` (stored on SCENARIO; default 15).
- A **slot** is a (runway, bin) pair with capacity `cap = floor(rate × bin_minutes / 60)`. For example, rate 30 with 15-minute bins gives cap 7.
- A flight may use bin *t* only if `bin_end(t) > scheduled_arrival`, i.e. no slot before the scheduled arrival.
- The flight's delay is `max(0, bin_start(t) − scheduled_arrival)`. **DECISION:** delay is always measured from the **scheduled arrival**, in E2, E3, the verifier and every metric. It is never measured from the baseline slot.
- The maximum-delay rule: `delay ≤ max_delay`. The same `max_delay` value is used for the baseline and for both RBS methods in a run.
- Bins continue past `day_end`, up to the latest scheduled arrival + `max_delay`, so late-evening flights can still be placed.

**Baseline (E2).** Uses only the declared rates. It never sees closures or events (DECISION for Q9). Declared rates are always > 0, enforced by a DB CHECK.

**Capacity-drop event:**
- The event applies to every bin on its runway that **overlaps** `[start, end)`.
- In those bins, the capacity becomes `floor(reduced_rate × bin_minutes / 60)`. A reduced rate of 0 means the runway is closed.
- ASSUMPTION: a bin that only partly overlaps is reduced in full (the conservative choice).
- A scenario may have several events. Each run uses exactly one event, or none for a baseline-only run.

**Affected flights.** Baseline flights placed on the event runway in a reduced bin.

**Rationing rules (DECISION for Q4):**
- Unaffected flights **keep** their baseline slots.
- Affected flights may move to **any runway** and to **later bins**, as long as they stay within the maximum delay counted from their scheduled arrival.
- Available slots are each (runway, bin)'s reduced capacity minus the unaffected flights already in it, from the first event bin onwards.

**Unassigned flights (DECISION for Q7, "choose accordingly"):**
- ASSUMPTION: unassigned flights are **left out** of the delay sums.
- They are reported separately as `unassigned_count` and `unassigned_passengers`, and listed by name.
- Only RBS schedules may contain unassigned flights. The baseline may not.

**Comparing the methods when some flights can't be placed (DECISION):**
- The unassigned flight counts and passenger totals of the two methods are always shown side by side.
- The check "weighted passenger delay ≤ standard passenger delay" (FR-06 acceptance) applies only when **neither** method leaves a flight unassigned.
- Why: weighted RBS leaves the fewest passengers without a slot. When it places more flights than standard RBS, its delay total includes those extra flights, so the two totals no longer compare like for like.

**Metrics (per schedule).** For each assigned flight f, d_f = slot delay in minutes and p_f = passengers.
| Metric | Formula |
|---|---|
| Total flight delay | Σ d_f |
| Total passenger delay | Σ p_f · d_f |
| Delay per airline | Σ d_f over that airline's flights |
| Max single-flight delay | max d_f |
| Runway utilization | assigned flights ÷ total slot capacity across the operating day (reduced capacity used for RBS schedules) × 100%. **ASSUMPTION** on the denominator. |
| Runtime | Wall-clock milliseconds of that method's computation. |
| Airline share shift (weighted RBS only) | max over airlines a of \|share_W(a) − share_S(a)\| × 100, in percentage points. share(a) = airline a's flight-delay minutes ÷ total flight-delay minutes, counted over the **affected, assigned flights only** (DECISION: flight-minutes; affected flights only). If either method's total is 0, the shift is 0: with no delay to share, nothing can shift. (Refined during build: the earlier "every share is 0" rule reported a large shift when the weighted method removed all delay.) |

**Verifier rule codes** (E4 names these in violation reports):

| Code | Rule |
|---|---|
| `ONE_SLOT` | Exactly one entry per flight. A baseline flight may not be unassigned. |
| `BEFORE_SCHEDULED` | The flight is placed before its scheduled arrival. |
| `CAPACITY` | A runway-bin holds more flights than its capacity. |
| `CLOSED_RUNWAY` | A flight is in a bin whose capacity is 0. |
| `MAX_DELAY` | The flight's delay is over the maximum delay. |
| `UNKNOWN_REF` | The flight or runway is not in the scenario. |

**Other agreed behaviours:**
- **Same seed and parameters entered again (UC-02 boundary):** a new scenario record is created. Its dataset hash matches the earlier one, and the UI shows "identical to scenario #X".
- **Token expiry:** 60 minutes. ASSUMPTION.
- **Runway utilization differences:** both RBS methods place the affected flights into the same set of free slots. So utilization differs between them only when they leave different numbers of flights unassigned. This is expected, not a bug.

### 5.2 Routes and exemptions [A1]

**Airports.** A fixed list of about 20 airports with public coordinates. Default hub: BLR. India: MAA, HYD, COK, TRV, IXE, HBX, GOI, BOM, PNQ, AMD, NAG, BBI, DEL, JAI, LKO, CCU, GAU. Long-haul: DXB, DOH, SIN.

**Distance.** Great-circle (haversine) distance between coordinates, rounded to whole km. Computed only in `common/geo.py`.

**Timing.**
- Leg time = `round(distance_km / 800 × 60) + 20` minutes (800 km/h cruise, plus 20 min for taxi, climb and descent).
- Ground time at a stop = 40 min.
- Times are integer minutes from midnight of the operating day. A negative value means the previous day.

**Route generation.**
- A second random-number generator derived from the seed is used, so today's flight data is unchanged.
- Number of stops: 0 / 1 / 2 with probability 70% / 25% / 5%.
- The origin is picked uniformly from the airports other than the hub.
- Each stop must be strictly closer to the hub than the point before it, and is never the hub. Flying via the stop may make the rest of the trip at most 30% longer than flying direct (no zig-zag detours). If no such airport exists, the flight has fewer stops.
- Leg times are worked backwards from the scheduled arrival.

**Route integrity rules.**
- Leg numbers run 1…n.
- Each leg starts where the previous one ended, and the last leg ends at the hub.
- No airport appears twice, and every distance is above 0.
- The last leg's arrival equals the flight's scheduled arrival.
- Each leg departs 40 min after the previous leg arrives.

**Passengers.** The people on board the final leg, worked out as today.

**Exemptions.**
- Announcement time = `event.start_time − announce_lead`. Default lead: 60 min.
- **Airborne:** the final leg's departure ≤ announcement time.
- **Exempt:** an affected flight that is airborne, or whose final-leg distance is more than `exemption_radius_km` (default 1,000).
- **Held:** an affected flight that is not exempt.

**Placement with exemptions on.**
1. Exempt flights, in (scheduled arrival, flight number) order, take the earliest free eligible slot, as in standard RBS. Both methods place them identically.
2. If an exempt flight has no slot with delay ≤ `max_airborne_delay` (default 60; when exemptions are on it must be ≤ `max_delay`), it is **diverted**: unassigned, and counted separately from unassigned held flights.
3. Held flights are rationed in the slots that remain, by standard RBS (arrival order) and weighted RBS (Hungarian, then the share rule if needed).

**Results.**
- **Ground delay** = total delay of held, assigned flights. **Airborne delay** = total delay of exempt, assigned flights. Together they cover the affected flights only; unaffected flights keep their baseline delay, which is neither.
- **Unassigned vs diverted:** `unassigned_count` and `unassigned_passengers` cover held flights only; diverted flights are counted in `diverted_count`.
- **Share shift:** the definition doesn't change (affected, assigned flights). Exempt flights are placed identically by both methods, so they enter the share rule as fixed amounts.
- **Distance bands**, by the final leg's distance: < 500 km, 500–1,000 km, > 1,000 km.
- Diverted flights are left out of the delay sums, as unassigned flights are.

**Exemptions off** (the API default): results must match the system without this amendment exactly.

**One rule, two users:** the exemption rule lives in `common/exemptions.py`. E3 uses it to place flights. The verifier uses it to work out the affected and exempt flights itself, from the scenario, baseline and settings, and checks `AIRBORNE_LIMIT` on that set, not on E3's list.

**New verifier rule code:**

| Code | Rule |
|---|---|
| `AIRBORNE_LIMIT` | An exempt flight's delay is over `max_airborne_delay`. |

## 6. Non-Functional Requirements

| ID | Category | Target | MoSCoW |
|---|---|---|---|
| NFR-01 | Performance | "Run All" on 200 flights, 2 runways and 1 event takes **≤ 60 s** in all 5 timed runs. The E2 solver limit is 30 s and the share-constrained solver limit is 20 s. The dashboard shows each method's runtime. **[A1]** This also applies with exemptions on. | Must |
| NFR-02 | Reproducibility | The same seed and parameters give 100% identical data, schedules and metrics (runtime excluded). A re-run is compared with the stored run. **[A1]** "Data" includes airports, routes and legs, and the dataset hash covers them. | Must |
| NFR-03 | Correctness | The verifier reports 0 violations on all 3 schedules for 10 generated scenarios, and flags 100% of violations injected into 5 test schedules. | Must |
| NFR-04 | Security | Every protected endpoint returns HTTP 401 for a missing, wrong or expired token. The DB stores only password hashes. | Must |
| NFR-05 | Environment | ASSUMPTION: runs locally on one Windows laptop with a single start script. No cloud. | Should |

## 7. Tech Stack (with reasons)

| Layer | Choice | Reason |
|---|---|---|
| Language (engines) | **Python 3.12** | Good optimization libraries, and the team can learn it quickly. ASSUMPTION: the user said only "add React" for the frontend. |
| Python tooling | **uv**, with `.python-version` and a committed `uv.lock` | uv downloads the exact Python version and the locked packages itself, so every laptop gets the same setup. `uv run …` needs no venv activation, so PowerShell's script policy and the space in the folder path don't matter. |
| Engine servers | **FastAPI + Uvicorn**, one process per engine (DECISION: separate engine servers) | Small, typed (Pydantic), and generates OpenAPI docs automatically, which helps the Gate reports. |
| Data contracts | **Pydantic** models in a shared `common/` package | All 4 services use the same request and response shapes, so there is no drift between engines. |
| E2 integer program | **SCIP**, bundled with Google OR-Tools (`pywraplp`) (DECISION) | A true integer-programming solver using branch-and-bound with LP relaxations, which matches the Gate1 wording. It reports OPTIMAL, INFEASIBLE or a stop at its limit, and is deterministic for the same input. |
| E3 Hungarian | **`scipy.optimize.linear_sum_assignment`** (DECISION: libraries are allowed) | An exact, well-tested assignment solver that handles rectangular matrices. It implements a modern variant of the Hungarian method (Jonker-Volgenant, O(n³)); the E3 complexity write-up says so. |
| E3 share constraint | **SCIP via OR-Tools** (branch-and-bound) (DECISION) | The same solver as E2, and it matches Gate1's "exact optimal search (branch and bound)". The constraint is linear once it is written in integer form (see §9). |
| Database | **SQLite** (WAL mode) through the Python `sqlite3` module and a hand-written `schema.sql` | No server to install on Windows. Raw SQL with PK, FK and CHECK constraints shows the DBMS course content directly. E1 and E4 share one DB file (Sprint 1's "shared relational repository"). |
| Auth | **PyJWT** (HS256 access token with a role claim) + **bcrypt** | Simple and standard. bcrypt is used directly; passlib has known problems with newer bcrypt versions. |
| Engine-to-engine auth | `X-Service-Key` header from `.env`. The engine servers listen only on `127.0.0.1`. | Meets "secured HTTP APIs" without adding OAuth. |
| HTTP client (E4 → engines) | **httpx** with explicit timeouts | Timeouts are required so the 30 s / 20 s limits can be enforced. |
| Frontend | **React + Vite**, `react-router`, **Recharts** for charts (DECISION: React) | Vite is the simplest React setup. Recharts handles the per-airline bar charts. |
| Frontend ↔ E4 | Vite dev proxy: `/api` → `127.0.0.1:8000` | The browser only ever talks to one origin, so no CORS setup is needed. |
| Frontend types | **openapi-typescript**, generated from E4's OpenAPI | React's request and response types come from the backend, so the frontend can't drift from the API. |
| Tests | **pytest** (+ FastAPI `TestClient`) | One framework for unit, API and acceptance tests. |
| Versions | `uv.lock` + `package-lock.json` committed; `npm ci` only; `engines` + `engine-strict=true` in `.npmrc` | A wrong Node version or an unpinned package fails at install, not later at runtime. |

## 8. Architecture

```
                 React dashboard (Vite, :5173)
                            │  HTTPS-style JSON + Bearer JWT
                            ▼
   ┌───────────────── E4 Orchestration & Evaluation (:8000) ─────────────────┐
   │ Layered: API → Security (JWT, roles) → Run orchestration → Verifier      │
   │          → Metrics → Persistence (runs, users)                           │
   └───────┬──────────────────────┬──────────────────────────┬────────────────┘
           │ X-Service-Key        │ X-Service-Key            │ X-Service-Key
           ▼                      ▼                          ▼
   E1 Scenario (:8001)    E2 IP Model (:8002)        E3 Rationing (:8003)
   Transaction-processing Stateless solver           Pipe-and-filter, stateless
   generate/validate/store POST /solve               POST /ration
           │
           ▼
   SQLite file  data/app.db   (E1 writes scenario tables; E4 writes run/user tables)
```

**Run All sequence (UC-04):**
1. E4 calls `GET E1 /scenarios/{id}` and receives the full scenario.
2. E4 calls `POST E2 /solve` with the scenario and settings. If the result is infeasible or a timeout, the run is marked FAILED and stops.
3. If no event was chosen, the run stops here with status BASELINE_ONLY and the message "RBS needs an event".
4. E4 calls `POST E3 /ration` with the scenario, baseline, event and settings, and gets back the standard and weighted schedules.
5. E4 verifies all 3 schedules, computes the metrics, stores everything in one transaction, and returns the run to the UI.

**Key design choices:**
- **E2 and E3 are stateless.** They get everything in the request and return results. They never touch the DB, which makes them easy to unit-test. This matches the interfaces `solve(scenario, parameters)` and `ration(baseline, event, parameters)`.
- **Only E4 is public.** React talks only to E4, through the Vite proxy.
- **Default-deny API.** All `/api` routes are behind authentication except login. Write routes sit in a separate "coordinator" router that carries the role check once for the whole group, so a new route can't be left unprotected by accident.
- **Strict contracts.** Every request and response between services is a shared Pydantic model with `extra="forbid"`. All lists are sorted by id when a model is built. E4 checks every engine response against its model before using it.
- **Run All is synchronous.** It takes at most about 60 s, and the UI shows a spinner. No job queue is needed.

**Repository layout (proposed):**
```
services/common/        shared Pydantic models, time/slot utils, service-key check, DB helper
services/e1_scenario/   generator, validation, SQL access
services/e2_model/      integer program (SCIP via OR-Tools)
services/e3_rationing/  standard RBS, Hungarian, share-constrained SCIP
services/e4_orchestrator/ auth, run API, verifier, metrics, persistence
db/schema.sql
frontend/               React app
tests/                  pytest, one folder per engine + acceptance/
scripts/                start_all.py, init_env.py, seed_users.py, evaluate.py
.python-version, pyproject.toml, uv.lock
.env.example            (real .env is created by init_env.py, never committed)
```

## 9. Algorithms (summary)

**E1 generator** (all ASSUMPTION values can be changed in a config):
- One `random.Random(seed)` instance, created once and used in a fixed order.
- Arrival times follow a two-peak daily profile (morning and evening banks) over 06:00–22:00.
- Seats come from three aircraft classes: regional 50–90 (30%), narrow-body 150–190 (55%), wide-body 250–350 (15%).
- Airline codes are fictional (`XA`, `XB`, …).
- Declared rates are chosen from {24, 30, 36} per hour.
- A flight is historic with probability `historic_share`, default 0.6.
- Passengers = round(seats × load factor).
- A SHA-256 hash of the canonical dataset is stored (NFR-02, "hash comparison").

**E2 model.** One binary variable x[f,r,t] for each eligible (flight, runway, bin), meaning the bin is not before the flight's arrival and is within the maximum delay.
- Σ x[f,·,·] = 1 for each flight.
- Σ_f x[f,r,t] ≤ cap(r,t) for each runway-bin.
- Objective: minimize Σ w_f · delay(f,t) · x[f,r,t], where w_f = historic_weight (ASSUMPTION: default 3) if the flight is historic, otherwise 1.
- Solver settings: SCIP with a **node limit**, which is a stop based on solver work, not clock time. It is calibrated so the demo scenario stays well under 30 s, and a clock limit of 30 s acts as a hard backstop. For the same input, SCIP explores the same nodes, so it always stops at the same point and gives the same answer. A stop at either limit is treated as a timeout (UC-04). The relative MIP gap is set to 0, so OPTIMAL means a proven optimum.
- **Tie-break (DECISION).** The objective has many equal optima: a flight costs the same on every runway in a bin, and two equal-weight delayed flights cost the same in either order. E3 depends on which one is chosen, because a flight is affected by an event only if its baseline runway is the event runway. So the solver's optimum is rewritten into one canonical form, in O(F log F):
  1. **Arrival order within each weight class.** The bins used by flights of equal weight are handed back in (scheduled_arrival, flight_number) order. This never increases the total delay and keeps every flight eligible, because delay is convex and each flight's eligible window moves forward with its arrival.
  2. **Runways within each bin.** Flights, in the same order, go to the runway with the most capacity left in that bin, lowest runway id on a tie. This spreads the load across runways.
  - The rewritten schedule is checked: every flight eligible, every runway-bin within capacity, and the objective equal to the solver's. If any check fails, the solver's own optimum is used.
  - Not covered: two optima that place different bins in each weight class (for example, a historic flight delayed 10 minutes vs a normal flight delayed 30). These are rare; SCIP's deterministic search still makes them reproducible.
- Size check: 200 flights × 2 runways × about 9 bins (120-minute max delay ÷ 15-minute bins) ≈ 3,600 binary variables. This is small.

**E3 rationing:**
1. **Standard RBS.** Sort the affected flights by (scheduled_arrival, flight_number) so ties are broken deterministically. Give each flight the earliest available eligible slot, choosing the earliest bin first and then the lowest runway id. If none exists, the flight is unassigned. Complexity is O(F log F + F·S).
2. **Weighted RBS (Hungarian).**
   - Build a cost matrix with one row per affected flight and one column per unit slot, plus one dummy "unassigned" column per flight.
   - cost = p_f · delay. An ineligible slot gets a forbidden cost. A dummy column costs BIG · p_f, with BIG = 10 × max_delay.
   - Solve with `linear_sum_assignment`. Complexity is O(n³).
3. **Share check.** If the Hungarian result's share shift is ≤ the tolerance, use it.
4. **Share-constrained model** (only when step 3 fails). The same assignment, aggregated to one variable per (flight, runway-bin) to remove slot symmetry, is solved in SCIP (branch-and-bound) with this extra rule for each airline a:
   `(s_a − m)·D_tot ≤ D_a ≤ (s_a + m)·D_tot`, where s_a = S_a / S_tot and m = tol/100 minus a 0.001 pp safety margin
   - D_a and D_tot are the weighted method's delay minutes for airline a and in total. S_a and S_tot are the standard-RBS values, which are fixed numbers by this point.
   - All four are counted over the **affected, assigned flights only** (DECISION).
   - This is the share rule multiplied out by D_tot, so it is linear. (Changed during build from an all-integer form whose ~10⁹ coefficients made SCIP hit its time limit; the margin keeps the exact metric within the tolerance.)
   - The standard RBS solution always satisfies this rule (its shift is 0), so it is given to SCIP as a starting hint. The model is therefore never infeasible.
   - Limit: a node limit, plus a 20 s clock backstop. At either limit, return the best result found, or the standard RBS result, and set a flag on the result.

**ASSUMPTION:** the maximum delay default is 120 min and the fairness tolerance default is 5 pp (from Gate1 FR-07).

**[A1] Additions.**
- **E1 route generator** (§5.2): O(N · A) for N flights and A airports.
- **E3 exempt-first placement:** O(X log X + X · S) for X exempt flights. Weighted RBS then runs on the held flights only, so the Hungarian step gets smaller. Overall complexity is unchanged; the FR-C1 write-up gets a new section.
- **E3 share-constrained step:** exempt flights' delay is added as fixed amounts in each airline's total D_a and in D_tot.

## 10. Data Model (SQLite, from Sprint 1 ER, normalized)

| Table | Columns (PK **bold**, FK *italic*) | Key constraints |
|---|---|---|
| scenario | **scenario_id**, seed, n_flights, n_airlines, n_runways, load_factor, historic_share, bin_minutes, day_start, day_end, dataset_hash, created_at | counts > 0; 0 < load_factor ≤ 1; 0 ≤ historic_share ≤ 1; 60 % bin_minutes = 0; day_end > day_start |
| airline | **airline_id**, *scenario_id*, airline_code, airline_name | UNIQUE(scenario_id, airline_code); ON DELETE CASCADE |
| runway | **runway_id**, *scenario_id*, runway_name, declared_rate | declared_rate > 0; UNIQUE(scenario_id, runway_name); CASCADE |
| flight | **flight_id**, *scenario_id*, *airline_id*, flight_number, scheduled_arrival, seats, passengers, historic | arrival within the day; seats > 0; 0 ≤ passengers ≤ seats; historic IN (0,1); UNIQUE(scenario_id, flight_number); airline must be in the same scenario (composite FK) |
| capacity_event | **event_id**, *scenario_id*, *runway_id*, start_time, end_time, reduced_rate, reason | end > start; reduced_rate ≥ 0; inside the operating day. The rule "rate ≤ declared rate" is checked in E1 code. duration_min is computed, not stored. |
| user_account | **username**, password_hash, role | role IN ('COORDINATOR','AIRLINE_SCHEDULER') |
| run | **run_id**, *username*, *scenario_id*, *event_id* (nullable), *rerun_of* (nullable), seed, max_delay, fairness_tolerance, historic_weight, status, failure_reason, reproducible (nullable), created_at | status IN ('COMPLETED','FAILED','BASELINE_ONLY'); CASCADE when the scenario is deleted |
| schedule | **schedule_id**, *run_id*, method, is_valid, solver_status, flags | method IN ('BASELINE','STANDARD_RBS','WEIGHTED_RBS'); UNIQUE(run_id, method) |
| schedule_entry | **(schedule_id, flight_id)**, *runway_id* (NULL = unassigned), slot_start, delay | |
| violation | **violation_id**, *schedule_id*, rule_code, flight_id, runway_id, detail | |
| metrics | ***schedule_id*** (PK), total_flight_delay, total_passenger_delay, max_flight_delay, runway_utilization, runtime_ms, airline_share_shift (NULL unless weighted), unassigned_count, unassigned_passengers | |
| metrics_airline_delay | **(schedule_id, airline_id)**, flight_delay | Holds the multivalued "delay per airline" in its own table (1NF). |
| airport **[A1]** | **airport_id**, code, name, lat_e6, lon_e6 | code UNIQUE. Coordinates stored as integer micro-degrees (deterministic). Reference rows loaded by `init_db` from `common/geo.py` (single source of truth). |
| scenario **[A1] change** | + *hub_airport_id* | FK to airport |
| flight_leg **[A1]** | **(flight_id, leg_no)**, *from_airport_id*, *to_airport_id*, distance_km, dep_time, arr_time | leg_no ≥ 1; distance_km > 0; arr_time > dep_time; from ≠ to; ON DELETE CASCADE with the flight |
| run **[A1] change** | + exemptions_on, announce_lead, exemption_radius_km, max_airborne_delay, exempt_flight_ids, diverted_flight_ids (JSON lists, as affected_flight_ids) | exemptions_on IN (0,1); exemptions_on = 0 OR max_airborne_delay ≤ max_delay |
| metrics **[A1] change** | + exempt_count, diverted_count, ground_delay, airborne_delay | |
| metrics_band_delay **[A1]** | **(schedule_id, band)**, flight_delay | band IN ('<500','500-1000','>1000') |

**[A1]** Rule checks that span several rows (legs chaining correctly, the route ending at the hub) run in E1 code, as "rate ≤ declared rate" does today.

Changes from Sprint 1 that need team sign-off:
- `bin_minutes` lives only on SCENARIO (resolves the duplication found in review, B6).
- Added a `violation` table and a `metrics_airline_delay` table.
- Added `rerun_of` and `reproducible` to RUN for UC-06.
- Added `dataset_hash` to SCENARIO.
- Added `unassigned_*` columns to METRICS.

**ASSUMPTION:** users are created with `scripts/seed_users.py`. There is no sign-up use case.

## 11. API List

### Public — E4 (`:8000`, Bearer JWT)
| Method & Path | Role | Purpose | UC |
|---|---|---|---|
| POST `/api/auth/login` | public | Returns a JWT with the user's role; 401 on bad credentials | UC-01 |
| GET `/api/auth/me` | any | Current user and role | UC-01 |
| GET `/api/scenarios` | any | List scenarios | UC-02 |
| POST `/api/scenarios` | Coordinator | Generate and store a scenario (proxied to E1) | UC-02 |
| GET `/api/scenarios/{id}` | any | Scenario detail, including its events | UC-03 |
| DELETE `/api/scenarios/{id}?confirm=true` | Coordinator | Delete a scenario with its events and runs. Without `confirm`, returns 409 with the number of runs that would be lost. | UC-07 |
| POST `/api/scenarios/{id}/events` | Coordinator | Add a capacity-drop event | UC-03 |
| POST `/api/runs` | Coordinator | Run All `{scenario_id, event_id?, max_delay, fairness_tolerance, historic_weight}` | UC-04 |
| GET `/api/runs` | any | Run history | UC-06 |
| GET `/api/runs/{id}` | any | Dashboard data: 3 schedules, metrics, violations, per-airline delay | UC-05 |
| POST `/api/runs/{id}/rerun` | Coordinator | Re-run with the stored inputs and set `reproducible` | UC-06 |

Error codes: 401 for a missing, invalid or expired token; 403 for the wrong role; 404 "Run not found" or "Scenario not found"; 422 for validation errors, naming the field.

### Internal (`127.0.0.1`, header `X-Service-Key`)
| Service | Endpoint | Purpose |
|---|---|---|
| E1 :8001 | POST `/scenarios`, GET `/scenarios`, GET `/scenarios/{id}`, DELETE `/scenarios/{id}`, POST `/scenarios/{id}/events`, GET `/health` | Generate, validate, store and read scenarios |
| E2 :8002 | POST `/solve`, GET `/health` | Baseline schedule plus status OPTIMAL / INFEASIBLE / TIMEOUT |
| E3 :8003 | POST `/ration`, GET `/health` | Standard and weighted schedules, unassigned lists, airline shares, flags |

**[A1] API changes.**
- **POST `/api/scenarios`:** adds `hub` (default "BLR").
- **GET `/api/scenarios/{id}`:** also returns `airports` and each flight's `legs`.
- **POST `/api/runs`:** adds `exemptions` (default false), `announce_lead` (default 60), `exemption_radius_km` (default 1000) and `max_airborne_delay` (default 60).
- **GET `/api/runs/{id}`:** also returns the four settings, `exempt_flight_ids` and `diverted_flight_ids`; each schedule's metrics add the new counts and `delay_per_band`. A re-run keeps the original's settings.
- **New GET `/api/airports`** (any role): the reference list, for the hub picker.
- The internal `RationRequest` gets the same four settings.

## 12. Milestones

No dates are given in the source files. **ASSUMPTION:** relative weeks counted from approval. Real dates will be filled in once the team shares the gate calendar.

| Milestone | Content | Target |
|---|---|---|
| M0 Setup | Repo layout, uv + npm lockfiles, 4 `/health` endpoints, `start_all.py`, `init_env.py`, schema.sql | Week 1 |
| M1 MVP slice | E1 generate and store → E2 baseline → E3 standard RBS → E4 verifier and basic metrics → one React page. No auth yet. | Week 2–3 |
| M2 Core method | Weighted RBS (Hungarian), share constraint, all 7 metrics, dashboard charts and schedule table | Week 4–5 |
| M3 Security & history | JWT, roles, bcrypt, run history, re-run and reproducibility check, delete with confirm, event validation UI | Week 6 |
| M4 Evidence | All acceptance tests, NFR timing, injected-violation tests, brute-force checks, 5-scenario evaluation, documentation | Week 7–8 |
| M5 Routes & exemptions **[A1]** | P1 data and generator (Ayaan), P2 E3 exemptions (Pranav), P3 verifier, metrics and API (Sumit): Must. P4 UI and P5 evaluation sweep: Should. | After A1 sign-off |

## 13. Risks and Mitigations

| ID | Risk | Mitigation |
|---|---|---|
| R1 | Solver too slow on large scenarios | Time bins, eligibility windows (max delay) and solver time limits. Report runtime honestly. |
| R2 | Scenario parameters give trivial results (no real delay) | Two-peak arrival profile, and events placed at peak hours. Check several seeds before choosing demo scenarios. |
| R3 | Synthetic data is unrealistic | Aircraft-class seat mix and a peak profile, documented as assumptions. |
| R4 | Weighted RBS shifts delay onto one airline | FR-07 share constraint. The standard RBS solution is always a valid fallback. |
| R5 | Scope creep | This PRD's Non-Goals list. Any new feature needs an FR id first. |
| R6 | Separation rules break the assignment model | Out of scope. Runways are treated as independent. |
| R7 **[A1]** | Scope creep toward network scheduling | The reworded non-goal: stops have no capacity, slots or disruptions. |
| R8 **[A1]** | Database layout change | `init_db` upgrades an older database in place (adds the new column and tables), so old scenarios keep working without route data, and old runs read as "exemptions off" (their ground delay is filled in from the stored schedules). Dataset hashes now cover routes, so a new scenario never matches an old one in the "identical to scenario #X" check. Acceptable, because all data is synthetic. |

## 14. Testing Plan

| Test ID | What | How |
|---|---|---|
| TC-FR-01 | Counts correct; passengers = round(seats × LF); same seed gives the same hash | pytest unit tests, 5 seeds |
| TC-FR-02 | Valid records stored; invalid or duplicate rejected with 0 rows written; event rules (end > start, rate ≤ declared, 0 allowed) | DB and API tests |
| TC-FR-03 | 0 verifier violations on baselines for 10 seeds | Verifier |
| TC-FR-04 | Objective equals the brute-force optimum on 3 instances of 6 flights; historic flight displaced less in a built conflict; infeasible case reported; tie-break gives arrival order within a weight class and spreads each bin across runways, with the objective unchanged | pytest + brute-force helper |
| TC-FR-05 | Arrival order kept in 5/5 cases; 10 affected flights with 6 usable slots gives 4 unassigned | Hand-made cases |
| TC-FR-06 | Weighted passenger delay ≤ standard on 10 scenarios with no unassigned flights; heavier flight wins the contested slot; on overload cases, weighted leaves ≤ unassigned passengers than standard | Comparison test |
| TC-FR-07 | Share shift ≤ tolerance on 10 scenarios and on a two-airline example | pytest |
| TC-FR-08 | Login gives a token; bad login gives 401; Scheduler gets 403 on generate, event, run and delete | API tests |
| TC-FR-09 | 5 injected violations, each detected with the correct rule code; metrics equal hand calculation on a small scenario | pytest |
| TC-FR-10 | Run stored; dashboard JSON equals DB values; re-run comparison | API + DB tests |
| TC-NFR-01 | 200 flights / 2 runways / 1 event: Run All ≤ 60 s in 5 of 5 runs | Timed script |
| TC-NFR-02 | 5 seeds, re-run, identical apart from runtime | Script |
| TC-NFR-03 | Same as TC-FR-03 and TC-FR-09 | — |
| TC-NFR-04 | Every protected endpoint × {missing, wrong, expired} token gives 401; DB contains only bcrypt hashes | API test + SQL inspection |
| TC-FR-11 **[A1]** | Routes pass every integrity rule for 5 seeds. Invalid legs are rejected with 0 rows written. Distances match hand-calculated haversine values for 3 airport pairs (±1 km). | pytest + DB tests |
| TC-FR-12 **[A1]** | The final leg's arrival equals the scheduled arrival. Leg times follow the timing rule. Existing flight fields are identical to before for the same seed. | pytest |
| TC-FR-13 **[A1]** | Hand-made cases: airborne flight inside the exemption distance → exempt; flight beyond it → exempt; nearby flight not yet departed → held; no exempt flights; all flights exempt; exempt flight that can't fit → diverted; exempt flights placed identically by both methods. Exemptions off gives the same results as today on 10 seeds. | Hand-made cases + regression |
| TC-FR-14 **[A1]** | Ground + airborne delay = total delay of the affected flights. The bands add up to the total flight delay. Diverted flights are counted apart from unassigned ones. An injected `AIRBORNE_LIMIT` violation is detected. The verifier's own exempt set equals E3's. | pytest |

The frontend is tested manually against UC-01 to UC-07 with a checklist. **ASSUMPTION:** no automated UI tests, because no source file requires them.

## 15. Acceptance Criteria per Feature

| Feature | Done when |
|---|---|
| Scenario generation (FR-01) | Requested counts, valid details and rates are stored; the same seed gives an identical dataset hash. |
| Storage & events (FR-02) | Valid scenarios and events are stored; invalid or duplicate ones are rejected without saving; rate 0 is accepted as a closure. |
| Baseline (FR-03, FR-04) | Every flight has one valid slot; the objective equals the brute-force optimum; the historic flight is displaced less; infeasible cases are reported. |
| Standard RBS (FR-05) | Arrival order is followed; shortfall equals the unassigned count. |
| Weighted RBS (FR-06, FR-07) | Passenger delay ≤ standard on 10 scenarios with no unassigned flights; share shift (affected flights) ≤ tolerance (default 5 pp). |
| Auth (FR-08, NFR-04) | Valid login returns a token; bad tokens get 401; wrong role gets 403; only hashes are stored. |
| Verification & metrics (FR-09, NFR-03) | 100% of injected violations are flagged; 0 false alarms; metrics match hand calculation. |
| Runs & dashboard (FR-10, NFR-02) | Runs are saved; dashboard values match the DB; a re-run is identical (runtime excluded). |
| Performance (NFR-01) | Demo Run All takes ≤ 60 s in 5 of 5 runs. |
| Routes (FR-11, FR-12) **[A1]** | Valid routes are stored and invalid ones rejected; the same seed gives the same hash; arrival times are unchanged. |
| Exemptions (FR-13, FR-14) **[A1]** | Exempt flights are placed first and identically; diverted flights are reported; the new results match hand calculation; with exemptions off, results equal the system without the amendment. |

---

## 16. Approach — Simplest Path That Meets the Requirements

**Principle:** build one thin vertical slice first, then deepen it. Each engine stays a small FastAPI app because separate servers were chosen. Everything else stays minimal.

| Phase | Scope | Definition of Done |
|---|---|---|
| **P0 Setup** | Repo skeleton, `uv.lock` + `package-lock.json`, `init_env.py`, `schema.sql`, shared `common/` (models, slot math, DB helper), 4 services answering `/health`, `start_all.py` | On a fresh clone, `uv sync`, `npm ci`, `uv run python scripts/init_env.py` and `uv run python scripts/start_all.py` give 4 healthy services plus the React page. |
| **P1 MVP** | E1 generate and store; E2 SCIP baseline; E3 standard RBS; E4 Run All + verifier + flight/passenger delay metrics; React: generate → run → table | One scenario runs end to end from the UI. The verifier shows 0 violations. Tests TC-FR-01, 03, 05 pass. |
| **P2 Core** | Weighted RBS (Hungarian) + share constraint; all 7 metrics; side-by-side dashboard with per-airline chart; capacity-event form | TC-FR-04, 06, 07, 09 pass. The dashboard matches the DB. |
| **P3 Security & history** | JWT, roles, bcrypt, seeded users; run history, re-run with reproducibility check; delete with confirm; error states ("No results", violations shown in red) | TC-FR-02, 08, 10 and TC-NFR-02, 04 pass. |
| **P4 Evidence** | NFR-01 timing, injected-violation suite, 10-seed suite, 5-scenario evaluation script, complexity write-up, README | Every row of §15 is green, with saved output. |

**Over-engineering to avoid:**
- Docker or Kubernetes, message queues, async job workers. Run All is synchronous and ≤ 60 s.
- An ORM plus a migrations framework. A single `schema.sql` is enough, and raw SQL also shows the DBMS course content.
- Redux or a UI component framework. React state plus a router is enough.
- Writing our own Hungarian or branch-and-bound solver. Libraries are allowed.
- Refresh tokens, OAuth, sign-up or password reset. None of these is required.
- Generic plugin designs for "future" methods. There are exactly 3 methods.
- Note: the separate engine servers are the one deliberate piece of complexity (DECISION). Keep them thin: about one route file plus one logic module each.

## 17. Engineering Rules (built into the design)

The setup and tooling choices above already prevent the usual setup and integration problems. These rules keep it that way while the code is written.

1. **Setup:** use `uv sync`, `npm ci` and `uv run …` only. Never use `pip install` or `npm install <pkg>` without updating the lockfile.
2. **Database access:** there is one way to open the DB, `common/db.connect()`. It turns on foreign keys, WAL mode and a busy timeout. Every service checks at startup that foreign keys are on and refuses to start if they aren't. No other code may call `sqlite3.connect`.
3. **One source of truth:**
   - The data shapes live only in `common/models.py`.
   - The slot math (`cap()`, `eligible()`, `delay()`) lives only in `common/slots.py`.
   - Times are integer minutes everywhere.
4. **Determinism:**
   - One RNG per scenario, used in a fixed order.
   - Models sort their lists by id.
   - Ties are broken by `flight_number`.
   - Integer math only. Runway utilization is rounded to 4 decimals.
   - SCIP stops on node limits; clock limits are only a backstop, and hitting one is flagged.
5. **Timeouts:** E4 calls the engines with fixed timeouts (E2 35 s, E3 25 s). When one runs out, the run is marked FAILED and the reason is stored.
6. **Validation in two layers:** Pydantic checks the input at the API (422 naming the field), and DB CHECK constraints are the backstop. Engines refuse empty or invalid scenarios.
7. **Secrets:** `init_env.py` generates random secrets into `.env`, which is git-ignored. Services refuse to start without them. There are no secrets or default passwords in the code.
8. **Edge cases are specified, not guessed.** These cases have defined behaviour in §5.1:
   - 0 flights affected
   - total delay of 0
   - a reduced rate of 0
   - all flights unassigned
   - a scenario with one airline
   - tied arrival times

   Each one gets its own pytest case.

---

## 18. Open Items (please confirm)
1. **Owners (B1):** this PRD uses the Gate1 mapping (E1 Ayaan, E2 Abhay, E3 Pranav, E4 Sumit). ASSUMPTION.
2. **Gate calendar and rubric:** needed to turn M0–M4 into real dates.
3. **Schema changes from Sprint 1** (§10): new tables and columns need team sign-off.
4. Default values marked ASSUMPTION in §5.1 and §9:
   - bin 15 min
   - max delay 120 min
   - historic weight 3
   - historic share 0.6
   - rates {24, 30, 36}
   - operating day 06:00–22:00
5. **[A1] Amendment sign-off:** amendment A1 needs team sign-off, and possibly approval from Prof. Handur, because it changes a non-goal. Its defaults (hub BLR, exemption distance 1,000 km, announcement lead 60 min, maximum airborne delay 60 min, 800 km/h cruise, 40 min ground time at stops, stop mix 70/25/5%, detour limit 30%) are ASSUMPTIONs.
