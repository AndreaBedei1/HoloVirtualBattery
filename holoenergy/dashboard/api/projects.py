"""Projects: robot + equipment + mission + simulation settings + their runs.

A project is one JSON file ``<workspace>/projects/<id>.json``. The browser never edits a
project directly: it sends an operation (``POST /api/projects/<id>/op``); the operation is
applied here by the Python modules, validated, saved (autosave) and answered with the
project and its view model. Runs are saved in the runs folder and carry ``project_id``.
"""

from __future__ import annotations

import copy
import json
import os
import re
import secrets
import threading
import time
from pathlib import Path

from . import equipment, robots
from .errors import error, plain, require_text
from .missions import clean_mission, default_mission

PROJECT_ID = re.compile(r"^p-[0-9a-f]{12}$")
MAX_PROJECTS = 500
DEFAULT_ROBOT = "bluerov2-heavy"


def _now():
    return time.strftime("%Y-%m-%dT%H:%M:%S")


def new_project(name="Inspection mission", robot_key=DEFAULT_ROBOT):
    robot = (
        robots.new_robot("custom")
        if robot_key == "custom"
        else robots.new_robot("predefined", robot_key)
    )
    project = {
        "schema_version": 1,
        "id": f"p-{secrets.token_hex(6)}",
        "name": require_text(name, "Project name", max_length=80),
        "created": _now(),
        "modified": _now(),
        "variant_of": None,
        "robot": robot,
        "mission": default_mission(),
        "simulation": {"manual": {"dead_zone": 0.1}},
    }
    return project


class ProjectStore:
    """JSON files in one folder; writes are atomic (temporary file, then replace)."""

    def __init__(self, folder):
        self.folder = Path(folder)
        self.lock = threading.RLock()

    def _path(self, project_id):
        if not isinstance(project_id, str) or not PROJECT_ID.match(project_id):
            raise error(
                404, "This project does not exist.", "Open another project.", repr(project_id)[:40]
            )
        return self.folder / f"{project_id}.json"

    def list(self):
        if not self.folder.is_dir():
            return []
        out = []
        for path in sorted(self.folder.glob("p-*.json"))[:MAX_PROJECTS]:
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            if not isinstance(data, dict) or not PROJECT_ID.match(str(data.get("id", ""))):
                continue
            out.append(
                {
                    "id": data["id"],
                    "name": data.get("name"),
                    "modified": data.get("modified"),
                    "variant_of": data.get("variant_of"),
                    "robot": robots.short_name(
                        data["robot"].get("key") or data["robot"].get("derived_from") or "custom"
                    )
                    if isinstance(data.get("robot"), dict)
                    else None,
                }
            )
        return sorted(out, key=lambda p: p.get("modified") or "", reverse=True)

    def get(self, project_id):
        path = self._path(project_id)
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except FileNotFoundError as exc:
            raise error(
                404, "This project does not exist.", "Open another project.", project_id
            ) from exc
        except (OSError, ValueError) as exc:
            raise error(
                422,
                "The project file cannot be read.",
                "Remove or replace the file.",
                type(exc).__name__,
            ) from exc
        if not isinstance(data, dict) or data.get("id") != project_id:
            raise error(422, "The project file is not a HoloEnergy project.", None, project_id)
        return data

    def save(self, project):
        project = {**project, "modified": _now()}
        path = self._path(project["id"])
        with self.lock:
            self.folder.mkdir(parents=True, exist_ok=True)
            temporary = path.with_suffix(f".{os.getpid()}.tmp")
            temporary.write_text(
                json.dumps(plain(project), indent=1, allow_nan=False), encoding="utf-8"
            )
            os.replace(temporary, path)
        return project

    def create(self, name=None, robot_key=DEFAULT_ROBOT):
        if robot_key != "custom" and robot_key not in robots.vehicle_keys():
            raise error(404, f"Unknown robot {robot_key!r}.", "Choose one of the robots listed.")
        return self.save(new_project(name or "Inspection mission", robot_key))

    def delete(self, project_id):
        path = self._path(project_id)
        with self.lock:
            if not path.is_file():
                raise error(
                    404, "This project does not exist.", "Open another project.", project_id
                )
            path.unlink()
        return {"deleted": project_id}

    def duplicate(self, project_id, name=None):
        source = self.get(project_id)
        copy_ = copy.deepcopy(source)
        copy_.update(
            id=f"p-{secrets.token_hex(6)}",
            name=require_text(
                name or f"{source.get('name')} (variant)", "Project name", max_length=80
            ),
            created=_now(),
            variant_of=source["id"],
        )
        return self.save(copy_)

    def import_project(self, data):
        """A project JSON exported by this application (validated through every module)."""
        if (
            not isinstance(data, dict)
            or data.get("schema_version") != 1
            or not isinstance(data.get("robot"), dict)
        ):
            raise error(
                422,
                "The file is not a HoloEnergy project export.",
                "Export the project again from the application.",
            )
        project = new_project(data.get("name") or "Imported project")
        robot = data["robot"]
        if robot.get("kind") not in ("predefined", "custom") or not isinstance(
            robot.get("document"), dict
        ):
            raise error(422, "The project's robot is not readable.", None)
        project["robot"] = {
            "kind": robot["kind"],
            "key": robot.get("key"),
            "derived_from": robot.get("derived_from"),
            "dynamics": robot.get("dynamics"),
            "document": robot["document"],
        }
        from .errors import check_robot_shape

        check_robot_shape(project["robot"]["document"])
        project["mission"] = refit_mission(project, data.get("mission") or default_mission())
        project["simulation"] = (
            data.get("simulation")
            if isinstance(data.get("simulation"), dict)
            else project["simulation"]
        )
        return self.save(project)


def equipment_states(project):
    """``{device: [supported states]}`` of the installed equipment (Python model)."""
    from .equipment_view import installed_view

    config = None
    try:
        config = robots.resolve(project["robot"]["document"])
    except Exception:  # noqa: BLE001 - states from the raw list when the robot does not resolve
        return {}
    return {
        row["name"]: row["supported_states"] for row in installed_view(project["robot"], config)
    }


def modem_names(project):
    names = []
    for entry in equipment.entries(project["robot"]["document"]):
        if entry.get("category") == "communications":
            names.append(entry.get("name"))
    return names


def refit_mission(project, mission):
    """Mission cleaned against the current robot: removed devices dropped, prescribed thrust
    arrays sized to the robot (missing values zero, extra values dropped)."""
    mission = copy.deepcopy(mission)
    try:
        config = robots.resolve(project["robot"]["document"])
        mode = (config.get("actuation") or {}).get("action_mode", "thrusters")
        count = (config.get("propulsion") or {}).get("thruster_count") or 0
    except Exception:  # noqa: BLE001 - keep arrays when the robot does not resolve
        mode, count = None, 0
    for phase in mission.get("phases") or []:
        offline = phase.get("offline") if isinstance(phase, dict) else None
        if not offline or mode is None:
            continue
        key, size = ("wrench_N", 6) if mode == "wrench" else ("thrust_N", count)
        values = next(iter(offline.values())) if isinstance(offline, dict) and offline else []
        if key not in offline:
            values = []
        values = list(values)[:size] + [0.0] * max(0, size - len(values))
        phase["offline"] = {key: values} if any(values) else None
    return clean_mission(mission, equipment_states(project), modem_names(project))
