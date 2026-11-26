/* Charts (dataviz rules): one y axis per chart, the same plot margins and time domain for
   stacked charts (aligned axes), 2 px lines, breaks at gaps (null) never interpolated, legend
   for 2+ series plus direct end labels, crosshair readout on hover/keyboard, and a table view
   for every chart. Series colours: reference categorical palette slots 1-4, validated with
   validate_palette.js (light, white surface; relief = labels + table view). */
import { esc, html, icon, num, raw } from "./core.js";

/* Width in user units follows the viewport so that 11 px text stays about 11 px on a phone;
   every chart drawn in one render uses the same width and margins (aligned time axes). */
function frame() {
  const W = Math.round(Math.max(340, Math.min(720, window.innerWidth - 56)));
  return { W, M: { l: 48, r: W < 520 ? 60 : 92, t: 12, b: 30 } };
}

function nice(lo, hi, count = 4) {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { lo: 0, hi: 1, ticks: [0, 1] };
  if (lo === hi) { const pad = Math.abs(lo) * 0.05 || 1; lo -= pad; hi += pad; }
  const span = hi - lo, raw0 = span / count, mag = 10 ** Math.floor(Math.log10(raw0));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => span / s <= count) || 10 * mag;
  const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let v = a; v <= b + step / 2; v += step) ticks.push(Number(v.toPrecision(10)));
  return { lo: a, hi: b, ticks };
}

function tickText(v) {
  const a = Math.abs(v);
  if (a >= 1e4) return `${num(v / 1e3, 3)}K`;
  return Number(v.toPrecision(6)).toLocaleString("en-US", { maximumFractionDigits: 3 });
}

/* Line chart. ``x``: times (null = gap), ``series``: [{label, values}], ``domain``: [t0, t1]. */
export function lineChart({ id, title, unit, x, series, domain, height = 200, zero = false }) {
  const { W, M } = frame();
  const H = height, pw = W - M.l - M.r, ph = H - M.t - M.b;
  const vals = series.flatMap((s) => s.values.filter((v) => typeof v === "number"));
  const has = vals.length > 0;
  let lo = has ? Math.min(...vals) : 0, hi = has ? Math.max(...vals) : 1;
  if (zero) lo = Math.min(0, lo);
  const yn = nice(lo, hi), xn = nice(domain[0], domain[1], W < 520 ? 4 : 6);
  const xd = [domain[0], domain[1] > domain[0] ? domain[1] : domain[0] + 1];
  const sx = (t) => M.l + ((t - xd[0]) / (xd[1] - xd[0])) * pw;
  const sy = (v) => M.t + ph - ((v - yn.lo) / (yn.hi - yn.lo)) * ph;
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${id}-t ${id}-d" tabindex="0" data-chart="${id}">`;
  svg += `<desc id="${id}-d">${esc(`${title} in ${unit} over time; ${series.length} series. Use the table view for every value.`)}</desc>`;
  for (const t of yn.ticks) {
    svg += `<line class="grid" x1="${M.l}" x2="${M.l + pw}" y1="${sy(t).toFixed(1)}" y2="${sy(t).toFixed(1)}"/>`;
    svg += `<text class="tick" x="${M.l - 6}" y="${(sy(t) + 4).toFixed(1)}" text-anchor="end">${esc(tickText(t))}</text>`;
  }
  for (const t of xn.ticks.filter((t) => t >= xd[0] - 1e-9 && t <= xd[1] + 1e-9)) {
    svg += `<line class="xtick" x1="${sx(t).toFixed(1)}" x2="${sx(t).toFixed(1)}" y1="${M.t + ph}" y2="${M.t + ph + 4}"/>`;
    svg += `<text class="tick" x="${sx(t).toFixed(1)}" y="${M.t + ph + 18}" text-anchor="middle">${esc(tickText(t))}</text>`;
  }
  svg += `<line class="baseline" x1="${M.l}" x2="${M.l + pw}" y1="${M.t + ph}" y2="${M.t + ph}"/>`;
  svg += `<text class="axis-unit" x="${M.l + pw}" y="${H - 2}" text-anchor="end">time (s)</text>`;
  const ends = [];
  series.forEach((s, k) => {
    let d = "", pen = false, last = null;
    s.values.forEach((v, i) => {
      const t = x[i];
      if (typeof v !== "number" || typeof t !== "number") { pen = false; return; }
      d += `${pen ? "L" : "M"}${sx(t).toFixed(1)} ${sy(v).toFixed(1)}`;
      pen = true; last = [sx(t), sy(v), v];
    });
    if (d) svg += `<path class="line s${(k % 4) + 1}" d="${d}"/>`;
    if (last) ends.push({ k, y: last[1], x: last[0], v: last[2], label: s.label });
  });
  // Direct end labels where they do not collide (otherwise the legend and table carry them).
  ends.sort((a, b) => a.y - b.y);
  let prev = -Infinity;
  for (const e of ends) {
    if (e.y - prev < 13) continue;
    prev = e.y;
    svg += `<circle class="end-dot s${(e.k % 4) + 1}" cx="${e.x.toFixed(1)}" cy="${e.y.toFixed(1)}" r="4"/>`;
    svg += `<text class="end-label" x="${(M.l + pw + 8).toFixed(1)}" y="${(e.y + 4).toFixed(1)}">${esc(series.length > 1 && W >= 520 ? `${e.label} ` : "")}${esc(num(e.v))}</text>`;
  }
  if (!has) svg += `<text class="empty-chart" x="${M.l + pw / 2}" y="${M.t + ph / 2}" text-anchor="middle">No values recorded</text>`;
  svg += `<g class="cross off"><line class="cross-line" y1="${M.t}" y2="${M.t + ph}"/></g></svg>`;
  const legend = series.length > 1
    ? html`<ul class="legend">${series.map((s, k) => html`<li><svg class="key" viewBox="0 0 16 4" aria-hidden="true"><line class="s${(k % 4) + 1}" x1="0" y1="2" x2="16" y2="2"/></svg>${s.label}</li>`)}</ul>` : "";
  const rows = x.map((t, i) => [t, ...series.map((s) => s.values[i])]).filter((r) => typeof r[0] === "number");
  const table = html`<div class="table-wrap tall" id="${id}-table" hidden><table class="data"><caption>${title} (${unit})</caption>
    <thead><tr><th scope="col">Time (s)</th>${series.map((s) => html`<th scope="col">${s.label} (${unit})</th>`)}</tr></thead>
    <tbody>${rows.map((r) => html`<tr><td>${num(r[0], 4)}</td>${r.slice(1).map((v) => html`<td>${typeof v === "number" ? num(v, 4) : "unavailable"}</td>`)}</tr>`)}</tbody></table></div>`;
  CHARTS.set(id, { x, series, sx, sy, domain: xd, unit, W });
  return html`<figure class="chart-fig" id="${id}"><figcaption><span id="${id}-t" class="chart-title">${title}</span><span class="chart-unit">${unit}</span>
    <button type="button" class="btn small quiet table-toggle" data-table="${id}" aria-expanded="false" aria-controls="${id}-table">${icon("table")} Table</button></figcaption>
    ${legend}<div class="chart-box">${raw(svg)}<div class="readout" id="${id}-readout" role="status" aria-live="off"></div></div>${table}</figure>`;
}

const CHARTS = new Map();

/* Crosshair: nearest sample to the pointer (or arrow keys when the chart has focus). */
export function bindCharts(root) {
  root.querySelectorAll("svg.chart").forEach((svg) => {
    const c = CHARTS.get(svg.dataset.chart);
    if (!c) return;
    const idx = c.x.map((t, i) => (typeof t === "number" ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return;
    let at = idx.length - 1;
    const show = (k) => {
      at = Math.max(0, Math.min(idx.length - 1, k));
      const i = idx[at], t = c.x[i], px = c.sx(t);
      const g = svg.querySelector(".cross");
      g.classList.remove("off");
      g.querySelector("line").setAttribute("x1", px); g.querySelector("line").setAttribute("x2", px);
      const out = document.getElementById(`${svg.dataset.chart}-readout`);
      out.textContent = `${num(t, 4)} s · ` + c.series.map((s) => `${s.label}: ${typeof s.values[i] === "number" ? `${num(s.values[i])} ${c.unit}` : "unavailable"}`).join(" · ");
    };
    const near = (ev) => {
      const r = svg.getBoundingClientRect();
      const ux = ((ev.clientX - r.left) / r.width) * c.W;
      let best = 0, bd = Infinity;
      idx.forEach((i, k) => { const d = Math.abs(c.sx(c.x[i]) - ux); if (d < bd) { bd = d; best = k; } });
      show(best);
    };
    svg.addEventListener("pointermove", near);
    svg.addEventListener("pointerleave", () => { svg.querySelector(".cross").classList.add("off"); document.getElementById(`${svg.dataset.chart}-readout`).textContent = ""; });
    svg.addEventListener("focus", () => show(at));
    svg.addEventListener("blur", () => { svg.querySelector(".cross").classList.add("off"); });
    svg.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 10 : 1;
      if (e.key === "ArrowRight") { show(at + step); e.preventDefault(); }
      if (e.key === "ArrowLeft") { show(at - step); e.preventDefault(); }
      if (e.key === "Home") { show(0); e.preventDefault(); }
      if (e.key === "End") { show(idx.length - 1); e.preventDefault(); }
    });
  });
  root.querySelectorAll("[data-table]").forEach((b) => b.addEventListener("click", () => {
    const t = document.getElementById(`${b.dataset.table}-table`);
    t.hidden = !t.hidden;
    b.setAttribute("aria-expanded", String(!t.hidden));
  }));
}

/* Horizontal bars, one series (slot 1), one unit per chart; missing values are "unavailable". */
export function barChart({ id, title, data, empty = "No values" }) {
  const rows = data.rows || [];
  const max = Math.max(1e-12, ...rows.map((r) => Math.abs(r.value ?? 0)));
  const body = rows.length ? html`<ul class="bars">${rows.map((r) => {
    const w = r.value === null || r.value === undefined ? 0 : (100 * Math.abs(r.value)) / max;
    return html`<li class="bar-row"><span class="bar-label">${r.label}</span>
      <svg class="bar-track" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="bar-fill" x="0" y="1" width="${w.toFixed(2)}" height="8"/></svg>
      <span class="bar-value${r.value === null || r.value === undefined ? " unavailable" : ""}">${r.text}</span></li>`;
  })}</ul>` : html`<p class="empty">${empty}</p>`;
  return html`<figure class="chart-fig bars-fig" id="${id}"><figcaption><span class="chart-title">${title}</span><span class="chart-unit">${data.unit}</span>
    ${rows.length ? html`<button type="button" class="btn small quiet table-toggle" data-table="${id}" aria-expanded="false" aria-controls="${id}-table">${icon("table")} Table</button>` : ""}</figcaption>
    ${body}
    ${rows.length ? html`<div class="table-wrap" id="${id}-table" hidden><table class="data"><caption>${title} (${data.unit})</caption><thead><tr><th scope="col">Item</th><th scope="col">Energy (${data.unit})</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr><td>${r.label}</td><td>${r.value === null || r.value === undefined ? "unavailable" : num(r.value, 4)}</td></tr>`)}</tbody></table></div>` : ""}</figure>`;
}
