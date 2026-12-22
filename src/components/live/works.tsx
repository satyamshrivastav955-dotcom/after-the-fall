'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ProjectId } from '@/content/types';
import { live, useWorld, world } from '@/components/three/store';
import type { Draw } from './kit';
import { useRelayout } from './relayout';

interface Stage {
  article: HTMLElement;
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  aim: HTMLElement;
  id: ProjectId;
  draw: Draw | null;
  seen: boolean;
  size: string;
  box: { cx: number; cy: number; r: number };
  mouse: { x: number; y: number } | null;
}

/**
 * 03 · turns the plain project cards into full-screen chapters. Each article pins its stage, runs its own scene on a
 * 2D canvas and is then covered by the next. The cards themselves are server-rendered HTML; without JavaScript, or
 * when reduced motion is asked for, they stay an ordinary grid.
 */
export function Works({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const reduced = useWorld((s) => s.reducedMotion);
  const on = mounted && !reduced;

  useEffect(() => { const id = window.setTimeout(() => setMounted(true), 0); return () => window.clearTimeout(id); }, []);
  useRelayout(on);

  // The records change over once the projects come up (engine.ts), with or without the moving layout.
  useEffect(() => {
    const below = () => { live.below = (root.current?.getBoundingClientRect().top ?? Infinity) < window.innerHeight * 1.2; };
    below();
    window.addEventListener('scroll', below, { passive: true });
    return () => { window.removeEventListener('scroll', below); live.below = false; };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!on || !el) return undefined;
    const stages: Stage[] = [...el.querySelectorAll<HTMLElement>('article[data-project]')].map((article) => ({
      article,
      stage: article.querySelector<HTMLElement>('.system-card__stage')!,
      canvas: article.querySelector('canvas')!,
      aim: article.querySelector<HTMLElement>('.system-card__aim')!,
      id: article.dataset.project as ProjectId,
      draw: null,
      seen: false,
      size: '',
      box: { cx: 0, cy: 0, r: 0 },
      mouse: null,
    }));
    let frame = 0;
    let last = 0;
    let t = 0;
    let gone = false;

    const paint = (s: Stage, dt: number, vh: number) => {
      const rect = s.article.getBoundingClientRect();
      const pinned = rect.height > vh * 1.6;
      const hold = pinned ? Math.max(1, rect.height - 2 * vh) : rect.height * 0.45;
      const p = Math.min(1, Math.max(0, (vh * 0.5 - rect.top) / (vh * 0.5 + hold)));
      if (rect.top < vh * 0.55) s.stage.dataset.in = 'true';
      // How far the next chapter has come up over this one.
      if (pinned && s !== stages[stages.length - 1]) s.stage.style.setProperty('--out', Math.min(1, Math.max(0, (2 * vh - rect.bottom) / vh)).toFixed(3));
      // Nothing to draw once the next chapter covers this one completely.
      if (!s.draw || (pinned && s !== stages[stages.length - 1] && rect.bottom <= vh)) return;
      const { clientWidth: w, clientHeight: h } = s.canvas;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const size = `${w}x${h}@${dpr}`;
      if (size !== s.size) {
        s.size = size;
        s.canvas.width = Math.round(w * dpr);
        s.canvas.height = Math.round(h * dpr);
        const a = s.canvas.getBoundingClientRect();
        const b = s.aim.getBoundingClientRect();
        s.box = { cx: b.left - a.left + b.width / 2, cy: b.top - a.top + b.height / 2, r: Math.min(b.width / 2.3, b.height / 2.1) };
      }
      const c = s.canvas.getContext('2d');
      if (!c) return;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      c.save();
      s.draw({ c, w, h, t, dt, p, mouse: s.mouse, ...s.box });
      c.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const { paused, hidden } = world.get();
      const step = paused || hidden ? 0 : dt;
      t += step;
      const vh = window.innerHeight;
      stages.forEach((s) => { if (s.seen) paint(s, step, vh); });
      frame = requestAnimationFrame(loop);
    };

    const watch = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const s = stages.find((item) => item.article === entry.target);
        if (!s) return;
        s.seen = entry.isIntersecting;
        // Off screen: hand the pixels back.
        if (!s.seen) { s.canvas.width = 0; s.size = ''; s.mouse = null; }
      });
      const any = stages.some((s) => s.seen);
      if (any && !frame) { last = 0; frame = requestAnimationFrame(loop); }
      if (!any && frame) { cancelAnimationFrame(frame); frame = 0; }
    });

    const approach = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      approach.disconnect();
      void import('./scenes').then(({ scenes }) => { if (!gone) stages.forEach((s) => { s.draw = scenes[s.id](); }); });
    }, { rootMargin: '150% 0px' });
    approach.observe(el);
    stages.forEach((s) => watch.observe(s.article));

    const off = stages.map((s) => {
      const move = (event: PointerEvent) => {
        if (event.pointerType === 'touch') return;
        const rect = s.canvas.getBoundingClientRect();
        s.mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      };
      const leave = () => { s.mouse = null; };
      s.stage.addEventListener('pointermove', move);
      s.stage.addEventListener('pointerleave', leave);
      return () => { s.stage.removeEventListener('pointermove', move); s.stage.removeEventListener('pointerleave', leave); };
    });

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      approach.disconnect();
      off.forEach((fn) => fn());
      stages.forEach((s) => { delete s.stage.dataset.in; s.stage.style.removeProperty('--out'); });
    };
  }, [on]);

  return <div ref={root} className="works" data-live={on ? 'true' : 'false'}>{children}</div>;
}
