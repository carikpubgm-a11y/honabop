"""Fasteners and fittings. One object per engine place, one shared mesh per size."""

import math

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

from . import materials as mat
from .base import MM, link, mesh_object, p, soften
from .boards import pose

SCREWS = {"confirmat", "hinge-screw", "slide-screw", "handle-screw", "rail-holder-screw", "leg-screw", "wall-bracket-screw", "unit-bolt", "worktop-screw", "board-screw"}
_meshes = {}


def keep(obj):
    """Takes the finished mesh out of a helper object."""
    deps = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(deps))
    bpy.data.objects.remove(obj)
    return mesh


def turned(rows, steps, radius):
    """Closed shape around +x. `rows`: positions in mm, `radius(i, a)`: mm."""
    v = [(0, 0, 0)] * 0
    f = []
    for i, x in enumerate(rows):
        for j in range(steps):
            a = 2 * math.pi * j / steps
            r = radius(i, a)
            v.append((x * MM, r * math.cos(a) * MM, r * math.sin(a) * MM))
    for i in range(len(rows) - 1):
        for j in range(steps):
            k = (j + 1) % steps
            f.append((i * steps + j, i * steps + k, (i + 1) * steps + k, (i + 1) * steps + j))
    f.append(tuple(range(steps))[::-1])
    f.append(tuple((len(rows) - 1) * steps + j for j in range(steps)))
    return v, f


def screw(diameter, length, kind, material):
    """Head at the origin, tip along +x. The thread is a real spiral."""
    key = ("screw", kind, diameter, length)
    if key in _meshes:
        return _meshes[key]
    small = diameter < 5.5
    head = diameter * (1.45 if kind == "confirmat" else 1.9) / 2
    head_h = diameter * (0.62 if kind == "confirmat" else 0.55)
    core = diameter / 2 * (0.7 if small else 0.68)
    pitch = max(1.5, diameter * 0.44)
    smooth = length * (0.24 if kind == "confirmat" else 0.12)
    rows = [0, 0.12 * head_h, head_h, head_h * 1.02]
    threads = np.arange(head_h * 1.02 + smooth, length, pitch / (5 if small else 7))
    rows = rows + list(threads) + [length]
    steps = 16 if small else 24

    def radius(i, a):
        x = rows[i]
        if i == 0:
            return head * 0.94
        if i == 1:
            return head
        if i == 2:
            return diameter / 2 * 0.86
        if x <= head_h * 1.02 + smooth:
            return diameter / 2 * (0.94 if kind == "confirmat" else 0.74)
        turn = (x / pitch - a / (2 * math.pi)) % 1
        ridge = max(0, 1 - abs(turn - 0.5) / 0.34)
        taper = min(1, (length - x) / (diameter * 0.9) + 0.12)
        return (core + (diameter / 2 - core) * ridge) * taper

    v, f = turned(rows, steps, radius)
    obj = mesh_object("screw", v, f, material, True)
    from .boards import weld

    weld(obj)
    # Socket for the key: six-sided in a confirmat, a cross in the rest.
    cutters = []
    if kind == "confirmat":
        s = diameter * 0.34
        ring = [(x * MM, s * math.cos(a) * MM, s * math.sin(a) * MM) for x in (-1, diameter * 0.6) for a in np.arange(6) * math.pi / 3]
        faces = [(0, 1, 2, 3, 4, 5), (11, 10, 9, 8, 7, 6)] + [(i, 6 + i, 6 + (i + 1) % 6, (i + 1) % 6) for i in range(6)]
        cutters.append(mesh_object("key", ring, faces))
    elif diameter >= 3:
        for a in (0, math.pi / 2):
            w, l, h = diameter * 0.13, head * 0.66, head_h * 0.8
            q = [(x * MM, y * MM, z * MM) for x in (-1, h) for y in (-l, l) for z in (-w, w)]
            c = mesh_object("key", q, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
            c.data.transform(Matrix.Rotation(a, 4, "X"))
            cutters.append(c)
    for c in cutters:
        weld(c)
        m = obj.modifiers.new("key", "BOOLEAN")
        m.operation, m.object, m.solver = "DIFFERENCE", c, "EXACT"
    m = obj.modifiers.new("normals", "EDGE_SPLIT")
    m.split_angle = math.radians(38)
    bpy.context.view_layer.update()
    _meshes[key] = keep(obj)
    for c in cutters:
        bpy.data.objects.remove(c)
    return _meshes[key]


def lathe_x(key, profile, material, steps=28, angle=35):
    """Turned part along +x from (x, radius) pairs."""
    if key in _meshes:
        return _meshes[key]
    v, f = turned([x for x, _ in profile], steps, lambda i, a: profile[i][1])
    obj = mesh_object(key[0], v, f, material, True)
    m = obj.modifiers.new("normals", "EDGE_SPLIT")
    m.split_angle = math.radians(angle)
    bpy.context.view_layer.update()
    _meshes[key] = keep(obj)
    return _meshes[key]


def blocks(name, boxes, material, bevel=1.0, segments=2):
    """Several plain boxes (engine mm, min corner and size) in one object."""
    v, f = [], []
    for x, y, z, w, h, d in boxes:
        s = len(v)
        a, b = p(x, y, z + d), p(x + w, y + h, z)
        v += [(i, j, k) for i in (a[0], b[0]) for j in (a[1], b[1]) for k in (a[2], b[2])]
        f += [tuple(s + i for i in q) for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    obj = mesh_object(name, v, f, material)
    thin = min(min(b[3:]) for b in boxes)
    return soften(obj, min(bevel, thin * 0.35), segments)


def along(axis):
    """Turns +x into the way the fastener goes in."""
    d = Vector((axis[0], -axis[2], axis[1]))
    return d.to_track_quat("X", "Z")


def placed(mesh, item):
    """Shared mesh with its head on `at`."""
    obj = link(bpy.data.objects.new(item["id"], mesh))
    q = along(item["axis"])
    at = Vector(p(*item["at"]))
    tumble = item.get("tumble")
    if tumble:
        middle = q @ Vector((item["length"] / 2 * MM, 0, 0))
        q = Euler([math.radians(a) for a in tumble]).to_quaternion() @ q
        at = at + middle - q @ Vector((item["length"] / 2 * MM, 0, 0))
    m = Matrix.Translation(at) @ q.to_matrix().to_4x4()
    turn = item.get("turn")
    if turn:
        line = Vector(p(turn["x"], 0, turn["z"]))
        m = Matrix.Translation(line) @ Matrix.Rotation(math.radians(turn["angle"]), 4, "Z") @ Matrix.Translation(-line) @ m
    obj.matrix_world = Matrix.Translation(Vector(p(*item["offset"]))) @ m
    return obj


def main_axis(axis):
    return max(range(3), key=lambda i: abs(axis[i]))


def handle(item, material):
    """Slim bar on two feet, exactly inside its box."""
    b = item["box"]
    size = [b["w"], b["h"], b["d"]]
    corner = [b["x"], b["y"], b["z"]]
    out = main_axis(item["axis"])
    long = max((a for a in range(3) if a != out), key=lambda a: size[a])
    wide = 3 - out - long
    away = item["axis"][out] < 0
    bar = min(9.0, size[out] * 0.36)
    parts = []

    def add(l0, l1, o0, o1, shrink=0.0):
        c, s = [0, 0, 0], [0, 0, 0]
        c[long], s[long] = corner[long] + l0, l1 - l0
        c[wide], s[wide] = corner[wide] + shrink, size[wide] - 2 * shrink
        c[out] = corner[out] + (o0 if away else size[out] - o1)
        s[out] = o1 - o0
        parts.append((*c, *s))

    length, reach = size[long], size[out]
    add(0, length, reach - bar, reach)
    foot = min(12, size[wide])
    inset = min(16, length * 0.08)
    add(inset, inset + foot, 0, reach - bar + 1, 0.8)
    add(length - inset - foot, length - inset, 0, reach - bar + 1, 0.8)
    obj = pose(blocks(item["id"], parts, material, 1.6, 3), item)
    obj["kind"] = "handle"
    return obj


def runner(item, material):
    """Ball-bearing runners: three nested channels. A pair is two of them."""
    b = item["box"]
    pair = [b]
    if b["w"] > 26:
        pair = [{**b, "w": 13}, {**b, "x": b["x"] + b["w"] - 13, "w": 13}]
    boxes = []
    for k, r in enumerate(pair):
        x, y, z, w, h, d = (r[i] for i in "xyzwhd")
        inner = k == 0
        lip = 1.6
        # Outer channel on the body side, inner one on the drawer side.
        ox = x if inner else x + w - lip
        boxes += [(ox, y, z, lip, h, d), (x, y, z, w * 0.72 if inner else w, 1.6, d) if inner else (x + w * 0.28, y, z, w * 0.72, 1.6, d)]
        boxes += [(x if inner else x + w * 0.28, y + h - 1.6, z, w * 0.72, 1.6, d)]
        ix = x + w - lip if inner else x
        boxes += [(ix, y + h * 0.17, z + 4, lip, h * 0.66, d - 4), (x + w * 0.35, y + h * 0.17, z + 4, w * 0.6 if inner else w * 0.3, 1.6, d - 8), (x + w * 0.35, y + h * 0.83 - 1.6, z + 4, w * 0.6 if inner else w * 0.3, 1.6, d - 8)]
    return pose(blocks(item["id"], boxes, material, 0.5, 1), item)


def hinge(item, material):
    """Concealed hinge: cup on the door, arm and plate on the side of the body."""
    b = item["box"]
    x, y, z, w, h, d = (b[i] for i in "xyzwhd")
    cy = y + h / 2
    # The plate lies on the board, the cup is further in than the arm starts.
    left = item["at"][0] < x + w or item["at"][0] - x < w
    plate = x if abs(item["at"][0] - x) < abs(item["at"][0] - x - w) + w and left else x + w - 2.5
    arm = [(plate, cy - h * 0.46, z + 4, 2.5, h * 0.92, min(d, 42)), (x + 2, cy - 8.5, z + 2, w - 3, 17, d - 6), (x + 1, cy - 6, z + d - 14, w + 6 if left else w, 12, 12)]
    still = {**item, "turn": None}
    obj = pose(blocks(item["id"], arm, material, 1.6, 2), still)
    cup = lathe_x(("hinge cup",), [(-2.2, 15), (-2.4, 16.5), (-2.4, 17.5), (-1.4, 21.5), (0, 21.5), (0, 0.5)], material)
    c = placed(cup, item)
    c.name = item["id"] + " cup"
    if not item.get("turn") and not any(item["offset"]):
        return obj
    dark = lathe_x(("hinge well",), [(-1.2, 0.4), (-1.2, 15.4), (0, 15.4)], mat.metal("hinge inside", "#6d7175", 0.4))
    placed(dark, item).name = item["id"] + " well"
    return obj


def leg(item, material):
    b = item["box"]
    x, y, z, w, h, d = (b[i] for i in "xyzwhd")
    r = min(w, d) / 2
    if h > 90:
        shape = [(0, r * 0.42), (3, r * 0.46), (h - 5, r * 0.8), (h - 4, r), (h, r)]
    else:
        shape = [(0, r * 0.9), (6, r * 0.92), (7, r * 0.6), (h - 5, r * 0.62), (h - 4, r), (h, r)]
    mesh = lathe_x(("leg", h, r), shape, material)
    up = {**item, "at": (x + w / 2, y, z + d / 2), "axis": (0, 1, 0)}
    return placed(mesh, up)


def bracket(item, material):
    """Steel angle: one plate on each of the two faces of its box."""
    b = item["box"]
    x, y, z, w, h, d = (b[i] for i in "xyzwhd")
    boxes = [(x, y, z, w, h, 2.2), (x, y + h - 2.2, z, w, 2.2, d)] if h > 6 else [(x, y, z, w, h, d)]
    return pose(blocks(item["id"], boxes, material, 0.6), item)


def holder(item, material):
    """Flange that carries the hanging rail."""
    b = item["box"]
    r = max(b["h"], b["d"]) / 2
    t = min(b["w"], b["h"], b["d"])
    mesh = lathe_x(("holder", r, t), [(0, r * 0.62), (max(1, t - 3), r * 0.66), (max(1.2, t - 2.8), r), (t, r)], material)
    return placed(mesh, item)


def build(items):
    zinc = mat.finish("zinc")
    oak = mat.wood("floor-oak", 0.6)
    for item in items:
        kind, d, n = item["type"], item["diameter"], item["length"]
        material = mat.finish(item["finish"]) if item["finish"] != "worktop-oak" else oak
        if kind in SCREWS:
            placed(screw(d, n, kind, zinc), item)
        elif kind == "dowel":
            mesh = lathe_x(("dowel", d, n), [(0, d * 0.36), (1.4, d / 2), (n - 1.4, d / 2), (n, d * 0.36)], oak, 20, 30)
            placed(mesh, item)
        elif kind == "shelf-pin":
            placed(lathe_x(("pin", d, n), [(0, d * 0.44), (0.5, d / 2), (n * 0.5 - 0.8, d / 2), (n * 0.5 - 0.6, d * 0.9), (n * 0.5 + 0.8, d * 0.9), (n * 0.5 + 1, d / 2), (n - 0.6, d / 2), (n, d * 0.42)], zinc), item)
        elif kind == "back-nail":
            placed(lathe_x(("nail", d, n), [(0, d * 1.4), (0.5, d * 1.5), (0.9, d * 1.3), (1.1, d / 2), (n - 2.5, d / 2), (n, 0.08)], zinc, 10), item)
        elif kind == "cam":
            placed(lathe_x(("cam bolt", d, n), [(0, 3.4), (3, 3.4), (3.2, 2.2), (6, 2.2), (6.2, 3.5), (n * 0.6, 3.5), (n * 0.6 + 0.2, 4), (n - 2, 3), (n, 2)], zinc), item)
        elif kind == "handle":
            handle(item, material)
        elif kind == "slide-pair":
            runner(item, zinc)
        elif kind == "hinge":
            hinge(item, mat.nickel())
        elif kind == "leg":
            leg(item, material)
        elif kind == "wall-bracket":
            bracket(item, mat.plain("hanger", "#dedbd4", 0.45))
        elif kind == "rail-holder":
            holder(item, mat.finish("metal-light"))
        else:
            b = item["box"]
            pose(blocks(item["id"], [tuple(b[i] for i in "xyzwhd")], zinc), item)


def holes(items, pieces):
    """Dark mouths of drilled holes, a hair above the face they are drilled in."""
    by_id = {piece["id"]: piece for piece in pieces}
    dark = mat.plain("hole", "#1c130c", 1.0, specular=0.0)
    v, f = [], []
    for hole in items:
        piece = by_id[hole["piece"]]
        axis = "xyz".index(hole["face"][0])
        side = 1 if hole["face"][1] == "+" else -1
        centre = [hole["at"][i] + piece["offset"][i] + (side * 0.12 if i == axis else 0) for i in range(3)]
        o = [i for i in range(3) if i != axis]
        start = len(v)
        steps = 28 if hole["diameter"] > 12 else 12
        for k in range(steps):
            a = 2 * math.pi * k / steps
            q = list(centre)
            q[o[0]] += math.cos(a) * hole["diameter"] / 2
            q[o[1]] += math.sin(a) * hole["diameter"] / 2
            v.append(p(*q))
        f.append(tuple(range(start, start + steps)))
    if f:
        mesh_object("holes", v, f, dark)
