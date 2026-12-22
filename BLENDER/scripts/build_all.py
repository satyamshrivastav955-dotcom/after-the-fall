"""AFTER THE FALL: rebuild the whole Dead City scene and export it.

Headless:  blender -b BLENDER/dead_city.blend -P BLENDER/scripts/build_all.py -- [graybox|final]
Via npm:   npm run blender:build            (scripts/blender-build.mjs locates Blender)
Via MCP:   exec this file inside the running Blender.

Before export, common.merge_static joins the static meshes of ATF_MACHINE and ATF_ENV per material
(docs/pipeline.md, "Static merge"). Set ATF_NO_MERGE=1 to keep every part separate for look-dev.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
STAGE = globals().get('STAGE') or (argv[0] if argv else os.environ.get('ATF_STAGE', 'final'))

STEPS = ['build_blockout.py', 'build_machine.py']
if os.path.exists(os.path.join(HERE, 'build_engineer.py')):
    STEPS.append('build_engineer.py')
for optional in ('build_dressing.py', 'build_vehicles.py', 'build_surfaces.py', 'build_underground.py'):
    if os.path.exists(os.path.join(HERE, optional)):
        STEPS.append(optional)
# Join static meshes per material right before export (draw-call budget). ATF_NO_MERGE=1 skips it for look-dev.
if os.environ.get('ATF_NO_MERGE') != '1':
    STEPS.append('MERGE')
STEPS.append('export_glb.py')

for step in STEPS:
    if step == 'MERGE':
        print('--- merge_static')
        sys.path.insert(0, HERE)
        import importlib  # noqa: E402

        import common  # noqa: E402

        importlib.reload(common)
        common.merge_static('ATF_MACHINE')  # never ATF_ENGINEER: skinned, animated parts
        common.merge_static('ATF_ENV')
        # ATF_UNDER needs no merge: build_underground.py already builds its static station as one baked mesh.
        continue
    path = os.path.join(HERE, step)
    print(f'--- {step}')
    exec(compile(open(path, encoding='utf-8').read(), path, 'exec'), {'__file__': path, '__name__': '__main__', 'STAGE': STAGE})

import bpy  # noqa: E402

if bpy.data.filepath:
    bpy.ops.wm.save_mainfile()
print('build_all done:', STAGE)
