# Gate 0 Presentation

## Slide 1

Theme 03 – Constraint-based Timetable Scheduling System
Artefact: Flight Scheduling And Resource Allocation System
Team 13
| Name | Roll no | USN |
| --- | --- | --- |
| Pranav T Chinchane | 158 | 01FE24BCS125 |
| Abhay D Shinde | 163 | 01FE24BCS130 |
| Sumit Patil | 103 | 01FE24BCS003 |
| Ayaan Mohsin | 157 | 01FE24BCS124 |

Under the guidance of : Prof. Vidya Handur

## Slide 2: THE CURRENT SITUATION

- Airport capacity at the Level 3 airports is allocated through slot coordination with WASG (World Airport Slot Guidelines) rule-based heuristics and Airports face challenges allocating limited runway capacity.
- On the day of Operation, a ground delay program called Ration by Schedule (RBS) rations landing slots strictly by each flight's scheduled arrival time and does not consider how many passengers are on board.

## Slide 3: AS-IS WORKFLOW

*[Workflow diagram — image-based, not convertible to text]*

## Slide 4: EXISTING SYSTEM LIMITATIONS

- No optimization in the initial allocation.
- Day-of delay rationing ignores passengers and fuel.
- Coordinators typically use heuristics with software that has no optimization capability.
- The US ground delay program rations arrival slots by scheduled arrival time, with some equity adjustments between airlines. A small regional jet and a widebody are treated alike, so delay is not minimized in terms of people affected.

## Slide 5: PROBLEM STATEMENT

- Background
- What goes wrong
- Our aim
- Level 3 Airports face challenges allocating limited runway capacity and ground delay program rations landing slots strictly by each flight's scheduled arrival time and does not consider how many passengers are on board.
- Slots ignore passenger and fuel flow, so big passenger-heavy flights wait longer than small ones.
- To develop a constraint-based flight scheduling and resource allocation system that generates feasible schedules and, on the day of operation, performs passenger-weighted slot rationing, prioritizing flights based on passenger impact.

> **Speaker notes:** Walk through the flow left to right: how ground delay programs work today, why scheduled-arrival-time rationing causes problems (the jet figures are illustrative), and the optimization-based approach being tested.

## Slide 6: FOUNDATIONAL COURSES

- DAA: Greedy technique, optimal search, assignment problem, time complexity analysis, space complexity analysis.
- DMS: Sets, parameters, decision variables, predicate logic, objective functions, logical constraints, integer programming.
- DBMS: Relational Database Schema, primary keys and foreign keys, SQL queries, integrity constraints.
- WT: HTTP, APIs, backend database connectivity, web security.
- SE: Requirements Engineering, Verification and Validation, version control, Risk Management.

## Slide 7: STAKEHOLDERS

- Primary Stakeholders
- Secondary Stakeholders
- Slot Coordinator
- Airline Scheduler
- Passengers
- Air Traffic Control(ATC)

## Slide 8: EVIDENCE

- WASG (IATA/ACI/WWACG, 1st ed., 2020): Global standard for Level 3 airports. It sets the priority order: historic slots, then the slot pool split between new entrants and others. It also sets the 80/20 use-it-or-lose-it rule and the additional criteria.
- Jorge, Ribeiro & Antunes (2021), J. Air Transport Management 93: The PSAM model beat coordinators' allocations on total and maximum displacement, with gains above 20% at Porto and Guarulhos. The authors say their tool is not yet ready for independent use by coordinators.
- Zografos et al. (2012) and Zografos & Jiang (2019): Bi-objective models that minimize displacement while pursuing fairness among airlines.
- FAA Collaborative Decision Making (RBS): Rations slots in proportion to each airline's original schedule. The goal-demand integer program gave results largely similar to compression on Newark and Los Angeles data. Neither approach weights flights by passengers.
- EUROCONTROL Performance Review Report 2024: En-route air traffic flow management delay in Europe reached 22.4 million minutes, about €2.8 billion

## Slide 9: OBJECTIVES

- Generate, store and validate the airport scenario data: flights, airlines, and runways.
- Build an integer-programming allocator that implements the same hard rules and declared capacity.
- Implement standard RBS and a passenger-weighted RBS to reassign runway-time slots when capacity drops.
- Compare standard RBS and passenger-weighted RBS on total flight delay, total passenger delay, delay absorbed by each airline, maximum single-flight delay, runway utilization and runtime.

## Slide 10: SCOPE

- In-Scope Item:
- Single-airport scheduling of flights onto runways and time slots, using synthetic data.
- Standard RBS and passenger-weighted RBS (an assignment problem with an airline-share constraint), where each slot is a runway-time pair.
- Metrics: total flight delay, total passenger delay, delay absorbed by each airline, maximum single-flight delay, runway utilization, runtime.
- Dashboard that compares standard RBS and passenger-weighted RBS results.

## Slide 11: SCOPE

- Out-Scope Item:
- Multi-airport or network-level slot allocation
- Real-time or live operational data
- Aircraft routing and rotations
- Automatic negotiation or approval of schedule changes with airlines, coordinators or ATC

## Slide 12: ASSUMPTIONS & CONSTRAINTS

- Assumptions
- One airport, with synthetic data.
- Passengers are estimated as seats × load factor (85% is used in the Guarulhos study)
- Each flight can be delayed by at most a maximum accepted amount.
- The airport has a fixed set of arrival runways, each with a declared rate.

## Slide 13: ASSUMPTIONS & CONSTRAINTS

- Constraints:
- Lack of access to live flight schedules, passenger counts, and runway status limits real-time validation and operational deployment of the system.
- Ensuring that synthetically generated flight data realistically represents airport operations and adheres to the required scheduling constraints.
- Balancing passenger delay minimization with flight schedule deviation while satisfying all hard operational constraints.

## Slide 14

- Over-all Feasibility
- The project is feasible as a semester prototype. A single airport, a scheduling model and an RBS simulator are within the team's skills (DAA, OOP, DBMS, WT).
- It builds on published work (PSAM, bi-objective models, RBS), so the project does not claim to introduce the idea.
- Flights, runways and RBS form one connected design: the scheduling model produces the schedule, and RBS reassigns runway-time slots when capacity drops.
- Synthetic data removes the dependence on confidential airport data.
- Real deployment and live integration are out of scope.

## Slide 15: RISK MANAGEMENT

- Solver is too slow on larger scenarios.
- Use time bins, windows and displacement limits to shrink the model, and report runtime honestly.
- Scenario parameters (runway rates and closures) give unrealistic or trivial results.
- Calibrate scenarios to public schedule patterns and run sensitivity tests.
- Synthetic data is unrealistic.
- Calibrate the synthetic data to public schedule patterns.
- Passenger-weighted RBS shifts delay between airlines.
- Add the airline-share constraint and report the fairness metric.
- Scope creep.
- Keep to a single airport, flights, runways and RBS, and no real-time features.

## Slide 16

Thank You

