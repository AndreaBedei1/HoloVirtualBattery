"""The benchmark runner builds each scenario exactly as the application applies the preset."""

import importlib.util
from pathlib import Path

import pytest

from holoenergy.dashboard.api import projects
from holoenergy.dashboard.api.presets import preset, preset_ids, preset_mission
from holoenergy.dashboard.api.simulation import SimulationManager

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("run_benchmark", ROOT / "tools/run_benchmark.py")
run_benchmark = importlib.util.module_from_spec(spec)
spec.loader.exec_module(run_benchmark)

pytestmark = pytest.mark.filterwarnings("ignore::UserWarning")


@pytest.mark.parametrize("preset_id", preset_ids())
def test_benchmark_project_is_the_default_robot_with_the_preset_mission(preset_id):
    built = run_benchmark.benchmark_project(preset_id)
    reference = projects.new_project()
    assert built["robot"] == reference["robot"]
    expected = projects.refit_mission(reference, preset_mission(reference, preset_id))
    assert built["mission"] == expected
    assert built["mission"]["preset"] == preset_id
    assert built["mission"]["scenario"]["world"] == preset(preset_id)["world"]
    projects.validate_project(built)


def test_default_inspection_is_the_new_project_mission_unchanged():
    built = run_benchmark.benchmark_project(run_benchmark.DEFAULT_MISSION)
    reference = projects.new_project()
    assert built["robot"] == reference["robot"]
    assert built["mission"]["phases"] == reference["mission"]["phases"]
    assert built["mission"]["scenario"]["world"] == "SimpleUnderwater"
    assert built["mission"].get("preset") is None
    projects.validate_project(built)
    job = SimulationManager(ROOT / "runs" / "unused", 0).build_job(built, "auto", "t", False)
    assert job["scenario"]["world"] == "SimpleUnderwater"
    assert job["scenario"]["agents"][0]["location"] == [0.0, 0.0, -5.0]


def test_runs_stay_out_of_the_repository():
    assert run_benchmark.RUNS.relative_to(ROOT).parts[0] == "runs"
    assert "runs/" in (ROOT / ".gitignore").read_text(encoding="utf-8").splitlines()
