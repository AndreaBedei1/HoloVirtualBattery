"""Robot stage: predefined robots, the editable custom robot and the battery.

A project's robot is ``{"kind", "key", "derived_from", "dynamics", "document"}``. ``document``
is a robot configuration in the YAML schema (``load_config(data=document)``). A predefined
robot's document references the packaged vehicle profile and lists its equipment explicitly;
"Customize configuration" turns it into an explicit, editable document that records the
profile it was derived from.
"""

from __future__ import annotations

import copy
import re

from ...catalog import BATTERIES, VEHICLES, profile_reference
from .actuators import actuator_rows, dynamics_relation, sync_actuation
from .errors import CONFIG_ERRORS, config_failure, error, humanize, plain, require_number
from .profiles_io import hardware_index, key_of, raw_profile

BLUEROV2 = ("bluerov2-standard", "bluerov2-heavy")
T200 = "package:actuators/bluerobotics_t200.yaml"
CUSTOM_TEMPLATE = {
    "allow_placeholders": True,
    "vehicle": {"name": "Custom ROV"},
    "simulation": {"dt_s": 0.1},
    "environment": {"water_temperature_C": 15.0},
    "battery": {"profile": "package:batteries/bluerobotics_4s18ah_30q_proxy.yaml"},
    "thermal": {"model": "isothermal", "initial_temperature_C": 15.0},
    "actuators": [
        {"id": aid, "position_m": pos, "direction": d, "profile": T200}
        for aid, pos, d in (
            ("H1", [0.2, -0.12, 0.0], [1, 0, 0]),
            ("H2", [0.2, 0.12, 0.0], [1, 0, 0]),
            ("V1", [0.0, -0.15, 0.05], [0, 0, 1]),
            ("V2", [0.0, 0.15, 0.05], [0, 0, 1]),
        )
    ],
    "actuation": {
        "action_mode": "thrusters",
        "allocation": {"method": "redistributed"},
        "backend": {"mapping": "direct"},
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
        {"profile": "package:components/waterlinked_dvl_a50.yaml", "name": "dvl", "rail": "pack"},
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
}
BATTERY_FIELDS = (
    "model",
    "nominal_voltage_V",
    "capacity_Ah",
    "capacity_Wh",
    "cutoff_voltage_V",
    "max_current_A",
    "chemistry",
)
CARD_KEYS = (
    "name",
    "actuators",
    "actuator_summary",
    "battery",
    "dynamics",
    "errors",
    "geometry_declared",
)


def _group(key):
    return "BlueROV2" if key in BLUEROV2 else "Other profiles"


def vehicle_keys():
    """Predefined robots: BlueROV2 Standard and Heavy first, then the other packaged profiles."""
    rest = [k for k in VEHICLES if k not in BLUEROV2]
    return [k for k in BLUEROV2 if k in VEHICLES] + rest


def predefined_document(key):
    if key not in VEHICLES:
        raise error(404, f"Unknown robot {key!r}.", "Choose one of the robots listed.", key)
    ref = profile_reference(key, "vehicle")
    raw = raw_profile(ref)
    document = {"profile": ref}
    for section in ("components", "rails"):
        if raw.get(section):
            document[section] = copy.deepcopy(raw[section])
    return document


def custom_document(base_key=None):
    """Editable explicit document: a copy of a predefined robot, or the 4-thruster template."""
    if base_key is None:
        return copy.deepcopy(CUSTOM_TEMPLATE)
    if base_key not in VEHICLES:
        raise error(404, f"Unknown robot {base_key!r}.", "Choose one of the robots listed.")
    raw = raw_profile(profile_reference(base_key, "vehicle"))
    raw.pop("metadata", None)
    document = copy.deepcopy(raw)
    vehicle = dict(document.get("vehicle") or {})
    vehicle["name"] = f"Custom {short_name(base_key)}"
    document["vehicle"] = vehicle
    expanded = []
    for item in document.get("actuators") or []:
        count = item.get("count", 1)
        if count == 1:
            expanded.append({k: v for k, v in item.items() if k != "count"})
            continue
        base = {k: v for k, v in item.items() if k not in ("count", "id")}
        stem = item.get("id") or "T"
        for _ in range(count):
            expanded.append({"id": f"{stem}{len(expanded) + 1}", **copy.deepcopy(base)})
    if expanded:
        document["actuators"] = expanded
    return document


def short_name(key):
    names = {"bluerov2-heavy": "BlueROV2 Heavy", "bluerov2-standard": "BlueROV2 Standard"}
    return names.get(key, str(key).replace("-", " "))


def new_robot(kind, key=None):
    if kind == "predefined":
        return {
            "kind": "predefined",
            "key": key,
            "derived_from": None,
            "dynamics": None,
            "document": predefined_document(key),
        }
    robot = {
        "kind": "custom",
        "key": None,
        "derived_from": key,
        "dynamics": None,
        "document": custom_document(key),
    }
    return sync_actuation(robot)


_RESOLVED = {}
_RESOLVED_MAX = 16
_RESOLVED_LOCK = __import__("threading").Lock()


def resolve(document):
    """``load_config(data=document)``, memoised on the document's content (a fresh copy is
    returned each time, so callers may change it)."""
    import json

    from ...config import load_config

    key = json.dumps(document, sort_keys=True, default=str)
    with _RESOLVED_LOCK:
        cached = _RESOLVED.get(key)
    if cached is None:
        cached = load_config(data=copy.deepcopy(document))
        with _RESOLVED_LOCK:
            if len(_RESOLVED) >= _RESOLVED_MAX:
                _RESOLVED.pop(next(iter(_RESOLVED)))
            _RESOLVED[key] = cached
    return copy.deepcopy(cached)


def _battery_view(document, config):
    raw = document.get("battery") or {}
    if not raw and "profile" in document:
        raw = raw_profile(document["profile"]).get("battery") or {}
    key = key_of(raw.get("profile"), "batteries")
    library_key = next(
        (k for k, p in BATTERIES.items() if key_of("package:" + p, "batteries") == key), None
    )
    battery = (config or {}).get("battery") or {}
    meta = hardware_index().get("batteries", {}).get(library_key or "", {})
    user = (raw.get("metadata") or {}).get("user_supplied")
    fallback = f"Profile battery ({key.replace('-', ' ')})" if key else "Profile battery"
    label = meta.get("model") or ("Custom pack (user supplied)" if user else fallback)
    return {
        "library_key": library_key,
        "custom": library_key is None,
        "label": label,
        "manufacturer": meta.get("manufacturer"),
        "proxy": bool(library_key and "proxy" in library_key),
        "user_supplied": user,
        **{k: battery.get(k) for k in BATTERY_FIELDS},
    }


def robot_view(robot):
    """Everything the Robot stage shows, resolved by the Python model (errors in plain words)."""
    document = robot["document"]
    errors, config = [], None
    try:
        config = resolve(document)
    except CONFIG_ERRORS as exc:
        errors.append(
            config_failure(exc).payload if isinstance(exc, (TypeError, KeyError)) else humanize(exc)
        )
    name = ((config or document).get("vehicle") or {}).get("name") or "Robot"
    rows = actuator_rows(robot, config)
    return plain(
        {
            "kind": robot["kind"],
            "key": robot.get("key"),
            "derived_from": robot.get("derived_from"),
            "derived_label": short_name(robot["derived_from"])
            if robot.get("derived_from")
            else None,
            "editable": robot["kind"] == "custom",
            "name": name,
            "actuators": rows,
            "actuator_summary": _actuator_summary(rows),
            "geometry_declared": bool(rows) and all(r["position_m"] is not None for r in rows),
            "battery": _battery_view(document, config),
            "dynamics": dynamics_relation(robot, config),
            "action_mode": ((config or {}).get("actuation") or {}).get("action_mode", "thrusters"),
            "dt_s": ((config or {}).get("simulation") or {}).get("dt_s"),
            "errors": errors,
        }
    )


def _actuator_summary(rows):
    counts = {}
    for row in rows:
        label = f"{row['model_label']} {row['type_label'].lower()}"
        counts[label] = counts.get(label, 0) + 1
    if not rows:
        return "no actuators"
    return ", ".join(f"{n} x {label}" for label, n in counts.items())


def robot_cards():
    """Cards of the robot picker: every packaged vehicle plus Custom (resolved here)."""
    cards = []
    for key in vehicle_keys():
        view = robot_view(new_robot("predefined", key))
        cards.append(
            {
                "key": key,
                "group": _group(key),
                "summary": VEHICLES[key].get("summary"),
                "relation": VEHICLES[key].get("relation"),
                **{k: view[k] for k in CARD_KEYS},
            }
        )
    # Two cards must never read the same: a bare name that another card also starts with
    # ("BlueROV2 Heavy" next to "BlueROV2 Heavy (HoloOcean 2.3.0)") gets its profile tag.
    bases = [c["name"].split(" (")[0] for c in cards]
    for c in cards:
        if bases.count(c["name"].split(" (")[0]) > 1 and " (" not in c["name"]:
            version = re.search(r"-(v\d[\w.]*)$", c["key"])
            c["name"] = (
                f"{c['name']} ({version.group(1)} profile)"
                if version
                else f"{c['name']} ({c['key']})"
            )
    custom = robot_view(new_robot("custom"))
    cards.append(
        {
            "key": "custom",
            "group": "Custom",
            "summary": "Your own layout, actuators and battery; starts from a 4-thruster ROV.",
            "relation": "user",
            **{k: custom[k] for k in CARD_KEYS},
        }
    )
    return cards


# ---------------------------------------------------------------- battery


def set_battery_library(robot, key):
    if key not in BATTERIES:
        raise error(404, f"Unknown battery {key!r}.", "Choose a battery from the list.", key)
    document = copy.deepcopy(robot["document"])
    document["battery"] = {"profile": profile_reference(key, "battery")}
    return {**robot, "document": document}


def set_battery_custom(robot, fields):
    """Custom pack from user values. Without advanced parameters the pack is an energy store
    (its rated energy, capacity x nominal voltage, is formed by :class:`BatteryProfile`)."""
    from ...robot import BatteryProfile

    capacity = require_number(
        fields.get("capacity_Ah"), "Capacity (Ah)", positive=True, maximum=1e5
    )
    nominal = require_number(
        fields.get("nominal_voltage_V"), "Nominal voltage (V)", positive=True, maximum=1e4
    )
    cutoff = require_number(
        fields.get("cutoff_voltage_V"), "Cutoff voltage (V)", positive=True, allow_none=True
    )
    current = require_number(
        fields.get("max_current_A"), "Maximum current (A)", positive=True, maximum=1e5
    )
    if cutoff is not None and cutoff >= nominal:
        raise error(
            422,
            "The cutoff voltage must be below the nominal voltage.",
            "Check both voltages.",
            f"{cutoff} >= {nominal}",
        )
    resistance = require_number(
        fields.get("internal_resistance_ohm"),
        "Internal resistance (ohm)",
        positive=True,
        allow_none=True,
    )
    ocv = _ocv_curve(fields.get("ocv_curve"))
    if (resistance is None) != (ocv is None):
        raise error(
            422,
            "The electrochemical model needs both the internal resistance and the OCV curve.",
            "Enter both under Advanced, or leave both empty for an energy-store pack.",
            "internal_resistance_ohm and ocv_curve go together",
        )
    advanced = resistance is not None
    if advanced and cutoff is None:
        raise error(
            422,
            "The electrochemical model needs a cutoff voltage.",
            "Enter the cutoff voltage.",
            "cutoff missing",
        )
    section = BatteryProfile(
        nominal_voltage_V=nominal,
        capacity_Ah=capacity,
        model="rint" if advanced else "energy_bucket",
        max_current_A=current,
        internal_resistance_ohm=resistance,
        cutoff_voltage_V=cutoff if advanced else None,
        ocv_curve=ocv,
    ).to_section()
    section["metadata"] = {
        "status": "USER-SUPPLIED",
        "user_supplied": {
            "capacity_Ah": capacity,
            "nominal_voltage_V": nominal,
            "cutoff_voltage_V": cutoff,
            "max_current_A": current,
        },
    }
    document = copy.deepcopy(robot["document"])
    document["battery"] = section
    return {**robot, "document": document}


def _ocv_curve(value):
    if value in (None, "", []):
        return None
    if not isinstance(value, list) or not 2 <= len(value) <= 200:
        raise error(
            422,
            "The OCV curve needs 2 to 200 points (SOC, voltage).",
            "Enter one 'SOC, V' pair per line, SOC from 0 to 1.",
            repr(value)[:80],
        )
    points = []
    for item in value:
        if not isinstance(item, (list, tuple)) or len(item) != 2:
            raise error(422, "Each OCV point is a pair (SOC, voltage).", None, repr(item)[:80])
        soc = require_number(item[0], "OCV SOC", minimum=0, maximum=1)
        points.append((soc, require_number(item[1], "OCV voltage", positive=True)))
    socs = [p[0] for p in points]
    if socs != sorted(socs) or len(set(socs)) != len(socs):
        raise error(
            422, "OCV points must be ordered by increasing SOC without repeats.", None, str(socs)
        )
    return tuple(points)


def battery_options():
    from .profiles_io import library_cards

    return [
        {
            "key": c["id"],
            "label": c["model"],
            "manufacturer": c.get("manufacturer"),
            "proxy": "proxy" in c["id"],
            "grade": c.get("grade"),
            "fields": {
                f["field"]: f["value"] for f in c.get("fields", []) if f["value"] is not None
            },
        }
        for c in library_cards()
        if c["kind"] == "battery"
    ]
