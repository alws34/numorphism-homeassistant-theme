# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
The owner of a single Home Assistant install (a family home), using it day to day from the HA companion app on a phone. Other household members see the same dashboards. A desktop dashboard (`/dashboard-desktop`) exists but is secondary.

## Product Purpose
A Home Assistant frontend theme: one YAML file (CSS variables + card-mod rules) plus a small press-feedback module, distributed through HACS. It restyles HA's own chrome and the custom cards the owner relies on (Mushroom, Bubble Card, HA tiles, button-card) so the whole dashboard reads as one material. Success: every card, pop-up, dialog and control looks deliberate in both light and dark, stays legible, and gives physical press feedback.

## Positioning
Unlike most HA themes, which only recolour variables, this theme covers nested shadow-DOM controls (Bubble pop-ups, Mushroom ± rockers, tile features, thermostat) and adds momentary press feedback through `neumorphism-press.js`.

## Operating Context
- Viewed mostly in the HA iOS/Android app; Auto light/dark follows the phone.
- Real content: Hebrew-named climate zones (סלון, חדר שינה, חדר עבודה, בית - למטה), a Matter front-door lock, a Bambu P2S 3D printer, TVs, server-status pop-ups, weather, pet status, fridge/freezer setpoints.
- Bubble Card pop-ups and Mushroom cards dominate the dashboards.

## Capabilities and Constraints
- Only what an HA theme can do: CSS custom properties, `card-mod-theme` CSS injected per card, and an optional `extra_module_url` script. No fonts are loaded today.
- Tested on HA 2026.9–2026.11, card-mod 4.2.1, Mushroom 5.2.3, Bubble Card 3.3.0.
- Must follow HA Auto / Light / Dark via `modes:`.
- New sibling themes (decided 2026-12-02) ship as **separate repos**, each its own HACS project.
- Themes that need a backdrop ship a built-in default and allow the user's own per-view wallpaper.

## Evidence on Hand
- `themes/neumorphism.yaml`, `frontend/neumorphism-press.js`, `tests/preview.html` (stand-in harness), `examples/`.

## Product Principles
1. One material per theme, applied everywhere: chrome, cards, pop-ups, dialogs, controls.
2. Legibility and state colour beat effect; safety/HVAC/lock colours stay meaningful.
3. Press feedback is part of the material, not decoration.
4. Phone-first: cheap to render on a mid-range phone in the HA app.

## Accessibility & Inclusion
Visible focus, 44px touch targets, reduced-motion respected (already enforced in the Neumorphism theme). RTL entity names must render correctly.
