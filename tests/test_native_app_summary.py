"""The committed EXP15 table is reproducible from the copied run reports (C41-C48).

`tools/summarise_native_runs.py build` reads only `experiments/results/native_app/` and must
regenerate `native_app_runs.json` and `native_app_runs.md` byte for byte. The content checks
fail if a run, a repeat group or a launcher check disappears from the evidence.
"""

import importlib.util
import json
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "experiments" / "results" / "native_app"
SEABED = ("20261201-164038-9fba01", "20261201-180431-be8819")  # lanes to x = 55 m (obstructed)
SEABED_CORRECTED = "20261201-201806-876ec9"  # lanes to x = 50 m
# tools/run_benchmark.py from clean commits: the four scenarios and the default mission twice
CLEAN_BENCHMARK = (
    "20261201-223503-98903f",
    "20261201-224114-a91f04",
    "20261201-224851-9e100e",
    "20261201-225807-717040",
    "20261201-230427-612bf3",
    "20261201-230754-64ce0e",
)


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
    # Numbers equal up to float rounding: Python 3.12 adds floats with compensated summation,
    # so a sum that is 0.0 on 3.10/3.11 can be -5.6e-17 on 3.12 (and the other way round).
    built = json.loads((rebuilt / "native_app_runs.json").read_text(encoding="utf-8"))
    committed = json.loads((RESULTS / "native_app_runs.json").read_text(encoding="utf-8"))
    _assert_close(built, committed)
    md = (RESULTS / "native_app_runs.md").read_text(encoding="utf-8")
    assert (rebuilt / "native_app_runs.md").read_text(encoding="utf-8") == md


def _assert_close(a, b, where="$"):
    """Nested JSON equality; numbers within 1e-12 absolute or 1e-9 relative."""
    if isinstance(a, dict) and isinstance(b, dict):
        assert a.keys() == b.keys(), where
        for k in a:
            _assert_close(a[k], b[k], f"{where}.{k}")
    elif isinstance(a, list) and isinstance(b, list):
        assert len(a) == len(b), where
        for i, (x, y) in enumerate(zip(a, b, strict=True)):
            _assert_close(x, y, f"{where}[{i}]")
    elif isinstance(a, float) or isinstance(b, float):
        assert a == pytest.approx(b, rel=1e-9, abs=1e-12), where
    else:
        assert a == b, where


def test_table_keeps_failures_completions_and_the_seabed_repeat(rebuilt):
    data = json.loads((rebuilt / "native_app_runs.json").read_text(encoding="utf-8"))
    runs = {r["run_id"][:22]: r for r in data["runs"]}
    assert len(runs) == 22
    failed = [r for r in runs.values() if r["outcome"] == "failed"]
    assert len(failed) == 6 and all(r["show_viewport"] and not r["has_report"] for r in failed)
    hidden, shown = (runs[k] for k in SEABED)
    assert (hidden["show_viewport"], shown["show_viewport"]) == (False, True)
    assert hidden["report"]["terminal_energy_Wh"] == shown["report"]["terminal_energy_Wh"]
    assert shown["phases_timed_out"] == ["shift_1", "lane_3"]
    assert all(r["rows"]["min_derating_factor"] == 1.0 for r in runs.values() if r["has_report"])
    seabed = [g for g in data["repeat_groups"] if g["plan_name"] == "seabed-survey"]
    assert seabed and seabed[0]["identical_category_energies"] and seabed[0]["identical_phase_log"]
    # The corrected survey: no phase on timeout, no stall, level attitude (no seabed contact).
    corrected = runs[SEABED_CORRECTED]
    assert corrected["outcome"] == "completed" and corrected["phases_timed_out"] == []
    assert corrected["rows"]["stalled_s"] == 0.0
    assert max(corrected["rows"]["max_abs_roll_deg"], corrected["rows"]["max_abs_pitch_deg"]) < 0.01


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
    gits = [g for c in checks.values() for g in c["git"]]
    assert len(checks) == 8 and all(g and g["dirty"] is False for g in gits)
    assert not any(g["native_untracked"] for g in gits)


def test_clean_benchmark_runs_are_accepted_and_repeat_earlier_runs(rebuilt):
    data = json.loads((rebuilt / "native_app_runs.json").read_text(encoding="utf-8"))
    runs = {r["run_id"][:22]: r for r in data["runs"]}
    for key in CLEAN_BENCHMARK:
        run = runs[key]
        assert run["git"]["dirty"] is False, key
        assert run["outcome"] == "completed" and run["phases_timed_out"] == [], key
        assert run["rows"]["stalled_s"] == 0.0, key
    # every clean run has a twin with the same world, plan and configuration and equal energies
    for key in CLEAN_BENCHMARK:
        groups = [g for g in data["repeat_groups"] if any(r.startswith(key) for r in g["run_ids"])]
        assert len(groups) == 1 and len(groups[0]["run_ids"]) >= 2, key
        group = groups[0]
        assert group["terminal_energy_spread_Wh"] == 0, key
        assert group["identical_category_energies"] and group["identical_phase_log"], key


def test_collected_files_carry_no_machine_paths(tool, tmp_path):
    repo, venv = tmp_path / "work" / "repo", tmp_path / "envs" / "holo"
    prefixes = [(repo, "<repo>"), (venv, "<holoocean-venv>")]
    text = json.dumps(
        {
            "trace": str(repo / "runs" / "a.jsonl"),
            "python": (venv / "Scripts" / "python.exe").as_posix(),
            "sibling": str(repo) + "-other/x",
        }
    )
    clean = json.loads(tool.redact(text, prefixes))
    assert clean["trace"].startswith("<repo>") and str(tmp_path) not in clean["trace"]
    assert clean["python"] == "<holoocean-venv>/Scripts/python.exe"
    assert clean["sibling"] == str(repo) + "-other/x"  # only whole directory names match


def test_committed_run_evidence_has_no_machine_paths():
    pattern = re.compile(r"\b[A-Z]:[\/]+(?:Users|HOB|Andrea)\b", re.IGNORECASE)
    for path in RESULTS.rglob("*.json"):
        assert not pattern.search(path.read_text(encoding="utf-8")), path.name
