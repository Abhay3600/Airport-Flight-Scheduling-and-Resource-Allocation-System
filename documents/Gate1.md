Mini Project Handbook-Computer Science and Engineering

Mini Project Handbook-Computer Science and Engineering

Mini Project Handbook-Computer Science and Engineering

**S1 FUNCTIONAL REQUIREMENTS ENGINEERING**

*Detailed Engine Decomposition **&** Requirements Workbook*

**Common Team Information**

| **Field** | **Student Entry** |
| --- | --- |
| Team No. | 13 |
| Project Theme / Title | Constraint Based Timetable Scheduling/Flight Scheduling and Resource Allocation System |
| Guide Name | Prof. Vidya Handur |
| Date Prepared | 12/10/2026 |

| **Sl. No.** | **SRN** | **Student Name** |
| --- | --- | --- |
| 1 | 01FE24BCS125 | Pranav Chinchane |
| 2 | 01FE24BCS130 | Abhay Shinde |
| 3 | 01FE24BCS003 | Sumit Patil |
| 4 | 01FE24BCS124 | Ayaan Mohsin |

| **SECTION A — DETAILED ENGINE DECOMPOSITION** |
| --- |

**1. What Students Must Establish Before Writing Requirements**

Start from the approved S0 problem, stakeholders, pain points, scope and expected system behaviour. Identify the major technical responsibilities required to make the proposed system work. Group closely related responsibilities into engines that can be independently explained, owned, implemented and tested.

At this point, the engine list is a justified technical decomposition of the approved problem. After the SRS is prepared, students must return to the engine section and add the final requirement IDs supported by each engine. This keeps the decomposition before requirements while preserving traceability.

**2. Engine Decomposition Rule**

| **Step** | **Student Action** | **Evidence to Write** |
| --- | --- | --- |
| 1. Problem Function | Identify a major system function or technical challenge from S0. | State the function/problem clearly. |
| 2. Responsibility Group | Group functions that need the same technical mechanism, state or control. | Explain why the functions belong together. |
| 3. Technical Responsibility | Convert the group into one precise engineering responsibility. | Write one responsibility statement beginning with “This engine is responsible for…” |
| 4. Engine Boundary | Decide what the engine owns and what it must not own. | List in-scope and out-of-scope responsibilities. |
| 5. Engine Definition | Name the engine based on the technical responsibility, not a screen/layer. | Give engine name, purpose, I/O, state, mechanism, failures and KPI. |
| 6. Ownership | Assign one primary student owner. | Owner must defend the engine end-to-end. |
| 7. Requirement Link | After SRS completion, map FR/NFR IDs to the engine. | Update the requirement mapping fields before Gate 1. |

| **STUDENT CHECK: ****Avoid engine names such as “Frontend”, “Backend”, “Database”, “Login Page” or “Admin Screen” unless a distinct technical responsibility is demonstrated. The PPT example decomposes one integrated system into independently verifiable engines such as scheduling, routing, transaction management and monitoring.** |
| --- |

**4. Proposed Engine Summary — Before Requirements**

| **Engine ID** | **Proposed Engine Name** | **Major Course Covered** | **Technical Problem Owned** | **Primary Responsibility** | **Primary Student Owner** |
| --- | --- | --- | --- | --- | --- |
| E1 | Synthetic Scenario Generation & Integrity Engine | DBMS | Generating and validating realistic synthetic airport scenario data that satisfies integrity and scheduling constraints. | This engine is responsible for generating, storing and enforcing integrity on the synthetic airport scenario (flights with scheduled arrival times and historic flags, airlines, runways, passengers as seats × load factor, declared runway rates, capacity-drop events) so every other engine receives identical, constraint-satisfying input. | Ayaan Mohsin |
| E2 | Integer-Programming Constraint Modelling Engine | DMS | Modelling the WASG hard rules, declared runway capacity and maximum-delay limits as an integer program that yields a feasible, minimum-displacement schedule. | This engine is responsible for formalizing the airport scenario as an integer program: defining sets (flights, runways, time bins), parameters (scheduled time, declared rate, maximum delay), binary decision variables, logical constraints for the WASG hard rules, and an objective function that minimizes total displacement, then solving it to produce a feasible baseline schedule. | Abhay Shinde |
| E3 | Capacity-Drop Slot Rationing Engine | DAA | Reassigning runway-time slots after a capacity drop using greedy standard RBS and a passenger-weighted assignment problem with an airline-share constraint. | This engine is responsible for reassigning runway-time slots when capacity drops, using standard RBS (greedy ordering by scheduled arrival) and passenger-weighted RBS (assignment problem with an airline-share constraint), and for analyzing their time and space complexity. | Pranav Chinchane |
| E4 | Run Orchestration & Evaluation Engine | WT | Executing both RBS variants on the same scenario through secured APIs, verifying every returned schedule against the hard rules, and computing comparable delay, fairness and utilization metrics. | This engine is responsible for executing scenario runs of E2 and E3 through secured HTTP APIs, independently verifying every returned schedule against the hard rules, computing the seven metrics (total flight delay, total passenger delay, per-airline delay, maximum single-flight delay, runway utilization, runtime, airline share shift), and serving the side-by-side comparison to the dashboard. | Sumit Patil |

| **EVIDENCE 1 OF 7 — SOFTWARE REQUIREMENTS SPECIFICATION (SRS)** *Stage S1 — Functional Requirements Engineering │ General, Theme-Independent* |
| --- |

**1. Functional Requirements (FR)**

*List every functional requirement. Add rows as needed.*

| **FR ID** | **Requirement** | **S0 Source** | **Engine** |
| --- | --- | --- | --- |
| FR-01 | The system shall generate synthetic scenarios using a seed and user-provided counts of flights, airlines, and runways. | O1, no live data | E1 |
| FR-02 | The system shall store and delete scenarios, validate database records, and support runway closures and capacity reductions. | O1, O3 | E1 |
| FR-03 | The system shall assign each flight exactly one runway-time slot without exceeding runway capacity or using closed runways. | O2, declared rates, max delay | E2 |
| FR-04 | The system shall minimize total displacement, prioritize historically flagged flights, and report infeasible schedules. | O2, WASG priority | E2 |
| FR-05 | The system shall implement standard RBS to reschedule affected flights in arrival order after capacity drops and mark unassigned flights. | O3 | E3 |
| FR-06 | The system shall implement passenger-weighted RBS to minimize passenger delay under the same reduced rate and maximum delay. | O3, problem statement | E3 |
| FR-07 | The system shall keep airline delay-share changes between both RBS methods within a configurable tolerance. | O3, risk: delay shifting | E3 |
| FR-08 | The system shall provide a token-protected API with Slot Coordinator (full access) and Airline Scheduler (view-only) roles. | O4, WT scope | E4 |
| FR-09 | The system shall verify schedules and calculate flight delay, passenger delay, airline delay, maximum delay, runway utilization, runtime, and fairness metrics. | O2, O3, O4, risk: fairness | E4 |
| FR-10 | The system shall store run inputs, schedules, and metrics, support reruns using the same seed, and compare both RBS methods on a dashboard. | O4, scope: dashboard | E4 |

**2. Non-Functional Requirements (NFR)**

*List performance, security, usability, reliability, and other quality requirements.*

| **NFR ID** | **Description** | **Category** | **Measurable Target** |
| --- | --- | --- | --- |
| NFR-01 | The integer-program baseline (E2) and passenger-weighted RBS (E3) shall finish within a fixed time limit on the demo scenario. | Performance | A scenario of 200 flights, 2 runways and 1 capacity-drop event completes the full “Run All” in ≤ 60 s. The dashboard shows the runtime of each method. |
| NFR-02 | The same scenario seed and parameters shall always produce the same data, schedules and metrics. | Reproducibility | Two runs with the same seed give 100% identical datasets, schedules and metrics (runtime excluded). Demonstrated by re-running a stored run and comparing the two results. |
| NFR-03 | Every schedule shall be checked by the verifier, and any hard-rule violation shall be flagged and named. | Correctness | The verifier reports 0 violations on all 3 schedules for 10 generated scenarios. It flags 100% of violations deliberately injected into 5 test schedules. |
| NFR-04 | The API shall reject access without a valid token and shall not store passwords in plain text. | Security | 100% of test requests with a missing, wrong or expired token get HTTP 401. The password column in the database holds only a hash. |
| **REMINDER: **Every requirement must trace back to a need identified in S0, and forward to a design element in S2–S4. |

| **EVIDENCE 2 OF 7 — USE CASES / USER STORIES** *Stage S1 — Functional Requirements Engineering │ General, Theme-Independent* |
| --- |

**1. Use Case / User Story Table**

*One row per use case or user story. Cover normal, boundary, and exception flows.*

| ID | Actor | Description / User Story | Main Flow | Exception Flow |
| --- | --- | --- | --- | --- |
| UC-01 | Slot Coordinator, Airline Scheduler | As a user, I want to log in so that only authorised users can use the system and each role sees only what it is allowed to. (FR-08, NFR-04) | 1. Open the login page. 2. Enter username and password. 3. System checks the hash and returns a token that carries the role. 4. Coordinator opens the Scenarios page. Airline Scheduler opens the stored results. | Wrong credentials: “Invalid username or password”, no token issued. Expired or missing token: the API returns 401 and redirects to login. Valid token, wrong role (an Airline Scheduler calls a generate, run or delete action): the API returns 403 and nothing is performed. |
| UC-02 | Slot Coordinator | As a coordinator, I want to generate a synthetic scenario so that I can test without live airport data. (FR-01, FR-02) | 1. Click New Scenario. 2. Enter flights, airlines, runways, seed and load factor. 3. Click Generate. 4. System creates the data, computes passengers = seats × load factor, validates and saves it. 5. Scenario appears in the list. | Invalid input (zero or negative counts, load factor outside 0-100%): the form is rejected and the field is named. Record breaks an integrity rule: nothing is saved and the error is shown. Boundary, same seed and parameters as an existing scenario: the system returns the same dataset (shows reproducibility). |
| UC-03 | Slot Coordinator | As a coordinator, I want to define a capacity-drop event so that I can simulate a runway closure or reduced rate. (FR-02) | 1. Open a scenario. 2. Select runway, start time, end time and new rate (0 = closed). 3. Click Save Event. 4. System validates and stores it. | End time before start time, or time outside the operating day: rejected with a message. Rate higher than the declared rate: rejected. Boundary, rate = 0: accepted as a full closure. |
| UC-04 | Slot Coordinator | As a coordinator, I want to run the baseline and both RBS methods on a scenario so that I can compare them on the same data. (FR-03 to FR-09) | 1. Open Run. 2. Choose scenario and event. 3. Set maximum delay and fairness tolerance. 4. Click Run All. 5. E2 builds the baseline schedule. 6. E3 runs standard RBS, then passenger-weighted RBS. 7. E4 verifies the three schedules, computes the metrics and stores the run. 8. Dashboard opens. | Baseline infeasible: reports “infeasible” and stops, with no RBS run. Reduced capacity too low to place every flight within the maximum delay (rare overload): those flights are listed as unassigned and all others are assigned. Fairness-constrained solver exceeds its 20 s time limit: the system returns the best result found, or the standard RBS result if none, and flags it. E2 solver exceeds its 30 s time limit: the run stops and reports a timeout. Boundary, scenario without an event: the baseline runs and the system tells the user RBS needs an event. |
| UC-05 | Slot Coordinator, Airline Scheduler (read-only) | As a coordinator or airline scheduler, I want to see the results of both methods side by side so that I can judge passenger-weighted RBS and see how delay is shared across airlines. (FR-09, FR-10) | 1. The dashboard opens after a run, or the user selects a stored run. 2. System shows the metrics of both methods and the airline share shift. 3. User views the per-airline delay chart. 4. User opens the schedule table to see each flight’s original slot, new slot and delay. | Verifier finds a violation: the dashboard shows it in red and names the rule broken. Share shift above tolerance: shown in red. Run has no stored metrics: the dashboard shows “No results”. The Run Again button appears for the coordinator only. |
| UC-06 | Slot Coordinator | As a coordinator, I want to reopen or repeat a past run so that I can check the results again later. (FR-10, NFR-02) | 1. Open Run History. 2. Select a run. 3. Click Open to reload its dashboard (UC-05), or Re-run to execute UC-04 again with the stored scenario, event and seed. 4. System shows the stored results or reproduces them. | Run or its scenario was deleted: “Run not found”. Re-run gives different metrics (runtime excluded): the system flags a reproducibility failure. |
| UC-07 | Slot Coordinator | As a coordinator, I want to delete a scenario so that I can keep the list tidy. (FR-02) | 1. Open Scenarios. 2. Click Delete on a scenario. 3. Confirm. 4. System removes the scenario and its events. | Scenario has stored runs: the system warns that the runs will be deleted too, and the user must confirm. User cancels: nothing changes. |

**2. Use Case Diagram**

*Draw the complete use case diagram for the proposed system. Show all primary actors, system boundary, major use cases, and relevant **<**<**include**>**>** / **<**<**extend**>**>** relationships where applicable. The diagram must be consistent with the use cases or user stories listed above.*

|  |
| --- |

**CHECK: Every actor and major use case shown in the diagram must correspond to the use case / user story table.**

| **EVIDENCE 3 OF 7 — ACCEPTANCE CRITERIA SHEET** *Stage S1 — Functional Requirements Engineering │ General, Theme-Independent* |
| --- |

**1. Acceptance Criteria per Requirement**

*For every requirement, state the specific, testable condition(s) that define it as 'done'.*

| **Requirement ID** | **Acceptance Criteria** | **Test / Verification Method** |
| --- | --- | --- |
| FR-01 | The scenario contains the requested counts, valid flight details, and runway rates. The same seed produces identical data. | Unit tests and hash comparison. |
| FR-02 | Valid scenarios and events are stored correctly. Invalid or duplicate records are rejected without saving. | Database and API tests. |
| FR-03 | Every flight has exactly one valid slot, with no capacity, closure, or delay violations. | Test 10 seeds using the schedule verifier. |
| FR-04 | The system finds the optimal displacement, prioritizes historic flights, and reports infeasible cases. | Compare with brute-force results and test infeasible cases. |
| FR-05 | Affected flights follow arrival order, and flights exceeding available capacity are marked unassigned. | Test scheduling order and overload cases. |
| FR-06 | Weighted RBS reduces total passenger delay compared with standard RBS and prioritizes flights with more passengers. | Compare both methods on 10 scenarios. |
| FR-07 | Each airline's delay-share change stays within the configured tolerance (default 5 percentage points). | Test 10 scenarios and a two-airline example. |
| FR-08 | Valid login returns a token. Invalid login returns 401, and view-only users cannot perform restricted actions. | API authentication and role tests. |
| FR-09 | The verifier detects all injected violations and correctly calculates schedule metrics. | Inject violations and compare metrics with manual calculations. |
| FR-10 | Runs are saved, can be repeated with the same seed, and dashboard values match stored results. | Database checks and rerun comparison. |
| NFR-01 | The demo scenario of 200 flights, 2 runways, and 1 event completes within 60 seconds in all 5 runs. | Measure execution time over 5 runs. |
| NFR-02 | The same seed produces identical data, schedules, and metrics, excluding runtime. | Compare repeated runs using 5 seeds. |
| NFR-03 | The verifier reports zero violations for valid schedules and detects all injected violations. | Test 10 scenarios and 5 injected violations. |
| NFR-04 | Missing, invalid, or expired tokens return 401. Passwords are stored as hashes, not plain text. | API tests and database inspection. |
| **REMINDER: **Acceptance criteria must be specific and testable — vague criteria will not pass Gate 1 review. |

| **EVIDENCE 4 OF 7 — REQUIREMENT PRIORITY TABLE** *Stage S1 — Functional Requirements Engineering │ General, Theme-Independent* |
| --- |

**1. Priority Classification**

*Classify every requirement as Mandatory or Challenge/Stretch, with justification.*

| **Requirement ID** | **Description** | **Priority** | **Justification** |
| --- | --- | --- | --- |
| FR-01 | Generate a synthetic scenario with passengers = seats × load factor | Mandatory | Objective 1. There is no live data, so nothing else can run without it. |
| FR-02 | Store and delete scenarios and capacity-drop events, and reject invalid records | Mandatory | Objective 1 and the DBMS course. Every engine reads from this data. |
| FR-03 | Build the integer program with the hard rules, declared rates and maximum delay | Mandatory | Objective 2 and the DMS course. It produces the baseline schedule. |
| FR-04 | Minimize total displacement, weighting historic flights higher, and report infeasibility | Mandatory | Objective 2. The WASG priority order is in the Evidence slide. |
| FR-05 | Standard RBS after a capacity drop | Mandatory | Objective 3. It is the baseline the weighted method is compared with. |
| FR-06 | Passenger-weighted RBS as an assignment problem | Mandatory | Objective 3 and the core idea of the project. |
| FR-07 | Airline-share constraint on weighted RBS | Mandatory | The Scope slide lists it as in scope. The Risk Management slide names it as the fix for delay shifting between airlines. |
| FR-08 | Login with roles, and a token-protected API that runs the methods | Mandatory | It is the WT course content and the only way to run the engines from the dashboard. |
| FR-09 | Verify schedules and compute all metrics, including the airline share shift | Mandatory | Objective 4. Without it the comparison has no evidence. |
| FR-10 | Store runs, show the dashboard side by side, and support re-run | Mandatory | The Scope slide names the dashboard, and storage makes results repeatable. |
| NFR-01 | Run All finishes within 60 seconds on the demo scenario | Mandatory | It answers the “solver too slow” risk, and a demo that hangs fails. |
| NFR-02 | The same seed gives the same results | Mandatory | Both methods must run on identical data for the comparison to be fair. |
| NFR-03 | Every schedule is verified against the hard rules | Mandatory | It backs the claim that both methods obey the hard rules. |
| NFR-04 | Token-protected endpoints and hashed passwords | Mandatory | Web security is part of the WT course, and it is small enough to build and test fully. |
| **REMINDER: **Mandatory requirements must be satisfied for acceptance; Challenge requirements are stretch targets. |

| **EVIDENCE 5 OF 7 — REQUIREMENTS TRACEABILITY MATRIX (RTM)** *Stage S1 — Functional Requirements Engineering │ General, Theme-Independent* |
| --- |

**1. Traceability Chain**

*Trace every requirement from its source need through to design, implementation and test.*

| **Req ID** | **Source Need (S0)** | **Owning Engine/Module** | **Design Ref (S2–S4)** | **Test Ref (S6)** | **Status** |
| --- | --- | --- | --- | --- | --- |
| FR-01 | Objective 1; constraint: no live data | E1 · Synthetic Scenario Generation & Integrity | TBD (S2) | TC-FR-01 | Specified |
| FR-02 | Objectives 1 and 3 | E1 · Synthetic Scenario Generation & Integrity | TBD (S2) | TC-FR-02 | Specified |
| FR-03 | Objective 2; assumptions: declared rates, maximum delay | E2 · Integer-Programming Constraint Modelling | TBD (S3) | TC-FR-03 | Specified |
| FR-04 | Objective 2; evidence: WASG priority order | E2 · Integer-Programming Constraint Modelling | TBD (S3) | TC-FR-04 | Specified |
| FR-05 | Objective 3; problem: RBS ignores passengers | E3 · Capacity-Drop Slot Rationing | TBD (S3) | TC-FR-05 | Specified |
| FR-06 | Objective 3; problem statement (passenger-weighted rationing) | E3 · Capacity-Drop Slot Rationing | TBD (S3) | TC-FR-06 | Specified |
| FR-07 | Objective 3; scope: airline-share constraint; risk: delay shifts between airlines | E3 · Capacity-Drop Slot Rationing | TBD (S3) | TC-FR-07 | Specified |
| FR-08 | Objective 4; WT scope; stakeholders: Slot Coordinator, Airline Scheduler | E4 · Run Orchestration & Evaluation | TBD (S4) | TC-FR-08 | Specified |
| FR-09 | Objectives 2, 3 and 4; risk: fairness metric | E4 · Run Orchestration & Evaluation | TBD (S4) | TC-FR-09 | Specified |
| FR-10 | Objective 4; scope: dashboard | E4 · Run Orchestration & Evaluation | TBD (S4) | TC-FR-10 | Specified |
| NFR-01 | Risk: solver too slow on larger scenarios | E2 and E3 (timed from E4) | TBD (S3) | TC-NFR-01 | Specified |
| NFR-02 | Constraint: synthetic data; fair comparison of the two methods | E1 and E4 | TBD (S2, S4) | TC-NFR-02 | Specified |
| NFR-03 | Objectives 2 and 3; constraint: satisfy all hard operational constraints | E4 · verifier | TBD (S4) | TC-NFR-03 | Specified |
| NFR-04 | Foundational course WT: web security | E4 · Run Orchestration & Evaluation | TBD (S4) | TC-NFR-04 | Specified |
| **REMINDER: **This is a LIVE document — update it at every subsequent gate as design and test references become available. |

| **ENGINE DECOMPOSITION TEMPLATE — STUDENT ENTRY** **Stage S1 — Functional Requirements Engineering │ Gate 1 Requirements Baseline** |
| --- |

*Purpose: derive independently ownable and testable technical engines from approved requirements before architecture or coding begins.*

# 1. Requirement Clustering Sheet

*Group related requirements by common technical responsibility. Do not cluster only by UI screen, frontend/backend layer, or convenience of work division.*

| **Cluster ID** | **Cluster / Responsibility Area** | **Requirement IDs** | **Common Technical Responsibility** | **Engine** |
| --- | --- | --- | --- | --- |
| C1 | Scenario data creation and integrity | FR-01, FR-02, NFR-02 (data reproducibility) | Generating synthetic airport data from a seed and keeping it valid and consistent in a relational schema, so every other engine receives identical, constraint-satisfying input. | E1 · Synthetic Scenario Generation & Integrity Engine |
| C2 | Constraint model of the baseline schedule | FR-03, FR-04, NFR-01 (solver time) | Expressing the hard slot rules, declared runway rates and maximum delay as sets, parameters, decision variables, logical constraints and an objective function, and solving the integer program for a feasible baseline schedule. | E2 · Integer-Programming Constraint Modelling Engine |
| C3 | Slot rationing after a capacity drop | FR-05, FR-06, FR-07, NFR-01 (solver time) | Designing and analysing the algorithms that reassign runway-time slots: greedy standard RBS, assignment-problem weighted RBS, and the airline-share constraint. | E3 · Capacity-Drop Slot Rationing Engine |
| C4 | Run control, verification and evidence | FR-08, FR-09, FR-10, NFR-02 (re-run), NFR-03, NFR-04 | Running the engines through a secured HTTP API, independently verifying every returned schedule, computing the metrics, storing each run, and serving the side-by-side results. | E4 · Run Orchestration & Evaluation Engine |
| **REMINDER: **Use the decomposition flow: Requirement → Cluster → Technical Responsibility → Engine → Student Owner. |

# 2. Engine Decomposition Matrix

*Define each engine as a technical unit with a clear responsibility, inputs/outputs, owned state, mechanism, failure **behaviour**, measurable KPI and one primary student owner.*

| **Engine ID** | **Engine Name** | **Requirement Cluster(s)** | **Primary Technical Responsibility** | **Inputs** | **Outputs** | **State / Data Owned** | **Core Mechanism / Algorithm** | **Dependencies / Interface** | **Failure Cases / Recovery** | **Primary KPI** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E1 | Synthetic Scenario Generation & Integrity Engine | C1 | This engine is responsible for generating, storing and enforcing integrity on the synthetic airport scenario so every other engine receives identical, constraint-satisfying input. | Counts of flights, airlines and runways, seed, load factor, share of historic flights, capacity-drop event (runway, start, end, rate). | Stored scenario (flights with scheduled arrival time and historic flag, airlines, runways with declared rate, events). Validation errors that name the broken rule. | Scenarios, flights, airlines, runways and capacity-drop events. | Seeded random generator calibrated to public schedule patterns. Passengers = round(seats × load factor). Primary key, foreign key, not-null and check constraints in SQL. | Provides data to E2 and E3. E4 reads it. Interface: SQL queries and a generate/save function. | Invalid input: rejected, field named. Integrity violation: transaction rolled back, 0 rows written. | Same seed gives identical dataset (100%). 0 invalid records stored. |
| E2 | Integer-Programming Constraint Modelling Engine | C2 | This engine is responsible for formalizing the airport scenario as an integer program and solving it to produce a feasible baseline schedule. | Scenario from E1, time-bin size, maximum delay, historic-flight weight. | Baseline schedule (flight, runway, slot, displacement), objective value, status (feasible or infeasible). | The model definition (sets, parameters, variables, constraints, objective) and the solver status of each run. | Binary variable per flight-runway-slot. Constraints: one slot per flight, no slot before scheduled arrival, rate per runway per bin, closed runways, maximum delay. Objective: minimum weighted displacement. Solved with an integer-programming solver. Time bins shrink the model. | Reads E1. Output goes to E3 and E4. Interface: solve(scenario, parameters). | Infeasible: reports it and returns no schedule. Solver exceeds its 30 s limit: stops and reports a timeout. Invalid scenario: refused. | 0 rule violations in the output. Objective equals the brute-force optimum on 6-flight instances. |
| E3 | Capacity-Drop Slot Rationing Engine | C3 | This engine is responsible for reassigning runway-time slots when capacity drops, using standard RBS and passenger-weighted RBS, and for analysing their time and space complexity. | Baseline schedule from E2, capacity-drop event from E1, passengers per flight, maximum delay, fairness tolerance. | Standard RBS schedule, weighted RBS schedule, list of unassigned flights, airline delay shares. | Affected-flight set, reduced slot list and cost matrix for each run. | Standard RBS: greedy sort by scheduled arrival. Weighted RBS: assignment problem (Hungarian algorithm), cost = passengers × delay; an unassigned flight costs a very large amount × its passengers. Airline-share constraint: exact optimal search (branch and bound) on the same costs. | Reads E1 and E2. Output goes to E4. Interface: ration(baseline, event, parameters). | Rare overload (not enough slots within the maximum delay): the over-limit flights are listed as unassigned. Share-constrained solver exceeds its 20 s time limit: returns the best result found, or the standard RBS result if none, and flags it. No event: reports that RBS needs an event. Baseline from E2 missing: does not start. | Total passenger delay of weighted RBS ≤ standard RBS. Share shift ≤ tolerance. |
| E4 | Run Orchestration & Evaluation Engine | C4 | This engine is responsible for running the engines through secured HTTP APIs, independently verifying every returned schedule, computing the metrics and serving the side-by-side comparison to the dashboard. | Login credentials, run request (scenario, event, parameters), schedules from E2 and E3. | Access token with a role, verified schedules, seven metrics (including airline share shift), stored run, JSON for the dashboard. | User accounts (password hashes, roles). Stored runs (inputs, schedules, metrics). | Token authentication with role check. REST API. Independent feasibility verifier. Metric formulas. Run storage and re-run. | Calls E2 and E3. Reads E1. Interface: HTTP API and the dashboard pages. | Missing or wrong token: 401. Wrong role: 403. Violation found: flagged and named. Engine error or timeout: run marked failed. Run deleted: “Run not found”. | 100% of injected violations flagged. Metrics match hand calculation. 0 unauthorised requests succeed. |
| **REMINDER: A valid engine must be independently explainable, own a distinct technical responsibility, and be verifiable through measurable evidence.** |

| **ENGINE 01 — DESCRIPTION SHEET** ***S1 Engine Definition Template │ Complete only for engines used by the team*** |
| --- |
| **Engine ID** | E1 |
| **Engine Name** | Synthetic Scenario Generation & Integrity Engine |
| **Primary Student Owner — SRN** | 01FE24BCS124 |
| **Primary Student Owner — Name** | Ayaan Mohsin |
| **Requirement Cluster(s) / Requirement IDs** | C1 · FR-01, FR-02, NFR-02 (data reproducibility) |

# A. Engine Purpose and Description

*In 3–5 sentences, state what this engine is responsible for, why it exists, and what technical problem it solves. Keep the description at S1 level; do not present detailed architecture or code.*

| This engine creates the airport scenario that the rest of the system works on: flights, airlines, runways and capacity-drop events. It exists because there is no access to live flight schedules, passenger counts or runway status, so realistic data has to be generated and checked. It generates the data from a seed, so the same inputs always give the same scenario, and it stores the data in a relational database that rejects invalid records. This gives every other engine identical, constraint-satisfying input, which keeps the comparison of standard and weighted RBS fair. |
| --- |
|  |

# B. Technical Responsibility and Boundary

| **Primary Responsibility** | **What This Engine Owns** |
| --- | --- |
| This engine is responsible for generating, storing and enforcing integrity on the synthetic airport scenario (flights with scheduled arrival times and historic flags, airlines, runways, passengers as seats × load factor, declared runway rates, capacity-drop events) so every other engine receives identical, constraint-satisfying input. | The scenario generator and its seed. The passenger calculation. The relational storage of scenarios and events. The integrity rules and the validation of every record. |

# C. Inputs, Outputs and State

| **Inputs / Trigger** | **Outputs / Result** | **State / Data Owned** |
| --- | --- | --- |
| Number of flights, airlines and runways, random seed, load factor (default 85%), share of historic flights. Trigger: a generate request. | A stored scenario that has passed validation: flights with scheduled arrival time and historic flag, airlines, runways with declared rate. A confirmation of how many flights, airlines and runways were created. | Scenarios: flights, airlines, runways and their declared rates. |
| A capacity-drop event: runway, start time, end time and reduced rate (0 = closed). Trigger: a save-event request. | A stored capacity-drop event linked to its scenario. | Capacity-drop events. |
| A request to read or delete a scenario. | The stored scenario, or a deletion confirmation. | The stored data itself: nothing is kept outside the database. |

# D. Core Technical Mechanism

| **Algorithm / Mechanism / Rule** | **Why It Is Needed** | **Requirement(s) Supported** |
| --- | --- | --- |
| Seeded pseudo-random generation of flights (scheduled arrival time, seats, airline, historic flag) and runways (declared rate), calibrated to public schedule patterns | There is no live data. A fixed seed makes every scenario repeatable. Calibration keeps the flights realistic. | FR-01, NFR-02 |
| Passengers = seats × load factor, rounded to a whole number | Weighted RBS needs a passenger count for each flight. | FR-01 |
| Relational schema with primary keys, foreign keys, mandatory fields and range checks | Prevents invalid data (duplicate flights, unknown airlines, missing values) from reaching the solvers. | FR-02 |
| Validation of capacity-drop events (end after start, rate not above the declared rate, rate 0 allowed as closure) | A bad event would make the rationing results in E3 meaningless. | FR-02 |
| Transactional save (all or nothing) | A failed save must not leave a partial scenario behind. | FR-02 |

# E. Dependencies, Failure Behaviour and KPI

| **Interface / Dependency** | **Possible Failure / Boundary Case** | **Expected Handling / Recovery** | **KPI / Measurement** |
| --- | --- | --- | --- |
| Provides data to: E2 (baseline schedule) and E3 (rationing). Read by: E4 (verification and metrics). Needs no other engine. | Invalid input values (zero or negative counts, load factor outside 0–100%). | The request is rejected and the message names the field. Nothing is saved. | The same seed and inputs give an identical dataset (hash equal) in 5 out of 5 tests. |
| Interface: a generate and save function plus SQL queries over the stored scenario. | A record that breaks an integrity rule (duplicate key, unknown airline, missing field). | The save is rolled back and 0 rows are written. The broken rule is reported. | 0 invalid records stored across all test inserts. |
|  | A capacity-drop event with end ≤ start, or a rate above the declared rate. | The event is rejected with a message. A rate of 0 is accepted as a full closure. | 100% of invalid events rejected. A valid event is read back unchanged. |
|  | Generated data is unrealistic or trivial (a risk in the S0 risk list). | Re-calibrate to public schedule patterns and run several seeds before accepting the scenario for the demo. | Passengers equal seats × load factor for every flight (0 mismatches on a sample check). |
| **REMINDER: **At Gate 1, explain the engine responsibility, ownership and measurable success criteria. Detailed architecture, API implementation, database tables and code belong to later stages. |

| **ENGINE 02 — DESCRIPTION SHEET** ***S1 Engine Definition Template │ Complete only for engines used by the team*** |
| --- |
| Engine ID | E2 |
| Engine Name | Integer-Programming Constraint Modelling Engine |
| Primary Student Owner — SRN | 01FE24BCS130 |
| Primary Student Owner — Name | Abhay Shinde |
| Requirement Cluster(s) / Requirement IDs | C2 · FR-03, FR-04, NFR-01 (solver time, shared with E3) |

# A. Engine Purpose and Description

*In 3–5 sentences, state what this engine is responsible for, why it exists, and what technical problem it solves. Keep the description at S1 level; do not present detailed architecture or code.*

| This engine turns the airport scenario into a mathematical model and solves it to produce the baseline (initial) flight schedule. It exists because slot coordinators currently rely on heuristic tools that have no optimization capability, so the hard slot rules and runway capacity are never expressed in a form that can be checked or minimized. The engine defines sets, parameters, decision variables, logical constraints and an objective function as an integer program. Solving it gives a feasible runway-time slot for every flight with the smallest possible weighted displacement, or a clear “infeasible” result when no schedule can satisfy the rules. |
| --- |

# B. Technical Responsibility and Boundary

| **Primary Responsibility** | **What This Engine Owns** |
| --- | --- |
| This engine is responsible for formalizing the airport scenario as an integer program (sets, parameters, binary decision variables, logical constraints for the hard slot rules, and an objective function that minimizes total displacement) and solving it to produce a feasible baseline schedule. | The model definition. The hard-rule constraints (one slot per flight, no slot before scheduled arrival, runway rate per time bin, closed runways, maximum delay). The displacement objective with the higher weight for historic flights. The solver run and its status. |

# C. Inputs, Outputs and State

| **Inputs / Trigger** | **Outputs / Result** | **State / Data Owned** |
| --- | --- | --- |
| A stored scenario from E1: flights with scheduled times, runways with declared rates (a rate of 0 means closed). E2 does not use capacity-drop events; E3 does. Trigger: a run request that needs a baseline schedule. | A baseline schedule: runway, slot and displacement for every flight. | The model for the current run: sets, parameters, variables and constraints. |
| Model settings: time-bin size, maximum delay, weight for historic flights. | The objective value (total weighted displacement). | The solver status of each run (optimal, infeasible or timed out). |
|  | An "infeasible" or "timeout" status when no valid schedule is produced. | No permanent data: the schedule is stored by E4 with the run. |

# D. Core Technical Mechanism

| **Algorithm / Mechanism / Rule** | **Why It Is Needed** | **Requirement(s) Supported** |
| --- | --- | --- |
| Integer-programming model with a binary variable for each flight-runway-time-slot choice | Gives every flight exactly one slot and makes the rules precise enough to check. | FR-03 |
| Logical constraints: at most the declared number of flights per runway per time bin, no use of a closed runway, no flight earlier than its scheduled arrival, no flight later than the maximum delay | These are the hard rules and declared capacity that the deck says the allocator must implement. | FR-03 |
| Objective function: minimize total displacement, with a higher weight for historic flights | Gives the best schedule rather than just any feasible one, and follows the WASG priority for historic slots. | FR-04 |
| Solving with an integer-programming solver, reporting “infeasible” when no solution exists | Optimality and infeasibility can be proved, which a heuristic cannot do. | FR-04 |
| Time bins and maximum-delay limits to shrink the model | Keeps the solver fast on larger scenarios (a risk in the S0 risk list). | NFR-01 |

# E. Dependencies, Failure Behaviour and KPI

| **Interface / Dependency** | **Possible Failure / Boundary Case** | **Expected Handling / Recovery** | **KPI / Measurement** |
| --- | --- | --- | --- |
| Reads from: E1 (the stored scenario). Provides to: E3 (baseline schedule for the rationing step) and E4 (schedule to verify and store). | The scenario is infeasible, for example demand above capacity with a very small maximum delay. | Report “infeasible” and return no schedule. The run stops and E3 is not started. | 0 rule violations in the baseline schedule on 10 generated scenarios, checked by the verifier. |
| Interface: a solve function that takes a scenario and the model settings. | The solver exceeds its 30-second time limit on a large scenario. | Stop and report a timeout. The user can reduce the scenario size or widen the time bins. | The objective equals the brute-force optimum on 3 instances of 6 flights. |
|  | The scenario is invalid or empty. | Refuse to build the model and return the reason. | Full Run All on the demo scenario (200 flights, 2 runways, 1 event) finishes within 60 seconds (shared with E3). |
|  | A conflict between a historic flight and a normal flight for one slot. | The higher weight makes the historic flight absorb less displacement. | In a constructed conflict, the historic flight is displaced less than the other flight. |
| **REMINDER: **At Gate 1, explain the engine responsibility, ownership and measurable success criteria. Detailed architecture, API implementation, database tables and code belong to later stages. |

| **ENGINE 03 — DESCRIPTION SHEET** ***S1 Engine Definition Template │ Complete only for engines used by the team*** |
| --- |
| Engine ID | E3 |
| Engine Name | Capacity-Drop Slot Rationing Engine |
| Primary Student Owner — SRN | 01FE24BCS125 |
| Primary Student Owner — Name | Pranav Chinchane |
| Requirement Cluster(s) / Requirement IDs | C3 · FR-05, FR-06, FR-07, NFR-01 (solver time, shared with E2) |

# A. Engine Purpose and Description

*In 3–5 sentences, state what this engine is responsible for, why it exists, and what technical problem it solves. Keep the description at S1 level; do not present detailed architecture or code.*

| This engine decides which flight gets which runway-time slot when runway capacity drops on the day of operation. It exists because the standard Ration by Schedule (RBS) method hands out slots only by scheduled arrival time, so a small regional jet and a widebody are treated alike and the delay is not minimized in terms of passengers affected. The engine runs both standard RBS and a passenger-weighted RBS on the same capacity drop, so the two can be compared. The weighted version is an assignment problem that minimizes passenger-weighted delay, and it keeps each airline’s share of the delay close to its share under standard RBS so that no airline is unfairly burdened. The engine also owns the time and space complexity analysis of its algorithms. |
| --- |
|  |

# B. Technical Responsibility and Boundary

| **Primary Responsibility** | **What This Engine Owns** | **What This Engine Does NOT Own** |
| --- | --- | --- |
| This engine is responsible for reassigning runway-time slots when capacity drops, using standard RBS (greedy ordering by scheduled arrival) and passenger-weighted RBS (assignment problem with an airline-share constraint), and for analysing their time and space complexity. | Finding the flights affected by a capacity drop. Standard RBS. Passenger-weighted RBS. The airline-share constraint and its tolerance. The list of unassigned flights. | The baseline schedule (E2). Scenario data and capacity-drop events (E1). Schedule verification, metrics, storage and the dashboard (E4). |

# C. Inputs, Outputs and State

| **Inputs / Trigger** | **Outputs / Result** | **State / Data Owned** |
| --- | --- | --- |
| The baseline schedule from E2. Trigger: a run request for a scenario with a capacity-drop event. | A standard RBS schedule for the affected flights. | The set of affected flights and the list of reduced slots for the current run. |
| The capacity-drop event from E1: runway, start time, end time and reduced rate. | A passenger-weighted RBS schedule for the same flights. | The cost of placing each affected flight in each reduced slot (passengers × delay). |
| Passengers per flight, maximum delay, and the airline-share tolerance. | The list of unassigned flights, and each airline’s share of the delay under both methods. | No permanent data: the results are stored by E4 with the run. |

# D. Core Technical Mechanism

| **Algorithm / Mechanism / Rule** | **Why It Is Needed** | **Requirement(s) Supported** |
| --- | --- | --- |
| Identify the affected flights (those whose baseline slot falls in the reduced-capacity window) and build the reduced slot list | Only flights hit by the drop need new slots. The rest keep the baseline. | FR-05, FR-06 |
| Standard RBS: greedy ordering, giving the reduced slots to affected flights in order of scheduled arrival | It is the baseline method the weighted method is compared with. | FR-05 |
| Passenger-weighted RBS: assignment problem (Hungarian algorithm) | Gives the slots to the flights where a minute of delay affects the most people, instead of ignoring passengers. | FR-06 |
| Airline-share constraint: the assignment problem with one extra rule per airline limiting how far its share of delay may change versus standard RBS, solved by exact optimal search (branch and bound) on the same cost | Stops the passenger-weighted method from pushing the delay onto one airline (a risk in the S0 risk list). | FR-07 |
| Unassigned flights: in the rare overload case, flights that cannot fit within the maximum delay are listed (the airline would cancel or divert them), not forced into a slot. Normally every flight is assigned. In weighted RBS an unassigned flight is charged a very large cost × its passengers, so the fewest passengers are left without a slot | Respects the maximum-delay assumption in the S0 deck. | FR-05, FR-06 |
| Complexity analysis of greedy RBS and the assignment algorithm | Required for the DAA course and to explain the runtime on the dashboard. | FR-05, FR-06, NFR-01 |

# E. Dependencies, Failure Behaviour and KPI

| **Interface / Dependency** | **Possible Failure / Boundary Case** | **Expected Handling / Recovery** | **KPI / Measurement** |
| --- | --- | --- | --- |
| Reads from: E2 (baseline schedule) and E1 (capacity-drop event, passengers). Provides to: E4 (both schedules, unassigned list and delay shares for verification and metrics). | Rare overload: fewer usable slots within the maximum delay than affected flights. | The flights that cannot be placed are listed as unassigned and no assigned flight breaks a limit. | Standard RBS gives slots in order of scheduled arrival in 5 out of 5 test cases. |
| Interface: a ration function that takes the baseline, the event and the settings. | The scenario has no capacity-drop event. | Report that RBS needs an event. Return the baseline unchanged. | Total passenger delay of weighted RBS ≤ standard RBS on 10 generated scenarios. |
|  | The solver for the airline-share constraint exceeds its 20-second time limit before finding the best answer. | Return the best result found so far, or the standard RBS result if none, and flag it so the run still finishes. | The airline share shift is ≤ the tolerance on 10 generated scenarios. |
|  | The baseline schedule from E2 is missing (infeasible). | Do not start. E4 reports the failure. | Unassigned flights equal the shortfall (10 affected flights and 6 usable slots gives 4 unassigned). |
| **REMINDER: **At Gate 1, explain the engine responsibility, ownership and measurable success criteria. Detailed architecture, API implementation, database tables and code belong to later stages. |

| **ENGINE 04 — DESCRIPTION SHEET** ***S1 Engine Definition Template │ Complete only for engines used by the team*** |
| --- |
| Engine ID | E4 |
| Engine Name | Run Orchestration & Evaluation Engine |
| Primary Student Owner — SRN | 01FE24BCS003 |
| Primary Student Owner — Name | Sumit Patil |
| Requirement Cluster(s) / Requirement IDs | C4 · FR-08, FR-09, FR-10, NFR-02 (re-run check, shared with E1), NFR-03, NFR-04 |

# A. Engine Purpose and Description

*In 3–5 sentences, state what this engine is responsible for, why it exists, and what technical problem it solves. Keep the description at S1 level; do not present detailed architecture or code.*

| This engine runs the scheduling engines for a chosen scenario and turns their schedules into evidence. It exists because there is no trustworthy, repeatable way to run both RBS methods on the same data and prove which one is better without shifting delay unfairly between airlines. The engine controls who may use the system, calls E2 and E3 through secured HTTP APIs, and independently checks every returned schedule against the hard rules, so the schedule producers never grade their own work. It then computes the delay, passenger, fairness and utilization metrics, stores each run, and serves the side-by-side comparison to the dashboard. |
| --- |

# B. Technical Responsibility and Boundary

| **Primary Responsibility** | **What This Engine Owns** | **What This Engine Does NOT Own** |
| --- | --- | --- |
| This engine is responsible for executing scenario runs of E2 and E3 through secured HTTP APIs, independently verifying every returned schedule against the hard rules, computing the seven metrics (total flight delay, total passenger delay, delay per airline, maximum single-flight delay, runway utilization, runtime, airline share shift), and serving the side-by-side comparison to the dashboard. | Login, roles and token checks. The run API. The schedule verifier. The metric formulas. Storage and re-run of runs. The data served to the dashboard. | Generating scenario data (E1). Building or solving the baseline model (E2). Rationing slots after a capacity drop (E3). It must never create or change a schedule. |

# C. Inputs, Outputs and State

| **Inputs / Trigger** | **Outputs / Result** | **State / Data Owned** |
| --- | --- | --- |
| Login credentials. Trigger: a login request. | An access token that carries the user’s role (Slot Coordinator or Airline Scheduler), or a rejection. | User accounts: usernames, password hashes and roles. |
| A run request: scenario, capacity-drop event, maximum delay and fairness tolerance. Trigger: Run All. | The baseline, standard RBS and weighted RBS schedules, each marked as valid or with the violations found. | The run in progress, until it is stored. |
| The schedules returned by E2 and E3. | The seven metrics for each method, including the airline share shift. | Stored runs: inputs, the three schedules and the metrics. |
| A request to open or re-run a stored run. | The stored results shown side by side, or a reproduced run. |  |

# D. Core Technical Mechanism

| **Algorithm / Mechanism / Rule** | **Why It Is Needed** | **Requirement(s) Supported** |
| --- | --- | --- |
| Token-based authentication with a role check on every protected request, and hashed passwords | Only authorised users may run or change anything, and the view-only role cannot generate, run or delete. | FR-08, NFR-04 |
| HTTP API that calls E2, then E3 (standard and weighted), on the same scenario | Both methods must run on identical data for a fair comparison. | FR-08, NFR-02 |
| Independent schedule verifier: checks one slot per flight, no slot before scheduled arrival, runway rates (reduced inside the capacity-drop window), closures and the maximum delay | Without it E2 and E3 would be checking their own work. Every schedule on the dashboard has to be feasible. | FR-09, NFR-03 |
| Metric formulas: total flight delay, total passenger delay, delay per airline, maximum single-flight delay, runway utilization, runtime, airline share shift | These are the measures that decide whether weighted RBS beats standard RBS. | FR-09 |
| Run storage and re-run with the stored seed | Results must be repeatable and reviewable later. | FR-10, NFR-02 |
| Dashboard feed: both methods side by side, with per-airline delay and the fairness value | Makes the comparison visible and ties to the dashboard in the S0 scope. | FR-10 |

# E. Dependencies, Failure Behaviour and KPI

| **Interface / Dependency** | **Possible Failure / Boundary Case** | **Expected Handling / Recovery** | **KPI / Measurement** |
| --- | --- | --- | --- |
| Calls: E2 and E3. Reads: E1 (scenario and event). Provides to: the dashboard and the stored run. Interface: HTTP API and the dashboard pages. | A missing, wrong or expired token. | Return 401 and send the user to login. | 100% of requests with a bad token get 401 on every protected endpoint. |
|  | A valid token with the wrong role, such as an Airline Scheduler calling run, generate or delete. | Return 403 and perform nothing. | An Airline Scheduler token gets 403 on generate, event, run and delete. |
|  | The verifier finds a violation in a schedule. | Flag it in red on the dashboard and name the broken rule and flight. | 100% of injected violations flagged, with 0 false alarms on valid schedules. |
|  | E2 or E3 fails, is infeasible or times out. | Mark the run as failed and show the reason. Show no result as valid. | Metrics match hand calculation on a small scenario (runtime excluded). |
|  | A stored run or its scenario was deleted. | Show “Run not found”. | A re-run with the same seed reproduces identical results (runtime excluded). |
| **REMINDER: **At Gate 1, explain the engine responsibility, ownership and measurable success criteria. Detailed architecture, API implementation, database tables and code belong to later stages. |

S1 Functional Requirement Engineering   •   12

S1 Functional Requirement Engineering   •   12

S1 Functional Requirement Engineering   •   12