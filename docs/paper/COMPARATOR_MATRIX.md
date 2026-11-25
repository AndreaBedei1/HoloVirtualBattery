# Comparator matrix (brief sections 19-21 and 46; revised 2026-11-24)

The comparison covers energy-modelling capability only, and each tool is judged against its own
purpose. Vocabulary: **yes**; **partial**; **not stated** (the source read does not say, which is
not evidence of absence); **not applicable** (outside the tool's scope, for example thrusters in a
network simulator); **no** only when the authors state it. The HoloEnergy column repeats the
repository's own claims, which are tested in this repository.

Sources read: Danielis et al. 2021 in full (`docs/literature/danielis2021.md`); LOTUSim-Energy paper
in full and code partly (`lotusim_energy.md`, `lotusim_code.md`); HoloOcean (ICRA 2022, JOE 2024,
2.0 preview abstract) and the ICAR 2025 survey (`simulator_sources.md`); Gazebo battery
documentation and the UUV Simulator plugin, ns-3 UAN and DESERT `uwphysical`
(`RELATED_WORK_VERIFICATION.md` S1, S2, S6, S7); UWSim and Stonefish: no primary source read.
Details and the measurement and estimation works (De Carolis 2014 and 2018, Edwards 2022, Tun et al.
2026) are in `docs/literature/measured_data_and_positioning_2026_11.md`.

| Capability | HoloEnergy | HoloOcean (ICRA 2022, JOE 2024, 2.0 preview) | Danielis et al. 2021 | LOTUSim-Energy | Gazebo battery plugin + UUV Simulator consumer | UWSim | Stonefish | ns-3 UAN energy model | DESERT |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Propulsion electrical power from thrust or effort | yes (T200 tables, per-tick allocation) | not stated (forces applied at the eight thruster locations; no electrical model described) | partial (thruster power states named; no speed-power law) | yes per the paper (effort-coupled; functional form not stated) | partial (thruster `power_load` constant while active) | not stated | not stated (voltage-input thruster dynamics described; no power draw) | not applicable | not applicable |
| Battery state (SOC, voltage) | yes (L0 bucket, L1 Rint with cutoff and derating) | not stated | partial (integrates power, tracks charge; no capacity or voltage given) | yes (voltage and SOC published; model class not stated) | yes (linear model with OCV coefficients and internal resistance) | not stated | not stated | partial (energy sources exist; only the modem model was verified here) | not stated |
| Sensor and payload loads | yes | not stated | partial (generic 0/42 W example; per-sensor values not given) | not stated | yes (generic constant consumers) | not stated | not stated | not applicable | not applicable |
| Compute load | yes | not stated | not stated (only an unquantified base load) | not stated | partial (generic consumer) | not stated | not stated | not applicable | not applicable |
| Communication energy | yes (DESERT events to TX/RX/LISTEN/SLEEP) | not stated | yes (modem state machine; TX 2.8-80 W by range; RX and listening lumped below 1 W) | not stated | not stated | not stated | not stated | yes (Sleep/Idle/Rx/Tx with WHOI-fitted defaults) | yes (TX/RX counters; no idle or listen term) |
| Power states, mission phases | yes | not stated | yes (state machines, light/heavy/mixed profiles) | partial (multi-leg scenario; energy budgets logged) | partial (on/off consumers) | not stated | not stated | yes (modem states) | partial |
| Energy feedback to dynamics or behaviour | yes (derating, voltage-limited operation) | not stated | no (stated: movement ignores physical laws; depletion ends the run) | not stated | not stated | not stated | not stated | partial (depletion callback stops communication) | not stated |
| Per-parameter provenance or evidence grade | yes (own scheme) | not stated (energy outside the stated scope) | partial ("handbook values", few citations) | not stated | not stated (example values cite a datasheet comment) | not stated | not stated | partial (defaults tied to a WHOI modem; no grades) | not stated |
| Uncertainty on energy | yes (interval propagation, sensitivity) | not stated | not stated | not stated | not stated | not stated | not stated | not stated | not stated |
| Published comparison with measured energy or power | partial (component-level evidence only; no V3 or V4) | not applicable (no energy model stated) | no (stated: experiments are future work) | not stated (energy sim-to-real benchmarking listed as future work) | not stated | not stated | not stated | not stated | not stated |

HoloOcean supplies the vehicles and the thrust interface; the sources reviewed describe no
electrical-energy model, which is different from "has none". HoloEnergy is an energy and evidence
layer attached to it. The evidence grades are HoloEnergy's own parameter-level scheme and are not
claimed equivalent to the credibility assessment of NASA-STD-7009B.

## Same-mission model comparison (`experiments/run_tool_comparison.py`)

Neither competing tool could be executed here, so their published model structures were reproduced
on the final missions. This is a model comparison, not tool execution, and with no measured energy
it is not an accuracy ranking.

Both comparators were calibrated on the calm-water transit, which is their best case, and both
reproduce it exactly.

| Mission | HoloEnergy propulsion (Wh) | State-machine model [D] (Wh) | Gazebo-style constant load [G] (Wh) |
| --- | --- | --- | --- |
| Transit, calm (calibration) | 0.5239 | 0.5239 | 0.5239 |
| Transit, 0.2 m/s | 1.6396 | 0.5239 | 0.5452 |
| Transit, 0.4 m/s | 5.0967 | 0.5239 | 0.5452 |
| Station keeping, calm | 0.0000 | 0.0526 | 0.0000 |
| Station keeping, 0.2 m/s head-on | 0.3459 | 0.0526 | 0.6372 |
| Station keeping, 0.5 m/s head-on | 6.3858 | 0.0526 | 0.6372 |

- **State-machine model.** It cannot represent the effect of a current on propulsion: the hover and
  moving powers are fixed.
- **Gazebo-style constant load.** It is on/off only. It overestimates station keeping in a weak
  current and underestimates it in a strong one.
- **Communication.** The state-machine estimate is 0.0241 Wh and HoloEnergy's 0.0260 Wh, for the
  same direct acoustic link and the same transmit power. The difference comes from the airtime basis
  (13.9 kbit/s vs the DESERT 4.8 kbit/s PHY) and from the "Active" power (1 W vs the 0.8 W receive
  upper bound).
- **Caveat.** HoloEnergy's propulsion values follow HoloOcean's hydrodynamics, which are not
  validated (EXP10 part 1). The comparison shows what each model structure can represent, not which
  one is right.

## Strong baseline on the same traces (`experiments/run_trace_baseline.py`, EXP13)

The constant-power comparisons above discard the dynamics, which is a weak baseline. This one keeps
everything the simulator provides and removes only what HoloEnergy adds: the same HoloOcean 100 Hz
trace (applied thrust per actuator), the same T200 force-power table, simple integration at the
nominal 14.8 V, and the constant avionics load. No battery voltage coupling, derating, converter and
battery losses, component schedules, evidence or decisions. It separates the benefit of HoloOcean's
dynamics (shared) from what HoloEnergy introduces. It is a structure comparison, not an accuracy
ranking: no measured energy exists.

| Run | Mean bus V | HoloEnergy propulsion (Wh) | Baseline propulsion (Wh) | Baseline / HoloEnergy | HoloEnergy terminal (Wh) | Baseline total (Wh) |
| --- | --- | --- | --- | --- | --- | --- |
| EXP3-L8-HV-headon0.2 | 16.78 | 0.3459 | 0.3163 | 0.914 | 0.4897 | 0.4601 |
| EXP3-L8-HV-headon0.5 | 16.52 | 6.3858 | 6.1081 | 0.957 | 6.5295 | 6.2518 |
| EXP3-L8-HV-headon0.8 | 16.17 | 14.6871 | 14.0940 | 0.960 | 14.8309 | 14.2378 |
| EXP3-L8-HV-sway0.5 | 16.47 | 7.6374 | 7.3685 | 0.965 | 7.7812 | 7.5122 |
| EXP3-L8-HV-oblique0.5 | 16.56 | 5.5198 | 5.2369 | 0.949 | 5.6636 | 5.3807 |
| EXP3-L8-HV-heave | 16.79 | 0.0436 | 0.0430 | 0.986 | 0.0756 | 0.0750 |
| EXP5-transit-c0 | 16.77 | 0.5239 | 0.5035 | 0.961 | 0.6469 | 0.6265 |
| EXP5-transit-c0.4 | 16.54 | 5.0967 | 4.8938 | 0.960 | 5.2196 | 5.0167 |
| EXP5-station-c0 | 16.79 | 0.0000 | 0.0000 | n/a | 0.1438 | 0.1437 |
| EXP6-S0-propulsion-only | 16.71 | 1.6400 | 1.5710 | 0.958 | 1.6400 | 1.5710 |
| EXP6-S5-inspection-scheduled | 16.69 | 1.6386 | 1.5710 | 0.959 | 2.1164 | 1.6940 |

- The propulsion values agree within 1.4 to 8.6 % (baseline lower in every run). The difference is
  the bus voltage, about 16.5 V against the 14.8 V of the baseline, and that bus voltage follows the
  grade D placeholder OCV curve. Integrating the same thrust at the recorded per-tick bus voltage gives a ratio of 1.000000 in every run with propulsion, so the whole difference is the voltage; its spread across runs (0.914-0.986) comes from the thrust-dependent voltage sensitivity of the T200 table. It is therefore not evidence that coupling improves accuracy.
- Most of the propulsion energy is in the shared part: the dynamics of HoloOcean. A trace-integration
  user obtains the same order of magnitude without HoloEnergy.
- What the baseline cannot represent: the scheduled payload (EXP6 S5: 1.694 against 2.116 Wh, the
  difference being the scheduled sonar, camera and lights), battery losses, power-limit derating, the
  evidence range of the result, and every verdict of EXP11 and EXP12.

## Sources

- [D] P. Danielis, H. Parzyjegla, M. A. Mohamed Ali, F. Sill Torres. Simulation model for energy
  consumption and acoustic underwater communication of autonomous underwater vehicles. WMU J.
  Maritime Affairs (2021), doi:10.1007/s13437-021-00253-z.
- [L] J. Grosset et al. LOTUSim-Energy. arXiv:2609.17124 (2026); code
  github.com/IRL-Crossing-CNRS/LOTUSim-Energy (EPL-2.0).
- [S1] Gazebo Sim API v8: Battery. [S2] UUV Simulator `CustomBatteryConsumerROSPlugin` (class page;
  authors not verified).
- [S6] DESERT Underwater `uwphysical.cpp` (G. Toso, F. Favaro). [S7] ns-3 UAN framework,
  AcousticModemEnergyModel.
