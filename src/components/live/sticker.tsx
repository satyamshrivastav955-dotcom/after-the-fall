'use client';

import { useEffect, useRef } from 'react';
import { world } from '@/components/three/store';
import type { Act } from './acts';
import { useMoving } from './reel';

/** K-7 on a small canvas of his own, somewhere on the page. Decoration: it is not there without JavaScript or motion. */
export function Sticker({ act, className }: { act: 'index' | 'wall' | 'crate'; className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const on = useMoving();

  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext('2d');
    if (!on || !el || !c) return undefined;
    const track = el.closest<HTMLElement>('[data-live]');
    let draw: ((a: Act) => void) | null = null;
    let gone = false;
    let frame = 0;
    let last = 0;
    let t = 0;
    let pointer: { x: number; y: number } | null = null;
    const loop = (now: number) => {
      const dt = world.get().paused ? 0 : Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      t += dt;
      const [w, h] = [el.clientWidth, el.clientHeight];
      if (draw && w && h) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);
        const box = track?.getBoundingClientRect();
        const p = box ? Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - window.innerHeight))) : 0;
        const at = pointer && el.getBoundingClientRect();
        draw({ c, w, h, t, dt, p, mouse: pointer && at ? { x: pointer.x - at.left, y: pointer.y - at.top } : null, el });
      }
      frame = requestAnimationFrame(loop);
    };
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !frame) {
        last = 0; frame = requestAnimationFrame(loop);
        if (!draw) void import('./acts').then((acts) => { if (!gone) draw = acts[act](); });
      }
      if (!entry.isIntersecting && frame) { cancelAnimationFrame(frame); frame = 0; }
    }, { rootMargin: '20% 0px' });
    watch.observe(el);
    const move = (event: PointerEvent) => { pointer = event.pointerType === 'touch' ? null : { x: event.clientX, y: event.clientY }; };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { gone = true; cancelAnimationFrame(frame); watch.disconnect(); window.removeEventListener('pointermove', move); };
  }, [on, act]);

  return on ? <canvas ref={canvas} className={className} aria-hidden="true" /> : null;
}
