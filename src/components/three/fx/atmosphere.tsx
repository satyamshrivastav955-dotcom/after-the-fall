'use client';

/* eslint-disable react-hooks/immutability -- shader uniforms and light intensities are three.js state, updated imperatively in the frame loop outside React render. */

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PALETTE } from '../config';
import { atmos } from '../scene/atmos';
import { useMarkers } from '../scene/context';
import { seeded } from '../scene/math';
import { live, world } from '../store';
import { wakeAt, wakePhase } from '../story';
import { motion } from './motion';

const fogVertex = /* glsl */ `
varying vec2 vUv;
varying float vDepth;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const fogFragment = /* glsl */ `
uniform float uTime, uOpacity, uSeed;
uniform vec3 uColor;
varying vec2 vUv;
varying float vDepth;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return v;
}
void main() {
  vec2 q = vUv * vec2(3.0, 1.4) + vec2(uTime * 0.018 + uSeed, uSeed * 0.37);
  float n = fbm(q + fbm(q * 0.7 - uTime * 0.01));
  float edge = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x) * smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  float near = smoothstep(1.5, 9.0, vDepth);
  float a = uOpacity * edge * near * smoothstep(0.25, 0.85, n);
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}`;

/** Layered soft fog cards at FX_fog_* markers, lighter with distance (atmospheric perspective). */
export function FogCards({ count }: { count: number }) {
  const markers = useMarkers();
  const cards = useMemo(() => markers.fog.slice(0, count), [markers.fog, count]);
  const geometry = useMemo(() => new THREE.PlaneGeometry(2, 2), []);
  const materials = useMemo(() => cards.map((card, i) => {
    const far = THREE.MathUtils.clamp(-card.pos.z / 260, 0, 1);
    const color = new THREE.Color(PALETTE.void).lerp(new THREE.Color('#3d5f6a'), 0.35 + far * 0.5);
    return new THREE.ShaderMaterial({
      vertexShader: fogVertex, fragmentShader: fogFragment, transparent: true, depthWrite: false, fog: false,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.3 + far * 0.4 }, uSeed: { value: i * 3.17 }, uColor: { value: color } },
    });
  }), [cards]);

  useEffect(() => () => { materials.forEach((m) => m.dispose()); }, [materials]);
  useEffect(() => () => { geometry.dispose(); }, [geometry]);
  const base = useMemo(() => materials.map((m) => m.uniforms.uOpacity.value as number), [materials]);
  useFrame(() => {
    const k = Math.min(1, atmos.exposure);
    materials.forEach((m, i) => { m.uniforms.uTime.value = motion.time; m.uniforms.uOpacity.value = base[i] * k; });
  });

  return (
    <group name="fog-cards">
      {cards.map((card, i) => (
        <mesh key={i} geometry={geometry} material={materials[i]} position={card.pos} rotation-x={card.flat ? -Math.PI / 2 : 0} scale={[card.half.x, card.half.y, 1]} renderOrder={2} />
      ))}
    </group>
  );
}

const ashVertex = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime, uPixel;
uniform vec3 uBox, uCenter;
varying float vAlpha;
void main() {
  vec3 drift = vec3(sin(uTime * 0.3 + aSeed.y * 6.28) * 0.6 - uTime * 0.35, -uTime * (0.25 + aSeed.z * 0.3), cos(uTime * 0.2 + aSeed.x * 6.28) * 0.4);
  vec3 p = aSeed * uBox + drift;
  p = mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5 + uCenter;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z;
  gl_PointSize = uPixel * (1.2 + aSeed.x * 2.2) * clamp(6.0 / max(d, 0.5), 0.6, 3.0);
  vAlpha = smoothstep(0.5, 2.0, d) * (1.0 - smoothstep(12.0, 20.0, d));
}`;

const ashFragment = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.15, d) * vAlpha * 0.6;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
}`;

/** Drifting ash and dust around the camera. */
export function Ash({ count }: { count: number }) {
  const camera = useThree((state) => state.camera);
  const dpr = useThree((state) => state.viewport.dpr);
  const { geometry, material } = useMemo(() => {
    const rand = seeded(44);
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < seeds.length; i += 1) seeds[i] = rand();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    const m = new THREE.ShaderMaterial({
      vertexShader: ashVertex, fragmentShader: ashFragment, transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uPixel: { value: 1 }, uBox: { value: new THREE.Vector3(26, 14, 26) }, uCenter: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color('#b9ab97') } },
    });
    return { geometry: g, material: m };
  }, [count]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(() => {
    material.uniforms.uTime.value = motion.time;
    material.uniforms.uCenter.value.copy(camera.position);
    material.uniforms.uPixel.value = dpr;
  });
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={6} />;
}

const coneVertex = /* glsl */ `
varying float vH;
varying float vRim;
void main() {
  vH = position.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * normal);
  vRim = abs(dot(n, normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;

const coneFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uIntensity, uHeight;
varying float vH;
varying float vRim;
void main() {
  float along = clamp(-vH / uHeight, 0.0, 1.0);
  float a = (1.0 - along) * (1.0 - along) * pow(vRim, 1.6) * uIntensity;
  gl_FragColor = vec4(uColor * a, a);
}`;

/**
 * Light: teal sky fill, cold moon key, and amber practicals at LGT_amber_* (real point lights for the
 * first `pointLights`, plus additive volumetric cones and bulbs for every cone light).
 */
export function Lights({ pointLights }: { pointLights: number }) {
  const markers = useMarkers();
  const amber = markers.amber;
  const coneData = useMemo(() => amber.map((light) => {
    const height = Math.max(light.pos.y - markers.ground.y, 1);
    const geometry = new THREE.ConeGeometry(Math.min(light.distance * 0.28, height * 0.55), height, 24, 1, true);
    geometry.translate(0, -height / 2, 0);
    const material = new THREE.ShaderMaterial({
      vertexShader: coneVertex, fragmentShader: coneFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(PALETTE.amber) }, uIntensity: { value: 0.3 }, uHeight: { value: height } },
    });
    return { geometry, material };
  }), [amber, markers.ground.y]);
  const bulbColor = useMemo(() => new THREE.Color(PALETTE.amberHot).multiplyScalar(1.6), []);
  const bulb = useMemo(() => new THREE.MeshBasicMaterial({ color: bulbColor.clone(), toneMapped: false }), [bulbColor]);
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const ambient = useRef<THREE.AmbientLight>(null);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  const fillLight = useRef<THREE.DirectionalLight>(null);
  // Practicals close to the machine brighten as it wakes.
  const nearMachine = useMemo(() => {
    const anchor = markers.hotspot ?? new THREE.Vector3(4.2, 8, -14);
    return amber.map((light) => light.pos.distanceTo(anchor) < 9);
  }, [amber, markers.hotspot]);

  useEffect(() => () => { coneData.forEach(({ geometry, material }) => { geometry.dispose(); material.dispose(); }); }, [coneData]);
  useEffect(() => () => { bulb.dispose(); }, [bulb]);

  useFrame(() => {
    const t = motion.time;
    const s = world.get();
    const k = atmos.light * atmos.exposure;
    const lit = Math.min(1, atmos.exposure);
    const power = s.reducedMotion || s.intro !== 'done' ? 0 : wakePhase.power(wakeAt(live.street));
    if (hemi.current) hemi.current.intensity = 0.85 * k;
    if (ambient.current) ambient.current.intensity = 0.12 * k;
    if (keyLight.current) keyLight.current.intensity = 0.75 * k;
    if (fillLight.current) fillLight.current.intensity = 0.35 * k;
    bulb.color.copy(bulbColor).multiplyScalar(lit);
    amber.forEach((light, i) => {
      // Sputtering practicals: mostly steady, occasional dips scaled by the marker's flicker amount.
      const n = Math.sin(t * (7.3 + i * 1.9)) * Math.sin(t * (3.1 + i * 0.7) + i);
      const dip = n > 0.82 ? light.flicker : n > 0.6 ? light.flicker * 0.35 : 0;
      const steady = (1 - dip) * (nearMachine[i] ? 1 + 1.3 * power : 1);
      const point = lights.current[i];
      if (point) point.intensity = light.intensity * steady * k;
      const cone = coneData[i];
      if (cone) cone.material.uniforms.uIntensity.value = 0.3 * steady * lit;
    });
  });

  // Real point lights go to the practicals nearest the hero frame (street beside the machine); the rest are cones only.
  const lit = useMemo(() => {
    const anchor = new THREE.Vector3(0, 3, -10);
    return new Set(amber.map((light, i) => [i, light.pos.distanceTo(anchor)] as const).sort((a, b) => a[1] - b[1]).slice(0, pointLights).map(([i]) => i));
  }, [amber, pointLights]);

  return (
    <>
      <hemisphereLight ref={hemi} args={['#5f8794', '#0a1217', 0.85]} />
      <ambientLight ref={ambient} intensity={0.12} color="#9fb8c0" />
      <directionalLight ref={keyLight} position={markers.key} intensity={0.75} color="#a9c4cf" />
      <directionalLight ref={fillLight} position={markers.fill} intensity={0.35} color={PALETTE.teal} />
      {amber.map((light, i) => (
        <group key={i} position={light.pos}>
          {lit.has(i) && (
            <pointLight ref={(node) => { lights.current[i] = node; }} color={PALETTE.amber} intensity={light.intensity} distance={light.distance} decay={1.6} />
          )}
          {light.cone && <mesh geometry={coneData[i].geometry} material={coneData[i].material} renderOrder={7} />}
          {light.cone && <mesh material={bulb}><sphereGeometry args={[0.16, 10, 8]} /></mesh>}
        </group>
      ))}
    </>
  );
}
