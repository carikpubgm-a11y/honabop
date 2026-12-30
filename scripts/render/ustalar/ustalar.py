"""The workshop picture of /ustalar: twelve cut sheets on the bench, three whole ones left over.

    npx tsx scripts/render/ustalar/scene.ts scene.json
    python scripts/render/ustalar/ustalar.py scene.json <textures> <out.png> desktop|phone [samples] [scale %]

Every board and every cut comes from scene.json, that is from planCutting.
Textures are painted by scripts/render/textures.py.
"""

import json
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

scene_file, textures, out, view = sys.argv[1:5]
samples = int(sys.argv[5]) if len(sys.argv) > 5 else 96
percent = int(sys.argv[6]) if len(sys.argv) > 6 else 100
data = json.loads(Path(scene_file).read_text())
TEX = Path(textures)
rng = random.Random(7)
MM = 0.001
L, W, T = data["sheet"]["length"] * MM, data["sheet"]["width"] * MM, data["thickness"] * MM

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def srgb(hex_color):
    channels = [int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels] + [1]


def material(name, color=None, image=None, rough=0.5, bump=None, metal=0.0, tint=None, bump_strength=0.15):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if color:
        bsdf.inputs["Base Color"].default_value = srgb(color)
    if image:
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(TEX / image), check_existing=True)
        source = tex.outputs["Color"]
        if tint:
            mix = nodes.new("ShaderNodeMix")
            mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
            mix.inputs["Factor"].default_value = 1
            mix.inputs[7].default_value = srgb(tint)
            links.new(source, mix.inputs[6])
            source = mix.outputs[2]
        links.new(source, bsdf.inputs["Base Color"])
    if bump:
        height = nodes.new("ShaderNodeTexImage")
        height.image = bpy.data.images.load(str(TEX / bump), check_existing=True)
        height.image.colorspace_settings.name = "Non-Color"
        node = nodes.new("ShaderNodeBump")
        node.inputs["Strength"].default_value = bump_strength
        node.inputs["Distance"].default_value = 0.002
        links.new(height.outputs["Color"], node.inputs["Height"])
        links.new(node.outputs["Normal"], bsdf.inputs["Normal"])
    return m


FACES = {
    "ldsp-white": material("white", color=data["colors"]["ldsp-white"]["color"], rough=0.42),
    "ldsp-oak": material("oak", image="ldsp-oak.png", bump="ldsp-oak-height.png", rough=0.45),
}
CORE = material("chipboard", image="chipboard.png", rough=0.9)


def board(name, face, x, y, w, h, thickness, origin=(0, 0)):
    """A board lying flat; `origin` is its place on the sheet, so the grain runs on across the cuts."""
    ox, oy = origin
    b = 0.0006
    corners = [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
    inner = [(x + b, y + b), (x + w - b, y + b), (x + w - b, y + h - b), (x + b, y + h - b)]
    verts = [(px, py, 0) for px, py in corners] + [(px, py, thickness - b) for px, py in corners] + [(px, py, thickness) for px, py in inner]
    faces = [(8, 9, 10, 11), (3, 2, 1, 0)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + [(4 + i, 4 + (i + 1) % 4, 8 + (i + 1) % 4, 8 + i) for i in range(4)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(face)
    mesh.materials.append(CORE)
    uv = mesh.uv_layers.new()
    for polygon in mesh.polygons:
        side = 2 <= polygon.index < 6
        polygon.material_index = 1 if side else 0
        for loop in polygon.loop_indices:
            vx, vy, vz = verts[mesh.loops[loop].vertex_index]
            if side:
                along = vx if polygon.index in (2, 4) else vy
                uv.data[loop].uv = (along / 0.26, vz / 0.26 + polygon.index * 0.13 + ox * 7.3)
            else:
                uv.data[loop].uv = ((vy + oy) / 0.62, (vx + ox) / 2.6)
    item = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(item)
    return item


def box(name, mat, centre, size, rotation=(0, 0, 0), bevel=0.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre, rotation=rotation)
    item = bpy.context.object
    item.name = name
    item.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mod = item.modifiers.new("bevel", "BEVEL")
    mod.width, mod.segments = bevel, 2
    item.data.materials.append(mat)
    return item


# The bench, with the cut stack on it. Sheets lie with their length along x.
BENCH_H = 0.56
bench = bpy.data.objects.new("bench", None)
scene.collection.objects.link(bench)
bench.location = (0.62, 0.0, 0)
bench.rotation_euler = (0, 0, math.radians(-13))
steel = material("steel", color="#2b2d30", rough=0.45, metal=0.6)
timber = material("timber", image="walnut.png", bump="walnut-height.png", rough=0.6)
for lx in (-0.98, 0.98):
    for ly in (-0.62, 0.62):
        box("leg", steel, (lx, ly, BENCH_H / 2 - 0.05), (0.07, 0.07, BENCH_H - 0.1)).parent = bench
    box("foot", steel, (lx, 0, 0.09), (0.05, 1.24, 0.05)).parent = bench
    box("bearer", steel, (lx, 0, BENCH_H - 0.13), (0.07, 1.62, 0.08)).parent = bench
for ly in (-0.7, -0.24, 0.24, 0.7):
    box("beam", timber, (0, ly, BENCH_H - 0.045), (2.5, 0.09, 0.09)).parent = bench

z = BENCH_H
for index, sheet in enumerate(data["cut"]):
    # Pushed on by hand, one after another: every sheet can be counted.
    # Steps towards the viewer: a carpenter counts the sheets, so every edge has to show.
    dx, dy = rng.uniform(-0.016, 0.016), -(len(data["cut"]) - 1 - index) * 0.017 + rng.uniform(-0.003, 0.003)
    for n, piece in enumerate(sheet["pieces"]):
        x, y, w, h = (piece[k] * MM for k in ("x", "y", "w", "h"))
        item = board(f"cut-{index}-{n}", FACES[sheet["material"]], x - L / 2, y - W / 2, w, h, T, (L / 2 + index * 0.37, W / 2 + index * 0.21))
        item.location = (dx, dy, z)
        if index == len(data["cut"]) - 1:
            # The top sheet is being taken apart: hands have moved its pieces a little. Sizes stay exact.
            cx, cy = x + w / 2 - L / 2, y + h / 2 - W / 2
            turn = math.radians(rng.uniform(-0.45, 0.45))
            px, py = cx * 1.022, cy * 1.03
            item.rotation_euler = (0, 0, turn)
            item.location = (px - cx * math.cos(turn) + cy * math.sin(turn), py - cx * math.sin(turn) - cy * math.cos(turn), z)
        item.parent = bench
    z += T + 0.0016

# What was not bought: whole sheets on their long edge, leaning on the wall.
WALL_Y = 2.05
lean = math.radians(9)
for i, name in enumerate(data["whole"]):
    item = board(f"whole-{i}", FACES[name], 0, 0, L, W, T, (i * 0.9, i * 0.3))
    # Lying flat its face looks up; stood up and tilted back its face looks at us.
    item.rotation_euler = (math.radians(90) - lean, 0, 0)
    item.location = (0.0 + i * 0.56, WALL_Y - 0.07 - W * math.sin(lean) - i * (T + 0.085) / math.cos(lean), 0.02)
box("skid", timber, (1.9, WALL_Y - 0.36, 0.01), (3.6, 0.3, 0.02), bevel=0.002)

# Room.
def plane(name, mat, verts, uvs):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], [(0, 1, 2, 3)])
    mesh.materials.append(mat)
    layer = mesh.uv_layers.new()
    for i, value in enumerate(uvs):
        layer.data[i].uv = value
    item = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(item)


R = 9
wall = material("wall", color="#5b544b", rough=0.95, bump="plaster.png", bump_strength=0.6)
floor = material("floor", color="#8b8176", rough=0.5, bump="concrete.png", bump_strength=0.25)
plane("floor", floor, [(-R, -R, 0), (R, -R, 0), (R, WALL_Y, 0), (-R, WALL_Y, 0)], [(0, 0), (7, 0), (7, 5), (0, 5)])
plane("wall", wall, [(-R, WALL_Y, 0), (R, WALL_Y, 0), (R, WALL_Y, 6), (-R, WALL_Y, 6)], [(0, 0), (6, 0), (6, 2), (0, 2)])

# Low sun through a window on the left, and the sky behind it.
def aim(item, target):
    item.rotation_euler = (Vector(target) - item.location).to_track_quat("-Z", "Y").to_euler()


sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy, sun.data.angle, sun.data.color = 5.2, math.radians(0.7), (1, 0.86, 0.68)
sun.location = (-4.6, -2.6, 3.4)
scene.collection.objects.link(sun)
aim(sun, (0.9, 0.7, 0.55))
sky = bpy.data.objects.new("sky", bpy.data.lights.new("sky", "AREA"))
sky.data.energy, sky.data.size, sky.data.size_y, sky.data.shape, sky.data.color = 170, 3.4, 2.4, "RECTANGLE", (0.86, 0.92, 1)
sky.location = (-4.4, -1.8, 2.6)
scene.collection.objects.link(sky)
aim(sky, (0.8, 0.8, 0.6))
frame = material("frame", color="#1c1d1f")
# Window bars: only their shadow is seen. They stand between the sun and the bench.
bars = bpy.data.objects.new("bars", None)
scene.collection.objects.link(bars)
bars.location = Vector((-4.6, -2.6, 3.4)).lerp(Vector((0.9, 0.7, 0.55)), 0.18)
bars.rotation_euler = sun.rotation_euler
def bar(cx, cy, sx, sy):
    item = box("bar", frame, (cx, cy, 0), (sx, sy, 0.03))
    item.parent = bars
    item.visible_camera = False
for x in (-1.3, 0, 1.3):
    bar(x, 0, 0.09, 3.6)
for y in (-0.95, 0.1, 1.15):
    bar(0, y, 2.7, 0.08)
for cx, cy, sx, sy in ((-6.3, 0, 10, 16), (6.3, 0, 10, 16), (0, 6.15, 2.8, 10), (0, -5.95, 2.8, 10)):
    bar(cx, cy, sx, sy)

scene.world = bpy.data.worlds.new("world")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.82, 1, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.3

camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
scene.collection.objects.link(camera)
scene.camera = camera
VIEWS = {
    # place, target, lens, size
    "desktop": ((-0.5, -4.1, 2.45), (0.02, 0.55, 0.72), 26, (1920, 1080)),
    "phone": ((-0.35, -6.0, 2.9), (0.86, 0.6, 1.0), 33, (1200, 1320)),
}
place, target, lens, (width, height) = VIEWS[view]
camera.location = place
aim(camera, target)
camera.data.lens = lens
# Words lie on the empty wall at the left.
camera.data.shift_x = -0.068 if view == "desktop" else 0
camera.data.sensor_fit = "HORIZONTAL" if view == "desktop" else "VERTICAL"
camera.data.dof.use_dof = True
camera.data.dof.focus_distance = 4.4
camera.data.dof.aperture_fstop = 5.6

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = samples
scene.cycles.seed = 3
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.render.resolution_x, scene.render.resolution_y = width, height
scene.render.resolution_percentage = percent
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.55
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = out
bpy.ops.render.render(write_still=True)
