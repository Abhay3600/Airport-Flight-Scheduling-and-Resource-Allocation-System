# Flight Scheduling and Resource Allocation System

[![CI](https://github.com/Abhay3600/Airport-Flight-Scheduling-and-Resource-Allocation-System/actions/workflows/ci.yml/badge.svg)](https://github.com/Abhay3600/Airport-Flight-Scheduling-and-Resource-Allocation-System/actions/workflows/ci.yml)

Team 13 · Theme 03 (Constraint-based timetable scheduling) · Guide: Prof. Vidya Handur

Compares standard Ration-by-Schedule (RBS) with passenger-weighted RBS after a runway capacity drop, on synthetic single-airport data. The specification is [PRD.md](PRD.md).

| Engine | Owner | What it does | Code |
|---|---|---|---|
| E1 Scenario (DBMS) | Ayaan | Seeded synthetic scenarios, integrity rules, SQLite storage | `services/e1_scenario/` |
| E2 Integer program (DMS) | Abhay | Baseline schedule, SCIP via OR-Tools | `services/e2_model/` |
| E3 Rationing (DAA) | Pranav | Standard RBS, Hungarian, airline-share constraint | `services/e3_rationing/` |
| E4 Orchestration (WT) | Sumit | Login and roles, Run All, verifier, metrics, run storage | `services/e4_orchestrator/` |

## Run it (Windows, from the repo root)

Needs Python 3.12 (the `py` launcher), Node 20+ and [uv](https://docs.astral.sh/uv/) (`py -3.12 -m pip install --user uv`).

```powershell
py -3.12 -m uv sync                                  # Python environment from uv.lock
py -3.12 -m uv run python scripts/init_env.py        # .env with random secrets; prints the two logins
py -3.12 -m uv run python scripts/start_all.py       # E1-E4 on ports 8000-8003 (Ctrl+C stops all)
```

In a second terminal:

```powershell
cd frontend
npm ci
npm run dev                                          # http://localhost:5173
```

Optional demo data (engines must be running): `py -3.12 -m uv run python scripts/demo_data.py`

Logins: `coordinator` (Slot Coordinator, full access) and `scheduler` (Airline Scheduler, view only). Passwords are in `.env`, which git ignores.

Frontend without a backend (fake data, for UI work only): `npm run dev:mock`.

## Configuration

`scripts/init_env.py` writes `.env` from `.env.example` with random secrets. Variables:

| Variable | Default | Purpose |
|---|---|---|
| `JWT_SECRET` | (generated) | Signs login tokens issued by E4 |
| `SERVICE_KEY` | (generated) | Shared key E4 uses to call E1-E3 |
| `DB_PATH` | `data/app.db` | SQLite database file |
| `TOKEN_MINUTES` | `60` | Login token lifetime |
| `SEED_COORDINATOR_PASSWORD` | (generated) | Password for the `coordinator` login |
| `SEED_SCHEDULER_PASSWORD` | (generated) | Password for the `scheduler` login |
| `E1_URL` / `E2_URL` / `E3_URL` | `http://127.0.0.1:8001` … `8003` | Internal engine addresses |

Environment variables set in the shell override `.env`.

## Tests

```powershell
py -3.12 -m uv run pytest
```

105 tests map to the PRD test IDs (TC-FR-01 … TC-NFR-04, TC-FR-S1): seed reproducibility, integrity rollback, brute-force optimum on 6-flight instances, arrival order, the 10-affected / 6-slot shortfall, weighted ≤ standard, share shift ≤ tolerance, injected verifier violations, 401/403 on every protected route, Run All timing and re-run reproducibility.

## Evaluation and documentation

```powershell
py -3.12 -m uv run python scripts/evaluate_disruptions.py   # FR-S1: 5 disruption levels x 5 seeds, no servers needed
```

Results are saved to `results/disruption_eval.md` (tables) and `results/disruption_eval.json` (full numbers).
The E3 complexity analysis (FR-C1) is in `documents/complexity_e3.md`.

## Layout

```
services/common/   shared contracts (models.py), slot maths (slots.py), fairness, DB helper, config
services/e1..e4/   one FastAPI app per engine; E1-E3 are internal (service key), E4 is the public API
db/schema.sql      relational schema (PRD §10)
frontend/          React + Vite: landing page, console, dashboard
scripts/           init_env, seed_users, start_all, demo_data, evaluate_disruptions
tests/             pytest suite
results/           saved FR-S1 evaluation output
documents/         E3 complexity write-up (FR-C1)
```

## Contributing

1. Branch from `main` as `feature/<name>` or `fix/<name>`.
2. Run `py -3.12 -m uv run pytest` and, for frontend changes, `npm run build` in `frontend/`.
3. Open a pull request into `main`. CI must pass before merging.
