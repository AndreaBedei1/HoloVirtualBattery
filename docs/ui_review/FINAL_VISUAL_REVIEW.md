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

# Third review round (2026-12-01): items C7-C14 and minors

Starting point: commit 03e6484 (round-2 work, C7-C14 touched but not verified, no tests).

## How it was checked

* Private server: `DashboardServer(8811, 8812)` on a scratch workspace with the test suite's
  fake native launcher (no HoloOcean, no sonar). The user's servers were not touched.
* Scenes: `tools/ui_audit.py` scene set (its own projects, synthetic UDP telemetry) captured at
  1440, 390 and 320 px into `screenshots/after_round3/` (16 scenes x 3 widths + power-chart
  crops; `manual_pilot` only at 1440: the fake manual session of the first width blocks the
  next ones, a harness limit). The `AUDIT_JS` measures of `ui_audit.py` (overflow, clipping,
  text < 12 px, WCAG contrast, targets < 24 px, unnamed controls, console errors) are clean on
  all captured pages. They skip SVG text, so chart text was measured separately (font size x
  rendered scale): 12.0 px minimum on every chart at every width.
* Looked at (Read on the PNGs). Starting code: power-chart crops 1440/320 (round-2 set),
  comparison 1440, robot selection 320, robot custom 390, actuators_5 1440, hardware 1440,
  live 390. After the changes: power-chart crop 1440, results 320, robot custom 1440, live
  320/1440.
* Each new test was run against the code without its fix (files reverted in a scratch copy of
  the repository, never in the served tree) and failed there; it passes with the fix.
* Chart palette `#1d5fb5,#c2410c,#0d7d5d,#9b3a8c` on `#ffffff` with `validate_palette.js`: all
  checks pass, contrast >= 3:1 for every slot; CVD worst adjacent dE 7.7 (purple/green, legal
  with the direct labels the charts carry). There is no dark theme (`color-scheme: light`), so
  the dark-surface check does not apply.

## Status per item

| Item | Before this round | Now | Test |
| --- | --- | --- | --- |
| C7 power chart | fixed in code, unverified | verified: Total drawn last (on top), one dot + end label per drawn line, all-zero series named under the chart ("Communications: 0 W throughout (not drawn)") | `test_power_chart_total_on_top_every_line_labelled_and_text_12px[320/390/1440]` |
| C8 chart size and text | partial: Results charts fine, but the live power chart was capped at 980 px (text 8.4 px at 1440) and the live actuator bars scaled to 7.8 px at 320 | live chart fills its card; actuator bars drawn at 1 unit = 1 CSS px, 12 px labels | same test + `test_live_view_renders_native_telemetry[1280/320]` |
| C9 comparison | partial: "missions differ" and the open interval fixed; converter-loss residues still printed (2e-9 vs 2.8e-8 Wh) | a subsystem share below 1e-6 of the run's energy is shown as 0 with no percentage; forces-only runs compare like-for-like | `test_runs_differing_only_in_forces_compare_like_for_like` |
| C10 equipment add | partial: scroll/focus/highlight, catalogue name in the toast, supply range only when known | verified; rows were not compacted further (about 120 px per installed device at 1440) | `test_added_equipment_is_scrolled_to_highlighted_and_named[390/1440]` |
| C11 custom thruster | fixed in code, unverified | verified: the choice sticks, inline errors, no browser bubbles | `test_custom_thruster_choice_sticks_and_errors_are_inline` |
| C12 robot cards at 320 | fixed in code, unverified | verified: schematic above the text below 400 px | `test_robot_cards_stack_the_schematic_on_narrow_phones` |
| C13 jargon | partial | readiness and warnings reworded (`api/wording.py`: no "pack bus", "5-5 V", `simulator_literal`, raw config keys; the original kept as technical detail); grade words in the Results table; "By device" uses catalogue names; depth fields say "or depth change" / "or target depth" (the old "this or the other" also sat on the speed field); custom-robot dynamics text explains Customize from a BlueROV2 | `test_plain_language_help_on_robot_equipment_and_mission`, `test_readiness_and_warnings_are_worded_without_internal_identifiers`, power-chart test (device names) |
| C14 circular messages | fixed in code | verified on Mission and Results | `test_rail_shows_status_and_next_action`, power-chart test (no "Next" on Results) |

Minors: fixed now: real "Page not found" page for unknown addresses and stages; blank Custom
template card kept after Customize; dates shown as `2026-12-01 13:48`; the new-project dialog
suggests the first free name; no empty cell in the 7-tile live grid on phones
(`test_minor_fixes_not_found_blank_template_dates_and_default_name`). Verified: 44 px targets on
touch screens (`test_touch_screens_get_44px_targets`); Show/Hide table label (not separately
tested).

## Still open

* Robot side view: numbers of actuators at nearly the same projected point still touch the
  arrows ("3,4" and "1,2" in the custom BlueROV2 Heavy at 1440).
* Stage rail at 320-390 px truncates names ("Equipme…", "Simulati…").
* Installed equipment rows are not compacted (C10, layout only).
* Precision: Results use three significant digits throughout; not otherwise harmonised.
* The `direct:` identifier reported in round 2 was not seen in any screen opened here (all runs
  were offline; no HoloOcean report was available), so its wording is unverified.
* Long device names are ellipsised in the 320 px "By device" bars (full name in the table view).
