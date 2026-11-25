# Quick start: the HoloEnergy web application (5 minutes)

The application runs on your machine and talks to the Python package. It holds no energy model of
its own: robot and mission documents use the same YAML schema as the files and the Python builder,
and every number you see comes from the same API a script would call.

```powershell
uv run holoenergy-dashboard --runs runs --open
```

Add `--telemetry-port 8766` (default) if a HoloOcean runner should stream live data to the page.

## 1. Create a robot

**Robot** starts from a template (the packaged BlueROV2 Heavy, or a custom 4-thruster ROV). Add or
remove actuators, set position and direction, and choose a model. Pick a battery from the library
or enter your own (chemistry is metadata only; supply an OCV curve and a source for it).

![Robot builder](ui_review/screenshots/final/robot_1440.png)

## 2. Add real hardware

**Hardware** lists 44 packaged items (components, modems, actuators, batteries). Every card shows
power, evidence grade and whether HoloOcean has a matching sensor, and the supply range where the
source records one (otherwise *Supply: not recorded*). The *Runs from supply (V)* filter keeps only
items whose recorded range contains that voltage; items without a recorded supply are hidden and
counted below the filter. *Energy model:
available* and *HoloOcean: not mapped* is a valid combination: the consumption is modelled even
when the measurement is not simulated. **Evidence** opens the records behind each number.

![Hardware library](ui_review/screenshots/final/library_1440.png)

Your own device: **Robot → Custom hardware**. State a power per state and where it comes from. The
grade follows the source type (datasheet or own measurement A, paper or dataset B, assumption D);
a datasheet, paper or dataset needs a citation and a DOI or URL. Powers must be finite, not
negative and at most 1 MW; an unknown source leaves the component unconfigured and excluded from
the bus.

Put a component behind a converter by creating a rail (**Robot → Rails**) and choosing it for the
component. A rail without an efficiency is charged at 1.0 and reported as a lower bound.

## 3. Define a mission

**Mission** is a list of phases. Each has a duration, a target, prescribed propulsion
(energy-only mode), component states and an environment. The environment hints say whether a
quantity is applied by HoloEnergy, applied by HoloOcean, or descriptive only.

![Mission builder](ui_review/screenshots/final/mission_1440.png)

## 4. Check, then run

**Run** shows a pre-flight check before anything starts: what needs attention (for example a
device outside its supply range) and what affects interpretation (placeholder battery curve, upper
bounds, unverified converters). Exploratory runs are always allowed. An energy-only run executes
on the server in the background; the page shows the elapsed time and the share of mission time
simulated so far, and opens **Results** when it finishes.

| Mode | Establishes | Does not establish |
| --- | --- | --- |
| Energy-only | electrical energy of the loads for the stated schedule; hardware and battery comparisons | propulsion energy of a real manoeuvre |
| HoloOcean | simulator-conditional propulsion energy | physical-vehicle accuracy |
| HoloOcean + DESERT | adds modem energy from observed network events | acoustic power from source level |

![Pre-flight check](ui_review/screenshots/final/run_1440.png)

## 5. Read the result

**Results** gives terminal energy with its evidence range, SOC, voltage, power over time, energy by
category, phase and device, the share of energy by evidence grade, and the scientific warnings.
Dynamics evidence is shown apart from the electrical grades.

![Results](ui_review/screenshots/final/results_1440.png)

## 6. Compare

**Compare** takes two saved runs of the same mission and reports the nominal difference, then
whether the ranking survives the published evidence (evidence-aware) and grade-B-only evidence
(strict). *Ranking not supported* is a result, not an error.

![Compare](ui_review/screenshots/final/compare_1440.png)

## 7. Export

Robot and mission export as YAML (the same files the Python API reads); a result exports as its
JSON report. Re-import a file with **Import**. The same run from Python:

```python
from holoenergy.config import load_config
from holoenergy.mission import Mission, run_scenario

report = run_scenario(load_config(data=robot_document), Mission.load("mission.yaml"), "runs/py")
```

A GUI run and this call give the same report (tested in `tests/test_ui_playwright.py`).

On a phone the same screens stack in one column; nothing scrolls sideways.

![Results on a phone](ui_review/screenshots/final/results_390.png)
