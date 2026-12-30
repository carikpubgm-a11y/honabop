"""Things of kitchens, desks and living rooms. Bought, not made by the workshop."""

import math

import bpy
import numpy as np

from . import materials as mat
from .base import MM, box, dice, lathe, mesh_object, p, soften, subdivide, tube
from .things import PROFILES, turned, uv_box, wood_box


def corner(thing):
    return tuple(thing[k] for k in "xyzwhd")


def black_glass():
    return mat.plain("black glass", "#0b0c0e", 0.06, specular=0.6)


def steel():
    return mat.steel()


def screen(thing, palette, extra):
    """Switched off: it only mirrors the room."""
    x, y, z, w, h, d = corner(thing)
    body = mat.plain("screen body", "#17181a", 0.4)
    box("screen back", x + w * 0.12, y + h * 0.12, z, w * 0.76, h * 0.7, d - 20, body, 6)
    box("screen rim", x, y, z + d - 22, w, h, 22, body, 3)
    box("screen glass", x + 5, y + 9, z + d - 2, w - 10, h - 14, 2.6, black_glass(), 0.5)


def soundbar(thing, palette, extra):
    x, y, z, w, h, d = corner(thing)
    box("soundbar", x, y + 4, z, w, h - 4, d, mat.cloth("#2b2c2e", 30, 0.1), 12, 4)


def laptop(thing, palette, extra):
    """Open, seen from the back or the side of the person sitting: keys towards the viewer."""
    x, y, z, w, h, d = corner(thing)
    alu = mat.metal("laptop", "#b9bbbd", 0.38)
    base = min(d, 225)
    zb = z + d - base
    box("laptop base", x, y, zb, w, 13, base, alu, 4, 3)
    keys = mat.plain("keys", "#1c1d1f", 0.6)
    box("keyboard", x + 22, y + 12.4, zb + 26, w - 44, 1.2, base * 0.46, keys, 0.4)
    box("pad", x + w * 0.32, y + 12.6, zb + base * 0.64, w * 0.36, 0.7, base * 0.28, mat.metal("pad", "#a9abad", 0.45), 0.3)
    lean = math.radians(14)
    tall = min(h - 12, 212) / math.cos(lean)
    before = set(bpy.data.objects)
    box("lid", x, y + 10, zb - 6, w, tall, 7, alu, 3, 3)
    box("glass", x + 5, y + 16, zb + 0.4, w - 10, tall - 12, 1.2, mat.plain("laptop glass", "#33383c", 0.22), 0.3)
    pivot = p(0, y + 10, zb)
    for obj in set(bpy.data.objects) - before:
        # Leans back, away from the keys.
        obj.rotation_euler[0] = -lean
        c, s = math.cos(-lean), math.sin(-lean)
        obj.location = (0, pivot[1] - (pivot[1] * c - pivot[2] * s), pivot[2] - (pivot[1] * s + pivot[2] * c))


def mug(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = corner(thing)
    r = min(w * 0.36, d / 2)
    clay = mat.ceramic(rng.choice(palette["clay"]))
    cx, cz = x + r, z + d / 2
    turned("mug", [(0, 0), (0.86, 0), (0.98, 0.06), (1, 0.5), (1, 1), (0.9, 1), (0.9, 0.2), (0, 0.12)], cx, y, cz, r, h, clay)
    lathe("coffee", [(0, h * 0.8), (r * 0.9, h * 0.8), (r * 0.9, h * 0.79)], mat.plain("coffee", "#2b1810", 0.12), (cx, y, cz), 32)
    arc = [(cx + r * 0.94 + r * 0.62 * math.sin(a), y + h * 0.52 + h * 0.3 * math.cos(a), cz) for a in np.linspace(0, math.pi, 14)]
    tube("handle", arc, 5, clay)


def pencils(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = corner(thing)
    r, cx, cz = min(w, d) / 2, x + w / 2, z + d / 2
    pot = h * 0.56
    turned("pot", [(0, 0), (0.95, 0), (1, 0.05), (1, 1), (0.92, 1), (0.92, 0.1), (0, 0.08)], cx, y, cz, r, pot, mat.ceramic(rng.choice(palette["clay"])))
    for _ in range(7):
        a = rng.uniform(0, 6.28)
        k = rng.uniform(0.2, 0.7) * r
        color = mat.plain(f"pencil {_}", ["#c9a063", "#2f3236", "#a9512f", "#5f7059"][_ % 4], 0.45)
        top = (cx + math.cos(a) * r * 0.85, y + rng.uniform(0.84, 1) * h, cz + math.sin(a) * r * 0.85)
        tube("pencil", [(cx - math.cos(a) * k, y + 8, cz - math.sin(a) * k), top], 3.4, color, resolution=1)


def cutout(x, y, z, w, h, d):
    """Opening through every worktop that meets this box."""
    cut = box("cutout", x, y, z, w, h, d, None, 0)
    for obj in list(bpy.data.objects):
        if obj.get("part") == "worktop":
            m = obj.modifiers.new("cutout", "BOOLEAN")
            m.operation, m.object, m.solver = "DIFFERENCE", cut, "EXACT"
            # After the corners are joined, before the edges are rounded.
            obj.modifiers.move(len(obj.modifiers) - 1, max(0, obj.modifiers.find("bevel")))
    cut.hide_render = cut.hide_viewport = True


def sink(thing, palette, extra):
    """Steel bowl let into the worktop, with a tall tap behind it."""
    x, y, z, w, h, d = corner(thing)
    deep = 185
    top = y + deep
    cutout(x + 9, y, z + 9, w - 18, deep + 60, d - 18)
    s = steel()
    t = 1.6
    for args in ((x, top, z, w, 1.6, 12), (x, top, z + d - 12, w, 1.6, 12), (x, top, z, 12, 1.6, d), (x + w - 12, top, z, 12, 1.6, d)):
        box("sink rim", *args, s, 0.6)
    for args in ((x + 10, y, z + 10, t, deep, d - 20), (x + w - 10 - t, y, z + 10, t, deep, d - 20), (x + 10, y, z + 10, w - 20, deep, t), (x + 10, y, z + d - 10 - t, w - 20, deep, t), (x + 10, y, z + 10, w - 20, t, d - 20)):
        box("sink bowl", *args, mat.basin(), 0.5)
    lathe("drain", [(0, 0), (44, 0), (45, 2), (30, 2.4), (0, 1)], mat.finish("metal-light"), (x + w / 2, y + t, z + d / 2), 32)
    tap(x + w / 2, top, z - 34, mat.finish("metal-light" if thing["seed"] % 3 else "metal-dark"))


def tap(x, y, z, metal):
    lathe("tap base", [(0, 0), (26, 0), (26, 6), (17, 9), (17, 60), (0, 60)], metal, (x, y, z), 32)
    r = 82
    bow = [(x, y + 50, z), (x, y + 270, z)] + [(x, y + 270 + r * math.sin(a), z + r - r * math.cos(a)) for a in np.linspace(0.15, math.pi, 18)] + [(x, y + 215, z + 2 * r)]
    tube("tap", bow, 11, metal)
    tube("tap lever", [(x + 14, y + 42, z), (x + 64, y + 60, z + 4)], 5.5, metal)


def hob(thing, palette, extra):
    x, y, z, w, h, d = corner(thing)
    box("hob", x, y, z, w, max(h, 5), d, black_glass(), 1.5)
    ring = mat.plain("hob ring", "#8d9093", 0.3)
    for kx, kz, r in ((0.27, 0.3, 90), (0.73, 0.3, 72), (0.27, 0.72, 72), (0.73, 0.72, 105)):
        circle = [(x + w * kx + r * math.cos(a), y + max(h, 5) + 0.05, z + d * kz + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 64, endpoint=False)]
        tube("ring", circle, 0.7, ring, closed=True, resolution=1)


def oven(thing, palette, extra):
    x, y, z, w, h, d = corner(thing)
    s = steel()
    panel = 92
    box("oven panel", x, y + h - panel, z, w, panel, d, s, 1.5)
    box("oven door", x, y, z, w, h - panel - 4, d, black_glass(), 2)
    # The pane inside the frame: a dim oven behind it, with the edges of two racks.
    pane = mat.plain("oven pane", "#2b2622", 0.05, specular=0.9)
    low, high = y + 55, y + h - panel - 105
    box("oven pane", x + 58, low, z + d - 0.4, w - 116, high - low, 1.1, pane, 0.4)
    rack = mat.plain("oven rack", "#4d4540", 0.3)
    for k in (0.36, 0.64):
        box("oven rack", x + 74, low + (high - low) * k, z + d + 0.6, w - 148, 3, 0.3, rack, 0)
    box("oven clock", x + w / 2 - 62, y + h - panel + 26, z + d, 124, 40, 0.8, black_glass(), 0.3)
    for k in (0.13, 0.25, 0.75, 0.87):
        knob = lathe("knob", [(0, 0), (19, 0), (18, 20), (0, 21)], s, (0, 0, 0), 32)
        knob.rotation_euler = (math.pi / 2, 0, 0)
        knob.location = p(x + w * k, y + h - panel / 2, z + d)
    bar_y = y + h - panel - 52
    tube("oven handle", [(x + 40, bar_y, z + d + 38), (x + w - 40, bar_y, z + d + 38)], 8, s)
    for bx in (x + 58, x + w - 58):
        tube("oven handle", [(bx, bar_y, z + d - 1), (bx, bar_y, z + d + 38)], 6, s)


def dishwasher(thing, palette, extra):
    x, y, z, w, h, d = corner(thing)
    s = steel()
    box("dishwasher door", x, y, z, w, h - 76, d, s, 2)
    box("dishwasher slit", x + 3, y + h - 78, z, w - 6, 10, d - 12, black_glass(), 0)
    box("dishwasher clock", x + w / 2 - 34, y + h - 48, z + d, 68, 24, 0.8, black_glass(), 0.3)
    for k in range(4):
        box("dishwasher button", x + w * 0.72 + k * 26, y + h - 42, z + d, 13, 13, 2.2, mat.metal("button", "#d4d6d7", 0.3), 1)
    box("dishwasher panel", x, y + h - 70, z, w, 70, d, s, 2)
    tube("dishwasher handle", [(x + 60, y + h - 120, z + d + 34), (x + w - 60, y + h - 120, z + d + 34)], 7, s)
    for bx in (x + 80, x + w - 80):
        tube("dishwasher handle", [(bx, y + h - 120, z + d - 1), (bx, y + h - 120, z + d + 34)], 5, s)


def hood(thing, palette, extra):
    x, y, z, w, h, d = corner(thing)
    s = steel()
    box("hood", x, y, z, w, h, d, s, 1.5)
    for k in range(4):
        box("hood button", x + w / 2 - 45 + k * 26, y + h / 2 - 5, z + d, 14, 10, 2.2, black_glass(), 1)
    mesh = mat.metal("filter", "#8d9092", 0.45)
    for k in (0, 1):
        box("filter", x + 30 + k * (w / 2 - 20), y - 1.2, z + 40, w / 2 - 44, 1.5, d - 80, mesh, 0.4)


def kettle(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = corner(thing)
    r = min(w * 0.36, d / 2 * 0.94)
    cx, cz = x + w * 0.44, z + d / 2
    skin = steel() if rng.random() < 0.5 else mat.plain("enamel", "#ded6c6", 0.22, coat=0.4)
    black = mat.plain("bakelite", "#1b1b1c", 0.5)
    lathe("kettle base", [(0, 0), (r * 1.02, 0), (r * 1.02, 16), (0, 16)], black, (cx, y, cz), 40)
    turned("kettle", [(0, 0), (0.96, 0), (1, 0.05), (0.96, 0.4), (0.74, 0.86), (0.66, 0.97), (0.3, 1.0), (0, 1.0)], cx, y + 17, cz, r, h * 0.82, skin)
    lathe("lid knob", [(0, 0), (9, 0), (12, 14), (0, 17)], black, (cx, y + 15 + h * 0.82, cz), 24)
    tube("spout", [(cx - r * 0.68, y + h * 0.6, cz), (cx - r * 0.98, y + h * 0.74, cz), (cx - r * 1.12, y + h * 0.82, cz)], 15, skin, radii=[1.2, 0.8, 0.55])
    tube("kettle handle", [(cx + r * 0.62, y + h * 0.84, cz), (cx + r * 1.2, y + h * 0.83, cz), (cx + r * 1.42, y + h * 0.62, cz), (cx + r * 1.3, y + h * 0.3, cz), (cx + r * 0.9, y + h * 0.25, cz)], 9, black)


def jars(thing, palette, extra):
    """Glass jars with grain and beans, cork lids."""
    rng = dice(thing["seed"])
    x, y, z, w, h, d = corner(thing)
    pane = mat.vessel()
    cork = mat.wood("floor-oak", 0.7)
    r = min(46, d / 2)
    cx = x + r
    fills = [("#e6d3a8", 0.9), ("#8a5432", 0.8), ("#d9cdb8", 0.95), ("#6d3b26", 0.7), ("#b9a25f", 0.9)]
    while cx + r <= x + w + 1:
        hh = h * rng.uniform(0.62, 1)
        color, rough = rng.choice(fills)
        cz = z + d / 2
        lathe("jar", [(0, 0), (r * 0.95, 0), (r, 4), (r, hh * 0.84), (r * 0.9, hh * 0.88)], pane, (cx, y, cz), 40)
        fill = hh * rng.uniform(0.45, 0.76)
        lathe("grain", [(0, 3), (r * 0.94, 3), (r * 0.94, fill), (0, fill + 3)], mat.plain(f"grain {color}", color, rough, 2.0), (cx, y, cz), 40)
        lathe("cork", [(0, hh * 0.86), (r * 0.94, hh * 0.86), (r * 0.94, hh), (0, hh)], cork, (cx, y, cz), 40)
        cx += 2 * r + rng.uniform(8, 18)


def boards(thing, palette, extra):
    """Two cutting boards leaning on the wall."""
    rng = dice(thing["seed"])
    x, y, z, w, h, d = corner(thing)
    for k, (bw, bh, wood) in enumerate(((w * 0.72, h, "floor-oak"), (w * 0.62, h * 0.74, "walnut"))):
        before = set(bpy.data.objects)
        base = z + 24 + k * 26 + d * 0.3
        bx = x + (w - bw) * (0 if k == 0 else 1)
        soften(wood_box("cutting board", bx, y, base, bw, bh, 18, mat.wood(wood, 0.5), 0, rng.random()), 5, 3)
        lean = math.radians(8)
        pivot = p(0, y, base)
        for obj in set(bpy.data.objects) - before:
            obj.rotation_euler[0] = -lean
            c, s = math.cos(-lean), math.sin(-lean)
            obj.location = (0, pivot[1] - (pivot[1] * c - pivot[2] * s), pivot[2] - (pivot[1] * s + pivot[2] * c))


def plates(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = corner(thing)
    r = min(w, d) / 2
    clay = mat.ceramic(rng.choice(palette["clay"]), 0.3)
    n = max(3, int(h / 13))
    for i in range(n):
        shape = [(0, 0), (r * 0.6, 0), (r * 0.64, 3), (r, 15), (r * 0.99, 17), (r * 0.62, 6), (0, 5)]
        lathe("plate", shape, clay, (x + w / 2 + rng.uniform(-2, 2), y + i * (h - 17) / max(1, n - 1), z + d / 2), 56)


def glasses(thing, palette, extra):
    x, y, z, w, h, d = corner(thing)
    pane = mat.vessel()
    r = min(36, d / 2)
    cx = x + r
    while cx + r <= x + w + 1:
        for cz in ([z + d - r, z + d - 3 * r - 8] if d > 4 * r + 10 else [z + d - r]):
            lathe("glass", [(0, 0), (r * 0.8, 0), (r * 0.84, 3), (r, h), (r * 0.93, h), (r * 0.78, 9), (0, 9)], pane, (cx, y, cz), 32)
        cx += 2 * r + 9


THINGS = {name: globals()[name] for name in ("screen", "soundbar", "laptop", "mug", "pencils", "sink", "hob", "oven", "dishwasher", "hood", "kettle", "jars", "boards", "plates", "glasses")}
