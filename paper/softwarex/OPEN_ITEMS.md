# SoftwareX version: open items

The SoftwareX manuscript (`manuscript.md`) is a condensed software paper derived from the long
manuscript (`paper/manuscript.md`, unchanged). Every `[TODO-…]` marker in `manuscript.md` is listed
below. No marker may be filled with a number that is not in committed evidence.

Journal rules used (read on 2026-12-03 from the SoftwareX Guide for Authors on ScienceDirect and
the Original Software Publication LaTeX template linked from it): article type "Original software
publication"; at most 4000 words, counting abstract, running text, captions and footnotes, and
excluding title, authors, affiliations, references and metadata tables; at most six figures; at
most six pages excluding metadata, tables, figures and references (the word limit has priority);
five mandatory sections (Motivation and significance, Software description, Illustrative examples,
Impact, Conclusions); Code metadata table C1–C8; abstract of about 100 words (template) and at most
250 (guide); 1–7 keywords; 3–5 highlights of at most 85 characters in a separate file; numbered
references in square brackets in order of first citation; a public GitHub repository with
README.md and a licence file.

Current length: `python paper/softwarex/count_words.py` (conservative count, including tables,
code snippet, end matter and the markers themselves). Two independent reviews (journal fit;
claim to evidence for every number) were run on 2026-12-03 and their findings are applied.

## 1. Values from the integrations still being committed

These depend on the work in progress in the main checkout (DESERT in native missions, corrected
scenarios, controller fix, route view). The EXP15 energies of the long manuscript (claims C46–C48)
refer to the old scenario waypoints and the old controller and are not cited.

| Marker | What to fill in or confirm | Source |
| --- | --- | --- |
| TODO-I1 | Section 2.2 "Communications in native missions" and the communication passages of Section 3: optional section only with a modem; DESERT stepped once per HoloOcean tick with the vehicle pose; nothing fed back to the network; Eq. (2) in phases with traffic, scheduled state otherwise; engine never started by HoloEnergy; blocked or failed run without an engine; no fixed-power substitute | commit of the DESERT integration (`holoenergy/native/comms.py`, runner, Mission and Results stages) |
| TODO-I2 | "The waypoints were flown in native runs with HoloOcean's collision sensor and range rays, without contact, timeout or stall"; presets back to `verified: true`; the minimum-clearance column of Table 3 (range-ray distance minus the vehicle's half size, 0.262 m in `tools/verify_scenarios.py`) | commit of the corrected presets and of the final verification runs (`tools/verify_scenarios.py`, one or more runs per scenario) |
| TODO-I3 | "it is held while the reference moves" (controller integral) | commit of the controller fix (`holoenergy/native/controllers.py`) |
| TODO-I4 | Route view (planned route and recorded track) in Results | commit of the trajectory chart fixes |
| TODO-B0 | Commit of the accepted benchmark runs (note under Table 3) | benchmark rerun from a clean tree (`tools/run_benchmark.py`) |
| TODO-B1 … B4 | Simulated time, terminal energy, state-of-charge loss and peak current of the out-and-back, dam, pier and seabed runs, and minimum clearance (Table 3) | run reports of those runs; clearance from the final verification runs |
| TODO-B5 | Whether any benchmark run reaches the battery or current limit (minimum sampled derating) | same reports |
| TODO-B6 | Repeat-run spread of terminal energy at the submitted version | repeated runs with the same world, plan and resolved configuration |
| TODO-D2 | Commit and run identifiers of the benchmark runs (Data availability) | `experiments/results/native_app/` after the rerun |

## 2. Illustrative example (Section 3)

| Marker | What to fill in |
| --- | --- |
| TODO-E0 | Run this configuration natively at the submitted version, from a clean tree, through the application, and check every sentence of Section 3 against it. It is the project "Out-and-back with acoustic modem" prepared for the application runs: base BlueROV2 Heavy with the library 4S 18 Ah pack and its packaged components (tether interface and speed-controller standby unconfigured); EvoLogics S2C M 18/34 acoustic modem, 1000 m transmit setting, initial state LISTEN; ready scenario Out-and-back transect (phases `descend`, `out`, `turn`, `back`). If another configuration is used, rewrite Section 3 to match it |
| TODO-E1 | Confirm the communication settings stated in Section 3 (taken from that project on 2026-12-04): 32-byte messages every 3 s, destination at the start position, traffic in `out` and `back`, CSMA-ALOHA, no acknowledgements |
| TODO-E2 | Run identifier, simulated time, commit (note under Table 2) |
| TODO-E3 … E8 | Energy (Wh) and share of terminal energy for propulsion, auxiliaries, communications, sensors and compute, converter losses; terminal energy |
| TODO-E11 | Battery loss (Wh) |
| TODO-E9 | Share of energy per evidence grade (A, B, C, D) from the run's evidence summary |
| TODO-E10 | Messages sent and delivered |
| TODO-E12 | An energy requirement for the example (a grade D scenario choice, stated as such) and the result of `holoenergy.decision.assess_energy_requirement` on the saved report: verdict and blocking contributions |
| TODO-F2 | Fig. 2, screenshot of the Mission stage with the communication settings (`figures/fig2_mission_stage.png`) |
| TODO-F3 | Fig. 3, screenshot of Results: power over time and recorded track against the planned route (`figures/fig3_results.png`); it must not repeat the category energies of Table 2 |

Figures: each as a separate file. Screenshots TIFF, JPG or PNG at 300 dpi or more (at least
1063 px wide for one column, 2244 px for the full page). Fig. 1 is a vector drawing: submit
`figures/fig1_architecture.pdf` (fonts embedded, smallest text 7 pt at full page width), generated
by `figures/make_fig1_architecture.py`; the PNG beside it is only a preview for the Markdown.

## 3. Front matter, metadata and references

| Marker | What to fill in |
| --- | --- |
| TODO-T1 | Affiliation with full postal address and country |
| TODO-T2 | Corresponding author's e-mail (published with the article) |
| TODO-M1 | C1 code version: a new release tag on GitHub for the submitted commit (`pyproject.toml` and `CITATION.cff` declare 0.2.0 at the time of writing; existing tags are never moved); also used in reference [8] |
| TODO-M2 | C8 support e-mail |
| TODO-D1 | Release date and archive DOI of the software (for example a Zenodo release of the tag), reference [8] |
| TODO-D3 | Deposit of the per-tick traces and results with a DOI, cited as a [dataset] reference, or a statement explaining why they are not shared (the journal applies Elsevier research-data Option C) |
| TODO-R1 | Access dates of references [2] (day in November 2026), [3] and [7]; the class-page URL of [3]; release dates of [9], [10] and [11] |
| TODO-R2 | Author of holo_desert (reference [10]); its `pyproject.toml` names none |
| TODO-R3 | Last page of reference [1] (IEEE J Ocean Eng 49(4), starting at p. 1322) |
| TODO-R4 | The guide asks to cite the article describing a software as well as the software. Add the peer-reviewed DESERT Underwater framework article after reading it (no such article is in the verified bibliography), and an article on holo_desert if one exists |
| TODO-U1 | Current users, downloads, publications and commercial use, or a plain statement that there are none yet (the template asks for each) |

## 4. Declarations (author's decisions)

| Marker | What to fill in |
| --- | --- |
| TODO-A1 | Declaration of competing interest (also through the journal's declarations tool) |
| TODO-A2 | Funding statement, or the guide's standard sentence for no specific funding |
| TODO-A3 | CRediT roles |
| TODO-A4 | Acknowledgements (optional) |
| TODO-A5 | Declaration of generative AI and AI-assisted technologies in the manuscript preparation process. The guide requires it whenever AI tools were used to prepare the text, and asks for a mention in the caption of any figure created with generative AI. This draft and the Fig. 1 script were prepared with AI assistance, so the statement is required |

## 5. Submission requirements outside `paper/softwarex/`

These are required by the guide or the template and touch files this work does not change.

1. **Template.** Submit with the official OSP template, Word (figures embedded in the .docx) or
   LaTeX (`elsarticle`, references `elsarticle-num`; upload the PDF and a .zip of the sources).
   This Markdown is the working source; delete the template's "Before you begin" block and the
   HTML comments of `manuscript.md` when transferring. The template ends with an empty heading
   "Current executable software version"; HoloEnergy has no separate executable, so leave it
   empty as in the template or confirm its removal with the editorial office. After the transfer,
   check the six-page limit.
2. **Licence file name.** The template asks for a "Licence.txt" and the guide for "LICENSE.txt";
   the repository has `LICENSE` (MIT) and `NOTICE` (third-party data). Add the expected file or
   confirm with the editorial office.
3. **Source layout.** The guide asks for the source code in a `src` directory; the package is in
   `holoenergy/` at the repository root. Move to a `src/` layout or confirm with the editorial
   office.
4. **README.** The guide requires a README that explains purpose, installation and use. The
   current `README.md` still describes earlier states of the application (a 44-item hardware
   library where claim C32 gives 63; application sections and energy-only runs that the five-stage
   application no longer offers; Italian sections for the v0.1 core). Update it before
   submission. The repository name (HoloVirtualBattery) differs from the software name; say so
   in the README.
5. **Highlights.** Upload `highlights.md` as a separate editable file whose name contains
   "highlights" (convert to .docx or .txt if the submission system requires it).
6. **Graphical abstract.** Optional; at least 1328 px wide, readable at 13 cm.
7. **Long manuscript.** Decide before submission whether `paper/manuscript.md` will be submitted
   elsewhere. The Impact section reuses its results (C1, C2, C17, C22, C34); if both are submitted,
   cite the long one (for example as a preprint) in Sections 1 and 4, declare it in the cover
   letter, and keep the results in one paper only (Elsevier policy on multiple, redundant or
   concurrent publication).
8. **Claim–evidence matrix** (`docs/paper/CLAIM_EVIDENCE_MATRIX.md`, not edited here). The
   claim-to-evidence review found wording to correct there as well: C46 (the report stores the
   SHA256 of the resolved configuration and binary; the SHA256 of scenario, plan and rows are
   added by `tools/summarise_native_runs.py`); C2 (the cross-layer comparison covers the seven
   strategies with a modem, and the cross-layer runs are not among the 36 runs); C21 ("never
   reported as measured" holds only for undocumented user values). It also needs rows for
   statements the SoftwareX text makes without a claim ID: the five-stage interface
   (`tests/test_ui_simplified_app.py`, `tests/test_ui_playwright.py`); the observe-only DESERT
   adapter (`holoenergy/integrations/desert.py`, `experiments/results/desert_noninterference.json`,
   one scripted scenario); the simulator independence of the evidence, interval and decision
   modules; three allocators (`holoenergy/allocation.py`); and, once committed, TODO-I1 to I4.

## 6. Committed numbers cited, to recheck at the submitted version

Each is tagged with its claim in an HTML comment in `manuscript.md`; all come from commits before
the submitted version.

- C1: unpatched build applies 0.01 of the declared drag; patched ratio 1 to six decimal places;
  100 Hz; one-line patch; defect still in 2.4.0 by source reading.
- C2: 36 native runs, worst relative error 2.5×10⁻¹³; bus against modem adapter within 10⁻¹⁵ Wh
  for the seven cross-layer strategies with a modem.
- C17: 1.45 % and 1.13–13.2 % (direct link, 0.2 m/s current, receive and listening at the
  published upper bound).
- C21: tested with up to eight actuators; grading of user-supplied values.
- C22: propulsion 78–98 % of the energy of transits and scheduled payload missions.
- C12, C23, C29 (no numbers): speed-controller standby and tether interface declared unknown;
  unconfigured loads leave the upper side of the energy interval open.
- C30: rail without a known efficiency charged at 1.0.
- C32: 63 items (39 components, 13 modems, 7 actuators, 4 batteries); one item excluded.
- C33: terminal energy equal to `run_scenario` within 10⁻¹² relative.
- C34: 60-minute mission from 47 replays of a 77 s cycle, proxy open-circuit curve; 92.8–99.4 Wh
  against 186.5 Wh with a 30 % reserve; blocking contributions.
- C41, C42: benchmark definition (grade D open-circuit curve); plan objectives and transitions;
  integral rule; watchdog 0.5 s by default.
- C43–C46: eight acceptance tests, one run each, three against independent quantities, one
  criterion relaxed after a first execution; acceptance rule for scenario runs.

Recheck C32 and C33 if the hardware library or the application's run path change, C34 if
`holoenergy/decision.py` changes, and C41–C46 against the rerun.
