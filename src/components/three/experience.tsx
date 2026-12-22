'use client';

import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { DEFAULT_FOV } from './camera-rig';
import { PALETTE } from './config';
import { Post } from './post/post';
import { QUALITY, stepDown, type Quality } from './quality';
import { WorldScene } from './scene/world-scene';
import { live, useWorld, world } from './store';

/** Picks the render loop: off when hidden or covered, on demand when paused / reduced motion. */
function LoopControl() {
  const setFrameloop = useThree((state) => state.setFrameloop);
  const invalidate = useThree((state) => state.invalidate);
  const hidden = useWorld((s) => s.hidden);
  const offscreen = useWorld((s) => s.offscreen);
  const paused = useWorld((s) => s.paused);
  const reduced = useWorld((s) => s.reducedMotion);
  useEffect(() => {
    world.invalidate = () => invalidate();
    return () => { world.invalidate = () => {}; };
  }, [invalidate]);
  useEffect(() => {
    setFrameloop(hidden || offscreen ? 'never' : paused || reduced ? 'demand' : 'always');
    invalidate();
  }, [hidden, offscreen, paused, reduced, setFrameloop, invalidate]);
  return null;
}

/** Marks the canvas ready after the first rendered frame (the mount crossfades it in). */
function FirstFrame() {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    requestAnimationFrame(() => world.set({ ready: true }));
  });
  return null;
}

/** ?debug: fps, draw calls, triangles, tier. Accumulates renderer.info across composer passes. */
function DebugProbe({ quality }: { quality: Quality }) {
  const get = useThree((state) => state.get);
  const acc = useRef({ frames: 0, time: 0, calls: 0, triangles: 0 });
  // Restore three's default when the probe unmounts (the frame callback below turns autoReset off).
  useEffect(() => () => { get().gl.info.autoReset = true; }, [get]);
  // QA only: expose the R3F state so camera positions can be compared with BLENDER/tools/camera_clearance.py.
  useEffect(() => {
    const w = window as Window & { __atfR3F?: typeof get; __atfLive?: typeof live };
    w.__atfR3F = get;
    w.__atfLive = live;
    return () => { delete w.__atfR3F; delete w.__atfLive; };
  }, [get]);
  useFrame((state, dt) => {
    const { gl } = state;
    const dpr = state.viewport.dpr;
    gl.info.autoReset = false; // accumulate across every composer pass of the frame
    const a = acc.current;
    a.frames += 1;
    a.time += dt;
    a.calls = gl.info.render.calls;
    a.triangles = gl.info.render.triangles;
    gl.info.reset();
    if (a.time >= 0.5) {
      const el = document.getElementById('atf-debug');
      if (el) el.textContent = `fps ${Math.round(a.frames / a.time)} · calls ${a.calls} · tris ${a.triangles.toLocaleString('en-US')} · tier ${quality.tier} · dpr ${dpr.toFixed(2)}`;
      a.frames = 0;
      a.time = 0;
    }
  }, -100);
  return null;
}

export default function Experience() {
  const tier = useWorld((s) => s.tier);
  const reduced = useWorld((s) => s.reducedMotion);
  const debug = useWorld((s) => s.debug);
  const quality = useMemo<Quality>(() => {
    const base = QUALITY[tier];
    return reduced ? { ...base, rain: 0, splashes: 0, ash: 0 } : base;
  }, [tier, reduced]);

  return (
    <Canvas
      flat
      dpr={quality.dpr}
      gl={{ antialias: quality.tier !== 'low', powerPreference: 'high-performance', alpha: false, stencil: false }}
      camera={{ fov: DEFAULT_FOV, near: 0.1, far: 900, position: [-8, 60, 80] }}
      onCreated={({ gl }) => {
        gl.setClearColor(new THREE.Color(PALETTE.void));
        gl.domElement.setAttribute('aria-hidden', 'true');
        gl.domElement.addEventListener('webglcontextlost', (event) => { event.preventDefault(); world.set({ failed: true }); }, { once: true });
      }}
      aria-hidden="true"
      tabIndex={-1}
    >
      {/* Step down only on sustained < 45 fps. drei's default derives bounds from the best fps seen, so on a
          144 Hz panel it would drop a steady 60 fps scene a tier. There is no step back up (no onIncline). */}
      <PerformanceMonitor
        bounds={() => [45, 1000]}
        flipflops={2}
        onDecline={() => world.set({ tier: stepDown(world.get().tier) })}
        onFallback={() => world.set({ tier: 'low' })}
      />
      <LoopControl />
      <FirstFrame />
      <WorldScene quality={quality} />
      <Post quality={quality} />
      {debug && <DebugProbe quality={quality} />}
    </Canvas>
  );
}
