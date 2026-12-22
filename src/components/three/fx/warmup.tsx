'use client';

import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { world } from '../store';

/**
 * Builds every shader program and uploads every texture once, right after the world mounts (the entry gate is
 * usually still up). Without it three prepares each material the first time it is on screen, so the crane stalled
 * for up to a second as new streets came into view (measured: scripts/check-music-sync.mjs › long tasks). With the
 * music as the opening's clock a stall shows as a skip in the picture, so the cost moves here, behind the gate.
 * renderer.compile() covers hidden objects too (the scan beam, the aura sprite). On Windows the browser's D3D
 * backend (ANGLE) still finishes some shader work on an object's first draw, so the warm-up also draws the whole
 * scene once into a small offscreen target with culling off. Runs once per mount, then sets `warm`: the entry
 * gate holds the opening until then (a visitor who clicks Enter straight away waits a moment on "Recovering signal").
 */
export function Warmup() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let cancelled = false;
    // One frame later: children that add objects in their own effects (outlines, rain) are in the scene by then.
    const id = requestAnimationFrame(() => {
      if (cancelled) return;
      const textures = new Set<THREE.Texture>();
      // Render-target textures (reflector, composer buffers) are allocated by their targets, not uploaded.
      const collect = (value: unknown) => { if (value instanceof THREE.Texture && !value.isRenderTargetTexture) textures.add(value); };
      scene.traverse((object) => {
        const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        for (const m of Array.isArray(material) ? material : material ? [material] : []) {
          Object.values(m).forEach(collect);
          const uniforms = (m as THREE.ShaderMaterial).uniforms;
          if (uniforms) Object.values(uniforms).forEach((u) => collect(u?.value));
        }
      });
      performance.mark('atf-warmup-start');
      textures.forEach((texture) => gl.initTexture(texture));
      void gl.compileAsync(scene, camera).then(() => {
        performance.mark('atf-warmup-compiled');
        if (!cancelled) drawOnce(gl, scene, camera);
        performance.mark('atf-warmup-drawn');
      }).catch(() => {}).finally(() => { if (!cancelled) world.set({ warm: true }); });
    });
    return () => { cancelled = true; cancelAnimationFrame(id); };
  }, [gl, scene, camera]);
  return null;
}

/** One offscreen frame with every object drawn (culling off, hidden objects shown), restored in the same task. */
function drawOnce(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const changed: { object: THREE.Object3D; visible: boolean; culled: boolean }[] = [];
  scene.traverse((object) => {
    if (object.visible && !object.frustumCulled) return;
    changed.push({ object, visible: object.visible, culled: object.frustumCulled });
    object.visible = true;
    object.frustumCulled = false;
  });
  const target = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType });
  const previous = gl.getRenderTarget();
  try {
    gl.setRenderTarget(target);
    gl.render(scene, camera);
  } finally {
    gl.setRenderTarget(previous);
    for (const { object, visible, culled } of changed) { object.visible = visible; object.frustumCulled = culled; }
    target.dispose();
  }
}
