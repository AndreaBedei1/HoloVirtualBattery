"""Simulation readiness and the offline energy analysis.

Readiness lists blocking errors (each with the stage that fixes it), things that need the
user, interpretation limits and technical detail. It combines the robot resolution, the
scenario/robot fit, the native launcher's own offline job check and the scientific pre-flight
(:func:`holoenergy.preflight.preflight`, presentation categories only).
"""

from __future__ import annotations

from . import missions, robots, runs, scenarios
from .errors import CONFIG_ERRORS, config_failure, error, plain
from .wording import plain_issue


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
                    note["message"],
                    "Open Robot > Relation to HoloOcean dynamics."
                    if robot_side
                    else "Open Mission > HoloOcean scenario.",
                    note["message"],
                    "robot" if robot_side else "mission",
                    "dynamics" if robot_side else "scenario",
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
                    "Check the robot's HoloOcean relation, the scenario agent and the phases.",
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
    limits, attention, technical = [], [], []
    for issue in check["issues"]:
        target = {"action": attention, "limit": limits}.get(issue.get("category"), technical)
        target.append(plain_issue(issue))
    technical.append(
        {"kind": "backend", "message": check["backend"]["message"], "severity": "info"}
    )
    return plain(
        {
            "ready": not blocking,
            "blocking": blocking,
            "attention": attention,
            "limits": limits,
            "technical": technical,
            "scope": check.get("scope"),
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
        "plan": missions.native_plan(project["mission"]),
    }
    return runs.start_prepared(runs.prepare_run(body), runs_dir)
