"""The seven metrics (FR-09, PRD §5.1). Unassigned flights are left out of the delay sums and reported separately."""

from __future__ import annotations

from dataclasses import dataclass, field

from ..common import geo, slots
from ..common.fairness import share_shift
from ..common.models import CapacityEvent, Scenario, ScheduleEntry


@dataclass
class Metrics:
    total_flight_delay: int
    total_passenger_delay: int
    max_flight_delay: int
    runway_utilization: float  # percent, 4 decimals
    runtime_ms: int
    airline_share_shift: float | None
    unassigned_count: int
    unassigned_passengers: int
    delay_per_airline: dict[int, int] = field(default_factory=dict)
    # [A1] exemptions and distance (PRD §5.2); zero / empty when there is no event or no route data
    exempt_count: int = 0
    diverted_count: int = 0
    ground_delay: int = 0     # held (affected, not exempt), assigned flights
    airborne_delay: int = 0   # exempt, assigned flights
    delay_per_band: dict[str, int] = field(default_factory=dict)


def compute(
    scenario: Scenario,
    entries: list[ScheduleEntry],
    event: CapacityEvent | None,
    runtime_ms: int,
    affected: frozenset[int] | set[int] = frozenset(),
    exempt: frozenset[int] | set[int] = frozenset(),
) -> Metrics:
    s = scenario
    flights = {f.flight_id: f for f in s.flights}
    assigned = [e for e in entries if e.runway_id is not None and e.slot_start is not None]
    delays = {e.flight_id: slots.delay(e.slot_start, flights[e.flight_id].scheduled_arrival) for e in assigned}  # type: ignore[arg-type]
    per_airline = {a.airline_id: 0 for a in s.airlines}
    for fid, d in delays.items():
        per_airline[flights[fid].airline_id] += d
    capacity = sum(
        slots.capacity(r.declared_rate, r.runway_id, t, s.day_start, s.bin_minutes, event)
        for r in s.runways
        for t in range(slots.day_bins(s.day_start, s.day_end, s.bin_minutes))
    )
    no_slot = {e.flight_id for e in entries if e.runway_id is None}
    unassigned = [e for e in entries if e.runway_id is None and e.flight_id not in exempt]  # [A1] diverted counted apart
    bands: dict[str, int] = {}
    if any(f.legs for f in s.flights):
        bands = {b: 0 for b in geo.BANDS}
        for fid, d in delays.items():
            if flights[fid].legs:
                bands[geo.distance_band(flights[fid].legs[-1].distance_km)] += d
    return Metrics(
        total_flight_delay=sum(delays.values()),
        total_passenger_delay=sum(flights[fid].passengers * d for fid, d in delays.items()),
        max_flight_delay=max(delays.values(), default=0),
        runway_utilization=round(len(assigned) / capacity * 100, 4) if capacity else 0.0,
        runtime_ms=runtime_ms,
        airline_share_shift=None,
        unassigned_count=len(unassigned),
        unassigned_passengers=sum(flights[e.flight_id].passengers for e in unassigned),
        delay_per_airline=per_airline,
        exempt_count=len(exempt),
        diverted_count=len(set(exempt) & no_slot),
        ground_delay=sum(d for fid, d in delays.items() if fid in affected and fid not in exempt),
        airborne_delay=sum(d for fid, d in delays.items() if fid in exempt),
        delay_per_band=bands,
    )


def affected_airline_delays(scenario: Scenario, entries: list[ScheduleEntry], affected: set[int]) -> dict[int, int]:
    flights = {f.flight_id: f for f in scenario.flights}
    per: dict[int, int] = {}
    for e in entries:
        if e.flight_id in affected and e.slot_start is not None:
            f = flights[e.flight_id]
            per[f.airline_id] = per.get(f.airline_id, 0) + slots.delay(e.slot_start, f.scheduled_arrival)
    return per


def airline_share_shift(scenario: Scenario, standard: list[ScheduleEntry], weighted: list[ScheduleEntry], affected: set[int]) -> float:
    ids = sorted(a.airline_id for a in scenario.airlines)
    return share_shift(affected_airline_delays(scenario, standard, affected), affected_airline_delays(scenario, weighted, affected), ids)
