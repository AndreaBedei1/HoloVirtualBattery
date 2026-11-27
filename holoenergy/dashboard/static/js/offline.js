/* Advanced offline energy analysis (Simulation stage): prescribed propulsion per phase, run
   label, start / progress / cancel, and a link to the saved result. The panel keeps its form
   state: values typed and not yet saved survive any re-render of the page (drafts in S.ui), and
   the panel node itself is kept when the page re-renders for an unrelated reason. */
import { $, api, errorBox, html, icon, num, toast } from "./core.js";
import { S, attempt, href, op } from "./state.js";

const clone = (x) => JSON.parse(JSON.stringify(x));
let jobTimer = null;

function columns() {
  const rv = S.view.robot;
  const wrench = rv.action_mode === "wrench";
  return {
    wrench,
    key: wrench ? "wrench_N" : "thrust_N",
    cols: wrench
      ? [["Fx", "N", "surge force"], ["Fy", "N", "sway force"], ["Fz", "N", "heave force"], ["Mx", "N m", "roll moment"], ["My", "N m", "pitch moment"], ["Mz", "N m", "yaw moment"]]
      : rv.actuators.map((a) => [a.id, "N", "thrust"]),
  };
}

/* What the panel's inputs are bound to: if it changes, the panel is drawn again. */
function signature() {
  const m = S.view.project.mission;
  return JSON.stringify([S.view.project.id, S.view.robot.action_mode, S.view.robot.actuators.map((a) => a.id), m.phases.map((p) => [p.name, p.transition])]);
}

export function offlinePanel() {
  const ui = S.ui.sim;
  ui.offDraft = ui.offDraft || {};
  const m = S.view.project.mission;
  const { wrench, key, cols } = columns();
  const job = ui.job;
  const label = ui.offLabel ?? `${m.name}-offline`;
  return html`<details class="panel" id="offline" data-sig="${signature()}" ${ui.offlineOpen ? "open" : ""}><summary><h2>Advanced: offline energy analysis</h2></summary>
    <p class="statement">Results are labelled <strong>offline (no HoloOcean dynamics)</strong>: no vehicle moves; propulsion is the ${wrench ? "force and moment" : "thrust per actuator"} you prescribe for each phase. Arrival phases last their timeout.</p>
    ${wrench ? html`<p class="hint">Fx, Fy, Fz: force along the robot's x, y and z axes (surge, sway, heave). Mx, My, Mz: moments about the same axes (roll, pitch, yaw).</p>` : ""}
    <div class="table-wrap"><table class="data input-table"><caption>Prescribed propulsion per phase (empty = 0)</caption>
      <thead><tr><th scope="col">Phase</th><th scope="col">Duration (s)</th>${cols.map(([c, u, what]) => html`<th scope="col"><abbr title="${what}">${c}</abbr> (${u})</th>`)}</tr></thead>
      <tbody>${m.phases.map((p, i) => {
        const vals = p.offline?.[key] || [];
        const dur = p.transition.type === "time" ? p.transition.duration_s : p.transition.timeout_s;
        return html`<tr><th scope="row">${p.name}</th><td>${num(dur)}</td>${cols.map(([c, u, what], j) => {
          const draft = ui.offDraft[`${i}-${j}`];
          const value = draft !== undefined ? draft : vals[j] ? vals[j] : "";
          return html`<td><label class="sr-only" for="off-${i}-${j}">${p.name} ${what} ${c} (${u})</label><input id="off-${i}-${j}" type="number" step="any" inputmode="decimal" value="${value}" placeholder="0" data-off="${i}" data-j="${j}"></td>`;
        })}</tr>`;
      })}</tbody></table></div>
    <div class="actions"><div class="field inline"><label for="off-label">Run label</label><input id="off-label" maxlength="60" value="${label}"></div>
      <button type="button" class="btn primary" data-action="offline" ${job?.status === "running" ? "disabled" : ""}>Run offline analysis</button></div>
    <div id="offline-status" aria-live="polite">${job ? jobView(job) : ""}</div></details>`;
}

/* Re-use the panel already on the page when it is bound to the same project and phases. */
export function keepOfflinePanel(old, root) {
  const fresh = root.querySelector("#offline");
  if (old && fresh && old.dataset.sig === fresh.dataset.sig) fresh.replaceWith(old);
}

function jobView(job) {
  if (job.status === "running") {
    const pct = job.progress_percent;
    return html`<div class="job-progress"><progress max="100" ${pct === null ? "" : html`value="${pct}"`} aria-label="Offline analysis progress"></progress>
      <p class="progress">${job.cancelling ? "Cancelling…" : "Running…"} ${pct === null ? "" : `${num(pct)} % of mission time`} · ${num(job.elapsed_s)} s elapsed</p>
      <button type="button" class="btn small" data-action="offline-cancel" ${job.cancelling ? "disabled" : ""}>${icon("stop")} Cancel</button></div>`;
  }
  if (job.status === "done") return html`<p class="ready">${icon("check", "ico tiny")} Saved as ${job.run_id}. <a class="btn small primary" href="${href("results", `${job.run_id}.json`)}">View results</a></p>`;
  if (job.status === "cancelled") return html`<p class="muted">${job.message || "Cancelled."}</p>`;
  return errorBox({ payload: job.error });
}

function showJob(job) {
  S.ui.sim.job = job;
  const box = $("#offline-status");
  if (box) box.innerHTML = String(jobView(job));
  const start = $('[data-action="offline"]');
  if (start) start.disabled = job.status === "running";
}

/* One request at a time; backs off on errors and says so instead of failing silently. */
function pollJob(jobId, delay = 400, failures = 0) {
  clearTimeout(jobTimer);
  jobTimer = setTimeout(async () => {
    let job;
    try { job = await api(`/api/job/${jobId}`); } catch (err) {
      if (failures >= 5) { showJob({ status: "error", error: err.payload || { summary: err.message } }); return; }
      pollJob(jobId, Math.min(5000, delay * 2), failures + 1);
      return;
    }
    showJob(job);
    if (job.status === "running") { pollJob(jobId); return; }
    if (job.status === "done") {
      toast("Offline analysis saved");
      const { loadProject } = await import("./state.js");
      await attempt(() => loadProject(S.view.project.id));
    }
  }, delay);
}

export function bindOffline(main) {
  const on = (type, fn) => main.addEventListener(type, (e) => { if (S.route.stage === "simulation") fn(e); });
  main.addEventListener("toggle", (e) => { if (e.target.id === "offline") S.ui.sim.offlineOpen = e.target.open; }, true);
  on("input", (e) => {
    const t = e.target;
    if (t.id === "off-label") S.ui.sim.offLabel = t.value;
    if (t.dataset.off !== undefined) S.ui.sim.offDraft[`${t.dataset.off}-${t.dataset.j}`] = t.value;
  });
  on("click", async (e) => {
    const a = e.target.closest("[data-action]")?.dataset.action;
    if (a === "offline") {
      await attempt(async () => {
        const job = await api(`/api/projects/${S.view.project.id}/offline`, { label: $("#off-label").value });
        showJob(job);
        pollJob(job.job_id);
      }, (err) => { $("#offline-status").innerHTML = String(errorBox(err)); });
    }
    if (a === "offline-cancel" && S.ui.sim.job) {
      await attempt(async () => showJob(await api(`/api/job/${S.ui.sim.job.job_id}/cancel`, {})));
    }
  });
  on("change", async (e) => {
    const t = e.target;
    if (t.dataset.off === undefined) return;
    const m = clone(S.view.project.mission), i = Number(t.dataset.off), j = Number(t.dataset.j);
    const { key, cols } = columns();
    const vals = Array.from({ length: cols.length }, (_, k) => m.phases[i].offline?.[key]?.[k] ?? 0);
    vals[j] = t.value === "" ? 0 : Number(t.value);
    m.phases[i].offline = { [key]: vals };
    const done = await attempt(() => op("mission.update", { mission: m }), (err) => { $("#offline-status").innerHTML = String(errorBox(err)); });
    if (done) delete S.ui.sim.offDraft[`${i}-${j}`];
  });
}
