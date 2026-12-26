'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ProjectId } from '@/content/types';
import { live, useWorld, world } from '@/components/three/store';
import { camp } from './camp';
import { ease, lerp, type Draw } from './kit';
import { useRelayout } from './relayout';

interface Box { cx: number; cy: number; r: number }
interface Stage {
  article: HTMLElement;
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  aim: HTMLElement;
  sheet: HTMLElement;
  id: ProjectId;
  draw: Draw | null;
  seen: boolean;
  /** Seconds spent with the facts on screen. */
  read: number;
  size: string;
  /** The free area before and after the glass sheet has come in, and how far over the scene has moved (0..1). */
  open: Box;
  aside: Box;
  shift: number;
  mouse: { x: number; y: number } | null;
}

/** How far a chapter is pinned, in viewport heights, before its facts come in on the glass sheet. */
const SHEET_AT = 0.26;
/** Where chapters are pinned: the same condition as in works.css. A card's height does not tell, long ones are tall on a phone too. */
const PINNED = '(min-width: 960px) and (min-height: 600px)';

const boxOf = (left: number, top: number, w: number, h: number): Box => ({ cx: left + w / 2, cy: top + h / 2, r: Math.max(20, Math.min(w / 2.3, h / 2.1)) });

/**
 * 03 · turns the plain project cards into full-screen chapters. Each article pins its stage, runs its own scene on a
 * 2D canvas, makes room when the glass sheet with the facts slides in, and goes out of focus as the next one covers it.
 * The cards themselves are server-rendered HTML; without JavaScript, or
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
      sheet: article.querySelector<HTMLElement>('.system-card__body')!,
      id: article.dataset.project as ProjectId,
      draw: null,
      seen: false,
      read: 0,
      size: '',
      open: { cx: 0, cy: 0, r: 0 },
      aside: { cx: 0, cy: 0, r: 0 },
      shift: 0,
      mouse: null,
    }));
    let frame = 0;
    let last = 0;
    let t = 0;
    let gone = false;
    const wide = window.matchMedia(PINNED);

    const paint = (s: Stage, dt: number, vh: number) => {
      const rect = s.article.getBoundingClientRect();
      const pinned = wide.matches;
      // Not pinned, the picture scrolls away with its card: its scene is over while most of it is still in view.
      const hold = pinned ? Math.max(1, rect.height - 2 * vh) : s.canvas.clientHeight * 0.3;
      const p = Math.min(1, Math.max(0, (vh * 0.5 - rect.top) / (vh * 0.5 + hold)));
      if (rect.top < vh * 0.55) s.stage.dataset.in = 'true';
      // How far the next chapter has come up over this one.
      if (pinned && s !== stages[stages.length - 1]) {
        const out = Math.min(1, Math.max(0, (2 * vh - rect.bottom) / vh));
        s.stage.style.setProperty('--out', out.toFixed(3));
        s.stage.toggleAttribute('data-leaving', out > 0);
      }
      const facts = rect.top < -SHEET_AT * vh;
      s.stage.toggleAttribute('data-more', facts);
      // Stayed long enough to look at it: its lamp comes on (camp.ts).
      if (facts && s.read < 1 && rect.bottom > vh * (pinned ? 1 : 0.4)) { s.read += dt; if (s.read >= 1) camp.light(s.id); }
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
        // Layout positions, so neither the sheet's slide nor the frame's drift gets in. Frame and canvas share a corner.
        const { offsetLeft: x, offsetTop: y, offsetWidth: aw, offsetHeight: ah } = s.aim;
        const { offsetLeft: sx, offsetWidth: sw } = s.sheet;
        s.open = boxOf(x, y, aw, ah);
        const room = pinned ? (sx - x > aw / 2 ? [x, sx - x] : [sx + sw, x + aw - sx - sw]) : [x, aw];
        s.aside = boxOf(room[0], y, room[1], ah);
        s.shift = facts ? 1 : 0;
      }
      s.shift = dt ? ease(s.shift, facts ? 1 : 0, 3.6, dt) : Number(facts);
      const at = (key: keyof Box) => lerp(s.open[key], s.aside[key], pinned ? s.shift : 0);
      const c = s.canvas.getContext('2d');
      if (!c) return;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      c.save();
      s.draw({ c, w, h, t, dt, p, mouse: s.mouse, cx: at('cx'), cy: at('cy'), r: at('r') });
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
      stages.forEach((s) => { ['data-in', 'data-more', 'data-leaving'].forEach((name) => s.stage.removeAttribute(name)); s.stage.style.removeProperty('--out'); });
    };
  }, [on]);

  return <div ref={root} className="works" data-live={on ? 'true' : 'false'}>{children}</div>;
}
