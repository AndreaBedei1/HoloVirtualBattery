# HoloEnergy application redesign: plan and contracts (2026-11-26)

Scope: application only. The manuscript, `docs/paper/*`, `docs/reviews/FINAL_SIGNOFF.md` and
`experiments/results/**` are frozen in this phase and must not be modified.

## 1. Baseline problems (from `docs/ui_review/screenshots/before_redesign`, inspected)

1. Eight top-level tabs (Overview, Robot, Mission, Run, Results, Compare, Hardware, Evidence) with
   no shared project: the hardware library and evidence are separate destinations, not part of
   choosing equipment.
2. Robot page: the template choice is a select + a separate "Load template" button; no visible
   difference between predefined and custom robots; actuators are collapsed one-line summaries
   with raw vectors; components carry rail selects with internal names ("payload (legacy rail)").
3. Mission page: every phase is a large card with free-text "Target / action" that does nothing;
   propulsion is a per-actuator thrust vector (energy-only); state names typed by hand.
4. Run page: three competing scientific modes with long explanations; pre-flight shows four
   coloured interpretation notes as if they were problems.
5. Results: Power chart and SOC/voltage chart have different heights and widths, misaligned axes
   (first tick "0.1 s"), SOC and voltage stacked in one card; evidence share prints
   "-2.02e-15 %"; seven unrelated bar lists; comparison lives on another page.
6. No native HoloOcean path from the GUI, no manual control, no scenario import.

## 2. Information architecture

One **project** = robot + equipment + mission + simulation settings + its runs. Stored as JSON
under `<workspace>/projects/<id>.json`; runs stay in `<workspace>/runs/` and carry `project_id`.
Projects can be duplicated ("Duplicate as variant") to run alternatives.

Navigation: a project bar (project name, duplicate, import/export) and a five-step stage rail:

| Stage | Contents |
| --- | --- |
| 1 Robot | predefined robots as cards (BlueROV2 Standard 6T, BlueROV2 Heavy 8T, other profiles, Custom), each with schematic, actuator count/type, battery, dynamics relation; "Customize configuration" duplicates into an editable robot; actuator editor with top/side schematic; battery; dynamics backend relation |
| 2 Equipment | catalogue browser (search, category chips) beside the installed list; add instances; per-instance state selector and rail; custom hardware dialog; rails panel with compatibility; evidence in a side drawer |
| 3 Mission | world/scenario (create or import HoloOcean scenario), start pose, environment (current, temperature, density), phase list with objective type (hold, go to waypoint, depth change, transit, survey line, drift, return, manual), transition (time / arrival / timeout), speed, equipment states per phase; DESERT communication toggle when a modem exists |
| 4 Simulation | Start automatic mission or manual piloting in HoloOcean; live view (mission state, sim time, SOC, power, V, I, propulsion/equipment/comms power, actuator effort schematic, device list with live state switches); stop and save partial |
| 5 Results | summary tiles, power & energy charts with aligned axes, breakdowns by subsystem/device/actuator/phase, comparison with other runs of the project, evidence & limitations on demand |

The Overview is the project header (status of each stage + the next action), not a page.
Energy-only analysis remains in Simulation > "Advanced: offline energy analysis" (collapsed).

## 3. Visual system

Neutral surfaces (warm grey 50/100, white panels), ink #1d2327, muted petrol accent (#1f5f66),
one warm accent for propulsion (#9a5a2b), semantic red only for blocking errors, amber only for
actions that need the user. Inter/system UI font, 14 px base, 4 px spacing grid, 6 px radii,
1 px borders instead of shadows, no gradients. Status badges only for state, not decoration.
Charts follow the dataviz skill: one axis per chart, shared time axis width across stacked
charts, 2 px lines, legend + direct labels, table view for every chart.

## 4. Backend contracts

### 4.1 Native HoloOcean package (`holoenergy/native/`, owned by the native workstream)

Pure-Python modules (importable without HoloOcean):
- `scenario.py`: `load_scenario(text|mapping)`, `list_agents`, `scenario_summary`,
  `build_scenario(world, agent_type, location, rotation, ticks_per_sec, sensors)`,
  `apply_overrides(scenario, agent_name, {location, rotation, ticks_per_sec})` preserving unknown
  fields, `check_compatibility(scenario, agent_name, robot_config)`; `installed_worlds(binary)`.
  Never adds sonar sensors.
- `controllers.py`: world-frame position PID + attitude PD wrench controller (gains from the
  existing native campaign), guidance for hold / waypoint / depth / transit / return / drift.
- `plan.py`: mission objectives -> per-tick references; time-based and event-based transitions
  (arrival tolerance, timeout).
- `manual.py`: normalised stick axes (surge, sway, heave, yaw) -> body wrench limited by the
  layout's allocatable wrench; dead zone; watchdog (no command for 0.5 s -> zero wrench).
- `launcher.py`: `NativeLauncher(settings).start(job) -> NativeHandle` that spawns
  `python -m holoenergy.native.runner <job.json>` with the HoloOcean interpreter
  (`HOLOENERGY_HOLOOCEAN_PYTHON` or settings) and returns a handle with `status()`, `send(cmd)`,
  `stop()`, `close()`. Commands: `{"type": "manual", "axes": {...}}`, `{"type": "state",
  "component": name, "state": STATE}`, `{"type": "stop"}`. Control channel: localhost UDP with a
  per-job random token.
- `runner.py`: starts one HoloOcean instance (fresh UUID, own package dir, never the base
  package), wraps it with `EnergyAwareEnv` (wrench action mode, derating applied), streams
  telemetry to the dashboard telemetry port, writes the run directory (report JSON, rows CSV,
  `native.json` provenance: binary sha256, world, agent, mode auto/manual, completed/stopped).

### 4.2 Dashboard API (owned by the application workstream)

`holoenergy/dashboard/api.py` is split into a package (`api/` with `robots.py`, `equipment.py`,
`missions.py`, `projects.py`, `runs.py`, `simulation.py`, `errors.py`, `yaml_io.py`), each
< 400 lines. Existing endpoints keep working (tests). New endpoints include projects CRUD and
duplicate, robot templates with schematic geometry, equipment catalogue with categories and
state lists, custom hardware (USER SUPPLIED default, sources optional), rail compatibility,
scenario import/build, native simulation start/status/control/stop, results with chart series
and comparisons.

## 5. Isolation rules (mandatory)

- Another project (HybridAutomaton, `<workspace>/HHA_cons`, packages under
  `<workspace>/holoocean_patched_root*`) is running HoloOcean. Never touch its processes or files.
- While it runs: at most ONE HoloEnergy HoloOcean instance at a time; no sonar sensors in any
  scenario.
- HoloOcean instances: package `<build-root>/packages/patched-after`, fresh uuid4 each; only kill PIDs
  this task started.
- DESERT: own container `holoenergy-desert-5571` on port 5571, `manage_engine=False`.
- Dashboard/telemetry test servers: ports chosen free at runtime (port 0) or 8790+.
