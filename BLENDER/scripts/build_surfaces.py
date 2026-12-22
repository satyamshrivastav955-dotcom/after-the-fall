"""AFTER THE FALL: painted surface textures + Blender-only look-dev lighting (runs after build_vehicles.py).

Approved Poly Haven CC0 maps (BLENDER/tools/fetch_assets.py) are repainted into the palette at low
contrast (common.painted_texture) so they read as painted cel-anime surfaces, never as photos:
  Asphalt 02          -> GROUND_street            (M_toon_asphalt, 3 m tile)
  Rusted Shutter      -> shopfront shutters        (M_toon_shutter, one tile per face)
  Rusty Metal 02      -> machine armour panels     (M_toon_machine_armour*, 3.2 m tile; also the car paint)
  Kloppenheim 07 HDRI -> Blender world lighting for previews only (never exported)
Concrete Wall 008 is folded into the facade textures by build_dressing.py.
Missing maps are skipped and the flat toon colours stay.
"""
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import importlib  # noqa: E402

import common  # noqa: E402

importlib.reload(common)
np = common._np


def srgb_of(mat):
    """Material base colour as sRGB (common.material stores linear)."""
    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    lin = bsdf.inputs['Base Color'].default_value[:3] if bsdf else mat.diffuse_color[:3]
    return tuple(float(c) ** (1 / 2.2) for c in lin)


def stripes_vertical(path):
    """True if a map's dominant stripes run vertically (more variation across x than along y)."""
    lum = common.detail(common.resample(common.load_rgb(path), 256, 256))[..., 0]
    return np.abs(np.diff(lum, axis=1)).mean() > np.abs(np.diff(lum, axis=0)).mean() * 1.15


def objects_with(material_names, collections):
    out = []
    for cname in collections:
        col = bpy.data.collections.get(cname)
        if not col:
            continue
        for o in col.all_objects:
            if o.type == 'MESH' and any(s.material and s.material.name in material_names for s in o.material_slots):
                out.append(o)
    return out


def retexture(mat_name, tex_name, src, size, *, contrast, keep_color=0.0, tint=None):
    mat = bpy.data.materials.get(mat_name)
    if mat is None:
        print('surfaces: no material', mat_name)
        return None
    img = common.painted_texture(tex_name, src, size, tint or srgb_of(mat), contrast=contrast, keep_color=keep_color)
    if img is None:
        return None
    return common.image_material(mat_name, img)


def uv_objects(objs, tile):
    done = set()
    for o in objs:
        shared = o.data.users > 1
        if shared and o.data.name in done:
            continue
        common.box_uv(o, tile, local_unit=shared)
        done.add(o.data.name)


# ------------------------------------------------------------------ street
asphalt = common.third_party_map('polyhaven_asphalt_02', 'diff')
if retexture('M_toon_asphalt', 'tex_asphalt', asphalt, 512, contrast=0.32, tint=(0.17, 0.20, 0.21)):
    ground = bpy.data.objects.get('GROUND_street')
    if ground:
        common.box_uv(ground, 3.0)

# ------------------------------------------------------------------ shutters
shutter = common.third_party_map('polyhaven_rusted_shutter', 'diff')
if shutter:
    tex = common.painted_texture('tex_shutter', shutter, 512, srgb_of(bpy.data.materials['M_toon_shutter']), contrast=0.30, keep_color=0.18)
    if tex is not None:
        if stripes_vertical(shutter):  # roll-down slats must run horizontally on the shopfront
            px = np.empty(512 * 512 * 4, np.float32)
            tex.pixels.foreach_get(px)
            tex = common.save_texture('tex_shutter', np.ascontiguousarray(px.reshape(512, 512, 4)[..., :3].transpose(1, 0, 2)))
        common.image_material('M_toon_shutter', tex)
        uv_objects(objects_with({'M_toon_shutter'}, ['ATF_ENV']), 1.8)

# ------------------------------------------------------------------ machine armour
# Rusty Metal 02 (weathered paint, no seams) at low contrast: the grid map's regular seams read as stacked
# masonry at hero distance, and the bevels + ink outlines already supply the panel lines.
armour = common.third_party_map('polyhaven_rusty_metal_02', 'diff')
for name, tex_name in (('M_toon_machine_armour', 'tex_machine_armour'), ('M_toon_machine_armour_light', 'tex_machine_armour_light')):
    retexture(name, tex_name, armour, 512, contrast=0.12, keep_color=0.10)
uv_objects(objects_with({'M_toon_machine_armour', 'M_toon_machine_armour_light'}, ['ATF_MACHINE']), 3.2)

# ------------------------------------------------------------------ look-dev world (Blender only)
hdri = os.path.join(common.THIRD_PARTY, 'polyhaven_kloppenheim_07_puresky', 'kloppenheim_07_puresky_1k.hdr')
world = bpy.context.scene.world
if world and os.path.exists(hdri):
    nt = world.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputWorld')
    env_tex = nt.nodes.new('ShaderNodeTexEnvironment')
    env_tex.image = bpy.data.images.load(hdri, check_existing=True)
    light = nt.nodes.new('ShaderNodeBackground')
    light.inputs['Strength'].default_value = 0.05  # faint fill only; the web lights the scene itself
    sky = nt.nodes.new('ShaderNodeBackground')  # what the camera sees: the teal fog colour
    sky.inputs['Color'].default_value = (*common.lin(common.PALETTE['teal']), 1)
    sky.inputs['Strength'].default_value = 1.0
    path = nt.nodes.new('ShaderNodeLightPath')
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(env_tex.outputs['Color'], light.inputs['Color'])
    nt.links.new(path.outputs['Is Camera Ray'], mix.inputs[0])
    nt.links.new(light.outputs[0], mix.inputs[1])
    nt.links.new(sky.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])

print('surfaces ok:', sorted(n for n in ('tex_asphalt', 'tex_shutter', 'tex_machine_armour', 'tex_machine_armour_light') if bpy.data.images.get(n)))
