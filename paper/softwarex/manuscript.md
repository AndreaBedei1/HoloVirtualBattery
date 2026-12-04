# HoloEnergy: Evidence-traceable mission-energy simulation of underwater robots

<!--
SoftwareX, Original Software Publication. Section order, the Code metadata table (C1-C8) and the
numbered reference style follow the journal's OSP template and Guide for Authors (read on
2026-12-03). This Markdown file is the working source; the submitted file must be the official
Word or LaTeX template filled with this text (paper/softwarex/OPEN_ITEMS.md).
[TODO-...] markers are open values listed in OPEN_ITEMS.md. HTML comments such as <!- C34 -> bind a
statement to docs/paper/CLAIM_EVIDENCE_MATRIX.md; they are not part of the article and are removed
when the text is transferred to the template. Word count: python paper/softwarex/count_words.py.
-->

Andrea Bedei<sup>a,\*</sup>

<sup>a</sup> [TODO-T1: affiliation, full postal address, country]

<sup>\*</sup> Corresponding author. E-mail address: [TODO-T2: corresponding author e-mail]

## Abstract

HoloEnergy is a Python package that computes the electrical energy of a configurable underwater
robot during a mission simulated in the HoloOcean marine robotics simulator; a local web
application builds robots and missions and runs them. Battery and current limits scale the thrust
the simulator applies, and events of the DESERT Underwater network simulator set the modem energy
on the same battery. Each device power is linked to an evidence record whose grade is capped by
its relation to the modelled device, and bounds without a published value stay open. Runs report
energy by category, device, actuator and phase with their provenance; four closed-loop scenarios
form a mission-energy benchmark. A backend check exposed a drag-units defect in HoloOcean 2.3.0. No vehicle-level
validation is claimed.

**Keywords:** Underwater robotics; Mission energy; HoloOcean; DESERT; Evidence provenance; Battery
model; Simulation benchmark

## Required Metadata

### Current code version

**Table 1.** Code metadata (mandatory).

| Nr. | Code metadata description | Please fill in this column |
| --- | --- | --- |
| C1 | Current code version | [TODO-M1: release tag of the submitted code] |
| C2 | Permanent GitHub link to code/repository used for this code version | https://github.com/AndreaBedei1/HoloVirtualBattery |
| C3 | Legal Code License | MIT (third-party data excepted, see NOTICE) |
| C4 | Code versioning system used | git |
| C5 | Software code languages, tools, and services used | Python; JavaScript, HTML and CSS (web application); HoloOcean 2.3.0 (Unreal Engine 5.3); DESERT Underwater 4.0 through holo_desert 1.1.0 and Docker |
| C6 | Compilation requirements, operating environments & dependencies | Python ≥ 3.10, NumPy ≥ 1.24, PyYAML 6. Native runs: the Windows (Win64) HoloOcean 2.3.0 package rebuilt with the drag-units patch of the repository (`patches/`, `tools/build_patched_holoocean.py`); the process containment also supports POSIX. Communication runs: holo_desert 1.1.0 (Python 3.10–3.12) and the DESERT 4.0 engine image. |
| C7 | If available Link to developer documentation/manual | https://github.com/AndreaBedei1/HoloVirtualBattery#readme (with `docs/ui_quickstart.md`, `docs/app/native_missions.md`, `docs/native_runs.md`) |
| C8 | Support email for questions | [TODO-M2: support e-mail] |

## 1. Motivation and significance

Energy bounds the endurance, payload and communication budget of small underwater robots, and
thruster layouts, payload schedules and communication strategies are usually compared in
simulation before field trials. A simulated mission energy integrates powers whose evidence
differs in kind: thruster tables are bollard measurements applied in inflow, sensor powers are
often datasheet maxima, modem receive powers are published as upper limits, and the hydrodynamic
load belongs to the simulator rather than to the vehicle. A single number shows neither which of
these it rests on nor whether a design comparison survives the published ranges of its inputs.

Robot and network simulators represent this energy partially. The HoloOcean journal paper
describes a BlueROV2-based hovering vehicle driven by thruster forces, and no battery or energy
model [1]. Gazebo Sim's linear battery charges an active thruster at a constant power that does
not depend on torque [2], and UUV Simulator attaches devices to a battery as constant consumers
[3]. LOTUSim-Energy couples the state of charge to propulsive effort, without stated equations or
parameters [4]. Danielis et al. model instrumented subsystems of an underwater vehicle as power
state machines, with the rest in a base load and without a propulsion law [5]. The physical-layer
module of DESERT Underwater accumulates transmit and receive energy, with no idle or listening
term [6], and the underwater acoustic network (UAN) framework of ns-3 models the sleep, idle,
receive and transmit states of one modem [7]. In the sources reviewed, energy parameters carry at
most a general source, such as handbook values or a datasheet comment, and none grades its
evidence. <!-- C40; COMPARATOR_MATRIX "Per-parameter provenance" -->

HoloEnergy [8] adds an electrical energy layer to HoloOcean 2.3.0 [1,9] and, through holo_desert
[10], to DESERT Underwater 4.0 [11]. It composes the energy model of a configured robot from
actuators, components on supply rails and a battery, couples it to the simulated motion, and
links each device power to a graded evidence record.

A user describes a robot and a mission, in YAML or Python or in the web application, and runs the
mission in HoloOcean at 100 Hz with the energy model in the loop. The output is a report of energy
by category, device, actuator and phase, with the evidence behind each term and the provenance of
the run. The intended use is comparative and evidence-qualified: comparing layouts, payloads and
communication strategies, and testing energy requirements against the evidence behind them, not
predicting the energy of a physical vehicle.

## 2. Software description

### 2.1. Software architecture

The package `holoenergy` has four layers (Fig. 1).

**Energy core.** A robot profile compiles into one energy model: actuators with positions,
directions and thruster tables; components with named power states, each on a pack-direct or
converter rail; and a battery. At each simulator tick a requested body wrench is allocated over
the actuators within force bounds that depend on the present pack voltage. Actuator power is
interpolated from the manufacturer tables at the terminal voltage of the same tick [12], and the
battery model, an energy bucket (L0) or a resistive equivalent circuit with current limits (L1),
gives current, voltage and losses. When the request exceeds what the pack can deliver, a power
manager scales all actuator demands by one factor, and the scaled forces are the ones sent to the
simulator. Power is held constant over a tick, and by construction each report satisfies

$$E_{\mathrm{bus}} = \sum_{c} E_c, \qquad E_{\mathrm{OCV}} = E_{\mathrm{bus}} + E_{\mathrm{loss}}, \tag{1}$$

where $E_c$ is the energy of category $c$ (propulsion, sensors, compute, communications,
auxiliaries, converter losses), $E_{\mathrm{bus}}$ the terminal energy, $E_{\mathrm{loss}}$ the
battery loss and $E_{\mathrm{OCV}}$ the work against the open-circuit voltage. An independent
check recomputes every energy from the per-tick power traces (Section 4).

**Evidence layer.** A registry holds records of a value, a range or null, with the bound type, the
source location and the measurement conditions. A link from a parameter to a record carries a
relation, and the effective grade is the record grade capped by that relation: exact A,
representative B, proxy C, user-supplied or unsupported D. The cap is applied automatically, and
the grades describe traceability, not measured accuracy. <!-- C4 -->

**Simulator couplings.** `EnergyAwareEnv` wraps a HoloOcean environment in its native thruster
control scheme. HoloOcean 2.3.0 computes drag in SI units but applies it without conversion to
engine units, so the unpatched build applies 0.01 of its declared drag. The repository provides a
one-line patch, a build script and a backend check that infers the applied drag from the simulated
motion; the patched build gives a ratio of observed to expected drag of 1 to six decimal places.
<!-- C1 --> A layout that differs from the simulated vehicle runs as a wrench-equivalent layout on
the simulator's body, with power computed from the virtual forces. Communication enters through
`holoenergy.integrations.desert`, which observes DESERT's physical-layer events without calling
methods that change network state. For modem $j$, with transmission intervals $\mathcal{T}_j$,
half-duplex receptions $\mathcal{R}_j$ and listening time $t^{L}_j$,

$$E_j = P^{TX}_j\,|\mathcal{T}_j| + P^{RX}_j\,|\mathcal{R}_j| + P^{L}_j\, t^{L}_j , \tag{2}$$

and each step charges the increment of $E_j$ to the bus, so modem current lowers the voltage the
thrusters see. Acoustic source levels and optical transmit powers are network parameters and are
not converted to electrical power.

**Execution and interfaces.** `holoenergy.native` runs a mission plan in a runner process with a
fresh simulator instance, a localhost control channel with a per-job token, and containment of the
simulator process. <!-- C42 --> `holoenergy.dashboard` is a local web application, a
standard-library HTTP server with a JavaScript front end, that stores projects as JSON and calls
the same API; it holds no energy model. <!-- C33, C41 --> The command line `holoenergy` lists
profiles and evidence records, validates configurations, replays recorded actuator traces into
energy reports, compares reports and runs the backend check.

![Figure 1](figures/fig1_architecture.png)

**Fig. 1.** Architecture of HoloEnergy. At each 100 Hz tick the requested wrench is allocated,
priced at the present battery voltage and limited by the battery, and the derated forces drive
HoloOcean. Modem energy from DESERT Underwater events is charged to the same battery.

### 2.2. Software functionalities

**Robot and hardware configuration.** An arbitrary number of actuators in any orientation (tested
with up to eight) is mapped to the body wrench by a 6×n configuration matrix, with three
allocators. <!-- C21 --> The packaged hardware library holds 63 items (39 components, 13 modems,
7 actuators, 4 batteries), each power linked to its evidence record; one item without a defensible
power is excluded from the bus. <!-- C32 --> A device is checked against the voltage of its own
rail, and a rail without a known efficiency is charged at 1.0 and reported as unverified, which
makes the energy of its loads a lower bound. <!-- C30 --> User-supplied values are graded by their
source type: a measurement or datasheet needs a citation, and an undocumented value is grade D and
never reported as measured. <!-- C21; robot.py USER_SOURCE_GRADES -->

**Evidence-aware reporting.** Each run reports the energy share per grade, the upper-bound and
proxy shares, unconfigured loads and possible double counting. Propulsion evidence is reported
apart: propulsion power follows the thrust demand, which follows the simulator's hydrodynamics, so
a high share of grade B electrical energy says nothing about the accuracy of that demand.
<!-- C22 --> Published ranges are propagated to energy intervals whose unsupported sides stay open.
Decision functions test an energy requirement (supported pass, supported fail or indeterminate) or
rank two configurations (supported, not supported or no difference), and name the contributions
that block a verdict. <!-- C29; decision.VERDICTS -->

**Missions and native execution.** A plan is a list of phases, each with an objective (hold,
waypoint, depth change, transit, return, drift or manual), a transition (fixed time, arrival
within position and speed tolerances with a timeout, or manual) and component states. A wrench
controller using the simulator's ground-truth state turns the objective into a requested wrench;
its gains are a policy, not a calibration. Its integral may only unwind while the applied wrench
differs from the request, <!-- C42 --> and it is held while the reference moves [TODO-I3: confirm
against the commit of the controller fix]. In manual mode a gamepad or keyboard gives four
normalised axes, scaled to the largest wrench the layout can allocate at the present voltage;
without input for the watchdog time (0.5 s by default) the wrench is zero. This path was tested
with synthetic commands. Stopped and failed runs are saved as partial reports. <!-- C42 -->

**Communications in native missions** [TODO-I1: confirm this paragraph against the commit of the
DESERT integration]. A robot with a modem gains an optional communications section in its mission:
message size, interval, destination, the phases with traffic, MAC protocol and acknowledgements.
During a native run DESERT is stepped once per HoloOcean tick with the vehicle pose HoloOcean
reports, and nothing is fed back to the network. In phases with traffic the modem is charged by
Eq. (2); in the other phases it draws the power of its scheduled state, so it is not charged
twice. HoloEnergy does not start the DESERT engine; without a reachable engine the run is blocked
or fails, and no fixed modem power replaces the network simulation.

**Provenance.** Each run records the commit, a dirty flag with the changed files, the SHA256 of the
resolved configuration and of the simulator binary, and the scenario and plan as launched; a
collection tool adds the SHA256 of the scenario, the plan and the per-tick rows.
<!-- C46 as corrected in OPEN_ITEMS.md section 6 -->

**Web application.** The application organises a project in five stages, Robot, Equipment,
Mission, Simulation and Results (Section 3), and compares runs and project variants. An
energy-only run started through its HTTP interface gives the same terminal energy as the Python
function `run_scenario`, with a relative difference below 10⁻¹². <!-- C33 -->

**Mission-energy benchmark.** The benchmark fixes the vehicle and varies the mission. The BlueROV2
Heavy profile on the simulator's eight-thruster layout, with the placeholder (grade D)
open-circuit curve, sensors and lights off and no current, flies four ready scenarios in four
HoloOcean worlds: an out-and-back transect (SimpleUnderwater), a dam inspection with sweeps at two
depths (Dam), a pier inspection along the piles (PierHarbor) and a three-lane seabed survey
(OpenWater). Start poses are those of HoloOcean's own hovering scenarios. <!-- C41 --> The
waypoints were flown in native runs with HoloOcean's collision sensor and range rays, without
contact, timeout or stall, and Table 3 gives the smallest distance to the terrain or structures
[TODO-I2: confirm against the commit of the corrected scenarios]. Eight acceptance tests,
one run each, check the closed loop against fixed criteria, three of them against quantities known
independently of the loop: the simulator's drag law, a component record and the charge balance;
one criterion was relaxed after a first execution. <!-- C43, C44, C45 --> A scenario run is
accepted when no phase ends on a timeout and no sampled row shows a stall. <!-- C46 -->

### 2.3. Sample code snippets analysis

The application builds a job and passes it to the launcher; the same native run can be started
from Python once the local HoloOcean interpreter and patched binary are configured. Without a
`mission` key, the default inspection mission is flown:

```python
from holoenergy.native import LauncherSettings, NativeLauncher

job = {
    "mode": "automatic",
    "scenario_build": {
        "world": "SimpleUnderwater",
        "agent_type": "BlueROV2",
        "location": [0, 0, -5],
    },
    "robot": {"profile": "package:vehicles/bluerov2_heavy_holoocean.yaml"},
}
launcher = NativeLauncher(LauncherSettings(runs_dir="runs"))
status = launcher.start(job).wait()  # the job is validated before any process starts
print(status["state"], status.get("outcome"), status["report_file"])
```

## 3. Illustrative examples

The example asks how much of the energy of an out-and-back transect goes to acoustic
communication, and how well each term is supported [TODO-E0: run the configuration of
OPEN_ITEMS.md at the submitted version]. The robot is the base BlueROV2 Heavy, with the eight
thrusters of HoloOcean's BlueROV2, the library 4S 18 Ah pack and its packaged components; two of
these, the tether interface and the standby power of the speed controllers, have no known power
and are declared unconfigured. <!-- C12, C23 --> An EvoLogics S2C M 18/34 acoustic modem at its
1000 m transmit setting [13] is added from the library; for this profile the receive and
listening powers are a published upper bound. <!-- C17 --> The mission is the ready out-and-back
transect, with 32-byte messages every 3 s to a fixed node at the start position during the
outbound and return legs, over CSMA-ALOHA without acknowledgements [TODO-I1] [TODO-E1: confirm
these settings] (Fig. 2). The run starts HoloOcean at 100 Hz with DESERT stepped tick by tick
[TODO-I1].

![Figure 2](figures/fig2_mission_stage.png)

**Fig. 2.** Mission stage of the example: ready scenario, phases and communication settings.
[TODO-F2: screenshot at the submitted version]

Table 2 gives the energy by category, and Fig. 3 the power over time and the recorded track
against the planned route [TODO-I4: confirm the route view against its commit]. The
communications row answers the first part of the question. The run's evidence summary answers the
second: [TODO-E9: energy share per grade], with the modem's receive and listening energy marked as
derived from an upper bound and the two unconfigured loads leaving the upper side of the energy
interval open. <!-- C29 --> Applied to the saved report, `assess_energy_requirement` tests
[TODO-E12: requirement] and returns [TODO-E12: verdict and blocking contributions].

![Figure 3](figures/fig3_results.png)

**Fig. 3.** Results of the example run: power over time and recorded track against the planned
route. [TODO-F3: screenshot at the submitted version]

**Table 2.** Energy of the example run by category.

| Category | Energy (Wh) | Share of terminal energy (%) |
| --- | --- | --- |
| Propulsion | [TODO-E3] | [TODO-E3] |
| Auxiliaries | [TODO-E4] | [TODO-E4] |
| Communications (transmit, receive, listening) | [TODO-E5] | [TODO-E5] |
| Sensors and compute | [TODO-E6] | [TODO-E6] |
| Converter losses | [TODO-E7] | [TODO-E7] |
| Terminal energy | [TODO-E8] | 100 |
| Battery loss | [TODO-E11] | – |

Run [TODO-E2: run identifier], simulated time [TODO-E2] s, commit [TODO-E2]; messages sent and
delivered: [TODO-E10].

## 4. Impact

**Evidence-qualified energy decisions.** HoloEnergy makes it possible to ask whether an
energy-based design decision survives the evidence behind its parameters, and which measurement
would settle it. On a 60-minute BlueROV2 Heavy inspection mission, built from 47 replays of a
recorded 77 s native cycle with a cell-derived proxy open-circuit curve, three sonar
configurations pass nominally, with 92.8 to 99.4 Wh against 186.5 Wh available after a 30 %
reserve. None can be certified, because the payload-rail conversion efficiency and the active
power of the Doppler velocity log have no supported upper bound. <!-- C34 --> The indeterminate
verdict names the quantities a measurement would have to fix.

**Communication energy on the vehicle battery.** Modem energy follows simulated network activity
driven by the vehicle's simulated positions, including listening time, and is charged to the same
battery as propulsion. In the cross-layer runs of an earlier evaluation, bus and modem-adapter
energies agreed within 10⁻¹⁵ Wh for the seven strategies with a modem. <!-- C2 --> On a direct
link during a transit in a 0.2 m/s current, with receive and listening at the published upper
bound, the acoustic modem took 1.45 % of the terminal energy, and 1.13 to 13.2 % across the
published transmit settings, interfaces and airtime bases of the same device, so a reported modem
share has to state these settings. <!-- C17 -->

**A checked drag implementation.** The backend check exposed the drag-units defect of HoloOcean
2.3.0, which source reading indicates is still present in 2.4.0; it verifies the simulator's
implementation of its own drag equation, not the vehicle's hydrodynamics. <!-- C1 --> In 36 native
runs of the same evaluation (actuator layouts, currents, payload schedules and battery models),
every energy was recomputed from the 100 Hz traces with a worst relative error of 2.5×10⁻¹³.
<!-- C2 -->

**A fixed mission-energy reference.** The benchmark gives provenance-stamped mission energies with
battery and current limits in the loop [TODO-B5: whether any benchmark run reaches them], so a
change to the vehicle model, the controller or the simulator can be compared run by run (Table 3)
[TODO-B6: repeat-run spread of terminal energy].

**Table 3.** Accepted benchmark runs at the submitted version.

| Scenario (world) | Simulated time (s) | Terminal energy (Wh) | State-of-charge loss (%) | Peak current (A) | Minimum clearance (m) |
| --- | --- | --- | --- | --- | --- |
| Out-and-back transect (SimpleUnderwater) | [TODO-B1] | [TODO-B1] | [TODO-B1] | [TODO-B1] | [TODO-B1] |
| Dam inspection (Dam) | [TODO-B2] | [TODO-B2] | [TODO-B2] | [TODO-B2] | [TODO-B2] |
| Pier inspection (PierHarbor) | [TODO-B3] | [TODO-B3] | [TODO-B3] | [TODO-B3] | [TODO-B3] |
| Seabed survey (OpenWater) | [TODO-B4] | [TODO-B4] | [TODO-B4] | [TODO-B4] | [TODO-B4] |

Commit [TODO-B0]; BlueROV2 Heavy profile, placeholder open-circuit curve, no current. Minimum
clearance: smallest range-ray distance to terrain or structures, minus the vehicle's half size,
in the verification runs of the same waypoints.

**Beyond underwater robots.** The evidence registry, the interval propagation and the decision
functions do not depend on the simulator and work on generic device records, so they could qualify
energy estimates of other battery-powered systems; this use has not been tested.

**Practice and use.** The application lets a user configure a robot, run a native mission and
inspect its energy without writing code, and scripts can start the same runs through the Python
API. [TODO-U1: users, downloads, publications and commercial use, or none to date]

**Limits.** No result has been compared with measured electrical power or energy of a vehicle, so
the model is not validated in the sense of NASA-STD-7009B [14]. <!-- C28, C39 --> Propulsion, 78
to 98 % of the energy of the transits and scheduled payload missions of the earlier evaluation,
follows HoloOcean's hydrodynamics, which are not validated for the vehicle. <!-- C22 --> The
patched simulator build is not distributed; users build it with the patch and script of
Section 2.1.

## 5. Conclusions

HoloEnergy adds an evidence-traceable electrical energy model to HoloOcean missions, with battery
and current limits acting on the simulated thrust and DESERT Underwater activity charging the
modem on the same battery. Its backend check exposed a drag-units defect in HoloOcean 2.3.0, its
accounting was recomputed from per-tick traces with a worst relative error of 2.5×10⁻¹³, and its
decision functions returned an indeterminate verdict for a nominally feasible mission while naming
the unverified quantities. The web application and four benchmark scenarios make such runs
repeatable without code. Comparison with measured vehicle energy remains open.

## CRediT authorship contribution statement

Andrea Bedei: [TODO-A3: CRediT roles].

## Declaration of competing interest

[TODO-A1: competing-interest statement]

## Funding

[TODO-A2: funding statement, or "This research did not receive any specific grant from funding
agencies in the public, commercial, or not-for-profit sectors."]

## Data availability

The code, the evidence registry and the results cited here are in the repository (Table 1, C2).
The earlier evaluation is in `experiments/results/final/`, and the benchmark runs are summarised in
`experiments/results/native_app/` [TODO-D2: commit and run identifiers of the benchmark runs].
Per-tick traces are represented in the repository by their SHA256 [TODO-D3: dataset deposit with
DOI, cited as a [dataset] reference, or a statement explaining why they are not shared].

## Declaration of generative AI and AI-assisted technologies in the manuscript preparation process

[TODO-A5: statement required by the Guide for Authors if AI tools were used]

## Acknowledgements

[TODO-A4: optional]

## References

[1] Potokar E, Lay K, Norman K, Benham D, Ashford S, Peirce R, et al. HoloOcean: a full-featured
marine robotics simulator for perception and autonomy. IEEE J Ocean Eng 2024;49(4):1322-[TODO-R3:
last page]. https://doi.org/10.1109/JOE.2024.3410290.

[2] Gazebo Sim. Battery. Gazebo Sim API reference, version 8,
https://gazebosim.org/api/sim/8/battery.html; n.d. [accessed [TODO-R1: day] November 2026].

[3] UUV Simulator. gazebo::CustomBatteryConsumerROSPlugin, uuv_gazebo_ros_plugins class
documentation, [TODO-R1: class-page URL]; n.d. [accessed [TODO-R1: date]].

[4] Grosset J, Dubromel M, Lechene H, Arzel Q, Buche C. LOTUSim-Energy: a maritime simulator for
human-drone interaction in autonomous offshore operation & maintenance [preprint]. arXiv; 2026.
https://doi.org/10.48550/arXiv.2609.17124.

[5] Danielis P, Parzyjegla H, Mohamed Ali MA, Sill Torres F. Simulation model for energy
consumption and acoustic underwater communication of autonomous underwater vehicles. WMU J Marit
Aff 2022;21:89-107. https://doi.org/10.1007/s13437-021-00253-z.

[6] Toso G, Favaro F. DESERT Underwater, uwphysical.cpp. File version 1.1.0 [source code]. SIGNET
Lab, University of Padova; 2017. https://github.com/signetlabdei/DESERT_Underwater.

[7] ns-3 project. UAN framework: AcousticModemEnergyModel. ns-3 Model Library,
https://www.nsnam.org/docs/models/html/uan.html; n.d. [accessed [TODO-R1: date]].

[8] Bedei A. HoloEnergy. Version [TODO-M1] [software]. GitHub; [TODO-D1: release date and
archive DOI]. https://github.com/AndreaBedei1/HoloVirtualBattery.

[9] BYU FRoSt Lab. HoloOcean. Version 2.3.0 [software]. GitHub; [TODO-R1: release date].
https://github.com/byu-holoocean/HoloOcean.

[10] [TODO-R2: author of holo_desert]. HoloWithDesertCommunications (holo_desert). Version 1.1.0
[software]. GitHub; [TODO-R1: release date].
https://github.com/AndreaBedei1/HoloWithDesertCommunications.

[11] SIGNET Lab, University of Padova. DESERT Underwater. Version 4.0.0 [software]. GitHub;
[TODO-R1: release date]. https://github.com/signetlabdei/DESERT_Underwater.

[12] Blue Robotics. T200 public performance data 10-20 V (September 2019) [dataset],
https://cad.bluerobotics.com/T200-Public-Performance-Data-10-20V-September-2019.xlsx; 2019
[accessed 6 October 2026].

[13] EvoLogics GmbH. Underwater acoustic communication system S2C M series: product information
(December 2017),
https://service.evologics.com/web/content/15973?unique=6c74b2fd25e9815cecbb6a744c3453d5c3cc4fd2;
2017 [accessed 6 November 2026].

[14] NASA. NASA-STD-7009B, Standard for models and simulations. Washington, DC: Office of the NASA
Chief Engineer; 2024.
