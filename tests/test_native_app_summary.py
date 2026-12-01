"""The committed EXP15 table is reproducible from the copied run reports (C41-C48).

`tools/summarise_native_runs.py build` reads only `experiments/results/native_app/` and must
regenerate `native_app_runs.json` and `native_app_runs.md` byte for byte. The content checks
fail if a run, a repeat group or a launcher check disappears from the evidence.
"""

import importlib.util
import json
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "experiments" / "results" / "native_app"
SEABED = ("20261201-164038-9fba01", "20261201-180431-be8819")


@pytest.fixture(scope="module")
def tool():
    spec = importlib.util.spec_from_file_location(
        "summarise_native_runs", ROOT / "tools" / "summarise_native_runs.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture(scope="module")
def rebuilt(tool, tmp_path_factory):
    out = tmp_path_factory.mktemp("native_app")
    tool.build(out)
    return out


def test_build_reproduces_the_committed_table(rebuilt):
    for name in ("native_app_runs.json", "native_app_runs.md"):
        committed = (RESULTS / name).read_text(encoding="utf-8")
        assert (rebuilt / name).read_text(encoding="utf-8") == committed, name


def test_table_keeps_failures_completions_and_the_seabed_repeat(rebuilt):
    data = json.loads((rebuilt / "native_app_runs.json").read_text(encoding="utf-8"))
    runs = {r["run_id"][:22]: r for r in data["runs"]}
    assert len(runs) == 15
    failed = [r for r in runs.values() if r["outcome"] == "failed"]
    assert len(failed) == 6 and all(r["show_viewport"] and not r["has_report"] for r in failed)
    hidden, shown = (runs[k] for k in SEABED)
    assert (hidden["show_viewport"], shown["show_viewport"]) == (False, True)
    assert hidden["report"]["terminal_energy_Wh"] == shown["report"]["terminal_energy_Wh"]
    assert shown["phases_timed_out"] == ["shift_1", "lane_3"]
    assert all(r["rows"]["min_derating_factor"] == 1.0 for r in runs.values() if r["has_report"])
    seabed = [g for g in data["repeat_groups"] if g["plan_name"] == "seabed-survey"]
    assert seabed and seabed[0]["identical_category_energies"] and seabed[0]["identical_phase_log"]


def test_report_closure_and_launcher_power_limit(rebuilt):
    data = json.loads((rebuilt / "native_app_runs.json").read_text(encoding="utf-8"))
    for run in data["runs"]:
        if run["has_report"]:
            closure = run["report"]["closure"]
            assert abs(closure["terminal_minus_categories_Wh"]) < 1e-9
            assert abs(closure["ocv_minus_terminal_minus_losses_Wh"]) < 1e-9
    checks = {c["check"]: c for c in data["launcher_checks"]}
    limited = checks["power_limit"]["result"]["limited"]
    assert limited["min_derating_factor"] < 0.2 and limited["applied_over_commanded_force"] < 0.25
    assert all(g["native_untracked"] for c in checks.values() for g in c["git"] if g)
