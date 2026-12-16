"""[A1] Distance-based exemptions in E3 (PRD §5.2): TC-FR-13."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from evaluate_disruptions import build_scenario, busiest_hour, target_runway  # noqa: E402

from services.common.models import (  # noqa: E402
    CapacityEvent,
    FlightLeg,
    RationRequest,
    ScenarioInput,
    ScheduleEntry,
    SolveRequest,
)
from services.e2_model.model import solve  # noqa: E402
from services.e3_rationing.rationing import ration, split_exempt  # noqa: E402
from services.e4_orchestrator.metrics import airline_share_shift, compute  # noqa: E402
from services.e4_orchestrator.verifier import verify  # noqa: E402

from .conftest import make_scenario  # noqa: E402


def _leg(arrival: int, distance_km: int, dep_time: int) -> list[FlightLeg]:
    """A one-leg route; E3 only reads the final leg's distance and departure time."""
    return [FlightLeg(leg_no=1, from_airport="DEL", to_airport="BLR", distance_km=distance_km, dep_time=dep_time, arr_time=arrival)]


def _req(sc, baseline, event, max_delay=120, tol=5.0, **kw) -> RationRequest:
    return RationRequest(scenario=sc, baseline=baseline, event=event, max_delay=max_delay, fairness_tolerance=tol, **kw)


def test_split_rules() -> None:  # TC-FR-13: airborne -> exempt; far -> exempt; near and on the ground -> held
    sc = make_scenario([(1, 600, 100, False)] * 4, runways=[40])
    ev = CapacityEvent(event_id=1, runway_id=1, start_time=600, end_time=660, reduced_rate=0)  # announced at 540
    f1, f2, f3, f4 = sc.flights
    f1.legs = _leg(600, 300, 530)    # near, but already airborne at 540 -> exempt
    f2.legs = _leg(600, 1200, 560)   # on the ground, but beyond 1,000 km -> exempt
    f3.legs = _leg(600, 300, 560)    # near and on the ground -> held
    f4.legs = []                     # no route data (pre-A1 scenario) -> held
    exempt, held = split_exempt(sc.flights, ev, announce_lead=60, radius_km=1000)
    assert [f.flight_id for f in exempt] == [f1.flight_id, f2.flight_id]
    assert [f.flight_id for f in held] == [f3.flight_id, f4.flight_id]
    # Boundaries: departing exactly at the announcement is airborne; exactly 1,000 km is not "beyond".
    f3.legs = _leg(600, 1000, 540)
    assert split_exempt([f3], ev, 60, 1000)[0] == [f3]
    f3.legs = _leg(600, 1000, 541)
    assert split_exempt([f3], ev, 60, 1000)[1] == [f3]


def _contest():
    """Two flights of one airline arrive at 600 and want one runway. Flight 1 is light, flight 2 heavy.
    Same airline, so the airline-share rule doesn't interfere with the comparison."""
    sc = make_scenario([(1, 600, 50, False), (1, 600, 300, False)], runways=[8, 4])  # RW1 cap 2/bin, RW2 cap 1/bin
    baseline = [ScheduleEntry(flight_id=1, runway_id=1, slot_start=600, delay=0), ScheduleEntry(flight_id=2, runway_id=1, slot_start=600, delay=0)]
    ev = CapacityEvent(event_id=1, runway_id=1, start_time=600, end_time=720, reduced_rate=0)  # RW1 closed; RW2 has 1 slot per bin
    return sc, baseline, ev


def test_exempt_goes_first_in_both_methods() -> None:  # TC-FR-13: exempt placed first and identically
    sc, baseline, ev = _contest()
    plain = ration(_req(sc, baseline, ev))
    heavy_first = {e.flight_id: e.slot_start for e in plain.weighted.entries}
    assert heavy_first[2] < heavy_first[1]  # without exemptions, weighted RBS lets the heavy flight land first

    sc.flights[0].legs = _leg(600, 1500, 400)  # the light flight is long-haul -> exempt
    sc.flights[1].legs = _leg(600, 300, 590)
    res = ration(_req(sc, baseline, ev, exemptions=True))
    assert res.exempt_flight_ids == [1] and res.diverted_flight_ids == []
    for sched in (res.standard, res.weighted):
        slots = {e.flight_id: e.slot_start for e in sched.entries}
        assert slots[1] == 600 and slots[2] == 615  # the exempt flight takes the first slot in both methods
        assert verify(sc, sched.entries, 120, ev, allow_unassigned=True) == []


def test_diverted_when_no_slot_within_airborne_limit() -> None:  # TC-FR-13: exempt that can't fit -> diverted
    flights = [(1, 600, 100, False)] * 4 + [(2, 600, 100, False)]
    sc = make_scenario(flights, runways=[40, 4])  # RW2 holds 1 per bin
    baseline = [ScheduleEntry(flight_id=i, runway_id=1, slot_start=600, delay=0) for i in range(1, 6)]
    ev = CapacityEvent(event_id=1, runway_id=1, start_time=600, end_time=720, reduced_rate=0)
    for f in sc.flights[:4]:
        f.legs = _leg(600, 2000, 300)  # 4 exempt flights
    sc.flights[4].legs = _leg(600, 200, 590)  # 1 held flight
    res = ration(_req(sc, baseline, ev, exemptions=True, max_airborne_delay=15))  # bins 600 and 615 only -> 2 fit
    assert len(res.exempt_flight_ids) == 4 and len(res.diverted_flight_ids) == 2
    for sched in (res.standard, res.weighted):
        by_id = {e.flight_id: e for e in sched.entries}
        assert all(by_id[f].runway_id is None for f in res.diverted_flight_ids)
        held = by_id[sc.flights[4].flight_id]
        assert held.runway_id == 2 and held.slot_start == 630  # the held flight gets the next slot, within max_delay
        assert all(by_id[f].delay <= 15 for f in res.exempt_flight_ids if by_id[f].runway_id is not None)
        assert verify(sc, sched.entries, 120, ev, allow_unassigned=True) == []


def test_all_exempt_gives_identical_schedules() -> None:  # TC-FR-13: all flights exempt
    sc, baseline, ev = _contest()
    for f in sc.flights:
        f.legs = _leg(600, 1500, 400)
    res = ration(_req(sc, baseline, ev, exemptions=True))
    assert res.exempt_flight_ids == [1, 2]
    assert res.standard.entries == res.weighted.entries


def test_no_exempt_flights_same_as_exemptions_off() -> None:  # TC-FR-13: no exempt flights
    sc, baseline, ev = _contest()
    for f in sc.flights:
        f.legs = _leg(600, 300, 590)
    on, off = ration(_req(sc, baseline, ev, exemptions=True)), ration(_req(sc, baseline, ev))
    assert on.exempt_flight_ids == []
    assert on.standard.entries == off.standard.entries and on.weighted.entries == off.weighted.entries


def test_airborne_limit_validated_only_when_on() -> None:
    sc, baseline, ev = _contest()
    _req(sc, baseline, ev, max_delay=30)  # off: the default 60 min limit is unused, so this is valid
    with pytest.raises(ValueError):
        _req(sc, baseline, ev, max_delay=30, exemptions=True, max_airborne_delay=60)


def _generated(seed: int):
    s = build_scenario(ScenarioInput(n_flights=160, n_airlines=4, n_runways=2, seed=seed))
    sol = solve(SolveRequest(scenario=s, max_delay=120, historic_weight=3))
    start = busiest_hour(s)
    ev = CapacityEvent(event_id=1, runway_id=target_runway(s, sol.entries, start), start_time=start, end_time=start + 120, reduced_rate=0)
    return s, sol.entries, ev


@pytest.mark.parametrize("seed", range(10))
def test_generated_scenarios(seed: int) -> None:  # TC-FR-13 on 10 seeds
    s, baseline, ev = _generated(seed)
    off = ration(_req(s, baseline, ev))
    # With nobody exempt (no one airborne a day ahead, radius beyond any route), results equal exemptions off.
    none = ration(_req(s, baseline, ev, exemptions=True, announce_lead=1440, exemption_radius_km=20000))
    assert none.exempt_flight_ids == []
    assert none.standard.entries == off.standard.entries and none.weighted.entries == off.weighted.entries

    on = ration(_req(s, baseline, ev, exemptions=True))
    exempt, affected = set(on.exempt_flight_ids), set(on.affected_flight_ids)
    assert exempt and exempt <= affected and set(on.diverted_flight_ids) <= exempt
    std = {e.flight_id: e for e in on.standard.entries}
    wgt = {e.flight_id: e for e in on.weighted.entries}
    for f in exempt:
        assert std[f] == wgt[f]  # placed identically
        assert std[f].runway_id is None or std[f].delay <= 60  # airborne limit
    for sched in (on.standard, on.weighted):
        assert verify(s, sched.entries, 120, ev, allow_unassigned=True) == []
    assert airline_share_shift(s, on.standard.entries, on.weighted.entries, affected) <= 5.0
    ms, mw = compute(s, on.standard.entries, ev, 0), compute(s, on.weighted.entries, ev, 0)
    if ms.unassigned_count == 0 and mw.unassigned_count == 0:
        assert mw.total_passenger_delay <= ms.total_passenger_delay
