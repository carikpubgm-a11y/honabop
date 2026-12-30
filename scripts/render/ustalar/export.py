"""PNG to the sizes and formats RenderImage expects, and its entry in renders.json.

    python scripts/render/ustalar/export.py ustalar-hero hero.png 640 1280 1920
"""

import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
name, source, *widths = sys.argv[1:]
widths = sorted(int(w) for w in widths)
image = Image.open(source).convert("RGB")
folder = ROOT / "public/render" / name
folder.mkdir(parents=True, exist_ok=True)
for width in widths:
    small = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    small.save(folder / f"{width}.avif", quality=62, speed=3)
    small.save(folder / f"{width}.webp", quality=80, method=6)
    print(name, width, (folder / f"{width}.avif").stat().st_size, (folder / f"{width}.webp").stat().st_size)
r, g, b = image.resize((1, 1), Image.BOX).getpixel((0, 0))
last = widths[-1]
entry = {"id": name, "width": last, "height": round(image.height * last / image.width), "widths": widths, "color": f"#{r:02x}{g:02x}{b:02x}"}
listing = ROOT / "src/content/renders.json"
entries = [e for e in json.loads(listing.read_text()) if e["id"] != name] + [entry]
lines = ",\n".join("  " + json.dumps(e, separators=(",", ":")) for e in sorted(entries, key=lambda e: e["id"]))
listing.write_text(f"[\n{lines}\n]\n")
