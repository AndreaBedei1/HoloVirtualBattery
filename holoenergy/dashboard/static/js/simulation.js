/* Simulation stage: two primary actions (automatic mission, manual piloting in HoloOcean), a
   compact readiness list, the live view (telemetry from the runner) with stop-and-save, the
   manual piloting panel, and the collapsed offline energy analysis. */
import { $, api, errorBox, html, icon, num, raw, watts } from "./core.js";
import { S, attempt, href } from "./state.js";
import { effortBars } from "./schematic.js";
import { bindCharts, lineChart } from "./charts.js";
import { bindPilot, pilotPanel, startPilot, stopPilot } from "./pilot.js";
import { bindOffline, keepOfflinePanel, offlinePanel } from "./offline.js";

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

function actionState() {
  const r = S.ui.sim.readiness, session = S.ui.sim.session;
  const busy = Boolean(session && ACTIVE.has(session.state));
  const blocked = !r || !r.ready;
  const hint = !r ? "Checking readiness…" : blocked ? `Blocked by ${r.blocking.length} item${r.blocking.length > 1 ? "s" : ""} below.`
    : busy ? "A session is running." : S.ref.native_available ? "One HoloOcean instance at a time; telemetry streams to this page." : "";
  return { disabled: blocked || busy, busy, hint: S.ui.sim.checking && r ? `${hint} Re-checking…` : hint };
}

export function renderSimulation(main) {
  S.ui.sim = S.ui.sim || {};
  const v = S.view, m = v.project.mission, sc = m.scenario;
  const r = S.ui.sim.readiness;
  const session = S.ui.sim.session;
  const { disabled, busy, hint } = actionState();
  const keep = main.querySelector("#offline");
  main.innerHTML = String(html`<section class="page" aria-labelledby="page-h">
    <header class="page-head"><h1 id="page-h">Simulation</h1><p class="lede">${v.robot.name} · ${m.name} · ${sc ? `${sc.world}, ${sc.agent_type}` : "no HoloOcean scenario"}</p></header>
    <section class="panel" id="sim-actions" aria-label="Start a simulation">
      <div class="primary-actions">
        <button type="button" class="btn primary big" data-action="run-auto" ${disabled ? "disabled" : ""}>${icon("play")} Run automatic mission in HoloOcean</button>
        <button type="button" class="btn big" data-action="run-manual" ${disabled ? "disabled" : ""}>${icon("gamepad")} Pilot manually in HoloOcean</button>
      </div>
      <p class="hint" id="sim-hint">${hint}</p>
      ${session?.saved?.file ? html`<p class="ready">${icon("check", "ico tiny")} Run saved${session.saved.partial ? " (partial: stopped before the end)" : ""}. <a class="btn small primary" href="${href("results", session.saved.file)}">View results</a></p>` : ""}
      ${session?.saved && !session.saved.file ? html`<p class="issue attention"><span class="issue-icon" aria-hidden="true">${icon("alert")}</span><span>The last run (${session.state}) ended without a saved result: ${session.saved.message}</span></p>` : ""}
      <div id="sim-err"></div>
    </section>
    <section class="panel" id="readiness" aria-labelledby="rd-h"><h2 id="rd-h">Readiness</h2><div id="readiness-body">${r ? readinessView(r) : html`<p class="muted">Checking…</p>`}</div></section>
    <section class="panel" id="live" aria-labelledby="live-h"><h2 id="live-h">Live view</h2><div id="live-body">${S.ui.sim.state && (S.ui.sim.state.latest || busy) ? liveView(S.ui.sim.state, session) : html`<p class="empty">No simulation is streaming. Start a run above; the HoloOcean runner sends its telemetry to UDP port ${S.ref.telemetry_port || "of this server"}.</p>`}</div></section>
    ${S.ui.sim.pilotOpen || (session?.mode === "manual" && busy) ? pilotPanel() : html`<p><button type="button" class="link" data-action="pilot-test">Test the gamepad or keyboard</button></p>`}
    ${offlinePanel()}
  </section>`);
  keepOfflinePanel(keep, main);
  bindCharts(main);
  if ($("#pilot")) startPilot(); else stopPilot();
  refreshReadiness();
  startPolling();
}

/* Readiness is fetched once per project revision (the server caches it by content as well);
   concurrent renders share one request, and the answer only patches the readiness list and the
   start buttons: the rest of the page, and any form field, is left alone. */
const inflight = new Map();
const readinessKey = () => `${S.view.project.id}:${S.view.project.revision || 0}`;

function patchReadiness() {
  const body = $("#readiness-body");
  if (!body) return;
  const r = S.ui.sim.readiness;
  if (r) body.innerHTML = String(readinessView(r));
  const { disabled, hint } = actionState();
  document.querySelectorAll('[data-action="run-auto"], [data-action="run-manual"]').forEach((b) => { b.disabled = disabled; });
  const h = $("#sim-hint");
  if (h) h.textContent = hint;
}

function refreshReadiness() {
  const key = readinessKey();
  if (S.ui.sim.readinessKey === key || inflight.has(key)) return inflight.get(key);
  S.ui.sim.checking = true;
  const job = attempt(async () => {
    const r = await api(`/api/projects/${S.view.project.id}/readiness`, {});
    if (!S.view || readinessKey() !== key) return;  // the project changed meanwhile
    S.ui.sim.readiness = r;
    S.ui.sim.readinessKey = key;
    S.ui.sim.session = r.session;
  }, (err) => { const el = $("#readiness-body"); if (el) el.innerHTML = String(errorBox(err)); }).finally(() => {
    inflight.delete(key);
    S.ui.sim.checking = inflight.size > 0;
    if (S.route.stage === "simulation") patchReadiness();
  });
  inflight.set(key, job);
  return job;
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
        if (before !== after && (ACTIVE.has(before) || ACTIVE.has(after)) && S.route.stage === "simulation") {
          if (ACTIVE.has(before) && !ACTIVE.has(after)) {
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

export function bindSimulation(main) {
  bindPilot(main);
  bindOffline(main);
  const on = (type, fn) => main.addEventListener(type, (e) => { if (S.route.stage === "simulation") fn(e); });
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
  });
  on("change", async (e) => {
    const t = e.target;
    if (t.dataset.liveState) await attempt(() => api("/api/sim/command", { type: "state", component: t.dataset.liveState, state: t.value }));
  });
}

/* A different project was opened: nothing of the previous one's simulation state applies. */
export function resetSimulation() { S.ui.sim = {}; }
