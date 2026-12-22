import * as THREE from 'three';

/**
 * Marker contract (docs/pipeline.md). Lane C's GLBs carry named empties. This module reads them, and
 * DEFAULT_MARKERS mirrors the same layout for the placeholder graybox (glTF space: Y-up, metres,
 * street running toward −Z, origin where the Engineer stands in the Stage 01 frame).
 */
export type Shot = 'world' | 'signal' | 'street' | 'shaft';
export const SHOTS: Shot[] = ['world', 'signal', 'street', 'shaft'];

export interface ShotPoint { pos: THREE.Vector3; target: THREE.Vector3; fov?: number }
export interface AmberLight { pos: THREE.Vector3; intensity: number; distance: number; flicker: number; cone: boolean }
/** `flat` cards lie horizontally (mist inside the shaft); the rest stand upright facing +Z. */
export interface FogCard { pos: THREE.Vector3; half: THREE.Vector2; flat?: boolean }
/** TRK_<kind>_<nn>: objects the machine view draws detection boxes around (world-space box, glTF axes). */
export interface Track { center: THREE.Vector3; half: THREE.Vector3; label: string }

export interface Markers {
  shots: Record<Shot, ShotPoint[]>;
  path: THREE.Vector3[];
  amber: AmberLight[];
  fill: THREE.Vector3;
  key: THREE.Vector3;
  rain: { center: THREE.Vector3; half: THREE.Vector3 };
  fog: FogCard[];
  hotspot: THREE.Vector3 | null;
  tracks: Track[];
  /** Ground height and bounds (x/z) for splashes and the reflector. */
  ground: { y: number; min: THREE.Vector2; max: THREE.Vector2 };
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sp = (pos: THREE.Vector3, target: THREE.Vector3, fov?: number): ShotPoint => ({ pos, target, fov });

export const MACHINE_POSITION = v(4.2, 0, -14);
export const SHAFT_POSITION = v(-1.6, 0, -31);

export const DEFAULT_MARKERS: Markers = {
  shots: {
    // Stage 00: high establishing crane down the street toward the megastructures.
    world: [
      sp(v(6, 46, 46), v(0, 18, -120), 42),
      sp(v(-2, 28, 30), v(1, 10, -60), 40),
      sp(v(-5, 9, 19), v(2, 6, -18), 38),
    ],
    // Stage 01: low, the Engineer small left of centre, the machine looming right.
    signal: [
      sp(v(-4.6, 3.4, 13.5), v(1.6, 5.2, -12), 38),
      sp(v(-3.1, 1.65, 9.2), v(1.9, 4.6, -12), 36),
    ],
    // Scroll scrub: walk down the street past the machine, looking up at it, then on into the city.
    street: [
      sp(v(-2.9, 1.8, 3), v(2.8, 6.2, -16), 38),
      sp(v(-2.6, 2.0, -9), v(4.5, 7.5, -16), 44),
      sp(v(-1.8, 2.2, -21), v(-0.5, 3.0, -70), 40),
    ],
    // Transition: tilt down into the maintenance shaft.
    shaft: [
      sp(v(-1.6, 2.4, -26.5), v(-1.6, 0.0, -31), 40),
      sp(v(-1.6, 0.4, -30.2), v(-1.6, -6, -31.2), 46),
      sp(v(-1.6, -3.5, -31), v(-1.6, -12, -31.1), 52),
    ],
  },
  path: [v(-1.0, 0, 6.5), v(-1.2, 0, 0), v(-1.5, 0, -7), v(-1.9, 0, -15), v(-2.1, 0, -24), v(-1.8, 0, -34)],
  amber: [
    { pos: v(-6.2, 5.6, -2), intensity: 14, distance: 14, flicker: 0.35, cone: true },
    { pos: v(6.4, 5.6, 8), intensity: 10, distance: 12, flicker: 0.15, cone: true },
    { pos: v(-6.2, 5.6, -26), intensity: 12, distance: 14, flicker: 0.6, cone: true },
    { pos: v(2.6, 11.2, -12.2), intensity: 22, distance: 18, flicker: 0.1, cone: false }, // machine flank lamp
    { pos: v(6.4, 5.6, -44), intensity: 10, distance: 12, flicker: 0.25, cone: true },
  ],
  fill: v(-30, 40, 30),
  key: v(25, 60, -80),
  rain: { center: v(0, 14, -30), half: v(24, 16, 70) },
  fog: [
    { pos: v(0, 3, -24), half: new THREE.Vector2(20, 5) },
    { pos: v(0, 6, -42), half: new THREE.Vector2(28, 9) },
    { pos: v(0, 10, -62), half: new THREE.Vector2(40, 14) },
    { pos: v(0, 18, -90), half: new THREE.Vector2(60, 22) },
    { pos: v(0, 26, -125), half: new THREE.Vector2(90, 32) },
    { pos: v(0, 40, -170), half: new THREE.Vector2(130, 50) },
    { pos: v(0, 2, -8), half: new THREE.Vector2(16, 3) },
    { pos: v(0, 60, -230), half: new THREE.Vector2(180, 70) },
  ],
  hotspot: v(4.2, 13.4, -12.6),
  tracks: [],
  ground: { y: 0, min: new THREE.Vector2(-8, -140), max: new THREE.Vector2(8, 24) },
};

const SHOT_RE = /^(CAM|TGT)_(world|signal|street|shaft)_(\d+)/;
const PATH_RE = /^PATH_engineer_(\d+)/;
const AMBER_RE = /^LGT_amber_(\d+)/;
const FOG_RE = /^FX_fog_(\d+)/;
const TRK_RE = /^TRK_([a-z]+)_(\d+)/;

const num = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

/** Reads contract markers from any loaded scene graph. Missing groups fall back to DEFAULT_MARKERS. */
export function readMarkers(roots: THREE.Object3D[]): Markers {
  const cams = new Map<string, { pos?: THREE.Vector3; target?: THREE.Vector3; fov?: number }>();
  const path: [number, THREE.Vector3][] = [];
  const amber: [number, AmberLight][] = [];
  const fog: [number, FogCard][] = [];
  const tracks: [number, Track][] = [];
  let fill: THREE.Vector3 | null = null;
  let key: THREE.Vector3 | null = null;
  let rain: Markers['rain'] | null = null;
  let hotspot: THREE.Vector3 | null = null;
  let ground: Markers['ground'] | null = null;

  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((object) => {
      const name = object.name;
      if (!name) return;
      const pos = () => object.getWorldPosition(new THREE.Vector3());
      const scale = () => object.getWorldScale(new THREE.Vector3());
      let match = SHOT_RE.exec(name);
      if (match) {
        const id = `${match[2]}_${match[3].padStart(3, '0')}`;
        const entry = cams.get(id) ?? {};
        if (match[1] === 'CAM') { entry.pos = pos(); entry.fov = typeof object.userData.fov === 'number' ? object.userData.fov : undefined; }
        else entry.target = pos();
        cams.set(id, entry);
        return;
      }
      if ((match = PATH_RE.exec(name))) { path.push([Number(match[1]), pos()]); return; }
      if ((match = AMBER_RE.exec(name))) {
        const d = object.userData;
        amber.push([Number(match[1]), { pos: pos(), intensity: num(d.intensity, 12), distance: num(d.distance, 14), flicker: num(d.flicker, 0.2), cone: Boolean(num(d.cone, 1)) }]);
        return;
      }
      if ((match = FOG_RE.exec(name))) {
        const s = scale();
        const p = pos();
        // Contract: half size = scale x/y in glTF axes. Graybox v5 authors the cards in Blender axes
        // (thin glTF Y, height in glTF Z), so a near-zero Y means "use Z as the height".
        const thin = s.y < 0.25 * Math.max(s.x, s.z);
        // Below street level (the shaft) a thin card is kept horizontal: the shaft shot looks straight down.
        fog.push([Number(match[1]), { pos: p, half: new THREE.Vector2(s.x, thin ? s.z : s.y), flat: thin && p.y < -0.5 }]);
        return;
      }
      if ((match = TRK_RE.exec(name))) {
        const d = object.userData;
        // Half extents are authored in Blender axes (x, y = down the street, z = up); glTF is (x, z, -y).
        const half = new THREE.Vector3(num(d.hx, 1), num(d.hz, 1), num(d.hy, 1));
        tracks.push([Number(match[2]), { center: pos(), half, label: typeof d.label === 'string' ? d.label : match[1] }]);
        return;
      }
      if (name.startsWith('LGT_fill_teal')) { fill = pos(); return; }
      if (name.startsWith('LGT_key_moon')) { key = pos(); return; }
      if (name.startsWith('FX_rain_volume')) { rain = { center: pos(), half: scale() }; return; }
      if (name.startsWith('HOT_machine')) { hotspot = pos(); return; }
      if (name.startsWith('GROUND_street') && (object as THREE.Mesh).isMesh) {
        const box = new THREE.Box3().setFromObject(object);
        ground = { y: box.max.y, min: new THREE.Vector2(box.min.x, box.min.z), max: new THREE.Vector2(box.max.x, box.max.z) };
      }
    });
  }

  const shots = {} as Record<Shot, ShotPoint[]>;
  for (const shot of SHOTS) {
    const points = [...cams.entries()]
      .filter(([id, entry]) => id.startsWith(`${shot}_`) && entry.pos && entry.target)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, entry]) => sp(entry.pos!, entry.target!, entry.fov));
    shots[shot] = points.length ? points : DEFAULT_MARKERS.shots[shot];
  }
  const byIndex = <T,>(items: [number, T][]) => items.sort((a, b) => a[0] - b[0]).map(([, item]) => item);

  return {
    shots,
    path: path.length >= 2 ? byIndex(path) : DEFAULT_MARKERS.path,
    amber: amber.length ? byIndex(amber) : DEFAULT_MARKERS.amber,
    fill: fill ?? DEFAULT_MARKERS.fill,
    key: key ?? DEFAULT_MARKERS.key,
    rain: rain ?? DEFAULT_MARKERS.rain,
    fog: fog.length ? byIndex(fog) : DEFAULT_MARKERS.fog,
    hotspot: hotspot ?? DEFAULT_MARKERS.hotspot,
    tracks: byIndex(tracks),
    ground: ground ?? DEFAULT_MARKERS.ground,
  };
}
