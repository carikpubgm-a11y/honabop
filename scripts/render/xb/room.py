"""Rooms: shell, daylight and what stands on the floor. Five styles."""

import math

import bpy
import numpy as np

from . import materials as mat
from .base import MM, box, dice, grid, lathe, link, mesh_object, mix, p, soften, srgb, subdivide, tube
from .things import PALETTES, leaf_mesh, picture, put_leaf, shade, soft_box, stem_path, turned, uv_box, wood_box

STYLES = {
    "light": dict(wall="#ece7dd", floor=("planks", "floor-oak", 0.42), ceiling="#f7f5f0", rug="#e4dccd", rug2="#b9a88e", curtain="#f4efe6", trim="#f5f2ea", sun=(3.4, "#fff0dc", 38), sky=(1.0, "#dfeaf5"), seat="#d8cdb9", accent="#b77f62", exposure=-0.1, walls=[{}, dict(wall="#ddd3c4", trim="#ebe5d9"), dict(wall="#d3d6d4", trim="#eceeec"), dict(wall="#e2cfc0", trim="#efe4da")]),
    "terracotta": dict(wall="#c99580", wall2="#bd846d", floor=("herringbone", "floor-oak", 0.4), ceiling="#f1e6da", rug="#ecdfcb", rug2="#a9512f", curtain="#efe3d0", trim="#c48d77", sun=(4.2, "#ffe6cb", 29), sky=(1.0, "#e9e9e6"), seat="#e7d8c1", accent="#7a3b28", exposure=0.0),
    "sage": dict(wall="#a7ad98", floor=("planks", "floor-oak", 0.42), ceiling="#f0efe7", rug="#e9e5d6", rug2="#7f8f78", curtain="#f0ede2", trim="#a7ad98", panels=True, sun=(3.2, "#fff2df", 42), sky=(1.0, "#e2ebee"), seat="#cfc6b0", accent="#5f7059", exposure=0.0),
    "night": dict(wall="#65707b", floor=("planks", "walnut", 0.4), ceiling="#b4b8bc", rug="#8b8d90", rug2="#39434d", curtain="#8f959b", trim="#65707b", sun=(0.0, "#a8c0e0", 25), sky=(0.55, "#8fa9d0"), seat="#8a6f5a", accent="#a0643f", glow=5.0, exposure=0.75),
    "loft": dict(wall="concrete", floor=("planks", "walnut", 0.45), ceiling="#b9b6b0", rug="#c9c3b7", rug2="#54504a", curtain="#d8d3c8", trim="#2b2d30", loft=True, sun=(3.6, "#ffe9cf", 34), sky=(1.25, "#dbe6f0"), seat="#7d4f33", accent="#2b2d30", blanket="#a08a72", exposure=0.6),
}


#: Wool and pattern. The seed of the picture chooses, so two rooms of one style differ.
RUGS = {
    "light": [("#e4dccd", "#b9a88e"), ("#b9674a", "#e9d8c2"), ("#8f9a86", "#e6e2d3"), ("#d9c3a3", "#7d5a40")],
    "terracotta": [("#ecdfcb", "#a9512f"), ("#8d4a33", "#ecdcc4"), ("#dcc7a6", "#6f3a28")],
    "sage": [("#e9e5d6", "#7f8f78"), ("#5f7059", "#d9d6c2"), ("#d7bd98", "#8a5f40")],
    "night": [("#8b8d90", "#39434d"), ("#7a4a35", "#b8a18c")],
    "loft": [("#c9c3b7", "#54504a"), ("#8a4f38", "#d3c2ab"), ("#4b5157", "#a9a59b")],
}


class Room:
    def __init__(self, scene):
        self.scene = scene
        self.stage = scene["stage"]
        self.style = STYLES[self.stage["style"]]
        self.palette = PALETTES[self.stage["style"]]
        self.rng = dice(scene["seed"] + 17)
        looks = RUGS[self.stage["style"]]
        self.rugs = looks[scene["seed"] % len(looks)]
        if "walls" in self.style:
            self.style = {**self.style, **self.style["walls"][scene["seed"] // 7 % len(self.style["walls"])]}
        size, cam = scene["size"], scene["camera"]["at"]
        self.w, self.h, self.d = size["w"], size["h"], size["d"]
        self.left = self.stage["window"] == "left"
        near = 900 if self.h > 1300 else 1100
        self.x0 = min(-near, cam[0] - 700)
        self.x1 = max(self.w + near, cam[0] + 700)
        self.z1 = cam[2] + 900
        self.top = max(2700, self.h + 160)
        self.glow = self.style.get("glow", 0.0)

    def build(self):
        self.shell()
        self.floor()
        self.windows()
        self.lights()
        for i, name in enumerate(self.stage["floor"]):
            getattr(self, "put_" + name)(dice(self.scene["seed"] * 31 + i))
        if self.h < 1300:
            self.wall_art()

    # --- shell ---------------------------------------------------------

    def wall_paint(self):
        s = self.style
        if s["wall"] == "concrete":
            return mat.concrete()
        if "wall2" in s:
            return mat.limewash(s["wall"], s["wall2"])
        return mat.paint(s["wall"])

    def shell(self):
        s, wall = self.style, self.wall_paint()
        x0, x1, z1, top = self.x0, self.x1, self.z1, self.top
        back = -4
        t = 160
        box("wall back", x0 - t, 0, back - t, x1 - x0 + 2 * t, top, t, wall, 0)
        box("wall front", x0 - t, 0, z1, x1 - x0 + 2 * t, top, t, wall, 0)
        box("ceiling", x0 - t, top, back - t, x1 - x0 + 2 * t, t, z1 - back + 2 * t, mat.paint(s["ceiling"]), 0)
        plain = x1 if self.left else x0 - t
        box("wall side", plain, 0, back, t, top, z1 - back, wall, 0)
        trim = mat.plain(f"trim {s['trim']}", s["trim"], 0.5)
        gaps = [(x0, -2), (self.w + 2, x1)]
        if self.stage["niche"]:
            depth = self.d + 60 if self.h > 1300 else 0
            if depth:
                # Two short walls and a bulkhead: the furniture is built in.
                box("pier", x0 - 1, 0, back, -4 - x0, top, depth - back, wall, 0)
                box("pier", self.w + 5, 0, back, x1 - self.w - 4, top, depth - back, wall, 0)
                box("bulkhead", -5, self.h + 8, back, self.w + 10, top - self.h - 8, depth - back, wall, 0)
                for a, b in ((x0, -5), (self.w + 5, x1)):
                    box("skirting", a, 0, depth, b - a, 90, 14, trim, 2)
                gaps = []
        for a, b in gaps:
            box("skirting", a, 0, back, b - a, 90, 14, trim, 2)
        inner = x0 if self.left else x1
        first = depth if self.stage["niche"] and self.h > 1300 else back
        box("skirting window", inner - (0 if self.left else 14), 0, first + 14, 14, 90, z1 - first - 14, trim, 2)
        box("skirting front", x0, 0, z1 - 14, x1 - x0, 90, 14, trim, 2)
        box("skirting side", plain + (0 if self.left else t) - (14 if self.left else 0), 0, back + 14, 14, 90, z1 - back, trim, 2)
        if s.get("panels") and not (self.stage["niche"] and self.h > 1300):
            for a, b in gaps:
                # Clear of the furniture, so no frame disappears half behind it.
                self.mouldings(a + (110 if a > 0 else 0), b - (110 if b <= 0 else 0), wall)
        # Nothing on the wall behind a hutch or a high shelf: a frame would push through its back.
        tallest = max(piece["y"] + piece["h"] for piece in self.scene["pieces"])
        if self.h < 1300 and tallest < 1000 and s.get("panels"):
            self.mouldings(0, self.w, wall, 1050, "mirror" in self.stage["floor"])

    def mouldings(self, a, b, paint, low=170, one=False):
        """Applied frames on the wall."""
        width = b - a
        if width < 380:
            return
        n = 1 if one else max(1, round(width / 900))
        cell = width / n
        for i in range(n):
            x, w = a + i * cell + 80, cell - 160
            for y, h in (((170, 700), (970, self.top - 1140)) if low == 170 else ((low, self.top - low - 170),)):
                r = 22
                for bx, by, bw, bh in ((x, y, w, r), (x, y + h - r, w, r), (x, y + r, r, h - 2 * r), (x + w - r, y + r, r, h - 2 * r)):
                    box("moulding", bx, by, -4, bw, bh, 13, paint, 5, 3)

    # --- floor ---------------------------------------------------------

    def floor(self):
        kind, wood, rough = self.style["floor"]
        material = mat.wood(wood, rough, relief=0.14)
        x0, x1, z1 = self.x0 - 100, self.x1 + 100, self.z1 + 100
        rng = np.random.default_rng(self.scene["seed"])
        v, f, uv = [], [], []

        def plank(cx, cz, length, width, angle):
            ca, sa = math.cos(angle), math.sin(angle)
            u, k = rng.random(), rng.random()
            lift = rng.uniform(0, 0.25)
            flip = 1 if rng.random() < 0.5 else -1
            rings = [(length / 2 - 1.6, width / 2 - 1.6, lift), (length / 2 - 0.4, width / 2 - 0.4, lift - 1.4)]
            start = len(v)
            for a, b, y in rings:
                for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    lx, lz = a * sx, b * sz
                    v.append(p(cx + lx * ca - lz * sa, y, cz + lx * sa + lz * ca))
                    uv_of.append((u + lz * flip / 620, k + lx * flip / 2600))
            f.append((start, start + 1, start + 2, start + 3))
            for i in range(4):
                j = (i + 1) % 4
                f.append((start + 4 + i, start + 4 + j, start + j, start + i))

        uv_of = []
        if kind == "planks":
            width, length = 190.0, 2200.0
            z = -20.0
            while z < z1:
                x = x0 - rng.uniform(0, length)
                while x < x1:
                    plank(x + length / 2, z + width / 2, length, width, 0)
                    x += length
                z += width
        else:
            # In a grid turned by 45 degrees: row r holds a lying plank from column r on,
            # the next n columns are covered by standing ones.
            n, width = 6, 105.0
            length = n * width
            c45 = math.sqrt(0.5)
            cx, cz = (x0 + x1) / 2, z1 / 2
            reach = int(math.hypot(x1 - x0, z1) / width / 2) + 2 * n

            def put(gx, gz, angle):
                x, z = (gx - gz) * c45 + cx, (gx + gz) * c45 + cz
                if x0 - length < x < x1 + length and -length < z < z1 + length:
                    plank(x, z, length, width, angle)

            for r in range(-reach, reach):
                for m in range(-reach // (2 * n) - 1, reach // (2 * n) + 2):
                    put((r + 2 * n * m + n / 2) * width, (r + 0.5) * width, math.pi / 4)
                    put((r + 0.5) * width, (r - 2 * n + 1 + n / 2 + 2 * n * m) * width, 3 * math.pi / 4)
        for face in f:
            uv += [uv_of[i] for i in face]
        obj = mesh_object("floor", v, f, material, uvs=uv)
        import bmesh

        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for face in bm.faces:
            if face.normal.z < 0:
                face.normal_flip()
        bm.to_mesh(obj.data)
        bm.free()
        box("under floor", x0, -30, -200, x1 - x0, 28, z1 + 200, mat.plain("gap", "#3a2a1c", 0.95), 0)

    # --- daylight ------------------------------------------------------

    def windows(self):
        """Tall windows in one side wall."""
        s, wall = self.style, self.wall_paint()
        t, back = 160, -4
        x = self.x0 - t if self.left else self.x1
        inner = self.x0 if self.left else self.x1
        into = 1 if self.left else -1
        sill, head = (120, 2420) if not s.get("loft") else (420, 2480)
        head = min(head, self.top - 200)
        first = self.d + 380
        wide = 1250
        openings = [(first, first + wide)]
        if self.z1 - 500 > first + wide * 2 + 420:
            openings.append((first + wide + 420, first + 2 * wide + 420))
        cursor = back
        for a, b in openings:
            box("wall window", x, 0, cursor, t, self.top, a - cursor, wall, 0)
            box("wall under", x, 0, a, t, sill, b - a, wall, 0)
            box("wall over", x, head, a, t, self.top - head, b - a, wall, 0)
            self.window(x + t / 2, sill, head, a, b)
            self.curtains(inner + into * 70, sill, head, a, b)
            cursor = b
        box("wall window", x, 0, cursor, t, self.top, self.z1 - cursor, wall, 0)
        # Balcony slab outside: hides the ends of the floor boards.
        out = x - 2500 if self.left else x + t
        box("balcony", out, 1, back - 9000, 2500, 8, self.z1 + 14000, mat.paint("#e9e6e0"), 0)
        self.openings, self.sill, self.head, self.into = openings, sill, head, into

    def window(self, x, sill, head, a, b):
        loft = self.style.get("loft")
        paint = mat.finish("metal-dark") if loft else mat.plain("window white", "#f4f2ec", 0.4)
        w = 34 if loft else 58
        box("sash", x - 30, sill, a, 60, head - sill, w, paint, 2)
        box("sash", x - 30, sill, b - w, 60, head - sill, w, paint, 2)
        # Between the uprights: two faces in one plane would flicker black.
        box("sash", x - 30, sill, a + w - 1, 60, w, b - a - 2 * w + 2, paint, 0.5)
        box("sash", x - 30, head - w, a + w - 1, 60, w, b - a - 2 * w + 2, paint, 0.5)
        columns, rows = (3, 4) if loft else (2, 1)
        for i in range(1, columns):
            box("bar", x - 22, sill, a + (b - a) * i / columns - w / 3, 44, head - sill, w / 1.5, paint, 2)
        for i in range(1, rows):
            box("bar", x - 20, sill + (head - sill) * i / rows - w / 3, a, 40, w / 1.5, b - a, paint, 2)
        if not loft:
            box("bar", x - 20, head - 520, a, 40, w / 1.5, b - a, paint, 2)

    def curtains(self, x, sill, head, a, b):
        if self.style.get("loft"):
            return
        rng = self.rng
        sheer = curtain_cloth(self.style["curtain"])
        top = min(self.top - 40, head + 160)
        tube("curtain rail", [(x, top, a - 260), (x, top, b + 260)], 9, mat.finish("metal-dark"))
        for start, end in ((a - 230, a + 130), (b - 130, b + 230)):
            phase = rng.uniform(0, 6)
            folds = rng.randint(8, 10)

            def at(i, j, start=start, end=end, phase=phase, folds=folds):
                t, u = i / 11, j / 119
                z = start + (end - start) * u + 6 * math.sin(t * 4 + u * 5)
                depth = 34 * (0.85 + 0.2 * math.sin(u * 7 + phase))
                return (x + depth * math.sin(u * folds * 2 * math.pi + phase + 0.35 * math.sin(t * 3)) + 8 * math.sin(t * 5 + u * 9), top - 18 - (top - 26) * t, z)

            grid("curtain", 12, 120, at, sheer, (900, 2500))

    def lights(self):
        s = self.style
        energy, color, height = s["sun"]
        world = bpy.data.worlds.new("sky")
        world.use_nodes = True
        node = world.node_tree.nodes["Background"]
        node.inputs[0].default_value = srgb(s["sky"][1])
        node.inputs[1].default_value = s["sky"][0] * 1.1
        bpy.context.scene.world = world
        if energy:
            sun = bpy.data.lights.new("sun", "SUN")
            sun.energy = energy * 2.0
            sun.color = srgb(color)[:3]
            sun.angle = math.radians(1.1)
            lamp = link(bpy.data.objects.new("sun", sun))
            up = math.radians(height)
            # Through the window, across the floor, on to the lower part of the furniture.
            side = math.radians(self.rng.uniform(24, 34))
            way = (self.into * math.cos(side) * math.cos(up), -math.sin(up), -math.sin(side) * math.cos(up))
            aim(lamp, way)
        # What one sees through the panes: only bright haze, as in a photo exposed for the room.
        xs = self.x0 - 2600 if self.left else self.x1 + 2600
        far, near, top = -9000, self.z1 + 5000, 5200
        # In the evening the street goes on far down, else the lower edge shows as a hard line.
        low, v = (-7000, -6400 / (top + 600)) if self.glow else (-600, 0)
        pane = mesh_object("haze", [p(xs, low, far), p(xs, low, near), p(xs, top, near), p(xs, top, far)], [(0, 1, 2, 3)], outside(self.scene["seed"], bool(self.glow)), uvs=[(0, v), (1, v), (1, 1), (0, 1)])
        pane.visible_diffuse = pane.visible_shadow = pane.visible_transmission = False
        for a, b in self.openings:
            # Light of the sky, sent in through the opening.
            x = (self.x0 - 40) if self.left else (self.x1 + 40)
            self.area("sky", (x, (self.sill + self.head) / 2, (a + b) / 2), (self.into, -0.12, 0), b - a - 60, self.head - self.sill - 60, s["sky"][0] * 78, s["sky"][1])
        # The rest of the flat behind the photographer: a wide, weak, warm glow.
        cx = (self.x0 + self.x1) / 2
        self.area("fill", (cx, self.top * 0.62, self.z1 - 60), (0, -0.05, -1), (self.x1 - self.x0) * 0.8, self.top * 0.7, 30 if self.glow else 18 if s.get("loft") else 9, "#ffe9d2")
        if self.glow:
            self.area("ceiling", (self.w / 2, self.top - 30, self.d + 900), (0, -1, -0.25), 2600, 1300, 120, "#ffe9d2")
        bpy.context.scene.view_settings.exposure = s["exposure"]

    def area(self, name, at, way, w, h, energy, color):
        light = bpy.data.lights.new(name, "AREA")
        light.shape = "RECTANGLE"
        light.size, light.size_y = w * MM, h * MM
        light.energy = energy
        light.color = srgb(color)[:3]
        lamp = link(bpy.data.objects.new(name, light))
        lamp.location = p(*at)
        aim(lamp, way)
        lamp.visible_camera = False
        lamp.visible_glossy = False
        return lamp

    # --- on the floor --------------------------------------------------

    def put_rug(self, rng):
        s = self.style
        w = min(3000, max(1700, self.w * 0.95)) if self.scene["kind"] != "kitchen" else min(2200, self.w * 0.7)
        d = 1500 if self.scene["kind"] != "kitchen" else 700
        x = self.w / 2 - w / 2 + rng.uniform(-120, 120)
        z = self.d + (330 if self.scene["kind"] != "kitchen" else 260)
        rug(x, z, w, d, *self.rugs, rng)

    def side_x(self, near_window, reach):
        """Middle of a free spot next to the furniture."""
        left = self.left == near_window
        if left:
            return max(self.x0 + reach + 60, -reach - 90) if not self.niche_tall() else -reach + 60
        return min(self.x1 - reach - 60, self.w + reach + 90) if not self.niche_tall() else self.w + reach - 60

    def niche_tall(self):
        return self.stage["niche"] and self.h > 1300

    def front(self, z):
        return self.d + 90 + z if self.niche_tall() else z

    def put_plant(self, rng):
        x = self.side_x(True, 330)
        tree(x, self.front(rng.uniform(430, 520)), rng, self.palette, rng.uniform(1350, 1700) if self.h > 1300 else rng.uniform(1250, 1500))

    def put_pouf(self, rng):
        # Beside the furniture, so that no door opens on to it.
        x = -140 if self.left else self.w + 140
        pouf(x, self.d + rng.uniform(700, 900), rng, self.style["seat"], self.style.get("blanket", self.style["accent"]))

    def put_bench(self, rng):
        w = 1050
        # On the window side, clear of the fronts the camera looks at.
        x = -400 - w * 0.35 if self.left else self.w + 400 - w * 0.65
        bench(x, self.d + 620, w, rng, self.style["seat"], self.style.get("blanket", self.style["accent"]))

    def put_chair(self, rng):
        desk = self.scene["kind"] == "desk"
        # Beside the furniture, turned to the room: it hides neither drawers nor shelves.
        side = 1 if self.left else -1
        x = (self.w if self.left else 0) + side * (430 if desk else 520)
        chair(x, 210 if desk else self.d + 160, rng, self.style["seat"], math.pi + side * 0.55, not desk)

    def put_bed(self, rng):
        """The edge of a bed next to a bedside cabinet, cut off by the picture."""
        s = self.style
        w, length, gap = 1500, 2050, 210
        x = self.w + gap if self.left else -gap - w
        linen, cover = mat.cloth("#f0e9dc", 60), mat.cloth(mix(s["accent"], s["seat"], 0.45), 50, 0.3, variant=4)
        soft_box("headboard", x - 20, 120, 8, w + 40, 760, 95, mat.cloth(s["seat"], 34, 0.4), 34, 4, 3, 16)
        uv_box("bed frame", x, 110, 100, w, 190, length, mat.cloth(s["seat"], 34, 0.4), 12)
        soft_box("mattress", x + 12, 296, 100, w - 24, 220, length - 14, linen, 50, 4, 11, 16)
        soft_box("duvet", x - 16, 330, 720, w + 32, 250, length - 640, cover, 70, 26, 17, 26)
        soft_box("duvet turn", x - 12, 470, 640, w + 24, 125, 330, linen, 55, 22, 23, 24)
        for k in (0, 1):
            soft_box("pillow", x + 50 + k * (w / 2 - 10), 490, 130, w / 2 - 90, 190, 430, linen, 88, 22, 31 + k * 9, 16)
        for lx in (x + 60, x + w - 100):
            box("bed leg", lx, 0, length - 40, 40, 112, 40, mat.finish("metal-dark"), 3)

    def put_lamp(self, rng):
        x = self.side_x(False, 320)
        z = self.front(260)
        steel = mat.finish("metal-dark")
        lathe("lamp base", [(0, 0), (138, 0), (140, 4), (138, 14), (12, 18), (0, 18)], steel, (x, 0, z))
        tube("lamp pole", [(x, 10, z), (x, 1420, z)], 8, steel)
        shade(x, 1330, z, 205, 165, 270, self.glow or 0.7)

    def put_basket(self, rng):
        from .things import basket

        x = self.side_x(False, 240)
        basket({"seed": rng.randint(0, 9999), "x": x - 200, "y": 0, "z": self.front(120), "w": 400, "h": 380, "d": 400}, self.palette, {})

    def put_toys(self, rng):
        """A ball and a few wooden blocks on the rug."""
        x, z = self.w * 0.5, self.d + 210
        colors = [rng.choice(self.palette["clay"]), *self.palette["book"][:4]]
        import bmesh

        ball = bmesh.new()
        bmesh.ops.create_uvsphere(ball, u_segments=48, v_segments=32, radius=0.1)
        for face in ball.faces:
            face.smooth = True
            turn = math.atan2(face.calc_center_median().y, face.calc_center_median().x)
            face.material_index = int((turn + math.pi) / (math.pi / 3)) % 2
        mesh = bpy.data.meshes.new("ball")
        ball.to_mesh(mesh)
        for color in (colors[0], "#efe6d6"):
            mesh.materials.append(mat.plain(f"ball {color}", color, 0.4))
        obj = link(bpy.data.objects.new("ball", mesh))
        obj.location = p(x, 112, z)
        obj.rotation_euler = (0.7, 0.35, 0.4)
        for k, (dx, y, dz) in enumerate(((250, 12, 60), (345, 12, 20), (292, 74, 42), (430, 12, 130))):
            cube = box("block", x + dx, y, z + dz, 60, 60, 60, mat.plain(f"block {colors[1 + k]}", colors[1 + k], 0.5), 4, 3)
            del cube

    def put_mirror(self, rng):
        """Round mirror above low furniture."""
        r = min(330, self.w * 0.3)
        x, y = self.w * 0.5, self.h + 170 + r
        ring = [(x + r * math.cos(a), y + r * math.sin(a), 14) for a in np.linspace(0, 2 * math.pi, 96, endpoint=False)]
        tube("mirror frame", ring, 9, mat.finish("metal-dark") if self.scene["seed"] % 2 else mat.metal("brass", "#b8935a", 0.3), closed=True)
        mesh_object("mirror glass", [p(*q) for q in ring], [tuple(range(len(ring)))], mat.mirror())

    def wall_art(self):
        if {"mirror", "bed"} & set(self.stage["floor"]) or self.scene["kind"] in ("tv", "kitchen", "desk"):
            return
        rng = dice(self.scene["seed"] + 5)
        w, h = 560, 760
        for k in (-1, 1):
            picture(self.w / 2 + k * (w / 2 + 40) - w / 2, self.h + 300, 0, w, h, self.palette, rng, mat.wood("floor-oak", 0.45), 0 if k < 0 else 2)


def aim(obj, way):
    from mathutils import Vector

    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector((way[0], -way[2], way[1])).to_track_quat("-Z", "Y")


def outside(seed, evening):
    """What lies behind the panes, far out of focus: sky and the tops of trees, or dusk with a few lit windows."""
    rng = np.random.default_rng(seed)
    w, h = 512, 192
    yy, xx = np.mgrid[0:h, 0:w]
    up = yy / h
    picture = np.zeros((h, w, 4), np.float32)
    top, low = ((0.16, 0.25, 0.5), (0.85, 0.55, 0.42)) if evening else ((2.7, 3.0, 3.5), (3.6, 3.5, 3.3))
    for c in range(3):
        picture[..., c] = low[c] + (top[c] - low[c]) * np.clip(up * 1.5 - 0.3, 0, 1)
    trees = np.zeros((h, w))
    for _ in range(46):
        cx, cy, r = rng.uniform(0, w), rng.uniform(0, h * 0.34), rng.uniform(9, 26)
        trees = np.maximum(trees, np.clip(1.6 - np.hypot(xx - cx, (yy - cy) * 1.25) / r, 0, 1))
    leaf = (0.05, 0.07, 0.09) if evening else (0.95, 1.2, 0.8)
    for c in range(3):
        picture[..., c] += (leaf[c] - picture[..., c]) * trees * 0.85
    if evening:
        # Below the crowns it only gets darker.
        ground = np.clip(1.25 - up * 5, 0, 1)
        for c in range(3):
            picture[..., c] += (leaf[c] - picture[..., c]) * ground
        for _ in range(14):
            cx, cy = rng.uniform(0, w), rng.uniform(h * 0.12, h * 0.4)
            glow = np.clip(1.5 - np.hypot(xx - cx, yy - cy) / 5, 0, 1)
            picture[..., :3] += glow[..., None] * np.array([1.5, 0.85, 0.35])
    picture[..., 3] = 1
    image = bpy.data.images.new("outside", w, h, float_buffer=True)
    image.pixels.foreach_set(picture.ravel())
    n = mat.Nodes("outside")
    tex = n.add("TexImage", {"Vector": n.uv()})
    tex.image, tex.interpolation, tex.extension = image, "Cubic", "EXTEND" if evening else "REPEAT"
    emit = n.add("Emission", {"Color": tex.outputs[0], "Strength": 1.0})
    n.tree.links.new(emit.outputs[0], n.tree.nodes["Material Output"].inputs["Surface"])
    return n.material


def curtain_cloth(color):
    n = mat.Nodes("curtain")
    weave = n.image("linen", n.uv(1 / 60, 1 / 60), color=False)
    diffuse = n.add("BsdfDiffuse", {"Color": srgb(color)})
    through = n.add("BsdfTranslucent", {"Color": srgb(color)})
    clear = n.add("BsdfTransparent", {"Color": (1, 1, 1, 1)})
    a = n.add("MixShader", {0: 0.5})
    b = n.add("MixShader", {0: n.range(weave, 0.3, 1.0, 0.26, 0.04)})
    link_ = n.tree.links.new
    link_(diffuse.outputs[0], a.inputs[1])
    link_(through.outputs[0], a.inputs[2])
    link_(a.outputs[0], b.inputs[1])
    link_(clear.outputs[0], b.inputs[2])
    link_(b.outputs[0], n.tree.nodes["Material Output"].inputs["Surface"])
    return n.material


def rug(x, z, w, d, color, other, rng):
    """Thick wool with a woven border and fringes."""
    n = mat.Nodes("rug")
    uv = n.uv()
    split = n.add("SeparateXYZ", {"Vector": uv})
    u, v = split.outputs[0], split.outputs[1]
    pattern = rng.randint(0, 2)
    # Flat weave: rows of yarn, each stitch a little longer than wide, no two quite alike.
    drift = n.math("MULTIPLY", n.noise(9, 3), 9)
    row = n.math("DIVIDE", n.math("ADD", v, drift), 7.5)
    odd = n.math("MULTIPLY", n.math("FLOOR", row), 0.5)
    stitch = n.math("ADD", n.math("DIVIDE", n.math("ADD", u, drift), 13), odd)
    ridge = n.math("ABSOLUTE", n.math("SINE", n.math("MULTIPLY", row, math.pi)))
    loops = n.math("SUBTRACT", 1.0, n.math("MULTIPLY", n.math("POWER", ridge, 0.6), n.math("POWER", n.math("ABSOLUTE", n.math("SINE", n.math("MULTIPLY", stitch, math.pi))), 0.35)))
    if pattern == 0:
        edge = n.math("MINIMUM", n.math("MINIMUM", u, n.math("SUBTRACT", w, u)), n.math("MINIMUM", v, n.math("SUBTRACT", d, v)))
        lines = n.math("COMPARE", edge, 120, 16)
        lines = n.math("MAXIMUM", lines, n.math("COMPARE", edge, 175, 5))
    elif pattern == 1:
        wave = n.math("ABSOLUTE", n.math("SUBTRACT", n.math("FRACT", n.math("DIVIDE", n.math("ADD", u, v), 340)), 0.5))
        wave2 = n.math("ABSOLUTE", n.math("SUBTRACT", n.math("FRACT", n.math("DIVIDE", n.math("SUBTRACT", u, v), 340)), 0.5))
        lines = n.math("LESS_THAN", n.math("MINIMUM", wave, wave2), 0.022)
    else:
        lines = n.math("LESS_THAN", n.math("ABSOLUTE", n.math("SUBTRACT", n.math("FRACT", n.math("DIVIDE", u, 420)), 0.5)), 0.03)
    soft = n.math("MULTIPLY", lines, 0.8)
    blotch = n.range(n.noise(5, 5), 0.3, 0.7, 0.86, 1.06)
    base = n.blend(soft, srgb(color), srgb(other))
    shade_ = n.math("MULTIPLY", blotch, n.range(loops, 0.0, 0.9, 1.04, 0.72))
    base = n.blend(1.0, base, n.add("CombineColor", {0: shade_, 1: shade_, 2: shade_}).outputs[0], "MULTIPLY")
    n.set(Base_Color=base, Roughness=1.0, Specular_IOR_Level=0.05, Sheen_Weight=0.4)
    n.bump(n.math("SUBTRACT", 1.0, loops), 1.6, 0.6)
    # The rim is narrow: a wide one, seen from low, bends the pattern near the edge.
    def spots(length, count):
        return [0, 7] + [7 + (length - 14) * k / (count - 2) for k in range(1, count - 2)] + [length - 7, length]

    us, vs = spots(w, 60), spots(d, 40)

    def at(i, j):
        a, b = us[j], vs[i]
        lift = 5 if i in (0, 40) or j in (0, 60) else 12
        return (x + a + 3 * math.sin(b / 210), lift + 1.2 * math.sin(a / 170) * math.sin(b / 230), z + b + 4 * math.sin(a / 260))

    flat = grid("rug", 41, 61, at, n.material, (w, d)).data
    layer = flat.uv_layers.active.data
    for loop in flat.loops:
        i, j = divmod(loop.vertex_index, 61)
        layer[loop.index].uv = (us[j], vs[i])
    fringe = mat.cloth(mix(color, "#ffffff", 0.25), 30)
    m = int(d / 14)
    for side, sx in ((-1, x), (1, x + w)):
        for i in range(m):
            zz = z + (i + 0.5) * d / m
            sway = rng.uniform(-7, 7)
            tube("fringe", [(sx - side * 6 + 3 * math.sin((zz - z) / 210), 9, zz), (sx + side * 26, 4.5, zz + sway * 0.4), (sx + side * rng.uniform(48, 62), 3, zz + sway)], 2.6, fringe, resolution=1)


def tree(x, z, rng, palette, height):
    """Olive tree or rubber plant in a big pot."""
    r = 165
    ph = 330
    pot = [(0.0, 0.0), (0.72, 0.0), (0.8, 0.03), (0.98, 0.85), (1.0, 0.97), (0.97, 1.0), (0.9, 1.0), (0.88, 0.9), (0.0, 0.88)]
    turned("big pot", pot, x, 0, z, r, ph, mat.ceramic(rng.choice(palette["clay"]), 0.7))
    lathe("soil", [(0, ph * 0.935), (r * 0.5, ph * 0.93), (r * 0.9, ph * 0.915), (r * 0.9, ph * 0.86)], mat.plain("soil", "#3b2c20", 1.0, 3.0), (x, 0, z), 32, False)
    bark = mat.plain("trunk", "#77624c", 0.9, 0.8)
    if rng.random() < 0.6:
        skin = mat.leaf("#5d6f4a", "#93a07a")
        leaves = [leaf_mesh(f"olive {i}", 62 - 7 * i, 15 - i, skin, 0.12, 0.1, 0.8) for i in range(3)]
        trunk = stem_path((x, ph * 0.85, z), (rng.uniform(-0.12, 0.12), 1, rng.uniform(-0.1, 0.1)), height * 0.52, 0.02, rng, 10)
        tube("trunk", trunk, 14, bark, radii=list(np.linspace(1, 0.55, len(trunk))))
        for b in range(26):
            start = trunk[rng.randint(5, 9)]
            a = b * 2.399
            path = stem_path(start, (math.cos(a) * 0.8, rng.uniform(0.35, 1.5), math.sin(a) * 0.8), height * rng.uniform(0.2, 0.36), -0.03, rng, 12)
            path = [(min(max(q[0], x - 330), x + 330), q[1], max(q[2], 40)) for q in path]
            tube("twig", path, 3.4, bark, resolution=2, radii=list(np.linspace(1, 0.25, len(path))))
            for i in range(2, 12):
                for k in range(4):
                    q = path[i]
                    way = (rng.uniform(-1, 1), rng.uniform(-0.2, 0.9), rng.uniform(-1, 1))
                    put_leaf(rng.choice(leaves), q, way, rng.uniform(-1.4, 1.4), rng.uniform(0.75, 1.15))
    else:
        skin = mat.leaf("#25452b", "#3f6a38")
        leaves = [leaf_mesh(f"ficus {i}", 250 - 30 * i, 128 - 14 * i, skin, 0.16, 0.14, 0.75) for i in range(3)]
        for s in range(3):
            a0 = s * 2.1 + rng.random()
            trunk = stem_path((x + 45 * math.cos(a0), ph * 0.85, z + 45 * math.sin(a0)), (0.16 * math.cos(a0), 1, 0.16 * math.sin(a0)), (height - ph) * rng.uniform(0.72, 1.0), 0.03, rng, 16)
            tube("trunk", trunk, 8, bark, radii=list(np.linspace(1, 0.5, len(trunk))))
            for i in range(3, 16):
                a = i * 2.399 + a0
                up = 0.15 + 0.9 * (i / 16) ** 2
                q = trunk[i]
                way = (math.cos(a), up, math.sin(a))
                size = rng.uniform(0.72, 1.02) * (1 - 0.35 * (i / 16) ** 3)
                if q[2] + way[2] * 250 * size < 20:
                    way = (way[0], way[1] + 0.9, abs(way[2]) * 0.2)
                # The stalk rises first and bends over into the leaf.
                bend = [(way[0] * 0.25, way[1] * 0.4 + 0.5, way[2] * 0.25), way, way]
                path = [q]
                for step in bend:
                    path.append(tuple(path[-1][m] + step[m] * 17 for m in range(3)))
                tube("stalk", path, 2.6, skin, resolution=2)
                put_leaf(rng.choice(leaves), path[-1], way, rng.uniform(-0.35, 0.35), size)


def pouf(x, z, rng, color, accent):
    skin = mat.cloth(color, 34, 0.5)
    r, h = 250, 390
    shape = [(0, 0), (r * 0.9, 0), (r * 0.98, 26), (r, h * 0.3), (r, h * 0.7), (r * 0.985, h * 0.9), (r * 0.9, h * 0.985), (r * 0.5, h * 1.01), (0, h * 1.015)]
    obj = lathe("pouf", shape, skin, (x, 0, z), 64)
    subdivide(obj, 2)
    cloth_uv(obj, x, z)
    for y in (h * 0.92, 26):
        ring = [(x + (r * 0.978) * math.cos(a), y, z + (r * 0.978) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 72, endpoint=False)]
        tube("piping", ring, 5, skin, closed=True)
    side = rng.uniform(-0.55, -0.1) * r
    throw(x + side - 70, h * 1.012, lambda q: z + math.sqrt(max(0, (r + 3) ** 2 - (q - x) ** 2)), 230, r * 1.3, h * 0.55, mat.cloth(accent, 42, 0.5, variant=2), rng)


def cloth_uv(obj, x, z):
    """Cylinder mapping in mm for turned soft things."""
    layer = obj.data.uv_layers.new(name="UV")
    for face in obj.data.polygons:
        flat = abs(face.normal.z) > 0.7
        angles = []
        for li in face.loop_indices:
            c = obj.data.vertices[obj.data.loops[li].vertex_index].co
            q = (c.x / MM - x, c.z / MM, -c.y / MM - z)
            angles.append((li, q, math.atan2(q[2], q[0])))
        base = angles[0][2]
        for li, q, a in angles:
            a = base + (a - base + math.pi) % (2 * math.pi) - math.pi
            layer.data[li].uv = (q[0], q[2]) if flat else (a * math.hypot(q[0], q[2]), q[1])


def throw(x, top, edge, w, lie, drop, material, rng):
    """Blanket lying on a seat and hanging down in front. `edge(x)`: where the seat ends, z in mm."""
    phase = rng.uniform(0, 6)
    rows, cols = 40, 26
    r = 16

    def at(i, j):
        t, u = i / (rows - 1) * (lie + drop), j / (cols - 1)
        xx = x + u * w + 6 * math.sin(t / 90 + phase)
        wave = math.sin(u * 9 + phase + 0.8 * math.sin(t / 130)) * 9 + math.sin(u * 21 + phase * 2) * 4
        end = edge(xx)
        if t < lie:
            return (xx, top + 5 + 0.25 * abs(wave), end - (lie - t))
        s = t - lie
        a = min(1, s / (r * 1.57)) * math.pi / 2
        y = top + 5 - r + r * math.cos(a) - max(0, s - r * 1.57)
        zz = end + r * math.sin(a) * 0.6 + (abs(wave) + 2) * min(1, s / 110)
        return (xx + wave * 0.3 * min(1, s / 100), y, zz)

    obj = grid("throw", rows, cols, at, material, (w, lie + drop))
    m = obj.modifiers.new("thick", "SOLIDIFY")
    m.thickness = 9 * MM
    m.offset = 1
    return subdivide(obj, 1)


def bench(x, z, w, rng, color, accent):
    timber = mat.wood("floor-oak", 0.42)
    d, h = 400, 440
    for lx in (x + 40, x + w - 80):
        for lz in (z + 30, z + d - 66):
            wood_box("bench leg", lx, 0, lz, 38, h - 90, 38, timber, 6, rng.random())
        wood_box("bench rail", lx + 2, h - 130, lz - d + 100, 34, 42, d - 100, timber, 4, rng.random())
    wood_box("bench beam", x + 40, h - 126, z + d / 2 - 18, w - 80, 36, 36, timber, 4, rng.random())
    wood_box("bench seat", x, h - 90, z, w, 24, d, timber, 5, rng.random())
    soft_box("bench cushion", x + 6, h - 66, z + 6, w - 12, 62, d - 12, mat.cloth(color, 40, 0.5), 26, 5, rng.random() * 40, 18)
    throw(x + w * 0.62, h - 6, lambda q: z + d + 2, 300, d * 0.8, 240, mat.cloth(accent, 42, 0.5, variant=3), rng)


def chair(x, z, rng, color, turn, armchair):
    """Wooden frame, padded seat and curved back. `turn` in radians; 0 looks at the furniture."""
    before = set(bpy.data.objects)
    timber = mat.wood("floor-oak" if rng.random() < 0.5 else "walnut", 0.42)
    skin = mat.cloth(color, 38, 0.5)
    w, d, seat = (640, 620, 400) if armchair else (470, 460, 455)
    back = 400 if armchair else 370
    # Built around the origin, the back of the chair towards the viewer.
    for sx in (-1, 1):
        for sz in (1,) if armchair else (-1, 1):
            tube("leg", [(sx * (w / 2 - 30), seat - 40, sz * (d / 2 - 40)), (sx * (w / 2 - 6), 0, sz * (d / 2 - 4))], 15, timber, radii=[1.1, 0.72])
        tube("post", [(sx * (w / 2 - 28), seat - 40, d / 2 - 42), (sx * (w / 2 - 18), seat + back * 0.6, d / 2 + 10), (sx * (w / 2 - 26), seat + back, d / 2 + 52)], 14, timber, radii=[1.1, 1, 0.8])
        if armchair:
            tube("arm", [(sx * (w / 2 - 6), seat + 190, d / 2), (sx * (w / 2 + 2), seat + 205, 0), (sx * (w / 2 - 6), seat + 200, -d / 2 + 60)], 17, timber)
            # Arm and front leg are one piece of wood.
            tube("arm post", [(sx * (w / 2 - 4), seat + 200, -d / 2 + 74), (sx * (w / 2 - 4), seat - 40, -d / 2 + 56), (sx * (w / 2 + 2), 0, -d / 2 + 26)], 15, timber, radii=[0.9, 1.1, 0.72])
    for sz in (-1, 1):
        reach = 10 if armchair and sz < 0 else 30
        wood_box("rail", -w / 2 + reach, seat - 66, sz * (d / 2 - (54 if reach == 10 else 40)) - 11, w - 2 * reach, 44, 22, timber, 4, rng.random())
    soft_box("seat", -w / 2 + 14, seat - 26, -d / 2 + 14, w - 28, 74 if not armchair else 130, d - 40, skin, 30, 5, rng.random() * 40, 14)

    def at(i, j):
        t, u = i / 11, j / 23 * 2 - 1
        bow = (1 - u * u) * 46
        return (u * (w / 2 - 34), seat + 110 + (back - 80) * t, d / 2 + 2 + 48 * t + bow - 40)

    pad = grid("back", 12, 24, at, skin, (w, back))
    m = pad.modifiers.new("thick", "SOLIDIFY")
    m.thickness = (70 if armchair else 34) * MM
    m.offset = 0
    soften(pad, 14, 4)
    for obj in set(bpy.data.objects) - before:
        obj.rotation_euler = (0, 0, turn)
        obj.location = p(x, 0, z + d / 2)
