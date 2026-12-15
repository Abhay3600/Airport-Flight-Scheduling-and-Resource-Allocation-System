"""TC-FR-S1: the 5-level disruption evaluation runs end to end and its results respect the PRD rules."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from evaluate_disruptions import LEVELS, evaluate  # noqa: E402

from services.common.models import ScenarioInput  # noqa: E402


def test_five_levels_valid_and_fair():
    r = evaluate(ScenarioInput(n_flights=80, n_airlines=3, n_runways=2, seed=7), max_delay=120, tolerance=5.0, historic_weight=3.0)
    assert r["baseline_status"] == "OPTIMAL"
    assert r["baseline"]["violations"] == []
    assert [lv["level"] for lv in r["levels"]] == [code for code, *_ in LEVELS]
    for lv in r["levels"]:
        std, wgt = lv["standard_rbs"], lv["weighted_rbs"]
        assert std["violations"] == [] and wgt["violations"] == []
        assert wgt["airline_share_shift"] <= 5.0
        if std["unassigned_count"] == 0 and wgt["unassigned_count"] == 0:
            assert wgt["total_passenger_delay"] <= std["total_passenger_delay"]
        assert wgt["unassigned_passengers"] <= std["unassigned_passengers"]
