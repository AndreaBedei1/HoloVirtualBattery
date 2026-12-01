# Final experiment set (EXP1–EXP10, with EXP11–EXP15 added afterwards)

This file fixes the design before the final runs, so later edits show up in git history. Every
paper-critical run starts from a clean committed tree. Each result records the commit, the backend
hashes and a SHA256 of every resolved configuration and every trace. The review identifiers (B-01,
F-03, ...) refer to `docs/reviews/`.

Scope of every native result: HoloOcean 2.3.0 with the drag-units patch (`<build-root>\packages\patched-after`,
see `docs/holoocean_patched_build.md`), 100 Hz, BlueROV2 body with `Perfect` mass properties, isotropic
quadratic drag $\tfrac12\rho C_D A|v_r|v_r$ at the centre of mass plus Unreal linear damping
$v \leftarrow v(1-c\,\Delta t)$ on the world velocity. These hydrodynamics are simulator properties and
are not a validated BlueROV2 model (EXP9, EXP10 part 1 and part 4).

| ID | Question | Script | Runs | Output |
| --- | --- | --- | --- | --- |
| EXP1 | Does the backend implement its declared SI drag and integrate the client step? | `tools/check_holoocean_backend.py` (patched build, plus the unpatched control build) | 2 | `experiments/results/final/backend/` |
| EXP2 | Are component values reproduced exactly from their records (T200 tables, sensors, modems)? | `tests/` (input traceability, not validation) and `tools/build_parameter_audit.py` | – | `data/evidence/final_parameter_audit.*` |
| EXP3 | How do actuator count and layout (4/6/8) affect feasibility and propulsion energy? | `experiments/run_final_experiments.py` | 18 | `logs/final/results/EXP3` |
| EXP4 | How does horizontal thruster angle (30°/45°/60°) affect head-on and sway cost? | same | 4 | `.../EXP4` |
| EXP5 | Station keeping and transit energy versus current (0, 0.2, 0.4 m/s) | same | 4 | `.../EXP5` |
| EXP6 | Payload suites, continuous versus mission-phase scheduling | same | 5 | `.../EXP6` |
| EXP7 | Communication energy: acoustic and optical links, ACK, multihop, flooding, relays | `experiments/run_comm_matrix.py --seeds 1..20`, `experiments/run_crosslayer.py` | 9 configurations (A, A2, B, B2, C, C4S, C4F, E, F) × 20 seeds; 8 cross-layer strategies | `experiments/results/final/comm_matrix.json`, `crosslayer.json` |
| EXP8 | Battery fidelity L0 versus L1; voltage-limited operation at low SOC | `experiments/run_final_experiments.py` | 2 | `.../EXP8` |
| EXP9 | How far is HoloOcean surge resistance from published BlueROV2 measurements? | `experiments/run_offline_campaign.py` (E4) | offline | `experiments/results/offline/` |
| EXP10 | Sensitivity: drag model, acoustic modem settings and interface, allocator, drag anisotropy | `experiments/run_sensitivity.py` | offline (part 2 uses the EXP7 cross-layer durations) | `experiments/results/final/sensitivity.json` |

## Native design (EXP3–EXP6, EXP8)

- **Current convention.** Currents are head-on (`HEAD_ON = -1`, the water meets the bow) or oblique at
  45° from the bow quarter. Horizontal thrusters then work on the forward T200 branch. A stern
  current would put them on the reverse branch, which needs 1.38–1.42× the power for the same force
  (review B-01).
- **Station keeping.** 90 s per run. The last 30 s are the steady-state window and are reported apart
  from the transient (review F-03).
- **Transit.** Outbound leg, stop, hold, yaw and return, with a 10 s hold at the start point, so that
  every transit ends at rest at the same place (review B-08). The tracking error at the end is
  reported. A run counts as "request met" only without allocation residual, native saturation or
  derating.
- **Layouts.** L8-HV (simulator-exact, direct mapping), L6-STD, L4-H45, L4-2H2V, L8-VEC30 and the
  angle variants L8-HV-a30 and L8-HV-a60. All except L8-HV are wrench-equivalent virtual layouts on
  the native body and are limited to the wrench that body can apply (review E-06). Geometry grades:
  L8-HV A, L6-STD C, L4-H45 C, the others D (benchmark designs).
- **Controller.** The same wrench PID for every run. It uses simulator ground truth for state
  (review D-08: navigation sensors are not in the loop; their power is charged only when the suite
  includes them).
- **Payload schedules (EXP6).** `inspection-at-site` and `ai-at-site` switch the payload on only in
  the `stop`, `hold_turn` and `yaw` phases. OFF means the rail is gated (0 W). This is a scenario
  choice, not evidence.
- **Battery.** L1 Rint with the cell-derived resistance (proxy, grade C). L0 is the energy bucket at
  nominal voltage. Low SOC starts at 0.03.

## Communication design (EXP7)

- DESERT runs only in the project's own container on port 5571 (`manage_engine=False`). The same 20
  seeds are used for every configuration. Delivery is pooled over seeds with a Wilson 95 % interval;
  energy is given as mean, minimum and maximum over seeds.
- Optical links run at 5 m, inside the LUMA 250LP rated 7 m range, at 250 kbit/s (review D-03).
- The acoustic PHY is the DESERT 4.8 kbit/s model, not the S2C M 18/34 PHY (13.9 kbit/s). EXP10
  part 2 reports the share at the device bitrate and at every published TX setting (review D-01).

## Experiments added after the final runs (EXP11–EXP14)

These were defined after EXP1–EXP10 had run, in response to the round-2 and round-3 reviews, and
their design was not fixed beforehand. EXP11–EXP13 run offline on the committed summaries and the
100 Hz traces of the final native runs; EXP14 is a new native run. Each output records its commit,
dirty flag and the SHA256 of its inputs.

| ID | Question | Command | Inputs | Output |
| --- | --- | --- | --- | --- |
| EXP11 | Does parameter-level evidence change a decision on a 77 s mission (sonar choice, link technology, thruster layout)? | `uv run python experiments/run_decision_case.py` | EXP6 100 Hz trace, EXP7 cross-layer durations, EXP10 part 4 | `experiments/results/final/decision_case.json` |
| EXP12 | Same question on a 60-minute inspection (47 repeats of the EXP6 cycle at 10 Hz on the averaged wrench), with the battery OCV choice and the dynamics bracket | `uv run python experiments/run_decision_case2.py` | EXP6 100 Hz trace | `experiments/results/final/decision_case2.json` |
| EXP13 | What does HoloEnergy add over integrating the same HoloOcean thrust trace with the same T200 curve at 14.8 V? Includes a control at the recorded per-tick bus voltage | `uv run python experiments/run_trace_baseline.py` | 100 Hz traces of 11 native runs | `experiments/results/final/trace_baseline.json` |
| EXP14 | Does the generic coupling run on a second dynamic class (HoloOcean TorpedoAUV, REMUS-derived proxy profile)? | `uv run python examples/native_torpedo_cruise.py --holoocean-binary <patched Holodeck.exe>` | `configs/torpedo_holoocean.json` | `experiments/results/final/native/EXP14/torpedo_cruise.json` |

EXP11–EXP13 need the 100 Hz traces in `logs/final/full`. They are not committed; extract them from
the trace archive (`unzip -j holoenergy_final_traces.zip 'traces/*' -d logs/final/full`) or
regenerate them with the native commands below. The same-mission constant-power comparison
(`experiments/run_tool_comparison.py`, `tool_comparison.json`) is the weak baseline that EXP13
replaces.

### EXP15: mission-energy benchmark (added 2026-12-01, revised the same day)

Defined after its first runs, from runs made while the application and `holoenergy.native` were
developed; the design was not fixed beforehand. Question: do fixed closed-loop scenarios give
repeatable mission energies, and do power limits reach the dynamics? Protocol (manuscript Section
6.5): fixed vehicle (BlueROV2 Heavy profile, direct mapping, placeholder OCV curve, sensors and
lights OFF, no current; same resolved-configuration SHA256 in every run), four ready scenarios
(`holoenergy/dashboard/presets/`: out-and-back in SimpleUnderwater, dam inspection in Dam, pier
inspection in PierHarbor, seabed survey in OpenWater), 100 Hz on the drag-checked binary. Acceptance
tests: eight checks (`tools/native_smoke.py`, criteria in `tests/test_native_holoocean.py`,
SimpleUnderwater). Run criteria (fixed after the development runs): no phase ends on a timeout,
report closure below 1e-9 Wh, no stall (speed below 0.01 m/s with propulsion above 100 W in the
sampled rows). Reported results: a rerun from clean commits with the criteria unchanged, the
acceptance tests and the four scenarios at 72a8c28 and the default inspection mission twice at
50041b2 (2026-12-01; `HOLOENERGY_NATIVE=1 uv run pytest tests/test_native_holoocean.py`, then
`uv run python tools/run_benchmark.py` and `--preset default-inspection default-inspection`).
Development inputs kept beside them: the first execution of the acceptance tests (2026-11-26,
2f702c8, `holoenergy/native/` untracked) and 16 starts from the application (2026-11-26 to
2026-12-01, commits 5b98bfc, eb926d3, 0c42e12, 14ca7fe, all with uncommitted changes), which the
clean rerun reproduced exactly (claims C43, C46, C47, C48).
The seabed-survey lanes were shortened from x = 55 m to x = 50 m after two runs met the seabed or
an object at x = 54-55 m; those runs are used only for repeatability (C47) and as the reason for
the revision. Six starts with the HoloOcean window shown failed under HoloOcean's fixed 100 s
world-load wait (a launcher property, not a result).
Summary: `uv run python tools/summarise_native_runs.py collect runs/benchmark/runs --checks
runs/native_dev` (copies reports and provenance from the git-ignored `runs/` folder), then
`uv run python tools/summarise_native_runs.py build` (repository only) ->
`experiments/results/native_app/native_app_runs.{json,md}`. Claims C41-C48. Each clean run has at least
one twin with equal energies (C47), all on one machine; the per-tick rows are not committed (SHA256
only).

## What these experiments do not show

- No result is a validation against a physical vehicle: no measured BlueROV2 mission energy was
  available (review G-01).
- The comparison with simple baselines (speed-cubic and constant power) is model versus model.
- Equal energy of layouts that share the four vectored horizontals is a property of the decoupled,
  neutrally buoyant simulated body (review B-03).

## Reproducing the final runs (review J-04 to J-07)

What a third party needs, and what is not yet public:

1. **HoloOcean.** HoloOcean 2.3.0, rebuilt with the drag-units patch (`patches/`, procedure in
   `docs/holoocean_patched_build.md`, `tools/build_patched_holoocean.py --engine-kind launcher`, Unreal
   Engine 5.3.2). The built package is local and not distributed. Its SHA256 is recorded in every
   summary (`provenance.backend`). Before any run, `tools/check_holoocean_backend.py` must report PASS
   at 100 Hz (EXP1).
2. **Interpreter.** Python 3.10 with HoloOcean 2.3.0, `holo_desert` 1.1.0 (HoloWithDesertCommunications
   at 635b99a) and numpy 1.26.4. See `experiments/results/final/environment.json` and
   `environment_freeze.txt`. Figures use matplotlib 3.9.4: other versions change the bytes, not the
   data.
3. **DESERT.** The `holo-desert-engine:4.0.0-v2` image (id in `environment.json`), built from
   HoloWithDesertCommunications. Run it as a separate container on a non-default port, and use
   `NetworkSession(manage_engine=False)`.
4. **Commands**, from a clean checkout of the recorded commit:
   - `run_final_experiments.py --binary <patched Holodeck.exe> --source-dir <patched sources>`. Use
     `--runs <labels>` to split the run list over at most two processes.
   - `run_comm_matrix.py --port <port> --seeds 1 ... 20 --output experiments/results/final/comm_matrix.json`.
   - `run_crosslayer.py --binary <patched> --port <port> --output experiments/results/final/crosslayer.json`.
   - `verify_final_energy.py` (needs the 100 Hz traces in `logs/final/full`).
   - `analyze_final_experiments.py`.
   - `run_sensitivity.py`.
   - `make_final_figures.py --output-dir <dir>`.
   Default seeds and ports are in each script's `--help`.
5. **Not public yet.** The 100 Hz traces (74 MB) are git-ignored, so the energy verification can be
   repeated only by rerunning or from an archive. Publishing them, for example as a release asset,
   needs the author's decision.
