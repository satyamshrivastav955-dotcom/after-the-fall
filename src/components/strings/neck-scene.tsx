'use client';

import { Environment, Lightformer } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { sound } from '@/components/audio/engine';
import { clamp, damp, seeded, smooth } from '@/components/three/scene/math';
import type { Tier } from '@/components/three/quality';
import { live, world } from '@/components/three/store';
import { makeRider, type Spot } from './rider';
import { midi, type TabNote } from './tab';

/**
 * The guitar neck the visitor flies along (units: centimetres, strings along z, the pick at PICK). Everything is
 * built here: rosewood board, frets, inlays and six steel strings that really vibrate (a standing wave in the
 * vertex shader, plus the blurred envelope the eye sees). Skills arrive as notes on the strings.
 */
export interface NeckState {
  /** Score position the scroll asks for, and the smoothed one the picture is at. */
  target: number;
  t: number;
  /** DOM chips to pin to the notes. */
  chips: (HTMLElement | null)[];
  /** The sheet K-7 is drawn on (rider.ts). */
  unit: HTMLCanvasElement | null;
  onHit: (note: TabNote, on: boolean) => void;
}

const FRET = 4.6; // centimetres of neck per fret (and per note)
const NEAR = 14;
const FAR = -92;
const GAP = 0.98; // string spacing
const WIDTH = GAP * 5 + 1.15;
const RISE = 0.42; // strings above the board
const PICK = -2.6; // where a note is struck, along the neck
const RADIUS = [0.074, 0.062, 0.05, 0.038, 0.031, 0.026];
const stringX = (i: number) => (i - 2.5) * GAP;

const MARKED = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];

/** Rosewood: dark brown, long uneven pores along the neck. */
function rosewood() {
  const [w, h] = [512, 2048];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  const rand = seeded(7);
  c.fillStyle = '#2a1812';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    const x = rand() * w;
    const width = 6 + rand() * 46;
    const g = c.createLinearGradient(x - width, 0, x + width, 0);
    const tone = rand() > 0.5 ? '92,52,34' : '14,7,5';
    g.addColorStop(0, `rgba(${tone},0)`);
    g.addColorStop(0.5, `rgba(${tone},${0.1 + rand() * 0.22})`);
    g.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = g;
    c.fillRect(x - width, 0, width * 2, h);
  }
  for (let i = 0; i < 5200; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 20 + rand() * 150;
    c.strokeStyle = rand() > 0.28 ? `rgba(8,4,3,${0.18 + rand() * 0.4})` : `rgba(150,92,60,${0.06 + rand() * 0.12})`;
    c.lineWidth = 0.6 + rand() * 1.1;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + (rand() - 0.5) * 6, y + len / 2, x + (rand() - 0.5) * 5, y + len);
    c.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** The wrap wire of the three low strings, as a bump map repeated along the string. */
function winding() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 32;
  const c = canvas.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, '#000');
  g.addColorStop(0.5, '#fff');
  g.addColorStop(1, '#000');
  c.fillStyle = g;
  c.fillRect(0, 0, 4, 32);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** Camera set-ups, one per skill group, plus the way in and the way out: position, look-at, fov, roll. */
const SHOTS: { pos: [number, number, number]; look: [number, number, number]; fov: number; roll: number }[] = [
  { pos: [0.4, 13, 17], look: [0, -1, -20], fov: 34, roll: -0.12 },
  { pos: [-1.6, 5.4, 10.5], look: [0.5, -0.4, -16], fov: 36, roll: 0.03 },
  { pos: [4.6, 3.1, 8.2], look: [-1.8, -0.1, -17], fov: 38, roll: -0.11 },
  { pos: [-4.8, 4.0, 8.6], look: [1.4, -0.4, -15], fov: 38, roll: 0.14 },
  { pos: [2.6, 6.2, 10], look: [-0.9, 0.3, -20], fov: 36, roll: 0.17 },
  { pos: [2.4, 4.4, 10.2], look: [-1.0, 0.1, -20], fov: 34, roll: -0.05 },
  { pos: [0, 17, 21], look: [0, 0, -26], fov: 30, roll: 0.05 },
];

function Neck({ notes, starts, length, state: shared, tier }: { notes: TabNote[]; starts: number[]; length: number; state: RefObject<NeckState>; tier: Tier }) {
  const { camera, size, gl } = useThree();
  const board = useRef<THREE.Mesh>(null);
  const frets = useRef<THREE.InstancedMesh>(null);
  const inlays = useRef<THREE.InstancedMesh>(null);
  const beads = useRef<THREE.InstancedMesh>(null);
  const flash = useRef<THREE.PointLight>(null);
  const shade = useRef<THREE.Mesh>(null);
  const rider = useRef<{ on: HTMLCanvasElement; go: ReturnType<typeof makeRider> } | null>(null);
  const tall = useRef<{ size: string; h: number[] }>({ size: '', h: [] });
  const play = useRef({ amp: new Float32Array(6), band: new Float32Array(6), ring: new Float32Array(6).fill(9), strum: 0, time: 0, glow: 0, idle: 9, px: 0, py: 0, pointer: null as number | null });

  const kit = useMemo(() => {
    const wood = rosewood();
    wood.repeat.set(1, 1.15);
    const boardGeometry = new THREE.PlaneGeometry(WIDTH, NEAR - FAR, 28, 1);
    boardGeometry.rotateX(-Math.PI / 2);
    const position = boardGeometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i += 1) position.setY(i, -(position.getX(i) ** 2) / 44); // the board's radius
    boardGeometry.computeVertexNormals();
    const wrap = winding();
    const strings = RADIUS.map((radius, i) => {
      const geometry = new THREE.CylinderGeometry(radius, radius, NEAR - FAR, 10, 220, true);
      geometry.rotateX(Math.PI / 2);
      geometry.translate(0, 0, (NEAR + FAR) / 2);
      const wound = i < 3;
      const map = wound ? wrap.clone() : null;
      if (map) { map.repeat.set(1, (NEAR - FAR) / (radius * 1.15)); map.needsUpdate = true; }
      const uniforms = { uAmp: { value: 0 }, uTime: { value: 0 }, uRate: { value: 34 + i * 7 } };
      const material = new THREE.MeshStandardMaterial({ color: wound ? '#c9b79c' : '#dfe6ea', metalness: 1, roughness: wound ? 0.34 : 0.2, bumpMap: map, bumpScale: 1.4, envMapIntensity: 1.5 });
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uAmp, uTime, uRate;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            float along = clamp((position.z - (${FAR.toFixed(1)})) / ${(NEAR - FAR).toFixed(1)}, 0.0, 1.0);
            float wave = sin(along * 3.14159) * sin(uTime * uRate) + 0.35 * sin(along * 9.42478) * sin(uTime * uRate * 2.03);
            transformed.x += uAmp * wave;
            transformed.y += uAmp * 0.35 * wave;`);
      };
      // What the eye sees of a ringing string: the blurred envelope, brightest at its edges.
      const envelope = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uAmp: uniforms.uAmp, uColor: { value: new THREE.Color(wound ? '#e0a55c' : '#a9d3df') } },
        vertexShader: `uniform float uAmp; varying float vSide; varying float vDepth;
          void main() {
            float along = clamp((position.z - (${FAR.toFixed(1)})) / ${(NEAR - FAR).toFixed(1)}, 0.0, 1.0);
            vec3 p = position; vSide = position.x;
            p.x *= ${radius.toFixed(3)} + uAmp * 1.25 * sin(along * 3.14159);
            vec4 mv = modelViewMatrix * vec4(p, 1.0); vDepth = -mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `uniform float uAmp; uniform vec3 uColor; varying float vSide; varying float vDepth;
          void main() {
            float edge = 0.32 / sqrt(max(1.0 - vSide * vSide * 0.985, 0.02));
            float a = edge * smoothstep(0.0, 0.05, uAmp) * (1.0 - smoothstep(30.0, 78.0, vDepth)) * 0.42;
            gl_FragColor = vec4(uColor * a, a);
          }`,
      });
      return { geometry, material, envelope, uniforms, map };
    });
    const ribbon = new THREE.PlaneGeometry(2, NEAR - FAR, 14, 90);
    ribbon.rotateX(-Math.PI / 2);
    ribbon.translate(0, 0, (NEAR + FAR) / 2);
    const ring = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uRing: { value: play.current.ring }, uColor: { value: new THREE.Color('#f0b46a') } },
      vertexShader: `uniform float uRing[6]; varying vec2 vUv; varying float vK;
        void main() {
          vUv = uv * 2.0 - 1.0; vK = uRing[gl_InstanceID];
          vec3 p = position * (0.4 + vK * 3.4);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform vec3 uColor; varying vec2 vUv; varying float vK;
        void main() {
          float d = length(vUv);
          float a = (smoothstep(0.62, 0.86, d) * (1.0 - smoothstep(0.88, 1.0, d)) + 0.35 * exp(-d * d * 7.0)) * max(0.0, 1.0 - vK);
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColor * a * 1.5, a);
        }`,
    });
    return { wood, wrap, boardGeometry, strings, ribbon, ring };
  }, []);

  useEffect(() => () => {
    kit.wood.dispose(); kit.wrap.dispose(); kit.boardGeometry.dispose(); kit.ribbon.dispose(); kit.ring.dispose();
    kit.strings.forEach((s) => { s.geometry.dispose(); s.material.dispose(); s.envelope.dispose(); s.map?.dispose(); });
  }, [kit]);

  // The mouse strums: crossing a string plucks it.
  useEffect(() => {
    const el = gl.domElement.closest<HTMLElement>('[data-neck]');
    if (!el) return undefined;
    const move = (event: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect();
      play.current.px = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      play.current.py = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      play.current.pointer = event.pointerType === 'mouse' ? performance.now() : null;
    };
    el.addEventListener('pointermove', move, { passive: true });
    return () => el.removeEventListener('pointermove', move);
  }, [gl]);

  const v = useMemo(() => ({
    m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), look: new THREE.Vector3(), pos: new THREE.Vector3(),
    ray: new THREE.Raycaster(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -RISE), hit: new THREE.Vector3(), lastX: null as number | null, c: new THREE.Color(),
  }), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = world.get();
    const state = shared.current;
    const st = play.current;
    const before = state.t;
    // Follow the scroll closely, but never tear through the score: a big jump lands just short and plays in.
    if (Math.abs(state.target - state.t) > 9) state.t = state.target - Math.sign(state.target - state.t) * 2.5;
    state.t = damp(state.t, state.target, 7.5, dt);
    const { t } = state;
    const speed = Math.abs(t - before) / Math.max(dt, 1e-3);
    st.idle = speed > 0.06 ? 0 : st.idle + dt;
    live.play = damp(live.play, st.idle < 0.55 ? 1 : 0, st.idle < 0.55 ? 12 : 5, dt);
    if (!s.paused) st.time += dt;

    const strike = (string: number, fret: number, velocity: number) => {
      st.amp[string] = Math.min(0.42, st.amp[string] + 0.34 * velocity);
      st.ring[string] = 0;
      st.glow = Math.min(1.6, st.glow + 0.9 * velocity);
      sound.pluck(midi(string, fret), velocity, stringX(string) / 4);
    };
    if (before !== t) {
      const [a, b] = before < t ? [before, t] : [t, before];
      const crossed = notes.filter((note) => note.t > a && note.t <= b);
      crossed.forEach((note, i) => {
        state.onHit(note, before < t);
        if (before < t && i >= crossed.length - 3) strike(note.string, note.fret, 0.8);
      });
    }

    // Strum with the mouse.
    if (st.pointer !== null && performance.now() - st.pointer < 120) {
      v.ray.setFromCamera(new THREE.Vector2(st.px, -st.py), camera);
      if (v.ray.ray.intersectPlane(v.plane, v.hit) && v.hit.z < NEAR && v.hit.z > -46) {
        if (v.lastX !== null && Math.abs(v.hit.x - v.lastX) < WIDTH) {
          for (let i = 0; i < 6; i += 1) {
            const x = stringX(i);
            if ((v.lastX - x) * (v.hit.x - x) < 0) { strike(i, [3, 3, 5, 3, 3, 3][i], 0.55); st.strum = 1; }
          }
        }
        v.lastX = v.hit.x;
      } else v.lastX = null;
    } else v.lastX = null;

    // Strings ring down; while music plays each one also answers its own part of the spectrum.
    sound.bands(st.band);
    kit.strings.forEach((string, i) => {
      st.amp[i] *= Math.exp(-dt * (1.5 + i * 0.16));
      const idle = 0.006 + 0.004 * Math.sin(st.time * 1.7 + i * 1.3);
      string.uniforms.uAmp.value = s.paused ? 0 : idle + st.amp[i] + st.band[i] * 0.16;
      string.uniforms.uTime.value = st.time;
      st.ring[i] = Math.min(9, st.ring[i] + dt * 2.1);
    });
    st.glow *= Math.exp(-dt * 4.2);
    st.strum *= Math.exp(-dt * 6);
    if (flash.current) flash.current.intensity = 26 + st.glow * 130;

    // The neck slides under the pick: frets and inlays repeat, the grain travels with them.
    const travel = t * FRET;
    const offset = travel % FRET;
    const first = Math.floor(travel / FRET);
    if (board.current) kit.wood.offset.y = ((travel / (NEAR - FAR)) * 1.15) % 2;
    if (frets.current) {
      for (let i = 0; i < frets.current.count; i += 1) {
        v.m.makeRotationZ(Math.PI / 2).setPosition(0, 0.02, NEAR - 2 + offset - i * FRET);
        frets.current.setMatrixAt(i, v.m);
      }
      frets.current.instanceMatrix.needsUpdate = true;
    }
    if (inlays.current) {
      let n = 0;
      const count = inlays.current.count;
      for (let i = 0; i < 23 && n < count; i += 1) {
        const z = NEAR - 2 + offset - i * FRET;
        const number = ((i + first) % 24) + 1;
        if (!MARKED.includes(number)) continue;
        for (const x of number % 12 === 0 ? [-GAP * 1.5, GAP * 1.5] : [0]) {
          if (n >= count) break;
          v.m.makeRotationX(-Math.PI / 2).setPosition(x, 0.012 - (x * x) / 44, z - FRET / 2);
          inlays.current.setMatrixAt(n, v.m);
          n += 1;
        }
      }
      for (; n < count; n += 1) inlays.current.setMatrixAt(n, v.m.makeScale(0, 0, 0));
      inlays.current.instanceMatrix.needsUpdate = true;
    }

    // Camera: one set-up per group, moving during the rests. Portrait screens stand further back.
    let at = 0;
    for (let i = 0; i < starts.length; i += 1) at += smooth(starts[i] - 3, starts[i] - 0.4, t);
    at += smooth(length - 2.4, length, t);
    const i0 = Math.min(Math.floor(at), SHOTS.length - 2);
    const k = at - i0;
    const [from, to] = [SHOTS[i0], SHOTS[i0 + 1]];
    const back = size.width / size.height < 1 ? 1.35 : 1;
    v.pos.set(...from.pos).lerp(v.s.set(...to.pos), k);
    v.look.set(...from.look).lerp(v.s.set(...to.look), k);
    const drift = s.paused ? 0 : 1;
    v.pos.x += (st.px * 0.7 + Math.sin(st.time * 0.31) * 0.25) * drift;
    v.pos.y += (-st.py * 0.35 + Math.sin(st.time * 0.23) * 0.15) * drift - st.glow * 0.03;
    camera.position.copy(v.pos).multiplyScalar(back);
    camera.lookAt(v.look);
    camera.rotateZ(THREE.MathUtils.lerp(from.roll, to.roll, k));
    const lens = camera as THREE.PerspectiveCamera;
    // Lift the horizon: the picture belongs in the lower two thirds, under the title.
    lens.setViewOffset(size.width, size.height, 0, -size.height * (back > 1 ? 0.2 : 0.13), size.width, size.height);
    const fov = THREE.MathUtils.lerp(from.fov, to.fov, k);
    if (Math.abs(lens.fov - fov) > 0.01) lens.fov = fov;
    lens.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Where a label sits: its lower edge, and its size.
    const pin = (note: TabNote) => {
      const z = Math.min((t - note.t) * FRET, 9);
      v.p.set(stringX(note.string), RISE + 0.55, PICK + z);
      const depth = v.p.distanceTo(camera.position);
      v.p.project(camera);
      return { x: (v.p.x * 0.5 + 0.5) * size.width, y: (-v.p.y * 0.5 + 0.5) * size.height, scale: clamp(17 / depth, 0.34, 1.5) * (z > 0 ? 1 + 0.25 * smooth(0, 2.5, z) : 1) };
    };
    const frame = `${size.width}x${size.height}`;
    if (tall.current.size !== frame) tall.current = { size: frame, h: [] };

    // Notes: an amber bead on the string, with its DOM label pinned above it.
    notes.forEach((note, n) => {
      const z = -(note.t - t) * FRET;
      const visible = z > -58 && z < 9;
      const struck = z > 0;
      const near = smooth(-58, -40, z) * (struck ? 1 - smooth(0, 7, z) : 1);
      const legible = smooth(-37, -27, z) * (struck ? 1 - smooth(1.5, 7, z) : 1);
      const size3 = visible ? (0.3 + (struck ? 0.25 * smooth(0, 3, z) : 0)) * near : 0;
      v.p.set(stringX(note.string), RISE, PICK + Math.min(z, 9));
      v.m.compose(v.p, v.q.identity(), v.s.setScalar(size3));
      beads.current?.setMatrixAt(n, v.m);
      beads.current?.setColorAt(n, v.c.set(struck ? '#fff1d8' : '#ff9d3f').multiplyScalar(struck ? 2.4 : 1));
      const chip = state.chips[n];
      if (!chip) return;
      if (!visible || legible < 0.02) { if (chip.dataset.on !== 'false') chip.dataset.on = 'false'; return; }
      const at = pin(note);
      chip.dataset.on = 'true';
      tall.current.h[n] ??= chip.offsetHeight;
      chip.dataset.struck = struck ? 'true' : 'false';
      chip.style.opacity = legible.toFixed(3);
      chip.style.zIndex = String(Math.round(z + 100));
      chip.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${at.scale.toFixed(3)})`;
    });

    // K-7, on the labels and on the board.
    if (state.unit && rider.current?.on !== state.unit) rider.current = { on: state.unit, go: makeRider(notes, state.unit) };
    if (state.unit && rider.current) {
      // In the wide shots at both ends the pick is out of the frame, so he waits further up the neck.
      const z = PICK - 9 * (1 - smooth(0, 1, at)) - 12 * smooth(SHOTS.length - 2, SHOTS.length - 1, at);
      const board = (x: number, y = RISE): Spot => { v.p.set(x * GAP, y, z).project(camera); return { x: (v.p.x * 0.5 + 0.5) * size.width, y: (-v.p.y * 0.5 + 0.5) * size.height }; };
      const [low, high] = [board(0), board(0, RISE + 1)];
      const away = v.p.set(0, RISE, z).distanceTo(camera.position);
      const unit = size.height / (2 * away * Math.tan(THREE.MathUtils.degToRad(lens.fov / 2)));
      let beat = 0;
      for (const b of st.band) beat = Math.max(beat, b);
      const spot = rider.current.go({
        t, speed, idle: st.idle, time: st.time, dt: s.paused ? 0 : dt, beat, strum: st.strum,
        S: clamp(unit * 2.35, 72, size.height * 0.25), lean: Math.atan2(high.x - low.x, low.y - high.y),
        pointer: st.pointer === null ? null : { x: (st.px * 0.5 + 0.5) * size.width, y: (st.py * 0.5 + 0.5) * size.height },
        note: (note) => { const at = pin(note); const h = tall.current.h[note.index] ?? 40; return { x: at.x, y: at.y - (h * (1 + at.scale)) / 2 + 2 }; },
        board: (x) => board(x),
      });
      if (shade.current) {
        shade.current.position.set(spot.x * GAP, RISE + 0.03, z + 0.05);
        shade.current.scale.setScalar(1 - spot.up * 0.35);
        (shade.current.material as THREE.MeshBasicMaterial).opacity = 0.62 * (1 - spot.up * 0.6);
      }
    }
    if (beads.current) {
      beads.current.instanceMatrix.needsUpdate = true;
      if (beads.current.instanceColor) beads.current.instanceColor.needsUpdate = true;
    }
  });

  const low = tier === 'low';
  return (
    <>
      <fog attach="fog" args={['#070c12', 22, 84]} />
      <Environment resolution={low ? 64 : 256} frames={1}>
        <Lightformer form="rect" intensity={5} color="#bfe0ea" position={[-6, 8, -6]} rotation-x={Math.PI / 2} scale={[2.4, 22, 1]} />
        <Lightformer form="rect" intensity={3.4} color="#ffb765" position={[9, 3, 2]} rotation-y={-Math.PI / 2} scale={[14, 1.4, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#2d6a7c" position={[0, 4, -14]} scale={[22, 3, 1]} />
        <Lightformer form="ring" intensity={2} color="#ffffff" position={[3, 10, 6]} rotation-x={Math.PI / 2} scale={1.6} />
      </Environment>
      <pointLight ref={flash} position={[0, 3.2, PICK + 1]} color="#ffad5a" intensity={26} distance={34} decay={1.7} />
      <pointLight position={[-9, 7, -26]} color="#3f93aa" intensity={260} distance={70} decay={1.7} />
      <pointLight position={[10, 5, -46]} color="#c1702f" intensity={240} distance={60} decay={1.7} />

      <mesh ref={board} geometry={kit.boardGeometry} position={[0, 0, (NEAR + FAR) / 2]}>
        <meshPhysicalMaterial map={kit.wood} bumpMap={kit.wood} bumpScale={0.7} roughness={0.46} metalness={0} clearcoat={low ? 0 : 0.35} clearcoatRoughness={0.38} envMapIntensity={0.9} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (WIDTH / 2 + 0.06), -0.42, (NEAR + FAR) / 2]}>
          <boxGeometry args={[0.16, 0.62, NEAR - FAR]} />
          <meshPhysicalMaterial color="#d9c9a4" roughness={0.35} clearcoat={0.6} envMapIntensity={0.9} />
        </mesh>
      ))}
      <instancedMesh ref={frets} args={[undefined, undefined, 23]} frustumCulled={false}>
        <capsuleGeometry args={[0.115, WIDTH - 0.1, 5, 12]} />
        <meshStandardMaterial color="#d3d6d4" metalness={1} roughness={0.22} envMapIntensity={1.5} />
      </instancedMesh>
      <instancedMesh ref={inlays} args={[undefined, undefined, 14]} frustumCulled={false}>
        <circleGeometry args={[0.36, 28]} />
        <meshPhysicalMaterial color="#efe6d2" roughness={0.18} metalness={0.1} clearcoat={1} iridescence={low ? 0 : 0.8} envMapIntensity={1.3} />
      </instancedMesh>
      {kit.strings.map((string, i) => (
        <group key={i} position={[stringX(i), RISE, 0]}>
          <mesh geometry={string.geometry} material={string.material} frustumCulled={false} />
          <mesh geometry={kit.ribbon} material={string.envelope} frustumCulled={false} renderOrder={3} />
        </group>
      ))}
      <instancedMesh ref={beads} args={[undefined, undefined, notes.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 18, 14]} />
        <meshPhysicalMaterial emissive="#ff7d1e" emissiveIntensity={0.55} roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} envMapIntensity={1.6} />
      </instancedMesh>
      <mesh ref={shade} rotation-x={-Math.PI / 2} renderOrder={2}>
        <circleGeometry args={[0.72, 32]} />
        <meshBasicMaterial color="#020405" transparent opacity={0} depthWrite={false} fog={false} />
      </mesh>
      <Rings material={kit.ring} />
    </>
  );
}

/** The burst where a note is struck, one per string. */
function Rings({ material }: { material: THREE.ShaderMaterial }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < 6; i += 1) mesh.current?.setMatrixAt(i, m.makeRotationX(-0.9).setPosition(stringX(i), RISE + 0.05, PICK));
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  }, []);
  return <instancedMesh ref={mesh} args={[undefined, undefined, 6]} material={material} frustumCulled={false} renderOrder={5}><planeGeometry args={[1, 1]} /></instancedMesh>;
}

export default function NeckScene({ active, tier, onReady, ...rest }: { notes: TabNote[]; starts: number[]; length: number; state: RefObject<NeckState>; tier: Tier; active: boolean; onReady: () => void }) {
  return (
    <Canvas
      dpr={tier === 'high' ? [1, 1.75] : tier === 'medium' ? [1, 1.35] : [1, 1.15]}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: true, stencil: false }}
      camera={{ fov: 34, near: 0.1, far: 140, position: [0.4, 13, 17] }}
      frameloop={active ? 'always' : 'never'}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.15;
        gl.domElement.setAttribute('aria-hidden', 'true');
        requestAnimationFrame(onReady);
      }}
      aria-hidden="true"
      tabIndex={-1}
    >
      <Neck {...rest} tier={tier} />
    </Canvas>
  );
}
