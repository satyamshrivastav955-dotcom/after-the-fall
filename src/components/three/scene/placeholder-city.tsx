'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PALETTE } from '../config';
import type { Quality } from '../quality';
import { DEFAULT_MARKERS, SHAFT_POSITION } from './markers';
import { emissive, toon } from './materials';
import { seeded } from './math';

/**
 * Graybox stand-in for Lane C's environment.glb, laid out on the same contract so camera shots,
 * lights and effects work before the Blender export lands. Everything is instanced: about a dozen draw calls.
 */
interface Box { x: number; y: number; z: number; w: number; h: number; d: number; ry: number; rx?: number; rz?: number; color: THREE.Color }

const base = new THREE.Color(PALETTE.steel);
const deep = new THREE.Color(PALETTE.void);
const teal = new THREE.Color(PALETTE.teal);

function buildCity(seed = 7) {
  const rand = seeded(seed);
  const buildings: Box[] = [];
  const windows: { x: number; y: number; z: number; sx: number; sy: number; ry: number; color: THREE.Color }[] = [];
  const shade = (t: number) => deep.clone().lerp(rand() > 0.5 ? base : teal, t);

  // Street-front rows on both sides.
  for (const side of [-1, 1]) {
    let z = 26;
    while (z > -160) {
      const d = 7 + rand() * 9;
      const w = 7 + rand() * 9;
      const broken = rand() < 0.22;
      const h = broken ? 8 + rand() * 14 : 16 + rand() * 46;
      const x = side * (8.5 + w / 2 + rand() * 1.2);
      buildings.push({ x, y: 0, z: z - d / 2, w, h, d, ry: (rand() - 0.5) * 0.04, color: shade(0.25 + rand() * 0.35) });
      if (broken) {
        // A collapsed slab leaning off the stump.
        buildings.push({ x: x - side * 1.5, y: h - 1, z: z - d / 2, w: w * 0.9, h: 1.2, d: d * 0.8, ry: 0, rz: side * (0.25 + rand() * 0.3), color: shade(0.3) });
      }
      // Windows on the street-facing facade.
      const faceX = x - side * (w / 2 + 0.05);
      for (let floor = 1; floor * 3.4 < h - 2; floor += 1) {
        for (let col = 0; col < Math.floor(d / 2.4); col += 1) {
          const r = rand();
          if (r > 0.16) continue;
          const warm = r < 0.11;
          windows.push({ x: faceX, y: floor * 3.4, z: z - 1.2 - col * 2.4, sx: 0.9, sy: 1.4, ry: side * Math.PI / 2, color: new THREE.Color(warm ? PALETTE.amber : PALETTE.steel).multiplyScalar(warm ? 1.4 + rand() : 0.7) });
        }
      }
      // A dead sign panel now and then (no lettering).
      if (rand() < 0.35) {
        const warm = rand() < 0.4;
        windows.push({ x: faceX - side * 0.3, y: 5 + rand() * 8, z: z - d / 2, sx: 1.2, sy: 3.5 + rand() * 3, ry: side * Math.PI / 2, color: new THREE.Color(warm ? PALETTE.amber : PALETTE.teal).multiplyScalar(warm ? 0.9 : 1.6) });
      }
      z -= d + 0.4 + rand() * 2.5;
    }
  }
  // Megastructures fading into the haze.
  for (let i = 0; i < 26; i += 1) {
    const z = -150 - rand() * 220;
    const x = (rand() - 0.5) * 240;
    const w = 18 + rand() * 40;
    const h = 90 + rand() * 210;
    buildings.push({ x, y: 0, z, w, h, d: 18 + rand() * 30, ry: rand() * 0.6, color: shade(0.15 + rand() * 0.2) });
    for (let k = 0; k < 6; k += 1) {
      windows.push({ x: x + (rand() - 0.5) * w * 0.8, y: 10 + rand() * h * 0.9, z: z + 12, sx: 1.6, sy: 1.6, ry: 0, color: new THREE.Color(PALETTE.amber).multiplyScalar(0.8 + rand()) });
    }
  }
  return { buildings, windows };
}

function useInstances(meshRef: React.RefObject<THREE.InstancedMesh | null>, items: Box[]) {
  useLayoutEffect(() => {
    const target = meshRef.current;
    if (!target) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    items.forEach((b, i) => {
      e.set(b.rx ?? 0, b.ry, b.rz ?? 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(b.x, b.y + b.h / 2, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
      target.setMatrixAt(i, m);
      target.setColorAt(i, b.color);
    });
    target.instanceMatrix.needsUpdate = true;
    if (target.instanceColor) target.instanceColor.needsUpdate = true;
    target.computeBoundingSphere();
  }, [meshRef, items]);
}

export function PlaceholderCity({ quality }: { quality: Quality }) {
  const city = useMemo(() => buildCity(), []);
  const windowItems = useMemo(() => city.windows.slice(0, quality.windows), [city, quality.windows]);
  const buildingsRef = useRef<THREE.InstancedMesh>(null);
  const windowsRef = useRef<THREE.InstancedMesh>(null);
  const propsRef = useRef<THREE.InstancedMesh>(null);

  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const buildingMat = useMemo(() => toon('#ffffff'), []);
  const windowMat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false, fog: true }), []);
  const propMat = useMemo(() => toon('#ffffff'), []);

  useInstances(buildingsRef, city.buildings);

  useLayoutEffect(() => {
    const target = windowsRef.current;
    if (!target) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    windowItems.forEach((w, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), w.ry);
      m.compose(new THREE.Vector3(w.x, w.y, w.z), q, new THREE.Vector3(w.sx, w.sy, 1));
      target.setMatrixAt(i, m);
      target.setColorAt(i, w.color);
    });
    target.instanceMatrix.needsUpdate = true;
    if (target.instanceColor) target.instanceColor.needsUpdate = true;
    target.computeBoundingSphere();
  }, [windowItems]);

  // Street props: lamp poles, abandoned vehicles, barriers and debris (one instanced draw call).
  const props = useMemo(() => {
    const rand = seeded(23);
    const items: Box[] = [];
    const dark = new THREE.Color('#1b262d');
    const rust = new THREE.Color('#3a3430');
    const lampZ = [8, -2, -26, -44, 26, -62, -80];
    lampZ.forEach((z, i) => {
      const side = DEFAULT_MARKERS.amber.find((a) => Math.abs(a.pos.z - z) < 0.5)?.pos.x ?? (i % 2 ? 6.4 : -6.2);
      const x = Math.sign(side) * 6.6;
      const leaning = i > 4 ? 0.12 : 0;
      items.push({ x, y: 0, z, w: 0.22, h: 6, d: 0.22, ry: 0, rz: leaning * Math.sign(x), color: dark });
      items.push({ x: x - Math.sign(x) * 0.5, y: 5.75, z, w: 1.1, h: 0.18, d: 0.25, ry: 0, color: dark });
    });
    const cars: [number, number, number, number][] = [[-5.0, 4, 0.35, 0], [5.3, -4, -0.25, 0.18], [-5.4, -18, 0.08, 0], [4.9, -30, 0.65, 0], [-4.6, -41, -0.5, -0.12], [3.2, -52, 1.2, 0]];
    for (const [x, z, ry, rz] of cars) {
      const color = (rand() > 0.5 ? rust : dark).clone().lerp(teal, 0.2);
      items.push({ x, y: 0.25, z, w: 1.9, h: 0.95, d: 4.4, ry, rz, color });
      items.push({ x: x + Math.sin(ry) * -0.3, y: 1.2, z: z + Math.cos(ry) * -0.3, w: 1.6, h: 0.7, d: 2.2, ry, rz, color: color.clone().multiplyScalar(0.8) });
    }
    for (let i = 0; i < 8; i += 1) items.push({ x: (rand() - 0.5) * 9, y: 0, z: -6 - rand() * 60, w: 2.2, h: 0.85, d: 0.6, ry: rand() * Math.PI, color: new THREE.Color('#4a5257') });
    for (let i = 0; i < 70; i += 1) {
      const s = 0.2 + rand() * 0.9;
      const edge = rand() > 0.5 ? 1 : -1;
      items.push({ x: edge * (4 + rand() * 4), y: 0, z: 20 - rand() * 120, w: s * (1 + rand()), h: s * 0.6, d: s, ry: rand() * Math.PI, rx: (rand() - 0.5) * 0.4, color: dark.clone().lerp(rust, rand()) });
    }
    return items;
  }, []);
  useInstances(propsRef, props);

  // Overhead cables sagging between facades.
  const cables = useMemo(() => {
    const rand = seeded(5);
    const points: number[] = [];
    for (let i = 0; i < 9; i += 1) {
      const z = 14 - i * 11 - rand() * 4;
      const y = 9 + rand() * 9;
      const sag = 1.2 + rand() * 2;
      let prev: THREE.Vector3 | null = null;
      for (let s = 0; s <= 16; s += 1) {
        const t = s / 16;
        const p = new THREE.Vector3(-9 + 18 * t, y - Math.sin(Math.PI * t) * sag, z + (rand() - 0.5) * 0.1);
        if (prev) points.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
        prev = p;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return geometry;
  }, []);

  // Street surface with an opening for the maintenance shaft (camera descends into it).
  const ground = useMemo(() => {
    const s = SHAFT_POSITION;
    const half = 1.3;
    const segments: [number, number, number, number][] = [
      [-8, 8, 24, s.z + half],
      [-8, 8, s.z - half, -150],
      [-8, s.x - half, s.z + half, s.z - half],
      [s.x + half, 8, s.z + half, s.z - half],
    ];
    return segments.map(([x0, x1, z0, z1]) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z0 - z1 }));
  }, []);
  const groundMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#141e24', roughness: 0.55, metalness: 0.2 }), []);
  const shaftMat = useMemo(() => toon('#0b1216', { side: THREE.BackSide }), []);
  const railMat = useMemo(() => emissive(PALETTE.amber, 0.6), []);

  return (
    <group name="placeholder-city">
      <instancedMesh ref={buildingsRef} args={[box, buildingMat, city.buildings.length]} frustumCulled={false} />
      <instancedMesh ref={windowsRef} args={[plane, windowMat, windowItems.length]} frustumCulled={false} key={windowItems.length} />
      <instancedMesh ref={propsRef} args={[box, propMat, props.length]} frustumCulled={false} />
      <lineSegments geometry={cables}>
        <lineBasicMaterial color="#05090b" fog />
      </lineSegments>
      {ground.map((g, i) => (
        <mesh key={i} name={i === 0 ? 'GROUND_street' : undefined} material={groundMat} position={[g.x, 0, g.z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[g.w, g.d]} />
        </mesh>
      ))}
      {/* Sidewalk kerbs and the wider dark ground beyond the street. */}
      <mesh position={[0, -0.05, -150]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[600, 700]} />
        <meshBasicMaterial color={PALETTE.voidDeep} />
      </mesh>
      <group position={[SHAFT_POSITION.x, 0, SHAFT_POSITION.z]}>
        <mesh position={[0, -9, 0]} material={shaftMat}>
          <boxGeometry args={[2.6, 18, 2.6]} />
        </mesh>
        <mesh position={[0, 0.55, 1.3]} material={railMat}><boxGeometry args={[2.6, 0.06, 0.06]} /></mesh>
        <mesh position={[0, 0.55, -1.3]} material={railMat}><boxGeometry args={[2.6, 0.06, 0.06]} /></mesh>
        <mesh position={[1.3, 0.55, 0]} material={railMat}><boxGeometry args={[0.06, 0.06, 2.6]} /></mesh>
      </group>
    </group>
  );
}
