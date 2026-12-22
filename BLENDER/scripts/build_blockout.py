"""AFTER THE FALL: Dead City graybox blockout (Blender 5.3).

Builds three exportable collections plus a Blender-only preview rig:
  ATF_ENV       street, buildings, megastructures, props, shaft, and every marker
  ATF_MACHINE   ACTOR_machine with sensor head `machine_sensor` and action 'scan'
  ATF_ENGINEER  ACTOR_engineer proxy with action 'walk'
  ATF_PREVIEW   Blender lights, world and camera, used for look checks only (never exported)

Run inside Blender (MCP or `blender -b -P`): exec this file. Idempotent.
Contract: docs/pipeline.md. Blender +Y = down the street (glTF -Z).
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib  # noqa: E402

import common  # noqa: E402

importlib.reload(common)
from common import PALETTE as P  # noqa: E402
from common import box, cone, empty, fresh_collection, look_at_rotation, material, plane, purge_orphans, seeded, sphere  # noqa: E402

FPS = 30

# Remove the factory default objects if they are still around.
for default_name in ('Cube', 'Light', 'Camera'):
    obj = bpy.data.objects.get(default_name)
    if obj is not None and {c.name for c in obj.users_collection} <= {'Collection', bpy.context.scene.collection.name}:
        bpy.data.objects.remove(obj, do_unlink=True)
default_col = bpy.data.collections.get('Collection')
if default_col is not None and not default_col.objects and not default_col.children:
    bpy.data.collections.remove(default_col)

env = fresh_collection('ATF_ENV')
machine_col = fresh_collection('ATF_MACHINE')
engineer_col = fresh_collection('ATF_ENGINEER')
preview = fresh_collection('ATF_PREVIEW')
purge_orphans()

scene = bpy.context.scene
scene.render.fps = FPS
scene.frame_start, scene.frame_end = 1, 240

# ------------------------------------------------------------------ materials
M = {
    'asphalt': material('M_baked_asphalt', (0.10, 0.14, 0.16), roughness=0.35),
    'concrete': material('M_baked_concrete', (0.22, 0.30, 0.33)),
    'concrete_dark': material('M_baked_concrete_dark', (0.13, 0.19, 0.22)),
    'tower': material('M_baked_tower', (0.16, 0.25, 0.29)),
    'shutter': material('M_baked_shutter', (0.30, 0.36, 0.37), metallic=0.4, roughness=0.6),
    'sign': material('M_baked_signboard', (0.36, 0.40, 0.39)),
    'awning': material('M_baked_awning', (0.33, 0.24, 0.20)),
    'vehicle': material('M_toon_vehicle', (0.24, 0.31, 0.33), metallic=0.3, roughness=0.5),
    'debris': material('M_baked_debris', (0.18, 0.22, 0.23)),
    'pole': material('M_toon_pole', (0.15, 0.20, 0.22), metallic=0.6, roughness=0.5),
    'machine': material('M_toon_machine_armour', (0.27, 0.33, 0.34), metallic=0.5, roughness=0.55),
    'machine_dark': material('M_toon_machine_tracks', (0.10, 0.12, 0.13), metallic=0.4, roughness=0.7),
    'coat': material('M_toon_engineer_coat', (0.33, 0.42, 0.47)),
    'skin': material('M_toon_engineer_skin', (0.78, 0.62, 0.50)),
    'hair': material('M_toon_engineer_hair', (0.06, 0.06, 0.07)),
    'gear': material('M_toon_engineer_gear', (0.28, 0.22, 0.16)),
    'window': material('M_emit_window_amber', P['amber'], emission=P['amber'], emission_strength=4.0),
    'lens': material('M_emit_lens_amber', P['amber'], emission=(1.0, 0.70, 0.35), emission_strength=12.0),
    'shaft': material('M_baked_shaft_dark', (0.03, 0.05, 0.06)),
}

rng = seeded(1994)

# ---------------------------------------------------------------- street base
STREET_Y0, STREET_Y1 = -44.0, 130.0
street_len = STREET_Y1 - STREET_Y0
plane('GROUND_street', 14.0, street_len, (0, (STREET_Y0 + STREET_Y1) / 2, 0), env, M['asphalt'])
# Kerb lines
box('kerb_L', (0.25, street_len, 0.16), (-7.0, (STREET_Y0 + STREET_Y1) / 2, 0.08), env, M['concrete'])
box('kerb_R', (0.25, street_len, 0.16), (7.0, (STREET_Y0 + STREET_Y1) / 2, 0.08), env, M['concrete'])

# Sidewalks, with the maintenance-shaft opening cut into the left one at y 55..57, x -9.5..-7.5
SHAFT = (-8.5, 56.0)
box('sidewalk_R', (3.0, street_len, 0.15), (8.5, (STREET_Y0 + STREET_Y1) / 2, 0.075), env, M['concrete'])
box('sidewalk_L_a', (3.0, 55.0 - STREET_Y0, 0.15), (-8.5, (STREET_Y0 + 55.0) / 2, 0.075), env, M['concrete'])
box('sidewalk_L_b', (3.0, STREET_Y1 - 57.0, 0.15), (-8.5, (57.0 + STREET_Y1) / 2, 0.075), env, M['concrete'])
box('sidewalk_L_c', (0.5, 2.0, 0.15), (-9.75, 56.0, 0.075), env, M['concrete'])
box('sidewalk_L_d', (0.5, 2.0, 0.15), (-7.25, 56.0, 0.075), env, M['concrete'])

# Maintenance shaft: four walls dropping 12 m, rungs, railing, an open hatch
sx, sy = SHAFT
for i, (dx, dy, w, d) in enumerate([(-1.05, 0, 0.1, 2.2), (1.05, 0, 0.1, 2.2), (0, -1.05, 2.2, 0.1), (0, 1.05, 2.2, 0.1)]):
    if i == 1:
        # East wall: the service hatch into the Underground corridor at the bottom (y -0.7..0.7, 2.35 m tall;
        # build_underground.py frames it from the corridor side).
        box('shaft_wall_1', (w, d, 9.6), (sx + dx, sy + dy, -4.8), env, M['shaft'])
        for k, oy in enumerate((-0.9, 0.9)):
            box(f'shaft_wall_1_jamb_{k}', (w, 0.4, 2.4), (sx + dx, sy + oy, -10.8), env, M['shaft'])
        continue
    box(f'shaft_wall_{i}', (w, d, 12.0), (sx + dx, sy + dy, -6.0), env, M['shaft'])
box('shaft_floor', (2.0, 2.0, 0.1), (sx, sy, -12.0), env, M['shaft'])
for k in range(10):
    box(f'shaft_rung_{k:02d}', (0.5, 0.06, 0.06), (sx, sy + 0.95, -0.6 - k * 1.1), env, M['pole'])
for k, (dx, dy) in enumerate([(-1.1, -1.1), (1.1, -1.1), (-1.1, 1.1), (1.1, 1.1)]):
    box(f'shaft_post_{k}', (0.06, 0.06, 1.1), (sx + dx, sy + dy, 0.7), env, M['pole'])
box('shaft_rail_front', (2.2, 0.05, 0.05), (sx, sy - 1.1, 1.2), env, M['pole'])
# The back rail stops either side of the ladder (rungs on the back wall): the Engineer's way down.
for k, dx in enumerate((-0.8, 0.8)):
    box(f'shaft_rail_back_{k}', (0.6, 0.05, 0.05), (sx + dx, sy + 1.1, 1.2), env, M['pole'])
    box(f'shaft_post_gap_{k}', (0.06, 0.06, 1.1), (sx + dx * 0.625, sy + 1.1, 0.7), env, M['pole'])
box('shaft_hatch', (2.0, 2.0, 0.08), (sx + 1.6, sy - 0.2, 0.9), env, M['shutter'], rot=(0, -62, 8))

# --------------------------------------------------------- street-side blocks
def street_block(side: int, y0: float, length: float, height: float, idx: int, shopfront: bool):
    """side = -1 for left (x<0), +1 for right."""
    depth = rng.uniform(12, 18)
    x_face = 10.0 * side
    cx = x_face + side * depth / 2
    cy = y0 + length / 2
    name = f'bldg_{"L" if side < 0 else "R"}_{idx:02d}'
    box(name, (depth, length - 0.6, height), (cx, cy, height / 2), env, M['concrete_dark'] if idx % 3 == 0 else M['concrete'])
    # floor-band ledges
    for f in range(1, int(height // 3.6)):
        if rng.random() < 0.35:
            box(f'{name}_ledge_{f:02d}', (0.35, length - 0.8, 0.18), (x_face + side * 0.1, cy, f * 3.6), env, M['concrete'])
    # lit windows (amber is precious)
    for f in range(1, int(height // 3.6)):
        for w in range(int((length - 1) // 2.4)):
            if rng.random() < 0.045:
                wy = y0 + 1.2 + w * 2.4
                box(f'{name}_win_{f:02d}_{w:02d}', (0.06, 1.1, 1.4), (x_face + side * -0.02, wy, f * 3.6 + 1.6), env, M['window'])
    # ruined top
    if rng.random() < 0.5:
        box(f'{name}_ruin', (depth * 0.6, length * 0.4, rng.uniform(2, 6)), (cx + side * rng.uniform(-2, 2), cy + rng.uniform(-2, 2), height + 1.5), env, M['concrete_dark'], rot=(rng.uniform(-8, 8), rng.uniform(-8, 8), 0))
    if shopfront:
        box(f'{name}_shutter', (0.12, length - 1.6, 3.0), (x_face + side * -0.06, cy, 1.6), env, M['shutter'])
        box(f'{name}_awning', (1.8, length - 1.2, 0.08), (x_face - side * 0.8, cy, 3.5), env, M['awning'], rot=(0, -side * 14, 0))
        box(f'{name}_sign', (0.15, min(4.0, length - 2), 0.9), (x_face - side * 0.12, cy, 4.4), env, M['sign'])
        if rng.random() < 0.4:
            box(f'{name}_shopglow', (0.05, 1.6, 1.8), (x_face - side * 0.1, cy + 1.2, 1.4), env, M['window'])


for side in (-1, 1):
    y, idx = STREET_Y0, 0
    while y < STREET_Y1:
        length = rng.uniform(8, 16)
        far = y > 60
        height = rng.uniform(14, 34) if not far else rng.uniform(24, 60)
        street_block(side, y, length, height, idx, shopfront=(y < 48))
        y += length
        idx += 1

# Collapsed overpass across the street
box('overpass_deck_a', (16.0, 6.0, 1.2), (-5.0, 72.0, 15.0), env, M['concrete'], rot=(0, 9, 0))
box('overpass_deck_b', (12.0, 6.0, 1.2), (9.0, 72.5, 9.5), env, M['concrete_dark'], rot=(0, 38, 4))
box('overpass_pier_L', (1.6, 1.6, 15.0), (-11.0, 72.0, 7.5), env, M['concrete_dark'])

# ------------------------------------------------------- ruined skybridge (opening fly-through)
# A glazed footbridge between the first two blocks, behind the Stage 01 camera. The `world` crane drops to
# window height and flies through bay 2 (x -5..-2.5), whose panes are gone on both faces; jagged shards cling
# to its frame. Roof partly collapsed over bay 6. Boxes reuse the shared unit cubes (GPU-instanced on the web);
# shards are own meshes, joined by the export-time merge.
M['bridge_glass'] = material('M_toon_bridge_glass', (0.07, 0.13, 0.15), metallic=0.6, roughness=0.2)
BRIDGE_Y, BRIDGE_D = -41.0, 2.8              # centre and depth: faces at y -42.4 (crane side) and -39.6
DECK_Z, SILL_Z, HEAD_Z, ROOF_Z = 3.0, 3.9, 6.3, 6.8   # deck underside, window sill, window head, roof underside
BAY = 2.5
BROKEN_BAY = 2                              # bay b spans x -10+2.5b .. -7.5+2.5b: bay 2 = -5.0..-2.5, centre -3.75 (the camera's way in)
FACES = ((-1, BRIDGE_Y - BRIDGE_D / 2), (1, BRIDGE_Y + BRIDGE_D / 2))


def shard(name, pts, y, thickness=0.03, tilt=0.0):
    """Thin triangular glass prism in the XZ plane at y (pts = three (x, z) corners), tilted a few degrees
    about X through its own centre so it stays on the frame."""
    cx, cz = sum(p[0] for p in pts) / 3, sum(p[1] for p in pts) / 3
    bm = bmesh.new()
    front = [bm.verts.new((x - cx, -thickness / 2, z - cz)) for x, z in pts]
    back = [bm.verts.new((x - cx, thickness / 2, z - cz)) for x, z in pts]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(3):
        j = (i + 1) % 3
        bm.faces.new((front[i], front[j], back[j], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = common.mesh_from_bmesh(name, bm, M['bridge_glass'], env, loc=(cx, y, cz), rot=(tilt, 0, 0))
    for poly in obj.data.polygons:
        poly.use_smooth = False
    return obj


span = 20.6  # facade to facade (|x| = 10) plus 0.3 m into each block
box('bridge_deck', (span, BRIDGE_D + 0.4, 0.4), (0, BRIDGE_Y, DECK_Z + 0.2), env, M['concrete'])
box('bridge_deck_lip', (span, 0.3, 0.25), (0, BRIDGE_Y - BRIDGE_D / 2 - 0.2, DECK_Z + 0.05), env, M['concrete_dark'])
for k, (side, fy) in enumerate(FACES):
    inner = fy - side * 0.1
    box(f'bridge_parapet_{k}', (span, 0.2, SILL_Z - DECK_Z - 0.4), (0, inner, (DECK_Z + 0.4 + SILL_Z) / 2), env, M['concrete'])
    box(f'bridge_header_{k}', (span, 0.2, ROOF_Z - HEAD_Z), (0, inner, (HEAD_Z + ROOF_Z) / 2), env, M['concrete'])
    for m in range(9):
        box(f'bridge_mullion_{k}_{m}', (0.18, 0.22, HEAD_Z - SILL_Z), (-10.0 + m * BAY, inner, (SILL_Z + HEAD_Z) / 2), env, M['pole'])
    for b in range(8):
        if b == BROKEN_BAY:
            continue
        box(f'bridge_pane_{k}_{b}', (BAY - 0.18, 0.04, HEAD_Z - SILL_Z), (-10.0 + (b + 0.5) * BAY, inner, (SILL_Z + HEAD_Z) / 2), env, M['bridge_glass'])
# Roof: two slabs either side of a collapsed bay, the fallen piece leaning inside, rebar at the break
box('bridge_roof_a', (14.9, BRIDGE_D + 0.4, 0.45), (-2.85, BRIDGE_Y, ROOF_Z + 0.225), env, M['concrete'])
box('bridge_roof_b', (2.9, BRIDGE_D + 0.4, 0.45), (8.85, BRIDGE_Y, ROOF_Z + 0.225), env, M['concrete'])
box('bridge_roof_fallen', (3.6, BRIDGE_D - 0.5, 0.3), (6.0, BRIDGE_Y, 5.1), env, M['concrete_dark'], rot=(3, 64, 0))
for r, (x, ry, tilt) in enumerate(((4.65, -0.8, 25), (4.65, 0.4, 40), (7.35, -0.3, -30))):
    box(f'bridge_rebar_{r}', (0.04, 0.04, 0.9), (x, BRIDGE_Y + ry, ROOF_Z + 0.3), env, M['pole'], rot=(0, tilt, 0))
# Broken bay: no glass, jagged shards on the frame (kept >= 0.35 m from the opening's centre line)
x0, x1 = -10.0 + BROKEN_BAY * BAY + 0.09, -10.0 + (BROKEN_BAY + 1) * BAY - 0.09   # opening -4.91 .. -2.59
SHARDS = (
    [(x0, SILL_Z), (x0 + 0.46, SILL_Z), (x0, SILL_Z + 0.45)],
    [(x0 + 0.5, HEAD_Z), (x0 + 1.0, HEAD_Z), (x0 + 0.72, HEAD_Z - 0.48)],
    [(x1, SILL_Z + 0.7), (x1, SILL_Z + 1.6), (x1 - 0.36, SILL_Z + 1.1)],
    [(x1 - 0.6, SILL_Z), (x1, SILL_Z), (x1, SILL_Z + 0.4)],
    [(x1, HEAD_Z), (x1 - 0.45, HEAD_Z), (x1, HEAD_Z - 0.36)],
    [(x0, HEAD_Z), (x0 + 0.3, HEAD_Z), (x0, HEAD_Z - 0.55)],
)
for k, (side, fy) in enumerate(FACES):
    inner = fy - side * 0.1
    for s, pts in enumerate(SHARDS):
        if k == 1:  # the far face breaks in a different pattern: mirror it across the bay centre
            cx = (x0 + x1) / 2
            pts = [(2 * cx - x, z) for x, z in pts]
        if (k, s) in {(1, 1), (0, 4)}:
            continue
        shard(f'bridge_shard_{k}_{s}', pts, inner, tilt=side * (4 + 3 * s % 5))
# Glass on the deck under the broken bay, and some rubble along the parapets (all below z 3.7)
for g, (x, dy, rz) in enumerate(((-4.3, -0.8, 20), (-3.4, -1.0, 75), (-3.9, -0.4, 140), (-2.9, 0.6, 210), (-4.6, 0.9, 300))):
    pts = [(-0.22, -0.12), (0.2, -0.08), (0.02, 0.18)]
    bm = bmesh.new()
    verts = [bm.verts.new((px, py, 0.0)) for px, py in pts]
    bm.faces.new(verts)
    common.mesh_from_bmesh(f'bridge_glass_bit_{g}', bm, M['bridge_glass'], env, loc=(x, BRIDGE_Y + dy, DECK_Z + 0.415), rot=(0, 0, rz))
for d, (x, dy, s, rz) in enumerate(((-8.2, -0.9, 0.55, 15), (-6.9, 1.0, 0.4, 60), (1.4, -0.95, 0.5, 35), (3.1, 0.9, 0.7, 80), (8.6, 0.6, 0.6, 10))):
    box(f'bridge_rubble_{d}', (s, s * 0.8, s * 0.5), (x, BRIDGE_Y + dy, DECK_Z + 0.4 + s * 0.2), env, M['debris'], rot=(0, 0, rz))

# The first blocks' shopfront awnings and signs would poke through the bridge ends: drop the ones inside it.
BRIDGE_BOX = ((-10.4, 10.4), (BRIDGE_Y - BRIDGE_D / 2 - 0.4, BRIDGE_Y + BRIDGE_D / 2 + 0.4), (DECK_Z - 0.2, ROOF_Z + 0.6))
bpy.context.view_layer.update()
for o in [o for o in env.objects if o.name.startswith('bldg_') and o.name.endswith(('_awning', '_sign', '_shopglow'))]:
    corners = [o.matrix_world @ Vector(c) for c in o.bound_box]
    if all(min(c[i] for c in corners) < BRIDGE_BOX[i][1] and max(c[i] for c in corners) > BRIDGE_BOX[i][0] for i in range(3)):
        print('skybridge: removed', o.name)
        bpy.data.objects.remove(o, do_unlink=True)

# ------------------------------------------------------------- megastructures
for t in range(14):
    x = rng.uniform(-160, 160)
    y = rng.uniform(170, 430)
    h = rng.uniform(120, 380)
    w = rng.uniform(24, 60)
    box(f'tower_{t:02d}', (w, w * rng.uniform(0.7, 1.3), h), (x, y, h / 2), env, M['tower'])
    if rng.random() < 0.5:  # broken crown
        box(f'tower_{t:02d}_crown', (w * 0.5, w * 0.4, h * 0.15), (x + w * 0.2, y, h + h * 0.05), env, M['tower'], rot=(rng.uniform(-12, 12), rng.uniform(-12, 12), rng.uniform(0, 30)))

# ------------------------------------------------------------- props
def car(name, loc, rot_z, length=4.4, width=1.8, tilt=(0, 0)):
    body = box(f'{name}_body', (width, length, 0.8), (loc[0], loc[1], 0.55), env, M['vehicle'], rot=(tilt[0], tilt[1], rot_z))
    box(f'{name}_cabin', (width * 0.9, length * 0.5, 0.6), (0, -0.05, 0.85), env, M['vehicle'], parent=body)
    return body


car('vehicle_00', (-4.6, 3.5), 12)
car('vehicle_01', (5.8, 29.0), -22)
car('vehicle_02', (-4.2, 38.0), 78, tilt=(0, 8))
car('vehicle_03', (2.6, 61.0), 4)
box('vehicle_bus', (2.6, 11.5, 3.0), (-2.8, 96.0, 1.6), env, M['vehicle'], rot=(0, 4, 11))

# Traffic signal (dead) and a street lamp
box('signal_pole', (0.18, 0.18, 6.0), (-7.6, 22.0, 3.0), env, M['pole'])
box('signal_arm', (3.6, 0.14, 0.14), (-5.9, 22.0, 5.8), env, M['pole'])
box('signal_head', (0.4, 0.35, 1.1), (-4.3, 22.0, 5.3), env, M['pole'])
box('lamp_pole', (0.16, 0.16, 7.0), (-7.8, 12.0, 3.5), env, M['pole'])
box('lamp_arm', (1.4, 0.12, 0.12), (-7.2, 12.0, 6.9), env, M['pole'])
box('lamp_head', (0.6, 0.3, 0.16), (-6.6, 12.0, 6.75), env, M['window'])

# The Engineer's walk: steps off the left kerb and crosses diagonally (3/4 back view), passing ~1.6 m
# outside the machine's left track (keys 00-04, M1). M2 extends it: he leads the camera down the street
# (right of the barriers), passes right of the open hatch, steps up onto the far sidewalk, goes through the gap
# in the shaft's back rail and climbs down the ladder into the sublevel (keys 12-15). Key 08 is where he is when
# the street scrub ends, key 13 the top of the ladder: web story.ts WALK_KEYS times the walk against them.
# Defined here so the debris can keep the corridor clear.
ENGINEER_PATH = [(-7.0, -6, 0), (-4.2, -1.5, 0), (-2.4, 5, 0), (-1.6, 15, 0), (-1.8, 24, 0),
                 (-1.3, 31.0, 0), (-0.2, 36.6, 0), (-1.6, 43.0, 0), (-4.8, 51.5, 0), (-5.5, 55.8, 0),
                 (-6.4, 58.0, 0), (-7.6, 58.1, 0.15), (-8.5, 57.6, 0.15), (-8.5, 56.75, 0.05),
                 (-8.5, 56.7, -1.2), (-8.5, 56.7, -9.0)]


def near_path(x, y, clearance):
    for (ax, ay, _), (bx, by, _) in zip(ENGINEER_PATH, ENGINEER_PATH[1:]):
        dx, dy = bx - ax, by - ay
        span = dx * dx + dy * dy
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / span)) if span > 1e-9 else 0.0  # ladder: vertical
        if math.hypot(x - (ax + t * dx), y - (ay + t * dy)) < clearance:
            return True
    return False


# Debris, barriers and hanging cables
for d in range(26):
    x = rng.uniform(-6.5, 6.5)
    y = rng.uniform(-10, 90)
    s = rng.uniform(0.3, 1.4)
    ry, rx, rz = rng.uniform(0.6, 1.8), rng.uniform(0.3, 0.8), (rng.uniform(-20, 20), rng.uniform(-20, 20), rng.uniform(0, 180))
    if 8 < y < 24 and x > 0.5:  # keep the machine footprint clear
        continue
    if near_path(x, y, 1.0 + s):  # and the Engineer's walk
        continue
    box(f'debris_{d:02d}', (s, s * ry, s * rx), (x, y, s * 0.2), env, M['debris'], rot=rz)
for b in range(4):
    box(f'barrier_{b}', (2.0, 0.4, 0.9), (rng.uniform(-6, -2), rng.uniform(24, 50), 0.45), env, M['concrete'], rot=(0, 0, rng.uniform(-40, 40)))
for c in range(5):
    y = 18 + c * 9
    box(f'cable_{c}', (20.0, 0.04, 0.04), (0, y, rng.uniform(8, 14)), env, M['pole'], rot=(0, rng.uniform(-6, 6), rng.uniform(-8, 8)))

# --------------------------------------------------------------------- machine
MX, MY = 4.0, 14.0
machine = empty('ACTOR_machine', (MX, MY, 0), machine_col, display='ARROWS', size=2.0)
box('machine_track_L', (2.2, 11.0, 3.0), (-3.0, 0, 1.5), machine_col, M['machine_dark'], parent=machine)
box('machine_track_R', (2.2, 11.0, 3.0), (3.0, 0, 1.5), machine_col, M['machine_dark'], parent=machine)
box('machine_hull', (7.6, 9.0, 4.2), (0, 0, 5.0), machine_col, M['machine'], parent=machine)
box('machine_hull_front', (6.4, 2.6, 3.0), (0, -5.0, 4.6), machine_col, M['machine'], rot=(-28, 0, 0), parent=machine)
box('machine_upper', (5.4, 6.0, 3.0), (0, 0.6, 8.6), machine_col, M['machine'], parent=machine)
box('machine_neck', (0.9, 0.9, 3.2), (0, -1.8, 11.6), machine_col, M['machine_dark'], parent=machine)
box('machine_arm', (0.6, 0.6, 9.0), (2.6, 1.0, 12.0), machine_col, M['machine_dark'], rot=(-32, 0, 0), parent=machine)
box('machine_lamp_L', (0.7, 0.3, 0.5), (-2.4, -3.1, 7.6), machine_col, M['lens'], parent=machine)
box('machine_lamp_R', (0.7, 0.3, 0.5), (2.4, -3.1, 7.6), machine_col, M['lens'], parent=machine)
sensor = empty('machine_sensor', (0, -2.0, 13.4), machine_col, display='SPHERE', size=0.4, parent=machine)
box('machine_head', (2.6, 1.7, 1.2), (0, -0.5, 0.2), machine_col, M['machine'], parent=sensor)
box('machine_lens', (1.6, 0.12, 0.28), (0, -1.38, 0.25), machine_col, M['lens'], parent=sensor)

sensor.rotation_euler = (0, 0, 0)
for frame, angle in ((1, 0), (70, 24), (120, 24), (190, -22), (230, -22), (241, 0)):
    sensor.rotation_euler[2] = math.radians(angle)
    sensor.keyframe_insert('rotation_euler', index=2, frame=frame)
common.name_action(sensor, 'scan')

# -------------------------------------------------------------------- engineer
engineer = empty('ACTOR_engineer', (0, 0, 0), engineer_col, display='ARROWS', size=0.6)
body = empty('engineer_body', (0, 0, 0), engineer_col, size=0.3, parent=engineer)
cone('engineer_coat', 0.36, 0.20, 1.15, (0, 0, 0.62), engineer_col, M['coat'], parent=body)
cone('engineer_torso', 0.21, 0.17, 0.48, (0, 0, 1.42), engineer_col, M['coat'], parent=body)
sphere('engineer_head', 0.12, (0, 0, 1.76), engineer_col, M['skin'], parent=body)
sphere('engineer_hair', 0.13, (0, 0.02, 1.80), engineer_col, M['hair'], parent=body)
box('engineer_bag', (0.16, 0.30, 0.26), (0.30, 0.05, 1.05), engineer_col, M['gear'], parent=body)
box('engineer_belt', (0.44, 0.40, 0.07), (0, 0, 1.12), engineer_col, M['gear'], parent=body)
for frame in range(1, 32, 4):  # one second, in-place bob and sway
    phase = (frame - 1) / 30.0 * 2 * math.pi
    body.location[2] = 0.03 * abs(math.sin(phase))
    body.rotation_euler[1] = math.radians(1.5 * math.sin(phase))
    body.keyframe_insert('location', index=2, frame=frame)
    body.keyframe_insert('rotation_euler', index=1, frame=frame)
common.name_action(body, 'walk')

# --------------------------------------------------------------------- markers
for i, p in enumerate(ENGINEER_PATH):
    empty(f'PATH_engineer_{i:02d}', p, env, size=0.3)

# fov is VERTICAL degrees (three.js PerspectiveCamera.fov); the Blender preview camera uses sensor_fit VERTICAL to match.
# Long lenses keep the machine large and the street compressed, as in concept B.
SHOTS = {
    # Crane down from behind the city, level off at window height and fly straight through the skybridge's broken
    # bay (x -3.75; crosses the faces at z ~5.3 and ~4.9 against a 3.9-6.3 opening), then settle on the hero frame.
    'world': (34, [((-8, -80, 60), (-1.0, 200, 80)), ((-5.2, -64, 20), (-2.0, 150, 30)), ((-3.75, -53, 6.4), (-2.5, 90, 12)),
                   ((-3.75, -46.5, 5.3), (-2.5, 80, 11)), ((-3.75, -40.4, 5.1), (-2.0, 70, 11)), ((-3.6, -34, 1.8), (-1.0, 60, 13))]),
    'signal': (24, [((-3.6, -34, 1.8), (-1.0, 60, 13)), ((-3.3, -31, 1.75), (-1.0, 57, 12.8)), ((-3.0, -28, 1.7), (-1.0, 55, 12.5))]),
    # The scrub overtakes the walking Engineer around y 0..10 (earlier if a fast scroll leaves the walk lagging),
    # so the middle keys crane up and keep left: the pass goes over and beside the figure, never through it.
    'street': (30, [((-3.0, -28, 1.7), (-1.0, 55, 12.5)), ((-3.8, -6, 3.2), (-1, 40, 5)), ((-4.6, 26, 3.2), (-1, 50, 3)), ((-6, 46, 2.4), (-8.5, 60, 1))]),
    # Crest the front guard rail (y 54.9, z 1.2) with ~0.8 m to spare, then hang over the opening looking down
    # (target kept ~3 degrees off vertical so three's lookAt never meets a view direction parallel to its up vector).
    'shaft': (40, [((-6, 46, 2.4), (-8.5, 60, 1)), ((-8, 52.5, 2.6), (-8.5, 56.5, -1)), ((-8.5, 55.6, 1.8), (-8.5, 56.4, -12))]),
}
for shot, (fov, points) in SHOTS.items():
    for i, (eye, target) in enumerate(points):
        cam = empty(f'CAM_{shot}_{i:02d}', eye, env, display='CONE', size=0.6, fov=float(fov))
        cam.rotation_euler = look_at_rotation(eye, target)
        empty(f'TGT_{shot}_{i:02d}', target, env, size=0.4)

LIGHTS = [
    ((-9.2, 0.0, 3.0), 9.0, 12.0, 0.15, 0),  # shopfront lamp ~6 m off the Engineer's hero mark: warm side rim (point light on high tier)
    ((-6.6, 12, 6.6), 10.0, 14.0, 0.35, 1),
    ((3.6, 9.6, 4.2), 6.0, 12.0, 0.05, 1),  # glacis lamp: 1.5-3 m from the hull, so keep it low or the toon lit band blows out
    ((5.0, 7.9, 12.5), 5.0, 8.0, 0.10, 0),
    ((-9.6, 30, 2.4), 5.0, 8.0, 0.60, 0),
    ((-8.5, 56, -1.5), 8.0, 8.0, 0.20, 0),
    ((10.5, 40, 12), 4.0, 10.0, 0.00, 0),
]
for i, (p, intensity, distance, flicker, cone_flag) in enumerate(LIGHTS):
    empty(f'LGT_amber_{i:02d}', p, env, display='SPHERE', size=0.25, intensity=intensity, distance=distance, flicker=flicker, cone=cone_flag)
empty('LGT_fill_teal', (-40, 60, 50), env, display='SINGLE_ARROW', size=2)
empty('LGT_key_moon', (30, 260, 140), env, display='SINGLE_ARROW', size=4)
empty('FX_rain_volume', (0, 20, 14), env, display='CUBE', scale=(20, 40, 14))
for i, (p, s) in enumerate([((0, 35, 6), (16, 6)), ((0, 70, 10), (30, 10)), ((0, 110, 18), (60, 18)), ((0, 170, 40), (160, 40)), ((0, 260, 70), (260, 70)), ((-8.5, 56, -3), (1.2, 1.2))]):
    empty(f'FX_fog_{i:02d}', p, env, display='CUBE', scale=(s[0], s[1], 0.1))
empty('HOT_machine', (3.4, 9.4, 5.6), env, display='SPHERE', size=0.6)  # hull front by the lamps, clear of the top-right UI

# ------------------------------------------------------ preview rig (not exported)
world = scene.world or bpy.data.worlds.new('ATF_world')
scene.world = world
try:
    world.use_nodes = True
except Exception:
    pass
bg = next((n for n in world.node_tree.nodes if n.type == 'BACKGROUND'), None)
if bg is not None:
    bg.inputs[0].default_value = (*common.lin(P['teal']), 1.0)
    bg.inputs[1].default_value = 0.6

sun = bpy.data.lights.new('PREVIEW_moon', 'SUN')
sun.energy = 1.2
sun.color = common.lin(P['dust'])
sun_obj = bpy.data.objects.new('PREVIEW_moon', sun)
sun_obj.rotation_euler = look_at_rotation((30, 260, 140), (0, 20, 0))
preview.objects.link(sun_obj)
for i, (p, intensity, distance, flicker, cone_flag) in enumerate(LIGHTS):
    light = bpy.data.lights.new(f'PREVIEW_amber_{i:02d}', 'POINT')
    light.energy = intensity * 120
    light.color = common.lin(P['amber'])
    light_obj = bpy.data.objects.new(f'PREVIEW_amber_{i:02d}', light)
    light_obj.location = p
    preview.objects.link(light_obj)

cam_data = bpy.data.cameras.new('PREVIEW_cam')
cam_data.lens_unit = 'FOV'
cam_data.sensor_fit = 'VERTICAL'
cam_data.angle_y = math.radians(SHOTS['signal'][0])
cam_data.clip_end = 1200
cam_obj = bpy.data.objects.new('PREVIEW_cam', cam_data)
preview.objects.link(cam_obj)
eye, target = SHOTS['signal'][1][-1]
cam_obj.location = eye
cam_obj.rotation_euler = look_at_rotation(eye, target)
scene.camera = cam_obj
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080

print('blockout ok:', len(env.objects), 'env objects,', len(machine_col.objects), 'machine,', len(engineer_col.objects), 'engineer')
