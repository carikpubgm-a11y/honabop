"""Boards of the engine as meshes: exact size, rounded edges, grain and raw core."""

import math

from . import materials as mat
from .base import MM, box, link, mesh_object, p, soften

GRAIN = (620.0, 2600.0)
AXES = "xyz"


def hash01(text, salt=0):
    """The same numbers as hash01 in viewer3d/boards.ts."""
    h = 2166136261 ^ salt
    for ch in text:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    h = ((h ^ (h >> 15)) * 2246822507) & 0xFFFFFFFF
    return (h ^ (h >> 13)) / 4294967296


def pose(obj, piece):
    """Moves an object built in place by the offset, or turns it with its door."""
    ox, oy, oz = piece["offset"]
    obj.location = p(ox, oy, oz)
    turn = piece.get("turn")
    if turn:
        px, _, pz = p(turn["x"], 0, turn["z"])[0], 0, p(0, 0, turn["z"])[1]
        a = math.radians(turn["angle"])
        # Vertices are in world coordinates: turn around the hinge line.
        obj.rotation_euler = (0, 0, a)
        obj.location = (px - (px * math.cos(a) - pz * math.sin(a)), pz - (px * math.sin(a) + pz * math.cos(a)), 0)
    return obj


def board(piece, bevel=0.9):
    size = (piece["w"], piece["h"], piece["d"])
    corner = (piece["x"], piece["y"], piece["z"])
    grain = AXES.index(piece["grain"])
    name = piece["finish"]
    if name == "glass-alu":
        return framed_glass(piece)
    if piece["name"] == "rail":
        return rail(piece)
    u0, v0 = hash01(piece["id"], 1), hash01(piece["id"], 2)
    thick = min(range(3), key=lambda a: size[a])
    vertices, faces, uvs, slots = [], [], [], []
    for axis in range(3):
        o = [a for a in range(3) if a != axis]
        # Banding on an end runs with the edge, never across it.
        along = grain if grain in o else max(o, key=lambda a: size[a])
        across = o[0] if o[1] == along else o[1]
        for side in (0, 1):
            face = AXES[axis] + "-+"[side]
            bare = axis != thick and name not in ("mirror", "worktop-stone") and face not in piece["banded"]
            start = len(vertices)
            for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                q = [0.0, 0.0, 0.0]
                q[axis] = side * size[axis]
                q[o[0]] = a * size[o[0]]
                q[o[1]] = b * size[o[1]]
                vertices.append(p(*(corner[i] + q[i] for i in range(3))))
                if bare and thick in o:
                    # The sawn core: 0..1 through the board, millimetres along it.
                    run = o[0] if o[1] == thick else o[1]
                    uvs.append((q[thick] / size[thick], v0 * 7 + q[run] / 640))
                    continue
                uvs.append((u0 + (q[across] - size[across] / 2) / GRAIN[0], v0 + (q[along] - size[along] / 2) / GRAIN[1]))
            faces.append((start, start + 1, start + 2, start + 3))
            slots.append(1 if bare else 0)
    obj = mesh_object(piece["id"], vertices, faces, [mat.finish(name), mat.core(name)], uvs=uvs, mats=slots)
    obj["part"] = piece["name"]
    weld(obj)
    soften(obj, min(bevel, size[thick] * 0.3), 2)
    # A joint of rounded edges keeps the surface of the face, not of the core.
    obj.modifiers["bevel"].material = 0 if any(piece["banded"]) else -1
    return pose(obj, piece)


def weld(obj):
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()


def framed_glass(piece):
    """Aluminium frame 36 mm wide with a pane, inside the exact size of the door."""
    import bpy

    f = 36
    x, y, z, w, h, d = (piece[k] for k in "xyzwhd")
    alu, pane = mat.finish("glass-frame"), mat.smoked()
    empty = link(bpy.data.objects.new(piece["id"], None))
    bars = [(x, y, f, h), (x + w - f, y, f, h), (x + f, y, w - 2 * f, f), (x + f, y + h - f, w - 2 * f, f)]
    for i, (bx, by, bw, bh) in enumerate(bars):
        box(f"{piece['id']} bar {i}", bx, by, z, bw, bh, d, alu, 1.2).parent = empty
    v = [p(x + f - 4, y + f - 4, z + d / 2), p(x + w - f + 4, y + f - 4, z + d / 2), p(x + w - f + 4, y + h - f + 4, z + d / 2), p(x + f - 4, y + h - f + 4, z + d / 2)]
    mesh_object(f"{piece['id']} pane", v, [(0, 1, 2, 3)], pane).parent = empty
    return pose(empty, piece)


def rail(piece):
    """Oval or round tube on its axis."""
    import bpy

    x, y, z, w, h, d = (piece[k] for k in "xyzwhd")
    steps = 40
    v, f = [], []
    for end in (x, x + w):
        for i in range(steps):
            a = 2 * math.pi * i / steps
            v.append(p(end, y + h / 2 + math.sin(a) * h / 2, z + d / 2 + math.cos(a) * d / 2))
    for i in range(steps):
        j = (i + 1) % steps
        f.append((i, j, steps + j, steps + i))
    f += [tuple(range(steps)), tuple(range(2 * steps - 1, steps - 1, -1))]
    obj = mesh_object(piece["id"], v, f, mat.finish("metal-light"), True)
    weld(obj)
    soften(obj, 1, 2)
    return pose(obj, piece)
