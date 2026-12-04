# HACS / custom card audit: dashboards vs. latest releases

Checked on 2026-12-04, for Home Assistant 2026.11.3. HA 2026.12.0 came out on 2026-12-02.

This is a research report only. Nothing on the HA instance or in the dashboards was changed.

**Inputs**
- **Main mobile dashboard:** `~/ha-dashboard-backups/lovelace-20261112-125738-before-repoint-power-avg.json`
  - 889,805 bytes on disk (the "868 KB" figure). That is 632 KB as compact JSON.
  - The export's indentation adds 41 %, so every "file KB" figure below equals compact KB × 1.41.
- **Second dashboard:** `~/ha-dashboard-backups/dashboard-general-20261112-124253-before-boiler-option-b.json` (457 KB).
- **Builder scripts:** `~/ha-dashboard-backups/desktop-builder/*.py`.

**Sources**
- Release notes come from GitHub (`gh api …/releases`) and HA release posts. URLs are under each section and in [Sources](#sources).
- **UNVERIFIED** marks claims I could not confirm from a primary source or did not test on a live instance.
- Installed versions on the HA instance are unknown (no API access). Where the backup implies a version, it is stated as an inference.

---

## 1. Summary — top wins

**Context**
- The main dashboard is **one sections view ("Home") of 561 KB**: 4 sections, 15 badges and **21 Bubble pop-ups**, plus a small "3D Printer" view. Almost all detail already lives in pop-ups, which is the right shape for a phone.
- The weight is **button-card used as an HTML renderer**:
  - 331 cards, 588 KB compact including nested cards.
  - 463 KB of that is `custom_fields` JavaScript.
  - 119 KB is inline `style="…"` strings: 1,224 of them, 440 distinct.
  - 763 hard-coded hex colours.
  - 15 near-duplicate helper libraries (`kit_1…kit_15`) define the same 61 helpers 191 times.

| # | Recommendation | Main-dashboard saving | Risk |
|---|---|---|---|
| 1 | **Make sure Bubble Card is at v3.4.3 or later.** Older Bubble versions make pop-ups untappable on HA 2026.11 (opened behind their own backdrop). The working backup implies it already is, but confirm, and pin it before any edit (editing migrates cards irreversibly in 3.4.x). | 0 | Low (High if you skip it) |
| 2 | **Plan to leave card-mod for UIX** (Lint-Free-Technology/uix, a drop-in replacement). card-mod 4.2.1 is its final release: the maintainer moved to UIX, and 2026.8–2026.9 bugs are closed "not planned". The theme works today only because it avoids `*-yaml` keys. | 0 KB (theme/runtime) | Medium |
| 3 | **Collapse the 15 `kit_N` helper templates into one kit** (button-card v7 chained templates, function-valued variables). Optionally share it with `button_card_templates_url` (v7.1.0) so all dashboards use one file. | ≈ 75 KB (9 %) | Low–Med |
| 4 | **Replace inline style strings with CSS classes** in one base `look` template (`extra_styles` merges across templates since v7). Use theme colour variables instead of 763 hex values. | ≈ 110–160 KB (13–18 %) | Medium (builder rewrite) |
| 5 | **Swap the ~90 simple single-entity button-cards for native tiles with card features**: 34 switch toggles, 31 select pickers, 9 buttons, 7 climate, 6 alarm, 6 media, 4 number. The theme already styles tiles and `ha-control-*` thoroughly. | ≈ 60 KB (7 %) | Low–Med (look changes) |
| 6 | **One Bubble module for the 67 logo separators.** All 67 carry the same 390-character `styles` block that varies only by image URL. | ≈ 27 KB (3 %) | Low |
| 7 | **Add navbar-card (v1.8.0)** as a bottom bar / desktop rail for 5 destinations. Fold status into its badges and shrink the 12-tile launcher grid (37 KB compact) and some header badges. | ≈ 35–50 KB (4–6 %) | Low |
| 8 | **Move off archived or abandoned cards:**<br>• apexcharts-card (archived 2026-12-04) → `history_stats` + native `statistics-graph`<br>• stack-in-card (unmaintained since 2020) → vertical-stack-in-card ≥ 1.1.4<br>• thomasloven auto-entities → LFT fork v2.9.1<br>• decluttering-card (last release 2023) → keep the one template, or use streamline-card | ≈ 5 KB | Low |
| 9 | **Stop maintaining the second dashboard as a copy.** 81 % of its section content (210 of 259 KB) is byte-identical to cards in the main dashboard. | 446 KB file eliminated | Low |
| 10 | **Delete dead config**, with no visual change:<br>• `triggers_update`: does nothing since button-card v7 (34 cards, 10 KB)<br>• `kiosk_mode: {hide_header: false}`: a no-op<br>• `paper_buttons_row.presets`: nothing uses it<br>• `hide_backdrop` on 17 pop-ups: Bubble reads it from the first pop-up only<br>• `auto_height` on 6 infinite-loop swipes: ignored<br>• `show_header_toggle: false`: already the default<br>• homelable `fit_view` / `interactive`: already the defaults | ≈ 12 KB | Very low |

**Combined:** recommendations 3–7 and 10 overlap, but together should take the main dashboard from **~868 KB to roughly 480–560 KB (−35 to −45 %)**. Most of the gain is in button-card markup, with no functional loss. Retiring the copied dashboard removes another ~446 KB of config to maintain.

---

## 2. Verified inventory (main dashboard) and corrections to the brief

The counts below are from a recursive walk of every object with a `type`.

| Card | Main | Second | Where (main) |
|---|---:|---:|---|
| custom:button-card | 331 | 158 | everywhere; 116 `custom_fields` embed other cards |
| custom:bubble-card | 92 | 44 | 67 separator, 21 pop-up, 2 button(name), 2 button(slider) |
| custom:mini-graph-card | 37 | 13 | 33 embedded inside button-card `custom_fields` |
| custom:mushroom-template-badge | 15 | 7 | view header badges |
| custom:stack-in-card | 9 | 9 | pop-ups |
| custom:simple-swipe-card | 8 | 5 | #server_core (one swipe holds ~59 cards), #network_security |
| custom:decluttering-card | 4 | 4 | CCTV section (1 template, `ptz_camera_card`) |
| custom:uptime-card | 3 | – | #server_core, #network_security |
| custom:mod-card (card-mod) | 3 | 3 | wraps dreame map + 2× homehub-media |
| custom:webrtc-camera | 2 | 2 | #mango + inside the decluttering template |
| custom:auto-entities | 2 | – | Home (updates list), #network_security |
| custom:todo-list-card | 2 | 2 | #todo_lists |
| custom:homehub-media-card (own) | 2 | 2 | #media |
| custom:vertical-stack-in-card | 1 | – | wrapper inside auto-entities |
| custom:mushroom-chips-card | 1 | – | #server_core (URL link chips) |
| custom:homelable-canvas-card | 1 | – | #network_security |
| custom:ookla-speedtest-dashboard | 1 | – | #network_security |
| custom:apexcharts-card | 1 | 1 | #controls (boiler minutes/day) |
| custom:scheduler-card | 1 | 1 | #controls |
| custom:dreame-vacuum-map-card | 1 | 1 | #rambo |
| custom:restriction-card | 1 | 1 | #todo_lists |
| custom:universal-remote-card | 1 | 1 | #media |
| custom:agent-sessions-card (own) | 1 | 1 | #claude_usage_info |
| **custom:ha-bambulab-print_control-card** | 1 | – | 3D Printer view (missed in the brief) |
| **custom:ha-bambulab-print_status-card** | 1 | – | #printer (missed) |
| **custom:ha-bambulab-ams-card** | 1 | – | #ams (missed) |

**Corrections to the brief**
- apexcharts, scheduler, dreame, restriction, universal-remote and agent-sessions are **also in the main dashboard**, inside pop-ups, not only in the second one.
- **The three Bambu Lab cards were missing** from the brief.

**Also present**
- **Templates and config blocks:**
  - 45 `button_card_templates`: `kit_1…15` hold only `variables`; `look_1…30` hold only show_* and `styles`. Templates never chain. They are identical in both dashboards.
  - 1 `decluttering_templates` entry.
  - The top-level `kiosk_mode` and `paper_buttons_row` blocks.
- **card-mod:** 116 `card_mod` blocks, 25.8 KB compact. By card type:

  | Card type | card_mod bytes |
  |---|---:|
  | mini-graph | 5.4 KB |
  | mod-card | 4.7 KB |
  | simple-swipe | 3.9 KB |
  | mushroom badge | 2.9 KB |
  | native todo-list | 2.8 KB |
  | button-card | 2.0 KB |

- **Bubble:** no `modules:` anywhere. `styles` on 35 Bubble cards, 13.8 KB.
- **Native cards:** 51 `grid`, 33 `vertical-stack`, 14 `conditional`, 6 `todo-list`, 6 `picture-entity`, 2 `tile`, 1 `statistics-graph`.

**Legacy pop-ups:** the theme README's "15 legacy Bubble pop-ups need Migrate to standalone" is **stale**. All 21 pop-ups in the main dashboard and all 16 in the second are already standalone (`card_type: pop-up` with nested `cards:`); none is the first card of a vertical-stack.

**Out of scope but noted:** an older desktop dashboard backup (`dashboard-desktop-2026-10-18-built.json`) has 133 Mushroom template badges, 132 button-cards and 28 apexcharts-cards. The apexcharts archival hits that dashboard hardest.

**Note on the HA host:** while researching, one helper agent tried to SSH to 192.168.0.185 to read the resource list. The connection was refused, so nothing was read or changed.

---

## 3. Per-card sections

### 3.1 button-card — custom-cards/button-card

**Release**
- **Latest:** v7.1.1 (2026-11-30). Theme baseline: none stated.
- **Releases:** [v5.0.0](https://github.com/custom-cards/button-card/releases/tag/v5.0.0), [v6.0.0](https://github.com/custom-cards/button-card/releases/tag/v6.0.0), [v7.0.0](https://github.com/custom-cards/button-card/releases/tag/v7.0.0), [v7.1.0](https://github.com/custom-cards/button-card/releases/tag/v7.1.0), [v7.1.1](https://github.com/custom-cards/button-card/releases/tag/v7.1.1)

**What's new that matters**

v4.2 (2025-08):
- `section_mode: true` for sections views.
- Actions can be templates.

v5.0 (2025-10-05):
- Official `action: javascript`.
- `update_timer`.
- Ripple moved to `ha-ripple`, so `--mdc-ripple-*` became `--button-card-ripple-*`.
- Actions must follow the documented schema, so JS run by any other trick may fire on load.

v6.0 (2025-10-24):
- `multi-actions` and the `toast` action.
- `protect` (PIN/password) and `spinner`.
- Templatable `hidden`.

v7.0 (2025-11-10):
- **Entities read in templates are discovered automatically, so `triggers_update` is deprecated and ignored.**
- Variables are evaluated lazily; use `force_eval` for side effects.
- `extra_styles` now merges across templates.
- New `helpers.runAction` and `custom_fields.*.force_recreate`.
- `spin` renamed to `rotate`.

v7.1.0 (2026-11-29):
- **`button_card_templates_url`** loads templates from a URL, shared across UI-mode dashboards.
- A whole `custom_field`, or its style, can be one JS template.
- Name, device and area helpers.
- **JS templates evaluate 3–4× faster.**
- Fix for nested cards in `custom_fields` that sometimes never rendered.

v7.1.1 (2026-11-30): build fix.

**How the dashboards use it today**
- **Templates:** 308 of 331 cards use templates, but only as "kit + look" pairs. The kits are 15 copies of a helper library:
  - 45.6 KB compact in total.
  - `num` is defined 15 times in 4 variants, `pill` 13 times in 10 variants, `head` 12 times in 10 variants.
- **Destructuring:** every card starts by destructuring its kit (`const {num,st,…}=variables.k_2;`). That is 295 lines, 23 KB.
- **Inline styles and colours:**
  - Card bodies are HTML strings with 1,224 inline `style=` attributes (119 KB).
  - Colours are hard-coded: `#22c55e` ×154, `#f59e0b` ×117, `#ef4444` ×105 and so on, 763 in all, plus 46 in kits. **The theme cannot recolour these.**
- **Per-card styles:**
  - 83 cards still carry their own `styles` (38.8 KB, 52 distinct) on top of a look.
  - 36 carry `extra_styles: ":host{height:100%;display:block}"`, the pre-`section_mode` workaround.
  - 16 also carry `card_mod` on `ha-card`, which `styles.card` already covers.
- **Fragile patterns, each with a supported replacement:**
  - **Inline `onclick=` HTML that calls `document.querySelector('home-assistant').hass.callService(…)`**, with `ontouchstart/ontouchend` stopPropagation hacks (kit_9, kit_12, kit_15). Replace with real controls: nested button-cards using `perform-action`, or native tile features (select / toggle / numeric). Inline handlers run in page scope, so they cannot use `helpers.runAction`.
  - **`history.pushState` plus a `location-changed` event** for navigation. Replace with `action: navigate`.
  - **5 × `action: javascript` that walks up the DOM to call `simple-swipe-card.goToSlide(n)`.** Replace with simple-swipe-card's `state_entity` sync (v2.0+): an `input_select` / `input_number` plus `perform-action input_select.select_option`.
  - **`this._hass.connection.subscribeMessage` and a `window.__wl` cache** for forecasts and to-dos. This works, but it is a private API. v7 auto-tracking won't see it; the card already calls `requestUpdate` itself, so keep it as is.
  - **3 × `action: call-service`** (todo "add" buttons). This is the legacy name; rename to `perform-action` with `perform_action:`.
- **`triggers_update`** on 34 cards (6.9 KB compact): dead since v7.

**Recommendations**

1. **One helper kit.** Create a single `kit` template whose variable returns the union of the helpers (≈ 12.6 KB, de-duplicated).
   - Cards use `template: [kit, look_x]`.
   - To get rid of the 295 destructuring lines, a `force_eval` variable can publish the helpers once on `window.__nm` (the documented pattern), and card code calls `H.pill(…)`.
   - **Do this in the builder scripts** (`desk_lib.py` already has a `KIT_D` that is the desktop superset), then regenerate.
   - Saved: ≈ 50 KB compact / **≈ 75 KB file**.
2. **CSS classes instead of inline styles.**
   - Define ~40 utility classes (`.row`, `.pill`, `.pill.ok`, `.muted`, `.big`, `.ring`…) once in a base `look` template's `extra_styles`.
   - Have the helpers emit `class="pill ok"` instead of the style strings.
   - Colours become `var(--success-color)`, `var(--warning-color)`, `var(--error-color)`, `var(--info-color)`, which the theme already defines per mode.
   - Saved: ≈ 80–110 KB compact / **≈ 110–160 KB file**.
   - Theme benefit: the button-card panels finally follow light/dark and the colour variants.
3. **Chain the looks.** Rebuild the 30 looks as a 3–5-level chain (`base → panel → panel_compact …`) and fold the 83 per-card `styles` into them.
   - Replace the `extra_styles` `:host` hack with `section_mode: true` plus `grid_options` on cards directly in a section.
   - Saved: ≈ 35 KB compact / **≈ 50 KB file**.
4. **Delete `triggers_update`** (≈ 10 KB file).
   - Test the cards that compute values through `window.*` caches or `this._hass`; v7 can only auto-track reads of `states[…]` / `hass.states[…]`.
   - If one stops refreshing, add `update_timer`.
5. **Share templates across dashboards.**
   - Write the templates to `/config/www/bc/templates.yaml` and set `button_card_templates_url: [/local/bc/templates.yaml]` in each dashboard.
   - This removes 60 KB of `button_card_templates` from every dashboard (main, general, desktop) and gives one source of truth.
   - Caveat: `/local` files are served without authentication. They hold no secrets today, but keep it that way.
   - **UNVERIFIED** in practice: the option is new in 7.1.0 (2026-11-29).
6. **Replace simple cards with native tiles** where the card is just one entity plus one control (see §5).
   - Candidates among the 160 small single-entity cards: 34 switch toggles, 31 select pickers, 9 buttons, 7 climate, 6 alarm, 6 media, 4 number, 4 time.
   - Keep button-card for the dense multi-entity "panels": 42 cards with ≥ 4 entities, the server/rambo/power panels, and 65 wrappers that embed cards.

**Risk:** Medium overall, because this is a builder rewrite.
- Do it pop-up by pop-up.
- Build the kit change first, since it does not change rendering.
- Diff screenshots with the existing `dshot.py`.

### 3.2 Bubble Card — Clooos/Bubble-Card

**Release**
- **Latest:** v3.4.3 (2026-10-31). Theme baseline: 3.3.0 (2026-08-28).
- **Releases:** [v3.4.0](https://github.com/Clooos/Bubble-Card/releases/tag/v3.4.0), [v3.4.1](https://github.com/Clooos/Bubble-Card/releases/tag/v3.4.1), [v3.4.2](https://github.com/Clooos/Bubble-Card/releases/tag/v3.4.2), [v3.4.3](https://github.com/Clooos/Bubble-Card/releases/tag/v3.4.3)

**What changed since 3.3.0**
- **v3.4.3: HA 2026.11 compatibility.**
  - Before it, pop-ups open behind their own backdrop and no tap gets through.
  - Also fixes pop-up card editing and Cut/Paste.
  - Charts and fullscreen cards no longer drag the pop-up closed.
  - **Inference:** a dashboard that works on 2026.11.3 is already on 3.4.3; confirm in Marketplace/HACS.
- **v3.4.0, major release:**
  - **Jinja templates** in `name`, `icon`, sub-button name/icon, `state_content`, `styles`, module code and `condition: template`.
  - **`state_content`** replaces `show_state`, `show_attribute`, `attribute`, `show_last_changed` and `show_last_updated` (old keys still work and are rewritten when the editor opens).
  - New `popup_style: bubble | classic | home-assistant`.
  - Native swipe-to-close.
  - Large render-performance work: cards redraw only when an entity they read changes.
  - **Editing a card migrates it, and migrated cards break on older Bubble.**
- **v3.4.1:** `slide_to_close: true | header | false`. Sub-buttons switch to dark text on light state colours.
- **v3.4.2:**
  - Alarm keypad in dropdowns.
  - `popup_mode: adaptive-dialog`.
  - Migration for legacy pop-ups inside grid cards.
  - A fix for a slider sub-button memory leak.
- **Removed:**
  - `slide_to_close_distance`.
  - CSS variables `--bubble-sub-button-outline` and `--bubble-sub-slider-outline` (the theme doesn't use them).
- **Modules** (since 3.1):
  - Stored via the **Bubble Card Tools** integration (v1.1.1, 2026-08-06).
  - Per-card `modules: [id]`, global `is_global: true`, opt-out with `!id`, `supported: [separator]`.
  - **Parameterised modules** with an `editor:` schema; code reads values as `${this.config.<module_id>?.<field>}`.
  - Modules that have an editor cannot be global.
- **Card types at 3.4.3:** button, calendar, climate, cover, empty-column, horizontal-buttons-stack, media-player, pop-up, select, separator, sub-buttons (footer mode). No new types since 3.3.0.
- **Separators:** support `sub_button` and `card_layout`/`rows`, but **still have no image or picture option**, so the `background-image` style remains the way to show a logo.

**How they use it today**
- **Pop-ups:** 21, all standalone, which is good.
- **`hide_backdrop`:** `true` on 16, `false` on 2 (`#claude_usage_info`, `#claude_pace`).
  - The README says to set it **on the first pop-up of the dashboard** and it applies to all.
  - So 17 of the entries are redundant, and the two `false` values are at best no-ops and at worst confusing.
- **`bg_opacity: "50"` on 14 pop-ups, `bg_blur: 10` on 1:** the theme forces `.bubble-pop-up-background { background-color: var(--soft-surface) !important }`, so under Neumorphism these are probably dead. **UNVERIFIED visually.**
- **Separators:**
  - 67, each with a 390-character copy of the same `.bubble-icon { background-image:url(…) … }` style (26 KB compact).
  - Only the URL differs: 27 distinct images, some used 2–4 times.
- **Sub-buttons:** 43 cards use the new `{main, bottom}` sub-button object, which is current.
  - Remaining legacy keys: `show_state` on sub-buttons, plus `show_last_changed` / `show_attribute` / `attribute` on one card each.
  - The builders still write `show_*`; the editor will rewrite them to `state_content`.
- **`#weather_more_info`:** its header uses a 1.5 KB `${(()=>{…})()}` JS style to pick a weather image.
- **Pop-up layout options:** `card_layout` on pop-ups (`large-2-rows`, `normal`, `large`) and `rows: 1.105` are valid at 3.4.3.

**Recommendations**
1. **Pin and confirm ≥ 3.4.3** (Low risk). Back up before opening any pop-up in the editor (migration is one-way).
2. **Logo-separator module.**
   - A module `sep_logo` with `supported: [separator]` and an `editor:` text/media field `url`.
   - Its code: `.bubble-icon{background:url('${this.config.sep_logo?.url}') center/contain no-repeat !important;width:28px!important;height:28px!important;color:transparent!important;filter:drop-shadow(0 2px 6px rgba(0,0,0,.45))!important}`.
   - Each separator becomes `modules: [sep_logo]` plus `sep_logo: {url: …}`.
   - Saved: ≈ 19 KB compact / **≈ 27 KB file**. Risk: Low.
   - Needs Bubble Card Tools or the template-sensor storage. **UNVERIFIED** (designed from the documented API, not run).
   - Alternatively, move the drop-shadow and size into the theme (`card-mod-card`) and keep only `background-image` per card. That saves about two thirds of the bytes without a module.
3. **Backdrop and opacity cleanup.**
   - Keep `hide_backdrop: true` on the **first** pop-up only. Delete the other 17 entries and the two `false` values.
   - Drop `bg_opacity` / `bg_blur` if a test shows the theme overrides them.
   - Saved: ~1 KB. Risk: Very low.
4. **Weather header as Jinja.** Replace the JS template in its `styles` with a Jinja `{% set %}` block (v3.4.0), which is easier to read and server-rendered. Rule: keep `${}` outside `{% if %}`. Risk: Low.
5. **Try `popup_style: home-assistant`** on one pop-up.
   - It mirrors the native more-info sheet (full height on mobile) and takes its radius from `--ha-dialog-border-radius`. The theme already sets that to 28 px, the same as `bubble-pop-up-border-radius`.
   - Combined with `popup_mode: adaptive-dialog` and `with_bottom_offset: true`, it plays well with a bottom navbar (§3.22).
   - Risk: Low–Medium (visual change).
6. **`performance_mode: performance`** on the heaviest pop-ups: `#server_core` (125 KB, 52 button-cards, the 59-card swipe) and `#rambo` (73 KB). Leave `background_update` off, as the README advises.

### 3.3 card-mod — thomasloven/lovelace-card-mod (and its successor UIX)

**Release**
- **Latest stable:** v4.2.1 (2026-02-08), the theme's baseline.
- **Pre-release:** v4.2.1-202604 (2026-03-30), a 2026.4-beta dialog fix whose notes say "final 2026.4.0 works with 4.2.1".
- No code commits since 2026-02-08.

**Status: abandoned for new HA versions**
- [#606](https://github.com/thomasloven/lovelace-card-mod/issues/606): `-yaml` theme keys break from HA 2026.8 on. The maintainer: "I won't be releasing a fix as I have moved on to UIX."
- [#617](https://github.com/thomasloven/lovelace-card-mod/issues/617): on HA 2026.9, **all** card-mod styling silently dies if a theme defines any `card-mod-*-yaml` key. Closed as not planned.
- Other 2026.9 issues (#613–#616) were also closed as not planned.
- The UIX FAQ says `card-mod-more-info(-yaml)` and adaptive `card-mod-dialog(-yaml)` have been broken since 2026.3.

**Successor: UIX — [Lint-Free-Technology/uix](https://github.com/Lint-Free-Technology/uix)**
- A "drop in replacement for card-mod ≤ 4.2.1": existing `card_mod:` and `card-mod-*` theme keys work unchanged.
- Installs as an integration that registers its own resource, so the `extra_module_url` dance goes away.
- **Version ceiling:** v9.0.0 (2026-11-04) needs HA ≥ 2026.11. **v9.2.0 (2026-12-02) needs HA 2026.12**, so on 2026.11.3 use **v9.1.0**.

**How they use it today**
- The theme uses only plain (non-`-yaml`) keys: `card-mod-card/-row/-root/-view/-badge/-assist-chip/-dialog/-more-info`. That is why it still works on 2026.11.
- The dashboards hold 116 `card_mod` blocks (§2).

**Recommendations**
1. **Test `card-mod-dialog` / `card-mod-more-info` on 2026.11.3.** Per the UIX FAQ they may not be applying. **UNVERIFIED** for these plain keys.
2. **Move to UIX v9.1.0** once the theme is checked against it (Medium risk; take a full HA backup):
   - Remove the HACS card-mod resource and the `extra_module_url` entry.
   - Install UIX.
   - Keep the theme keys as they are.
3. **Cut per-card card_mod regardless** (see the per-card sections). It lowers the stake in either engine. Saved: ≈ 15 KB compact / **≈ 22 KB file**.

### 3.4 Mushroom — piitaya/lovelace-mushroom

**Release**
- **Latest:** v5.4.0 (2026-12-04). Theme baseline: 5.2.3.
- Minimum HA is 2025.10.
- **Releases:** [v5.3.0](https://github.com/piitaya/lovelace-mushroom/releases/tag/v5.3.0) (2026-11-12, fixes plus climate humidity), [v5.4.0](https://github.com/piitaya/lovelace-mushroom/releases/tag/v5.4.0) (icon/colour options on fan, cover, media, humidifier and vacuum cards).

**What changed**
- No breaking changes.
- **The 109 `--mush-*` variables are identical between 5.2.3 and 5.4.0.** All 19 the theme sets are unchanged.
- The chips card is not deprecated.

**How they use it today:** only 15 template badges and one chips card. The ~55 Mushroom cards the theme README counted are gone.

**The 15 badges**
- They use Jinja `content`, `color` and `picture`.
- 9 also carry a `card_mod` whose Jinja **repeats the same condition** to add an "active" ring. That makes two template subscriptions per badge.
- The A/C badge computes a list of active climates. Similar logic lives in button-card JS elsewhere.

**Native overlap**
- HA has **no native template badge** as of 2026.12. Native badges are entity, alert (2026.11), shortcut (2026.5) and the energy badges.
- The 2026.11 **alert badge** (coloured, pulsing background when an entity is in an alert state) covers the "warning ring" pattern for binary entities, e.g. `binary_sensor.ilskiller` and the boiler, **without card_mod**.

**The chips card** is 7 URL links with service logos. The native **shortcut card/badge** (2026.5) does URL / navigate / perform-action with icon and colour, but **no picture**.

**Recommendations**
1. **Keep Mushroom for the badges**, but drop the duplicated Jinja in `card_mod`.
   - Put the active state in the badge's own `color` template, and let the theme style the active colour.
   - Or make one template sensor (UI template helper) per composite badge and use native entity badges with `color: state` and `state_content`.
   - Saved: ~3 KB. Risk: Low.
2. **Alert badges for binary sentinels.** Use native `alert` badges for entities that should only shout when something is wrong.
3. **Fewer header badges.** Move "is something on?" badges (cameras, A/C, front door, rambo) into **navbar-card route badges** (§3.22). Fewer header badges means a sparser home screen.
4. **Chips card → shortcut card**, if icons instead of logos are acceptable. Otherwise keep it; it is one card.

### 3.5 mini-graph-card — kalkih/mini-graph-card

**Release**
- **Latest stable:** [v0.13.0](https://github.com/kalkih/mini-graph-card/releases/tag/v0.13.0) (2025-05-29).
- **Pre-release:** v0.14.0-dev.4 (2026-11-26). Actively maintained on the dev branch.
- v0.13 dropped the `paper-item-icon-color` theme variable.
- v0.14-dev adds per-entity `line_width`/`animate`, `line_style`, `group_by` (15 min … week) and options validation. PR #1434 moves bounds under `y_axis:` with automatic conversion; you are not affected.

**How they use it today**
- 37 sparklines (110 px, legend, name and points off), 33 of them inside button-card panels.
- 36 carry card_mod to remove the ha-card background and the `.graph` padding: 6 distinct variants, 5.4 KB.

**Native overlap**
- **Single-entity graphs (15):** the tile `trend-graph` feature (2025.9) is a bare sparkline. But it lives inside a tile (icon and name), so it only fits where the surrounding panel becomes a tile.
- **Multi-entity graphs (22):** `history-graph` and `statistics-graph` can't hide axes or legends tightly enough or set line width. **Not covered.**

**Recommendations**
1. **Keep mini-graph-card.**
2. **Strip the card background centrally.** Replace the 36 card_mods with one rule:
   - Either in the theme's `card-mod-card`, keyed on mini-graph's host class (**UNVERIFIED** selector, e.g. `ha-card.flex` inside `mini-graph-card`; check in devtools first),
   - or as `extra_styles` / a nested-card style in the panel look that embeds the graph.
   - Saved: ≈ 7 KB file.
3. **Tiles for standalone single graphs.** Convert the standalone single-entity graphs to tile + `trend-graph` only when the parent card becomes a tile anyway.

### 3.6 simple-swipe-card — nutteloost/simple-swipe-card

**Release**
- **Latest:** [v3.1.0](https://github.com/nutteloost/simple-swipe-card/releases/tag/v3.1.0) (2026-06-14).
- [v3.0.0](https://github.com/nutteloost/simple-swipe-card/releases/tag/v3.0.0) (2026-06-04): `scroll_strategy: css`, `carousel_alignment`, UIX support, per-slide dot colours, fixes for HA 2026.5/2026.6.
- Earlier: `state_entity` sync (v2.0), `card_min_width` (v2.2), `loop_mode` replacing `enable_loopback` (v2.3), 20 more pagination variables (v2.4), `auto_height` (v2.6), `swipe_effect` (v2.8), per-slide `pagination_icon` (v3.1).

**How they use it today**
- All 8 use **`loop_mode: infinite`**. The README warns that infinite mode **duplicates the cards** and is resource-heavy, and the server swipe holds ~59 cards.
- 6 set `auto_height: true`, which **is ignored with `infinite`**.
- 8 card_mods (3.9 KB) set `--simple-swipe-card-pagination-*` variables. The README documents setting these **in a theme**.
- 5 server tiles use a DOM-walking `javascript` action to call `goToSlide`.

**Recommendations**
1. **`loop_mode: loopback` or `none`** on the server and network swipes (Low risk, real phone performance win). Then `auto_height` starts working.
2. **Pagination variables into the theme** (`simple-swipe-card-pagination-dot-active-color: var(--primary-color)` etc.) and delete the 8 card_mods. Saved: ≈ 5 KB file.
3. **Slide jumps via `state_entity`.** Replace the `goToSlide` DOM walk with `state_entity: input_select.server_page` and a `perform-action` on the tiles. Risk: Low.

### 3.7 stack-in-card / vertical-stack-in-card

**custom-cards/stack-in-card**
- Last release 0.2.0 (2020-11-09); last push 2024-04. **Unmaintained**, with 53 open issues including card_mod background flicker.
- Used 9 times, all `mode: vertical`, with card_mod for radius and padding.

**ofekashery/vertical-stack-in-card**
- [v1.1.4](https://github.com/ofekashery/vertical-stack-in-card/releases/tag/v1.1.4) (2026-10-01), active.
- v1.1.0 adds grid sizing and fixes the editor.
- **Avoid v1.1.3**: it can freeze the UI when a child lacks `getCardSize()`.
- Used once, as the auto-entities wrapper.

**Native:** `vertical-stack` and `grid` still have no gap, border or background options. Section backgrounds (2026.4) plus auto-height come closest.

**Recommendation:** move the 9 stack-in-cards to **vertical-stack-in-card ≥ 1.1.4** (same `cards:` shape; the card_mod radius and padding carry over) and uninstall stack-in-card. Risk: Low.

### 3.8 decluttering-card — custom-cards/decluttering-card

**Release:** [v1.0.0](https://github.com/custom-cards/decluttering-card/releases/tag/v1.0.0) (2023-04-02) is the last release. **Unmaintained**, and there is no sections sizing (#80, #87).

**Usage:** 1 template (`ptz_camera_card`, a webrtc-camera with eufy PTZ) used 4 times, 650 B.

**Alternatives**
- [streamline-card](https://github.com/brunosabot/streamline-card) v0.2.2 (2026-05-24): shared `streamline_templates.yaml` across dashboards, `default:` variables, JS keys, and it forwards grid options.
- tempus2016/decluttering-card-plus: a drop-in fork, claims **UNVERIFIED**.

**Recommendation**
- The gain is tiny. Either keep it, or inline the 4 camera cards: they differ only in URL, title and entity, ≈ +1 KB.
- Use streamline-card only if you also want shared templates for other card types.
- Risk: Low.

### 3.9 auto-entities — thomasloven/lovelace-auto-entities → Lint-Free-Technology fork

**Original**
- [v1.16.1](https://github.com/thomasloven/lovelace-auto-entities/releases/tag/v1.16.1) (2025-05-28); nothing merged since.
- Known 2026 bugs: an empty render in sections with `card_param: cards` (#625), and device-plus-entity names after 2026.11 (#624).

**Fork:** [LFT v2.9.1](https://github.com/Lint-Free-Technology/lovelace-auto-entities/releases/tag/v2.9.1) (2026-12-01).
- v2.0 renders through `hui-card` and migrates filters automatically.
- Adds `rename:`.

**Usage**
- 2 cards. One lists `update.*` entities that are on, through a button-card row inside vertical-stack-in-card.
- The row template is 1.2 KB of HTML that the native **`update-actions` tile feature** plus a tile could replace.

**Recommendation**
- Switch the HACS source to the LFT fork; it registers as the same `custom:auto-entities`. **UNVERIFIED**: confirm the fork keeps the element name.
- For the updates list, use auto-entities `card: {type: grid, columns: 1}` with `options: {type: tile, features: [{type: update-actions}]}`. That drops vertical-stack-in-card from this use and ~1 KB.
- Risk: Low.

### 3.10 uptime-card — dylandoamaral/uptime-card

**Release:** v0.16.0 (2024-03-20). Dormant since 2024-10.

**Usage:** 3 cards, timeline bars only, with card_mod to strip the background.

**Native:** `history-graph` draws a binary/text entity as a timeline. 2026.12 also lets themes pin timeline state colours.

**Recommendation**
- Keep it for now; it works, and it is 2 KB.
- If it breaks, use a `history-graph` timeline.
- Risk: Low.

### 3.11 apexcharts-card — RomRider/apexcharts-card

**Status: ARCHIVED 2026-12-04.** [v2.2.4](https://github.com/RomRider/apexcharts-card/releases/tag/v2.2.4) is the archive notice: ApexCharts.js now needs a paid OEM licence. Existing releases still load, but they will get no fixes.

**Usage:** 1 card in `#controls`. A `data_generator` calls `hass.callWS(history_during_period)` to build "boiler minutes on per day" for 7 days.

**Native replacement**
1. A `history_stats` sensor (`type: time`, from today 00:00 to now, `state_class: total_increasing`).
2. A `statistics-graph` with `chart_type: bar`, `period: day`, `days_to_show: 7`, `stat_types: [change]`.
3. The values are in hours; for minutes, add a template sensor.

This is **UNVERIFIED** end to end. Saved: ≈ 2 KB. Risk: Low.

**Bigger impact:** the old desktop dashboard's 28 apexcharts-cards; plan for that separately.

### 3.12 webrtc-camera — AlexxIT/WebRTC

**Release:** [v3.6.1](https://github.com/AlexxIT/WebRTC/releases/tag/v3.6.1) (2025-08-13). Fixes since (go2rtc 1.9.12, iOS) are on master but unreleased.

**Native**
- `picture-entity` / `picture-glance` with `camera_view: live` stream via core go2rtc.
- The 2026.12 camera dialog adds zoom, PiP and keep-screen-on.
- **There is no native PTZ overlay, poster or `intersection` auto-stop.**

**Recommendation**
- Keep webrtc-camera for the 4 PTZ cameras (the decluttering template).
- The single non-PTZ camera in `#mango` could become `picture-entity` with `camera_view: live`, but the gain is small.
- Risk: Low.

### 3.13 todo-list-card — agoberg85/home-assistant-todo-card

**Release**
- **Latest:** [v1.8.0](https://github.com/agoberg85/home-assistant-todo-card/releases/tag/v1.8.0) (2026-11-17), adding tags, search and clear-completed.
- It is a HACS **custom** repository.

**Native:** the `todo-list` card has no priorities, subtasks or colour options, and the user sorts by priority. **Not covered.**

**Recommendation**
- Keep it.
- Its colour options (`card_background`, `card_color`, `text_color`, `completed_color`, `icon_background`) are set per card with rgba values. Point them at theme tokens (`var(--soft-recess)`, `var(--soft-surface)`) so they follow the variants.
- Risk: Very low.

### 3.14 restriction-card — iantrich/restriction-card

**Release**
- **Latest:** [2.1.0](https://github.com/iantrich/restriction-card/releases/tag/2.1.0) (2026-11-19), adding per-user PIN codes.
- [2.0.0](https://github.com/iantrich/restriction-card/releases/tag/2.0.0) (2026-11-16) is **breaking**:
  - Needs HA ≥ 2026.2.3.
  - Lit 3 rewrite.
  - An empty code list now rejects every PIN.

**Note:** the private to-do PIN is stored in plain text in the dashboard config. It is a speed bump, not security: the to-do entities stay reachable from the To-do panel and the API.

**Recommendation**
- Keep it, or replace it with native per-user visibility (2026.10 conditions). That is equally client-side but needs no PIN.
- Do not treat either as protection.
- Risk: Low.

### 3.15 scheduler-card — nielsfaber/scheduler-card

**Release:** [v4.0.20](https://github.com/nielsfaber/scheduler-card/releases/tag/v4.0.20) (2026-10-31). v4.0 (2025-08-29) rewrote the UI with no option renames.

**Usage:** `include` (5 entities), `title: false`, `show_header_toggle: false`. All valid, and `show_header_toggle: false` is already the default.

**Recommendation:** delete the redundant key. Nothing native replaces it. Risk: None.

### 3.16 dreame-vacuum-map-card — noambergauz/dreame-vacuum-map-card

**Release**
- **Latest:** [v1.6.2](https://github.com/noambergauz/dreame-vacuum-map-card/releases/tag/v1.6.2) (2026-10-15).
- v1.6.0 follows the HA theme; **`theme` / `custom_theme` were removed** (you don't use them).
- `map_entity` is optional (auto-detected).

**Alternative:** **Tasshack/dreame-vacuum v2.0+** (2026-09-30; latest v2.0.3) ships its own `custom:dreame-vacuum-card` (config: `entity:`), registered by the integration with no HACS install.

**Today:** the dashboard wraps the map card in card-mod `mod-card` with shadow-root selectors to hide the header and restyle the controls.

**Recommendation**
- Try Tasshack's built-in card in the `#rambo` pop-up. If it covers your map use, uninstall the HACS card and its `mod-card` (≈ 3 KB).
- Otherwise drop `map_entity` and keep the card.
- Note: Tasshack 2.0 renamed entity values (`fan_speed`/`status` are lowercase, DnD numbers became `time.*`), so check the `#rambo` button-card JS that reads them.
- Risk: Medium (vacuum UI).

### 3.17 universal-remote-card — Nerwyn/universal-remote-card

**Release**
- **Latest:** [4.12.6](https://github.com/Nerwyn/universal-remote-card/releases/tag/4.12.6) (2026-11-17).
- 4.4.0 (2025-04) removed legacy string interpolation (lowercase `value`/`unit`/`hold_secs`) and renamed the repo.
- 4.11–4.12: config-entry autofill, `urc-attributes` events.

**Usage:** `platform: Samsung TV`, `rows` with touchpad, and `styles` with `remote-touchpad::part(toucharea)` / `remote-button::part(button)`. Both parts still exist; nothing deprecated.

**Recommendation:** none, beyond pointing its colours at theme tokens (it already uses `--soft-*`). Risk: None.

### 3.18 Bambu Lab cards — greghesp/ha-bambulab(-cards)

**Release**
- The cards ship inside the integration: [ha-bambulab v2.4.1](https://github.com/greghesp/ha-bambulab/releases/tag/v2.4.1) (2026-11-17). Cards repo v0.9.0 (2026-12-04).
- **Upgrade the integration to ≥ 2.4.0:** it fixes server spam that got users blocked by Cloudflare.
- v3.0 (beta) moves caches into `/media` (breaking).
- New status-card options: `hide_controls`, `show_end_time`, `show_percentage`, `custom_power_usage`. New card types: spool, HMS errors, skip objects.

**Recommendation:** none needed. Consider `show_end_time` on the status card. Risk: None.

### 3.19 ookla-speedtest-dashboard and homelable-canvas-card

**ookla-speedtest-dashboard**
- Bundled with [soulripper13/hass-speedtest-ookla](https://github.com/soulripper13/hass-speedtest-ookla) v3.1.6 (2026-10-30).
- All mapped entities are valid.
- Keep it.

**homelable-canvas-card**
- [Pouzor/homelable-hacs](https://github.com/Pouzor/homelable-hacs) v1.5.0 (2026-11-24).
- `fit_view: true` and `interactive: pan` are the defaults; delete them.
- One canvas per view.
- `~/projects/homelable` is generator scripts, not a clone.

### 3.20 Your own cards: homehub-media-card and agent-sessions-card

**homehub-media-card**
- `~/projects/ha-homehub-media`, tag v0.3.7.
- Theme-aware through `--hh-*` and `--soft-*` variables, but the dashboard still needs `mod-card` with `homehub-media-card $` selectors to:
  - hide the power button,
  - make the background transparent,
  - change `.wrap` padding,
  - hide now-playing,
  - set a 2-column apps grid.
- **Add options to the card** and delete both `mod-card` wrappers (≈ 3 KB) and the shadow-DOM coupling:
  - `hide: [power, now_playing]`,
  - `background: transparent`,
  - `apps_columns`,
  - `--hh-pad`,
  - `part="power"` / `part="np"`.

**agent-sessions-card**
- `~/projects/ha-agent-sessions`, tag v0.2.1.
- Uses theme tokens only. No change needed.

### 3.21 kiosk-mode and paper-buttons-row

**kiosk-mode**
- [v16.0.0](https://github.com/NemesisRE/kiosk-mode/releases/tag/v16.0.0) (2026-11-11). v15 needs HA ≥ 2026.10.1.
- `kiosk_mode: {hide_header: false}` sets an option to its default, so it does nothing. Delete it.
- Uninstall the plugin if no other dashboard uses it.

**paper-buttons-row**
- v2.3.1 (2025-08-04).
- The top-level `paper_buttons_row.presets.server_btn` is defined but never used: zero paper-buttons-row rows.
- Delete it and uninstall the plugin. Check the live dashboard first; the backup is from 2026-11-12.

### 3.22 navbar-card — joseluis9595/lovelace-navbar-card (new addition)

**Release and project**
- **Latest:** [v1.8.0](https://github.com/joseluis9595/lovelace-navbar-card/releases/tag/v1.8.0) (2026-10-27). Active, about 900 stars.
- **Docs:** https://joseluis9595.github.io/lovelace-navbar-card/
- **Forum:** https://community.home-assistant.io/t/navbar-card-easily-navigate-through-dashboards/832917

**Recent releases**
- **v1.8.0:**
  - **Shared templates across all dashboards**, stored in an auto-created hidden dashboard "Navbar Card templates [don't delete]". YAML `navbar-templates` are deprecated.
  - Redesigned editor.
  - HA native colour picker.
- **v1.7.2:**
  - Works with HA's native **sections view footer**, either as the footer card or alongside one.
  - Correct auto-padding with several navbars.
  - Box-shadow fix for docked mode on 2026.10.2+.
- **v1.7.1:** `mobile.safe_area` option (default `false`) for the Android/iOS gesture bar.
- **v1.7.0:**
  - **Badge icons** (`badge.icon` / `icon_color`).
  - Fixes for HA 2026.6 (quickbar) and 2026.5 (editor).
  - Android Companion edge-to-edge fix.
  - `badge.textColor` → `badge.text_color`.
- **v1.6.x:** visual toggles for `selected` / `hidden`; re-tapping the current route scrolls to top; fixes it hiding behind the HA drawer on 2026.6+.
- **v1.5.0 (breaking):** `media_player` became `media_player.players: [...]`.
- **v1.4.0:** relative URLs (`url: home`, `../lights`); `quickbar` without a mode.
- **v1.3.0:** `desktop.mode: docked|floating`; media player on desktop.

**Features**
- **Layout:**
  - On phones, a bottom bar: `mobile.mode: docked | floating`, `show_labels`.
  - On desktop, a side rail or bar: `desktop.position: left|right|top|bottom`, `min_width` (default 768), `show_labels`.
  - `layout.auto_padding` (default on) keeps the view from scrolling under it.
- **Routes:**
  - Options: `url`, `icon`/`icon_selected`, `image`, `label`, `selected`, `selected_color`, `hidden`.
  - `tap_action` / `hold_action` / `double_tap_action` with HA actions plus `open-popup`, `toggle-menu`, `show-notifications`, `quickbar`, `navigate-back`, `open-edit-mode` and `custom-js-action`.
- **Badges:** `show`, `count`, `color`, `text_color`, `icon`, `icon_color`, all JS-templatable.
- **Pop-up menus:** a radial sub-menu of items, each with url/action/badge, static or JS-generated. Add `layout.reflect_child_state` to highlight the parent.
- **Templates:**
  - JS templates (`[[[ ]]]`) get `states`, `user`, `hass` and `navbar.isDesktop`.
  - Shared navbar templates (v1.8.0).
- **Other:** media-player mini widget (several players, swipe between them); haptics.
- **Auto-hide:** there is **no scroll-based auto-hide option** in the v1.8.0 docs. `mobile.hidden` / `desktop.hidden` (boolean or JS) hide it by condition. **Scroll auto-hide: not available (checked docs at v1.8.0).**

**Styling and theme hooks**
- `styles:` takes CSS against documented classes:
  - Bar: `.navbar-card`, `.navbar-card.mobile.floating`.
  - Routes: `.route`, `.button`, `.button.active`, `.icon`, `.label`.
  - Badges: `.badge`, `.badge.with-icon`.
  - Pop-up: `.navbar-popup`, `.popup-item`.
  - Media player: `.media-player*`.
- CSS variables:
  - Colours: `--navbar-background-color` (default `var(--card-background-color)`), `--navbar-primary-color` (default `var(--primary-color)`).
  - Sizes: `--navbar-border-radius` (default `var(--ha-card-border-radius)`), `--navbar-route-icon-size`, `--navbar-badge-size`.
  - Shadows: `--navbar-box-shadow`, `--navbar-box-shadow-mobile-floating`, `--navbar-box-shadow-desktop`.
  - Position and stacking: `--navbar-edge-inset`, `--navbar-z-index` (3), `--navbar-popup-z-index` (901).
- **These variables are declared on the card's `:host`** (`src/styles/index.ts`), so a value set in the theme YAML **cannot** override them; the host declaration wins.
  - Colours and radius fall back to `card-background-color`, `primary-color` and `ha-card-border-radius`, all of which the theme already sets. **It looks Neumorphic without changes, apart from the shadows.**
  - Put the neumorphic shadows in the **shared template's `styles:`**, so they are written once for every dashboard:

    ```yaml
    styles: |
      .navbar { --navbar-box-shadow: var(--soft-shadow-raised);
                --navbar-box-shadow-mobile-floating: var(--soft-shadow-raised);
                --navbar-box-shadow-desktop: var(--soft-shadow-raised); }
      .button.active { box-shadow: var(--soft-shadow-inset); }
    ```

**How it would replace the current navigation**
- **View tabs:** there are only two views. "3D Printer" is visible to one user only, and the header is shown.
  - The navbar makes the tabs redundant.
  - Hide them with the theme rule the navbar docs give for 2025.10+: `.toolbar > ha-tab-group {opacity:0; pointer-events:none}`.
  - Use the plain `card-mod-root` key, **not** `card-mod-root-yaml`, which is broken on card-mod 4.2.1 since 2026.8.
- **Launcher grid:** the "home" section has a **12-tile button-card grid** (37 KB compact, ≈ 52 KB file). Each tile shows a live status and opens a pop-up hash (`#server_core`, `#network_security`, `#rambo`, `#controls`, `#web_portal`, `#photo_frame`, `#todo_lists`, `#air_conditioners`, `#mango`, `#power_and_electricity`, `/lovelace/3d_printer_dashboard`, `#media`). This is the real navigation today.
  - The 5 most-used destinations move to the bar, and their "needs attention" status becomes route badges.
  - The grid shrinks to the few tiles whose numbers you actually glance at, or becomes navbar pop-up menu items.
  - Saved: ≈ 35–50 KB file. Fewer header badges and tiles make the home screen sparser.
- **Bubble horizontal-buttons-stack:** **none exist** in the current dashboards (0 of 92 Bubble cards), so nothing to replace.
- **simple-swipe-card:** used for content paging *inside* pop-ups (server pages, network pages), not for navigation. **Keep it**; the navbar does not replace it.
- **Mushroom template badges that navigate** (`#air_conditioners`, `#server_core`, `#rambo`, `#front_door`): these can become route badges and be removed from the header.

**Concrete config for this dashboard**
- The brief's "Climate / Security / Media / Servers" are **pop-ups on the Home view**, not views. Routes therefore navigate to hashes, and Bubble opens the pop-up.
- `url` is only used to mark a route as selected. Hash routes use `tap_action` and leave the bar on Home, which is the desired behaviour (the pop-up covers the screen).
- Save it as a **shared template** (`main_nav`) and place `type: custom:navbar-card` with `template: main_nav` on both views, either as the view `footer:` card or anywhere in the first section.

```yaml
type: custom:navbar-card
template: main_nav            # shared template (v1.8.0); body below is the template content
desktop:
  position: left              # side rail on desktop / tablet landscape
  show_labels: true
  min_width: 768
mobile:
  mode: docked                # or floating for a pill look
  show_labels: routes_only
  safe_area: true             # Companion app gesture bar
layout:
  auto_padding: {enabled: true, mobile_px: 80, desktop_px: 100}
  reflect_child_state: true
haptic: true
routes:
  - label: Home
    icon: mdi:home-outline
    icon_selected: mdi:home
    url: /lovelace/default_view
  - label: Climate
    icon: mdi:air-conditioner
    tap_action: {action: navigate, navigation_path: "#air_conditioners"}
    hold_action: {action: navigate, navigation_path: "#controls"}   # boiler / scheduler
    badge:
      show: "[[[ return ['climate.slvn','climate.khdr_shynh','climate.khdr_bvdh'].some(e => !['off','unavailable','unknown'].includes(states[e]?.state)); ]]]"
      color: var(--primary-color)
      count: "[[[ return ['climate.slvn','climate.khdr_shynh','climate.khdr_bvdh'].filter(e => !['off','unavailable','unknown'].includes(states[e]?.state)).length; ]]]"
  - label: Security
    icon: mdi:shield-home-outline
    tap_action: {action: open-popup}
    badge:
      show: "[[[ return states['lock.lock_ultra_64']?.state !== 'locked'; ]]]"
      icon: mdi:lock-open-variant
      color: var(--error-color)
      icon_color: white
    popup:
      - {label: Front door, icon: mdi:door, tap_action: {action: navigate, navigation_path: "#front_door"}}
      - {label: Network, icon: mdi:shield-lock-outline, tap_action: {action: navigate, navigation_path: "#network_security"}}
      - {label: Cameras, icon: mdi:cctv, tap_action: {action: toggle}, hidden: false}   # see note
  - label: Media
    icon: mdi:television-play
    tap_action: {action: open-popup}
    popup:
      - {label: TV & media, icon: mdi:remote-tv, tap_action: {action: navigate, navigation_path: "#media"}}
      - {label: Photo frame, icon: mdi:image-frame, tap_action: {action: navigate, navigation_path: "#photo_frame"}}
      - {label: Rambo, icon: mdi:robot-vacuum, tap_action: {action: navigate, navigation_path: "#rambo"}}
      - label: 3D printer
        icon: mdi:printer-3d
        url: /lovelace/3d_printer_dashboard
        hidden: "[[[ return user.id !== '72cf6851137643269e5d4e58041177a2'; ]]]"   # same user as the view's visible list
        badge:
          show: "[[[ return Number(states['sensor.bambup2s_print_progress']?.state) > 0 && Number(states['sensor.bambup2s_print_progress']?.state) < 100; ]]]"
          count: "[[[ return Math.round(states['sensor.bambup2s_print_progress'].state) + '%'; ]]]"
  - label: Servers
    icon: mdi:server-network
    tap_action: {action: navigate, navigation_path: "#server_core"}
    hold_action: {action: navigate, navigation_path: "#power_and_electricity"}
    badge:
      show: "[[[ return Object.values(states).some(s => s.entity_id.startsWith('update.') && s.state === 'on'); ]]]"
      count: "[[[ return Object.values(states).filter(s => s.entity_id.startsWith('update.') && s.state === 'on').length; ]]]"
      color: var(--warning-color)
styles: |
  .navbar { --navbar-box-shadow: var(--soft-shadow-raised);
            --navbar-box-shadow-mobile-floating: var(--soft-shadow-raised);
            --navbar-box-shadow-desktop: var(--soft-shadow-raised); }
  .button.active { box-shadow: var(--soft-shadow-inset); }
```

**Notes on the config**
- **Cameras item:** a popup item with `tap_action: toggle` needs an `entity`. The safer choice is `perform-action: switch.toggle` with `target: {entity_id: switch.cameras}`. **UNVERIFIED** whether popup items accept an entity-less toggle.
- **Server-down badge:** replace the update count with it if preferred, e.g. `states['sensor.alws34_cpu_usage']?.state === 'unavailable'`, the same test the dashboard's conditional card uses.
- **Selected state:** **UNVERIFIED** whether navbar marks a route selected when only the `#hash` changes; it compares `url` to the location. The config above deliberately keeps hash routes un-selected.
- **Stacking: test whether the Bubble pop-up covers the bar.** Navbar `z-index` is 3; Bubble pop-ups sit above normal view content, but this is **UNVERIFIED** on 2026.11.
  - If the bar stays on top, either lower `--navbar-z-index` in the template `styles`,
  - or use `popup_style: home-assistant` with `with_bottom_offset: true` so pop-ups leave room for the bar.

**Risk:** Low. It is additive. Remove launcher tiles only after a week of use.

---

## 4. Replace with native (HA 2026.11)

| Today | Native replacement | Since | Where it fits | Saving | Risk |
|---|---|---|---|---|---|
| button-card single switch toggle (34) | `tile` + `toggle` feature (or tile tap = toggle) | tile features 2023.x; toggle feature present in 2026 docs | #controls, #photo_frame, #rambo, #media | ~20 KB file | Low |
| button-card select picker with `perform-action select.select_option` (31) | `tile` + `select-options` feature (`style: icons`/dropdown) | 2026.10 added slider style for selects | #rambo (mop/suction modes), #controls | ~20 KB | Low |
| button-card for `button.*` press (9) / scripts | `tile` + `button` feature (`action_name`) | 2025.9 | #rambo, #server_core | ~5 KB | Low |
| climate mini-cards (7) | `tile` + `climate-hvac-modes` / `target-temperature` (buttons or slider, 2026.11) | 2026.11 slider choice | #air_conditioners | ~5 KB | Low |
| alarm mini-cards (6) | `tile` + `alarm-modes` | long-standing | #controls | ~4 KB | Low |
| media mini-cards (6) | `tile` + `media-player-playback` (pick buttons, 2026.5), `media-player-volume-slider` (mute, 2026.6), `media-player-source` | 2025.9 / 2026.5 / 2026.6 | #media | ~4 KB | Low |
| number cards (4) | `tile` + `numeric-input` (slider or buttons) | long-standing | #controls (fridge/freezer setpoints) | ~2 KB | Low |
| lock button-cards | `tile` + `lock-commands` / `lock-open-door` (unlatch on the Matter lock) | long-standing | #front_door | ~2 KB | Low |
| update rows via auto-entities + button-card | auto-entities (LFT) → `tile` + `update-actions` | 2025.x | Home "Available updates" | ~1 KB | Low |
| apexcharts boiler chart | `history_stats` + `statistics-graph` (bar, day, 7 days) | — | #controls | ~2 KB, removes an archived dependency | Low |
| single-entity mini-graph (15) | `tile` + `trend-graph` | 2025.9 | only where the parent becomes a tile | small | Med (look) |
| weather forecast HTML (`subscribe_forecast` in button-card) | `tile` on `weather.*` + `temperature-forecast` / `precipitation-forecast` features | 2026.6 | #weather_more_info, wx_* pop-ups | ~10–15 KB | Med (look) |
| Mushroom badge "warning ring" via card_mod | native **alert badge** | 2026.11 | header badges for binary sentinels | ~2 KB | Low |
| Mushroom chips URL links | **shortcut card/badge** (icons, no logos) | 2026.5 | #server_core | ~1 KB | Low (lose logos) |
| Bubble separators without logos | **heading card** (`heading_style`, icon, entity / button badges with actions, 2026.2) | 2024.10 / 2026.2 | separators that only use an mdi icon (a few) | small | Low |
| stack-in-card radius/padding wrapper | section `background` (2026.4) + auto height | 2026.4 | some pop-up groups | small | Med |
| restriction-card | per-user visibility conditions | 2026.10 | #todo_lists | ~4 KB | Low (same weak security) |
| card_mod on `picture-entity`/`markdown` radius | theme `ha-card-border-radius` (already set) | — | 6 cards | ~1 KB | Low |
| launcher-grid navigation | navbar-card (custom) + sections **footer** (2026.3) | 2026.3 | Home | 35–50 KB | Low |

**Not covered natively:**
- Bubble pop-ups: there is still no native "open a card stack in a dialog" action.
- Multi-line sparklines (mini-graph).
- The to-do card with priorities.
- The vacuum map.
- The universal remote.
- Scheduler.
- Template badges.
- PTZ camera overlay.
- Dense multi-entity button-card panels.

---

## 5. Theme repo changes (`themes/neumorphism.yaml`, `README.md`, `frontend/`)

### README

1. **Tested versions:**
   - HA 2026.11.3 (frontend 20261028.x).
   - Bubble Card **3.4.3** — required on 2026.11 or pop-ups can't be tapped.
   - Mushroom **5.4.0**.
   - card-mod **4.2.1 (final)** / UIX **9.1.0**.
2. **Bubble note:** delete the "15 legacy Bubble pop-ups" paragraph. Current exports have 0. Replace it with: "Bubble 3.4 migrates a card when you edit it; back up first."
3. **Installation:**
   - Mention that HACS became **Settings → Marketplace** in 2026.11.
   - Add a UIX install path: an integration, no `extra_module_url`.
   - Keep the card-mod path for users who stay on it.
   - Repeat the warning **not** to add `card-mod-*-yaml` keys (card-mod #606/#617).

### Theme YAML

4. **Bubble Card:**
   - The 26 variables the theme sets are **unchanged** in 3.4.3, and the separator variables still resolve through the `--bubble-card-type-*` pattern.
   - All 19 targeted classes still exist.
   - Add:
     - `bubble-sub-button-light-text-color` and `bubble-sub-button-dark-text-color`. Sub-buttons now auto-pick light or dark text on light state colours (3.4.1/3.4.2); pin them to `var(--text-primary-color)` / `var(--primary-text-color)` so text stays legible on the teal active fill.
     - `.bubble-keypad*` (new alarm keypad in dropdowns) to the raised-button rule in `card-mod-card`.
     - `.popup-style-home-assistant`: its radius comes from `ha-dialog-border-radius` (already 28 px). Check that its background follows `ha-dialog-surface-background` rather than `bubble-pop-up-main-background-color`.
     - Optionally `bubble-pop-up-safe-area-top`.
   - Re-check the `.bubble-pop-up-background { … !important }` override. It makes per-pop-up `bg_opacity` / `bg_blur` meaningless. Document that, or soften it to respect `--bubble-pop-up-background-color`.
5. **card-mod / UIX:**
   - Verify `card-mod-dialog` and `card-mod-more-info` still apply on 2026.11. The UIX FAQ says card-mod's more-info and dialog hooks broke in 2026.3.
   - The `.mdc-dialog__surface` selectors in those blocks are dead: HA 2026.12 removes the last Material Web Components. Keep `wa-dialog::part(dialog)`.
   - If adopting heading cards, consider the `card-mod-heading-badge` key.
6. **Legacy variables:** `mdc-dialog-scrim-color`, `paper-listbox-background-color`, `paper-item-icon-color` and `paper-item-icon-active-color` have no consumers in current HA. mini-graph also dropped `paper-item-icon-color` in v0.13.
   - Keep them as harmless fallbacks or delete them.
   - Make sure the scrim colour is set through the current dialog variable, if HA exposes one. **UNVERIFIED** name.
7. **Section gap:** 2026.4 added `ha-view-sections-row-gap` (default 24 px, previously 8 px). The theme sets `ha-section-grid-row-gap` and `-column-gap` (gaps *inside* a section) but not the gap *between* sections. Set it explicitly for a consistent neumorphic rhythm on phones.
8. **simple-swipe-card:** add its pagination variables at theme level, e.g. `simple-swipe-card-pagination-dot-active-color: var(--primary-color)`, `-inactive-color: var(--soft-shadow-dark)`, `-background: var(--soft-recess)`, `-dot-size: 8px`. The 8 dashboard card_mods can then go.
9. **Semantic colour tokens for button-card HTML:**
   - Add `soft-ok`, `soft-warn`, `soft-bad` and `soft-info` (or document using `success-color` / `warning-color` / `error-color` / `info-color`) for the builders' `C={ok,warn,bad,…}` palette.
   - Add tints such as `soft-ok-tint: color-mix(in srgb, var(--success-color) 15%, transparent)` for pill backgrounds.
   - This replaces 763 hex literals and makes the colour variants reach the panels.
10. **button-card:**
    - v5 replaced `--mdc-ripple-*` with `--button-card-ripple-*`, which the theme doesn't set. With press feedback handled by `neumorphism-press.js`, consider `--button-card-ripple-color: transparent` so the two effects don't stack. **UNVERIFIED** visually.
    - Check that `neumorphism-press.js`'s button-card detection still works with v7's `ha-ripple` and `section_mode`.
11. **navbar-card:**
    - Its variables are declared on `:host`, so theme YAML can't set them. Ship the recommended shared-template `styles:` snippet from §3.22 in `examples/`.
    - Make sure `card-background-color`, `primary-color` and `ha-card-border-radius` (its fallbacks) stay set in every variant. They are today.
    - Add a hide-tabs rule to the plain `card-mod-root` string (not `-yaml`), behind a comment, for users who adopt the navbar.
12. **Native features to style:**
    - The 2026.11 **alert badge**: pulse plus colour. Make sure the `card-mod-badge` press rule doesn't fight its animation.
    - The new **sections footer**.
    - The 2026.12 timeline state colours: themes can now pin history timeline colours (2026.12).
    - Controls following the theme primary colour (2026.12).
    - Panel backgrounds (developer post for 2026.11).
13. **Mushroom 5.4.0:** no variable changes, nothing to do.

---

## 6. Migration order (one step at a time, with a backup before each)

**Backup routine for every step**
- Export the dashboard JSON to `~/ha-dashboard-backups/<dashboard>-<YYYYMMDD-HHMMSS>-before-<step>.json`, as the builders already do.
- For steps that install, remove or update a plugin or integration, also take a full HA backup.
- Check on the phone (Companion app, force-close to reload) and with `dshot.py`.
- Roll back by restoring the JSON (Raw configuration editor) or reverting the plugin version.

| Step | Change | Why first | Rollback |
|---|---|---|---|
| 0 | Read installed versions in Settings → Marketplace (HACS): Bubble, button-card, Mushroom, card-mod, auto-entities, simple-swipe, vertical-stack-in-card, restriction-card, navbar-card | facts for the rest | — |
| 1 | Bubble → **3.4.3** (if lower), button-card → **7.1.1**, Mushroom → 5.4.0. Do **not** open Bubble cards in the editor yet. | 2026.11 pop-up bug; v7 speed | downgrade the plugin (cards untouched as long as they were not edited) |
| 2 | Delete dead config only: `triggers_update`, `kiosk_mode`, `paper_buttons_row`, the 17 extra `hide_backdrop`, `show_header_toggle`, homelable defaults, `auto_height` on infinite swipes; `call-service` → `perform-action` | zero visual change, ~12 KB | restore JSON |
| 3 | simple-swipe `loop_mode: loopback` on the server and network swipes | performance; isolated | restore JSON |
| 4 | Theme v-next: simple-swipe variables, semantic colour tokens, Bubble sub-button text colours, `ha-view-sections-row-gap`. Then delete the matching dashboard card_mods (swipe, todo-list, picture-entity radius) | theme-only first, then dashboard | revert theme file + JSON |
| 5 | Bubble separator logo module (or move the shared CSS to the theme), on 3 separators first, then all 67 | ~27 KB, low risk | restore JSON |
| 6 | apexcharts → `history_stats` + `statistics-graph`. stack-in-card → vertical-stack-in-card ≥ 1.1.4 (skip 1.1.3). auto-entities source → LFT fork. Uninstall apexcharts, stack-in-card, paper-buttons-row and kiosk-mode if unused elsewhere (the desktop dashboard still uses apexcharts) | remove dead or archived dependencies | reinstall + restore JSON |
| 7 | Builders: one `kit` + chained `look`s, regenerate. No visual change intended | biggest structural win, mechanical | regenerate from previous builder commit |
| 8 | Builders: CSS classes + theme colour variables instead of inline styles, pop-up by pop-up (#controls → #photo_frame → #media → #rambo → #server_core) | largest byte win; visible risk is contained per pop-up | restore JSON per pop-up |
| 9 | Replace the simple single-entity button-cards with tiles and features, one pop-up at a time | native, theme-styled | restore JSON |
| 10 | Add navbar-card (shared template), keep the launcher grid for a week, then slim the grid and the header badges | additive first | delete the navbar card |
| 11 | `button_card_templates_url`: move templates to `/config/www/bc/templates.yaml`, point all dashboards at it; retire or rebuild the "general" dashboard from the same source | one source of truth | put `button_card_templates` back inline |
| 12 | card-mod → **UIX 9.1.0** (9.2+ after upgrading HA to 2026.12). Full HA backup; remove the card-mod resource and `extra_module_url`; reload; check every card_mod and the theme | card-mod is end-of-life | uninstall UIX, restore the resource and `extra_module_url` |
| 13 | Optional: `popup_style: home-assistant` trial on one pop-up; Tasshack built-in vacuum card trial; homehub-media-card options release | polish | restore JSON |

---

## 7. Unverified items

- **Bubble installed version:** ≥ 3.4.3 is inferred from the dashboards working on 2026.11.
- **The `sep_logo` Bubble module:** designed from the documented module API, not run.
- **`bg_opacity` / `bg_blur`:** likely no effect under the theme's `!important` pop-up background.
- **card-mod `card-mod-dialog` / `card-mod-more-info`:** whether they still apply on 2026.11 with plain keys.
- **button-card `button_card_templates_url`:** behaviour in practice (2 days old). Also whether v7 auto-tracking misses entities read via `window` caches or `this._hass`.
- **The theme selector for mini-graph's ha-card.**
- **auto-entities LFT fork:** that it keeps the `custom:auto-entities` element name.
- **The `history_stats` + `statistics-graph` boiler recipe:** not run end to end.
- **navbar-card:**
  - Selected state on `#hash` routes.
  - Stacking order against Bubble pop-ups on 2026.11.
  - Entity-less `toggle` in popup items.
  - Scroll auto-hide: not present in the v1.8.0 docs.
- **decluttering-card-plus claims.**
- **The HA dialog scrim variable name** that replaces `mdc-dialog-scrim-color`.
- **Byte savings:** estimates from compact-JSON measurements × 1.41. Overlapping recommendations are not additive.

---

## Sources

**Release notes and repositories**

| Project | Sources |
|---|---|
| button-card | [releases](https://github.com/custom-cards/button-card/releases) · [v7.0.0](https://github.com/custom-cards/button-card/releases/tag/v7.0.0) · [v7.1.0](https://github.com/custom-cards/button-card/releases/tag/v7.1.0) · [v7.1.1](https://github.com/custom-cards/button-card/releases/tag/v7.1.1) |
| Bubble Card | [v3.4.0](https://github.com/Clooos/Bubble-Card/releases/tag/v3.4.0) · [v3.4.1](https://github.com/Clooos/Bubble-Card/releases/tag/v3.4.1) · [v3.4.2](https://github.com/Clooos/Bubble-Card/releases/tag/v3.4.2) · [v3.4.3](https://github.com/Clooos/Bubble-Card/releases/tag/v3.4.3) · [Bubble Card Tools](https://github.com/Clooos/Bubble-Card-Tools/releases) |
| Mushroom | [v5.3.0](https://github.com/piitaya/lovelace-mushroom/releases/tag/v5.3.0) · [v5.4.0](https://github.com/piitaya/lovelace-mushroom/releases/tag/v5.4.0) |
| card-mod | [v4.2.1](https://github.com/thomasloven/lovelace-card-mod/releases/tag/v4.2.1) · [#606](https://github.com/thomasloven/lovelace-card-mod/issues/606) · [#617](https://github.com/thomasloven/lovelace-card-mod/issues/617) |
| UIX | [releases](https://github.com/Lint-Free-Technology/uix/releases) · [FAQ](https://uix.lf.technology/faq/) |
| mini-graph-card | [v0.13.0](https://github.com/kalkih/mini-graph-card/releases/tag/v0.13.0) · [PR #1434](https://github.com/kalkih/mini-graph-card/pull/1434) |
| apexcharts-card | [v2.2.4 (archived)](https://github.com/RomRider/apexcharts-card/releases/tag/v2.2.4) |
| uptime-card | [repo](https://github.com/dylandoamaral/uptime-card) |
| stack cards | [stack-in-card](https://github.com/custom-cards/stack-in-card) · [vertical-stack-in-card v1.1.4](https://github.com/ofekashery/vertical-stack-in-card/releases/tag/v1.1.4) |
| simple-swipe-card | [v3.0.0](https://github.com/nutteloost/simple-swipe-card/releases/tag/v3.0.0) · [v3.1.0](https://github.com/nutteloost/simple-swipe-card/releases/tag/v3.1.0) |
| WebRTC | [v3.6.1](https://github.com/AlexxIT/WebRTC/releases/tag/v3.6.1) |
| todo-list-card | [v1.8.0](https://github.com/agoberg85/home-assistant-todo-card/releases/tag/v1.8.0) |
| restriction-card | [2.0.0](https://github.com/iantrich/restriction-card/releases/tag/2.0.0) · [2.1.0](https://github.com/iantrich/restriction-card/releases/tag/2.1.0) |
| decluttering / streamline | [decluttering-card v1.0.0](https://github.com/custom-cards/decluttering-card/releases/tag/v1.0.0) · [streamline-card](https://github.com/brunosabot/streamline-card/releases) |
| auto-entities | [v1.16.1](https://github.com/thomasloven/lovelace-auto-entities/releases/tag/v1.16.1) · [LFT fork](https://github.com/Lint-Free-Technology/lovelace-auto-entities/releases) |
| scheduler-card | [v4.0.20](https://github.com/nielsfaber/scheduler-card/releases/tag/v4.0.20) |
| vacuum cards | [dreame-vacuum-map-card](https://github.com/noambergauz/dreame-vacuum-map-card/releases) · [Tasshack/dreame-vacuum](https://github.com/Tasshack/dreame-vacuum/releases) |
| universal-remote-card | [releases](https://github.com/Nerwyn/universal-remote-card/releases) |
| Bambu Lab | [ha-bambulab](https://github.com/greghesp/ha-bambulab/releases) · [ha-bambulab-cards](https://github.com/greghesp/ha-bambulab-cards/releases) |
| ookla / homelable | [hass-speedtest-ookla](https://github.com/soulripper13/hass-speedtest-ookla/releases) · [homelable-hacs](https://github.com/Pouzor/homelable-hacs/releases) |
| kiosk-mode / paper-buttons-row | [kiosk-mode](https://github.com/NemesisRE/kiosk-mode/releases) · [paper-buttons-row](https://github.com/jcwillox/lovelace-paper-buttons-row/releases) |
| navbar-card | [releases](https://github.com/joseluis9595/lovelace-navbar-card/releases) · [v1.8.0](https://github.com/joseluis9595/lovelace-navbar-card/releases/tag/v1.8.0) · [docs](https://joseluis9595.github.io/lovelace-navbar-card/) · [forum](https://community.home-assistant.io/t/navbar-card-easily-navigate-through-dashboards/832917) |

**Home Assistant**
- **Release notes:**
  - 2025: [2025.9](https://www.home-assistant.io/blog/2025/09/03/release-20259/) · [2025.10](https://www.home-assistant.io/blog/2025/10/01/release-202510/) · [2025.11](https://www.home-assistant.io/blog/2025/11/05/release-202511/) · [2025.12](https://www.home-assistant.io/blog/2025/12/03/release-202512/)
  - 2026: [2026.1](https://www.home-assistant.io/blog/2026/01/07/release-20261/) · [2026.2](https://www.home-assistant.io/blog/2026/02/04/release-20262/) · [2026.3](https://www.home-assistant.io/blog/2026/03/04/release-20263/) · [2026.4](https://www.home-assistant.io/blog/2026/04/01/release-20264/) · [2026.5](https://www.home-assistant.io/blog/2026/05/06/release-20265/) · [2026.6](https://www.home-assistant.io/blog/2026/06/03/release-20266/) · [2026.7](https://www.home-assistant.io/blog/2026/07/01/release-20267/) · [2026.8](https://www.home-assistant.io/blog/2026/08/05/release-20268/) · [2026.9](https://www.home-assistant.io/blog/2026/09/02/release-20269/) · [2026.10](https://www.home-assistant.io/blog/2026/10/07/release-202610/) · [2026.11](https://www.home-assistant.io/blog/2026/11/04/release-202611/) · [2026.12](https://www.home-assistant.io/blog/2026/12/02/release-202612/)
- **Docs:** [card features](https://www.home-assistant.io/dashboards/features/) · [sections view](https://www.home-assistant.io/dashboards/sections/) · [heading card](https://www.home-assistant.io/dashboards/heading/)
- **Developer blog:** [frontend component updates 2026.12](https://contributors.home-assistant.io/blog/2026/11/25/frontend-component-updates-2026.12/) · [2026.11](https://contributors.home-assistant.io/blog/2026/10/28/frontend-component-updates-2026.11/)
