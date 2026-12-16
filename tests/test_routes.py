"""[A1] Routes, distances and airports (PRD §5.2): TC-FR-11 and TC-FR-12."""

from __future__ import annotations

import hashlib
import json
import math
import sqlite3
from dataclasses import replace

import pytest

from services.common import geo
from services.common.db import connect, init_db
from services.common.models import ScenarioInput
from services.e1_scenario import repo
from services.e1_scenario.generator import GenLeg, generate, route_errors

SEEDS = (1, 2, 3, 42, 99)
SMALL = {"n_flights": 120, "n_airlines": 4, "n_runways": 2}

# Fingerprints of the flight data the generator produced before routes existed (taken on the
# pre-A1 code). FR-12: generating routes must not change any existing field.
PRE_A1 = {
    1: "e38569bb5e76ffae8525344a0a2cde05b2e08cab1758c94e893fd1f8a8aad37a",
    2: "dabd6cc8dbf6f1976a73d358759910c651ae433661fb0d95ab6d30ce1cfb4069",
    3: "18b625063381c2c96bdefc00c4867a81779286d228599e8cb30ee6735a17fabc",
    42: "bd8f24e5ae2a3e0de7174bd12fcd068e0a80332668317101ebee1f20b2ca3023",
    99: "d169e05c17c9e2584953868078f0d6bbede2bd927868e7917ce8af93e2195026",
}


def _cosine_law_km(a: str, b: str) -> float:
    """Independent check: spherical law of cosines (a different formula from the haversine in geo.py)."""
    p, q = geo.BY_CODE[a], geo.BY_CODE[b]
    la1, lo1, la2, lo2 = (math.radians(v / 1e6) for v in (p.lat_e6, p.lon_e6, q.lat_e6, q.lon_e6))
    c = math.sin(la1) * math.sin(la2) + math.cos(la1) * math.cos(la2) * math.cos(lo2 - lo1)
    return geo.EARTH_RADIUS_KM * math.acos(min(1.0, c))


@pytest.mark.parametrize(("a", "b", "approx"), [("BLR", "DEL", 1709), ("BLR", "BOM", 834), ("BLR", "MAA", 268)])
def test_distances_match_hand_calculation(a, b, approx) -> None:  # TC-FR-11
    d = geo.distance_km(a, b)
    assert abs(d - _cosine_law_km(a, b)) <= 1
    assert d == approx
    assert geo.distance_km(b, a) == d


def test_leg_time_rule() -> None:  # TC-FR-12
    assert geo.leg_minutes(800) == 80     # 60 min at 800 km/h + 20
    assert geo.leg_minutes(1709) == 148   # 128.175 -> 128, + 20
    assert geo.leg_minutes(10) == 21      # 0.75 rounds half up to 1, + 20


def test_airport_ids_are_unique_and_fixed() -> None:
    assert len({a.airport_id for a in geo.AIRPORTS}) == len({a.code for a in geo.AIRPORTS}) == len(geo.AIRPORTS)
    assert geo.BY_CODE["BLR"].airport_id == 1 and geo.DEFAULT_HUB == "BLR"


@pytest.mark.parametrize("seed", SEEDS)
def test_routes_valid(seed: int) -> None:  # TC-FR-11, TC-FR-12
    g = generate(ScenarioInput(seed=seed, **SMALL))
    for f in g.flights:
        assert route_errors(f.legs, g.hub, f.scheduled_arrival) == []
        assert 1 <= len(f.legs) <= 3
        visited = [f.legs[0].from_airport] + [leg.to_airport for leg in f.legs]
        dists = [geo.distance_km(c, g.hub) for c in visited]
        assert dists == sorted(dists, reverse=True) and len(set(dists)) == len(dists)  # always closer to the hub


@pytest.mark.parametrize("seed", SEEDS)
def test_flight_fields_unchanged_by_routes(seed: int) -> None:  # TC-FR-12
    g = generate(ScenarioInput(seed=seed, **SMALL))
    rows = [[f.airline_index, f.flight_number, f.scheduled_arrival, f.seats, f.passengers, f.historic] for f in g.flights]
    extra = [[a.code, a.name] for a in g.airlines] + [[r.name, r.declared_rate] for r in g.runways]
    assert hashlib.sha256(json.dumps([rows, extra]).encode()).hexdigest() == PRE_A1[seed]


def test_hub_and_routes_are_in_the_hash() -> None:  # NFR-02
    a = generate(ScenarioInput(seed=5, **SMALL))
    assert a == generate(ScenarioInput(seed=5, **SMALL))
    other_hub = generate(ScenarioInput(seed=5, hub="HYD", **SMALL))
    assert other_hub.dataset_hash != a.dataset_hash
    assert all(f.legs[-1].to_airport == "HYD" for f in other_hub.flights)


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (lambda ls: (replace(ls[0], to_airport="HYD"),), "end at the hub"),
        (lambda ls: (replace(ls[0], distance_km=ls[0].distance_km + 5),), "distance does not match"),
        (lambda ls: (replace(ls[0], arr_time=ls[0].arr_time - 1),), "scheduled arrival"),
        (lambda ls: (replace(ls[0], leg_no=2),), "run 1..n"),
        (lambda ls: (), "no legs"),
    ],
)
def test_route_rules_detect_errors(change, message) -> None:  # TC-FR-11
    legs = (GenLeg(1, "DEL", "BLR", geo.distance_km("DEL", "BLR"), 600 - geo.leg_minutes(1709), 600),)
    assert route_errors(legs, "BLR", 600) == []
    assert any(message in e for e in route_errors(change(legs), "BLR", 600))


def test_route_rules_chaining_and_repeats() -> None:  # TC-FR-11
    d1, d2 = geo.distance_km("DEL", "HYD"), geo.distance_km("HYD", "BLR")
    arr2 = 600
    dep2 = arr2 - geo.leg_minutes(d2)
    good = (GenLeg(1, "DEL", "HYD", d1, dep2 - 40 - geo.leg_minutes(d1), dep2 - 40), GenLeg(2, "HYD", "BLR", d2, dep2, arr2))
    assert route_errors(good, "BLR", 600) == []
    gap = (good[0], replace(good[1], dep_time=dep2 + 5, arr_time=arr2 + 5))
    assert any("depart 40 min" in e for e in route_errors(gap, "BLR", 605))
    broken = (replace(good[0], to_airport="MAA", distance_km=geo.distance_km("DEL", "MAA")), good[1])
    assert any("must start where" in e for e in route_errors(broken, "BLR", 600))
    loop = (GenLeg(1, "BLR", "HYD", d2, 100, 100 + geo.leg_minutes(d2)), good[1])
    assert any("twice" in e for e in route_errors(loop, "BLR", 600))


def test_scenario_api_returns_hub_airports_and_legs(api, coord) -> None:  # TC-FR-11, UC-02
    r = api.post("/api/scenarios", headers=coord, json={"seed": 314, "hub": "hyd", **SMALL})
    assert r.status_code == 200, r.text
    s = api.get(f"/api/scenarios/{r.json()['scenario_id']}", headers=coord).json()
    assert s["hub"] == "HYD"
    codes = {a["code"] for a in s["airports"]}
    assert "HYD" in codes
    for f in s["flights"]:
        assert f["legs"] and f["legs"][-1]["to_airport"] == "HYD" and f["legs"][-1]["arr_time"] == f["scheduled_arrival"]
        assert {leg["from_airport"] for leg in f["legs"]} <= codes


def test_unknown_hub_rejected(api, coord) -> None:  # UC-02 exception flow
    r = api.post("/api/scenarios", headers=coord, json={"seed": 1, "hub": "XXX", **SMALL})
    assert r.status_code == 422 and "hub" in r.text


def test_invalid_leg_rolls_back(db) -> None:  # TC-FR-11: invalid legs rejected, 0 rows written
    inp = ScenarioInput(seed=7, **SMALL)
    g = generate(inp)
    bad_leg = replace(g.flights[0].legs[0], distance_km=0)
    bad = replace(g, flights=[replace(g.flights[0], legs=(bad_leg,) + g.flights[0].legs[1:])] + g.flights[1:])
    before = db.execute("SELECT COUNT(*) FROM scenario").fetchone()[0]
    with pytest.raises(sqlite3.IntegrityError):
        repo.insert_scenario(db, inp, bad)
    assert db.execute("SELECT COUNT(*) FROM scenario").fetchone()[0] == before


def test_legs_deleted_with_scenario(db) -> None:
    inp = ScenarioInput(seed=8, **SMALL)
    sid = repo.insert_scenario(db, inp, generate(inp))
    legs = "SELECT COUNT(*) FROM flight_leg l JOIN flight f ON f.flight_id = l.flight_id WHERE f.scenario_id = ?"
    assert db.execute(legs, (sid,)).fetchone()[0] >= inp.n_flights
    repo.delete_scenario(db, sid)
    assert db.execute("SELECT COUNT(*) FROM flight_leg WHERE flight_id NOT IN (SELECT flight_id FROM flight)").fetchone()[0] == 0


def test_pre_a1_database_is_upgraded(tmp_path) -> None:  # R8: old databases keep working
    path = tmp_path / "old.db"
    conn = sqlite3.connect(path)
    conn.execute("""CREATE TABLE scenario (scenario_id INTEGER PRIMARY KEY AUTOINCREMENT, seed INTEGER NOT NULL, n_flights INTEGER NOT NULL,
        n_airlines INTEGER NOT NULL, n_runways INTEGER NOT NULL, load_factor REAL NOT NULL, historic_share REAL NOT NULL,
        bin_minutes INTEGER NOT NULL, day_start INTEGER NOT NULL, day_end INTEGER NOT NULL, dataset_hash TEXT NOT NULL, created_at TEXT NOT NULL)""")
    conn.execute("INSERT INTO scenario VALUES (1,1,1,1,1,0.8,0.5,15,360,1320,'h','t')")
    conn.commit()
    conn.close()
    init_db(path)
    init_db(path)  # idempotent
    c = connect(path)
    try:
        assert "hub_airport_id" in {r["name"] for r in c.execute("PRAGMA table_info(scenario)")}
        assert c.execute("SELECT hub_airport_id FROM scenario WHERE scenario_id = 1").fetchone()[0] is None
        assert c.execute("SELECT COUNT(*) FROM airport").fetchone()[0] == len(geo.AIRPORTS)
        s = repo.get_scenario(c, 1)
        assert s is not None and s.hub is None and s.airports == []
    finally:
        c.close()
