"""Run: python3 -m pip install pyyaml tinycss2 && python3 tests/check_theme.py."""
import json
import math
import re
from pathlib import Path

import tinycss2
import yaml

ROOT = Path(__file__).resolve().parents[1]


class UniqueLoader(yaml.SafeLoader):
    """Reject duplicate keys instead of silently discarding theme settings."""


def mapping(loader, node):
    # `<<: *anchor` merges are allowed (the colour variants reuse Neumorphism);
    # an explicit key may override a merged one, but never repeat another explicit key.
    explicit = len([k for k, _ in node.value if k.tag != "tag:yaml.org,2002:merge"])
    loader.flatten_mapping(node)
    first_explicit = len(node.value) - explicit
    result, seen = {}, set()
    for index, (key_node, value_node) in enumerate(node.value):
        key = loader.construct_object(key_node)
        if index >= first_explicit:
            assert key not in seen, f"Duplicate key {key!r}, line {key_node.start_mark.line + 1}"
            seen.add(key)
        result[key] = loader.construct_object(value_node)
    return result


UniqueLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, mapping)


def load(text):
    return yaml.load(text, Loader=UniqueLoader)


def luminance(color):
    rgb = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    rgb = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb]
    return sum(c * weight for c, weight in zip(rgb, (.2126, .7152, .0722)))


def contrast(a, b):
    light, dark = sorted((luminance(a), luminance(b)), reverse=True)
    return (light + .05) / (dark + .05)


# Ink follows fill (theme card-mod rule + frontend/neumorphism-press.js): on a
# fill of OKLab lightness above INK_SPLIT, a deep shade of the fill's hue
# (lightness INK_DARK, INK_CHROMA of its chroma); below it, white. A
# see-through fill is judged over the card (soft-surface-lightness).
INK_DARK, INK_SPLIT, INK_CHROMA = 0.22, 0.58, 0.3
BASE_L = "var(--soft-surface-lightness, 0.3)"
INK_L = f"clamp({INK_DARK}, ({INK_SPLIT} - (l * alpha + (1 - alpha) * {{base}})) * 1000, 1)"
INK_C = f"clamp(0, (l * alpha + (1 - alpha) * {{base}} - {INK_SPLIT}) * 1000, c * {INK_CHROMA}) h / 1)"
# Variables a card sets on its own elements, not theme tokens.
CARD_HOOKS = {"soft-fill"}
# Home Assistant's state colours and common card fills the ink must handle.
FILLS = ("#ffc107", "#ff9800", "#ff6f22", "#4caf50", "#f44336", "#2196f3", "#03a9f4", "#00bcd4", "#009688",
         "#926bc7", "#6e41ab", "#3f51b5", "#e91e63", "#cddc39", "#ffeb3b", "#9e9e9e", "#795548",
         "#22c55e", "#ef4444", "#3b82f6", "#f59e0b", "#ffffff", "#000000")


def srgb_linear(c):
    return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4


def oklch(rgb):
    r, g, b = (srgb_linear(c / 255) for c in rgb)
    lms = (.4122214708 * r + .5363325363 * g + .0514459929 * b, .2119034982 * r + .6806995451 * g + .1073969566 * b,
           .0883024619 * r + .2817188376 * g + .6299787005 * b)
    l_, m_, s_ = (v ** (1 / 3) for v in lms)
    lightness = .2104542553 * l_ + .7936177850 * m_ - .0040720468 * s_
    a = 1.9779984951 * l_ - 2.4285922050 * m_ + .4505937099 * s_
    b_ = .0259040371 * l_ + .7827717662 * m_ - .8086757660 * s_
    return lightness, math.hypot(a, b_), math.atan2(b_, a)


def from_oklch(lightness, chroma, hue):
    a, b = chroma * math.cos(hue), chroma * math.sin(hue)
    l_, m_, s_ = (lightness + .3963377774 * a + .2158037573 * b) ** 3, (lightness - .1055613458 * a - .0638541728 * b) ** 3, \
        (lightness - .0894841775 * a - 1.2914855480 * b) ** 3
    rgb = (4.0767416621 * l_ - 3.3077115913 * m_ + .2309699292 * s_, -1.2684380046 * l_ + 2.6097574011 * m_ - .3413193965 * s_,
           -.0041960863 * l_ - .7034186147 * m_ + 1.7076147010 * s_)
    out = [min(1, max(0, c)) for c in rgb]
    out = [12.92 * c if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055 for c in out]
    return "#" + "".join(f"{round(c * 255):02x}" for c in out)


def ink(fill, base_l):
    """The CSS formula, for an rgba()/hex fill over a card of OKLab lightness base_l."""
    m = re.fullmatch(r"rgba\((\d+), ?(\d+), ?(\d+), ?([\d.]+)\)", fill)
    rgb, alpha = ([int(x) for x in m.groups()[:3]], float(m[4])) if m else ([int(fill[i:i + 2], 16) for i in (1, 3, 5)], 1)
    lightness, chroma, hue = oklch(rgb)
    seen = lightness * alpha + (1 - alpha) * base_l
    return from_oklch(max(INK_DARK, min((INK_SPLIT - seen) * 1000, 1)), max(0, min((seen - INK_SPLIT) * 1000, chroma * INK_CHROMA)), hue)


def check_css(css):
    for rule in tinycss2.parse_stylesheet(css, skip_whitespace=True, skip_comments=True):
        assert rule.type != "error", rule
        if rule.type == "at-rule" and rule.content:
            check_css(tinycss2.serialize(rule.content))
        elif rule.type == "qualified-rule":
            for declaration in tinycss2.parse_declaration_list(rule.content, skip_whitespace=True, skip_comments=True):
                assert declaration.type != "error", declaration


def check_styles(value):
    if isinstance(value, dict):
        for child in value.values():
            check_styles(child)
    else:
        assert isinstance(value, str)
        check_css(value)


files = list((ROOT / "themes").glob("*.yaml"))
assert len(files) == 1, "HACS must manage one theme file"
themes = load(files[0].read_text())
assert list(themes)[0] == "Neumorphism"
assert all(name == "Neumorphism" or name.startswith("Neumorphism ") for name in themes)
assert json.loads((ROOT / "hacs.json").read_text())["name"] == "Neumorphism"
base = themes["Neumorphism"]
palette_keys = set(base["modes"]["light"])
# Gradient variants: see-through soft surfaces over a gradient page; menus,
# dialogs and pop-ups get their own solid surface.
GRADIENT = {"Neumorphism Ember", "Neumorphism Sunset", "Neumorphism Aurora"}
GRADIENT_PALETTE = {"lovelace-background", "primary-background-color", "secondary-background-color",
                    "ha-card-background", "card-background-color", "ha-dialog-surface-background",
                    "paper-listbox-background-color", "ha-color-surface-default", "clear-background-color",
                    "sidebar-background-color", "bubble-pop-up-main-background-color", "mdc-theme-surface",
                    "soft-popup-surface", "soft-popup-image", "soft-gradient-veil"}
# Live knobs (frontend/neumorphism-press.js) for the gradient variants. The
# variants read them with as-designed fallbacks: card fill 0% and gradient 100%.
CARD = re.compile(r"color-mix\(in srgb, var\(--card-background-color\) var\(--neumorphism-card-fill, 0%\), (rgba\([^)]*\))\)")
VEIL = "color-mix(in srgb, var(--primary-background-color) calc(100% - var(--neumorphism-gradient, 100%)), transparent)"
VEILED = "linear-gradient(var(--soft-gradient-veil), var(--soft-gradient-veil)), "
KNOB_STEPS = (0, 0.5, 1)


def flatten(color, under):
    """Blend an rgba() colour over a solid hex one."""
    m = re.fullmatch(r"rgba\((\d+), ?(\d+), ?(\d+), ?([\d.]+)\)", color)
    if not m:
        return color
    a = float(m[4])
    base = [int(under[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(a * int(c) + (1 - a) * b):02x}" for c, b in zip(m.groups()[:3], base))


def mix(a, b, t):
    """t of hex colour a over hex colour b."""
    return "#" + "".join(f"{round(t * int(a[i:i + 2], 16) + (1 - t) * int(b[i:i + 2], 16)):02x}" for i in (1, 3, 5))


def check_knobs(name, mode, palette):
    """The knobs never make text harder to read than the variant as designed.

    The page is modelled by the stops of the variant's base linear gradient;
    radial glows are corner decoration and stay out of the model. Strength s
    lays the page colour over the gradient at 1 - s (the veil); card opacity f
    mixes the solid card colour into the see-through surface. At every knob
    step, text on cards (and on recessed wells in them) keeps 4.5:1, or at
    least the contrast it has as designed (s = 100%, f = 0%); body text on
    cards always keeps 4.5:1.
    """
    surface = CARD.fullmatch(palette["soft-surface"])
    assert surface and palette["ha-card-background"] == palette["soft-surface"], (name, mode, "card knob")
    assert palette["soft-gradient-veil"] == VEIL, (name, mode)
    for key in ("lovelace-background", "soft-popup-image"):
        assert palette[key].startswith(VEILED), (name, mode, key)
    page, solid = palette["primary-background-color"], palette["card-background-color"]
    base = palette["lovelace-background"].rsplit("linear-gradient(", 1)[1]
    stops = re.findall(r"#[0-9a-fA-F]{6}", base)
    assert stops, (name, mode, "no gradient stops")

    def ratios(s, f, stop):
        card = mix(solid, flatten(surface[1], mix(stop, page, s)), f)
        out = {}
        for text in ("primary-text-color", "secondary-text-color", "primary-color", "error-color",
                     "warning-color", "success-color", "info-color"):
            out[text, "card"] = contrast(palette[text], card)
            out[text, "recess"] = contrast(palette[text], flatten(palette["soft-recess"], card))
        for text in ("primary-text-color", "secondary-text-color"):
            out[text, "active"] = contrast(palette[text], flatten(palette["soft-active-surface"], card))
        out["soft-control-edge", "card"] = contrast(palette["soft-control-edge"], card)
        return out

    worst = 99
    for stop in stops:
        designed = ratios(1, 0, stop)
        for s in KNOB_STEPS:
            for f in KNOB_STEPS:
                for (text, under), ratio in ratios(s, f, stop).items():
                    need = 3 if text == "soft-control-edge" else 4.5
                    body = text in ("primary-text-color", "secondary-text-color") and under == "card"
                    floor = need if body else min(need, designed[text, under] - 0.005)
                    assert ratio >= floor, (name, mode, f"gradient {s:.0%}", f"card {f:.0%}", stop, text, under, ratio)
                    if text != "soft-control-edge":
                        worst = min(worst, ratio)
    print(f"{mode}: knobs (gradient x card opacity over {len(stops)} stops) never lower contrast; min {worst:.2f}:1")


for name, theme in themes.items():
    print(f"[{name}]")
    assert theme["card-mod-theme"] == name, f"{name}: card-mod-theme must repeat the theme name"
    assert not any(key.endswith("-yaml") for key in theme), "Avoid the broken card-mod 4.2.1 YAML bootstrap"
    # Variants change only the palette; material and card-mod rules stay shared.
    assert {k: v for k, v in theme.items() if k not in ("modes", "card-mod-theme")} == \
        {k: v for k, v in base.items() if k not in ("modes", "card-mod-theme")}, name
    assert set(theme["modes"]) == {"light", "dark"}
    extra = GRADIENT_PALETTE if name in GRADIENT else set()
    assert set(theme["modes"]["light"]) == set(theme["modes"]["dark"]) == palette_keys | extra, name
  
    for mode, palette in theme["modes"].items():
        if name in GRADIENT:
            check_knobs(name, mode, palette)
            # As designed (knobs at their fallbacks): the plain see-through surface.
            palette = palette | {"soft-surface": CARD.fullmatch(palette["soft-surface"])[1]}
            page = palette["primary-background-color"]
            palette = {k: flatten(v, flatten(palette["soft-surface"], page)) if k != "soft-surface" else flatten(v, page)
                       for k, v in palette.items()}
        merged = {k: v for k, v in theme.items() if k != "modes"} | palette
        assert all(isinstance(v, str) for v in merged.values()), "Theme values must be strings"
        # Resolve the entire variable graph so undefined private tokens and cycles fail.
        def resolve(key, trail=()):
            assert key not in trail, f"Variable cycle: {trail + (key,)}"
            def replace(match):
                target = match[1]
                assert not target.startswith("soft-") or target in merged or target in CARD_HOOKS, target
                return resolve(target, trail + (key,)) if target in merged else match[0]
            return re.sub(r"var\(--([\w-]+)\)", replace, merged[key])
        for key in merged:
            resolve(key)
        ratios = []
        for text in ("primary-text-color", "secondary-text-color", "primary-color", "error-color", "warning-color", "success-color", "info-color"):
            for background in ("soft-surface", "soft-recess"):
                ratio = contrast(palette[text], palette[background])
                assert ratio >= 4.5, (mode, text, background, ratio)
                ratios.append(ratio)
        # Icon palette (non-text graphics, WCAG 1.4.11): on and off hues reach 3:1.
        icons = [contrast(palette[key], palette[background]) for key in palette if key.startswith("ic-")
                 for background in ("soft-surface", "soft-recess")]
        assert icons and min(icons) >= 3, (name, mode, "icon palette", min(icons))
        assert contrast(palette["text-primary-color"], palette["primary-color"]) >= 4.5
        for text in ("primary-text-color", "secondary-text-color"):
            assert contrast(palette[text], palette["soft-active-surface"]) >= 4.5
        assert contrast(palette["soft-control-edge"], palette["soft-surface"]) >= 3
        # Ink on fills: the accent, the (see-through) active surface, and every
        # state colour reach 4.5:1 or within 0.3 of the better of white and
        # the theme's own on-accent ink.
        raw = theme["modes"][mode]
        base_l = float(raw["soft-surface-lightness"])
        assert abs(base_l - oklch([int(palette["soft-surface"][i:i + 2], 16) for i in (1, 3, 5)])[0]) <= .02, (name, mode, "soft-surface-lightness")
        inks = [contrast(ink(raw["primary-color"], base_l), palette["primary-color"]),
                contrast(ink(raw["soft-active-surface"], base_l), palette["soft-active-surface"])]
        assert min(inks) >= 4.5, (name, mode, "ink on accent / active surface", inks)
        for fill in FILLS:
            best = max(contrast("#ffffff", fill), contrast(palette["text-primary-color"], fill))
            assert contrast(ink(fill, base_l), fill) >= min(4.5, best - .3), (name, mode, fill)
        # Custom cards' own text colours, capped at soft-text-max-lightness.
        cap = float(raw["soft-text-max-lightness"])
        if mode == "dark":
            assert cap == 1, (name, "dark mode leaves card colours alone")
        else:
            for colour in FILLS + ("#16a34a", "#6fd08c", "#c2bcb6", "#efe6dc", "#7cc7ff", "#ffcf94"):
                lightness, chroma, hue = oklch([int(colour[i:i + 2], 16) for i in (1, 3, 5)])
                capped = from_oklch(min(lightness, cap), chroma, hue)
                for background in ("soft-surface", "soft-recess"):
                    assert contrast(capped, palette[background]) >= 4.5, (name, mode, colour, background)
        print(f"{mode}: text/status contrast >= {min(ratios):.2f}:1; icons >= {min(icons):.2f}:1; on-accent, ink-on-fill ({min(inks):.2f}:1) and control edges pass")

# The ink formula is written out in the theme's card-mod rule and in the press
# module; both must match the model above.
card_css = base["card-mod-card"]
for fill in ("var(--soft-fill)", "var(--bubble-sub-button-light-background-color, var(--bubble-accent-color, var(--bubble-default-color)))"):
    assert f"oklch(from {fill} {INK_L.format(base=BASE_L)} {INK_C.format(base=BASE_L)}" in card_css, fill
press = (ROOT / "frontend" / "neumorphism-press.js").read_text()
assert f"const BASE_L = '{BASE_L}';" in press
assert INK_L.format(base="${BASE_L}") in press and INK_C.format(base="${BASE_L}") in press
print("Ink-on-fill formula: theme card-mod rule and press module match the model")

for key, value in theme.items():
    if key.startswith("card-mod-") and key != "card-mod-theme":
        check_styles(load(value) if key.endswith("-yaml") else value)
for path in (ROOT / "examples").glob("*.yaml"):
    load(path.read_text())

original = ROOT / "lovelace.yaml"
copy = ROOT / "lovelace.neumorphic.yaml"
if original.exists() and copy.exists():
    before, after = load(original.read_text()), load(copy.read_text())
    assert len(before["views"]) == len(after["views"])
    for old, new in zip(before["views"], after["views"]):
        assert new["theme"] == "Neumorphism"
        assert new["background"] == "var(--lovelace-background)"
        old.pop("background", None)
        old.pop("theme", None)
        new.pop("background")
        new.pop("theme")
    assert before == after, "Dashboard content/actions changed"
    print("Dashboard copy: only the two view themes/backgrounds changed")
print("PASS: theme YAML, CSS syntax, variable graph, palettes, HACS layout, and examples")
