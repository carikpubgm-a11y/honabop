"""Paints every texture of the project from noise. No photograph is used.

    python scripts/render/textures.py [--force]

Writes the big versions for Blender to scripts/render/.cache/textures and the
small ones for the browser to public/textures. Same seed, same pixels.

One wood tile is 2600 mm along the grain (image height) and 620 mm across
(image width), the numbers of GRAIN_TILE_MM in viewer3d/boards.ts.
"""

import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
BIG = Path(__file__).resolve().parent / ".cache" / "textures"
WEB = ROOT / "public" / "textures"
ALONG, ACROSS = 2600.0, 620.0
H, W = 8192, 2048


def field(rng, shape, size_mm, sigma_mm):
    """Soft random field, mean 0 and deviation 1, that repeats at the edges."""
    noise = np.fft.rfft2(rng.standard_normal(shape, dtype=np.float32))
    fy = np.fft.fftfreq(shape[0], size_mm[0] / shape[0])[:, None]
    fx = np.fft.rfftfreq(shape[1], size_mm[1] / shape[1])[None, :]
    noise *= np.exp(-2 * np.pi**2 * ((fy * sigma_mm[0]) ** 2 + (fx * sigma_mm[1]) ** 2))
    noise[0, 0] = 0
    out = np.fft.irfft2(noise, shape).astype(np.float32)
    return out / out.std()


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rgb(hex_color):
    return np.array([int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)


def wood(seed, leaves, ring_mm, strength):
    """Tone 0 (light) .. 1 (dark) and height of flat-sawn oak.

    `leaves`: (width share, how far the middle of the log is from the middle of
    the leaf in mm, depth of the cut in mm). The rings are circles around the
    middle of the log; the cut runs through them, which gives the arches.
    """
    rng = np.random.default_rng(seed)
    shape, mm = (H, W), (ALONG, ACROSS)
    y = (np.arange(H, dtype=np.float32) + 0.5) * ALONG / H
    x = (np.arange(W, dtype=np.float32) + 0.5) * ACROSS / W

    warp = field(rng, shape, mm, (120, 9)) * 1.5 + field(rng, shape, mm, (35, 3)) * 0.35
    fibre = field(rng, shape, mm, (45, 0.28)) * 0.6 + field(rng, shape, mm, (12, 0.18)) * 0.4
    streak = field(rng, shape, mm, (420, 3.2))
    cloud = field(rng, shape, mm, (260, 60))
    pore_a = field(rng, shape, mm, (3.6, 0.13))
    pore_b = field(rng, shape, mm, (1.7, 0.1))
    fleck = field(rng, shape, mm, (1.3, 3.2))

    tone = np.zeros(shape, np.float32)
    early_all = np.zeros(shape, np.float32)
    seam = np.zeros(shape, np.float32)
    shares = np.cumsum([0] + [leaf[0] for leaf in leaves])
    shares = shares / shares[-1] * ACROSS
    for k, (_, centre, depth) in enumerate(leaves):
        a, b = shares[k], shares[k + 1]
        cols = np.where((x >= a) & (x < b))[0]
        xs = x[cols] - (a + b) / 2
        # The log is not straight: its middle and the depth of the cut wander.
        t = y / ALONG * 2 * np.pi
        p = rng.uniform(0, 2 * np.pi, 6)
        wander = centre + 9 * np.sin(t + p[0]) + 4 * np.sin(2 * t + p[1]) + 1.5 * np.sin(5 * t + p[2])
        cut = depth * (1 + 0.62 * np.sin(t + p[3]) + 0.25 * np.sin(2 * t + p[4])) + 2.2 * np.sin(7 * t + p[5])
        r = np.sqrt((xs[None, :] - wander[:, None]) ** 2 + (cut[:, None]) ** 2 + 4) + warp[:, cols]
        # Uneven years: position of every ring edge.
        widths = np.clip(rng.lognormal(np.log(ring_mm), 0.38, 400), ring_mm * 0.35, ring_mm * 2.6)
        edges = np.concatenate([[0], np.cumsum(widths)]).astype(np.float32)
        years = rng.uniform(0.45, 1.0, 401).astype(np.float32)
        n = np.clip(np.searchsorted(edges, r.ravel()).reshape(r.shape), 1, 400)
        f = (r - edges[n - 1]) / (edges[n] - edges[n - 1])
        # Spring wood: a porous band at the start of the year. Summer wood: dense, slowly darker.
        early = np.exp(-((f / 0.24) ** 2)) + 0.6 * np.exp(-(((1 - f) / 0.06) ** 2))
        late = smooth(0.25, 1.0, f)
        flat = np.clip(np.abs(cut)[:, None] / np.maximum(r, 1), 0, 1)
        ring = (0.52 * early + 0.3 * late) * years[n]
        tone[:, cols] = ring * (0.75 + 0.35 * flat) + rng.uniform(-0.07, 0.07)
        early_all[:, cols] = early * years[n]
        edge = np.minimum(x[cols] - a, b - x[cols])
        seam[:, cols] = np.exp(-((edge / 0.22) ** 2))[None, :]

    pores = smooth(1.05, 1.9, pore_a + 0.95 * early_all) * 0.75 + smooth(1.35, 2.1, pore_b + 0.7 * early_all) * 0.45
    pores = np.clip(pores, 0, 1)
    flecks = smooth(2.0, 2.9, fleck) * 0.12
    tone = strength * tone + 0.055 * fibre + 0.05 * streak + 0.05 * cloud + 0.36 * pores - flecks
    tone = tone + 0.16 * seam
    tone = np.clip(0.18 + tone, 0, 1.1)
    height = 1 - np.clip(0.75 * pores + 0.18 * early_all + 0.05 * (fibre + 1) + 0.6 * seam, 0, 1)
    return tone, height


def tint(tone, light, middle, dark):
    """Colour of a tone through three stops, mixed in linear light."""
    stops = [rgb(c) ** 2.2 for c in (light, middle, dark)]
    t = np.clip(tone, 0, 1)[..., None]
    low = stops[0] + (stops[1] - stops[0]) * np.clip(t / 0.45, 0, 1)
    return np.clip(low + (stops[2] - stops[1]) * np.clip((t - 0.45) / 0.55, 0, 1), 0, 1) ** (1 / 2.2)


def save(name, image, web_width=None, quality=82):
    array = (np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8)
    picture = Image.fromarray(array)
    picture.save(BIG / f"{name}.png", compress_level=1)
    if web_width:
        w, h = picture.size
        small = picture.resize((web_width, round(web_width * h / w)), Image.LANCZOS)
        small.save(WEB / f"{name}.webp", quality=quality, method=6)


#: name: seed, leaves, mm per year, contrast, light / middle / dark colour
WOODS = {
    # Printed oak of a laminated board: calm, two wide planks and two narrow ones.
    "ldsp-oak": (11, [(0.29, 30, 34), (0.21, -95, 20), (0.28, -12, 40), (0.22, 120, 26)], 3.4, 0.62, ("#dcb888", "#c39761", "#8d6338")),
    # Film: smoother and more even, a little warmer.
    "mdf-film-oak": (23, [(0.34, 6, 46), (0.33, -60, 30), (0.33, 70, 34)], 4.2, 0.58, ("#cb9f6b", "#b2824e", "#7f5631")),
    # Real veneer: leaves from one log laid side by side, deeper colour.
    "veneer-oak": (37, [(0.25, 4, 30), (0.25, -5, 31), (0.25, 5, 32), (0.25, -4, 33)], 2.7, 0.72, ("#c08a54", "#a06c3a", "#62401f")),
    "worktop-oak": (41, [(0.068, c, d) for c, d in ((40, 20), (-60, 14), (8, 30), (90, 12), (-20, 26), (60, 22), (-90, 18), (12, 34), (-45, 16), (75, 24), (-8, 28), (55, 15), (-70, 21), (20, 27), (-30, 19))], 3.0, 0.66, ("#c79a63", "#ab7a45", "#70491f")),
    # Only for rooms: floor and small things.
    "floor-oak": (53, [(0.33, 20, 40), (0.33, -70, 22), (0.34, 80, 30)], 3.2, 0.6, ("#d3b48c", "#b8946a", "#86643f")),
    "walnut": (67, [(0.5, 10, 36), (0.5, -80, 28)], 4.0, 0.7, ("#8a6244", "#65432c", "#38231a")),
}


def paint_wood(name):
    seed, leaves, ring, strength, colours = WOODS[name]
    tone, height = wood(seed, leaves, ring, strength)
    web = name in ("ldsp-oak", "mdf-film-oak", "veneer-oak", "worktop-oak")
    save(name, tint(tone, *colours), 640 if web else None, 78)
    save(f"{name}-height", height, 384 if name == "ldsp-oak" else None, 45)


def square(name, size_mm, px, paint, web=None):
    shape, mm = (px, px), (size_mm, size_mm)
    save(name, paint(lambda rng, *s: field(rng, shape, mm, s), size_mm, px), web)


def chipboard(f, _mm, _px):
    """The raw core of a laminated board: pressed chips."""
    rng = np.random.default_rng(71)
    a, b, c, d = f(rng, 0.45, 2.2), f(rng, 1.3, 0.5), f(rng, 0.25, 0.9), f(rng, 6, 6)
    tone = 0.45 + 0.16 * np.sign(a) * np.abs(a) ** 0.7 + 0.13 * b + 0.08 * c + 0.04 * d
    return tint(tone, "#dcc096", "#b8945f", "#6e4f2c")


def stone(f, _mm, _px):
    """Quartz worktop: pale, fine grains, a few soft veins."""
    rng = np.random.default_rng(83)
    fine, grain, cloud = f(rng, 0.5, 0.5), f(rng, 1.6, 1.6), f(rng, 55, 55)
    bend, bend2 = f(rng, 60, 60), f(rng, 14, 14)
    vein = np.exp(-(((bend + 0.2 * bend2) / 0.3) ** 2)) * smooth(-0.4, 1.6, cloud)
    dots = smooth(1.7, 2.6, grain)
    tone = 0.2 + 0.035 * fine + 0.03 * grain + 0.045 * cloud + 0.09 * vein + 0.16 * dots
    return tint(tone, "#e9e6e0", "#cfcac1", "#8f8a82")


def linen(f, mm, px):
    """Plain weave seen from close: grey, coloured in the scene."""
    rng = np.random.default_rng(97)
    threads = round(mm / 0.9)
    u = (np.arange(px) + 0.5) / px * threads * 2 * np.pi
    slub_x, slub_y = f(rng, 9, 0.3), f(rng, 0.3, 9)
    warp = 0.5 + 0.5 * np.cos(u[None, :] + 0.25 * slub_x)
    weft = 0.5 + 0.5 * np.cos(u[:, None] + 0.25 * slub_y)
    over = (np.sign(np.sin(u[None, :] / 2) * np.sin(u[:, None] / 2)) + 1) / 2
    cloth = over * warp * (0.9 + 0.12 * slub_x) + (1 - over) * weft * (0.9 + 0.12 * slub_y)
    return np.clip(0.45 + 0.5 * cloth + 0.03 * f(rng, 20, 20), 0, 1)


def plaster(f, _mm, _px):
    rng = np.random.default_rng(101)
    return np.clip(0.5 + 0.1 * f(rng, 1.2, 1.2) + 0.1 * f(rng, 5, 5) + 0.09 * f(rng, 28, 28), 0, 1)


def concrete(f, _mm, _px):
    rng = np.random.default_rng(103)
    big, mid, small = f(rng, 160, 160), f(rng, 34, 34), f(rng, 4, 4)
    holes = smooth(2.5, 3.1, f(rng, 2.2, 2.2))
    return np.clip(0.55 + 0.07 * big + 0.05 * mid + 0.02 * small - 0.3 * holes, 0, 1)


SQUARES = {
    "chipboard": (260, 1024, chipboard, 256),
    "worktop-stone": (900, 2048, stone, 512),
    "linen": (120, 1024, linen, None),
    "plaster": (600, 1024, plaster, None),
    "concrete": (2400, 2048, concrete, None),
}


def paint_square(name):
    square(name, *SQUARES[name])


def main():
    BIG.mkdir(parents=True, exist_ok=True)
    WEB.mkdir(parents=True, exist_ok=True)
    if (BIG / "done").exists() and "--force" not in sys.argv:
        return
    with ProcessPoolExecutor(3) as pool:
        jobs = [pool.submit(paint_wood, name) for name in WOODS] + [pool.submit(paint_square, name) for name in SQUARES]
        for job in jobs:
            job.result()
    (BIG / "done").write_text("")


if __name__ == "__main__":
    main()
