'use client';

import { Outlines } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { INTRO, PALETTE } from '../config';
import { live, world } from '../store';
import { walkAt } from '../story';
import { MACHINE_POSITION } from './markers';
import { registry } from './registry';
import { INK, toon } from './materials';
import { clamp, damp, smooth } from './math';

/**
 * Where the Engineer is along PATH_engineer_* (0..1) for the current intro / scroll state (story.walkAt): he
 * walks into frame during the settle, stops with the camera while the machine wakes, then leads the camera to
 * the maintenance shaft and climbs down. `keys` are the arc-length fractions at the PATH keys.
 */
export function engineerU(keys: readonly number[]): number {
  const s = world.get();
  const opening = s.intro !== 'done' && !s.reducedMotion && live.introProgress < 1;
  const intro = opening ? smooth(INTRO.walk[0] / INTRO.seconds, INTRO.walk[1] / INTRO.seconds, live.introProgress) : null;
  return walkAt(keys, intro, live.street, live.shaft);
}

/**
 * Moves its children along the walk path and reports walking speed (metres/second) through `speedRef`.
 * Used for both the placeholder figure and Lane C's rigged engineer.glb.
 */
export function EngineerMover({ path, speedRef, facing = 1, children }: {
  path: THREE.Vector3[];
  speedRef: React.RefObject<number>;
  /** +1 if the model's front is +Z (placeholder), −1 if it faces −Z (Lane C's engineer.glb). */
  facing?: 1 | -1;
  children: ReactNode;
}) {
  const group = useRef<THREE.Group>(null);
  const curve = useMemo(() => {
    const c = new THREE.CatmullRomCurve3(path, false, 'centripetal');
    c.arcLengthDivisions = Math.max(1, path.length - 1) * 40; // whole samples per key, so keys land exactly
    return c;
  }, [path]);
  const length = useMemo(() => curve.getLength(), [curve]);
  // Arc-length fraction at each PATH key (story.walkAt times the walk against them).
  const keys = useMemo(() => {
    const lengths = curve.getLengths();
    const total = lengths[lengths.length - 1] || 1;
    return path.map((_, i) => lengths[i * 40] / total);
  }, [curve, path]);
  const state = useRef({ u: -1, heading: 0, walkHeading: 0 });
  const tangent = useMemo(() => new THREE.Vector3(), []);
  const view = useMemo(() => ({ frustum: new THREE.Frustum(), matrix: new THREE.Matrix4(), body: new THREE.Sphere(new THREE.Vector3(), 1.3) }), []);

  useEffect(() => {
    const g = group.current;
    registry.engineer = g;
    return () => { if (registry.engineer === g) registry.engineer = null; };
  }, []);

  useFrame(({ camera }, rawDt) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(rawDt, 0.1);
    const target = engineerU(keys);
    const s = state.current;
    if (s.u < 0) s.u = target;
    const previous = s.u;
    // Walk toward the target at a human pace instead of teleporting with fast scrolls. While he is out of shot
    // (a fast scroll carried the camera past him) he catches up quickly, unseen, and walks back into frame.
    view.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    view.frustum.setFromProjectionMatrix(view.matrix);
    view.body.center.copy(g.position).y += 0.9;
    const pace = view.frustum.intersectsSphere(view.body) ? 1 : 6;
    const maxStep = (1.6 * dt * pace) / length;
    s.u += clamp(target - s.u, -maxStep * 3, maxStep * 1.6);
    curve.getPointAt(clamp(s.u), g.position);
    curve.getTangentAt(clamp(s.u), tangent);
    // Heading follows the walk; on the shaft ladder (tangent mostly vertical) he turns round to face the rungs,
    // i.e. back the way he came, and climbs down.
    if (Math.hypot(tangent.x, tangent.z) > 0.3) s.walkHeading = Math.atan2(tangent.x, tangent.z);
    const climbing = Math.abs(tangent.y) > 0.8;
    const heading = s.walkHeading + (climbing ? Math.PI : 0) + (facing === 1 ? 0 : Math.PI);
    // Shortest-arc damping so the figure never spins through ±π.
    const delta = Math.atan2(Math.sin(heading - s.heading), Math.cos(heading - s.heading));
    s.heading = damp(s.heading, s.heading + delta, 6, dt);
    g.rotation.y = s.heading;
    const metresPerSecond = dt > 0 ? (Math.abs(s.u - previous) * length) / dt : 0;
    speedRef.current = damp(speedRef.current ?? 0, metresPerSecond, 8, dt);
  });

  return <group ref={group}>{children}</group>;
}

/** Placeholder THE ENGINEER: long weathered blue-grey coat, dark hair, bag, boots. About 1.78 m. */
export function PlaceholderEngineer({ speedRef, outlines }: { speedRef: React.RefObject<number>; outlines: boolean }) {
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const coat = useRef<THREE.Mesh>(null);
  const phase = useRef(0);
  const mats = useMemo(() => ({
    coat: toon('#4d6170'),
    dark: toon('#161c21'),
    skin: toon('#b58e76'),
    hair: toon('#0e1215'),
    bag: toon('#3a332c'),
    belt: toon('#2a2621'),
  }), []);
  const outline = outlines ? <Outlines thickness={0.012} color={INK} /> : null;

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const s = world.get();
    const moving = s.paused || s.reducedMotion ? 0 : clamp((speedRef.current ?? 0) / 1.4);
    phase.current += dt * 7.2 * moving;
    const swing = Math.sin(phase.current) * 0.42 * moving;
    if (legL.current) legL.current.rotation.x = swing;
    if (legR.current) legR.current.rotation.x = -swing;
    if (armL.current) armL.current.rotation.x = -swing * 0.7;
    if (armR.current) armR.current.rotation.x = swing * 0.5;
    if (body.current) body.current.position.y = Math.abs(Math.cos(phase.current)) * 0.035 * moving;
    if (coat.current) coat.current.rotation.x = -0.05 - 0.06 * moving + Math.sin(phase.current * 2) * 0.02 * moving;
  });

  return (
    <group name="ACTOR_engineer_placeholder">
      <group ref={body}>
        {[0, 1].map((i) => (
          <group key={i} ref={i ? legR : legL} position={[i ? 0.1 : -0.1, 0.92, 0]}>
            <mesh material={mats.dark} position={[0, -0.44, 0]}><boxGeometry args={[0.13, 0.86, 0.14]} />{outline}</mesh>
            <mesh material={mats.dark} position={[0, -0.86, 0.05]}><boxGeometry args={[0.15, 0.12, 0.28]} /></mesh>
          </group>
        ))}
        <mesh ref={coat} material={mats.coat} position={[0, 0.98, 0]}><cylinderGeometry args={[0.19, 0.36, 1.08, 10, 1, true]} />{outline}</mesh>
        <mesh material={mats.coat} position={[0, 1.36, 0]}><capsuleGeometry args={[0.19, 0.34, 4, 10]} />{outline}</mesh>
        <mesh material={mats.belt} position={[0, 1.08, 0]}><cylinderGeometry args={[0.215, 0.215, 0.06, 12]} /></mesh>
        <mesh material={mats.bag} position={[0.27, 1.0, -0.06]} rotation-z={0.1}><boxGeometry args={[0.1, 0.26, 0.3]} />{outline}</mesh>
        <mesh material={mats.belt} position={[0, 1.3, 0]} rotation-z={0.7}><boxGeometry args={[0.04, 0.62, 0.42]} /></mesh>
        <mesh material={mats.skin} position={[0, 1.66, 0]}><sphereGeometry args={[0.105, 12, 10]} />{outline}</mesh>
        <mesh material={mats.hair} position={[0, 1.71, -0.02]} scale={[1.08, 0.8, 1.12]}><icosahedronGeometry args={[0.11, 1]} /></mesh>
        <mesh material={mats.coat} position={[0, 1.53, -0.04]}><cylinderGeometry args={[0.12, 0.17, 0.14, 10]} /></mesh>
        {[0, 1].map((i) => (
          <group key={i} ref={i ? armR : armL} position={[i ? 0.24 : -0.24, 1.48, 0]}>
            <mesh material={mats.coat} position={[0, -0.32, 0]}><capsuleGeometry args={[0.06, 0.5, 3, 8]} />{outline}</mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/**
 * Placeholder autonomous machine: an original tracked hauler about 14 m tall, dormant, with a slowly
 * scanning sensor head. Deliberately generic industrial forms: no franchise designs.
 */
export function PlaceholderMachine({ outlines }: { outlines: boolean }) {
  const sensor = useRef<THREE.Group>(null);
  const eye = useRef<THREE.MeshStandardMaterial>(null);
  const mats = useMemo(() => ({
    hull: toon('#36474f'),
    plate: toon('#2c3a41'),
    track: toon('#151d22'),
    rust: toon('#4a3d33'),
  }), []);
  const outline = outlines ? <Outlines thickness={0.05} color={INK} /> : null;

  useEffect(() => {
    const node = sensor.current;
    registry.sensor = node;
    return () => { if (registry.sensor === node) registry.sensor = null; };
  }, []);

  useFrame((state) => {
    const s = world.get();
    const t = s.paused || s.reducedMotion ? 0 : state.clock.elapsedTime;
    if (sensor.current) sensor.current.rotation.y = Math.sin(t * 0.32) * 0.55 + Math.sin(t * 0.11) * 0.2;
    if (eye.current) eye.current.emissiveIntensity = 2.6 + Math.sin(t * 2.1) * 0.25 + (Math.sin(t * 17.0) > 0.97 ? -1.6 : 0);
  });

  const wheels = [-4.4, -2.2, 0, 2.2, 4.4];
  return (
    <group name="ACTOR_machine_placeholder" position={MACHINE_POSITION} rotation-y={-0.42}>
      {[-3.5, 3.5].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh material={mats.track} position={[0, 1.6, 0]}><boxGeometry args={[2.4, 3.2, 12.4]} />{outline}</mesh>
          {wheels.map((z) => (
            <mesh key={z} material={mats.rust} position={[x > 0 ? 1.25 : -1.25, 1.6, z]} rotation-z={Math.PI / 2}><cylinderGeometry args={[1.05, 1.05, 0.2, 14]} /></mesh>
          ))}
        </group>
      ))}
      <mesh material={mats.hull} position={[0, 5.4, -0.4]}><boxGeometry args={[7.6, 4.6, 10.2]} />{outline}</mesh>
      <mesh material={mats.plate} position={[0, 5.0, 5.4]} rotation-x={-0.5}><boxGeometry args={[7.2, 3.4, 1.0]} />{outline}</mesh>
      <mesh material={mats.hull} position={[-0.6, 9.2, -1.2]}><boxGeometry args={[5.2, 2.8, 6.2]} />{outline}</mesh>
      <mesh material={mats.plate} position={[2.6, 8.6, 1.4]} rotation-z={-0.2}><boxGeometry args={[0.6, 2.6, 3.4]} /></mesh>
      <mesh material={mats.track} position={[-0.6, 11.4, -0.6]}><cylinderGeometry args={[0.55, 0.7, 1.8, 10]} /></mesh>
      <group ref={sensor} name="machine_sensor" position={[-0.6, 12.9, -0.4]}>
        <mesh material={mats.hull}><boxGeometry args={[3.0, 1.3, 2.2]} />{outline}</mesh>
        <mesh position={[0, 0, 1.15]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.32, 0.32, 0.12, 18]} />
          <meshStandardMaterial ref={eye} color="#000000" emissive={PALETTE.amberHot} emissiveIntensity={3} roughness={1} metalness={0} />
        </mesh>
        <mesh material={mats.plate} position={[0.9, 0.85, -0.5]}><boxGeometry args={[0.12, 0.9, 0.12]} /></mesh>
        <mesh material={mats.plate} position={[-1.0, 1.4, -0.7]}><cylinderGeometry args={[0.03, 0.03, 2.4, 6]} /></mesh>
      </group>
      {/* Folded manipulator arm on the street side. */}
      <group position={[-4.1, 7.6, 1.8]} rotation-z={0.25}>
        <mesh material={mats.plate} position={[0, -1.4, 0]}><boxGeometry args={[0.8, 3.4, 0.9]} />{outline}</mesh>
        <mesh material={mats.rust} position={[0.3, -3.3, 0.6]} rotation-x={0.9}><boxGeometry args={[0.6, 2.4, 0.7]} />{outline}</mesh>
      </group>
    </group>
  );
}
