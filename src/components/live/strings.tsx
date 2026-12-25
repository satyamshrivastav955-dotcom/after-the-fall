'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { world } from '@/components/three/store';
import { sound } from '@/components/audio/engine';
import type { rope as Rope } from './acts';
import { useMoving } from './reel';

/** Standard tuning, low string at the bottom like the player sees it. */
const OPEN = [64, 59, 55, 50, 45, 40];

/**
 * The contact list, strung. Every [data-string] row sits on its own string; the pointer, a tap or keyboard focus plucks
 * it. The list is ordinary HTML and the strings are drawn over it, so nothing depends on them.
 */
export function Strings({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const on = useMoving();

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    const c = cv?.getContext('2d');
    if (!on || !el || !cv || !c) return undefined;
    const rows = [...el.querySelectorAll<HTMLElement>('[data-string]')];
    const state = rows.map(() => ({ amp: 0, at: 0.5, age: 9 }));
    let frame = 0;
    let last = 0;
    let lastY: number | null = null;
    let strummed = false;
    let gone = false;
    let t = 0;
    let act: ReturnType<typeof Rope> | null = null;
    let pointer: { x: number; y: number } | null = null;
    const pluck = (i: number, x: number, velocity: number) => {
      state[i] = { amp: Math.max(state[i].amp, 5 + velocity * 15), at: Math.min(0.94, Math.max(0.06, x)), age: 0 };
      sound.pluck(OPEN[i % OPEN.length], velocity, x * 1.4 - 0.7);
    };
    const loop = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const [w, h] = [cv.clientWidth, cv.clientHeight];
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      const box = cv.getBoundingClientRect();
      const still = world.get().paused;
      if (!still) t += dt;
      rows.forEach((row, i) => {
        const s = state[i];
        s.age += dt;
        s.amp = still ? 0 : s.amp * Math.exp(-dt * 1.9);
        const y = row.getBoundingClientRect().bottom - box.top;
        const gauge = 1.2 + i * 0.55;
        const dip = (u: number) => {
          // A pluck starts as a corner at the finger and settles into the first few harmonics.
          const corner = u < s.at ? u / s.at : (1 - u) / (1 - s.at);
          const wave = Math.sin(Math.PI * u) * Math.cos(s.age * 46) + 0.4 * Math.sin(2 * Math.PI * u) * Math.cos(s.age * 91) + 0.22 * Math.sin(3 * Math.PI * u) * Math.cos(s.age * 137);
          const mix = Math.min(1, s.age * 9);
          return s.amp * ((1 - mix) * corner + mix * wave);
        };
        const path = (offset: number) => {
          c.beginPath();
          for (let k = 0; k <= 90; k += 1) {
            const u = k / 90;
            const d = dip(u);
            if (k) c.lineTo(u * w, y + d + offset); else c.moveTo(0, y + offset);
          }
        };
        const hot = Math.min(1, s.amp / 9);
        if (hot > 0.02) { path(0); c.strokeStyle = `rgba(255,140,60,${0.28 * hot})`; c.lineWidth = gauge + 14 * hot; c.stroke(); }
        path(1.5); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = gauge + 1; c.stroke();
        path(0); c.strokeStyle = `rgb(${190 + 65 * hot},${182 + 30 * hot},${165 - 45 * hot})`; c.lineWidth = gauge; c.stroke();
        // K-7 walks the string where the lines of text are short.
        const wide = w >= 900;
        if (act && i === rows.length - (wide ? 2 : 1)) {
          const pitch = i ? y - (rows[i - 1].getBoundingClientRect().bottom - box.top) : 60;
          act({ c, w, t, dt: still ? 0 : dt, S: wide ? Math.min(pitch * 2.3, 170) : pitch * 1.15, y, range: wide ? [0.77, 0.92] : [0.74, 0.88], dip, amp: s.amp, age: s.age, mouse: pointer && { x: pointer.x - box.left, y: pointer.y - box.top } });
        }
      });
      frame = requestAnimationFrame(loop);
    };
    // Crossing a string plucks it, wherever the pointer is going.
    const move = (event: PointerEvent) => {
      const y = event.clientY;
      pointer = event.pointerType === 'touch' ? null : { x: event.clientX, y };
      if (lastY !== null) {
        const box = cv.getBoundingClientRect();
        rows.forEach((row, i) => {
          const line = row.getBoundingClientRect().bottom;
          if ((lastY! - line) * (y - line) < 0) pluck(i, (event.clientX - box.left) / box.width, Math.min(1, 0.45 + Math.abs(y - lastY!) / 60));
        });
      }
      lastY = y;
    };
    const leave = () => { lastY = null; pointer = null; };
    const focus = (event: FocusEvent) => { const i = rows.findIndex((row) => row.contains(event.target as Node)); if (i >= 0) pluck(i, 0.3, 0.8); };
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !frame) { last = 0; frame = requestAnimationFrame(loop); if (!act) void import('./acts').then((acts) => { if (!gone) act = acts.rope(); }); }
      if (!entry.isIntersecting && frame) { cancelAnimationFrame(frame); frame = 0; }
      // Arriving is one slow strum down the strings.
      if (entry.intersectionRatio > 0.5 && !strummed) { strummed = true; [...rows].reverse().forEach((_, k) => { window.setTimeout(() => { if (el.isConnected) pluck(rows.length - 1 - k, 0.7, 0.75); }, 90 * k); }); }
    }, { threshold: [0, 0.55] });
    watch.observe(el);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('focusin', focus);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('focusin', focus);
    };
  }, [on]);

  return (
    <div ref={root} className="strings" data-live={on ? 'true' : 'false'}>
      {children}
      <canvas ref={canvas} className="strings__canvas" aria-hidden="true" />
    </div>
  );
}
