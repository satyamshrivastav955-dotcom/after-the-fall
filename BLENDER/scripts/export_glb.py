"""AFTER THE FALL: export the Dead City collections as GLBs (Blender 5.3).

ATF_ENV -> environment.glb, ATF_MACHINE -> machine.glb, ATF_ENGINEER -> engineer.glb, ATF_UNDER -> underground.glb,
written to BLENDER/exports/<stage>/. `npm run models:optimize` then compresses them into
public/models/dead-city/ and writes manifest.json.

Set STAGE ('graybox' or 'final') in the globals passed to exec, or via the ATF_STAGE env var.
"""
import os

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
STAGE = globals().get('STAGE') or os.environ.get('ATF_STAGE', 'graybox')
OUT = os.path.join(ROOT, 'exports', STAGE)
os.makedirs(OUT, exist_ok=True)

TARGETS = {'ATF_ENV': 'environment.glb', 'ATF_MACHINE': 'machine.glb', 'ATF_ENGINEER': 'engineer.glb', 'ATF_UNDER': 'underground.glb'}

op_props = {p.identifier: p for p in bpy.ops.export_scene.gltf.get_rna_type().properties}


def enum_has(prop: str, value: str) -> bool:
    p = op_props.get(prop)
    return bool(p) and value in {i.identifier for i in p.enum_items}


def export_collection(col_name: str, filename: str) -> str:
    col = bpy.data.collections[col_name]
    view_layer = bpy.context.view_layer
    for obj in view_layer.objects:
        obj.select_set(False)
    objs = list(col.all_objects)
    for obj in objs:
        obj.hide_set(False)
        obj.select_set(True)
    view_layer.objects.active = objs[0]
    path = os.path.join(OUT, filename)
    wanted = dict(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_extras=True,
        export_yup=True,
        export_apply=True,
        export_animations=True,
        export_cameras=False,
        export_lights=False,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
    )
    if enum_has('export_animation_mode', 'ACTIONS'):
        wanted['export_animation_mode'] = 'ACTIONS'
    # Baked lighting lives in the 'Col' attribute of the merged background meshes (COLOR_0)
    if enum_has('export_vertex_color', 'ACTIVE'):
        wanted['export_vertex_color'] = 'ACTIVE'
    elif 'export_colors' in op_props:
        wanted['export_colors'] = True
    kwargs = {k: v for k, v in wanted.items() if k in op_props}
    bpy.ops.export_scene.gltf(**kwargs)
    for obj in objs:
        obj.select_set(False)
    return path


for col_name, filename in TARGETS.items():
    p = export_collection(col_name, filename)
    print(f'exported {col_name} -> {p} ({os.path.getsize(p) / 1024:.1f} KB)')
