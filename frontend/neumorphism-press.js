// Momentary press feedback for anything clickable, across open shadow roots.
// Active only while the current theme defines --soft-shadow-inset (Neumorphism).
// Never cancels events: the card's own tap, hold, and keyboard actions still run.
(() => {
  let releasePressedSurface = () => {};

  const EXPLICIT_BUTTON_SELECTOR =
    'button, [role="button"], [role="switch"], a[href], input[type="button"],' +
    ' input[type="submit"], input[type="checkbox"], input[type="radio"],' +
    ' ha-button, ha-icon-button, mwc-button';

  function isDisabled(element) {
    return (
      element.disabled ||
      element.hasAttribute('disabled') ||
      element.getAttribute('aria-disabled') === 'true' ||
      element.hasAttribute('inert')
    );
  }

  // The innermost real button wins. Otherwise use the cursor: Home Assistant,
  // Mushroom, Bubble and button-card set cursor:pointer on actionable surfaces
  // (tiles, entity rows, badges, chips, card tap targets) and never on inert
  // ones, so this covers every card type including the built-in ones.
  // cursor is inherited, so the pointer elements from the tapped one outward
  // are one clickable thing plus its content (icons, pills, rings — even
  // raised ones a card template draws for decoration). Its surface is the
  // innermost raised card in that run — a nested card with its own action,
  // like a lock button-card inside a button-card, or a chromeless one drawing
  // a round button — else the outermost element
  // with a box. Plain inline elements (text links) and display:contents wrappers have
  // no box to press; inline-block/-flex buttons do.
  function findPressableSurface(eventPath, isPointerEvent) {
    for (const element of eventPath) {
      if (element.matches(EXPLICIT_BUTTON_SELECTOR) && hasBox(getComputedStyle(element))) return element;
    }
    if (!isPointerEvent) return null;
    const start = eventPath.findIndex((element) => getComputedStyle(element).cursor === 'pointer');
    if (start < 0) return null;
    let surface = null;
    for (const element of eventPath.slice(start)) {
      const computedStyle = getComputedStyle(element);
      if (computedStyle.cursor !== 'pointer') break;
      if (!hasBox(computedStyle)) continue;
      if (element.localName === 'ha-card' && computedStyle.boxShadow !== 'none') return element;
      // A chromeless nested card with a drawn button under the finger (below)
      // is a separate control too, even inside a raised clickable card.
      if (element.localName === 'ha-card' && drawnButtonIn(element, eventPath) !== element) return element;
      surface = element;
    }
    return surface;
  }

  // A chromeless card (a button-card or Mushroom card styled with no fill and
  // no shadow) is only a tap area: the button you see is drawn inside it — a
  // round power ring, a pill — and the card itself is often far wider. Sinking
  // the card would draw an inset rectangle around that shape, so press the
  // drawn button instead: the outermost visible element on the tap's path
  // inside the card, or, for a tap beside it (which still runs the card's
  // action), the card's largest visible element. It keeps its own radius, so
  // a round button stays round. With nothing visible inside (a bare label),
  // the card's own shape is all there is.
  function drawnButtonIn(surface, eventPath) {
    if (surface.localName !== 'ha-card' || isVisible(getComputedStyle(surface))) return surface;
    const shows = (element) => {
      const computedStyle = getComputedStyle(element);
      return hasBox(computedStyle) && isVisible(computedStyle);
    };
    const onPath = eventPath.slice(0, eventPath.indexOf(surface)).reverse().find(shows);
    if (onPath) return onPath;
    const drawn = [...surface.querySelectorAll('*')].filter((element) => element.localName !== 'ha-card' && shows(element));
    return drawn.sort((a, b) => area(b) - area(a))[0] || surface;
  }

  // The card's ripple would still light up its whole invisible rectangle.
  // Muted for good rather than per press: a ripple fades out after release,
  // so restoring it on release would flash. HA 2026's own ripple reads the
  // --ha-ripple-* opacities; the older Material ripple read --md-ripple-*.
  function muteRipples(card) {
    for (const ripple of card.querySelectorAll('ha-ripple')) {
      for (const family of ['ha', 'md']) {
        ripple.style.setProperty(`--${family}-ripple-pressed-opacity`, '0');
        ripple.style.setProperty(`--${family}-ripple-hover-opacity`, '0');
      }
    }
  }

  function isVisible(computedStyle) {
    const image = computedStyle.backgroundImage;
    return computedStyle.boxShadow !== 'none' || isOpaque(computedStyle) || (!!image && image !== 'none');
  }

  function hasBox(computedStyle) {
    return computedStyle.display !== 'inline' && computedStyle.display !== 'contents';
  }

  function isOpaque(computedStyle) {
    return computedStyle.backgroundColor !== 'rgba(0, 0, 0, 0)';
  }

  // The element that takes the tap is often not the one that looks like the
  // button: tile and Bubble cards lay a full-size tap layer over the raised
  // card, Mushroom cards take taps on a state item inside it. When the tap
  // target is not raised itself, press the nearest raised ancestor it covers
  // most of. An opaque tap layer (a Bubble switch that is on) stays pressed
  // too, or it would hide that ancestor's inset.
  // ponytail: "covers most of" is an area ratio; an entities-card row covers
  // a small part of its card, so it keeps its own (rounded) press.
  const MIN_COVERAGE = 0.4;
  function visibleSurfaces(tapTarget, eventPath) {
    const targetStyle = getComputedStyle(tapTarget);
    if (targetStyle.boxShadow !== 'none') return [tapTarget];
    const targetArea = area(tapTarget);
    for (const ancestor of eventPath.slice(eventPath.indexOf(tapTarget) + 1)) {
      if (getComputedStyle(ancestor).boxShadow === 'none') continue;
      if (targetArea < area(ancestor) * MIN_COVERAGE) break;
      return isOpaque(targetStyle) ? [ancestor, tapTarget] : [ancestor];
    }
    return [tapTarget];
  }

  function area(element) {
    const { width, height } = element.getBoundingClientRect();
    return width * height;
  }

  function onPressStart(event) {
    if (event.type === 'pointerdown' && event.button !== 0) return;
    if (
      event.type === 'keydown' &&
      (event.repeat || (event.key !== ' ' && event.key !== 'Enter'))
    ) {
      return;
    }

    const eventPath = event.composedPath().filter((node) => node instanceof Element);
    const tapSurface = findPressableSurface(eventPath, event.type === 'pointerdown');
    if (!tapSurface) return;
    // Only the control itself (and what was tapped inside it) can make the
    // press disabled. Ancestors cannot: sections dashboards wrap every card in
    // an <ha-sortable> whose `disabled` is true whenever you are not editing.
    if (eventPath.slice(0, eventPath.indexOf(tapSurface) + 1).some(isDisabled)) return;
    if (!getComputedStyle(tapSurface).getPropertyValue('--soft-shadow-inset').trim()) return;
    const tapTarget = drawnButtonIn(tapSurface, eventPath);
    if (tapTarget !== tapSurface) muteRipples(tapSurface);

    releasePressedSurface();

    const surfaces = visibleSurfaces(tapTarget, eventPath);
    const restorers = [...surfaces, ...surfaces.flatMap(raisedDecorations)].map(pressSurface);
    // Lets styles inside the tap target's own shadow root react to the press
    // (the ± rocker below); `:active` alone is unreliable on iOS touch.
    tapTarget.setAttribute('data-soft-pressed', '');

    releasePressedSurface = () => {
      for (const restore of restorers) restore();
      tapTarget.removeAttribute('data-soft-pressed');
      releasePressedSurface = () => {};
    };
  }

  // Raised shapes a card draws inside itself (icon rings, pills in a
  // button-card template) are part of the card: they inherit its pointer
  // cursor. They sink with it instead of staying popped up on a sunken card.
  // Separate controls (their own cursor, or a nested ha-card) are left alone.
  // Same tree scope only: nested components keep their own internals.
  function raisedDecorations(surface) {
    return [...surface.querySelectorAll('*')].filter((element) => {
      if (element.localName === 'ha-card') return false;
      const computedStyle = getComputedStyle(element);
      if (!isRaised(computedStyle.boxShadow) || !hasBox(computedStyle)) return false;
      const parent = element.parentElement;
      return parent && getComputedStyle(parent).cursor === 'pointer';
    });
  }

  // Raised = at least one outer shadow layer; a convex shape may add an inner
  // highlight rim (an inset layer) and is still raised.
  function isRaised(boxShadow) {
    return boxShadow !== 'none' && boxShadow.split(/,(?![^(]*\))/).some((layer) => !layer.includes('inset'));
  }

  const DEEP_PRESS_MIN_SIZE = 80;

  // Sinks one surface and returns a function restoring its exact inline styles.
  // Square surfaces (entity rows, state items) get rounded corners while held,
  // so the press reads as a soft well rather than a hard-edged box.
  function pressSurface(surface) {
    const computedStyle = getComputedStyle(surface);
    const saved = ['box-shadow', 'transition', 'border-radius'].map((property) => [
      property,
      surface.style.getPropertyValue(property),
      surface.style.getPropertyPriority(property),
    ]);
    // Read per surface: accent-filled buttons override it with a tinted inset.
    // A 3px inset that reads well on a pill vanishes on a large card, so big
    // surfaces sink as deep as they are raised.
    const { width, height } = surface.getBoundingClientRect();
    const deep = Math.min(width, height) >= DEEP_PRESS_MIN_SIZE &&
      computedStyle.getPropertyValue('--soft-shadow-inset-deep').trim();
    const inset = deep || computedStyle.getPropertyValue('--soft-shadow-inset').trim();
    surface.style.setProperty('box-shadow', inset, 'important');
    surface.style.setProperty('transition', 'none', 'important');
    if (computedStyle.borderRadius === '0px') {
      surface.style.setProperty('border-radius', 'var(--soft-control-radius)', 'important');
    }
    return () => {
      for (const [property, value, priority] of saved) {
        if (value) surface.style.setProperty(property, value, priority);
        else surface.style.removeProperty(property);
      }
    };
  }

  document.addEventListener('pointerdown', onPressStart, true);
  document.addEventListener('keydown', onPressStart, true);
  for (const endEvent of ['pointerup', 'pointercancel', 'lostpointercapture', 'keyup']) {
    document.addEventListener(endEvent, () => releasePressedSurface(), true);
  }
  window.addEventListener('blur', () => releasePressedSurface());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releasePressedSurface();
  });

  // Load marker for support: `window.__neumorphismPress` is true iff this file
  // actually loaded. If it is undefined, the extra_module_url entry is missing
  // or wrong and no clickable element will show the press effect.
  window.__neumorphismPress = true;
})();

// Styles for controls whose surfaces sit inside Lit shadow roots that card-mod
// theme CSS cannot reach. The sheets are appended to each component's static
// Lit styles, so every instance created afterwards adopts them. Shadows and
// tilt read Neumorphism variables, so they are inert under other themes (an
// undefined var() invalidates the declaration); the round-button geometry
// applies under any theme.
// ponytail: instances rendered before this module loads keep their old look
// until re-created; extra_module_url loads before Lovelace resources, so in
// practice none are.
(() => {
  // Mushroom's number/climate "buttons" control (.container > .minus / .plus).
  // The pill and its round buttons are raised; pressing one side rocks it like
  // a switch: that button sinks, the other lifts higher.
  const tilt = (sign) =>
    `perspective(var(--soft-rocker-perspective)) rotateY(calc(${sign} * var(--soft-rocker-tilt)))`;
  const ROCKER = `
    /* The host is the query container so the perspective (in cqw) scales with
       the control's width: a wide pill rocks as much as a narrow one. */
    :host { container-type: inline-size; }
    .container {
      border-radius: var(--soft-control-radius, var(--control-border-radius));
      box-shadow: var(--soft-shadow-small);
      overflow: visible; /* keep the buttons' shadows */
      transition: background-color 280ms ease-in-out, transform 120ms ease-out;
    }
    .button {
      padding: 4px;
      aspect-ratio: 1;
      border-radius: 50%;
      box-shadow: var(--soft-shadow-small);
    }
    .container:has(.plus[data-soft-pressed]) { transform: ${tilt(1)}; }
    .container:has(.minus[data-soft-pressed]) { transform: ${tilt(-1)}; }
    :host(:dir(rtl)) .container:has(.plus[data-soft-pressed]) { transform: ${tilt(-1)}; }
    :host(:dir(rtl)) .container:has(.minus[data-soft-pressed]) { transform: ${tilt(1)}; }
    .container:has(.plus[data-soft-pressed]) .minus,
    .container:has(.minus[data-soft-pressed]) .plus {
      box-shadow: var(--soft-shadow-raised);
    }
    @media (prefers-reduced-motion: reduce) { .container { transition: none; } }
  `;
  // Ink follows fill (same formula as the theme's card-mod rule): on a light
  // fill, a deep shade of the fill's own hue; on a dark one, white. A
  // see-through fill is judged over the card (--soft-surface-lightness).
  // Home Assistant paints these controls' icons and labels plain white
  // whatever the fill, so on the light state colours of a dark theme (amber,
  // yellow, light grey) they vanish. Wrapped in @supports so browsers without
  // relative colours keep Home Assistant's white.
  const BASE_L = 'var(--soft-surface-lightness, 0.3)';
  const ink = (fill) =>
    `oklch(from ${fill} clamp(0.22, (0.58 - (l * alpha + (1 - alpha) * ${BASE_L})) * 1000, 1) ` +
    `clamp(0, (l * alpha + (1 - alpha) * ${BASE_L} - 0.58) * 1000, c * 0.3) h / 1)`;
  const INK = (css) => `@supports (color: oklch(from red l c h / 1)) { ${css} }`;
  const DEEP_STYLES = {
    // More-info's big toggle: the thumb is filled with the on/off colour.
    'ha-control-switch': INK(`
      .switch .button { color: ${ink('var(--control-switch-off-color)')}; }
      .switch[checked] .button { color: ${ink('var(--control-switch-on-color)')}; }
    `),
    // Mode pickers (climate, fan, tile select features): the selected option.
    'ha-control-select': INK(`
      .option.selected { color: ${ink('var(--control-select-color)')}; }
    `),
    // Active state buttons (lock, cover, assumed-state toggles): HA sets the
    // icon to white from the parent; !important inside the shadow root wins.
    'ha-control-button': INK(`
      :host(.active) { --control-button-icon-color: ${ink('var(--control-button-background-color)')} !important; }
    `),
    'mushroom-input-number': ROCKER,
    // HA's numeric tile feature: a raised bar with round raised ± buttons
    // (no rocker; tilting a full-width bar looked wrong).
    'ha-control-number-buttons': `
      :host {
        border-radius: var(--soft-control-radius);
        box-shadow: var(--soft-shadow-small);
      }
      .button {
        top: 4px;
        height: calc(100% - 8px);
        width: auto;
        aspect-ratio: 1;
        border-radius: 50%;
        box-shadow: var(--soft-shadow-small);
      }
      .button.minus { inset-inline-start: 4px; }
      .button.plus { inset-inline-end: 4px; }
    `,
    // The theme no longer recesses the whole number control (its buttons mode
    // is now raised), so recess only the slider mode's track.
    'mushroom-number-value-control': `
      mushroom-slider {
        display: block;
        border-radius: var(--soft-control-radius);
        box-shadow: var(--soft-shadow-inset);
      }
    `,
  };

  for (const [tag, css] of Object.entries(DEEP_STYLES)) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    customElements.whenDefined(tag).then((ElementClass) => {
      ElementClass.elementStyles?.push(sheet);
    });
  }
})();

// Work around a Home Assistant core bug (frontend `src/state/themes-mixin.ts`):
// when a non-"default" theme resolves to light mode, HA sets
// <meta name="color-scheme"> to "dark light" instead of "light". WebKit (Safari,
// iOS Companion app) uses that hint for native UA colors on sliders, switches and
// other form controls independently of the page's own CSS, so those controls can
// render with dark native colors while the rest of the page is light-themed —
// most visible inside dialogs (which concentrate native-styled controls), and
// often only after a light/dark flip while the app was backgrounded. HA only
// rewrites the tag when its own resolved mode changes, so a wrong value can also
// persist across a plain refresh.
// Runs only while Neumorphism is active (gated like the press module above, via
// --soft-shadow-inset) and derives the correct value from the text color HA
// actually applied, so it stays correct even if the palette above changes.
(() => {
  const schemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (!schemeMeta) return;

  function parseColor(value) {
    value = value.trim();
    let match = /^#([0-9a-f]{3})$/i.exec(value);
    if (match) {
      return [...match[1]].map((c) => parseInt(c + c, 16));
    }
    match = /^#([0-9a-f]{6})$/i.exec(value);
    if (match) {
      const hex = match[1];
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    }
    match = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(value);
    if (match) return match.slice(1, 4).map(Number);
    return null;
  }

  function syncColorScheme() {
    const rootStyle = getComputedStyle(document.documentElement);
    if (!rootStyle.getPropertyValue('--soft-shadow-inset').trim()) return;

    const textColor = parseColor(rootStyle.getPropertyValue('--primary-text-color'));
    if (!textColor) return;

    const [r, g, b] = textColor;
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const correctScheme = luminance > 128 ? 'dark' : 'light';

    if (schemeMeta.getAttribute('content') !== correctScheme) {
      schemeMeta.setAttribute('content', correctScheme);
    }
  }

  syncColorScheme();
  // HA applies theme changes as inline custom properties on <html>; catching
  // that mutation is the general-purpose trigger, independent of exactly when or
  // why HA decided (or failed) to touch the scheme meta itself.
  new MutationObserver(syncColorScheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['style'],
  });
  new MutationObserver(syncColorScheme).observe(schemeMeta, {
    attributes: true,
    attributeFilter: ['content'],
  });
  // Safety net for iOS: WKWebView can suspend observers/timers while
  // backgrounded, so re-check explicitly on foreground.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncColorScheme();
  });
  window.addEventListener('pageshow', syncColorScheme);
})();

// Live knobs for the gradient variants (Ember, Sunset, Aurora). Optional: they
// act only if these helpers exist, and every open screen follows them live.
//   input_select.neumorphism_palette — options are variant names ("Sunset"
//     means "Neumorphism Sunset"). Picking one switches the theme of anyone
//     already using one of those variants, through Home Assistant's own theme
//     setting (saved to their profile). Other themes are left alone.
//   input_number.neumorphism_gradient — 0–100: page gradient strength
//     (100 = as designed, 0 = a flat page).
//   input_number.neumorphism_card_opacity — 0–100: cards from as designed
//     (0, see-through) to solid (100).
// The numbers become --neumorphism-gradient and --neumorphism-card-fill on
// <html>. The variants read them with as-designed fallbacks, so without this
// module or the helpers they look exactly the same.
(() => {
  const ENTITIES = {
    palette: 'input_select.neumorphism_palette',
    gradient: 'input_number.neumorphism_gradient',
    cardOpacity: 'input_number.neumorphism_card_opacity',
  };
  const PROPERTIES = { gradient: '--neumorphism-gradient', cardOpacity: '--neumorphism-card-fill' };
  const STORE = 'neumorphism-knobs';
  // The last numbers are cached per device, so the first paint already uses them.
  const knobs = {};
  try {
    Object.assign(knobs, JSON.parse(localStorage.getItem(STORE) || '{}'));
  } catch (error) {
    /* private mode or blocked storage: as designed until the helpers load */
  }

  function applyNumbers() {
    const style = document.documentElement.style;
    for (const [knob, property] of Object.entries(PROPERTIES)) {
      const number = Number.parseFloat(knobs[knob]);
      if (Number.isFinite(number)) style.setProperty(property, `${Math.min(100, Math.max(0, number))}%`);
      else style.removeProperty(property);
    }
  }

  function applyPalette() {
    const homeAssistant = document.querySelector('home-assistant');
    const current = homeAssistant?.hass?.themes?.theme;
    const family = (knobs.options || []).map((option) => `Neumorphism ${option}`);
    const wanted = `Neumorphism ${knobs.palette}`;
    if (current === wanted || !family.includes(current) || !family.includes(wanted)) return;
    // The event Home Assistant's theme picker uses: applies the theme now and
    // stores it in the user's profile, so their other devices follow.
    homeAssistant.dispatchEvent(new CustomEvent('settheme', { detail: { theme: wanted } }));
  }

  function onEntities(message) {
    let changed = false;
    const read = (entityId, entity) => {
      const knob = Object.keys(ENTITIES).find((key) => ENTITIES[key] === entityId);
      if (!knob || !entity) return;
      if (entity.s !== undefined && entity.s !== 'unavailable' && entity.s !== 'unknown') {
        knobs[knob] = entity.s;
        changed = true;
      }
      if (knob === 'palette' && Array.isArray(entity.a?.options)) {
        knobs.options = entity.a.options;
        changed = true;
      }
    };
    for (const [entityId, entity] of Object.entries(message.a || {})) read(entityId, entity);
    for (const [entityId, change] of Object.entries(message.c || {})) read(entityId, change['+']);
    if (!changed) return;
    applyNumbers();
    applyPalette();
    try {
      localStorage.setItem(STORE, JSON.stringify(knobs));
    } catch (error) {
      /* not cached: the helpers are read again on the next load */
    }
  }

  let subscribed = false;
  function subscribe() {
    const connection = document.querySelector('home-assistant')?.hass?.connection;
    if (!connection) {
      setTimeout(subscribe, 500);
      return;
    }
    if (subscribed) return;
    subscribed = true;
    // subscribe_entities works for non-admin users and HA's websocket client
    // renews it after a reconnect.
    connection
      .subscribeMessage(onEntities, { type: 'subscribe_entities', entity_ids: Object.values(ENTITIES) })
      .catch(() => {
        subscribed = false;
        setTimeout(subscribe, 5000);
      });
  }

  applyNumbers();
  subscribe();
  window.__neumorphismKnobs = knobs;
})();

// Icon colour. Every <ha-icon> gets a category (data-ic) from its icon name,
// and its glyph takes that category's hue from the theme (--ic-<category>) on
// a soft tinted circle. Things get colour, controls (power, +/−, arrows, play)
// keep the ink. Icons a card colours itself (status green/amber/red, Bubble's
// on-state colour) keep their colour; icons on filled chips, selected tabs and
// coloured pills keep the ink the theme gives them. Without the theme's
// --ic-* palette (another theme) nothing changes.
// Hints for card authors, on the icon or any element around it:
//   data-ic="teal"              choose the category (data-ic="" opts out)
//   data-ic-state="on|off|unavailable"   state-driven: full colour and a
//                                        stronger circle / muted, no circle / grey
//   --ic: <colour>              any colour; --ic-strength: 0%–100% (default 100%)
(() => {
  const RULES = [
    ['err', /^(lock-open|door-open|shield-off|alarm-bell|alert)/],
    ['accent', /^(home|home-outline|home-variant(-outline)?|home-heart|home-account|home-lightning-bolt(-outline)?)$/],
    ['ember', /(white-balance-sunny|asterisk|water-boiler|boiler|water-thermometer|thermometer|fire|radiator|kettle|heat-wave|hot-tub|shower|stove)/],
    ['ice', /(air-conditioner|snowflake|hvac|^fan|water|humidity|weather-(?!sunny)|thermostat|fridge|coolant)/],
    ['candle', /(lightbulb|lamp|ceiling-light|led-strip|^light|weather-sunny|brightness)/],
    ['lime', /(flash|lightning-bolt|power-plug|power-socket|battery|solar|transmission-tower|meter-electric|ev-station|gauge|current-ac)/],
    ['jade', /(^lock|door|shield|security|^key|alarm-light|gate|garage|heart-pulse|home-lock|leaf)/],
    ['mint', /(robot-vacuum|vacuum|broom|mop|spray|washing-machine|dishwasher|tumble-dryer|air-filter|air-purifier)/],
    ['teal', /(google-drive|folder|devices|^update|^monitor$|^printer$|server|nas|^lan|network|wifi|router|access-point|^wan|^web|cloud|docker|harddisk|raspberry-pi|desktop-tower|laptop|chip|memory|database|dns|ethernet|backup-restore|application|brain|home-export|home-import|home-assistant|sync|speedometer|console|vpn|link)/],
    ['violet', /(television|^tv|movie|play-box|plex|music|speaker|volume|cast|remote|filmstrip|animation-play|youtube|netflix|spotify|gamepad|multimedia|headphones|radio|playlist|new-box|format-text|subtitles)/],
    ['rose', /(cctv|camera|webcam|video|image|panorama|photo|monitor-eye|printer-3d)/],
    ['caramel', /(^cat|^dog|paw|bowl|food|silverware|feeder|^pet|bone|fish)/],
    ['accent', /(^home|gesture-tap|clipboard|format-list|calendar|palette|check-circle-outline)/],
  ];
  const CATS = ['ember', 'ice', 'candle', 'lime', 'jade', 'mint', 'teal', 'violet', 'rose', 'caramel'];
  // Leave alone: Home Assistant's own state-coloured widgets (they follow the
  // theme's per-domain state-<domain>-*-color already) and the app chrome.
  const STATEFUL = new Set(['mushroom-template-badge', 'mushroom-badge-icon', 'ha-tile-icon', 'state-badge',
    'mushroom-shape-icon', 'hui-entity-badge', 'ha-more-info-state-header', 'ha-state-control-toggle']);
  // App chrome (view tabs, sidebar) stays neutral: icons drawn directly by these.
  const CHROME = new Set(['hui-root', 'ha-sidebar', 'ha-top-app-bar-fixed']);
  // Tinted circles also for the accent (home, navigation).
  const TINTS = [...CATS, 'accent'];
  const hue = (c) => (c === 'accent' ? 'var(--primary-color)' : `var(--ic-${c})`);
  const tint = (c, p) => `color-mix(in srgb, ${hue(c)} ${p}, transparent)`;

  const iconSheet = new CSSStyleSheet();
  iconSheet.replaceSync(
    CATS.map((c) => `:host([data-ic="${c}"]) { --ic: var(--ic-${c}, currentColor); }`).join('\n') + `
    :host([data-ic="accent"]) { --ic: var(--primary-color, currentColor); }
    :host([data-ic="err"]) { --ic: var(--error-color, currentColor); }
    :host([data-ic-state="on"]) { --ic-tint: 32%; }
    :host([data-ic-state="off"]) { --ic-strength: 45%; --ic-tint: 0%; }
    :host([data-ic-state="unavailable"]) { --ic: var(--disabled-text-color, currentColor); --ic-tint: 0%; }
    /* Icons with no colour of their own, or the plain accent / text colour
       (decoration, not a signal). */
    :host([data-ic]:is(:not([style*="color"]), [style*="color: inherit"],
        [style*="color:var(--primary-color)"], [style*="color: var(--primary-color)"],
        [style*="color:var(--primary-text-color)"], [style*="color: var(--primary-text-color)"],
        [style*="color:var(--secondary-text-color)"], [style*="color: var(--secondary-text-color)"],
        [style*="color:oklch(from var(--secondary-text-color)"])) ha-svg-icon {
      color: color-mix(in oklab, var(--ic) var(--ic-strength, 100%), currentColor) !important;
      border-radius: 50%;
      background: color-mix(in srgb, var(--ic) var(--ic-tint, 18%), transparent);
      box-shadow: 0 0 0 calc(var(--mdc-icon-size, 24px) * .2) color-mix(in srgb, var(--ic) var(--ic-tint, 18%), transparent);
    }`);
  // Context rules, adopted into each shadow root between an icon and its card.
  const rootSheet = new CSSStyleSheet();
  rootSheet.replaceSync(`
    :is([style*=";color:"], [style^="color:"]):not([style*="color:var(--primary-text-color)"]):not([style*="color:var(--secondary-text-color)"]) > [data-ic],
    :is([style*="--soft-fill"], .background-on, paper-button[style*="primary-color"]),
    [style*="background:"]:is([style*=";color:#"], [style*=";color:var(--text-primary-color)"], [style*=";color:white"]) {
      --ic-strength: 0%; --ic-tint: 0%;
    }
    /* An icon in a round container: tint the container, not the glyph. */
    .bubble-icon-container > [data-ic], [style*="border-radius:50%"] > [data-ic] { --ic-tint: 0%; }
    .is-off, [data-ic-state="off"]:not([data-ic]) { --ic-strength: 45%; --ic-tint: 0%; }
    [data-ic-state="on"]:not([data-ic]) { --ic-tint: 32%; }
    .is-unavailable, .is-unavailable * { --ic-strength: 0%; }
    ${TINTS.map((c) => `
    .bubble-icon-container:has(> [data-ic="${c}"]) { --bubble-icon-color: ${hue(c)}; background-color: color-mix(in srgb, ${hue(c)} 18%, var(--bubble-icon-background-color, var(--soft-surface))) !important; }
    .is-on .bubble-icon-container:has(> [data-ic="${c}"]) { background-color: color-mix(in srgb, ${hue(c)} 32%, var(--bubble-icon-background-color, var(--soft-surface))) !important; }
    [style*="border-radius:50%"]:is([style*="background:rgba(127,127,127,"], [style*="background:var(--soft-surface)"]):has(> [data-ic="${c}"]:not([data-ic-state="off"], [data-ic-state="unavailable"])) { background: ${tint(c, '18%')} !important; }
    [style*="border-radius:50%"]:is([style*="background:rgba(127,127,127,"], [style*="background:var(--soft-surface)"]):has(> [data-ic="${c}"][data-ic-state="on"]) { background: ${tint(c, '32%')} !important; }`).join('')}
    .is-off .bubble-icon-container:has(> [data-ic]), .is-unavailable .bubble-icon-container:has(> [data-ic]) {
      background-color: var(--bubble-icon-background-color, var(--soft-surface)) !important;
    }`);

  const categorize = (icon) => {
    const name = String(icon || '').replace(/^mdi:/, '');
    if (!name || name.includes('/')) return '';
    for (const [category, pattern] of RULES) if (pattern.test(name)) return category;
    return '';
  };
  const inStatefulWidget = (element) => {
    for (let node = element, depth = 0; node && depth < 4; depth++) {
      const host = node.getRootNode?.()?.host;
      if (!host) return false;
      if (STATEFUL.has(host.localName)) return true;
      node = host;
    }
    return false;
  };
  const adopt = (root, sheet) => {
    if (root && !root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  };
  const colour = (icon) => {
    // An author's data-ic (written in a card's HTML) wins; data-ic="" opts out.
    if (icon.hasAttribute('data-ic') && !icon._neumorphismIc) {
      if (!icon.getAttribute('data-ic')) return;
    } else {
      const skip = inStatefulWidget(icon) || CHROME.has(icon.getRootNode?.()?.host?.localName);
      const category = skip ? '' : categorize(icon.icon);
      icon._neumorphismIc = true;
      if (!category) {
        icon.removeAttribute('data-ic');
        return;
      }
      icon.setAttribute('data-ic', category);
    }
    adopt(icon.shadowRoot, iconSheet);
    for (let node = icon, depth = 0; depth < 6; depth++) {
      const root = node.getRootNode();
      if (!(root instanceof ShadowRoot)) break;
      adopt(root, rootSheet);
      node = root.host;
    }
  };
  // Icons drawn before this module loaded (it loads with the dashboard, after
  // the first cards may have rendered).
  const sweep = (root) => {
    for (const element of root.querySelectorAll('*')) {
      if (element.localName === 'ha-icon' && element.icon && !element._neumorphismIc) colour(element);
      if (element.shadowRoot) sweep(element.shadowRoot);
    }
  };
  customElements.whenDefined('ha-icon').then((ElementClass) => {
    const proto = ElementClass?.prototype;
    if (!proto) return;
    const updated = proto.updated;
    proto.updated = function (changed) {
      updated?.call(this, changed);
      if (changed?.has?.('icon')) colour(this);
    };
    if (typeof document.querySelectorAll === 'function') {
      sweep(document);
      setTimeout(() => sweep(document), 3000);
    }
  });
})();
