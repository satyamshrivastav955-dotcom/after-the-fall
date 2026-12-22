"""AFTER THE FALL: THE ENGINEER (art bible: slim young man, messy dark hair, long weathered blue-grey
coat below the knees, heavy boots, utility belt with pouches, canvas bag over one shoulder).

Base: "Worker" by Quaternius (Poly Pizza, CC0), fetched by BLENDER/tools/fetch_assets.py into
BLENDER/assets/third_party/quaternius_worker/. This script restyles it:
  - drops the hard hat and moustache, recolours everything to flat toon materials (M_toon_engineer_*)
  - turns the short sleeves into long coat sleeves and adds a coat skirt, collar, hair, belt,
    pouches and a shoulder bag, all skinned to the Worker's own skeleton
  - keeps only the Walk clip, renamed 'walk' (the web layer plays it by that name)

Output contract (docs/pipeline.md): collection ATF_ENGINEER, root empty ACTOR_engineer at the origin,
the model facing Blender +Y (glTF -Z). If the base model is missing, the blockout proxy is kept.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import importlib  # noqa: E402

import common  # noqa: E402

importlib.reload(common)

SRC = os.path.join(os.path.dirname(HERE), 'assets', 'third_party', 'quaternius_worker', 'quaternius_worker.glb')

COLORS = {
    'coat': (0.34, 0.43, 0.50),      # weathered blue-grey, one step up so the small figure separates from the wrecks
    'coat_dark': (0.20, 0.26, 0.30),  # collar / inner
    'trousers': (0.14, 0.17, 0.19),
    'boots': (0.09, 0.08, 0.07),
    'skin': (0.71, 0.56, 0.46),
    'hair': (0.06, 0.07, 0.08),
    'eye': (0.05, 0.05, 0.06),
    'belt': (0.17, 0.15, 0.13),
    'bag': (0.36, 0.32, 0.25),       # canvas
}


def toon(key, double_sided=False):
    mat = common.material(f'M_toon_engineer_{key}', COLORS[key], roughness=0.9)
    mat.use_backface_culling = not double_sided
    return mat


def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def new_skinned(name, bm, mat_list, weights, arm, col):
    """Turn a world-space bmesh into a mesh skinned to `arm`. weights: per-vertex {bone: w}."""
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in mat_list:
        mesh.materials.append(m)
    mesh.transform(arm.matrix_world.inverted())
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    for i, wmap in enumerate(weights):
        total = sum(wmap.values()) or 1.0
        for bone, w in wmap.items():
            if w <= 0:
                continue
            vg = obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)
            vg.add([i], w / total, 'REPLACE')
    mod = obj.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm
    for poly in mesh.polygons:
        poly.use_smooth = False
    return obj


def ring(bm, cx, cy, z, rx, ry, n, start=0.0):
    return [bm.verts.new((cx + rx * math.cos(start + 2 * math.pi * i / n), cy + ry * math.sin(start + 2 * math.pi * i / n), z)) for i in range(n)]


def bridge(bm, a, b, mat_index=0, skip=()):
    n = len(a)
    for i in range(n):
        if i in skip:
            continue
        j = (i + 1) % n
        f = bm.faces.new((a[i], a[j], b[j], b[i]))
        f.material_index = mat_index


def box_verts(bm, centre, size, rot_z=0.0, mat_index=0):
    cx, cy, cz = centre
    sx, sy, sz = (s / 2 for s in size)
    rot = Matrix.Rotation(rot_z, 3, 'Z')
    corners = [rot @ Vector((x * sx, y * sy, z * sz)) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    vs = [bm.verts.new((cx + c.x, cy + c.y, cz + c.z)) for c in corners]
    for idx in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        bm.faces.new([vs[i] for i in idx]).material_index = mat_index
    return vs


def main():
    if not os.path.exists(SRC):
        print('build_engineer: base model missing, keeping the blockout proxy. Run python -I BLENDER/tools/fetch_assets.py')
        return

    col = common.fresh_collection('ATF_ENGINEER')
    # leftovers of earlier imports (e.g. an inspection import saved into the .blend)
    tmp = bpy.data.collections.get('TMP_inspect')
    if tmp:
        common.fresh_collection_delete(tmp)
    for o in list(bpy.data.objects):
        base = o.name.split('.')[0]
        if base in ('RootNode', 'CharacterArmature', 'Icosphere') or base.startswith('Worker_') or (
                o.type == 'EMPTY' and o.name.endswith('_end') and (o.parent is None or o.parent.type == 'ARMATURE')):
            bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions):
        if a.name.startswith('CharacterArmature|'):
            bpy.data.actions.remove(a)
    for blocks in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.actions):
        for block in list(blocks):
            if block.users == 0:
                blocks.remove(block)

    layer = next(lc for lc in bpy.context.view_layer.layer_collection.children if lc.collection == col)
    bpy.context.view_layer.active_layer_collection = layer
    before = set(bpy.data.objects)
    before_actions = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=SRC)
    imported = [o for o in bpy.data.objects if o not in before]
    new_actions = [a for a in bpy.data.actions if a not in before_actions]

    arm = next(o for o in imported if o.type == 'ARMATURE')
    root = arm.parent
    root.name = 'ACTOR_engineer'
    root.location = (0, 0, 0)
    for o in imported:  # bone-display icosphere and leaf-bone tail empties
        if o.type == 'EMPTY' and o.name.endswith('_end') or (o.type == 'MESH' and o.parent is None):
            bpy.data.objects.remove(o, do_unlink=True)
    for pb in arm.pose.bones:
        pb.custom_shape = None
    arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()

    # ---------------------------------------------------------------- animation: keep Walk only
    walk = next(a for a in new_actions if a.name.split('|')[-1].split('.')[0] == 'Walk')
    if arm.animation_data is None:
        arm.animation_data_create()
    for track in list(arm.animation_data.nla_tracks):  # the importer parks every clip on an NLA track
        arm.animation_data.nla_tracks.remove(track)
    arm.animation_data.action = walk
    if hasattr(arm.animation_data, 'action_slot') and getattr(walk, 'slots', None):
        arm.animation_data.action_slot = walk.slots[0]
    for a in new_actions:
        if a is not walk:
            bpy.data.actions.remove(a)
    common.name_action(arm, 'walk')

    # ---------------------------------------------------------------- restyle the base meshes
    M = {k: toon(k, double_sided=(k == 'coat')) for k in COLORS}
    remap = {
        'Worker_Vest': 'coat', 'Worker_Yellow': 'coat', 'LightBrown': 'coat',
        'Brown': 'trousers', 'Brown2': 'trousers', 'Black': 'boots', 'Grey': 'boots',
        'Skin': 'skin', 'Eyebrows': 'hair', 'Eye': 'eye',
    }
    wrist_x = arm.matrix_world @ arm.data.bones['Wrist.L'].head_local
    wrist_x = abs(wrist_x.x) - 0.012
    meshes = [o for o in col.objects if o.type == 'MESH']
    for obj in meshes:
        mw = obj.matrix_world
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        names = [s.material.name if s.material else '' for s in obj.material_slots]
        drop = [f for f in bm.faces if names[f.material_index].split('.')[0] == 'Moustache'
                or (obj.name == 'Worker_Head' and names[f.material_index].split('.')[0] == 'Worker_Yellow')]
        bmesh.ops.delete(bm, geom=drop, context='FACES')
        # long sleeves: bare forearm skin on the body mesh becomes coat, hands stay skin
        new_slots = sorted({remap.get(n.split('.')[0], 'coat') for n in names} | ({'coat'} if obj.name == 'Worker_Body' else set()))
        index_of = {k: i for i, k in enumerate(new_slots)}
        for f in bm.faces:
            key = remap.get(names[f.material_index].split('.')[0], 'coat')
            if obj.name == 'Worker_Body' and key == 'skin':
                cx = abs((mw @ f.calc_center_median()).x)
                if cx < wrist_x:
                    key = 'coat'
            f.material_index = index_of[key]
        bm.to_mesh(obj.data)
        bm.free()
        indices = [0] * len(obj.data.polygons)
        obj.data.polygons.foreach_get('material_index', indices)
        obj.data.materials.clear()  # this resets every face's material index...
        for k in new_slots:
            obj.data.materials.append(M[k])
        obj.data.polygons.foreach_set('material_index', indices)  # ...so restore them
        obj.data.update()
        obj.name = {'Worker_Body': 'engineer_body', 'Worker_Head': 'engineer_head', 'Worker_Legs': 'engineer_legs', 'Worker_Feet': 'engineer_boots'}.get(obj.name, obj.name)
    keep = set(M.values())
    for m in list(bpy.data.materials):
        if m.users == 0 and m not in keep:
            bpy.data.materials.remove(m)

    # world-space rest landmarks
    def bone_head(name):
        return arm.matrix_world @ arm.data.bones[name].head_local

    cy = -0.055  # torso centre line (front is -Y)

    # ---------------------------------------------------------------- coat skirt (waist -> below the knee)
    bm = bmesh.new()
    rows = [(1.03, 0.160, 0.130), (0.90, 0.185, 0.150), (0.76, 0.215, 0.175), (0.62, 0.240, 0.195), (0.48, 0.262, 0.212), (0.37, 0.278, 0.224)]
    n = 20
    start = -math.pi / 2 - math.pi / n  # a seam straddles the front centre line
    rings = [ring(bm, 0.0, cy, z, rx, ry, n, start) for z, rx, ry in rows]
    for r in range(len(rings) - 1):
        skip = (n - 1, 0) if r >= 2 else ((n - 1,) if r >= 1 else ())  # open front below the waist
        bridge(bm, rings[r], rings[r + 1], 0, skip=skip)
    weights = []
    z_top, z_bot = rows[0][0], rows[-1][0]
    for v in bm.verts:
        t = (z_top - v.co.z) / (z_top - z_bot)
        side = v.co.x / 0.2
        wl = smoothstep(-0.45, 0.45, side)
        back = smoothstep(-0.02, 0.08, v.co.y - cy)  # back panel follows the hips more
        leg = (t ** 1.1) * 0.85 * (1.0 - 0.35 * back)
        low = smoothstep(0.75, 1.0, t) * 0.25
        w = {'Hips': (1 - leg) * (0.6 if t < 0.05 else 1.0), 'Abdomen': 0.4 if t < 0.05 else 0.0,
             'UpperLeg.L': leg * wl * (1 - low), 'UpperLeg.R': leg * (1 - wl) * (1 - low),
             'LowerLeg.L': leg * wl * low, 'LowerLeg.R': leg * (1 - wl) * low}
        weights.append(w)
    new_skinned('engineer_coat', bm, [M['coat']], weights, arm, col)

    # ---------------------------------------------------------------- collar
    bm = bmesh.new()
    neck = bone_head('Neck')
    c1 = ring(bm, 0, neck.y - 0.005, neck.z - 0.06, 0.120, 0.105, 14, -math.pi / 2)
    c2 = ring(bm, 0, neck.y - 0.005, neck.z + 0.035, 0.112, 0.098, 14, -math.pi / 2)
    bridge(bm, c1, c2, 0, skip=(13,))
    weights = [{'Chest': 0.55, 'Neck': 0.45} for _ in bm.verts]
    new_skinned('engineer_collar', bm, [M['coat_dark']], weights, arm, col)

    # ---------------------------------------------------------------- belt, pouches, tool
    bm = bmesh.new()
    zb = 0.985
    b1 = ring(bm, 0, cy, zb - 0.025, 0.176, 0.147, 20)
    b2 = ring(bm, 0, cy, zb + 0.025, 0.172, 0.143, 20)
    bridge(bm, b1, b2, 0)
    for ang in (-math.radians(40), -math.radians(140), math.radians(25)):
        x, y = 0.19 * math.cos(ang), cy + 0.16 * math.sin(ang)
        box_verts(bm, (x, y, zb - 0.045), (0.075, 0.045, 0.085), rot_z=ang + math.pi / 2, mat_index=1)
    ang = math.radians(160)
    box_verts(bm, (0.19 * math.cos(ang), cy + 0.16 * math.sin(ang), zb - 0.06), (0.03, 0.03, 0.13), mat_index=0)
    weights = [{'Hips': 0.6, 'Abdomen': 0.4} for _ in bm.verts]
    new_skinned('engineer_belt', bm, [M['belt'], M['bag']], weights, arm, col)

    # ---------------------------------------------------------------- canvas bag on the right hip, strap over the left shoulder
    bm = bmesh.new()
    box_verts(bm, (-0.235, cy + 0.02, 0.88), (0.085, 0.30, 0.23), mat_index=0)
    box_verts(bm, (-0.282, cy + 0.02, 0.93), (0.012, 0.27, 0.11), mat_index=0)  # flap
    strap_front = [(0.125, -0.085, 1.475), (0.07, -0.19, 1.37), (-0.08, -0.188, 1.15), (-0.215, -0.14, 0.99)]
    strap_back = [(0.125, 0.005, 1.475), (0.06, 0.07, 1.37), (-0.09, 0.075, 1.15), (-0.215, 0.03, 0.99)]
    for chain in (strap_front, strap_back):
        pts = [Vector(p) for p in [(0.14, -0.04, 1.49)] + chain]
        for p0, p1 in zip(pts, pts[1:]):
            d = (p1 - p0).normalized()
            side = d.cross(Vector((0, 1 if chain is strap_back else -1, 0))).normalized() * 0.019
            a, b = bm.verts.new(p0 - side), bm.verts.new(p0 + side)
            c, e = bm.verts.new(p1 + side), bm.verts.new(p1 - side)
            bm.faces.new((a, b, c, e)).material_index = 1
    weights = []
    chest = bone_head('Chest').z
    for v in bm.verts:
        if v.co.z < 1.0:
            weights.append({'Hips': 1.0})
        else:
            t = smoothstep(1.0, chest + 0.05, v.co.z)
            weights.append({'Abdomen': 1 - t, 'Chest': t})
    obj = new_skinned('engineer_bag', bm, [M['bag'], M['belt']], weights, arm, col)
    obj.data.materials[1].use_backface_culling = False

    # ---------------------------------------------------------------- messy dark hair (cap + spikes)
    bm = bmesh.new()
    hc = Vector((0.0, -0.060, 1.640))
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1.0)
    for v in bm.verts:  # cap clearly above the scalp (skull top is ~1.764)
        v.co = Vector((v.co.x * 0.128, v.co.y * 0.140 + hc.y, v.co.z * 0.165 + hc.z))
    kill = [v for v in bm.verts if (v.co.z < hc.z + 0.03 and v.co.y < hc.y - 0.03) or (v.co.z < hc.z - 0.10)]
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
    rng = common.seeded(7)
    spikes = [  # (direction from head centre, length, radius, droop): fringe, sides over the ears, nape, crown tufts
        ((0.0, -0.7, 0.75), 0.065, 0.045, 0.55), ((0.4, -0.6, 0.7), 0.06, 0.04, 0.55), ((-0.4, -0.6, 0.72), 0.062, 0.04, 0.55),
        ((0.75, -0.25, 0.3), 0.07, 0.035, 1.0), ((-0.75, -0.25, 0.3), 0.07, 0.035, 1.0),
        ((0.65, 0.4, 0.15), 0.11, 0.055, 0.9), ((-0.65, 0.4, 0.15), 0.11, 0.055, 0.9),
        ((0.0, 0.9, 0.0), 0.12, 0.06, 0.8), ((0.3, 0.8, -0.2), 0.10, 0.05, 0.9), ((-0.3, 0.8, -0.2), 0.10, 0.05, 0.9),
        ((0.15, 0.35, 0.95), 0.08, 0.055, 0.25), ((-0.2, 0.1, 1.0), 0.075, 0.05, 0.2), ((0.25, -0.3, 0.9), 0.07, 0.05, 0.35),
    ]
    for d, length, r, droop in spikes:
        d = Vector(d).normalized()
        base = hc + Vector((d.x * 0.112, d.y * 0.125, d.z * 0.148))
        tip_dir = (d * (1.0 - 0.5 * droop) + Vector((0, 0.25, -1.0)) * droop).normalized()
        tip = base + tip_dir * length * (0.85 + 0.3 * rng.random())
        res = bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=r, radius2=0.0, depth=1.0)
        rot = tip_dir.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        mat = Matrix.Translation((base + tip) / 2) @ rot @ Matrix.Diagonal((1, 1, (tip - base).length, 1))
        bmesh.ops.transform(bm, matrix=mat, verts=res['verts'])
    weights = [{'Head': 1.0} for _ in bm.verts]
    new_skinned('engineer_hair', bm, [M['hair']], weights, arm, col)

    # ---------------------------------------------------------------- face the street (+Y) and pose
    # compose with the importer's own orientation (stored as a quaternion), don't replace it
    arm.matrix_basis = Matrix.Rotation(math.pi, 4, 'Z') @ arm.matrix_basis
    arm.data.pose_position = 'POSE'
    tris = 0
    dg = bpy.context.evaluated_depsgraph_get()
    for o in col.objects:
        if o.type == 'MESH':
            tris += sum(len(p.vertices) - 2 for p in o.evaluated_get(dg).data.polygons)
    print('engineer ok:', len([o for o in col.objects if o.type == 'MESH']), 'meshes,', tris, 'tris, clip', arm.animation_data.action.name)


main()
