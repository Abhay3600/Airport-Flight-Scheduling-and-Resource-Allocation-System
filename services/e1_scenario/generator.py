"""E1 seeded generator (PRD §9). One random.Random(seed), used in a fixed order, so the same
inputs always give the same dataset. Values are ASSUMPTIONs documented in the PRD.

[A1] Routes to the hub (PRD §5.2) come from a second generator derived from the seed, after the flights
are made, so every flight field is exactly what it was before routes existed."""

from __future__ import annotations

import hashlib
import json
import random
from itertools import pairwise
from dataclasses import asdict, dataclass, replace

from ..common import geo
from ..common.models import ScenarioInput

RATES = (24, 30, 36)  # declared arrivals per hour
SEAT_CLASSES = ((0.30, 50, 90), (0.55, 150, 190), (0.15, 250, 350))  # (share, min, max): regional, narrow, wide
STOP_MIX = ((0.70, 0), (0.95, 1), (1.00, 2))  # [A1] cumulative probability -> number of intermediate stops
MAX_DETOUR_PCT = 130  # [A1] via a stop, the rest of the trip may be at most 30% longer than flying direct


@dataclass(frozen=True)
class GenAirline:
    code: str
    name: str


@dataclass(frozen=True)
class GenRunway:
    name: str
    declared_rate: int


@dataclass(frozen=True)
class GenLeg:
    leg_no: int
    from_airport: str
    to_airport: str
    distance_km: int
    dep_time: int
    arr_time: int


@dataclass(frozen=True)
class GenFlight:
    airline_index: int
    flight_number: str
    scheduled_arrival: int
    seats: int
    passengers: int
    historic: bool
    legs: tuple[GenLeg, ...] = ()


@dataclass(frozen=True)
class GeneratedScenario:
    airlines: list[GenAirline]
    runways: list[GenRunway]
    flights: list[GenFlight]
    dataset_hash: str
    hub: str = geo.DEFAULT_HUB


def airline_code(i: int) -> str:
    return ("X" if i < 26 else "Y") + chr(ord("A") + i % 26)


def _seats(rng: random.Random) -> int:
    u = rng.random()
    acc = 0.0
    for share, lo, hi in SEAT_CLASSES:
        acc += share
        if u < acc:
            return rng.randint(lo, hi)
    _, lo, hi = SEAT_CLASSES[-1]
    return rng.randint(lo, hi)


def _route_rng(seed: int) -> random.Random:
    """Separate, seed-derived generator for routes, so the flight draws above are untouched."""
    return random.Random(int.from_bytes(hashlib.sha256(f"routes:{seed}".encode()).digest()[:8], "big"))


def make_route(rng: random.Random, hub: str, scheduled_arrival: int) -> tuple[GenLeg, ...]:
    """Origin, then 0-2 stops. Each stop is strictly closer to the hub than the point before and adds at most
    a 30% detour; leg times are worked backwards from the scheduled arrival (PRD §5.2)."""
    others = [a.code for a in geo.AIRPORTS if a.code != hub]  # fixed order (airport id)
    points = [rng.choice(others)]
    u = rng.random()
    n_stops = next(n for p, n in STOP_MIX if u < p)
    for _ in range(n_stops):
        here = geo.distance_km(points[-1], hub)
        closer = [
            c for c in others
            if c not in points and geo.distance_km(c, hub) < here
            and (geo.distance_km(points[-1], c) + geo.distance_km(c, hub)) * 100 <= here * MAX_DETOUR_PCT
        ]
        if not closer:
            break
        points.append(rng.choice(closer))
    points.append(hub)

    legs: list[GenLeg] = []
    arr = scheduled_arrival
    for i in range(len(points) - 1, 0, -1):  # last leg first
        d = geo.distance_km(points[i - 1], points[i])
        dep = arr - geo.leg_minutes(d)
        legs.append(GenLeg(i, points[i - 1], points[i], d, dep, arr))
        arr = dep - geo.STOP_GROUND_MIN
    return tuple(reversed(legs))


def route_errors(legs: tuple[GenLeg, ...], hub: str, scheduled_arrival: int) -> list[str]:
    """Route integrity rules (PRD §5.2) that span several legs. Empty list = valid."""
    errs: list[str] = []
    if not legs:
        return ["Route has no legs."]
    if [leg.leg_no for leg in legs] != list(range(1, len(legs) + 1)):
        errs.append("Leg numbers must run 1..n.")
    if legs[-1].to_airport != hub:
        errs.append("The last leg must end at the hub.")
    if legs[-1].arr_time != scheduled_arrival:
        errs.append("The last leg must arrive at the scheduled arrival time.")
    visited = [legs[0].from_airport] + [leg.to_airport for leg in legs]
    if len(set(visited)) != len(visited):
        errs.append("No airport may appear twice in a route.")
    for leg in legs:
        if leg.from_airport not in geo.BY_CODE or leg.to_airport not in geo.BY_CODE:
            errs.append(f"Leg {leg.leg_no}: unknown airport.")
            continue
        if leg.distance_km <= 0 or leg.distance_km != geo.distance_km(leg.from_airport, leg.to_airport):
            errs.append(f"Leg {leg.leg_no}: distance does not match the airports.")
        if leg.arr_time - leg.dep_time != geo.leg_minutes(leg.distance_km):
            errs.append(f"Leg {leg.leg_no}: flying time does not follow the timing rule.")
    for prev, nxt in pairwise(legs):
        if prev.to_airport != nxt.from_airport:
            errs.append(f"Leg {nxt.leg_no} must start where leg {prev.leg_no} ended.")
        if nxt.dep_time - prev.arr_time != geo.STOP_GROUND_MIN:
            errs.append(f"Leg {nxt.leg_no} must depart {geo.STOP_GROUND_MIN} min after leg {prev.leg_no} arrives.")
    return errs


def generate(inp: ScenarioInput) -> GeneratedScenario:
    rng = random.Random(inp.seed)
    span = inp.day_end - inp.day_start
    peaks = (inp.day_start + 0.15 * span, inp.day_start + 0.75 * span)  # morning and evening banks

    airlines = [GenAirline(airline_code(i), f"Airline {airline_code(i)}") for i in range(inp.n_airlines)]
    runways = [GenRunway(f"RW{i + 1:02d}", rng.choice(RATES)) for i in range(inp.n_runways)]

    counters = [100] * inp.n_airlines
    flights: list[GenFlight] = []
    for _ in range(inp.n_flights):
        u = rng.random()
        if u < 0.4:
            t = rng.gauss(peaks[0], 50)
        elif u < 0.8:
            t = rng.gauss(peaks[1], 50)
        else:
            t = inp.day_start + rng.random() * span
        arrival = min(inp.day_end - 1, max(inp.day_start, round(t)))
        seats = _seats(rng)
        a = rng.randrange(inp.n_airlines)
        counters[a] += 1
        flights.append(
            GenFlight(
                airline_index=a,
                flight_number=f"{airlines[a].code}{counters[a]}",
                scheduled_arrival=arrival,
                seats=seats,
                passengers=round(seats * inp.load_factor),
                historic=rng.random() < inp.historic_share,
            )
        )
    flights.sort(key=lambda f: (f.scheduled_arrival, f.flight_number))

    route_rng = _route_rng(inp.seed)
    flights = [replace(f, legs=make_route(route_rng, inp.hub, f.scheduled_arrival)) for f in flights]

    canonical = json.dumps(
        {"hub": inp.hub, "airlines": [asdict(a) for a in airlines], "runways": [asdict(r) for r in runways],
         "flights": [asdict(f) for f in flights]},
        sort_keys=True,
        separators=(",", ":"),
    )
    return GeneratedScenario(airlines, runways, flights, hashlib.sha256(canonical.encode()).hexdigest(), inp.hub)
