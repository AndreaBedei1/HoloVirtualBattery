# V&V sources actually read (2026-11-24)

Purpose: ground the V0-V4 hierarchy of `VERIFICATION_VALIDATION_FRAMEWORK.md` in sources that were opened and
read, and record exactly how much of each was read. At most one short phrase per source is quoted; everything else is
paraphrased. Page numbers are the printed or PDF page numbers of the copy that was read, and the copy is named. Where
the requested source could not be read in full, a different document is reported under its own name and is not
presented as the requested one.

Reading was done through WebFetch and WebSearch only. The fetched PDFs sit in the tool cache, not in the repository.

## 0. Status summary

| # | Source | Status | What was read |
|---|---|---|---|
| 1 | Sargent 2013, J. Simulation 7(1):12-24 | **Abstract/record only.** Full text not accessed | IDEAS/RePEc record. Proxy full texts read: Sargent WSC 2011 (16 pp) and Sargent WSC 2015 (12 pp); these are different papers |
| 2 | Oberkampf and Trucano 2002 | **Sections** of the Sandia report SAND2002-0529 (preprint of the journal paper) | Abstract, contents, Sec. 1, Sec. 2 (all), 3.1, 3.2.1, start of 3.2.3, parts of 3.4.1-3.4.2, regression-testing passage, Sec. 4.1, 4.2.1, 4.3 (guidelines 1, 2, 4), 4.5 |
| 3 | NASA-STD-7009B (2024) | **Sections** of the 88-page official PDF | Definitions (3.2), Sec. 4.2-4.3.6, Appendix E (capability and results assessment factors and level tables) |
| 3b | NASA-HDBK-7009B (supplement) | **Sections**; status ambiguous (cover gives an approval date of 2026-02-03, running headers say DRAFT) | 5.5.2.2-5.5.3, 5.6.1.3, 5.6.2.2, 5.6.3.1.1, Appendix B |
| 4a | ASME V&V 20-2009 | **Not read.** Only the official ASME 4-page preview (cover and contents) and a Sandia/OSTI abstract of a third-party overview | Structure and objective statement only |
| 4b | Oberkampf and Roy 2010 (book) | **Not read.** Publisher scope text and table of contents only | Cambridge front matter |
| 4c | ASME V&V 10 | **Not accessed.** Appears only as a source cited inside NASA-STD-7009B | - |
| 5 | Roy and Oberkampf 2011, CMAME 200:2131-2144 | **Not accessible** (publisher 403; author-hosted accepted manuscript 404) | Nothing beyond the citation |

Blattnig et al. 2008 was read earlier (RELATED_WORK_VERIFICATION.md, S13) and is not repeated here.

---

## 1. Sargent, R.G. (2013), Journal of Simulation 7(1):12-24, doi:10.1057/jos.2012.20

- URL: https://doi.org/10.1057/jos.2012.20 (redirects to Taylor and Francis, which returned HTTP 403). Abstract record read at
  https://ideas.repec.org/a/taf/tjsmxx/v7y2013i1p12-24.html
- **Read status: abstract only.** The abstract says the paper covers decision approaches for model validity, two paradigms
  linking V&V to model development, validation techniques, conceptual model validity, model verification, operational
  validity and data validity, documentation, and a recommended procedure. The publisher text, a Springer redirect, a
  university-hosted copy (404) and a third-party mirror (not retried after a permission refusal) were not read.
- **Do not cite page numbers or definitions to the 2013 paper.** The two documents below were read in full and must be cited as what
  they are. The 2011 abstract mentions four decision approaches while the 2013 abstract mentions three, so the texts differ.

### 1a. Proxy A: Sargent, R.G. (2011), "Verification and validation of simulation models", Proc. 2011 Winter Simulation Conference, pp. 183-198
URL: https://www.informs-sim.org/wsc11papers/016.pdf. **Read in full.**

- Verification (Sec. 1, p. 183; Sec. 7, p. 188): ensuring that the computer program of the computerized model and its implementation are correct.
- Validation (Sec. 1, p. 183): substantiation that the computerized model, within its domain of applicability, has a satisfactory range of accuracy
  for the intended application. A model is valid for a set of experimental conditions if its accuracy lies within an acceptable range that was
  specified beforehand for the output variables of interest.
- Sargent's validity types (Sec. 3, pp. 185-186): data validity, conceptual model validity, computerized model verification, operational validity.
  Operational validity is the comparison of output behaviour with the system over the intended domain (Sec. 8, p. 189).
- Data validity (Sec. 5, p. 188): ensuring that the data used for building, testing and running are adequate and correct. Sargent notes it is
  often left out of model validation proper, and that little can be done to guarantee correct data beyond collection procedures, internal
  consistency checks and outlier screening.
- Verification techniques (Sec. 7, pp. 188-189): static testing (walkthroughs, correctness proofs) and dynamic testing (traces, input-output
  relations, internal consistency checks, and reprogramming critical components to determine if the same results are obtained).
- Historical data validation (Sec. 4, p. 187): part of the data builds the model and the remaining data test it.
- Parameter variability-sensitivity analysis (Sec. 4, p. 187): the same input-output relations should hold in the model and the real system.
- If the system is not observable, or no behaviour data exist, high confidence is usually not obtainable; model behaviour is explored and
  compared with other valid models (Sec. 5, p. 188; Sec. 8, pp. 189-190).
- Scoring models (Sec. 2, p. 185): Sargent argues against using subjective scores to decide validity (five reasons, including that scores hide
  subjectivity and can cause over-confidence).
- Credibility (Sec. 1, p. 183): the confidence potential users need in order to use a model and its results.
- **Calibration and uncertainty quantification: not addressed.** The words do not occur in either Sargent text read (checked by text search).

### 1b. Proxy B: Sargent, R.G. (2015), "An introductory tutorial on verification and validation of simulation models", Proc. 2015 WSC, p. 1729 ff. (12 pages)
URL: https://www.informs-sim.org/wsc15papers/182.pdf. **Read in full.** Same definitions; Sec. 5.2 (p. 1735) repeats the dynamic-testing list
including reprogramming critical components; Sec. 5.3 and Table 1 (p. 1736) classify operational validity by system observability; Sec. 6-7
(p. 1737) give documentation and the eight-step procedure. It names Oberkampf and Roy (2010) as further reading (p. 1738).

### Supports / does not support
- Supports: V0 is computerized model verification, and independent re-implementation of critical parts is an accepted verification
  technique. V1 maps to data validity, a step separate from operational validity. V2-V4 are operational validity with an acceptable accuracy
  range fixed in advance. Hold-out use of data (historical data validation, predictive validation, p. 187) supports the V4 design. His
  caution on scoring models supports not collapsing V0-V4 into one score.
- Does not support: any statement on calibration or probabilistic uncertainty; physical-measurement uncertainty is not treated. Nothing
  can yet be cited to the 2013 paper itself.

---

## 2. Oberkampf, W.L. and Trucano, T.G. (2002), "Verification and validation in computational fluid dynamics", Progress in Aerospace Sciences 38(3):209-272

- Read: Sandia report SAND2002-0529 (March 2002, 124 PDF pages), https://www.osti.gov/servlets/purl/793406 (OSTI 793406). The title page states it
  was accepted for publication in Progress in Aerospace Sciences, and the PDF metadata marks it as a pre-publication version. **Page numbers below are the
  report's printed pages and may differ from the journal pagination.** The journal DOI was not verified in this session.
- **Read status: sections.** Read: abstract, contents, Sec. 1; Sec. 2 in full (pp. 11-23); 3.1; 3.2.1 (pp. 24-27); the start of 3.2.3 (pp. 28-29);
  the software-testing passages around Fig. 6 and regression testing (pp. 44-48); 4.1 (pp. 56-61); 4.2.1 (pp. 61-63); 4.3 including guidelines
  1, 2 and 4 (pp. 67-72); 4.5 (pp. 77-79). **Not read:** 3.2.2, 3.3 (error-estimation methods), 3.4.3-3.4.4, 4.2.2, 4.4, 4.6, 4.7, Sec. 5, references.

### Definitions
- Verification (Sec. 1, p. 8; Sec. 2.1, pp. 14-15; Sec. 2.3, p. 18): assessing the accuracy of the solution to a computational model by
  comparison with known (analytical or highly accurate numerical) solutions; equivalently, determining that the implementation represents the
  developer's conceptual description of the model and its solution. Verification does not address any relation to the real world; the authors
  call it a mathematics issue and validation a physics issue (attributed to Roache, p. 8). Two parts: **code verification** (programming
  errors, software quality engineering) and **solution/calculation verification** (spatial, temporal and iterative convergence, round-off)
  (Sec. 2.3, p. 19; Sec. 3.2.3, p. 28). Verification is evidence accumulation, never proof for a complex code (Sec. 3.2.1, pp. 25-26). Input-data
  mistakes and programming errors are unacknowledged errors (p. 28).
- Regression testing (Sec. 3.4.2, p. 48): measures code stability, not correctness; correctness enters only when the baseline is set. Code
  comparisons appear as one type of test problem for algorithm testing (Fig. 6, p. 45).
- Validation (Sec. 2.1, p. 15; Sec. 2.4, pp. 19-20): the degree to which a model is an accurate representation of the real world for its intended
  use (AIAA wording). The strategy compares computed results with experimental data, with quantified error and uncertainty on both sides.
  Validation is of outcomes, not of codes: "Individual computational outcomes of a model are validated; codes are not validated" (Sec. 4.1.1, p. 56).
  Hierarchy of tiers: complete system, subsystem cases, benchmark cases, unit problems (Sec. 2.4, pp. 20-23; Sec. 4.2.1, pp. 61-63). System-tier
  data are usually limited and rarely come with an uncertainty analysis (pp. 21-22).
- Prediction (p. 56): use of a model for conditions not covered by the validation database; comparisons inside the database are historical statements.
- Error budget (Sec. 4.1.2, pp. 59-61): the validation difference is the sum of measurement error, modelling error, discretization error and
  iterative/other numerical error. Errors can cancel and give apparent agreement, so verification should come first (also p. 15).
- Calibration (Sec. 4.1.2, p. 61): adjusting model parameters to obtain agreement with data. The authors say this activity should be called
  calibration or parameter estimation, not validation, and that calibrating because numerical error is known to be large is weakly defensible.
  Guideline 4 (pp. 71-72) requires independence of the computational and experimental results because calibrating and validating are commonly confused.
- Credibility (Sec. 2.1, p. 12): the quality or power to elicit belief. The authors say credibility became the focus in operations research because
  accuracy was hard to assess; in science and engineering quantitative accuracy assessment is mandatory.
- Uncertainty and UQ (Sec. 4.1.1, pp. 58-59; Sec. 4.5, pp. 77-79): uncertainty has a statistical sense (estimated difference from the true value)
  and a non-determinism sense, split into aleatory (irreducible variation) and epistemic (lack of knowledge). **Uncertainty quantification** is the
  three-step procedure: characterize each uncertain parameter by a probability distribution, run an ensemble (Monte Carlo or Latin hypercube), and
  analyse the output distribution. A single best-estimate run is acceptable only if the parameter range is small and the output insensitive (p. 77).

### Supports / does not support
- Supports: the verification/validation split; verification as accumulation of evidence, never proof; no validation without a measured referent
  with uncertainty; calibration is not validation; the tiered hierarchy as a defensible basis for V2 (components) to V3 (vehicle); "prediction" as a
  claim separate from validation.
- Does not support: any reading in which a comparison with data that were used to set parameters counts as validation, or in which one-at-a-time
  sensitivity runs count as uncertainty quantification (their term is the probabilistic three-step procedure). The report is written for CFD and
  has nothing on energy models, batteries or power measurement. It has no category for input traceability.

---

## 3. NASA-STD-7009B (2024), Standard for Models and Simulations

- Office of the NASA Chief Engineer, approved 2024-03-05, supersedes NASA-STD-7009A with Change 1. 88 pages.
  https://standards.nasa.gov/sites/default/files/standards/NASA/B/1/NASA-STD-7009B-Final-3-5-2024.pdf (record: https://standards.nasa.gov/node/263).
- **Read status: sections of the official PDF.** Read: history log, contents, Sec. 1-1.2, **3.2 Definitions (pp. 11-17) in full**, Sec. 4 introduction,
  4.2.1 (parts), **4.2.2-4.2.8 (pp. 24-30)**, 4.3.1-4.3.6 (pp. 30-35, parts), **Appendix E (pp. 62-79)** including Tables 5-10 and 13-18.
  **Not read:** 1.3 (tailoring), Sec. 2, 4.1 (criticality and programmatics), 4.3.7-4.3.9 (results reporting), Appendices A-D and F, E.5.
- This is the standard itself, not the Blattnig et al. 2008 paper (S13).

### Definitions (Sec. 3.2 unless stated)
- Verification (p. 17): determining the extent to which the M&S complies with its requirements and specifications as detailed in its conceptual
  and mathematical models. Sec. 4.2.3 (p. 28): **implementation (code) verification** checks that the M&S contains everything in the design and nothing
  more (the first testing activity); **solution verification** checks that it works without errors and meets accuracy goals, and recurs at each use.
  Appendix E.3.3 (pp. 66-67): code verification uses regression and unit testing and is best done on the end-to-end model; solution verification covers
  numerical error (iterative tolerance, discretization) and human error, with echoing all inputs to a log file for comparison with the intended
  inputs given as a common method. Table 8 (p. 67): levels depend on how many of the model's components, features, capabilities and couplings were
  evaluated, and on how errors were estimated. Recommendation 4.2.4d (p. 29): record the aspects of the M&S not verified.
- Validation (p. 17): the degree to which a model or simulation is an accurate representation of the real world for the intended use. Split into
  conceptual validation (p. 12) and empirical validation (p. 13; Sec. 4.2.5, p. 29), the latter being comparison of results with a **referent** (p. 16):
  the real-world system, a similar or analogous system (closeness then matters), or a higher-fidelity M&S. Required records: domain of verification
  and domain of validation (4.2.3.2, 4.2.5.2). The referent data must be assessed with the same rigour as the validation (4.2.5, p. 29).
  Validation factor (E.3.4, pp. 67-69; Table 9): level 1 conceptual validation only; level 2 favourable comparison with a **representative system**
  within the domain of operation; level 3 with the real system in a representative environment; level 4 in its operating environment with validation
  points spanning the domain. Favourable comparison needs at least overlap of the uncertainty intervals of model and referent (p. 68).
- Calibration (p. 12): adjusting numerical or modelling parameters to improve agreement with a referent; also called tuning. Calibrations and their
  domain are to be recorded (recommendation 4.3.2c, p. 32).
- Credibility (pp. 12-13): "the quality to elicit belief or trust in M&S results". It cannot be assessed directly; it is assessed through factors
  (E.2, p. 62). Capability assessment: data pedigree, verification, validation, technical review, process management. Results assessment: use
  assessment, input pedigree, uncertainty characterization, results robustness, review, process management (E.3-E.4, pp. 63-79). Levels are per factor;
  the standard sets no required levels (4.3.6, p. 34); the factors are described as largely independent and combining them is discouraged (E.2, p. 63).
  For COTS or third-party tools both the tool and the model built on it are assessed (E.2, p. 63).
- Uncertainty quantification: **not defined as a term.** Defined instead: uncertainty (three senses), **uncertainty characterization** (identifying
  all relevant uncertainty sources and describing them qualitatively or quantitatively, in inputs and outputs), aleatory and epistemic uncertainty,
  M&S uncertainty, sensitivity analysis, results robustness (pp. 11-17). Table 17 (p. 77) grades uncertainty characterization: level 1 qualitative
  sources; level 2 quantified sources with reduced-order propagation (for example boundary or interval analysis); level 3 probabilistic propagation;
  level 4 statistical analysis. Table 18 (p. 79) grades results robustness by how many sensitivities are quantified (few, many, most).
- Data and input pedigree (pp. 13-14; E.3.2 pp. 65-66; E.4.3 pp. 75-76): a traceability record from the data source through transmission, storage and
  processing to the form used in the model, ideally with quality characteristics. Levels run from informal traceability (1) to all data traceable with
  acceptable accuracy, precision and uncertainty (4).
- Sensitivity analysis (4.3.5, p. 33): assessing whether M&S and real-system sensitivities are correlated is itself one of the tasks of validation.

### Supports / does not support
- Supports: the full V0-V4 vocabulary: code and solution verification (V0); data/input pedigree (V1); empirical validation against a referent with a
  declared domain (V2-V4); calibration kept separate; per-factor credibility reporting instead of a single score; "uncertainty characterization" and
  "sensitivity analysis" as the right names for intervals and one-at-a-time runs.
- Does not support: calling input pedigree or manufacturer data validation; ranking by a single combined credibility number; claiming a numeric
  credibility level from this paper's evidence (no formal assessment was done). The standard is written for NASA programmes; use it as a recognised
  reference for terms, not as a compliance claim.

---

## 3b. NASA-HDBK-7009B, Handbook for Models and Simulations: an implementation guide for NASA-STD-7009B (supplement)

- https://standards.nasa.gov/system/files/tmp/NASA-HDBK-7009B_Final%2002-03-2026.pdf, 175 pages. **Status is ambiguous:** the cover gives an approval date of
  2026-02-03; the history log lists revision B as 2025-09-24; every running header reads DRAFT; the URL is under a tmp path. Confirm the
  published version on standards.nasa.gov before citing it. Cite the standard (Sec. 3) for definitions and this handbook only for guidance.
- **Read status: sections.** 5.5.2.2-5.5.3 (pp. 76-82), 5.6.1.3 (pp. 92-94), 5.6.2.2 (pp. 96-97), 5.6.3.1.1 (pp. 99-100), Appendix B (pp. 139-140). The rest was not read.
- Content relevant to us: verification covers code tracing, unit and regression testing; solution verification varies solver tolerance and time step until the
  solution is stable, but there is "no guarantee that the model meets accuracy requirements" until empirical validation is complete (5.5.2.2, p. 76).
  Acceptance criteria and allowed uncertainties are to be fixed before validation starts (p. 82). Calibration is treated as part of empirical validation, with
  advice to tune on only part of the data and keep the rest to validate the tuning (p. 81). Referent data need the same rigour as model verification and
  must be checked for compatibility (p. 81; Appendix B, pp. 139-140). Input sources listed include an expert, a credible document, **test results or
  datasheets from the vendor of the real system**, operational data and another model (5.6.1.3.1, pp. 92-93); quality classes run notional, informed,
  specified, derived, measured (p. 93); data taken from another model cannot have higher credibility than that model (p. 94).

---

## 4. ASME V&V 20-2009, Oberkampf and Roy (2010), ASME V&V 10

### 4a. ASME V&V 20-2009, Standard for Verification and Validation in Computational Fluid Dynamics and Heat Transfer. **Not read.**
- Read only: the ASME-hosted free preview, https://www.asme.org/getmedia/692ee706-d396-49fd-b62c-d8e3de655a27/21356.pdf (4 pages, cover and contents), and an
  abstract of a third-party Sandia overview (Dowding, Blackwell and Hills, SAND2010-1461C, 2010, https://www.osti.gov/biblio/988981; abstract only, no full text).
- What the preview shows (structure only): sections on code and solution verification (Sec. 2), the effect of input parameter uncertainty on simulation
  uncertainty (Sec. 3), experimental uncertainty (Sec. 4), evaluation of validation uncertainty (Sec. 5), interpretation of validation results (Sec. 6).
- What the overview abstract says: the standard specifies an approach that "quantifies the degree of accuracy" by comparing simulation with
  experimental data for a given variable at a given validation point; it uses experimental-uncertainty analysis for both sides; accuracy elsewhere in
  the domain is left to engineering judgement. The examples are fluid and heat-transfer problems.
- No definition of verification, validation, calibration, credibility or UQ was read. **Do not cite it for definitions.** It is consistent with, but not evidence for,
  the points in Sections 2 and 3.

### 4b. Oberkampf, W.L. and Roy, C.J. (2010), Verification and Validation in Scientific Computing, Cambridge University Press, ISBN 9780521113601. **Not read.**
- Read only: the publisher front matter (https://assets.cambridge.org/97805211/13601/frontmatter/9780521113601_frontmatter.htm): scope statement and table of
  contents (code verification, solution verification, model validation and prediction, planning and maturity assessment). No definitions are in the front matter.
  The publisher lists a 2nd edition (2025); the edition to cite must be checked. Sargent (2015) and NASA-HDBK-7009B cite the 2010 edition, which was not read here.

### 4c. ASME V&V 10 (solid mechanics guide): **not accessed.** It appears only as the adapted source of the referent and mathematical-model definitions in NASA-STD-7009B (pp. 14, 16).

---

## 5. Roy, C.J. and Oberkampf, W.L. (2011), "A comprehensive framework for verification, validation, and uncertainty quantification in scientific computing", CMAME 200:2131-2144, doi:10.1016/j.cma.2011.03.016

- **Not accessible.** The DOI resolves to ScienceDirect (HTTP 403). The author-hosted accepted manuscript at aoe.vt.edu returned HTTP 404. Third-party
  mirrors were not used. Search-engine summaries describe a framework that turns numerical error into epistemic uncertainty and handles model-form
  uncertainty through validation; **this was not read and must not be cited from this file.** Obtain it through institutional access if the paper
  needs a probabilistic UQ reference.

---

## 6. Mapping of V0-V4 to the terminology of the sources actually read

NASA = NASA-STD-7009B; O&T = Oberkampf and Trucano 2002 (SAND report pages); Sargent = WSC 2011/2015, not the 2013 paper. ASME V&V 20 and
Oberkampf and Roy 2010 were not read, so no mapping is asserted for them.

| Our level | NASA-STD-7009B | O&T 2002 | Sargent (WSC 2011/2015) | Wording we may use in the paper (conservative) |
|---|---|---|---|---|
| **V0** implementation/code verification: tests, regression tests, conservation identities, chain closure, independent recomputation, replay, timestep audit | M&S Verification factor: implementation (code) verification (tests, regression, unit) and solution verification (timestep, numerical error, input echo); Table 8 covers couplings of the end-to-end model (pp. 28, 66-67) | Code verification (programming errors, SQE) and calculation/solution verification (pp. 19, 28); regression testing = stability, not correctness (p. 48); verification is evidence accumulation (pp. 25-26) | Computerized model verification: dynamic testing with internal consistency checks and reprogramming critical components (WSC 2011 pp. 188-189) | "Code verification" for tests, conservation identities and independent recomputation; "solution (calculation) verification" for the timestep audit; "verified against its own specification within the tested domain; no errors detected". State that regression tests establish stability and name how the baseline values were checked. State plainly that these checks do not test agreement with physical reality. **Not** "validated", "proved correct", "correct model" |
| **V1** input traceability: parameter-to-source records, unit checks, evidence grades | Data pedigree (development) and input pedigree (use): traceability record plus accuracy, precision, uncertainty (pp. 13-14, 65-66, 75-76); input echo and comparison with intended inputs = solution verification at use (p. 67). HDBK: vendor datasheets are an input source; quality classes; inputs derived from a model capped by that model (pp. 92-94) | Input-data errors are unacknowledged errors found by verification (p. 28); no provenance concept | Data validity: a separate step, often left out of model validation proper; consistency checks and outlier screening (WSC 2011 p. 188) | "Input (data) pedigree and input verification": each parameter is traced to a source with a grade, and transcription and units are checked. Manufacturer tables are vendor-supplied inputs. **Not** "validated parameters" or "validated against the datasheet" |
| **V2** component/subsystem comparison with measured data | Empirical validation against a referent; validation factor level 2 needs a representative system and favourable comparison with uncertainty overlap (pp. 67-69). A referent may be an analogous system, whose closeness must be assessed (p. 16; HDBK pp. 80-82, 139) | Subsystem, benchmark and unit-problem tiers with measured data and uncertainty (pp. 20-23, 61-63); independence of results from the data (pp. 71-72); calibration is not validation (p. 61) | Operational validity of a submodel; comparison with system data by graphs, intervals or hypothesis tests (WSC 2011 pp. 189-193) | If the data were not used to set or tune the parameters and a tolerance was fixed beforehand: "component-level validation against measured data over [domain]". Otherwise: "comparison with published measurements of [analogous vehicle]; the referent differs from the modelled vehicle; outcome [favourable/inconclusive]; no validation is claimed" (applies to EXP9). If parameters were adjusted to agree: "calibration" |
| **V3** vehicle-level comparison with measured power or energy | Validation factor level 3 (real system in a representative environment) or level 4 (operating environment, points spanning the domain) (Table 9, p. 69) | Complete-system tier; data usually limited with little uncertainty analysis (pp. 21-22); outcomes validated, not codes (p. 56) | Operational validity of the full model | "Validation of the vehicle-level energy model for the tested operating conditions (the domain of validation is ...)" once such data exist; report the domain and the uncertainty. Today: "no vehicle-level validation was performed" |
| **V4** independent mission-level predictive validation | Use assessment level 4: proposed use inside the domain of validation (Table 15, p. 75); independent factor evaluation (Table 10, p. 70) | Prediction = conditions outside the validation database (p. 56); independence of the computing and measuring teams (Guideline 4, pp. 71-72) | Predictive validation and historical-data (hold-out) validation (WSC 2011 p. 187) | "Hold-out validation against mission data not used for any parameter" (Sargent: predictive validation). Use "prediction" only for conditions outside the validated domain. Today: "not performed" |
| Calibration (any level) | Adjusting parameters to improve agreement with a referent; record the calibrations and their domain (p. 12; 4.3.2c) | Parameter adjustment to obtain agreement; not validation (p. 61) | Not addressed | "Calibration (parameter adjustment)"; never count the calibration data as validation evidence; report which data were used where |
| Sensitivity analysis and interval propagation (EXP10, EnergyReport intervals, EXP11) | Sensitivity analysis (results robustness, Table 18) and uncertainty characterization (Table 17: interval or boundary analysis is a reduced-order level); no UQ term defined (pp. 16-17, 33, 76-79) | Uncertainty quantification means the three-step probabilistic procedure with distributions and ensembles (pp. 77-79) | Parameter variability-sensitivity analysis; used to explore behaviour when the system is not observable (WSC 2011 pp. 187, 189) | "Sensitivity analysis" and "uncertainty characterization by interval propagation (first order, open bounds kept open)". **Not** "uncertainty quantification" unless distributions and an ensemble are used |
| Credibility | Factor-wise assessment, no combined score (pp. 62-63, 34) | The quality that elicits belief; quantitative accuracy assessment is the actual requirement (p. 12) | Confidence users need (WSC 2011 p. 183); scoring models discouraged (p. 185) | "Evidence status per category (V0-V4)". Use "credibility" only for a per-factor assessment and do not report a single credibility score |

## 7. Activities the sources do not count as validation

"Explicit" = stated by a source read. "Inferred" = follows from the sources' independence or referent rules but is not stated in those words.

| Activity in our work | Where the sources place it | Status of the statement |
|---|---|---|
| Independent recomputation of the same equations (`verify_final_energy.py`) | Verification. Reprogramming critical components is a verification technique (Sargent, WSC 2011 p. 189). Verification has no required link to reality (O&T p. 18) | Explicit that it is verification. That it cannot reveal model-form errors follows from O&T p. 18 and is not stated for recomputation specifically |
| Regression tests, conservation identities, chain closure, replay equivalence | Code verification. Regression = stability, not correctness (O&T p. 48). Internal consistency checks are listed by Sargent (p. 189). Coupling checks fall in NASA Table 8 (p. 67) | Explicit. Replay/determinism has no named category in the sources read; the closest is NASA's emphasis on repeatability and traceability (p. 18) |
| Timestep convergence | Solution verification. A stable solution does not show accuracy (NASA-HDBK p. 76) | Explicit |
| Comparing the model with manufacturer tables that are also the model inputs | Input pedigree (NASA-HDBK p. 93 lists vendor datasheets as input sources). If parameters were set from the data, agreement is the result of calibration | **Inferred.** The sources require validation data to be independent of tuning data (O&T Guideline 4, pp. 71-72; NASA-HDBK p. 81; Sargent historical data validation, p. 187) and define calibration as adjustment to agree with a referent |
| EXP9: comparison with published measurements on other vehicles under other conditions | NASA admits a referent that is an analogous system and ranks it as representative-system evidence (level 2), provided the comparison is favourable and the closeness is assessed (pp. 16, 67-69; HDBK p. 80). Our result was not favourable (references disagree by 6-9x) | Explicit about referent types. The "not validated" conclusion for EXP9 rests on the unfavourable and unquantified result, not on the referent type |
| Sensitivity runs and interval propagation | Sensitivity analysis and uncertainty characterization. Similarity of sensitivities to the real system is a validation task (NASA 4.3.5, p. 33), so model-side sensitivity runs alone do not establish it | Explicit |
| Tun et al. 2026 (energy reconstructed from the static curve) and similar literature models | Not a comparison with measurements of the system. In Sargent's classification, comparison with other models belongs to non-observable systems and the other model must itself be valid (WSC 2011 pp. 186, 189-190) | Explicit about the classification; whether Tun et al. is a valid model is not established here |

## 8. Suggested wording rules for the paper

1. Reserve "validation" for comparison with measurements of the modelled system (or a justified analogue), with measurement uncertainty, a tolerance fixed in
   advance, a stated domain, and data independent of any calibration. At present no activity meets this; say so in the abstract and the limitations.
2. V0 uses "verification" with a domain: no errors were detected in the tested domain. Do not write "the model is verified" without the domain; O&T and
   NASA both treat verification as evidence for the cases tested (O&T pp. 25-26; NASA domain of verification, p. 13).
3. Describe regression tests as protection against regressions (stability) and name the independent references for the baseline values.
4. V1 is "input pedigree and input verification". Keep the evidence grades as a data-quality attribute; do not call a graded or tabulated parameter validated.
5. Use "calibration" for any parameter adjustment and list which data were used, so the same data cannot count again as evidence.
6. Use "sensitivity analysis" and "uncertainty characterization (interval propagation)". Reserve "uncertainty quantification" for a distribution-based ensemble.
7. Report V0-V4 as separate evidence statuses. Do not sum them into a score (NASA p. 63; Sargent WSC 2011 p. 185).
8. For V4 write "hold-out validation" (Sargent's predictive validation) and use "prediction" only outside the validated domain (O&T p. 56).
9. The slogans "are we building the model right" and "the right model" in the framework file do not occur in any source read; remove the quotation
   marks or find and read the original. The sources read present verification as a mathematics-and-software question and validation as a physics
   question (O&T pp. 8, 18).
10. The framework's "model verification" row corresponds to NASA's verification of couplings (Table 8) and Sargent's computerized-model verification;
    NASA and O&T do not use "model verification" as a category separate from code and solution verification. Either merge it into V0 or define it as the
    verification of couplings and accounting.

## Sources not read

- Sargent (2013) J. Simulation 7(1):12-24: full text (only the abstract record was read; the proxies are different papers).
- Roy and Oberkampf (2011) CMAME 200:2131-2144: nothing read.
- Oberkampf and Roy (2010) book: only publisher scope and table of contents. ASME V&V 20-2009 and ASME V&V 10: the standard texts. Only a 4-page contents preview
  of V&V 20 and a third-party abstract were read.
- Oberkampf and Trucano 2002: the journal-typeset version (the Sandia report was read); Sec. 3.2.2, 3.3, 3.4.3-3.4.4, 4.2.2, 4.4, 4.6, 4.7 and 5 of the report.
- NASA-STD-7009B: Sec. 1.3, 2, 4.1, 4.3.7-4.3.9, Appendices A-D, F. NASA-HDBK-7009B: everything outside the sections listed in 3b; its approval status is unresolved.
- AIAA G-077-1998 (AIAA Guide), DoD VV&A instructions, Roache's book, Schlesinger et al. 1979 and Balci's work: cited by the sources read, not opened.
- Also retrieved but not used: SAND2003-3769 (Oberkampf, Trucano, Hirsch 2003, a longer related report) and an Oberkampf 2011 slide deck on risk assessment.
