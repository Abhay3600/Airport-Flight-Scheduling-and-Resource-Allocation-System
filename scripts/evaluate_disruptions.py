"""FR-S1: evaluate the 5 runway-disruption levels (PRD §5) on synthetic scenarios.

Runs the real engines in-process (E1 generator -> E2 baseline -> E3 standard + weighted RBS ->
E4 verifier + metrics). No servers and no database are needed.

Each disruption hits one runway, starting at the scenario's busiest clock hour:
    L1  75% of declared rate for 1 h
    L2  50% for 1 h
    L3  25% for 1 h
    L4  closed for 1 h
    L5  closed for 3 h
The runway hit is the one carrying the most baseline flights in that hour (lowest id on a tie).

Exemption sweep [A1]: one level (default L5) is re-run with distance-based exemptions off, then on at
each exemption distance in --radii, with the announce lead and airborne limit held fixed.

    uv run python scripts/evaluate_disruptions.py                 # demo size, seeds 42 1 2 3 4
    uv run python scripts/evaluate_disruptions.py --seeds 42 --flights 300
    uv run python scripts/evaluate_disruptions.py --sweep-level L4 --radii 0 750 1500

Writes results/disruption_eval.json and results/disruption_eval.md.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from services.common import geo  # noqa: E402
from services.common.models import (  # noqa: E402
    Airline,
    Airport,
    CapacityEvent,
    Flight,
    FlightLeg,
    RationRequest,
    Runway,
    Scenario,
    ScenarioInput,
    SolveRequest,
)
from services.e1_scenario.generator import generate  # noqa: E402
from services.e2_model.model import solve  # noqa: E402
from services.e3_rationing.rationing import ration  # noqa: E402
from services.e4_orchestrator import metrics  # noqa: E402
from services.e4_orchestrator.verifier import exempt_ids, verify  # noqa: E402

LEVELS = (  # (code, label, fraction of declared rate, duration in minutes)
    ("L1", "75% for 1 h", 0.75, 60),
    ("L2", "50% for 1 h", 0.50, 60),
    ("L3", "25% for 1 h", 0.25, 60),
    ("L4", "Closed for 1 h", 0.0, 60),
    ("L5", "Closed for 3 h", 0.0, 180),
)


def build_scenario(inp: ScenarioInput) -> Scenario:
    """The E1 generator's output as the shared Scenario model, with ids as E1 would assign them."""
    g = generate(inp)
    return Scenario(
        scenario_id=1, seed=inp.seed, n_flights=inp.n_flights, n_airlines=inp.n_airlines, n_runways=inp.n_runways,
        load_factor=inp.load_factor, historic_share=inp.historic_share, bin_minutes=inp.bin_minutes,
        day_start=inp.day_start, day_end=inp.day_end, dataset_hash=g.dataset_hash, created_at="evaluation",
        identical_to=None, event_count=0, run_count=0,
        airlines=[Airline(airline_id=i + 1, airline_code=a.code, airline_name=a.name) for i, a in enumerate(g.airlines)],
        runways=[Runway(runway_id=i + 1, runway_name=r.name, declared_rate=r.declared_rate) for i, r in enumerate(g.runways)],
        flights=[
            Flight(flight_id=i + 1, airline_id=f.airline_index + 1, flight_number=f.flight_number,
                   scheduled_arrival=f.scheduled_arrival, seats=f.seats, passengers=f.passengers, historic=f.historic,
                   legs=[FlightLeg(leg_no=x.leg_no, from_airport=x.from_airport, to_airport=x.to_airport,
                                   distance_km=x.distance_km, dep_time=x.dep_time, arr_time=x.arr_time) for x in f.legs])
            for i, f in enumerate(g.flights)
        ],
        events=[],
        hub=g.hub,
        airports=[Airport(airport_id=a.airport_id, code=a.code, name=a.name, lat_e6=a.lat_e6, lon_e6=a.lon_e6)
                  for a in geo.AIRPORTS if any(a.code in (x.from_airport, x.to_airport) for f in g.flights for x in f.legs)],
    )


def busiest_hour(s: Scenario) -> int:
    """Start minute of the clock hour with the most scheduled arrivals (earliest on a tie)."""
    counts = Counter(f.scheduled_arrival // 60 for f in s.flights)
    hour = min(counts, key=lambda h: (-counts[h], h))
    return max(hour * 60, s.day_start)


def target_runway(s: Scenario, baseline, start: int) -> int:
    counts = Counter(e.runway_id for e in baseline if e.slot_start is not None and start <= e.slot_start < start + 60)
    return min((r.runway_id for r in s.runways), key=lambda rid: (-counts.get(rid, 0), rid))


def summarise(s: Scenario, entries, event, runtime_ms: int, max_delay: int, is_rbs: bool,
              affected=frozenset(), exempt=frozenset(), max_airborne_delay: int | None = None) -> dict:
    m = metrics.compute(s, entries, event, runtime_ms, affected, exempt)
    v = verify(s, entries, max_delay, event, allow_unassigned=is_rbs, exempt=exempt, max_airborne_delay=max_airborne_delay)
    out = {
        "total_flight_delay": m.total_flight_delay,
        "total_passenger_delay": m.total_passenger_delay,
        "max_flight_delay": m.max_flight_delay,
        "runway_utilization": m.runway_utilization,
        "runtime_ms": m.runtime_ms,
        "unassigned_count": m.unassigned_count,
        "unassigned_passengers": m.unassigned_passengers,
        "delay_per_airline": {str(k): d for k, d in sorted(m.delay_per_airline.items())},
        "violations": [x.rule_code for x in v],
    }
    if affected:
        out |= {"exempt_count": m.exempt_count, "diverted_count": m.diverted_count,
                "ground_delay": m.ground_delay, "airborne_delay": m.airborne_delay,
                "delay_per_band": m.delay_per_band}
    return out


def sweep(s: Scenario, baseline, ev: CapacityEvent, max_delay: int, tolerance: float,
          radii: list[int], announce_lead: int, max_airborne_delay: int) -> list[dict]:
    """Re-run one disruption with exemptions off, then on at each exemption distance [A1]."""
    rows = []
    for radius in [None, *radii]:
        on = radius is not None
        req = RationRequest(scenario=s, baseline=baseline, event=ev, max_delay=max_delay, fairness_tolerance=tolerance,
                            exemptions=on, announce_lead=announce_lead,
                            exemption_radius_km=radius if on else 1000, max_airborne_delay=max_airborne_delay)
        rr = ration(req)
        affected = set(rr.affected_flight_ids)
        # The checks work the exempt set out again from the scenario, as E4 does, rather than trusting E3's list.
        exempt = exempt_ids(s, baseline, ev, announce_lead, radius) if on else set()
        limit = max_airborne_delay if on else None
        std = summarise(s, rr.standard.entries, ev, rr.standard.runtime_ms, max_delay, True, affected, exempt, limit)
        wgt = summarise(s, rr.weighted.entries, ev, rr.weighted.runtime_ms, max_delay, True, affected, exempt, limit)
        rows.append({
            "radius_km": radius, "affected_count": len(affected),
            "exempt_agrees": exempt == set(rr.exempt_flight_ids),
            "standard_rbs": std, "weighted_rbs": wgt,
            "airline_share_shift": metrics.airline_share_shift(s, rr.standard.entries, rr.weighted.entries, affected),
            "weighted_status": rr.weighted.solver_status,
        })
    return rows


def evaluate(inp: ScenarioInput, max_delay: int, tolerance: float, historic_weight: float,
             sweep_level: str = "L5", radii: tuple[int, ...] = (), announce_lead: int = 60,
             max_airborne_delay: int = 60) -> dict:
    s = build_scenario(inp)
    sol = solve(SolveRequest(scenario=s, max_delay=max_delay, historic_weight=historic_weight))
    if sol.status != "OPTIMAL":
        return {"seed": inp.seed, "baseline_status": sol.status, "reason": sol.reason, "levels": []}
    start = busiest_hour(s)
    rid = target_runway(s, sol.entries, start)
    rate = next(r.declared_rate for r in s.runways if r.runway_id == rid)

    out = {
        "seed": inp.seed,
        "dataset_hash": s.dataset_hash,
        "hub": s.hub,
        "declared_rates": {r.runway_name: r.declared_rate for r in s.runways},
        "baseline_status": sol.status,
        "baseline": summarise(s, sol.entries, None, sol.runtime_ms, max_delay, is_rbs=False),
        "event_runway": next(r.runway_name for r in s.runways if r.runway_id == rid),
        "event_start": start,
        "levels": [],
    }
    for code, label, frac, minutes in LEVELS:
        ev = CapacityEvent(event_id=1, runway_id=rid, start_time=start, end_time=start + minutes,
                           reduced_rate=int(rate * frac), reason=label)
        rr = ration(RationRequest(scenario=s, baseline=sol.entries, event=ev, max_delay=max_delay, fairness_tolerance=tolerance))
        affected = set(rr.affected_flight_ids)
        std = summarise(s, rr.standard.entries, ev, rr.standard.runtime_ms, max_delay, is_rbs=True)
        wgt = summarise(s, rr.weighted.entries, ev, rr.weighted.runtime_ms, max_delay, is_rbs=True)
        wgt["airline_share_shift"] = metrics.airline_share_shift(s, rr.standard.entries, rr.weighted.entries, affected)
        wgt["solver_status"], wgt["flags"] = rr.weighted.solver_status, rr.weighted.flags
        out["levels"].append({
            "level": code, "label": label, "reduced_rate": ev.reduced_rate, "start": ev.start_time, "end": ev.end_time,
            "affected_count": len(affected), "standard_rbs": std, "weighted_rbs": wgt,
        })
        print(f"  seed {inp.seed} {code} {label:<15} affected {len(affected):>3}  "
              f"pax-delay std {std['total_passenger_delay']:>7}  wgt {wgt['total_passenger_delay']:>7}  "
              f"shift {wgt['airline_share_shift']:>5} pp")
        if code == sweep_level and radii:
            out["exemption_sweep"] = {"level": code, "label": label,
                                      "rows": sweep(s, sol.entries, ev, max_delay, tolerance, list(radii),
                                                    announce_lead, max_airborne_delay)}
            for row in out["exemption_sweep"]["rows"]:
                print(f"    sweep {'off' if row['radius_km'] is None else str(row['radius_km']) + ' km':>8}  "
                      f"exempt {row['weighted_rbs'].get('exempt_count', 0):>3}  "
                      f"diverted {row['weighted_rbs'].get('diverted_count', 0):>2}  "
                      f"pax-delay wgt {row['weighted_rbs']['total_passenger_delay']:>7}")
    return out


def hhmm(m: int) -> str:
    return f"{m // 60:02d}:{m % 60:02d}"


def pct(std: int, wgt: int) -> str:
    return "–" if std == 0 else f"{(std - wgt) / std * 100:.1f}%"


def write_markdown(path: Path, report: dict) -> None:
    p = report["parameters"]
    lines = [
        "# FR-S1 — Runway-disruption evaluation",
        "",
        f"Generated by `scripts/evaluate_disruptions.py` on {report['generated_at'][:10]}.",
        "",
        f"Scenario: {p['flights']} flights, {p['airlines']} airlines, {p['runways']} runways. "
        f"Max delay {p['max_delay']} min, fairness tolerance {p['tolerance']} pp, historic weight {p['historic_weight']}.",
        "Each disruption hits the runway with the most baseline flights in the busiest hour, starting at that hour.",
        "Passenger-delay saving = (standard − weighted) ÷ standard. Unassigned flights are left out of the delay sums (PRD §5.1).",
        "",
    ]
    for r in report["results"]:
        if not r["levels"]:
            lines += [f"## Seed {r['seed']}", "", f"Baseline {r['baseline_status']}: {r.get('reason')}", ""]
            continue
        lines += [
            f"## Seed {r['seed']} — event on {r['event_runway']} from {hhmm(r['event_start'])}",
            "",
            f"Declared rates: {', '.join(f'{k} {v}/h' for k, v in r['declared_rates'].items())}. "
            f"Baseline: {r['baseline']['total_flight_delay']} flight-min, {r['baseline']['total_passenger_delay']} pax-min, "
            f"{len(r['baseline']['violations'])} violations.",
            "",
            "| Level | Disruption | Affected | Std pax-min | Wgt pax-min | Saving | Std flight-min | Wgt flight-min "
            "| Std max | Wgt max | Unassigned std / wgt (pax) | Share shift (pp) | Violations | Wgt status |",
            "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
        ]
        for lv in r["levels"]:
            s, w = lv["standard_rbs"], lv["weighted_rbs"]
            viol = len(s["violations"]) + len(w["violations"])
            lines.append(
                f"| {lv['level']} | {lv['label']} | {lv['affected_count']} | {s['total_passenger_delay']} | {w['total_passenger_delay']} "
                f"| {pct(s['total_passenger_delay'], w['total_passenger_delay'])} | {s['total_flight_delay']} | {w['total_flight_delay']} "
                f"| {s['max_flight_delay']} | {w['max_flight_delay']} "
                f"| {s['unassigned_count']} ({s['unassigned_passengers']}) / {w['unassigned_count']} ({w['unassigned_passengers']}) "
                f"| {w['airline_share_shift']} | {viol} | {w['solver_status']} |"
            )
        lines.append("")

    lines += ["## Average over seeds", "",
              "| Level | Disruption | Mean affected | Mean std pax-min | Mean wgt pax-min | Mean saving | Max share shift (pp) |",
              "|---|---|---|---|---|---|---|"]
    done = [r for r in report["results"] if r["levels"]]
    for i, (code, label, _, _) in enumerate(LEVELS):
        rows = [r["levels"][i] for r in done]
        if not rows:
            continue
        n = len(rows)
        ms = sum(x["standard_rbs"]["total_passenger_delay"] for x in rows) / n
        mw = sum(x["weighted_rbs"]["total_passenger_delay"] for x in rows) / n
        lines.append(
            f"| {code} | {label} | {sum(x['affected_count'] for x in rows) / n:.1f} | {ms:.0f} | {mw:.0f} "
            f"| {'–' if ms == 0 else f'{(ms - mw) / ms * 100:.1f}%'} | {max(x['weighted_rbs']['airline_share_shift'] for x in rows)} |"
        )
    lines.append("")
    lines += sweep_markdown(report)
    path.write_text("\n".join(lines), encoding="utf-8")


def shortest_leg(report: dict) -> int:
    hub = report["results"][0].get("hub", geo.DEFAULT_HUB)
    return min(geo.distance_km(a.code, hub) for a in geo.AIRPORTS if a.code != hub)


def sweep_markdown(report: dict) -> list[str]:
    done = [r for r in report["results"] if r.get("exemption_sweep")]
    if not done:
        return []
    p, sw0 = report["parameters"], done[0]["exemption_sweep"]
    lines = [
        f"## Exemption-distance sweep [A1] — {sw0['level']} ({sw0['label']})", "",
        (f"Same disruption per seed, re-run with distance-based exemptions off and then on at each exemption distance. "
         f"Announce lead {p['announce_lead']} min, airborne limit {p['max_airborne_delay']} min. "
         "A flight is exempt if its final leg had left before the announcement or is longer than the exemption distance. "
         "Ground delay = held flights; airborne delay = exempt flights (the same in both re-plans). "
         "Diverted = exempt flights with no slot inside the airborne limit; they are not counted as unassigned."), "",
        "### Average over seeds", "",
        ("| Exemptions | Mean affected | Mean exempt | Diverted (all seeds) | Mean std pax-min | Mean wgt pax-min | Saving "
         "| Mean ground std / wgt (min) | Mean airborne (min) | Unassigned std / wgt (all seeds) | Max share shift (pp) | Violations |"),
        "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    n = len(done)
    for i, first in enumerate(sw0["rows"]):
        rows = [r["exemption_sweep"]["rows"][i] for r in done]
        S = [x["standard_rbs"] for x in rows]
        W = [x["weighted_rbs"] for x in rows]

        def mean(xs, key):
            return sum(x.get(key, 0) for x in xs) / n

        ms, mw = mean(S, "total_passenger_delay"), mean(W, "total_passenger_delay")
        viol = sum(len(x["violations"]) for x in S + W) + sum(not x["exempt_agrees"] for x in rows)
        name = "Off" if first["radius_km"] is None else f"{first['radius_km']:,} km"
        lines.append(
            f"| {name} | {sum(x['affected_count'] for x in rows) / n:.1f} | {mean(W, 'exempt_count'):.1f} "
            f"| {sum(x.get('diverted_count', 0) for x in W)} | {ms:.0f} | {mw:.0f} "
            f"| {'–' if ms == 0 else f'{(ms - mw) / ms * 100:.1f}%'} "
            f"| {mean(S, 'ground_delay'):.0f} / {mean(W, 'ground_delay'):.0f} | {mean(W, 'airborne_delay'):.0f} "
            f"| {sum(x['unassigned_count'] for x in S)} / {sum(x['unassigned_count'] for x in W)} "
            f"| {max(x['airline_share_shift'] for x in rows)} | {viol} |"
        )
    lines += ["", ("Ground and airborne delay are in flight-minutes. Diverted flights have no slot, so they drop out of "
                   "the delay sums; read the delay columns alongside the diverted count. "
                   f"The shortest possible final leg to the hub is {shortest_leg(report)} km, "
                   "so any exemption distance below that exempts every affected flight."), ""]
    return lines


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--seeds", type=int, nargs="+", default=[42, 1, 2, 3, 4])
    ap.add_argument("--flights", type=int, default=200)
    ap.add_argument("--airlines", type=int, default=5)
    ap.add_argument("--runways", type=int, default=2)
    ap.add_argument("--max-delay", type=int, default=120)
    ap.add_argument("--tolerance", type=float, default=5.0)
    ap.add_argument("--historic-weight", type=float, default=3.0)
    ap.add_argument("--sweep-level", choices=[c for c, *_ in LEVELS], default="L5")
    ap.add_argument("--radii", type=int, nargs="*", default=[300, 500, 750, 1000, 1500, 2000, 3000],
                    help="exemption distances (km) for the sweep; none skips it")
    ap.add_argument("--announce-lead", type=int, default=60)
    ap.add_argument("--max-airborne-delay", type=int, default=60)
    ap.add_argument("--out", type=Path, default=ROOT / "results")
    a = ap.parse_args()

    results = []
    for seed in a.seeds:
        inp = ScenarioInput(n_flights=a.flights, n_airlines=a.airlines, n_runways=a.runways, seed=seed)
        results.append(evaluate(inp, a.max_delay, a.tolerance, a.historic_weight,
                                a.sweep_level, tuple(a.radii), a.announce_lead, a.max_airborne_delay))

    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "parameters": {"flights": a.flights, "airlines": a.airlines, "runways": a.runways, "seeds": a.seeds,
                       "max_delay": a.max_delay, "tolerance": a.tolerance, "historic_weight": a.historic_weight,
                       "sweep_level": a.sweep_level, "radii": a.radii, "announce_lead": a.announce_lead,
                       "max_airborne_delay": a.max_airborne_delay},
        "results": results,
    }
    a.out.mkdir(parents=True, exist_ok=True)
    (a.out / "disruption_eval.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    write_markdown(a.out / "disruption_eval.md", report)
    print(f"Saved {a.out / 'disruption_eval.json'} and {a.out / 'disruption_eval.md'}")


if __name__ == "__main__":
    main()
