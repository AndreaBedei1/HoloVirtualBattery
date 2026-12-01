"""Simulation readiness and the offline energy analysis.

Readiness lists blocking errors (each with the stage that fixes it) and things that need the
user. It combines the robot resolution, the scenario/robot fit, the native launcher's own
offline job check and the scientific pre-flight (:func:`holoenergy.preflight.preflight`,
presentation categories only). Interpretation limits and technical background are not shown
in the application: they go into each run's technical notes (:mod:`.technical_notes`), so
``limits`` and ``technical`` stay empty here.
"""

from __future__ import annotations

from . import missions, robots, runs, scenarios
from .errors import CONFIG_ERRORS, config_failure, error, plain
from .wording import NO_VEHICLE, NO_VEHICLE_FIX, plain_issue


def _block(summary, fix, technical, stage, anchor=None):
    return {
        "summary": summary,
        "fix": fix,
        "technical": technical,
        "target": {"stage": stage, "anchor": anchor},
    }


def readiness(project, manager):
    from ...preflight import preflight

    view = robots.robot_view(project["robot"])
    blocking = [
        dict(e, target={"stage": "robot", "anchor": "robot-errors"}) for e in view["errors"]
    ]
    mission = project["mission"]
    for note in scenarios.compatibility(
        mission.get("scenario"), view, project["robot"]["document"]
    ):
        if note["severity"] == "error":
            robot_side = note.get("stage") == "robot"
            blocking.append(
                _block(
                    NO_VEHICLE if robot_side else note["message"],
                    NO_VEHICLE_FIX if robot_side else "Open Mission > HoloOcean scenario.",
                    note["message"],
                    "robot" if robot_side else "mission",
                    None if robot_side else "scenario",
                )
            )
    if not manager.available:
        blocking.append(
            _block(
                "The HoloOcean runner is not installed in this build.",
                "Offline energy analysis stays available below.",
                "holoenergy.native.launcher not importable",
                "simulation",
                "offline",
            )
        )
    elif not blocking:
        refusal = manager.validate(project)
        if refusal:
            blocking.append(
                _block(
                    "The HoloOcean runner refuses this configuration.",
                    "Check the scenario's agent and the mission phases.",
                    refusal,
                    "mission",
                    "phases",
                )
            )
    try:
        comms = (mission.get("communications") or {}).get("enabled")
        check = preflight(
            project["robot"]["document"], mode="holoocean+desert" if comms else "holoocean"
        )
    except CONFIG_ERRORS as exc:
        raise config_failure(exc) from exc
    for item in check["errors"]:
        blocking.append({**item, "target": {"stage": item.get("stage", "robot"), "anchor": None}})
    attention = [
        plain_issue(issue) for issue in check["issues"] if issue.get("category") == "action"
    ]
    return plain(
        {
            "ready": not blocking,
            "blocking": blocking,
            "attention": attention,
            "limits": [],
            "technical": [],
            "scope": None,
            "session": manager.status(),
        }
    )


def start_offline(project, runs_dir, label=None):
    """Advanced offline analysis: prescribed propulsion, no HoloOcean dynamics."""
    view = robots.robot_view(project["robot"])
    if view["errors"]:
        raise error(422, **view["errors"][0])
    mission = missions.offline_mission(
        project["mission"], view["action_mode"], len(view["actuators"])
    )
    body = {
        "robot": project["robot"]["document"],
        "mission": mission.to_mapping(),
        "label": label or f"{project['mission']['name']}-offline",
        "project_id": project["id"],
        "project_revision": int(project.get("revision") or 0),
        "plan": missions.native_plan(project["mission"]),
    }
    return runs.start_prepared(runs.prepare_run(body), runs_dir)
