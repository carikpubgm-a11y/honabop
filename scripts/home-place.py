"""Renders the room of the story before the furniture comes: scripts/render/render.py with an unbroken skirting.

    python scripts/home-place.py scene.json out.png [--scale 0.5] [--samples 48]

The room leaves its skirting out where the furniture stands. Here nothing stands yet.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "render"))
import render  # noqa: E402
from xb import room  # noqa: E402

box = room.box
left = []


def whole(name, x, *rest):
    """The two halves of the back skirting, which come one after the other, as one."""
    if name != "skirting":
        return box(name, x, *rest)
    if not left:
        left.append(x)
        return None
    y, z, w, *more = rest
    return box(name, left[0], y, z, x + w - left[0], *more)


room.box = whole
render.main()
