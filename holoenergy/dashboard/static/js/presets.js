/* Ready scenarios on the Mission stage: four presets (world, start pose, phases) served by the
   Python API (holoenergy/dashboard/presets/*.json). Choosing one replaces the project's world,
   start pose and phases on the server; cameras, sonars, lights and modems are switched off so
   the run shows the vehicle moving and the battery draining. "Run it in HoloOcean" opens the
   Simulation stage and starts the automatic mission as soon as the readiness check passes. */
import { $, api, confirmDialog, errorBox, html, icon, num, toast } from "./core.js";
import { S, attempt, go } from "./state.js";
import { routeList, routeMap, routePoints } from "./route.js";

const WORLD_NOTE = { Dam: "Reservoir dam", OpenWater: "Open sea floor", PierHarbor: "Harbour piers", SimpleUnderwater: "Small basin" };
const minutes = (s) => (s < 90 ? `${num(Math.round(s / 10) * 10)} s` : `${num(Math.round(s / 30) / 2)} min`);

export const presetList = () => S.ref.scenario_presets || [];
export const currentPreset = () => {
  const m = S.view.project.mission;
  return m.mode === "preset" && m.preset ? presetList().find((p) => p.id === m.preset) || null : null;
};

function card(p, chosen) {
  const pts = p.route.map(([x, y, z], i) => ({ x, y, z, phase: i ? "" : null }));
  return html`<article class="preset-card${chosen ? " selected" : ""}" aria-labelledby="pc-${p.id}">
    <div class="pc-map">${routeMap({ points: pts, id: `pc-map-${p.id}`, title: `${p.title}: route`, compact: true })}</div>
    <div class="pc-body">
      <p class="pc-world">${WORLD_NOTE[p.world] || "HoloOcean world"} · <span class="pc-world-name">${p.world}</span></p>
      <h3 id="pc-${p.id}">${p.title}</h3>
      <p class="pc-sum">${p.summary}</p>
      <p class="pc-facts"><span>BlueROV2 Heavy</span><span>${num(p.route_m)} m route</span><span>about ${minutes(p.nominal_s)} at the planned speeds</span><span>Sensors off</span></p>
      ${chosen
        ? html`<p class="pc-chosen">${icon("check", "ico tiny")} Set up in this mission</p>`
        : html`<button type="button" class="btn ${S.view.project.mission.preset ? "" : "primary"}" data-action="use-preset" data-preset="${p.id}">Use this scenario</button>`}
    </div></article>`;
}

function chosenPanel(p) {
  const m = S.view.project.mission, sc = m.scenario;
  const pts = routePoints(sc?.location, m.phases);
  const off = Object.keys(m.phases[0]?.equipment || {}).filter((k) => m.phases[0].equipment[k] === "OFF");
  return html`<section class="panel preset-chosen" id="preset-chosen" aria-labelledby="pch-h">
    <div class="panel-head"><h2 id="pch-h">${p.title} in ${p.world}</h2><span class="tag warn" title="${p.verification || ""}">to be verified in a native run</span></div>
    <div class="pch-grid">
      <div>${routeMap({ points: pts, id: "preset-route", title: "Route seen from above" })}</div>
      <div>
        <dl class="facts">
          <div><dt>World</dt><dd>${p.world}</dd></div>
          <div><dt>Vehicle</dt><dd>${S.view.robot.name}${sc ? ` (HoloOcean ${sc.agent_type}), starts at x ${num(sc.location[0])}, y ${num(sc.location[1])}, ${num(-sc.location[2])} m deep` : ""}</dd></div>
          <div><dt>Phases</dt><dd>${m.phases.length} · up to ${num(S.view.mission.summary.max_duration_s)} s if every phase uses its full time</dd></div>
          <div><dt>Equipment</dt><dd>${off.length ? `${off.join(", ")} off (no camera or sonar capture)` : "No camera, sonar, light or modem installed"}</dd></div>
          <div><dt>In HoloOcean</dt><dd>The HoloOcean window opens and follows the vehicle; the live view shows the battery.</dd></div>
        </dl>
        ${routeList(pts)}
      </div>
    </div>
    <details class="sub"><summary>Where the coordinates come from</summary><ul class="plain small">
      ${Object.entries(p.sources).map(([k, v]) => html`<li><strong>${k.replace("_", " ")}:</strong> ${v}</li>`)}
      <li>${p.verification}</li></ul></details>
    <div class="actions"><button type="button" class="btn primary big" data-action="preset-run">${icon("play")} Run it in HoloOcean</button>
      <button type="button" class="btn" data-action="preset-edit">Edit as my own plan</button></div>
    <div id="preset-err"></div></section>`;
}

export function presetPanels() {
  const chosen = currentPreset();
  return html`<section class="panel" id="presets" aria-labelledby="ps-h"><h2 id="ps-h">Ready scenarios</h2>
      <p class="hint">Each one sets the HoloOcean world, the start and the route. Pick one, then run it.</p>
      <div class="preset-grid">${presetList().map((p) => card(p, chosen?.id === p.id))}</div>
      <div id="presets-err"></div></section>
    ${chosen ? chosenPanel(chosen) : ""}`;
}

async function usePreset(id) {
  const m = S.view.project.mission, p = presetList().find((x) => x.id === id);
  if (!p) return;
  // The current phases are the user's own (not a ready scenario's) and a world was set: ask.
  if (!m.preset && m.scenario && !(await confirmDialog(`Use “${p.title}”`, "This replaces the world, the start position and the phases of this mission with the ready scenario. Your current phases are not kept.", "Use it"))) return;
  const box = $("#presets-err");
  await attempt(async () => {
    S.view = await api(`/api/projects/${S.view.project.id}/preset`, { preset: id });
    toast(`${p.title} is set up`);
    window.dispatchEvent(new CustomEvent("he:render"));
    $("#preset-chosen")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, (err) => { if (box) box.innerHTML = String(errorBox(err)); });
}

export function bindPresets(main, { setMode }) {
  main.addEventListener("click", async (e) => {
    if (S.route.stage !== "mission") return;
    const t = e.target.closest("[data-action]");
    if (!t) return;
    const a = t.dataset.action;
    if (a === "use-preset") await usePreset(t.dataset.preset);
    if (a === "preset-edit") await setMode("plan");
    if (a === "preset-run") { S.ui.sim = { ...(S.ui.sim || {}), autostart: true }; go("simulation"); }
  });
}
