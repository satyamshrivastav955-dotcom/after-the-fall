'use client';

/* eslint-disable react-hooks/immutability -- GLB scene graphs, mixers and materials are three.js objects mutated imperatively in the frame loop, outside React render. */

import { Outlines, useGLTF } from '@react-three/drei';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { MODELS_BASE } from '../config';
import type { Quality } from '../quality';
import { atmos } from './atmos';
import { live, world } from '../store';
import { wakeAt, wakePhase } from '../story';
import { EngineerMover } from './actors';
import { readMarkers, type Markers } from './markers';
import { convertMaterials, INK } from './materials';
import { clamp } from './math';
import { registry } from './registry';

export interface Manifest {
  version: number;
  stage: 'graybox' | 'final';
  files: { environment: string; machine: string; engineer: string };
  poster?: { base: string; widths: number[]; formats: string[]; aspect: string };
}

const url = (file: string) => (file.startsWith('/') ? file : `${MODELS_BASE}${file}`);

function findByName(root: THREE.Object3D, prefix: string) {
  let found: THREE.Object3D | null = null;
  root.traverse((object) => { if (!found && object.name.startsWith(prefix)) found = object; });
  return found as THREE.Object3D | null;
}

function OutlinedMeshes({ meshes, thickness }: { meshes: THREE.Mesh[]; thickness: number }) {
  return <>{meshes.map((mesh) => <Fragment key={mesh.uuid}>{createPortal(<Outlines thickness={thickness} color={INK} />, mesh, undefined)}</Fragment>)}</>;
}

/**
 * Plays a named clip on a loaded scene. The action is created inside the effect, so React's dev-mode
 * effect replay (mount → cleanup → mount) never plays an action whose bindings were just uncached.
 */
function useClip(root: THREE.Object3D, clips: THREE.AnimationClip[], name: string) {
  const mixer = useMemo(() => new THREE.AnimationMixer(root), [root]);
  const action = useRef<THREE.AnimationAction | null>(null);
  useEffect(() => {
    const clip = clips.find((c) => c.name === name) ?? clips[0];
    const next = clip ? mixer.clipAction(clip) : null;
    next?.play();
    action.current = next;
    return () => { action.current = null; mixer.stopAllAction(); mixer.uncacheRoot(root); };
  }, [clips, mixer, name, root]);
  return { mixer, action };
}

export function GltfWorld({ manifest, quality, onMarkers }: { manifest: Manifest; quality: Quality; onMarkers: (markers: Markers) => void }) {
  const [environment, machine, engineer] = useGLTF(
    [url(manifest.files.environment), url(manifest.files.machine), url(manifest.files.engineer)],
    false,
    true,
  );

  const converted = useMemo(() => ({
    environment: convertMaterials(environment.scene),
    machine: convertMaterials(machine.scene),
    engineer: convertMaterials(engineer.scene),
  }), [environment.scene, machine.scene, engineer.scene]);

  const markers = useMemo(() => readMarkers([environment.scene, machine.scene, engineer.scene]), [environment.scene, machine.scene, engineer.scene]);
  useLayoutEffect(() => { onMarkers(markers); }, [markers, onMarkers]);

  const machineRoot = useMemo(() => findByName(machine.scene, 'ACTOR_machine') ?? machine.scene, [machine.scene]);
  const sensor = useMemo(() => findByName(machine.scene, 'machine_sensor'), [machine.scene]);
  // The amber eye: the sensor's mesh whose material is the lens emissive.
  const lens = useMemo(() => {
    let found: THREE.Object3D | null = null;
    sensor?.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (found || !mesh.isMesh) return;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (list.some((m) => m.name.includes('lens'))) found = mesh;
    });
    return found as THREE.Object3D | null;
  }, [sensor]);
  const engineerRoot = useMemo(() => findByName(engineer.scene, 'ACTOR_engineer') ?? engineer.scene, [engineer.scene]);
  const scan = useClip(machineRoot, machine.animations, 'scan');
  const walk = useClip(engineerRoot, engineer.animations, 'walk');
  const speedRef = useRef(0);
  const camera = useThree((state) => state.camera);

  // Emissives by role: signboards sputter; the machine's lamps and eye answer the wake; windows follow the light level.
  const emissive = useMemo(
    () => [...converted.environment.emissives, ...converted.machine.emissives].map((material) => {
      material.userData.base ??= material.emissiveIntensity;
      const name = material.name;
      const role = name.includes('signboard') ? 'sign' : name.includes('lens') ? 'lens' : name.includes('machine_lamp') ? 'lamp' : 'window';
      return { material, role, base: material.userData.base as number };
    }),
    [converted],
  );

  useLayoutEffect(() => {
    const baked = [...converted.environment.baked, ...converted.machine.baked, ...converted.engineer.baked];
    baked.forEach((m) => registry.baked.add(m));
    registry.machine = machineRoot;
    registry.sensor = sensor;
    registry.lens = lens;
    return () => {
      baked.forEach((m) => registry.baked.delete(m));
      if (registry.machine === machineRoot) registry.machine = null;
      if (registry.sensor === sensor) registry.sensor = null;
      if (registry.lens === lens) registry.lens = null;
    };
  }, [converted, machineRoot, sensor, lens]);

  // The engineer root is placed by EngineerMover, so cancel any authored world offset.
  useLayoutEffect(() => { engineerRoot.position.set(0, 0, 0); engineerRoot.rotation.set(0, 0, 0); }, [engineerRoot]);

  // Wake: the sensor's forward axis (toward the lens) in its own space, and scratch values for the turn.
  const turn = useMemo(() => {
    const forward = new THREE.Vector3(0, 0, 1);
    if (sensor && lens) {
      sensor.updateWorldMatrix(true, true);
      const local = sensor.worldToLocal(lens.getWorldPosition(new THREE.Vector3()));
      local.y = 0;
      if (local.lengthSq() > 1e-4) forward.copy(local.normalize());
    }
    return { forward, base: new THREE.Quaternion(), look: new THREE.Quaternion(), dir: new THREE.Vector3(), seeded: false };
  }, [sensor, lens]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const s = world.get();
    const still = s.paused || s.reducedMotion;
    scan.mixer.update(still ? 0 : dt);
    if (!scan.action.current && sensor && !still) sensor.rotation.y = Math.sin(state.clock.elapsedTime * 0.32) * 0.55;

    // The machine wakes and turns its head to the visitor (the camera), then returns to its scan.
    const w = s.reducedMotion || s.intro !== 'done' ? 0 : wakeAt(live.street);
    const power = wakePhase.power(w);
    if (sensor) {
      if (!still || !turn.seeded) { turn.base.copy(sensor.quaternion); turn.seeded = true; }
      else sensor.quaternion.copy(turn.base);
      const amount = wakePhase.turn(w);
      if (amount > 0.001 && sensor.parent) {
        sensor.parent.updateWorldMatrix(true, false);
        turn.dir.copy(camera.position);
        sensor.parent.worldToLocal(turn.dir).sub(sensor.position).normalize();
        turn.look.setFromUnitVectors(turn.forward, turn.dir);
        sensor.quaternion.slerp(turn.look, amount);
      }
    }

    const moving = still ? 0 : clamp(speedRef.current / 1.4);
    if (walk.action.current) walk.action.current.timeScale = moving;
    walk.mixer.update(dt);

    const t = still ? 0 : state.clock.elapsedTime;
    const lit = atmos.exposure;
    const detected = wakePhase.detected(w);
    emissive.forEach(({ material, role, base }, i) => {
      if (role === 'sign') {
        const n = Math.sin(t * (5.3 + i * 2.1)) * Math.sin(t * (1.7 + i * 0.9) + i);
        material.emissiveIntensity = base * atmos.windows * lit * (n > 0.86 ? 0.3 : n > 0.7 ? 0.75 : 1);
      } else if (role === 'lens') {
        // The eye keeps burning through the reveal's blackout, and flares when it finds the visitor.
        material.emissiveIntensity = base * (1 + 2.2 * power + 2.5 * detected * (0.75 + 0.25 * Math.sin(t * 22)));
      } else if (role === 'lamp') {
        material.emissiveIntensity = base * Math.max(lit, 0.15) * (1 + 1.6 * power);
      } else {
        material.emissiveIntensity = base * atmos.windows * lit;
      }
    });
  });

  const outlined = quality.outlines;
  return (
    <>
      <primitive object={environment.scene} />
      <primitive object={machine.scene} />
      <EngineerMover path={markers.path} speedRef={speedRef} facing={-1}>
        <primitive object={engineerRoot} />
      </EngineerMover>
      {/* drei's default (screenspace={false}) measures thickness in screen pixels: thin cel ink lines. */}
      {outlined && <OutlinedMeshes meshes={converted.machine.toonMeshes} thickness={1.6} />}
      {outlined && <OutlinedMeshes meshes={converted.engineer.toonMeshes} thickness={1.1} />}
    </>
  );
}
