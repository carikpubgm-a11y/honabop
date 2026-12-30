"""Builds one scene from JSON and renders it.

    python scripts/render/render.py scene.json out.png [--scale 0.5] [--samples 48]

The JSON comes from src/lib/scene. No size of the furniture is written here.
"""

import argparse
import json
import math
import sys
import time
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from xb import boards, room, things  # noqa: E402
from xb import materials as mat  # noqa: E402
from xb.base import MM, link, p  # noqa: E402


def camera(scene, image):
    c = scene["camera"]
    data = bpy.data.cameras.new("camera")
    data.sensor_width = 36
    data.sensor_fit = "HORIZONTAL"
    data.lens = c["lens"]
    data.clip_start, data.clip_end = 0.02, 100
    obj = link(bpy.data.objects.new("camera", data))
    at, to = p(*c["at"]), p(*c["to"])
    obj.location = at
    way = [to[i] - at[i] for i in range(3)]
    if c["level"]:
        # Uprights stay upright: the camera looks straight ahead, the picture is moved up or down.
        flat = math.hypot(way[0], way[1])
        data.shift_y = way[2] / flat * c["lens"] / 36
        way[2] = 0
    from mathutils import Vector

    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector(way).to_track_quat("-Z", "Y")
    if c["aperture"]:
        data.dof.use_dof = True
        data.dof.focus_distance = c["focus"] * MM
        # The f-number is meant for the picture, whatever the size of the furniture.
        data.dof.aperture_fstop = c["aperture"]
        data.dof.aperture_blades = 9
    bpy.context.scene.camera = obj


def settings(scene, args):
    s = bpy.context.scene
    image = scene["image"]
    s.render.engine = "CYCLES"
    s.render.resolution_x, s.render.resolution_y = image["width"], image["height"]
    s.render.resolution_percentage = round(args.scale * 100)
    c = s.cycles
    c.device = "CPU"
    c.samples = args.samples or image["samples"]
    c.seed = 7
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    c.denoising_prefilter = "ACCURATE"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 10, 5, 4
    c.transmission_bounces, c.transparent_max_bounces = 6, 24
    c.sample_clamp_indirect = 6
    c.caustics_reflective = c.caustics_refractive = False
    c.blur_glossy = 1.0
    s.render.use_persistent_data = False
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_depth = "8"
    s.render.image_settings.compression = 15
    s.render.dither_intensity = 1.0


def furniture(scene):
    for piece in scene["pieces"]:
        boards.board(piece)
    if scene["fittings"]:
        from xb import fittings

        fittings.build(scene["fittings"])
        fittings.holes(scene["holes"], scene["pieces"])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("scene")
    parser.add_argument("out")
    parser.add_argument("--scale", type=float, default=1)
    parser.add_argument("--samples", type=int, default=0)
    args = parser.parse_args()
    scene = json.loads(Path(args.scene).read_text())
    start = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    settings(scene, args)
    stage = scene["stage"]
    if stage["type"] == "ember":
        mat.TONE = 1.0
        mat.FAR = True
    mat.NEAR = stage["type"] == "swatch"
    furniture(scene)
    if stage["type"] == "room":
        place = room.Room(scene)
        place.build()
        for thing in scene["things"]:
            things.build(thing, stage["style"], place.glow)
    elif stage["type"] == "swatch":
        from xb import swatch

        swatch.build(scene)
    else:
        from xb import appliances, ember

        for hole in scene.get("cutouts", []):
            appliances.cutout(*(hole[k] for k in "xyzwhd"))

        ember.build(scene)
    camera(scene, scene["image"])
    built = time.time() - start
    bpy.context.scene.render.filepath = str(Path(args.out).resolve())
    bpy.ops.render.render(write_still=True)
    print(f"{scene['id']}: built in {built:.1f} s, rendered in {time.time() - start - built:.1f} s")


if __name__ == "__main__":
    main()
