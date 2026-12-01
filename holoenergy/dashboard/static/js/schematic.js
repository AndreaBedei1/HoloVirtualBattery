/* Actuator arrangement schematic generated from the robot geometry returned by the API.
   Top view: forward (+x) up, left (+y) to the left. Side view (from the left side): forward to
   the right, up (+z) up. Arrows show the thrust direction of a positive command; a thrust
   along the viewing axis is a dot (towards the viewer) or a cross (away). Numbers match the
   actuator list. Projection to screen pixels is drawing only. */
import { esc } from "./core.js";

const SIZE = 200;      // each view is SIZE x SIZE user units
const PAD = 34;
const ARROW = 24;
const EPS = 1e-6;

function extent(rows) {
  let m = 0.05;
  for (const r of rows) for (const v of r.position_m || []) m = Math.max(m, Math.abs(v));
  return m * 1.15;
}

function marker(cx, cy, d1, d2, along, n, idx, active) {
  // d1/d2: screen components of the direction; along: component on the viewing axis (+ = towards viewer)
  const len = Math.hypot(d1, d2);
  const cls = `act${active ? " active" : ""}`;
  let out = `<g class="${cls}" data-act="${idx}">`;
  if (len > 0.2) {
    const ex = cx + (d1 / len) * ARROW * Math.min(1, len + 0.25);
    const ey = cy + (d2 / len) * ARROW * Math.min(1, len + 0.25);
    const ang = Math.atan2(ey - cy, ex - cx);
    const h1x = ex - 7 * Math.cos(ang - 0.45), h1y = ey - 7 * Math.sin(ang - 0.45);
    const h2x = ex - 7 * Math.cos(ang + 0.45), h2y = ey - 7 * Math.sin(ang + 0.45);
    out += `<line class="arrow" x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}"/>`;
    out += `<path class="arrow-head" d="M${ex.toFixed(1)} ${ey.toFixed(1)}L${h1x.toFixed(1)} ${h1y.toFixed(1)}L${h2x.toFixed(1)} ${h2y.toFixed(1)}Z"/>`;
  }
  if (Math.abs(along) > 0.2) {
    out += `<circle class="axis-mark" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="9"/>`;
    out += along > 0
      ? `<circle class="axis-dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.6"/>`
      : `<path class="axis-cross" d="M${(cx - 5).toFixed(1)} ${(cy - 5).toFixed(1)}l10 10m0 -10l-10 10"/>`;
  }
  out += `<circle class="pos" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3"/>`;
  out += "</g>";
  return out;
}

/* "5,6,7,8" -> "5-8": consecutive numbers shown as a range so stacked labels stay short. */
function compress(nums) {
  const parts = [];
  for (let i = 0; i < nums.length; i += 1) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j += 1;
    parts.push(j - i >= 2 ? `${nums[i]}–${nums[j]}` : nums.slice(i, j + 1).join(","));
    i = j;
  }
  return parts.join(",");
}

function view(rows, kind, ox, scale, selected, labels) {
  const c = SIZE / 2;
  const proj = (p) => (kind === "top" ? [ox + c - p[1] * scale, c - p[0] * scale] : [ox + c + p[0] * scale, c - p[2] * scale]);
  let body = "";
  // Hull outline: bounding box of the actuators plus a margin (indicative, not a drawing).
  const pts = rows.map((r) => proj(r.position_m));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs) - 14, x1 = Math.max(...xs) + 14, y0 = Math.min(...ys) - 14, y1 = Math.max(...ys) + 14;
  body += `<rect class="hull" x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${(y1 - y0).toFixed(1)}" rx="10"/>`;
  // Axes cross through the origin
  body += `<line class="axis" x1="${ox + 8}" y1="${c}" x2="${ox + SIZE - 8}" y2="${c}"/><line class="axis" x1="${ox + c}" y1="8" x2="${ox + c}" y2="${SIZE - 8}"/>`;
  if (kind === "top") body += `<text class="axis-label" x="${ox + c + 4}" y="16">+x fwd</text><text class="axis-label" x="${ox + 6}" y="${c - 5}">+y</text>`;
  else body += `<text class="axis-label" x="${ox + SIZE - 46}" y="${c - 5}">+x fwd</text><text class="axis-label" x="${ox + c + 4}" y="16">+z up</text>`;
  const groups = new Map();
  rows.forEach((r, i) => {
    const [cx, cy] = proj(r.position_m);
    const d = r.direction || [0, 0, 0];
    const s = kind === "top" ? [-d[1], -d[0], d[2]] : [d[0], -d[2], -d[1]];
    body += marker(cx, cy, s[0], s[1], s[2], i + 1, i, selected === i);
    const key = `${Math.round(cx / 8)}:${Math.round(cy / 8)}`;
    if (!groups.has(key)) groups.set(key, { cx, cy, nums: [] });
    groups.get(key).nums.push(i);
  });
  if (labels) {
    for (const g of groups.values()) {
      const right = g.cx >= ox + c;
      const active = g.nums.includes(selected);
      const text = compress(g.nums.map((k) => k + 1));
      const lx = Math.min(ox + SIZE - 4, Math.max(ox + 4, g.cx + (right ? 11 : -11)));
      const anchor = text.length > 4 ? "middle" : right ? "start" : "end";
      const x = anchor === "middle" ? Math.min(ox + SIZE - 4 - text.length * 3.2, Math.max(ox + 4 + text.length * 3.2, g.cx)) : lx;
      body += `<text class="act-num${active ? " active" : ""}" x="${x.toFixed(1)}" y="${(g.cy + 19).toFixed(1)}" text-anchor="${anchor}" data-nums="${g.nums.map((k) => k + 1).join(",")}">${text}</text>`;
    }
  }
  const title = kind === "top" ? "Top view" : "Side view";
  body += `<text class="view-title" x="${ox + 6}" y="${SIZE - 6}">${title}</text>`;
  return body;
}

/* Full schematic (top + side). ``rows``: actuator rows of the robot view. */
export function schematic(rows, { selected = null, compact = false, label = "Actuator arrangement" } = {}) {
  const geo = (rows || []).filter((r) => r.position_m && r.direction);
  if (!geo.length) {
    return `<div class="schematic-empty">Actuator geometry not declared in this profile: no arrangement to draw.</div>`;
  }
  const scale = (SIZE / 2 - PAD) / extent(geo);
  const desc = `${label}: ${geo.length} actuators. ` + geo.map((r, i) => `${i + 1} ${r.id}`).join(", ");
  if (compact) {
    return `<svg class="schematic compact" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-label="${esc(desc)}">${view(geo, "top", 0, scale, null, false)}</svg>`;
  }
  return `<svg class="schematic" viewBox="0 0 ${SIZE * 2 + 12} ${SIZE}" role="img" aria-label="${esc(desc)}">
    <rect class="view-bg" x="0" y="0" width="${SIZE}" height="${SIZE}" rx="6"/><rect class="view-bg" x="${SIZE + 12}" y="0" width="${SIZE}" height="${SIZE}" rx="6"/>
    ${view(geo, "top", 0, scale, selected, true)}${view(geo, "side", SIZE + 12, scale, selected, true)}</svg>`;
}

/* Live effort mini-schematic: bar per actuator, command vs applied force (from telemetry). */
export function effortBars(actuators) {
  const ids = Object.keys(actuators || {});
  if (!ids.length) return `<p class="muted">No actuator data in the telemetry yet.</p>`;
  const cmd = (a) => (typeof a.command === "number" && (a.action_units || "force_N") === "force_N" ? a.command : null);
  const max = Math.max(1e-9, ...ids.flatMap((k) => [Math.abs(cmd(actuators[k]) ?? 0), Math.abs(actuators[k].force_N ?? 0)]));
  // One user unit = one CSS pixel (12 px labels stay 12 px): the bar span fits the panel's
  // content width (page and panel padding: 66 px), at most 400 px.
  const vw = document.documentElement.clientWidth || 360;
  const W = Math.max(120, Math.min(400, vw - (vw >= 1440 ? 82 : 66) - 120)), row = 24;
  let out = `<svg class="effort" width="${W + 120}" viewBox="0 0 ${W + 120} ${ids.length * row + 8}" role="img" aria-label="Commanded and applied force per actuator">`;
  ids.forEach((k, i) => {
    const a = actuators[k];
    const req = cmd(a);
    const app = a.force_N;
    const y = 4 + i * row, mid = 60 + W / 2;
    out += `<text class="eff-label" x="54" y="${y + 13}" text-anchor="end">${esc(k)}</text>`;
    out += `<line class="eff-zero" x1="${mid}" y1="${y}" x2="${mid}" y2="${y + row - 4}"/>`;
    if (typeof req === "number") {
      const w = (req / max) * (W / 2);
      out += `<rect class="eff-cmd" x="${Math.min(mid, mid + w).toFixed(1)}" y="${y + 2}" width="${Math.abs(w).toFixed(1)}" height="6"/>`;
    }
    if (typeof app === "number") {
      const w = (app / max) * (W / 2);
      out += `<rect class="eff-app" x="${Math.min(mid, mid + w).toFixed(1)}" y="${y + 10}" width="${Math.abs(w).toFixed(1)}" height="6"/>`;
    }
    out += `<text class="eff-value" x="${60 + W + 6}" y="${y + 13}">${typeof app === "number" ? app.toFixed(1) : "–"} N</text>`;
  });
  return out + "</svg>";
}
