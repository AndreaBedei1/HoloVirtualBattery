"""Rendered-UI audit: screenshots and measurable checks at several viewport widths.

Usage::

    # routes of a running server (hash paths after '#/'):
    python tools/ui_audit.py http://127.0.0.1:8792/ --out shots --routes projects
    # the redesign's scenes (creates its own projects through the API of a running server whose
    # native launcher must be a fake: the scenes start manual sessions):
    python tools/ui_audit.py http://127.0.0.1:8792/ --out docs/ui_review/screenshots/after_redesign \
        --scenes --telemetry-port 8793

For every page and width it saves a full-page PNG and records, from the rendered DOM:
horizontal page overflow, elements clipped beyond the viewport, text smaller than 12 px,
text whose WCAG contrast ratio is below 4.5:1 (3:1 for large text), interactive elements
smaller than 24 x 24 px, inputs and buttons without an accessible name, and script errors or
Content-Security-Policy violations. The checks are measurements, not a substitute for looking
at the screenshots.
"""

from __future__ import annotations

import argparse
import json
import socket
import time
import urllib.request
from pathlib import Path

WIDTHS = (320, 360, 390, 768, 1024, 1440, 1920)
HEIGHTS = {320: 700, 360: 760, 390: 844, 768: 1024, 1024: 768, 1440: 900, 1920: 1080}
GAMEPAD_JS = """
window.__pad = {axes: [0.35, -0.8, 0, 0.5], buttons: [], connected: true,
  id: 'Synthetic pad (STANDARD GAMEPAD)', mapping: 'standard', index: 0};
navigator.getGamepads = () => [window.__pad];
"""

AUDIT_JS = r"""
() => {
  const vw = document.documentElement.clientWidth;
  const out = {overflow_px: Math.max(0, document.documentElement.scrollWidth - vw),
               clipped: [], small_text: [], low_contrast: [], small_targets: [],
               unnamed_inputs: [], unnamed_buttons: []};
  const lum = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null;
    const [r, g, b] = m.slice(0, 3).map(Number).map(v => { v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const alpha = (c) => { const m = c.match(/[\d.]+/g); return m && m.length > 3 ? Number(m[3]) : 1; };
  const bg = (el) => { for (let e = el; e; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor; if (alpha(c) > 0.5) return c; }
    return 'rgb(255,255,255)'; };
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const label = (el) => (el.textContent || '').trim().slice(0, 60);
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el) || el.closest('svg') && el.tagName !== 'svg') continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 && getComputedStyle(el).position !== 'fixed') {
      let scroller = false;
      for (let p = el.parentElement; p; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX; if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') { scroller = true; break; } }
      if (!scroller) out.clipped.push(el.tagName + '.' + el.className + ' ' + label(el));
    }
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (own && !el.closest('.sr-only')) {
      const s = getComputedStyle(el); const size = parseFloat(s.fontSize);
      if (size < 12) out.small_text.push(size + 'px ' + label(el));
      const a = lum(s.color), b = lum(bg(el));
      if (a !== null && b !== null) {
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
        if (ratio < (large ? 3 : 4.5)) out.low_contrast.push(ratio.toFixed(2) + ' ' + label(el));
      }
    }
    if (el.matches('a[href],button,input,select,textarea,[role=button],summary') && !el.closest('.sr-only')) {
      const inline = el.matches('a') && getComputedStyle(el).display === 'inline';
      if ((r.width < 24 || r.height < 24) && !inline && !el.matches('input[type=checkbox],input[type=radio]'))
        out.small_targets.push(Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + el.tagName + ' ' + label(el));
    }
    if (el.matches('input:not([type=hidden]),select,textarea')) {
      const named = el.labels?.length || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.title;
      if (!named) out.unnamed_inputs.push(el.tagName + '#' + el.id + ' ' + el.name);
    }
    if (el.matches('button,[role=button]') && !label(el) && !el.getAttribute('aria-label') && !el.title)
      out.unnamed_buttons.push(el.outerHTML.slice(0, 80));
  }
  for (const k of Object.keys(out)) if (Array.isArray(out[k])) out[k] = [...new Set(out[k])].slice(0, 25);
  return out;
}
"""


def _call(base, path, body=None):
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(
        base.rstrip("/") + path, data=data, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(request, timeout=180) as response:
        return json.load(response)


def _project(base, name, robot="bluerov2-heavy", scenario=True):
    pid = _call(base, "/api/projects", {"name": name, "robot": robot})["project"]["id"]
    if scenario:
        fields = {"world": "SimpleUnderwater", "agent_type": "BlueROV2", "location": [0, 0, -5]}
        _op(base, pid, "mission.scenario", action="create", fields=fields)
    return pid


def _op(base, pid, op, **args):
    return _call(base, f"/api/projects/{pid}/op", {"op": op, "args": args})


def _offline(base, pid, label):
    job = _call(base, f"/api/projects/{pid}/offline", {"label": label})
    while job["status"] == "running":
        time.sleep(0.3)
        job = _call(base, f"/api/job/{job['job_id']}")
    return job


def _telemetry(port, phase="transit", t0=10.0):
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        for i in range(40):
            t = t0 + 0.5 * i
            sample = {
                "schema_version": 1,
                "event": "sample",
                "energy": {
                    "time_s": t,
                    "soc": 0.95 - 0.001 * i,
                    "voltage_V": 16.2,
                    "current_A": 2.1 + 0.05 * (i % 7),
                    "power_total_W": 33 + 4 * (i % 5),
                    "power_propulsion_W": 18 + 4 * (i % 5),
                    "power_sensors_W": 5.1,
                    "power_compute_W": 3.9,
                    "power_auxiliary_W": 6.0,
                    "power_communications_W": 0.0,
                    "run_id": "audit",
                    "episode": 0,
                },
                "native": {
                    "phase": phase,
                    "phase_index": 1,
                    "phases_total": 4,
                    "sim_time_s": t,
                    "position_m": [1.2, 0.1, -6.0],
                    "manual_status": "active",
                    "actuators": {
                        f"{k}{n}": {"command_N": c, "applied_N": 0.9 * c, "power_W": 4.0}
                        for k, n, c in (
                            ("V", 1, 6.0),
                            ("V", 2, 6.0),
                            ("V", 3, -4.0),
                            ("V", 4, -4.0),
                            ("H", 1, 9.0),
                            ("H", 2, 9.0),
                            ("H", 3, -3.0),
                            ("H", 4, -3.0),
                        )
                    },
                    "components": {
                        "camera": {"state": "ACTIVE", "power_W": 1.1},
                        "light_1": {"state": "ACTIVE", "power_W": 15.0},
                        "companion_computer": {"state": "VIDEO", "power_W": 3.9},
                    },
                },
            }
            sock.sendto(json.dumps(sample).encode(), ("127.0.0.1", port))
            time.sleep(0.01)


def scenes(base, telemetry_port):
    """``(name, hash path, page action or None, init script or None)`` after API set-up."""
    heavy = _project(base, "Inspection (BlueROV2 Heavy)")
    custom = _project(base, "Custom 5-thruster ROV", robot="custom", scenario=False)
    _op(base, custom, "robot.actuator.add", preset="up")
    twelve = _project(base, "Custom 12-thruster ROV", robot="custom", scenario=False)
    for preset in ("up", "down", "vec45", "vec-45", "left", "right", "forward", "up"):
        _op(base, twelve, "robot.actuator.add", preset=preset)
    derived = _project(base, "Heavy customized", scenario=False)
    _op(base, derived, "robot.customize")
    rails = _project(base, "Rails and custom hardware", scenario=False)
    _op(
        base,
        rails,
        "equipment.custom",
        name="sensor_5v",
        category="auxiliary",
        states=[{"state": "ACTIVE", "power_W": 1.5}],
        supply_V=[5, 5],
    )
    _op(
        base,
        rails,
        "rails.add",
        fields={"name": "rail_12V", "kind": "converter", "output_V": 12, "efficiency": 0.9},
    )
    env = _project(base, "Environment and phases")
    mission = _call(base, f"/api/projects/{env}")["project"]["mission"]
    mission["environment"] = {
        "current_speed_m_s": 0.3,
        "current_direction_deg": 90,
        "water_temperature_C": 12,
    }
    mission["phases"][2]["equipment"] = {"light_1": "ACTIVE", "camera": "ACTIVE"}
    _op(base, env, "mission.update", mission=mission)
    blocked = _project(base, "No scenario yet", scenario=False)
    results = _project(base, "Offline analysis", robot="custom", scenario=False)
    mission = _call(base, f"/api/projects/{results}")["project"]["mission"]
    for phase, thrust in zip(
        mission["phases"],
        ([0, 0, 6, 6], [12, 12, 2, 2], [2, 2, 3, 3], [12, 12, 2, 2]),
        strict=False,
    ):
        phase["offline"] = {"thrust_N": thrust}
    _op(base, results, "mission.update", mission=mission)
    first = _offline(base, results, "with-dvl")
    variant = _call(
        base, f"/api/projects/{results}/duplicate", {"name": "Offline analysis without DVL"}
    )["project"]["id"]
    _op(base, variant, "equipment.remove", name="dvl")
    _offline(base, variant, "without-dvl")
    run = f"{first['run_id']}.json"

    def open_custom(page):
        page.click("[data-action=custom]")
        page.fill("#cu-name", "lab_winch")
        page.fill("#cu-vlo", "24")
        page.fill("#cs-p-0", "35")

    def compare(page):
        page.click("#cmp-form button[type=submit]")
        page.wait_for_selector("#cmp-out .conclusion")
        page.evaluate("document.querySelector('#compare').scrollIntoView()")

    def manual(page):
        page.wait_for_selector("#readiness-body :is(.ready, .issue)", timeout=60_000)
        if page.locator("[data-action=run-manual]:not([disabled])").count():
            page.click("[data-action=run-manual]")
        page.wait_for_selector("#pilot, #sim-err .issue")
        if not page.locator("#pilot").count():  # e.g. another native run holds the launcher lock
            page.click("[data-action=pilot-test]")
            page.wait_for_selector("#pilot")
        _telemetry(telemetry_port, phase="manual")
        page.wait_for_timeout(1200)

    def live(page):
        _telemetry(telemetry_port)
        page.wait_for_timeout(1200)

    return [
        ("projects", "projects", None, None),
        ("robot_selection", f"p/{heavy}/robot", None, None),
        ("robot_custom", f"p/{derived}/robot", None, None),
        ("actuators_5", f"p/{custom}/robot", None, None),
        ("actuators_12", f"p/{twelve}/robot", None, None),
        ("hardware", f"p/{heavy}/equipment", None, None),
        ("custom_hardware", f"p/{heavy}/equipment", open_custom, None),
        ("battery_rails", f"p/{rails}/equipment", None, None),
        ("mission", f"p/{heavy}/mission", None, None),
        ("environment", f"p/{env}/mission", None, None),
        ("readiness", f"p/{env}/simulation", None, None),
        ("blocked", f"p/{blocked}/simulation", None, None),
        ("live", f"p/{heavy}/simulation", live, None),
        ("manual_pilot", f"p/{env}/simulation", manual, GAMEPAD_JS),
        ("results", f"p/{results}/results/{run}", None, None),
        ("comparison", f"p/{results}/results/{run}", compare, None),
        ("results_empty", f"p/{blocked}/results", None, None),
    ]


def audit(url, out_dir, pages, widths=WIDTHS, wait_ms=2500):
    from playwright.sync_api import sync_playwright

    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    results = {}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name, route, action, init in pages:
            for width in widths:
                page = browser.new_page(
                    viewport={"width": width, "height": HEIGHTS.get(width, 900)}
                )
                errors = []
                page.on("pageerror", lambda e, errors=errors: errors.append(str(e)))
                page.on(
                    "console",
                    lambda m, errors=errors: errors.append(m.text) if m.type == "error" else None,
                )
                if init:
                    page.add_init_script(init)
                page.goto(f"{url.rstrip('/')}/#/{route}" if route else url)
                page.wait_for_timeout(wait_ms)
                if action:
                    action(page)
                    page.wait_for_timeout(500)
                page.screenshot(path=str(out_dir / f"{name}_{width}.png"), full_page=True)
                results[f"{name}_{width}"] = {**page.evaluate(AUDIT_JS), "errors": errors}
                page.close()
            if name == "manual_pilot":
                try:
                    _call(url, "/api/sim/stop", {})
                except Exception:  # noqa: BLE001 - session may have ended already
                    pass
        browser.close()
    target = out_dir / "audit.json"
    merged = json.loads(target.read_text(encoding="utf-8")) if target.is_file() else {}
    target.write_text(json.dumps({**merged, **results}, indent=1), encoding="utf-8")
    return results


def summarise(results):
    rows = []
    for name, r in results.items():
        rows.append(
            f"{name}: overflow {r['overflow_px']} px, clipped {len(r['clipped'])}, "
            f"small text {len(r['small_text'])}, low contrast {len(r['low_contrast'])}, "
            f"small targets {len(r['small_targets'])}, unnamed inputs {len(r['unnamed_inputs'])}, "
            f"errors {len(r.get('errors', []))}"
        )
    return "\n".join(rows)


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("url")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--routes", nargs="*", default=[""])
    parser.add_argument("--scenes", action="store_true", help="capture the redesign's scenes")
    parser.add_argument("--only", nargs="*", help="scene names to capture (with --scenes)")
    parser.add_argument("--telemetry-port", type=int, default=8766)
    parser.add_argument("--widths", nargs="*", type=int, default=list(WIDTHS))
    parser.add_argument("--wait-ms", type=int, default=2500)
    args = parser.parse_args()
    if args.scenes:
        pages = scenes(args.url, args.telemetry_port)
        if args.only:
            pages = [p for p in pages if p[0] in args.only]
    else:
        pages = [(route or "home", route, None, None) for route in args.routes]
    print(summarise(audit(args.url, args.out, pages, args.widths, args.wait_ms)))


if __name__ == "__main__":
    main()
