# Verification and validation framework (reviews I-08, G-13; revised 2026-11-24)

Terminology follows the sources that were actually read; `VV_SOURCES_READ.md` gives, per source,
what was read (sections and pages), what was not, and the wording rules used here. Read in part:
Oberkampf and Trucano 2002 (Sandia report SAND2002-0529), NASA-STD-7009B (2024), Blattnig et al.
2008; Sargent was read through two Winter Simulation Conference papers, not the 2013 journal paper.
Not read, and therefore not cited: ASME V&V 20, ASME V&V 10, Oberkampf and Roy 2010, Roy and
Oberkampf 2011.

## Five evidence levels

The levels are reported separately. They are never summed into a score (NASA-STD-7009B p. 63).

| Level | Name | Question | Counts when |
| --- | --- | --- | --- |
| V0 | Implementation verification | Are the equations implemented as written, and are the solution errors controlled for the runs used? | Tests, conservation identities, independent recomputation, timestep audit. Evidence for the domain tested, never proof; regression tests show stability, not correctness |
| V1 | Input traceability | Does each parameter come from a stated source, with units and transcription checked? | Parameter-to-record links with a grade capped by the relation to the device. Manufacturer tables are vendor-supplied inputs |
| V2 | Component or subsystem comparison with measured data | Does a sub-model agree with measurements of the component (or a justified analogue)? | The data were not used to set the parameters and the tolerance was fixed beforehand. Otherwise the activity is calibration |
| V3 | Vehicle-level comparison with measured power or energy | Does the whole electrical model agree with measured vehicle power or energy? | Measured V × I or Wh of the modelled vehicle (or a justified analogue) in stated conditions, with uncertainty |
| V4 | Independent mission-level hold-out validation | Does the model agree with mission data that were not used for any parameter? | A hold-out mission; "prediction" is reserved for conditions outside the validated domain |

## Mapping of the HoloEnergy evidence

| Activity | Level | Result | Limits |
| --- | --- | --- | --- |
| Automated tests (394 at the time of writing), including a regression test for each review finding | V0 code verification | Pass | Stability of the implementation; checks against its own equations |
| `verify_final_energy.py`: recomputation of every energy from the 100 Hz traces | V0 code verification | 36/36 runs, worst relative error 2.5e-13 | Same power model: detects accounting errors, not model-form errors |
| Bus energy = sum of categories; OCV work = bus + losses; cross-layer bus = modem adapter | V0, couplings and accounting | Closed to ≤ 1e-15 Wh | Identities of the model |
| Chain closure (requested to applied wrench) | V0, couplings | Residual < 1e-4 N per tick | Dynamics are owned by the simulator |
| EXP11 replay of the native mission (energy-only backend) | V0, determinism | Relative difference 0.0; the 10 Hz wrench-averaged replay used in EXP12 differs from the native 100 Hz cycle by 2.0e-6 | Valid when the payload does not feed back (no derating) |
| EXP1 backend check (patched against unpatched HoloOcean) | V0 of the simulator backend: is the declared drag equation applied? | PASS 1.000000 / FAIL ×0.0100 | Does not validate the drag coefficients |
| Timestep audit at 20-200 Hz | V0 solution verification | 100 Hz used; 20 Hz rejected | Simulator integrator |
| Parameter audit (54 records plus the 2026-11 additions), unit conversion, stale-link detection | V1 | Every final parameter traced to a record with location | Not "validated parameters" |
| Rail, battery and component tests (`test_rails.py`, `test_battery_30q_proxy.py`, `test_hardware_library.py`) | V0 and V1 | Pass | |
| 30Q cell-level OCV: Song and Lee 2023 Table A1 checked against Lv et al. 2020 Table 2 | V1, with a cross-source check of the cell data | Largest difference 0.036 V per cell (SOC 0.056), about 0.002 V at SOC 0.5 | Cell, not pack; 25 degC; fresh cells. The pack's cell identity is implied, not proven, so the curve is a proxy (grade C) |
| EXP9: HoloOcean surge resistance against published BlueROV2 measurements | Comparison with measurements of an analogous system (NASA admits such a referent); the result is unfavourable and unquantified | Restrained-load data give 0.11-0.22×; identified damping 0.87-1.29× | Different vehicles and conditions; the references disagree by 6-9×. **No validation is claimed** |
| Lam et al. 2023 tow-tank series | Input evidence for a sensitivity case | About +13-16 % power at fixed thrust (EXP10 part 5) | One command level, one voltage, no uncertainty |
| Tun et al. 2026 | Not a comparison with measurements of the system | Energy reconstructed from the static T200 curve | Parameter comparison only |
| EXP10: drag model, modem settings, allocator, anisotropy, inflow | Sensitivity analysis | See C8, C10, C12, C17, C26 | One-at-a-time, deterministic |
| EnergyReport intervals (published ranges; open sides kept open) | Uncertainty characterization by interval propagation | Per run | First order; propulsion excluded unless a dynamics range is supplied. **Not** uncertainty quantification: no distributions, no ensemble |
| EXP11 and EXP12 decision cases | Decision analysis under evidence uncertainty (sensitivity-based) | Verdicts under nominal, evidence-aware and strict policies | Scenario choices are grade D and declared |
| EXP13 trace-integration baseline | Structure comparison | Same HoloOcean traces and T200 curve, simple integration: propulsion 0.914-0.986 of HoloEnergy's | Not an accuracy ranking: no measured energy exists |
| EXP14 TorpedoAUV cruise | V0 of the coupling on a second dynamic class | Runs; electrical models all grade C | The drag of this agent is not covered by the backend check |
| Vehicle-level energy against a measured vehicle | **V3: absent** | No measured BlueROV2 mission energy found | Main limitation |
| Hold-out mission | **V4: absent** | None | |

Measured data found by the 2026-11 search (`docs/literature/measured_data_and_positioning_2026_11.md`)
could support only V2 for sub-models: a 4S 30Q cell discharge dataset (Galvao et al. 2026, behind a
login, not accessed), modem current per mode (Sherlock et al. 2022), thruster V × I at advance
speed for a custom thruster (Lidtke et al. 2021). None supports V3 or V4 for the BlueROV2 case.

## Consequences for the claims

- Nothing in this work is called validation. EXP9 is a comparison with an analogous system and its
  result is unfavourable.
- "Verified within the tested domain; no errors detected" is the strongest V0 statement. The checks
  do not test agreement with physical reality.
- Manufacturer tables used as inputs are input pedigree. Agreement with them is calibration, not
  validation, whatever the size of the agreement (inferred from the independence rules of
  Oberkampf and Trucano, Guideline 4).
- One-at-a-time sensitivity runs and interval propagation are "sensitivity analysis" and
  "uncertainty characterization", not "uncertainty quantification".
- The contribution is a verified, evidence-traceable modelling method with simulator-conditional
  case studies. Physical validation is future work and needs measured electrical data from a
  vehicle (V3) and a hold-out mission (V4).
