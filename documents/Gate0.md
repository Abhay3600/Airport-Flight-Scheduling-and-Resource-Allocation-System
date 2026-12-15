# STAGE S0

Problem Definition & Need Identification

*Consolidated Evidence — Steps 1 through 7, in working order*

| Team No. | 13 |
| --- | --- |
| Theme No. / Theme title | 3 - Constraint based time table scheduling system |
| Artefact Name: | Flight Scheduling And Resource Allocation System |
| Team Members | 1.Pranav T Chinchane 2.Abhay D Shinde 3.Sumit Patil 4.Ayaan Mohsin |
| Guide Name | Prof. Vidya Handur |

## Order of Work — What Gets Done First

*This pack is sequenced in the order the work actually happens: understand the problem and its people first, map the current process, translate observations into needs and objectives, then bound the scope and check it's achievable.*

1.  The Problem — current situation, observed issue, why existing approach is inadequate

2.  Who Is Involved — stakeholder role, need, difficulty faced, expected benefit

3.  How It Works Today — current process before the proposed system: actors, steps, pain points

4.  Problem & Goals — one concise computing problem, bounded and evidence-supported, plus the objectives it drives

5.  What's Included — in-scope and out-of-scope items; avoid unrealistic feature expansion

6.  Can We Do This — technical/operational feasibility, constraints, and initial risks

7.  What Could Go Wrong — project-level risks and mitigation, revisited at later gates

| THE PROBLEM Step 1 of 7 — S0 Problem Definition & Need Identification *Stage S0 — Problem Definition **&** Need Identification │ General, Theme-Independent* |
| --- |

## Foundational Courses 

| **Sl.No****.** | **Course** | **Core Concepts** |
| --- | --- | --- |
| 1 | Design & Analysis of Algorithms (DAA) | Greedy technique, optimal search, assignment problem, time complexity analysis, space complexity analysis. |
| 2 | Database Management Systems (DBMS) | Relational Database Schema, primary keys and foreign keys, SQL queries, integrity constraints. |
| 3 | Discrete Mathematics (DMS) | Sets, parameters, decision variables, predicate logic, objective functions, logical constraints, integer programming. |
| 4 | Software Engineering (SE) | Requirements Engineering, Verification and Validation, version control, Risk Management. |
| 5 | Web Technologies (WT) | HTTP, APIs, backend database connectivity, web security. |

## 2. Existing Problem / Current Situation

*Describe the real-world problem or gap as it exists today. What currently happens, and where does it fall short?*

| Airport capacity at the Level 3 airports is allocated through slot coordination with WASG (World Airport Slot Guidelines) rule-based heuristics and Airports face challenges allocating limited runway capacity. On the day of Operation, a ground delay program called Ration by Schedule (RBS) rations landing slots strictly by each flight's scheduled arrival time and does not consider how many passengers are on board. |
| --- |

## 3. Who Is Affected

*Briefly name the affected users/groups. (Full stakeholder detail belongs in the separate Stakeholder Analysis document.)*

| Slot Coordinators Airline Schedulers Air Traffic Controllers (ATC) Passengers |
| --- |

## 4. Why the Existing Approach Is Inadequate

*Explain specifically what is missing, slow, error-prone, manual, or unreliable about the current approach.*

| No optimization in the initial allocation. Coordinators typically use heuristics with software that has no optimization capability. Day-of delay rationing ignores passengers and fuel. The US ground delay program rations arrival slots by scheduled arrival time, with some equity adjustments between airlines. A small regional jet and a widebody are treated alike, so delay is not minimized in terms of people affected. |
| --- |

## 5. Evidence That This Problem Is Real

*List observations, informal surveys, interviews, existing data, or references that support the problem's existence — not assumptions.*

| WASG (IATA/ACI/WWACG, 1st ed., 2020): Global standard for Level 3 airports. It sets the priority order: historic slots, then the slot pool split between new entrants and others. It also sets the 80/20 use-it-or-lose-it rule and the additional criteria. Jorge, Ribeiro & Antunes (2021), J. Air Transport Management 93: The PSAM model beat coordinators' allocations on total and maximum displacement, with gains above 20% at Porto and Guarulhos. The authors say their tool is not yet ready for independent use by coordinators. Zografos et al. (2012) and Zografos & Jiang (2019): Bi-objective models that minimize displacement while pursuing fairness among airlines. FAA Collaborative Decision Making (RBS): Rations slots in proportion to each airline's original schedule. The goal-demand integer program gave results largely similar to compression on Newark and Los Angeles data. Neither approach weights flights by passengers. EUROCONTROL Performance Review Report 2024: En-route air traffic flow management delay in Europe reached 22.4 million minutes, about €2.8 billion |
| --- |

## 6. Sources / References

*Cite where your evidence came from (people consulted, documents reviewed, existing systems observed, etc.).*

| WASG: IATA/ACI/WWACG, Worldwide Airport Slot Guidelines, 1st ed., 2020. Jorge, Ribeiro & Antunes (2021), Journal of Air Transport Management 93. Zografos et al. (2012); Zografos & Jiang (2019): bi-objective slot allocation models. FAA Collaborative Decision Making (CDM): Ration-by-Schedule (RBS) and goal-demand integer program. EUROCONTROL Performance Review Report 2024. |
| --- |

| 💡 REMINDER:  This document must be dated and completed BEFORE any requirements engineering (S1) work begins — Gate 0 checks this explicitly. |
| --- |

| WHO IS INVOLVED Step 2 of 7 — S0 Problem Definition & Need Identification *Stage S0 — Problem Definition **&** Need Identification │ General, Theme-Independent* |
| --- |

## 1. Stakeholder Table

*List every distinct group or role that interacts with, is affected by, or has an interest in this problem/system. Add rows as needed.*

| **Stakeholder** | **Role / Description** | **Needs ****&**** Expectations** | **Current Pain Points** | **Influence** |
| --- | --- | --- | --- | --- |
| Slot Coordinator | Allocates airport slots at Level 3 airports following the WASG priority order, using heuristic approaches. | Allocations that respect the hard rules and declared capacity, with fewer displaced or rejected requests and a clear measure of fairness. | Software has no optimization capability; criteria are ambiguous and there is no fairness metric; the allocation steps are not optimized jointly. | High |
| Airline Scheduler | Submits slot requests and is affected by how slots and day-of delay are shared between airlines. | Slots close to the requested timings, fair treatment relative to other airlines, and fewer rejected requests. | Some requests are displaced or rejected; day-of rationing is built for equity between airlines and treats every flight alike. | High |
| ATC | Manages arrivals and runway use on the day when capacity is reduced (secondary stakeholder). | Allocations consistent with declared capacity and runway availability, so arrivals can be managed when capacity is reduced. | Reduced arrival capacity, for example a runway closure or a lower rate, forces arrivals to be rationed through the ground delay program. | Medium |
| Passengers | Travel on the flights; the delay they experience depends on how slots and delay are allocated (secondary stakeholder). | Lower passenger delay. | Day-of delay rationing does not weight flights by the passengers they carry, so delay is not minimized in terms of people affected. | Low |

## 2. Primary vs. Secondary Stakeholders

*Primary: directly use or are directly affected by the system. Secondary: indirectly involved (e.g., administrators, oversight bodies).*

| **Primary Stakeholders** | **Secondary Stakeholders** |
| --- | --- |
| Slot Coordinator | Passengers |
| Airline Scheduler | Air Traffic Control(ATC) |
|  |  |

## 3. Key Insight Summary

*In 3–5 sentences, summarize what the stakeholder analysis reveals about whose needs the system must prioritize.*

| Slot Coordinators and Airline Schedulers are the primary stakeholders because they directly create, request and adjust slot allocations. The system should prioritize schedules that respect runway capacity while reducing flight delay, passenger delay and unfairness between airlines. Day-of delay rationing should account for the passengers each flight carries, so Passengers, although secondary stakeholders, are central to how delay is measured. ATC is a secondary stakeholder that works within the declared capacity, the available runways and the day-of delay program. Overall, the main priority is a fair, passenger-aware allocation that can be compared against the rule-based baseline. |
| --- |

| 💡 REMINDER:  Every stakeholder listed here should be traceable to at least one requirement in S1. |
| --- |

| HOW IT WORKS TODAY Step 3 of 7 — S0 Problem Definition & Need Identification *Stage S0 — Problem Definition **&** Need Identification │ General, Theme-Independent* |
| --- |

## 1. Current Process — Narrative Summary

*Describe, in plain language, how the process/task is currently carried out from start to finish.*

| Stage 1, seasonal initial allocation: airlines submit slot requests and the declared airport capacity applies. Historic slots are allocated first, and unchanged series stay fixed. The remaining slot pool is shared out between new entrants and other requests, with year-round priority first and then the additional criteria. The slot coordinator completes the allocation using heuristic approaches in software without optimization, and some requests are displaced or rejected. Stage 2, day of operation (US): when arrival capacity is reduced, a ground delay program rations arrival slots by scheduled arrival time (Ration-by-Schedule), with equity adjustments between airlines. Vacated slots are filled by cancellation, substitution and compression, and delay is assigned to flights with every flight treated alike. Runway availability sets the arrival capacity on the day: a closed runway or a reduced rate removes arrival slots, and the reduced capacity applies to the airport's arrivals as a whole. |
| --- |

## 2. Step-by-Step Workflow Table

*Break the current process into individual steps. Add or remove rows as needed.*

| **Step No.** | **Actor / Role** | **Action Performed** | **Tool / System Used** | **Pain Point Observed** |
| --- | --- | --- | --- | --- |
| 1 | Airline Scheduler | Submit slot requests | Slot request submission; declared capacity applies | Requests compete for limited declared capacity |
| 2 | Slot Coordinator | Allocate historic slots first; unchanged series stay fixed | WASG priority order | Fixed series reduce the pool left for other requests |
| 3 | Slot Coordinator | Split the remaining slot pool between new entrants and other requests | WASG priority order | Remaining slots are shared out by rule, not optimized |
| 4 | Slot Coordinator | Apply year-round priority, then additional criteria | WASG additional criteria | Ambiguous criteria and no fairness metric |
| 5 | Slot Coordinator | Allocate the remaining requests using heuristics | Coordinator software without optimization | No joint optimization of the allocation cascade |
| 6 | Slot Coordinator | Slots allocated; some requests displaced or rejected | Slot allocation output | Displacement and rejections are not minimized |
| 7 | Air traffic management (US) | Arrival capacity is reduced (for example a runway closure or a lower arrival rate) and arrivals must be rationed | Day-of capacity information | Demand exceeds the reduced arrival capacity |
| 8 | Air traffic management (US) | Ground delay program rations arrival slots | Ground delay program | Does not account for passenger flow or fuel flow |
| 9 | Air traffic management (US) | Ration-by-Schedule: slots rationed by scheduled arrival time | FAA CDM Ration-by-Schedule (RBS) | Follows the original schedule, not the passengers carried |
| 10 | Air traffic management + Airlines | Equity adjustments between airlines | FAA CDM | Built for equity between airlines, not for passenger delay |
| 11 | Airline Scheduler | Cancel, substitute and compress to fill vacated slots | FAA CDM compression | Fills vacated slots only; passengers are not weighted |
| 12 | Air traffic management (US) | Delay assigned to flights | RBS output | Every flight is treated alike, regardless of passengers |

## 3. Workflow Diagram

*Attach or paste a flowchart / swim lane diagram of the AS-IS process here (insert image after printing/exporting, or paste into this space in the digital copy).*

|  |
| --- |

## 4. Bottlenecks & Inefficiencies Identified

*Summarize the key weaknesses in the current workflow that the proposed system should address.*

| No joint optimization of the cascade: historic slots, the new-entrant split, year-round priority and the coordinator's heuristic allocation are applied in sequence, not optimized together. Fairness metric: fairness between airlines is not measured. Day-of delay rationing ignores passenger and fuel flow: Ration-by-Schedule works from scheduled arrival time, with equity adjustments between airlines. Built for equity, not passenger delay: every flight is treated alike, so a small regional jet and a widebody are handled the same and delay is not minimized in terms of people affected. |
| --- |

| 💡 REMINDER:  This document proves you understand the existing process before proposing a new one — required as Gate 0 evidence. |
| --- |

| PROBLEM & GOALS Step 4 of 7 — S0 Problem Definition & Need Identification *Stage S0 — Problem Definition **&** Need Identification **│  General**, Theme-Independent* |
| --- |

## 1. Observed Problems → Underlying Needs

*For every observed problem, state the evidence/source behind it, the underlying need it points to, and which stakeholder(s) it affects. Add rows as needed.*

| **Observed Problem** | **Evidence / Source** | **Underlying Need** | **Linked Stakeholder(s)** |
| --- | --- | --- | --- |
| Initial slot allocation uses rule-based heuristics without optimization. | Jorge, Ribeiro & Antunes (2021): the PSAM model beat coordinators' allocations on total and maximum displacement, with gains above 20% at Porto and Guarulhos. WASG (2020) sets the priority order that coordinators follow. | An allocator that applies the same hard rules and declared capacity while minimizing displacement. | Slot Coordinator, Airline Scheduler |
| Displacement and fairness between airlines are not handled together. | Zografos et al. (2012) and Zografos & Jiang (2019): bi-objective models that minimize displacement while pursuing fairness among airlines. | Allocation that reduces total and maximum displacement and reports a fairness measure across airlines. | Slot Coordinator, Airline Scheduler |
| Day-of delay rationing ignores passengers and fuel. | FAA Collaborative Decision Making (RBS): rations slots in proportion to each airline's original schedule. The goal-demand integer program gave results largely similar to compression on Newark and Los Angeles data. Neither approach weights flights by passengers. | Rationing that weights flights by the passengers they carry. | Passengers, Airline Scheduler, ATC |
| Passenger-weighted rationing could shift delay between airlines. | FAA CDM applies equity adjustments between airlines, so any change in rationing must be checked for fairness. | An airline-share constraint and a fairness metric to report the effect on each airline. | Airline Scheduler, Slot Coordinator |
| Delay is costly at scale. | EUROCONTROL Performance Review Report 2024: en-route air traffic flow management delay in Europe reached 22.4 million minutes, about €2.8 billion. | Lower flight delay and passenger delay, measured and compared against the baseline. | Passengers, Airline Scheduler, ATC |

## 2. Prioritization

*Rank the needs above by importance/urgency, and briefly justify the ranking.*

| **Priority** | **Underlying Need** | **Justification** |
| --- | --- | --- |
| 1 – Critical | Allocation that respects the hard rules and declared capacity | Historic slots are fixed first and capacity is declared as per-period movement limits; an allocation that breaks them cannot be used. |
| 2 – High | Lower total and maximum displacement, with fewer slots rejected | Displacement is the main measure on which the PSAM study beat coordinators' allocations (gains above 20%). |
| 3 – High | Fairness across airlines | Bi-objective models pursue fairness alongside displacement; the airline-share constraint stops delay shifting between airlines. |
| 4 – High | Passenger-weighted day-of delay rationing | RBS treats a small regional jet and a widebody alike, so delay is not minimized in terms of people affected. On the day the slots are runway-time pairs, so runway availability and assignment are part of this need. |
| 5 – Medium | Acceptable solver runtime on larger scenarios | Runtime may grow on larger scenarios; it is controlled by time bins, windows and displacement limits and reported honestly. |

## 3. Problem Statement

*State the single, concise computing problem this project solves — bounded, evidence-supported, and free of solution language.*

| Level 3 Airports face challenges allocating limited runway capacity and ground delay program rations landing slots strictly by each flight's scheduled arrival time and does not consider how many passengers are on board. Slots ignore passenger and fuel flow, so big passenger-heavy flights wait longer than small ones. The aim is to develop a constraint-based flight scheduling and resource allocation system that generates feasible schedules and performs passenger-weighted slot rationing on the day of operation, prioritizing flights based on passenger impact . |
| --- |

## 4. Project Objectives

*State 4–6 clear, measurable objectives this project aims to achieve, based on the needs above. Each should be specific enough to later map to a requirement or deliverable.*

| Generate, store and validate the airport scenario data: flights, airlines, passengers and runways. Build an integer-programming allocator that implements the same hard rules and declared capacity. Implement standard RBS and a passenger-weighted RBS to reassign runway-time slots when capacity drops. Compare standard RBS and passenger-weighted RBS on total flight delay, total passenger delay, delay absorbed by each airline, maximum single-flight delay, runway utilization and runtime. |
| --- |

| 💡 REMINDER:  Every need and objective here should map forward into a Functional or Non-Functional Requirement in S1 — keep this page for your Requirements Traceability Matrix later. |
| --- |

| WHAT'S INCLUDED Step 5 of 7 — S0 Problem Definition & Need Identification *Stage S0 — Problem Definition **&** Need Identification │ General, Theme-Independent* |
| --- |

## 1. In-Scope

*List what the system WILL do / include within this semester's project.*

| **#** | **In-Scope Item** |
| --- | --- |
| 1 | Single-airport scheduling of flights onto runways and time slots, using synthetic data. |
| 2 | Standard RBS and passenger-weighted RBS (an assignment problem with an airline-share constraint), where each slot is a runway-time pair. |
| 3 | Metrics: total flight delay, total passenger delay, delay absorbed by each airline, maximum single-flight delay, runway utilization, runtime. |
| 4 | Dashboard that compares standard RBS and passenger-weighted RBS results |

## 2. Out-of-Scope

*List what the system explicitly will NOT do / include — this prevents scope creep later.*

| **#** | **Out-of-Scope Item** | **Reason for Exclusion** |
| --- | --- | --- |
| 1 | Multi-airport or network-level slot allocation | The project is limited to a single airport, which also keeps the model small enough to solve. |
| 2 | Real-time or live operational data | The project uses synthetic or public data; live airport data is not available. |
| 3 | Aircraft routing and rotations | The project allocates slots and day-of delay, not complete aircraft rotations. |
| 4 | Automatic negotiation or approval of schedule changes with airlines, coordinators or ATC | The project produces and compares allocations; it does not negotiate or approve changes with external parties or systems. |

## 3. Assumptions

*List anything assumed to be true for planning purposes (e.g., available data, user access, environment).*

| One airport, with synthetic data. Passengers are estimated as seats × load factor (85% is used in the Guarulhos study) Each flight can be delayed by at most a maximum accepted amount. The airport has a fixed set of arrival runways, each with a declared rate. |
| --- |

## 4. Constraints

*List known limitations — time, team size, technology, data availability, etc.*

| Lack of access to live flight schedules, passenger counts, and runway status limits real-time validation and operational deployment of the system. Ensuring that synthetically generated flight data realistically represents airport operations and adheres to the required scheduling constraints. Balancing passenger delay minimization with flight schedule deviation while satisfying all hard operational constraints. |
| --- |

| 💡 REMINDER:  A clear Out-of-Scope list is just as important as In-Scope — reviewers will check both at Gate 0. |
| --- |

| CAN WE DO THIS Step 6 of 7 — S0 Problem Definition & Need Identification *Stage S0 — Problem Definition **&** Need Identification │ General, Theme-Independent* |
| --- |

## 1. Technical Feasibility

*Assess whether the team has (or can acquire) the technical skills, tools, and technology needed.*

| **Aspect** | **Assessment** | **Justification** |
| --- | --- | --- |
| Required Technical Skills | Feasible | A scheduling model and an RBS simulator are within the team's skills (DAA, OOP, DBMS, WT). |
| Technology Availability | Feasible | Integer programming, a database and a web dashboard are readily available for the prototype. |
| Data Availability | Feasible | Synthetic data, calibrated to public schedule patterns, removes the dependence on confidential airport data. |
| System Development | Feasible | A single-airport scheduler with runways, the RBS variants and a comparison dashboard can be built and tested within a semester. |
| Project Complexity | Manageable | The work builds on published methods (PSAM, bi-objective models, RBS) and does not claim to introduce the idea. Runway allocation keeps day-of rationing an assignment problem when runways are independent, which the Hungarian method solves exactly; wake-turbulence separation would need CP-SAT or a MILP. Solver runtime may grow on larger scenarios and is controlled with time bins, windows and displacement limits. |

## 2. Operational Feasibility

*Assess whether the proposed system will realistically work within the target environment/users.*

| **Aspect** | **Assessment** | **Justification** |
| --- | --- | --- |
| 1. User Adoption | Feasible within scope | Slot coordinators and airline schedulers can review baseline and optimized results side by side on the dashboard. |
| 2. Workflow Integration | Limited by scope | Standard RBS follows current ground delay program practice so results are comparable with the current workflow; real deployment and live integration are out of scope. |
| 3. Scenario Handling | Feasible within scope | Five runway-based disruption scenarios, from low to extreme, are evaluated. |
| 4. Reliability & Decision Support | Feasible within scope | The baseline is validated against hand-worked cases, and displacement, fairness, delay and runtime are reported for each method. |

## 3. Time Feasibility

*Assess whether the scope is achievable within the semester timeline (15 weeks).*

| **Aspect** | **Assessment** | **Justification** |
| --- | --- | --- |
| 1. Requirements & Problem Analysis | Feasible | The first weeks can be used to finalize requirements, the hard rules and declared capacity, the scenarios and the metrics. |
| 2. System Design & Development | Feasible | Work can be divided among four members across the scheduling model, the RBS variants, the data store and the dashboard. |
| 3. Integration & Testing | Feasible | Components can be integrated and tested with hand-worked examples and the evaluation scenarios. |
| 4. Final Evaluation & Documentation | Feasible | The remaining weeks can be used for sensitivity tests on the scenarios, comparison of results, documentation and the final demonstration. |

## 4. Resource Feasibility

*Assess team size, skill distribution, and access to any needed data/hardware/software.*

| **Aspect** | **Assessment** | **Justification** |
| --- | --- | --- |
| Team Size & Skills | Feasible | Four members with skills in DAA, OOP, DBMS and WT cover the optimization model, the simulator, the data storage and the dashboard. |
| Data | Feasible | Synthetic or public data, calibrated to public schedule patterns, is sufficient; no confidential data is needed. |
| Software | Feasible | An integer-programming solver, a database and standard web tools are readily available. |
| Computing | Manageable | Solver runtime may grow on larger scenarios; time bins, windows and displacement limits shrink the model. |

## 5. Overall Feasibility Conclusion

*State a clear go / go-with-modifications / no-go conclusion, with reasoning.*

| It builds on published work (PSAM, bi-objective models, RBS), so the project does not claim to introduce the idea. Flights, runways and RBS form one connected design: the scheduling model produces the schedule, and RBS reassigns runway-time slots when capacity drops. Synthetic data removes the dependence on confidential airport data. Real deployment and live integration are out of scope. |
| --- |

| 💡 REMINDER:  Feasibility must be realistic, not optimistic — reviewers will check this against your stated scope and timeline. |
| --- |

| WHAT COULD GO WRONG Step 7 of 7 — S0 Problem Definition & Need Identification *Stage S0 — Problem Definition **&** Need Identification │ General, Theme-Independent* |
| --- |

## 1. Project-Level Risks

*Identify risks that could affect the project at this early stage — technical, resource, scope, or timeline related. Add rows as needed.*

| **Risk ID** | **Risk Description** | **Category** | **Likelihood** | **Impact** | **Mitigation Strategy** |
| --- | --- | --- | --- | --- | --- |
| R1 | Solver is too slow on larger scenarios. | Technical | M | H | Use time bins, windows and displacement limits to shrink the model, and report runtime honestly. |
| R2 | Scenario parameters (runway rates and closures) give unrealistic or trivial results. | Technical | M | M | Calibrate scenarios to public schedule patterns and run sensitivity tests. |
| R3 | Synthetic data is unrealistic. | Data | M | M | Calibrate the synthetic data to public schedule patterns. |
| R4 | Passenger-weighted RBS shifts delay between airlines. | Technical | M | M | Add the airline-share constraint and report the fairness metric. |
| R5 | Scope creep. | Scope | M | H | Keep to a single airport, flights, runways and RBS, and no real-time features. |
| R6 | Adding runway separation makes the day-of model too large for the exact assignment method. | Technical | M | M | Start with independent runways (assignment problem, Hungarian method) and add separation with CP-SAT only if required. |

## 2. Risk Owner Summary

*For each risk above, note which team member is responsible for monitoring it (optional but recommended).*

| **Team Member** | **Assigned Risks** |
| --- | --- |
| Abhay – Scheduling & Optimization | R1 – Solver too slow on larger scenarios R6 – Runway separation makes the model too large |
| Sumit – UI & Evaluation | R2 – Scenario parameters give unrealistic results |
| Pranav – Data & Backend | R3 – Synthetic data is unrealistic |
| Ayaan – Constraint & Conflict Handling | R4 – Passenger-weighted RBS shifts delay between airlines |
| All Members / Team Lead | R5 – Scope creep |

| 💡 REMINDER:  This is an INITIAL register — it will be revisited and expanded at later gates as the project matures. |
| --- |