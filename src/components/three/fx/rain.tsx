'use client';

/* eslint-disable react-hooks/immutability -- shader uniforms and light intensities are three.js state, updated imperatively in the frame loop outside React render. */

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { atmos } from '../scene/atmos';
import { useMarkers } from '../scene/context';
import { motion } from './motion';
import { seeded } from '../scene/math';

const rainVertex = /* glsl */ `
attribute vec3 aSeed;
attribute float aEnd;
uniform float uTime, uSpeed, uLength;
uniform vec3 uBox, uCenter;
uniform vec2 uWind;
varying float vAlpha;
void main() {
  vec3 vel = vec3(uWind.x, -uSpeed, uWind.y);
  float k = 0.8 + aSeed.x * 0.45;
  vec3 p = aSeed * uBox + vel * uTime * k;
  p = mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5 + uCenter;
  p -= normalize(vel) * uLength * aEnd * (0.6 + aSeed.z * 0.8);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z;
  vAlpha = smoothstep(0.4, 2.5, d) * (1.0 - smoothstep(16.0, uBox.z * 0.5, d)) * mix(1.0, 0.25, aEnd);
}`;

const rainFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main() { gl_FragColor = vec4(uColor, uOpacity * vAlpha); }`;

const splashVertex = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime, uRadius, uGroundY, uPixel;
uniform vec3 uCenter;
uniform vec4 uBounds;
varying float vPhase;
float hash(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float period = 0.45 + aSeed.x * 0.5;
  float t = uTime / period + aSeed.y * 7.0;
  float cycle = floor(t);
  vPhase = fract(t);
  float a = hash(cycle * 12.9898 + aSeed.z * 78.233);
  float b = hash(cycle * 39.3468 + aSeed.x * 11.135);
  vec3 p = vec3(uCenter.x + (a - 0.5) * 2.0 * uRadius, uGroundY + 0.02, uCenter.z - b * uRadius * 1.6 + uRadius * 0.3);
  p.x = clamp(p.x, uBounds.x, uBounds.z);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uPixel * (0.25 + vPhase) * 9.0 / max(-mv.z, 1.0) * 6.0;
}`;

const splashFragment = /* glsl */ `
uniform vec3 uColor;
varying float vPhase;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  c.y *= 3.2;
  float d = length(c) * 2.0;
  float ring = smoothstep(0.55, 0.8, d) * (1.0 - smoothstep(0.82, 1.0, d));
  float a = ring * (1.0 - vPhase) * 0.55;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
}`;

export function Rain({ count, splashes }: { count: number; splashes: number }) {
  const camera = useThree((state) => state.camera);
  const dpr = useThree((state) => state.viewport.dpr);
  const markers = useMarkers();

  const rain = useMemo(() => {
    const rand = seeded(91);
    const seeds = new Float32Array(count * 2 * 3);
    const ends = new Float32Array(count * 2);
    for (let i = 0; i < count; i += 1) {
      const sx = rand(), sy = rand(), sz = rand();
      for (let e = 0; e < 2; e += 1) {
        seeds.set([sx, sy, sz], (i * 2 + e) * 3);
        ends[i * 2 + e] = e;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 2 * 3), 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    geometry.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
    const material = new THREE.ShaderMaterial({
      vertexShader: rainVertex, fragmentShader: rainFragment, transparent: true, depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uSpeed: { value: 21 }, uLength: { value: 0.95 },
        uBox: { value: new THREE.Vector3(34, 24, 48) }, uCenter: { value: new THREE.Vector3() },
        uWind: { value: new THREE.Vector2(-2.6, 1.2) },
        uColor: { value: new THREE.Color('#a9bec6') }, uOpacity: { value: 0.42 },
      },
    });
    return { geometry, material };
  }, [count]);

  const splash = useMemo(() => {
    if (!splashes) return null;
    const rand = seeded(13);
    const seeds = new Float32Array(splashes * 3);
    for (let i = 0; i < seeds.length; i += 1) seeds[i] = rand();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(splashes * 3), 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    const material = new THREE.ShaderMaterial({
      vertexShader: splashVertex, fragmentShader: splashFragment, transparent: true, depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uRadius: { value: 9 }, uGroundY: { value: 0 }, uPixel: { value: 1 },
        uCenter: { value: new THREE.Vector3() }, uBounds: { value: new THREE.Vector4(-8, 0, 8, 0) },
        uColor: { value: new THREE.Color('#bcd0d6') },
      },
    });
    return { geometry, material };
  }, [splashes]);

  useEffect(() => () => { rain.geometry.dispose(); rain.material.dispose(); }, [rain]);
  useEffect(() => () => { splash?.geometry.dispose(); splash?.material.dispose(); }, [splash]);

  useFrame(() => {
    const u = rain.material.uniforms;
    u.uTime.value = motion.time;
    u.uCenter.value.copy(camera.position);
    // Rain follows the light-and-weather blend, dims in the reveal's blackout, and stops once the camera drops into the shaft.
    u.uOpacity.value = 0.42 * atmos.rain * Math.min(1, atmos.exposure) * THREE.MathUtils.clamp((camera.position.y - markers.ground.y + 0.5) / 1.5, 0, 1);
    if (splash) {
      const s = splash.material.uniforms;
      s.uTime.value = motion.time;
      s.uCenter.value.copy(camera.position);
      s.uGroundY.value = markers.ground.y;
      s.uPixel.value = dpr;
      s.uBounds.value.set(markers.ground.min.x, 0, markers.ground.max.x, 0);
    }
  });

  return (
    <>
      <lineSegments geometry={rain.geometry} material={rain.material} frustumCulled={false} renderOrder={5} />
      {splash && <points geometry={splash.geometry} material={splash.material} frustumCulled={false} renderOrder={4} />}
    </>
  );
}
