/* Route of a mission seen from above (world x to the right, world y up), drawn from the start
   pose and the phases: waypoints are absolute; depth changes, transits and "return to start"
   are resolved from the point before. Points are lettered A (start), B, C… in the order the
   vehicle reaches them. The live view draws the track HoloOcean reports on the same map.
   Drawing only: the HoloOcean runner and controller decide where the vehicle really goes. */
import { esc, html, num, raw } from "./core.js";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const letter = (i) => (i < 26 ? LETTERS[i] : `${LETTERS[Math.floor(i / 26) - 1]}${LETTERS[i % 26]}`);

/* [{x, y, z, phase}] from the start location and the mission phases (null when no start). */
export function routePoints(start, phases) {
  if (!start) return [];
  let p = { x: Number(start[0]), y: Number(start[1]), z: Number(start[2]) };
  const pts = [{ ...p, phase: null }];
  (phases || []).forEach((ph, index) => {
    const o = ph.objective || {};
    const n = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
    if (o.type === "waypoint" && [o.x_m, o.y_m, o.z_m].every((v) => Number.isFinite(n(v)))) p = { x: n(o.x_m), y: n(o.y_m), z: n(o.z_m) };
    else if (o.type === "depth") {
      const target = Number.isFinite(n(o.depth_m)) ? -n(o.depth_m) : Number.isFinite(n(o.depth_change_m)) ? p.z - n(o.depth_change_m) : null;
      if (target === null) return;
      p = { ...p, z: Math.min(0, target) };
    } else if (o.type === "transit" && Number.isFinite(n(o.distance_m)) && Number.isFinite(n(o.heading_deg))) {
      const a = (n(o.heading_deg) * Math.PI) / 180;
      p = { x: p.x + n(o.distance_m) * Math.cos(a), y: p.y + n(o.distance_m) * Math.sin(a), z: p.z };
    } else if (o.type === "return") p = { x: pts[0].x, y: pts[0].y, z: pts[0].z };
    else return;
    pts.push({ ...p, phase: ph.name, index });
  });
  return pts;
}

export const routeLength = (pts) => pts.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - pts[i].x, q.y - pts[i].y, q.z - pts[i].z), 0);

function niceStep(span) {
  const raw0 = span / 4, mag = 10 ** Math.floor(Math.log10(raw0 || 1));
  return [1, 2, 5, 10].map((k) => k * mag).find((s) => span / s <= 5) || 10 * mag;
}

/* Points that fall on the same spot of the map share one label ("B, C"). */
function labelled(pts, tol) {
  const groups = [];
  pts.forEach((p, i) => {
    const g = groups.find((q) => Math.hypot(q.x - p.x, q.y - p.y) <= tol);
    if (g) g.names.push(letter(i)); else groups.push({ x: p.x, y: p.y, names: [letter(i)], start: i === 0 });
  });
  return groups;
}

/* SVG top view. ``track``: [[x, y, z]] reported positions; ``here``: current [x, y, z]. */
export function routeMap({ points = [], track = [], here = null, id = "route", title = "Route seen from above", compact = false, max = 380 }) {
  const all = [...points.map((p) => [p.x, p.y]), ...track.map((t) => [t[0], t[1]]), ...(here ? [[here[0], here[1]]] : [])];
  if (!all.length) return html`<p class="empty route-empty">No route yet: the start position comes from the HoloOcean scenario.</p>`;
  // Drawn at its CSS pixel size (12 px text stays 12 px): never wider than the phone's panel.
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const W = Math.round(Math.max(200, Math.min(compact ? 300 : max, vw - 72))), H = Math.round(W * 0.6);
  // Drawing area inside margins; the bottom strip holds the scale bar and the axis note.
  const L = 22, R = 22, T = 24, B = 34, aw = W - L - R, ah = H - T - B;
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max(x1 - x0, y1 - y0, 4);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const k = Math.min(aw / Math.max(x1 - x0, span * 0.25, 1), ah / Math.max(y1 - y0, span * 0.25, 1));
  const px = L + aw / 2, py = T + ah / 2;
  const sx = (x) => px + (x - cx) * k, sy = (y) => py - (y - cy) * k;
  const step = niceStep(Math.max(aw / k, ah / k));
  let grid = "";
  for (let g = Math.ceil((cx - px / k) / step) * step; g <= cx + (W - px) / k; g += step) grid += `<line class="rt-grid" x1="${sx(g).toFixed(1)}" x2="${sx(g).toFixed(1)}" y1="0" y2="${H}"/>`;
  for (let g = Math.ceil((cy - (H - py) / k) / step) * step; g <= cy + py / k; g += step) grid += `<line class="rt-grid" y1="${sy(g).toFixed(1)}" y2="${sy(g).toFixed(1)}" x1="0" x2="${W}"/>`;
  const line = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${sx(p[0]).toFixed(1)} ${sy(p[1]).toFixed(1)}`).join("");
  const planned = points.length > 1 ? `<path class="rt-plan" d="${line(points.map((p) => [p.x, p.y]))}"/>` : "";
  const walked = track.length > 1 ? `<path class="rt-track" d="${line(track)}"/>` : "";
  const marks = labelled(points, 6 / k).map((g) => {
    const x = sx(g.x), y = sy(g.y);
    const text = g.names.join(", ");
    const left = x > W - 12 - 8 * text.length;  // near the right edge: label on the left
    const ty = y - 7 < 13 ? y + 18 : y - 7;     // near the top edge: label below
    return `<g class="rt-pt${g.start ? " start" : ""}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${g.start ? 6 : 5}"/><text x="${(left ? x - 9 : x + 9).toFixed(1)}" y="${ty.toFixed(1)}"${left ? ' text-anchor="end"' : ""}>${esc(text)}</text></g>`;
  }).join("");
  const dot = here ? `<g class="rt-here"><circle class="rt-pulse" cx="${sx(here[0]).toFixed(1)}" cy="${sy(here[1]).toFixed(1)}" r="9"/><circle cx="${sx(here[0]).toFixed(1)}" cy="${sy(here[1]).toFixed(1)}" r="5"/></g>` : "";
  const barPx = step * k;
  const scale = `<g class="rt-scale"><line x1="10" x2="${(10 + barPx).toFixed(1)}" y1="${H - 8}" y2="${H - 8}"/><text x="${(14 + barPx).toFixed(1)}" y="${H - 4}">${esc(num(step))} m</text></g>`;
  const north = `<g class="rt-axes"><text x="${W - 10}" y="${H - 4}" text-anchor="end">x → · y ↑</text></g>`;
  const desc = points.length ? `Planned route ${points.map((p, i) => `${letter(i)} at x ${num(p.x)}, y ${num(p.y)}, depth ${num(Math.abs(p.z) < 1e-9 ? 0 : -p.z)} m`).join("; ")}.` : "Track reported by HoloOcean.";
  return html`<figure class="route-fig${compact ? " compact" : ""}" id="${id}"><figcaption class="chart-title">${title}</figcaption>
    ${raw(`<svg class="route-map" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${id}-desc"><desc id="${id}-desc">${esc(desc)}</desc><rect class="rt-bg" x="0" y="0" width="${W}" height="${H}" rx="6"/>${grid}${planned}${walked}${marks}${dot}${scale}${north}</svg>`)}</figure>`;
}

/* The lettered list under a map: where each point is and which phase reaches it. */
export function routeList(points) {
  if (points.length < 2) return "";
  return html`<ol class="route-list">${points.map((p, i) => html`<li><span class="rt-letter" aria-hidden="true">${letter(i)}</span>
    <span><span class="sr-only">Point ${letter(i)}: </span>${i === 0 ? "Start" : p.phase} <span class="muted">x ${num(p.x)} · y ${num(p.y)} · ${num(Math.abs(p.z) < 1e-9 ? 0 : -p.z)} m deep</span></span></li>`)}</ol>`;
}
