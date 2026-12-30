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
    bpy.context.scene.view_settings.exposure = 0.35
