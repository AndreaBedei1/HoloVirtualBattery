# Native HoloOcean missions and manual piloting (`holoenergy.native`)

The web application runs a HoloOcean robot with the HoloEnergy energy model in the loop
through `holoenergy.native`. Nothing here needs Python editing: the UI builds a *job*
mapping, calls the launcher and reads the run directory.

## 1. Energy chain (same as the native campaign)

```
plan / manual axes -> body wrench [Fx Fy Fz Mx My Mz]
  -> allocation over the configured actuators (bounds at the allocation voltage)
  -> actuator force -> electrical power (evidence-linked T200 tables, voltage dependence)
  -> battery / power limits -> applied (derated) forces
  -> backend mapping (direct, or wrench-equivalent re-allocation within the native clamp)
  -> HoloOcean (control scheme 0, 100 Hz, patched package, fresh uuid4)
```

`EnergyAwareEnv` runs in `action_mode: wrench` with `apply_derating_to_actions: true`.
Currents are applied by HoloOcean (`set_environment(current_velocity_m_s=..,
current_mode="native")` -> `set_ocean_currents`); they never enter the electrical model as a
surcharge, only through the thrust the controller needs. Component states change only through
`env.energy.set_component_state` and only to states the component profile defines.

A robot whose actuator geometry equals the HoloOcean agent's thrusters maps `direct`. Any other
layout (e.g. BlueROV2 Standard 6T on the HoloOcean BlueROV2) is `wrench_equivalent`: its
wrench is re-allocated on the native thrusters; rigid body, mass and drag remain the HoloOcean
agent's. This is reported as an actuation-layout emulation, never as a modified vehicle.

Supported agents: `BlueROV2`, `HoveringAUV` (control scheme 0). `TorpedoAUV` is refused (fins
have no wrench allocation or electrical model). One agent per scenario.

## 2. Modules

| Module | Role (HoloOcean import) |
| --- | --- |
| `scenario.py` | load/validate, `scenario_summary`, `build_scenario`, `apply_overrides` (unknown fields kept verbatim), `prepare_for_energy` (sonar always removed, cameras removed unless `allow_cameras`, Pose/Velocity/Dynamics sensors added), `check_compatibility`, `installed_worlds` (no) |
| `coupling.py` | robot config -> wrench-mode config, direct vs wrench-equivalent, control contract, profile states (no) |
| `controllers.py` | campaign `WrenchController` (gains of `examples/native_current_energy_study.GAINS`, user policy, not calibrated), trapezoidal moving references, objectives (no) |
| `plan_schema.py`, `plan.py` | plan validation; `MissionExecutor` (time / arrival / manual transitions); `default_inspection_mission`; `manual_plan` (no) |
| `manual.py` | axes -> wrench limited by the allocatable wrench at the current allocation voltage; dead zone, absolute and rate limits, 0.5 s watchdog (no) |
| `control.py` | localhost UDP with per-job token (no) |
| `jobs.py` | validation of every job key before any process starts (no) |
| `launcher.py`, `handle.py`, `procs.py` | `NativeLauncher`, `NativeHandle`, Job Object / process group containment, cross-process lock file (no) |
| `runner.py`, `session.py`, `outputs.py`, `backend.py` | runner process, tick loop, run directory, package launch (`make_env` imports HoloOcean) |

## 3. Launcher interface

```python
from holoenergy.native import NativeLauncher, LauncherSettings
launcher = NativeLauncher(LauncherSettings(runs_dir="runs"))   # holoocean_python, binary optional
launcher.validate(job)  # -> {scenario, scenario_notes, compatibility, plan, component_states, max_duration_s}
handle = launcher.start(job)                                   # every failure is a JobError
handle.status(); handle.send(command); handle.stop(timeout=60); handle.wait(); handle.kill(); handle.close()
```

Interpreter: `LauncherSettings.holoocean_python`, else `HOLOENERGY_HOLOOCEAN_PYTHON`, else
`holoocean_python` in the git-ignored `holoenergy.local.json`. Binary: job `binary`, else
`LauncherSettings.binary`, else `HOLOENERGY_HOLOOCEAN_BINARY`, else `holoocean_binary` in
`holoenergy.local.json` (see `holoenergy.local.example.json`); with none of them the start is
refused. The installed package (`%LOCALAPPDATA%/holoocean`) and any `holoocean_patched_root*`
directory (other projects' packages) are refused (job `binary`
and `LauncherSettings.binary` are both checked before spawning). `start` refuses while a run of
this launcher is active, while the lock file (`LauncherSettings.lock_path`, default
`%TEMP%/holoenergy-native.lock`, owner = launcher PID; locks of dead launchers are taken over)
is held by another process, or while a `Holodeck.exe` from the same package root is running
(other projects' processes are listed in the provenance, never touched).

Containment: on Windows the runner is assigned to a Job Object with `KILL_ON_JOB_CLOSE` whose
only handle the launcher holds; the Holodeck.exe the runner starts inherits the job. `stop`
sends the stop command (repeated every 5 s; while the runner is still `starting` the timeout is
at least `startup_timeout_s`, and the runner honours the stop between startup stages) and, only
if the runner does not exit, terminates the job: this reaches only job members, never another
project's process (no `taskkill /T`). If the launcher process dies, Windows closes the job and
kills the runner and its Holodeck. The handle also sends a heartbeat every second; the runner
ends the session (`stopped_launcher_lost`, saved as partial) after
`LauncherSettings.heartbeat_timeout_s` (15 s) without one. POSIX: own session, the process
group is killed.

Job (all keys; unknown keys are refused):

| key | meaning |
| --- | --- |
| `mode` | `automatic` or `manual` (required) |
| `scenario` / `scenario_build` | imported HoloOcean scenario (JSON text or mapping) / `{world, agent_type, location, rotation, ticks_per_sec, sensors}` |
| `agent_name`, `overrides` | controlled agent; `{location, rotation, ticks_per_sec}` |
| `robot` | robot energy configuration mapping (required), e.g. `{"profile": "package:vehicles/bluerov2_heavy_holoocean.yaml"}` |
| `mission` | plan (automatic; default: `default_inspection_mission`) |
| `environment` | `{current_m_s, water_temperature_C}` (overrides the plan's) |
| `initial_component_states` | `{component: STATE}` |
| `telemetry_port`, `publish_hz` | dashboard telemetry UDP port (default rate 10 Hz) |
| `show_viewport`, `realtime` | booleans; default `true` for manual, `false` for automatic. Manual is always realtime (`realtime: false` is refused). The web application never opens the window (`show_viewport: false`) and sends `realtime: true` with `live_view: true` (Simulation option "Watch HoloOcean live on this page", on by default and always on for piloting; off gives the library default for automatic runs, used by the benchmark runner); pacing only waits, the physics stays at 100 ticks/s |
| `live_view` | boolean, default `false`. Adds one `ViewportCapture` sensor named `LiveView` (host-side capture, 0 W, not vehicle hardware) at 640x360 and 20 Hz with the viewport set to the same size, sets HoloOcean's render quality to 0, and runs the `LiveViewWriter` hook: the latest frame is kept as `live_view.jpg` in the run folder (at most 12 files per second, removed when the run closes) and served by the dashboard at `GET /api/sim/frame`. `native.json` records `live_view`, `render_quality` and `live_view_frames` (frames written and skipped) |
| `communications` | optional mapping (`holoenergy.native.comms.validate_comms`): `modem` (an installed communications component), `port` (DESERT engine on 127.0.0.1, not 5555), `destination_m` [x, y, z], `message_bytes` (1–2048), `interval_s` (0.5–3600), `active_phases` (plan phase names; `manual` for piloting), `mac` (acoustic: `csma_aloha`, `aloha`; optical/EM: `csma_aloha`), `ack`. The modem stays in the component model with every other device: in the phases that send it is scheduled `OFF` (0 W) and charged through `DesertEnergyAdapter` instead, in the other phases it keeps the state the plan gives it (OFF, SLEEP, LISTEN...), so it is never charged twice. The runner connects to the engine with `holo_desert.NetworkSession(manage_engine=False)` (physics_hz = ticks_per_sec), steps DESERT once before every energy step, sends the PoseSensor pose after every step and charges the modem through `DesertEnergyAdapter` (TX/RX from PHY events, LISTEN otherwise). An unreachable or failing engine fails the run. `native.json` records `communications` (messages, DESERT steps, events, clock drift, network metrics, `desert_events.zip`) and the report copies it |
| `max_duration_s` | simulated-time cap of the job, 1 s to 4 h. Manual: session limit (default 1800 s). Automatic: default = the plan's bound (sum of durations, timeouts, manual limits); reaching it ends the run `stopped_at_limit` |
| `max_wall_time_s` | wall-clock cap (default 3 x `max_duration_s` + 600 s) |
| `manual_options` | `{dead_zone [0, 0.5], max_fraction [0.01, 1], rate_per_s [0.01, 100], watchdog_s [0.05, 2]}` |
| `label` (sanitised, no dots), `project_id` (<= 128 chars), `allow_cameras` (bool), `row_every_ticks` (1-1000, default 10), `binary` | |

Validation also refuses: `telemetry_port` outside 1-65535, `publish_hz` outside 0.1-100, an
empty `mission` (`{}`; omit the key for the default mission), a `mission` in a manual job,
non-mapping `environment` / `initial_component_states`, component states the profile does not
define, currents above 3 m/s, and plans whose depth targets (from the scenario start depth)
would go above the surface.

`status()` returns `{run_id, run_dir, pid, mode, state, sim_time_s, phase, manual_status,
soc, last_error, control_port, control: {port, accepted, rejected, last_rejection}, killed,
returncode, report_file, outcome?, partial?, log_tail?}` with `state` in `starting`, `running`,
`stopping`, `completed`, `stopped`, `failed`. `outcome` (after exit) is `completed`,
`stopped_by_user`, `stopped_at_limit`, `stopped_launcher_lost` (the three stops map to
`stopped`) or `failed`; a killed runner is `failed` with `killed: true`. After a completed run
`last_error` is `null` (rejected commands stay in `native.json` as `last_command_error`).

Commands (`handle.send`; validated before sending, `ProtocolError` otherwise):

```json
{"type": "manual", "axes": {"surge": 0.5, "sway": 0.0, "heave": 0.0, "yaw": -0.2}}
{"type": "state", "component": "light_1", "state": "ACTIVE"}
{"type": "stop"}
{"type": "heartbeat"}
```

`handle.send` adds an increasing `seq` to manual commands; the runner drops manual commands
whose `seq` is not larger than the last accepted one (UDP reordering). Component and state
names are at most 64 characters. `send` raises `RuntimeError` if the run ended, the control
channel is not open yet, or the datagram could not be sent.

Axes are in [-1, 1]: surge +x forward, sway +y left, heave +z up, yaw +Mz counter-clockwise
(left turn); a UI with "stick right = right" sends `sway = -x`. Full scale per axis and sign is
the largest pure wrench the layout can allocate at the current allocation voltage (refreshed
every second), never a percentage of electrical power. No command for 0.5 s -> zero wrench and
`manual_status = "input_lost"`.

Wire format: UDP datagram `JSON + "token"` to `127.0.0.1:<control_port>`. The token is per job,
passed to the runner in `HOLOENERGY_NATIVE_TOKEN` (never written to disk); wrong/missing token,
non-loopback sender, >8 KiB, undecodable or pathologically nested JSON, out-of-range numbers or
invalid command -> dropped and counted; no datagram can stop a receiving thread. Status flows
back the same way to a launcher-owned port (`{"type": "status", ...}`); long strings are
truncated so a status always fits one datagram, and send failures are counted
(`status_channel: {sent, failed, last_failure}` in status and `native.json`).

## 4. Telemetry and run directory

The runner sends the dashboard's existing messages (`schema_version 1`, `event: sample` with
the full energy row as `energy`, `evidence`, `warnings`; `reset`; `end_mission`) at ~10 Hz to
`telemetry_port`; `DashboardStore.accept` consumes them unchanged. Each sample adds `native`:
`{run_id, mode, phase, phase_index, phases_total, objective, sim_time_s, position_m, rpy_deg,
velocity_m_s, current_m_s, requested_wrench, manual_status, actuators: {id: {command_N, applied_N,
power_W}}, components: {name: {state, power_W}}, last_error}`, built after the step from the
same tick as the energy row.

Run directory (readable by `holoenergy.dashboard.api.result`): `<runs>/<run_id>.json` (EnergyReport
+ `label`, `mode: holoocean`, `native_mode`, `mission` as a `Mission` mapping with actual phase
durations, `native_plan`, `robot`, `outcome`, `partial`), `<runs>/<run_id>/energy.jsonl`
(instantaneous rows every `row_every_ticks`), `report.json`, `native.json` (binary path and
sha256, package identity, world, agent, ticks/s, mapping, scenario as launched with notes,
mode, outcome, partial, error, wall/sim time, real-time factor, phase log with the current
applied in each phase, state events, `last_command_error`, control/telemetry/status counters,
`report_error` if the report could not be built, other Holodeck PIDs), `job.json`,
`runner.log`. `native.json` is written before the report, so it exists for every outcome,
including a stop during startup and a failure while building the report. Stopped and failed
runs are `partial: true`; a failed run closes its open phase with outcome `failed`.
`mission.phases[*].current_m_s` is the current actually applied in that phase.

## 5. Plans

```json
{"name": "inspection", "environment": {"current_m_s": [0.2, 0, 0]},
 "phases": [
  {"name": "descend", "objective": {"type": "depth", "depth_change_m": 2, "speed_m_s": 0.2},
   "transition": {"type": "arrival", "tolerance_m": 0.3, "speed_tolerance_m_s": 0.1, "timeout_s": 90}},
  {"name": "inspect", "objective": {"type": "hold"}, "transition": {"type": "time", "duration_s": 30},
   "component_states": {"light_1": "ACTIVE"}}]}
```

Objectives: `hold {position?, yaw_deg?}` (default: the previous phase's target), `goto {target,
speed_m_s, yaw_deg?|"keep"|"path"}`, `depth {depth_m | depth_change_m, speed_m_s}`, `transit
{heading_deg, distance_m, speed_m_s, yaw_deg?}`, `return {speed_m_s}` (to the mission start
pose), `drift` (zero wrench), `manual`. References move along a straight line with a
trapezoidal speed profile (0.1 m/s^2) and rate-limited yaw (0.3 rad/s), policy values.
Transitions: `time` (exactly `max(1, round(d/dt))` ticks), `arrival` (reference at target,
vehicle within tolerance and slower than the speed tolerance; `timeout` is recorded), `manual`
(`max_duration_s` is required). Bounds: durations/timeouts <= 4 h, speeds <= 2 m/s, currents
<= 3 m/s (magnitude), coordinates <= 10 km, depths <= 1000 m, <= 100 phases, names <= 64 and
descriptions/notes <= 2000 characters. On every phase entry the current is set to the phase's
`current_m_s`, else the plan's `environment.current_m_s`, else zero: a phase current never
leaks into later phases. A relative depth change is clamped so the target is never above 0 m.

Controller: the campaign's world-frame PID + attitude PD (gains in
`controllers.GAINS`, user policy, not calibrated). It reads ground-truth pose, velocity and
angular rate from HoloOcean's sensors (no navigation filter, no noise). HoloEnergy adds
conditional integration (anti-windup): while the applied body wrench differs from the
requested one (allocation residual, clamp or power derating), the integral may only unwind.
The integral bound is `integral_clip_m_times_s` (units m*s; called `integral_clip_m_s` in the
campaign). Manual piloting: the watchdog runs on wall time, the rate limit on simulated time.

## 5b. Ready scenarios (web application)

`holoenergy/dashboard/presets/*.json` (loaded by `holoenergy.dashboard.api.presets`, served in
`/api/reference` as `scenario_presets`, applied by `POST /api/projects/<id>/preset`): Dam
inspection (Dam), Seabed survey (OpenWater), Pier inspection (PierHarbor), Out-and-back transect
(SimpleUnderwater). Each start pose is the `auv0` pose of the package's own `<World>-Hovering.json`;
waypoints are read from the HoloOcean world documentation maps (`client/docs/packages/Ocean/*`);
each file records its sources and its native verification (`verified`, `verification`): an
instrumented run of `tools/verify_scenarios.py` with HoloOcean's CollisionSensor (contact, every
tick) and RangeFinder rays (clearance = distance minus the vehicle half-extent, 0.262 m), window
hidden, sensors added for the check only. Clearance margins chosen for the waypoints: at least
3 m from terrain and 5 m from structures at the planned points, since the vehicle passes a
0.5 m/s waypoint by about 0.5 m.
Applying one sets the world, start pose and phases, disables DESERT communications and switches
cameras, sonars, lights and modems OFF in the first phase (computing and navigation keep their
states). No sensor is added to the scenario. `tests/test_ui_mission_modes.py` checks every preset
against the package config bounds and scenario files and through `NativeLauncher.validate`.

## 6. Communication hook

`runner.run_job(job, token, hooks=[...])` accepts objects with `on_start(env, job)`,
`on_tick(state, sim_time_s)`, `on_close()`; a DESERT adapter
(`holoenergy.integrations.desert.DesertEnergyAdapter`) is attached in `on_start` with
`env.attach(...)`. No hook is started from a job file and no DESERT container is started.

## 7. How to launch

From Python (the web app calls the same): see section 3. From a shell:

```powershell
uv run python tools/native_smoke.py                  # default inspection mission
uv run python tools/native_smoke.py --all            # all verification checks
$env:HOLOENERGY_NATIVE = "1"; uv run pytest -q tests/test_native_holoocean.py
```

Offline tests (no simulator, run in CI):
`tests/test_native_{scenario,plan,manual,session,control,hardening,runjob}.py` (101 passed
on 2026-11-26). `test_native_runjob.py` runs the real runner (`run_job`) with a rigid-body
test double in place of the HoloOcean process (`backend=`).

## 8. Verification on the native backend (2026-11-26, after the review fixes)

HoloOcean 2.3.0, package `<build-root>/packages/patched-after` (Holodeck.exe sha256
`9575fb02...4120`), SimpleUnderwater, BlueROV2 at `[0, 0, -5]`, control scheme 0, 100 Hz,
robot `bluerov2_heavy_holoocean` (direct mapping), one instance at a time, no sonar, no
camera. Results: `runs/native_dev/verification/*.json`; run directories:
`runs/native_dev/runs/`. `HOLOENERGY_NATIVE=1 pytest tests/test_native_holoocean.py`.

| Check | Result |
| --- | --- |
| 1 Default mission (descend 1 m, transit 2 m, inspect 5 s with camera + 2 lights, return, hold 3 s) | completed, 51.3 s sim; phases arrived/arrived/time/arrived/time; terminal 0.381 Wh (propulsion 0.258); SOC -0.126 %; report readable by `dashboard.api.result`. Telemetry: 806 samples sent, 0 dropped, max 17.4 kB, `DashboardStore` status `ended`, `native` block present |
| 2 Still water, zero wrench, 15 s | propulsion 0.0 Wh, every applied force 0.0 N; displacement `[0, 0, 0]` m, roll/pitch 0: the HoloOcean BlueROV2 is exactly neutral (`Volume = mass / density`); residual 0 within float precision |
| 3 Passive drift, current 0.3 m/s, 25 s | propulsion 0.0 Wh, forces 0.0 N, moved 4.70 m along +x; steady drift speed **0.189 m/s = 0.63 x current** (see section 9) |
| 4 Station keeping in 0.3 m/s current, 60 s (last 20 s analysed) | expected drag k U^2 = 0.5 x 997 x 0.8 x 0.45 x 0.3^2 = **16.15 N**. Heading 0 (current astern): net applied body Fx -16.38 N (+1.4 %), spread 0.64 N, position error 0.031 m, propulsion 67.0 W (1.134 Wh in 60 s). Facing the current (yaw 180): Fx +16.37 N, spread 0.64 N, error 0.030 m, **50.1 W** (0.833 Wh): holding with the current astern uses reverse thrust and costs **34 % more**. Still water: 0.0 Wh, 0 N, 0 m |
| 5 Components | 2 x Lumen ACTIVE: payload 5.75 -> 35.75 W, delta 30.0 W = 2 x 15 W (`bluerobotics_lumen.power_full`) exactly |
| 6 SOC | SOC drop vs integrated current / 18 Ah: relative error 1.1e-12; integrated terminal power = report terminal energy |
| 7 Power limit (goto 6 m at 0.6 m/s, 15 s) | nominal: derating 1.0, peak 27.7 A, 5.63 m. `battery.max_current_A = 1.5`: min derating 0.123, POWER_LIMITED 78 % of ticks, peak 1.50 A, 2.52 m. Applied/commanded force 0.198 (0.157 before the anti-windup): this ratio is a controller-policy number, not a vehicle property |
| 8 Manual over UDP (synthetic commands, viewport on) | statuses waiting_for_input -> active -> input_lost -> active; 76 input-lost ticks, all zero wrench; surge peak 47.1 N; moved +1.59 m x; light_1 ACTIVE accepted, `DIM` rejected; stop -> `stopped_by_user`, `partial: true`; 269 datagrams accepted (manual, state, heartbeats) |

No physical gamepad was tested: check 8 drives the same UDP path with deterministic synthetic
axis commands. The HoveringAUV path is covered offline (compatibility, direct mapping with
`hovering_mares_like`) but was not run natively.

## 9. Physics notes and limits

* **Drift mechanism (HoloOcean limitation).** The BlueROV2 agent enables Unreal linear damping
  1/s on the *absolute* world velocity (`ABlueROV2::EnableDamping`, `SetLinearDamping(1.0)`,
  `<build-root>/src/after/engine/Source/Holodeck/Agents/Private/BlueROV2.cpp`) in addition to the
  quadratic drag on the velocity *relative* to the current
  ([bluerov2_hydrodynamic_external_comparison.md](../bluerov2_hydrodynamic_external_comparison.md) section 3).
  At steady drift `11.5 v = k (U - v)^2` with k = 179.5 N s^2/m^2, giving v = 0.190 m/s for
  U = 0.3 m/s, as measured (0.189). The model is not Galilean-invariant (a vehicle at rest in
  the water is decelerated relative to the ground), so drift speeds are the simulator's, not
  physical. The same damping adds 11.5 v N of resistance to every still-water transit. At
  station keeping (v = 0) the damping is zero, which is why check 4 matches k U^2.
* Real-time factor on this machine was 0.6-0.7 (automatic) and about 0.65 (manual with
  viewport): manual mode is paced to the wall clock but cannot run faster than the simulator.
* Controller gains are the campaign's demonstration policy; with them the vehicle lags a
  0.25 m/s reference by ~0.3-0.4 m and overshoots holds by up to ~0.5 m; the integral settles
  slowly (0.64 N spread of Fx over the last 20 s of a 60 s hold). Arrival therefore also
  requires speed < 0.1 m/s. The integral is held while the reference moves (2026-12-03): it
  had wound up on the drag of 0.5 m/s legs and carried the vehicle 1.4 m past their end; with
  the hold the vehicle passes a 0.5 m/s waypoint by about 0.5 m and comes back, so a phase
  can end with an error close to its 0.5 m tolerance.
* HoloOcean has no public water-density setting; density stays descriptive.
* Multi-agent scenarios, TorpedoAUV, SurfaceVessel and control schemes other than 0 are refused.
* Cameras (RGBCamera, DepthCamera, ViewportCapture, CameraSensor, SemanticSegmentationCamera)
  are removed unless `allow_cameras: true`; sonar is always removed while the GPU is shared;
  `Hz` is removed from the control sensors (they must update every tick).
