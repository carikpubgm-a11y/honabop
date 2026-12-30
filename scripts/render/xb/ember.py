"""The warm stage furniture comes apart on: glowing terracotta, one strong lamp."""

import math

import bpy
from mathutils import Vector

from . import materials as mat
from .base import MM, link, mesh_object, p, srgb

GLOW, EMBER, DEEP, NIGHT = "#df9058", "#bd5a34", "#963f25", "#5e2616"


def build(scene):
    cam = scene["camera"]
    at, to = Vector(p(*cam["at"])), Vector(p(*cam["to"]))
    way = (to - at).normalized()
    distance = (to - at).length
    right = way.cross(Vector((0, 0, 1))).normalized()
    up = right.cross(way)
    width = distance * 36 / cam["lens"]
    aspect = scene["image"]["width"] / scene["image"]["height"]
    size = max(width, width / aspect)

    backdrop(to + way * distance * 0.9, right, up, size * 2.6, aspect)
    world = bpy.data.worlds.new("ember")
    world.use_nodes = True
    node = world.node_tree.nodes["Background"]
    node.inputs[0].default_value = srgb("#e6cfc2")
    node.inputs[1].default_value = 0.17
    bpy.context.scene.world = world

    def lamp(name, offset, w, h, energy, color, glossy=True):
        light = bpy.data.lights.new(name, "AREA")
        light.shape = "RECTANGLE"
        light.size, light.size_y = w * size, h * size
        light.energy = energy * size * size
        light.color = srgb(color)[:3]
        obj = link(bpy.data.objects.new(name, light))
        obj.location = to + (right * offset[0] + up * offset[1] - way * offset[2]) * size
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = (to - obj.location).to_track_quat("-Z", "Y")
        obj.visible_camera = False
        obj.visible_glossy = glossy
        return obj

    # One hard studio lamp from the upper right: fronts and shelves are bright, uprights stay in warm shade.
    lamp("key", (0.7, 0.72, 0.95), 0.32, 0.32, 34, "#fbf9ff")
    lamp("rim", (-0.9, 0.35, -0.75), 0.25, 0.9, 40, "#fff1e8")
    lamp("strip", (-0.5, 0.8, 0.3), 0.9, 0.07, 7, "#fff3e8")
    lamp("fill", (-1.0, -0.1, 0.8), 0.9, 0.9, 11, "#fff8f2", False)
    # Close to the lens and weak: it only reaches the screws that fly past the camera.
    for side, energy in ((-1, 1.3), (1, 0.8)):
        light = bpy.data.lights.new("near", "AREA")
        light.size, light.energy = 0.22, energy
        light.color = srgb("#fff1e2")[:3]
        obj = link(bpy.data.objects.new("near", light))
        obj.location = at + right * side * 0.42 + up * 0.38 + way * 0.12
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = (at + way * 0.55 - obj.location).to_track_quat("-Z", "Y")
        obj.visible_camera = False
    shiny = {piece["finish"] for piece in scene["pieces"]} & {"mirror", "glass-alu"}
    if shiny:
        # Mirror and glass show what they look at: give them a tall bright sheet instead of the dark
        # studio. Glass throws back only a small part of it, so for glass the sheet is brighter.
        look = Vector((way.x, -way.y, way.z))
        middle = to + look * size * 1.1
        across = look.cross(Vector((0, 0, 1))).normalized()
        above = across.cross(look)
        # The same warm studio with tall windows in it, turned a little: what is recognised in a
        # mirror makes it a mirror, and lines that run away make it deep.
        bright = 1.0 if "mirror" in shiny else 1.7
        turned = math.radians(38)

        def sheet(x, y, w, h, near, material):
            spots = [middle + (across * a * math.cos(turned) + above * b + look * (a * math.sin(turned) - near)) * size for a, b in ((x, y), (x + w, y), (x + w, y + h), (x, y + h))]
            flat = mesh_object("mirror sheet", [tuple(c) for c in spots], [(0, 1, 2, 3)], material, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
            flat.visible_camera = flat.visible_diffuse = flat.visible_shadow = False

        n = mat.Nodes("mirror studio")
        q = n.add("SeparateXYZ", {"Vector": n.uv()})
        glow = n.range(q.outputs[1], 0.25, 0.7, 0, 1)
        n.tree.links.new(n.add("Emission", {"Color": n.blend(glow, srgb("#5a2008"), srgb("#c9622c")), "Strength": 0.75}).outputs[0], n.tree.nodes["Material Output"].inputs["Surface"])
        sheet(-3, -1.5, 6, 3, 0, n.material)
        frame, pane = mat.light("#6b3a22", 0.5 * bright), mat.light("#f3f6f8", 1.35 * bright)
        for k in range(-8, 9):
            x, y = k * 0.3 - 0.08, -0.2
            sheet(x - 0.01, y - 0.01, 0.18, 0.5, 0.004, frame)
            for i in range(2):
                for j in range(4):
                    sheet(x + i * 0.084, y + j * 0.1215, 0.076, 0.1135, 0.008, pane)
    # A handle off its door throws a long thin shadow that looks like dirt.
    for obj in bpy.data.objects:
        if obj.get("kind") == "handle":
            obj.visible_shadow = False
    bpy.context.scene.view_settings.view_transform = "Khronos PBR Neutral"
    bpy.context.scene.view_settings.look = "None"
    bpy.context.scene.view_settings.exposure = 0.0


def backdrop(centre, right, up, size, aspect):
    n = mat.Nodes("ember backdrop")
    uv = n.uv()
    q = n.add("SeparateXYZ", {"Vector": uv})
    x = n.math("DIVIDE", n.math("SUBTRACT", q.outputs[0], 0.56), 1.0 if aspect >= 1 else 0.62)
    y = n.math("DIVIDE", n.math("SUBTRACT", q.outputs[1], 0.5), 0.78 if aspect >= 1 else 1.0)
    r = n.math("SQRT", n.math("ADD", n.math("MULTIPLY", x, x), n.math("MULTIPLY", y, y)))
    ramp = n.add("ValToRGB", {"Fac": n.math("MULTIPLY", r, 2.5)})
    ramp.color_ramp.interpolation = "B_SPLINE"
    stops = ramp.color_ramp.elements
    stops[0].position, stops[0].color = 0.0, srgb(GLOW)
    stops[1].position, stops[1].color = 1.0, srgb(NIGHT)
    for at, color in ((0.32, EMBER), (0.68, DEEP)):
        stops.new(at).color = srgb(color)
    emit = n.add("Emission", {"Color": ramp.outputs[0], "Strength": 1.0})
    n.tree.links.new(emit.outputs[0], n.tree.nodes["Material Output"].inputs["Surface"])
    corners = [centre + (right * a + up * b) * size / 2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mesh_object("backdrop", [tuple(c) for c in corners], [(0, 1, 2, 3)], n.material, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)]).visible_diffuse = False
