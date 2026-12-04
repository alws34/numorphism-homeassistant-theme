# Home Assistant 2026: features worth adopting in the dashboards and theme

Research date: 2026-12-04. Running version: HA **2026.12.0**, so every feature below is available now.

Installed cards confirmed on 2026-12-04:

- Bubble Card 3.4.3
- card-mod 4.2.1
- button-card 7.1.1
- Mushroom 5.3.0
- navbar-card 1.8.0 (installed but not used yet; you want to adopt it)

> **Before committing:** this repo is public. The file uses entity IDs from the private dashboards. It leaves out user IDs, hostnames, image IDs and PINs on purpose. Review it before pushing, or keep it local.

**Sources and how each claim was checked**

- **Release notes:** all 12 posts, 2026.1–2026.12. They were read through a summarising fetch tool, and I read past the truncation point on the long 2026.10, 2026.11 and 2026.12 pages.
- **Contributor (developer) blog:** the "Frontend component updates" posts for 2026.4–2026.8, 2026.11 and 2026.12.
- **Current docs:** sections, badges, features, heading, shortcut, distribution, tile, naming, conditional and frontend/themes.
- **navbar-card docs:** the styles and routes pages.
- **Frontend source at tag `20261125.5`:** this is the 2026.12 frontend, released 2026-12-04. I grepped it to confirm config keys and CSS variables.

Tags used below:

- **[src]**: confirmed in the frontend source.
- **[docs]**: confirmed on a current docs page.
- **[RN]**: stated only in the release notes.
- **unverified**: I could not confirm it. It is not a guess presented as fact.

**What was analysed** (the live read-only snapshot in `~/ha-dashboard-backups/live-20261204/`)

- **Main dashboard** (`lovelace.json`): 942 KB on disk, 655 KB as compact JSON. 2 sections views.
  - **Home view:** 14 badges, 4 sections and 18 Bubble pop-ups. The pop-ups are:
    - `#home`, 125 KB: power, plugs, fridge, photo frame, climates, TV and boiler.
    - `#server_core`, 149 KB: Servers and Networking tabs, switched by `input_select.servers_networking_view`.
    - `#remote_ha`, 68 KB: Parents and Grandma tabs, switched by `input_select.remote_ha_view`.
    - `#rambo`, 71 KB.
    - `#todo_lists`, `#media`, `#air_conditioners`, `#front_door`, `#mango`, `#web_portal`, `#claude_*` and the five weather pop-ups.
  - **3D Printer view:** 1 badge.
  - **Card counts:**
    - 362 `custom:button-card`, mostly `[[[ JS ]]]` templates (384 JS blocks).
    - 95 Bubble cards: 71 separators, 19 pop-ups and 5 buttons.
    - 34 mini-graph, 19 Mushroom template badges (14 in the badge row, 5 used as cards inside `#home`) and 1 Mushroom chips card (9 chips).
    - 22 `conditional`, 10 `stack-in-card` and 9 `simple-swipe-card`.
    - 121 `card_mod` blocks.
  - **824 hard-coded hex colours**, mostly `#22c55e`, `#f59e0b`, `#ef4444`, `#5b7cfa` and `#3b82f6`. None of them follow the theme.
- **General dashboard** (`dashboard-general.json`): 467 KB on disk, 327 KB compact, 379 hex colours. **10 of its 13 pop-ups are byte-identical to the main dashboard's**: the 5 weather pop-ups, `#mango`, `#rambo`, `#media`, `#air_conditioners` and `#front_door`. `#home`, `#claude_usage_info` and `#claude_pace` differ. **Every pop-up saving below applies twice.**
- **Within the main dashboard alone, the TV control cluster appears twice** (`#home` and `#media`, 22.8 KB each). The three climate cards appear in `#home` and `#air_conditioners`, and `select.rambo_cleaning_mode` appears in `#home` and `#rambo`.
- **PhotoFrame dashboard:** one kiosk panel view. **Map dashboard:** the built-in map strategy. Nothing to change on either.

---

## 1. Summary: top wins

1. **Native badges replace the 19 Mushroom template badges.** Use the `entity` badge with `time_format` (2026.7), the `alert` badge with `alert_color` and `pulse` (2026.11) and the `shortcut` badge (2026.5). The badge row alone is 11.7 KB of Jinja and `card_mod` rings.
2. **Mushroom can then be uninstalled.** Turn the 9 Mushroom link chips in `#server_core` into shortcut cards or badges. Badges and chips are the only Mushroom you use.
3. **Tile card features replace the JS "pill" clusters**, about 211 KB of JS in total:
   - Rambo's 9 selects: 45 cards, 74.5 KB.
   - TV: 22 cards, 45.7 KB.
   - Climate: 15 cards, 34.9 KB.
   - Network toggles: 21 cards, 20.7 KB.
   - Plug toggles: 10 cards, 18.1 KB.
   - Fridge ±: 11.6 KB.
   - Alarm: 6.3 KB.

   The same controls as tiles take about 8 KB. The features are `select-options` (`style: buttons`), `media-player-playback`, `media-player-source` and the volume features (2026.5 and 2026.6), `climate-hvac-modes` with `target-temperature` (buttons or slider, 2026.11), `alarm-modes`, `numeric-input` and `toggle`.
4. **Rambo:** the redesigned vacuum more-info (2026.5) plus `vacuum-commands` and the fan-speed feature (2026.9) bring `#rambo` from 71 KB to roughly 10 KB, on both dashboards.
5. **navbar-card can replace the Home view's 4-tile navigation grid.** The grid sends you to `#home`, `#server_core`, `#remote_ha` and `#mango`. As a persistent bottom bar on phones, navbar-card can also reach `#todo_lists` and `#media`. Don't also add the native sections footer (2026.3), because both pin to the bottom.
6. **Use the distribution card (2026.2) for the hand-drawn per-plug power bars in `#home`.** It needs the sensors to share a device class (unverified).
7. **Use the heading card (2026.2 badges, 2026.4 auto height) for the Bubble separators that only show a name and an `mdi:` icon.** Section `background:` (2026.4) groups a section without `stack-in-card`.
8. **Use native visibility instead of `conditional` wrappers.** Visibility now supports attribute conditions and "current entity" (2026.5), plus template, sun, zone and device conditions (2026.10). The 22 wrappers include the input_select "tabs" in `#server_core` and `#remote_ha`. Move badge Jinja into UI template helpers, since template attributes became fully templatable in 2026.9.
9. **Theme work:**
   - Map `ha-box-shadow-s/m/l` (2026.5) to the neumorphic shadows. navbar-card's floating bar also reads `--ha-box-shadow-s`.
   - Set `ha-panel-background` (2026.11), `ha-section-background-color` and `ha-section-border-radius`, and `ha-card-features-border-radius`.
   - Add `navbar-*` variables.
   - Handle the phone more-info **bottom sheet**.
   - Delete the four `switch-*` variables, which were removed in 2026.5.
   - **The live install loads `neumorphism-press.js` from the CDN at `@v1.0.15`**, which is older than the repo's current module.
10. **Net effect:** about 250 KB of the main dashboard's 655 KB (about 40%) can be replaced with native cards. Most of it sits in pop-ups that the General dashboard copies byte for byte. It is nearly all JS with hard-coded hex colours, so the dashboard gets smaller and more on-theme at the same time. Separately, about 13 loaded frontend resources aren't referenced by any dashboard (§5).

---

## 2. Feature map

The Effort column uses these levels:

- **S:** about 30 minutes or less in the UI editor.
- **M:** 1–3 hours.
- **L:** half a day or more.

The Payoff column combines size saved, clutter removed and theme coherence. Sizes are compact JSON from the live main dashboard. Every row links its release notes.

### 2a. Dashboards and cards

| # | Feature | Release | What it does | Where it applies in your config | Effort | Payoff |
|---|---|---|---|---|---|---|
| 1 | **Alert badge** (`type: alert`, `alert_color`, `clear_color`, `pulse`) [docs][src] | [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/) | Colours the badge, and optionally pulses it, only while an alarm, binary_sensor, cover or lock entity is in an alert state. | Badges **Backups** (`binary_sensor.backups_stale`), **AI Server reboot** (`binary_sensor.alws34_reboot_required`) and **Main Server reboot** (`binary_sensor.alws34server_reboot_required`). Each one now uses a `card_mod` ring to fake an alert look. **Uptime** works too if its OR-list becomes a template binary_sensor. | S | High |
| 2 | **Entity badge `time_format`** (`relative`/`total`/`date`/`time`/`datetime`, `style: short/long`) [docs] | [2026.7](https://www.home-assistant.io/blog/2026/07/01/release-20267/) | Formats timestamp sensors without a template. | **Backups** badge (`relative_time(as_datetime(...))`) and the **Tami 4** filter-date badge (strptime template, in the badge row and in `#home`). Use it as an entity badge on a timestamp sensor. | S | Med |
| 3 | **Shortcut card and shortcut badge** (`type: shortcut`; card has `label`/`description`/`vertical`, badge has `text`) [docs][src] | [2026.5](https://www.home-assistant.io/blog/2026/05/06/release-20265/) | A tile-like button that navigates, opens a URL, starts Assist or runs an action. | **Web Portal** badge (a Mushroom badge that only navigates to `#web_portal`). The 9 `mushroom-chips-card` link chips in `#server_core` (Plex, Immich, Sonarr, Radarr, Prowlarr, Bazarr, Seedbox, LeechBox, Homarr). Caveat: shortcuts take an `icon`, not a `picture`, so the service logos are lost. | S | Med (drops Mushroom) |
| 4 | **Media-player tile features**: `media-player-source`, `-sound-mode`, reorderable `media-player-playback` (`controls:` includes `power`, `turn_on`, `volume_mute`, `shuffle`…), mute on the volume features [src] | [2026.5](https://www.home-assistant.io/blog/2026/05/06/release-20265/), [2026.6](https://www.home-assistant.io/blog/2026/06/03/release-20266/) | Full TV remote row on a tile. | `media_player.alws34stv_3`: 11 button-cards (toggle, vol ±, mute, source TV/HDMI), **duplicated in `#home` and `#media`** (45.7 KB), plus the copy in General's `#media`. One tile each. | S | **Very high** |
| 5 | **Climate features**: `climate-hvac-modes` (`style: icons`) and `target-temperature` with `style: buttons \| slider` [docs][src] | [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/) (buttons/slider choice) | HVAC mode segmented control plus setpoint control on a tile. | `#remote_ha`: `climate.hap_byt_lmth`, 9 button-cards (12.1 KB, modes cool/heat/fan_only/dry/heat_cool/off). `climate.slvn`, `climate.khdr_bvdh` and `climate.khdr_shynh`, each about 3.4–4.2 KB, **in both `#home` and `#air_conditioners`**. | S | High |
| 6 | **`alarm-modes` feature** (pre-2026, still current) [docs] | n/a: listed for completeness, see the [features docs](https://www.home-assistant.io/dashboards/features/) | Arm/disarm segmented control. | `#remote_ha`: 4 button-cards (6.3 KB) for `alarm_control_panel.risco_…_partition_0`. | S | Med |
| 7 | **`select-options` feature, `style: buttons`** [src] | Pre-2026. The [2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/) notes also mention a select "slider", but the 2026.12 source only has `dropdown \| buttons` (**slider unverified**). | Segmented buttons for a select or input_select entity. | `#rambo` and `#home`: 9 Rambo selects drawn as 45 button-cards (74.5 KB). The **tab switchers** `input_select.servers_networking_view` and `input_select.remote_ha_view` (2 JS cards each, about 3.2 KB) also become one tile each. | S | **Very high** |
| 8 | **Vacuum more-info redesign** (animated, battery in header, Clean by area) and **`vacuum-fan-speed`** feature [src] | [2026.5](https://www.home-assistant.io/blog/2026/05/06/release-20265/), [2026.9](https://www.home-assistant.io/blog/2026/09/02/release-20269/) (fan speed), [2026.3](https://www.home-assistant.io/blog/2026/03/04/release-20263/) (segments mapped to areas) | Native vacuum control surface. | `vacuum.rambo` (8 cards, 13.6 KB in `#rambo` and `#home`): the start/pause JS action, stop, and the status block. `vacuum-commands: [start_pause, stop, return_home]` covers them. Whether the Dreame suction select maps to the vacuum `fan_speed` is **unverified**. | M | High |
| 9 | **navbar-card 1.8.0** (custom, already installed). It pairs with 2026 work: it reads `--ha-box-shadow-s` (2026.5) and `--ha-sidebar-width` (2026.6) [docs: navbar-card] | n/a (custom card). Related: [2026.3 sections footer](https://www.home-assistant.io/blog/2026/03/04/release-20263/) | A bottom nav bar on mobile and a side rail on desktop. Routes support `url`, `icon`, `icon_selected`, `label`, `badge`, `popup` and tap, hold and double-tap actions. | The Home view's 4-tile navigation grid (14 KB, `custom:button-card` tiles with `navigate` to `#home`, `#server_core`, `#remote_ha` and `#mango`). Add `#todo_lists` and `#media`. Whether hash routes open Bubble pop-ups through navbar-card is **unverified**, but standard `tap_action: navigate` with `navigation_path: "#…"` should behave like your current tiles. **Pick navbar-card or the native footer, not both.** | S–M | High (mobile UX) |
| 10 | **Distribution card** (`type: distribution`, `entities`, `expand_legend`) [docs][src] | [2026.2](https://www.home-assistant.io/blog/2026/02/04/release-20262/) | A proportional bar with a legend you can tap. Hiding a segment recalculates the split, and tapping a segment opens more-info. | `#home`: the per-plug bars that 10 toggle button-cards (18.1 KB) compute against `MAX` in JS. The release notes require **the same domain and device class** across entities. Whether the `*_power_avg` sensors carry `device_class: power` is **unverified**. | S | Med |
| 11 | **Weather tile features** `temperature-forecast` and `precipitation-forecast` [docs][src] | [2026.6](https://www.home-assistant.io/blog/2026/06/03/release-20266/) | Forecast chart inside a tile. | The weather button-card (8.3 KB), `#weather_more_info` (21.6 KB) and 4 `#wx_*` pop-ups (about 10 KB), all duplicated in General. You lose the bespoke layout. | M | Med |
| 12 | **Heading card**: button badges (icon/text/colour/actions) and entity badges; auto height so it is half a row between cards [docs] | [2026.2](https://www.home-assistant.io/blog/2026/02/04/release-20262/), [2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/) | Native section title with inline status and actions. | 71 Bubble separators. Those with only a name and an `mdi:` icon convert easily. Those using `styles:` image icons or `sub_button` stay on Bubble. Native headings are themed by HA variables, so they need no `card_mod`. | M | Med |
| 13 | **Section background** (`background: true` or `{color, opacity}`) and **section `theme:`** [docs][src] | [2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/) | A panel behind a whole section. | The main view's 4 sections can each read as one group without `stack-in-card` or `vertical-stack-in-card`. Needs the theme variables in §3. | S | Med |
| 14 | **Sections-view footer** (`footer: {card, max_width}`) [src] | [2026.3](https://www.home-assistant.io/blog/2026/03/04/release-20263/) | A sticky card at the bottom of the viewport. | **Superseded by navbar-card for navigation (row 9).** Use the footer only for a non-navigation card, and only on views without navbar-card. | S | Low |
| 15 | **Visibility**: state `attribute`, "current entity" (2026.5); template, sun, zone and device conditions plus reorder and live state (2026.10); live indicator on mobile (2026.7) [src] | [2026.5](https://www.home-assistant.io/blog/2026/05/06/release-20265/), [2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/), [2026.7](https://www.home-assistant.io/blog/2026/07/01/release-20267/) | Card and badge `visibility:` can now express what used to need wrappers or JS. | The 22 `conditional` cards: 10 in `#todo_lists` (`state_not: "0"`); the input_select tab pairs in `#server_core` (wrapping 103 KB and 47 KB `simple-swipe-card`s) and `#remote_ha`; 3 Wi-Fi QR images; the photo-frame "unavailable vs available" pair; and the lock "not locked" card in both `#home` and `#front_door`. Each wrapper becomes a `visibility:` list on the inner card. Badge OR-lists (Uptime) become one template condition. | S | Med |
| 16 | **Numeric input `style: buttons`** (pre-2026) [docs][src] | n/a: see the [features docs](https://www.home-assistant.io/dashboards/features/) | ± buttons for number entities. | `#home`: fridge and freezer setpoints, 4 `number.set_value` JS cards plus 2 display cards (11.6 KB). | S | Med |
| 17 | **Toggle tiles and entities rows; `color` replaces `state_color`** on entities and glance cards [src] | [2026.8](https://www.home-assistant.io/blog/2026/08/05/release-20268/) | Plain toggles. | `#server_core` Networking tab: 12 AdGuard switches, 4 router ports and 3 Wi-Fi switches (21 cards, 20.7 KB) become one entities card with `color: state`. In `#home`, the plug toggles. In `#remote_ha`, the timer and boiler switches. | S | High (bytes) |
| 18 | **Lock tile features** `lock-commands` and `lock-open-door`, plus the Matter **Manage lock** page [docs] | [2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/) (Manage lock) | Native lock control. | 13 lock button-cards (25.2 KB) for `lock.lock_ultra_64` and `lock.grandma_nuki_grandma_lock_lock`, plus the `#front_door` pop-up. **Caution:** on `lock.lock_ultra_64`, unlock means unlatch, so check which service `lock-open-door` sends before relying on it. | S | Med |
| 19 | **Bar gauge feature** with severity and segments, the editor and tile severity colours [src] | [2026.12](https://www.home-assistant.io/blog/2026/12/02/release-202612/) | A thresholded bar inside a tile. | `#rambo`: 8 consumable "left %" sensors. In `#server_core`: UPS charge, disk usage and NAS volume rings. | S | Med |
| 20 | **Sensor card `color`** (icon and graph); per-entity colours on history and statistics graphs; history "hold last value" [src] | [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/), [2026.6](https://www.home-assistant.io/blog/2026/06/03/release-20266/), [2026.12](https://www.home-assistant.io/blog/2026/12/02/release-202612/) | Native sparklines and graphs that can take theme colours. | Standalone single-entity mini-graphs: fridge power, Hailo temp, the `#wx_*` graphs and `#claude_pace`. Keep mini-graph where you use `y_axis: secondary`, `color_thresholds` or attribute series (A/C `current_temperature`). | M | Low–Med |
| 21 | **Template entities**: fully templatable `attributes` (2026.9); UI template climate helper and binary on/off delay (2026.10); trigger variables, plus media player and water heater templates (2026.11); `timedelta_string` (2026.10); `entity_name()` and `device_name()` (2026.4/2026.11) [RN] | [2026.9](https://www.home-assistant.io/blog/2026/09/02/release-20269/), [2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/), [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/) | Moves logic out of the dashboard into one helper that every card can show. | Badge Jinja: A/C "which rooms are on", 3D printer power and progress, Boiler remaining time, Tami 4 filter days, TV "now playing" (`#home`), Uptime OR-list. After this, all of them are plain `entity` or `alert` badges. | M | Med |
| 22 | **Copy, cut and paste sections across dashboards** (2026.11); **duplicate dashboard** (2026.12) [RN] | [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/), [2026.12](https://www.home-assistant.io/blog/2026/12/02/release-202612/) | Moves whole sections between views and dashboards. | General copies 10 pop-ups byte for byte. Keep one pop-up section as the master and paste it into General after each change. Your `desktop-builder/` scripts remain the better single source of truth. | S | Med (maintenance) |
| 23 | **Camera dialog player** (pinch-zoom, pan, PiP including MJPEG, screen stays on) [RN] | [2026.12](https://www.home-assistant.io/blog/2026/12/02/release-202612/) | Better native camera viewing on phones. | `camera.photo_frame` picture-entity and the 4 PTZ `decluttering-card` cameras (tap to open more-info). It might replace `webrtc-camera` in `#mango`, if the stream type suits. | S | Low–Med |
| 24 | **`update-actions` feature, `entity-filter`** [docs] | n/a: see the [features docs](https://www.home-assistant.io/dashboards/features/) | Native list of pending updates. | Home view "Available Updates": `auto-entities` plus `vertical-stack-in-card` plus a JS button-card template. | S | Low–Med |
| 25 | **Card picker "By entity"** with live suggestions (2026.6); favourite cards (2026.8); Ctrl/Cmd+Shift+Y YAML toggle (2026.11) [RN] | [2026.6](https://www.home-assistant.io/blog/2026/06/03/release-20266/), [2026.8](https://www.home-assistant.io/blog/2026/08/05/release-20268/), [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/) | Faster to build the tiles above. | Workflow only. | S | Low |
| 26 | **Markdown card actions** (tap, hold, double-tap) [RN] | [2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/) | Clickable markdown. | `#claude_pace` explainer and the `#mango` video markdown. | S | Low |

### 2b. Mobile app UX (mostly automatic)

| Feature | Release | Relevance |
|---|---|---|
| More-info opens as a **bottom sheet** on narrow screens. `ha-more-info-dialog` uses `ha-adaptive-dialog`, which switches at `(max-width: 870px), (max-height: 500px)` [src]. Which release introduced it is **unverified**, but it is present in 2026.12. | (frontend; see [2026.5 dev blog](https://contributors.home-assistant.io/blog/2026/05/04/frontend-component-updates-2026.5/) for `ha-adaptive-popover` / `ha-adaptive-dialog`) | Theme impact: see §3. The `card-mod-more-info` rule targets `wa-dialog::part(dialog)`, but the phone sheet is a `wa-drawer`. |
| Safe-area handling: tables, headers and pop-ups extend under notches while content stays clear [RN] | [2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/) | HA's own dialogs only. Whether Bubble pop-ups and navbar-card follow is **unverified**. Check the bottom bar on a notched phone. |
| Profile page "This mobile app" section; non-admin users can edit their own profile [RN] | [2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/) | Family members can pick their own theme or mode (themes are per user since [2026.2](https://www.home-assistant.io/blog/2026/02/04/release-20262/)). |
| Visibility live-condition indicator works on mobile [RN] | [2026.7](https://www.home-assistant.io/blog/2026/07/01/release-20267/) | Makes editing conditions on the phone practical. |
| Two-step card picker on mobile [RN] | [2026.6](https://www.home-assistant.io/blog/2026/06/03/release-20266/) | Workflow. |
| Minimum browser: Chrome 67, Safari/iOS 15.4, Firefox 98 [RN] | [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/) | The PhotoFrame kiosk dashboard runs on the frame's browser. Confirm that browser meets the minimum. |

---

## 3. Theme variable changes (themes/neumorphism.yaml)

I checked every key the theme sets against the 2026.12 frontend source (`20261125.5`). "Not consumed" means no `var(--name)` appears anywhere in the HA frontend. Custom cards may still read the variable.

### 3a. Must handle

| Variable or selector | Release | Status | Action |
|---|---|---|---|
| `switch-checked-button-color`, `switch-checked-track-color`, `switch-unchecked-button-color`, `switch-unchecked-track-color` | [2026.5 dev blog](https://contributors.home-assistant.io/blog/2026/05/04/frontend-component-updates-2026.5/) (`ha-switch` moved to Web Awesome) | **Removed.** Not consumed [src]. | Delete them. The theme already sets the `ha-switch-*` replacements. Consider adding `ha-switch-background-color-hover`, `ha-switch-checked-background-color-hover`, `ha-switch-checked-thumb-border-color` and `ha-switch-thumb-border-color` [src], so hover and active states don't fall back to defaults. `ha-switch-min-touch-size` **is still consumed**, so keep it. |
| **Phone more-info = `ha-bottom-sheet` (`wa-drawer`)** | (present in 2026.12 [src]) | Background inherits `ha-dialog-surface-background`, which is fine. Scrim falls back from `--ha-bottom-sheet-scrim-color` to `mdc-dialog-scrim-color`, which is fine. **Radius:** `ha-adaptive-dialog` forces `--ha-bottom-sheet-border-radius: var(--ha-border-radius-2xl)` on the sheet, so the theme's `ha-dialog-border-radius: 28px` does **not** apply on phones. **Shadow:** `wa-dialog::part(dialog)` in `card-mod-more-info` doesn't match a drawer. | Add `ha-bottom-sheet-handle-color: var(--soft-control-edge)`. If you want 28px on phones, set `ha-border-radius-2xl`, but it is global and other components use it. Whether card-mod's `more-info` hook can reach `ha-bottom-sheet → wa-drawer::part(body)` is **unverified**; test on the phone. |
| `.mdc-dialog__surface` in `card-mod-dialog` and `card-mod-more-info` | [2026.12 dev blog](https://contributors.home-assistant.io/blog/2026/11/25/frontend-component-updates-2026.12/) ("no `mwc-*` element remains") | Dead selector. No MDC dialog is left [src]. | Remove it. Keep `mdc-dialog-scrim-color`, which is **still read** as a fallback by `ha-dialog`, `ha-adaptive-dialog` and `ha-bottom-sheet` [src]. |
| `control-select-border-radius` inside tile features | (current [src]) | `card-feature-styles.ts` overrides it with `--feature-border-radius`, which defaults to `--ha-card-features-border-radius` and then `--ha-border-radius-lg`. | Add `ha-card-features-border-radius: var(--soft-control-radius)`. This matters as soon as you adopt the tile features in §2. |
| Sections row gap | [2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/) | The default gap between sections changed from 8px to **24px** (`--ha-view-sections-row-gap`, default `24px` [src]). The theme's `ha-section-grid-row-gap: 20px` is the gap *inside* a section (`hui-grid-section` [src]), a different variable. | Optional: set `ha-view-sections-row-gap: 20px` for one consistent rhythm. |
| **Press module version in the live install** | n/a (repo) | `resources.json` loads `https://cdn.jsdelivr.net/gh/alws34/numorphism-homeassistant-theme@v1.0.15/frontend/neumorphism-press.js`. The README documents `@v1.1.0` and local `?v=10`. The live install therefore lacks the later fixes in the repo history: the sections press fix, button-card sink and convex shapes. | Bump the resource tag to the current release, and confirm `window.__neumorphismPress` on the phone. |

### 3b. Can use (new hooks that fit the material)

| Variable | Release | Suggested value | Why |
|---|---|---|---|
| `ha-box-shadow-s`, `ha-box-shadow-m`, `ha-box-shadow-l` | [2026.5 dev blog](https://contributors.home-assistant.io/blog/2026/05/04/frontend-component-updates-2026.5/) (added; `--ha-color-shadow-light/dark` and `--ha-shadow-offset/blur/spread-*` removed) | `var(--soft-shadow-small)`, `var(--soft-shadow-small)`, `var(--soft-shadow-raised)` | Consumed by the switch thumb, chips, tooltip, pickers, map overview, top app bar, the view footer and the edit-mode buttons [src]. **navbar-card** also uses `--ha-box-shadow-s` for its floating mobile and desktop bar [docs: navbar-card]. Watch the tooltip and picker pop-overs: a dual shadow on a floating menu may look odd. |
| `navbar-box-shadow`, `navbar-border-radius`, `navbar-background-color`, `navbar-primary-color` (custom-card variables, like the theme's `bubble-*` keys) | [navbar-card styles docs](https://joseluis9595.github.io/lovelace-navbar-card/docs/configuration/styles/) | `var(--soft-shadow-raised)`, `var(--soft-radius)`, `var(--soft-surface)`, `var(--primary-color)` | `--navbar-box-shadow`, used by the docked mobile bar, defaults to a hard-coded `0px -1px 4px rgba(0,0,0,.14)` with **no theme fallback**, so set it. Background and primary already fall back to `card-background-color` and `primary-color`, and the radius to `ha-card-border-radius`. The press module should sink the route buttons, since it acts on any `cursor: pointer` element, but this is **unverified on navbar-card**. Add navbar-card to the README coverage table once it is tested. |
| `ha-panel-background`, `ha-panel-toolbar-background`, `ha-data-table-background` | [2026.11 dev blog](https://contributors.home-assistant.io/blog/2026/10/28/frontend-component-updates-2026.11/) [docs] | `var(--soft-surface)` for all three | Settings, History, Logbook, Energy, Map and Profile currently use `primary-background-color`, so they already match. Setting these explicitly protects against future default changes. Dashboards keep `lovelace-background` [docs]. |
| `ha-section-background-color`, `ha-section-border-radius` | [2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/) [docs][src] | `var(--soft-recess)`, `var(--soft-radius)` | The default background is `secondary-background-color`, which this theme sets to `soft-surface`. Without an override, `background: true` sections would be **invisible** against the canvas. The default opacity is 50%. |
| `ha-view-footer-box-shadow` | [2026.3](https://www.home-assistant.io/blog/2026/03/04/release-20263/) (footer) [src] | `var(--soft-shadow-raised)` | Only if the native footer is used (see §2 row 14). |
| `ha-heading-card-title-color/-font-size/-font-weight`, `ha-heading-card-subtitle-*`, `ha-heading-badge-size/-border-radius/-font-size/-icon-size` | heading badges [2026.2](https://www.home-assistant.io/blog/2026/02/04/release-20262/) [src] | `ha-heading-badge-border-radius: 22px` (match `ha-badge-border-radius`) | Needed if the separators move to heading cards. |
| `ha-tile-info-gap`, `ha-tile-info-min-height`, `ha-tile-info-primary-min-height`, `ha-tile-info-primary-*` and `ha-tile-info-secondary-*` (font, colour, line height) | [2026.8 dev blog](https://contributors.home-assistant.io/blog/2026/07/31/frontend-component-updates-2026.8/) [src] | Leave the defaults, or set the min-heights | Keeps rows of tiles aligned when some have secondary text. That matters for Hebrew names of different lengths. The blog's `ha-tile-info-primary-line-clamp` is **not present in the 2026.12 source (unverified/renamed)**. |
| `ha-progress-bar-track-color`, `-indicator-color`, `-border-radius`, `-track-height` | [2026.5 dev blog](https://contributors.home-assistant.io/blog/2026/05/04/frontend-component-updates-2026.5/) [src] | `var(--soft-recess)`, `var(--primary-color)`, `var(--soft-control-radius)` | Update and installation progress shows as a recessed trough. |
| `ha-checkbox-*`, `ha-radio-option-*` | [2026.5](https://contributors.home-assistant.io/blog/2026/05/04/frontend-component-updates-2026.5/) / [2026.6](https://contributors.home-assistant.io/blog/2026/05/27/frontend-component-updates-2026.6/) dev blogs [src] | `ha-checkbox-background-color: var(--soft-recess)`, `ha-checkbox-checked-background-color: var(--primary-color)`, … | Forms and dialogs use one material. The theme does not cover them yet. The blog spells one name `--ha-radio-option-heigh`, probably a typo (**unverified**). |
| `ha-assist-chip-label-text-color` | [2026.11 dev blog](https://contributors.home-assistant.io/blog/2026/10/28/frontend-component-updates-2026.11/) (`--md-assist-chip-*` renamed to `--ha-assist-chip-*`) [src] | `var(--primary-text-color)` | The theme already uses the `ha-assist-chip-*` names, which are confirmed consumed. Only the label colour is new. |
| `state-sensor-<state>-color` (and `state-<domain>-<device_class>-<state>-color`) for timeline colours | [2026.12](https://www.home-assistant.io/blog/2026/12/02/release-202612/) [docs] | For example, pin `sensor.rambo_status` and `sensor.bambup2s_print_status` states | Free-text states keep the same colour in history timelines across visits. |
| `ha-sidebar-width` (replaces `--mdc-drawer-width`) | [2026.6 dev blog](https://contributors.home-assistant.io/blog/2026/05/27/frontend-component-updates-2026.6/) | Leave it alone | navbar-card uses it to offset its desktop rail [docs: navbar-card]. |

### 3c. Dead in the 2026.12 frontend (low priority)

These keys are not consumed anywhere in the HA frontend [src]:

- `horizontal-stack-card-margin` and `vertical-stack-card-margin`. The frontend now reads `horizontal-stack-card-gap` and `vertical-stack-card-gap`; when that changed is **unverified** and not necessarily 2026.
- `sidebar-selected-background-color`.
- `paper-listbox-background-color`, `paper-item-icon-color` and `paper-item-icon-active-color`.
- `state-icon-active-color`.

**Keep the `paper-item-*` keys and `state-icon-active-color`** if custom cards rely on them. button-card is believed to read `--paper-item-icon-color` (**unverified**). Rename the stack margins to the `*-gap` keys.

### 3d. Behaviour changes to verify against the theme

- **Tested versions are out of date.** PRODUCT.md and the README say Mushroom 5.2.3 and Bubble 3.3.0, but the live install runs Mushroom 5.3.0 and Bubble 3.4.3. Re-check pop-ups, separators and sub-buttons, then update the tested-versions line.
- **[2026.12](https://www.home-assistant.io/blog/2026/12/02/release-202612/): "Switches, buttons, and other controls now follow the primary color of a custom theme, instead of staying blue."** Check that `text-primary-color` on teal `primary-color` still passes contrast on filled buttons in both modes and all five colour variants.
- **[2026.5](https://www.home-assistant.io/blog/2026/05/06/release-20265/): toggles were restyled across the app** (Web Awesome switch). The `ha-switch::part(control)` selector in `card-mod-card` and `card-mod-row` should be re-checked. `part="control"` is a Web Awesome part name, but **its presence on the 2026.12 `ha-switch` is unverified**.
- **[2026.11 dev blog](https://contributors.home-assistant.io/blog/2026/10/28/frontend-component-updates-2026.11/): `--mdc-typography-*` is no longer read.** The theme sets none. Typography stays HA's own via `--ha-font-*`.
- **[2026.12 dev blog](https://contributors.home-assistant.io/blog/2026/11/25/frontend-component-updates-2026.12/): `--mdc-list-*` was removed**, replaced by `--ha-list-padding` and `--ha-row-item-*`. The theme sets none, so no action is needed.
- **Alert badge styling ([2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/)):** its background defaults to `--ha-card-background`, and the pulse uses `--ha-alert-pulse-opacity: 0.3` and `1s`, both set on `:host` [src]. `card-mod-badge` already gives it `soft-shadow-small`. Native badges honour reduced motion by keeping the tint [docs], so the theme needs no extra rule.
- **Hard-coded colours in the dashboards:** this is not a theme change, but it is the biggest coherence issue. The `kit_*` JS templates define palettes such as `C={ok:'#22c55e',warn:'#f59e0b',bad:'#ef4444',…}` and tint with `${c}22`. Switching them to `var(--success-color)`, `var(--warning-color)`, `var(--error-color)` and `var(--info-color)`, and tints to `color-mix(in srgb, var(--success-color) 13%, transparent)`, makes the remaining button-cards follow the theme and its five colour variants. Native tiles from §2 get this for free.

---

## 4. Before and after: top 5 wins

### Win 1: Native badges, and Mushroom becomes removable

Source: [2026.11 alert badge](https://www.home-assistant.io/blog/2026/11/04/release-202611/), [2026.7 time format](https://www.home-assistant.io/blog/2026/07/01/release-20267/), [2026.5 shortcut](https://www.home-assistant.io/blog/2026/05/06/release-20265/). Keys checked against the [badges docs](https://www.home-assistant.io/dashboards/badges/) and the source.

**Before** (the actual AI Server badge; 3 badges follow this pattern, about 650 B each):

```yaml
- type: custom:mushroom-template-badge
  label: AI Server
  icon: mdi:restart-alert
  color: amber
  content: reboot needed
  picture: /api/image/serve/<id>/original
  tap_action: {action: navigate, navigation_path: "#server_core"}
  card_mod:
    style: |
      .content { color: var(--warning-color) !important; font-weight: 600; }
      .badge { box-shadow: var(--soft-shadow-small), 0 0 0 1.5px var(--warning-color) !important; }
  visibility:
    - condition: user
      users: [<owner-id>]
    - condition: state
      entity: binary_sensor.alws34_reboot_required
      state: "on"
```

**After** (about 280 B, with no card_mod and no Jinja):

```yaml
- type: alert
  entity: binary_sensor.alws34_reboot_required
  name: AI Server reboot
  icon: mdi:restart-alert
  alert_color: amber          # only coloured while the binary_sensor is "on"
  show_state: false
  tap_action: {action: navigate, navigation_path: "#server_core"}
  visibility:
    - condition: user
      users: [<owner-id>]
    - condition: state
      entity: binary_sensor.alws34_reboot_required
      state: "on"
```

The Backups badge (Jinja `relative_time(...)`) and the Cameras badge (Jinja on/off plus colour) become plain entity badges. The Web Portal badge becomes a shortcut.

```yaml
- type: entity
  entity: sensor.backup_last_successful_automatic_backup
  name: Backups
  icon: mdi:backup-restore
  show_name: true
  time_format: relative      # 2026.7; replaces relative_time(as_datetime(states(...)))
  tap_action: {action: navigate, navigation_path: /config/backup/overview}
  visibility:
    - condition: state
      entity: binary_sensor.backups_stale
      state: "on"
- type: entity
  entity: switch.cameras
  name: Cameras
  icon: mdi:cctv
  show_name: true
  color: green               # active colour; grey when off, as the Mushroom template did
- type: shortcut             # 2026.5; badge form takes "text"
  text: Web Portal
  icon: mdi:web
  color: indigo
  tap_action: {action: navigate, navigation_path: "#web_portal"}
```

Whether `color` tints a non-binary sensor badge such as Backups is **unverified**. If it doesn't, use an `alert` badge on `binary_sensor.backups_stale` instead.

What it takes:

- **Template sensors:** the A/C, 3D printer, Boiler, Tami 4, TV and Uptime badges need one UI template sensor or binary_sensor each (§2 row 21). The A/C, 3D printer, Boiler and Tami 4 badges need a sensor; Uptime needs a binary_sensor.
- **Remove Mushroom:** once those helpers exist and the `#server_core` link chips become shortcut badges (logos lost), remove the Mushroom resource.

**Size:** the badge row goes from 11.7 KB to about 3 KB. The General dashboard has 12 more Mushroom badges, and `#home` has 5.

### Win 2: Rambo, 45 option pills become 9 tiles

Source: [2026.5 vacuum more-info](https://www.home-assistant.io/blog/2026/05/06/release-20265/), [2026.9 vacuum fan speed](https://www.home-assistant.io/blog/2026/09/02/release-20269/). The `select-options` `style: buttons` option is confirmed in the source.

**Before:** per select, one header button-card plus one JS button-card per option. This is `select.rambo_cleaning_mode`: 5 cards, 8.9 KB, present in both `#rambo` and `#home`. The nine selects total 74.5 KB.

```yaml
- type: custom:button-card
  custom_fields:
    body: "[[[ ... ic('mdi:broom','#f59e0b',20) ... 'Mode' ... ]]]"
    c:
      card:
        type: grid
        columns: 4
        cards:
          - type: custom:button-card
            entity: select.rambo_cleaning_mode
            template: [look_1]
            tap_action:
              action: perform-action
              perform_action: select.select_option
              target: {entity_id: select.rambo_cleaning_mode}
              data: {option: sweeping}
            custom_fields:
              body: "[[[ const on=st('select.rambo_cleaning_mode')==='sweeping' ... background:#3b82f6 ... 'Vacuum' ]]]"
          # ...the same again for mopping, sweeping_and_mopping, mopping_after_sweeping
```

**After** (about 200 B per select):

```yaml
- type: tile
  entity: select.rambo_cleaning_mode
  name: {type: entity}        # 2026.11 naming: drop the "Rambo" device prefix
  icon: mdi:broom
  hide_state: true
  features_position: bottom
  features:
    - type: select-options
      style: buttons            # segmented control, labels from the translated option names
```

Do the same for `select.rambo_suction_level`, `mop_pad_humidity`, `cleaning_route`, `cleangenius`, `carpet_cleaning`, `mop_wash_level`, `drying_time` and `auto_empty_mode`. Add `options: [...]` only to hide or reorder options.

The same pattern replaces the pop-up **tab switchers**:

```yaml
- type: tile
  entity: input_select.servers_networking_view   # Servers | Networking
  hide_state: true
  features: [{type: select-options, style: buttons}]
```

The vacuum control row (today it is JS that picks `vacuum.pause` or `vacuum.start`):

```yaml
- type: tile
  entity: vacuum.rambo
  features:
    - type: vacuum-commands
      commands: [start_pause, stop, return_home]
    - type: vacuum-fan-speed   # 2026.9; only if the Dreame fan_speed list matches suction (unverified)
```

The 8 consumable "left %" button-cards become tiles with `features: [{type: bar-gauge, severity: {red: 0, yellow: 15, green: 30}}]` (2026.12). Whether the severity keys are lower bounds or upper bounds is **unverified**, so check in the editor.

**Size:** `#rambo` goes from 71 KB to about 10 KB if the map card, the swipe pages and the stats are kept. That happens on **both** dashboards, plus the copy in `#home`.

### Win 3: TV, climate, alarm and fridge clusters become tiles

Source: [2026.11 target temperature style](https://www.home-assistant.io/blog/2026/11/04/release-202611/), [2026.5 media features](https://www.home-assistant.io/blog/2026/05/06/release-20265/), [2026.6 mute and shuffle](https://www.home-assistant.io/blog/2026/06/03/release-20266/). Option names are checked against the source.

**Before:**

- TV: 22 cards (45.7 KB, the 11-card cluster in both `#home` and `#media`).
- Climate: 15 cards (34.9 KB, `climate.hap_byt_lmth` in `#remote_ha` plus 3 climates in both `#home` and `#air_conditioners`).
- Alarm: 4 cards (6.3 KB).
- Fridge: 6 cards (11.6 KB).

Every one is a JS button-card like this:

```yaml
- type: custom:button-card
  entity: climate.hap_byt_lmth
  tap_action:
    action: perform-action
    perform_action: climate.set_hvac_mode
    target: {entity_id: climate.hap_byt_lmth}
    data: {hvac_mode: cool}
  custom_fields: {body: "[[[ ... ]]]"}
# × cool, heat, fan_only, dry, heat_cool, off
```

**After** (about 1.2 KB for all of it):

```yaml
- type: tile
  entity: climate.hap_byt_lmth
  features:
    - type: climate-hvac-modes
      style: icons
      hvac_modes: ["off", cool, heat, dry, fan_only, heat_cool]
    - type: target-temperature
      style: buttons            # 2026.11: buttons or slider
- type: tile
  entity: alarm_control_panel.risco_byt_mshpkht_vyys_partition_0
  features:
    - type: alarm-modes
      modes: [armed_home, armed_away, disarmed]
- type: tile
  entity: media_player.alws34stv_3
  features:
    - type: media-player-playback
      controls: [power, volume_down, volume_mute, volume_up]   # 2026.5 reorderable; 2026.6 mute
    - type: media-player-source
      sources: [TV, HDMI]
- type: tile
  entity: number.refrigerator_fridge_temperature
  features:
    - type: numeric-input
      style: buttons            # replaces the clamped JS set_value ± cards
```

The `select.homehub_media_activity` off/tv pair becomes `select-options` with `style: buttons`.

Freezer works the same way. The three room A/C cards become three climate tiles with the same two features. Put them in one place, `#air_conditioners`, and link to it from `#home` instead of keeping a second copy.

**Size:** about 98 KB goes to about 2 KB in the main dashboard, plus the General copies.

### Win 4: navbar-card, toggles and power bars

Source: [navbar-card routes](https://joseluis9595.github.io/lovelace-navbar-card/docs/configuration/routes/) and [styles](https://joseluis9595.github.io/lovelace-navbar-card/docs/configuration/styles/), [2026.2 distribution card](https://www.home-assistant.io/blog/2026/02/04/release-20262/), [2026.8 `color` replaces `state_color`](https://www.home-assistant.io/blog/2026/08/05/release-20268/).

**Before:**

- The Home section's 4-column `grid` of JS button-cards (14 KB) navigates to `#home`, `#server_core`, `#remote_ha` and `#mango`.
- The `#server_core` Networking tab has 21 toggle button-cards (20.7 KB), each around 870 B of JS drawing a fake switch.
- `#home` has 10 plug cards (18.1 KB) that draw `bar(w/MAX)` and a hand-made toggle in `#22c55e`.

**After:**

```yaml
# Navigation: one navbar-card in the first section (it renders fixed; placement only decides when it loads)
- type: custom:navbar-card
  routes:
    - icon: mdi:home-outline
      label: Home
      tap_action: {action: navigate, navigation_path: "#home"}
    - icon: mdi:server
      label: Servers
      tap_action: {action: navigate, navigation_path: "#server_core"}
    - icon: mdi:home-account
      label: Family
      tap_action: {action: navigate, navigation_path: "#remote_ha"}
    - icon: mdi:format-list-checks
      label: Lists
      tap_action: {action: navigate, navigation_path: "#todo_lists"}
    - icon: mdi:dots-horizontal
      label: More
      tap_action: {action: open-popup}
      popup:
        - {icon: mdi:cat, label: Mango, tap_action: {action: navigate, navigation_path: "#mango"}}
        - {icon: mdi:television, label: Media, tap_action: {action: navigate, navigation_path: "#media"}}
        - {icon: mdi:robot-vacuum, label: Rambo, tap_action: {action: navigate, navigation_path: "#rambo"}}
# Network: one card, native switches themed by ha-switch-*
- type: entities
  color: state                  # 2026.8 (was state_color: true)
  entities:
    - switch.adguard_home_protection
    - switch.adguard_home_filtering
    - switch.adguard_home_safe_browsing
    - switch.adguard_home_safe_search
    - switch.adguard_home_parental_control
    - switch.adguard_home_query_log
    - type: divider
    - switch.dream_router_7_port_1
    - switch.dream_router_7_port_2
    - switch.dream_router_7_port_3
    - switch.dream_router_7_port_4
# Power: the bars become one distribution card, and the plugs become compact toggle tiles
- type: distribution
  title: Plug power
  entities:
    - {entity: sensor.mainserver_power_avg, name: Main}
    - {entity: sensor.aiserver_power_avg, name: AI Server}
    - {entity: sensor.alws34_power_avg, name: PC}
    - {entity: sensor.nas_power_avg, name: NAS}
    - {entity: sensor.3d_printer_power_avg, name: 3D printer}
    - {entity: sensor.refrigerator_power, name: Fridge}
- type: tile
  entity: switch.mainserver
  state_content: [state, last_changed]
  features: [{type: toggle}]
```

Notes on the navbar-card example:

- **Route keys** follow navbar-card's routes docs: `url`, `icon`, `label`, `popup` and the tap actions. The hash-navigation behaviour with Bubble pop-ups and the `open-popup` action name are **unverified**, so check them in navbar-card's actions docs.
- **Mango icon:** `mdi:cat` is a placeholder for the pet.
- **Card placement:** the card is often added to every view. In a sections view, put it in any section.

Distribution requires the same domain and device class. Confirm that the `*_power_avg` template sensors have `device_class: power` (**unverified**).

**Size:** about 53 KB goes to about 4 KB, and a fixed bottom bar replaces the navigation grid at the top of the page.

### Win 5: Separators, section panels and visibility instead of wrappers

Source: [2026.2 heading badges](https://www.home-assistant.io/blog/2026/02/04/release-20262/), [2026.4 section background and auto-height headings](https://www.home-assistant.io/blog/2026/04/01/release-20264/), [2026.5 attribute conditions](https://www.home-assistant.io/blog/2026/05/06/release-20265/), [2026.10 template conditions](https://www.home-assistant.io/blog/2026/10/07/release-202610/).

**Before:**

```yaml
- type: custom:bubble-card
  card_type: separator
  name: Available Updates
  icon: mdi:update
  tap_action: {action: navigate, navigation_path: "#AvailableUpdates"}
# ...and 22 wrappers like:
- type: conditional
  conditions:
    - condition: state
      entity: input_select.servers_networking_view
      state: Networking
  card:
    type: custom:simple-swipe-card
    # 47 KB of cards
```

**After:**

```yaml
- type: heading
  heading: Available Updates
  heading_style: subtitle
  icon: mdi:update
  tap_action: {action: navigate, navigation_path: "#AvailableUpdates"}   # shows a chevron
  badges:
    - type: entity
      entity: sensor.hap_updates_available
      show_state: true
- type: custom:simple-swipe-card
  visibility:                    # card-level visibility, no wrapper
    - condition: state
      entity: input_select.servers_networking_view
      state: Networking
  cards: [...]
```

Wrapper removal applies to cards inside Bubble pop-ups too, as long as the inner card honours `visibility`. HA applies `visibility` for every card it creates, custom cards included (**unverified inside Bubble pop-up `cards:`**). The input_select tabs are global state: if two family members use the pop-up at once, they switch each other's tab. A per-device alternative would be `simple-swipe-card` pages or `screen` conditions.

The Uptime badge's four-way OR-list becomes one template condition. The core condition shape is accepted in visibility since 2026.10 [src]. The YAML follows the automation template condition and is **unverified in a dashboard**.

```yaml
visibility:
  - condition: template
    value_template: >
      {{ is_state('sensor.alweiss_dev_status','down') or is_state('sensor.arbox_status','down')
         or states('sensor.alweiss_dev_certificate_expiry')|int(999) < 14
         or states('sensor.arbox_certificate_expiry')|int(999) < 14 }}
```

At section level, one panel per group replaces `stack-in-card`. This needs the theme variables from §3b.

```yaml
sections:
  - type: grid
    background: true           # or {color: primary, opacity: 30}
    cards: [...]
```

**Size:** the bytes saved are small, about 3–5 KB. The win is fewer custom-card types and less wrapper nesting, and native headings already follow the theme with no `bubble-separator-*` workarounds.

---

## 5. Not worth it, or skip

| Item | Release | Why skip |
|---|---|---|
| Replacing Bubble **pop-ups** | none | No native pop-up or overlay card shipped in 2026; I found none in any release note. Keep Bubble for the 18 pop-ups and slim down their contents instead (§4). |
| Native **sections footer** for navigation | [2026.3](https://www.home-assistant.io/blog/2026/03/04/release-20263/) | navbar-card already covers this, with routes, badges, a "more" popup and a desktop rail. |
| Replacing `simple-swipe-card` | none | No native swipe or carousel container in the 2026 notes (**unverified absence**). |
| Replacing the docker-container lists, `uptime-card`, `apexcharts-card`, Dreame map, Bambu cards, `homehub-media-card`, `agent-sessions-card`, `scheduler-card`, `universal-remote-card` | none | No native equivalent. These are the legitimate custom-card core. |
| Built-in **Home / Security / Maintenance / Map** dashboards and strategies, including custom section strategies (2026.11 dev blog) | [2026.1](https://www.home-assistant.io/blog/2026/01/07/release-20261/), [2026.2](https://www.home-assistant.io/blog/2026/02/04/release-20262/), [2026.5](https://www.home-assistant.io/blog/2026/05/06/release-20265/), [2026.9](https://www.home-assistant.io/blog/2026/09/02/release-20269/), [2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/) | Auto-generated and generic, and your dashboards are hand-designed. The Map dashboard already uses the map strategy. |
| Cover dialog redesign, cover favourites | [2026.12](https://www.home-assistant.io/blog/2026/12/02/release-202612/), [2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/) | No `cover.*` entities in any dashboard. |
| Timer tile features, timer presets, timer list card | [2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/), [2026.12](https://www.home-assistant.io/blog/2026/12/02/release-202612/) | No `timer.*` helpers. The boiler's 15/30/45/60-minute buttons are Switcher `switch` entities, which these features don't drive. |
| Light colour strip and favourites | [2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/), [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/) | Only 2 lights (router LED, printer chamber light). |
| Gauge card redesign and segments editor | [2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/), [2026.12](https://www.home-assistant.io/blog/2026/12/02/release-202612/) | No gauge cards used. The tile bar-gauge in Win 2 is the useful part. |
| Section `theme:` override | [docs](https://www.home-assistant.io/dashboards/sections/) | One theme everywhere is a product principle (PRODUCT.md). |
| `ha-font-*` typography tokens | [2026.11 dev blog](https://contributors.home-assistant.io/blog/2026/10/28/frontend-component-updates-2026.11/) | The theme deliberately keeps HA's typography and loads no fonts. |
| Replacing mini-graphs that use `y_axis: secondary`, `color_thresholds` or attribute series | [2026.6](https://www.home-assistant.io/blog/2026/06/03/release-20266/), [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/) | The native sensor and history cards don't cover these. Swap only the single-entity sparklines. |
| Replacing image-icon Bubble separators | [2026.2](https://www.home-assistant.io/blog/2026/02/04/release-20262/) | The heading card has no picture or icon-image option. |
| Dashboard template caching | [2026.8](https://www.home-assistant.io/blog/2026/08/05/release-20268/) | Automatic. Nothing to do. |
| "Dashboard cards can ship as a ZIP" | [2026.12 dev blog](https://contributors.home-assistant.io/blog/2026/11/24/dashboard-cards-zip-files/) | For card authors. Not relevant to this theme repo, which is a HACS theme with no card. |

### Smaller install: loaded resources no dashboard references

Not a 2026 feature, but it fits the "smaller" goal. `resources.json` loads these modules on every dashboard. None of the four dashboards (main, General, PhotoFrame, Map) contains a `custom:` type from them. Remove each one after a quick check, for example of a desktop or other dashboard that wasn't in the snapshot.

- `vacuum-card`
- `lovelace-more-info-card`
- `config-template-card`
- `local-conditional-card`
- `todo-swipe-card`
- `calendar-card-pro`
- `custom-thermostat-card`
- `petkit-device-cards`
- `unifi-network-map`
- `lovelace-paper-buttons-row`
- the five `ookla_speedtest/*.js` card files (the `ookla-speedtest-dashboard` card that the 12 Nov backup used is gone from the live dashboard)

Two need a check first: `home-assistant-todo-card` and `ha-shopping-list-improved`. One of them probably provides the 2 `custom:todo-list-card` cards in `#todo_lists`, but which one is **unverified**.

After Wins 1–5, Mushroom, `auto-entities` and `vertical-stack-in-card` can go too. `stack-in-card` can go if the section backgrounds and pop-up grouping replace it.

### Breaking changes to watch in these dashboards

- **[2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/) entity naming.** Unnamed cards now show "device + entity". Impact here is small: no unnamed Bubble or tile cards, and the 6 todo-lists show no name. However, button-card JS reads `attributes.friendly_name` in about 10 places, including:
  - the `'Library - '` filter;
  - the `.replace(/^Hap_/,'')` call;
  - `split(' - ')`;
  - a printer attribute filter.

  `friendly_name` is slated for deprecation. Use `hass.formatEntityName` ([contributor blog, 2026.5](https://contributors.home-assistant.io/blog/2026/05/11/format-entity-name-helper/)) or move the logic into template helpers with `entity_name()`.
- **[2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/) `mqtt.publish` is admin-only.** The container start, stop and restart chips in `#server_core` call `mqtt.publish` from button-card JS (3 places), so they now fail with "Unauthorized" for non-admin family users. Wrap them in a script if anyone besides the owner should use them.
- **[2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/) layout.** The section row gap is now 24px, and heading cards are auto-height. Check `ha-view-sections-row-gap` (§3a).
- **[2026.8](https://www.home-assistant.io/blog/2026/08/05/release-20268/) `state_color` became `color`** on entities and glance cards. These dashboards have none today. Use `color` in new cards.
- **[2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/) Alert *card* `color` became `alert_color`.** You don't use the alert card.
- Checked and not affected:
  - [2026.3](https://www.home-assistant.io/blog/2026/03/04/release-20263/): the light `color_temp` and mired attributes were removed. No matches.
  - [2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/): Proxmox uptime became a timestamp. No Proxmox entities.
  - [2026.8](https://www.home-assistant.io/blog/2026/08/05/release-20268/): vacuum `battery_level` was removed. You use `sensor.rambo_battery_level`.

---

## 6. Unverified, and what would settle each

- The **2026.10 "select slider"** tile feature. The 2026.12 source's `select-options` only has `dropdown | buttons`.
- Whether the Dreame `vacuum.rambo` `fan_speed` list equals `select.rambo_suction_level`, which decides if `vacuum-fan-speed` can replace it. Check `fan_speed_list` in Tools → States.
- Whether `device_class: power` is set on the `*_power_avg` sensors, which the distribution card requires.
- Whether the entity badge `color` applies to a timestamp sensor.
- Whether card-mod's `card-mod-more-info` can style the phone bottom sheet (`ha-bottom-sheet` → `wa-drawer::part(body)`).
- Whether the 2026.12 `ha-switch` exposes `part="control"`, which the theme's `ha-switch::part(control)` inset relies on.
- navbar-card:
  - whether hash navigation (`"#home"`) opens Bubble pop-ups reliably, including when one pop-up is already open;
  - the exact `open-popup` action name;
  - whether the press module sinks its route buttons;
  - safe-area behaviour on notched phones.
- Whether `visibility:` on cards nested inside Bubble pop-up `cards:` is honoured.
- The bar-gauge `severity` semantics.
- The template-condition YAML inside dashboard `visibility`. The type is confirmed in the source; the YAML shape is copied from automations.
- `ha-tile-info-primary-line-clamp`, which is named in the 2026.8 contributor blog but absent from the 2026.12 source.
- Whether button-card still reads `--paper-item-icon-color` and `--state-icon-active-color`.
- Which todo resource provides `custom:todo-list-card`.
- Which frontend release first used `ha-adaptive-dialog` for more-info.

The release notes were read through a summarising fetch. Where a row cites only [RN], the wording comes from that summary and not from a docs page or source check.
