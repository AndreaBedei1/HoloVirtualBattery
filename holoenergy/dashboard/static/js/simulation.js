/* Simulation stage: two primary actions (automatic mission, manual piloting in HoloOcean), a
   compact readiness list, the live view (telemetry from the runner) with stop-and-save, the
   manual piloting panel, and the collapsed offline energy analysis. */
import { $, api, errorBox, html, icon, num, raw, toast, watts } from "./core.js";
import { S, attempt, href, op } from "./state.js";
import { effortBars } from "./schematic.js";
import { bindCharts, lineChart } from "./charts.js";
import { bindPilot, pilotPanel, startPilot, stopPilot } from "./pilot.js";

const clone = (x) => JSON.parse(JSON.stringify(x));
const STAGE_LABEL = { robot: "Robot", equipment: "Equipment", mission: "Mission", simulation: "Simulation" };
let poller = null;

function readinessView(r) {
  const blocking = r.blocking || [];
  return html`${blocking.length
    ? html`<ul class="issues">${blocking.map((b) => html`<li class="issue error"><span class="issue-icon" aria-hidden="true">${icon("x")}</span><div>
        <p class="issue-msg">${b.summary}</p>${b.fix ? html`<p class="issue-fix">${b.fix}</p>` : ""}
        ${b.target ? html`<a class="fix-link" href="${href(b.target.stage, b.target.anchor || null)}">Fix in ${STAGE_LABEL[b.target.stage] || b.target.stage}</a>` : ""}
        ${b.technical && b.technical !== b.summary ? html`<details class="tech"><summary>Technical detail</summary><code>${b.technical}</code></details>` : ""}</div></li>`)}</ul>`
    : html`<p class="ready">${icon("check", "ico tiny")} Ready to run in HoloOcean.</p>`}
    ${r.attention.length ? html`<h3 class="attn-h">Needs your attention <span class="count">${r.attention.length}</span></h3><ul class="issues">${r.attention.map((a) => html`<li class="issue attention"><span class="issue-icon" aria-hidden="true">${icon("alert")}</span><div><p class="issue-msg">${a.message}</p>
      <a class="fix-link" href="${href(a.stage || "equipment")}">Open ${STAGE_LABEL[a.stage] || "Equipment"}</a></div></li>`)}</ul>` : ""}
    <details class="sub"><summary>Interpretation limits <span class="count">${r.limits.length}</span></summary>
      <ul class="plain small">${r.limits.map((l) => html`<li>${l.message}</li>`)}</ul></details>
    <details class="sub"><summary>Technical detail</summary><ul class="plain small">${r.technical.map((l) => html`<li>${l.message}</li>`)}</ul>
      ${r.scope ? html`<p class="small"><strong>Establishes:</strong> ${r.scope.establishes.join("; ")}.</p><p class="small"><strong>Does not establish:</strong> ${r.scope.cannot_establish.join("; ")}.</p>` : ""}</details>`;
}

function offlinePanel() {
  const m = S.view.project.mission, rv = S.view.robot;
  const wrench = rv.action_mode === "wrench";
  const cols = wrench ? ["Fx (N)", "Fy (N)", "Fz (N)", "Mx (N m)", "My (N m)", "Mz (N m)"] : rv.actuators.map((a) => `${a.id} (N)`);
  const key = wrench ? "wrench_N" : "thrust_N";
  const job = S.ui.sim.job;
  return html`<details class="panel" id="offline" ${S.ui.sim.offlineOpen ? "open" : ""}><summary><h2>Advanced: offline energy analysis</h2></summary>
    <p class="statement">Results are labelled <strong>offline (no HoloOcean dynamics)</strong>: no vehicle moves; propulsion is the ${wrench ? "force and moment" : "thrust per actuator"} you prescribe for each phase. Arrival phases last their timeout.</p>
    <div class="table-wrap"><table class="data input-table"><caption>Prescribed propulsion per phase (empty = 0)</caption>
      <thead><tr><th scope="col">Phase</th><th scope="col">Duration (s)</th>${cols.map((c) => html`<th scope="col">${c}</th>`)}</tr></thead>
      <tbody>${m.phases.map((p, i) => {
        const vals = p.offline?.[key] || [];
        const dur = p.transition.type === "time" ? p.transition.duration_s : p.transition.timeout_s;
        return html`<tr><th scope="row">${p.name}</th><td>${num(dur)}</td>${cols.map((c, j) => html`<td><label class="sr-only" for="off-${i}-${j}">${p.name} ${c}</label><input id="off-${i}-${j}" type="number" step="any" value="${vals[j] ? vals[j] : ""}" placeholder="0" data-off="${i}" data-j="${j}"></td>`)}</tr>`;
      })}</tbody></table></div>
    <div class="actions"><div class="field inline"><label for="off-label">Run label</label><input id="off-label" maxlength="60" value="${m.name}-offline"></div>
      <button type="button" class="btn primary" data-action="offline" ${job?.status === "running" ? "disabled" : ""}>Run offline analysis</button></div>
    <div id="offline-status" aria-live="polite">${job ? jobView(job) : ""}</div></details>`;
}

function jobView(job) {
  if (job.status === "running") return html`<p class="progress">Running… ${job.progress_percent === null ? "" : `${num(job.progress_percent)} % of mission time`} · ${num(job.elapsed_s)} s elapsed</p>`;
  if (job.status === "done") return html`<p class="ready">${icon("check", "ico tiny")} Saved as ${job.run_id}. <a href="${href("results", `${job.run_id}.json`)}">Open results</a></p>`;
  return errorBox({ payload: job.error });
}

function liveView(state, session) {
  const l = state.latest || {}, d = state.derived || {}, nat = state.native || null;
  const hist = state.history || [];
  const tile = (label, value) => html`<div class="tile"><dt>${label}</dt><dd class="${value === "unavailable" ? "unavailable" : ""}">${value}</dd></div>`;
  const comps = nat?.components ? Object.fromEntries(Object.entries(nat.components).map(([k, c]) => [k, c.power_W])) : (l.component_power_W || {});
  const states = nat?.components ? Object.fromEntries(Object.entries(nat.components).map(([k, c]) => [k, c.state])) : (l.component_states || {});
  const acts = nat?.actuators ? Object.fromEntries(Object.entries(nat.actuators).map(([k, a]) => [k, { command: a.command_N, force_N: a.applied_N, action_units: "force_N" }])) : l.actuators;
  const phase = nat?.phase ? `${nat.phase}${nat.phases_total ? ` (${(nat.phase_index ?? 0) + 1} of ${nat.phases_total})` : ""}` : d.phase;
  const simTime = typeof nat?.sim_time_s === "number" ? nat.sim_time_s : l.time_s;
  const manual = session?.mode === "manual" && session?.state === "running";
  const supported = S.view.mission.states || {};
  return html`<div class="live-status"><span class="dot ${state.status}" aria-hidden="true"></span>
      <span><strong>${session?.state === "running" ? (session.mode === "manual" ? "Manual piloting" : "Automatic mission") : "Telemetry"}</strong> · ${state.status}</span>
      <span>Phase: <strong>${phase || "unavailable"}</strong></span>
      <span>Sim time: <strong>${typeof simTime === "number" ? `${num(simTime, 4)} s` : "unavailable"}</strong></span>
      ${nat?.manual_status ? html`<span>Input: <strong>${nat.manual_status.replaceAll("_", " ")}</strong></span>` : ""}
      ${nat?.position_m ? html`<span class="muted">Position ${nat.position_m.map((v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)).join(", ")} m</span>` : ""}
      ${nat?.current_m_s ? html`<span class="muted">Current ${nat.current_m_s.map((v) => num(v, 2)).join(", ")} m/s</span>` : ""}
      ${session?.state === "running" ? html`<button type="button" class="btn stop" data-action="stop">${icon("stop")} Stop and save</button>` : ""}</div>
    <dl class="tiles live-tiles">
      ${tile("SOC", d.soc_percent === null || d.soc_percent === undefined ? "unavailable" : `${num(d.soc_percent)} %`)}
      ${tile("Total power", watts(l.power_total_W))}${tile("Voltage", l.voltage_V === undefined || l.voltage_V === null ? "unavailable" : `${num(l.voltage_V)} V`)}
      ${tile("Current", l.current_A === undefined || l.current_A === null ? "unavailable" : `${num(l.current_A)} A`)}
      ${tile("Propulsion", watts(l.power_propulsion_W))}${tile("Equipment", watts(d.power_equipment_W))}${tile("Communications", watts(l.power_communications_W))}</dl>
    <div class="live-grid">
      <figure class="chart-fig"><figcaption><span class="chart-title">Actuators: command vs applied force</span></figcaption>${raw(effortBars(acts))}
        <p class="legend-inline"><span class="key-cmd" aria-hidden="true"></span> command <span class="key-app" aria-hidden="true"></span> applied</p></figure>
      <div><h3>Equipment</h3><ul class="live-eq">${Object.keys(comps).length ? Object.entries(comps).map(([name, w]) => html`<li><span class="eq-name">${name}</span>
        ${manual && supported[name] ? html`<label class="sr-only" for="live-st-${name}">${name} state</label><select id="live-st-${name}" data-live-state="${name}">${supported[name].map((s) => html`<option ${s === states[name] ? "selected" : ""}>${s}</option>`)}</select>` : html`<span class="tag small">${states[name] || "–"}</span>`}
        <span class="eq-power">${watts(w)}</span></li>`) : html`<li class="muted">No equipment data yet.</li>`}</ul></div>
    </div>
    ${nat?.last_error ? errorBox({ payload: { summary: nat.last_error } }) : ""}
    ${hist.length > 1 ? lineChart({ id: "live-power", title: "Total power (last 2 min)", unit: "W", zero: true, x: hist.map((h) => h.time_s), domain: [hist[0].time_s, hist.at(-1).time_s], height: 160, series: [{ label: "Total", values: hist.map((h) => h.power_total_W) }] }) : ""}`;
}

export function renderSimulation(main) {
  S.ui.sim = S.ui.sim || {};
  const v = S.view, m = v.project.mission, sc = m.scenario;
  const r = S.ui.sim.readiness;
  const session = S.ui.sim.session;
  const available = S.ref.native_available;
  const blocked = !r || !r.ready;
  const busy = session && ["running", "starting", "stopping"].includes(session.state);
  main.innerHTML = String(html`<section class="page" aria-labelledby="page-h">
    <header class="page-head"><h1 id="page-h">Simulation</h1><p class="lede">${v.robot.name} · ${m.name} · ${sc ? `${sc.world}, ${sc.agent_type}` : "no HoloOcean scenario"}</p></header>
    <section class="panel" id="sim-actions" aria-label="Start a simulation">
      <div class="primary-actions">
        <button type="button" class="btn primary big" data-action="run-auto" ${blocked || busy ? "disabled" : ""}>${icon("play")} Run automatic mission in HoloOcean</button>
        <button type="button" class="btn big" data-action="run-manual" ${blocked || busy ? "disabled" : ""}>${icon("gamepad")} Pilot manually in HoloOcean</button>
      </div>
      <p class="hint">${!r ? "Checking readiness…" : blocked ? `Blocked by ${r.blocking.length} item${r.blocking.length > 1 ? "s" : ""} below.` : busy ? "A session is running." : available ? "One HoloOcean instance at a time; telemetry streams to this page." : ""}</p>
      ${session?.saved?.file ? html`<p class="ready">${icon("check", "ico tiny")} Run saved${session.saved.partial ? " (partial: stopped before the end)" : ""}. <a href="${href("results", session.saved.file)}">Open results</a></p>` : ""}
      ${session?.saved && !session.saved.file ? html`<p class="issue attention"><span class="issue-icon" aria-hidden="true">${icon("alert")}</span><span>The last run (${session.state}) ended without a saved result: ${session.saved.message}</span></p>` : ""}
      <div id="sim-err"></div>
    </section>
    <section class="panel" id="readiness" aria-labelledby="rd-h"><h2 id="rd-h">Readiness</h2><div id="readiness-body">${r ? readinessView(r) : html`<p class="muted">Checking…</p>`}</div></section>
    <section class="panel" id="live" aria-labelledby="live-h"><h2 id="live-h">Live view</h2><div id="live-body">${S.ui.sim.state && (S.ui.sim.state.latest || busy) ? liveView(S.ui.sim.state, session) : html`<p class="empty">No simulation is streaming. Start a run above; the HoloOcean runner sends its telemetry to UDP port ${S.ref.telemetry_port || "of this server"}.</p>`}</div></section>
    ${S.ui.sim.pilotOpen || (session?.mode === "manual" && busy) ? pilotPanel() : html`<p><button type="button" class="link" data-action="pilot-test">Test the gamepad or keyboard</button></p>`}
    ${offlinePanel()}
  </section>`);
  bindCharts(main);
  if ($("#pilot")) startPilot(); else stopPilot();
  if (!r) refreshReadiness();
  startPolling();
}

async function refreshReadiness() {
  await attempt(async () => {
    S.ui.sim.readiness = await api(`/api/projects/${S.view.project.id}/readiness`, {});
    S.ui.sim.session = S.ui.sim.readiness.session;
    if (S.route.stage === "simulation") window.dispatchEvent(new CustomEvent("he:render"));
  }, (err) => { const el = $("#readiness-body"); if (el) el.innerHTML = String(errorBox(err)); });
}

const ACTIVE = new Set(["starting", "running", "stopping"]);

/* One request chain at a time (a slow server never piles requests up); 0.5 s while a session is
   active, 2 s otherwise. When a session ends the project is reloaded so Results lists the run. */
function startPolling() {
  if (poller) return;
  let tick = 0;
  const step = async () => {
    if (S.route.stage !== "simulation") { poller = null; return; }
    tick += 1;
    try {
      const state = await api("/api/state");
      S.ui.sim.state = state;
      S.ui.sim.lost = false;
      const before = S.ui.sim.session?.state;
      if (tick % 2 === 0 || ACTIVE.has(before)) {
        S.ui.sim.session = await api("/api/sim/status");
        const after = S.ui.sim.session?.state;
        if (before !== after) {
          if (ACTIVE.has(before) && !ACTIVE.has(after) && S.route.stage === "simulation") {
            const { loadProject } = await import("./state.js");
            await loadProject(S.view.project.id);  // re-renders through the project event
          } else {
            window.dispatchEvent(new CustomEvent("he:render"));
          }
        }
      }
      const body = $("#live-body");
      if (body && (state.latest || ACTIVE.has(S.ui.sim.session?.state)) && !body.contains(document.activeElement)) {
        body.innerHTML = String(liveView(state, S.ui.sim.session));
        bindCharts(body);
      }
    } catch (err) {
      if (!S.ui.sim.lost) { S.ui.sim.lost = true; const body = $("#live-body"); if (body) body.insertAdjacentHTML("afterbegin", String(errorBox({ payload: { summary: "Lost contact with the HoloEnergy server.", fix: "Check that it is still running." } }))); }
    }
    if (S.route.stage !== "simulation") { poller = null; return; }
    poller = setTimeout(step, ACTIVE.has(S.ui.sim.session?.state) ? 500 : 2000);
  };
  poller = setTimeout(step, 0);
}

async function pollJob(jobId) {
  for (;;) {
    const job = await api(`/api/job/${jobId}`);
    S.ui.sim.job = job;
    const box = $("#offline-status");
    if (box) box.innerHTML = String(jobView(job));
    if (job.status !== "running") {
      if (job.status === "done") { toast("Offline analysis saved"); const { loadProject } = await import("./state.js"); await loadProject(S.view.project.id); }
      return;
    }
    await new Promise((res) => setTimeout(res, 400));
  }
}

export function bindSimulation(main) {
  bindPilot(main);
  const on = (type, fn) => main.addEventListener(type, (e) => { if (S.route.stage === "simulation") fn(e); });
  main.addEventListener("toggle", (e) => { if (e.target.id === "offline") S.ui.sim.offlineOpen = e.target.open; }, true);
  on("click", async (e) => {
    const t = e.target.closest("[data-action]");
    if (!t) return;
    const a = t.dataset.action;
    const fail = (err) => { $("#sim-err").innerHTML = String(errorBox(err)); };
    if (a === "run-auto" || a === "run-manual") {
      await attempt(async () => {
        S.ui.sim.session = await api(`/api/projects/${S.view.project.id}/simulate`, { mode: a === "run-auto" ? "auto" : "manual" });
        S.ui.sim.pilotOpen = a === "run-manual";
        window.dispatchEvent(new CustomEvent("he:render"));
      }, fail);
    }
    if (a === "stop") await attempt(async () => { S.ui.sim.session = await api("/api/sim/stop", {}); window.dispatchEvent(new CustomEvent("he:render")); }, fail);
    if (a === "pilot-test") { S.ui.sim.pilotOpen = true; window.dispatchEvent(new CustomEvent("he:render")); }
    if (a === "offline") {
      await attempt(async () => {
        const job = await api(`/api/projects/${S.view.project.id}/offline`, { label: $("#off-label").value });
        S.ui.sim.job = job;
        $("#offline-status").innerHTML = String(jobView(job));
        pollJob(job.job_id);
      }, (err) => { $("#offline-status").innerHTML = String(errorBox(err)); });
    }
  });
  on("change", async (e) => {
    const t = e.target;
    if (t.dataset.liveState) {
      await attempt(() => api("/api/sim/command", { type: "state", component: t.dataset.liveState, state: t.value }));
      return;
    }
    if (t.dataset.off === undefined) return;
    const m = clone(S.view.project.mission), i = Number(t.dataset.off), j = Number(t.dataset.j);
    const wrench = S.view.robot.action_mode === "wrench";
    const key = wrench ? "wrench_N" : "thrust_N", n = wrench ? 6 : S.view.robot.actuators.length;
    const vals = Array.from({ length: n }, (_, k) => m.phases[i].offline?.[key]?.[k] ?? 0);
    vals[j] = t.value === "" ? 0 : Number(t.value);
    m.phases[i].offline = { [key]: vals };
    await attempt(() => op("mission.update", { mission: m }), (err) => { $("#offline-status").innerHTML = String(errorBox(err)); });
  });
}

export function resetSimulation() { if (S.ui.sim) S.ui.sim.readiness = null; }
