"""AFTER THE FALL: the Underground (M3a blockout), beneath the Dead City's maintenance shaft.

Built into ATF_UNDER and exported as underground.glb (export_glb.py); the web streams it while the visitor is still
in the street. Layout (Blender metres, z up, the street at z 0; docs/cinematic-expansion.md › M3):
  shaft bottom (-8.5, 56) → service hatch in the shaft's east wall → corridor (x -7.4..-4) → vestibule with the blast
  doors in its east wall (x 0, y 52.5..59.5) → station hall (x 0.6..19.5, y 30..100, ceiling z -3): the platform with
  five terminals (one per skill group), workbenches and lockers, the track trench with a parked car, tunnel portals,
  and a lit doorway on the west wall into the Engineer's room.

Lighting is baked per vertex: albedo × light into the 'Col' attribute (glTF COLOR_0) on subdivided surfaces, from every
fluorescent fixture, lamp and screen, each light confined to its own space. The web draws all of it unlit with one
material (M_baked_*: MeshBasicMaterial × vertex colour), so the whole static station costs one draw call.
Moving parts stay separate objects with their origin at the pivot: DOOR_lever (turns `pull_deg` about x), DOOR_wheel
(child of the left leaf, turns `spin_deg` about x), DOOR_leaf_L / DOOR_leaf_R (slide along y by their `open_dy`),
TRAIN_car_00 (M3b) and the guitar in the Engineer's room: GTR_root with six layers (GTR_strings … GTR_body), each with
an `explode` distance in metres along the face normal. The guitar carries plain albedo; the web lights it (toon).

Every camera key and PATH_under key carries a `beat`: the story position (0 = shaft top … 18 = leaving the room) that
the web maps to scroll through the page's own panels (src/components/three/story.ts › UNDER).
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
from common import empty, fresh_collection, lin, look_at_rotation, material, purge_orphans, seeded  # noqa: E402

np = common._np

under = fresh_collection('ATF_UNDER')
purge_orphans()
rng = seeded(2026)

F = -11.95  # floor level everywhere underground (top of the shaft floor)
SX, SY = -8.5, 56.0  # the maintenance shaft (build_blockout.py SHAFT)
HALL = dict(x0=0.6, x1=19.5, y0=30.0, y1=100.0, top=-3.0, edge=13.0, trench=-13.35)
TERMINAL_Y = (60.0, 66.5, 73.0, 79.5, 86.0)
SKILL_IDS = ('languages', 'ml-data', 'backend', 'practices', 'ai-tools')  # src/content/skills.ts order
ROOM = dict(x0=-6.0, x1=0.25, y0=89.0, y1=98.0, top=-8.8)  # x1 stops short of the hall wall (x 0.6): no coplanar faces
ROOM_DOOR = (92.5, 94.5)  # doorway in the hall's west wall (y)
BENCH_Y = (38.0, 46.0)  # workbenches against the west wall, clear of the pilasters (every 8 m from y 34)
CRT_YAW = -38.0  # degrees: the terminals' screens turn from +x toward the visitor coming up the platform
FIXTURE_Z = -5.4  # fluorescent housings hang 6.5 m above the platform on rods from the beams

# ------------------------------------------------------------------ palette (sRGB albedo)
A = {
    'floor': (0.25, 0.27, 0.29), 'floor_dark': (0.20, 0.23, 0.25), 'grating': (0.24, 0.27, 0.29),
    'wall': (0.36, 0.40, 0.42), 'tile': (0.30, 0.37, 0.42), 'tile_navy': (0.09, 0.15, 0.23), 'wainscot': (0.13, 0.20, 0.27),
    'column': (0.26, 0.29, 0.31), 'shaft': (0.21, 0.23, 0.24),
    'ceiling': (0.10, 0.12, 0.13), 'metal': (0.30, 0.34, 0.37), 'metal_dark': (0.12, 0.14, 0.16), 'rust': (0.36, 0.24, 0.17),
    'amber': (0.82, 0.56, 0.20), 'black': (0.05, 0.05, 0.06), 'safety': (0.78, 0.64, 0.24),
    'desk': (0.27, 0.24, 0.21), 'crt': (0.56, 0.54, 0.49), 'crt_dark': (0.10, 0.11, 0.12), 'chair': (0.16, 0.20, 0.24),
    'gravel': (0.16, 0.17, 0.17), 'sleeper': (0.17, 0.13, 0.10), 'rail': (0.42, 0.40, 0.37),
    'train': (0.32, 0.40, 0.45), 'train_band': (0.11, 0.20, 0.30), 'train_glass': (0.04, 0.07, 0.10),
    'tunnel': (0.02, 0.025, 0.03), 'locker': (0.25, 0.33, 0.38), 'crate': (0.33, 0.27, 0.19), 'pipe': (0.26, 0.30, 0.32),
    'room': (0.36, 0.30, 0.25), 'room_floor': (0.28, 0.22, 0.17),
}

# ------------------------------------------------------------------ lights (baked), each confined to one space
COOL = (0.78, 0.90, 1.00)
WARM = (1.00, 0.66, 0.34)
HAZARD = (1.00, 0.42, 0.14)
EMERGENCY = (1.00, 0.55, 0.22)
LIGHTS: list[tuple[Vector, np.ndarray, float, float, str, float]] = []
AMBIENT = {
    'shaft': (0.03, 0.04, 0.05), 'corr': (0.07, 0.09, 0.11), 'vest': (0.08, 0.09, 0.11),
    'hall': (0.06, 0.08, 0.11), 'room': (0.11, 0.09, 0.08), 'tunnel': (0.01, 0.012, 0.015),
}


def light(p, color, intensity, radius, zone, cone=0.0):
    """cone > 0: the light only shines downward (cos^cone of the angle from straight down), like a ceiling fixture."""
    LIGHTS.append((Vector(p), np.array(lin(color)), intensity, radius, zone, cone))


_BY_ZONE: dict[str, list] = {}
_LIN: dict[tuple, tuple] = {}


def _lin(rgb):
    key = tuple(rgb)
    if key not in _LIN:
        _LIN[key] = tuple(float(c) for c in lin(key))
    return _LIN[key]


def shade(p: Vector, n: Vector, albedo, zone: str):
    """Linear RGBA: albedo × (ambient + Σ lights in the same space, lightly wrapped Lambert × soft inverse-square,
    × a downward cone for ceiling fixtures, so the floor gets pools of light and the vault above stays dark)."""
    if zone not in _BY_ZONE:  # every light is registered before the first surface is shaded
        _BY_ZONE[zone] = [(lp.x, lp.y, lp.z, *(float(c) for c in lc), li, lr * lr, (lr * 6) ** 2, cone)
                          for lp, lc, li, lr, lz, cone in LIGHTS if lz == zone]
    amb = _lin(AMBIENT[zone])
    r, g, b = amb[0] * 2.2, amb[1] * 2.2, amb[2] * 2.2
    px, py, pz = p
    nx, ny, nz = n
    for lx, ly, lz, cr, cg, cb, li, r2, cut2, cone in _BY_ZONE[zone]:
        dx, dy, dz = lx - px, ly - py, lz - pz
        d2 = dx * dx + dy * dy + dz * dz
        if d2 > cut2:
            continue
        dist = math.sqrt(d2) or 1e-6
        k = li * (0.15 + 0.85 * max(0.0, (nx * dx + ny * dy + nz * dz) / dist)) / (1.0 + d2 / r2)
        if cone:
            k *= 0.03 + 0.97 * max(0.0, dz / dist) ** cone
        r, g, b = r + cr * k, g + cg * k, b + cb * k
    a = _lin(albedo)
    return (min(1.0, a[0] * r), min(1.0, a[1] * g), min(1.0, a[2] * b), 1.0)


# ------------------------------------------------------------------ geometry with baked colour
class Baked:
    """One mesh of quads with a per-loop 'Col' (albedo × light). Albedo may be a function of the world position."""

    def __init__(self, name: str, mat: bpy.types.Material, origin=(0.0, 0.0, 0.0)):
        self.name, self.mat, self.origin = name, mat, Vector(origin)
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')

    def quad(self, a, b, d, albedo, zone, cell=None):
        """Rectangle a → b (u) and a → d (v); its face normal is u × v. Subdivided into cells of about `cell` m."""
        a, b, d = Vector(a), Vector(b), Vector(d)
        u, v = b - a, d - a
        n = u.cross(v).normalized()
        nu = max(1, math.ceil(u.length / cell)) if cell else 1
        nv = max(1, math.ceil(v.length / cell)) if cell else 1
        grid, colours = [], []
        for j in range(nv + 1):
            row, crow = [], []
            for i in range(nu + 1):
                p = a + u * (i / nu) + v * (j / nv)
                row.append(self.bm.verts.new(p - self.origin))
                alb = albedo(p) if callable(albedo) else albedo
                z = str(zone(n) if callable(zone) else zone)
                crow.append(shade(p, n, alb, z))
            grid.append(row)
            colours.append(crow)
        for j in range(nv):
            for i in range(nu):
                f = self.bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
                for loop, (jj, ii) in zip(f.loops, ((j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i))):
                    loop[self.col] = colours[jj][ii]

    def box(self, size, center, albedo, zone, cell=None, skip=(), inward=False, yaw=0.0, pivot=None):
        """Box; faces px nx py ny pz nz (skip any). Outward normals, or inward for a room seen from inside.
        `yaw` (degrees about z) turns it around `pivot` (x, y), its own centre by default."""
        hx, hy, hz = (s / 2 for s in size)
        x, y, z = center
        faces = {
            'px': ((x + hx, y - hy, z - hz), (x + hx, y + hy, z - hz), (x + hx, y - hy, z + hz)),
            'nx': ((x - hx, y + hy, z - hz), (x - hx, y - hy, z - hz), (x - hx, y + hy, z + hz)),
            'py': ((x + hx, y + hy, z - hz), (x - hx, y + hy, z - hz), (x + hx, y + hy, z + hz)),
            'ny': ((x - hx, y - hy, z - hz), (x + hx, y - hy, z - hz), (x - hx, y - hy, z + hz)),
            'pz': ((x - hx, y - hy, z + hz), (x + hx, y - hy, z + hz), (x - hx, y + hy, z + hz)),
            'nz': ((x - hx, y + hy, z - hz), (x + hx, y + hy, z - hz), (x - hx, y - hy, z - hz)),
        }
        if yaw:
            ox, oy = pivot or (x, y)
            co, si = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))

            def turn(q):
                return (ox + (q[0] - ox) * co - (q[1] - oy) * si, oy + (q[0] - ox) * si + (q[1] - oy) * co, q[2])
            faces = {key: tuple(turn(q) for q in corners) for key, corners in faces.items()}
        for key, (a, b, d) in faces.items():
            if key in skip:
                continue
            if inward:  # swap u and v: same rectangle, flipped normal
                self.quad(a, d, b, albedo, zone, cell)
            else:
                self.quad(a, b, d, albedo, zone, cell)

    def wall_x(self, x, y0, y1, z0, z1, facing, albedo, zone, cell=0.8):
        """Wall in the plane x, facing +x (facing=1) or -x (facing=-1)."""
        if facing > 0:
            self.quad((x, y0, z0), (x, y1, z0), (x, y0, z1), albedo, zone, cell)
        else:
            self.quad((x, y1, z0), (x, y0, z0), (x, y1, z1), albedo, zone, cell)

    def wall_y(self, y, x0, x1, z0, z1, facing, albedo, zone, cell=0.8):
        """Wall in the plane y, facing +y (facing=1) or -y (facing=-1)."""
        if facing > 0:
            self.quad((x1, y, z0), (x0, y, z0), (x1, y, z1), albedo, zone, cell)
        else:
            self.quad((x0, y, z0), (x1, y, z0), (x0, y, z1), albedo, zone, cell)

    def slab(self, z, x0, x1, y0, y1, facing, albedo, zone, cell=0.8):
        """Floor (facing=1, normal +z) or ceiling (facing=-1)."""
        if facing > 0:
            self.quad((x0, y0, z), (x1, y0, z), (x0, y1, z), albedo, zone, cell)
        else:
            self.quad((x0, y1, z), (x1, y1, z), (x0, y0, z), albedo, zone, cell)

    def finish(self, parent=None):
        mesh = bpy.data.meshes.get(self.name)
        if mesh:
            bpy.data.meshes.remove(mesh)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.materials.append(self.mat)
        try:
            mesh.color_attributes.active_color = mesh.color_attributes['Col']
            mesh.color_attributes.render_color_index = mesh.color_attributes.active_color_index
        except Exception:
            pass
        obj = bpy.data.objects.new(self.name, mesh)
        obj.location = self.origin
        under.objects.link(obj)
        if parent is not None:
            bpy.context.view_layer.update()
            obj.parent = parent
            obj.matrix_parent_inverse = parent.matrix_world.inverted()
        return obj


def baked_material(name):
    """Unlit vertex colour in Blender too (Emission ← 'Col'), matching the web's MeshBasicMaterial."""
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try:
        mat.use_nodes = True
    except Exception:
        pass
    nt = mat.node_tree
    for node in list(nt.nodes):
        nt.nodes.remove(node)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    emit = nt.nodes.new('ShaderNodeEmission')
    vcol = nt.nodes.new('ShaderNodeVertexColor')
    vcol.layer_name = 'Col'
    nt.links.new(vcol.outputs['Color'], emit.inputs['Color'])
    nt.links.new(emit.outputs[0], out.inputs[0])
    mat.diffuse_color = (*lin(A['wall']), 1)
    return mat


M_BAKED = baked_material('M_baked_under')
M_DOOR = baked_material('M_baked_under_door')
M_TRAIN = baked_material('M_baked_under_train')
M_TUBE = material('M_emit_under_tube', (0.85, 0.93, 1.0), emission=(0.80, 0.92, 1.0), emission_strength=6.0)
M_SCREEN = material('M_emit_under_screen', (1.0, 0.62, 0.28), emission=(1.0, 0.60, 0.26), emission_strength=4.0)
M_LAMP = material('M_emit_under_lamp', (1.0, 0.45, 0.16), emission=(1.0, 0.42, 0.12), emission_strength=6.0)


def screen_at(y, out=0.145):
    """Where a terminal's screen sits once the CRT is turned by CRT_YAW about its desk (x, y)."""
    co, si = math.cos(math.radians(CRT_YAW)), math.sin(math.radians(CRT_YAW))
    return 2.2 + out * co, y + out * si


def emissive(name, mat, boxes):
    """Plain (unbaked) emissive mesh from a list of (size, center[, yaw in degrees]) boxes."""
    bm = bmesh.new()
    for size, center, *turn in boxes:
        geom = bmesh.ops.create_cube(bm, size=1.0)
        verts = geom['verts']
        bmesh.ops.scale(bm, vec=Vector(size), verts=verts)
        if turn:  # degrees about z
            bmesh.ops.rotate(bm, cent=Vector(), matrix=Matrix.Rotation(math.radians(turn[0]), 3, 'Z'), verts=verts)
        bmesh.ops.translate(bm, vec=Vector(center), verts=verts)
    mesh = bpy.data.meshes.get(name)
    if mesh:
        bpy.data.meshes.remove(mesh)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    under.objects.link(obj)
    return obj


# ================================================================== lights first (the bake reads them)
tubes_on, tubes_off = [], []
for x in (4.0, 9.0, 16.2):
    for y in range(33, 99, 4):
        broken = rng.random() < 0.3
        (tubes_off if broken else tubes_on).append((x, float(y)))
        if not broken:
            light((x, y, FIXTURE_Z - 0.2), COOL, 2.0, 3.2, 'hall', cone=1.5)
# amber emergency lamps above both tunnel portals
for y in (HALL['y0'] + 0.15, HALL['y1'] - 0.15):
    light((16.3, y + (0.4 if y < 60 else -0.4), -7.7), HAZARD, 1.3, 2.2, 'hall')
# the shaft: caged emergency lamps on its east wall (clear of the camera's descent) light the climb down; the
# corridor's cold light spills through the hatch below them
for z in (-2.2, -6.6):
    light((-7.75, 56.0, z), EMERGENCY, 0.9, 1.3, 'shaft')
light((-2.3, 54.0, -5.75), COOL, 0.8, 2.6, 'vest')
light((-2.3, 58.0, -5.75), COOL, 0.55, 2.6, 'vest')  # the flickering one
light((-0.85, 51.85, -6.25), HAZARD, 0.9, 1.6, 'vest')
light((-0.85, 60.15, -6.25), HAZARD, 0.9, 1.6, 'vest')
light((-5.7, 56.0, -9.3), COOL, 0.9, 1.6, 'corr')
light((-4.4, 56.0, -10.2), HAZARD, 0.25, 1.2, 'corr')  # spill from the vestibule
light((-7.9, 56.0, -10.6), COOL, 0.6, 1.0, 'shaft')  # spill through the hatch
light((-7.6, 56.0, -9.3), EMERGENCY, 0.7, 0.9, 'shaft')  # the lamp over the hatch: the beacon at the bottom
for y in TERMINAL_Y:
    light((2.75, y, F + 1.15), WARM, 0.7, 0.9, 'hall')
for y in BENCH_Y:
    light((1.6, y, F + 1.6), WARM, 0.9, 1.3, 'hall')  # workbench lamps
GUITAR = Vector((-4.3, 93.4, F + 0.72))  # the guitar on its stand (body centre), under the room's pendant lamp
PENDANT = (-3.9, 93.5, -9.32)
light((PENDANT[0], PENDANT[1], PENDANT[2] - 0.1), WARM, 3.4, 1.7, 'room', cone=0.6)
light((-5.2, 96.5, F + 1.45), WARM, 1.3, 0.9, 'room')  # bench lamp
light((-0.4, 93.5, -10.2), COOL, 0.35, 1.2, 'room')  # the hall's cold light through the doorway
light((1.5, 93.5, -10.4), WARM, 0.9, 1.5, 'hall')  # the room's lamp spilling through its doorway

# ================================================================== static station: one baked mesh
S = Baked('UNDER_static', M_BAKED)


def floor_albedo(p):
    # Platform concrete: darker toward the walls, a worn safety line at the edge, wet patches.
    a = np.array(A['floor'])
    if 12.35 <= p.x <= 12.75:
        return tuple(A['safety'])
    a = a * (0.62 + 0.38 * min(1.0, (p.x - HALL['x0']) / 2.8))  # grime along the west wall
    for cx, cy, r in ((6.5, 63.0, 1.4), (9.5, 77.0, 1.9), (4.5, 90.0, 1.2), (8.0, 47.0, 1.1)):
        k = max(0.0, 1.0 - math.hypot(p.x - cx, p.y - cy) / r)
        a = a * (1 - 0.45 * k) + np.array((0.10, 0.16, 0.22)) * 0.45 * k
    return tuple(a)


def hall_wall_albedo(p):
    if p.z < F + 1.4:
        a = A['wainscot']
    elif F + 1.4 <= p.z < F + 1.65 or -6.6 <= p.z < -6.2:
        a = A['tile_navy']
    else:
        a = A['tile']
    # soot toward the vault, grime along the floor
    k = 1.0 - 0.5 * min(1.0, max(0.0, (p.z + 6.2) / 3.2)) - (0.3 if p.z < F + 0.25 else 0.0)
    return tuple(c * k for c in a)


def rug_albedo(p):
    edge = min(p.x + 5.3, -2.7 - p.x, p.y - 92.1, 95.1 - p.y)
    return (0.40, 0.25, 0.16) if 0.15 < edge < 0.4 else (0.13, 0.20, 0.23)


def shaft_albedo(p):
    # poured concrete in 2.4 m lifts, each lift a touch darker at its foot; rust weeping under the hatch lintel
    k = 0.8 + 0.2 * (((p.z - F) % 2.4) / 2.4)
    if abs(p.y - 56.0) < 0.8 and -9.6 < p.z < -8.6 and p.x > -7.6:
        return tuple(c * k for c in A['rust'])
    return tuple(c * k for c in A['shaft'])


CZ = -9.1  # corridor ceiling (2.85 m): room for the camera to pass under the pipes with > 0.5 m to spare

# --- the shaft's baked lining, 1 cm inside the M1 walls (x -9.5..-7.5, y 55..57): lamp pools on the way down
SL, ST = 0.01, -0.6
S.slab(F + 0.005, SX - 1 + SL, SX + 1 - SL, SY - 1 + SL, SY + 1 - SL, 1, shaft_albedo, 'shaft', 0.4)
S.wall_x(SX - 1 + SL, SY - 1, SY + 1, F, ST, 1, shaft_albedo, 'shaft', 0.35)
S.wall_y(SY - 1 + SL, SX - 1, SX + 1, F, ST, 1, shaft_albedo, 'shaft', 0.35)
S.wall_y(SY + 1 - SL, SX - 1, SX + 1, F, ST, -1, shaft_albedo, 'shaft', 0.35)
for y0, y1, z0 in ((SY - 1, 55.3, F), (56.7, SY + 1, F), (55.3, 56.7, -9.6)):  # east wall, around the hatch
    S.wall_x(SX + 1 - SL, y0, y1, z0, ST, -1, shaft_albedo, 'shaft', 0.35)

# --- shaft bottom: frame the hatch from the corridor side
S.wall_x(-7.4, 55.0, 55.3, F, CZ, 1, A['wall'], 'corr', 0.4)
S.wall_x(-7.4, 56.7, 57.0, F, CZ, 1, A['wall'], 'corr', 0.4)
S.wall_x(-7.4, 55.3, 56.7, -9.6, CZ, 1, A['wall'], 'corr', 0.4)
S.box((0.12, 1.5, 0.1), (-7.36, 56.0, -9.55), A['amber'], 'corr')  # hatch lintel, hazard-painted
# the hatch's reveals through the shaft wall: the web hides the city (and M1's shaft walls) once the camera is inside
S.wall_y(55.3, SX + 1 - SL, -7.4, F, -9.6, 1, A['metal_dark'], 'corr', 0.4)
S.wall_y(56.7, SX + 1 - SL, -7.4, F, -9.6, -1, A['metal_dark'], 'corr', 0.4)
S.slab(-9.6, SX + 1 - SL, -7.4, 55.3, 56.7, -1, A['metal_dark'], 'corr', 0.4)
S.slab(F + 0.004, SX + 1 - SL, -7.4, 55.3, 56.7, 1, A['metal_dark'], 'corr', 0.4)
# the steel hatch door swung open against the corridor's north wall
S.box((1.3, 0.08, 2.3), (-6.7, 56.92, F + 1.17), A['metal'], 'corr', skip=('py',))

# --- corridor (x -7.4..-4, y 55..57, z F..CZ)
S.slab(F, -7.4, -4.0, 55.0, 57.0, 1, A['grating'], 'corr', 0.5)
S.slab(CZ, -7.4, -4.0, 55.0, 57.0, -1, A['ceiling'], 'corr', 0.6)
S.wall_y(55.0, -7.4, -4.0, F, CZ, 1, A['wall'], 'corr', 0.5)
S.wall_y(57.0, -7.4, -4.0, F, CZ, -1, A['wall'], 'corr', 0.5)
for k, z in enumerate((-9.27, -9.45)):  # pipes in the ceiling's north corner
    S.box((3.4, 0.14, 0.14), (-5.7, 56.8 - k * 0.2, z), A['pipe'], 'corr', skip=('px', 'nx'))
S.box((0.25, 0.25, 0.12), (-5.7, 56.0, CZ - 0.06), A['metal_dark'], 'corr', skip=('pz',))  # caged bulb housing

# --- vestibule (x -4..-0.6, y 51.5..60.5, z F..-5.5)
VZ = -5.5
S.slab(F, -4.0, -0.6, 51.5, 60.5, 1, A['floor_dark'], 'vest', 0.5)
S.slab(VZ, -4.0, -0.6, 51.5, 60.5, -1, A['ceiling'], 'vest', 0.8)
S.wall_y(51.5, -4.0, -0.6, F, VZ, 1, A['wall'], 'vest', 0.5)
S.wall_y(60.5, -4.0, -0.6, F, VZ, -1, A['wall'], 'vest', 0.5)
S.wall_x(-4.0, 51.5, 55.0, F, VZ, 1, A['wall'], 'vest', 0.5)
S.wall_x(-4.0, 57.0, 60.5, F, VZ, 1, A['wall'], 'vest', 0.5)
S.wall_x(-4.0, 55.0, 57.0, CZ, VZ, 1, A['wall'], 'vest', 0.5)
# east wall (door wall, x -0.6) around the door opening y 52.5..59.5, z F..-6.5
S.wall_x(-0.6, 51.5, 52.5, F, VZ, -1, A['wall'], 'vest', 0.5)
S.wall_x(-0.6, 59.5, 60.5, F, VZ, -1, A['wall'], 'vest', 0.5)
S.wall_x(-0.6, 52.5, 59.5, -6.5, VZ, -1, A['wall'], 'vest', 0.5)
# the opening's reveals through the 1.2 m wall (seen while the doors part)
S.wall_y(52.5, -0.6, 0.6, F, -6.5, 1, A['metal_dark'], 'vest', 0.4)
S.wall_y(59.5, -0.6, 0.6, F, -6.5, -1, A['metal_dark'], 'vest', 0.4)
S.slab(-6.5, -0.6, 0.6, 52.5, 59.5, -1, A['metal_dark'], 'vest', 0.5)


def chevron(p):
    return A['amber'] if math.floor((p.y + p.z) / 0.32) % 2 == 0 else A['black']


def chevron_x(p):
    return A['amber'] if math.floor((p.x + p.z) / 0.1) % 2 == 0 else A['black']


# hazard-striped frame: jambs and lintel stand 0.18 m proud of the wall
for yc in (52.33, 59.67):
    S.box((0.18, 0.34, 5.45), (-0.69, yc, F + 2.725), chevron, 'vest', cell=0.08, skip=('px',))
S.box((0.18, 7.68, 0.34), (-0.69, 56.0, -6.33), chevron, 'vest', cell=0.08, skip=('px',))
# lever panel on the south wall (the Engineer opens the doors here)
S.box((0.95, 0.2, 1.15), (-2.8, 51.6, F + 1.2), A['metal'], 'vest', cell=0.3, skip=('ny',))
S.box((0.2, 0.02, 0.62), (-2.8, 51.71, F + 1.2), A['black'], 'vest', skip=('ny',))  # the lever's slot
S.box((0.95, 0.03, 0.1), (-2.8, 51.71, F + 1.84), chevron_x, 'vest', cell=0.05, skip=('ny',))
for k in range(2):  # conduits up the wall to the door motor
    S.box((0.07, 0.07, 4.4), (-2.6 + k * 0.14, 51.56, F + 3.98), A['pipe'], 'vest', skip=('ny',))
# steam pipes along the north wall
for k in range(3):
    S.box((3.4, 0.2, 0.2), (-2.3, 60.25, -6.2 - k * 0.32), A['pipe'], 'vest', skip=('px', 'nx'))

# --- station hall
H = HALL
S.slab(F, H['x0'], H['edge'], H['y0'], H['y1'], 1, floor_albedo, 'hall', 0.7)
S.wall_x(H['edge'], H['y0'], H['y1'], H['trench'], F, 1, A['floor_dark'], 'hall', 0.6)  # platform edge face
S.slab(H['trench'], H['edge'], H['x1'], H['y0'], H['y1'], 1, A['gravel'], 'hall', 0.8)
S.slab(H['top'], H['x0'], H['x1'], H['y0'], H['y1'], -1, A['ceiling'], 'hall', 1.2)
S.wall_x(H['x1'], H['y0'], H['y1'], H['trench'], H['top'], -1, hall_wall_albedo, 'hall', 0.7)
# west wall (x 0.6) around the blast door (y 52.5..59.5, z F..-6.5) and the room doorway (y 92.5..94.5, z F..-9.5)
d0, d1 = ROOM_DOOR
for y0, y1 in ((H['y0'], 52.5), (59.5, d0), (d1, H['y1'])):
    S.wall_x(H['x0'], y0, y1, F, H['top'], 1, hall_wall_albedo, 'hall', 0.7)
S.wall_x(H['x0'], 52.5, 59.5, -6.5, H['top'], 1, hall_wall_albedo, 'hall', 0.7)
S.wall_x(H['x0'], d0, d1, -9.5, H['top'], 1, hall_wall_albedo, 'hall', 0.7)
# end walls, with the tunnel portals over the trench (x 13.6..19.0, up to z -8.0)
for y, facing in ((H['y0'], 1), (H['y1'], -1)):
    S.wall_y(y, H['x0'], H['edge'], F, H['top'], facing, hall_wall_albedo, 'hall', 0.7)
    S.wall_y(y, H['edge'], 13.6, H['trench'], H['top'], facing, hall_wall_albedo, 'hall', 0.7)
    S.wall_y(y, 19.0, H['x1'], H['trench'], H['top'], facing, hall_wall_albedo, 'hall', 0.7)
    S.wall_y(y, 13.6, 19.0, -8.0, H['top'], facing, hall_wall_albedo, 'hall', 0.7)
    # the tunnel: 14 m of darkness behind the portal
    depth = -14.0 if facing > 0 else 14.0
    yc = y + depth / 2
    S.box((5.4, abs(depth), 5.35), (16.3, yc, -10.675), A['tunnel'], 'tunnel', cell=2.0, inward=True,
          skip=('py',) if facing > 0 else ('ny',))  # open on the portal side
# ceiling beams, platform columns, and pilasters carrying the beams down both long walls
for y in range(34, 100, 8):
    S.box((H['x1'] - H['x0'], 0.5, 0.55), ((H['x0'] + H['x1']) / 2, y, H['top'] - 0.275), A['metal_dark'], 'hall', cell=1.0, skip=('pz',))
    if 36 < y < 98:
        S.box((0.7, 0.7, -3.55 - F), (11.2, y, (F - 3.55) / 2), A['column'], 'hall', cell=0.6, skip=('nz', 'pz'))
    S.box((0.3, 0.7, H['top'] - H['trench']), (H['x1'] - 0.15, y, (H['top'] + H['trench']) / 2), hall_wall_albedo, 'hall',
          cell=0.6, skip=('px', 'pz', 'nz'))
    if not 52.0 < y < 60.0:  # none across the blast door
        S.box((0.3, 0.7, H['top'] - F), (H['x0'] + 0.15, y, (H['top'] + F) / 2), hall_wall_albedo, 'hall', cell=0.6, skip=('nx', 'nz', 'pz'))
# fluorescent fixtures: housings for every one (baked), tubes only where they still work (emissive mesh below)
rod = H['top'] - FIXTURE_Z
for x, y in tubes_on + tubes_off:
    S.box((0.32, 1.7, 0.1), (x, y, FIXTURE_Z), A['metal_dark'], 'hall')
    S.box((0.03, 0.03, rod), (x, y - 0.6, FIXTURE_Z + rod / 2), A['metal_dark'], 'hall', skip=('pz', 'nz'))
    S.box((0.03, 0.03, rod), (x, y + 0.6, FIXTURE_Z + rod / 2), A['metal_dark'], 'hall', skip=('pz', 'nz'))
# rails and sleepers
for k in range(int((H['y1'] - H['y0']) / 0.75)):
    S.box((2.6, 0.24, 0.12), (16.4, H['y0'] + 0.4 + k * 0.75, H['trench'] + 0.06), A['sleeper'], 'hall', skip=('nz',))
for x in (15.65, 17.15):
    S.box((0.08, H['y1'] - H['y0'], 0.14), (x, (H['y0'] + H['y1']) / 2, H['trench'] + 0.19), A['rail'], 'hall', skip=('nz',))
# cable trays along the west wall
S.box((0.35, H['y1'] - H['y0'] - 2, 0.08), (H['x0'] + 0.2, (H['y0'] + H['y1']) / 2, -4.2), A['metal_dark'], 'hall', cell=2.0)

# terminals: desk, CRT (screen is emissive, below), keyboard, tower, chair
for y in TERMINAL_Y:
    S.box((0.8, 1.6, 0.06), (2.2, y, F + 0.85), A['desk'], 'hall', cell=0.4)
    for dy in (-0.72, 0.72):
        S.box((0.7, 0.06, 0.82), (2.2, y + dy, F + 0.41), A['desk'], 'hall', skip=('nz',))
    crt = dict(yaw=CRT_YAW, pivot=(2.2, y))
    S.box((0.5, 0.56, 0.48), (2.05, y, F + 0.88 + 0.24), A['crt'], 'hall', cell=0.2, skip=('nz',), **crt)
    S.box((0.04, 0.52, 0.42), (2.32, y, F + 0.88 + 0.25), A['crt_dark'], 'hall', skip=('nx',), **crt)  # bezel
    S.box((0.18, 0.44, 0.03), (2.5, y, F + 0.895), A['crt_dark'], 'hall', **crt)
    S.box((0.45, 0.2, 0.45), (2.0, y + 0.5, F + 0.23), A['crt'], 'hall', skip=('nz',))
    S.box((0.45, 0.45, 0.06), (3.05, y + 0.1, F + 0.47), A['chair'], 'hall')
    S.box((0.06, 0.45, 0.5), (3.3, y + 0.1, F + 0.75), A['chair'], 'hall')
    S.box((0.05, 0.05, 0.45), (3.05, y + 0.1, F + 0.22), A['metal_dark'], 'hall', skip=('nz',))
# workbenches with clutter and lamps, a row of lockers, benches, crates
for y in BENCH_Y:
    S.box((0.9, 2.4, 0.08), (1.1, y, F + 0.92), A['rust'], 'hall', cell=0.4)
    for dy in (-1.1, 1.1):
        S.box((0.85, 0.08, 0.9), (1.1, y + dy, F + 0.45), A['metal_dark'], 'hall', skip=('nz',))
    for _ in range(5):
        w, h = rng.uniform(0.12, 0.4), rng.uniform(0.06, 0.3)
        S.box((w, rng.uniform(0.12, 0.45), h), (1.1 + rng.uniform(-0.3, 0.3), y + rng.uniform(-1.0, 1.0), F + 0.96 + h / 2), rng.choice((A['crt'], A['metal'], A['rust'])), 'hall')
    S.box((0.06, 0.06, 0.7), (0.8, y + 0.9, F + 1.31), A['metal_dark'], 'hall')
for k in range(5):
    S.box((0.55, 0.55, 1.9), (0.9, 30.9 + k * 0.58, F + 0.95), A['locker'], 'hall', cell=0.35, skip=('nz', 'nx'))
for y in (49.0, 71.0):
    S.box((0.45, 2.2, 0.08), (8.6, y, F + 0.45), A['desk'], 'hall')
    for dy in (-0.9, 0.9):
        S.box((0.4, 0.08, 0.42), (8.6, y + dy, F + 0.21), A['metal_dark'], 'hall', skip=('nz',))
for k in range(6):
    s = rng.uniform(0.7, 1.1)
    S.box((s, s, s * 0.8), (rng.uniform(5.0, 10.0), rng.uniform(96.0, 99.2), F + s * 0.4 + (0.0 if k < 4 else s * 0.8)), A['crate'], 'hall', skip=('nz',))
# hanging blank signboards over the platform (no readable text in the model)
for y in (50.0, 70.0, 90.0):
    S.box((0.12, 3.2, 0.7), (7.0, y, -4.7), A['tile_navy'], 'hall', cell=0.4)
    for dy in (-1.3, 1.3):
        S.box((0.03, 0.03, 1.3), (7.0, y + dy, -3.7), A['metal_dark'], 'hall')

# --- the Engineer's room (teaser: lit doorway; furnished in M3a step 2)
R = ROOM
S.slab(F, R['x0'], R['x1'], R['y0'], R['y1'], 1, A['room_floor'], 'room', 0.5)
S.slab(R['top'], R['x0'], R['x1'], R['y0'], R['y1'], -1, A['ceiling'], 'room', 0.8)
S.wall_x(R['x0'], R['y0'], R['y1'], F, R['top'], 1, A['room'], 'room', 0.5)
S.wall_y(R['y0'], R['x0'], R['x1'], F, R['top'], 1, A['room'], 'room', 0.5)
S.wall_y(R['y1'], R['x0'], R['x1'], F, R['top'], -1, A['room'], 'room', 0.5)
S.wall_x(R['x1'], R['y0'], d0, F, R['top'], -1, A['room'], 'room', 0.5)
S.wall_x(R['x1'], d1, R['y1'], F, R['top'], -1, A['room'], 'room', 0.5)
S.wall_x(R['x1'], d0, d1, -9.5, R['top'], -1, A['room'], 'room', 0.5)
# the doorway's reveals through the 0.35 m wall, and its sill
S.wall_y(d0, R['x1'], H['x0'], F, -9.5, 1, A['room'], 'hall', 0.3)
S.wall_y(d1, R['x1'], H['x0'], F, -9.5, -1, A['room'], 'hall', 0.3)
S.slab(-9.5, R['x1'], H['x0'], d0, d1, -1, A['room'], 'hall', 0.3)
S.slab(F, R['x1'], H['x0'], d0, d1, 1, A['room_floor'], 'hall', 0.3)
S.box((0.65, 2.5, 0.08), (-5.65, 96.1, F + 0.9), A['desk'], 'room', cell=0.3)  # workbench on the west wall
for dy in (-1.15, 0.0, 1.15):
    S.box((0.6, 0.07, 0.86), (-5.65, 96.1 + dy, F + 0.43), A['desk'], 'room', skip=('nz',))
for _ in range(7):
    w, h = rng.uniform(0.1, 0.3), rng.uniform(0.05, 0.28)
    S.box((w, rng.uniform(0.1, 0.3), h), (-5.65 + rng.uniform(-0.15, 0.15), 96.1 + rng.uniform(-1.05, 1.05), F + 0.94 + h / 2),
          rng.choice((A['crt'], A['metal'], A['rust'], A['crt_dark'])), 'room', yaw=rng.uniform(-25, 25))
S.box((0.05, 0.05, 0.55), (-5.75, 96.5, F + 1.2), A['metal_dark'], 'room')  # bench lamp stem
# tool board behind the guitar: dark, so the lifted layers read against it
S.box((0.05, 3.0, 1.2), (-5.97, 93.1, F + 1.75), (0.15, 0.12, 0.10), 'room', cell=0.4, skip=('nx',))
for k in range(9):
    h = rng.uniform(0.18, 0.5)
    S.box((0.04, rng.uniform(0.04, 0.09), h), (-5.92, 91.8 + k * 0.32, F + 2.2 - h / 2), rng.choice((A['metal'], A['rust'], A['metal_dark'])), 'room')
    S.box((0.05, rng.uniform(0.1, 0.18), 0.09), (-5.92, 91.8 + k * 0.32, F + 2.2 - h), A['metal_dark'], 'room')
# combo amplifier beside the stand, and its cable across the rug
S.box((0.34, 0.72, 0.56), (-5.35, 92.0, F + 0.33), A['crt_dark'], 'room', cell=0.3, skip=('nz',))
S.box((0.02, 0.64, 0.36), (-5.17, 92.0, F + 0.27), (0.22, 0.20, 0.17), 'room', cell=0.2, skip=('nx',))
S.box((0.02, 0.64, 0.08), (-5.17, 92.0, F + 0.53), A['metal'], 'room', skip=('nx',))
for k in range(5):
    S.box((0.03, 0.035, 0.035), (-5.15, 91.78 + k * 0.1, F + 0.53), A['amber'], 'room', skip=('nx',))
for a, b in (((-5.1, 92.3), (-4.75, 92.7)), ((-4.75, 92.7), (-4.6, 93.2)), ((-4.6, 93.2), (-4.35, 93.3))):
    span = math.hypot(b[0] - a[0], b[1] - a[1])
    S.box((span, 0.025, 0.02), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, F + 0.03), A['black'], 'room',
          yaw=math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])))
# rug with a border, under the stand
S.box((2.6, 3.0, 0.02), (-4.0, 93.6, F + 0.01), rug_albedo, 'room', cell=0.2, skip=('nz',))
# guitar stand: two rear legs, a front foot, the cradle and the neck post
gx, gy = GUITAR.x - 0.07, GUITAR.y
S.box((0.04, 0.04, 0.95), (gx, gy, F + 0.5), A['metal_dark'], 'room')
S.box((0.05, 0.3, 0.04), (gx + 0.05, gy, F + 0.46), A['metal_dark'], 'room')
for dy in (-0.13, 0.13):
    S.box((0.14, 0.04, 0.04), (gx + 0.1, gy + dy, F + 0.46), A['metal_dark'], 'room')
for yaw in (0, 120, 240):
    S.box((0.42, 0.04, 0.04), (gx + 0.21, gy, F + 0.04), A['metal_dark'], 'room', yaw=yaw, pivot=(gx, gy))
# cot along the south wall, shelf with crates on the north wall, stool
S.box((2.0, 0.85, 0.12), (-4.4, 89.5, F + 0.42), A['chair'], 'room', cell=0.4)
S.box((1.5, 0.87, 0.1), (-4.15, 89.5, F + 0.51), A['wainscot'], 'room', cell=0.4)
S.box((0.4, 0.6, 0.12), (-5.15, 89.5, F + 0.54), A['crt'], 'room', cell=0.3)
for dx in (-0.95, 0.95):
    S.box((0.06, 0.8, 0.36), (-4.4 + dx, 89.5, F + 0.18), A['metal_dark'], 'room', skip=('nz',))
for z in (0.5, 1.2, 1.9):
    S.box((2.6, 0.4, 0.05), (-3.6, 97.78, F + z), A['desk'], 'room', cell=0.4)
    for k in range(4):
        if rng.random() < 0.8:
            w, h = rng.uniform(0.25, 0.5), rng.uniform(0.18, 0.42)
            S.box((w, 0.32, h), (-4.6 + k * 0.65, 97.78, F + z + 0.025 + h / 2), rng.choice((A['crate'], A['locker'], A['crt_dark'], A['rust'])), 'room', cell=0.25)
S.box((0.36, 0.36, 0.05), (-4.7, 95.4, F + 0.6), A['desk'], 'room')
for dx, dy in ((-0.14, -0.14), (0.14, -0.14), (-0.14, 0.14), (0.14, 0.14)):
    S.box((0.04, 0.04, 0.58), (-4.7 + dx, 95.4 + dy, F + 0.29), A['metal_dark'], 'room', skip=('nz',))
# pendant lamp shade and cord
S.box((0.03, 0.03, 0.4), (PENDANT[0], PENDANT[1], -9.0), A['black'], 'room', skip=('pz', 'nz'))
S.box((0.42, 0.42, 0.08), (PENDANT[0], PENDANT[1], PENDANT[2] + 0.1), A['metal_dark'], 'room')
S.finish()

# ================================================================== emissive parts
emissive('UNDER_tubes', M_TUBE, [((0.12, 1.5, 0.05), (x, y, FIXTURE_Z - 0.07)) for x, y in tubes_on]
         + [((0.12, 1.2, 0.05), (-2.3, 54.0, -5.53)), ((0.12, 1.2, 0.05), (-2.3, 58.0, -5.53)), ((0.16, 0.16, 0.06), (-5.7, 56.0, -9.19))])
emissive('UNDER_screens', M_SCREEN, [((0.02, 0.42, 0.32), (*screen_at(y), F + 1.13), CRT_YAW) for y in TERMINAL_Y])
emissive('UNDER_lamps', M_LAMP, [((0.16, 0.16, 0.16), (-0.85, 51.85, -6.25)), ((0.16, 0.16, 0.16), (-0.85, 60.15, -6.25)),
                                  ((0.07, 0.03, 0.07), (-2.45, 51.715, F + 1.6)), ((0.18, 0.18, 0.1), (-5.68, 96.5, F + 1.5)),
                                  ((0.26, 0.26, 0.03), (PENDANT[0], PENDANT[1], PENDANT[2] + 0.05)), ((0.03, 0.04, 0.04), (-5.15, 92.28, F + 0.53)),
                                  *[((0.14, 0.14, 0.08), (0.8, y + 0.9, F + 1.68)) for y in BENCH_Y],
                                  *[((0.14, 0.2, 0.2), (-7.58, 56.0, z)) for z in (-2.2, -6.6)],  # shaft emergency lamps
                                  ((0.1, 0.22, 0.14), (-7.56, 56.0, -9.3)),  # over the hatch, shaft side
                                  *[((0.5, 0.14, 0.22), (16.3, y, -7.7)) for y in (HALL['y0'] + 0.07, HALL['y1'] - 0.07)]])

# ================================================================== the blast doors (moving parts)
def door_zone(n):
    return 'vest' if n.x < 0 else 'hall'


def leaf_body(p):
    return A['metal'] if math.floor((p.z - F) / 0.9) % 2 == 0 else (0.27, 0.31, 0.34)


leaves = {}
for side, (y0, y1, dy) in {'L': (52.5, 56.0, -3.6), 'R': (56.0, 59.5, 3.6)}.items():
    yc = (y0 + y1) / 2
    leaf = Baked(f'DOOR_leaf_{side}', M_DOOR, origin=(0.0, yc, F + 2.725))
    leaf.box((0.9, y1 - y0, 5.45), (0.0, yc, F + 2.725), leaf_body, door_zone, cell=0.45)
    # hazard chevrons: a band along the seam and one along the sill, finely cut so the stripes stay crisp
    band_y = y1 - 0.28 if side == 'L' else y0 + 0.28
    leaf.box((0.94, 0.56, 5.45), (0.0, band_y, F + 2.725), chevron, door_zone, cell=0.08, skip=('py', 'ny', 'nz'))
    leaf.box((0.94, y1 - y0 - 0.56, 0.45), (0.0, (y0 + y1 - (0.56 if side == 'L' else -0.56)) / 2, F + 0.225), chevron, door_zone,
             cell=0.08, skip=('nz', 'pz', 'py', 'ny'))
    for k in range(5):  # horizontal ribs on the vestibule face
        leaf.box((0.12, y1 - y0 - 0.3, 0.18), (-0.5, yc, F + 0.8 + k * 1.05), A['metal_dark'], door_zone, cell=0.3, skip=('px',))
    obj = leaf.finish()
    obj['open_dy'] = dy
    leaves[side] = obj

# the locking wheel: a ring with spokes and cogs, pivot at its centre, riding on the left leaf
WC = Vector((-0.53, 56.0, -9.2))
wheel = Baked('DOOR_wheel', M_DOOR, origin=WC)
SEG = 20
for i in range(SEG):
    ang = 2 * math.pi * i / SEG
    r = 1.05
    c = WC + Vector((0.0, math.cos(ang) * r, math.sin(ang) * r))
    # each ring segment: a small box (approximated as axis-aligned in y/z; the ring is coarse on purpose, cel style)
    wheel.box((0.12, 0.36, 0.36), tuple(c), A['amber'] if i % 2 == 0 else A['metal_dark'], 'vest', skip=('px',))
for i in range(4):
    ang = math.pi / 4 + i * math.pi / 2
    for k in range(1, 4):
        c = WC + Vector((0.0, math.cos(ang) * k * 0.27, math.sin(ang) * k * 0.27))
        wheel.box((0.1, 0.16, 0.16), tuple(c), A['metal'], 'vest', skip=('px',))
wheel.box((0.12, 0.44, 0.44), tuple(WC), A['metal_dark'], 'vest', skip=('px',))
wheel_obj = wheel.finish(parent=leaves['L'])
wheel_obj['spin_deg'] = 135.0

# the lever: pivot on the cabinet's face, handle up; the web turns it `pull_deg` about x toward the Engineer
LEVER = Vector((-2.8, 51.74, F + 1.2))
lever = Baked('DOOR_lever', M_DOOR, origin=LEVER)
lever.box((0.12, 0.08, 0.12), tuple(LEVER), A['metal_dark'], 'vest')
lever.box((0.05, 0.05, 0.4), (LEVER.x, LEVER.y + 0.05, LEVER.z + 0.22), A['metal'], 'vest')
lever.box((0.2, 0.075, 0.075), (LEVER.x, LEVER.y + 0.05, LEVER.z + 0.43), A['amber'], 'vest')
lever_obj = lever.finish()
lever_obj['pull_deg'] = -104.0
# Child marker on the grip: the web aims the Engineer's hand at it. It also keeps the pivot: the optimizer moves a
# childless mesh node when it quantizes the vertices.
empty('DOOR_grip', (0.0, 0.05, 0.43), under, parent=lever_obj, size=0.1)

# ================================================================== the guitar (an original shape), in six layers
# Local axes: x right, z up the neck, -y out of the face. Vertex colour is plain linear albedo: the web shades it.
M_GTR = baked_material('M_baked_under_guitar')
G_TEAL, G_WOOD, G_EDGE = (0.13, 0.33, 0.38), (0.33, 0.22, 0.14), (0.74, 0.62, 0.42)
G_BONE, G_BLACK, G_STEEL, G_EBONY = (0.82, 0.77, 0.66), (0.08, 0.08, 0.09), (0.66, 0.69, 0.70), (0.13, 0.10, 0.09)
G_COPPER, G_BOARD, G_AMBER = (0.72, 0.42, 0.22), (0.14, 0.32, 0.24), (0.86, 0.58, 0.22)


class Part:
    """One guitar layer: prisms, boxes and cylinders with flat vertex colours, in the guitar's own space."""

    def __init__(self, name, explode):
        self.name, self.explode = name, explode
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')

    def _paint(self, faces, rgb):
        c = (*_lin(rgb), 1.0)
        for f in faces:
            for loop in f.loops:
                loop[self.col] = c

    def prism(self, rings, colours, cap=None):
        """Rings of matching (x, z) outlines at depths y, front ring last; colours per band, `cap` for the front."""
        loops = [[self.bm.verts.new((x, y, z)) for x, z in outline] for outline, y in rings]
        n = len(loops[0])
        for band, (a, b) in enumerate(zip(loops, loops[1:])):
            faces = [self.bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])) for i in range(n)]
            self._paint(faces, colours[band])
        self._paint([self.bm.faces.new(loops[-1])], cap or colours[-1])
        self._paint([self.bm.faces.new(list(reversed(loops[0])))], colours[0])

    def box(self, size, center, rgb, turn=0.0):
        """`turn` in degrees about the face normal (y)."""
        made = bmesh.ops.create_cube(self.bm, size=1.0)['verts']
        bmesh.ops.scale(self.bm, vec=Vector(size), verts=made)
        if turn:
            bmesh.ops.rotate(self.bm, cent=Vector(), matrix=Matrix.Rotation(math.radians(turn), 3, 'Y'), verts=made)
        bmesh.ops.translate(self.bm, vec=Vector(center), verts=made)
        self._paint({f for v in made for f in v.link_faces}, rgb)

    def disc(self, r, depth, center, rgb, segments=14):
        """Cylinder along y (a knob, pot or screw)."""
        made = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=segments, radius1=r, radius2=r, depth=depth)['verts']
        bmesh.ops.rotate(self.bm, cent=Vector(), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'), verts=made)
        bmesh.ops.translate(self.bm, vec=Vector(center), verts=made)
        self._paint({f for v in made for f in v.link_faces}, rgb)

    def bar(self, a, b, r, rgb):
        """Thin square bar from a to b (a string or a wire)."""
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        side = d.cross(Vector((0, 1, 0))).normalized() * r
        up = d.cross(side).normalized() * r
        ends = [[self.bm.verts.new(q + side * i + up * j) for i, j in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for q in (a, b)]
        faces = [self.bm.faces.new((ends[0][i], ends[0][(i + 1) % 4], ends[1][(i + 1) % 4], ends[1][i])) for i in range(4)]
        faces += [self.bm.faces.new(ends[0]), self.bm.faces.new(ends[1])]
        self._paint(faces, rgb)

    def finish(self, parent):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        old = bpy.data.meshes.get(self.name)
        if old:
            bpy.data.meshes.remove(old)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.materials.append(M_GTR)
        mesh.color_attributes.active_color = mesh.color_attributes['Col']
        obj = bpy.data.objects.new(self.name, mesh)
        under.objects.link(obj)
        obj.parent = parent
        obj['explode'] = self.explode
        return obj


def rounded(points, k=0.32, steps=3):
    """Polygon with every corner cut by a small curve: k is the share of each edge the curve uses."""
    out = []
    n = len(points)
    for i, p in enumerate(points):
        p, a, b = Vector(p), Vector(points[i - 1]), Vector(points[(i + 1) % n])
        start, end = p.lerp(a, k), p.lerp(b, k)
        for j in range(steps + 1):
            t = j / steps
            q = start * (1 - t) ** 2 + p * 2 * t * (1 - t) + end * t ** 2
            out.append((q.x, q.y))
    return out


def inset(outline, d):
    """Moves an outline inward by roughly d (along the vertex normals of a counter-clockwise outline)."""
    out = []
    n = len(outline)
    for i in range(n):
        a, b = Vector(outline[i - 1]), Vector(outline[(i + 1) % n])
        t = (b - a).normalized()
        out.append((outline[i][0] - t.y * d, outline[i][1] + t.x * d))
    return out


BODY = rounded([(0.036, 0.112), (0.062, 0.098), (0.128, 0.178), (0.134, 0.058), (0.176, -0.058), (0.166, -0.172), (0.062, -0.226),
                (0.0, -0.196), (-0.086, -0.236), (-0.182, -0.15), (-0.17, -0.02), (-0.12, 0.06), (-0.162, 0.216), (-0.06, 0.118), (-0.036, 0.112)])
NUT_Z, BRIDGE_Z = 0.528, -0.12
SPREAD = [(-0.5 + k / 5) for k in range(6)]  # string positions across the neck, -0.5..0.5

root = empty('GTR_root', tuple(GUITAR), under, display='ARROWS', size=0.2)
root.rotation_euler = (math.radians(-7), 0.0, math.radians(90))  # face to the doorway (+x), leaning back on its stand

body = Part('GTR_body', 0.0)
body.prism([(inset(BODY, 0.007), 0.0), (BODY, -0.007), (BODY, -0.034), (inset(BODY, 0.009), -0.042)], [G_WOOD, G_WOOD, G_EDGE], cap=G_TEAL)
body.prism([(rounded([(0.033, 0.106), (0.033, 0.02), (-0.033, 0.02), (-0.033, 0.106)][::-1], 0.15), -0.0415), (rounded([(0.033, 0.106), (0.033, 0.02), (-0.033, 0.02), (-0.033, 0.106)][::-1], 0.15), -0.0424)], [G_WOOD])
for z in (-0.005, -0.078):  # pickup routes
    body.box((0.086, 0.001, 0.046), (0, -0.0422, z), G_EBONY)
body.prism([(rounded([(0.05, -0.02), (0.14, -0.05), (0.145, -0.17), (0.07, -0.18)][::-1], 0.25), -0.0415), (rounded([(0.05, -0.02), (0.14, -0.05), (0.145, -0.17), (0.07, -0.18)][::-1], 0.25), -0.0424)], [G_EBONY])
for x, z in ((-0.152, 0.2), (0.0, -0.194)):  # strap buttons
    body.disc(0.006, 0.02, (x, -0.02, z), G_STEEL, 8)

elec = Part('GTR_electronics', 0.17)
elec.prism([(rounded([(0.056, -0.028), (0.134, -0.054), (0.138, -0.164), (0.076, -0.173)][::-1], 0.2), -0.02), (rounded([(0.056, -0.028), (0.134, -0.054), (0.138, -0.164), (0.076, -0.173)][::-1], 0.2), -0.023)], [G_BOARD])
for x, z in ((0.108, -0.072), (0.116, -0.112), (0.108, -0.15)):
    elec.disc(0.013, 0.011, (x, -0.029, z), G_COPPER)
    elec.disc(0.0045, 0.012, (x, -0.04, z), G_STEEL, 8)
elec.box((0.016, 0.012, 0.05), (0.075, -0.03, -0.075), G_STEEL, 12)
elec.box((0.012, 0.01, 0.026), (0.085, -0.028, -0.13), G_AMBER, -20)
elec.box((0.022, 0.01, 0.014), (0.088, -0.028, -0.158), G_AMBER)
elec.disc(0.01, 0.02, (0.152, -0.028, -0.135), G_STEEL, 10)
for (a, b), rgb in (((((0.075, -0.034, -0.05), (0.02, -0.034, -0.005))), (0.75, 0.2, 0.12)), ((((0.07, -0.034, -0.095), (0.02, -0.034, -0.078))), G_BONE),
                    ((((0.108, -0.036, -0.085), (0.116, -0.036, -0.1))), G_AMBER), ((((0.116, -0.036, -0.124), (0.108, -0.036, -0.138))), G_AMBER),
                    ((((0.116, -0.034, -0.15), (0.146, -0.03, -0.137))), (0.75, 0.2, 0.12))):
    elec.bar(a, b, 0.0014, rgb)

neck = Part('GTR_neck', 0.31)
neck.prism([([(-0.0205, NUT_Z), (0.0205, NUT_Z), (0.0275, 0.024), (-0.0275, 0.024)][::-1], -0.028),
            ([(-0.0215, NUT_Z), (0.0215, NUT_Z), (0.0285, 0.022), (-0.0285, 0.022)][::-1], -0.047)], [G_WOOD])
neck.prism([([(-0.0215, NUT_Z), (0.0215, NUT_Z), (0.0285, 0.045), (-0.0285, 0.045)][::-1], -0.047),
            ([(-0.021, NUT_Z), (0.021, NUT_Z), (0.028, 0.045), (-0.028, 0.045)][::-1], -0.052)], [G_EBONY])
SCALE = NUT_Z - BRIDGE_Z
for n in range(1, 23):
    z = NUT_Z - SCALE * (1 - 2 ** (-n / 12))
    w = 0.042 + 0.014 * (NUT_Z - z) / (NUT_Z - 0.045)
    neck.box((w, 0.0016, 0.0022), (0, -0.0526, z), G_STEEL)
    if n in (3, 5, 7, 9, 12, 15, 17, 19, 21):
        mid = z + (NUT_Z - SCALE * (1 - 2 ** (-(n - 1) / 12)) - z) / 2
        for x in ((-0.009, 0.009) if n == 12 else (0,)):
            neck.box((0.006, 0.001, 0.006), (x, -0.0523, mid), G_AMBER, 45)
neck.box((0.043, 0.008, 0.005), (0, -0.052, NUT_Z + 0.001), G_BONE)
HEAD = rounded([(-0.021, NUT_Z), (0.021, NUT_Z), (0.044, 0.56), (0.036, 0.655), (0.052, 0.725), (-0.012, 0.692), (-0.048, 0.7), (-0.038, 0.57)], 0.2, 2)
neck.prism([(HEAD, -0.026), (HEAD, -0.036), (inset(HEAD, 0.003), -0.039)], [G_WOOD, G_EDGE], cap=G_TEAL)
TUNERS = [(-0.026, 0.572), (-0.028, 0.614), (-0.031, 0.656), (0.03, 0.656), (0.029, 0.614), (0.029, 0.572)]
for x, z in TUNERS:
    neck.disc(0.0045, 0.012, (x, -0.044, z), G_STEEL, 8)
    neck.box((0.02, 0.008, 0.012), (x + (0.027 if x > 0 else -0.027), -0.031, z), G_STEEL)

guard = Part('GTR_guard', 0.44)
GUARD = rounded([(0.044, 0.098), (-0.044, 0.098), (-0.104, 0.024), (-0.108, -0.07), (-0.055, -0.108), (0.03, -0.112), (0.074, -0.19), (0.143, -0.172), (0.147, -0.05), (0.078, 0.022)], 0.26)
guard.prism([(GUARD, -0.0428), (GUARD, -0.0445), (inset(GUARD, 0.0025), -0.0462)], [G_BLACK, G_BONE], cap=G_BONE)
for x, z in ((0.108, -0.072), (0.116, -0.112), (0.108, -0.15)):
    guard.disc(0.0125, 0.012, (x, -0.053, z), G_BLACK, 16)
    guard.box((0.002, 0.0015, 0.01), (x, -0.0595, z + 0.005), G_AMBER)
guard.box((0.005, 0.016, 0.005), (0.075, -0.053, -0.05), G_STEEL)
for x, z in ((-0.038, 0.09), (-0.098, 0.018), (-0.1, -0.064), (0.024, -0.105), (0.078, -0.182), (0.136, -0.166), (0.139, -0.052), (0.074, 0.014)):
    guard.disc(0.003, 0.002, (x, -0.0466, z), G_STEEL, 6)

pick = Part('GTR_pickups', 0.58)
for z in (-0.005, -0.078):
    pick.box((0.082, 0.004, 0.042), (0, -0.0475, z), G_EDGE)
    pick.box((0.072, 0.009, 0.034), (0, -0.0535, z), G_BLACK)
    for k in SPREAD:
        for dz in (-0.0085, 0.0085):
            pick.disc(0.0026, 0.002, (k * 0.054, -0.0586, z + dz), G_STEEL, 6)
pick.box((0.084, 0.006, 0.034), (0, -0.0475, BRIDGE_Z - 0.004), G_STEEL)
for k in SPREAD:
    pick.box((0.009, 0.009, 0.02), (k * 0.054, -0.055, BRIDGE_Z), G_COPPER)

wire = Part('GTR_strings', 0.74)
for i, k in enumerate(SPREAD):
    r = 0.0017 - i * 0.00014
    nut, saddle = (k * 0.034, -0.0575, NUT_Z), (k * 0.054, -0.0615, BRIDGE_Z)
    tx, tz = TUNERS[i]
    wire.bar((tx, -0.049, tz), nut, r, G_STEEL if i > 2 else G_EDGE)
    wire.bar(nut, saddle, r, G_STEEL if i > 2 else G_EDGE)
    wire.bar(saddle, (k * 0.054, -0.05, BRIDGE_Z - 0.018), r, G_STEEL if i > 2 else G_EDGE)

for part in (wire, pick, guard, neck, elec, body):
    part.finish(root)

# ================================================================== the parked car (TRAIN_car_00, animated in M3b)
TC = Vector((16.4, 85.0, -11.1))
car = Baked('TRAIN_car_00', M_TRAIN, origin=TC)


def car_albedo(p):
    if -11.0 <= p.z <= -10.1:
        frac = (p.y - (TC.y - 11)) % 2.2
        return A['train_glass'] if 0.3 < frac < 1.9 else A['train_band']
    if -11.25 <= p.z < -11.0:
        return A['train_band']
    return A['train']


car.box((4.2, 22.0, 3.5), (16.4, 85.0, -11.1), car_albedo, 'hall', cell=0.35)
for y in (77.0, 93.0):  # bogies
    car.box((2.8, 3.0, 0.5), (16.4, y, -13.0), A['metal_dark'], 'hall', skip=('nz',))
car.finish()

# ================================================================== markers
def shot(name, keys):
    for i, (beat, fov, eye, target) in enumerate(keys):
        cam = empty(f'CAM_{name}_{i:02d}', eye, under, display='CONE', size=0.4, fov=float(fov), beat=float(beat))
        cam.rotation_euler = look_at_rotation(eye, target)
        empty(f'TGT_{name}_{i:02d}', target, under, size=0.3)


# One continuous shot, keyed by story beat: down the ladder (0–1) → the corridor frames the doors → into the
# vestibule's north corner to watch the Engineer pull the lever and the doors part (2–3) → through the gap → crane up
# and back over the whole station (4.3) → the five terminals (5–9) → the Engineer's doorway (10) → his guitar, layer by
# layer (11–17) → out (18).
shot('under', [
    (0.0, 40, (-8.5, 55.6, 1.8), (-8.5, 56.4, -12.0)),
    (0.6, 42, (-8.75, 55.55, -6.5), (-8.5, 56.1, -12.0)),
    (1.0, 42, (-8.55, 55.85, -10.3), (-5.0, 56.0, -10.6)),
    (1.5, 42, (-6.2, 56.0, -10.45), (0.0, 56.0, -9.4)),
    (1.85, 48, (-3.2, 56.8, -10.35), (-0.8, 54.0, -9.7)),
    (2.2, 50, (-3.2, 59.3, -10.45), (-1.5, 53.0, -9.95)),
    (3.0, 50, (-3.1, 59.1, -10.35), (-0.9, 53.6, -9.5)),
    (3.4, 46, (-1.7, 57.3, -10.2), (7.0, 59.5, -9.9)),
    (3.7, 44, (2.2, 56.0, -10.0), (12.0, 72.0, -10.9)),
    (4.3, 42, (8.2, 40.5, -6.9), (10.5, 80.0, -10.6)),
    *[(5.0 + i, 40, (5.0, y - 3.0, -10.3), (3.75, y + 1.4, -10.75)) for i, y in enumerate(TERMINAL_Y)],
    (10.0, 42, (4.6, 91.0, -10.3), (-2.4, 94.2, -10.6)),
    (10.5, 42, (0.9, 93.5, -10.35), (-4.4, 94.2, -10.6)),
    (11.0, 40, (-2.1, 93.3, -10.7), (-4.3, 94.05, -10.95)),
    (14.0, 40, (-2.2, 92.75, -10.5), (-4.1, 94.0, -10.95)),
    (17.0, 40, (-2.1, 93.5, -10.65), (-4.2, 94.1, -10.95)),
    (18.0, 42, (0.0, 93.5, -10.45), (-4.4, 92.8, -10.85)),
])


# the Engineer: off the ladder → hatch → corridor → the lever (he waits there until the doors are open) → through them →
# up the platform ahead of the visitor → his room, where he stands back from the guitar
def route(keys):
    for i, (beat, until, p) in enumerate(keys):
        empty(f'PATH_under_{i:02d}', p, under, display='SPHERE', size=0.15, beat=float(beat), until=float(until))


route([
    (0.0, 0.0, (-8.5, 56.7, -9.0)), (0.3, 0.3, (-8.5, 56.65, F)), (0.42, 0.42, (-8.1, 56.05, F)), (0.8, 0.8, (-6.6, 56.0, F)),
    (1.15, 1.15, (-4.3, 55.95, F)), (1.35, 1.35, (-3.3, 55.2, F)), (1.7, 2.9, (-2.58, 52.42, F)), (3.1, 3.1, (-1.9, 55.2, F)), (3.4, 3.4, (1.6, 56.6, F)),
    (4.3, 4.3, (6.0, 62.5, F)), (5.0, 5.0, (6.1, 67.0, F)), (8.0, 8.0, (6.0, 87.0, F)), (8.7, 8.7, (3.6, 92.6, F)),
    (9.4, 9.4, (0.4, 93.5, F)), (10.0, 10.0, (-2.4, 92.3, F)), (10.6, 99.0, (-4.5, 91.25, F)),
])
for y, sid in zip(TERMINAL_Y, SKILL_IDS):
    # the screen's centre, just proud of the glass; the web draws the readout there, turned by `yaw` degrees
    empty(f'HOT_terminal_{sid}', (*screen_at(y, 0.158), F + 1.13), under, display='SPHERE', size=0.2, skill=sid, yaw=CRT_YAW)
empty('HOT_door_panel', (-2.8, 51.7, F + 1.2), under, display='SPHERE', size=0.2)
empty('HOT_room_door', (0.6, 93.5, F + 1.6), under, display='SPHERE', size=0.25)
for i, (p, color, intensity, distance, flicker) in enumerate([
        ((-0.85, 51.85, -6.25), HAZARD, 4.0, 6.0, 0.0), ((-0.85, 60.15, -6.25), HAZARD, 4.0, 6.0, 0.0),
        ((-2.3, 58.0, -5.75), COOL, 3.0, 6.0, 0.7), ((-2.6, 93.4, -9.6), WARM, 5.0, 6.0, 0.05),
        ((-5.7, 56.0, -9.4), COOL, 2.5, 4.0, 0.0), ((-7.75, 56.0, -6.6), EMERGENCY, 3.0, 5.0, 0.1),
        ((5.0, 62.0, -6.2), COOL, 6.0, 9.0, 0.0), ((5.0, 78.0, -6.2), COOL, 6.0, 9.0, 0.0), ((3.0, 92.0, -7.0), COOL, 5.0, 8.0, 0.2)]):
    empty(f'LGT_under_{i:02d}', p, under, display='SPHERE', size=0.2, color=list(color), intensity=intensity, distance=distance, flicker=flicker)
empty('FX_fog_under', (9.0, 65.0, -8.0), under, display='CUBE', scale=(12, 36, 5))
for i, (x, y) in enumerate(((6.5, 63.0), (9.5, 77.0), (4.5, 90.0))):  # drips over the wet patches
    empty(f'FX_drip_{i:02d}', (x, y, H['top'] - 0.1), under, display='SINGLE_ARROW', size=0.3)

tris = sum(len(o.data.polygons) * 2 for o in under.objects if o.type == 'MESH')
print(f'build_underground: {len([o for o in under.objects if o.type == "MESH"])} meshes, ~{tris} triangles, {len(LIGHTS)} baked lights')
