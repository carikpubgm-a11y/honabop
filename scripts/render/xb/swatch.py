"""Table for close-ups of materials: warm paper, raking daylight from the left."""

import bpy
from mathutils import Vector

from . import materials as mat
from .base import grid, link, mesh_object, p, srgb


def build(scene):
    paper = mat.plain("table", "#b3a28a", 0.85, 0.1, specular=0.2)

    def cove(i, j):
        # Floor that bends up into a background without an edge.
        import math

        x = -2600 + 5200 * j / 20
        t = i / 39
        if t < 0.5:
            return (x * 2.5, -0.4, 14000 - 14700 * (1 - (1 - 2 * t) ** 3))
        a = min(1, (t - 0.5) / 0.3) * math.pi / 2
        rest = max(0, (t - 0.8) / 0.2)
        return (x * 2.5, -0.4 + 500 * (1 - math.cos(a)) + 1800 * rest, -700 - 500 * math.sin(a))

    grid("table", 40, 21, cove, paper)
    world = bpy.data.worlds.new("day")
    world.use_nodes = True
    node = world.node_tree.nodes["Background"]
    node.inputs[0].default_value = srgb("#e8edf2")
    node.inputs[1].default_value = 0.35
    bpy.context.scene.world = world
    target = Vector(p(20, 130, 90))

    def area(name, at, w, h, energy, color):
        light = bpy.data.lights.new(name, "AREA")
        light.shape, light.size, light.size_y = "RECTANGLE", w, h
        light.energy, light.color = energy, srgb(color)[:3]
        lamp = link(bpy.data.objects.new(name, light))
        lamp.location = p(*at)
        lamp.rotation_mode = "QUATERNION"
        lamp.rotation_quaternion = (target - lamp.location).to_track_quat("-Z", "Y")
        lamp.visible_camera = False

    area("window", (-1700, 1150, 500), 0.35, 0.5, 40, "#fff1df")
    area("sky", (900, 1500, 1500), 1.6, 1.0, 9, "#e6eefa")
    # Something for glass and mirror to reflect: a tall bright window with a bar.
    for x in (-620, -200):
        mesh_object("pane", [p(x + a, b, 2600) for a, b in ((0, 100), (380, 100), (380, 1700), (0, 1700))], [(0, 1, 2, 3)], mat.light("#f4f7fb", 2.2))
    if scene["pieces"][0]["finish"] in ("mirror", "glass-alu"):
        from .things import PROFILES, turned

        # The mirror shows it twice, the glass lets it through.
        x, z = (-60, 105) if scene["pieces"][0]["finish"] == "mirror" else (-110, -120)
        turned("cup", PROFILES[1], x, 0, z, 46, 112, mat.ceramic("#a8644a"))
        window(scene["pieces"][0])
    bpy.context.scene.view_settings.exposure = 0.35


def window(piece):
    """Mirror and glass are only as good as what they see: they lean back a little and look at a window in a wall."""
    import math

    from mathutils import Matrix

    bpy.context.view_layer.update()
    # Glass throws back only a small part, so its window is brighter.
    bright = 1 if piece["finish"] == "mirror" else 9
    lean = Matrix.Rotation(math.radians(-9), 4, "X")
    for obj in [o for o in bpy.context.scene.objects if o.parent is None and (o.name.startswith(piece["id"]) or o.name.startswith("handle"))]:
        obj.matrix_world = lean @ obj.matrix_world
    far, left, low = 2300, -1560, 60

    def sheet(name, x, y, w, h, z, material):
        flat = mesh_object(name, [p(x, y, z), p(x + w, y, z), p(x + w, y + h, z), p(x, y + h, z)], [(0, 1, 2, 3)], material)
        flat.visible_diffuse = flat.visible_shadow = flat.visible_camera = False

    sheet("wall", left - 1500, -20, 3600, 2400, far + 4, mat.light("#a98f74", 0.75 if bright == 1 else 0.3))
    for i in range(2):
        for j in range(3):
            sheet("glass", left + i * 330, low + j * 330, 306, 306, far, mat.light("#eef4fa", 1.7 * bright))
    sheet("frame", left - 26, low - 26, 688, 1018, far + 2, mat.light("#f3ece0", 0.95 if bright == 1 else 2))
