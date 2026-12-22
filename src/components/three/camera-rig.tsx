'use client';

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { INTRO } from './config';
import { useMarkers } from './scene/context';
import type { ShotPoint } from './scene/markers';
import { clamp, damp, easeInOut } from './scene/math';
import { registry } from './scene/registry';
import { live, world } from './store';
import { travel, wakeAt, wakePhase } from './story';

/** Matches the first CAM_world fov so nothing jumps before the markers arrive (experience.tsx uses it too). */
export const DEFAULT_FOV = 34;

interface Track { pos: THREE.CatmullRomCurve3; target: THREE.CatmullRomCurve3; fovs: number[] }

function track(points: ShotPoint[]): Track {
  const safe = points.length >= 2 ? points : [points[0], points[0]];
  return {
    pos: new THREE.CatmullRomCurve3(safe.map((p) => p.pos.clone()), false, 'centripetal'),
    target: new THREE.CatmullRomCurve3(safe.map((p) => p.target.clone()), false, 'centripetal'),
    fovs: safe.map((p) => p.fov ?? DEFAULT_FOV),
  };
}

/**
 * Joins a shot onto the end of the previous one. Lane C authors shots that start where the last one ended,
 * so the joint is only prepended when it is missing; either way the first point inherits the previous
 * shot's fov, so the lens never jumps at a hand-off (e.g. signal 24° → street 30° blends over the scrub).
 */
function joined(previous: ShotPoint, points: ShotPoint[]): ShotPoint[] {
  const head: ShotPoint = { ...previous, fov: previous.fov ?? DEFAULT_FOV };
  if (!points.length) return [head];
  return points[0].pos.distanceTo(previous.pos) < 0.05 ? [head, ...points.slice(1)] : [head, ...points];
}

/** Samples by arc length along the camera path; target and fov follow the same segment parameter. */
function sample(t: Track, u: number, pos: THREE.Vector3, target: THREE.Vector3) {
  const k = t.pos.getUtoTmapping(clamp(u), 0);
  t.pos.getPoint(k, pos);
  t.target.getPoint(k, target);
  const f = k * (t.fovs.length - 1);
  const i = Math.min(Math.floor(f), t.fovs.length - 2);
  return THREE.MathUtils.lerp(t.fovs[i], t.fovs[i + 1] ?? t.fovs[i], f - i);
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Crane speed profile, crane time (0..1) → arc length (0..1) along CAM_world: a fast descent over the city,
 * a slow glide through the broken skybridge window (arc ≈ 0.88–0.92, see docs/pipeline.md), then on into the
 * settle without stopping. Monotone cubic Hermite (Fritsch–Carlson), so the speed never jumps.
 */
const CRANE_KNOTS: readonly [number, number][] = [[0, 0], [0.46, 0.76], [0.84, 0.945], [1, 1]];
const CRANE_SLOPES = (() => {
  const k = CRANE_KNOTS;
  const h = k.slice(1).map(([t], i) => t - k[i][0]);
  const d = k.slice(1).map(([, u], i) => (u - k[i][1]) / h[i]);
  const m = k.map((_, i) => {
    if (i === 0) return 0; // starts from rest, high above the city
    if (i === k.length - 1) return 0.3; // still moving as the settle takes over
    const [h0, h1, d0, d1] = [h[i - 1], h[i], d[i - 1], d[i]];
    return d0 * d1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
  });
  return m;
})();
export function craneU(t: number): number {
  const x = clamp(t);
  const k = CRANE_KNOTS;
  let i = 0;
  while (i < k.length - 2 && x > k[i + 1][0]) i += 1;
  const [t0, u0] = k[i];
  const [t1, u1] = k[i + 1];
  const h = t1 - t0;
  const s = (x - t0) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * u0 + (s3 - 2 * s2 + s) * h * CRANE_SLOPES[i] + (-2 * s3 + 3 * s2) * u1 + (s3 - s2) * h * CRANE_SLOPES[i + 1];
}

/**
 * Camera driven by the contract shots:
 * - opening: `world` crane through the broken window, then the `signal` settle, held for the reveal;
 * - after the opening: scroll scrub through `street` (holding while the machine wakes, looking up at its
 *   head, with a short ground shake), then `shaft` as the Underground rises.
 * Under reduced motion the camera stays on the Stage 01 end frame. Pointer adds ±2° parallax.
 */
export function CameraRig() {
  const markers = useMarkers();

  const tracks = useMemo(() => {
    const { world: crane, signal, street, shaft } = markers.shots;
    const signalTrack = joined(crane[crane.length - 1], signal);
    const streetTrack = joined(signalTrack[signalTrack.length - 1], street);
    const shaftTrack = joined(streetTrack[streetTrack.length - 1], shaft);
    return { crane: track(crane), signal: track(signalTrack), street: track(streetTrack), shaft: track(shaftTrack), end: signalTrack[signalTrack.length - 1] };
  }, [markers]);

  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const lookAt = useMemo(() => new THREE.Vector3(), []);
  const desiredTarget = useMemo(() => new THREE.Vector3(), []);
  const current = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; fov: number; px: number; py: number } | null>(null);
  const projected = useMemo(() => new THREE.Vector3(), []);
  const hotspotEl = useRef<HTMLElement | null>(null);

  useFrame((state, rawDt) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    const { size, invalidate } = state;
    const dt = Math.min(rawDt, 0.1);
    const s = world.get();
    let fov: number;
    let shake = 0;
    // Reduced motion holds the Stage 01 frame, unless the visitor explicitly pressed "Play intro".
    if (s.reducedMotion && s.intro !== 'playing') {
      desiredPos.copy(tracks.end.pos);
      desiredTarget.copy(tracks.end.target);
      fov = tracks.end.fov ?? DEFAULT_FOV;
    } else if (live.introProgress < 1 && s.intro !== 'done') {
      const t = live.introProgress * INTRO.seconds;
      const [c0, c1] = INTRO.crane;
      const [s0, s1] = INTRO.settle;
      if (t < c1) fov = sample(tracks.crane, craneU((t - c0) / (c1 - c0)), desiredPos, desiredTarget);
      else fov = sample(tracks.signal, easeOut(clamp((t - s0) / (s1 - s0))), desiredPos, desiredTarget);
    } else if (live.shaft > 0.001) {
      fov = sample(tracks.shaft, easeInOut(live.shaft), desiredPos, desiredTarget);
    } else {
      fov = sample(tracks.street, travel(live.street), desiredPos, desiredTarget);
      // The machine wakes: the camera holds and looks up at its head while it turns to the visitor.
      const w = wakeAt(live.street);
      const look = wakePhase.look(w);
      if (look > 0.001 && registry.sensor) {
        registry.sensor.getWorldPosition(lookAt);
        desiredTarget.lerp(lookAt, look * 0.78);
      }
      shake = wakePhase.shake(w);
    }

    // Portrait screens: widen the vertical FOV so the machine stays in frame.
    const aspect = size.width / Math.max(size.height, 1);
    if (aspect < 1.25) {
      const widen = clamp(1.25 / aspect, 1, 2.1);
      fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * widen));
    }

    let c = current.current;
    if (!c) c = current.current = { pos: desiredPos.clone(), target: desiredTarget.clone(), fov, px: 0, py: 0 };
    const rate = s.intro === 'done' ? 5.5 : 14;
    c.pos.set(damp(c.pos.x, desiredPos.x, rate, dt), damp(c.pos.y, desiredPos.y, rate, dt), damp(c.pos.z, desiredPos.z, rate, dt));
    c.target.set(damp(c.target.x, desiredTarget.x, rate, dt), damp(c.target.y, desiredTarget.y, rate, dt), damp(c.target.z, desiredTarget.z, rate, dt));
    c.fov = damp(c.fov, fov, rate, dt);
    const still = s.reducedMotion || s.paused;
    c.px = damp(c.px, still ? 0 : live.pointerX, 3, dt);
    c.py = damp(c.py, still ? 0 : live.pointerY, 3, dt);

    camera.position.copy(c.pos);
    camera.lookAt(c.target);
    camera.rotateY(-c.px * 0.035);
    camera.rotateX(c.py * 0.02);
    if (shake > 0.001 && !still) {
      // Ground shake as the hull shifts: a few centimetres, decaying with the phase.
      const t = state.clock.elapsedTime;
      const a = shake * 0.055;
      camera.position.x += Math.sin(t * 37.1) * Math.sin(t * 13.3) * a;
      camera.position.y += Math.sin(t * 41.7 + 1.3) * a * 0.8;
      camera.rotateZ(Math.sin(t * 29.3 + 0.7) * shake * 0.004);
      invalidate();
    }
    if (Math.abs(camera.fov - c.fov) > 0.01) { camera.fov = c.fov; camera.updateProjectionMatrix(); }

    // Keep an on-demand loop rendering until the camera settles.
    if (c.pos.distanceToSquared(desiredPos) > 1e-5 || c.target.distanceToSquared(desiredTarget) > 1e-5) invalidate();

    // Project the machine hotspot for the DOM button (#atf-hotspot) owned by the opening.
    hotspotEl.current ??= document.getElementById('atf-hotspot');
    const el = hotspotEl.current;
    if (el && markers.hotspot) {
      projected.copy(markers.hotspot).project(camera);
      // Only on the opening screen: once the page scrolls, the marker would float over section copy.
      const visible = s.intro === 'done' && live.street < 0.06 && live.shaft === 0 && window.scrollY < window.innerHeight * 0.25
        && projected.z < 1 && Math.abs(projected.x) < 0.95 && Math.abs(projected.y) < 0.92;
      live.hotspotX = visible ? (projected.x * 0.5 + 0.5) * size.width : Number.NaN;
      live.hotspotY = visible ? (-projected.y * 0.5 + 0.5) * size.height : Number.NaN;
      if (visible) el.style.transform = `translate3d(${live.hotspotX.toFixed(1)}px, ${live.hotspotY.toFixed(1)}px, 0)`;
      el.dataset.visible = visible ? 'true' : 'false';
    }
  }, -1);

  return null;
}
