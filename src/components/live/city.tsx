'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useWorld, world } from '@/components/three/store';
import { clamp, hash, lerp, rgba, smooth } from './kit';
import { useMoving } from './reel';
import { useRelayout } from './relayout';
import type { dawn as Dawn, roofs as Roofs } from './acts';

const COLS = 5;

/**
 * The dead city, seen again. One tower per week of the GitHub snapshot, exactly one lit window per contribution, so
 * the skyline is the data. `dawn` is the closing: the same city, finished, with the sun coming up behind it.
 */
export function City({ weeks, dawn = false, className, children }: { weeks: number[]; dawn?: boolean; className: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const on = useMoving();
  const reduced = useWorld((s) => s.reducedMotion);
  useRelayout(on);

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    const c = cv?.getContext('2d');
    if (!el || !cv || !c) return undefined;
    const total = weeks.reduce((a, b) => a + b, 0);
    const before = weeks.map((_, i) => weeks.slice(0, i).reduce((a, b) => a + b, 0));
    const counter = el.querySelector<HTMLElement>('[data-count]');
    let frame = 0;
    let shown = reduced ? 1 : -1;
    let t = 0;
    let last = 0;
    let step = 0;
    let gone = false;
    let act: { dawn?: ReturnType<typeof Dawn>; roofs?: ReturnType<typeof Roofs> } = {};

    const paint = () => {
      const [w, h] = [cv.clientWidth, cv.clientHeight];
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      const p = clamp(shown);
      const lit = dawn ? total : Math.round(smooth(0.04, 0.86, p) * total);
      const ground = h * (dawn ? 0.985 : 0.93);
      const slot = w / weeks.length;
      const most = Math.max(...weeks);
      const floors = Math.ceil(most / COLS);
      const fh = Math.min((h * (dawn ? 0.42 : 0.58)) / (floors + 2), slot * 0.62);
      if (dawn) {
        const rise = smooth(0.05, 0.85, p);
        const sx = w * 0.5;
        const sy = lerp(h * 1.2, h * 0.7, rise);
        const R = Math.min(w * 0.36, h * 0.27);
        const sky = c.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, `rgb(${lerp(6, 24, rise)},${lerp(12, 40, rise)},${lerp(17, 58, rise)})`);
        sky.addColorStop(0.36, `rgb(${lerp(7, 74, rise)},${lerp(14, 48, rise)},${lerp(19, 62, rise)})`);
        sky.addColorStop(0.66, `rgb(${lerp(8, 190, rise)},${lerp(16, 92, rise)},${lerp(22, 52, rise)})`);
        sky.addColorStop(1, `rgb(${lerp(10, 255, rise)},${lerp(18, 176, rise)},${lerp(23, 92, rise)})`);
        c.fillStyle = sky; c.fillRect(0, 0, w, h);
        const g = c.createRadialGradient(sx, sy, R * 0.5, sx, sy, R * 2);
        g.addColorStop(0, rgba('#ffdf9e', 0.6 * rise)); g.addColorStop(1, rgba('#ff8a3c', 0));
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.save(); c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.clip();
        const disc = c.createLinearGradient(0, sy - R, 0, sy + R);
        disc.addColorStop(0, '#fff1c9'); disc.addColorStop(1, '#ff7a34');
        c.fillStyle = disc; c.fillRect(sx - R, sy - R, R * 2, R * 2); c.restore();
      }
      // Ruins behind: no data in these.
      for (let i = 0; i < 40; i += 1) {
        const x = (i / 39) * w;
        const bh = h * (0.1 + 0.26 * hash(i + 60));
        c.fillStyle = dawn ? `rgba(60,32,34,${0.5})` : '#0d171d';
        c.fillRect(x - w * 0.02, ground - bh, w * 0.034, bh);
        if (hash(i) > 0.6) c.fillRect(x - 1, ground - bh - h * 0.05, 2, h * 0.05);
      }
      weeks.forEach((count, i) => {
        const x = i * slot + slot * 0.09;
        const bw = slot * 0.82;
        const rows = Math.max(1, Math.ceil(count / COLS));
        const on = clamp(lit - before[i], 0, count);
        // A tower goes up as its windows come on.
        const up = dawn ? 1 : count ? clamp(on / count) : 1;
        const height = (rows + 1.2) * fh * (count ? lerp(0.35, 1, up) : 0.8 + hash(i) * 0.9);
        c.fillStyle = dawn ? '#120d12' : '#16242c';
        c.fillRect(x, ground - height, bw, height + 2);
        if (rows > 8) c.fillRect(x + bw * 0.5 - 1, ground - height - fh * 1.6 * up, 2, fh * 1.6 * up);
        const cw = bw / (COLS + 0.6);
        for (let k = 0; k < on; k += 1) {
          const col = k % COLS;
          const row = Math.floor(k / COLS);
          const y = ground - (row + 1.15) * fh;
          if (y < ground - height) continue;
          const fresh = dawn ? 0 : clamp(1 - (lit - before[i] - k) / 26);
          const flick = 0.72 + 0.28 * Math.sin(t * (0.6 + hash(k + i)) + k * 7 + i);
          c.fillStyle = fresh > 0 ? `rgba(255,250,225,${0.7 + 0.3 * fresh})` : `rgba(255,${Math.round(176 + 40 * hash(k * 3 + i))},96,${dawn ? 0.75 * flick : flick})`;
          c.fillRect(x + cw * (0.3 + col + 0.14), y, Math.max(1, cw * 0.72), Math.max(1.2, fh * 0.55));
        }
      });
      if (act.roofs) {
        // K-7 stands where the light has got to: on the tower whose windows are coming on.
        const exact = smooth(0.04, 0.86, p) * total;
        let i = weeks.findIndex((count, k) => before[k] + count > exact);
        if (i < 0) i = weeks.length - 1;
        const roof = (k: number) => {
          const count = weeks[k]; const up = count ? clamp((lit - before[k]) / count) : 1;
          return ground - (Math.max(1, Math.ceil(count / COLS)) + 1.2) * fh * (count ? lerp(0.35, 1, up) : 0.8 + hash(k) * 0.9);
        };
        act.roofs({ c, w, h, t, dt: step, slot, at: p <= 0.04 ? 0 : p > 0.88 ? weeks.indexOf(most) : i, last: weeks.length - 1, done: p > 0.88, roof });
      }
      if (act.dawn) act.dawn({ c, w, h, t, dt: step, p });
      if (!dawn) {
        c.fillStyle = '#0a1217'; c.fillRect(0, ground, w, h - ground);
        // The street is wet: the light comes back up.
        const glowing = c.createLinearGradient(0, ground, 0, h);
        glowing.addColorStop(0, rgba('#ffb45c', 0.2 * (lit / total))); glowing.addColorStop(1, rgba('#ffb45c', 0));
        c.fillStyle = glowing; c.fillRect(0, ground, w, h - ground);
        if (counter) counter.textContent = lit.toLocaleString('en-US');
      } else el.style.setProperty('--p', p.toFixed(3));
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      const r = el.getBoundingClientRect();
      const goal = clamp((window.innerHeight * 0.45 - r.top) / Math.max(1, r.height - window.innerHeight * 0.55));
      shown = shown < 0 ? goal : shown + (goal - shown) * 0.14;
      step = world.get().paused ? 0 : dt;
      t += step;
      paint();
      frame = requestAnimationFrame(loop);
    };
    const watch = new IntersectionObserver(([entry]) => {
      if (reduced) { if (entry.isIntersecting) paint(); return; }
      if (entry.isIntersecting && !frame) {
        last = 0; frame = requestAnimationFrame(loop);
        if (!act.dawn && !act.roofs) void import('./acts').then((acts) => { if (!gone) act = dawn ? { dawn: acts.dawn() } : { roofs: acts.roofs() }; });
      }
      if (!entry.isIntersecting && frame) { cancelAnimationFrame(frame); frame = 0; }
    });
    watch.observe(el);
    return () => { gone = true; cancelAnimationFrame(frame); watch.disconnect(); };
  }, [weeks, dawn, reduced]);

  return (
    <div ref={root} className={className} data-live={on ? 'true' : 'false'}>
      <div className={`${className}__stage`}>
        <canvas ref={canvas} className={`${className}__canvas`} aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}
