# FR-C1 — Complexity Analysis of the E3 Rationing Algorithms

Code: `services/e3_rationing/rationing.py`. Definitions follow PRD §5.1 and §9.

## Notation

| Symbol | Meaning |
|---|---|
| N | Flights in the scenario |
| R | Runways |
| T | Time bins from the first event bin to the last usable bin (latest arrival + max delay) |
| b | Bin length in minutes (default 15) |
| D | Maximum delay in minutes (default 120) |
| F | **Affected** flights: baseline flights in a reduced bin of the event runway |
| S | Free **unit slots** from the first event bin onwards: Σ over (runway, bin) of reduced capacity minus unaffected flights already there |
| B | Runway-bins that hold at least one free unit slot (B ≤ R·T, B ≤ S) |
| A | Airlines |
| k | Eligible runway-bins per flight: k ≤ R·(⌈D/b⌉ + 1), i.e. ≤ 9R with the defaults |

Usually F ≪ S: only the flights in the disrupted runway-hours are re-planned, while slots stay free across the rest of the day.

## Step 0 — Preparation (`prepare`)

1. Sort the baseline by flight id and classify each flight as affected or unaffected, counting the used capacity per (runway, bin) in a hash map: **O(N log N)**.
2. Build the unit-slot list, bin by bin and then runway by runway, so the list is already in (bin, runway) order: **O(R·T + S)**.
3. Sort the affected flights by (scheduled arrival, flight number): **O(F log F)**.

Time **O(N log N + R·T + S)**, space **O(N + S)**.

## Step 1 — Standard RBS (`standard_rbs`), greedy

For each affected flight in arrival order, scan the unit-slot list from the start and take the first slot that is free and eligible (slot not before the arrival, delay ≤ D).

- **Correctness of the order.** The unit-slot list is sorted by (bin, runway), so the first free eligible slot is the earliest bin with the lowest runway id, as FR-05 requires. Flights are handled strictly in scheduled-arrival order, so an earlier flight is never beaten to a slot by a later one.
- **Time.** Each flight scans at most S slots, and the eligibility test is O(1): **O(F·S)**, plus O(F log F) for the sort in step 0.
- **Space.** One boolean per unit slot: **O(S)**.

The scan could be reduced to O((F + S) log S) with a pointer per bin or a balanced tree of free slots. That is not needed at this size: the measured time is under 10 ms (see the measurements below).

## Step 2 — Passenger-weighted RBS (`weighted_rbs`), assignment problem

**Model.** A rectangular cost matrix C with F rows (affected flights) and S + F columns: S unit slots plus one dummy "unassigned" column per flight.

| Entry | Cost |
|---|---|
| Eligible slot j for flight i | p_i · delay(i, j) |
| Ineligible slot | forbidden (10¹⁵) |
| Any dummy column | BIG · p_i, with BIG = 10·D |

The dummy columns make a complete assignment always possible, so the problem is never infeasible. Because BIG > D, placing a flight always costs less than leaving it unassigned. Among the flights that cannot all be placed, the ones with fewer passengers are left out first.

**Solver.** `scipy.optimize.linear_sum_assignment` uses a shortest-augmenting-path method (Jonker–Volgenant family), which is a modern form of the Hungarian algorithm. It returns a **proven** minimum-cost assignment.

| | Complexity |
|---|---|
| Building C | O(F·(S + F)) |
| Solving, square n × n | O(n³) |
| Solving, rectangular F × M with F ≤ M = S + F | O(F²·M) = **O(F²·(S + F))**: F augmentations, each a Dijkstra-style O(F·M) pass over the matrix |
| Space | **O(F·(S + F))** for the dense matrix |

**Why the Hungarian method and not greedy.** Greedy by passengers ("biggest aircraft first") is not optimal: a large flight can take a slot that a smaller flight needed, and push that smaller flight much further back. The assignment formulation is exact for minimizing Σ pᵢ·dᵢ.

## Step 3 — Share check, O(F + A)

Count each airline's delay minutes over the affected, assigned flights for both methods. Then compute the largest change in any airline's share (`common/fairness.py`). If it is within the tolerance (default 5 pp), the Hungarian result is used and the work is done.

## Step 4 — Share-constrained model (`share_constrained`), runs only when step 3 fails

The airline-share rule is a **side constraint**. With it, the problem is no longer a pure assignment problem: it loses the totally unimodular structure that makes the LP relaxation integral. The model is therefore solved as an integer program with SCIP (branch-and-bound).

**Size.** Unit slots in the same runway-bin are interchangeable, so there is one binary variable per (flight, runway-bin) instead of per (flight, unit slot). This removes the slot symmetry that made the first version hit its time limit.

| | Count |
|---|---|
| Variables | V ≤ F·k + F ≤ F·(9R + 1) |
| Constraints | F (one slot each) + B (bin capacity) + 2A (share bounds) |

**Time.** The problem is NP-hard in general: an assignment problem with extra linear side constraints. Branch-and-bound visits **O(2^V) nodes in the worst case**, and each node solves an LP in polynomial time. In practice:

- The standard-RBS solution always meets the share rule (its shift is 0). It is given to SCIP as a starting hint, so a feasible incumbent exists from the first node.
- The LP bound is tight, because the relaxation is close to an assignment polytope. Most runs close at the root or after a few nodes.
- A **node limit** (200,000) bounds the work deterministically, and a 20 s clock limit is a backstop. At a limit, the best solution found (or standard RBS) is returned with a flag.

**Space.** O(V + F + B + A) for the model, plus the solver's search tree.

## Step 2a — Distance-based exemptions [A1] (only when exemptions are on)

Runs between step 0 and step 1 (PRD §5.2).

1. **Split** (`split_exempt`). Each affected flight is exempt if its final leg had departed by the announcement time, or if that leg is longer than the exemption radius. One pass: **O(F)**.
2. **Exempt-first placement** (`place_exempt`). This is the standard-RBS greedy on the X exempt flights, with the maximum airborne delay as the limit. A flight with no slot is diverted. Time **O(X log X + X·S)**; removing the used slots is O(S).
3. **The held flights** (H = F − X) then go through steps 1–4 on the slots that remain. Both methods share the exempt placements, so the Hungarian matrix shrinks to H × (S' + H), with S' = S − (X − diverted).
4. **Share-constrained step.** The exempt flights' delay enters D_a and D_tot as fixed amounts. The model has the same size bound, with H in place of F.

Exemptions add at most O(F + X·S) and make the expensive steps smaller, so the overall bound below still holds. Measured on seed 42, closing the busiest runway for 3 h from the busiest hour:

| Flights | Runways | Exemptions | F (affected) | X (exempt) | Diverted | Std pax-min | Wgt pax-min | Whole E3 call (ms) |
|---|---|---|---|---|---|---|---|---|
| 200 | 2 | off | 48 | 0 | 0 | 214,363 | 147,836 | 343 |
| 200 | 2 | on | 48 | 18 | 0 | 221,020 | 190,180 | 56 |
| 400 | 3 | off | 66 | 0 | 0 | 381,495 | 293,777 | 120 |
| 400 | 3 | on | 66 | 32 | 0 | 406,807 | 383,230 | 9 |
| 800 | 5 | off | 71 | 0 | 0 | 461,982 | 410,705 | 46 |
| 800 | 5 | on | 71 | 32 | 10 | 298,828 | 291,922 | 21 |

- **Exemptions shrink the saving.** Exempt flights are placed in arrival order in both methods, so weighted RBS has fewer flights to reorder. For 200 flights, the passenger-delay saving drops from 31% to 14%.
- **Diverted flights are left out of the delay sums**, as unassigned flights are. That is why the 800-flight totals fall when 10 flights are diverted. Compare the methods together with the diverted counts.
- **E3 gets faster with exemptions on**, because the Hungarian and share-constrained steps work on fewer flights.

## Overall

| Step | Time | Space |
|---|---|---|
| Preparation | O(N log N + R·T + S) | O(N + S) |
| Standard RBS | O(F log F + F·S) | O(S) |
| Weighted RBS | O(F²·(S + F)) | O(F·(S + F)) |
| Exemptions [A1] (when on) | O(F + X log X + X·S) | O(F + S) |
| Share check | O(F + A) | O(A) |
| Share-constrained (only when needed) | Exponential worst case, capped by a node limit | O(F·k + B + A) |

Without step 4, E3 runs in polynomial time, and the Hungarian step dominates: **O(N log N + F²·(S + F))**.

## Measured runtimes

Seed 42, 5 airlines, max delay 120 min, tolerance 5 pp. The event closes the busiest runway for 3 h from the busiest hour. Measured on one laptop core; the numbers are indicative only.

| Flights | Runways | E2 baseline (ms) | F (affected) | S (free unit slots) | Standard RBS (ms) | Hungarian (ms) | Weighted result | Whole E3 call (ms) |
|---|---|---|---|---|---|---|---|---|
| 100 | 1 | 69 | 40 | 416 | 9.5* | 13.0 | Hungarian, within tolerance | 23 |
| 200 | 2 | 233 | 48 | 733 | 0.1 | 26.3 | Share-constrained SCIP, optimal | 938 |
| 400 | 3 | 944 | 66 | 970 | 0.2 | 44.6 | Share-constrained SCIP, optimal | 316 |
| 800 | 5 | 4,465 | 71 | 1,655 | 0.3 | 96.8 | Hungarian, within tolerance | 66 |

\* The first call includes Python and NumPy warm-up.

- **Hungarian.** The time grows with F·(S + F), roughly as the analysis predicts. It stays under 0.1 s even at 800 flights.
- **Share-constrained step.** This step dominates whenever it is needed (about 0.3–1 s here). Every run above still reached a **proven optimum**, well inside the limits.
- **The 5-scenario evaluation** (`results/disruption_eval.md`): every run met the tolerance (largest shift 4.97 pp), with 0 verifier violations.
