# Final visual review (web application, 2026-11-24)

Method. Each screen was rendered in headless Chromium at 1920, 1440, 768, 390, 360 and 320 px
(`screenshots/final/<screen>_<width>.png`), measured by `tools/ui_audit.py` (`audit.json`), and
the screenshots were then opened and inspected. Screens inspected one by one: overview 1440,
robot 1440 and 320, mission 390, run 1440 and 390, results 1440 and 390, compare 1440 and 320,
hardware library 1440 and 390 with the evidence dialog, evidence 390. The other widths were
checked through the automated audit and spot views. Baseline: `BASELINE_AUDIT.md`.

## Defects found by looking, and what was done

| Screen | Defect seen | Fix |
| --- | --- | --- |
| Overview 1440 | Cards in one row at different heights; the next block touched them | Grid margin and alignment rules |
| Results 1440 | Right-hand cards offset by 12 px; the power card stretched with dead space | Same fix, `align-items: start` |
| Mission 390 | Timeline label "star" clipped on a 30 s phase | Labels only on segments of at least 12 % of the mission; the full name stays as tooltip and accessible name |
| Library 390 | Powers like `6.03e-5 W` unreadable | Power formatter in µW, mW, W |
| Library detail 390 | State table lost its grade column on a phone | State rows as small cards |
| Library 1440 | T200 and the proxies read "no published power" and "no grade" | The actuator card now takes its grade and source from the force-power record (T200 A, proxies C) and says "force–power table" |
| Library 1440 | Raw source codes (`manufacturer_webpage`) | Readable source names |
| Compare 320 | Badge forced the card 25 px wider than the screen (2 px page overflow) | Badges and card heads wrap |
| Compare 320 | Two identical runs said "Ranking not supported" | New API verdict `NO_DIFFERENCE` |
| Results | Reloading the page lost the result | Results loads the latest saved run and offers a picker |
| Phone widths | Long device names pushed cards sideways (found by the 12-actuator, 20-sensor test) | Shrinkable flex children, wrapping headings and labels |

## Gate questions, per screen

Answers apply to 1920, 1440, 768, 390, 360 and 320 px unless a width is named.

| Screen | Overflow or clipping? | Redundant text? | Units visible? | Controls obvious? | First-time researcher | Density |
| --- | --- | --- | --- | --- | --- | --- |
| Overview | No (audit: 0 px, 0 clipped) | No; three summary cards, one empty state | Yes (V, s) | Edit and Review buttons per card | Yes: shows what exists and what to do next | Low, intended |
| Robot | No, including 12 actuators and 20 long-named components | Hints only where a unit or an assumption needs them | Yes | Yes; actuators collapse to one line | Partly: rails need a sentence of explanation, given as a hint | Medium; the Layout panel moves below the components on phones |
| Mission | No | No | Yes | Add, duplicate, remove, up; Down is missing | Yes | Medium; detail sits in collapsed sections |
| Run | No | The mode card text is short; the can/cannot list is collapsed | n/a | Mode radio cards, one primary button | Yes | Medium |
| Results | No | No | Yes | Export buttons at the top | Yes | High on desktop; one column on phones |
| Compare | No (after the fix) | No | Yes | Yes | Needs the word "bus side" explained (in the quick start) | Medium |
| Hardware | No | Source and mapping repeated on every card by design (needed for filtering) | Yes (µW to W, V) | Filters collapse on phones | Yes | High; 44 cards |
| Evidence | No | No | Yes | Grade legend, then per-contribution details | Yes | Medium |
| Warnings | No | One sentence per warning, with kind and subject below | Yes | Expandable groups | Yes | Medium |

## Accessibility

Measured (`audit.json`, all screens and widths): no page overflow, no clipped element, no text
under 12 px, no contrast below 4.5:1 (3:1 for large text) by computed colours, no input or button
without an accessible name, no touch target under 24 px outside inline links (the evidence dialog
link now has padding).

Built in: skip link; one `h1` per screen; landmarks (`header`, `nav`, `main`); visible focus
(3 px outline); `aria-current` on the active section; labels bound to every input; fieldsets for
vector inputs; dialogs are native `<dialog>` (focus trapped, Escape closes); grade, warning and
status are always text plus a symbol, never colour alone; charts have `role="img"` with a text
summary and a caption of ranges; `prefers-reduced-motion` and forced-colors rules.

Tested by Playwright: the skip link is first in the tab order, keyboard activation of the
navigation changes section, and there is no overflow at 320, 390 and 768 px on every section.
Moving focus to the main region on a section change is implemented but not asserted by a test.

## Not done or not verified

* No screen-reader run (NVDA, VoiceOver). The audit is computed from the DOM, not from speech.
* Contrast was computed from the stylesheet colours; the grade badge palette was not re-checked
  in the forced-colors mode of a real browser.
* The Mission screen has no "move down" button (reordering is possible with "Up" on the next phase).
* No manufacturer product images are used (licences unclear). The hardware cards carry generic
  line glyphs drawn for this project; the application makes no external request.
* The live monitor of a HoloOcean run is the Live panel of the Run screen. It was checked with
  synthetic telemetry only in this review; the earlier native demo used the previous page.
* No 3D actuator editor (optional in the brief); the numeric editor plus the top-view schematic is
  the supported workflow.
