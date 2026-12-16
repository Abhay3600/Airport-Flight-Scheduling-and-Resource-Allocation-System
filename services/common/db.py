"""The only way to open the database (PRD §17 rule 2): foreign keys ON, WAL, busy timeout."""

from __future__ import annotations

import sqlite3
from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager, contextmanager
from pathlib import Path

from .config import ROOT, get_settings

SCHEMA = ROOT / "db" / "schema.sql"


def connect(path: Path | None = None) -> sqlite3.Connection:
    db_path = path or get_settings().db_path
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path, timeout=5.0, isolation_level=None, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


@contextmanager
def transaction(conn: sqlite3.Connection) -> Iterator[sqlite3.Connection]:
    """All-or-nothing block: commits on success, rolls back on any error."""
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield conn
    except BaseException:
        conn.execute("ROLLBACK")
        raise
    else:
        conn.execute("COMMIT")


def init_db(path: Path | None = None) -> None:
    conn = connect(path)
    try:
        conn.executescript(SCHEMA.read_text(encoding="utf-8"))
        _upgrade(conn)
        _load_airports(conn)
    finally:
        conn.close()


UPGRADE_COLUMNS: dict[str, list[tuple[str, str]]] = {  # [A1] columns added after the first release
    "scenario": [("hub_airport_id", "INTEGER REFERENCES airport(airport_id)")],
    "run": [
        ("exemptions_on", "INTEGER NOT NULL DEFAULT 0 CHECK (exemptions_on IN (0, 1))"),
        ("announce_lead", "INTEGER NOT NULL DEFAULT 60 CHECK (announce_lead >= 0)"),
        ("exemption_radius_km", "INTEGER NOT NULL DEFAULT 1000 CHECK (exemption_radius_km >= 0)"),
        ("max_airborne_delay", "INTEGER NOT NULL DEFAULT 60 CHECK (max_airborne_delay > 0)"),
        ("exempt_flight_ids", "TEXT NOT NULL DEFAULT '[]'"),
        ("diverted_flight_ids", "TEXT NOT NULL DEFAULT '[]'"),
    ],
    "metrics": [(c, "INTEGER NOT NULL DEFAULT 0") for c in ("exempt_count", "diverted_count", "ground_delay", "airborne_delay")],
}


def _upgrade(conn: sqlite3.Connection) -> None:
    """[A1] Bring a database made before amendment A1 up to date. CREATE TABLE IF NOT EXISTS adds new
    tables but never new columns or CHECK changes, so do those here. Idempotent; old rows keep working.
    (A table-level CHECK cannot be added by ALTER; on an upgraded DB the run cross-check stays in Pydantic.)"""
    added: set[tuple[str, str]] = set()
    for table, columns in UPGRADE_COLUMNS.items():
        have = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})")}
        for name, ddl in columns:
            if name not in have:
                conn.execute(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}")
                added.add((table, name))
    if ("metrics", "ground_delay") in added:
        # Old runs had no exemptions, so every affected flight was held: their ground delay is the stored delay
        # of the affected flights. Filling it in keeps old runs correct and their re-runs reproducible (NFR-02).
        conn.execute("""
            UPDATE metrics SET ground_delay = (
                SELECT COALESCE(SUM(se.delay), 0)
                FROM schedule s JOIN run r ON r.run_id = s.run_id
                JOIN schedule_entry se ON se.schedule_id = s.schedule_id
                WHERE s.schedule_id = metrics.schedule_id AND s.method <> 'BASELINE' AND se.delay IS NOT NULL
                  AND se.flight_id IN (SELECT value FROM json_each(r.affected_flight_ids)))""")
    # The violation rule-code CHECK gained AIRBORNE_LIMIT. SQLite cannot alter a CHECK, so rebuild that table
    # (nothing references it) and keep its rows.
    sql = conn.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='violation'").fetchone()["sql"]
    if "AIRBORNE_LIMIT" not in sql:
        new_sql = sql.replace("CREATE TABLE violation", "CREATE TABLE violation_new", 1).replace("'UNKNOWN_REF')", "'UNKNOWN_REF', 'AIRBORNE_LIMIT')", 1)
        with transaction(conn):
            conn.execute(new_sql)
            conn.execute("INSERT INTO violation_new SELECT * FROM violation")
            conn.execute("DROP TABLE violation")
            conn.execute("ALTER TABLE violation_new RENAME TO violation")


def _load_airports(conn: sqlite3.Connection) -> None:
    """[A1] Reference airports come from common/geo.py, the single source of truth."""
    from .geo import AIRPORTS

    with transaction(conn):
        conn.executemany(
            """INSERT INTO airport (airport_id, code, name, lat_e6, lon_e6) VALUES (?,?,?,?,?)
               ON CONFLICT(airport_id) DO UPDATE SET code=excluded.code, name=excluded.name,
                                                     lat_e6=excluded.lat_e6, lon_e6=excluded.lon_e6""",
            [(a.airport_id, a.code, a.name, a.lat_e6, a.lon_e6) for a in AIRPORTS],
        )


@asynccontextmanager
async def db_lifespan(_app: object) -> AsyncIterator[None]:
    """FastAPI lifespan for services that own tables: create the schema and run the FK self-check."""
    init_db()
    conn = connect()
    try:
        assert_foreign_keys(conn)
    finally:
        conn.close()
    yield


def assert_foreign_keys(conn: sqlite3.Connection) -> None:
    """Startup self-check: a service refuses to run if FK enforcement is off."""
    if conn.execute("PRAGMA foreign_keys").fetchone()[0] != 1:
        raise RuntimeError("SQLite foreign keys are OFF; refusing to start.")
