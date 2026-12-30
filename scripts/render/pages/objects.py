"""Pictures of real things for the plain pages.

    python scripts/render/pages/objects.py edges|table|table-phone <out.png> [samples] [scale %]

edges: LDSP and MDF side by side, sawn edge to the viewer, a strip of banding half peeled (/savollar).
table: an oak table from above with room for a sheet of paper in the middle (/aloqa).
table-phone: the same things in a low strip, for the top of a phone screen.
Textures are painted by scripts/render/textures.py.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

from xb import boards, materials as mat, swatch  # noqa: E402
from xb.base import MM, box, grid, lathe, link, p, srgb, tube  # noqa: E402

view, out = sys.argv[1:3]
samples = int(sys.argv[3]) if len(sys.argv) > 3 else 96
percent = int(sys.argv[4]) if len(sys.argv) > 4 else 100

bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene


def board(name, finish, x, y, z, w, h, d, grain="x", banded=(), turn=0.0, bevel=0.5):
    """One board, turned around its own middle by `turn` degrees."""
    piece = {"id": name, "name": name, "finish": finish, "grain": grain, "x": -w / 2, "y": 0, "z": -d / 2, "w": w, "h": h, "d": d, "offset": [0, 0, 0], "banded": list(banded)}
    obj = boards.board(piece, bevel)
    obj.location = p(x + w / 2, y, z + d / 2)
    obj.rotation_euler = (0, 0, math.radians(turn))
    return obj


def camera(at, target, lens, f_stop=None):
    data = bpy.data.cameras.new("camera")
    data.sensor_width, data.lens, data.clip_start = 36, lens, 0.01
    eye = link(bpy.data.objects.new("camera", data))
    eye.location = p(*at)
    way = Vector(p(*target)) - eye.location
    eye.rotation_mode = "QUATERNION"
    eye.rotation_quaternion = way.to_track_quat("-Z", "Y")
    if f_stop:
        data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, way.length, f_stop
    s.camera = eye


def area(at, target, w, h, energy, color):
    data = bpy.data.lights.new("area", "AREA")
    data.shape, data.size, data.size_y, data.energy, data.color = "RECTANGLE", w, h, energy, srgb(color)[:3]
    lamp = link(bpy.data.objects.new("area", data))
    lamp.location = p(*at)
    lamp.rotation_mode = "QUATERNION"
    lamp.rotation_quaternion = (Vector(p(*target)) - lamp.location).to_track_quat("-Z", "Y")
    lamp.visible_camera = False


def pencil(a, b, color):
    a, b = Vector(a), Vector(b)
    way = (b - a).normalized()
    tube("pencil", [tuple(a), tuple(b)], 3.7, mat.plain(f"pencil {color}", color, 0.35), resolution=1)
    tube("pencil wood", [tuple(b), tuple(b + way * 17)], 3.6, mat.plain("pencil wood", "#d9b483", 0.7), radii=[1, 0.32])
    tube("pencil lead", [tuple(b + way * 17), tuple(b + way * 22)], 1.15, mat.plain("lead", "#33343a", 0.4), radii=[1, 0.2])


def edges():
    s.render.resolution_x, s.render.resolution_y = 1920, 1080
    swatch.build({"pieces": [{"finish": "ldsp-oak"}]})
    board("ldsp", "ldsp-oak", -268, 0, -150, 250, 18, 300, grain="z")
    board("ldsp top", "ldsp-white", -248, 18, -190, 250, 18, 290, grain="z", turn=3)
    board("mdf", "mdf-film-matte", 26, 0, -150, 250, 18, 300, grain="z", turn=-2)
    board("mdf top", "mdf-film-oak", 40, 18, -186, 240, 18, 290, grain="z", turn=2)

    def strip(i, j):
        """Banding on the front edge of the lower board, lifted at its free end."""
        run, flat = i / 60 * 330, 150
        x, z = run, 0.0
        if run > flat:
            a = (run - flat) / 95
            x, z = flat + 87 * math.sin(a), 74 * (1 - math.cos(a))
        return (-268 + x, 0.2 + 18.6 * j, 150.6 + z)

    ribbon = grid("banding", 61, 2, strip, mat.finish("ldsp-oak"), uv_mm=(0.03, 0.12))
    thick = ribbon.modifiers.new("thick", "SOLIDIFY")
    thick.thickness, thick.offset = 1.0 * MM, 0
    camera((60, 300, 760), (-4, 2, 40), 55, f_stop=16)
    s.view_settings.exposure = 0.35


def tabletop(chips, handle, black, blue, tape, blade):
    every = ("x-", "x+", "y-", "y+", "z-", "z+")
    for i in range(8):
        board(f"plank{i}", "worktop-oak", -900, -30, -560 + i * 160, 1800, 30, 159.4, banded=every, bevel=0.8)
    for i, (finish, x, z, turn) in enumerate(chips):
        board(f"chip{i}", finish, x, 0, z, 118, 16, 84, turn=turn, bevel=0.7)
    pencil(*blue, "#2b59e0")
    pencil(*black, "#26292d")
    # A tape measure with some blade pulled out.
    x, z = tape
    case, yellow, ink = mat.plain("case", "#26292d", 0.5), mat.plain("blade", "#e9b52f", 0.35), mat.plain("ink", "#1f1d1a", 0.6)
    box("case", x, 0, z, 74, 34, 78, case, 12, 5)
    lathe("disc", [(0, 0), (24, 0), (25, 0.7), (24, 1.8), (0, 1.8)], yellow, (x + 37, 33.6, z + 40))
    box("blade", x + 53, 3, z + 78, 19, 0.5, blade, yellow, 0)
    for mm in range(6, blade - 4, 10):
        box("tick", x + 53, 3.5, z + 78 + mm, 13 if mm % 50 == 6 else 7, 0.15, 1.0, ink, 0)
    box("hook", x + 51.5, 0.5, z + 77 + blade, 22, 6, 1.6, mat.metal("hook", "#c3c7cb", 0.3), 0)
    dark = mat.metal("handle", "#34363a", 0.36)
    (x0, z0), (x1, z1) = handle
    tube("handle", [(x0, 14, z0), (x1, 14, z1)], 5, dark, resolution=8)
    for t in (0.14, 0.86):
        a, b = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
        tube("handle foot", [(a, 0, b), (a, 14, b)], 4.4, dark)
    world = bpy.data.worlds.new("day")
    world.use_nodes = True
    node = world.node_tree.nodes["Background"]
    node.inputs[0].default_value, node.inputs[1].default_value = srgb("#e8edf2"), 0.5
    s.world = world
    area((-1500, 1100, -900), (0, 0, 0), 0.7, 0.9, 62, "#fff0dc")
    s.view_settings.exposure = 0.45


def above(width_mm, z):
    """Camera that looks straight down and sees `width_mm` of the table."""
    camera((0, 2600, z), (0, 0, z), 36 * 2600 / width_mm)
    s.camera.rotation_mode = "XYZ"
    s.camera.rotation_euler = (0, 0, 0)


def table():
    s.render.resolution_x, s.render.resolution_y = 1920, 1500
    chips = [("ldsp-white", -520, -300, -9), ("ldsp-oak", -468, -196, 6), ("mdf-film-matte", -545, -96, -3), ("mdf-painted", -470, 6, 8), ("veneer-oak", 372, 206, -7)]
    tabletop(chips, ((-560, 190), (-420, 214)), ((-398, 4, 262), (-250, 4, 300)), ((400, 4, -250), (462, 4, -96)), (452, 20), 260)
    above(1150, 75)


def table_phone():
    s.render.resolution_x, s.render.resolution_y = 1200, 760
    chips = [("ldsp-white", -262, -150, -8), ("ldsp-oak", -128, -128, 5), ("mdf-film-matte", -250, -44, 4), ("mdf-painted", -112, -22, -6)]
    tabletop(chips, ((104, -110), (114, 20)), ((-250, 4, 92), (-90, 4, 78)), ((62, 4, -120), (52, 4, 40)), (150, -146), 170)
    above(560, 0)


{"edges": edges, "table": table, "table-phone": table_phone}[view]()
s.render.engine = "CYCLES"
s.render.resolution_percentage = percent
c = s.cycles
c.device, c.samples, c.seed = "CPU", samples, 7
c.use_adaptive_sampling, c.adaptive_threshold = True, 0.02
c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 8, 4, 4
c.caustics_reflective = c.caustics_refractive = False
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
s.render.dither_intensity = 1.0
s.render.filepath = str(Path(out).resolve())
bpy.ops.render.render(write_still=True)
