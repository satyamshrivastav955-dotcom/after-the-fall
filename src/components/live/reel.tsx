'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useWorld } from '@/components/three/store';
import { useRelayout } from './relayout';

/** Is the moving layout allowed? False on the server and for the first tick, so the plain layout is what ships. */
export function useMoving() {
  const [mounted, setMounted] = useState(false);
  const reduced = useWorld((s) => s.reducedMotion);
  useEffect(() => { const id = window.setTimeout(() => setMounted(true), 0); return () => window.clearTimeout(id); }, []);
  return mounted && !reduced;
}

/**
 * A pinned stretch of scroll driven from CSS. While `data-live="true"`, `--p` runs 0 → 1 over the track and the
 * stylesheet does the rest. `beats` children marked [data-beat] take turns: the current one gets data-on, and focusing
 * a link inside a later one scrolls to it, so the keyboard never lands on something that is not on screen.
 */
export function Reel({ children, className, beats = 0 }: { children: ReactNode; className: string; beats?: number }) {
  const root = useRef<HTMLDivElement>(null);
  const on = useMoving();
  useRelayout(on);

  useEffect(() => {
    const el = root.current;
    if (!on || !el) return undefined;
    const counter = el.querySelector<HTMLElement>('[data-now]');
    const items = [...el.querySelectorAll<HTMLElement>('[data-beat]')];
    let frame = 0;
    let shown = -1;
    let current = -1;
    const target = () => { const r = el.getBoundingClientRect(); return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight))); };
    const loop = () => {
      const goal = target();
      const next = shown < 0 || Math.abs(goal - shown) < 0.0004 ? goal : shown + (goal - shown) * 0.16;
      if (next !== shown) {
        shown = next;
        el.style.setProperty('--p', shown.toFixed(4));
        if (beats) {
          const now = Math.min(beats - 1, Math.floor(shown * (beats - 0.8) + 0.2));
          if (now !== current) { current = now; if (counter) counter.textContent = String(now + 1); items.forEach((item, i) => { item.dataset.on = i === now ? 'true' : 'false'; }); }
        }
      }
      frame = requestAnimationFrame(loop);
    };
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !frame) frame = requestAnimationFrame(loop);
      if (!entry.isIntersecting && frame) { cancelAnimationFrame(frame); frame = 0; }
    }, { rootMargin: '20% 0px' });
    watch.observe(el);
    const focus = (event: FocusEvent) => {
      const i = items.findIndex((item) => item.contains(event.target as Node));
      if (i < 0 || i === current || !(event.target as HTMLElement).matches(':focus-visible')) return;
      const r = el.getBoundingClientRect();
      if (r.height <= window.innerHeight * 1.2) return;
      window.scrollTo({ top: r.top + window.scrollY + (i / (beats - 0.8)) * (r.height - window.innerHeight) + 2 });
    };
    el.addEventListener('focusin', focus);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      el.removeEventListener('focusin', focus);
      el.style.removeProperty('--p');
      items.forEach((item) => { delete item.dataset.on; });
    };
  }, [on, beats]);

  return <div ref={root} className={className} data-live={on ? 'true' : 'false'} style={beats ? { '--beats': beats } as CSSProperties : undefined}>{children}</div>;
}
