# Evidence-traceable mission-energy modelling of configurable marine robots: parameter-level provenance, simulator coupling and verification

*Draft for Simulation Modelling Practice and Theory, not submitted. Bracketed identifiers [C1] to
[C48] refer to the claims of `docs/paper/CLAIM_EVIDENCE_MATRIX.md`. Every number and every
empirical statement is bound to one of them and holds only under the conditions stated there. The
results are in `experiments/results/final/` and, for the application runs (EXP15),
`experiments/results/native_app/`.*

## Abstract

Simulated mission energy for marine robots combines thruster maps, component powers, battery
parameters and hydrodynamic loads whose evidence ranges from exact manufacturer data to
placeholders, and a reported estimate rarely shows which it rests on. We present an
evidence-aware mission-energy modelling framework for configurable marine robots. It composes the
energy model from actuators, components on named supply rails and a battery, links each parameter to
an evidence record whose grade is capped by its relation to the modelled device, and reports
dynamics evidence separately. Published ranges are propagated to intervals
whose unsupported sides stay open, and decision rules return supported, unsupported or indeterminate
verdicts. The implementation, HoloEnergy, couples HoloOcean dynamics and DESERT network activity
on one electrical bus. The accounting closes with a worst relative error of
2.5e-13 over 36 runs [C2], and a backend check separates a drag-patched HoloOcean 2.3.0 build from
the unpatched one, which applies 0.01 of the declared drag [C1]. On a simulated 60-minute BlueROV2
Heavy inspection mission, three sonar configurations pass nominally (92.8 to 99.4 Wh against
186.5 Wh available), but no feasibility verdict can be certified, because the payload-rail
conversion is unverified [C34]. With propulsion scaled by the published bracket of 0.11 to 1.50,
every configuration fits the budget [C35]. A baseline integrating the same HoloOcean thrust
traces gives 0.914 to 0.986 of the propulsion energy, a difference set by a placeholder battery
curve, and cannot represent scheduled payload, losses or verdicts [C36]. A local web application
runs phase-based missions natively in HoloOcean, where power limits derate the applied thrust;
nine runs on four simulator worlds demonstrate the integration, not accuracy [C41, C44, C46].
Evidence is reported on five levels; vehicle-level and hold-out validation are absent [C28, C39].

**Keywords:** mission energy; marine robots; evidence provenance; simulation verification;
uncertainty characterization; underwater communication; HoloOcean

## 1 Introduction

Energy limits the endurance, payload and communication budget of small marine robots. Thruster
layouts, payload schedules and communication strategies are compared in simulation before field
trials, usually through a mission energy. That number integrates modelled powers whose evidence
differs in kind. Thruster tables are measured under bollard conditions and applied in inflow; sensor
powers are datasheet maxima; modem receive powers are stated as "less than" a value; battery curves
lack a measured source; and hydrodynamic coefficients belong to the simulator rather than to the
vehicle.

A single estimate does not show how much of the energy rests on proxies, maxima or placeholders,
whether a comparison survives the published ranges of its inputs, or whether a requirement such as
a number of inspection legs per charge is met, violated or undecidable.
Credibility assessments rate a model or study as a whole (Blattnig et al., 2008). In the sources
we reviewed, per-parameter provenance for the energy models of marine robot simulators is not
stated (Section 2) [C40].

We present an evidence-aware mission-energy modelling framework for configurable marine robots. It
composes the energy model of a robot from hardware models, couples it to a dynamic simulator, links
each parameter to evidence, keeps electrical and dynamics evidence apart, propagates published bounds
without filling unsupported sides and states which decisions the evidence supports. It is neither a
validated vehicle model nor a battery add-on for one simulator. The implementation, HoloEnergy, uses
HoloOcean (Potokar et al., 2022; Potokar et al., 2024) as the dynamics backend and DESERT Underwater
(Toso and Favaro, 2017) as the network simulator, with a simulated BlueROV2 Heavy as the reference
case.

The study addresses six research questions:
- **RQ1.** Can the mission energy of configurable marine robots be accounted for in a numerically
  verified way?
- **RQ2.** How do vehicle actuation and environmental loads affect simulator-derived energy?
- **RQ3.** How do sensing, computing and communications contribute to mission energy?
- **RQ4.** Can parameter-level evidence provenance change or qualify an engineering decision?
- **RQ5.** How does HoloEnergy differ structurally from existing marine-energy modelling
  approaches?
- **RQ6.** Which conclusions remain robust under alternative defensible physical and electrical
  evidence?

Real-world predictive accuracy is not claimed: no measured mission energy of the reference vehicle was available, and no suitable
public dataset was found [C28, C39].

The contributions are:
1. composition of a configurable robot's energy model from actuators, components on named supply
   rails, batteries and user-supplied hardware, with a library of 44 items (Sections 3, 4) [C21, C30,
   C32];
2. parameter-level evidence records with grades capped by relation (Section 5) [C3, C4];
3. separate reporting of electrical-model and dynamics evidence (Section 5.4) [C22];
4. mission-level accounting with closure identities (Sections 3, 9.1) [C2];
5. two-way coupling with a dynamic simulator through voltage-dependent thrust bounds, power limiting
   and wrench-equivalent virtual layouts, run on two HoloOcean vehicle classes (Sections 4, 6, 9.7)
   [C16, C37];
6. network physical-layer events as modem power states on the vehicle bus (Section 6) [C17, C18];
7. propagation of published ranges and upper bounds with open sides (Sections 5, 12) [C29];
8. evidence-aware decision rules for requirements and rankings, including the battery-voltage
   evidence behind actuator power, applied to a 77 s and a 60-minute mission (Section 10) [C23, C34,
   C38];
9. evidence reporting on five separate verification and validation (V&V) levels, with a check of the
   simulator backend (Section 7) [C1, C28];
10. native execution of phase-based missions and manual piloting in HoloOcean with the coupled
    energy model in the loop, started from a local web application that holds no energy model
    (Sections 4.6, 6.5, 9.8) [C33, C41, C42]. It is verified at the software level only, and its
    usability has not been studied.

## 2 Related Work

### 2.1 Energy models in robot and network simulators

HoloOcean supplies the vehicles and the thrust interface used here. Its papers describe a hovering
vehicle built on the BlueROV2 platform and controlled by forces applied at the eight thruster
locations; a battery, thruster-electrical or energy model is not stated in them (Potokar et al.,
2022; Potokar et al., 2024), nor in the abstract of the HoloOcean 2.0 preview (Romrell et al., 2025).
A keyword search of a 2025 survey of underwater simulators (e Silva Gomes and Drews-Jr, 2025) found
no coverage of energy or battery modelling; this is our reading, not a statement of the survey.
HoloEnergy is therefore an energy and evidence layer attached to HoloOcean, not a competitor [C40].

Gazebo Sim provides a linear battery model with internal resistance. A thruster load is a constant
power while active, and the documentation notes that consumption does not depend on torque (Gazebo
Sim, n.d.). UUV Simulator attaches devices to a battery as constant on/off consumers (UUV Simulator,
n.d.; class documentation, authors not verified). For UWSim and Stonefish no primary source was read,
so they are not characterised here [C40]. LOTUSim-Energy is a multi-domain maritime simulator
whose battery plugin couples the state of charge to propulsive effort and publishes voltage and state
of charge (Grosset et al., 2026); the paper, read in full, gives no equations, parameters or sources
for it, and other loads and any feedback to the dynamics are not stated.

Danielis et al. (2021), read in full, build an OMNeT++/INET model in which each subsystem has a power
state machine and a battery module integrates the subsystem powers. The modem state machine selects a
transmit power by range and lumps standby, listening and reception into one active state. No
propulsion law is given, movement does not follow physical laws, and parameter values are handbook
values without per-parameter citation.

DESERT Underwater accumulates transmit and receive energy in its physical layer from configured
powers, with no idle or listening term in that file (Toso and Favaro, 2017). The ns-3 UAN framework
models an acoustic modem with sleep, idle, receive and transmit states whose defaults correspond to
one modem (ns-3 project, n.d.). Counting communication energy is therefore not new; this work adds
listening and idle states from device documents, evidence grading of every modem power, and coupling
of the modem load to the battery and the thrusters through the shared bus.

### 2.2 Energy in control studies and T200-based reconstruction

Bore et al. (2025) include power consumption in the reward of a reinforcement-learning position
controller, and Syntakas and Vlachos (2026) shape a predictive-control cost to exploit currents on a
simulated BlueROV2; both were read at abstract level only. Tun et al. (2026), read in full, compare
BlueROV2 Heavy controllers by an energy computed from commanded thrust through a polynomial fitted to
static T200 data at one voltage, in simulation and in pool experiments. No electrical quantity is
measured, so their energy shares the static thrust-to-power assumption of any T200-table model and is
not an independent electrical reference. Lam et al. (2023), read in full, report tow-tank T200 data
at advance speed for one usable command level and one supply voltage; we use them for a sensitivity
case (Section 12.3), not as a power model.

### 2.3 Energy measurement and runtime estimation on real vehicles

De Carolis et al. (2014) describe bus-current coulomb counting and a linear energy model, with
results from UWSim simulation; De Carolis et al. (2018) estimate energy per distance against heading
at runtime on two AUVs, with field data shown as plots only; Edwards (2022) logs pack voltage and
current on a 690 AUV and combines coulomb counting with an OCV correction. These works estimate
energy at runtime on real vehicles; per-component loads and parameter-level provenance are not
stated in them. HoloEnergy is a design-time component model and, unlike Edwards (2022), has no
vehicle-level measured data [C39].

### 2.4 Credibility, provenance and reference data

Blattnig et al. (2008) compare the rigour required of a model or simulation with the rigour achieved,
at the level of a model or study rather than of individual parameters during a run. NASA-STD-7009B
assesses credibility factor by factor (NASA, 2024). HoloEnergy's grades are its own parameter-level
scheme and are not claimed equivalent to either [C4]. For BlueROV2 hydrodynamics, Gabl et al. (2021)
measured loads on a restrained vehicle under waves and current, and von Benzon et al. (2022)
identified damping for a benchmark simulator; Section 12 uses both as alternative evidence.
Measured data are discussed in Section 7.3 [C39].

Table 4 (Section 11) summarises the capabilities stated in the sources reviewed. Per-parameter
evidence grades and interval propagation with open sides are not stated in any of the simulator
sources we reviewed, which is a statement about the sources read, not evidence that no such tool
exists [C40]; the two abstract-level sources of Section 2.2 are not covered by it.

## 3 Modelling Methodology

### 3.1 Intended use and division of responsibility

The intended use is comparative, evidence-qualified analysis of a configured robot's mission energy
in simulation: comparing layouts, payloads and communication strategies, and checking energy
requirements against the evidence. A run produces a per-tick power trace by category, device and
state, mission energy by phase, an evidence summary, intervals, warnings and, on request, decision
verdicts. We claim correct implementation and traceability of these outputs, not prediction of a
physical vehicle's energy.

The dynamics backend owns body motion and the hydrodynamic load; the network simulator owns protocol
behaviour; the energy layer owns wrench allocation, the electrical models, the battery, power limiting
and the evidence. Each boundary is also an evidence boundary: what the backend owns is reported as
dynamics evidence (Section 5.4), not graded as an electrical parameter.

### 3.2 Time discretisation and accounting

All quantities are evaluated once per simulator tick of fixed length $\Delta t$ (100 Hz in the native
runs [C1]), with power held constant over a tick. For every category $c$ (propulsion, sensors,
compute, communications, auxiliaries, converter losses, battery losses), device and state,

$$E_c = \sum_k P_{c,k}\,\Delta t, \qquad E^{\mathrm{Wh}}_c = E_c / 3600. \tag{1}$$

The bus (terminal) energy and the work against the open-circuit voltage (OCV) are

$$E_{\mathrm{bus}} = \sum_{c \neq \mathrm{battery\ losses}} E_c, \qquad E_{\mathrm{OCV}} = E_{\mathrm{bus}} + E_{\mathrm{loss}}. \tag{2}$$

The mission plan marks phases (outbound, stop, yaw, return, hold), and every energy is also summed by
phase. Equations (1) and (2) are the closure identities checked in Section 7. "Mission energy" means
$E_{\mathrm{bus}}$ unless propulsion energy is stated.

### 3.3 Bus, rails and converters

Power conversion is modelled per named rail [C30]. Each rail is either pack-direct or a converter
with an output voltage and an efficiency, and each component is assigned to one rail. With actuator
powers $P_i$ on the propulsion rail of efficiency $\eta_p$, and load $P_r$ on rail $r$ of
efficiency $\eta_r$,

$$P_{\mathrm{bus}} = \frac{\sum_i P_i}{\eta_p} + \sum_r \frac{P_r}{\eta_r},\qquad P_{\mathrm{conv}} = \sum_i P_i\Big(\frac{1}{\eta_p} - 1\Big) + \sum_r P_r\Big(\frac{1}{\eta_r} - 1\Big). \tag{3}$$

In the tests, a 5 V rail at efficiency 0.9 carrying 3 W and a 12 V rail at 0.8 carrying 6 W give a
converter loss equal to Eq. (3) to 1e-9 relative [C30]. Efficiencies are load-independent, without
converter dynamics, and count as evidence only when a record of the same value is linked [C30]. A
rail without an efficiency is charged at 1.0 and reported as unverified, so the energy of its loads
is a lower bound; the interval and decision rules treat the missing loss as an open upper side
(Section 5.5) [C30]. A device is checked against the voltage of its own rail, not the pack bus [C30],
and a mismatch gives a structured warning and an open upper side. For the reference vehicle the
propulsion rail has no converter: the T200 tables give electrical power at the input of the speed
controller (ESC), which is the battery side.

### 3.4 Power limiting

When the request exceeds what the pack can deliver, the power manager scales all actuator demands by
one factor $s \in [0,1]$, the largest with $P_{\mathrm{bus}}(s f, V_{\min}) \le I_{\max} V_{\min}$,
where $V_{\min} = U - I_{\max} R$. The operating current then solves

$$P_{\mathrm{bus}}\big(s f,\ U - I R\big) = I\,(U - I R) \tag{4}$$

on the high-voltage branch; both steps use bisection. The derated forces are sent to the dynamics
backend, so the electrical state changes the motion (Section 6.3). Loads that cannot be served are
reduced by a service factor, an accounting approximation rather than a brownout model.

## 4 Configurable Robot and Component Model

### 4.1 Robot profile

A robot is described by a profile: actuators with positions, directions and thruster models;
components with power states; a battery; rail converters; and the user's evidence sources and
records. Components and thrusters can be selected by name from a packaged library, each with its own
evidence. The profile compiles to the same configuration as a hand-written file and passes the same
loader and constructors, so there is no second model path. The tests and a worked example cover 5 and
7 actuators in arbitrary layouts, user thrusters with their own tables, a custom pack, library
components and user evidence of four kinds (measurement, datasheet, dataset, assumption), which
reaches grades, battery losses, intervals and the report without core changes; the dynamics remain
those of the simulator backend [C21]. These tests predate the named rails of Section 3.3, which have
their own tests [C30].

### 4.2 Actuator geometry and allocation

For $n$ actuators with body-frame positions $r_i$ and unit thrust directions $d_i$, the configuration
matrix maps actuator forces $f$ to the body wrench $\tau = [F_x,F_y,F_z,M_x,M_y,M_z]^\top$:

$$\tau = B f,\qquad B = \begin{bmatrix} d_1 & \cdots & d_n \\ r_1\times d_1 & \cdots & r_n\times d_n\end{bmatrix}\in\mathbb{R}^{6\times n}. \tag{5}$$

For a requested wrench $\tau^\ast$ the allocation solves

$$f = \arg\min_{f_{\min}(V)\le f\le f_{\max}(V)} \lVert W (B f - \tau^\ast)\rVert_2 \tag{6}$$

by a weighted pseudo-inverse with saturation and redistribution. The bounds are each actuator's
maximum forward and reverse force at the present pack voltage, so a falling voltage reduces the
available wrench. The residual $\varepsilon_a = \lVert B f - \tau^\ast\rVert$ and the saturation state
are reported per tick, and $\operatorname{rank}(B)$ gives the controllable degrees of freedom. A plain
pseudo-inverse and a power-weighted iterative allocator are also implemented.

### 4.3 Thruster electrical power

The electrical power of actuator $i$ is

$$P_i = g\!\left(|f_i|,\ V,\ \mathrm{sign}(f_i)\right), \tag{7}$$

where $g$ interpolates the manufacturer table of electrical input power against thrust, linearly in
force at each measured voltage and then linearly in voltage, separately for the forward and reverse
branches. The T200 tables (Blue Robotics, 2019) are given at several supply voltages, and $V$ is the
terminal voltage of the same tick, so thruster power depends on the battery state. Forces beyond the
table maximum are refused, not extrapolated. The tables are static bollard data; applied with inflow
they are a representative rather than exact model of the device, which caps their grade at B
(Section 5.1). Section 12.3 quantifies the bias.

### 4.4 Components and power states

Each sensor, computer, light or modem is a set of named power states (for example ACTIVE, IDLE,
OFF), each linked to a record and marked as exact, typical or upper bound. Components can be switched
by mission phase, and OFF is a gated rail at 0 W [C14]. A component without a defensible power is
declared unconfigured: it is excluded from the bus and reported as a gap, never given an assumed
value.

**Hardware library and user-supplied hardware.** The packaged library holds 44 items: 20
components, 13 modems, 7 actuators and 4 batteries [C32]. Six cite a peer-reviewed paper, 29 cite
manufacturer documentation, and 22 use a published maximum or a proxy relation; a card can cite more
than one source kind [C32]. One item, the EdgeTech 2205, has no defensible power and is excluded from
the bus [C32]. Every displayed power is a registry value, and the energy model of a device and its
mapping to a HoloOcean sensor are separate facts: the Oculus M750d has the first but not the second
[C32]. The supply range is not recorded for most components [C32]. A user adds hardware
through the same records, and the grade of a user-supplied power follows its source type: a
manufacturer datasheet or the user's own measurement of the same device is graded A, a peer-reviewed
paper or an experimental dataset B, and an engineering assumption D. Grades A and B require a
citation, an unknown source leaves the component unconfigured, and the relation cap of Eq. (13)
still applies (`holoenergy/robot.py`) [C21].

### 4.5 Battery

L1 is a resistive (Rint) equivalent circuit with open-circuit voltage $U(\mathrm{SOC},T)$ and
resistance $R(\mathrm{SOC},T)$. The current that delivers power $P$ is the stable root of the power
balance:

$$V = U(\mathrm{SOC},T) - I R(\mathrm{SOC},T),\qquad I = \frac{2P}{U + \sqrt{U^2 - 4RP}}, \tag{8}$$

$$P_{\mathrm{loss}} = I^2 R,\qquad P_{\mathrm{OCV}} = U I = P + P_{\mathrm{loss}},\qquad \mathrm{SOC}_{k+1} = \mathrm{SOC}_k - \frac{I\,\Delta t}{3600\,C_{\mathrm{Ah}}}. \tag{9}$$

The current is limited to

$$I_{\max} = \min\!\big(I_{\mathrm{rated}}\,f_I(T)\,f_{\mathrm{th}},\ Q_{\mathrm{avail}}/\Delta t,\ I_{\mathrm{th}},\ U/(2R),\ (U - V_{\mathrm{cut}})/R\big), \tag{10}$$

so the terminal voltage stays at or above the cutoff $V_{\mathrm{cut}}$; the pack is latched off only
when no charge is left or $U \le V_{\mathrm{cut}}$. L0 is an energy bucket at nominal voltage:

$$V = V_{\mathrm{nom}},\quad P = \min(P_{\mathrm{req}}, V_{\mathrm{nom}} I_{\max}),\quad \mathrm{SOC}_{k+1} = \mathrm{SOC}_k - \frac{P\,\Delta t}{3600\,E_{\mathrm{Wh}}},\quad P_{\mathrm{loss}} = 0. \tag{11}$$

Because thruster power depends on voltage (Eq. 7), L0 changes propulsion energy as well as removing
battery losses. A lumped thermal node is available,

$$C_{\mathrm{th}}\frac{dT}{dt} = Q - k\,(T - T_w),\qquad Q = I^2R - I\,T\,\frac{\partial U}{\partial T}, \tag{12}$$

integrated exactly over a tick with $Q$ constant, with derating $f_{\mathrm{th}} = (T_c - T)/(T_c -
T_d)$ for $T_d < T < T_c$. Its parameters are placeholders for the reference pack, so no thermal
result is claimed; an isothermal option is provided.

**Open-circuit curves of the reference pack.** The default OCV curve of the Blue Robotics 4S 18 Ah
pack is a grade D placeholder [C16]. A second option is four times the Samsung INR18650-30Q cell OCV
of Song and Lee (2023, Table A1), graded C because the pack's cell identity is implied, not proven
[C31]. This table and that of Lv et al. (2020, Table 2) differ by at most 0.036 V per cell, at SOC
0.056 [C31]. Both are for fresh cells at 25 °C, without hysteresis, ageing, interconnect or BMS
effects [C31]. Over the 60-minute mission of EXP12 the choice of curve changes the energy by 0.26 to
0.28 % and the minimum voltage by about +0.3 V (Section 10.2) [C31]. The placeholder remains the
default, and no earlier result changed [C31]. The stale-link rule of Section 5.1 extends to the
curve: an OCV record that carries a curve supports only that curve, and a configured curve that
differs from it is graded D.

### 4.6 Mission model, pre-flight check and interfaces

A mission is a list of phases with durations, component states and an environment; in energy-only
mode a phase also prescribes the propulsion as a body wrench or per-actuator thrust
(`holoenergy/mission.py`). Each environment quantity carries its status per mode. Water temperature
is applied by HoloEnergy as the battery thermal ambient in every mode; current is descriptive in
energy-only mode and applied by HoloOcean in the HoloOcean modes when the runner passes it; water
density is descriptive only. Energy-only mode thus gives the electrical energy of the configured
loads under prescribed thrust, not the effect of current, drag or layout on thrust demand; the
HoloOcean modes add simulator-conditional propulsion, and DESERT adds modem energy from observed
events.

A pre-flight check builds the same energy model without a simulator (`holoenergy/preflight.py`).
It returns errors, configurations that cannot run, and issues that change how a result may be read:
unknown or grade D values, proxies, upper bounds, open sides, supply mismatches, unverified
converters, double counting, stale links, dynamics evidence and backend status, which for the
HoloOcean modes requires the drag check of Section 6.1 [C1].

The model is used through a Python interface; a local web application drives the same interface
and contains no energy model [C33]. A project passes through five stages (robot, equipment,
mission, simulation, results) and runs natively in HoloOcean through the execution layer of
Section 6.5, as an automatic mission or by manual piloting [C41]. Four ready scenarios use
HoloOcean's Dam, OpenWater, PierHarbor and SimpleUnderwater worlds, with HoloOcean's own start poses
and unverified waypoints read from the world documentation [C41]. Comparisons use the rules of
Section 5.6, and each run's grades, intervals and warnings go to a technical-notes document [C41].
An energy-only run started through the application's HTTP interface saves the same report as
`run_scenario`, with a relative difference below 1e-12 in terminal energy [C33]; the interface
itself no longer offers energy-only runs [C41]. No usability study was performed [C33].

## 5 Evidence and Provenance Framework

### 5.1 Records, links and grades

A registry record holds a value and unit, a range, or null when unknown; a bound type (exact,
nominal, typical, upper bound, range); the source with page and table location; the measurement
conditions; and a grade for the record itself. A link from a model parameter to a record carries a
relation, and the effective grade is the record grade capped by that relation,

$$g = \mathrm{cap}(g_{\mathrm{record}}, \mathrm{relation}),\qquad \text{exact}\to A,\ \ \text{representative}\to B,\ \ \text{proxy}\to C,\ \ \text{user or unsupported}\to D, \tag{13}$$

applied automatically [C4]. A link is marked stale, and its value graded D, when a user overrides
the linked value, when the record does not contain what the model uses (for example a resistance map)
or when a referenced dataset cannot be read; Section 4.5 extends the rule to OCV curves. User
evidence enters through the same records [C21]. The
grades are a convention of this work. They describe traceability and the relation to the modelled
device, not measured accuracy, and they have not been validated as an uncertainty metric [C4].

### 5.2 Point values, upper bounds and open sides

A point estimate is the nominal value used. An upper-bound-derived estimate is energy computed from a
published maximum; it is labelled in the record, the component profile and the run's evidence
summary, and its interval has an open lower side. An open side is a side with no published bound;
unconfigured loads and unverified converters also produce open sides. A published maximum is never
used silently as a typical value.

### 5.3 Run-level evidence summary and warnings

Every energy term carries an effective grade, and the run reports the energy share per grade,

$$\mathrm{share}_g = \frac{\sum_{(d,s):\,\mathrm{grade}=g} E_{d,s}}{\sum_{d,s} E_{d,s}}, \tag{14}$$

with the upper-bound and proxy shares, the unconfigured loads, possible double counting and
structured warnings, each with a kind, a subject, an energy and an effect; none stops a run. The
shares are provenance descriptors, not confidence levels.

### 5.4 Electrical and dynamics evidence

Propulsion power follows from the thrust demand, which follows from the hydrodynamic load computed by
the backend. A high grade-B share of the electrical energy therefore says nothing about the accuracy
of the thrust demand [C22]. The dynamics receive three separate labels: source (simulator literal,
published measurement, identified model, proxy or unsupported), external consistency (consistent,
weak, conflicting or not assessed) and validation (validated, partial or absent). For the BlueROV2
profile they are simulator literal, conflicting and absent. In the final missions with non-zero propulsion, 52–100 % of
mission energy is propulsion (78–98 % for the transits and the scheduled payload missions), so the
dominant term rests on dynamics that are simulator-literal, conflict with the published external
measurements and have no physical validation [C22].

### 5.5 Interval propagation

For device states whose record publishes a range, with used value $p_0$ and range $[p_{lo},
p_{hi}]$,

$$E_{lo} = E + \sum E_{d,s}\Big(\frac{p_{lo}}{p_0} - 1\Big),\qquad E_{hi} = E + \sum E_{d,s}\Big(\frac{p_{hi}}{p_0} - 1\Big). \tag{15}$$

A side without a published bound is reported as open, never filled with an assumed distribution. The
interval is first order: changes of battery current, losses and derating caused by the varied load are
not propagated. A contribution without a lower bound is taken at zero, since a power cannot be
negative; an unconfigured load, an unverified rail conversion or a component without a record makes
the upper side unknown. Propulsion has no published uncertainty and enters as a point value unless the
caller supplies a dynamics factor range, for example from alternative published hydrodynamics [C29].

### 5.6 Decision rules

Two functions turn intervals into decisions on the bus side. In both, unknown contributions,
unverified conversion and upper-bound-only values are open sides, never assumed values [C29]. The
requirement assessment tests $E_{\mathrm{bus}} \le E_{\max}$ against the supported interval
$[E^{s}_{lo}, E^{s}_{hi}]$:

$$\text{verdict} = \begin{cases} \text{SUPPORTED\_FAIL} & \text{if } E^{s}_{lo} > E_{\max},\\ \text{SUPPORTED\_PASS} & \text{if } E^{s}_{hi} \text{ exists and } E^{s}_{hi} \le E_{\max},\\ \text{INDETERMINATE} & \text{otherwise.} \end{cases} \tag{16}$$

The result also reports the nominal outcome, the open sides, the unknown and upper-bound
contributions, the treatment of the dynamics, and any assumption the caller adds, such as treating a
rail conversion as verified. The paired comparison of two configurations on the same mission cancels
contributions identical in both runs (same device, state, record, energy, bounds and conversion
scale); every other contribution enters with its supported interval, and unknown contributions never
cancel. Configuration A is supported as lower than B only if the supported upper bound of A's
differing contributions lies below the supported lower bound of B's [C29].

**Battery-voltage evidence.** Actuator power depends on the terminal voltage (Eq. 7), so a paired
comparison inherits the grade of the OCV curves behind it [C38]. Two runs that differ in the battery
voltage model cannot support a ranking when either curve is grade D [C38]. With a shared model the
voltage dependence is stated as an assumption, and strict policies open it; identical runs return
NO_DIFFERENCE [C38]. The rule is conservative by design: it withholds a ranking even where the
physical effect is 0.26 to 0.28 % (Section 10.2) [C31, C38], and a bound from the T200 voltage
sensitivity is not implemented [C38].

### 5.7 Evidence profile of the reference configuration

The final experiments use 54 parameter records: by effective grade, 24 A, 12 B, 3 C and 15 D, with 8
upper bounds only and 14 unconfigured or unlinked [C3]. Grade D values are user scenario choices or
placeholders [C3]. The grade D parameters that affect central results could not be sourced. The
open-circuit curve and the ESC standby power narrow the claims they affect [C12, C16]. The
unconfigured hotel and payload conversion efficiencies become open upper sides, and the payload-rail
conversion blocks certification in both decision cases [C23, C34]. The grade C 30Q curve (Section 4.5)
is a later record [C31].

## 6 HoloOcean and Communication Integration

### 6.1 Backend contract and the drag check

The energy layer needs a fixed step, the vehicle state and a way to apply actuator forces, which
HoloOcean 2.3.0 provides through its native control scheme. In the patched build the drag on the body
is

$$F_D = -\tfrac12\rho C_D A\,|v_r|\,v_r,\qquad v_r = v - v_c, \tag{17}$$

isotropic and applied at the centre of mass, with current velocity $v_c$. Unreal also applies linear
damping $v \leftarrow v\,(1 - c\,\Delta t)$ to the world-frame velocity.

Before any run, a backend check drives a known thruster force in a current and in still water, infers
the applied net force from the measured centre-of-mass velocity,

$$F = m\big(v_{k+1}/(1 - c\Delta t) - v_k\big)/\Delta t, \tag{18}$$

compares the inferred drag with Eq. (17), and compares the physics step with the client step. The
patched build gives observed/expected drag of 1.000000 in current and in still water and a step ratio
of 1.000000 at 100 Hz; the unpatched control build fails with a factor of 0.0100 [C1]. HoloOcean 2.3.0
computes the drag in SI units but applies it without conversion to engine units, and source reading
indicates that the defect is still present in 2.4.0 [C1]. A one-line patch adds the conversion. The
check verifies the simulator's implementation of its own equation, not the drag coefficients or the
vehicle hydrodynamics [C1].

### 6.2 Direct and wrench-equivalent actuation

The simulator's own eight-thruster layout is driven directly within its thrust clamp. Any other
layout is a wrench-equivalent virtual layout on the native body: for a virtual layout $B_v$ on a
native body $B_n$ with clamp $c$,

$$\tau_v = B_v f_v,\qquad f_n = \arg\min_{|f_n|\le c}\lVert B_n f_n - \tau_v\rVert,\qquad \varepsilon_n = \lVert B_n f_n - \tau_v\rVert. \tag{19}$$

Electrical power is computed from $f_v$ and the dynamics from $f_n$. The virtual forces are limited to
the wrench the native body can apply, and ticks with $\varepsilon_n > 10^{-6}$ are flagged as
inconsistent between dynamics and energy. A virtual layout inherits the hydrodynamics of the native
body.

### 6.3 Electrical feedback and replay

The coupling runs both ways within each tick. The thrust bounds of Eq. (6) and the thruster power of
Eq. (7) use the present terminal voltage, and the derating factor of Eq. (4) scales the forces sent to
the simulator. A pack near its cutoff therefore delivers less thrust and changes the controller's next
request; Section 9.4 shows this at low state of charge [C16], and Section 9.8 under an imposed
current limit [C44]. When a decision changes only loads that do not feed back into the dynamics,
a recorded 100 Hz trace can be replayed through an energy-only backend, provided the varied load
causes no derating. On the final inspection mission the replay
reproduces the native terminal energy with a relative difference of 0.0 [C23].

### 6.4 Communication

DESERT runs as an external engine through a coupling library and is stepped with the simulation. For
modem interface $j$, the physical-layer events define on $[0, t]$ the union of transmission intervals
$\mathcal{T}_j$, the union of synchronised receptions minus $\mathcal{T}_j$ (half duplex)
$\mathcal{R}_j$, and the listening time $t^{L}_j = t - |\mathcal{T}_j \cup \mathcal{R}_j|$. The modem
energy is

$$E_j = P^{TX}_j |\mathcal{T}_j| + P^{RX}_j |\mathcal{R}_j| + P^{L}_j\, t^{L}_j . \tag{20}$$

Per-tick charging uses the cumulative differences $E_j(t_{k+1}) - E_j(t_k)$, so late events are
charged exactly in total, and the energy is placed on the vehicle bus within the same step. Acoustic
source levels and optical transmit powers are network parameters, never electrical power; the
electrical state powers come from device documents with their own records. The layer observes the
network without changing its behaviour; modem power adds to the battery current that sets the
voltage seen by the thrusters.

### 6.5 Native mission execution

Missions also run natively in HoloOcean without a script (`holoenergy/native/`) [C42]. A plan is a
list of phases, each with an objective (hold, waypoint, depth change, transit, return, drift or
manual), a transition (fixed time, arrival within a tolerance with a timeout, or manual) and
component states. The wrench controller has the policy and gains of the experiments (Section 8),
with one addition: its integral may only unwind while the applied wrench differs from the requested
one [C42]. Each tick applies Sections 3.4, 4.2, 4.3 and 6.2 in turn: the controller's wrench is
allocated within the bounds at the present voltage, priced by Eq. (7), derated by the power manager,
and the derated forces drive HoloOcean [C42]. A power limit therefore slows the vehicle. In manual
piloting, four normalised axes give a wrench limited by what the layout can allocate at the present
voltage, and 0.5 s without a command gives zero wrench [C42].

Each run is a separate process in a Windows job object with a fresh HoloOcean instance, one at a
time, controlled over a local UDP channel checked with a per-run token [C42]. The run directory
holds the report, the provenance and a row every 10 ticks; stopped and failed runs are saved as
partial. The BlueROV2 and HoveringAUV agents are supported; the TorpedoAUV of EXP14 is refused
because its fins have no electrical model [C37, C42]. Sonar sensors are removed, and no native run
attaches DESERT [C42].

## 7 Verification and Validation Methodology

### 7.1 Terminology and sources

The terms follow the sources we read, to the depth recorded in the repository [C28]: sections of
Oberkampf and Trucano (2002), read in the Sandia report SAND2002-0529, and sections of NASA-STD-7009B
(NASA, 2024), including its definitions in full. Oberkampf and Trucano treat verification as a
question of mathematics and software and validation as a question of physics, answered by comparing
computed results with experimental data. NASA-STD-7009B defines validation as the degree to which a
model is an accurate representation of the real world for its intended use. We apply four wording
rules. "Validation" is reserved for comparison with
measurements of the modelled system or a justified analogue, with measurement uncertainty, a
tolerance fixed beforehand and data not used for calibration. Verification is stated with its
domain: no errors were detected in the tested domain. Manufacturer tables used as inputs are input
pedigree, not validation evidence. One-at-a-time runs are "sensitivity analysis", and the evidence
intervals are "uncertainty characterization by interval propagation" (NASA, 2024); they are not
uncertainty quantification, which in Oberkampf and Trucano (2002) requires distributions and an
ensemble.

### 7.2 Five evidence levels

The evidence is reported on five separate levels, which are never summed into a score [C28]. NASA-STD-7009B
also reports credibility factor by factor without a combined score (NASA, 2024).

**Table 1a.** Evidence levels and their status in this work [C28].

| Level | Question | Status |
| --- | --- | --- |
| V0 Implementation verification | Are the equations implemented as written, and are solution errors controlled for the runs used? | Met for the tested domain |
| V1 Input traceability | Does each parameter come from a stated source, with units and transcription checked? | Met for the tested domain |
| V2 Component or subsystem comparison with measured data | Does a sub-model agree with measurements of the component or a justified analogue? | Not met: the cell-level OCV cross-check is a cross-source check of a V1 input, with no tolerance fixed beforehand |
| V3 Vehicle-level comparison with measured power or energy | Does the whole electrical model agree with measured vehicle power or energy? | Absent |
| V4 Hold-out mission validation | Does the model agree with mission data not used for any parameter? | Absent |

Table 1b maps every activity of this work to a level. Nothing in it is called validation [C28].

**Table 1b.** Activities, level, result and limits.

| Activity | Level | Result | Limits |
| --- | --- | --- | --- |
| Test suite, with a regression test for each defect found by internal reviews; rail, battery-proxy and library tests | V0 code verification | Pass [C21, C30, C31, C32] | Stability, not correctness |
| Recomputation of every energy from the 100 Hz traces; closure identities of Eq. (2); bus against modem adapter | V0, accounting and couplings | 36/36 runs, worst relative error 2.5e-13 (tolerance 1e-9); ≤ 1e-15 Wh for all 8 cross-layer strategies [C2] | Same power model: finds accounting errors, not model-form errors |
| Replay through the energy-only backend | V0, determinism | Relative difference 0.0 [C23]; 10 Hz averaged-wrench replay of EXP12 2.0e-6 relative from the native cycle (`decimation_check`) [C34] | Valid without derating |
| Backend check (patched and unpatched HoloOcean); timestep audit | V0 of the backend; solution verification | 1.000000 (pass), ×0.0100 (fail); 100 Hz used [C1, C28] | BlueROV2 agent only; not the drag coefficients |
| Parameter audit, unit conversion, stale-link detection | V1 input pedigree and input verification | 54 records traced [C3] | Manufacturer tables are inputs, not validation |
| 30Q cell OCV of Song and Lee (2023) against Lv et al. (2020) | V1, cross-source check of cell data | At most 0.036 V per cell [C31] | Cell, not pack; grade C proxy |
| HoloOcean surge resistance against published BlueROV2 data (EXP9) | Comparison with an analogous system | 0.11–0.22× and 0.87–1.29× [C12] | Unfavourable; references inconsistent; no validation claimed |
| EXP10; evidence intervals with open sides | Sensitivity analysis; uncertainty characterization by interval propagation | Sections 5.5, 12 [C8, C10, C12, C17, C26, C29] | One factor at a time; first order; no distributions or ensemble |
| EXP11 and EXP12; EXP13 | Decision analysis under evidence uncertainty; structure comparison | Sections 10, 11.3 [C23, C34, C36] | Scenario choices grade D; not an accuracy ranking |
| EXP14 TorpedoAUV cruise | V0 of the coupling on a second dynamic class | Section 9.7 [C37] | Drag of this agent not covered by the backend check |
| EXP15 launcher checks; runs started from the application | V0 of the mission-execution layer and the closed loop | Drag balance within 1.4 %; derating under an imposed limit; closed reports; two identical repeats (Section 9.8) [C43–C47] | Demonstrations on one machine; uncommitted changes; no derating in any application run |

### 7.3 Absence of physical validation

No result in this paper has been compared with measured electrical energy or power of a vehicle, so
V3 and V4 are absent [C28]. The cell-level OCV check compares two published cell tables, not the
model with a vehicle [C31]. The pool experiments of Tun et al. (2026) reconstruct energy from the
static T200 curve and so share the assumption a validation would test, and EXP9 is a comparison with
an analogous system whose result is unfavourable [C28]. A search for measured data found four
measured sources and one weak one, none of which supports V3 or V4 for the BlueROV2 case [C39]: AUV
battery voltage and current published as tables and plots, without raw logs (Edwards, 2022), thruster voltage and current at advance speed for
a custom thruster (Lidtke et al., 2021) and modem current per mode (Sherlock et al., 2022). The best
candidate for a sub-model is a 4S 30Q cell discharge dataset (Galvao et al., 2026), behind a login
and not accessed; some sources were read at snippet level or were blocked [C39]. The claims of this
paper are therefore limited to verification, traceability and the conditional behaviour of the
model under stated assumptions.

## 8 Experimental Design

The design of EXP1 to EXP11 was fixed in a committed document before the final runs. EXP12 to EXP14
were added in a later round. Every native result uses HoloOcean 2.3.0 with the drag-units patch at
100 Hz [C1], and each result records the commit, the backend hashes and a SHA256 of every resolved
configuration and trace. Table 2 lists the experiments.

**Table 2.** Experiments.

| ID | Question | Method |
| --- | --- | --- |
| EXP1 | Does the backend apply its declared drag and integrate the client step? | Patched and unpatched builds |
| EXP2 | Are component values transferred exactly from their records? | Tests and parameter audit |
| EXP3 | How do actuator count and layout affect feasibility and energy? | Native closed loop |
| EXP4 | How does the horizontal thruster angle affect head-on and sway cost? | Native closed loop |
| EXP5 | How do station keeping and transit energy depend on current? | Native closed loop |
| EXP6 | What do payload suites cost when powered throughout or by phase? | Native closed loop |
| EXP7 | What do acoustic and optical links, acknowledgements, multi-hop, flooding and relays cost? | DESERT matrix; cross-layer runs |
| EXP8 | How do battery fidelity and a low state of charge change the run? | Native closed loop |
| EXP9 | How far is HoloOcean surge resistance from published BlueROV2 data? | Offline |
| EXP10 | How sensitive are results to drag model, modem settings, allocator, drag anisotropy and T200 inflow? | Offline |
| EXP11 | Does parameter-level evidence change a decision? | Replay and recorded results |
| EXP12 | Does evidence change a decision with margins of tens of Wh? | 60-minute replay of a recorded native cycle |
| EXP13 | What does integrating the same HoloOcean traces without HoloEnergy give? | Offline, same 100 Hz traces |
| EXP14 | Does the coupling run on a second HoloOcean vehicle class? | Native run at constant thrust |
| EXP15 | Do missions started from the application run natively end to end, and do power limits reach the dynamics? | Launcher checks; native runs from the application |
| Comparison | What do existing model structures give on the same missions? | Reproduced structures |

**Vehicle and controller.** The simulated BlueROV2 Heavy body is neutrally buoyant, has its centre of
mass in the plane of the horizontal thrusters, and is subject to Eq. (17). One wrench PID controller
using simulator ground-truth state serves every run. Navigation sensors are not in the loop; their
power is charged only when a suite includes them.

**Layouts.** L8-HV is the simulator's exact eight-thruster layout (geometry grade A). L6-STD, the
six-thruster standard layout, and L4-H45, with four vectored horizontals, are grade C. The benchmark
designs L4-2H2V (two stern horizontals, two verticals), L8-VEC30 (three-axis vectored) and L8-HV with
horizontals at 30° or 60° are grade D [C6, C7, C8]. All layouts except L8-HV are wrench-equivalent
virtual layouts (Section 6.2).

**Missions and currents.** Station keeping lasts 90 s, and the last 30 s are the steady window,
reported apart from the start-up transient [C5, C12]. The transit has an outbound leg, a stop, a yaw,
the return and a final hold, so it ends at rest at its start point [C13]. EXP3 also contains heave
transits, which appear only in the ranking comparison of Section 12.2, where they are excluded as
trivial [C8]. Currents from 0 to 0.8 m/s are head-on, oblique at 45° or in sway [C5, C9, C11, C12,
C13]. A run meets its request only without allocation residual, native saturation or derating.

**Payloads and battery.** An inspection suite (4K camera, Tritech Gemini 720is imaging sonar, DVL, two
lights) and an AI-vision suite (embedded GPU computer) are powered either throughout or only in the
stop, yaw and hold phases, a scenario choice [C14]. L1 uses a cell-derived resistance (proxy, grade C)
and a placeholder open-circuit curve (grade D), and one run starts at SOC 0.03 [C16]; L0 is the energy
bucket.

**Communication.** The DESERT matrix runs nine configurations with the same 20 seeds each, with
delivery pooled under a Wilson 95 % interval [C19]. The cross-layer runs execute eight strategies on
the 0.2 m/s transit, one seed each: none, direct, MAC acknowledgements, multi-hop, flooding, optical,
the vehicle as relay and a fixed relay [C2, C18]. The acoustic modem is an EvoLogics S2C M 18/34
profile (EvoLogics, 2017) at the 2.8 W transmit setting for 1000 m, over RS-232, with the DESERT
4.8 kbit/s physical layer and one message every 2 s [C17]. The optical link is a Hydromea LUMA 250LP
(Hydromea, n.d.) at 5 m and 250 kbit/s [C20].

**60-minute decision case (EXP12).** The recorded native 77 s cycle of the scheduled inspection
mission (EXP6) is repeated 47 times (3619 s, `decision_case2.json`) at 10 Hz on the wrench averaged
over 10 native ticks, for three sonar suites and both OCV curves [C31, C34]. Reserve and payload
schedule are grade D scenario choices [C34]. The policies and the dynamics bracket are described in
Section 10.2.

**Trace-integration baseline (EXP13).** HoloOcean's per-actuator thrust from 11 native 100 Hz traces
(10 with non-zero propulsion, `trace_baseline.json`) is integrated with the same T200 table at the
nominal 14.8 V plus a constant avionics load, without battery coupling, derating, losses, schedules,
evidence or decisions [C36].

**Second dynamic class (EXP14).** A REMUS-derived proxy profile (one propeller, grade C electrical
models, thruster table valid for 7.1 to 24.8 N) drives HoloOcean's TorpedoAUV with 15 N for 60 s
[C37].

**Application runs and launcher checks (EXP15).** Eight launcher checks drive the execution layer
of Section 6.5 from a script on HoloOcean's SimpleUnderwater world, among them station keeping and
passive drift in a 0.3 m/s current, a 1.5 A battery current limit set as a test value, and manual
piloting with synthetic commands [C43, C44, C45]. Fifteen runs were then started from the
application on one workstation, without current: an inspection mission and the four ready
scenarios, with the HoloOcean window hidden or shown [C46]. EXP15 was defined after the runs; its
runs are demonstrations, not repeated trials, and all record uncommitted changes.

**Provenance.** EXP10 varies one factor at a time (Table 2). The native runs are deterministic and
come from one clean commit (81b91ea). The cross-layer run started from a clean commit (b73ae9f), but
files committed while it ran make its reports record later commits with a dirty tree; the only code
change in between is an analysis script the run does not use. EXP12 to EXP14 record clean commits
of their own (Data and code availability).

## 9 Results

### 9.1 Accounting closure

Every reported energy of the 36 native runs is recomputed from the 100 Hz traces with a worst relative
error of 2.5e-13 against a tolerance of 1e-9; bus energy equals the sum of the categories, OCV work
equals bus energy plus battery loss, and in the cross-layer runs bus and modem-adapter energy differ by
at most 1e-15 Wh [C2].

**Answer to RQ1.** Yes, within the implementation. The accounting of a configurable robot is closed,
every energy is recomputable from the power trace [C2], every parameter is traceable to a record [C3],
and the configuration is generic at the software level [C21]. This is verification, not evidence of
physical accuracy [C2, C28].

### 9.2 Actuator geometry

In head-on current (Figure FF1) L8-HV, L6-STD and L4-H45 need the same energy over 90 s: 0.4897 Wh terminal
energy at 0.2 m/s and 6.5295 Wh at 0.5 m/s, of which propulsion is 0.3459 and 6.3858 Wh [C5]. Steady
propulsion at 0.5 m/s is 249.2 W, and the mean of the last 10 s is 1.3 % lower [C5]. The equality is a
property of the simulated body: drag acts at the centre of mass, the horizontal thrusters lie in its
plane, and only the four vectored horizontals work. It is not a statement about physical vehicles
[C5].

![Figure FF1](../docs/figures/final/FF1_layout_orientation.png)

**Figure FF1.** Steady propulsion power (last 30 s of 90 s) holding position in a 0.5 m/s current, by
layout and current direction (HoloOcean body, isotropic drag). "Not held": allocation residual or
saturation in the steady window; "not run": outside the final matrix. L8-HV, L6-STD and L4-H45
coincide on the decoupled simulated body [C5, C6, C9].

In head-on current at 0.5 m/s, L4-2H2V needs 14 % less mission energy than L8-HV (5.5988 against
6.5295 Wh; propulsion 5.4550 against 6.3858 Wh, −15 %), but it cannot hold sway or oblique current,
with final tracking errors of 31.4 m and 26.9 m [C6]. L8-VEC30 needs 23 % more mission energy
(8.0398 Wh; propulsion 7.8960 Wh, +24 %) [C7]. Both are grade D geometries [C6, C7]. All other final
layouts hold an oblique 45° current of 0.5 m/s in the steady window [C9]. Their start-up transient
saturates the thrusters for 21.6 % of the run, and the oblique runs are still settling: the last 10 s
mean is 6.2–7.3 % below the 30 s mean (217.5 W for L8-HV) [C9]. L8-HV cannot hold a 0.8 m/s head-on
current: the allocation saturates for 92.7 % of the run, the final tracking error is 12.1 m, and the
simulator drag requires 115 N while the clamped thrusters provide 81.3 N [C11].

The horizontal thruster angle trades head-on against sway cost. Over 90 s at 0.5 m/s the mission
energy is 4.81 Wh head-on and 13.18 Wh in sway at 30°, 6.53 and 7.78 Wh at 45°, and 10.92 and 5.70 Wh
at 60°, each including 0.144 Wh of hotel load [C8]. The magnitude depends on the drag law
(Section 12.2), so only the direction of the trade-off is reported as a result [C8].

### 9.3 Current and transit

Station-keeping propulsion (30 s window mean) grows steeply with current: 13.4 W at 0.2 m/s, 249.2 W
at 0.5 m/s and 610.2 W at 0.8 m/s, where the request is infeasible [C12]. In still water only the
hotel loads consume energy (0.1438 Wh in 90 s); zero still-water propulsion is a property of the
simulated body, and the unknown ESC standby power is not included [C12]. The absolute values follow
HoloOcean drag (Section 12.1) [C12].

The same settled transit needs 0.647, 1.763 and 5.220 Wh at 0, 0.2 and 0.4 m/s, with final tracking
errors of 0.025, 0.000 and 0.236 m (Figure FF3) [C13]. Part of the resistance is Unreal's linear
damping, a ground-referenced term with no physical counterpart in current: 21 % of the time-mean
resistance in calm water, 12 % at 0.2 m/s, 5 % at 0.4 m/s, and up to 81 % in single phases [C13].

![Figure FF3](../docs/figures/final/FF3_transit_categories.png)

**Figure FF3.** Energy of the same settled transit (out, stop, yaw, return, hold) by category at
three head-on currents. "damping" is the share of Unreal's ground-referenced linear damping in the
time-mean resistance; it has no physical counterpart in current [C13].

**Answer to RQ2.** In the simulated body the environment has the larger effect: station-keeping
propulsion rises from 13.4 W at 0.2 m/s to 249.2 W at 0.5 m/s, and 0.8 m/s cannot be held [C11,
C12]. Geometry decides feasibility and changes head-on mission energy by −14 % (L4-2H2V) and +23 %
(L8-VEC30) [C6, C7], and the thruster angle shifts cost between head-on and sway current [C8]. Three
effects belong to the simulated body rather than to a vehicle: the equality of three layouts [C5],
zero still-water propulsion [C12] and the ground-referenced damping [C13].

### 9.4 Battery and power-limited operation

Over the 0.2 m/s transit, L1 propulsion is 4.4 % above L0 (1.6396 against 1.5710 Wh) because the T200
tables are evaluated at the higher L1 bus voltage; the L1 battery loss is a separate 0.0201 Wh [C15].
This is not a battery-model validation, and the voltage effect depends on the state of charge and
changes sign during a discharge [C15].

From SOC 0.03 the L1 pack keeps operating, voltage-limited at the 12.0 V cutoff; it derates the
actuator commands to 0.313 and does not latch off [C16]. Propulsion falls with the voltage: 125.1 W
over the last 30 s and 101.7 W over the last 10 s, against 249.2 W for the same request at full charge
[C16]. The open-circuit curve is a grade D placeholder
whose SOC-0 point is inconsistent with the rated capacity, so the result is model behaviour only, and
no endurance or available-energy figure is given [C16].

### 9.5 Sensing and computing

Switching the payload on only in the phases that use it reduces mission energy on the 0.2 m/s transit
by 33 % for the inspection suite (3.146 to 2.116 Wh) and by 10 % for the AI-vision suite (2.036 to
1.823 Wh) (Figure FF4) [C14]. The saving follows from the scenario's choice of phases, with OFF as
rail gating at 0 W [C14]. Two biases act in opposite directions. The sonar and light powers are upper
bounds, which bias the inspection energy upward, while the Gemini sonar needs a 19–74 V supply whose
step-up converter is unconfigured, so the inspection energy is a lower bound with respect to
conversion loss [C14]; the net direction is not determined.

![Figure FF4](../docs/figures/final/FF4_payload_scheduling.png)

**Figure FF4.** Mission energy on the 0.2 m/s transit with the payload powered for the whole mission
or only in the inspection phases (stop, hold, yaw). The sonar's step-up converter is unconfigured, so
the inspection values are lower bounds with respect to conversion loss [C14].

### 9.6 Communication

On the 0.2 m/s transit the acoustic modem takes 1.45 % of terminal energy as simulated, in the
configuration of Section 8 [C17]. This is a conditional point estimate, not a bound: receive and
listen are priced at the published upper bound of 0.8 W, and the DC/DC conversion from the modem's
24 V supply is not modelled [C17].

Relays redistribute modem energy between nodes (Figure FF6). The vehicle spends 0.0171 Wh with a fixed
relay, 0.0253 Wh when it forwards and 0.0260 Wh on the direct link [C18]. Network-wide modem energy is
0.0860 and 0.0855 Wh with relays against 0.0431 Wh direct, and delivery is 37/39 (fixed relay), 34/39
(vehicle relay) and 39/39 (direct) [C18]. These values come from one geometry, one traffic pattern and
one seed per strategy [C18], and network-wide energy is not normalised by node count or delivered
message. With the fixed relay the vehicle does not transmit, which gives the lowest modem share of all
strategies, 0.96 % [C17].

![Figure FF6](../docs/figures/final/FF6_crosslayer_strategies.png)

**Figure FF6.** Modem energy on the vehicle and over all nodes for each communication strategy on the
same 0.2 m/s transit (one seed per strategy). Relays move energy from the vehicle to other nodes
[C18].

The optical link uses 0.0111 Wh against 0.0260 Wh for the acoustic link on the same mission [C20]. It
runs at 5 m, inside its rated 7 m range, with transmit power at the profile maximum [C20], while the
acoustic setting is the one for 1000 m [C17], so the devices are compared at their configured
settings, not at matched range. In the communication matrix, 8 of 9 configurations give identical
delivery and energy across 20 seeds [C19]. Multi-hop with MAC acknowledgements (B2) delivers 61 of
200 messages (Wilson 95 % interval 0.245–0.372), a property of that configuration [C19].

**Answer to RQ3.** Propulsion takes 52–100 % of mission energy in the final missions where it is non-zero [C22], so the
other loads matter most where propulsion is small, as in still water [C12]. Phase scheduling saves
33 % (inspection) and 10 % (AI vision) of the 0.2 m/s transit energy [C14]. The acoustic modem takes
1.45 % as simulated and 1.13–13.2 % across published settings [C17], and relays shift modem energy
to other nodes while lowering delivery in this geometry [C18]. Each figure carries an upper-bound or
unconfigured-converter condition that the evidence summary reports with it [C14, C17].

### 9.7 Second dynamic class

The same coupling runs on HoloOcean's TorpedoAUV with a REMUS-derived proxy profile [C37]. With
15 N for 60 s the vehicle travelled 26.2 m, reached 0.444 m/s and used 1.279 Wh, of which 0.956 Wh
is propulsion and 0.323 Wh hotel load [C37]. All electrical energy is grade C, dynamics evidence is
absent, and 74.7 % of the energy follows the dynamics [C37]. This is a coupling demonstration only,
with no physical claim: the backend check covers the BlueROV2 drag, not this agent, and the
thrust-speed relation is HoloOcean's, not that of a REMUS vehicle [C37].

### 9.8 Native mission execution (EXP15)

The launcher checks show a closed loop consistent with the simulator's own laws [C43]. Holding
position in a 0.3 m/s current, the net applied body force over the last 20 s is 16.38 N with the
current astern and 16.37 N facing it, against 16.15 N from Eq. (17) [C43]. With the current astern
the hold needs reverse thrust and takes 67.0 W of propulsion, 34 % more than facing it (50.1 W)
[C43]. In still water the vehicle stays at rest without propulsion power, and the state of charge
follows the integrated current to 1.1e-12 relative [C43]. With the battery current limited to
1.5 A, the derating factor falls to 0.123 and the vehicle covers 2.52 m in 15 s instead of 5.63 m
[C44]. A passive vehicle drifts at 0.63 times a 0.3 m/s current because Unreal's linear damping acts
on the absolute velocity (Section 6.1), so drift speeds are not physical [C45].

**Table 6.** Native runs started from the application; BlueROV2 Heavy profile, no current
(`experiments/results/native_app/native_app_runs.md`) [C46, C47, C48].

| Scenario (world) | Window | Outcome | Simulated time (s) | Terminal energy (Wh) | Peak current (A) |
| --- | --- | --- | --- | --- | --- |
| Inspection, lights off (SimpleUnderwater) | hidden | completed | 125.38 | 0.803 | 5.2 |
| Inspection, two runs (SimpleUnderwater) | hidden | completed, identical | 125.38 | 1.303 | 5.2 |
| Inspection (SimpleUnderwater) | hidden | stopped by user, partial | 38.24 | 0.340 | 4.2 |
| Out-and-back (SimpleUnderwater) | hidden | completed | 159.39 | 9.203 | 27.8 |
| Dam inspection (Dam) | hidden | completed | 235.31 | 10.993 | 28.4 |
| Pier inspection (PierHarbor) | hidden | completed | 274.71 | 14.266 | 32.5 |
| Seabed survey (OpenWater) | hidden | completed, two phases on timeout | 371.56 | 36.396 | 45.8 |
| Seabed survey (OpenWater) | shown | identical to the above | 371.56 | 36.396 | 45.8 |

All EXP15 runs used the HoloOcean binary that passed the backend check of Section 6.1 [C1, C46].
Of 15 starts from the application, nine produced reports, at 0.51 to 0.70 times real time (Table 6)
[C46]. The other six, all with the window shown, failed when HoloOcean's loader stopped waiting for
the world after 100 s; with a 600 s wait the seabed survey then completed with the window shown
[C46]. Every report closes (Eq. 2) to below 1e-9 Wh, no run reached the power limit, and in the
ready scenarios 95.9–96.3 % of the energy follows the dynamics [C46]. Two pairs with the same world,
plan and configuration, one run with the window hidden and one shown, give identical category
energies and phase logs: determinism on one machine, not across machines [C47].

The seabed survey shows the limits of these demonstrations. Two of its phases ended on their
timeouts; the vehicle rolled and pitched by up to 38.1° and 41.4° and, for 73.1 s, moved slower than
0.01 m/s while drawing more than 100 W of propulsion [C48]. This is consistent with contact with the
terrain, which the report does not record; the scenario's seabed height comes from documentation
[C48]. Its 36.4 Wh are not a survey energy. The runs show that the application, the execution layer
and the coupled model work end to end and that energy limits reach the dynamics; they show neither
physical accuracy nor communications [C44, C46].

## 10 Evidence-Aware Decision Cases

Both cases use the rules of Section 5.6, not scores.

### 10.1 Short inspection mission (EXP11)

EXP11 evaluates three decisions; the declared grade D scenario choices are a 30 % reserve, leg targets from 40 to 100
per charge, and the inspection phases stop, hold and yaw [C23]. (A) On the scheduled 77 s inspection
mission, the Gemini 720is is compared with a Blueprint Oculus M750d and a Blue Robotics Ping360, a
scanning sonar of lower capability, each replayed from the native trace (Section 6.3) [C23].
Feasibility of $N$ legs per charge, with reserve $r$ and rated pack energy $E_{\mathrm{pack}}$,
requires

$$E_{\mathrm{leg}} \le \frac{(1 - r)\,E_{\mathrm{pack}}}{N}, \tag{21}$$

assessed with Eq. (16). (B) Acoustic and optical links are compared from the recorded per-state
durations of the cross-layer runs [C24]. (C) "L4-2H2V needs less propulsion than L8-HV in head-on
station keeping" is tested under four dynamics alternatives: the native run, steady allocation under
isotropic drag, the damping of von Benzon et al. (2022) and the inflow correction based on Lam et al.
(2023) [C25].

**Table 3.** Decisions of EXP11 under the evidence rules.

| Decision | Evidence-aware verdict | Condition or blocking evidence | Claim |
| --- | --- | --- | --- |
| Gemini 720is uses less energy than Oculus M750d | Not supported (nominally true) | Published ranges | [C23] |
| Ping360 uses less energy than both | Supported | At least 0.052 Wh below the Gemini | [C23] |
| $N$ legs per charge, $N$ from 40 to 100 | Indeterminate for every configuration | Payload-rail conversion; DVL typical value; Gemini step-up converter | [C23] |
| Optical link uses less modem energy than acoustic | Supported | [0.0108, 0.0111] against [0.0124, 0.0260] Wh | [C24] |
| L4-2H2V below L8-HV, head-on, 0.5 m/s | Supported under all four alternatives | Only if the current is known to be head-on | [C25] |
| L4-2H2V below L8-HV, head-on, 0.2 m/s | Not supported | Same alternatives | [C25] |

The nominal values rank the Gemini 720is below the Oculus M750d, but the published ranges do not
support that ranking, so an energy argument for the Gemini rests on nominal values alone [C23]. No
payload configuration can be certified for any leg target, and the result names the blocking
contributions [C23]. If a measurement put the payload-rail efficiency at 0.80–0.95, the Oculus would
be certifiable for 81–85 legs and the Ping360 for 88–91, while the Gemini would remain blocked; these
efficiencies state what a measurement would need to show, not evidence [C23]. Requiring grade A
evidence withdraws both Ping360 rankings, because the Oculus figure is a grade B family range and
the small propulsion differences between suites rest on grade B thruster tables and a grade D OCV
curve, and treating the dynamics strictly, with propulsion in [0.11, 1.50], leaves every leg target
INDETERMINATE [C23]. In the what-if one rail efficiency applies to every payload load, and the
declared-unknown ESC standby and tether interface are not part of the suite [C23]. The optical link
ranking holds for one geometry and traffic pattern [C24], and the layout ranking only when the
current is known to be head-on [C25].

### 10.2 60-minute inspection mission (EXP12)

EXP12 asks whether the evidence still qualifies a decision when the margins are tens of watt-hours
[C34]. The 10 Hz averaged-wrench replay of the 47 cycles (Section 8) differs from the native 100 Hz cycle by 2.0e-6 relative
[C34]. With a 30 % reserve, 186.5 Wh of the rated 266.4 Wh are available
[C34]. Each suite is assessed under three policies. *Nominal* uses the point values.
*Evidence-aware* uses the supported intervals of Section 5.6. *Strict* accepts grade B bounds only
and treats the dynamics strictly, with propulsion bracketed by 0.11 to 1.50 times the HoloOcean
value, an interval from the published resistance alternatives and the T200 inflow bias (Section 12),
not a distribution [C34, C35].

**Table 3b.** EXP12 with the 30Q proxy battery (`decision_case2.json`) [C34, C35].

| Suite | Terminal energy (Wh) | Nominal | Evidence-aware: supported lower bound (Wh) | Strict | Propulsion ×0.11 / ×1.50 (Wh) |
| --- | --- | --- | --- | --- | --- |
| Gemini 720is | 97.6 | PASS | 78.7, upper side open: INDETERMINATE | INDETERMINATE | 30.7 / 135.2 |
| Oculus M750d | 99.4 | PASS | 77.4, upper side open: INDETERMINATE | INDETERMINATE | 32.5 / 136.9 |
| Ping360 | 92.8 | PASS | 75.2, upper side open: INDETERMINATE | INDETERMINATE | 25.8 / 130.4 |

Nominally all three suites pass, in the order Ping360, Gemini, Oculus [C34]. Under the
evidence-aware policy no feasibility verdict can be certified, because the upper side stays open
[C34]. The blocking contributions are the unverified payload-rail conversion and the DVL active
power, open in every run, and, for the Gemini, its step-up converter and the supply conversion
[C34]. The Ping360 is supported as lower than both
multibeams, by at least 2.39 Wh and 1.04 Wh [C34]. The Gemini-against-Oculus ranking is not
supported: the nominal difference is 1.8 Wh in favour of the Gemini, and the published ranges of
16–27 W and 10–35 W overlap [C34]. Under the strict policy feasibility stays indeterminate and no
ranking is supported: propulsion is refused below grade B because its bus-voltage evidence is grade
C or D, so the supported lower bounds fall to 0–3.6 Wh [C34, C38].

The mission does not fail on the dynamics bracket. At 0.11 and 1.50 times the HoloOcean propulsion
the terminal energy is 26–33 Wh and 130–137 Wh, all within 186.5 Wh [C35]. The obstacle to
certification is the unverified conversion and the open loads, not the hydrodynamics [C35]. A rail
efficiency of 0.80, if a measurement showed it, would put the energy at 97–105 Wh [C35]. The two OCV
curves differ by 0.26–0.28 % in energy, yet their paired comparison returns RANKING_NOT_SUPPORTED for
each suite, the conservative outcome of the rule of Section 5.6 [C31, C38]. Propulsion remains
simulator-conditional throughout [C34].

**Answer to RQ4.** Yes, in the tested cases. Parameter-level provenance separated supported rankings
(Ping360, optical link, L4-2H2V at 0.5 m/s) from unsupported ones (Gemini below Oculus, L4-2H2V at
0.2 m/s) and from indeterminate requirements, and it named the contributions that block
certification [C23, C24, C25, C34]. In the 60-minute case no nominal PASS can be certified, and the
dynamics bracket shows that the hydrodynamics are not what blocks it [C34, C35]. Whether engineers
use such verdicts well has not been tested.

## 11 Comparison with Existing Approaches

### 11.1 Capabilities

Table 4 compares energy-modelling capabilities as stated in the sources we read [C40]. The vocabulary is *yes*, *partial*, *not stated* (the source read does
not say, which is not evidence of absence) and *not applicable* (outside the tool's scope); *no*
appears only where the authors state it [C40]. HoloOcean's sources reviewed describe no
electrical-energy model, which is not the same as having none [C40]. For UWSim and Stonefish no
primary source was read, so they are not rated [C40].

**Table 4.** Energy-modelling capabilities stated in the sources read (`docs/paper/COMPARATOR_MATRIX.md`) [C40].

| Capability | HoloEnergy | HoloOcean | Danielis et al. (2021) | LOTUSim-Energy | Gazebo / UUV Simulator | ns-3 UAN | DESERT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Propulsion power from thrust or effort | yes | not stated | partial | yes (form not stated) | partial (constant load) | not applicable | not applicable |
| Battery state | yes | not stated | partial | yes | yes | partial | not stated |
| Sensor and payload loads | yes | not stated | partial | not stated | yes | not applicable | not applicable |
| Communication energy | yes | not stated | yes | not stated | not stated | yes | yes (TX and RX only) |
| Energy feedback to dynamics or behaviour | yes | not stated | no | not stated | not stated | partial | not stated |
| Per-parameter provenance | yes (own scheme) | not stated | partial | not stated | not stated | partial | not stated |
| Uncertainty on energy | yes (intervals, sensitivity) | not stated | not stated | not stated | not stated | not stated | not stated |
| Comparison with measured energy or power | partial (no V3 or V4) | not applicable | no | not stated | not stated | not stated | not stated |

### 11.2 Reproduced model structures

Neither competing tool could be executed here, so their published model structures were reproduced on
the final missions. The state-machine structure of Danielis et al. (2021) assigns each subsystem a
fixed power per state,

$$E^{\mathrm{SM}} = \sum_s P_s\, t_s, \tag{22}$$

with $t_s$ the time spent in state $s$; the Gazebo-style structure charges a constant thruster load
while the thrusters are active. Both were calibrated on the calm-water transit, their best case, and
both reproduce it exactly [C27]. For the 0.4 m/s transit they give 0.52 and 0.55 Wh of propulsion
energy, against 5.10 Wh from the effort-based model; for station keeping in 0.5 m/s current they give
0.05 and 0.64 Wh, against 6.39 Wh, while communication energies are close (0.0241 against
0.0260 Wh) [C27]. This is a model comparison, not tool execution, and not an accuracy ranking [C27].

### 11.3 Trace-integration baseline (EXP13)

The constant-power structures discard the dynamics and are a weak baseline. EXP13 keeps what the
simulator provides: the per-actuator thrust of the same native 100 Hz traces, the same T200 table,
simple integration at the nominal 14.8 V and a constant avionics load [C36]. Over the ten native runs
with non-zero propulsion it gives 0.914 to 0.986 times HoloEnergy's propulsion energy, lower in every
run [C36]. The difference is the bus voltage, about 16.5 V in HoloEnergy against 14.8 V, and that
voltage follows the grade D placeholder OCV curve [C36]. Integrating the same thrust at the
recorded per-tick bus voltage reproduces HoloEnergy's propulsion energy (ratio 1.000000 in every
run), so the whole difference is the voltage; the spread across runs comes from the
thrust-dependent voltage sensitivity of the T200 table [C36]. The comparison therefore does not show that
coupling improves accuracy: most of the propulsion energy lies in the part both share, HoloOcean's
dynamics, and no measured energy exists to rank the two [C36]. The baseline cannot represent the
scheduled payload (EXP6 S5: 1.694 against 2.116 Wh), losses, derating, evidence ranges or verdicts
[C36].

**Answer to RQ5.** The constant-power structures cannot represent the effect of current on
propulsion but agree on communication energy [C27]. The trace-integration baseline reaches the same
order of propulsion energy, with a difference set by a placeholder bus voltage, and cannot represent
scheduled loads, losses or verdicts [C36]. The structural difference lies in the information that
accompanies an estimate: per-parameter provenance, bounds with open sides and dynamics evidence are
not stated in the sources reviewed [C40]. No comparison shows which estimate is closer to a physical
vehicle [C27, C36].

## 12 Sensitivity and Uncertainty

### 12.1 Surge resistance

EXP9 and EXP10 part 1 repeat the steady station-keeping allocation with two published BlueROV2
resistance descriptions in place of HoloOcean drag [C12]. The restrained loads of Gabl et al. (2021)
are compared with $\tfrac12\rho C_D A U^2$, and the damping identified by von Benzon et al. (2022)
through

$$X_u u + X_{uu} u|u| \quad \text{against} \quad \tfrac12\rho C_D A u^2 + m c u, \tag{23}$$

where the last term is the Unreal damping. The Gabl data give 0.11–0.22 times the HoloOcean
propulsion power, and the von Benzon damping, used only inside its identified range, gives 0.87–1.29
times (Figure FF2) [C12]. The references describe different vehicles and conditions and are mutually
inconsistent, so neither can serve as a validation reference [C12, C28].

![Figure FF2](../docs/figures/final/FF2_current_drag_models.png)

**Figure FF2.** Station-keeping propulsion power of the 8-thruster BlueROV2 Heavy against head-on
current under three mutually inconsistent published surge-resistance descriptions (steady
allocation, fixed pack voltage), with the native closed-loop values. Points beyond the identified
range or the clamp are omitted [C12].

### 12.2 Drag anisotropy

With the anisotropic damping identified for the Heavy, the sway-to-head-on cost ratio at 45° rises
from 1.20 to 1.77 [C8]. Excluding the trivial heave cases, the layout ranking within each horizontal
current direction is the same under both drag laws in 3 of 6 cases [C8]. The angle trade-off is
therefore reported by its direction only, and layout rankings within a current direction depend on
the drag law [C8].

### 12.3 Thruster inflow

The tow-tank series of Lam et al. (2023) gives thrust and current against the advance ratio

$$J = \frac{V_a}{n D}, \tag{24}$$

with advance speed $V_a$, rotational speed $n$ and propeller diameter $D$. Applied to head-on station
keeping, it indicates that the static tables under-predict propulsion by about 13–16 % at fixed thrust, with factors of
1.133 for L8-HV at $J = 0.139$ and 1.162 for L4-2H2V at $J = 0.165$; the 0.5 m/s layout ranking
survives the correction [C26]. The estimate assumes one tow-tank series (one command level, 14.8 V),
propeller similarity and axial inflow without hull wake; the tables keep grade B [C26].

### 12.4 Modem settings and allocator

Recomputing the recorded state durations for every published transmit setting, both interfaces
(RS-232, Ethernet) and both airtime bases (DESERT physical layer, device bitrate) gives a direct-link
share of 1.13–13.2 % of the transit energy, against 1.45 % as simulated (Figure FF5), so a modem
share has to name its setting, interface and airtime basis [C17]. The choice
among the three implemented allocators changes steady propulsion power by at most 0.13 %, for steady
pure-force cases within the clamp [C10].

![Figure FF5](../docs/figures/final/FF5_acoustic_share_sensitivity.png)

**Figure FF5.** Share of the acoustic modem (EvoLogics S2C M 18/34, direct link, 2 s period) in the
energy of the 0.2 m/s transit, recomputed from the simulated state durations for every published TX
setting, interface and airtime basis. RX and listening at the upper bound; 24 V conversion not
modelled [C17].

### 12.5 Robustness summary

**Table 5.** Conclusions under alternative defensible evidence.

| Conclusion | Alternative evidence | Outcome | Claim |
| --- | --- | --- | --- |
| Absolute station-keeping propulsion | Gabl et al.; von Benzon et al. | Scaled by 0.11–0.22 or 0.87–1.29 | [C12] |
| Angle trade-off | Anisotropic damping | Ratio at 45° from 1.20 to 1.77; direction reported only | [C8] |
| Layout ranking per horizontal current direction | Anisotropic damping | Same in 3 of 6 cases | [C8] |
| Static T200 tables | Inflow series of Lam et al. | Under-prediction of 13–16 % | [C26] |
| L4-2H2V below L8-HV, head-on, 0.5 m/s | Four dynamics alternatives | Supported | [C25, C26] |
| L4-2H2V below L8-HV, head-on, 0.2 m/s | Four dynamics alternatives | Not supported | [C25] |
| Allocator choice | Three allocators | At most 0.13 % | [C10] |
| Acoustic modem share | Settings, interface, airtime basis | 1.13–13.2 % | [C17] |
| Optical below acoustic | Published power ranges | Supported | [C24] |
| Gemini below Oculus | Published power ranges | Not supported | [C23] |
| Ping360 below both | Published power ranges | Supported | [C23] |
| Feasibility of the 60-minute mission | Propulsion ×0.11 to ×1.50 | Within 186.5 Wh in every case; still not certifiable | [C34, C35] |
| 60-minute mission energy | 30Q proxy instead of the placeholder OCV | 0.26–0.28 %; no ranking supported | [C31, C38] |

**Answer to RQ6.** Under the alternatives tested, the advantage of L4-2H2V in 0.5 m/s head-on
current, the advantages of the optical link and of the Ping360, and the insensitivity to the
allocator remain [C10, C23, C24, C25], and the 60-minute mission fits the budget across the
dynamics bracket [C35]; the accounting closure is an implementation property [C2].
Absolute propulsion energies, 3 of the 6 non-trivial layout rankings, the Gemini-below-Oculus ranking
and the 0.2 m/s layout ranking do not [C8, C12, C23, C25]. The angle trade-off is reported only by its
direction, and the modem share only with its settings [C8, C17]. All alternatives are published,
not validated, models or data [C25].

## 13 Discussion and Threats to Validity

### 13.1 What the methodology adds

The method does not produce a more accurate number; it qualifies the number. In the 77 s case the
nominal values would have supported an energy argument for one sonar that the published ranges do
not support, and a nominal estimate would have answered every leg target that the evidence leaves
indeterminate [C23]. In the 60-minute case all three suites pass nominally with margins of tens of
watt-hours, yet none can be certified, and the result names the unverified conversion and the open
loads as the obstacle, not the hydrodynamics [C34, C35]; an indeterminate verdict thus becomes a
measurement request. Separating electrical and dynamics evidence prevents a high grade-B share from
being read as accuracy when propulsion dominates [C22]. HoloEnergy adds loads, losses, evidence and
verdicts around the shared simulator dynamics, not accuracy [C36]. The method has been exercised
only with HoloOcean and DESERT, on two HoloOcean vehicle classes, the second as a coupling
demonstration [C37]; the application runs used only the BlueROV2 and no DESERT [C46].

### 13.2 Threats to validity

- **No physical validation.** V0 and V1 are met for the tested domain, V2 only partly and for
  sub-models, and V3 and V4 are absent [C28]; the measured-data search found no source that supports
  V3 or V4 for the BlueROV2 case [C39].
- **Simulator-conditional propulsion.** Propulsion takes up to 100 % of mission energy and follows
  the simulator's dynamics [C22], including the 60-minute mission [C34]. Isotropic drag at the centre
  of mass of a decoupled, neutrally buoyant body produces the equality of three layouts and zero
  still-water propulsion [C5, C12]; ground-referenced damping is part of transit resistance [C13];
  the published alternatives disagree with each other [C12]. The TorpedoAUV run is outside the
  backend check, and its thrust-speed relation is HoloOcean's [C37].
- **Sensitivity method.** The analyses are one-at-a-time and deterministic, the offline resistance
  comparison uses steady allocation at a fixed pack voltage, and the dynamics bracket is an interval,
  not a distribution [C12, C28, C35].
- **Thruster data in inflow.** The bollard T200 tables are graded representative (B), and the inflow
  bias is quantified from one tow-tank series at one command level and one voltage [C26]; a stricter
  reading would grade the tables lower.
- **Battery.** The default open-circuit curve is a grade D placeholder with an SOC-0 point
  inconsistent with the rated capacity [C16], and the resistance is a cell-derived proxy. The 30Q
  curve is a grade C proxy: cell data at 25 °C for fresh cells, without hysteresis, ageing,
  interconnect or BMS effects, for a pack whose cell identity is implied, not proven [C31]. The L1/L0
  and EXP13 differences reflect the bus voltage seen by the thruster tables [C15, C36]. Thermal
  behaviour is not evaluated.
- **Conservatism of the voltage-grade rule.** Runs that differ in the battery model support no
  ranking when either curve is grade D, even where the effect is 0.26–0.28 %; the rule errs towards
  withheld rankings [C31, C38].
- **Electrical gaps.** A rail without an efficiency is charged at 1.0, so the energy of its loads is
  a lower bound [C30]. The payload-rail conversion, the sonar's step-up converter and the modem's
  24 V conversion are unconfigured [C14, C17, C23, C34], ESC standby power is unknown [C12], and modem
  receive and listening powers are published upper bounds [C17].
- **Experimental design and scenario choices.** The native runs are deterministic, with one
  controller using ground truth. The cross-layer runs use one geometry, one traffic pattern and one
  seed per strategy [C18]. EXP12 repeats one recorded cycle at 10 Hz [C34]. Phase schedules, layouts
  other than L8-HV, reserves, leg targets and the EXP12 payload schedule are grade D scenario choices
  [C14, C23, C34].
- **Construct validity of the grades and the interfaces.** The grades are a convention, not a
  validated uncertainty metric [C4], and their usefulness to engineers has not been tested with
  users; no usability study of the web application was performed [C33].
- **Native execution and the application.** The EXP15 runs are demonstrations on one workstation;
  two identical repeats show determinism there, not across machines [C46, C47]. The controller gains
  are a policy, drift speeds follow HoloOcean's absolute-velocity damping, and the ready scenarios'
  waypoints are unverified; the seabed survey met an obstruction [C42, C45, C48]. Derating was shown
  only under an imposed current limit [C44, C46]. DESERT is not attached to native runs, the
  HoveringAUV was not run natively, manual piloting was tested only with synthetic commands, and the
  application cannot express a forward-only thruster [C41, C42].
- **Reproducibility.** The patched HoloOcean build is not distributed, the 100 Hz traces are not yet
  deposited, and the cross-layer reports record later commits (Section 8). Every EXP15 run records
  uncommitted changes; the launcher checks ran before the execution layer was committed [C43, C46].

## 14 Conclusion

We presented an evidence-aware mission-energy modelling framework for configurable marine robots,
in which each parameter carries a graded evidence record and unsupported bounds stay open. Implemented with HoloOcean and
DESERT, its accounting closes to a worst relative error of 2.5e-13 [C2], and its backend check
exposed a drag-units defect in HoloOcean 2.3.0 [C1]. Missions defined in a local application run
natively in HoloOcean with the energy limits acting on the motion; nine such runs on four worlds
demonstrate the integration, not its accuracy [C44, C46].

The answers to the research questions are conditional on the simulator. The accounting is closed and
traceable, which is evidence at levels V0 and V1 (RQ1) [C2, C3, C28]. Current has the largest effect
on propulsion, geometry decides feasibility, and several geometric effects are properties of the
simulated body (RQ2) [C5, C6, C11, C12]. Phase scheduling saves 33 % and 10 % of transit energy, and
the modem share spans 1.13–13.2 % across settings, each with a stated evidence condition (RQ3) [C14,
C17]. Provenance separates supported, unsupported and indeterminate decisions and names the blocking
evidence, in a 77 s and a 60-minute mission (RQ4) [C23, C24, C25, C34]. Constant-power structures
cannot represent the effect of current on propulsion, and a trace-integration baseline reaches the
same order of propulsion energy but carries none of the evidence (RQ5) [C27, C36]. Absolute
propulsion and several rankings change under published alternatives, while some rankings and the
feasibility of the 60-minute mission survive them (RQ6) [C8, C12, C25, C35].

Physical validation remains open: V3 and V4 are absent [C28, C39]. They need measured electrical
data from a vehicle, for example logged pack current with the corresponding thruster commands, and a
hold-out mission. A measured payload-rail efficiency would address the blocking contribution common
to both decision cases [C23, C34].

## Data and code availability

The code, the evidence registry, the final results (per-run summaries, downsampled traces,
verification outputs), the figures with their plotted data and the environment record are in the
HoloEnergy repository (branch `feature/provenance-aware-energy-framework`). The native results come
from commit 81b91ea and the cross-layer run from commit b73ae9f; EXP12, EXP13 and EXP14 record
clean commits 1d26698, 116d701 and dcbc38b. The 100 Hz traces are not in the
repository; each summary records their SHA256, rerunning the recorded commit regenerates them, and an
archive has been prepared but not yet deposited. The patched HoloOcean build is not distributed; the
patch, the build procedure, the binary hashes and the backend check are in the repository. EXP15 is
summarised in `experiments/results/native_app/` (`tools/summarise_native_runs.py`) from the copied
run reports and provenance files; the per-tick rows are represented by their SHA256 only. The
application runs record commits 5b98bfc, eb926d3 and 0c42e12, and the launcher checks 2f702c8, all
with uncommitted changes [C46].

## References

Sources were checked as recorded in `docs/paper/RELATED_WORK_VERIFICATION.md`,
`docs/paper/COMPARATOR_MATRIX.md` and `docs/literature/`. The reading level is marked where it is not
the full text.

- Blattnig, Green, Luckring, Morrison, Tripathi, Zang, 2008. Towards a credibility assessment of
  models and simulations. 10th AIAA Non-Deterministic Approaches Conference. NASA NTRS 20080015742.
  *(NTRS record read; full text not verified)*
- Blue Robotics, 2019. T200 Public Performance Data 10–20 V (September 2019). Manufacturer dataset.
- Bore, Sufan, Rodriguez-Martinez, Troni, 2025. Toward 6-DOF autonomous underwater vehicle
  energy-aware position control based on deep reinforcement learning: preliminary results.
  arXiv:2502.17742. *(abstract only)*
- BYU FRoSt Lab. HoloOcean v2.3.0 source code. https://github.com/byu-holoocean/HoloOcean
- De Carolis, V., Lane, D.M., Brown, K.E., 2014. Low-cost energy measurement and estimation for
  autonomous underwater vehicles. OCEANS 2014, Taipei. doi:10.1109/OCEANS-TAIPEI.2014.6964490
- De Carolis, V., Brown, K.E., Lane, D.M., 2018. Runtime energy estimation and route optimization for
  autonomous underwater vehicles. IEEE Journal of Oceanic Engineering 43(3), 608–619.
  doi:10.1109/JOE.2017.2707261
- e Silva Gomes, L., Drews-Jr, P.L.J., 2025. Navigating the sim-to-real gap: a critical analysis of
  underwater robotics simulators. IEEE International Conference on Advanced Robotics (ICAR).
  doi:10.1109/ICAR65334.2025.11338622 *(keyword search only)*
- Edwards, C.D., 2022. Towards an intelligent energy monitoring system for autonomous underwater
  vehicles. MS thesis, Virginia Tech. http://hdl.handle.net/10919/110316
- Danielis, P., Parzyjegla, H., Mohamed Ali, M.A., Sill Torres, F., 2021. Simulation model for energy
  consumption and acoustic underwater communication of autonomous underwater vehicles. WMU Journal of
  Maritime Affairs 21, 89–107 (issue 2022, published online 2021). doi:10.1007/s13437-021-00253-z
- EvoLogics GmbH, 2017. S2C M Series Product Information (December 2017). Manufacturer document.
- Galvao, J.R., Gotz, J.D., da Silva, V.P., Bauer, V., Correa, F.C., 2026. Experimental dataset of
  series-connected INR18650-30Q lithium-ion cells under CC-CV charging and resistive discharge cycles.
  IEEE DataPort. doi:10.21227/f7ax-s197 *(dataset page only; data not accessed)*
- Gabl, R., Davey, T., Cao, Y., Li, Q., Li, B., Walker, K.L., et al., 2021. Hydrodynamic loads on a
  restrained ROV under waves and current. Ocean Engineering 234, 109279.
  doi:10.1016/j.oceaneng.2021.109279
- Gazebo Sim, n.d. Battery. Gazebo Sim API reference, version 8.
  https://gazebosim.org/api/sim/8/battery.html (accessed November 2026).
- Grosset, J., Dubromel, M., Lechene, H., Arzel, Q., Buche, C., 2026. LOTUSim-Energy: a maritime
  simulator for human-drone interaction in autonomous offshore operation & maintenance.
  arXiv:2609.17124. Code: https://github.com/IRL-Crossing-CNRS/LOTUSim-Energy *(paper read in full;
  code read in part)*
- Hydromea, n.d. LUMA 250LP datasheet, version V1.241007. Manufacturer document.
- Lam, J., Chen, A., Bennett, A., Triantafyllou, M., 2023. Propeller characterization testing of a
  Blue Robotics T200 thruster. OCEANS 2023, Limerick. doi:10.1109/OCEANSLimerick52467.2023.10244513
- Lidtke, A.K., Linton, N.P., Wright, H.L., Turnock, S.R., Downes, J., 2021. End-to-end efficiency
  quantification of an autonomous underwater vehicle propulsion system. Ocean Engineering 234,
  109223. doi:10.1016/j.oceaneng.2021.109223
- Lv, J., Jiang, B., Wang, X., Liu, Y., Fu, Y., 2020. Estimation of the state of charge of lithium
  batteries based on adaptive unscented Kalman filter algorithm. Electronics 9(9), 1425.
  doi:10.3390/electronics9091425
- NASA, 2024. NASA-STD-7009B, Standard for Models and Simulations. Office of the NASA Chief
  Engineer, approved 5 March 2024. *(sections read, including the definitions)*
- ns-3 project, n.d. UAN Framework: AcousticModemEnergyModel. ns-3 Model Library.
  https://www.nsnam.org/docs/models/html/uan.html
- Oberkampf, W.L., Trucano, T.G., 2002. Verification and validation in computational fluid
  dynamics. Progress in Aerospace Sciences 38(3), 209–272. *(read in sections as Sandia report
  SAND2002-0529)*
- Potokar, E., Ashford, S., Kaess, M., Mangelson, J.G., 2022. HoloOcean: an underwater robotics
  simulator. IEEE International Conference on Robotics and Automation (ICRA).
  doi:10.1109/ICRA46639.2022.9812353 *(bibliographic record from the evidence registry; full text
  not re-read for this draft)*
- Potokar, E., et al., 2024. HoloOcean: a full-featured marine robotics simulator for perception
  and autonomy. IEEE Journal of Oceanic Engineering 49(4), 1322 ff. doi:10.1109/JOE.2024.3410290
  *(vehicle sections and keyword search)*
- Romrell, B., Austin, A., Meyers, B., Anderson, R., Noh, C., Mangelson, J.G., 2025. A preview of
  HoloOcean 2.0. arXiv:2510.06160. *(abstract)*
- Sherlock, B., Morozs, N., Neasham, J., Mitchell, P., 2022. Ultra-low-cost and ultra-low-power,
  miniature acoustic modems using multipath tolerant spread-spectrum techniques. Electronics 11(9),
  1446. doi:10.3390/electronics11091446
- Song, H., Lee, S., 2023. Study on the systematic design of a passive balancing algorithm applying
  variable voltage deviation. Electronics 12(12), 2587. doi:10.3390/electronics12122587
- Syntakas, S., Vlachos, K., 2026. Ocean current-harnessing stage-gated MPC: monotone cost shaping and
  speed-to-fly for energy-efficient AUV navigation. arXiv:2602.00823. *(abstract only)*
- Toso, G., Favaro, F., 2017. `uwphysical.cpp`, version 1.1.0. DESERT Underwater, SIGNET Lab,
  University of Padova. https://github.com/signetlabdei/DESERT_Underwater *(source file)*
- Tun, Huang, Preece, 2026. Energy-optimal linear quadratic tracking control for unmanned underwater
  vehicles in offshore aquaculture fish net-pen visual inspection. International Journal of Robotics
  Research. doi:10.1177/02783649261453998
- UUV Simulator, n.d. `gazebo::CustomBatteryConsumerROSPlugin`, uuv_gazebo_ros_plugins. Class
  documentation, https://uuvsimulator.github.io *(authors not verified)*
- von Benzon, M., Sørensen, F.F., Uth, E., et al., 2022. An open-source benchmark simulator: control
  of a BlueROV2 underwater robot. Journal of Marine Science and Engineering 10, 1898.
  doi:10.3390/jmse10121898
