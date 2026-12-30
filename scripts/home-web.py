"""Turns the rendered PNG frames of the home page story into the files of the site.

    python scripts/home-web.py scripts/render/.cache/home

Frames go to public/hero/<shape>/<name>.webp, the pictures that also stand
alone to public/render/bosh-*, with their lines in src/content/renders.json.
"""

import json
import subprocess
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
WIDTH = {"wide": 1600, "tall": 900}
# The four frames that stand still between the words are looked at longest.
QUALITY, RESTING, TRIED = 82, 92, 88
STILLS = {"home-0": "bosh-1-xona", "apart-24": "bosh-2-ochilgan", "apart-47": "bosh-3-ajratilgan", "home-4": "bosh-4-xonada", "home-place": "bosh-5-joy"}
STILL_WIDTHS = {"wide": [960, 1440, 1920], "tall": [480, 720, 900]}
# Daylight for the room: middle tones up, black and white stay where they are.
ROOM = 1.16
KNEE, BEYOND = 0.30, 0.45
GRAIN = 1.6


def toned(file, name):
    picture = Image.open(file).convert("RGB")
    if not name.startswith("home"):
        return picture
    return grained(calm(picture.point([round(255 * (i / 255) ** (1 / ROOM)) for i in range(256)] * 3)))


def grained(picture):
    """A trace of film grain, always the same: without it the soft light of the lamp on the wall breaks into bands."""
    a = np.asarray(picture).astype(np.float32)
    a += np.random.default_rng(1).normal(0, GRAIN, a.shape)
    return Image.fromarray((a.clip(0, 255) + 0.5).astype(np.uint8))


def calm(picture):
    """Oak in the shade of the lamp turns orange beside the same oak in daylight: strong warm colours are held back."""
    a = np.asarray(picture).astype(np.float32) / 255
    high, low = a.max(2, keepdims=True), a.min(2, keepdims=True)
    strength = (high - low) / np.maximum(high, 1e-4)
    warm = (a[..., :1] >= a[..., 1:2]) & (a[..., 1:2] >= a[..., 2:3])
    wanted = np.where(warm & (strength > KNEE), KNEE + (strength - KNEE) * BEYOND, strength)
    out = high - (high - a) * wanted / np.maximum(strength, 1e-4)
    return Image.fromarray((out.clip(0, 1) * 255 + 0.5).astype(np.uint8))


def frame(file):
    shape, name = file.stem.split("-", 1)
    if name == "home-place":  # Stands only alone, the story has no such frame.
        return 0
    out = ROOT / "public/hero" / shape / f"{name}.webp"
    if out.exists() and out.stat().st_mtime > max(file.stat().st_mtime, Path(__file__).stat().st_mtime):
        return out.stat().st_size
    picture = toned(file, name)
    width = WIDTH[shape]
    out.parent.mkdir(parents=True, exist_ok=True)
    picture.resize((width, round(picture.height * width / picture.width)), Image.LANCZOS).save(out, quality=RESTING if name in STILLS else QUALITY, method=6, use_sharp_yuv=True)
    return out.stat().st_size


def tried(file):
    """A wardrobe of the try-it section: public/hero/eni/<surface>-<width>.webp.

    As rendered: its surface is compared with the sample beside it.
    """
    out = ROOT / "public/hero/eni" / f"{file.stem.removeprefix('eni-')}.webp"
    if not out.exists() or out.stat().st_mtime <= max(file.stat().st_mtime, Path(__file__).stat().st_mtime):
        out.parent.mkdir(parents=True, exist_ok=True)
        Image.open(file).convert("RGB").save(out, quality=TRIED, method=6, use_sharp_yuv=True)
    return out.stat().st_size


def still(file):
    shape, name = file.stem.split("-", 1)
    identity = STILLS[name] + ("-telefon" if shape == "tall" else "")
    picture = toned(file, name)
    widths = [w for w in STILL_WIDTHS[shape] if w < picture.width] + [picture.width]
    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder) / "still.png"
        picture.save(source)
        made = subprocess.run(
            [sys.executable, ROOT / "scripts/render/pictures.py", source, ROOT / "public/render" / identity, json.dumps(sorted(set(widths)))],
            check=True, capture_output=True, text=True,
        ).stdout
    return {"id": identity, **json.loads(made)}


def main():
    folder = Path(sys.argv[1])
    files = sorted(file for file in folder.glob("*.png") if file.stem.split("-")[0] in WIDTH)
    with ProcessPoolExecutor() as pool:
        size = sum(pool.map(frame, files))
        tries = list(pool.map(tried, sorted(folder.glob("eni-*.png"))))
        rows = list(pool.map(still, [file for file in files if file.stem.split("-", 1)[1] in STILLS]))
    listing = ROOT / "src/content/renders.json"
    entries = {entry["id"]: entry for entry in json.loads(listing.read_text())}
    entries.update({row["id"]: row for row in rows})
    lines = [json.dumps(entries[key], separators=(",", ":")) for key in sorted(entries)]
    listing.write_text("[\n  " + ",\n  ".join(lines) + "\n]\n")
    print(f"{len(files)} frames, {size / 1e6:.2f} MB; {len(rows)} stills; {len(tries)} tries, {sum(tries) / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
