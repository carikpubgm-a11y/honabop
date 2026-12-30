"""Things of everyday life, all modelled here from simple shapes. Every one is
built inside the box it was given by src/lib/scene/dress.ts."""

import math

import numpy as np
from mathutils import Vector, noise

from . import materials as mat
from .base import MM, box, clean, dice, grid, lathe, mesh_object, mix, noise1, p, soften, subdivide, tube

#: Cloth, paper and clay of each room style.
PALETTES = {
    "light": dict(cloth=["#e9e2d6", "#c9bba6", "#8f9a8c", "#b77f62", "#5d6b74", "#d8c7ae", "#f2eee6", "#3f4a52"], book=["#d9cfbf", "#b5654a", "#6f7f78", "#e8e2d6", "#3d4950", "#c8a36a", "#a9b0a6"], clay=["#ece5d8", "#c98f6d", "#b9b2a4"], rope="#c8ab7e", box=["#d9cfbd", "#b9ac97", "#8d978b"]),
    "terracotta": dict(cloth=["#efe6d8", "#b5583a", "#d9b48f", "#7a3b28", "#e3d3bb", "#8a8f7c", "#40342e", "#c98a5e"], book=["#efe6d8", "#8c3f27", "#c7793f", "#4a3a32", "#d8b98c", "#7f8468"], clay=["#efe3d0", "#a9512f", "#5b3c2e"], rope="#c19a63", box=["#e2d3bb", "#a05f42", "#6d5a4a"]),
    "sage": dict(cloth=["#e6e6da", "#7f8f78", "#b9c0a7", "#4e5b4b", "#d7c9ae", "#f0ede3", "#a98d6a", "#5f6a72"], book=["#e6e3d6", "#66775f", "#a7ae92", "#c2a878", "#3e483d", "#d8cfbb"], clay=["#ebe8dc", "#8e9a80", "#c5b08c"], rope="#c4aa7c", box=["#d6d3c2", "#8b9880", "#b19d7c"]),
    "night": dict(cloth=["#d9d4cb", "#2f3b46", "#5c6a76", "#8c6f5a", "#23292f", "#b9a893", "#6e2f2a", "#e6e0d6"], book=["#cfc7ba", "#27323c", "#7d5f49", "#4f5f6c", "#a88a64", "#1f2429"], clay=["#d9d2c6", "#46525d", "#9a6f52"], rope="#a98a60", box=["#5b646c", "#8a7a68", "#33404a"]),
    "loft": dict(cloth=["#dcd8d0", "#2b2d30", "#6d6a64", "#8a5f3e", "#3f4d5c", "#b7afa2", "#54382a", "#efece6"], book=["#d6d0c4", "#2f3236", "#8b5a3a", "#5f6266", "#b98d5a", "#424a44"], clay=["#d5d0c7", "#3a3b3d", "#9c6b48"], rope="#b0905f", box=["#8c8882", "#4a4b4d", "#a88a66"]),
}


def cloth(rng, colors):
    return mat.cloth(rng.choice(colors), rng.choice([55, 70, 90]))


def soft_box(name, x, y, z, w, h, d, material, round_mm=12, wobble=4.0, seed=0, cuts=10):
    """A cushion, a folded shirt: a box with fat edges and small waves."""
    n = cuts
    v, f, uv, index = [], [], [], {}

    def point(a, b, c):
        key = (a, b, c)
        if key not in index:
            q = np.array([a / n * w, b / n * h, c / n * d], float)
            half = np.array([w, h, d]) / 2
            r = min(round_mm, h / 2 * 0.98)
            t = q - half
            inner = half - r
            core = np.clip(t, -inner, inner)
            out = t - core
            length = np.linalg.norm(out)
            t = core + (out / length * r if length > 1e-9 else 0)
            s = Vector((t[0] / 70 + seed * 7.13, t[1] / 40, t[2] / 70))
            k = noise.noise(s) * wobble
            dirn = t / (np.linalg.norm(t) + 1e-9)
            t = t + dirn * k * np.array([1, min(1, h / 80), 1])
            t = np.minimum(np.maximum(t, -half), half)
            index[key] = len(v)
            v.append(p(*(t + half + np.array([x, y, z]))))
        return index[key]

    for axis in range(3):
        o = [a for a in range(3) if a != axis]
        for side in (0, n):
            for i in range(n):
                for j in range(n):
                    face = []
                    for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        q = [0, 0, 0]
                        q[axis], q[o[0]], q[o[1]] = side, i + di, j + dj
                        face.append(point(*q))
                        size = (w, h, d)
                        uv.append((q[o[0]] / n * size[o[0]], q[o[1]] / n * size[o[1]]))
                    f.append(face)
    obj = mesh_object(name, v, f, material, True, uv)
    normals_out(obj)
    return subdivide(obj, 1)


def normals_out(obj):
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()


# --- wardrobe ---------------------------------------------------------------


def garment(name, x, top, z, length, material, rng, sleeves, thick=20, half=205):
    """A shirt or coat on its hanger, edge towards the viewer. `x`: its middle."""
    rows, cols = 30, 84
    ribs = [(rng.choice([5, 6, 7]), rng.uniform(0, 6.28), rng.uniform(2.5, 4.5)), (rng.choice([11, 13]), rng.uniform(0, 6.28), rng.uniform(1.2, 2.4))]
    phase = [rng.uniform(0, 6.28) for _ in range(6)]
    lean = rng.uniform(-0.03, 0.03)
    drop = rng.uniform(60, 85)

    def at(i, j):
        t = i / (rows - 1)
        a = 2 * math.pi * j / (cols - 1)
        c, s = math.cos(a), math.sin(a)
        reach = half * (0.97 + 0.12 * t) + 5 * math.sin(3 * t * 3 + phase[0])
        dz = math.copysign(abs(c) ** 0.8, c) * reach
        body = thick * (0.45 + 0.75 * min(1, t * 3)) * (abs(s) ** 0.7) * math.copysign(1, s)
        fold = (math.sin(dz / 26 + phase[1] + t * 1.2) * 7 + math.sin(dz / 13 + phase[2] - t) * 3.2) * min(1, 0.12 + t * 1.25)
        wide = 1 + 0.25 * t
        # Slopes from the collar, then rounds over into the sleeve.
        far = min(1.0, abs(dz) / half)
        shoulder = -drop * (0.72 * far + 0.28 * far**6) - max(0, 38 - abs(dz)) * 0.45
        y = shoulder * (1 - t) - length * t + (6 * math.sin(a * 2 + phase[3]) + 5 * math.sin(a * 5 + phase[4])) * t * t
        # Cloth hangs in uneven pleats that open towards the hem, on the edge you look at too.
        pleat = sum(size * math.sin(count * a + turn + 1.1 * math.sin(t * 2.2 + turn)) for count, turn, size in ribs) * min(1, t * 1.4)
        return (x + body * wide + fold + pleat * (0.5 + abs(s)) + lean * y, top + y, z + dz + 1.8 * pleat * abs(c))

    out = [normals(grid(name, rows, cols, at, material, (2 * half * 2.1, length)))]
    if sleeves:
        long = min(length * 0.92, rng.uniform(540, 600)) if rng.random() < 0.8 else 0
        for side in (1, -1):
            sway, turn = rng.uniform(-10, 10), rng.uniform(0, 6)
            pace, crush, pinch = rng.uniform(6, 13), rng.uniform(1.5, 3.4), rng.uniform(1.8, 3.6)
            if not long:
                # A waistcoat or a dress: no sleeve, the next garment still gets the same dice.
                continue

            def arm(i, j, side=side, sway=sway, turn=turn, pace=pace, crush=crush, pinch=pinch):
                t = i / 19
                a = 2 * math.pi * j / 19
                r = (46 - 21 * t) * min(1, 0.55 + t * 5) + crush * math.sin(t * pace + turn + 0.9 * math.sin(a + turn)) * min(1, t * 3) + pinch * math.sin(3 * a + t * 5 + turn)
                squash = 0.4 + 0.3 * t
                cz = z + side * (half - 14 + 24 * math.sin(min(1, t * 1.5) * 1.3))
                return (x + sway * t + math.cos(a) * r * squash, top - drop * 0.82 - long * t + 5 * math.sin(a), cz + math.sin(a) * r)

            out.append(normals(grid(f"{name} sleeve", 20, 20, arm, material, (260, long))))
    return out


def normals(obj):
    normals_out(obj)
    return obj


def hanger(x, rail_y, z, rng):
    wood = mat.wood("walnut", 0.4) if rng.random() < 0.5 else mat.wood("floor-oak", 0.4)
    steel = mat.finish("metal-light")
    r = 17
    hook = [(x, rail_y + r * math.sin(a), z + r * math.cos(a)) for a in np.linspace(-0.5, math.pi, 12)]
    hook = hook + [(x, rail_y - 12, z - r + 2), (x, rail_y - 26, z - 4), (x, rail_y - 46, z)]
    tube("hook", hook, 1.7, steel, resolution=3)
    arc = [(x, rail_y - 46 - 62 * (abs(t) ** 1.6), z + t * 205) for t in np.linspace(-1, 1, 15)]
    tube("hanger", arc, 8, wood, resolution=3, radii=[0.9 - 0.2 * abs(t) for t in np.linspace(-1, 1, 15)])


def clothes(thing, palette, extra):
    rng = dice(thing["seed"])
    x0, w, z = thing["x"], thing["w"], thing["z"] + thing["d"] / 2
    rail_y = thing["y"] + thing["h"]
    small = thing.get("small", False)
    longest = min(thing["h"] - 60, 540 if small else 9999)
    half = min(150 if small else 205, thing["d"] / 2 - 12)
    x = x0 + 26
    colors = palette["cloth"][:]
    rng.shuffle(colors)
    k = 0
    coats = longest > 850
    while x < x0 + w - 24:
        share = (x - x0) / max(1, w)
        long = coats and share < 0.28
        length = longest * rng.uniform(0.86, 1.0) if long else longest * rng.uniform(0.72, 1) if small else min(longest, rng.uniform(640, 760))
        thick = rng.uniform(20, 27) if long else rng.uniform(13, 20)
        # People buy the same few colours: neighbours repeat them.
        color = colors[(k // 2) % len(colors)] if rng.random() < 0.7 else rng.choice(colors)
        hanger(x, rail_y, z, rng)
        garment(f"garment {k}", x, rail_y - 52, z, length, mat.cloth(color, rng.choice([50, 70, 95])), rng, rng.random() < 0.88, thick, half * rng.uniform(0.94, 1))
        x += thick * 2 + rng.uniform(8, 24)
        k += 1


def layer(name, x, z, w, d, under, over, material, seed, double):
    """One folded shirt or towel between two uneven surfaces: a round fold towards
    the viewer, a crease where it is folded twice, ends that are never quite straight."""
    along, around, cap = 36, 30, 4

    def wave(a, b, c=0.0):
        return noise.noise(Vector((a, b, seed * 3.7 + c)))

    def at(i, j):
        # The first and last rows close the ends: they shrink to the middle line.
        inside = max(0, cap - i, i - (along - 1) - cap)
        s, u = min(along - 1, max(0, i - cap)) / (along - 1) * 2 - 1, j / around * 2 * math.pi
        close = 1 - inside / cap
        # Plan with soft corners.
        slim = max(0.0, 1 - abs(s) ** 14) ** (1 / 3)
        cu, su = math.cos(u), math.sin(u)
        qx = x + w / 2 + s * w / 2 + 5 * wave(su * 1.5, cu * 1.5, 9)
        depth = d / 2 * (0.93 + 0.07 * slim)
        qz = z + d / 2 + depth * math.copysign(abs(cu) ** 0.13, cu)
        front = max(0.0, cu) ** 6
        qz += front * (7 * wave(qx / 85, 1.3) - 2)
        low, high = under(qx, qz), over(qx, qz)
        half = (high - low) / 2
        lift = math.copysign(abs(su) ** 0.62, su)
        if double:
            qz -= front * 8 * math.exp(-((lift / 0.13) ** 2))
        if inside:
            # Folded edges show at the side: two soft rolls with a crease between them.
            lift *= close
            qz = z + d / 2 + (qz - z - d / 2) * (0.9 + 0.1 * close if inside < cap else 0.9)
            roll = 5 * math.sin(math.pi * min(1.0, abs(lift) * 1.15)) - 3 * math.exp(-((lift / 0.2) ** 2))
            qx += math.copysign(1, s) * (roll + 2.5 * wave(qz / 60, 4.2))
        return (qx, (low + high) / 2 + lift * half * (0.72 + 0.28 * slim), qz)

    obj = grid(name, along + 2 * cap, around + 1, at, material, (w, 2 * d))
    normals_out(obj)
    return subdivide(obj, 1)


def folded(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    colors = palette["cloth"][:]
    rng.shuffle(colors)
    n = max(2, round(h / 41))
    cuts = [0.0]
    for _ in range(n):
        cuts.append(cuts[-1] + rng.uniform(0.75, 1.25))
    cuts = [c / cuts[-1] for c in cuts]
    shift = rng.random() * 90

    def level(k):
        # Lower layers are pressed flat, the top one lies loose.
        t = cuts[k]
        soft = 0 if k == 0 else 2.2 + 5.5 * t**2

        def surface(qx, qz):
            edge = max(abs(qx - x - w / 2) / (w / 2), abs(qz - z - d / 2) / (d / 2))
            sag = 9 * t * max(0.0, edge - 0.45) ** 2 / 0.3
            return y + t * (h - 6) + soft * noise.noise(Vector((qx / 95, qz / 95, shift + k * 0.35))) - sag

        return surface

    for k in range(n):
        iw, dd = w * rng.uniform(0.9, 0.99), d * rng.uniform(0.9, 0.98)
        ix = x + (w - iw) * rng.random()
        material = mat.cloth(colors[k % len(colors)], rng.choice([45, 60, 80]))
        layer("folded", ix, z + d - dd - 6, iw, dd, level(k), level(k + 1), material, shift + k, rng.random() < 0.7)


def basket(thing, palette, extra, handles=True):
    """Coiled rope basket."""
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    rope = mat.cloth(palette["rope"], 24)
    r = 5.2
    rows = max(6, int(h / (r * 1.72)))
    cx, cz = x + w / 2, z + d / 2
    band = rng.random() < 0.5
    pale = mat.cloth(mix(palette["rope"], "#f7f0e2", 0.62), 24)
    for i in range(rows):
        t = i / (rows - 1)
        s = 0.86 + 0.14 * math.sin(min(1, t * 1.25) * math.pi / 2)
        a, b = (w / 2 - r) * s, (d / 2 - r) * s
        q = 3.4
        points = []
        for ang in np.linspace(0, 2 * math.pi, 56, endpoint=False):
            c, sn = math.cos(ang), math.sin(ang)
            k = (abs(c) ** q + abs(sn) ** q) ** (-1 / q)
            wob = 1 + 0.006 * math.sin(ang * 5 + i * 0.7)
            points.append((cx + a * c * k * wob, y + r + i * (h - 2 * r) / (rows - 1), cz + b * sn * k * wob))
        tube("rope", points, r, pale if band and t > 0.62 else rope, closed=True, resolution=3)
    box("basket floor", cx - w * 0.34, y + 1, cz - d * 0.34, w * 0.68, 4, d * 0.68, rope, 0)
    if rng.random() < 0.65:
        soft_box("throw", x + w * 0.12, y + h * 0.55, z + d * 0.12, w * 0.76, h * 0.52, d * 0.76, cloth(rng, palette["cloth"]), 40, 14, rng.random() * 50, 12)


def storage_box(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    color = rng.choice(palette["box"])
    skin = mat.cloth(color, 40, 0.1)
    lid = min(42, h * 0.3)
    uv_box("box", x + 3, y, z + 3, w - 6, h - 3, d - 6, skin)
    uv_box("lid", x, y + h - lid, z, w, lid, d, skin)
    brass = mat.metal("brass", "#b8935a", 0.3)
    box("label", x + w / 2 - 34, y + (h - lid) * 0.42, z + d - 3, 68, 34, 2.4, brass, 0.8)
    box("paper", x + w / 2 - 28, y + (h - lid) * 0.42 + 6, z + d - 1, 56, 22, 0.9, mat.plain("paper", "#f3eee2", 0.9), 0)


def uv_box(name, x, y, z, w, h, d, material, bevel=1.6):
    corner, size = (x, y, z), (w, h, d)
    v, f, uv = [], [], []
    for axis in range(3):
        o = [a for a in range(3) if a != axis]
        for side in (0, 1):
            s = len(v)
            for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                q = [0, 0, 0]
                q[axis], q[o[0]], q[o[1]] = side * size[axis], a * size[o[0]], b * size[o[1]]
                v.append(p(*(corner[i] + q[i] for i in range(3))))
                uv.append((q[o[0]] + axis * 37, q[o[1]] + side * 53))
            f.append((s, s + 1, s + 2, s + 3))
    obj = mesh_object(name, v, f, material, uvs=uv)
    clean(obj)
    return soften(obj, bevel) if bevel else obj


def suitcase(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    look = thing.get("variant", thing["seed"]) % 3
    if thing.get("variant", 0) % 3 == 1:
        # The second one is smaller and stands a little aside.
        x, w, h = x + w * 0.06, w * 0.8, h * 0.84
    leather = mat.plain(f"leather {look}", ["#8a5a38", "#5d4232", "#3e4a4a"][look], 0.42, 0.25)
    dark = mat.plain("leather trim", "#3a271c", 0.45, 0.2)
    brass = mat.metal("brass", "#b8935a", 0.3)
    box("case", x, y, z, w, h, d - 22, leather, 22, 5)
    box("seam", x - 1, y + h * 0.62, z - 1, w + 2, 5, d - 20, dark, 2)
    for k in (0.2, 0.74):
        box("strap", x + w * k, y - 0.5, z - 1.5, 32, h + 2, d - 19, dark, 4)
        box("buckle", x + w * k + 2, y + h * 0.42, z + d - 21, 28, 34, 4, brass, 1.5)
    arc = [(x + w / 2 + 62 * math.cos(a), y + h * 0.5, z + d - 24 + 24 * math.sin(a)) for a in np.linspace(math.pi, 0, 14)]
    tube("handle", arc, 7, dark)


# --- shelves ----------------------------------------------------------------


def book(x, y, z, t, h, d, color, rng, lying=False):
    """One book. Standing: spine towards the viewer. Lying: spine too, on its side."""
    cover = mat.plain(f"cover {color}", color, 0.55, 0.12)
    pages = mat.plain("pages", "#efe6d3", 0.95, 0.12)
    w_, h_ = (h, t) if lying else (t, h)
    c = min(2.2, t * 0.16)
    r = 2.0
    if lying:
        uv_box("pages", x + 3, y + c, z, w_ - 6, h_ - 2 * c, d - 3, pages, 0)
        box("cover", x, y, z - 1, w_, c, d, cover, 0.6)
        box("cover", x, y + h_ - c, z - 1, w_, c, d, cover, 0.6)
        box("spine", x, y, z + d - 4, w_, h_, 4, cover, r)
    else:
        uv_box("pages", x + c, y + 3, z, w_ - 2 * c, h_ - 6, d - 3, pages, 0)
        box("cover", x, y, z - 1, c, h_, d, cover, 0.6)
        box("cover", x + w_ - c, y, z - 1, c, h_, d, cover, 0.6)
        box("spine", x, y, z + d - 4, w_, h_, 4.5, cover, r)
    if t > 14 and rng.random() < 0.55:
        ink = mat.plain("ink light", "#efe7d6", 0.5) if sum(int(color[i : i + 2], 16) for i in (1, 3, 5)) < 400 else mat.plain("ink dark", "#3b3733", 0.5)
        marks = rng.choice([[(0.8, 0.006), (0.77, 0.006), (0.12, 0.006)], [(0.52, 0.26)], [(0.87, 0.006), (0.4, 0.3), (0.13, 0.006)], [(0.1, 0.025)]])
        for at, size in marks:
            if lying:
                box("mark", x + w_ * at, y + h_ * 0.32, z + d + 0.42, w_ * size, h_ * 0.36, 0.25, ink, 0)
            else:
                box("mark", x + w_ * (0.42 if size > 0.1 else 0.12), y + h_ * at, z + d + 0.42, w_ * (0.16 if size > 0.1 else 0.76), h_ * size, 0.25, ink, 0)


def books(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    end = x + w
    base = rng.uniform(0.76, 0.9) * h
    while True:
        t = rng.uniform(13, 38)
        if x + t > end:
            break
        bh = min(h, base * rng.choice([0.8, 0.88, 0.94, 1.0, 1.0, 1.06, 1.12]) * rng.uniform(0.98, 1.02))
        bd = d * rng.uniform(0.82, 1)
        book(x, y, z + d - bd - rng.uniform(0, 5), t, bh, bd - 1, rng.choice(palette["book"]), rng)
        x += t + rng.uniform(0.3, 1.2)


def book_stack(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    top = y + h
    k = 0
    while top - y > 12:
        t = min(top - y, rng.uniform(16, 34))
        s = 1 - 0.05 * k * rng.random()
        bw, bd = w * s * rng.uniform(0.9, 1), d * s * rng.uniform(0.9, 1)
        book(x + (w - bw) / 2 + rng.uniform(-4, 4), y, z + (d - bd) / 2, t, bw, bd - 1, rng.choice(palette["book"]), rng, True)
        y += t
        k += 1


PROFILES = [
    [(0.0, 0.0), (0.62, 0.0), (0.78, 0.06), (0.97, 0.28), (1.0, 0.45), (0.86, 0.66), (0.5, 0.82), (0.36, 0.9), (0.4, 1.0), (0.32, 0.99), (0.29, 0.9), (0.3, 0.8), (0.0, 0.7)],
    [(0.0, 0.0), (0.7, 0.0), (0.76, 0.03), (0.84, 0.4), (0.98, 0.78), (1.0, 0.9), (0.93, 1.0), (0.86, 0.99), (0.9, 0.88), (0.74, 0.4), (0.0, 0.2)],
    [(0.0, 0.0), (0.8, 0.0), (0.95, 0.05), (1.0, 0.16), (0.98, 0.5), (0.8, 0.62), (0.34, 0.72), (0.27, 0.8), (0.27, 0.95), (0.33, 1.0), (0.24, 0.99), (0.2, 0.8), (0.0, 0.7)],
]


def turned(name, profile, cx, y, cz, radius, height, material):
    return subdivide(lathe(name, [(r * radius, h * height) for r, h in profile], material, (cx, y, cz), 40), 2)


def vase(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    turned("vase", rng.choice(PROFILES), x + w / 2, y, z + d / 2, min(w, d) / 2, h, mat.ceramic(rng.choice(palette["clay"])))


def leaf_mesh(name, length, width, material, bend=0.25, fold=0.18, tip=1.0):
    """A leaf along +x of Blender, base in the origin, in metres."""
    rows, cols = 21, 9
    v, f = [], []
    for i in range(rows):
        t = i / (rows - 1)
        half = width / 2 * math.sin(math.pi * min(1, t * 0.97 + 0.03) ** (0.75 * tip)) ** 0.85 if 0 < i < rows - 1 else width * 0.02
        for j in range(cols):
            s = j / (cols - 1) * 2 - 1
            v.append((length * t * MM, s * half * MM, (-(t**2) * length * bend + (abs(s) ** 1.4) * half * fold * 2 - math.exp(-((s / 0.13) ** 2)) * width * 0.012 + math.sin(t * 34 - abs(s) * 5) * width * 0.006 * min(1, abs(s) * 3) + math.sin(t * 9 + s * 2) * width * 0.02) * MM))
    for i in range(rows - 1):
        for j in range(cols - 1):
            f.append((i * cols + j, (i + 1) * cols + j, (i + 1) * cols + j + 1, i * cols + j + 1))
    import bpy

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(v, [], f)
    mesh.polygons.foreach_set("use_smooth", [True] * len(f))
    mesh.materials.append(material)
    return mesh


def put_leaf(mesh, at, direction, roll, scale=1.0):
    import bpy

    obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    d = Vector((direction[0], -direction[2], direction[1])).normalized()
    q = d.to_track_quat("X", "Z")
    obj.rotation_mode = "QUATERNION"
    from mathutils import Quaternion

    obj.rotation_quaternion = q @ Quaternion((1, 0, 0), roll)
    obj.location = p(*at)
    obj.scale = (scale,) * 3
    return obj


def stem_path(start, direction, length, bend, rng, n=12):
    """Points of a stem that slowly gives in to its weight or turns to the light."""
    q = np.array(start, float)
    d = np.array(direction, float)
    d /= np.linalg.norm(d)
    out = [tuple(q)]
    for _ in range(n - 1):
        d = d + np.array([rng.uniform(-0.09, 0.09), bend, rng.uniform(-0.09, 0.09)])
        d /= np.linalg.norm(d)
        q = q + d * length / (n - 1)
        out.append(tuple(q))
    return out


def branches(thing, palette, extra):
    """Eucalyptus or dry twigs in a vase."""
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    cx, cz = x + w / 2, z + d / 2
    vh = min(230, h * 0.42)
    turned("vase", PROFILES[2 if rng.random() < 0.6 else 0], cx, y, cz, min(62, w * 0.24), vh, mat.ceramic(rng.choice(palette["clay"])))
    green = rng.random() < 0.7
    skin = mat.leaf("#7d8f7c", "#a3ae95") if green else mat.leaf("#b98c5e", "#8a5c3a")
    bark = mat.plain("bark", "#6d5540", 0.85, 0.2)
    leaves = [leaf_mesh(f"leaf {i}", 46 - 8 * i, 30 - 5 * i, skin, 0.15, 0.12, 0.9) for i in range(3)]
    for _ in range(rng.randint(6, 8)):
        a = rng.uniform(0, 6.283)
        spread = rng.uniform(0.12, 0.5)
        path = stem_path((cx, y + vh * 0.86, cz), (math.cos(a) * spread, 1, math.sin(a) * spread * 0.7), (h - vh) * rng.uniform(0.75, 1.02), -0.012, rng)
        tube("stem", path, 1.7, bark, resolution=2, radii=list(np.linspace(1, 0.45, len(path))))
        for i in range(2, len(path) - 1):
            for k in (0, 1, 2):
                t = rng.random()
                q = [path[i][m] + (path[i + 1][m] - path[i][m]) * t for m in range(3)]
                b = i * 1.7 + k * 2.1 + rng.uniform(-0.4, 0.4)
                put_leaf(rng.choice(leaves), q, (math.cos(b), rng.uniform(0.1, 0.7), math.sin(b)), rng.uniform(-0.8, 0.8), rng.uniform(0.7, 1.05))


def pot_plant(thing, palette, extra):
    """Small trailing or upright plant."""
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    cx, cz, r = x + w / 2, z + d / 2, min(w, d) * 0.3
    ph = min(h * 0.45, r * 1.9)
    pot = [(0.0, 0.0), (0.74, 0.0), (0.8, 0.04), (0.97, 0.9), (1.0, 1.0), (0.9, 1.0), (0.87, 0.88), (0.0, 0.86)]
    turned("pot", pot, cx, y, cz, r, ph, mat.ceramic(rng.choice(palette["clay"])))
    skin = mat.leaf("#3f6a3c", "#6f9450")
    leaves = [leaf_mesh(f"leaf {i}", (h - ph) * (0.42 - 0.06 * i), (h - ph) * (0.24 - 0.03 * i), skin, 0.3, 0.16, 0.8) for i in range(3)]
    n = 30
    for i in range(n):
        a = i * 2.399
        t = i / n
        up = 0.35 + 1.5 * (1 - t)
        reach = r * 0.55 * t
        root = (cx + math.cos(a) * reach * 0.6, y + ph * 0.86, cz + math.sin(a) * reach * 0.6)
        length = (h - ph) * (0.62 - 0.32 * t) * rng.uniform(0.85, 1.1)
        path = stem_path(root, (math.cos(a) * (0.25 + 0.75 * t), up, math.sin(a) * (0.25 + 0.75 * t)), length, -0.05, rng, 7)
        end = path[-1]
        limit = (w / 2 - 25) / max(1, abs(end[0] - cx), abs(end[2] - cz))
        if limit < 1:
            path = [(cx + (q[0] - cx) * limit, q[1], cz + (q[2] - cz) * limit) for q in path]
        tube("stem", path, 1.3, skin, resolution=2)
        put_leaf(rng.choice(leaves), path[-1], (math.cos(a), 0.15 + 0.5 * (1 - t), math.sin(a)), rng.uniform(-0.5, 0.5), rng.uniform(0.6, 0.95))


def bowl(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    shape = [(0.0, 0.03), (0.3, 0.0), (0.38, 0.02), (0.72, 0.34), (0.95, 0.8), (1.0, 1.0), (0.96, 1.0), (0.88, 0.78), (0.64, 0.38), (0.3, 0.16), (0.0, 0.13)]
    turned("bowl", shape, x + w / 2, y, z + d / 2, min(w, d) / 2, h, mat.ceramic(rng.choice(palette["clay"])))


def fruit(thing, palette, extra):
    rng = dice(thing["seed"])
    bowl(thing, palette, extra)
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    skins = [mat.plain("lemon", "#e3b83a", 0.42, 0.5), mat.plain("orange", "#d9822b", 0.45, 0.6), mat.plain("apple", "#9c3a26", 0.3)]
    kind = rng.choice(skins)
    r = min(w, d) * 0.13
    for i, (a, k, up) in enumerate([(0, 0.42, 0.5), (1.25, 0.42, 0.52), (2.5, 0.42, 0.5), (3.77, 0.42, 0.53), (5.03, 0.42, 0.5), (0.6, 0.12, 0.98)]):
        q = (x + w / 2 + math.cos(a) * k * w / 2, y + h * up + r * 0.4, z + d / 2 + math.sin(a) * k * d / 2)
        shape = [(math.sin(t) * r * (1 - 0.06 * math.cos(3 * t)), r - math.cos(t) * r) for t in np.linspace(0.02, math.pi - 0.02, 14)]
        lathe("fruit", shape, kind, q, 24)


def frame(thing, palette, extra):
    """Own abstract print in a thin frame, leaning on the back."""
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    import bpy

    before = set(bpy.data.objects)
    picture(x, y, 0, w, h, palette, rng, variant=thing.get("variant"))
    a = math.asin(min(0.3, (d - 22) / h))
    base = p(0, y, z + d - 20)
    for obj in set(bpy.data.objects) - before:
        obj.rotation_euler[0] = -a
        # Turned around the lower edge.
        by, bz = 0.0, base[2]
        obj.location = (0, base[1] - (by * math.cos(-a) - bz * math.sin(-a)), bz - (by * math.sin(-a) + bz * math.cos(-a)))


def picture(x, y, z, w, h, palette, rng, wood=None, variant=None):
    """Framed print, back on z. Arches, circles and bands in the colours of the room."""
    rim = 14 if w < 400 else 20
    timber = wood or (mat.wood("walnut", 0.4) if rng.random() < 0.4 else mat.finish("metal-dark"))
    for bx, by, bw, bh in ((x, y, rim, h), (x + w - rim, y, rim, h), (x + rim, y, w - 2 * rim, rim), (x + rim, y + h - rim, w - 2 * rim, rim)):
        uv = uv_box("frame", bx, by, z, bw, bh, 18, timber, 1.2)
        layer = uv.data.uv_layers.active
        if layer:
            for item in layer.data:
                item.uv = (item.uv[0] / 620, item.uv[1] / 2600)
    paper = mat.plain("print paper", "#f1ebdf", 0.95)
    box("print", x + rim, y + rim, z + 2, w - 2 * rim, h - 2 * rim, 5, paper, 0)
    ix, iy, iw, ih = x + w * 0.2, y + h * 0.18, w * 0.6, h * 0.64
    tones = [palette["book"][1], palette["clay"][1], palette["cloth"][3], palette["book"][4 % len(palette["book"])]]
    rng.shuffle(tones)

    def flat(points, color, k):
        mesh_object("shape", [p(a, b, z + 7.2 + 0.12 * k) for a, b in points], [tuple(range(len(points)))], mat.plain(f"print {color}", color, 0.95))

    style = rng.randint(0, 2)
    if variant is not None:
        style = variant % 5
    if style == 3:
        # Hills, one behind the other.
        for k in range(3):
            level = ih * (0.72 - 0.24 * k)
            line = [(ix + iw * t, iy + level + ih * 0.09 * math.sin(3.2 * t + 1.9 * k)) for t in np.linspace(0, 1, 30)]
            flat([(ix, iy)] + [(ix + iw, iy)] + line[::-1], tones[k], k)
    elif style == 4:
        # Two upright leaves.
        for k, cx in enumerate((ix + iw * 0.3, ix + iw * 0.7)):
            side = [(iw * 0.2 * math.sin(math.pi * t), iy + ih * ((0.12 if k else 0) + 0.86 * t)) for t in np.linspace(0, 1, 30)]
            flat([(cx + a, b) for a, b in side] + [(cx - a, b) for a, b in side[::-1][1:-1]], tones[k], k)
    elif style == 0:
        for k, s in enumerate((1, 0.72, 0.42)):
            r = iw / 2 * s
            cx = ix + iw / 2
            top = [(cx + r * math.cos(a), iy + ih - iw / 2 + r * math.sin(a)) for a in np.linspace(0, math.pi, 40)]
            flat([(cx + r, iy)] + top + [(cx - r, iy)], tones[k], k)
    elif style == 1:
        r = iw * 0.3
        flat([(ix, iy), (ix + iw, iy), (ix + iw, iy + ih * 0.38), (ix, iy + ih * 0.3)], tones[0], 0)
        flat([(ix, iy), (ix + iw, iy), (ix + iw, iy + ih * 0.18), (ix, iy + ih * 0.24)], tones[1], 1)
        flat([(ix + iw * 0.6 + r * math.cos(a), iy + ih * 0.72 + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 60, endpoint=False)], tones[2], 2)
    else:
        r = iw / 2
        flat([(ix + r + r * math.cos(a), iy + ih - r + r * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 40)], tones[0], 0)
        flat([(ix + r + r * math.cos(a), iy + r + r * math.sin(a)) for a in np.linspace(math.pi / 2, 1.5 * math.pi, 40)], tones[1], 1)


def table_lamp(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    cx, cz = x + w / 2, z + d / 2
    turned("lamp foot", PROFILES[0], cx, y, cz, w * 0.27, h * 0.56, mat.ceramic(rng.choice(palette["clay"])))
    shade(cx, y + h * 0.55, cz, w / 2, w / 2 * 0.72, h * 0.45, extra["glow"])


def shade(cx, y, cz, r0, r1, h, glow):
    linen = mat.cloth("#efe6d6", 60, 0.1, variant=1)
    if glow:
        n = linen.node_tree.nodes["Principled BSDF"]
        n.inputs["Emission Color"].default_value = (1.0, 0.62, 0.3, 1)
        n.inputs["Emission Strength"].default_value = glow
    n = 48
    grid("shade", 2, n + 1, lambda i, j: (cx + (r0 + (r1 - r0) * i) * math.cos(2 * math.pi * j / n), y + h * i, cz + (r0 + (r1 - r0) * i) * math.sin(2 * math.pi * j / n)), linen, (600, h))
    if glow:
        import bpy

        lamp = bpy.data.lights.new("bulb", "POINT")
        lamp.energy = 9 * glow
        lamp.color = (1.0, 0.66, 0.36)
        lamp.shadow_soft_size = 0.11
        bulb = bpy.data.objects.new("bulb", lamp)
        bulb.location = p(cx, y + h * 0.4, cz)
        bpy.context.scene.collection.objects.link(bulb)


def candle(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    cx, cz = x + w / 2, z + d / 2
    cup = [(0.0, 0.0), (0.92, 0.0), (1.0, 0.06), (1.0, 1.0), (0.92, 1.0), (0.92, 0.72), (0.0, 0.7)]
    lathe("candle", [(r * w / 2, k * h * 0.8) for r, k in cup], mat.ceramic(rng.choice(palette["clay"])), (cx, y, cz))
    tube("wick", [(cx, y + h * 0.55, cz), (cx + 1, y + h * 0.7, cz)], 0.9, mat.plain("wick", "#2a2421", 0.9))


def tray(thing, palette, extra):
    rng = dice(thing["seed"])
    x, y, z, w, h, d = (thing[k] for k in "xyzwhd")
    timber = mat.wood("walnut", 0.42)
    for args in ((x, y, z, w, 9, d), (x, y, z, 9, h, d), (x + w - 9, y, z, 9, h, d), (x, y, z, w, h, 9), (x, y, z + d - 9, w, h, 9)):
        wood_box("tray", *args, timber)


def wood_box(name, x, y, z, w, h, d, material, bevel=2.0, seed=0.0):
    """Box with the grain along its longest side."""
    obj = uv_box(name, x, y, z, w, h, d, material, bevel)
    size = (w, h, d)
    grain = max(range(3), key=lambda a: size[a])
    layer = obj.data.uv_layers.active.data
    for face in obj.data.polygons:
        n = [abs(face.normal.x), abs(face.normal.z), abs(face.normal.y)]
        axis = max(range(3), key=lambda a: n[a])
        o = [a for a in range(3) if a != axis]
        along = grain if grain in o else o[0]
        across = o[0] if o[1] == along else o[1]
        for li in face.loop_indices:
            c = obj.data.vertices[obj.data.loops[li].vertex_index].co
            q = (c.x / MM, c.z / MM, -c.y / MM)
            layer[li].uv = (q[across] / 620 + seed, q[along] / 2600 + seed * 3.7)
    return obj


THINGS = {
    "clothes": clothes,
    "folded": folded,
    "basket": basket,
    "box": storage_box,
    "suitcase": suitcase,
    "books": books,
    "book-stack": book_stack,
    "vase": vase,
    "branches": branches,
    "plant": pot_plant,
    "bowl": bowl,
    "fruit": fruit,
    "frame": frame,
    "lamp": table_lamp,
    "candle": candle,
    "tray": tray,
}


def build(thing, style, glow=0.0):
    from .appliances import THINGS as BOUGHT

    maker = THINGS.get(thing["kind"]) or BOUGHT[thing["kind"]]
    maker(thing, PALETTES[style], {"glow": glow, "style": style})
