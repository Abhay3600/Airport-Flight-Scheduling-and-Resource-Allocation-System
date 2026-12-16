-- PRD §10. SQLite. Every connection must run PRAGMA foreign_keys=ON (services/common/db.py does).
-- Times are integer minutes from midnight. E1 owns the scenario tables, E4 owns users and runs.

-- [A1] Reference airports. Rows are loaded from services/common/geo.py by init_db (single source of truth).
CREATE TABLE IF NOT EXISTS airport (
    airport_id  INTEGER PRIMARY KEY,
    code        TEXT    NOT NULL UNIQUE,
    name        TEXT    NOT NULL,
    lat_e6      INTEGER NOT NULL CHECK (lat_e6 BETWEEN -90000000 AND 90000000),
    lon_e6      INTEGER NOT NULL CHECK (lon_e6 BETWEEN -180000000 AND 180000000)
);

CREATE TABLE IF NOT EXISTS scenario (
    scenario_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    seed            INTEGER NOT NULL CHECK (seed >= 0),
    n_flights       INTEGER NOT NULL CHECK (n_flights > 0),
    n_airlines      INTEGER NOT NULL CHECK (n_airlines > 0),
    n_runways       INTEGER NOT NULL CHECK (n_runways > 0),
    load_factor     REAL    NOT NULL CHECK (load_factor > 0 AND load_factor <= 1),
    historic_share  REAL    NOT NULL CHECK (historic_share >= 0 AND historic_share <= 1),
    bin_minutes     INTEGER NOT NULL CHECK (bin_minutes > 0 AND 60 % bin_minutes = 0),
    day_start       INTEGER NOT NULL CHECK (day_start >= 0 AND day_start < 1440),
    day_end         INTEGER NOT NULL CHECK (day_end <= 1440),
    dataset_hash    TEXT    NOT NULL,
    created_at      TEXT    NOT NULL,
    hub_airport_id  INTEGER REFERENCES airport(airport_id),  -- [A1] NULL only for scenarios made before A1
    CHECK (day_end > day_start)
);

CREATE TABLE IF NOT EXISTS airline (
    airline_id    INTEGER PRIMARY KEY AUTOINCREMENT,
    scenario_id   INTEGER NOT NULL REFERENCES scenario(scenario_id) ON DELETE CASCADE,
    airline_code  TEXT    NOT NULL,
    airline_name  TEXT    NOT NULL,
    UNIQUE (scenario_id, airline_code),
    UNIQUE (scenario_id, airline_id)
);

CREATE TABLE IF NOT EXISTS runway (
    runway_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    scenario_id    INTEGER NOT NULL REFERENCES scenario(scenario_id) ON DELETE CASCADE,
    runway_name    TEXT    NOT NULL,
    declared_rate  INTEGER NOT NULL CHECK (declared_rate > 0),
    UNIQUE (scenario_id, runway_name),
    UNIQUE (scenario_id, runway_id)
);

CREATE TABLE IF NOT EXISTS flight (
    flight_id          INTEGER PRIMARY KEY AUTOINCREMENT,
    scenario_id        INTEGER NOT NULL REFERENCES scenario(scenario_id) ON DELETE CASCADE,
    airline_id         INTEGER NOT NULL,
    flight_number      TEXT    NOT NULL,
    scheduled_arrival  INTEGER NOT NULL CHECK (scheduled_arrival >= 0 AND scheduled_arrival < 1440),
    seats              INTEGER NOT NULL CHECK (seats > 0),
    passengers         INTEGER NOT NULL CHECK (passengers >= 0),
    historic           INTEGER NOT NULL CHECK (historic IN (0, 1)),
    CHECK (passengers <= seats),
    UNIQUE (scenario_id, flight_number),
    -- the airline must belong to the same scenario
    FOREIGN KEY (scenario_id, airline_id) REFERENCES airline (scenario_id, airline_id)
);

-- [A1] Route legs to the hub. Cross-row rules (chaining, ends at the hub) are checked in E1 code.
CREATE TABLE IF NOT EXISTS flight_leg (
    flight_id        INTEGER NOT NULL REFERENCES flight(flight_id) ON DELETE CASCADE,
    leg_no           INTEGER NOT NULL CHECK (leg_no >= 1),
    from_airport_id  INTEGER NOT NULL REFERENCES airport(airport_id),
    to_airport_id    INTEGER NOT NULL REFERENCES airport(airport_id),
    distance_km      INTEGER NOT NULL CHECK (distance_km > 0),
    dep_time         INTEGER NOT NULL,
    arr_time         INTEGER NOT NULL,
    CHECK (arr_time > dep_time),
    CHECK (from_airport_id <> to_airport_id),
    PRIMARY KEY (flight_id, leg_no)
);

CREATE TABLE IF NOT EXISTS capacity_event (
    event_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    scenario_id   INTEGER NOT NULL REFERENCES scenario(scenario_id) ON DELETE CASCADE,
    runway_id     INTEGER NOT NULL,
    start_time    INTEGER NOT NULL,
    end_time      INTEGER NOT NULL,
    reduced_rate  INTEGER NOT NULL CHECK (reduced_rate >= 0),
    reason        TEXT    NOT NULL DEFAULT '',
    CHECK (end_time > start_time),
    FOREIGN KEY (scenario_id, runway_id) REFERENCES runway (scenario_id, runway_id)
);

CREATE TABLE IF NOT EXISTS user_account (
    username       TEXT PRIMARY KEY,
    password_hash  TEXT NOT NULL,
    role           TEXT NOT NULL CHECK (role IN ('COORDINATOR', 'AIRLINE_SCHEDULER'))
);

CREATE TABLE IF NOT EXISTS run (
    run_id              INTEGER PRIMARY KEY AUTOINCREMENT,
    username            TEXT    NOT NULL REFERENCES user_account(username),
    scenario_id         INTEGER NOT NULL REFERENCES scenario(scenario_id) ON DELETE CASCADE,
    event_id            INTEGER REFERENCES capacity_event(event_id) ON DELETE CASCADE,
    rerun_of            INTEGER REFERENCES run(run_id) ON DELETE SET NULL,
    seed                INTEGER NOT NULL,
    max_delay           INTEGER NOT NULL CHECK (max_delay > 0),
    fairness_tolerance  REAL    NOT NULL CHECK (fairness_tolerance >= 0 AND fairness_tolerance <= 100),
    historic_weight     REAL    NOT NULL CHECK (historic_weight >= 1),
    status              TEXT    NOT NULL CHECK (status IN ('COMPLETED', 'FAILED', 'BASELINE_ONLY')),
    failure_reason      TEXT,
    reproducible        INTEGER CHECK (reproducible IN (0, 1)),
    affected_flight_ids TEXT    NOT NULL DEFAULT '[]',
    created_at          TEXT    NOT NULL,
    -- [A1] exemption settings and the exempt / diverted flights E3 reported
    exemptions_on       INTEGER NOT NULL DEFAULT 0 CHECK (exemptions_on IN (0, 1)),
    announce_lead       INTEGER NOT NULL DEFAULT 60 CHECK (announce_lead >= 0),
    exemption_radius_km INTEGER NOT NULL DEFAULT 1000 CHECK (exemption_radius_km >= 0),
    max_airborne_delay  INTEGER NOT NULL DEFAULT 60 CHECK (max_airborne_delay > 0),
    exempt_flight_ids   TEXT    NOT NULL DEFAULT '[]',
    diverted_flight_ids TEXT    NOT NULL DEFAULT '[]',
    CHECK (exemptions_on = 0 OR max_airborne_delay <= max_delay)
);

CREATE TABLE IF NOT EXISTS schedule (
    schedule_id    INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id         INTEGER NOT NULL REFERENCES run(run_id) ON DELETE CASCADE,
    method         TEXT    NOT NULL CHECK (method IN ('BASELINE', 'STANDARD_RBS', 'WEIGHTED_RBS')),
    is_valid       INTEGER NOT NULL CHECK (is_valid IN (0, 1)),
    solver_status  TEXT    NOT NULL,
    flags          TEXT    NOT NULL DEFAULT '[]',
    UNIQUE (run_id, method)
);

CREATE TABLE IF NOT EXISTS schedule_entry (
    schedule_id  INTEGER NOT NULL REFERENCES schedule(schedule_id) ON DELETE CASCADE,
    flight_id    INTEGER NOT NULL,
    runway_id    INTEGER,            -- NULL = unassigned
    slot_start   INTEGER,
    delay        INTEGER,
    PRIMARY KEY (schedule_id, flight_id)
);

CREATE TABLE IF NOT EXISTS violation (
    violation_id  INTEGER PRIMARY KEY AUTOINCREMENT,
    schedule_id   INTEGER NOT NULL REFERENCES schedule(schedule_id) ON DELETE CASCADE,
    rule_code     TEXT    NOT NULL CHECK (rule_code IN ('ONE_SLOT', 'BEFORE_SCHEDULED', 'CAPACITY', 'CLOSED_RUNWAY', 'MAX_DELAY', 'UNKNOWN_REF',
                                                    'AIRBORNE_LIMIT')),
    flight_id     INTEGER,
    runway_id     INTEGER,
    detail        TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS metrics (
    schedule_id            INTEGER PRIMARY KEY REFERENCES schedule(schedule_id) ON DELETE CASCADE,
    total_flight_delay     INTEGER NOT NULL,
    total_passenger_delay  INTEGER NOT NULL,
    max_flight_delay       INTEGER NOT NULL,
    runway_utilization     REAL    NOT NULL,
    runtime_ms             INTEGER NOT NULL,
    airline_share_shift    REAL,
    unassigned_count       INTEGER NOT NULL,
    unassigned_passengers  INTEGER NOT NULL,
    exempt_count           INTEGER NOT NULL DEFAULT 0,  -- [A1]
    diverted_count         INTEGER NOT NULL DEFAULT 0,  -- [A1]
    ground_delay           INTEGER NOT NULL DEFAULT 0,  -- [A1] held, assigned affected flights
    airborne_delay         INTEGER NOT NULL DEFAULT 0   -- [A1] exempt, assigned flights
);

CREATE TABLE IF NOT EXISTS metrics_airline_delay (
    schedule_id   INTEGER NOT NULL REFERENCES schedule(schedule_id) ON DELETE CASCADE,
    airline_id    INTEGER NOT NULL,
    flight_delay  INTEGER NOT NULL,
    PRIMARY KEY (schedule_id, airline_id)
);

-- [A1] Flight delay per final-leg distance band (multivalued, so its own table, as for airlines).
CREATE TABLE IF NOT EXISTS metrics_band_delay (
    schedule_id   INTEGER NOT NULL REFERENCES schedule(schedule_id) ON DELETE CASCADE,
    band          TEXT    NOT NULL CHECK (band IN ('<500', '500-1000', '>1000')),
    flight_delay  INTEGER NOT NULL,
    PRIMARY KEY (schedule_id, band)
);

CREATE INDEX IF NOT EXISTS ix_flight_scenario ON flight (scenario_id);
CREATE INDEX IF NOT EXISTS ix_run_scenario ON run (scenario_id);
CREATE INDEX IF NOT EXISTS ix_schedule_run ON schedule (run_id);
