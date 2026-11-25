"""JSON API behind the HoloEnergy web application.

Every value the browser shows is computed here by the same Python package a script would use:
the hardware library (:mod:`holoenergy.hardware`), configuration loading and the scientific
pre-flight check (:mod:`holoenergy.preflight`), energy-only missions
(:func:`holoenergy.mission.run_scenario`) and evidence-aware decisions
(:mod:`holoenergy.decision`). The browser holds documents (robot and mission mappings, the same
YAML schema as the files) and renders results; it holds no energy model.
"""

from __future__ import annotations

import copy
import json
import math
import re
import secrets
import threading
import time
from pathlib import Path

import yaml

from .._validation import ConfigurationError

# The browser runs a mission as a background job (``start_run`` / ``job_status``), so a long
# mission does not block a request; at roughly 1.6 ms per step this cap is about 5 minutes.
MAX_STEPS = 200_000
# Largest power a custom component may declare: far above any marine-robot payload, and it keeps
# typing slips such as 1e308 W out of the model.
MAX_COMPONENT_POWER_W = 1e6
MAX_YAML_NODES = 200_000
MAX_JOBS_KEPT = 20
SAFE_NAME = re.compile(r"[^A-Za-z0-9_.-]+")
STATE_NAME = re.compile(r"^[A-Z0-9_]+$")


class ApiError(Exception):
    def __init__(self, status, payload):
        super().__init__(payload.get("summary", "error"))
        self.status = status
        self.payload = payload


def _plain(value):
    """JSON-safe copy: non-finite floats (NaN and infinities are not JSON) become ``None``."""
    if isinstance(value, dict):
        return {str(k): _plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_plain(v) for v in value]
    if isinstance(value, float) and not math.isfinite(value):
        return None
    return value


sanitize = _plain


def _is_number(value):
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(float(value))
    )


def _error(status, summary, fix=None, technical=None):
    return ApiError(status, {"summary": summary, "fix": fix, "technical": technical or summary})


# Fix hints for configuration messages that holoenergy.preflight.humanize leaves without one.
_EXTRA_FIXES = (
    (
        re.compile(r"thrust_N has \d+ values; the robot has \d+ actuators"),
        "Give one thrust value per actuator: open Mission, expand Propulsion for this phase and "
        "fill every actuator (missing values are zero), or remove the phase's propulsion.",
    ),
)


def _with_fix(payload):
    if not isinstance(payload, dict) or payload.get("fix"):
        return payload
    text = str(payload.get("technical") or payload.get("summary") or "")
    for pattern, fix in _EXTRA_FIXES:
        if pattern.search(text):
            return {**payload, "fix": fix}
    return payload


def _humanize(exc):
    from ..preflight import humanize

    return _with_fix(humanize(exc))


_ROBOT_MAPPINGS = (
    "battery",
    "vehicle",
    "simulation",
    "environment",
    "thermal",
    "actuation",
    "hotel_load",
    "evidence",
)
_ROBOT_LISTS = ("actuators", "rails", "components")


def _check_robot_shape(robot):
    """Plain-language rejection of wrongly typed top-level sections (e.g. ``battery: 5``)."""
    for key in _ROBOT_MAPPINGS:
        if key in robot and not isinstance(robot[key], dict):
            raise _error(
                422,
                f"The robot's '{key}' section must be a group of settings, not a single "
                f"{type(robot[key]).__name__} value.",
                f"Write '{key}:' followed by indented settings (for the battery, for example "
                "'profile: package:batteries/...'), or choose it again on the Robot page.",
                f"{key}: expected a mapping, got {type(robot[key]).__name__}",
            )
    for key in _ROBOT_LISTS:
        if key in robot and not isinstance(robot[key], list):
            raise _error(
                422,
                f"The robot's '{key}' section must be a list.",
                f"Write each entry of '{key}' on its own line starting with '- '.",
                f"{key}: expected a list, got {type(robot[key]).__name__}",
            )
        for i, item in enumerate(robot.get(key) or []):
            if not isinstance(item, dict):
                raise _error(
                    422,
                    f"Entry {i + 1} of the robot's '{key}' must be a group of settings.",
                    "Give the entry its settings (for example 'name:' and 'profile:').",
                    f"{key}[{i}]: expected a mapping, got {type(item).__name__}",
                )


_CONFIG_ERRORS = (ConfigurationError, ValueError, TypeError, KeyError, AttributeError)


def _config_failure(exc):
    """ApiError (422) for an exception raised while resolving a configuration or mission."""
    if isinstance(exc, (ConfigurationError, ValueError)):
        return ApiError(422, _humanize(exc))
    return _error(
        422,
        "The robot or mission document has a missing value or a value of the wrong type.",
        "Check the setting named in the technical detail, or reload a template.",
        f"{type(exc).__name__}: {exc}",
    )


def _require_mapping(body, key):
    value = body.get(key)
    if not isinstance(value, dict):
        raise ApiError(
            400,
            {
                "summary": f"'{key}' must be an object",
                "fix": None,
                "technical": f"missing or invalid {key}",
            },
        )
    return value


def _require_robot(body):
    robot = _require_mapping(body, "robot")
    _check_robot_shape(robot)
    return robot


def catalog():
    from ..catalog import list_profiles
    from ..hardware import hardware_library, library_counts

    cards = hardware_library()
    return {"cards": cards, "counts": library_counts(cards), "profiles": list_profiles()}


def catalog_item(kind, key):
    from ..hardware import hardware_detail

    try:
        return hardware_detail(kind, key)
    except KeyError as exc:
        raise ApiError(404, {"summary": str(exc), "fix": None, "technical": str(exc)}) from exc


TEMPLATES = {
    "bluerov2-heavy": {
        "label": "BlueROV2 Heavy (HoloOcean, 8 x T200)",
        "robot": {
            "profile": "package:vehicles/bluerov2_heavy_holoocean.yaml",
            "battery": {"profile": "package:batteries/bluerobotics_4s18ah_v2.yaml"},
        },
    },
    "four-thruster-rov": {
        "label": "Custom 4-thruster ROV (T200, user battery)",
        "robot": {
            "allow_placeholders": True,
            "vehicle": {"name": "custom 4-thruster ROV"},
            "simulation": {"dt_s": 0.1},
            "environment": {"water_temperature_C": 15.0},
            "battery": {"profile": "package:batteries/bluerobotics_4s18ah_30q_proxy.yaml"},
            "thermal": {"model": "isothermal", "initial_temperature_C": 15.0},
            "actuators": [
                {
                    "id": "H1",
                    "position_m": [0.2, -0.12, 0.0],
                    "direction": [1, 0, 0],
                    "profile": "package:actuators/bluerobotics_t200.yaml",
                },
                {
                    "id": "H2",
                    "position_m": [0.2, 0.12, 0.0],
                    "direction": [1, 0, 0],
                    "profile": "package:actuators/bluerobotics_t200.yaml",
                },
                {
                    "id": "V1",
                    "position_m": [0.0, -0.15, 0.05],
                    "direction": [0, 0, 1],
                    "profile": "package:actuators/bluerobotics_t200.yaml",
                },
                {
                    "id": "V2",
                    "position_m": [0.0, 0.15, 0.05],
                    "direction": [0, 0, 1],
                    "profile": "package:actuators/bluerobotics_t200.yaml",
                },
            ],
            "actuation": {
                "action_mode": "thrusters",
                "allocation": {"method": "redistributed"},
                "backend": {"mapping": "direct", "backend_index": [0, 1, 2, 3]},
            },
            "rails": [{"name": "pack", "kind": "direct"}, {"name": "5V", "output_V": 5.0}],
            "components": [
                {
                    "profile": "package:components/raspberry_pi_4b.yaml",
                    "name": "companion_computer",
                    "rail": "5V",
                },
                {
                    "profile": "package:components/bluerobotics_lowlight_usb_camera.yaml",
                    "name": "camera",
                    "rail": "5V",
                },
                {
                    "profile": "package:components/waterlinked_dvl_a50.yaml",
                    "name": "dvl",
                    "rail": "pack",
                },
            ],
            "hotel_load": {"constant_W": 0.0},
            "evidence": {
                "propulsion": {
                    "record": "bluerobotics_t200.static_force_power_curve",
                    "relation": "representative",
                },
                "battery_losses": {
                    "record": "bluerobotics_4s_18ah.dc_resistance_cell_derived",
                    "relation": "proxy",
                },
            },
        },
    },
}

DEFAULT_MISSION = {
    "schema_version": 1,
    "name": "inspection",
    "phases": [
        {"name": "startup", "duration_s": 30},
        {"name": "transit", "duration_s": 120, "propulsion": {"thrust_N": [10, 10, 0, 0]}},
        {
            "name": "inspection",
            "duration_s": 300,
            "propulsion": {"thrust_N": [2, 2, 3, 3]},
            "action": "hold station and image the target",
        },
        {"name": "return", "duration_s": 120, "propulsion": {"thrust_N": [10, 10, 0, 0]}},
    ],
}


def templates():
    return {
        "robots": {k: {"label": v["label"], "robot": v["robot"]} for k, v in TEMPLATES.items()},
        "mission": DEFAULT_MISSION,
    }


def _resolve(robot):
    from ..config import load_config

    return load_config(data=copy.deepcopy(robot))


def robot_summary(body):
    """Actuators, components, rails and battery of a robot document, as the model resolves them."""
    robot = _require_robot(body)
    from ..mission import actuator_count

    try:
        config = _resolve(robot)
        count = actuator_count(config)
    except _CONFIG_ERRORS as exc:
        raise _config_failure(exc) from exc
    battery = config.get("battery") or {}
    geometry = config.get("actuators") or (config.get("actuation") or {}).get("geometry") or []
    return {
        "name": (config.get("vehicle") or {}).get("name"),
        "dt_s": (config.get("simulation") or {}).get("dt_s"),
        "action_mode": (config.get("actuation") or {}).get("action_mode", "thrusters"),
        "actuator_count": count,
        "actuators": [
            {"id": a.get("id"), "position_m": a.get("position_m"), "direction": a.get("direction")}
            for a in geometry
        ],
        "components": [
            {
                "name": c.get("name"),
                "category": c.get("category", "sensors"),
                "states": sorted((c.get("states") or {}).keys()) + ["OFF"],
                "rail": c.get("rail"),
                "status": c.get("status", "configured"),
                "simulation_sensor": c.get("simulation_sensor"),
                "device": c.get("device"),
            }
            for c in config.get("components") or []
        ],
        "rails": config.get("rails") or [],
        "battery": {
            k: battery.get(k)
            for k in (
                "model",
                "nominal_voltage_V",
                "capacity_Ah",
                "capacity_Wh",
                "cutoff_voltage_V",
                "max_current_A",
                "chemistry",
            )
        },
    }


def preflight_check(body):
    """Scientific pre-flight check; errors carry a fix hint where one is known."""
    from ..preflight import preflight

    robot = _require_robot(body)
    mission = body.get("mission")
    try:
        result = preflight(robot, mission=mission, mode=body.get("mode", "energy-only"))
    except _CONFIG_ERRORS as exc:
        raise _config_failure(exc) from exc
    return _plain({**result, "errors": [_with_fix(e) for e in result.get("errors", [])]})


def to_yaml(body):
    kind = body.get("kind")
    if kind not in ("robot", "mission"):
        raise ApiError(
            400, {"summary": "kind must be robot or mission", "fix": None, "technical": str(kind)}
        )
    document = _require_mapping(body, "document")
    if kind == "mission":
        from ..mission import Mission

        try:
            document = Mission.from_mapping(document).to_mapping()
        except _CONFIG_ERRORS as exc:
            raise _config_failure(exc) from exc
    return {"yaml": yaml.safe_dump(_plain(document), sort_keys=False)}


class _StrictLoader(yaml.SafeLoader):
    """SafeLoader without anchors or aliases (no billion-laughs expansion) and a node budget."""

    def compose_node(self, parent, index):
        event = self.peek_event()
        if isinstance(event, yaml.AliasEvent) or getattr(event, "anchor", None):
            raise yaml.composer.ComposerError(
                None, None, "YAML anchors and aliases are not accepted", event.start_mark
            )
        self._node_count = getattr(self, "_node_count", 0) + 1
        if self._node_count > MAX_YAML_NODES:
            raise yaml.composer.ComposerError(
                None, None, f"more than {MAX_YAML_NODES} YAML nodes", event.start_mark
            )
        return super().compose_node(parent, index)


def _load_yaml(text):
    loader = _StrictLoader(text)
    try:
        return loader.get_single_data()
    finally:
        loader.dispose()


def import_document(body):
    text = body.get("text")
    if not isinstance(text, str) or len(text) > 2_000_000:
        raise ApiError(
            400,
            {
                "summary": "text must be a YAML or JSON document under 2 MB",
                "fix": None,
                "technical": "invalid text",
            },
        )
    try:
        data = _load_yaml(text)
    except yaml.composer.ComposerError as exc:
        raise _error(
            422,
            "The file uses YAML anchors or aliases (&name, *name) or is too large; the importer "
            "does not accept them.",
            "Write repeated values out in full.",
            str(exc),
        ) from exc
    except yaml.YAMLError as exc:
        raise _error(
            422, "The file is not valid YAML or JSON.", "Check indentation and quoting.", str(exc)
        ) from exc
    if not isinstance(data, dict):
        raise _error(
            422,
            "The file must contain a mapping at the top level.",
            "A robot or mission file starts with 'name:' style settings, not a list or a value.",
            type(data).__name__,
        )
    kind = "mission" if "phases" in data else "robot"
    if kind == "mission":
        from ..mission import Mission

        try:
            data = Mission.from_mapping(data).to_mapping()
        except _CONFIG_ERRORS as exc:
            raise _config_failure(exc) from exc
    else:
        _check_robot_shape(data)
    return {"kind": kind, "document": _plain(data)}


def _series(rows, limit=600):
    step = max(1, len(rows) // limit)
    keys = (
        "time_s",
        "soc",
        "voltage_V",
        "current_A",
        "power_total_W",
        "power_propulsion_W",
        "power_payload_W",
        "power_hotel_W",
        "power_conversion_loss_W",
        "derating_factor",
    )
    picked = rows[::step]
    if rows and picked[-1] is not rows[-1]:
        picked.append(rows[-1])
    return {k: [r.get(k) for r in picked] for k in keys}


def display_values(report):
    """Derived headline numbers the Results and Overview pages show (none computed in JS)."""
    soc_initial, soc_final = report.get("soc_initial"), report.get("soc_final")
    shares = (report.get("evidence") or {}).get("share_percent") or {}
    graded = [shares.get(g) for g in ("A", "B") if _is_number(shares.get(g))]
    return {
        "soc_used_percent": (
            100 * (soc_initial - soc_final)
            if _is_number(soc_initial) and _is_number(soc_final)
            else None
        ),
        "soc_final_percent": 100 * soc_final if _is_number(soc_final) else None,
        "grade_ab_share_percent": sum(graded) if graded else None,
    }


def _read_rows(path):
    if not path.is_file():
        return []
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except ValueError:
            continue
        if isinstance(row, dict) and "time_s" in row:
            rows.append(row)
    return rows


def _prepare_run(body):
    """Validate a run request; returns everything the run needs (raises ApiError)."""
    from ..config import load_config
    from ..mission import Mission
    from ..preflight import preflight

    robot = _require_robot(body)
    mission_doc = _require_mapping(body, "mission")
    label = SAFE_NAME.sub("-", str(body.get("label") or mission_doc.get("name") or "run"))[:60]
    try:
        mission = Mission.from_mapping(mission_doc)
        config = load_config(data=copy.deepcopy(robot))
        steps = mission.duration_s / config["simulation"]["dt_s"]
        if steps > MAX_STEPS:
            raise ConfigurationError(
                f"the mission has {steps:.0f} steps; the web runner accepts at most {MAX_STEPS} "
                "(use run_scenario from Python for longer missions)"
            )
        check = preflight(robot, mission=mission_doc, mode="energy-only")
    except _CONFIG_ERRORS as exc:
        raise _config_failure(exc) from exc
    if not check["ok"]:
        raise ApiError(422, _with_fix(check["errors"][0]))
    check = {**check, "errors": [_with_fix(e) for e in check["errors"]]}
    # Second resolution plus a random suffix: two runs in the same second never collide.
    run_id = f"{time.strftime('%Y%m%d-%H%M%S')}-{secrets.token_hex(3)}-{label}"
    return {
        "robot": robot,
        "mission": mission,
        "config": config,
        "label": label,
        "check": check,
        "run_id": run_id,
        "steps": int(math.ceil(steps)),
    }


def _execute_run(prepared, runs_dir):
    from ..mission import run_scenario

    mission, run_id = prepared["mission"], prepared["run_id"]
    out = Path(runs_dir) / run_id
    try:
        report = run_scenario(prepared["config"], mission, out)
    except _CONFIG_ERRORS as exc:
        raise _config_failure(exc) from exc
    rows = _read_rows(out / "energy.jsonl")
    data = report.to_dict()
    data["label"] = prepared["label"]
    data["mission"] = mission.to_mapping()
    data["robot"] = prepared["robot"]
    data["mode"] = "energy-only"
    data = _plain(data)
    (Path(runs_dir) / f"{run_id}.json").write_text(
        json.dumps(data, default=str, allow_nan=False), encoding="utf-8"
    )
    return {
        "run_id": run_id,
        "report": data,
        "display": display_values(data),
        "series": _plain(_series(rows)),
        "preflight": prepared["check"],
        "environment": mission.environment_effects("energy-only"),
    }


def run_energy_only(body, runs_dir):
    """Energy-only run (blocking); the report is saved next to other runs for Compare."""
    return _execute_run(_prepare_run(body), runs_dir)


_JOBS = {}
_JOBS_LOCK = threading.Lock()


def _progress(job):
    """Fraction of mission time written to the run's log so far (``None`` if not readable)."""
    path = Path(job["runs_dir"]) / job["run_id"] / "energy.jsonl"
    duration = job["duration_s"]
    try:
        with path.open("rb") as handle:
            handle.seek(0, 2)
            size = handle.tell()
            handle.seek(max(0, size - 8192))
            lines = handle.read().decode("utf-8", "replace").splitlines()
    except OSError:
        return None
    for line in reversed(lines[1:] if len(lines) > 1 else lines):
        try:
            t = json.loads(line).get("time_s")
        except (ValueError, AttributeError):
            continue
        if _is_number(t) and duration:
            return max(0.0, min(1.0, t / duration))
    return None


def _run_job(job_id, prepared, runs_dir):
    try:
        outcome = {"status": "done", "result": _execute_run(prepared, runs_dir)}
    except ApiError as exc:
        outcome = {"status": "error", "error": exc.payload}
    except Exception as exc:  # noqa: BLE001 - reported to the browser without a stack trace
        outcome = {
            "status": "error",
            "error": {
                "summary": "The run stopped because of an internal error in HoloEnergy.",
                "fix": "Run the same robot and mission from Python to see the full error.",
                "technical": type(exc).__name__,
            },
        }
    with _JOBS_LOCK:
        _JOBS[job_id] = {**_JOBS[job_id], **outcome, "finished": time.monotonic()}


def start_run(body, runs_dir):
    """Validate, then run an energy-only mission in a background thread; returns a job id."""
    prepared = _prepare_run(body)
    job_id = secrets.token_hex(8)
    with _JOBS_LOCK:
        if any(j["status"] == "running" for j in _JOBS.values()):
            raise _error(
                409,
                "Another run is still in progress.",
                "Wait for it to finish, then start this one.",
                "one energy-only job at a time",
            )
        for old in sorted(_JOBS, key=lambda k: _JOBS[k]["started"])[: -MAX_JOBS_KEPT + 1]:
            del _JOBS[old]
        _JOBS[job_id] = {
            "status": "running",
            "started": time.monotonic(),
            "run_id": prepared["run_id"],
            "runs_dir": str(runs_dir),
            "steps": prepared["steps"],
            "duration_s": prepared["mission"].duration_s,
        }
    threading.Thread(target=_run_job, args=(job_id, prepared, runs_dir), daemon=True).start()
    return job_status(job_id)


def job_status(job_id):
    with _JOBS_LOCK:
        job = _JOBS.get(str(job_id))
        job = None if job is None else dict(job)
    if job is None:
        raise _error(
            404, "This run is not known to the server.", "Start the run again.", str(job_id)
        )
    end = job.get("finished", time.monotonic())
    out = {
        "job_id": str(job_id),
        "status": job["status"],
        "run_id": job["run_id"],
        "steps": job["steps"],
        "elapsed_s": round(end - job["started"], 1),
        "progress_percent": None,
    }
    if job["status"] == "running":
        fraction = _progress(job)
        out["progress_percent"] = None if fraction is None else round(100 * fraction, 1)
    elif job["status"] == "done":
        out["progress_percent"] = 100.0
        out["result"] = job["result"]
    else:
        out["error"] = job["error"]
    return out


def list_runs(runs_dir):
    from .server import compare_reports

    return compare_reports(runs_dir)


def load_run(runs_dir, name):
    """A saved run report; refused in plain language unless it is a report with an energy."""
    path = Path(runs_dir) / SAFE_NAME.sub("-", name)
    if path.suffix != ".json" or not path.is_file():
        raise ApiError(404, {"summary": "run not found", "fix": None, "technical": name})
    try:
        report = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise _error(
            422,
            f"The saved run {path.name} cannot be read as JSON.",
            "Remove or replace the file in the runs folder.",
            type(exc).__name__,
        ) from exc
    if not isinstance(report, dict) or not _is_number(report.get("terminal_energy_Wh")):
        raise _error(
            422,
            f"The file {path.name} is not a HoloEnergy run report (no terminal energy).",
            "Choose another run, or remove the file from the runs folder.",
            "expected an object with a numeric terminal_energy_Wh",
        )
    return _plain(report)


def result(runs_dir, name):
    """Saved run as the Results view needs it: report, series and environment status."""
    from ..mission import Mission

    report = load_run(runs_dir, name)
    run_id = SAFE_NAME.sub("-", name).removesuffix(".json")
    rows = _read_rows(Path(runs_dir) / run_id / "energy.jsonl")
    try:
        environment = Mission.from_mapping(report["mission"]).environment_effects(
            report.get("mode", "energy-only")
        )
    except (KeyError, TypeError, ValueError, AttributeError, ConfigurationError):
        environment = []
    return {
        "run_id": run_id,
        "report": report,
        "display": display_values(report),
        "series": _plain(_series(rows)),
        "environment": environment,
    }


def compare(body, runs_dir):
    """Nominal, evidence-aware and strict comparison of two saved runs (A vs B)."""
    from ..decision import compare_energy

    a = load_run(runs_dir, str(body.get("a", "")))
    b = load_run(runs_dir, str(body.get("b", "")))
    rows = []
    try:
        for label, min_grade in (("evidence-aware", None), ("strict (grade A or B only)", "B")):
            outcome = compare_energy(a, b, min_grade=min_grade)
            rows.append({"policy": label, **_plain(outcome.to_dict())})
    except (KeyError, TypeError, ValueError, AttributeError, ConfigurationError) as exc:
        raise _error(
            422,
            "These runs cannot be compared: a saved report lacks the evidence intervals.",
            "Compare runs saved by this version of HoloEnergy, or run the missions again.",
            f"{type(exc).__name__}: {exc}",
        ) from exc
    na, nb = a["terminal_energy_Wh"], b["terminal_energy_Wh"]
    return _plain(
        {
            "a": {
                "label": a.get("label"),
                "terminal_energy_Wh": na,
                "soc_final": a.get("soc_final"),
                "evidence": (a.get("evidence") or {}).get("share_percent"),
            },
            "b": {
                "label": b.get("label"),
                "terminal_energy_Wh": nb,
                "soc_final": b.get("soc_final"),
                "evidence": (b.get("evidence") or {}).get("share_percent"),
            },
            "nominal": {
                "difference_Wh": na - nb,
                "difference_percent": 100 * (na - nb) / nb if nb else None,
                "lower": "a" if na < nb else "b" if nb < na else "tie",
            },
            "policies": rows,
            "same_mission": a.get("mission") == b.get("mission"),
        }
    )


def _state_power(state, value):
    """Watts for one custom state (``None`` = unknown); refuses impossible values."""
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    try:
        watts = float(value)
    except (TypeError, ValueError) as exc:
        raise _error(
            422,
            f"The power of state {state} is not a number.",
            "Enter watts as a number, for example 2.5, or leave it empty if unknown.",
            repr(value),
        ) from exc
    if isinstance(value, bool) or not math.isfinite(watts):
        raise _error(
            422,
            f"The power of state {state} must be a finite number of watts.",
            "Enter a measured or published value, or leave it empty if unknown.",
            repr(value),
        )
    if watts < 0:
        raise _error(
            422,
            f"The power of state {state} is negative ({watts:g} W); a load draws power.",
            "Enter the power the device draws as a positive number of watts.",
            repr(value),
        )
    if watts > MAX_COMPONENT_POWER_W:
        raise _error(
            422,
            f"The power of state {state} ({watts:g} W) is above {MAX_COMPONENT_POWER_W:g} W, "
            "which no robot component draws.",
            "Check the unit: the field takes watts (W), not milliwatts.",
            repr(value),
        )
    return watts


def _parse_states(states):
    if not isinstance(states, dict) or not states:
        raise _error(400, "Give at least one state with its power in W.", None, "states missing")
    parsed = {}
    for key, value in states.items():
        name = str(key).strip().upper()
        if not name:
            raise _error(
                422,
                "A state has no name.",
                "Name each state, for example ACTIVE or IDLE.",
                repr(key),
            )
        if not STATE_NAME.match(name):
            raise _error(
                422,
                f"The state name {name!r} may only use letters, digits and underscores.",
                "Use a name such as ACTIVE, IDLE or PING_10HZ.",
                repr(key),
            )
        if name in parsed:
            raise _error(
                422,
                f"The state {name} is given twice.",
                "Give each state a different name.",
                repr(key),
            )
        parsed[name] = _state_power(name, value)
    return parsed


def custom_component(body):
    """User hardware with provenance: the grade follows the source type (Python rule)."""
    from ..robot import user_component

    parsed = _parse_states(body.get("states"))
    supply = body.get("supply_V") or None
    if supply is not None and (
        not isinstance(supply, (list, tuple))
        or len(supply) != 2
        or not all(_is_number(v) and v > 0 for v in supply)
    ):
        raise _error(
            422,
            "The supply range must be two positive voltages (low, high).",
            "Enter it as for example [5, 5] or leave it empty.",
            repr(supply),
        )
    doi = str(body.get("doi") or "").strip() or None
    url = str(body.get("url") or "").strip() or None
    if url is not None and not re.match(r"^https?://\S+$", url):
        raise _error(
            422,
            "The source link must be a web address starting with http:// or https://.",
            "Paste the full address of the datasheet or paper, or give its DOI instead.",
            repr(url[:200]),
        )
    try:
        return user_component(
            str(body.get("name", "")).strip(),
            body.get("category", "sensors"),
            parsed,
            source_type=body.get("source_type", "unknown"),
            citation=body.get("citation"),
            locator=body.get("locator"),
            rail=body.get("rail") or None,
            supply_V=supply,
            doi=doi,
            url=url,
        )
    except _CONFIG_ERRORS as exc:
        raise _config_failure(exc) from exc
