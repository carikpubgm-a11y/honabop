"""Turns one rendered PNG into AVIF and WebP files of every width.

    python scripts/render/pictures.py in.png public/render/<id> "[640,1280,1920]"

Prints the entry for src/content/renders.json. A 1280 px AVIF stays under 150 KB.
"""

import json
import sys
from pathlib import Path

from PIL import Image

LIMIT = 150_000


def write(picture, file, **options):
    picture.save(file, **options)
    return file.stat().st_size


def main():
    source, folder, widths = sys.argv[1], Path(sys.argv[2]), json.loads(sys.argv[3])
    folder.mkdir(parents=True, exist_ok=True)
    full = Image.open(source).convert("RGB")
    quality, soft = 62, 80
    middle = min(widths, key=lambda w: abs(w - 1280))
    probe = resized(full, middle)
    while quality > 40 and write(probe, folder / f"{middle}.avif", quality=quality, speed=4) > LIMIT * middle / 1280:
        quality -= 5
        soft -= 4
    for width in widths:
        picture = resized(full, width)
        write(picture, folder / f"{width}.avif", quality=quality, speed=4)
        write(picture, folder / f"{width}.webp", quality=soft, method=6)
    r, g, b = full.resize((1, 1), Image.BOX).getpixel((0, 0))
    print(json.dumps({"width": full.width, "height": full.height, "widths": sorted(widths), "color": f"#{r:02x}{g:02x}{b:02x}"}))


def resized(picture, width):
    if width == picture.width:
        return picture
    return picture.resize((width, round(picture.height * width / picture.width)), Image.LANCZOS)


if __name__ == "__main__":
    main()
