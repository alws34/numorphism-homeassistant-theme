# Validation — 6 September 2026

## Environment

An isolated local Home Assistant container with test helpers, accessed through the Codex in-app browser. No connection to the user's running Home Assistant or physical devices was used.

| Component | Version |
| --- | --- |
| Home Assistant | 2026.9.1 |
| Frontend | 20260826.6 |
| card-mod | 4.2.1 |
| Mushroom | 5.2.3 |
| Bubble Card | 3.3.0 |

## Automated checks

`python tests/check_theme.py` passes. It verifies YAML duplicate keys, CSS parsing, matching light/dark tokens, variable cycles, private token references, HACS file layout, example YAML, and dashboard content preservation.

The minimum contrast among the defined text/status colors against the main and recessed surfaces is **4.64:1 in light mode** and **6.66:1 in dark mode**. Primary and secondary text also pass 4.5:1 against the selected-control surface. Text on the primary accent passes 4.5:1; control edges pass 3:1 against the main surface. These are palette checks, not a certification of third-party card content.

The personal dashboard copy differs semantically only in its two view themes/backgrounds. Entities, actions, confirmations, and card configurations are unchanged.

## Browser checks

- Fresh sessions render both palettes with raised card surfaces, icon hosts, chips, and badges; native and Mushroom control groups have inset shadows.
- Changing Profile mode to Dark updates the palette without a page reload. Auto selects the dark palette when the browser reports a dark system appearance. Changing the operating system appearance itself was not automated.
- Toggling the native helper switch updates the native, Mushroom, and Bubble state displays.
- Keyboard ArrowRight on the native slider changes the helper from 62 to 63 and updates all three card families plus the badge and gauge.
- Mushroom number buttons render and respond visually. The full 0/100 boundary and persistence checklist remains part of installation testing.
- Bubble's menu opens, selecting Away updates the native helper field, and the menu closes.
- Bubble's standalone pop-up opens with nested Mushroom/native controls. Its computed surface matches the main light/dark material; Escape closes it.
- Width checks at **375, 768, and 1440 CSS pixels** show no document horizontal overflow. Phone and desktop screenshots were visually inspected; these are browser viewport checks, not physical-device tests.
- The final browser session reports no console errors.

## Compatibility finding

The first implementation used card-mod's `card-mod-card-yaml` to traverse deeper shadow roots. On a fresh Home Assistant 2026.9.1 session, card-mod 4.2.1's YAML bootstrap failed while resolving a frontend panel (`component_name` was undefined), leaving the deep styles unapplied. The final theme uses plain CSS strings and public custom-element hosts, which rendered successfully on a fresh session. It does not modify card-mod or Home Assistant.

## Remaining installation checks

The supplied dashboard's specialized map, printer, camera, scheduler, graph, and wrapper cards were inventoried and their theme inheritance considered, but were not all installed in the lab. Test them with real data on the user's installation. The theme cannot recolor embedded pages, video pixels, canvases, or hard-coded private card styles.

Mushroom light controls and Bubble media-player controls use verified upstream hooks but were not exercised with physical lights or players. Also complete the README checks for open dialogs, every slider endpoint, keyboard focus, reduced-motion preference, and companion-app behavior. Existing legacy Bubble pop-up migration notices are upstream behavior and remain in the preserved personal dashboard copy.

## Press-feedback follow-up

`frontend/neumorphism-press.js` provides momentary press feedback across open
shadow roots, where theme CSS cannot reach (native `ha-badge`, Mushroom template
badges, and other nested clickable elements). On `pointerdown` it walks
`event.composedPath()` and selects the innermost real button, or failing that the
innermost element the frontend renders as clickable — computed `cursor: pointer`
and not an inline element. Home Assistant, Mushroom, and Bubble all set
`cursor: pointer` on actionable surfaces (entity rows, tiles, badges, chips, card
tap targets) and never on inert ones, so this covers default cards too. It
changes only `box-shadow`/`transition` during the press and restores the previous
inline values and priorities on release, cancellation, or window blur. It does
not cancel events or invoke Home Assistant actions.

`node tests/check_press.mjs` passes for explicit buttons and generic pointer
surfaces, inline-link exclusion, keyboard scope, pointer release/cancel, lost
capture, window blur, disabled controls, theme opt-in, and exact restoration. The
theme also keeps its `:active` CSS press states as a no-JS fallback for the
common exposed hosts. The held-down intermediate frame is not reliably captured
by browser automation; verify the visible press/release effect with the README
checklist, including a native badge and a Mushroom template badge that have a
`tap_action`.

## v1.0.9 follow-up — ± rockers, Bubble presses, mod-card

`tests/preview.html` renders the real theme YAML and press module into stand-in
cards that copy the upstream markup and CSS of Mushroom 5.2.3 (number buttons and
slider, template badge), HA frontend 20260826.6 (`ha-control-number-buttons`),
card-mod's `mod-card`, and Bubble Card 3.3.0 (media player, state button; CSS
fetched from its repository). In that page, at 375px and desktop widths, in both
palettes:

- Mushroom's ± pill and HA's numeric feature are raised with round raised
  buttons; holding a Mushroom ± rocks the pill toward the pressed side (the
  pressed button sinks, the other lifts); the number slider mode stays recessed.
- Pressing a Bubble media button sinks the button, not the icon inside it (the
  icon inherits `cursor: pointer`); the accent play button presses in cleanly.
- Pressing a Bubble state button sinks its visible pill rather than the
  half-transparent tap layer behind the text.
- A Mushroom template badge wrapped in `mod-card` sinks on press.

`node tests/check_press.mjs` covers the pressed-side marker, icon skipping, the
Bubble pill redirect, and the injected rocker styles. These are stand-in checks,
not a live Home Assistant session; confirm on the installation that
`window.__neumorphismPress` is `true`.

## v1.2.5 — icon colour

`tests/check_theme.py` now also checks the icon palette: every `ic-*` on and
off colour reaches 3:1 (WCAG 1.4.11, non-text) against the main and recessed
surfaces of every variant and mode, see-through gradient surfaces flattened
over their page. The lowest pair is 3.20:1 (light) and 4.52:1 (dark).
`node tests/check_press.mjs` still passes with the icon module appended (its
stand-in `ha-icon` class has no prototype, which the module tolerates).

Checked on a live Home Assistant 2026.12 install (390px phone viewport, dark
and light): main view, `#home` (Home / A/C / TV), `#servers_b` and `#remote_ha`.
Icons drawn before the module loaded (it loads with the dashboard) are picked
up by a sweep, and view-tab / sidebar icons stay neutral. Nothing is cut off;
the tab circles sit about 2px from their labels.
Header, separator and tab icons take their category colour on a tinted circle;
selected tabs, active A/C modes and filled chips keep the ink-on-fill colour;
Bubble buttons and button-card templates that pass `data-ic-state` show on as
full colour with a stronger circle and off as muted without one.
