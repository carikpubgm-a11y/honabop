"""Surfaces. Colours of the furniture are those of src/lib/contracts/materials.ts.

Wood, laminate, stone and cloth use the textures painted by textures.py. UV
units: one wood tile is 620 mm across (u) and 2600 mm along the grain (v);
other textures are mapped in millimetres and scaled here.
"""

from functools import lru_cache
from pathlib import Path

import bpy

from .base import mix, srgb

TEXTURES = Path(__file__).resolve().parents[1] / ".cache" / "textures"


class Nodes:
    """Short way to write a node tree."""

    def __init__(self, name):
        self.material = bpy.data.materials.new(name)
        self.material.use_nodes = True
        self.tree = self.material.node_tree
        self.shader = self.tree.nodes["Principled BSDF"]

    def add(self, kind, inputs=None, **settings):
        node = self.tree.nodes.new(f"ShaderNode{kind}")
        for key, value in settings.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            self.put(node.inputs[key], value)
        return node

    def put(self, socket, value):
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = value

    def set(self, **inputs):
        for key, value in inputs.items():
            self.put(self.shader.inputs[key.replace("_", " ")], value)
        return self

    def math(self, operation, a, b=0.0, c=0.0, clamp=False):
        node = self.add("Math", operation=operation, use_clamp=clamp)
        for socket, value in zip(node.inputs, (a, b, c)):
            self.put(socket, value)
        return node.outputs[0]

    def image(self, name, vector, color=True, box=False):
        path = str(TEXTURES / f"{name}.png")
        image = bpy.data.images.load(path, check_existing=True)
        if not color:
            image.colorspace_settings.name = "Non-Color"
        node = self.add("TexImage", {"Vector": vector}, interpolation="Cubic")
        node.image = image
        if box:
            node.projection = "BOX"
            node.projection_blend = 0.2
        return node.outputs["Color"]

    def uv(self, sx=1.0, sy=1.0):
        source = self.add("UVMap").outputs[0]
        if sx == 1 and sy == 1:
            return source
        return self.add("Mapping", {"Vector": source, "Scale": (sx, sy, 1)}).outputs[0]

    def place(self, size_mm):
        """Object coordinates, one repeat every `size_mm`."""
        k = 1000 / size_mm
        return self.add("Mapping", {"Vector": self.add("TexCoord").outputs["Object"], "Scale": (k, k, k)}).outputs[0]

    def noise(self, scale_per_m, detail=4, stretch=(1, 1, 1), roughness=0.55):
        vector = self.add("Mapping", {"Vector": self.add("TexCoord").outputs["Object"], "Scale": stretch}).outputs[0]
        return self.add("TexNoise", {"Vector": vector, "Scale": scale_per_m, "Detail": detail, "Roughness": roughness}).outputs[0]

    def shine(self):
        """How much thin glass mirrors, the same from both sides. The Fresnel node
        takes the back of a wall for the inside of a solid block and turns it black."""
        slant = self.math("POWER", self.add("LayerWeight", {"Blend": 0.5}).outputs["Facing"], 5.0)
        return self.math("MULTIPLY_ADD", slant, 0.95, 0.045)

    def range(self, value, a, b, c, d):
        return self.add("MapRange", {"Value": value, "From Min": a, "From Max": b, "To Min": c, "To Max": d}).outputs[0]

    def blend(self, factor, a, b, mode="MIX"):
        node = self.add("Mix", data_type="RGBA", blend_type=mode)
        sockets = [s for s in node.inputs if s.enabled]
        for socket, value in zip(sockets, (factor, a, b)):
            self.put(socket, value)
        return next(s for s in node.outputs if s.enabled)

    def bump(self, height, distance_mm, strength=1.0):
        node = self.add("Bump", {"Height": height, "Strength": strength, "Distance": distance_mm / 1000})
        self.put(self.shader.inputs["Normal"], node.outputs[0])
        return self


#: How much of their colour woods keep, see `wood`. The ember stage shows colours as they are.
TONE = 0.88
#: Seen from many metres away the pearl of laminate is finer than a pixel and only makes noise.
FAR = False
#: Seen from a hand away the pores between two pixels of the grain picture are drawn as well.
NEAR = False


@lru_cache(None)
def wood(name, roughness=0.5, coat=0.0, relief=0.12, bump_from=None):
    """Any grain texture. Each board brings its own piece of it through its UVs."""
    n = Nodes(name)
    uv = n.uv()
    color = n.image(name, uv)
    height = n.image(f"{bump_from or name}-height", uv, color=False)
    # No two boards of a batch have exactly the same tone. Warm light on oak turns
    # orange in a photo long before it does to the eye, so the wood starts greyer.
    one = n.add("ObjectInfo").outputs["Random"]
    color = n.add("HueSaturation", {"Color": color, "Value": n.range(one, 0, 1, 0.97, 1.06), "Saturation": n.range(one, 0, 1, TONE * 1.03, TONE * 0.97)}).outputs[0]
    if NEAR:
        # Fine fibres and open pores, stretched along the grain of each board.
        fibre = n.add("TexNoise", {"Vector": n.uv(620 * 3.2, 2600 * 0.045), "Scale": 1.0, "Detail": 3, "Roughness": 0.6}).outputs[0]
        pore = n.add("TexNoise", {"Vector": n.uv(620 * 2.4, 2600 * 0.16), "Scale": 1.0, "Detail": 1, "Roughness": 0.5}).outputs[0]
        pores = n.range(pore, 0.62, 0.72, 0, 1)
        amount = 0.55 if name == "veneer-oak" else 0.3
        color = n.blend(n.range(fibre, 0.3, 0.7, 0.16, 0), color, srgb("#4a3220"))
        color = n.blend(n.math("MULTIPLY", pores, amount), color, srgb("#4a3220"))
        height = n.math("SUBTRACT", height, n.math("MULTIPLY", pores, 0.5))
    rough = n.range(height, 0, 1, min(1, roughness + 0.22), roughness - 0.03)
    n.set(Base_Color=color, Roughness=rough, Coat_Weight=coat, Coat_Roughness=0.25, Specular_IOR_Level=0.45)
    return n.bump(height, relief).material


@lru_cache(None)
def plain(name, color, roughness, grain_mm=0.0, coat=0.0, sheen=0.0, metallic=0.0, specular=0.5):
    """Even colour with the fine pearl of laminate, film or lacquer."""
    n = Nodes(name)
    base = srgb(color)
    fine = n.noise(900, 2)
    n.set(Base_Color=base, Roughness=n.range(n.noise(14, 3), 0.3, 0.7, roughness - 0.035, roughness + 0.035), Coat_Weight=coat, Coat_Roughness=0.12, Sheen_Weight=sheen, Metallic=metallic, Specular_IOR_Level=specular)
    if grain_mm and not FAR:
        n.bump(fine, grain_mm, 0.6)
    return n.material


@lru_cache(None)
def metal(name, color, roughness, brushed=0.0):
    n = Nodes(name)
    n.set(Base_Color=srgb(color), Metallic=1.0, Roughness=n.range(n.noise(30, 3), 0.3, 0.7, max(0.02, roughness - 0.015), roughness + 0.02))
    if brushed:
        n.set(Anisotropic=brushed)
    return n.material


@lru_cache(None)
def chipboard():
    """Raw edge of a sawn board."""
    n = Nodes("chipboard")
    color = n.image("core", n.uv())
    n.set(Base_Color=color, Roughness=0.92, Specular_IOR_Level=0.15)
    return n.bump(color, 0.3).material


@lru_cache(None)
def mdf():
    """Sawn side of a fibre board: even, pale brown, darker and denser under both faces."""
    n = Nodes("mdf core")
    through = n.add("SeparateXYZ", {"Vector": n.uv()}).outputs[0]
    skin = n.math("MULTIPLY", n.math("ABSOLUTE", n.math("SUBTRACT", through, 0.5)), 2)
    felt = n.math("ADD", n.math("MULTIPLY", n.noise(1400, 4), 0.6), n.math("MULTIPLY", n.noise(260, 3), 0.4))
    base = n.blend(n.range(felt, 0.36, 0.64, 0, 1), srgb("#b8966a"), srgb("#cfb088"))
    n.set(Base_Color=n.blend(n.range(skin, 0.6, 1, 0, 0.45), base, srgb("#a07d52")), Roughness=0.92, Specular_IOR_Level=0.12)
    return n.bump(felt, 0.15).material


@lru_cache(None)
def stone():
    n = Nodes("worktop-stone")
    n.set(Base_Color=n.image("worktop-stone", n.uv(620 / 900, 2600 / 900)), Roughness=n.range(n.noise(20, 3), 0.3, 0.7, 0.2, 0.32), Specular_IOR_Level=0.55)
    return n.material


@lru_cache(None)
def glass(name="glass", color="#eef3f3", roughness=0.0, thin=True):
    """Pane. Thin panes let the light straight through, so rooms behind them stay clean."""
    n = Nodes(name)
    n.set(Base_Color=srgb(color), Roughness=roughness, Transmission_Weight=1.0, IOR=1.45)
    if thin:
        tree = n.tree
        out = tree.nodes["Material Output"]
        path = n.add("LightPath")
        clear = n.add("BsdfTransparent", {"Color": srgb(color)})
        either = n.math("MAXIMUM", path.outputs["Is Shadow Ray"], path.outputs["Is Diffuse Ray"])
        both = n.add("MixShader", {0: either})
        tree.links.new(n.shader.outputs[0], both.inputs[1])
        tree.links.new(clear.outputs[0], both.inputs[2])
        tree.links.new(both.outputs[0], out.inputs["Surface"])
    return n.material


@lru_cache(None)
def vessel(color="#eef4f3"):
    """Jars and drinking glasses: walls so thin that nothing bends, only the rims shine."""
    n = Nodes("vessel")
    tree = n.tree
    clear = n.add("BsdfTransparent", {"Color": srgb(color)})
    gloss = n.add("BsdfAnisotropic", {"Color": (1, 1, 1, 1), "Roughness": 0.02})
    both = n.add("MixShader", {0: n.shine()})
    tree.links.new(clear.outputs[0], both.inputs[1])
    tree.links.new(gloss.outputs[0], both.inputs[2])
    tree.links.new(both.outputs[0], tree.nodes["Material Output"].inputs["Surface"])
    return n.material


@lru_cache(None)
def basin():
    """Steel one looks down into: only blurred light reaches the bottom."""
    n = Nodes("basin")
    n.set(Base_Color=srgb("#c9cbcc"), Metallic=0.55, Roughness=0.42)
    return n.material


@lru_cache(None)
def steel():
    """Fronts of kitchen machines: even, softly blurred."""
    n = Nodes("steel")
    n.set(Base_Color=srgb("#b4babf"), Metallic=0.6, Roughness=0.36)
    return n.material


@lru_cache(None)
def nickel():
    """Pressed and plated steel of hinges: bright from every side."""
    n = Nodes("nickel")
    n.set(Base_Color=srgb("#c6c8c9"), Metallic=0.6, Roughness=0.32)
    return n.material


@lru_cache(None)
def smoked():
    """Grey glass of an aluminium-framed door: thin, slightly mirrored."""
    n = Nodes("glass-alu")
    tree = n.tree
    clear = n.add("BsdfTransparent", {"Color": srgb("#e3e9e9")})
    gloss = n.add("BsdfAnisotropic", {"Color": (1, 1, 1, 1), "Roughness": 0.02})
    both = n.add("MixShader", {0: n.shine()})
    tree.links.new(clear.outputs[0], both.inputs[1])
    tree.links.new(gloss.outputs[0], both.inputs[2])
    tree.links.new(both.outputs[0], tree.nodes["Material Output"].inputs["Surface"])
    return n.material


@lru_cache(None)
def mirror():
    n = Nodes("mirror")
    n.set(Base_Color=srgb("#e9eeee"), Metallic=1.0, Roughness=0.004)
    return n.material


@lru_cache(None)
def cloth(color, tile_mm=70, sheen=0.35, fold=0.0, variant=0):
    """Woven fabric. UVs in mm."""
    n = Nodes(f"cloth {color} {variant}")
    weave = n.image("linen", n.uv(1 / tile_mm, 1 / tile_mm), color=False)
    base = n.blend(1.0, srgb(color), n.add("CombineColor", {0: n.range(weave, 0.3, 1, 0.72, 1.06), 1: n.range(weave, 0.3, 1, 0.72, 1.06), 2: n.range(weave, 0.3, 1, 0.72, 1.06)}).outputs[0], "MULTIPLY")
    n.set(Base_Color=base, Roughness=0.92, Specular_IOR_Level=0.2, Sheen_Weight=sheen, Sheen_Roughness=0.5)
    return n.bump(weave, 0.35).material


@lru_cache(None)
def paint(color, roughness=0.85, relief=0.35):
    """Wall paint over plaster. Mapped in space, so corners match."""
    n = Nodes(f"paint {color}")
    bumps = n.image("plaster", n.place(600), color=False, box=True)
    n.set(Base_Color=srgb(color), Roughness=roughness, Specular_IOR_Level=0.25)
    return n.bump(bumps, relief).material


@lru_cache(None)
def limewash(color, other):
    n = Nodes(f"limewash {color}")
    clouds = n.noise(1.6, 8, (1, 1, 0.7), 0.62)
    strokes = n.noise(7, 6, (1, 1, 0.45), 0.6)
    t = n.math("ADD", n.math("MULTIPLY", clouds, 0.65), n.math("MULTIPLY", strokes, 0.35))
    n.set(Base_Color=n.blend(n.range(t, 0.35, 0.65, 0, 1), srgb(color), srgb(other)), Roughness=0.95, Specular_IOR_Level=0.12)
    return n.bump(strokes, 1.2, 0.5).material


@lru_cache(None)
def concrete(color="#b3b0aa"):
    n = Nodes("concrete")
    grey = n.math("ADD", n.math("MULTIPLY", n.image("concrete", n.place(1500), color=False, box=True), 0.72), n.math("MULTIPLY", n.noise(34, 6), 0.28))
    n.set(Base_Color=n.blend(n.range(grey, 0.25, 0.85, 0, 1), srgb(mix(color, "#3a3936", 0.09)), srgb(mix(color, "#ffffff", 0.13))), Roughness=0.78, Specular_IOR_Level=0.3)
    return n.bump(grey, 1.0).material


@lru_cache(None)
def ceramic(color, roughness=0.38, speckle=True):
    n = Nodes(f"ceramic {color}")
    base = srgb(color)
    if speckle:
        dots = n.range(n.noise(420, 2), 0.66, 0.74, 0, 0.55)
        base = n.blend(dots, srgb(color), srgb(mix(color, "#40342a", 0.6)))
    n.set(Base_Color=base, Roughness=roughness, Specular_IOR_Level=0.45)
    return n.bump(n.noise(60, 3), 0.25, 0.5).material


@lru_cache(None)
def leaf(color, other):
    n = Nodes(f"leaf {color}")
    one = n.add("ObjectInfo").outputs["Random"]
    t = n.math("ADD", n.math("MULTIPLY", one, 0.5), n.math("MULTIPLY", n.noise(14, 2), 0.5))
    n.set(Base_Color=n.blend(t, srgb(color), srgb(other)), Roughness=0.42, Specular_IOR_Level=0.4, Subsurface_Weight=0.0, Transmission_Weight=0.0)
    return n.material


@lru_cache(None)
def light(color, strength):
    n = Nodes(f"light {color} {strength}")
    n.set(Base_Color=(0, 0, 0, 1), Emission_Color=srgb(color), Emission_Strength=strength)
    return n.material


@lru_cache(None)
def finish(name):
    """The surface of a board or fitting by its name in the contracts."""
    match name:
        case "ldsp-white":
            return plain(name, "#F1EFEA", 0.5, 0.05)
        case "ldsp-oak":
            return wood(name, 0.5, relief=0.1)
        case "mdf-film-matte":
            return plain(name, "#8E9A8B", 0.42, 0.02)
        case "mdf-film-oak":
            return wood(name, 0.42, relief=0.07)
        case "mdf-painted":
            return plain(name, "#3E4A52", 0.46, 0.03)
        case "veneer-oak":
            return wood(name, 0.44, coat=0.12, relief=0.16)
        case "worktop-oak":
            return wood(name, 0.4, relief=0.1)
        case "worktop-stone":
            return stone()
        case "mirror":
            return mirror()
        case "glass-alu":
            return smoked()
        case "hdf":
            return plain(name, "#E4DFD5", 0.62, 0.05)
        case "metal-dark":
            return metal(name, "#34363a", 0.36)
        case "metal-light":
            return metal(name, "#a6a9ab", 0.26)
        case "zinc":
            return metal(name, "#c3c7cb", 0.22)
        case "glass-frame":
            return metal(name, "#6f7679", 0.32)
        case "rubber":
            return plain(name, "#1d1e20", 0.9)
    raise KeyError(name)


#: Finishes with a raw core that shows on edges without banding.
CHIPBOARD = {"ldsp-white", "ldsp-oak", "worktop-oak"}
MDF = {"mdf-film-matte", "mdf-film-oak", "mdf-painted", "veneer-oak", "hdf"}


@lru_cache(None)
def core(name):
    if name in CHIPBOARD:
        return chipboard()
    if name in MDF:
        return mdf()
    return finish(name)


@lru_cache(None)
def edge(name):
    """Edge banding: same decor, a touch smoother."""
    return finish(name)
