/* Equipment stage: catalogue browser (search, category chips, Add, Source), installed
   instances (state, rail, supply compatibility with a fix), rails panel, custom hardware
   dialog and the evidence drawer. Compatibility and powers come from the API. */
import { $, $$, api, confirmDialog, errorBox, gradeChip, html, icon, num, openDialog, raw, toast, volts, watts } from "./core.js";
import { S, attempt, op } from "./state.js";

const GRADE_WORDS = { A: "A: measured or exact", B: "B: representative", C: "C: proxy", D: "D: user value or assumption" };

function statePowers(states) {
  if (!states?.length) return html`<span class="muted">no defensible power value</span>`;
  return html`${states.map((s, i) => html`${i ? " · " : ""}<span class="state-power"><span class="state">${s.state}</span> ${s.power_W === null || s.power_W === undefined ? (s.max_W ? `≤ ${watts(s.max_W)}` : "unknown") : watts(s.power_W)}${s.max_W && s.power_W !== null && s.power_W !== undefined && s.max_W !== s.power_W ? html` <span class="muted">(max ${watts(s.max_W)})</span>` : ""}</span>`)}`;
}

function catalogueRow(item) {
  return html`<li class="cat-item">
    <span class="cat-icon" title="${item.type}">${icon(item.category)}</span>
    <div class="cat-main">
      <p class="cat-name">${item.name}</p>
      <p class="cat-meta">${item.type}${item.supply_V && item.supply_V[0] !== null && item.supply_V[0] !== undefined ? ` · supply ${volts(item.supply_V)}` : ""}</p>
      <p class="cat-power">${statePowers(item.states)}</p>
    </div>
    <div class="cat-side">
      ${gradeChip(item.grade, item.grade ? GRADE_WORDS[item.grade] : null)}
      <button type="button" class="btn small" data-action="add" data-kind="${item.kind}" data-key="${item.id}" aria-label="Add ${item.name}">${icon("plus")} Add</button>
      <button type="button" class="link small" data-action="source" data-kind="${item.kind}" data-key="${item.id}" aria-label="Source of ${item.name}">Source</button>
    </div></li>`;
}

function filtered() {
  const ui = S.ui.equipment;
  const q = (ui.q || "").trim().toLowerCase();
  return S.ref.catalogue.items.filter((it) => (!ui.cat || it.category === ui.cat)
    && (!q || `${it.name} ${it.type} ${it.manufacturer || ""}`.toLowerCase().includes(q)));
}

function catalogueList() {
  const items = filtered();
  const total = S.ref.catalogue.items.length;
  return html`<div class="cat-scroll" tabindex="0" role="region" aria-label="Catalogue items"><ul class="cat-list">${items.map(catalogueRow)}</ul></div>
    ${items.length ? "" : html`<p class="empty">No item matches. Clear the search or choose another category, or add your own device with “Custom hardware”.</p>`}
    <p class="muted small" aria-live="polite">Showing ${items.length} of ${total} items.</p>`;
}

function railOptions(row, rails) {
  return rails.map((r) => html`<option value="${r.name}" ${r.name === row.rail ? "selected" : ""}>${r.label} (${volts(r.voltage_V)})${row.compatibility.status !== "unknown" && !row.compatibility.compatible_rails.includes(r.name) ? " – incompatible" : ""}</option>`);
}

function compatibility(row, rails) {
  const c = row.compatibility;
  if (c.status === "ok") return html`<p class="compat ok">${icon("check", "ico tiny")} ${c.message}</p>`;
  // Unknown supply range: nothing to check, so nothing shown (no line repeated on every row).
  if (c.status === "unknown") return "";
  const fits = c.compatible_rails.filter((n) => n !== row.rail);
  const label = (n) => rails.find((r) => r.name === n)?.label || n;
  return html`<div class="compat bad" role="note">${icon("alert", "ico tiny")} <span>${c.message}</span>
    <span class="compat-fix">${fits.map((n) => html`<button type="button" class="btn small" data-action="move" data-name="${row.name}" data-rail="${n}">Move to ${label(n)}</button>`)}
    <button type="button" class="btn small" data-action="create-rail" data-name="${row.name}">Create ${num(c.suggested_V)} V rail</button></span></div>`;
}

function installedRow(row, rails) {
  const current = row.states.find((s) => s.state === row.initial_state);
  return html`<li class="inst" id="equipment-${row.name}">
    <div class="inst-head">
      <span class="cat-icon">${icon(row.category)}</span>
      <div class="inst-title"><p class="inst-name">${row.label || row.name}</p><p class="muted small"><span class="inst-id" title="Name used in missions and results">${row.name}</span>${row.provenance === "User supplied" ? html` · <span class="tag small">User supplied</span>` : ""}${row.status !== "configured" ? html` · <span class="tag small warn">no power value: excluded</span>` : ""}</p></div>
      ${gradeChip(row.grade, row.grade ? GRADE_WORDS[row.grade] : null)}
      <button type="button" class="btn icon-only quiet" data-action="rename" data-name="${row.name}" aria-label="Rename ${row.name}">${raw('<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>')}</button>
      <button type="button" class="btn icon-only quiet" data-action="remove" data-name="${row.name}" aria-label="Remove ${row.name}">${icon("trash")}</button>
    </div>
    <div class="inst-fields">
      <div class="field small"><label for="st-${row.name}">Initial state</label><select id="st-${row.name}" data-change="state" data-name="${row.name}">
        ${row.supported_states.map((s) => html`<option value="${s}" ${s === row.initial_state ? "selected" : ""}>${s}</option>`)}</select></div>
      <div class="field small grow"><label for="rail-${row.name}">Rail</label><select id="rail-${row.name}" data-change="rail" data-name="${row.name}">${railOptions(row, rails)}</select></div>
      <p class="inst-power"><span class="muted small">In this state</span><br>${row.initial_state === "OFF" ? "0 W (off)" : current ? (current.power_W === null || current.power_W === undefined ? "unknown" : watts(current.power_W)) : "unknown"}</p>
    </div>
    ${compatibility(row, rails)}
  </li>`;
}

function railsPanel(rails) {
  return html`<section class="panel" id="rails" aria-labelledby="rails-h"><h2 id="rails-h">Rails</h2>
    <p class="hint">A converter without a stated efficiency is charged at 1.0: the energy of its loads is reported as a lower bound.</p>
    <ul class="rail-list">${rails.map((r) => html`<li class="rail-item">
      <div><p class="rail-name">${r.label}</p><p class="muted small">${r.kind === "bus" ? "battery pack, no converter" : r.kind === "direct" ? "pack voltage, no converter" : "converter"} · ${volts(r.voltage_V)}</p></div>
      ${r.kind === "converter" ? html`<div class="field small"><label for="eff-${r.name}">Efficiency (0–1)</label><input id="eff-${r.name}" type="number" step="0.01" min="0.01" max="1" placeholder="unknown" value="${r.efficiency ?? ""}" data-change="efficiency" data-name="${r.name}"></div>
        <p class="small muted rail-note">${r.efficiency_note}</p>` : html`<span></span><span></span>`}
      ${r.kind !== "bus" ? html`<button type="button" class="btn icon-only quiet" data-action="remove-rail" data-name="${r.name}" aria-label="Remove rail ${r.name}">${icon("trash")}</button>` : html`<span></span>`}
    </li>`)}</ul>
    <form id="rail-form" class="rail-add">
      <div class="field small"><label for="rail-name">Name</label><input id="rail-name" name="name" required maxlength="64" placeholder="rail_5V"></div>
      <div class="field small"><label for="rail-kind">Kind</label><select id="rail-kind" name="kind"><option value="converter">Converter</option><option value="direct">Pack direct</option></select></div>
      <div class="field small"><label for="rail-v">Output (V)</label><input id="rail-v" name="output_V" type="number" step="any" min="0"></div>
      <div class="field small"><label for="rail-eff">Efficiency</label><input id="rail-eff" name="efficiency" type="number" step="0.01" min="0" max="1" placeholder="unknown"></div>
      <button type="submit" class="btn">${icon("plus")} Add rail</button>
    </form><div id="rail-err"></div></section>`;
}

export function renderEquipment(main) {
  S.ui.equipment = S.ui.equipment || { q: "", cat: null };
  const ui = S.ui.equipment;
  const v = S.view, eq = v.equipment;
  const cats = S.ref.catalogue.categories;
  main.innerHTML = String(html`<section class="page" aria-labelledby="page-h">
    <header class="page-head"><h1 id="page-h">Equipment</h1><p class="lede">${eq.installed.length} devices on ${v.robot.name}</p></header>
    <div class="equip-grid">
      <section class="panel catalogue" aria-labelledby="cat-h">
        <div class="panel-head"><h2 id="cat-h">Catalogue</h2><button type="button" class="btn" data-action="custom">${icon("plus")} Custom hardware</button></div>
        <div class="field"><label for="cat-q">Search</label><input id="cat-q" type="search" value="${ui.q}" placeholder="Name, type or manufacturer" autocomplete="off"></div>
        <div class="chips" role="group" aria-label="Category">
          <button type="button" class="chip" data-cat="" aria-pressed="${!ui.cat}">All</button>
          ${cats.filter((c) => c.count).map((c) => html`<button type="button" class="chip" data-cat="${c.key}" aria-pressed="${ui.cat === c.key}">${c.label} <span class="chip-count">${c.count}</span></button>`)}
        </div>
        <p class="grade-legend small"><span class="muted">Evidence grade of the power value:</span> ${Object.keys(GRADE_WORDS).map((g) => html`<span class="legend-item">${gradeChip(g, GRADE_WORDS[g])} ${GRADE_WORDS[g].slice(3)}</span>`)}</p>
        <div id="cat-results">${catalogueList()}</div>
      </section>
      <div class="installed-col">
        <section class="panel" id="installed" aria-labelledby="inst-h"><h2 id="inst-h">Installed <span class="count">${eq.installed.length}</span></h2>
          ${eq.installed.length ? html`<ul class="inst-list">${eq.installed.map((r) => installedRow(r, eq.rails))}</ul>`
            : html`<p class="empty">Nothing installed yet. Add items from the catalogue or define your own device.</p>`}
        </section>
        ${railsPanel(eq.rails)}
      </div>
    </div></section>`);
}

/* A new device is scrolled into view, focused and briefly highlighted (not left at the
   bottom of a long list). */
function showInstalled(name) {
  const el = document.getElementById(`equipment-${name}`);
  if (!el) return;
  el.classList.add("just-added");
  el.setAttribute("tabindex", "-1");
  el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  el.focus({ preventScroll: true });
  setTimeout(() => el.classList.remove("just-added"), 2400);
}

/* ---------- evidence drawer ---------- */
async function sourceDrawer(kind, key) {
  const { dialog } = openDialog(html`<div class="drawer-body"><header class="dlg-head"><h2>Evidence</h2><button type="button" class="btn icon-only" data-close aria-label="Close">${icon("x")}</button></header><p class="muted">Loading…</p></div>`, { drawer: true, label: "Evidence" });
  try {
    const d = await api(`/api/catalog/${encodeURIComponent(kind)}/${encodeURIComponent(key)}`);
    const records = d.records || [];
    dialog.querySelector(".drawer-body").innerHTML = String(html`<header class="dlg-head"><h2>${d.manufacturer ? `${d.manufacturer} ` : ""}${d.model}</h2><button type="button" class="btn icon-only" data-close aria-label="Close">${icon("x")}</button></header>
      <p class="muted">${d.type} · supply ${volts(d.supply_V)} · relation ${d.relation || "exact"}</p>
      ${d.notes ? html`<p class="small">${d.notes}</p>` : ""}
      ${records.length ? records.map((r) => html`<article class="record">
        <h3>${r.conditions?.state || r.quantity} ${gradeChip(r.grade, GRADE_WORDS[r.grade])}</h3>
        <dl class="facts">
          <div><dt>Value</dt><dd>${r.value ?? "–"} ${r.unit}${r.value_min !== null && r.value_min !== undefined ? ` (min ${r.value_min})` : ""}${r.value_max !== null && r.value_max !== undefined ? ` (max ${r.value_max})` : ""} · ${r.bound}</dd></div>
          ${Object.keys(r.conditions || {}).length ? html`<div><dt>Conditions</dt><dd>${Object.entries(r.conditions).map(([k, val]) => `${k}: ${val}`).join("; ")}</dd></div>` : ""}
          ${Object.keys(r.location || {}).length ? html`<div><dt>Location</dt><dd>${Object.values(r.location).join(", ")}</dd></div>` : ""}
          ${r.snippet ? html`<div><dt>Quoted</dt><dd>“${r.snippet}”</dd></div>` : ""}
        </dl>
        <ul class="sources">${(r.source_details || []).map((s) => html`<li>${s.kind}: ${s.title || s.id}${s.year ? ` (${s.year})` : ""}
          ${s.url && /^https?:\/\//.test(s.url) ? html` <a href="${s.url}" target="_blank" rel="noopener noreferrer">link</a>` : ""}${s.doi ? html` <a href="https://doi.org/${s.doi}" target="_blank" rel="noopener noreferrer">doi:${s.doi}</a>` : ""}</li>`)}</ul>
        <p class="muted small">Record ${r.id}</p></article>`) : html`<p class="empty">No evidence records: the item has no defensible power value.</p>`}`);
  } catch (err) { dialog.querySelector(".drawer-body").insertAdjacentHTML("beforeend", String(errorBox(err))); }
}

/* ---------- custom hardware dialog ---------- */
function stateRow(i, advanced) {
  return html`<div class="state-row" data-state-row="${i}">
    <div class="field small"><label for="cs-s-${i}">State</label><select id="cs-s-${i}" name="state">${S.ref.catalogue.standard_states.filter((s) => s !== "OFF").map((s, k) => html`<option ${k === (i === 0 ? 2 : 1) ? "selected" : ""}>${s}</option>`)}${advanced ? html`<option value="__custom">Custom name…</option>` : ""}</select></div>
    <div class="field small custom-state" hidden><label for="cs-c-${i}">Custom state name</label><input id="cs-c-${i}" name="custom" maxlength="40" pattern="[A-Za-z0-9_]+"></div>
    <div class="field small"><label for="cs-p-${i}">Power (W)</label><input id="cs-p-${i}" name="power_W" type="number" step="any" min="0"></div>
    <div class="field small"><label for="cs-a-${i}">or current (A)</label><input id="cs-a-${i}" name="current_A" type="number" step="any" min="0"></div>
    <button type="button" class="btn icon-only quiet" data-remove-state aria-label="Remove this state">${icon("trash")}</button></div>`;
}

function customDialog() {
  const rails = S.view.equipment.rails;
  let rows = 1;
  const { dialog } = openDialog(html`<form class="dlg wide" id="custom-form" novalidate>
    <header class="dlg-head"><h2>Custom hardware</h2><button type="button" class="btn icon-only" data-close aria-label="Close">${icon("x")}</button></header>
    <div class="grid-2">
      <div class="field"><label for="cu-name">Name</label><input id="cu-name" name="name" required maxlength="64" placeholder="lab_winch" autofocus><span class="hint">Letters, digits and underscores.</span></div>
      <div class="field"><label for="cu-cat">Category</label><select id="cu-cat" name="category">${S.ref.catalogue.categories.map((c) => html`<option value="${c.key}" ${c.key === "auxiliary" ? "selected" : ""}>${c.label}</option>`)}</select></div>
      <div class="field"><label for="cu-vlo">Supply voltage (V)</label><input id="cu-vlo" name="v_low" type="number" step="any" min="0" placeholder="e.g. 12"><span class="hint">Leave empty if unknown.</span></div>
      <div class="field"><label for="cu-vhi">Supply up to (V, for a range)</label><input id="cu-vhi" name="v_high" type="number" step="any" min="0" placeholder="same as left"></div>
    </div>
    <fieldset class="states"><legend>States: power or current per state</legend>
      <div id="cu-states">${stateRow(0, false)}</div>
      <button type="button" class="btn small" data-add-state>${icon("plus")} Add state</button>
      <label class="check"><input type="checkbox" id="cu-adv"> Advanced: allow custom state names</label>
    </fieldset>
    <div class="grid-2">
      <div class="field"><label for="cu-init">Initial state</label><select id="cu-init" name="initial_state"></select></div>
      <div class="field"><label for="cu-rail">Rail</label><select id="cu-rail" name="rail">${rails.map((r) => html`<option value="${r.name}">${r.label} (${volts(r.voltage_V)})</option>`)}</select></div>
    </div>
    <fieldset class="prov"><legend>Provenance</legend>
      <label class="check"><input type="radio" name="prov" value="user_supplied" checked> User supplied (grade D, not measured): no source needed</label>
      <label class="check"><input type="radio" name="prov" value="documented"> Document a source (stricter rules)</label>
      <div id="cu-doc" class="grid-2" hidden>
        <div class="field"><label for="cu-st">Source type</label><select id="cu-st" name="source_type"><option value="datasheet">Manufacturer datasheet (A, needs URL or DOI)</option><option value="measurement">Own measurement (A, needs a record)</option><option value="paper">Peer-reviewed paper (B, needs URL or DOI)</option><option value="dataset">Experimental dataset (B, needs URL or DOI)</option></select></div>
        <div class="field"><label for="cu-cite">Citation or measurement record</label><input id="cu-cite" name="citation" maxlength="200" placeholder="Datasheet rev B / Bench notebook 7 p. 3"></div>
        <div class="field"><label for="cu-url">Datasheet URL</label><input id="cu-url" name="url" type="url" maxlength="500" placeholder="https://"></div>
        <div class="field"><label for="cu-doi">DOI</label><input id="cu-doi" name="doi" maxlength="200" placeholder="10.xxxx/…"></div>
      </div>
    </fieldset>
    <div data-dialog-error></div>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Add device</button></div>
  </form>`, {
    label: "Custom hardware",
    onSubmit: async (fd, form) => {
      const states = $$(".state-row", form).map((r) => {
        const sel = r.querySelector("[name=state]").value;
        return { state: sel === "__custom" ? r.querySelector("[name=custom]").value : sel, power_W: r.querySelector("[name=power_W]").value, current_A: r.querySelector("[name=current_A]").value };
      });
      const lo = fd.get("v_low"), hi = fd.get("v_high") || lo;
      const documented = fd.get("prov") === "documented";
      const body = {
        name: fd.get("name"), category: fd.get("category"), states, initial_state: fd.get("initial_state"), rail: fd.get("rail"),
        supply_V: lo ? [Number(lo), Number(hi)] : null,
        source: documented ? { type: fd.get("source_type"), citation: fd.get("citation"), url: fd.get("url"), doi: fd.get("doi") } : { type: "user_supplied" },
      };
      await op("equipment.custom", body);
      toast(`Added ${body.name}`);
    },
  });
  const form = dialog.querySelector("form");
  const refreshInit = () => {
    const names = $$(".state-row", form).map((r) => { const v = r.querySelector("[name=state]").value; return v === "__custom" ? (r.querySelector("[name=custom]").value || "").toUpperCase() : v; }).filter(Boolean);
    const init = form.querySelector("#cu-init"), keep = init.value;
    init.innerHTML = String(html`${[...new Set(names), "OFF"].map((n) => html`<option ${n === keep ? "selected" : ""}>${n}</option>`)}`);
  };
  refreshInit();
  form.addEventListener("click", (e) => {
    if (e.target.closest("[data-add-state]")) { form.querySelector("#cu-states").insertAdjacentHTML("beforeend", String(stateRow(rows++, form.querySelector("#cu-adv").checked))); refreshInit(); }
    const rm = e.target.closest("[data-remove-state]");
    if (rm && $$(".state-row", form).length > 1) { rm.closest(".state-row").remove(); refreshInit(); }
  });
  form.addEventListener("change", (e) => {
    if (e.target.name === "prov") form.querySelector("#cu-doc").hidden = e.target.value !== "documented";
    if (e.target.id === "cu-adv") {
      $$("select[name=state]", form).forEach((s) => {
        const has = [...s.options].some((o) => o.value === "__custom");
        if (e.target.checked && !has) s.insertAdjacentHTML("beforeend", '<option value="__custom">Custom name…</option>');
        if (!e.target.checked && has) { s.querySelector('[value="__custom"]').remove(); s.closest(".state-row").querySelector(".custom-state").hidden = true; }
      });
    }
    if (e.target.name === "state") e.target.closest(".state-row").querySelector(".custom-state").hidden = e.target.value !== "__custom";
    refreshInit();
  });
  form.addEventListener("input", (e) => { if (e.target.name === "custom") refreshInit(); });
}

function createRailDialog(name) {
  const row = S.view.equipment.installed.find((r) => r.name === name);
  const c = row.compatibility;
  openDialog(html`<form class="dlg">
    <header class="dlg-head"><h2>Create a compatible rail</h2></header>
    <p>${name} needs ${volts(row.supply_V)}. A converter rail will be created and ${name} moved to it.</p>
    <div class="field"><label for="cr-v">Rail output (V)</label><input id="cr-v" name="output_V" type="number" step="any" min="${row.supply_V[0]}" max="${row.supply_V[1]}" value="${c.suggested_V}" required autofocus></div>
    <p class="hint">Efficiency is left unknown (lower bound); set it in the Rails panel if you know it.</p>
    <div data-dialog-error></div>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Create rail</button></div></form>`,
  { label: "Create a compatible rail", onSubmit: async (fd) => { await op("equipment.rail_compatible", { name, output_V: fd.get("output_V") }); } });
}

function renameDialog(name) {
  openDialog(html`<form class="dlg"><header class="dlg-head"><h2>Rename ${name}</h2></header>
    <div class="field"><label for="ren-name">New name</label><input id="ren-name" name="name" value="${name}" required maxlength="64" autofocus><span class="hint">Mission phases follow the new name.</span></div>
    <div data-dialog-error></div>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Rename</button></div></form>`,
  { label: `Rename ${name}`, onSubmit: async (fd) => { await op("equipment.rename", { name, new_name: fd.get("name") }); } });
}

export function bindEquipment(main) {
  const on = (type, fn) => main.addEventListener(type, (e) => { if (S.route.stage === "equipment") fn(e); });
  on("input", (e) => {
    if (e.target.id === "cat-q") { S.ui.equipment.q = e.target.value; $("#cat-results").innerHTML = String(catalogueList()); }
  });
  on("click", async (e) => {
    const chip = e.target.closest("[data-cat]");
    if (chip) {
      S.ui.equipment.cat = chip.dataset.cat || null;
      $$(".chip", main).forEach((c) => c.setAttribute("aria-pressed", String((c.dataset.cat || null) === S.ui.equipment.cat)));
      $("#cat-results").innerHTML = String(catalogueList());
      return;
    }
    const t = e.target.closest("[data-action]");
    if (!t) return;
    const a = t.dataset.action, name = t.dataset.name;
    if (a === "add") {
      const before = new Set(S.view.equipment.installed.map((r) => r.name));
      S.ui.equipment.pendingAdd = true;
      const v = await attempt(() => op("equipment.add", { kind: t.dataset.kind, key: t.dataset.key }));
      S.ui.equipment.pendingAdd = false;
      const added = v?.equipment.installed.find((r) => !before.has(r.name));
      if (added) { toast(`Added ${added.label || added.name}`); showInstalled(added.name); }
    }
    if (a === "source") sourceDrawer(t.dataset.kind, t.dataset.key);
    if (a === "custom") customDialog();
    if (a === "remove" && await confirmDialog("Remove device", `Remove ${name}? Mission phases stop setting its state.`, "Remove")) await attempt(() => op("equipment.remove", { name }));
    if (a === "rename") renameDialog(name);
    if (a === "move") await attempt(() => op("equipment.rail", { name, rail: t.dataset.rail }));
    if (a === "create-rail") createRailDialog(name);
    if (a === "remove-rail") await attempt(() => op("rails.remove", { name }));
  });
  on("change", async (e) => {
    const t = e.target, kind = t.dataset.change;
    if (kind === "state") await attempt(() => op("equipment.state", { name: t.dataset.name, state: t.value }));
    if (kind === "rail") await attempt(() => op("equipment.rail", { name: t.dataset.name, rail: t.value }));
    if (kind === "efficiency") await attempt(() => op("rails.update", { name: t.dataset.name, fields: { efficiency: t.value === "" ? null : t.value } }));
    if (t.id === "rail-kind") $("#rail-v").disabled = $("#rail-eff").disabled = t.value === "direct";
  });
  on("submit", async (e) => {
    if (e.target.id !== "rail-form") return;
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.target));
    await attempt(() => op("rails.add", { fields }), (err) => { $("#rail-err").innerHTML = String(errorBox(err)); });
  });
}

