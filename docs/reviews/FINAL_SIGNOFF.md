# Final sign-off

## Manuscript revision: the application as a mission-energy benchmark (2026-12-01, HEAD 14ca7fe)

**Verdict unchanged: NOT READY for submission.** No new physical evidence exists; V3 and V4 remain
absent. This revision supersedes the "What remains" list of the update below where they differ.

What changed, following the author's decisions (the application is a contribution, in particular
the benchmark; scientific register; no redundancy; no local paths; fix errors):
- Contribution 10 and a new RQ7: a reproducible mission-energy benchmark (fixed BlueROV2 Heavy
  configuration, four ready scenarios in four HoloOcean worlds, closed-loop native execution with
  power limits acting on the applied thrust, eight acceptance tests with quantitative criteria,
  per-run reports with provenance). Abstract and conclusion aligned.
- Sections 6.5 and 9.8 rewritten as method, criteria, results and interpretation (Tables 5 to 7:
  scenarios, acceptance tests, accepted benchmark runs); interface description, chronology and run
  identifiers removed from the prose (identifiers are in `experiments/results/native_app/`). The
  failed starts are one sentence in threats to validity.
- Seabed survey: the corrected scenario (lanes x = 35 to 50 m) completed with every phase on arrival
  (20261201-201806-876ec9: 274.27 s, 13.082 Wh); the obstructed runs with lanes to x = 55 m appear
  only as the reason for the revision and in the repeatability pair. All four presets are marked
  verified by an accepted run (preset edits are uncommitted, made outside this revision).
- Claims: C32 corrected to the current library (63 items: 39 components, 13 modems, 7 actuators,
  4 batteries; 8 paper, 43 manufacturer, 31 upper-bound or proxy); C33 aligned with Section 4.6
  (HTTP endpoint, terminal energy only, no offline analysis in the interface); C41, C43, C44, C46,
  C47 and C48 rewritten for the benchmark (numbering kept). Rewritten wording recorded in "Claims
  removed or rewritten".
- Errors fixed in the manuscript: the data-availability commits of EXP11-EXP14 (now 0c134b4,
  5d17042, db37290, dcbc38b, as recorded in the result files); Section 8 said EXP1-EXP11 were fixed
  beforehand (only EXP1-EXP10 were).
- Redundancy: the robustness table (former Table 5) removed because every row restated a result
  of Sections 10 and 12; repeated statements on validation, grades, dynamics share, conversion gaps
  and the battery placeholder reduced to one place each with cross-references. Length 14,734 to
  13,655 words (plain word count of `paper/manuscript.md`, tables and references included);
  abstract 284 to 245 words.

What remains (author):
- Length is about 150 words above the 13,500 target.
- Resolved 2026-12-01: the acceptance tests and the four scenarios were rerun from clean commit
  72a8c28 and the default inspection mission twice from 50041b2 (`tools/run_benchmark.py`,
  `runs/` now git-ignored). All eight tests pass, every scenario is accepted, and every value equals
  its development run (spread 0 Wh); Table 7 and C43-C47 cite the clean runs, and C48 cites the
  corrected seabed run together with its clean repeat.
- The run criteria and the station-keeping spread tolerance (1.0 N after a first 0.64 N failure
  against 0.5 N) were fixed after the development runs; the clean rerun applied them unchanged, and
  the paper says so.
- Not shown: physical validity, another machine, DESERT in native runs, a physical gamepad,
  forward-only thrusters, the HoveringAUV natively, a benchmark run that reaches the power limit
  without an imposed test limit.

---

## Manuscript update: native mission execution and the application (2026-12-01, HEAD 4f9f291)

**Verdict unchanged: NOT READY for submission** until the author decisions below and those of
round 3 are taken. No new physical evidence exists; V3 and V4 remain absent.

What changed:
- New EXP15 and claims C41-C48 (`docs/paper/CLAIM_EVIDENCE_MATRIX.md`): the application (C41), the
  native mission-execution layer (C42), eight launcher checks (C43 drag balance within 1.4 %,
  C44 derating under an imposed 1.5 A limit, C45 HoloOcean drift at 0.63 x the current), nine
  application runs with reports on four worlds plus six failed starts (C46), two identical repeats
  (C47) and an obstruction in the seabed-survey scenario (C48).
- Evidence: `experiments/results/native_app/` (copied reports and provenance, launcher-check
  outputs, `native_app_runs.{json,md}`), built by `tools/summarise_native_runs.py`;
  `tests/test_native_app_summary.py` (3 tests) checks that the table is reproduced.
- Manuscript: abstract, contribution 10, Section 4.6 rewritten (the application now runs only
  HoloOcean; C33 wording corrected to terminal energy), new Sections 6.5 and 9.8 (Table 6), EXP15 in
  Section 8 and Table 1b, threats, conclusion, data availability. About +1.3k words (13.1k to
  14.4k by a plain word count, tables included).
- Error found and corrected in the text, kept in the matrix for the record: C33 said energy-only
  runs start in the browser and that 11 browser tests compare terminal and category energy; since
  0c42e12 the interface starts only HoloOcean runs, the equality test uses the HTTP endpoint and
  asserts terminal energy only, and the browser suite has 35 tests (all pass at 4f9f291).

What remains (author):
- Whether the execution layer and application count as contribution 10 or as a software artefact.
- Length: the paper is longer again; candidate cuts are listed in the update report.
- EXP15 runs record uncommitted changes and the launcher checks ran with `holoenergy/native/`
  untracked. A clean rerun from a tagged commit (one instance, no sonar) would remove this caveat.
- The seabed-survey waypoints meet an obstruction in OpenWater (C48); the preset should be fixed or
  its run left out of any energy comparison. `docs/ui_quickstart.md` is out of date (C41).
- Not shown: physical validity, another machine, DESERT in native runs, a physical gamepad,
  forward-only thrusters, the HoveringAUV natively, a run that reaches the power limit without an
  imposed test limit.

---

## Round 3: rails, battery proxy, library, application, decision case 2 (2026-11-25)

**Verdict: READY WITH LIMITATIONS for the software and its documentation; NOT READY for
submission** until the author decisions below are taken. No vehicle-level (V3) or mission-level
(V4) comparison with measured energy exists, and none can be produced in software.

Three independent reviews ran on the round-3 work: physics/electrical/framework, web application
and API, provenance/V&V/reproducibility. The hostile manuscript review was skipped at the author's
request.

| Review | Findings | State | Regression tests |
| --- | --- | --- | --- |
| Physics, electrical, generic framework | 3 blockers, 8 major, 3 minor, 1 suspected | Fixed: ranged or unmatched efficiency records no longer verify a rail; an unverified propulsion efficiency opens the upper side; `min_grade` refuses grade-D actuator energy in feasibility; legacy hotel components are on the hotel rail; conversion loss is graded per rail; `user_component` caps grades by relation, needs a DOI or URL for published sources and never yields a zero-width interval; OCV temperature curves make the OCV link stale; an L0 pack cannot support a voltage-driven ranking; a converter's efficiency applies only to the loads it serves; pre-flight reports grade-D actuators and hotel loads and clipped thrust | `tests/test_round3_evidence.py` (14; of the first 13, 12 fail on the pre-fix code and the control passes on both) |
| Web application and API | 1 blocker, 7 major, 7 minor | Fixed: mission thrust arrays follow the actuator count; stale renders dropped; focus kept; one live poller; non-finite telemetry; plain-language errors; background run jobs; YAML aliases refused; displayed values come from the API; supply filter; focus ring; narrow layouts; server hardening | `tests/test_dashboard_api_hardening.py` (26), 11 new browser tests in `tests/test_ui_playwright.py` |
| Provenance, V&V, reproducibility | 6 major, 10 minor | Fixed in the documents (C28 V2 not met, C31 table origin, C34 wording, EXP11-EXP14 commands, archive verifier bundled, baseline attribution shown by a recorded-voltage control) | Tests for the C31 and C32 numbers |

Results after the fixes, all from clean trees: EXP11 (0c134b4), EXP13 (db37290), EXP12 (5d17042).
The feasibility verdicts and the evidence-aware rankings are unchanged. Two strict results
changed and the claims say so: under `min_grade="A"` EXP11 withdraws both Ping360 rankings (C23),
and under the strict policy EXP12 refuses propulsion below grade B, so its supported lower bounds
fall to 0-3.6 Wh (C34). The trace-integration baseline at the recorded bus voltage reproduces
HoloEnergy's propulsion energy (ratio 1.000000), so the 0.914-0.986 spread is the voltage (C36).

Full suite: 458 passed. The manuscript (`paper/manuscript.md`) is revised against C1-C40; it is
about 26 % longer than before and needs a length cut by the author.

Known limits that remain:
- The 30Q OCV curve is a cell-level proxy (grade C); the default battery keeps the grade D
  placeholder.
- The voltage-grade rule is conservative: it costs rankings whose physical effect is 0.26-0.28 %.
- EXP12 compares bus (terminal) energy with 70 % of the rated pack energy; on the usable OCV work
  above cutoff the available energy would be about 178.5 Wh instead of 186.5 Wh (reviewer
  estimate), which changes no verdict.
- TorpedoAUV (EXP14): HoloOcean clamps its thrust to 100 N and applies none when surfaced; the
  adapter does not flag either case (not exercised by the 15 N submerged run).
- Not done: real-sensor to HoloOcean-sensor mapping and HoloOcean scenario import in the web
  application; `dashboard/api.py` is 878 lines (above the 800-line guideline).

Author decisions:
- deposit the trace archive (`dist/holoenergy_final_traces.zip`, verifier included, no licence
  chosen);
- the Galvao et al. 2026 30Q dataset (login) and the OpenEI MHKDR bags;
- the upstream HoloOcean drag issue (short text in `docs/holoocean_drag_issue_draft.md`);
- the merge to `main`.

---

## Generality and V&V phase (2026-11-18, HEAD after bce982b)

**Verdict: NOT READY for submission.** The work is close to READY WITH LIMITATIONS. The items below
that are marked partly are what remains.

| Gate item (brief §42) | State | Evidence |
| --- | --- | --- |
| I-02 resolved (decision relevance) | yes, in software; still contested | EXP11 (C23–C25): a nominal ranking the evidence does not support; certification blocked by named contributions; grade (`min_grade`) and strict-dynamics policies change verdicts. Reviewer 5 still finds the case narrow (0.02–0.05 Wh margins on a 2 Wh mission); the policies were added after that review and have not been re-reviewed. |
| Formal V&V added | yes | VERIFICATION_VALIDATION_FRAMEWORK.md; EXP9 relabelled as an external consistency check (R4-08) |
| T200 inflow judgement resolved | yes | Grade B kept. Bias quantified at +13–16 % at fixed thrust (C26, R2-01). Lam et al. 2023 is insufficient for an inflow-aware model. |
| Battery placeholder reduced or excluded from the main conclusions | excluded | No 30Q OCV data are available (the download needs the author's decision). No endurance claim; C15 and C16 carry the caveat. |
| Hydrodynamic evidence treated explicitly | yes | `dynamics_evidence` reported apart from the electrical grades (C22); `dynamics_policy="strict"` |
| Related work verified | partly | Comparators read in full (Danielis, LOTUSim-Energy, Tun, Lam). Reviewer 1: prior art in the local library not discussed (R1-05) and references missing for headline records (R1-02). |
| Existing-tool comparison complete | yes, as a model comparison | COMPARATOR_MATRIX.md, C27. Tool execution was not possible; reviewer 1 asks for less general wording (R1-04). |
| Custom robot configurability demonstrated | yes | Builder API, 5- and 7-actuator robots, user evidence (C21); 363 tests |
| Paper-critical outputs reproducible | partly | Offline chain byte-identical (reviewers 3 and 6); clean provenance stamps. The patched HoloOcean binary and the 100 Hz traces are not deposited (archive ready, upload is the author's decision). |
| Hostile reviewer has no fatal finding fixable in software/evidence | partly | R5-01 (no measurement) needs data. R5-02 and R5-03 were addressed in software after the review and need a re-review. |

## Remaining before READY WITH LIMITATIONS

1. Related work (R1-05): read and position De Carolis 2018, Potokar 2024 (JOE), the HoloOcean 2.0
   preview, the ICAR 2025 survey and parameter-pedigree schemes. Add the missing references (R1-02)
   and the Oculus and Ping360 records to the audit (R1-03).
2. Re-review the decision case with the grade and dynamics policies (reviewers 3 and 5). Add a
   headroom column for each leg target (R3, minor).
3. Optional: a per-rail converter model (R3-02), so that 5 V loads and pack-voltage loads can carry
   different efficiencies.
4. Author decisions:
   - deposit the trace archive (`tools/make_trace_archive.py`);
   - download the 30Q OCV dataset;
   - obtain a measured mission-energy dataset (OpenEI MHKDR 646, 18 GB of ROS bags, battery topics
     unverified);
   - the upstream HoloOcean issue;
   - the merge to `main`.

---

## Previous sign-off (hardening phase, 2026-11-13)

**Verdict: NOT READY for submission.** Drafting the manuscript may start, restricted to
`docs/paper/CLAIM_EVIDENCE_MATRIX.md`.

The verdict is not forced towards READY. The software, its verification and the provenance layer
meet the bar. The paper does not yet: one critical finding cannot be resolved without hardware, and
several required deliverables are missing.

## Gate

| Gate item | State | Evidence |
| --- | --- | --- |
| Final results from a clean commit | met | Native runs from 81b91ea, cross-layer from b73ae9f, all `dirty: false` |
| Independent recomputation of every energy | met | `energy_verification.json`: 36/36, ≤ 2.5e-13 |
| Backend check discriminates patched from unpatched | met | EXP1 PASS / FAIL (×0.0100) |
| Seeds for stochastic experiments | met | 20 seeds, Wilson intervals |
| Parameter audit and traceability | met | 54 records, grades capped by relation |
| Review findings reproduced and resolved or declared | partly | 167 findings (`REVIEW_CONSOLIDATION.md`). The critical and major findings that affect the final numbers are resolved or turned into stated conditions. Many minor findings remain open. |
| External validation against a physical vehicle | **not met** | No measured BlueROV2 mission energy exists in the evidence (G-01, critical). It cannot be resolved by software. |
| Hydrodynamics behind the dominant energy term | **not met** | Propulsion follows HoloOcean drag. Published BlueROV2 resistance changes it to 0.11–0.22× or 0.87–1.29× (G-03, EXP10 part 1). Every absolute energy is simulator-conditional. |
| Figures and tables regenerated from the final results, with a manifest | met | `docs/figures/final/` FF1–FF6 with plotted CSVs and `manifest.json` (input SHA256, result commits). `final_runs.csv` and `docs/paper/tables/` hold the tables |
| Related work verified (G's prior-art list) | partly | `docs/paper/RELATED_WORK_VERIFICATION.md`. Read at the source: S1, S3 (abstract only), S4, S6, S7, S8 (abstract only; 2021, not 2022), S13 (Blattnig et al. 2008, not NASA-STD-7009 itself), S16. S12 and S14 must not be cited as described; S2 and S11 need their records checked. No source found grades parameter provenance. |
| README with three usage modes; structured API scientific warnings (brief §50–51) | met | README "Usage modes"; `evidence["scientific_warnings"]` (unknown, grade D, proxy, upper-bound only; non-blocking; test `test_scientific_warnings_are_structured_and_non_blocking`) |
| Hostile and methods reviews of the manuscript (Reviewers I, J) | done; not passed | **Reviewer I** (SIMPAT): reject in present form; 3 fatal, 11 major, 6 minor. About 25 numbers spot-checked, no mismatch. **Reviewer J** (methods): partly reproducible; 6 major, 7 minor. Offline outputs and figures are byte-identical on rerun. |
| Reviewer I/J findings fixed in the text | partly | Fixed: I-05 (terminal vs propulsion energy), I-06 (ranking 3 of 6), I-03, I-04, I-07 wording; J-01 (steady values now the 30 s window mean, with a drift column), J-02 (cross-layer provenance disclosed), J-08, J-09, J-12 (figure CLI), J-04 to J-07 (rerun procedure documented). Open: I-01 (no measurement), I-02 (show that grading changes a decision), I-03 (graded coverage excludes hydrodynamics), I-08/G-16 (V&V framing), I-12/G-11 (T200 grade), J-05 to J-07 (patched build and 100 Hz traces not public). |

## What can be claimed now

A provenance-aware energy layer for HoloOcean with:
- traceable component models and automatic grade capping;
- an accounting closed to machine precision;
- a backend check that detects the HoloOcean drag-units defect;
- a set of simulator-conditional case studies (C5–C20).

The defensible contribution is **methodology and verification**: making the evidence level and the
unsupported assumptions of a mission energy estimate visible. It is not a validated BlueROV2 energy
model.

## What must not be claimed

Everything in the "Claims removed or rewritten" table of the claim matrix. Also:
- any accuracy figure for mission energy;
- any endurance figure;
- any statement that layout or orientation results transfer to a physical vehicle.

## Required before submission

1. Read S3 (LOTUSim-Energy) and S8 (Danielis et al. 2021) in full; check the S2 and S11 records.
   Rewrite the related work around DESERT's existing TX/RX counters.
2. Resolve the two open judgements in `REVIEW_CONSOLIDATION.md` section 4: G-11 (T200 grade in
   inflow) and G-16 (journal framing). Every other blocking finding there is resolved, withdrawn or
   deferred with a stated limitation.
3. Revise `paper/manuscript.md` against Reviewer I's fatal findings. The most actionable is I-02: a
   case in which the evidence report changes a design or mission decision, or shows that it does
   not. Add a formal V&V framing (I-08) and a comparison with an existing tool's energy output on the
   same mission.
4. Publish the 100 Hz traces and a recipe for the patched build, or state why they cannot be
   published (J-05 to J-07). This needs the author's decision.
5. Optional, pending the user's approval to download:
   - the 30Q OCV dataset, to replace the grade D OCV curve (C-02);
   - Lam et al. 2023, for T200 data at advance speed (A-02).
