"""The empty niche of /olchash, ready to be measured.

    npx tsx scripts/render/olchash/scene.ts scene.json
    python scripts/render/olchash/olchash.py scene.json <out.png> wide|tall [samples] [scale %]

Walls, beam, skirting and socket stand where scene.json says. The page draws its
dimension lines over the picture from the same numbers.
"""

import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import bpy  # noqa: E402

from xb import materials as mat, room  # noqa: E402
from xb.base import MM, box, lathe, link, mesh_object, p, soften, tube  # noqa: E402

source, out, view_name = sys.argv[1:4]
samples = int(sys.argv[4]) if len(sys.argv) > 4 else 96
percent = int(sys.argv[5]) if len(sys.argv) > 5 else 100
data = json.loads(Path(source).read_text())
niche, cam, view = data["niche"], data["camera"], data["views"][view_name]
DEPTH, TOP = niche["depth"], niche["ceiling"]


def along(at, value, here):
    i = 0 if here < at[1] else 1
    return value[i] + (value[i + 1] - value[i]) * (here - at[i]) / (at[i + 1] - at[i])


def right_wall(y):
    return along(niche["widthsAt"], niche["widths"], y)


def beam(x):
    return along(niche["heightsAt"], niche["heights"], x)


def prism(name, corners, z0, z1, material):
    """A polygon in the plane of the wall, pushed from z0 to z1."""
    n = len(corners)
    v = [p(x, y, z0) for x, y in corners] + [p(x, y, z1) for x, y in corners]
    f = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return mesh_object(name, v, f, material)


class Place(room.Room):
    def shell(self):
        wall, trim = self.wall_paint(), mat.plain("trim", self.style["trim"], 0.45)
        x0, x1, z1, t = self.x0, self.x1, self.z1, 160
        box("back", -300, 0, -t, x1 + 300, TOP, t, wall, 0)
        box("front", x0 - t, 0, z1, x1 - x0 + 2 * t, TOP, t, wall, 0)
        box("ceiling", x0 - t, TOP, -t, x1 - x0 + 2 * t, t, z1 + 2 * t, mat.paint(self.style["ceiling"]), 0)
        box("side", x1, 0, 0, t, TOP, z1, wall, 0)
        soften(prism("left pier", [(x0 - 1, 0), (0, 0), (0, TOP), (x0 - 1, TOP)], -1, DEPTH, wall), 3)
        low, mid, high = niche["widthsAt"]
        edge = [(right_wall(y), y) for y in (0, low, mid, high, TOP)]
        soften(prism("right pier", [(x1 + 1, 0), (x1 + 1, TOP), *reversed(edge)], -1, DEPTH, wall), 3)
        prism("beam", [(-2, TOP + 2), *[(x, beam(x)) for x in (-2, *niche["heightsAt"], right_wall(high) + 2)], (right_wall(high) + 2, TOP + 2)], -1, DEPTH - 2, wall)
        h, d = niche["skirting"]["height"], niche["skirting"]["depth"]
        right = right_wall(h / 2)
        for name, *where in (
            ("skirting back", 0, 0, 0, right, h, d),
            ("skirting left in", 0, 0, d, d, h, DEPTH - d),
            ("skirting right in", right - d, 0, d, d, h, DEPTH - d),
            ("skirting left", x0, 0, DEPTH, -x0 + d, h, d),
            ("skirting right", right - d, 0, DEPTH, x1 - right + d, h, d),
        ):
            box(name, *where, trim, 3)

    def windows(self):
        super().windows()

    def build(self):
        self.shell()
        self.floor()
        self.windows()
        self.lights()
        self.socket()
        self.tape()
        self.radiator_pipe()

    def socket(self):
        s = niche["socket"]
        x, y, size = s["x"], s["y"], s["size"]
        white = mat.plain("socket", "#f6f5f1", 0.32)
        box("socket", x - size / 2, y - size / 2, 0, size, size, 9, white, 3, 3)
        ring = [(x + 27 * math.cos(a), y + 27 * math.sin(a), 9.5) for a in [i * math.tau / 48 for i in range(48)]]
        tube("socket ring", ring, 2.2, white, closed=True)
        well = mat.plain("socket well", "#d9d7d0", 0.5)
        lathe_disc(x, y, 9.4, 25, well)
        for side in (-9.5, 9.5):
            lathe_disc(x + side, y, 9.9, 3, mat.plain("socket hole", "#1c1b1a", 0.8))

    def tape(self):
        """A tape measure across the floor of the niche, its case against the right wall."""
        z, y = 420, 1.2
        yellow = mat.plain("tape blade", "#e9b52f", 0.35)
        right = right_wall(0) - niche["skirting"]["depth"]
        left = niche["skirting"]["depth"]
        box("blade", left, y, z - 12, right - left - 66, 0.6, 24, yellow, 0)
        ink = mat.plain("tape ink", "#1f1d1a", 0.6)
        for mm in range(10, int(right - left) - 70, 10):
            long = 15 if mm % 100 == 0 else 9 if mm % 50 == 0 else 5
            box("tick", left + mm, y + 0.6, z - 12, 1.1, 0.15, long, ink, 0)
        case = box("case", right - 72, 0, z - 24, 70, 68, 44, mat.plain("tape case", "#26292d", 0.55), 11, 5)
        case.name = "case"
        side = mat.plain("tape side", "#e9b52f", 0.4)
        disc = lathe("case disc", [(0, 0), (22, 0), (23, 0.6), (22, 1.6), (0, 1.6)], side, (0, 0, 0))
        disc.rotation_euler = (math.radians(90), 0, 0)
        disc.location = p(right - 37, 36, z + 20)

    def radiator_pipe(self):
        """Pencil and folded note on the floor: somebody is about to write the numbers down."""
        paper = mat.plain("note", "#fbfaf5", 0.8)
        note = box("note", 0, 0, 0, 148, 1.0, 210, paper, 0)
        note.rotation_euler = (0, 0, math.radians(-17))
        note.location = p(560, 0.5, 700)
        pencil = [(690, 5.5, 860), (850, 5.5, 800)]
        tube("pencil", pencil, 3.8, mat.plain("pencil", "#2b59e0", 0.4))


def lathe_disc(x, y, z, r, material):
    ring = [p(x + r * math.cos(i * math.tau / 40), y + r * math.sin(i * math.tau / 40), z) for i in range(40)]
    return mesh_object("disc", ring, [tuple(range(40))], material)


bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
s.render.resolution_x, s.render.resolution_y = view["width"], view["height"]
s.render.resolution_percentage = percent
c = s.cycles
c.device, c.samples, c.seed = "CPU", samples, 7
c.use_adaptive_sampling, c.adaptive_threshold = True, 0.02
c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 10, 6, 4
c.sample_clamp_indirect = 6
c.caustics_reflective = c.caustics_refractive = False
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
s.render.dither_intensity = 1.0

place = Place({
    "stage": {"style": "light", "window": "left", "niche": True, "floor": []},
    "seed": 11,
    "kind": "wardrobe",
    "size": {"w": niche["widths"][1], "h": niche["heights"][1], "d": DEPTH},
    "camera": {"at": [cam["x"], cam["y"], cam["z"]]},
})
place.x0, place.x1, place.top = -3300, 2650, TOP
place.build()

lens = bpy.data.cameras.new("camera")
lens.sensor_width, lens.sensor_fit = 36, "HORIZONTAL"
wide = view["right"] - view["left"]
tall = wide * view["height"] / view["width"]
lens.lens = 36 * (cam["z"] - DEPTH) / wide
lens.shift_x = ((view["left"] + view["right"]) / 2 - cam["x"]) / wide
lens.shift_y = (view["bottom"] + tall / 2 - cam["y"]) / wide
lens.clip_start, lens.clip_end = 0.02, 100
eye = link(bpy.data.objects.new("camera", lens))
eye.location = p(cam["x"], cam["y"], cam["z"])
eye.rotation_euler = (math.radians(90), 0, 0)
s.camera = eye
s.render.filepath = str(Path(out).resolve())
bpy.ops.render.render(write_still=True)
