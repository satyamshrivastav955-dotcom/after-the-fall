"""AFTER THE FALL: the autonomous tracked machine (original design, concept B direction).

Tank-like tracked chassis, sloped armour, a housing with a two-segment arm carrying the sensor head.
About 14 m to the top of the head. Replaces the ATF_MACHINE collection. Contract:
  ACTOR_machine (root)  ->  machine_sensor (animated node, action 'scan')
Materials: M_toon_* (cel-shaded in the web layer), M_emit_* (amber lamps and lenses).
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib  # noqa: E402

import common  # noqa: E402

importlib.reload(common)
from common import PALETTE, cable, cylinder, empty, fresh_collection, material, solid_box, stadium_x, wedge  # noqa: E402

col = fresh_collection('ATF_MACHINE')

M = {
    'armour': material('M_toon_machine_armour', (0.25, 0.33, 0.36), metallic=0.5, roughness=0.55),
    'armour_lt': material('M_toon_machine_armour_light', (0.36, 0.44, 0.45), metallic=0.4, roughness=0.6),
    'dark': material('M_toon_machine_tracks', (0.08, 0.10, 0.11), metallic=0.4, roughness=0.75),
    'rust': material('M_toon_machine_rust', (0.38, 0.25, 0.17), roughness=0.85),
    'visor': material('M_toon_machine_visor', (0.04, 0.07, 0.08), metallic=0.7, roughness=0.25),
    'lens': material('M_emit_lens_amber', PALETTE['amber'], emission=(1.0, 0.70, 0.35), emission_strength=12.0),
    'lamp': material('M_emit_machine_lamp', PALETTE['amber'], emission=(1.0, 0.78, 0.48), emission_strength=8.0),
    'cable': material('M_toon_machine_cable', (0.06, 0.07, 0.07), roughness=0.9),
}

ROOT_LOC = (5.6, 16.0, 0.0)
root = empty('ACTOR_machine', ROOT_LOC, col, display='ARROWS', size=2.0)
root.rotation_euler = (0, 0, math.radians(-28))  # angle its front toward the street and the camera
W = lambda *a, **k: dict(col=col, parent=root, **k)  # noqa: E731

# ---------------------------------------------------------------- tracks
for side, sx in (('L', -1), ('R', 1)):
    x = sx * 3.0
    stadium_x(f'machine_track_{side}', 2.0, 11.6, 2.5, (x, 0, 1.3), mat=M['dark'], segments=8, **W())
    for i, y in enumerate((-4.2, -2.6, -1.0, 0.6, 2.2, 3.8)):
        cylinder(f'machine_wheel_{side}_{i}', 0.55, 0.22, (x + sx * 1.02, y, 1.05), mat=M['armour'], segments=14, rot=(0, 90, 0), **W())
    cylinder(f'machine_sprocket_{side}', 0.8, 0.26, (x + sx * 1.04, -5.0, 1.6), mat=M['armour_lt'], segments=12, rot=(0, 90, 0), **W())
    solid_box(f'machine_skirt_{side}', (0.22, 10.6, 1.25), (x + sx * 1.18, 0.4, 2.55), mat=M['armour'], rot=(0, sx * -6, 0), bevel_width=0.06, **W())
    for k in range(4):
        solid_box(f'machine_skirt_{side}_rivet_{k}', (0.06, 0.5, 0.12), (x + sx * 1.32, -3.5 + k * 2.6, 3.0), mat=M['rust'], **W())

# ------------------------------------------------------------------ hull
solid_box('machine_hull_lower', (6.4, 10.8, 2.3), (0, 0.3, 3.1), mat=M['armour'], bevel_width=0.12, **W())
wedge('machine_glacis', (6.4, 3.4, 1.8), (0, -5.3, 3.55), mat=M['armour_lt'], rot=(0, 0, 0), taper=0.25, **W())
solid_box('machine_hull_upper', (7.4, 8.6, 2.1), (0, 0.8, 5.25), mat=M['armour'], bevel_width=0.18, **W())
solid_box('machine_engine_deck', (5.2, 2.6, 1.5), (0, 4.6, 6.9), mat=M['armour'], bevel_width=0.1, **W())
for k in range(4):
    solid_box(f'machine_vent_{k}', (4.4, 0.16, 0.12), (0, 3.8 + k * 0.5, 7.7), mat=M['dark'], **W())
for side, sx in (('L', -1), ('R', 1)):
    cylinder(f'machine_exhaust_{side}', 0.28, 3.0, (sx * 2.3, 5.4, 8.6), mat=M['dark'], segments=10, **W())
    solid_box(f'machine_lamp_{side}', (0.8, 0.35, 0.5), (sx * 2.3, -4.3, 4.55), mat=M['lamp'], bevel_width=0.05, **W())
    solid_box(f'machine_lamp_hood_{side}', (1.0, 0.6, 0.18), (sx * 2.3, -4.2, 4.9), mat=M['armour_lt'], **W())

# --------------------------------------------------------------- housing
solid_box('machine_housing', (6.2, 7.2, 2.6), (0, 1.2, 7.55), mat=M['armour_lt'], bevel_width=0.3, bevel_segments=3, **W())
wedge('machine_housing_front', (6.0, 2.2, 1.6), (0, -2.9, 7.3), mat=M['armour_lt'], taper=0.3, **W())
solid_box('machine_housing_band', (6.3, 7.3, 0.25), (0, 1.2, 6.45), mat=M['rust'], **W())
solid_box('machine_housing_hatch', (1.4, 1.4, 0.25), (-1.4, 2.4, 8.95), mat=M['armour'], bevel_width=0.05, **W())
solid_box('machine_counterweight', (3.2, 1.6, 1.6), (-1.0, 4.4, 8.6), mat=M['armour'], bevel_width=0.15, **W())
cylinder('machine_antenna_a', 0.05, 4.0, (-2.4, 4.2, 10.8), mat=M['dark'], segments=6, rot=(8, -6, 0), **W())
cylinder('machine_antenna_b', 0.04, 2.6, (-1.9, 4.8, 10.1), mat=M['dark'], segments=6, rot=(-4, 10, 0), **W())

# --------------------------------------------- sensor boom (offset, crane-like)
PIVOT, ELBOW, MOUNT = (2.4, 2.0, 8.9), (2.2, -3.5, 13.2), (2.2, -5.4, 12.6)
cylinder('machine_boom_pivot', 0.8, 1.1, PIVOT, mat=M['dark'], segments=16, rot=(0, 90, 0), **W())
solid_box('machine_boom', (0.95, 0.95, 7.0), (2.3, -0.75, 11.05), mat=M['armour'], rot=(52, 0, 0), bevel_width=0.08, **W())
solid_box('machine_boom_rail', (0.2, 0.3, 6.4), (2.85, -0.75, 11.05), mat=M['rust'], rot=(52, 0, 0), **W())
cylinder('machine_boom_elbow', 0.55, 1.1, ELBOW, mat=M['dark'], segments=14, rot=(0, 90, 0), **W())
solid_box('machine_boom_tip', (0.7, 0.7, 2.0), (2.2, -4.45, 12.9), mat=M['armour'], rot=(107.5, 0, 0), bevel_width=0.06, **W())

# Sensor pod: wide, flat, armoured, with a single slit visor (deliberately not a face)
sensor = empty('machine_sensor', (2.2, -6.0, 12.6), col, display='SPHERE', size=0.4, parent=root)
H = dict(col=col, parent=sensor)
wedge('machine_pod', (3.4, 2.2, 1.0), (0, 0, 0), mat=M['armour_lt'], taper=0.55, **H)
solid_box('machine_pod_base', (3.0, 2.0, 0.35), (0, 0.1, -0.6), mat=M['armour'], bevel_width=0.05, **H)
solid_box('machine_visor', (3.0, 0.1, 0.22), (0, -1.08, -0.05), mat=M['visor'], **H)
cylinder('machine_lens_main', 0.26, 0.14, (0.95, -1.14, -0.05), mat=M['lens'], segments=16, rot=(90, 0, 0), **H)
for i, x in enumerate((-0.35, -0.85)):
    cylinder(f'machine_lens_{i}', 0.1, 0.12, (x, -1.14, -0.05), mat=M['lens'], segments=10, rot=(90, 0, 0), **H)
for side, sx in (('L', -1), ('R', 1)):
    solid_box(f'machine_pod_fin_{side}', (0.12, 1.8, 0.8), (sx * 1.75, 0.2, 0.05), mat=M['armour'], rot=(0, sx * -10, 0), **H)
solid_box('machine_pod_array', (1.2, 0.5, 0.25), (-0.6, 0.5, 0.6), mat=M['dark'], **H)
cylinder('machine_pod_mast', 0.04, 1.4, (0.9, 0.6, 1.1), mat=M['dark'], segments=6, **H)

# ---------------------------------------------------------------- cables
cable('machine_cable_a', [(2.9, 2.6, 8.3), (3.9, 0.6, 6.0), (3.8, -2.0, 6.4)], 0.07, col, M['cable'], parent=root)
cable('machine_cable_b', [(-2.6, 3.0, 8.0), (-3.9, 1.0, 5.7), (-3.7, -1.5, 6.2)], 0.06, col, M['cable'], parent=root)
cable('machine_cable_c', [(1.8, 1.0, 9.4), (1.4, -1.8, 10.0), (1.8, -4.6, 12.4)], 0.05, col, M['cable'], parent=root)

# ------------------------------------------------------------ animation
sensor.rotation_euler = (0, 0, 0)
keys = ((1, 0, 0), (60, 24, -4), (110, 24, -4), (170, -20, 3), (215, -20, 3), (241, 0, 0))
for frame, yaw, pitch in keys:
    sensor.rotation_euler = (math.radians(pitch), 0, math.radians(yaw))
    sensor.keyframe_insert('rotation_euler', frame=frame)
common.name_action(sensor, 'scan')

tris = 0
for obj in col.all_objects:
    if obj.type in {'MESH', 'CURVE'}:
        dg = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        mesh = dg.to_mesh()
        tris += sum(len(p.vertices) - 2 for p in mesh.polygons)
        dg.to_mesh_clear()
print('machine ok:', len(col.all_objects), 'objects,', tris, 'tris')
