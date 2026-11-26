# Quick start: the HoloEnergy web application (5 minutes)

The application runs on your machine and talks to the Python package. It holds no energy model
of its own: every value comes from the same API a script would call, and the robot and mission
files it exports are the files the Python API reads.

```powershell
uv run holoenergy-dashboard --workspace my_work --open
```

`--workspace` holds `projects/` and `runs/`. `--runs <folder>` still works (the workspace is then
its parent). Add `--telemetry-port 8766` (default) for the port the HoloOcean runner streams to,
and `--holoocean-package <folder>` if the installed worlds should be read from a specific
package.

## Projects

A **project** is a robot, its equipment, a mission, simulation settings and its runs. Every
change is saved at once (the header says *Saved*). The project menu (the project name in the
header) creates, opens, renames, deletes, exports and imports projects, and **Duplicate as
variant** makes a copy to try an alternative and compare it later. Import accepts a project
export (.json), a robot YAML (new project) or an energy-only mission YAML.

The five stages under the header show their status and the next action:
**Robot → Equipment → Mission → Simulation → Results**. The browser's back and forward buttons
move between them.

## 1. Robot

Choose a robot card: **BlueROV2 Standard** (6 thrusters, emulated on the HoloOcean BlueROV2
through the wrench it produces), **BlueROV2 Heavy** (the simulator's own 8-thruster geometry),
the other packaged profiles (demonstrations and literature proxies) or **Custom**. Each card
shows the arrangement (top and side views, numbered actuators, thrust arrows), the battery and
the relation to HoloOcean.

A predefined robot is read-only. **Customize configuration** makes an editable copy labelled
*derived from …*. In the actuator editor, each actuator has a name, a model (from the library or
a custom thruster with your own maximum thrust, power and supply range: graded D, user
supplied), a position in metres and an orientation (preset or yaw/pitch, with the resulting
direction vector). The schematic follows every change. The battery is a library pack (the 30Q
pack is labelled as a literature-derived proxy) or your own pack; electrochemical parameters
are under *Advanced*.

![Robot](ui_review/screenshots/after_redesign/robot_selection_1440.png)

## 2. Equipment

Search the catalogue or filter by category, then **Add**. **Source** opens the evidence behind
every number. The same item can be installed several times; each instance has its own name,
initial state (only the states its profile defines) and rail. The rail selector shows the
voltage the device needs and what the rail supplies; an incompatible device gets a fix
(**Move to …** or **Create … V rail**).

**Custom hardware** needs no citation: it is recorded as *user supplied* (grade D, never
reported as measured). Choose *Document a source* to attach a datasheet link, a DOI or your
own measurement; those keep the stricter rules (a datasheet needs a URL or DOI). A rail without
an efficiency is charged at 1.0 and its loads are reported as a lower bound.

![Equipment](ui_review/screenshots/after_redesign/hardware_1440.png)

## 3. Mission

Create a HoloOcean scenario (installed world, agent, start pose; 100 Hz) or import a scenario
JSON (its other fields are kept on export; sonar sensors are not used in this phase). The
environment fields say what each run does with them (*applied by HoloOcean*, *applied by
HoloEnergy* or *recorded only*). Each phase has an objective (hold, go to waypoint, change
depth, transit, return to start, drift, manual), how it ends (fixed duration, or on arrival
with a timeout) and the equipment states it sets. When a modem is installed,
**Communications (DESERT)** appears.

![Mission](ui_review/screenshots/after_redesign/environment_1440.png)

## 4. Simulation

Two actions: **Run automatic mission in HoloOcean** and **Pilot manually in HoloOcean**. The
readiness list shows blocking errors (each with a link to the control that fixes it),
things that need your attention, and the interpretation limits (collapsed).

The live view shows the phase, the simulation time, SOC, power, voltage, current, the power of
propulsion, equipment and communications, commanded versus applied force per actuator and the
equipment's live power. **Stop and save** keeps a partial result.

Manual piloting reads a gamepad (standard mapping: left stick surge/sway, right stick
heave/yaw; mapping and dead zone configurable) or the keyboard (W/S, A/D, R/F, Q/E; Space =
all stop). The controls move only the simulated vehicle. A disconnected gamepad sends a neutral
command at once.

**Advanced: offline energy analysis** (collapsed) runs the energy model without HoloOcean:
propulsion is the thrust you prescribe per phase. Its results are labelled *offline (no
HoloOcean dynamics)*.

![Manual piloting](ui_review/screenshots/after_redesign/manual_pilot_1440.png)

## 5. Results

Summary tiles (energy, remaining SOC, average and peak power, minimum voltage, duration), then
power, cumulative energy, SOC and voltage on one time axis, and the energy by subsystem,
device, actuator and phase. Every chart has a **Table** view; a missing value reads
*unavailable*, never 0. Evidence intervals, battery internals, scientific warnings and
provenance (HoloOcean or offline, complete or partial) are one click away.

**Compare with another run** takes a run of the same project or of its variants and reports
the numeric differences, whether each fits the battery's rated energy, and whether the
evidence supports the ranking (*Ranking not supported* is a result, not an error).
*Scientific confidence* sets the minimum evidence grade and the dynamics policy.

![Results](ui_review/screenshots/after_redesign/results_1440.png)

## The same from Python

```python
from holoenergy.config import load_config
from holoenergy.mission import Mission, run_scenario

report = run_scenario(load_config(data=robot_document), Mission.load("mission.yaml"), "runs/py")
```

An offline analysis started in the application gives the same report as this call (tested in
`tests/test_ui_playwright.py` and `tests/test_dashboard_projects.py`). On a phone the stages
stack in one column; nothing scrolls sideways.
