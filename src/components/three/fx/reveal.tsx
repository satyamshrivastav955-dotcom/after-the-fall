'use client';

/* eslint-disable react-hooks/immutability -- geometry, uniforms and light intensities are three.js state, updated imperatively in the frame loop outside React render. */

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PALETTE } from '../config';
import { useMarkers } from '../scene/context';
import { registry } from '../scene/registry';
import { live } from '../store';

const beamVertex = /* glsl */ `
attribute float aSide;
attribute float aK;
varying float vSide;
varying float vK;
void main() {
  vSide = aSide;
  vK = aK;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const beamFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vSide;
varying float vK;
void main() {
  float across = abs(vSide) / max(vK, 0.001);
  float a = uOpacity * (1.0 - across * across) * mix(1.0, 0.5, vK);
  gl_FragColor = vec4(uColor * a, a);
}`;

function glowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d')!;
  const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * The character reveal in 3D (chapter 2): the machine's scanner beam sweeping across the Engineer, then the
 * backlit aura (a glow and an amber light behind him, so he reads as a silhouette while the street is dark).
 * Generic backlit-aura language only. Driven by live.scanBeam / live.pulse / live.aura from the opening timeline.
 */
export function RevealFx() {
  const camera = useThree((state) => state.camera);
  const markers = useMarkers();
  const beam = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array([0, -1, 1]), 1));
    geometry.setAttribute('aK', new THREE.BufferAttribute(new Float32Array([0, 1, 1]), 1));
    const material = new THREE.ShaderMaterial({
      vertexShader: beamVertex, fragmentShader: beamFragment, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(PALETTE.amberHot).multiplyScalar(1.4) }, uOpacity: { value: 0 } },
    });
    return { geometry, material };
  }, []);
  const glow = useMemo(() => new THREE.SpriteMaterial({
    map: glowTexture(), color: new THREE.Color(PALETTE.amberHot).multiplyScalar(1.6), blending: THREE.AdditiveBlending,
    transparent: true, depthWrite: false, toneMapped: false, opacity: 0, fog: false,
  }), []);
  const beamMesh = useRef<THREE.Mesh>(null);
  const sprite = useRef<THREE.Sprite>(null);
  const light = useRef<THREE.PointLight>(null);
  const v = useMemo(() => ({ eng: new THREE.Vector3(), apex: new THREE.Vector3(), dir: new THREE.Vector3(), right: new THREE.Vector3(), base: new THREE.Vector3() }), []);

  useEffect(() => () => { beam.geometry.dispose(); beam.material.dispose(); glow.map?.dispose(); glow.dispose(); }, [beam, glow]);

  useFrame(() => {
    const engineer = registry.engineer;
    const scanning = live.scanBeam >= 0 && engineer !== null;
    const aura = Math.max(live.aura, live.pulse);
    if (beamMesh.current) beamMesh.current.visible = scanning;
    if (sprite.current) sprite.current.visible = aura > 0.002 && engineer !== null;
    // The light stays in the scene at intensity 0: toggling its visibility would change the light count and
    // recompile every lit material in the middle of the reveal.
    if (light.current && (aura <= 0.002 || !engineer)) light.current.intensity = 0;
    if (!engineer) return;

    engineer.getWorldPosition(v.eng);
    // Horizontal direction from the camera to the Engineer, and its right-hand perpendicular.
    v.dir.copy(v.eng).sub(camera.position).setY(0);
    if (v.dir.lengthSq() < 1e-6) v.dir.set(0, 0, -1);
    v.dir.normalize();
    v.right.set(-v.dir.z, 0, v.dir.x);

    if (scanning && beamMesh.current) {
      const source = registry.lens ?? registry.sensor;
      if (source) source.getWorldPosition(v.apex); else if (markers.hotspot) v.apex.copy(markers.hotspot);
      // The fan ends on a vertical scan line that sweeps sideways (screen-horizontal) across the Engineer. A
      // ground line along the view direction would put the fan's plane through the camera mid-sweep (edge-on).
      const sweep = THREE.MathUtils.lerp(-1.7, 1.7, live.scanBeam);
      v.base.copy(v.eng).addScaledVector(v.right, sweep).setY(markers.ground.y);
      const p = beam.geometry.getAttribute('position') as THREE.BufferAttribute;
      p.setXYZ(0, v.apex.x, v.apex.y, v.apex.z);
      p.setXYZ(1, v.base.x, v.base.y - 0.05, v.base.z);
      p.setXYZ(2, v.base.x, v.base.y + 2.25, v.base.z);
      p.needsUpdate = true;
      beam.geometry.computeBoundingSphere();
      beam.material.uniforms.uOpacity.value = 0.8 * Math.sin(Math.PI * Math.min(1, live.scanBeam * 1.15 + 0.04));
    }

    if (aura > 0.002) {
      sprite.current?.position.copy(v.eng).addScaledVector(v.dir, 2.4).setY(v.eng.y + 1.05);
      light.current?.position.copy(v.eng).addScaledVector(v.dir, 1.6).setY(v.eng.y + 1.3);
      glow.opacity = Math.min(1, live.aura * 0.95 + live.pulse * 0.6);
      if (sprite.current) sprite.current.scale.setScalar(5.5 + live.pulse * 6);
      if (light.current) light.current.intensity = 26 * live.aura + 70 * live.pulse;
    }
  });

  return (
    <>
      <mesh ref={beamMesh} geometry={beam.geometry} material={beam.material} frustumCulled={false} renderOrder={8} visible={false} />
      <sprite ref={sprite} material={glow} renderOrder={3} visible={false} />
      <pointLight ref={light} color={PALETTE.amberHot} intensity={0} distance={11} decay={1.4} />
    </>
  );
}
