/* Results stage: summary tiles, power / energy / SOC / voltage charts on one time axis,
   breakdowns by subsystem, device, actuator and phase, evidence and limits on demand, and the
   comparison with another run of the project or of its variants. */
import { $, api, download, errorBox, html, num } from "./core.js";
import { S, attempt, href } from "./state.js";
import { barChart, bindCharts, lineChart } from "./charts.js";

const POLICY_TEXT = {
  conditional: "Conditional: propulsion is taken at its simulated value (the simulator's dynamics are assumed).",
  strict: "Strict: without validated dynamics, propulsion is unbounded above.",
};

function tiles(view) {
  return html`<dl class="tiles">${view.tiles.map((t) => html`<div class="tile"><dt>${t.label}</dt>
    <dd class="${t.value === null ? "unavailable" : ""}">${t.value === null ? "unavailable" : html`${num(t.value)}<span class="tile-unit"> ${t.unit}</span>`}</dd></div>`)}</dl>`;
}

function charts(view) {
  const s = view.series, x = s.time_s || [], domain = [view.time_axis.min, view.time_axis.max];
  return html`<div class="chart-stack">
    ${lineChart({ id: "ch-power", title: "Power", unit: "W", x, domain, zero: true, series: [
      { label: "Total", values: s.power_total_W || [] }, { label: "Propulsion", values: s.power_propulsion_W || [] },
      { label: "Equipment", values: s.power_equipment_W || [] }, { label: "Communications", values: s.power_communications_W || [] }] })}
    ${lineChart({ id: "ch-energy", title: "Cumulative energy", unit: "Wh", x, domain, zero: true, series: [{ label: "Energy", values: s.energy_Wh || [] }] })}
    ${lineChart({ id: "ch-soc", title: "State of charge", unit: "%", x, domain, height: 170, series: [{ label: "SOC", values: s.soc_percent || [] }] })}
    ${lineChart({ id: "ch-volt", title: "Battery voltage", unit: "V", x, domain, height: 170, series: [{ label: "Voltage", values: s.voltage_V || [] }] })}
    ${s.gaps ? html`<p class="hint">${s.gaps} gap${s.gaps > 1 ? "s" : ""} in the recorded samples: lines are broken there, not interpolated.</p>` : ""}
  </div>`;
}

function breakdowns(view) {
  const b = view.breakdowns;
  return html`<div class="breakdowns">
    ${barChart({ id: "br-sub", title: "By subsystem", data: b.subsystem })}
    ${barChart({ id: "br-dev", title: "By device", data: b.device, empty: "No equipment energy recorded." })}
    ${barChart({ id: "br-act", title: "By actuator", data: b.actuator, empty: "No actuator energy recorded." })}
    ${barChart({ id: "br-phase", title: "By phase", data: b.phase, empty: "No phase energy recorded." })}</div>`;
}

function disclosure(view) {
  const e = view.evidence, bat = view.battery, p = view.provenance;
  return html`<div class="disclosures">
    <details class="panel"><summary><h2>Evidence intervals and grades</h2></summary>
      <p>Terminal energy ${num(e.interval.nominal)} Wh; supported range ${num(e.interval.low)} – ${e.interval.high === null ? "open (unknown contributions)" : `${num(e.interval.high)} Wh`}.</p>
      ${e.interval.open_high.length ? html`<p class="small muted">Open above: ${e.interval.open_high.join(", ")}</p>` : ""}
      ${e.interval.open_low.length ? html`<p class="small muted">Open below: ${e.interval.open_low.join(", ")}</p>` : ""}
      <div class="table-wrap"><table class="data"><caption>Share of energy by evidence grade</caption><thead><tr><th scope="col">Grade</th><th scope="col">Share (%)</th></tr></thead>
        <tbody>${e.shares.map((g) => html`<tr><td>${g.grade}</td><td>${g.percent === null ? "unavailable" : num(g.percent)}</td></tr>`)}</tbody></table></div>
      ${e.dynamics ? html`<p class="small">Dynamics evidence: validation ${e.dynamics.validation || "absent"}${e.dynamics.source ? `, source ${e.dynamics.source}` : ""}.</p>` : ""}
    </details>
    <details class="panel"><summary><h2>Battery internals</h2></summary><dl class="facts cols">
      <div><dt>Initial SOC</dt><dd>${bat.soc_initial === null ? "unavailable" : `${num(100 * bat.soc_initial)} %`}</dd></div>
      <div><dt>OCV work</dt><dd>${bat.total_ocv_work_Wh === null ? "unavailable" : `${num(bat.total_ocv_work_Wh)} Wh`}</dd></div>
      <div><dt>Battery losses</dt><dd>${bat.battery_losses_Wh === null ? "unavailable" : `${num(bat.battery_losses_Wh)} Wh`}</dd></div>
      <div><dt>Peak current</dt><dd>${bat.peak_current_A === null ? "unavailable" : `${num(bat.peak_current_A)} A`}</dd></div></dl></details>
    <details class="panel"><summary><h2>Scientific warnings <span class="count">${view.warnings.length}</span></h2></summary>
      ${view.warnings.length ? html`<ul class="plain small">${view.warnings.map((w) => html`<li>${w}</li>`)}</ul>` : html`<p class="muted">None.</p>`}
      ${view.incomplete.length ? html`<p class="small">Incomplete: ${view.incomplete.join(", ")}</p>` : ""}</details>
    <details class="panel"><summary><h2>Provenance</h2></summary><dl class="facts cols">
      <div><dt>Dynamics</dt><dd>${p.label}</dd></div>
      <div><dt>Completed</dt><dd>${p.completed ? "yes" : "no (stopped: partial result)"}</dd></div>
      ${p.mode ? html`<div><dt>HoloOcean mode</dt><dd>${p.mode}</dd></div>` : ""}
      ${p.world ? html`<div><dt>World</dt><dd>${p.world}</dd></div>` : ""}
      <div><dt>HoloEnergy</dt><dd>${p.holoenergy_version || "unavailable"}</dd></div>
      <div><dt>HoloOcean</dt><dd>${p.holoocean_version || "not used"}</dd></div></dl></details>
  </div>`;
}

function comparePanel(current, family) {
  const others = family.filter((r) => r.file !== current);
  const ui = S.ui.results;
  return html`<section class="panel" id="compare" aria-labelledby="cmp-h"><h2 id="cmp-h">Compare with another run</h2>
    ${others.length ? html`<form id="cmp-form" class="cmp-form">
      <div class="field grow"><label for="cmp-b">Other run (this project or its variants)</label><select id="cmp-b" name="b">
        ${others.map((r) => html`<option value="${r.file}" ${r.file === ui.other ? "selected" : ""}>${r.label || r.run_id} · ${num(r.terminal_energy_Wh)} Wh · ${r.source === "native" ? "HoloOcean" : "offline"}${r.completed === false ? " · partial" : ""}</option>`)}</select></div>
      <details class="sub"><summary>Scientific confidence</summary><div class="grid-2">
        <div class="field small"><label for="cmp-grade">Accept evidence down to grade</label><select id="cmp-grade" name="min_grade">
          <option value="" ${!ui.min_grade ? "selected" : ""}>Any published bound (evidence-aware)</option><option value="B" ${ui.min_grade === "B" ? "selected" : ""}>B or better (strict)</option><option value="A" ${ui.min_grade === "A" ? "selected" : ""}>A only</option></select></div>
        <div class="field small"><label for="cmp-dyn">Dynamics policy</label><select id="cmp-dyn" name="dynamics_policy">
          <option value="conditional" ${ui.policy !== "strict" ? "selected" : ""}>Conditional</option><option value="strict" ${ui.policy === "strict" ? "selected" : ""}>Strict</option></select></div>
        <p class="hint span-2">${POLICY_TEXT[ui.policy || "conditional"]}</p></div></details>
      <button type="submit" class="btn primary">Compare</button></form>
      <div id="cmp-out" aria-live="polite"></div>`
      : html`<p class="empty">No other run of this project or its variants yet. Run the mission again, or use <em>Duplicate as variant</em> in the project menu to try an alternative and compare it here.</p>`}
  </section>`;
}

function comparison(c) {
  const cell = (v) => (v === null || v === undefined ? "unavailable" : num(v));
  return html`<p class="conclusion verdict-${c.verdict}"><strong>${c.conclusion}</strong></p>
    <p class="small muted">Difference (this − other) supported by the evidence: ${c.interval_Wh[0] === null ? "open" : `${num(c.interval_Wh[0])} Wh`} to ${c.interval_Wh[1] === null ? "open" : `${num(c.interval_Wh[1])} Wh`}${c.same_mission ? "" : ". The missions differ: the comparison mixes mission and configuration effects."}</p>
    <div class="table-wrap"><table class="data cmp-table"><caption>Numeric differences</caption>
      <thead><tr><th scope="col">Quantity</th><th scope="col">This run</th><th scope="col">Other</th><th scope="col">Difference</th><th scope="col">%</th></tr></thead>
      <tbody>${c.rows.map((r) => html`<tr><th scope="row">${r.label} (${r.unit})</th><td>${cell(r.a)}</td><td>${cell(r.b)}</td><td>${cell(r.difference)}</td><td>${cell(r.percent)}</td></tr>`)}</tbody></table></div>
    <h3>Feasibility</h3><ul class="plain">
      <li><strong>This run:</strong> ${c.feasibility.a.text}${c.feasibility.a.rated_Wh ? ` (rated ${num(c.feasibility.a.rated_Wh)} Wh)` : ""}</li>
      <li><strong>Other run:</strong> ${c.feasibility.b.text}${c.feasibility.b.rated_Wh ? ` (rated ${num(c.feasibility.b.rated_Wh)} Wh)` : ""}</li></ul>
    ${c.assumptions.length ? html`<details class="sub"><summary>Assumptions (${c.assumptions.length})</summary><ul class="plain small">${c.assumptions.map((a) => html`<li>${a}</li>`)}</ul></details>` : ""}`;
}

export async function renderResults(main) {
  S.ui.results = S.ui.results || {};
  const runs = S.view.runs || [];
  if (!runs.length) {
    main.innerHTML = String(html`<section class="page" aria-labelledby="page-h"><header class="page-head"><h1 id="page-h">Results</h1></header>
      <div class="panel empty-state"><p>No run of this project yet.</p><a class="btn primary" href="${href("simulation")}">Go to Simulation</a></div></section>`);
    return;
  }
  const file = S.route.extra && runs.some((r) => r.file === S.route.extra) ? S.route.extra : runs.at(-1).file;
  main.innerHTML = String(html`<section class="page" aria-labelledby="page-h"><header class="page-head"><h1 id="page-h">Results</h1><p class="lede">Loading ${file}…</p></header></section>`);
  let data, family;
  try {
    [data, family] = await Promise.all([api(`/api/result/${encodeURIComponent(file)}`), api(`/api/projects/${S.view.project.id}/runs`)]);
  } catch (err) {
    main.innerHTML = String(html`<section class="page"><header class="page-head"><h1>Results</h1></header>${errorBox(err)}</section>`);
    return;
  }
  if (S.route.stage !== "results") return;
  const view = data.view, p = view.provenance;
  S.ui.results.report = data.report;
  main.innerHTML = String(html`<section class="page" aria-labelledby="page-h">
    <header class="page-head"><h1 id="page-h">Results</h1>
      <div class="run-pick"><label for="run-pick">Run</label><select id="run-pick">${[...runs].reverse().map((r) => html`<option value="${r.file}" ${r.file === file ? "selected" : ""}>${r.label || r.run_id}${r.completed === false ? " (partial)" : ""}</option>`)}</select></div></header>
    <p class="run-meta"><span class="tag ${p.source === "native" ? "" : "offline"}">${p.label}</span>${p.completed ? "" : html` <span class="tag warn">${p.partial_note}</span>`} <span class="muted small">${file}</span></p>
    ${tiles(view)}
    <section class="panel" aria-labelledby="ts-h"><h2 id="ts-h">Over time</h2>${charts(view)}</section>
    <section class="panel" aria-labelledby="bd-h"><h2 id="bd-h">Where the energy goes</h2>${breakdowns(view)}</section>
    ${disclosure(view)}
    ${comparePanel(file, family.runs)}
    <div class="actions downloads"><button type="button" class="btn" data-dl="report">Report JSON</button><button type="button" class="btn" data-dl="robot">Robot YAML</button><button type="button" class="btn" data-dl="mission">Mission YAML</button></div>
  </section>`);
  bindCharts(main);
  S.ui.results.file = file;
}

export function bindResults(main) {
  const on = (type, fn) => main.addEventListener(type, (e) => { if (S.route.stage === "results") fn(e); });
  on("change", (e) => {
    if (e.target.id === "run-pick") location.hash = href("results", e.target.value);
    if (e.target.id === "cmp-dyn") { S.ui.results.policy = e.target.value; e.target.closest("details").querySelector(".hint").textContent = POLICY_TEXT[e.target.value]; }
  });
  on("submit", async (e) => {
    if (e.target.id !== "cmp-form") return;
    e.preventDefault();
    const fd = new FormData(e.target);
    Object.assign(S.ui.results, { other: fd.get("b"), min_grade: fd.get("min_grade"), policy: fd.get("dynamics_policy") });
    const out = $("#cmp-out");
    out.innerHTML = '<p class="muted">Comparing…</p>';
    await attempt(async () => {
      const c = await api("/api/compare/runs", { a: S.ui.results.file, b: fd.get("b"), min_grade: fd.get("min_grade") || null, dynamics_policy: fd.get("dynamics_policy") });
      out.innerHTML = String(comparison(c));
    }, (err) => { out.innerHTML = String(errorBox(err)); });
  });
  on("click", async (e) => {
    const b = e.target.closest("[data-dl]");
    if (!b) return;
    const rep = S.ui.results.report;
    if (b.dataset.dl === "report") { download(`${S.ui.results.file}`, JSON.stringify(rep, null, 1), "application/json"); return; }
    await attempt(async () => {
      const { yaml } = await api("/api/export", { kind: b.dataset.dl, document: rep[b.dataset.dl] });
      download(`${b.dataset.dl}.yaml`, yaml);
    });
  });
}

