"""Run the mission-energy benchmark (EXP15): the four preset scenarios, one HoloOcean run each.

    uv run python tools/run_benchmark.py                       # all four, window hidden
    uv run python tools/run_benchmark.py --preset seabed-survey
    uv run python tools/run_benchmark.py --preset default-inspection default-inspection

Each run uses a fresh default project (BlueROV2 Heavy, default equipment and battery) with the
preset applied exactly as the application applies it, and starts it through the application's
:class:`SimulationManager` (automatic mode, one instance at a time). Reports land in
``runs/benchmark/runs``; ``tools/summarise_native_runs.py collect runs/benchmark/runs`` copies
them into ``experiments/results/native_app/``.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from holoenergy.dashboard.api import projects  # noqa: E402
from holoenergy.dashboard.api.presets import preset_ids, preset_mission  # noqa: E402
from holoenergy.dashboard.api.simulation import FINAL, SimulationManager  # noqa: E402

RUNS = ROOT / "runs" / "benchmark" / "runs"
TELEMETRY_PORT = 18795
DEFAULT_MISSION = "default-inspection"  # the new project's own mission, no preset applied
# the new project has no scenario; the application's own runs of it used this one
DEFAULT_SCENARIO = {
    "mode": "create",
    "world": "SimpleUnderwater",
    "agent_type": "BlueROV2",
    "location": [0.0, 0.0, -5.0],
    "rotation": [0.0, 0.0, 0.0],
}


def benchmark_project(preset_id):
    """A default project with the preset's mission, cleaned as the application cleans it."""
    project = projects.new_project(name=f"Benchmark {preset_id}")
    if preset_id == DEFAULT_MISSION:
        mission = {**project["mission"], "scenario": DEFAULT_SCENARIO}
    else:
        mission = preset_mission(project, preset_id)
    return {**project, "mission": projects.refit_mission(project, mission)}


def run(preset_id, runs_dir=RUNS, viewport=False, poll_s=5.0):
    manager = SimulationManager(Path(runs_dir), telemetry_port=TELEMETRY_PORT)
    status = manager.start(benchmark_project(preset_id), "auto", f"benchmark-{preset_id}", viewport)
    print("started", status.get("run_id"), flush=True)
    while status.get("state") not in FINAL:
        time.sleep(poll_s)
        status = manager.status()
    print(preset_id, json.dumps({k: status.get(k) for k in ("state", "run_id")}), flush=True)
    return status


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--preset", nargs="*", choices=[*preset_ids(), DEFAULT_MISSION])
    parser.add_argument("--window", action="store_true", help="show the HoloOcean window")
    args = parser.parse_args(argv)
    states = [run(p, viewport=args.window)["state"] for p in args.preset or preset_ids()]
    return 0 if all(s == "completed" for s in states) else 1


if __name__ == "__main__":
    sys.exit(main())
