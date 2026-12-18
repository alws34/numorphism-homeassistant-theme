# Neumorphism

A neumorphic Home Assistant theme: pale ceramic in light mode, slate in dark mode, with raised cards and icons, recessed control surfaces, and teal accents. One theme contains both palettes and follows Home Assistant's **Auto / Light / Dark** preference.

Runtime: one YAML theme plus **card-mod**, with a small press-feedback module for buttons inside nested component shadow roots. Mushroom and Bubble Card are optional unless your dashboard uses them. No fonts, polling, automations, or Bubble modules are needed.

## Install and try it now

1. In HACS, install/update **card-mod**, **Mushroom**, and **Bubble Card** (and **navbar-card** if you want a bottom bar). Tested versions: Home Assistant **2026.12.0** (frontend **20261125.5**), card-mod **4.2.1**, Mushroom **5.3.0**, Bubble Card **3.4.3**, button-card **7.1.1**, navbar-card **1.8.0**. Bubble Card 3.4.3 or later is required on Home Assistant 2026.11 and later: older versions open pop-ups behind their own backdrop, so nothing inside them can be tapped.
2. Copy [`themes/neumorphism.yaml`](themes/neumorphism.yaml) to `/config/themes/neumorphism.yaml` on Home Assistant. Copy [`frontend/neumorphism-press.js`](frontend/neumorphism-press.js) to `/config/www/neumorphism-press.js` (create `www` if needed).
3. Merge this into your existing `/config/configuration.yaml`; keep a single `frontend:` section:

   ```yaml
   frontend:
     themes: !include_dir_merge_named themes
     extra_module_url:
       - /hacsfiles/lovelace-card-mod/card-mod.js
       - /local/neumorphism-press.js?v=11
   ```

   **No file access?** Instead of copying the press module, add it under **Settings → Dashboards → ⋮ → Resources** as a JavaScript module with the URL `https://cdn.jsdelivr.net/gh/alws34/numorphism-homeassistant-theme@v1.2.5/frontend/neumorphism-press.js`. It then loads with your dashboards (not on other HA pages).

   Use the tag of the theme release you installed through HACS (the latest is `v1.2.5`), and change it in that resource URL every time you update the theme, so the module and the theme YAML stay on the same release. Always use an exact release tag: never a branch name such as `@main`, and never a partial version such as `@v1`, because jsDelivr caches those and you can't tell which version loaded. After changing the URL, force-close the Companion app and check `window.__neumorphismPress` (see Troubleshooting).

   **Use your actual card-mod resource URL.** Find it under **Settings → Dashboards → ⋮ → Resources**. If its URL has a `?hacstag=...` suffix, copy that exact URL into `extra_module_url` too. Retain the HACS-managed resource entry and keep both URLs identical after updates. See [card-mod installation](https://github.com/thomasloven/lovelace-card-mod#installation).

4. Check your HA configuration, then restart Home Assistant once for the `frontend` change. For subsequent theme-only edits, run **Developer tools → Actions → `frontend.reload_themes`**, then refresh the browser if necessary.
5. Open your **Profile → General → Theme**, select **Neumorphism**, then set **Theme mode → Auto**. Home Assistant selects the light or dark palette from the device appearance. These are native [frontend theme modes](https://www.home-assistant.io/integrations/frontend/#dark-mode-support).

### Colour variants

The same file also installs five colour variants: **Neumorphism Peach**, **Neumorphism Sage**, **Neumorphism Rose**, **Neumorphism Sand** and **Neumorphism Graphite**. They reuse the base theme's material and card-mod rules through a YAML merge (`<<: *neumorphism`) and only replace the palette under `modes:`, so each still follows **Auto / Light / Dark**. Pick one in your profile or with `theme:` on a view. Use the variant's exact name in `theme:` and keep its `card-mod-theme` line unchanged.

Three **gradient variants** — **Neumorphism Ember** (amber glow), **Neumorphism Sunset** (peach to dusk blue) and **Neumorphism Aurora** (an amber band) — put slightly see-through soft cards over a strong gradient page; menus, dialogs and pop-ups get their own solid or tinted surface.

### Live knobs for the gradient variants

With `neumorphism-press.js` loaded, three optional helpers tune the gradient variants live on every open screen (create them under **Settings → Devices & services → Helpers**, or in YAML):

```yaml
input_select:
  neumorphism_palette:
    name: Theme palette
    options: [Ember, Sunset, Aurora]
input_number:
  neumorphism_gradient:
    name: Gradient strength
    min: 0
    max: 100
    step: 5
    unit_of_measurement: "%"
  neumorphism_card_opacity:
    name: Card opacity
    min: 0
    max: 100
    step: 5
    unit_of_measurement: "%"
```

- **Palette** switches between the variants named by its options (`Sunset` means **Neumorphism Sunset**) for every user who is already on one of them, through Home Assistant's own theme setting, so it is saved to their profile. Users on other themes are left alone.
- **Gradient strength**: 100% is the variant as designed, 0% a flat page. A new number helper starts at its minimum, so set this one to 100 after creating it.
- **Card opacity**: 0% is the variant as designed (see-through cards), 100% solid cards.

The numbers only set `--neumorphism-gradient` and `--neumorphism-card-fill`; the variants read them with their as-designed values as fallbacks, so without the helpers or the module nothing changes. `tests/check_theme.py` checks that no combination makes text harder to read than the variant as designed. Bubble Card's `select` and slider `button` cards make a compact control panel for them.

## Test without controlling real devices

The supplied sample uses only three test helpers.

1. Copy [`examples/test-helpers.yaml`](examples/test-helpers.yaml) to `/config/packages/lovelace_soft_test.yaml`.
2. If you do not already load packages, merge this into the existing `homeassistant:` section and restart:

   ```yaml
   homeassistant:
     packages: !include_dir_named packages
   ```

   If packages are already configured differently, use your existing package layout. Do not add a second package loader. See [Home Assistant packages](https://www.home-assistant.io/docs/configuration/packages/).
3. Create a new empty dashboard called **Neumorphism test**. Open its **Edit dashboard → ⋮ → Raw configuration editor** and paste [`examples/test-dashboard.yaml`](examples/test-dashboard.yaml). This example assumes Mushroom and Bubble Card resources are loaded.
4. Run this checklist:

   | Check | Expected result |
   | --- | --- |
   | Light, then Dark in Profile | Canvas, sidebar, cards, badges, and open menus use the corresponding palette. |
   | Auto, then change device appearance | Palette follows the device without choosing another theme or running an automation. |
   | Test switch / Modern template / Bubble switch | The helper toggles; the on/off label and state color update. |
   | Native, Mushroom, and Bubble sliders | Moving one updates the same percentage everywhere. Try 0%, 50%, and 100%. |
   | Mushroom number buttons | The minus/plus pill and its round buttons are raised. Holding plus rocks it like a switch: the plus side sinks and tilts away, the minus side lifts (and vice versa). Values update; controls remain legible at both limits. |
   | Bubble menu | Menu opens above other cards; Home/Away/Night can be selected. |
   | Open test pop-up | Its background matches the theme; nested controls work; Escape/back closes it. |
   | Entity more-info | Dialog remains readable and close controls work. |
   | Keyboard | Tab focus stays visible; existing keyboard controls continue working. |
   | Press feedback | Hold any clickable element — entity row, tile, badge (native and Mushroom template), chip, Mushroom plus/minus, native button, Bubble action, or a card with a tap action: its surface goes inset and returns on release. Space/Enter work on keyboard-focusable buttons; disabled and non-clickable elements stay unchanged. |
   | Phone / tablet / desktop | Check approximately 375px, 768px, and 1440px widths; no new horizontal scrolling or clipped controls. |
   | Reduced motion | Theme-added transitions stop; upstream cards retain their own motion behavior. |

After testing, remove the test dashboard and the helper package if no longer needed, then restart HA. The helpers have no connection to devices.

## Apply it to your existing dashboard

The accompanying local `lovelace.neumorphic.yaml` is a copy of the supplied `lovelace.yaml`. Only the two view-level settings changed:

```yaml
theme: Neumorphism
background: var(--lovelace-background)
```

The Home and 3D Printer views previously selected fixed wallpaper images. A matching canvas is essential for the raised-surface effect. Import the copy into a **new dashboard** first; keep the original dashboard as your rollback.

Entities, service calls, confirmation prompts, navigation hashes, visibility conditions, layouts, custom logo images, and existing card-specific styles are preserved. This copy still controls your real devices; use the helper dashboard above for interaction testing.

All **21 Bubble pop-ups** in the current export are already standalone (`card_type: pop-up` with nested `cards:`), so no **Migrate to standalone** step is needed; the sample dashboard uses the same format. Bubble 3.4 rewrites a card's configuration when you open it in the editor, and a rewritten card no longer loads on older Bubble versions, so back up the dashboard before editing pop-ups. See [Bubble Card 3.4.0's release notes](https://github.com/Clooos/Bubble-Card/releases/tag/v3.4.0).

## Coverage

The supplied dashboard has 109 Bubble cards, 55 Mushroom cards, and 12 Mushroom template badges. Coverage is based on their actual theme variables and public component surfaces, with shared Home Assistant colors for the other card families.

| Components in the supplied dashboard | Treatment |
| --- | --- |
| Native tiles, entities, gauges, clocks, weather, history, alarm panel, to-do, picture cards | Shared raised card surface, palette, state colors, rounded geometry; native control groups get recessed surfaces. |
| Native thermostat / climate card, modern more-info controls | `ha-control-*` family themed: recessed circular-slider track and mode selector, raised stepper buttons, a raised ± number bar with round raised buttons, accent-colored active fill, and ink that follows the fill on selected options, toggles and active buttons (see Text on filled surfaces). The circular slider is an SVG stroke, so it gets a solid recess color rather than a true inset shadow. |
| Mushroom entity, template, light, number, update | Raised cards/icon containers and styled exposed control surfaces. Current template cards use HA tile styling; classic cards use Mushroom variables. Number (buttons mode) and climate ± controls are a raised pill with round raised buttons that rocks toward the pressed side like a switch; the number slider mode stays recessed. |
| Mushroom chips and template badges | Individual raised pills; the chip row itself remains transparent. |
| Bubble buttons, sliders, sub-buttons, media players, separators, pop-ups | Bubble theme variables plus scoped card-mod CSS; raised interactive surfaces (round raised media buttons), quieter separators, themed menus and opaque pop-up surfaces. Slider buttons (e.g. a volume slider) stay raised like other buttons; compact sub-button sliders are recessed tracks. Pressing a Bubble button sinks its visible pill; the accent-filled play button presses in with a neutral shade instead of a grey smudge. |
| Button-card, mini-graph, ApexCharts, uptime, calendar-card-pro | Inherited card shell and palette where the card uses HA theme variables; existing data/series colors and custom content remain. Tapping anywhere on a button-card, including on decorative pills or rings its template draws, sinks the whole card, and raised pills or icon rings inside it sink with it; a nested button-card (for example a lock button inside a card) sinks on its own. |
| Scheduler, custom to-do, Bambu Lab cards, Dreame map, UniFi map, WebRTC, more-info-card | Theme-aware outer surfaces. Their private controls, canvas drawings, maps, video overlays, and data colors require individual card support. |
| Grid, sections, horizontal/vertical stacks, auto-entities, decluttering, config-template, restriction, simple-swipe, conditional | Structural wrappers stay transparent; their child cards inherit the theme. A section with `background: true` gets a recessed panel in the card radius (`ha-section-background-color`, `ha-section-border-radius`). |
| Native tile card features (2026: select buttons, toggles, ± inputs, climate and media controls) | One control radius through `ha-card-features-border-radius`; recessed troughs and raised buttons as for the other `ha-control-*` surfaces. |
| navbar-card 1.8 (bottom bar on phones, side rail on desktop) | Card surface and radius, neumorphic shadows on the docked bar, floating bar and desktop rail, and an inset active route. navbar-card declares its `--navbar-*` variables on its own host element, so a theme key cannot set them; the theme sets them from `card-mod-card` instead. **Not yet checked on a live install**, including whether the press module sinks the route buttons. |
| More-info and other dialogs | Raised surface and shadow through HA's own `dialog-box-shadow`, `ha-dialog-surface-background` and `ha-dialog-border-radius` variables. On phones more-info opens as a bottom sheet: it gets the surface, scrim and a themed grab handle, but HA fixes its top radius at 20px and offers no shadow hook. |
| Iframes, remote logos, photos, video | Surrounding surface is themed; embedded pages and image/video pixels cannot be recolored by an HA theme. |

**Press feedback is not limited to that list.** With `neumorphism-press.js` loaded, the inset press effect applies to any element the frontend renders as clickable (computed `cursor: pointer`) — default entity rows, tiles, native and Mushroom badges, chips, Bubble actions, and cards with a `tap_action` — regardless of card type, including cards wrapped in card-mod's `mod-card` (for example a Mushroom template badge used as a card). What sinks is what looks like the button: a tap on an HA tile, a Mushroom entity/template card, or a Bubble button sinks the whole raised card or pill (not the invisible tap layer or the inner content area, and not an icon inside it); a Bubble switch that is on sinks with its accent fill; rows inside a larger card (entities card) sink on their own as a rounded well. Inline text links and non-clickable elements are left alone.

The ± rockers and Bubble button presses live inside component shadow roots, so they need `neumorphism-press.js`; the theme's CSS alone cannot reach them. Tune the rocker with `soft-rocker-tilt` (default `12deg`) and `soft-rocker-perspective` (default `150cqw`, relative to the control's width) at the top of the theme.

### Text on filled surfaces

Text and icons on a filled surface follow the fill: on a light fill (the amber accent, a yellow light, a light grey "off" thumb) they take a deep shade of the fill's own hue, the theme's dark ink; on a dark fill they are white. It covers the selected option of mode pickers, the more-info toggle and active state buttons (`ha-control-select`, `ha-control-switch`, `ha-control-button`; needs `neumorphism-press.js`) and Bubble sub-buttons that are on (Bubble judges its ink from the fill colour alone, so on the theme's see-through accent it used to pick dark ink on a dark pill, or white on a light one). It needs a browser with CSS relative colours (Chrome/Android WebView 119+, Safari/iOS 18+); older ones keep Home Assistant's white.

Custom cards that paint their own fill opt in by naming it in `--soft-fill`, next to the background they already set; the theme then chooses the ink and overrides the card's own text colour:

```yaml
# button-card custom field
b: '[[[ return `<span style="background:${col};--soft-fill:${col};color:#fff">On</span>`; ]]]'
```

A card's own text colours picked for a dark page (cream, light grey, bright green) can be kept readable in light mode by wrapping them, which leaves dark mode unchanged and caps their lightness in light mode (`soft-text-max-lightness`, 0.45–0.48 depending on the palette):

```yaml
b: '[[[ return `<span style="color:oklch(from #22c55e min(l, var(--soft-text-max-lightness, 1)) c h)">Locked</span>`; ]]]'
```

### Icon colour

With `neumorphism-press.js` loaded, icons are coloured by what they show, on a soft tinted circle in their own colour: heat and boilers **Ember**, lights **Candle**, power **Lime**, locks and alarms **Jade**, cleaning **Mint**, network and servers **Teal**, A/C, water and weather **Ice**, media **Violet**, cameras and photos **Rose**, pets **Caramel**; home and navigation keep the accent. Controls (power, ±, arrows, play) keep the plain ink. The category comes from the icon's name, so it works in any card that draws `<ha-icon>` (Bubble, button-card templates, paper-buttons-row, …). Icons a card colours itself (status green/amber/red) keep their colour, and icons on a filled chip, a selected tab or a coloured pill keep the theme's ink. Home Assistant's own tiles, badges and more-info follow the per-domain `state-*-color` variables, which the theme now takes from the same palette.

Each mode defines the palette as `ic-<name>` and a muted `ic-<name>-off` (every pair passes 3:1 on the card surfaces; `tests/check_theme.py` checks it). Cards that know an entity's state can say so, on the icon or on any element around it:

```yaml
# button-card custom field: full colour and a stronger circle when on; muted, no circle when off; grey when unavailable
b: '[[[ return `<ha-icon icon="mdi:robot-vacuum" data-ic-state="${entity.state === 'cleaning' ? 'on' : 'off'}"></ha-icon>`; ]]]'
```

`data-ic="teal"` picks the category (`data-ic=""` opts an icon out), and `--ic` / `--ic-strength` override the colour and its strength from a card's styles (Bubble: `styles: ".bubble-icon { --ic: var(--ic-caramel); }"`). Bubble cards follow their entity on their own: on is the full colour on a stronger circle, off is muted with no circle.

**A YAML theme cannot guarantee every internal element of every third-party card.** Hard-coded inline styles, closed shadow roots, canvases, and cross-origin iframes are outside the common theme interface. This package styles the exposed surfaces and preserves state/action semantics. The specialized cards above still need a visual pass on your installation with their real data.

## HACS distribution

This folder has the required structure for a **Theme** repository: one file under `themes/`, a root `hacs.json`, and this README. See [HACS theme requirements](https://www.hacs.xyz/docs/publish/theme/).

To distribute it, create a public GitHub repository from the package files, add a description and the `home-assistant`, `hacs`, `theme`, and `neumorphism` topics. In HACS, open **⋮ → Custom repositories**, paste that repository URL, choose **Theme**, then download **Neumorphism**. [HACS custom repositories](https://www.hacs.xyz/docs/faq/custom_repositories/).

The package is published at [alws34/numorphism-homeassistant-theme](https://github.com/alws34/numorphism-homeassistant-theme) as a HACS custom repository; it is not in the HACS default store. HACS installs and updates the theme YAML only; install card-mod separately and copy the press-feedback module using step 2.

**Updating:** HACS's Theme category does not install or update frontend JavaScript. After a HACS update, also copy the release's `frontend/neumorphism-press.js` to `/config/www/`, increment its `?v=` suffix in `extra_module_url`, restart Home Assistant, and hard-refresh (force-close the Companion app). Personal dashboard exports are intentionally excluded by `.gitignore` and from the distribution ZIP.

## Tuning and troubleshooting

- **Too much depth:** reduce the offsets/blur in `soft-shadow-raised` and `soft-shadow-small` near the top of the theme. Keep upper-left highlights and lower-right shadows in both modes. Presses use `soft-shadow-inset`, and `soft-shadow-inset-deep` for surfaces at least 80px in both directions (whole cards), so a large card sinks as visibly as a small pill.
- **Wrong canvas:** clear the view's wallpaper override or use `background: var(--lovelace-background)`.
- **Raised cards but flat icons/controls:** verify card-mod is loaded through the exact `extra_module_url`, then refresh. The base theme works without card-mod, but its extra surface styling does not.
- **A clickable element does not press inward:** verify the module loads. In the browser console, `window.__neumorphismPress` must print `true`; if it is `undefined`, open `/local/neumorphism-press.js?v=10` in a tab — a 404 means the file is missing from `/config/www/` (a newly created `www` folder also needs an HA restart). Badges in the view's badge row still press without it (theme CSS), but badges wrapped in `mod-card`, Bubble buttons, and the ± rockers do not. The module follows the event path through open shadow roots and briefly changes the shadow of the innermost element the frontend renders as clickable (computed `cursor: pointer`), or of the raised card that element mostly covers, which covers default entity rows, tiles, badges, chips, and any card tap target. A card styled with no fill and no shadow (a button-card that only draws a round power button or a pill inside itself) is treated as a tap area: the drawn button sinks, keeping its own round shape, rather than the card's invisible rectangle, and the card's ripple is muted. It restores existing inline styles on release, cancellation, or window blur and leaves actions unchanged. Closed shadow roots and cross-origin embedded pages remain outside its reach.
- **Text is unreadable in dialogs on iOS (Safari or the Companion app), intermittently:** this is a Home Assistant core bug (`frontend/src/state/themes-mixin.ts`) — for any non-"default" theme resolved to light mode, HA sets `<meta name="color-scheme">` to `"dark light"` instead of `"light"`. WebKit uses that hint for native form-control colors independently of the page's CSS, so sliders/switches/inputs inside dialogs can render dark-native while the page itself is light. `neumorphism-press.js?v=10` now corrects this meta tag whenever Neumorphism is active, derived from the actually-applied text color, so it self-heals even if HA never rewrites the tag. Verify the resource URL was bumped to `?v=10` and hard-refresh the Companion app once after updating.
- **Only one card differs:** inspect its local `styles`, `card_mod`, background, and Bubble module settings. Explicit card overrides can take precedence over the theme.
- **Mode does not follow your device:** choose **Auto**, remove a per-card mode override, and check the companion app's appearance setting. `frontend.set_theme` selects a default theme for a mode; it does not force every user's current light/dark preference.
- **Home Assistant 2026.5+ toggles:** HA's switches no longer read the old `switch-checked-*` / `switch-unchecked-*` variables; the theme now sets only the `ha-switch-*` ones. If a custom card still reads the old names, it falls back to its own defaults.
- **Pop-up colors briefly lag:** update Bubble Card and refresh the browser. Existing JavaScript-generated RGB/state colors remain the card's responsibility.
- **Keep the exact theme name:** `Neumorphism` and `card-mod-theme: Neumorphism` must match.
- **Rollback:** select your previous profile theme and return to the original dashboard. You can then remove this theme file and reload themes.
  The press module is inactive when the selected theme does not expose `soft-shadow-inset`; remove its frontend entry/file too if uninstalling.

## Validation and design references

To look at the ± rockers and Bubble media buttons without Home Assistant, run `python3 -m http.server 8765` in the repo root and open `http://127.0.0.1:8765/tests/preview.html`. It loads the real theme YAML and press module into stand-in cards that copy the upstream Mushroom, HA, and Bubble markup and CSS.

Run the local structural checks:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python tests/check_theme.py
node tests/check_press.mjs
```

These check duplicate YAML keys, CSS syntax, light/dark token parity, variable cycles, contrast, HACS layout, example syntax, and preservation of the personal dashboard's content. They do not claim to replace rendering tests. The light/dark text and status palette meets 4.5:1 against the main and recessed surfaces; this does not certify every third-party card's own colors or images.

The JavaScript check verifies press/release, the pressed-side marker and ± rocker styles, cancellation, keyboard activation, window blur, disabled controls, theme opt-in, and exact restoration of existing inline styles.

Live checks used an isolated Home Assistant 2026.9.1 instance with dummy entities. See [`docs/validation.md`](docs/validation.md) for the scope and results. During testing, card-mod 4.2.1's `*-yaml` bootstrap failed on a fresh 2026.9 session. This theme uses plain `card-mod-card` CSS and public component hosts instead, avoiding that loader entirely. The variables added for Home Assistant 2026.12 (`ha-box-shadow-*`, `ha-section-*`, `ha-card-features-border-radius`, `dialog-box-shadow`, `ha-bottom-sheet-handle-color`) and the navbar-card rule were checked against the frontend source at tag `20261125.5` and navbar-card's v1.8.0 source, not yet on a live instance.

The requested [UI/UX Pro Max skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) informed the dual-shadow, visible-focus, contrast, and reduced-motion choices. Its broad design-system query suggested glassmorphism; the narrower **neumorphism** result matched this request, so that result guided the design. Home Assistant's own typography is retained.

Visual references reviewed: [costachung's raised/inset SwiftUI controls and screenshots](https://github.com/costachung/neumorphic), [etnlbck's HA theme and reference assets](https://github.com/etnlbck/hacs-neumorphic-template), and the [community themes index](https://community.home-assistant.io/c/projects/themes/29/l/top), including [Soft UI themes](https://community.home-assistant.io/t/so-i-made-some-soft-ui-themes/220908). Implementation hooks were checked against [Mushroom](https://github.com/piitaya/lovelace-mushroom), [Bubble Card](https://github.com/Clooos/Bubble-Card), [card-mod](https://github.com/thomasloven/lovelace-card-mod), and the [HA frontend source](https://github.com/home-assistant/frontend/tree/20260826.6).
