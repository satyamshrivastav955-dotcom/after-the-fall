"""AFTER THE FALL: Dead City dressing and the painted-background pass (concept B).

Runs after build_blockout.py:
  1. Generates painterly facade textures (numpy) in palette: window grids, rare amber windows,
     grime streaks, floor bands. Saved to BLENDER/textures/.
  2. Merges street blocks and megastructures into a few meshes with world-scaled UVs, with the
     lighting baked into vertex colours (face orientation × height × fog tint). This is the
     "painted background" layer, rendered unlit on the web (M_baked_*: map × vertex colour).
  3. Concept-B street dressing: dead traffic lights over the road, blank vertical signboards,
     utility poles and sagging cables.
"""
import math
import os
import re
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib  # noqa: E402

import common  # noqa: E402

importlib.reload(common)
from common import PALETTE, box, cable, lin, material, seeded  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
TEX_DIR = os.path.join(ROOT, 'textures')
os.makedirs(TEX_DIR, exist_ok=True)
env = bpy.data.collections['ATF_ENV']
rng = seeded(2026)

# Facade texel layout: one UV unit = 24 m across (10 bays of 2.4 m) and 36 m up (10 floors of 3.6 m)
U_M, V_M = 24.0, 36.0


# ------------------------------------------------------------- 1. textures
def smooth_noise(shape, scale, generator):
    small = generator.random((max(2, shape[0] // scale), max(2, shape[1] // scale))).astype(np.float32)
    ys = np.linspace(0, small.shape[0] - 1, shape[0])
    xs = np.linspace(0, small.shape[1] - 1, shape[1])
    y0, x0 = np.floor(ys).astype(int), np.floor(xs).astype(int)
    y1, x1 = np.minimum(y0 + 1, small.shape[0] - 1), np.minimum(x0 + 1, small.shape[1] - 1)
    ty, tx = (ys - y0)[:, None], (xs - x0)[None, :]
    a = small[y0][:, x0] * (1 - tx) + small[y0][:, x1] * tx
    b = small[y1][:, x0] * (1 - tx) + small[y1][:, x1] * tx
    return a * (1 - ty) + b * ty


# Concrete Wall 008 (Poly Haven, CC0): 2.71 m tile, folded in as low-contrast painted detail
CONCRETE = common.third_party_map('polyhaven_concrete_wall_008', 'diff') if hasattr(common, 'third_party_map') else None


def concrete_detail(h, w, strength):
    if not CONCRETE or strength <= 0:
        return np.ones((h, w, 1), np.float32)
    tile_w, tile_h = max(8, int(round(w * 2.71 / U_M))), max(8, int(round(h * 2.71 / V_M)))
    d = np.clip(common.detail(common.resample(common.load_rgb(CONCRETE), tile_h, tile_w)), -2.5, 2.5)
    reps = (h // tile_h + 1, w // tile_w + 1, 1)
    return (1.0 + strength * np.tile(d, reps)[:h, :w]).astype(np.float32)


def facade_texture(name, size, seed, base, glass, lit_rate, grime, dark_rate=0.08, concrete=0.0):
    g = np.random.default_rng(seed)
    h = w = size
    img = np.ones((h, w, 3), np.float32) * np.array(base, np.float32)
    img *= concrete_detail(h, w, concrete)
    # broad painted variation + vertical grime streaks running down from each floor band
    img *= (0.82 + 0.3 * smooth_noise((h, w), 64, g))[..., None]
    streaks = smooth_noise((h, w), 8, g)
    streaks = np.clip((streaks - 0.55) * 3.0, 0, 1) * smooth_noise((h, w), 96, g)
    img *= (1 - grime * streaks)[..., None]
    cols, rows = 10, 10
    cw, ch = w / cols, h / rows
    for r in range(rows):
        for c in range(cols):
            x0, x1 = int(c * cw + cw * 0.17), int(c * cw + cw * 0.83)
            y0, y1 = int(r * ch + ch * 0.22), int(r * ch + ch * 0.78)
            roll = g.random()
            if roll < lit_rate:
                warm = np.array(PALETTE['amber']) * (1.05 + 0.25 * g.random())
                cell = np.ones((y1 - y0, x1 - x0, 3)) * warm
                cell *= np.linspace(1.15, 0.85, y1 - y0)[:, None, None]  # lamp falloff
            elif roll < lit_rate + dark_rate:
                cell = np.ones((y1 - y0, x1 - x0, 3)) * 0.02
            else:
                tint = np.array(glass) * (0.75 + 0.5 * g.random())
                cell = np.ones((y1 - y0, x1 - x0, 3)) * tint
                cell *= np.linspace(0.8, 1.25, y1 - y0)[:, None, None]  # sky reflection at the top
            img[y0:y1, x0:x1] = cell
            img[y0 - 2:y0, x0:x1] *= 0.6  # lintel shadow
        band = int(r * ch)
        img[band:band + max(2, int(ch * 0.06))] *= 1.18  # floor slab band
    img = np.clip(img, 0, 1)
    # Blender images are bottom-up; texture row 0 = bottom of the facade (floor 0)
    rgba = np.concatenate([img, np.ones((h, w, 1), np.float32)], axis=2)
    image = bpy.data.images.get(name) or bpy.data.images.new(name, w, h, alpha=False)
    if image.size[0] != w:
        image.scale(w, h)
    image.colorspace_settings.name = 'sRGB'
    image.pixels.foreach_set(rgba.ravel())
    path = os.path.join(TEX_DIR, f'{name}.png')
    image.filepath_raw = path
    image.file_format = 'PNG'
    image.save()
    return image


near_tex = facade_texture('tex_facade_near', 1024, 7, (0.26, 0.34, 0.37), (0.07, 0.17, 0.21), lit_rate=0.07, grime=0.45, concrete=0.16)
tower_tex = facade_texture('tex_facade_tower', 1024, 11, (0.19, 0.29, 0.34), (0.10, 0.22, 0.27), lit_rate=0.025, grime=0.3, dark_rate=0.15, concrete=0.08)


def baked_material(name, image):
    """Principled with map × vertex colour (matches the unlit web material)."""
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try:
        mat.use_nodes = True
    except Exception:
        pass
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    emit = nt.nodes.new('ShaderNodeEmission')  # unlit look in Blender too
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = image
    vcol = nt.nodes.new('ShaderNodeVertexColor')
    vcol.layer_name = 'Col'
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1.0
    color_in = [s for s in mix.inputs if s.type == 'RGBA']
    color_out = next(s for s in mix.outputs if s.type == 'RGBA')
    nt.links.new(tex.outputs['Color'], color_in[0])
    nt.links.new(vcol.outputs['Color'], color_in[1])
    nt.links.new(color_out, emit.inputs['Color'])
    nt.links.new(emit.outputs[0], out.inputs[0])
    mat.diffuse_color = (*lin(PALETTE['steel']), 1)
    return mat


M_NEAR = baked_material('M_baked_facade', near_tex)
M_TOWER = baked_material('M_baked_tower', tower_tex)
M_ROOF = material('M_toon_roof', (0.14, 0.20, 0.23))


# --------------------------------------------- 2. merge with baked lighting
FOG = np.array(lin(PALETTE['teal']))
LIGHT_DIR = Vector((0.35, -0.55, 0.75)).normalized()  # cool moon/sky from behind the city


def shade(normal, z, dist, near):
    lambert = 0.55 + 0.45 * max(0.0, normal.dot(LIGHT_DIR))
    if abs(normal.z) > 0.9:
        lambert = 0.95 if normal.z > 0 else 0.35
    height = 0.55 + 0.45 * min(1.0, max(0.0, z / (30.0 if near else 160.0)))
    base = np.array([lambert * height] * 3)
    fog = min(0.85, dist / (220.0 if near else 520.0)) ** 1.2  # atmospheric perspective toward teal
    col = base * (1 - fog) + (FOG * 2.2) * fog
    return (*np.clip(col, 0, 1), 1.0)


def merge(objs, name, mat_side, mat_top, near):
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    col = bm.loops.layers.float_color.new('Col')
    for obj in objs:
        tmp = bmesh.new()
        tmp.from_mesh(obj.data)
        tmp.transform(obj.matrix_world)
        mapping = {}
        for v in tmp.verts:
            mapping[v] = bm.verts.new(v.co)
        for f in tmp.faces:
            nf = bm.faces.new([mapping[v] for v in f.verts])
            n = f.normal
            nf.material_index = 1 if abs(n.z) > 0.9 else 0
            center = f.calc_center_median()
            dist = (center - Vector((0, -20, 2))).length
            for loop, src in zip(nf.loops, f.loops):
                p = src.vert.co
                if abs(n.x) >= abs(n.y) and abs(n.x) >= abs(n.z):
                    loop[uv].uv = (p.y / U_M, p.z / V_M)
                elif abs(n.y) >= abs(n.z):
                    loop[uv].uv = (p.x / U_M, p.z / V_M)
                else:
                    loop[uv].uv = (p.x / U_M, p.y / U_M)
                loop[col] = shade(n, p.z, dist, near)
        tmp.free()
    mesh = bpy.data.meshes.get(name)
    if mesh:
        bpy.data.meshes.remove(mesh)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat_side)
    mesh.materials.append(mat_top)
    try:
        mesh.color_attributes.active_color = mesh.color_attributes['Col']
        mesh.color_attributes.render_color_index = mesh.color_attributes.active_color_index
    except Exception:
        pass
    merged = bpy.data.objects.new(name, mesh)
    env.objects.link(merged)
    for obj in objs:
        bpy.data.objects.remove(obj, do_unlink=True)
    return merged


near_objs = [o for o in env.objects if re.match(r'^bldg_[LR]_\d\d(_ruin)?$', o.name)]
tower_objs = [o for o in env.objects if re.match(r'^tower_\d\d(_crown)?$', o.name)]
merge(near_objs, 'ENV_blocks', M_NEAR, M_ROOF, near=True)
merge(tower_objs, 'ENV_towers', M_TOWER, M_ROOF, near=False)

# Building windows are now in the texture: drop the old emissive window boxes on block faces
for o in [o for o in env.objects if re.match(r'^bldg_[LR]_\d\d_win_', o.name)]:
    bpy.data.objects.remove(o, do_unlink=True)

# ------------------------------------------------------ 3. street dressing
M_POLE = bpy.data.materials.get('M_toon_pole') or material('M_toon_pole', (0.15, 0.20, 0.22), metallic=0.6)
M_SIGN = material('M_toon_signboard', (0.30, 0.36, 0.36))
M_SIGN_GLOW = material('M_emit_signboard_teal', (0.20, 0.45, 0.48), emission=(0.25, 0.55, 0.58), emission_strength=1.6)
M_SIGN_WARM = material('M_emit_signboard_amber', PALETTE['amber'], emission=PALETTE['amber'], emission_strength=1.4)
M_DEAD = material('M_toon_signal_dead', (0.06, 0.07, 0.07), roughness=0.4)

for name in [o.name for o in env.objects if o.name.startswith(('dress_', 'gantry_'))]:
    bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)


def gantry(idx, y, span=6.5):
    """Dead traffic-signal cantilever from the left kerb over the left lane only (concept B, top-left),
    short enough to stay clear of the machine's silhouette on the right."""
    box(f'gantry_{idx}_pole', (0.22, 0.22, 7.2), (-7.4, y, 3.6), env, M_POLE)
    box(f'gantry_{idx}_arm', (span, 0.18, 0.18), (-7.4 + span / 2, y, 7.0), env, M_POLE)
    box(f'gantry_{idx}_brace', (2.4, 0.1, 0.1), (-6.4, y, 6.4), env, M_POLE, rot=(0, -32, 0))
    for k, x in enumerate((-7.4 + span * 0.45, -7.4 + span * 0.92)):
        box(f'gantry_{idx}_head_{k}', (0.42, 0.38, 1.15), (x, y, 6.35), env, M_DEAD)
        box(f'gantry_{idx}_visor_{k}', (0.46, 0.2, 0.06), (x, y - 0.25, 6.85), env, M_POLE)


gantry(0, -6.0)
gantry(1, 22.0)
old_signal = [o for o in env.objects if o.name.startswith('signal_')]
for o in old_signal:
    bpy.data.objects.remove(o, do_unlink=True)

# Blank vertical signboards jutting from the left facades (never readable text, never brands)
for k in range(14):
    y = rng.uniform(-30, 60)
    z = rng.uniform(4.2, 11.0)
    h = rng.uniform(2.0, 4.5)
    side = -1 if k < 10 else 1
    x = side * 10.0 - side * 0.6
    roll = rng.random()
    mat = M_SIGN_GLOW if roll < 0.18 else M_SIGN_WARM if roll < 0.3 else M_SIGN
    box(f'dress_sign_{k:02d}', (1.1, 0.18, h), (x, y, z), env, mat)
    box(f'dress_sign_{k:02d}_bracket', (1.2, 0.08, 0.08), (x, y, z + h / 2 + 0.05), env, M_POLE)

# Utility poles and sagging cables over the street
for k, y in enumerate((-18, 8, 34, 58)):
    box(f'dress_upole_{k}', (0.3, 0.3, 11.0), (8.2, y, 5.5), env, M_POLE)
    box(f'dress_upole_{k}_x', (2.2, 0.15, 0.15), (8.2, y, 10.4), env, M_POLE)
for k, (y0, y1) in enumerate(((-18, 8), (8, 34), (34, 58))):
    for j, dx in enumerate((-0.9, 0.9)):
        mid = (y0 + y1) / 2
        cable(f'dress_wire_{k}_{j}', [(8.2 + dx, y0, 10.4), (8.2 + dx, mid, 8.9), (8.2 + dx, y1, 10.4)], 0.025, env, M_POLE)
for k, y in enumerate((-12, 15, 44)):
    cable(f'dress_crosswire_{k}', [(8.2, y + 1, 10.2), (0.0, y + 2, 7.6), (-10.0, y + 3, 9.8)], 0.03, env, M_POLE)

# Props now get real-time toon lighting on the web (lit by the amber practicals)
renames = {
    'M_baked_asphalt': 'M_toon_asphalt', 'M_baked_concrete': 'M_toon_concrete', 'M_baked_concrete_dark': 'M_toon_concrete_dark',
    'M_baked_shutter': 'M_toon_shutter', 'M_baked_signboard': 'M_toon_signboard_old', 'M_baked_awning': 'M_toon_awning',
    'M_baked_debris': 'M_toon_debris', 'M_baked_shaft_dark': 'M_toon_shaft_dark',
}
for old, new in renames.items():
    m = bpy.data.materials.get(old)
    if m is not None and bpy.data.materials.get(new) is None:
        m.name = new

counts = {}
for o in env.objects:
    if o.type == 'MESH':
        for m in o.data.materials:
            counts[m.name] = counts.get(m.name, 0) + 1
print('dressing ok:', len(env.objects), 'env objects; materials:', dict(sorted(counts.items())))
