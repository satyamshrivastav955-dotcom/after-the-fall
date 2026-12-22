'use client';

import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { motion } from '../fx/motion';
import type { Quality } from '../quality';
import { damp } from '../scene/math';
import { live, world } from '../store';
import { visionAt } from '../story';
import { SignalEffect } from './signal-effect';

/** Post stack. Low tier skips the composer entirely (CSS grain overlay in the DOM instead). */
export function Post({ quality }: { quality: Quality }) {
  const effect = useMemo(() => new SignalEffect(), []);
  const state = useRef({ vhs: 0, glitch: 0, vision: 0, nextBurst: 6, burstUntil: 0 });

  useEffect(() => () => { effect.dispose(); }, [effect]);

  useFrame((frame, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const s = world.get();
    const st = state.current;
    const vhsOn = s.signal === 'vhs';
    st.vhs = damp(st.vhs, vhsOn ? 1 : 0, 6, dt);
    const t = frame.clock.elapsedTime;
    // Rare glitch bursts in VHS mode only, never under reduced motion or pause.
    if (vhsOn && !s.reducedMotion && !s.paused && t > st.nextBurst) {
      st.burstUntil = t + 0.18 + Math.random() * 0.2;
      st.nextBurst = t + 7 + Math.random() * 9;
    }
    // Machine view: the last stretch of the street and the drop into the shaft, with a glitch as it cuts in.
    const vision = s.reducedMotion || s.intro !== 'done' ? 0 : visionAt(live.street);
    if (vision > 0.5 && st.vision <= 0.5 && !s.reducedMotion) st.burstUntil = t + 0.22;
    st.vision = damp(st.vision, vision, 10, dt);
    const target = t < st.burstUntil ? 0.6 : 0;
    st.glitch = damp(st.glitch, target, 30, dt);
    effect.set({ time: motion.time, vhs: st.vhs, glitch: st.glitch, grain: 0.03 + st.vhs * 0.02 + st.vision * 0.03, vignette: 0.45 + st.vhs * 0.15 + st.vision * 0.2, vision: st.vision });
  });

  if (quality.post === 'none') return null;
  return (
    <EffectComposer multisampling={quality.multisampling} enableNormalPass={false}>
      {quality.bloom ? <Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.85} luminanceSmoothing={0.25} /> : null}
      <primitive object={effect} dispose={null} />
    </EffectComposer>
  );
}
