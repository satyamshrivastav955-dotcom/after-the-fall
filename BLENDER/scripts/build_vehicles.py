"""AFTER THE FALL: abandoned vehicles for the Dead City street (runs after build_dressing.py).

Sources (approved 2026-12-20, fetched by BLENDER/tools/fetch_assets.py, all CC0):
  Covered Car (Poly Haven), Taxi / Truck / Car (Quaternius via Poly Pizza).
Each model is merged into one mesh, recoloured as a toon wreck (dead lamps, blacked-out glass,
dusty paint with a low-contrast rust/grime texture repainted from Poly Haven 'Rusty Metal 02'),
then placed as linked duplicates in ATF_ENV. The blockout car proxies are removed; the bus
proxy stays (no bus asset was approved). Missing sources are skipped, keeping their proxies.
Each placed vehicle also gets a TRK_vehicle_<nn> tracking marker (bounding box + label), because the
export-time static merge (common.merge_static) joins the vehicles per material and drops their names.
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

TP = common.THIRD_PARTY
SOURCES = {
    'covered_car': os.path.join(TP, 'polyhaven_covered_car', 'covered_car_1k.gltf'),
    'taxi': os.path.join(TP, 'quaternius_taxi', 'quaternius_taxi.glb'),
    'truck': os.path.join(TP, 'quaternius_truck', 'quaternius_truck.glb'),
    'car': os.path.join(TP, 'quaternius_car', 'quaternius_car.glb'),
}
# (key, paint, location, heading deg, roll deg) — kerb-side wrecks, clear of the Engineer's path (x -7 → -1.6)
PLACEMENTS = [
    ('covered_car', 'tarp', (-5.6, 9.5), 2, 0),
    ('taxi', 'taxi', (-4.8, 27.0), 17, 2.5),
    ('truck', 'truck', (4.9, 37.5), -6, 0),
    ('car', 'paint_a', (2.7, 50.0), 172, 0),
    ('car', 'paint_b', (-5.4, 63.0), 4, 0),
    ('car', 'paint_a', (4.7, 79.0), -14, 3.5),
]
PAINT = {  # sRGB body colours: dusty, desaturated, inside the palette
    'taxi': (0.55, 0.48, 0.31),     # faded taxi ochre
    'paint_a': (0.34, 0.40, 0.42),  # dust blue-grey
    'paint_b': (0.36, 0.27, 0.25),  # faded maroon
    'tarp': (0.20, 0.26, 0.28),     # dark tarp
}
FLAT = {
    'glass': (0.05, 0.08, 0.09), 'tyre': (0.06, 0.06, 0.07), 'trim': (0.22, 0.26, 0.27),
    'lamp_dead': (0.32, 0.35, 0.34), 'tail_dead': (0.24, 0.13, 0.12),
}
ROLE = {  # source material name -> role
    'Windows': 'glass', 'Black': 'tyre', 'Grey': 'trim', 'Headlights': 'lamp_dead',
    'TailLights': 'tail_dead', 'BrakeLight': 'tail_dead',
}

env = bpy.data.collections['ATF_ENV']


def paint_material(paint):
    rust = common.third_party_map('polyhaven_rusty_metal_02', 'diff')
    tarp_src = common.third_party_map('polyhaven_covered_car', 'diff')
    src = tarp_src if paint == 'tarp' else rust
    keep = 0.0 if paint == 'tarp' else 0.22
    img = common.painted_texture(f'tex_vehicle_{paint}', src, 256, PAINT[paint], contrast=0.22, keep_color=keep)
    if img is None:
        return common.material(f'M_toon_vehicle_{paint}', PAINT[paint], roughness=0.8)
    return common.image_material(f'M_toon_vehicle_{paint}', img)


def import_merged(key):
    """Import one source file, merge its meshes into a single grounded, centred mesh; return (mesh, source material names)."""
    path = SOURCES[key]
    tmp = bpy.data.collections.new(f'TMP_{key}')
    bpy.context.scene.collection.children.link(tmp)
    layer = next(lc for lc in bpy.context.view_layer.layer_collection.children if lc.collection == tmp)
    bpy.context.view_layer.active_layer_collection = layer
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    bm = bmesh.new()
    mats = []
    for o in objs:
        if o.type != 'MESH':
            continue
        part = bmesh.new()
        part.from_mesh(o.data)
        part.transform(o.matrix_world)
        offset = len(mats)
        local = [s.material for s in o.material_slots]
        mats += local
        for f in part.faces:
            f.material_index += offset
        tmp_mesh = bpy.data.meshes.new('tmp_merge')
        part.to_mesh(tmp_mesh)
        part.free()
        bm.from_mesh(tmp_mesh)
        bpy.data.meshes.remove(tmp_mesh)
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    zmin = min(v.co.z for v in bm.verts)
    centre = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, zmin))
    bmesh.ops.translate(bm, vec=-centre, verts=bm.verts)
    mesh = bpy.data.meshes.new(f'veh_{key}')
    bm.to_mesh(mesh)
    bm.free()
    tris = sum(len(p.vertices) - 2 for p in mesh.polygons)
    if tris > 6000:  # photo-scanned models (the covered car): collapse to a prop-sized budget
        tmp_obj = bpy.data.objects.new('tmp_decimate', mesh)
        bpy.context.scene.collection.objects.link(tmp_obj)
        mod = tmp_obj.modifiers.new('Decimate', 'DECIMATE')
        mod.ratio = 3500 / tris
        dg = bpy.context.evaluated_depsgraph_get()
        reduced = bpy.data.meshes.new_from_object(tmp_obj.evaluated_get(dg))
        bpy.data.objects.remove(tmp_obj, do_unlink=True)
        bpy.data.meshes.remove(mesh)
        mesh = reduced
        mesh.name = f'veh_{key}'
    if len(mesh.materials) == 0:
        for m in mats:
            mesh.materials.append(m)
    for p in mesh.polygons:
        p.use_smooth = False
    names = [m.name.split('.')[0] if m else '' for m in mats]
    images = [n.image for m in mats if m and m.node_tree for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
    common.fresh_collection_delete(tmp)
    return mesh, names, images


def restyle(mesh, names, paint, atlas_image=None):
    """Swap every slot for a toon wreck material by role; merge duplicate slots."""
    flat = {r: common.material(f'M_toon_vehicle_{r}', c, roughness=0.85) for r, c in FLAT.items()}
    body = paint_material(paint) if paint != 'truck' else None
    if paint == 'truck':
        if atlas_image is not None:
            px = common._np.empty(atlas_image.size[0] * atlas_image.size[1] * 4, common._np.float32)
            atlas_image.pixels.foreach_get(px)
            rgb = px.reshape(atlas_image.size[1], atlas_image.size[0], 4)[..., :3]
            grey = rgb.mean(axis=2, keepdims=True)
            dusty = (rgb * 0.45 + grey * 0.55) * 0.50 + common._np.array((0.02, 0.035, 0.04), common._np.float32)
            body = common.image_material('M_toon_vehicle_truck', common.save_texture('tex_vehicle_truck_atlas', dusty))
        else:
            body = common.material('M_toon_vehicle_truck', (0.42, 0.44, 0.42))
    roles = [ROLE.get(n, 'body') for n in names]
    order = sorted(set(roles), key=lambda r: (r != 'body', r))
    index = {r: i for i, r in enumerate(order)}
    indices = [0] * len(mesh.polygons)
    mesh.polygons.foreach_get('material_index', indices)
    indices = [index[roles[i]] for i in indices]
    mesh.materials.clear()
    for r in order:
        mesh.materials.append(body if r == 'body' else flat[r])
    mesh.polygons.foreach_set('material_index', indices)
    mesh.update()


LABELS = {'covered_car': 'covered car', 'taxi': 'taxi', 'truck': 'truck', 'car': 'car'}


def tracking_markers():
    """TRK_vehicle_<nn>: one empty per placed vehicle at the centre of its world-space bounding box, with half
    extents hx/hy/hz (Blender axes, metres) and a plain label, for Lane B's machine-view detection boxes.
    Written before common.merge_static joins the vehicles per material and their VEH_ names disappear."""
    bpy.context.view_layer.update()
    vehicles = sorted((o for o in env.objects if o.name.startswith('VEH_')), key=lambda o: int(o.name.rsplit('_', 1)[1]))
    for o in vehicles:
        corners = [o.matrix_world @ Vector(c) for c in o.bound_box]
        lo = Vector([min(c[i] for c in corners) for i in range(3)])
        hi = Vector([max(c[i] for c in corners) for i in range(3)])
        key, nn = o.name[len('VEH_'):].rsplit('_', 1)
        common.empty(f'TRK_vehicle_{nn}', (lo + hi) / 2, env, display='CUBE', scale=(1, 1, 1), size=1.0,
                     hx=round((hi.x - lo.x) / 2, 3), hy=round((hi.y - lo.y) / 2, 3), hz=round((hi.z - lo.z) / 2, 3),
                     label=LABELS.get(key, key.replace('_', ' ')))


def main():
    available = {k for k, p in SOURCES.items() if os.path.exists(p)}
    if not available:
        print('build_vehicles: no vehicle sources found, keeping proxies. Run python -I BLENDER/tools/fetch_assets.py')
        return
    # remove previous build and the blockout car proxies (bus stays)
    for o in list(env.objects):
        if o.name.startswith(('VEH_', 'TRK_vehicle_')) or (o.name.startswith('vehicle_0') and o.name[:10] in {f'vehicle_0{i}' for i in range(4)}):
            bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        if m.name.startswith('veh_') and m.users == 0:
            bpy.data.meshes.remove(m)

    meshes = {}
    for key in sorted(available):
        mesh, names, images = import_merged(key)
        meshes[key] = (mesh, names, images)
    variants = {}
    tris = 0
    for i, (key, paint, (x, y), heading, roll) in enumerate(PLACEMENTS):
        if key not in meshes:
            continue
        if (key, paint) not in variants:
            base, names, images = meshes[key]
            mesh = base.copy()  # always from the untouched import, so slot names still line up
            mesh.name = f'veh_{key}_{paint}'
            restyle(mesh, names, paint if key != 'truck' else 'truck', images[0] if images else None)
            variants[(key, paint)] = mesh
        mesh = variants[(key, paint)]
        obj = bpy.data.objects.new(f'VEH_{key}_{i:02d}', mesh)
        env.objects.link(obj)
        obj.location = (x, y, 0.0)
        obj.rotation_euler = (math.radians(roll), 0, math.radians(heading))
        if roll:  # a flat tyre: sink the low side a little
            obj.location.z = -0.04
        tris += sum(len(p.vertices) - 2 for p in mesh.polygons)
    tracking_markers()
    for base, _, _ in meshes.values():
        bpy.data.meshes.remove(base)
    for m in list(bpy.data.materials):  # imported PBR materials are no longer used
        if m.users == 0 and not m.name.startswith('M_'):
            bpy.data.materials.remove(m)
    for img in list(bpy.data.images):
        if img.users == 0:
            bpy.data.images.remove(img)
    print('vehicles ok:', len([o for o in env.objects if o.name.startswith('VEH_')]), 'placed,', tris, 'tris,', sorted(available))


main()
