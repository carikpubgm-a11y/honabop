"""Renders one frame of the home page story: scripts/render/render.py with a softer lamp.

    python scripts/home-render.py scene.json out.png [--scale 0.5] [--samples 48]

The doors hang between the lamp of the warm stage and the back boards. With a
small lamp their shadows look like dirty reflections on the white, and they run
over it while the boards move. A lamp four times as large leaves a soft shade.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "render"))
import bpy  # noqa: E402
import render  # noqa: E402
from xb import ember  # noqa: E402

LARGER = 4
build = ember.build


def soft(scene):
    build(scene)
    for obj in bpy.data.objects:
        if obj.name.startswith("key"):
            obj.data.size *= LARGER
            obj.data.size_y *= LARGER


ember.build = soft
render.main()
