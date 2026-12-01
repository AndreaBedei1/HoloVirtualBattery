/* Robot stage: predefined robots as cards, the configuration (read-only or editable), the
   actuator editor beside the live schematic, the battery and the dynamics relation. */
import { $, $$, confirmDialog, errorBox, html, icon, invalidFields, raw, unit, vec } from "./core.js";
import { S, attempt, op } from "./state.js";
import { schematic } from "./schematic.js";

const DYN_LABEL = {
  native: (a) => `HoloOcean ${a}: native geometry`,
  wrench_equivalent: (a) => `Emulate on HoloOcean ${a} (wrench-equivalent: net force and moment of your thrusters)`,
  energy_only: () => "No HoloOcean vehicle (offline energy analysis only)",
};

function card(r, current) {
  const selected = current === r.key && !r.blank;
  const id = r.blank ? "blank" : r.key;
  return html`<article class="robot-card${selected ? " selected" : ""}" aria-labelledby="rc-${id}">
    <div class="rc-schematic">${raw(schematic(r.actuators, { compact: true, label: r.name }))}</div>
    <div class="rc-body">
      <h3 id="rc-${id}">${r.blank ? "New blank custom robot" : r.key === "custom" ? (selected ? r.name : "Custom robot") : r.name}</h3>
      <dl class="facts">
        <div><dt>Actuators</dt><dd>${r.actuator_summary}</dd></div>
        <div><dt>Battery</dt><dd>${r.battery.label}</dd></div>
        <div><dt>Dynamics</dt><dd>${r.dynamics.text}</dd></div>
      </dl>
      <button type="button" class="btn ${selected ? "" : "primary"}" data-action="select" data-key="${r.key}" aria-pressed="${selected}" ${r.blank ? html`data-blank="true"` : ""}>${selected ? "Selected" : r.blank ? "Start from the template" : "Use this robot"}</button>
    </div></article>`;
}

function actuatorTable(rows) {
  return html`<div class="table-wrap"><table class="data">
    <caption class="sr-only">Actuators</caption>
    <thead><tr><th scope="col">#</th><th scope="col">Name</th><th scope="col">Model</th><th scope="col">Position (m)</th><th scope="col">Direction</th></tr></thead>
    <tbody>${rows.map((r) => html`<tr data-row="${r.index}"><td>${r.index + 1}</td><td>${r.id}</td><td>${r.model_label}</td><td>${vec(r.position_m)}</td><td>${vec(r.direction)}</td></tr>`)}</tbody></table></div>`;
}

function numberField(id, label, value, attrs = "", hint = "") {
  return html`<div class="field small"><label for="${id}">${label}</label><input id="${id}" type="number" inputmode="decimal" ${raw(attrs)} value="${value ?? ""}">${hint ? html`<span class="hint">${hint}</span>` : ""}</div>`;
}

function customThruster(r) {
  const u = r.user_thruster || {};
  const i = r.index;
  return html`<details class="sub" open><summary>Custom thruster values (user supplied)</summary>
    <form class="grid-3" data-thruster="${i}" novalidate>
      ${numberField(`th-ff-${i}`, "Max forward thrust (N)", u.max_forward_N, 'name="max_forward_N" step="any" min="0" required')}
      ${numberField(`th-rf-${i}`, "Max reverse thrust (N)", u.max_reverse_N, 'name="max_reverse_N" step="any" min="0" required')}
      ${numberField(`th-pf-${i}`, "Power at max forward (W)", u.power_forward_W, 'name="power_forward_W" step="any" min="0" required')}
      ${numberField(`th-pr-${i}`, "Power at max reverse (W)", u.power_reverse_W, 'name="power_reverse_W" step="any" min="0" required')}
      ${numberField(`th-vl-${i}`, "Supply from (V)", u.supply_min_V, 'name="supply_min_V" step="any" min="0" required')}
      ${numberField(`th-vh-${i}`, "Supply to (V)", u.supply_max_V, 'name="supply_max_V" step="any" min="0" required')}
      <p class="hint span-3">Power between zero and the stated maximum is interpolated linearly between your two points; graded D (user supplied, not measured). The energy model needs both directions.</p>
      <div class="span-3"><button type="submit" class="btn">Apply thruster values</button></div>
      <div class="span-3" id="th-err-${i}"></div>
    </form></details>`;
}

function actuatorRow(r, models, presets) {
  const i = r.index;
  const picking = S.ui.robot?.customOpen === i;  // "Custom thruster" chosen, values not applied yet
  return html`<li class="act-row" data-row="${i}">
    <div class="act-head">
      <span class="act-badge" aria-hidden="true">${i + 1}</span>
      <div class="field inline"><label for="act-id-${i}" class="sr-only">Actuator ${i + 1} name</label><input id="act-id-${i}" class="act-name" value="${r.id}" data-field="id" data-index="${i}" maxlength="64"></div>
      <div class="field inline grow"><label for="act-model-${i}" class="sr-only">Actuator ${i + 1} model</label>
        <select id="act-model-${i}" data-field="model" data-index="${i}">
          ${models.map((m) => html`<option value="${m.key}" ${m.key === r.model_key && !picking ? "selected" : ""}>${m.label}${m.manufacturer && !m.label.startsWith(m.manufacturer) ? ` (${m.manufacturer})` : ""}</option>`)}
          <option value="custom" ${r.custom || picking ? "selected" : ""}>Custom thruster (user supplied)…</option>
          ${!r.model_key ? html`<option value="" selected disabled>${r.model_label}</option>` : ""}
        </select></div>
      <button type="button" class="btn icon-only quiet" data-action="remove-act" data-index="${i}" aria-label="Remove actuator ${i + 1} (${r.id})">${icon("trash")}</button>
    </div>
    ${r.position_m ? html`<div class="act-fields">
      <fieldset class="xyz"><legend>Position (m)</legend>
        ${["x", "y", "z"].map((ax, j) => html`<div class="field small"><label for="act-p${ax}-${i}">${ax}</label><input id="act-p${ax}-${i}" type="number" step="0.01" inputmode="decimal" value="${r.position_m[j]}" data-field="position" data-axis="${j}" data-index="${i}"></div>`)}
      </fieldset>
      <fieldset class="orient"><legend>Orientation</legend>
        <div class="field small"><label for="act-pre-${i}">Preset</label><select id="act-pre-${i}" data-field="preset" data-index="${i}">
          <option value="" ${r.preset ? "" : "selected"}>Custom angle</option>
          ${presets.map((p) => html`<option value="${p.key}" ${p.key === r.preset ? "selected" : ""}>${p.label}</option>`)}</select></div>
        <div class="field small"><label for="act-yaw-${i}">Yaw (deg)</label><input id="act-yaw-${i}" type="number" step="1" min="-360" max="360" value="${r.yaw_deg}" data-field="yaw_deg" data-index="${i}"></div>
        <div class="field small"><label for="act-pitch-${i}">Pitch (deg)</label><input id="act-pitch-${i}" type="number" step="1" min="-90" max="90" value="${r.pitch_deg}" data-field="pitch_deg" data-index="${i}"></div>
        <p class="direction"><span class="muted">Direction</span> <output id="act-dir-${i}">${vec(r.direction)}</output></p>
      </fieldset>
    </div>` : html`<p class="muted small">No geometry declared for this actuator.</p>`}
    ${r.custom || S.ui.robot?.customOpen === i ? customThruster(r) : ""}
  </li>`;
}

function batteryPanel(rv) {
  const b = rv.battery;
  const editable = rv.editable;
  const batteries = S.ref.batteries || [];
  const facts = html`<dl class="facts cols">
    <div><dt>Nominal voltage</dt><dd>${unit(b.nominal_voltage_V, "V")}</dd></div>
    <div><dt>Capacity</dt><dd>${b.capacity_Ah !== null && b.capacity_Ah !== undefined ? unit(b.capacity_Ah, "Ah") : unit(b.capacity_Wh, "Wh")}</dd></div>
    <div><dt>Cutoff voltage</dt><dd>${b.cutoff_voltage_V === null || b.cutoff_voltage_V === undefined ? "not stated" : unit(b.cutoff_voltage_V, "V")}</dd></div>
    <div><dt>Max current</dt><dd>${b.max_current_A === null || b.max_current_A === undefined ? "not stated" : unit(b.max_current_A, "A")}</dd></div></dl>`;
  const proxy = b.proxy ? html`<p class="note">Literature-derived proxy: cell-level OCV data scaled to the pack (grade C).</p>` : "";
  if (!editable) {
    return html`<section class="panel" id="battery" aria-labelledby="bat-h"><h2 id="bat-h">Battery</h2>
      <p><strong>${b.label}</strong>${b.manufacturer ? html` <span class="muted">· ${b.manufacturer}</span>` : ""}</p>${facts}${proxy}</section>`;
  }
  const custom = b.custom;
  const u = b.user_supplied || {};
  return html`<section class="panel" id="battery" aria-labelledby="bat-h"><h2 id="bat-h">Battery</h2>
    <div class="field"><label for="bat-choice">Pack</label><select id="bat-choice" data-action-change="battery">
      ${batteries.map((x) => html`<option value="${x.key}" ${x.key === b.library_key && !S.ui.robot?.customBattery ? "selected" : ""}>${x.label}${x.proxy ? " (literature-derived proxy)" : ""}</option>`)}
      <option value="custom" ${custom || S.ui.robot?.customBattery ? "selected" : ""}>Custom pack (your values)…</option></select></div>
    ${facts}${proxy}
    ${custom || S.ui.robot?.customBattery ? html`<form id="bat-form" class="grid-2" novalidate>
      ${numberField("bat-ah", "Capacity (Ah)", u.capacity_Ah ?? b.capacity_Ah, 'name="capacity_Ah" step="any" min="0" required')}
      ${numberField("bat-v", "Nominal voltage (V)", u.nominal_voltage_V ?? b.nominal_voltage_V, 'name="nominal_voltage_V" step="any" min="0" required')}
      ${numberField("bat-cut", "Cutoff voltage (V)", u.cutoff_voltage_V ?? "", 'name="cutoff_voltage_V" step="any" min="0"')}
      ${numberField("bat-i", "Max current (A)", u.max_current_A ?? b.max_current_A, 'name="max_current_A" step="any" min="0" required')}
      <details class="sub span-2"><summary>Advanced: electrochemical parameters</summary>
        <div class="grid-2">${numberField("bat-r", "Internal resistance (ohm)", "", 'name="internal_resistance_ohm" step="any" min="0"')}
        <div class="field small"><label for="bat-ocv">OCV curve (one “SOC, V” pair per line)</label><textarea id="bat-ocv" name="ocv_curve" rows="4" placeholder="0, 12.0&#10;1, 16.8"></textarea></div></div>
        <p class="hint">Both or neither. Without them the pack is an energy store (capacity × nominal voltage).</p></details>
      <div class="span-2"><button type="submit" class="btn primary">Apply custom pack</button></div>
      <div id="bat-err" class="span-2"></div></form>` : ""}
  </section>`;
}

function dynamicsPanel(rv) {
  const d = rv.dynamics;
  return html`<section class="panel" id="dynamics" aria-labelledby="dyn-h"><h2 id="dyn-h">Relation to HoloOcean dynamics</h2>
    <p><strong>${d.text}</strong></p>
    ${rv.editable && d.options ? html`<div class="field"><label for="dyn-choice">Simulate on</label><select id="dyn-choice" data-action-change="dynamics">
      ${d.options.map((o) => html`<option value="${o.mode}|${o.agent || ""}" ${o.mode === d.mode && (o.agent || null) === (d.agent || null) ? "selected" : ""} ${o.available ? "" : "disabled"}>${DYN_LABEL[o.mode](o.agent)}${o.available ? "" : ` (unavailable: ${o.reason})`}</option>`)}
    </select></div>` : ""}
    <p class="hint">${d.mode === "wrench_equivalent" ? "HoloOcean moves its own vehicle with the force and moment your layout produces; your actuators' power is computed from your layout." : d.mode === "native" ? "The simulator's own thrusters are the robot's thrusters." : `Only the offline energy analysis is possible: no HoloOcean vehicle moves. To run this layout in HoloOcean, choose “${DYN_LABEL.wrench_equivalent("BlueROV2")}” above (when offered), or start from a predefined BlueROV2 robot and press Customize configuration.`}</p>
  </section>`;
}

export function renderRobot(main) {
  const v = S.view, rv = v.robot, ref = S.ref;
  S.ui.robot = S.ui.robot || {};
  const current = rv.kind === "custom" ? "custom" : rv.key;
  // The Custom card shows the project's own custom robot once there is one.
  const mine = rv.kind === "custom" ? { key: "custom", name: rv.name, actuators: rv.actuators, actuator_summary: rv.actuator_summary, battery: rv.battery, dynamics: rv.dynamics } : null;
  const main4 = ref.robots.filter((r) => r.group !== "Other profiles").map((r) => (r.key === "custom" && mine ? mine : r));
  // ...and the blank template stays available next to it.
  const template = ref.robots.find((r) => r.key === "custom");
  if (mine && template) main4.push({ ...template, blank: true });
  const others = ref.robots.filter((r) => r.group === "Other profiles");
  const sel = S.ui.robot.selected ?? null;
  main.innerHTML = String(html`<section class="page" aria-labelledby="page-h">
    <header class="page-head"><h1 id="page-h">Robot</h1><p class="lede">${rv.name} · ${rv.actuator_summary}</p></header>
    <section class="panel" aria-labelledby="pick-h"><h2 id="pick-h">Choose a robot</h2>
      <div class="robot-grid">${main4.map((r) => card(r, current))}</div>
      <details class="others" ${others.some((r) => r.key === current) ? "open" : ""}><summary>Other profiles (${others.length}): demonstrations and literature proxies</summary>
        <div class="robot-grid">${others.map((r) => card(r, current))}</div></details>
    </section>
    <section class="panel" id="robot-config" aria-labelledby="cfg-h">
      <div class="panel-head"><h2 id="cfg-h">${rv.name}</h2>
        ${rv.editable
          ? html`<span class="tag">Custom${rv.derived_label ? ` · derived from ${rv.derived_label}` : ""}</span>`
          : html`<span class="tag">Predefined · read-only</span><button type="button" class="btn primary" data-action="customize">Customize configuration</button>`}</div>
      <div id="robot-errors">${rv.errors.map((e) => errorBox({ payload: e }))}</div>
      ${rv.editable ? html`<div class="field inline-label"><label for="robot-name">Robot name</label><input id="robot-name" value="${rv.name}" maxlength="80" data-action-change="rename"></div>` : ""}
      <div class="config-grid">
        <div class="act-col">
          <h3>Actuators <span class="count">${rv.actuators.length}</span></h3>
          ${rv.editable && rv.actuators.length
            ? html`<ol class="act-list">${rv.actuators.map((r) => actuatorRow(r, ref.thruster_models, ref.presets))}</ol>
              <p class="hint">Every actuator thrusts forward and in reverse: the energy model needs both directions.</p>
              <div class="add-row"><div class="field inline"><label for="add-preset">Orientation</label><select id="add-preset">${ref.presets.map((p) => html`<option value="${p.key}">${p.label}</option>`)}</select></div>
              <button type="button" class="btn" data-action="add-act">${icon("plus")} Add actuator</button></div>`
            : actuatorTable(rv.actuators)}
        </div>
        <div class="schematic-col" id="schematic">${raw(schematic(rv.actuators, { selected: sel }))}
          <p class="hint">Numbers match the actuator list. Arrow: thrust direction for a positive command; dot / cross: towards / away from the viewer.</p></div>
      </div>
    </section>
    <div class="two-col">${batteryPanel(rv)}${dynamicsPanel(rv)}</div>
  </section>`);
}

function highlight(index) {
  S.ui.robot.selected = index;
  $$("#schematic .act").forEach((g) => g.classList.toggle("active", Number(g.dataset.act) === index));
  $$("#schematic .act-num").forEach((t) => t.classList.toggle("active", (t.dataset.nums || "").split(",").map(Number).includes(index + 1)));
  $$(".act-row").forEach((r) => r.classList.toggle("active", Number(r.dataset.row) === index));
}

function rerender() { window.dispatchEvent(new CustomEvent("he:render")); }

function parseOcv(text) {
  const lines = String(text || "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
  return lines.map((l) => l.split(/[,;\s]+/).filter(Boolean));
}

export function bindRobot(main) {
  const on = (type, fn) => main.addEventListener(type, (e) => { if (S.route.stage === "robot") fn(e); });
  on("click", async (e) => {
    const t = e.target.closest("[data-action]");
    if (!t || !main.contains(t)) return;
    const a = t.dataset.action;
    if (a === "select") {
      if (t.getAttribute("aria-pressed") === "true") return;
      const ok = await confirmDialog("Change robot", "Switching robot replaces the actuators, battery and installed equipment of this project. The mission is kept.", "Use this robot");
      if (ok) await attempt(() => op("robot.select", { key: t.dataset.key }));
    }
    if (a === "customize") await attempt(() => op("robot.customize"));
    if (a === "add-act") await attempt(() => op("robot.actuator.add", { preset: $("#add-preset").value }));
    if (a === "remove-act") await attempt(() => op("robot.actuator.remove", { index: Number(t.dataset.index) }));
  });
  on("focusin", (e) => {
    const row = e.target.closest(".act-row");
    if (row) highlight(Number(row.dataset.row));
  });
  on("change", async (e) => {
    const t = e.target;
    if (t.dataset.field) {
      const i = Number(t.dataset.index);
      const rv = S.view.robot;
      let fields = null;
      if (t.dataset.field === "id") fields = { id: t.value };
      if (t.dataset.field === "position") {
        const p = [...rv.actuators[i].position_m];
        p[Number(t.dataset.axis)] = t.value;
        fields = { position_m: p };
      }
      if (t.dataset.field === "preset" && t.value) fields = { preset: t.value };
      if (t.dataset.field === "yaw_deg" || t.dataset.field === "pitch_deg") fields = { [t.dataset.field]: t.value };
      if (t.dataset.field === "model") {
        if (t.value === "custom") { S.ui.robot.customOpen = i; rerender(); return; }
        fields = { model: t.value };
      }
      if (fields) await attempt(() => op("robot.actuator.update", { index: i, fields }));
      return;
    }
    const act = t.dataset.actionChange;
    if (act === "battery") {
      if (t.value === "custom") { S.ui.robot.customBattery = true; rerender(); return; }
      S.ui.robot.customBattery = false;
      await attempt(() => op("robot.battery", { key: t.value }));
    }
    if (act === "dynamics") {
      const [mode, agent] = t.value.split("|");
      await attempt(() => op("robot.dynamics", { mode, agent: agent || null }));
    }
    if (act === "rename") await attempt(() => op("robot.rename", { name: t.value }));
  });
  on("submit", async (e) => {
    const form = e.target;
    e.preventDefault();
    if (form.dataset.thruster !== undefined) {
      const box = $(`#th-err-${form.dataset.thruster}`);
      if (invalidFields(form, box)) return;
      const thruster = Object.fromEntries(new FormData(form));
      const done = await attempt(() => op("robot.actuator.update", { index: Number(form.dataset.thruster), fields: { model: "custom", thruster } }),
        (err) => { const el = $(`#th-err-${form.dataset.thruster}`); if (el) el.innerHTML = String(errorBox(err)); });
      if (done) S.ui.robot.customOpen = null;
    }
    if (form.id === "bat-form") {
      if (invalidFields(form, $("#bat-err"))) return;
      const fields = Object.fromEntries(new FormData(form));
      fields.ocv_curve = parseOcv(fields.ocv_curve);
      if (!fields.ocv_curve.length) delete fields.ocv_curve;
      await attempt(() => op("robot.battery", { fields }), (err) => { $("#bat-err").innerHTML = String(errorBox(err)); });
    }
  });
}

