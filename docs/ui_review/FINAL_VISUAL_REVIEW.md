# Visual review of the redesigned web application (2026-11-26)

Scope: the workflow redesign of `docs/app/REDESIGN_PLAN.md` (project model, five stages,
native HoloOcean seam, results and comparison). Baseline: `screenshots/before_redesign/`
(eight tabs, inspected before starting; problems listed in REDESIGN_PLAN section 1).

## How the screens were produced and checked

* Server: `holoenergy.dashboard.server.DashboardServer` on 127.0.0.1:8792 (telemetry UDP 8793),
  fresh scratch workspace, its native launcher wired to `tests.native_fake_runner` (real UDP
  control/status channels, no simulator). No HoloOcean instance was started by this work.
* Capture: `python tools/ui_audit.py http://127.0.0.1:8792/ --out
  docs/ui_review/screenshots/after_redesign --scenes --telemetry-port 8793` creates its own
  projects through the API and captures 17 scenes at 320, 360, 390, 768, 1024, 1440 and 1920 px
  (119 full-page PNGs). Live telemetry is synthetic UDP samples in the runner's format
  (including the `native` block); the gamepad is a synthetic `navigator.getGamepads()`.
* Measurements per page (`audit.json`): page overflow, clipped elements, text < 12 px, WCAG
  contrast, targets < 24 px, unnamed inputs/buttons, script errors and CSP violations.
* Chart palette: `validate_palette.js "#2a78d6,#eb6834,#1baf7a,#eda100" --mode light --surface
  "#ffffff"`: lightness band, chroma floor, CVD (worst adjacent dE 9.1) and normal-vision floor
  (22.9) PASS; contrast WARN for aqua (2.82) and yellow (2.17), relief provided by legends,
  direct end labels and a table view on every chart. Single-series charts and bars use slot 1.
  UI chrome uses the petrol accent `#1f5f66` (7.27:1 on white), which fails the chroma floor
  for a data series and is therefore not used for data.

## Screens actually opened and looked at (Read tool on the PNGs)

| Scene | Widths looked at | Content |
| --- | --- | --- |
| robot (first pass) | 1440 | cards, predefined read-only table, schematic, battery, dynamics |
| equipment (two passes) | 1440 | catalogue + installed + rails |
| mission | 1440, 320 | scenario, environment labels, phases |
| simulation | 1440 | readiness, live view, pilot panel |
| results | 1440 | tiles, four aligned charts, breakdowns, disclosures, comparison |
| actuators_12 | 1440 | 12-actuator editor and schematic |
| actuators_5 | 390 | phone layout of the editor |
| battery_rails | 768 | rails panel, incompatible device with fixes |
| custom_hardware | 1440 | dialog |
| robot_custom | 1920 | derived custom robot |
| live | 768 | live telemetry (native block) |
| manual_pilot | 1440 | synthetic gamepad axes, stop buttons |
| comparison | 390 | comparison table, feasibility, verdict |

## Defects found and fixed

| # | Where (width) | Defect | Fix |
| --- | --- | --- | --- |
| 1 | robot, side view (1440) | numbers of actuators at the same projected point overlapped ("3,7,8" stacked) | labels grouped per projected point; consecutive numbers compressed ("5–12"); kept inside the view |
| 2 | equipment (1440) | page 4651 px tall with an empty band: screen-reader text (`position:absolute`) inside the scrolling catalogue escaped to the page | positioned containers for scrolled lists, tables and panels |
| 3 | equipment (768, 1440) | the 52-item catalogue pushed the installed list off screen | catalogue is a keyboard-focusable scroll region (`role=region`); compact three-column rows from 1024 px |
| 4 | equipment (320, 390) | 114 px horizontal overflow (grid tracks `1fr` grew to min-content) | all grid tracks `minmax(0, 1fr)` |
| 5 | custom hardware dialog (1440) | "Custom state name" and the documented-source fields visible although `hidden` (`.field{display:flex}` won) | global `[hidden]{display:none !important}` |
| 6 | results (1440) | a stray vertical line at the left of every chart (SVG ignores the `hidden` attribute on the crosshair group) | crosshair toggled with a class |
| 7 | results (1440) | unit label overlapped the top y tick ("W" over "100") | unit shown once in the caption |
| 8 | results (390) | chart ticks about 5 px tall (720-unit view box scaled down) | view-box width follows the viewport (340–720), fewer ticks and short end labels on narrow screens; all charts of a page share width and margins |
| 9 | mission (1440, 320) | "optional" in labels wrapped to two lines and misaligned the inputs; transition select truncated | "optional" as placeholder, inputs aligned at the top, wider transition column, full-width select on phones |
| 10 | robot (1440, 390) | "Vertical up (+z)" truncated; the forward/reverse note repeated in every row | preset on its own row; one note under the list |
| 11 | robot (390) | the schematic came after a 12-actuator list on phones | schematic first below 1024 px |
| 12 | robot (1920) | the Custom card showed the template while the project's robot was custom | the card shows the project's custom robot |
| 13 | simulation (1440) | "The runner saved no report" shown with a green check | amber notice with the reason; green only for a saved run |
| 14 | simulation (1440) | the live power line zig-zagged when a new run reused the identifiers | the store clears the history when time goes back |
| 15 | simulation (768) | grey filler cells in the 7-tile live grid | tiles separated by hairlines on a white surface |
| 16 | all (audit) | `net::ERR_CONNECTION_REFUSED` under parallel requests (listen backlog 5): also the cause of intermittent "Loading…" pages in Playwright | `request_queue_size = 128` |
| 17 | all (audit) | summaries 20 px and brand link 22 px tall (< 24 px targets) | minimum heights |
| 18 | keyboard | the first Tab skipped the skip link (focus moved into main on first load) | main receives focus only on navigation |
| 19 | mission (1440) | world field showed "BackendError" once the native package existed | native `installed_worlds(None)` (default package) with the package-config fallback |

## Final audit (after the fixes)

`screenshots/after_redesign/audit.json`, 119 pages (17 scenes x 7 widths): page overflow 0 px
and no clipped element everywhere; no text below 12 px; no WCAG contrast failure; no small
target, unnamed input or unnamed button; no CSP violation or script error. The only console
messages are two 409 responses in `manual_pilot_1440`: manual commands the page sent in the
moment between the fake session ending and the next status poll (the server refuses commands
without a running session, as intended). The results scene was looked at again at 390 px after
fix 8: ticks and end labels are readable and the four charts share one time axis.

## Known limits of this review

* No physical gamepad was used (synthetic Gamepad API object; the UDP path to a runner is
  exercised by `tests/test_dashboard_projects.py::test_manual_commands_cross_the_real_udp_channel`).
* The native GUI end-to-end run on HoloOcean is left to the coordinator (one instance at a time).
* Dark mode is not provided: REDESIGN_PLAN section 3 fixes a light, instrument-like surface.
