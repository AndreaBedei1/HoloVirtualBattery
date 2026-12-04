"""Summarise the native HoloOcean runs started from the application and the launcher checks.

Two steps (EXP15, docs/paper/CLAIM_EVIDENCE_MATRIX.md C41-C48):

``collect``  copies, for every run directory of an application workspace, the run report
             (``<run_id>.json``, absent for runs that failed before the report) and the run
             provenance (``<run_id>/native.json``) into ``experiments/results/native_app/
             reports/``, and writes ``<run_id>.rows.json``: statistics of the per-tick rows
             (``energy.jsonl``, one row every ``row_every_ticks`` ticks) with the SHA256 of that
             file. The per-tick rows themselves are not copied. With ``--checks`` it also copies
             the launcher verification outputs (``runs/native_dev/verification/*.json``) and the
             reports of the runs they name into ``launcher_checks/``.
``build``    (default) reads only ``experiments/results/native_app/`` and writes
             ``native_app_runs.json`` and ``native_app_runs.md``. It is deterministic, so the
             committed table can be regenerated from the repository
             (``tests/test_native_app_summary.py``).

    uv run python tools/summarise_native_runs.py collect runs/gui_e2e/runs --checks runs/native_dev
    uv run python tools/summarise_native_runs.py build

Nothing is recomputed from the dynamics: energies, SOC, currents and voltages are the saved
report values. The row statistics are sampled (every 10 ticks in these runs), so the sampled
peak power is a lower bound of the per-tick peak.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import statistics
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "experiments" / "results" / "native_app"
WRENCH_TOL_N = (
    1e-6  # applied body wrench differs from the requested one (allocation/clamp/derating)
)
STALL_SPEED_M_S = 0.01  # analysis policy: vehicle practically at rest ...
STALL_POWER_W = 100.0  # ... while the thrusters draw more than this
SCHEMA = "native_app_runs/1"


def _load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def _dump(path, data):
    text = json.dumps(data, indent=1, sort_keys=True, ensure_ascii=False) + "\n"
    Path(path).write_text(text, encoding="utf-8", newline="\n")


def _sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def _canon_sha(value):
    text = json.dumps(value, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


# ------------------------------------------------------------------------------------- collect


def _local_prefixes():
    """Machine-specific directories and their placeholders, most specific first."""
    sys.path.insert(0, str(ROOT))
    from holoenergy.native.local_config import local_setting

    found = [(ROOT, "<repo>")]
    python = local_setting("HOLOENERGY_HOLOOCEAN_PYTHON", "holoocean_python")
    if python:
        found.append((Path(python).parents[1], "<holoocean-venv>"))
    binary = local_setting("HOLOENERGY_HOLOOCEAN_BINARY", "holoocean_binary")
    if binary:
        found.append((Path(binary).parents[4], "<holoocean-package>"))
    if os.environ.get("LOCALAPPDATA"):
        found.append((Path(os.environ["LOCALAPPDATA"]), "<LOCALAPPDATA>"))
    found += [(Path(tempfile.gettempdir()), "<tmp>"), (Path.home(), "<home>")]
    return sorted(found, key=lambda item: -len(str(item[0])))


def redact(text, prefixes=None):
    """Replace machine-specific directories (any separator, JSON-escaped or not)."""
    for path, placeholder in prefixes if prefixes is not None else _local_prefixes():
        parts = [re.escape(p.strip("\\/")) for p in Path(path).parts if p.strip("\\/")]
        if parts:
            # a POSIX absolute path: its root separator belongs to the replaced prefix
            root = r"[\\/]+" if str(path)[:1] in ("/", "\\") else ""
            pattern = root + r"[\\/]+".join(parts) + r"(?![\w.-])"
            text = re.sub(pattern, lambda _m, p=placeholder: p, text, flags=re.IGNORECASE)
    return text


def _copy_redacted(source, target, prefixes):
    text = Path(source).read_text(encoding="utf-8")
    Path(target).write_text(redact(text, prefixes), encoding="utf-8", newline="")


def row_statistics(jsonl):
    """Sampled statistics of one ``energy.jsonl`` (rows are not copied)."""
    rows = [json.loads(line) for line in Path(jsonl).read_text(encoding="utf-8").splitlines()]
    rows = [r for r in rows if r]
    if not rows:
        return {"energy_jsonl_sha256": _sha(jsonl), "rows": 0}
    times = [r["time_s"] for r in rows]
    step = (
        statistics.median([b - a for a, b in zip(times, times[1:], strict=False)])
        if len(rows) > 1
        else 0.0
    )
    stalled = 0.0
    not_met = 0
    for r in rows:
        gap = [abs(a - b) for a, b in zip(r["requested_wrench"], r["applied_wrench"], strict=True)]
        not_met += max(gap) > WRENCH_TOL_N
        speed = math.sqrt(sum(v * v for v in r["velocity_m_s"]))
        if speed < STALL_SPEED_M_S and r["power_propulsion_W"] > STALL_POWER_W:
            stalled += step
    return {
        "energy_jsonl_sha256": _sha(jsonl),
        "rows": len(rows),
        "row_interval_s": step,
        "sampled_peak_total_power_W": max(r["power_total_W"] for r in rows),
        "sampled_peak_propulsion_power_W": max(r["power_propulsion_W"] for r in rows),
        "min_derating_factor": min(r["derating_factor"] for r in rows),
        "rows_power_limited": sum(r["derating_factor"] < 1.0 for r in rows),
        "battery_states": sorted({r["battery_state"] for r in rows}),
        "rows_wrench_not_met": not_met,
        "max_abs_roll_deg": max(abs(r["rpy_deg"][0]) for r in rows),
        "max_abs_pitch_deg": max(abs(r["rpy_deg"][1]) for r in rows),
        "stalled_s": stalled,
        "definitions": {
            "rows_wrench_not_met": f"max |requested - applied wrench| > {WRENCH_TOL_N} (N, N m)",
            "stalled_s": f"row time with speed < {STALL_SPEED_M_S} m/s and propulsion power > "
            f"{STALL_POWER_W} W (analysis policy)",
        },
    }


def collect(runs_dir, checks_dir=None):
    reports = OUT / "reports"
    reports.mkdir(parents=True, exist_ok=True)
    runs_dir = Path(runs_dir)
    prefixes = _local_prefixes()
    for native in sorted(runs_dir.glob("*/native.json")):
        run_id = native.parent.name
        _copy_redacted(native, reports / f"{run_id}.native.json", prefixes)
        report = runs_dir / f"{run_id}.json"
        if report.is_file():
            _copy_redacted(report, reports / f"{run_id}.report.json", prefixes)
        rows = native.parent / "energy.jsonl"
        if rows.is_file():
            _dump(reports / f"{run_id}.rows.json", row_statistics(rows))
    if checks_dir:
        _collect_checks(Path(checks_dir), prefixes)


def _collect_checks(checks_dir, prefixes):
    target = OUT / "launcher_checks"
    (target / "reports").mkdir(parents=True, exist_ok=True)
    for path in sorted((checks_dir / "verification").glob("*.json")):
        _copy_redacted(path, target / path.name, prefixes)
        for run_id in sorted(_run_ids(_load(path))):
            source = checks_dir / "runs" / f"{run_id}.json"
            if source.is_file():
                _copy_redacted(source, target / "reports" / f"{run_id}.report.json", prefixes)


def _run_ids(value):
    if isinstance(value, dict):
        found = {value["run_id"]} if isinstance(value.get("run_id"), str) else set()
        return found.union(*(_run_ids(v) for v in value.values()))
    return set()


# --------------------------------------------------------------------------------------- build


def _git(report):
    git = (report or {}).get("provenance", {}).get("git") or {}
    status = [line for line in (git.get("working_tree_status") or "").splitlines() if line]
    return {
        "commit": git.get("commit"),
        "dirty": git.get("dirty"),
        "tracked_changes": [line for line in status if not line.startswith("??")],
        "untracked": [line[3:] for line in status if line.startswith("??")],
    }


def _phases(native):
    out = []
    for phase in native.get("phase_log") or []:
        duration = phase["end_s"] - phase["start_s"] if phase.get("end_s") is not None else None
        out.append({"name": phase["name"], "outcome": phase["outcome"], "duration_s": duration})
    return out


def _closure(report):
    cats = report["category_energy_Wh"]
    bus = sum(v for k, v in cats.items() if k != "battery_losses")
    return {
        "terminal_minus_categories_Wh": report["terminal_energy_Wh"] - bus,
        "ocv_minus_terminal_minus_losses_Wh": report["total_ocv_work_Wh"]
        - report["terminal_energy_Wh"]
        - cats["battery_losses"],
    }


def _energy(report):
    if report is None:
        return {}
    evidence = report.get("evidence") or {}
    return {
        "duration_s": report["duration_s"],
        "terminal_energy_Wh": report["terminal_energy_Wh"],
        "total_ocv_work_Wh": report["total_ocv_work_Wh"],
        "soc_loss": report["soc_loss"],
        "peak_current_A": report["peak_current_A"],
        "minimum_voltage_V": report["minimum_voltage_V"],
        "category_energy_Wh": report["category_energy_Wh"],
        "evidence_share_percent": evidence.get("share_percent"),
        "dynamics_dependent_share_percent": (evidence.get("dynamics_evidence") or {}).get(
            "dependent_share_percent"
        ),
        "ocv_grade": (evidence.get("voltage_dependence") or {}).get("ocv_grade"),
        "closure": _closure(report),
        "mission_name": (report.get("mission") or {}).get("name"),
        "label": report.get("label"),
    }


def run_entry(run_id, reports):
    native = _load(reports / f"{run_id}.native.json")
    report_path = reports / f"{run_id}.report.json"
    report = _load(report_path) if report_path.is_file() else None
    rows_path = reports / f"{run_id}.rows.json"
    phases = _phases(native)
    return {
        "run_id": run_id,
        "world": native.get("world"),
        "agent_type": native.get("agent_type"),
        "plan_name": (native.get("plan") or {}).get("name"),
        "mode": native.get("mode"),
        "show_viewport": native.get("show_viewport"),
        "realtime": native.get("realtime"),
        "outcome": native.get("outcome"),
        "partial": native.get("partial"),
        "error": native.get("error"),
        "started_utc": native.get("started_utc"),
        "holoocean_version": native.get("holoocean_version"),
        "binary_sha256": native.get("binary_sha256"),
        "mapping": native.get("mapping"),
        "ticks_per_sec": native.get("ticks_per_sec"),
        "sim_time_s": native.get("sim_time_s"),
        "wall_time_s": native.get("wall_time_s"),
        "real_time_factor": native.get("real_time_factor"),
        "has_report": report is not None,
        "git": _git(report) if report else None,
        "plan_sha256": _canon_sha(native.get("plan")),
        "scenario_sha256": _canon_sha(native.get("scenario")),
        "resolved_config_sha256": (report or {})
        .get("provenance", {})
        .get("resolved_config_sha256"),
        "phases": phases,
        "phases_timed_out": [p["name"] for p in phases if p["outcome"] == "timeout"],
        "report": _energy(report),
        "rows": _load(rows_path) if rows_path.is_file() else None,
    }


def repeat_groups(runs):
    """Completed runs with the same world, plan, scenario and resolved configuration."""
    groups = {}
    for run in runs:
        if run["outcome"] != "completed" or not run["has_report"]:
            continue
        key = (run["world"], run["plan_sha256"], run["resolved_config_sha256"])
        groups.setdefault(key, []).append(run)
    out = []
    for members in groups.values():
        if len(members) < 2:
            continue
        energies = [m["report"]["terminal_energy_Wh"] for m in members]
        out.append(
            {
                "run_ids": [m["run_id"] for m in members],
                "world": members[0]["world"],
                "plan_name": members[0]["plan_name"],
                "commits": [m["git"]["commit"] for m in members],
                "show_viewport": [m["show_viewport"] for m in members],
                "same_scenario": len({m["scenario_sha256"] for m in members}) == 1,
                "terminal_energy_spread_Wh": max(energies) - min(energies),
                "identical_category_energies": _same(
                    m["report"]["category_energy_Wh"] for m in members
                ),
                "identical_phase_log": _same(m["phases"] for m in members),
            }
        )
    return sorted(out, key=lambda g: g["run_ids"][0])


def _same(values):
    values = [json.dumps(v, sort_keys=True) for v in values]
    return len(set(values)) == 1


def build(out=OUT):
    reports = OUT / "reports"
    run_ids = sorted(p.name[: -len(".native.json")] for p in reports.glob("*.native.json"))
    runs = [run_entry(rid, reports) for rid in run_ids]
    data = {
        "schema": SCHEMA,
        "source": "experiments/results/native_app/reports (copied from the application workspace)",
        "runs": runs,
        "repeat_groups": repeat_groups(runs),
        "launcher_checks": launcher_checks(OUT / "launcher_checks"),
    }
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    _dump(out / "native_app_runs.json", data)
    (out / "native_app_runs.md").write_text(markdown(data), encoding="utf-8", newline="\n")
    return data


# ------------------------------------------------------------------------------ launcher checks


def _check_git(folder, run_id):
    path = folder / "reports" / f"{run_id}.report.json"
    if not path.is_file():
        return None
    git = _git(_load(path))
    native_untracked = any(u.startswith("holoenergy/native") for u in git["untracked"])
    return {"commit": git["commit"], "dirty": git["dirty"], "native_untracked": native_untracked}


def launcher_checks(folder):
    if not folder.is_dir():
        return []
    out = []
    for path in sorted(folder.glob("*.json")):
        data = _load(path)
        ids = sorted(_run_ids(data))
        out.append(
            {
                "check": path.stem,
                "run_ids": ids,
                "git": [_check_git(folder, rid) for rid in ids],
                "result": data,
            }
        )
    return out


# ------------------------------------------------------------------------------------ markdown


def _f(value, digits=3):
    if value is None:
        return "-"
    if isinstance(value, bool):
        return "yes" if value else "no"
    if isinstance(value, (int, float)):
        return f"{value:.{digits}f}"
    return str(value)


def _run_row(run):
    rep, rows, git = run["report"], run["rows"] or {}, run["git"] or {}
    cats = rep.get("category_energy_Wh") or {}
    split = " / ".join(
        _f(cats.get(k), 3) for k in ("propulsion", "compute", "sensors", "auxiliaries")
    )
    outcome = run["outcome"] if not run["error"] else f"{run['outcome']}: {run['error']}"
    commit = f"{(git.get('commit') or '-')[:7]} ({'dirty' if git.get('dirty') else 'clean'})"
    return [
        run["run_id"][:22],
        run["world"],
        run["plan_name"],
        _f(run["show_viewport"]),
        outcome,
        _f(run["sim_time_s"], 2),
        _f(run["wall_time_s"], 1),
        _f(run["real_time_factor"], 2),
        _f(rep.get("terminal_energy_Wh"), 3),
        _f(rep["soc_loss"] * 100, 2) if rep else "-",
        _f(rep.get("peak_current_A"), 1),
        _f(rows.get("sampled_peak_total_power_W"), 0),
        _f(rows.get("min_derating_factor"), 3),
        split if rep else "-",
        _f(cats.get("battery_losses"), 3),
        ", ".join(run["phases_timed_out"]) or "-",
        _f(rows.get("stalled_s"), 1),
        commit if run["git"] else "not recorded (no report)",
    ]


RUN_HEADER = [
    "Run",
    "World",
    "Plan",
    "Window shown",
    "Outcome",
    "Sim time (s)",
    "Wall time (s)",
    "Real-time factor",
    "Terminal energy (Wh)",
    "SOC loss (%)",
    "Peak current (A)",
    "Sampled peak power (W)",
    "Min derating",
    "Propulsion / compute / sensors / auxiliaries (Wh)",
    "Battery loss (Wh)",
    "Phases ended on timeout",
    "Stalled (s)",
    "Commit",
]


def _table(header, rows):
    lines = ["| " + " | ".join(header) + " |", "|" + " --- |" * len(header)]
    lines += ["| " + " | ".join(str(c) for c in row) + " |" for row in rows]
    return lines


def _check_text(check):
    r = check["result"]
    name = check["check"]
    if name == "station_current":
        a, f = r["astern"], r["facing"]
        return (
            f"expected drag {_f(r['expected_drag_N'], 2)} N; applied Fx astern "
            f"{_f(a['tail_mean_applied_body_Fx_N'], 2)} N, facing {_f(f['tail_mean_applied_body_Fx_N'], 2)} N; "
            f"propulsion {_f(a['tail_mean_propulsion_W'], 1)} W astern, "
            f"{_f(f['tail_mean_propulsion_W'], 1)} W facing"
        )
    if name == "drift_current":
        v, u = r["mean_tail_velocity_m_s"][0], r["current_m_s"][0]
        return f"drift {_f(v, 4)} m/s in {_f(u, 2)} m/s current (ratio {_f(v / u, 3)}); propulsion {_f(r['propulsion_Wh'])} Wh"
    if name == "power_limit":
        n, lim = r["nominal"], r["limited"]
        return (
            f"min derating {_f(lim['min_derating_factor'], 3)}, limited ticks "
            f"{_f(lim['limited_tick_fraction'] * 100, 1)} %, applied/commanded "
            f"{_f(lim['applied_over_commanded_force'], 3)}, distance {_f(lim['distance_x_m'], 2)} m "
            f"against {_f(n['distance_x_m'], 2)} m unlimited"
        )
    keys = {
        "default_mission": ("outcome", "sim_time_s", "terminal_energy_Wh", "soc_loss"),
        "still_neutral": ("drift_propulsion_Wh", "drift_displacement_m", "max_abs_roll_pitch_deg"),
        "components": ("delta_W", "expected_delta_W"),
        "soc": ("relative_error",),
        "manual": ("status_sequence", "input_lost_ticks", "input_lost_max_abs_wrench"),
    }.get(name, ())
    return "; ".join(f"{k} {f'{r[k]:.4g}' if isinstance(r[k], float) else r[k]}" for k in keys)


def markdown(data):
    lines = [
        "# Native runs started from the application (EXP15)",
        "",
        "Generated by `uv run python tools/summarise_native_runs.py build` from `reports/` and",
        "`launcher_checks/`; do not edit. Values are the saved report values. Sampled peak power,",
        "minimum derating and stalled time come from rows written every 10 ticks, so the sampled",
        "peak is a lower bound of the per-tick peak. Stalled: speed < 0.01 m/s while propulsion",
        "draws more than 100 W (analysis policy). Commit: the report's `provenance.git`.",
        "",
        "## Runs",
        "",
        *_table(RUN_HEADER, [_run_row(r) for r in data["runs"]]),
        "",
        "## Runs repeated with the same world, plan and configuration",
        "",
    ]
    groups = [
        [
            ", ".join(g["run_ids"]),
            g["plan_name"],
            ", ".join(c[:7] for c in g["commits"]),
            ", ".join(_f(v) for v in g["show_viewport"]),
            f"{g['terminal_energy_spread_Wh']:.3g}",
            _f(g["identical_category_energies"]),
            _f(g["identical_phase_log"]),
        ]
        for g in data["repeat_groups"]
    ]
    header = ["Runs", "Plan", "Commits", "Window shown", "Terminal energy spread (Wh)"]
    lines += _table(header + ["Identical categories", "Identical phase log"], groups)
    lines += ["", "## Launcher checks (`tools/native_smoke.py`)", ""]
    rows = []
    for check in data["launcher_checks"]:
        gits = {(g["commit"][:7], g["dirty"], g["native_untracked"]) for g in check["git"] if g}
        prov = "; ".join(
            f"{c} ({'dirty' if d else 'clean'}{', holoenergy/native untracked' if u else ''})"
            for c, d, u in sorted(gits)
        )
        rows.append([check["check"], ", ".join(check["run_ids"]), _check_text(check), prov or "-"])
    lines += _table(["Check", "Runs", "Result", "Commit"], rows)
    return "\n".join(lines) + "\n"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command")
    col = sub.add_parser("collect", help="copy reports and row statistics from a runs folder")
    col.add_argument("runs_dir")
    col.add_argument("--checks", help="folder with verification/ and runs/ of the launcher checks")
    sub.add_parser("build", help="write native_app_runs.json and .md (default)")
    args = parser.parse_args(argv)
    if args.command == "collect":
        collect(args.runs_dir, args.checks)
    data = build()
    print(
        f"{len(data['runs'])} runs, {len(data['repeat_groups'])} repeat groups, "
        f"{len(data['launcher_checks'])} launcher checks -> {OUT.relative_to(ROOT)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
