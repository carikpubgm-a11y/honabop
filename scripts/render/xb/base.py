"""Small helpers around bpy. Lengths come in millimetres in the axes of the
engine (x right, y up, z towards the viewer) and leave as Blender metres."""

import math
import random as _random

import bpy
import numpy as np

MM = 0.001


def p(x, y, z):
    """A point of the engine in Blender: z up, the viewer at -y."""
    return (x * MM, -z * MM, y * MM)


def link(obj, collection=None):
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def mesh_object(name, vertices, faces, material=None, smooth=False, uvs=None, mats=None):
    """`uvs`: one (u, v) per corner in the order of `faces`. `mats`: material index per face."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(map(float, v)) for v in vertices], [], [tuple(int(i) for i in f) for f in faces])
    if uvs is not None:
        layer = mesh.uv_layers.new(name="UV")
        layer.data.foreach_set("uv", np.asarray(uvs, dtype=np.float32).ravel())
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    for m in material if isinstance(material, (list, tuple)) else [material]:
        if m is not None:
            mesh.materials.append(m)
    if mats is not None:
        mesh.polygons.foreach_set("material_index", mats)
    mesh.update()
    return link(obj)


def box(name, x, y, z, w, h, d, material, bevel=1.5, segments=2):
    """Plain box, engine axes, with softly rounded edges."""
    a, b = p(x, y, z + d), p(x + w, y + h, z)
    v = [(i, j, k) for i in (a[0], b[0]) for j in (a[1], b[1]) for k in (a[2], b[2])]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    obj = mesh_object(name, v, f, material)
    if bevel:
        soften(obj, min(bevel, min(w, h, d) * 0.45), segments)
    return obj


def soften(obj, width_mm, segments=2):
    m = obj.modifiers.new("bevel", "BEVEL")
    m.width = width_mm * MM
    m.segments = segments
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(40)
    m.harden_normals = True
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    return obj


def subdivide(obj, levels=2):
    m = obj.modifiers.new("subdivision", "SUBSURF")
    m.levels = m.render_levels = levels
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    return obj


def lathe(name, profile, material, at=(0, 0, 0), steps=48, smooth=True):
    """Turned shape. `profile`: (radius, height) in mm from the bottom up; `at`: engine mm."""
    v, f = [], []
    n = len(profile)
    for i in range(steps):
        a = 2 * math.pi * i / steps
        for r, h in profile:
            v.append(p(at[0] + r * math.cos(a), at[1] + h, at[2] + r * math.sin(a)))
    for i in range(steps):
        j = (i + 1) % steps
        for k in range(n - 1):
            f.append((i * n + k, i * n + k + 1, j * n + k + 1, j * n + k))
    for k, end in ((0, 0), (n - 1, 1)):
        if profile[k][0] > 0.01:
            ring = [i * n + k for i in range(steps)]
            f.append(ring if end == 0 else ring[::-1])
    obj = mesh_object(name, v, f, material, smooth)
    clean(obj)
    return obj


def clean(obj):
    """Joins double points and turns every face outwards."""
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def tube(name, points, radius, material, closed=False, resolution=6, tilt=None, radii=None):
    """Round bar through points given in engine mm."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius * MM
    curve.bevel_resolution = resolution
    curve.use_fill_caps = True
    line = curve.splines.new("POLY")
    line.points.add(len(points) - 1)
    for i, q in enumerate(points):
        line.points[i].co = (*p(*q), 1)
        if radii:
            line.points[i].radius = radii[i]
    line.use_cyclic_u = closed
    line.use_smooth = True
    curve.materials.append(material)
    return link(bpy.data.objects.new(name, curve))


def grid(name, rows, cols, at, material, uv_mm=None, smooth=True, closed_u=False):
    """Surface through `at(i, j) -> engine mm point`."""
    v = [p(*at(i, j)) for i in range(rows) for j in range(cols)]
    f, uv = [], []
    for i in range(rows - 1):
        for j in range(cols if closed_u else cols - 1):
            k = (j + 1) % cols
            f.append((i * cols + j, i * cols + k, (i + 1) * cols + k, (i + 1) * cols + j))
            if uv_mm:
                uv += [(j / (cols - 1) * uv_mm[0], i / (rows - 1) * uv_mm[1]), ((j + 1) / (cols - 1) * uv_mm[0], i / (rows - 1) * uv_mm[1]), ((j + 1) / (cols - 1) * uv_mm[0], (i + 1) / (rows - 1) * uv_mm[1]), (j / (cols - 1) * uv_mm[0], (i + 1) / (rows - 1) * uv_mm[1])]
    return mesh_object(name, v, f, material, smooth, uv or None)


def dice(seed):
    return _random.Random(int(seed))


def noise1(rng, n, waves=6, falloff=1.0):
    """Smooth random curve with n samples, about -1..1."""
    t = np.linspace(0, 1, n)
    out = np.zeros(n)
    for k in range(1, waves + 1):
        out += np.sin(2 * np.pi * (k * t * rng.uniform(0.7, 1.3) + rng.random())) * rng.uniform(0.4, 1) / k**falloff
    return out / 1.6


def srgb(hex_color, alpha=1.0):
    c = [int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c], alpha)


def mix(a, b, t):
    x, y = ([int(c[i : i + 2], 16) for i in (1, 3, 5)] for c in (a, b))
    return "#" + "".join(f"{round(m + (n - m) * t):02x}" for m, n in zip(x, y))
