# Flight Scheduling and Resource Allocation System

**Department of Computer Science and Engineering**
**Theme 03 – Constraint-based Timetable Scheduling System**
**Team 13**

| Name | Roll no | USN |
| --- | --- | --- |
| Pranav Chinchane | 158 | 01FE24BCS125 |
| Abhay Shinde | 163 | 01FE24BCS130 |
| Sumit Patil | 103 | 01FE24BCS003 |
| Ayaan Mohsin | 157 | 01FE24BCS124 |

Under the guidance of: Prof. Vidya Handur

---

## Sprint 1: Solution Design (Agenda)

1. Sprint plan and backlog
2. Overall system architecture
3. Engine interaction and dependencies
4. Engine-wise architecture (E1–E4)
5. End-to-end sequence diagram
6. Database design
7. Activity diagram
8. Algorithms and data structures
9. Security, errors and testing

---

## Sprint Plan & Backlog

| Task | Engine ID / Owner |
| --- | --- |
| Overall system architecture and engine interaction design | E1–E4 / whole team |
| Scenario data design: generator, validation, integrity rules, ER diagram | E1 / Ayaan Mohsin |
| Integer-program model design: sets, variables, hard-rule constraints, objective | E2 / Abhay Shinde |
| Standard RBS and passenger-weighted RBS design with the airline-share constraint | E3 / Pranav Chinchane |
| Run orchestration, verifier, metrics, API and security design; end-to-end sequence | E4 / Sumit Patil |

---

## Overall System Architecture

*[Figure 1 (image): Web client, run management server, three engine servers and the shared relational repository]*

---

## Engine Interaction & Dependencies

*[Figure 2 (image): Engine interaction and data flow between E1, E2, E3 and E4]*

| From engine | To engine | Data / message exchanged |
| --- | --- | --- |
| E1 | E2 | Scenario data and airport capacity constraints |
| E1 | E3 | Scenario data and capacity-drop event |
| E2 | E3 | Baseline schedule (flight–runway–time assignments) |
| E2 | E4 | Baseline schedule and solver status |
| E3 | E4 | Standard RBS and passenger-weighted RBS schedules |

---

## Engine-wise Architecture

| Engine | Main responsibility | Inputs | Outputs |
| --- | --- | --- | --- |
| E1 | Generate, store and enforce integrity on the synthetic airport scenario | Counts of flights, airlines and runways; seed; load factor; share of historic flights; capacity-drop event (runway, start, end, rate) | Stored scenario (flights, airlines, runways, events); validation errors naming the broken rule |
| E2 | Formalise the scenario as an integer program and solve it for a feasible baseline schedule | Scenario from E1; time-bin size; maximum delay; historic-flight weight | Baseline schedule (flight, runway, slot, displacement); objective value; status (feasible or infeasible) |
| E3 | Reassign runway-time slots after a capacity drop with standard RBS and passenger-weighted RBS | Baseline schedule from E2; capacity-drop event from E1; passengers per flight; maximum delay; fairness tolerance | Standard RBS schedule; weighted RBS schedule; unassigned flights; airline delay shares |
| E4 | Run E2 and E3 through secured HTTP APIs, verify every schedule, compute the metrics and serve the dashboard | Login credentials; run request (scenario, event, parameters); schedules from E2 and E3 | Access token with role; verified schedules; seven metrics; stored run; JSON for the dashboard |

---

## E1: Scenario Engine Architecture

*[Image: E1 architecture diagram]*

**Architecture**
Transaction Processing Architecture: I/O processing, application logic, transaction manager and database.

**Inputs**
Counts of flights, airlines and runways; seed; load factor; share of historic flights; capacity-drop event (runway, start, end, rate).

**Core mechanism**
Seeded random generator calibrated to public schedule patterns; passengers = round(seats × load factor); primary-key, foreign-key, not-null and check constraints in SQL; all-or-nothing transaction.

**Outputs**
Stored scenario (flights, airlines, runways, events); validation errors naming the broken rule.

**Primary KPI**
Same seed gives an identical dataset (100%). 0 invalid records stored.

*Figure 3: E1 transaction-processing architecture*

---

## E2: Constraint Modeling Engine

*[Image: E2 constraint modeling architecture diagram]*

---

## E3: Rationing Engine Architecture

*[Image: E3 architecture diagram]*

**Architecture**
Pipe and Filter Architecture

**Cost**
Passengers × delay; an unassigned flight costs a very large amount × its passengers.

**Flow**
Validate inputs; identify the affected flights and build the reduced slot list; standard RBS (greedy by scheduled arrival); compute airline delay shares; build the cost matrix; passenger-weighted assignment (Hungarian); airline-share constraint enforcement; assemble the results.

**Unassigned flights**
In the rare overload case, flights that do not fit within the maximum delay are listed, not forced into a slot.

**Limit**
The share-constrained solver stops at 20 s and returns the best result found, or the standard RBS result if none, and flags it.

---

## E4: Orchestration Architecture

*[Image: E4 architecture diagram]*

**Architecture**
Layered Architecture

**Inputs**
Login credentials; run request (scenario, event, parameters); schedules from E2 and E3.

**Core mechanism**
Token authentication with role check; independent schedule verifier; formulas for the seven metrics; stored runs that can be re-run with the stored seed.

**Outputs**
Access token with role; verified schedules; seven metrics; stored run; JSON for the dashboard.

**Primary KPI**
100% of injected violations flagged. Metrics match hand calculation. 0 unauthorized requests succeed.

*Figure 6: E4 layered architecture: interface, security, run orchestration and evaluation, persistence*

---

## Sequence Diagram

*[Image: end-to-end sequence diagram]*

---

## ER Diagram

*[ER diagram (shapes on slide). Entities and attributes extracted below.]*

| Entity | Attributes |
| --- | --- |
| SCENARIO | scenario_id, seed, load_factor, historic_share, bin_minutes, day_start, day_end |
| AIRLINE | airline_id, airline_code, airline_name |
| RUNWAY | runway_id, runway_name, declared_rate |
| FLIGHT | flight_id, flight_number, scheduled_arrival, seats, passengers, historic |
| CAPACITY EVENT | event_id, start_time, end_time, reduced_rate, reason, duration_min |
| USER ACCOUNT | username, password_hash, role |
| RUN | run_id, seed, max_delay, fairness_tolerance, status, failure_reason |
| SCHEDULE | schedule_id, method, is_valid |
| SCHEDULE ENTRY | flight_id, runway_id, slot |
| METRICS | total_flight_delay, total_passenger_delay, delay_per_airline, max_flight_delay, runway_utilization, runtime, airline_share_shift |

Relationships shown: HAS, OPERATES, CONTAINS, OF, RECORDS, AFFECTS, STARTS, USES, PRODUCES, LISTS (cardinalities 1 and N are drawn on the diagram).

---

## Relational Schema Diagram

*[Image: relational schema diagram]*

---

## Relational Schema Diagram (Continued)

*[Image: relational schema diagram, continued]*

---

## Database Tables: Scenario (E1)

| Table / entity | Key fields | Relation / purpose |
| --- | --- | --- |
| SCENARIO | scenario_id (PK) | Parent of airlines, runways, flights and capacity-drop events (1:N each). Stores seed, load_factor, historic_share, bin_minutes, day_start, day_end. |
| AIRLINE | airline_id (PK); scenario_id (FK) | Operates flights (1:N). Attributes: airline_code, airline_name. |
| RUNWAY | runway_id (PK); scenario_id (FK) | Has a declared_rate; can be hit by capacity-drop events (1:N). |
| FLIGHT | flight_id (PK); scenario_id, airline_id (FK) | flight_number, scheduled_arrival, seats, historic flag; passengers is derived as round(seats × load_factor). |
| CAPACITY EVENT | event_id (PK); scenario_id, runway_id (FK) | start_time, end_time, reduced_rate, reason; duration_min is derived. |

---

## Database Tables: Runs (E4)

| Table / entity | Key fields | Relation / purpose |
| --- | --- | --- |
| USER ACCOUNT | username (PK) | password_hash and role (Slot Coordinator or Airline Scheduler); starts runs (1:N). |
| RUN | run_id (PK); username, scenario_id, event_id (FK) | Stores seed, max_delay, fairness_tolerance, status, failure_reason; event is optional (a scenario without an event runs the baseline only). |
| SCHEDULE | schedule_id (PK); run_id (FK) | One per method (baseline, standard RBS, weighted RBS) with method, is_valid and the violations found. |
| SCHEDULE ENTRY | schedule_id + flight_id (PK); runway_id (FK) | Slot given to each flight in a schedule; displacement follows from the slot and the scheduled arrival. |
| METRICS | schedule_id (PK, FK) | The seven metrics: total flight delay, total passenger delay, delay per airline (multivalued), maximum flight delay, runway utilization, runtime, airline share shift. |

---

## Activity Diagram

*[Figure 12 (image): Run All activity flow across coordinator, E4, E2 and E3 (UC-04)]*

---

## Algorithms: E1 and E2

| Engine | Algorithm / data structure | Why selected |
| --- | --- | --- |
| E1 | Seeded random generator calibrated to public schedule patterns; passengers = round(seats × load factor); primary-key, foreign-key, not-null and check constraints in SQL; all-or-nothing transaction. | The same seed gives an identical dataset (KPI 100%); database constraints keep 0 invalid records stored and roll back any violation. |
| E2 | Integer programming: a binary variable per flight–runway–slot; constraints for one slot per flight, no slot before scheduled arrival, rate per runway per bin, closed runways and maximum delay; objective = minimum weighted displacement; time bins shrink the model; solver limit 30 s. | The hard rules map directly onto linear constraints, and the solver proves feasible or infeasible. Objective checked against the brute-force optimum on 6-flight instances. |

---

## Algorithms: E3 and E4

| Engine | Algorithm / data structure | Why selected |
| --- | --- | --- |
| E3 | Standard RBS: greedy sort by scheduled arrival. Weighted RBS: assignment problem (Hungarian algorithm), cost = passengers × delay, unassigned flight = very large cost × passengers. Airline-share constraint: exact search (branch and bound) on the same costs, limit 20 s. Time and space complexity analysis is part of E3. | Standard RBS is the reference method. The assignment problem minimises passenger-weighted delay exactly; the share constraint keeps each airline's delay share near its standard-RBS share (shift ≤ tolerance). |
| E4 | Token authentication with role check; independent schedule verifier that re-checks every hard rule; formulas for the seven metrics; stored runs that can be re-run with the stored seed. | The verifier is separate from E2 and E3, so no engine grades its own schedule (NFR-03); re-running from the stored seed reproduces the results (NFR-02). |

---

## Security, Errors & Testing (1 of 2)

| Area | Explanation |
| --- | --- |
| Who can access or change important data? | Every protected request carries a token that holds the user's role. A Slot Coordinator can generate, run and delete; an Airline Scheduler can only view results. Missing, wrong or expired token: 401. Valid token but wrong role: 403 and nothing is performed. Passwords are stored only as hashes (FR-08, NFR-04). |
| What happens for invalid input or a failed request? | E1 rejects invalid input and names the field; an integrity violation rolls back with 0 rows written. E2: infeasible scenario is reported and the run stops; a solver timeout (30 s) stops the run and is reported. E3: flights that do not fit within the maximum delay are listed as unassigned; at the 20 s limit the best result (or the standard RBS result) is returned and flagged; without an event the user is told RBS needs one. E4: an engine error or timeout marks the run failed; a deleted run shows "Run not found". |

---

## Security, Errors & Testing (2 of 2)

| Area | Explanation |
| --- | --- |
| Is copying of large data necessary, and who owns it? | No bulk copy is needed. E1 owns the scenario data in the shared repository and E2, E3 and E4 read it. E4 owns user accounts and stored runs (inputs, seed, schedules, metrics). E2 keeps only its model definition and solver status; E3 keeps no permanent data. Time bins keep the E2 model small. |
| How will you test the main functions? | E1: same seed gives an identical dataset (100%); 0 invalid records stored. E2: 0 rule violations on 10 generated scenarios; objective equals the brute-force optimum on 6-flight instances. E3: standard RBS follows arrival order in 5 of 5 test cases; weighted passenger delay ≤ standard; share shift ≤ tolerance; unassigned flights equal the shortfall (10 affected, 6 usable slots gives 4). E4: 100% of injected violations flagged (5 test schedules); metrics match hand calculation; all requests without a valid token get 401; a re-run with the stored seed reproduces the metrics (runtime excluded). |

---

## Thank You
