"""Run: python3 -m pip install pyyaml tinycss2 && python3 tests/check_theme.py."""
import json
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
GLASS_MATERIAL = {"lovelace-background", "ha-card-background", "ha-card-backdrop-filter",
                  "ha-card-border-color", "ha-card-box-shadow"}
GLASS_PALETTE = {"glass-milk", "glass-edge", "glass-glow", "glass-backdrop"}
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
    # Glass is the one material variant: it may also change the card surface.
    own = GLASS_MATERIAL if name == "Neumorphism Glass" else set()
    assert {k: v for k, v in theme.items() if k not in ("modes", "card-mod-theme", *own)} == \
        {k: v for k, v in base.items() if k not in ("modes", "card-mod-theme", *own)}, name
    assert set(theme["modes"]) == {"light", "dark"}
    extra = GLASS_PALETTE if name == "Neumorphism Glass" else GRADIENT_PALETTE if name in GRADIENT else set()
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
                assert not target.startswith("soft-") or target in merged, target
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
        assert contrast(palette["text-primary-color"], palette["primary-color"]) >= 4.5
        for text in ("primary-text-color", "secondary-text-color"):
            assert contrast(palette[text], palette["soft-active-surface"]) >= 4.5
        assert contrast(palette["soft-control-edge"], palette["soft-surface"]) >= 3
        if "glass-milk" in palette:
            surface = tuple(int(palette["soft-surface"][i:i + 2], 16) for i in (1, 3, 5))
            for r, g, b, a in re.findall(r"rgba\((\d+), (\d+), (\d+), ([\d.]+)\)", palette["glass-milk"]):
                a = float(a)
                pane = "#" + "".join(f"{round(a * int(c) + (1 - a) * s):02x}" for c, s in zip((r, g, b), surface))
                for text in ("primary-text-color", "secondary-text-color", "primary-color", "error-color"):
                    assert contrast(palette[text], pane) >= 4.5, (name, mode, text, pane)
        print(f"{mode}: text/status contrast >= {min(ratios):.2f}:1; on-accent and control edges pass")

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
