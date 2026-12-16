"""[A1] Exemption results, verifier rule and API (PRD §5.2, §11): TC-FR-14, plus end-to-end checks."""

from __future__ import annotations

import sqlite3

import pytest

from services.common import geo
from services.common.db import connect, init_db
from services.common.models import CapacityEvent, FlightLeg, RationRequest, ScheduleEntry
from services.e3_rationing.rationing import ration
from services.e4_orchestrator.metrics import compute
from services.e4_orchestrator.verifier import exempt_ids, verify

from .conftest import make_scenario
from .test_exemptions import _generated


def _leg(arrival: int, distance_km: int, dep_time: int) -> list[FlightLeg]:
    return [FlightLeg(leg_no=1, from_airport="DEL", to_airport="BLR", distance_km=distance_km, dep_time=dep_time, arr_time=arrival)]


def _small():
    """3 flights at 600 on RW1, which closes 600-660. Flight 1 exempt (far), 2 and 3 held. RW2 takes 1 per bin."""
    sc = make_scenario([(1, 600, 100, False), (1, 600, 200, False), (2, 600, 300, False)], runways=[40, 4])
    for f, dist in zip(sc.flights, (1500, 300, 700)):
        f.legs = _leg(600, dist, 590)
    baseline = [ScheduleEntry(flight_id=i, runway_id=1, slot_start=600, delay=0) for i in (1, 2, 3)]
    ev = CapacityEvent(event_id=1, runway_id=1, start_time=600, end_time=660, reduced_rate=0)
    return sc, baseline, ev


def test_metrics_match_hand_calculation() -> None:  # TC-FR-14
    sc, baseline, ev = _small()
    res = ration(RationRequest(scenario=sc, baseline=baseline, event=ev, max_delay=120, fairness_tolerance=100, exemptions=True))
    assert res.exempt_flight_ids == [1]
    m = compute(sc, res.standard.entries, ev, 0, affected={1, 2, 3}, exempt={1})
    # Standard RBS: flight 1 (exempt) takes RW2 at 600, then 2 and 3 in arrival order at 615 and 630.
    assert {e.flight_id: e.delay for e in res.standard.entries} == {1: 0, 2: 15, 3: 30}
    assert (m.exempt_count, m.diverted_count, m.airborne_delay, m.ground_delay) == (1, 0, 0, 45)
    assert m.ground_delay + m.airborne_delay == m.total_flight_delay  # every flight here is affected
    assert m.delay_per_band == {"<500": 15, "500-1000": 30, ">1000": 0}
    assert sum(m.delay_per_band.values()) == m.total_flight_delay


def test_diverted_counted_apart_from_unassigned() -> None:  # TC-FR-14
    sc, _baseline, ev = _small()
    entries = [ScheduleEntry(flight_id=1, runway_id=None, slot_start=None, delay=None),  # exempt, no slot -> diverted
               ScheduleEntry(flight_id=2, runway_id=None, slot_start=None, delay=None),  # held, no slot -> unassigned
               ScheduleEntry(flight_id=3, runway_id=2, slot_start=600, delay=0)]
    m = compute(sc, entries, ev, 0, affected={1, 2, 3}, exempt={1})
    assert (m.diverted_count, m.unassigned_count, m.unassigned_passengers) == (1, 1, 200)


def test_no_route_data_gives_no_bands() -> None:
    sc, baseline, _ev = _small()
    for f in sc.flights:
        f.legs = []
    assert compute(sc, baseline, None, 0).delay_per_band == {}


def test_airborne_limit_violation_detected() -> None:  # TC-FR-14: injected violation
    sc, _baseline, ev = _small()
    bad = [ScheduleEntry(flight_id=1, runway_id=2, slot_start=675, delay=75),  # exempt, 75 > 60
           ScheduleEntry(flight_id=2, runway_id=2, slot_start=600, delay=0),
           ScheduleEntry(flight_id=3, runway_id=2, slot_start=615, delay=15)]
    v = verify(sc, bad, 120, ev, allow_unassigned=True, exempt={1}, max_airborne_delay=60)
    assert [(x.rule_code, x.flight_id) for x in v] == [("AIRBORNE_LIMIT", 1)]
    assert verify(sc, bad, 120, ev, allow_unassigned=True) == []  # exemptions off: no airborne rule


@pytest.mark.parametrize("seed", range(5))
def test_verifier_agrees_with_e3_on_exempt_set(seed: int) -> None:  # independent check
    s, baseline, ev = _generated(seed)
    res = ration(RationRequest(scenario=s, baseline=baseline, event=ev, max_delay=120, fairness_tolerance=5, exemptions=True))
    assert exempt_ids(s, baseline, ev, 60, 1000) == set(res.exempt_flight_ids)


def _busy_scenario(api, coord, seed: int) -> tuple[int, int]:
    s = api.post("/api/scenarios", headers=coord, json={"n_flights": 150, "n_airlines": 4, "n_runways": 2, "seed": seed}).json()
    sid = s["scenario_id"]
    detail = api.get(f"/api/scenarios/{sid}", headers=coord).json()
    ev = api.post(f"/api/scenarios/{sid}/events", headers=coord,
                  json={"runway_id": detail["runways"][0]["runway_id"], "start_time": 480, "end_time": 660, "reduced_rate": 0}).json()
    return sid, ev["events"][-1]["event_id"]


def test_run_all_with_exemptions_end_to_end(api, coord, sched) -> None:  # FR-13, FR-14 through the API
    sid, eid = _busy_scenario(api, coord, 2024)
    r = api.post("/api/runs", headers=coord, json={"scenario_id": sid, "event_id": eid, "exemptions": True})
    assert r.status_code == 200, r.text
    run = r.json()
    assert run["status"] == "COMPLETED" and run["exemptions_on"] is True
    assert (run["announce_lead"], run["exemption_radius_km"], run["max_airborne_delay"]) == (60, 1000, 60)
    assert run["exempt_flight_ids"] and set(run["diverted_flight_ids"]) <= set(run["exempt_flight_ids"])
    for sch in run["schedules"]:
        assert sch["is_valid"] and sch["violations"] == []
        m = sch["metrics"]
        assert [b["band"] for b in m["delay_per_band"]] == list(geo.BANDS)
        assert sum(b["flight_delay"] for b in m["delay_per_band"]) == m["total_flight_delay"]
        if sch["method"] == "BASELINE":
            assert (m["exempt_count"], m["ground_delay"], m["airborne_delay"]) == (0, 0, 0)
        else:
            assert m["exempt_count"] == len(run["exempt_flight_ids"])
            assert m["diverted_count"] == len(run["diverted_flight_ids"])
    std, wgt = (s for s in run["schedules"] if s["method"] != "BASELINE")
    assert std["metrics"]["airborne_delay"] == wgt["metrics"]["airborne_delay"]  # exempt flights placed identically

    rr = api.post(f"/api/runs/{run['run_id']}/rerun", headers=coord).json()  # NFR-02 with the new settings
    assert rr["reproducible"] is True and rr["exemptions_on"] is True and rr["exempt_flight_ids"] == run["exempt_flight_ids"]
    assert api.get(f"/api/runs/{run['run_id']}", headers=sched).json()["exempt_flight_ids"] == run["exempt_flight_ids"]


def test_run_all_exemptions_off_has_none(api, coord) -> None:
    sid, eid = _busy_scenario(api, coord, 2025)
    run = api.post("/api/runs", headers=coord, json={"scenario_id": sid, "event_id": eid}).json()
    assert run["exemptions_on"] is False and run["exempt_flight_ids"] == [] and run["diverted_flight_ids"] == []
    affected = set(run["affected_flight_ids"])
    for sch in run["schedules"][1:]:
        m = sch["metrics"]
        assert m["exempt_count"] == 0 and m["airborne_delay"] == 0
        assert m["ground_delay"] == sum(e["delay"] for e in sch["entries"] if e["flight_id"] in affected and e["delay"] is not None)


def test_run_input_rules(api, coord) -> None:
    sid, eid = _busy_scenario(api, coord, 2026)
    bad = api.post("/api/runs", headers=coord, json={"scenario_id": sid, "event_id": eid, "max_delay": 30, "exemptions": True})
    assert bad.status_code == 422
    ok = api.post("/api/runs", headers=coord, json={"scenario_id": sid, "event_id": eid, "max_delay": 30})  # off: limit unused
    assert ok.status_code == 200


def test_airports_endpoint(api, sched) -> None:  # any logged-in role; 401 without a token
    r = api.get("/api/airports", headers=sched)
    assert r.status_code == 200 and [a["code"] for a in r.json()] == [a.code for a in geo.AIRPORTS]
    assert api.get("/api/airports").status_code == 401


def test_pre_a1_run_tables_upgraded(tmp_path) -> None:  # R8: old run/metrics/violation tables
    path = tmp_path / "old.db"
    conn = sqlite3.connect(path)
    conn.executescript("""
        CREATE TABLE violation (violation_id INTEGER PRIMARY KEY AUTOINCREMENT, schedule_id INTEGER NOT NULL, rule_code TEXT NOT NULL
            CHECK (rule_code IN ('ONE_SLOT', 'BEFORE_SCHEDULED', 'CAPACITY', 'CLOSED_RUNWAY', 'MAX_DELAY', 'UNKNOWN_REF')),
            flight_id INTEGER, runway_id INTEGER, detail TEXT NOT NULL);
        INSERT INTO violation (schedule_id, rule_code, detail) VALUES (1, 'CAPACITY', 'kept');
        CREATE TABLE metrics (schedule_id INTEGER PRIMARY KEY, total_flight_delay INTEGER NOT NULL, total_passenger_delay INTEGER NOT NULL,
            max_flight_delay INTEGER NOT NULL, runway_utilization REAL NOT NULL, runtime_ms INTEGER NOT NULL, airline_share_shift REAL,
            unassigned_count INTEGER NOT NULL, unassigned_passengers INTEGER NOT NULL);
        CREATE TABLE run (run_id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL, scenario_id INTEGER NOT NULL, event_id INTEGER,
            rerun_of INTEGER, seed INTEGER NOT NULL, max_delay INTEGER NOT NULL, fairness_tolerance REAL NOT NULL, historic_weight REAL NOT NULL,
            status TEXT NOT NULL, failure_reason TEXT, reproducible INTEGER, affected_flight_ids TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL);
        INSERT INTO run (username, scenario_id, seed, max_delay, fairness_tolerance, historic_weight, status, affected_flight_ids, created_at)
            VALUES ('coordinator', 1, 1, 120, 5, 3, 'COMPLETED', '[1, 2]', 't');
        CREATE TABLE schedule (schedule_id INTEGER PRIMARY KEY AUTOINCREMENT, run_id INTEGER NOT NULL, method TEXT NOT NULL,
            is_valid INTEGER NOT NULL, solver_status TEXT NOT NULL, flags TEXT NOT NULL DEFAULT '[]');
        CREATE TABLE schedule_entry (schedule_id INTEGER NOT NULL, flight_id INTEGER NOT NULL, runway_id INTEGER, slot_start INTEGER,
            delay INTEGER, PRIMARY KEY (schedule_id, flight_id));
        INSERT INTO schedule VALUES (1, 1, 'BASELINE', 1, 'OPTIMAL', '[]'), (2, 1, 'STANDARD_RBS', 1, 'COMPLETED', '[]');
        INSERT INTO schedule_entry VALUES (1, 1, 1, 600, 0), (1, 2, 1, 600, 0), (1, 3, 1, 600, 0),
                                          (2, 1, 2, 615, 10), (2, 2, 2, 600, 5), (2, 3, 1, 600, 7), (2, 4, NULL, NULL, NULL);
        INSERT INTO metrics VALUES (1, 0, 0, 0, 50.0, 1, NULL, 0, 0), (2, 22, 2200, 10, 50.0, 1, NULL, 1, 100);
    """)
    conn.commit()
    conn.close()
    init_db(path)
    init_db(path)  # idempotent
    c = connect(path)
    try:
        assert c.execute("SELECT detail FROM violation").fetchone()[0] == "kept"
        c.execute("INSERT INTO violation (schedule_id, rule_code, detail) VALUES (1, 'AIRBORNE_LIMIT', 'new')")
        with pytest.raises(sqlite3.IntegrityError):
            c.execute("INSERT INTO violation (schedule_id, rule_code, detail) VALUES (1, 'NOT_A_RULE', 'x')")
        assert {"exempt_count", "diverted_count", "ground_delay", "airborne_delay"} <= {r["name"] for r in c.execute("PRAGMA table_info(metrics)")}
        old_run = c.execute("SELECT exemptions_on, max_airborne_delay, exempt_flight_ids FROM run WHERE run_id = 1").fetchone()
        assert tuple(old_run) == (0, 60, "[]")  # an old run reads as "exemptions off"
        # Ground delay backfilled from stored data: affected flights 1 and 2 -> 10 + 5; flight 3 is unaffected.
        ground = dict(c.execute("SELECT schedule_id, ground_delay FROM metrics").fetchall())
        assert ground == {1: 0, 2: 15}
    finally:
        c.close()
