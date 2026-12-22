'use client';

import { useFrame } from '@react-three/fiber';
import { world } from '../store';

/** One clock for ambient motion that freezes on PAUSE MOTION and under reduced motion. */
export const motion = { time: 0, dt: 0 };

export function MotionClock() {
  useFrame((_, rawDt) => {
    const s = world.get();
    const dt = s.paused || s.reducedMotion ? 0 : Math.min(rawDt, 0.1);
    motion.dt = dt;
    motion.time += dt;
  }, -10);
  return null;
}
