"""Headless look-dev renders (used when no live Blender/MCP session is available).

blender -b BLENDER/dead_city.blend --factory-startup -P BLENDER/tools/preview.py -- <mode> <out_dir> [build]
  mode   engineer : workbench turnaround of ATF_ENGINEER at frames 0 and 10 of 'walk' (front, back, three-quarter)
         hero     : EEVEE render through PREVIEW_cam (the signal hero frame)
         vehicles : workbench overview of the street vehicles
         under    : EEVEE renders through every CAM_under_* key (the Underground)
  build  if present, runs BLENDER/scripts/build_engineer.py first (no save)
Never saves the .blend.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
mode = argv[0] if argv else 'hero'
out_dir = os.path.abspath(argv[1] if len(argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'exports', 'previews'))
os.makedirs(out_dir, exist_ok=True)
scripts = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'scripts')

for step in argv[2:]:
    path = os.path.join(scripts, f'build_{step}.py')
    exec(compile(open(path, encoding='utf-8').read(), path, 'exec'), {'__file__': path, '__name__': '__main__'})

scene = bpy.context.scene


def set_engine(name):
    try:
        scene.render.engine = name
    except TypeError as err:
        print('engine fallback:', err)
        scene.render.engine = 'BLENDER_WORKBENCH'


def look_from(cam, eye, target):
    cam.location = eye
    cam.rotation_euler = (Vector(target) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()


def temp_camera(fov_y=30):
    data = bpy.data.cameras.new('TMP_preview_cam')
    data.sensor_fit = 'VERTICAL'
    data.angle_y = math.radians(fov_y)
    data.clip_start, data.clip_end = 0.05, 2000
    cam = bpy.data.objects.new('TMP_preview_cam', data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def workbench():
    set_engine('BLENDER_WORKBENCH')
    shading = scene.display.shading
    shading.light = 'STUDIO'
    shading.color_type = 'MATERIAL'
    shading.show_object_outline = True
    shading.show_cavity = False
    scene.display.render_aa = '8'
    scene.view_settings.view_transform = 'Standard'


def render(path, w, h):
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('wrote', path)


if mode == 'engineer':
    workbench()
    for c in bpy.context.view_layer.layer_collection.children:
        c.exclude = c.name not in ('ATF_ENGINEER',)
    cam = temp_camera(22)
    centre = (0, 0, 0.9)
    for frame in (0, 10):
        scene.frame_set(frame)
        for name, eye in (('front', (0, 6.5, 1.1)), ('back', (0, -6.5, 1.1)), ('threequarter', (-4.2, -4.8, 1.6)), ('side', (6.5, 0, 1.1))):
            look_from(cam, eye, centre)
            render(os.path.join(out_dir, f'engineer_{name}_f{frame:02d}.png'), 420, 560)
elif mode == 'vehicles':
    workbench()
    cam = temp_camera(40)
    look_from(cam, (-14, -18, 14), (0, 14, 0))
    render(os.path.join(out_dir, 'vehicles_overview.png'), 1280, 720)
elif mode == 'under':
    # Every CAM_under_* key (M3a Underground), EEVEE, through each marker's own fov.
    set_engine('BLENDER_EEVEE')
    if scene.render.engine != 'BLENDER_EEVEE':
        set_engine('BLENDER_EEVEE_NEXT')
    try:
        scene.eevee.taa_render_samples = 16
    except AttributeError:
        pass
    scene.view_settings.view_transform = 'Standard'  # the web canvas is `flat` (no tone mapping): baked colours as-is
    scene.view_settings.look = 'None'
    keys = [o for o in bpy.data.objects if o.name.startswith('CAM_under_')]
    for marker in sorted(keys, key=lambda o: o.name):
        cam = temp_camera(marker.get('fov', 40.0))
        cam.matrix_world = marker.matrix_world.copy()
        cam.scale = (1, 1, 1)
        render(os.path.join(out_dir, f'{marker.name}.png'), 960, 540)
else:
    set_engine('BLENDER_EEVEE')
    if scene.render.engine != 'BLENDER_EEVEE':
        set_engine('BLENDER_EEVEE_NEXT')
    try:
        scene.eevee.taa_render_samples = 16
    except AttributeError:
        pass
    scene.camera = bpy.data.objects['PREVIEW_cam']
    render(os.path.join(out_dir, 'hero.png'), 1280, 720)
