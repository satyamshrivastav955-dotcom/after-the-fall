"""Camera clearance check for the scroll shots (headless, read-only).

Replicates three.js CatmullRomCurve3 ('centripetal', arc-length sampled, as camera-rig.tsx does) for the
CAM_<shot>_* markers and the PATH_engineer_* walk, then reports along each shot how close the camera gets
to exported geometry (ATF_ENV + ATF_MACHINE, BVH nearest point) and, for `street`, to the Engineer (engineerU()
mapping, no walk lag). Shots that fly through an opening (`world`: the skybridge's broken bay) report the
clearance while passing it separately. Every shot must keep >= 0.5 m. The `under` shot and its PATH_under_* walk are
keyed by story beat (extras on the markers), so camera and Engineer are compared at the same beat. Run after
build_all.py has saved the .blend:

  blender -b BLENDER/dead_city.blend --factory-startup -P BLENDER/tools/camera_clearance.py -- [shot ...]
  (shots: world signal street shaft under walk; default street. `walk` checks the Engineer's own route.)
"""
import re
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

SHOTS = (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []) or ['street']
WARN = 0.9  # metres: anything closer than this fills the lens


def markers(prefix):
    found = []
    for o in bpy.data.objects:
        m = re.match(prefix + r'(\d+)', o.name)
        if m:
            found.append((int(m.group(1)), o.matrix_world.translation.copy()))
    return [p for _, p in sorted(found)]


def centripetal(points):
    """three.js CatmullRomCurve3(points, false, 'centripetal').getPoint(t)."""
    n = len(points)

    def at(t):
        p = (n - 1) * t
        i = min(int(p), n - 2)
        w = p - i
        p1, p2 = points[i], points[i + 1]
        p0 = points[i - 1] if i > 0 else 2 * p1 - p2
        p3 = points[i + 2] if i + 2 < n else 2 * p2 - p1
        dt0 = (p1 - p0).length_squared ** 0.25
        dt1 = (p2 - p1).length_squared ** 0.25
        dt2 = (p3 - p2).length_squared ** 0.25
        if dt1 < 1e-4:
            dt1 = 1.0
        if dt0 < 1e-4:
            dt0 = dt1
        if dt2 < 1e-4:
            dt2 = dt1
        out = Vector()
        for k in range(3):
            x0, x1, x2, x3 = p0[k], p1[k], p2[k], p3[k]
            t1 = ((x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1) * dt1
            t2 = ((x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2) * dt1
            c2 = -3 * x1 + 3 * x2 - 2 * t1 - t2
            c3 = 2 * x1 - 2 * x2 + t1 + t2
            out[k] = x1 + t1 * w + c2 * w * w + c3 * w * w * w
        return out

    per_key = 150
    count = (n - 1) * per_key
    samples = [at(i / count) for i in range(count + 1)]
    lengths = [0.0]
    for a, b in zip(samples, samples[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    total = lengths[-1]
    keys = [lengths[k * per_key] / total for k in range(n)]  # arc-length fraction at each marker

    def by_arc(u):  # getPointAt(u): arc-length parameter
        target = max(0.0, min(1.0, u)) * total
        lo, hi = 0, len(lengths) - 1
        while lo < hi:
            mid = (lo + hi) // 2
            if lengths[mid] < target:
                lo = mid + 1
            else:
                hi = mid
        return samples[lo]

    by_arc.at = at
    return by_arc, total, keys


def beat_track(prefix):
    """scene/under-markers.ts: keys at story beats (`until` = the beat a walk key is held to)."""
    found = sorted((o for o in bpy.data.objects if re.match(prefix + r'\d+$', o.name)), key=lambda o: o.name)
    keys = [(float(o['beat']), float(o.get('until', o['beat']))) for o in found]
    curve, length, _ = centripetal([o.matrix_world.translation.copy() for o in found])

    def at(beat):
        if beat <= keys[0][0]:
            return curve.at(0.0)
        for i, (start, until) in enumerate(keys):
            if beat <= until:
                return curve.at(i / (len(keys) - 1))
            if i + 1 < len(keys) and beat < keys[i + 1][0]:
                return curve.at((i + (beat - until) / (keys[i + 1][0] - until)) / (len(keys) - 1))
        return curve.at(1.0)

    return at, length, keys


def scene_bvh():
    deps = bpy.context.evaluated_depsgraph_get()
    verts, polys, owner = [], [], []
    for cname in ('ATF_ENV', 'ATF_MACHINE', 'ATF_UNDER'):
        col = bpy.data.collections.get(cname)
        for o in (col.all_objects if col else []):
            # The blast doors are open by the time the camera passes them (the web opens them on scroll).
            if o.type != 'MESH' or o.name.startswith(('FX_', 'GROUND_', 'DOOR_')):
                continue
            ev = o.evaluated_get(deps)
            me = ev.to_mesh()
            base = len(verts)
            mw = o.matrix_world
            verts.extend(mw @ v.co for v in me.vertices)
            for p in me.polygons:
                polys.append([base + i for i in p.vertices])
                owner.append(o.name)
            ev.to_mesh_clear()
    return BVHTree.FromPolygons(verts, polys), owner


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(a, b, x):
    t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def ease_in_out(t):  # scene/math.ts easeInOut (the shaft track)
    return 4 * t * t * t if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2


WAKE_HOLD = 0.24
WALK_KEYS = {'street': 4, 'street_end': 8, 'ladder': 13}  # story.ts WALK_KEYS


def walk_u(keys, travel, shaft):
    """story.ts walkAt() after the intro: the camera-to-Engineer pairing for a given street travel / shaft progress."""
    k4 = keys[WALK_KEYS['street']]
    hold = (0.22 + min(travel, WAKE_HOLD) * 0.62) * k4
    u = hold
    if travel > WAKE_HOLD:
        u = hold + (keys[WALK_KEYS['street_end']] - hold) * (travel - WAKE_HOLD) / (1 - WAKE_HOLD)
    if shaft > 0:
        end, top = keys[WALK_KEYS['street_end']], keys[WALK_KEYS['ladder']]
        u = end + (top - end) * smooth(0, 0.35, shaft) if shaft < 0.35 else top + (1 - top) * smooth(0.35, 0.8, shaft)
    return clamp(u)


bvh, owner = scene_bvh()
walk, walk_len, walk_keys = centripetal(markers('PATH_engineer_'))
signal_end = markers('CAM_signal_')[-1]

# Openings a shot is meant to fly through: (y from, y to) in Blender metres. Clearance there is reported apart.
OPENINGS = {'world': ('skybridge broken bay', -42.7, -39.3)}
MIN_CLEAR = 0.5  # metres: the requirement for any shot, also while passing an opening
SAMPLES = 1000

if 'under' in SHOTS:
    cam, length, keys = beat_track('CAM_under_')
    eng, eng_len, _ = beat_track('PATH_under_')
    last = keys[-1][0]
    print(f'\nunder: {length:.1f} m of camera path over {last:.0f} beats; the Engineer walks {eng_len:.1f} m')
    geo_worst, eng_worst, body_worst = (9e9, 0, '-'), (9e9, 0), (9e9, 0, '-')
    for i in range(int(last * 100) + 1):
        beat = i / 100
        p, e = cam(beat), eng(beat)
        hit = bvh.find_nearest(p)
        d = (p - Vector((e.x, e.y, max(e.z + 0.2, min(e.z + 1.7, p.z))))).length  # to his upright axis
        if hit[3] < geo_worst[0]:
            geo_worst = (hit[3], beat, owner[hit[2]])
        if d < eng_worst[0]:
            eng_worst = (d, beat)
        for h in (0.45, 1.0, 1.6):  # his body against walls and furniture (off the ladder)
            if beat < 0.45:
                break
            near = bvh.find_nearest(Vector((e.x, e.y, e.z + h)))
            if near[0] and near[3] < body_worst[0] and near[3] > 0:
                body_worst = (near[3], beat, owner[near[2]])
        if i % 50 == 0 or hit[3] < 0.6 or d < 0.8:
            print(f'  b={beat:5.2f} cam=({p.x:6.2f},{p.y:6.2f},{p.z:6.2f}) geo {hit[3]:5.2f} [{owner[hit[2]]}] engineer ({e.x:5.2f},{e.y:6.2f},{e.z:6.2f}) {d:5.2f} m')
    for label, (value, *where), need in (('nearest geometry', geo_worst, 0.5), ('nearest Engineer', eng_worst, 0.5), ('his nearest obstacle', body_worst, 0.28)):
        print(f'  {label} {value:.2f} m at beat {where[0]:.2f} {where[1:] or ""}' + ('' if value >= need else f'   FAIL (< {need} m)'))

for shot in [s for s in SHOTS if s not in ('walk', 'under')]:
    pts = markers(f'CAM_{shot}_')
    if shot == 'street' and (pts[0] - signal_end).length > 0.05:
        pts = [signal_end] + pts
    cam, length, _ = centripetal(pts)
    print(f'\n{shot}: {length:.1f} m of camera path')
    opening = OPENINGS.get(shot)
    worst_geo, worst_eng, worst_open = (9e9, None, None), (9e9, None), (9e9, None, None)
    crossing = []
    for i in range(SAMPLES + 1):
        s = i / SAMPLES
        # The shaft shot is scrubbed through easeInOut(progress); s is the scroll progress for both shots.
        p = cam(ease_in_out(s) if shot == 'shaft' else s)
        hit = bvh.find_nearest(p)
        geo = hit[3] if hit[0] else 9e9
        name = owner[hit[2]] if hit[0] else '-'
        line = f'  s={s:.3f} cam=({p.x:6.2f},{p.y:6.2f},{p.z:5.2f}) geo {geo:5.2f} m [{name}]'
        if shot in ('street', 'shaft'):
            e = walk(walk_u(walk_keys, s, 0) if shot == 'street' else walk_u(walk_keys, 1, s))
            head = Vector((e.x, e.y, e.z + 1.65))
            d = (p - head).length
            line += f'  engineer ({e.x:5.2f},{e.y:6.2f},{e.z:5.2f}) {d:5.2f} m'
            if d < worst_eng[0]:
                worst_eng = (d, s)
        inside = bool(opening) and opening[1] <= p.y <= opening[2]
        if inside:
            crossing.append(s)
            if geo < worst_open[0]:
                worst_open = (geo, s, name)
        elif geo < worst_geo[0]:
            worst_geo = (geo, s, name)
        if i % 50 == 0 or (geo < WARN and i % 5 == 0) or (inside and i % 2 == 0):
            print(line + ('   <-- opening' if inside else '   <-- close' if geo < WARN else ''))
    print(f'  nearest geometry {worst_geo[0]:.2f} m at s={worst_geo[1]:.3f} [{worst_geo[2]}]'
          + ('' if worst_geo[0] >= MIN_CLEAR else f'   FAIL (< {MIN_CLEAR} m)'))
    if crossing:
        print(f'  {opening[0]}: passed at s={crossing[0]:.3f}..{crossing[-1]:.3f}, nearest frame {worst_open[0]:.2f} m '
              f'at s={worst_open[1]:.3f} [{worst_open[2]}]' + ('' if worst_open[0] >= MIN_CLEAR else f'   FAIL (< {MIN_CLEAR} m)'))
    elif opening:
        print(f'  {opening[0]}: NOT crossed')
    if shot in ('street', 'shaft'):
        print(f'  nearest Engineer head {worst_eng[0]:.2f} m at s={worst_eng[1]:.3f}'
              + ('' if worst_eng[0] >= MIN_CLEAR else f'   FAIL (< {MIN_CLEAR} m)'))

# The walk itself: the Engineer's body (axis points at knee, chest and head height) against the scene. The ground
# he stands on is excluded; on the ladder (below street level) the shaft he climbs down is too. Needs ~0.3 m.
if 'walk' in SHOTS:
    FLOOR = ('sidewalk', 'kerb', 'road', 'street', 'GROUND', 'merged_env_M_baked_road', 'merged_env_M_baked_asphalt')
    print(f'\nwalk: {walk_len:.1f} m, keys at ' + ', '.join(f'{k:.3f}' for k in walk_keys))
    worst = (9e9, None, None)
    for i in range(SAMPLES + 1):
        u = i / SAMPLES
        e = walk(u)
        nearest = (9e9, '-')
        for h in (0.45, 1.0, 1.6):
            hit = bvh.find_nearest(Vector((e.x, e.y, e.z + h)))
            if not hit[0]:
                continue
            name = owner[hit[2]]
            if name.startswith(FLOOR) or (e.z < -0.1 and name.startswith(('shaft', 'merged_env_M_baked_shaft', 'merged_env_M_toon_shaft'))):
                continue
            if hit[3] < nearest[0]:
                nearest = (hit[3], name)
        if nearest[0] < worst[0]:
            worst = (nearest[0], u, nearest[1])
        if i % 50 == 0 or nearest[0] < 0.45:
            print(f'  u={u:.3f} ({e.x:6.2f},{e.y:6.2f},{e.z:5.2f}) nearest {nearest[0]:5.2f} m [{nearest[1]}]'
                  + ('   <-- close' if nearest[0] < 0.45 else ''))
    print(f'  nearest obstacle {worst[0]:.2f} m at u={worst[1]:.3f} [{worst[2]}]' + ('' if worst[0] >= 0.3 else '   FAIL (< 0.3 m)'))
