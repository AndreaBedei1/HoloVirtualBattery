"""Results view model and the comparison of two runs.

Everything the Results stage prints is formed here: tiles, chart series on one shared time
axis (with breaks at telemetry gaps, never interpolated), breakdowns with one unit per chart,
and display rounding (a floating-point residue such as -2e-15 % is shown as 0; the saved
report keeps the computed value). Missing values stay ``None`` and are shown as unavailable.
"""

from __future__ import annotations

from collections import Counter

from . import wording
from .errors import CONFIG_ERRORS, is_number, plain

SUBSYSTEMS = (
    ("propulsion", "Propulsion"),
    ("sensors", "Sensors"),
    ("compute", "Computing"),
    ("communications", "Communications"),
    ("auxiliaries", "Auxiliary"),
    ("converters", "Converter losses"),
    ("battery_losses", "Battery losses"),
)
MAX_POINTS = 800


def clean(value, scale=1.0):
    """Display value: a residue below 1e-9 of the quantity's scale is shown as 0."""
    if not is_number(value):
        return None
    return 0.0 if abs(value) < 1e-9 * max(1.0, abs(scale or 0.0)) else float(value)


def quantity(value, unit, scale=None):
    """``{"value", "unit", "text"}`` with an SI prefix chosen from ``scale`` (or the value)."""
    if not is_number(value):
        return {"value": None, "unit": unit, "text": "unavailable"}
    factor, prefix = _prefix(abs(scale if is_number(scale) else value))
    shown = value * factor
    text = f"{shown:.3g}" if abs(shown) < 1e4 else f"{shown:,.0f}"
    return {"value": shown, "unit": f"{prefix}{unit}", "text": f"{text} {prefix}{unit}"}


def _prefix(magnitude):
    if magnitude == 0 or 1 <= magnitude < 1e3:
        return 1.0, ""
    if magnitude >= 1e3:
        return 1e-3, "k"
    return 1e3, "m"


def _sum(row, keys):
    values = [row.get(k) for k in keys]
    return sum(values) if all(is_number(v) for v in values) else None


def _segments(rows):
    """Rows split where the sampling stops (a gap > 5 x the median step)."""
    times = [r["time_s"] for r in rows]
    steps = sorted(b - a for a, b in zip(times, times[1:], strict=False) if b > a)
    median = steps[len(steps) // 2] if steps else None
    segments, current = [], []
    for i, row in enumerate(rows):
        if current and median and times[i] - times[i - 1] > 5 * median:
            segments.append(current)
            current = []
        current.append(row)
    if current:
        segments.append(current)
    return segments


def chart_series(rows):
    """Aligned series; ``None`` separates segments so no line crosses a gap."""
    if not rows:
        return {"time_s": [], "points": 0}
    segments = _segments(rows)
    stride = max(1, len(rows) // MAX_POINTS)
    picked = []
    for k, segment in enumerate(segments):
        if k:
            picked.append(None)
        chosen = segment[::stride]
        if chosen[-1] is not segment[-1]:
            chosen.append(segment[-1])
        picked.extend(chosen)

    def column(fn):
        return [None if r is None else fn(r) for r in picked]

    def get(key, factor=1.0):
        return lambda r: r.get(key) * factor if is_number(r.get(key)) else None

    return plain(
        {
            "time_s": column(lambda r: r["time_s"]),
            "power_total_W": column(get("power_total_W")),
            "power_propulsion_W": column(get("power_propulsion_W")),
            "power_equipment_W": column(
                lambda r: _sum(r, ("power_sensors_W", "power_compute_W", "power_auxiliary_W"))
            ),
            "power_communications_W": column(get("power_communications_W")),
            "energy_Wh": column(get("energy_used_Wh")),
            "soc_percent": column(get("soc", 100.0)),
            "voltage_V": column(get("voltage_V")),
            "points": len([r for r in picked if r is not None]),
            "gaps": len(segments) - 1,
        }
    )


def _bars(pairs, unit, scale_total=None):
    values = [v for _, v in pairs if is_number(v)]
    scale = max((abs(v) for v in values), default=0.0)
    factor, prefix = _prefix(scale)
    rows = []
    for label, value in pairs:
        shown = clean(value, scale_total or scale)
        rows.append(
            {
                "label": label,
                "value": None if shown is None else shown * factor,
                "text": "unavailable" if shown is None else f"{shown * factor:.3g} {prefix}{unit}",
            }
        )
    return {"unit": f"{prefix}{unit}", "rows": rows}


def device_names(report):
    """Display name of each installed device of a run: its catalogue name, with the instance
    name in brackets when two devices share that name (``light_1``, ``light_2``); devices
    outside the catalogue keep their instance name."""
    from .equipment import catalogue_key, entries, full_name
    from .equipment_view import _library

    robot = report.get("robot")
    if not isinstance(robot, dict):
        return {}
    try:
        items = [e for e in entries(robot) if isinstance(e, dict) and e.get("name")]
        library = _library()
    except (KeyError, TypeError, ValueError, OSError) + CONFIG_ERRORS:
        return {}  # the bars then show the instance names, which are always correct
    names = {}
    for entry in items:
        card = library.get(catalogue_key(entry))
        names[entry["name"]] = full_name(card) if card else entry["name"]
    counts = Counter(names.values())
    return {
        key: f"{label} ({key})" if counts[label] > 1 and label != key else label
        for key, label in names.items()
    }


def breakdowns(report):
    total = report.get("terminal_energy_Wh")
    categories = report.get("category_energy_Wh") or {}
    # Devices without a power value were excluded from the model: not shown as 0 Wh bars
    # (the technical notes list them).
    excluded = {
        u.get("component") for u in report.get("incomplete") or [] if isinstance(u, dict)
    } | {u for u in report.get("incomplete") or [] if isinstance(u, str)}
    devices = {k: v for k, v in (report.get("device_energy_Wh") or {}).items() if k not in excluded}
    states = report.get("device_state_energy_Wh") or {}
    actuators = [d for d in devices if "THRUST" in (states.get(d) or {})]
    loads = sorted((d for d in devices if d not in actuators), key=lambda d: -(devices[d] or 0))
    phases = report.get("phases") or {}
    names = device_names(report)
    return {
        "subsystem": _bars(
            [(label, categories.get(key)) for key, label in SUBSYSTEMS], "Wh", total
        ),
        "device": _bars([(names.get(d, d), devices.get(d)) for d in loads], "Wh", total),
        "actuator": _bars([(d, devices.get(d)) for d in actuators], "Wh", total),
        "phase": _bars(
            [(name, (info or {}).get("terminal_energy_Wh")) for name, info in phases.items()],
            "Wh",
            total,
        ),
    }


def tiles(report, rows):
    duration = report.get("duration_s")
    energy = report.get("terminal_energy_Wh")
    powers = [r.get("power_total_W") for r in rows if is_number(r.get("power_total_W"))]
    average = (
        energy * 3600 / duration
        if is_number(energy) and is_number(duration) and duration > 0
        else None
    )
    soc = report.get("soc_final")
    return [
        {"key": "energy", "label": "Total energy", **quantity(clean(energy), "Wh")},
        {"key": "soc", "label": "Remaining SOC", **_percent(soc)},
        {"key": "average", "label": "Average power", **quantity(average, "W")},
        {"key": "peak", "label": "Peak power", **quantity(max(powers) if powers else None, "W")},
        {
            "key": "vmin",
            "label": "Minimum voltage",
            **quantity(report.get("minimum_voltage_V"), "V", 1),
        },
        {"key": "duration", "label": "Duration", **_duration(duration)},
    ]


def _percent(fraction):
    if not is_number(fraction):
        return {"value": None, "unit": "%", "text": "unavailable"}
    value = clean(100 * fraction, 100)
    return {"value": value, "unit": "%", "text": f"{value:.3g} %"}


def _duration(seconds):
    if not is_number(seconds):
        return {"value": None, "unit": "s", "text": "unavailable"}
    if seconds >= 120:
        return {"value": seconds / 60, "unit": "min", "text": f"{seconds / 60:.3g} min"}
    return {"value": seconds, "unit": "s", "text": f"{seconds:.3g} s"}


def evidence_view(report):
    evidence = report.get("evidence") or {}
    shares = evidence.get("share_percent") or {}
    interval = (report.get("intervals") or {}).get("terminal_energy_Wh") or {}
    return {
        "shares": [
            {"grade": g, "percent": clean(shares.get(g), 100)} for g in ("A", "B", "C", "D")
        ],
        "interval": {
            "nominal": clean(interval.get("nominal")),
            "low": clean(interval.get("low")),
            "high": None if interval.get("open_high") else clean(interval.get("high")),
            "open_low": interval.get("open_low") or [],
            "open_high": interval.get("open_high") or [],
        },
        "dynamics": _dynamics(evidence.get("dynamics_evidence")),
    }


def _dynamics(dyn):
    if not isinstance(dyn, dict):
        return dyn
    return {**dyn, "source_text": wording.source_text(dyn.get("source"))}


def provenance_view(report):
    from .runs import source_of

    source = source_of(report)
    native = report.get("native") if isinstance(report.get("native"), dict) else {}
    completed = not report.get("partial") and report.get("completed", True)
    return {
        "source": source,
        "label": "HoloOcean dynamics" if source == "native" else "offline (no HoloOcean dynamics)",
        "completed": completed,
        "partial_note": None if completed else "Stopped before the end: partial result.",
        "outcome": report.get("outcome"),
        "mode": report.get("native_mode") or native.get("mode"),
        "world": native.get("world"),
        "holoenergy_version": (report.get("provenance") or {}).get("holoenergy_version"),
        "holoocean_version": (report.get("provenance") or {}).get("holoocean_version"),
        "prescribed": prescribed_propulsion(report) if source != "native" else [],
    }


def prescribed_propulsion(report):
    """Offline runs: the force/moment or per-actuator thrust the user prescribed per phase
    (as recorded in the saved mission), so Results shows what was actually analysed."""
    mission = report.get("mission") if isinstance(report.get("mission"), dict) else {}
    out = []
    for phase in mission.get("phases") or []:
        if not isinstance(phase, dict):
            continue
        propulsion = phase.get("propulsion") if isinstance(phase.get("propulsion"), dict) else {}
        kind = "wrench_N" if "wrench_N" in propulsion else "thrust_N"
        values = propulsion.get(kind)
        out.append(
            {
                "phase": str(phase.get("name", "")),
                "kind": "wrench" if kind == "wrench_N" else "thrust",
                "values": [clean(v) for v in values] if isinstance(values, list) else [],
            }
        )
    return out


def battery_view(report):
    keys = ("soc_initial", "soc_final", "total_ocv_work_Wh", "peak_current_A", "minimum_voltage_V")
    out = {k: report.get(k) for k in keys}
    out["battery_losses_Wh"] = clean((report.get("category_energy_Wh") or {}).get("battery_losses"))
    return out


def result_view(report, rows):
    series = chart_series(rows)
    times = [t for t in series.get("time_s", []) if t is not None]
    return plain(
        {
            "label": report.get("label"),
            "project_id": report.get("project_id"),
            "tiles": tiles(report, rows),
            "series": series,
            "time_axis": {"min": times[0] if times else 0.0, "max": times[-1] if times else 0.0},
            "breakdowns": breakdowns(report),
            "evidence": evidence_view(report),
            "battery": battery_view(report),
            "warnings": [wording.plain(w) for w in report.get("warnings") or []],
            "incomplete": report.get("incomplete") or [],
            "provenance": provenance_view(report),
        }
    )


# ---------------------------------------------------------------- comparison
