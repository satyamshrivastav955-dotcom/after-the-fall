"""AFTER THE FALL: shared Blender helpers (Blender 5.3).

Source of truth for the Dead City scene. Every build script is idempotent: it clears and
recreates its own collections. The naming contract lives in docs/pipeline.md.

Coordinates: Blender is Z-up. +Y runs down the street; the glTF exporter maps +Y to glTF -Z.
"""
from __future__ import annotations

import math
import random

import bmesh
import bpy
from mathutils import Euler, Vector

# Palette (art bible), linear-ish sRGB tuples
PALETTE = {
    'void': (0.063, 0.106, 0.133),
    'teal': (0.090, 0.267, 0.318),
    'steel': (0.271, 0.424, 0.471),
    'amber': (0.757, 0.553, 0.310),
    'dust': (0.847, 0.816, 0.741),
}


def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def lin(rgb):
    return tuple(srgb_to_linear(c) for c in rgb)


# ---------------------------------------------------------------- collections

def fresh_collection(name: str, parent: bpy.types.Collection | None = None) -> bpy.types.Collection:
    """Delete a collection (and its objects, recursively) and create it again empty."""
    old = bpy.data.collections.get(name)
    if old:
        for child in list(old.children):
            fresh_collection_delete(child)
        for obj in list(old.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.collections.remove(old)
    col = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(col)
    return col


def fresh_collection_delete(col: bpy.types.Collection) -> None:
    for child in list(col.children):
        fresh_collection_delete(child)
    for obj in list(col.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.collections.remove(col)


def purge_orphans() -> None:
    for datablocks in (bpy.data.meshes, bpy.data.materials, bpy.data.actions):
        for block in list(datablocks):
            if block.users == 0:
                datablocks.remove(block)


# ------------------------------------------------------------------ materials

def _socket(node, identifier: str):
    for socket in node.inputs:
        if socket.identifier == identifier or socket.name == identifier:
            return socket
    return None


def material(name: str, color, *, roughness: float = 0.8, metallic: float = 0.0,
             emission=None, emission_strength: float = 0.0, alpha: float = 1.0) -> bpy.types.Material:
    """Get or create a Principled material. `color` is sRGB 0..1."""
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try:
        mat.use_nodes = True  # deprecated no-op in newer versions
    except Exception:
        pass
    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        bsdf = mat.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
        out = next(n for n in mat.node_tree.nodes if n.type == 'OUTPUT_MATERIAL')
        mat.node_tree.links.new(bsdf.outputs[0], out.inputs[0])
    linear = (*lin(color), 1.0)
    _socket(bsdf, 'Base Color').default_value = linear
    _socket(bsdf, 'Roughness').default_value = roughness
    _socket(bsdf, 'Metallic').default_value = metallic
    if emission is not None:
        _socket(bsdf, 'Emission Color').default_value = (*lin(emission), 1.0)
        _socket(bsdf, 'Emission Strength').default_value = emission_strength
    if alpha < 1.0:
        _socket(bsdf, 'Alpha').default_value = alpha
        try:
            mat.surface_render_method = 'BLENDED'
        except Exception:
            pass
    mat.diffuse_color = linear
    return mat


# --------------------------------------------------------------------- meshes

_UNIT_MESHES: dict[str, bpy.types.Mesh] = {}


def _unit_cube(mat: bpy.types.Material) -> bpy.types.Mesh:
    """One shared unit-cube mesh per material, so boxes instance in glTF."""
    key = f'unitcube__{mat.name}'
    mesh = bpy.data.meshes.get(key)
    if mesh is None:
        mesh = bpy.data.meshes.new(key)
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(mat)
    return mesh


def link(obj: bpy.types.Object, col: bpy.types.Collection, parent: bpy.types.Object | None = None):
    col.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def box(name: str, size, loc, col, mat, *, rot=(0, 0, 0), parent=None) -> bpy.types.Object:
    """Axis box centred at loc (world, or parent-local if parent is given). size = full extents."""
    obj = bpy.data.objects.new(name, _unit_cube(mat))
    obj.scale = size
    obj.location = loc
    obj.rotation_euler = Euler([math.radians(a) for a in rot])
    return link(obj, col, parent)


def mesh_from_bmesh(name: str, bm: bmesh.types.BMesh, mat, col, *, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = Euler([math.radians(a) for a in rot])
    return link(obj, col, parent)


def cone(name, r1, r2, depth, loc, col, mat, *, segments=16, rot=(0, 0, 0), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r1, radius2=r2, depth=depth)
    return mesh_from_bmesh(name, bm, mat, col, loc=loc, rot=rot, parent=parent)


def sphere(name, r, loc, col, mat, *, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=r)
    return mesh_from_bmesh(name, bm, mat, col, loc=loc, parent=parent)


def plane(name, size_x, size_y, loc, col, mat, *, rot=(0, 0, 0), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    bmesh.ops.scale(bm, vec=Vector((size_x, size_y, 1)), verts=bm.verts)
    return mesh_from_bmesh(name, bm, mat, col, loc=loc, rot=rot, parent=parent)


def solid_box(name, size, loc, col, mat, *, rot=(0, 0, 0), parent=None, bevel_width=0.0, bevel_segments=2):
    """Box with its own mesh at real dimensions (so bevels stay round). size = full extents."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    obj = mesh_from_bmesh(name, bm, mat, col, loc=loc, rot=rot, parent=parent)
    for poly in obj.data.polygons:
        poly.use_smooth = False
    if bevel_width > 0:
        bevel(obj, bevel_width, bevel_segments)
    return obj


def stadium_x(name, width_x, length_y, height_z, loc, col, mat, *, segments=8, parent=None):
    """Track-like solid: a stadium (rounded-end) profile in the YZ plane, extruded along X."""
    r = height_z / 2
    half = max(length_y / 2 - r, 0.0)
    profile = []
    for i in range(segments + 1):  # front cap (-Y)
        a = math.pi / 2 + math.pi * i / segments
        profile.append((-half + r * math.cos(a), r * math.sin(a)))
    for i in range(segments + 1):  # back cap (+Y)
        a = -math.pi / 2 + math.pi * i / segments
        profile.append((half + r * math.cos(a), r * math.sin(a)))
    bm = bmesh.new()
    left = [bm.verts.new((-width_x / 2, y, z)) for y, z in profile]
    right = [bm.verts.new((width_x / 2, y, z)) for y, z in profile]
    bm.faces.new(list(reversed(left)))
    bm.faces.new(right)
    n = len(profile)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((left[i], left[j], right[j], right[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = mesh_from_bmesh(name, bm, mat, col, loc=loc, parent=parent)
    for poly in obj.data.polygons:
        poly.use_smooth = len(poly.vertices) == 4 and abs(poly.normal.x) < 0.5
    return obj


def cylinder(name, r, depth, loc, col, mat, *, segments=16, rot=(0, 0, 0), parent=None):
    obj = cone(name, r, r, depth, loc, col, mat, segments=segments, rot=rot, parent=parent)
    return obj


def bevel(obj, width: float, segments: int = 2, angle_deg: float = 40.0):
    mod = obj.modifiers.new('bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(angle_deg)
    try:
        mod.harden_normals = True
    except Exception:
        pass
    return mod


def wedge(name, size, loc, col, mat, *, rot=(0, 0, 0), parent=None, taper=0.5):
    """Box whose top face is shrunk along Y by `taper` (0..1): sloped armour plates."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        if v.co.z > 0:
            v.co.y *= taper
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    obj = mesh_from_bmesh(name, bm, mat, col, loc=loc, rot=rot, parent=parent)
    for poly in obj.data.polygons:
        poly.use_smooth = False
    return obj


def cable(name, points, radius, col, mat, *, parent=None):
    """Sagging cable through world points, as a mesh (curve converted on export)."""
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = radius
    curve.bevel_resolution = 1
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points) - 1)
    for bp, p in zip(spline.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    curve.materials.append(mat)
    obj = bpy.data.objects.new(name, curve)
    return link(obj, col, parent)


# -------------------------------------------------------------------- markers

def empty(name: str, loc, col, *, scale=(1, 1, 1), display='PLAIN_AXES', size=0.5, parent=None, **extras):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = display
    obj.empty_display_size = size
    obj.location = loc
    obj.scale = scale
    for key, value in extras.items():
        obj[key] = value
    return link(obj, col, parent)


def name_action(obj: bpy.types.Object, name: str) -> None:
    """Name obj's action exactly `name` (exported as the glTF clip name), dropping stale copies from earlier builds."""
    action = obj.animation_data.action
    old = bpy.data.actions.get(name)
    if old is not None and old is not action:
        bpy.data.actions.remove(old)
    action.name = name
    action.use_fake_user = False


def look_at_rotation(eye, target) -> Euler:
    direction = Vector(target) - Vector(eye)
    return direction.to_track_quat('-Z', 'Y').to_euler()


def seeded(seed: int) -> random.Random:
    return random.Random(seed)


# ------------------------------------------------- third-party textures, repainted into the palette
import glob as _glob  # noqa: E402
import os as _os  # noqa: E402

import numpy as _np  # noqa: E402

BLENDER_ROOT = _os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..'))
THIRD_PARTY = _os.path.join(BLENDER_ROOT, 'assets', 'third_party')
TEX_DIR = _os.path.join(BLENDER_ROOT, 'textures')


def third_party_map(folder: str, kind: str = 'diff') -> str | None:
    """Path of a downloaded Poly Haven map, e.g. third_party_map('polyhaven_asphalt_02', 'diff')."""
    hits = sorted(_glob.glob(_os.path.join(THIRD_PARTY, folder, '**', f'*_{kind}_*.jpg'), recursive=True))
    return hits[0] if hits else None


def load_rgb(path: str) -> _np.ndarray:
    """(h, w, 3) float32 in 0..1, row 0 = bottom (Blender order)."""
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    px = _np.empty(w * h * 4, _np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)[..., :3]


def resample(arr: _np.ndarray, h: int, w: int) -> _np.ndarray:
    """Bilinear resize of an (H, W, C) array."""
    H, W = arr.shape[:2]
    ys, xs = _np.linspace(0, H - 1, h), _np.linspace(0, W - 1, w)
    y0, x0 = _np.floor(ys).astype(int), _np.floor(xs).astype(int)
    y1, x1 = _np.minimum(y0 + 1, H - 1), _np.minimum(x0 + 1, W - 1)
    ty, tx = (ys - y0)[:, None, None], (xs - x0)[None, :, None]
    a = arr[y0][:, x0] * (1 - tx) + arr[y0][:, x1] * tx
    b = arr[y1][:, x0] * (1 - tx) + arr[y1][:, x1] * tx
    return a * (1 - ty) + b * ty


def detail(rgb: _np.ndarray) -> _np.ndarray:
    """Zero-mean, unit-deviation luminance detail of a photo map (keeps cracks, stains, seams)."""
    lum = rgb @ _np.array([0.2126, 0.7152, 0.0722], _np.float32)
    return ((lum - lum.mean()) / (lum.std() + 1e-6))[..., None]


def save_texture(name: str, rgb: _np.ndarray) -> bpy.types.Image:
    h, w = rgb.shape[:2]
    rgba = _np.concatenate([_np.clip(rgb, 0, 1), _np.ones((h, w, 1), _np.float32)], axis=2)
    image = bpy.data.images.get(name) or bpy.data.images.new(name, w, h, alpha=False)
    if tuple(image.size) != (w, h):
        image.scale(w, h)
    image.colorspace_settings.name = 'sRGB'
    image.pixels.foreach_set(rgba.ravel())
    _os.makedirs(TEX_DIR, exist_ok=True)
    image.filepath_raw = _os.path.join(TEX_DIR, f'{name}.png')
    image.file_format = 'PNG'
    image.save()
    return image


def painted_texture(name: str, src: str | None, size: int, tint, *, contrast: float = 0.25,
                    keep_color: float = 0.0, levels: int = 0) -> bpy.types.Image | None:
    """Repaint a photo map for the cel-anime look: flat palette `tint` (sRGB) modulated by the
    photo's low-contrast luminance detail, optionally keeping some of its own hue (rust) and
    posterising to `levels` tones. Returns None when the source map is missing."""
    if not src or not _os.path.exists(src):
        print('painted_texture: missing source for', name)
        return None
    photo = resample(load_rgb(src), size, size)
    d = _np.clip(detail(photo), -2.5, 2.5)
    base = _np.array(tint, _np.float32)
    out = base * (1.0 + contrast * d)
    if keep_color > 0:
        hue = photo / (photo.mean(axis=(0, 1), keepdims=True) + 1e-6) * base
        out = out * (1 - keep_color) + hue * keep_color
    if levels > 1:
        out = _np.round(out * levels) / levels
    return save_texture(name, out.astype(_np.float32))


def image_material(name: str, image: bpy.types.Image, *, roughness: float = 0.85) -> bpy.types.Material:
    """Principled material with `image` straight into Base Color (exports as baseColorTexture)."""
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        nt.links.new(bsdf.outputs[0], out.inputs[0])
    for n in [n for n in nt.nodes if n.type == 'TEX_IMAGE']:
        nt.nodes.remove(n)
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = image
    base = _socket(bsdf, 'Base Color')
    base.default_value = (1, 1, 1, 1)
    nt.links.new(tex.outputs['Color'], base)
    _socket(bsdf, 'Roughness').default_value = roughness
    _socket(bsdf, 'Metallic').default_value = 0.0
    mat.diffuse_color = (*[float(v) for v in _np.asarray(image.pixels[:4])[:3]], 1.0) if len(image.pixels) else (0.5, 0.5, 0.5, 1)
    return mat


def box_uv(obj: bpy.types.Object, tile_u: float, tile_v: float | None = None, *, local_unit: bool = False) -> None:
    """World-scaled box-projection UVs on obj's own mesh (1 UV unit = tile metres).
    local_unit=True maps every face to 0..1 instead (for shared unit-cube meshes)."""
    tile_v = tile_v or tile_u
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.verify()
    mw = obj.matrix_world
    nrm = mw.to_3x3().inverted().transposed()
    for f in bm.faces:
        n = f.normal if local_unit else (nrm @ f.normal).normalized()
        ax = max(range(3), key=lambda i: abs(n[i]))
        for loop in f.loops:
            p = loop.vert.co if local_unit else mw @ loop.vert.co
            if local_unit:
                p = p + Vector((0.5, 0.5, 0.5))
                su, sv = 1.0, 1.0
            else:
                su, sv = tile_u, tile_v
            if ax == 0:
                loop[uv].uv = (p.y / su, p.z / sv)
            elif ax == 1:
                loop[uv].uv = (p.x / su, p.z / sv)
            else:
                loop[uv].uv = (p.x / su, p.y / su)
    bm.to_mesh(me)
    bm.free()


# ------------------------------------------------- export-time static merge (draw-call budget)
MERGE_PROTECT = ('GROUND_street', 'CAM_', 'TGT_', 'PATH_', 'LGT_', 'FX_', 'HOT_', 'ACTOR_', 'TRK_')


def _sanitize(name: str) -> str:
    return ''.join(c if c.isalnum() or c == '_' else '_' for c in name)


def _realize(obj: bpy.types.Object, depsgraph) -> bpy.types.Object:
    """Bake modifiers (and curve bevels) into a single-user mesh, so a join keeps exactly what the exporter
    would have written with export_apply. Returns the (possibly new) mesh object."""
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), preserve_all_data_layers=True, depsgraph=depsgraph)
    if obj.type == 'MESH':
        old = obj.data
        obj.modifiers.clear()
        obj.data = mesh
        if old.users == 0:
            bpy.data.meshes.remove(old)
        return obj
    name, parent = obj.name, obj.parent
    basis, inverse = obj.matrix_basis.copy(), obj.matrix_parent_inverse.copy()
    if not mesh.materials:
        for slot in obj.material_slots:
            mesh.materials.append(slot.material)
    cols = list(obj.users_collection)
    bpy.data.objects.remove(obj, do_unlink=True)
    new = bpy.data.objects.new(name, mesh)
    for c in cols:
        c.objects.link(new)
    new.parent = parent
    new.matrix_parent_inverse = inverse
    new.matrix_basis = basis
    return new


def _split_by_material(obj: bpy.types.Object) -> list[bpy.types.Object]:
    """One single-material object per used slot (the glTF exporter would split it into primitives anyway)."""
    me = obj.data
    used = sorted({p.material_index for p in me.polygons})
    if len(me.materials) <= 1 or len(used) <= 1:
        if len(me.materials) > 1 and used:  # keep only the slot in use
            mat = me.materials[used[0]]
            me.materials.clear()
            me.materials.append(mat)
            me.polygons.foreach_set('material_index', [0] * len(me.polygons))
        return [obj]
    parts = []
    for index in used:
        mat = me.materials[index]
        part_mesh = me.copy()
        bm = bmesh.new()
        bm.from_mesh(part_mesh)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != index], context='FACES')
        bm.to_mesh(part_mesh)
        bm.free()
        part_mesh.materials.clear()
        part_mesh.materials.append(mat)
        part_mesh.polygons.foreach_set('material_index', [0] * len(part_mesh.polygons))
        part = bpy.data.objects.new(f'{obj.name}__{_sanitize(mat.name if mat else "none")}', part_mesh)
        for c in obj.users_collection:
            c.objects.link(part)
        part.parent = obj.parent
        part.matrix_parent_inverse = obj.matrix_parent_inverse.copy()
        part.matrix_basis = obj.matrix_basis.copy()
        parts.append(part)
    old = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return parts


def merge_static(collection_name: str, protect_prefixes=MERGE_PROTECT, protect_subtree_roots=('machine_sensor',),
                 instanced_min: int = 3) -> dict:
    """Join static meshes per material right before export, to cut draw calls.

    - Candidates: MESH and CURVE objects without children whose names do not start with a protected prefix.
    - Meshes shared by >= `instanced_min` objects are skipped: optimize-models.mjs turns those into
      EXT_mesh_gpu_instancing batches (instance({ min: 3 })), already one draw call each. A mesh shared by
      fewer objects is never instanced, so it is copied and merged.
    - Modifiers and curve bevels are baked first; multi-material meshes are split per used slot.
    - Objects are grouped by (parent, material, has 'Col' colour attribute, has UVs), so baked COLOR_0 is never
      mixed with meshes that lack it, and a protected subtree root (the animated `machine_sensor`) only ever merges
      its own direct children, which stay parented to it.
    - Results are named merged_<collection>_<material> (plus the subtree root's last word, e.g. 'sensor').
      Material names never change.
    """
    col = bpy.data.collections[collection_name]
    short = collection_name.replace('ATF_', '').lower()
    view_layer = bpy.context.view_layer
    view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    before = len([o for o in col.all_objects if o.type in {'MESH', 'CURVE'}])

    def eligible(o):
        if o.type not in {'MESH', 'CURVE'} or o.children or o.name.startswith(tuple(protect_prefixes)):
            return False
        return not (o.type == 'MESH' and o.data.users >= instanced_min)

    candidates = [o for o in col.all_objects if eligible(o)]
    realized = []
    for o in candidates:
        needs = o.type == 'CURVE' or len(o.modifiers) > 0 or o.data.users > 1
        realized.append(_realize(o, depsgraph) if needs else o)
    parts = []
    for o in realized:
        parts.extend(_split_by_material(o))

    groups: dict[tuple, list[bpy.types.Object]] = {}
    for o in parts:
        me = o.data
        # join matches UV layers by name: keep one, called UVMap, so nothing lands in a zero-filled TEXCOORD_1
        while len(me.uv_layers) > 1:
            me.uv_layers.remove(me.uv_layers[-1])
        if me.uv_layers:
            me.uv_layers[0].name = 'UVMap'
        mat = me.materials[0] if me.materials else None
        key = (o.parent.name if o.parent else '', mat.name if mat else '', 'Col' in me.color_attributes, len(me.uv_layers) > 0)
        groups.setdefault(key, []).append(o)

    used_names = {o.name for o in bpy.data.objects}
    report = {}
    for (parent_name, mat_name, has_col, has_uv), objs in sorted(groups.items()):
        split_only = len(objs) == 1 and '__' not in objs[0].name
        if split_only:
            continue  # an untouched single object keeps its own name
        sub = ''
        if parent_name and parent_name in protect_subtree_roots:
            sub = '_' + parent_name.split('_')[-1]
        base = f'merged_{short}{sub}_{_sanitize(mat_name or "none")}'
        name, n = base, 1
        while name in used_names:
            n += 1
            name = f'{base}_{n}'
        active = max(objs, key=lambda o: len(o.data.polygons))
        if len(objs) > 1:
            for o in view_layer.objects:
                o.select_set(False)
            for o in objs:
                o.hide_set(False)
                o.select_set(True)
            view_layer.objects.active = active
            with bpy.context.temp_override(active_object=active, object=active, selected_objects=objs,
                                           selected_editable_objects=objs):
                bpy.ops.object.join()
            active.select_set(False)
        active.name = name
        active.data.name = name
        used_names.add(name)
        if has_col:
            try:
                active.data.color_attributes.active_color = active.data.color_attributes['Col']
                active.data.color_attributes.render_color_index = active.data.color_attributes.active_color_index
            except Exception:
                pass
        report[name] = len(objs)
    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)
    after = len([o for o in col.all_objects if o.type in {'MESH', 'CURVE'}])
    print(f'merge_static {collection_name}: {before} -> {after} mesh objects;', report)
    return report
