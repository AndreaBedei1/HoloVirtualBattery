/* Mission stage: HoloOcean scenario (create or import), environment, objective phases with
   transitions and equipment states, and DESERT communications when a modem is installed. */
import { $, api, confirmDialog, download, errorBox, html, icon, num, readFile, toast } from "./core.js";
import { S, attempt, op } from "./state.js";

const clone = (x) => JSON.parse(JSON.stringify(x));
const ENV = [
  ["current_speed_m_s", "Current speed", "m/s", "current_m_s", 'min="0" max="10" step="0.05"'],
  ["current_direction_deg", "Current direction", "deg", "current_m_s", 'min="-360" max="360" step="1"'],
  ["water_temperature_C", "Water temperature", "°C", "water_temperature_C", 'min="-5" max="40" step="0.5"'],
  ["water_density_kg_m3", "Water density", "kg/m³", "water_density_kg_m3", 'min="900" max="1100" step="0.5"'],
];

function scenarioCreateForm(sc) {
  const ref = S.ref, worlds = ref.worlds?.worlds || [];
  const agent = sc?.agent_type || S.view.robot.dynamics.agent || ref.agents[0];
  const loc = sc?.location || [0, 0, -2], rot = sc?.rotation || [0, 0, 0];
  return html`<form id="scenario-create" class="grid-3">
    <div class="field">${worlds.length
      ? html`<label for="sc-world">World</label><select id="sc-world" name="world">${worlds.map((w) => html`<option ${w === (sc?.world || (worlds.includes("SimpleUnderwater") ? "SimpleUnderwater" : worlds[0])) ? "selected" : ""}>${w}</option>`)}</select>`
      : html`<label for="sc-world">World</label><input id="sc-world" name="world" required value="${sc?.world || ""}"><span class="hint">No HoloOcean package found (${ref.worlds?.error || "not configured"}); type an installed world name.</span>`}</div>
    <div class="field"><label for="sc-agent">Vehicle agent type</label><select id="sc-agent" name="agent_type">${ref.agents.map((a) => html`<option ${a === agent ? "selected" : ""}>${a}</option>`)}</select></div>
    <div class="field"><span class="label">Frequency</span><p class="static">100 Hz</p></div>
    <fieldset class="xyz span-3"><legend>Start position (m, world)</legend>${["x", "y", "z"].map((ax, j) => html`<div class="field small"><label for="sc-l${ax}">${ax}</label><input id="sc-l${ax}" name="l${j}" type="number" step="any" value="${loc[j]}"></div>`)}</fieldset>
    <fieldset class="xyz span-3"><legend>Start orientation (deg)</legend>${["roll", "pitch", "yaw"].map((ax, j) => html`<div class="field small"><label for="sc-r${j}">${ax}</label><input id="sc-r${j}" name="r${j}" type="number" step="any" value="${rot[j]}"></div>`)}</fieldset>
    <div class="span-3"><button type="submit" class="btn primary">${sc ? "Update scenario" : "Create scenario"}</button></div>
  </form>`;
}

function scenarioPanel() {
  const m = S.view.project.mission, sc = m.scenario;
  const ui = S.ui.mission;
  // Without a scenario the create/import form below is the answer: no "create one" note.
  const notes = sc ? S.view.mission.compatibility || [] : [];
  let body;
  if (!sc || ui.replace) {
    body = html`<div class="segmented" role="group" aria-label="Scenario source">
        <button type="button" class="seg" data-action="sc-mode" data-mode="create" aria-pressed="${ui.scMode !== "import"}">Create</button>
        <button type="button" class="seg" data-action="sc-mode" data-mode="import" aria-pressed="${ui.scMode === "import"}">Import HoloOcean scenario JSON</button></div>
      ${ui.scMode === "import"
        ? html`<div class="field"><label for="sc-file">Scenario file (.json)</label><input id="sc-file" type="file" accept=".json,application/json"><span class="hint">World, agents, start pose and sensors are read; every other field is kept on export.</span></div>`
        : scenarioCreateForm(sc)}
      ${sc ? html`<button type="button" class="link" data-action="sc-cancel">Keep the current scenario</button>` : ""}
      ${!sc && ui.removed ? html`<p class="undo-row">Scenario removed. <button type="button" class="btn small" data-action="sc-undo">Undo remove</button></p>` : ""}`;
  } else {
    body = html`<dl class="facts cols">
        <div><dt>Source</dt><dd>${sc.mode === "import" ? "Imported scenario" : "Created here"}</dd></div>
        <div><dt>World</dt><dd>${sc.world}</dd></div>
        <div><dt>Agent</dt><dd>${sc.agent_type} (${sc.agent_name})</dd></div>
        <div><dt>Frequency</dt><dd>${sc.ticks_per_sec ? `${sc.ticks_per_sec} Hz` : "not stated"}</dd></div></dl>
      ${sc.mode === "import" && (sc.agents || []).length > 1 ? html`<div class="field"><label for="sc-pick">Controlled agent</label><select id="sc-pick" data-change="agent">${sc.agents.map((a) => html`<option value="${a.name}" ${a.name === sc.agent_name ? "selected" : ""}>${a.name} (${a.type})</option>`)}</select></div>` : ""}
      <form id="scenario-pose" class="grid-3">
        <fieldset class="xyz span-3"><legend>Start position (m, world)</legend>${["x", "y", "z"].map((ax, j) => html`<div class="field small"><label for="sp-l${ax}">${ax}</label><input id="sp-l${ax}" name="l${j}" type="number" step="any" value="${sc.location[j]}"></div>`)}</fieldset>
        <fieldset class="xyz span-3"><legend>Start orientation (deg)</legend>${["roll", "pitch", "yaw"].map((ax, j) => html`<div class="field small"><label for="sp-r${j}">${ax}</label><input id="sp-r${j}" name="r${j}" type="number" step="any" value="${sc.rotation[j]}"></div>`)}</fieldset>
        <p class="hint span-3" id="pose-hint">Saved as soon as you leave a field.</p></form>
      ${sc.sensors?.length ? html`<h3>Sensors in the scenario</h3><ul class="plain">${sc.sensors.map((s) => html`<li>${s.type}${s.note ? html` <span class="tag small">${s.note}</span>` : ""}</li>`)}</ul>` : ""}
      <div class="actions"><button type="button" class="btn" data-action="sc-export">Export scenario JSON</button>
        <button type="button" class="btn" data-action="sc-replace">Replace</button>
        <button type="button" class="btn quiet" data-action="sc-clear">Remove</button></div>`;
  }
  return html`<section class="panel" id="scenario" aria-labelledby="sc-h"><h2 id="sc-h">HoloOcean scenario</h2>${body}
    ${notes.length ? html`<ul class="notes">${notes.map((n) => html`<li class="note-${n.severity}">${n.severity === "error" ? icon("alert", "ico tiny") : icon("info", "ico tiny")} ${n.message}</li>`)}</ul>` : ""}
    <div id="scenario-err"></div></section>`;
}

function environmentPanel() {
  const env = S.view.project.mission.environment || {};
  const labels = S.view.mission.environment_labels;
  return html`<section class="panel" id="environment" aria-labelledby="env-h"><h2 id="env-h">Environment</h2>
    <p class="hint">Your own values; leave empty when not stated. Each line says what the run does with it.</p>
    <div class="env-grid">${ENV.map(([key, label, u, lkey, attrs]) => {
      const l = labels[lkey];
      return html`<div class="field env-field"><label for="env-${key}">${label} (${u})</label>
        <input id="env-${key}" type="number" ${attrs} value="${env[key] ?? ""}" data-env="${key}" placeholder="not set">
        <span class="env-use"><span class="use-tag">${l.native.label}</span> <span class="muted small">in HoloOcean runs · offline: ${l.offline.label}</span></span>
        ${key === "current_direction_deg" ? html`<span class="hint">Direction the water flows to, from +x towards +y.</span>` : ""}</div>`;
    })}</div></section>`;
}

function paramField(p, i, objective) {
  const spec = S.ref.objectives.find((o) => o.type === objective.type).params.find((x) => x.key === p.key);
  const required = spec.required || (objective.type === "transit" && p.key === "heading_deg");
  // A depth phase takes a target depth or a depth change: each field names the other one.
  const pair = { depth_m: "depth_change_m", depth_change_m: "depth_m" };
  const other = objective.type === "depth" && pair[p.key] ? S.ref.objectives.find((o) => o.type === "depth").params.find((x) => x.key === pair[p.key]) : null;
  const hint = other ? `or ${other.label.split(",")[0].toLowerCase()}` : required ? "" : "optional";
  return html`<div class="field small"><label for="ph-${i}-${p.key}">${spec.label} (${spec.unit})</label>
    <input id="ph-${i}-${p.key}" type="number" step="any" value="${objective[p.key] ?? ""}" placeholder="${hint}" data-phase="${i}" data-param="${p.key}" ${required ? "required" : ""}></div>`;
}

function phaseRow(p, i, n) {
  const obj = S.ref.objectives.find((o) => o.type === p.objective.type);
  const devices = Object.entries(S.view.mission.states || {});
  const set = Object.keys(p.equipment || {}).length;
  const t = p.transition;
  return html`<li class="phase" id="phase-${i}">
    <div class="phase-head">
      <span class="phase-num" aria-hidden="true">${i + 1}</span>
      <div class="field inline"><label for="ph-name-${i}" class="sr-only">Phase ${i + 1} name</label><input id="ph-name-${i}" value="${p.name}" maxlength="60" data-phase="${i}" data-key="name"></div>
      <div class="field inline grow"><label for="ph-obj-${i}" class="sr-only">Phase ${i + 1} objective</label><select id="ph-obj-${i}" data-phase="${i}" data-key="objective">
        ${S.ref.objectives.map((o) => html`<option value="${o.type}" ${o.type === p.objective.type ? "selected" : ""}>${o.label}</option>`)}</select></div>
      <div class="phase-tools">
        <button type="button" class="btn icon-only quiet" data-action="up" data-phase="${i}" ${i === 0 ? "disabled" : ""} aria-label="Move phase ${i + 1} up">${icon("up")}</button>
        <button type="button" class="btn icon-only quiet" data-action="down" data-phase="${i}" ${i === n - 1 ? "disabled" : ""} aria-label="Move phase ${i + 1} down">${icon("down")}</button>
        <button type="button" class="btn icon-only quiet" data-action="remove" data-phase="${i}" ${n === 1 ? "disabled" : ""} aria-label="Remove phase ${i + 1}">${icon("trash")}</button></div>
    </div>
    <div class="phase-body">
      ${obj.params.length ? html`<div class="params">${obj.params.map((x) => paramField(x, i, p.objective))}</div>` : html`<p class="muted small params">${p.objective.type === "drift" ? "No thrust: the vehicle drifts with the current." : "You pilot the vehicle during this phase (manual piloting)."}</p>`}
      <div class="transition">
        <div class="field small"><label for="ph-tr-${i}">Ends</label><select id="ph-tr-${i}" data-phase="${i}" data-key="transition">
          <option value="time" ${t.type === "time" ? "selected" : ""}>After a fixed duration</option>
          ${obj.arrival ? html`<option value="arrival" ${t.type === "arrival" ? "selected" : ""}>On arrival (with timeout)</option>` : ""}</select></div>
        <div class="field small"><label for="ph-dur-${i}">${t.type === "time" ? "Duration (s)" : "Timeout (s)"}</label><input id="ph-dur-${i}" type="number" min="0" step="any" value="${t.type === "time" ? t.duration_s : t.timeout_s}" data-phase="${i}" data-key="seconds"></div>
        ${t.type === "arrival" ? html`<div class="field small"><label for="ph-tol-${i}">Arrival tolerance (m)</label><input id="ph-tol-${i}" type="number" min="0" step="any" value="${t.tolerance_m ?? ""}" placeholder="0.3 (runner default)" data-phase="${i}" data-key="tolerance"></div>` : ""}
      </div>
    </div>
    ${devices.length ? html`<details class="phase-eq" ${S.ui.mission.openEq?.[i] ? "open" : ""} data-eq="${i}"><summary>Equipment states <span class="muted">(${set ? `${set} changed` : "all kept"})</span></summary>
      <div class="eq-grid">${devices.map(([name, states]) => html`<div class="field small"><label for="ph-eq-${i}-${name}">${name}</label>
        <select id="ph-eq-${i}-${name}" data-phase="${i}" data-device="${name}"><option value="keep">Keep</option>${states.map((s) => html`<option ${p.equipment?.[name] === s ? "selected" : ""}>${s}</option>`)}</select></div>`)}</div></details>` : ""}
  </li>`;
}

function commsPanel() {
  const modems = S.view.mission.modems || [];
  if (!modems.length) return "";
  const c = S.view.project.mission.communications || { enabled: false };
  return html`<section class="panel" id="communications" aria-labelledby="com-h"><h2 id="com-h">Communications (DESERT)</h2>
    <label class="check"><input type="checkbox" id="com-on" ${c.enabled ? "checked" : ""}> Simulate the modem's network traffic with DESERT</label>
    ${c.enabled ? html`<form id="com-form" class="grid-2">
      <div class="field"><label for="com-modem">Modem</label><select id="com-modem" name="modem">${modems.map((m) => html`<option ${m === c.modem ? "selected" : ""}>${m}</option>`)}</select></div>
      <div class="field"><label for="com-port">DESERT port</label><input id="com-port" name="port" type="number" min="1024" max="65535" value="${c.port ?? 5571}"></div>
      <div class="field"><label for="com-period">Message period (s)</label><input id="com-period" name="period_s" type="number" step="any" min="0" value="${c.period_s ?? ""}" placeholder="not set"></div>
      <div class="field"><label for="com-size">Message size (bytes)</label><input id="com-size" name="payload_bytes" type="number" min="1" value="${c.payload_bytes ?? ""}" placeholder="not set"></div>
      <p class="hint span-2">Observe-only: modem energy follows the TX/RX events DESERT reports; the engine is not managed by HoloEnergy and acoustic source level is never converted to power.</p>
      <div class="span-2"><button type="submit" class="btn">Apply</button></div></form>` : ""}</section>`;
}

export function renderMission(main) {
  S.ui.mission = S.ui.mission || { scMode: "create", openEq: {} };
  const m = S.view.project.mission, sum = S.view.mission.summary;
  main.innerHTML = String(html`<section class="page" aria-labelledby="page-h">
    <header class="page-head"><h1 id="page-h">Mission</h1><p class="lede">${sum.phase_count} phases · up to ${num(sum.max_duration_s)} s${sum.duration_is_upper_bound ? " (arrival phases may end earlier)" : ""}</p></header>
    <div class="two-col">${scenarioPanel()}${environmentPanel()}</div>
    <section class="panel" id="phases" aria-labelledby="ph-h"><div class="panel-head"><h2 id="ph-h">Phases</h2>
      <div class="field inline"><label for="mission-name">Mission name</label><input id="mission-name" value="${m.name}" maxlength="60" data-key="mission-name"></div></div>
      <ol class="phase-list">${m.phases.map((p, i) => phaseRow(p, i, m.phases.length))}</ol>
      <div id="phase-err"></div>
      <button type="button" class="btn" data-action="add-phase">${icon("plus")} Add phase</button>
    </section>
    ${commsPanel()}
  </section>`);
}

async function save(mission, box = "#phase-err") {
  return attempt(() => op("mission.update", { mission }), (err) => { const el = $(box); if (el) el.innerHTML = String(errorBox(err)); else toast(err.message); });
}

function defaults(type) {
  const o = S.ref.objectives.find((x) => x.type === type);
  const out = { type };
  const start = S.view.project.mission.scenario?.location || [0, 0, 0];
  const value = { speed_m_s: 0.25, distance_m: 5, x_m: start[0], y_m: start[1], z_m: start[2] };
  for (const p of o.params) if (p.required) out[p.key] = value[p.key] ?? 0;
  if (type === "depth") out.depth_change_m = 1;
  if (type === "transit") out.heading_deg = 0;
  return out;
}

/* Start pose: autosaved on every committed field (no separate Apply step), checked inline. */
async function savePose(form) {
  const fd = new FormData(form), box = $("#scenario-err");
  const vec3 = (p) => [0, 1, 2].map((j) => fd.get(`${p}${j}`));
  const values = [...vec3("l"), ...vec3("r")];
  if (values.some((v) => v === "" || !Number.isFinite(Number(v)))) {
    box.innerHTML = String(errorBox({ payload: { summary: "Every start position and orientation field needs a number.", fix: "Type 0 for an axis you do not need." } }));
    return;
  }
  box.innerHTML = "";
  const num3 = (p) => vec3(p).map(Number);
  await attempt(() => op("mission.scenario", { action: "update", fields: { location: num3("l"), rotation: num3("r") } }), (err) => { box.innerHTML = String(errorBox(err)); });
}

export function bindMission(main) {
  const on = (type, fn) => main.addEventListener(type, (e) => { if (S.route.stage === "mission") fn(e); });
  main.addEventListener("toggle", (e) => { if (S.route.stage === "mission" && e.target.dataset?.eq !== undefined) S.ui.mission.openEq[e.target.dataset.eq] = e.target.open; }, true);
  on("click", async (e) => {
    const t = e.target.closest("[data-action]");
    if (!t) return;
    const a = t.dataset.action, m = clone(S.view.project.mission), i = Number(t.dataset.phase);
    if (a === "sc-mode") { S.ui.mission.scMode = t.dataset.mode; window.dispatchEvent(new CustomEvent("he:render")); }
    if (a === "sc-replace") { S.ui.mission.replace = true; window.dispatchEvent(new CustomEvent("he:render")); }
    if (a === "sc-cancel") { S.ui.mission.replace = false; window.dispatchEvent(new CustomEvent("he:render")); }
    if (a === "sc-clear") {
      const sc = S.view.project.mission.scenario;
      if (!(await confirmDialog("Remove the HoloOcean scenario", `Remove the scenario (${sc.world}, ${sc.agent_type}) from this mission? HoloOcean runs need one; you can undo right after.`, "Remove"))) return;
      await attempt(async () => {
        const saved = await api(`/api/projects/${S.view.project.id}/export`, { kind: "scenario" });
        S.ui.mission.removed = JSON.stringify(saved.json);
        await op("mission.scenario", { action: "clear" });
      }, (err) => { $("#scenario-err").innerHTML = String(errorBox(err)); });
    }
    if (a === "sc-undo" && S.ui.mission.removed) {
      await attempt(async () => { await op("mission.scenario", { action: "import", text: S.ui.mission.removed }); S.ui.mission.removed = null; toast("Scenario restored"); },
        (err) => { $("#scenario-err").innerHTML = String(errorBox(err)); });
    }
    if (a === "sc-export") {
      await attempt(async () => { const res = await api(`/api/projects/${S.view.project.id}/export`, { kind: "scenario" }); download(res.name, JSON.stringify(res.json, null, 2), "application/json"); });
    }
    if (a === "add-phase") {
      let k = m.phases.length + 1;
      while (m.phases.some((p) => p.name === `phase_${k}`)) k += 1;
      m.phases.push({ name: `phase_${k}`, objective: { type: "hold" }, transition: { type: "time", duration_s: 60 }, equipment: {}, offline: null });
      await save(m);
    }
    if (a === "remove") { m.phases.splice(i, 1); await save(m); }
    if (a === "up" || a === "down") {
      const j = a === "up" ? i - 1 : i + 1;
      [m.phases[i], m.phases[j]] = [m.phases[j], m.phases[i]];
      await save(m);
      document.querySelector(`[data-action="${a}"][data-phase="${j}"]`)?.focus();
    }
  });
  on("change", async (e) => {
    const t = e.target, m = clone(S.view.project.mission);
    if (t.id === "sc-file") {
      const file = t.files[0];
      if (!file) return;
      await attempt(async () => { await op("mission.scenario", { action: "import", text: await readFile(file) }); S.ui.mission.replace = false; toast(`Imported ${file.name}`); },
        (err) => { $("#scenario-err").innerHTML = String(errorBox(err)); });
      return;
    }
    if (t.closest("#scenario-pose")) { await savePose(t.form); return; }
    if (t.dataset.change === "agent") { await attempt(() => op("mission.scenario", { action: "update", fields: { agent_name: t.value } })); return; }
    if (t.dataset.env) {
      const env = { ...m.environment, [t.dataset.env]: t.value === "" ? null : t.value };
      if (t.dataset.env === "current_speed_m_s" && t.value === "") env.current_direction_deg = null;
      m.environment = env;
      await save(m, "#scenario-err");
      return;
    }
    if (t.id === "com-on") { m.communications = { ...(m.communications || {}), enabled: t.checked }; await save(m); return; }
    if (t.dataset.key === "mission-name") { m.name = t.value; await save(m); return; }
    if (t.dataset.phase === undefined) return;
    const p = m.phases[Number(t.dataset.phase)];
    if (t.dataset.key === "name") p.name = t.value;
    if (t.dataset.key === "objective") {
      p.objective = defaults(t.value);
      const arrival = S.ref.objectives.find((o) => o.type === t.value).arrival;
      if (!arrival && p.transition.type === "arrival") p.transition = { type: "time", duration_s: p.transition.timeout_s };
    }
    if (t.dataset.param) p.objective[t.dataset.param] = t.value === "" ? null : t.value;
    if (t.dataset.key === "transition") {
      const secs = p.transition.duration_s ?? p.transition.timeout_s;
      p.transition = t.value === "arrival" ? { type: "arrival", timeout_s: secs } : { type: "time", duration_s: secs };
    }
    if (t.dataset.key === "seconds") p.transition[p.transition.type === "time" ? "duration_s" : "timeout_s"] = t.value;
    if (t.dataset.key === "tolerance") { if (t.value === "") delete p.transition.tolerance_m; else p.transition.tolerance_m = t.value; }
    if (t.dataset.device) {
      const eq = { ...(p.equipment || {}) };
      if (t.value === "keep") delete eq[t.dataset.device]; else eq[t.dataset.device] = t.value;
      p.equipment = eq;
    }
    await save(m);
  });
  on("submit", async (e) => {
    e.preventDefault();
    const f = e.target, fd = new FormData(f);
    const vec3 = (p) => [0, 1, 2].map((j) => Number(fd.get(`${p}${j}`)));
    if (f.id === "scenario-create") {
      await attempt(async () => { await op("mission.scenario", { action: "create", fields: { world: fd.get("world"), agent_type: fd.get("agent_type"), location: vec3("l"), rotation: vec3("r") } }); S.ui.mission.replace = false; },
        (err) => { $("#scenario-err").innerHTML = String(errorBox(err)); });
    }
    if (f.id === "scenario-pose") await savePose(f);
    if (f.id === "com-form") {
      const m = clone(S.view.project.mission);
      m.communications = { enabled: true, ...Object.fromEntries(fd) };
      for (const k of ["period_s", "payload_bytes"]) if (m.communications[k] === "") delete m.communications[k];
      await save(m);
    }
  });
}
