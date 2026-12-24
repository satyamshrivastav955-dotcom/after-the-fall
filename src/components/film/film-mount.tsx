'use client';

import { useEffect, useRef } from 'react';
import { POSTER } from '@/components/three/config';
import { detectTier, probeWebGL } from '@/components/three/quality';
import { live, useWorld, world } from '@/components/three/store';
import styles from './film.module.css';

function Poster() {
  const srcSet = (format: string) => POSTER.widths.map((w) => `${POSTER.base}-${w}.${format} ${w}w`).join(', ');
  return (
    <picture className={styles.poster}>
      {POSTER.formats.map((format) => <source key={format} type={`image/${format}`} srcSet={srcSet(format)} sizes="100vw" />)}
      <img src={`${POSTER.base}-1600.webp`} alt="" width={1600} height={900} fetchPriority="high" decoding="async" />
    </picture>
  );
}

/** Brightest value (0..255) in the still behind the lower sections. */
const GLOW = 128;

/** A small blurred copy of the film's last picture. Scaled up it reads as frosted glass. False when there is no film yet. */
function blurInto(still: HTMLCanvasElement | null, film: HTMLCanvasElement | null): boolean {
  const c = still?.getContext('2d');
  if (!c || !still || !film?.width || !world.get().ready) return false;
  c.filter = 'blur(5px) saturate(1.5)';
  // A little larger than the canvas, so the blur never pulls in the empty edge.
  c.drawImage(film, -14, -8, still.width + 28, still.height + 16);
  // Every hour of the day ends up equally bright: a dark street still glows, and the sun never drowns the text on top.
  const { data } = c.getImageData(0, 0, still.width, still.height);
  let peak = 1;
  for (let i = 0; i < data.length; i += 16) peak = Math.max(peak, data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11);
  c.filter = `brightness(${Math.min(2.4, GLOW / peak).toFixed(2)})`;
  c.drawImage(still, 0, 0);
  c.filter = 'none';
  return true;
}

/**
 * The fixed, aria-hidden picture behind <main>: a still on the server, then the film (film.ts). Owns the scroll,
 * pointer and visibility wiring that feeds the store, and mirrors state onto <html data-world data-tier>.
 */
export function FilmMount() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const focus = useRef<HTMLDivElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const ready = useWorld((s) => s.ready);
  const tier = useWorld((s) => s.tier);
  const offscreen = useWorld((s) => s.offscreen);

  // Preferences and the environment first, then the film.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    // QA hook: ?motion=reduce forces the reduced-motion path (browsers without an emulation toggle).
    const forceReduced = params.get('motion') === 'reduce';
    const probe = probeWebGL();
    world.set({
      debug: params.has('debug'),
      reducedMotion: forceReduced || motionQuery.matches,
      hidden: document.hidden,
      // `failed` means no WebGL. The film does not need it; the guitar neck does.
      tier: probe.webgl ? detectTier(probe) : 'low',
      failed: !probe.webgl,
    });
    document.documentElement.dataset.world = 'loading';
    if (params.has('debug')) (window as Window & { __atfLive?: typeof live }).__atfLive = live;

    const onMotion = () => world.set({ reducedMotion: forceReduced || motionQuery.matches });
    const onVisibility = () => world.set({ hidden: document.hidden });
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      live.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      live.pointerY = (event.clientY / window.innerHeight) * 2 - 1;
    };
    const onScroll = () => world.invalidate();
    motionQuery.addEventListener('change', onMotion);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    let stop = () => {};
    let cancelled = false;
    // After the first paint, so the film never competes with the text for it.
    const timer = window.setTimeout(() => {
      void import('./film').then(({ runFilm }) => { if (!cancelled && canvas.current) stop = runFilm(canvas.current); });
    }, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      stop();
      motionQuery.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Scroll: the walk through #dead-city, out of focus as #underground rises, then a blurred still and no more drawing.
  useEffect(() => {
    let cancelled = false;
    let taken = false;
    let cleanup = () => {};
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const triggers: ScrollTrigger[] = [];
      const deadCity = document.querySelector('[data-scene="dead-city"]');
      const underground = document.querySelector('[data-scene="underground"]');
      if (deadCity) {
        triggers.push(ScrollTrigger.create({
          trigger: deadCity, start: 'top bottom', end: 'bottom bottom',
          onUpdate: (self) => {
            live.street = self.progress;
            layer.current?.style.setProperty('--shade', Math.max(0, 1 - self.progress * 4).toFixed(3));
            world.invalidate();
          },
        }));
      }
      if (underground) {
        triggers.push(ScrollTrigger.create({
          trigger: underground, start: 'top bottom', end: 'top top',
          onUpdate: (self) => {
            live.shaft = self.progress;
            const k = Math.min(1, Math.max(0, self.progress * 1.35 - 0.2));
            focus.current?.style.setProperty('--k', k.toFixed(3));
            if (focus.current) focus.current.style.visibility = k > 0 ? 'visible' : 'hidden';
            // Taken while the street still fills the screen, not at the bottom of the stairs.
            if (k > 0.3 && !taken) taken = blurInto(still.current, canvas.current);
            if (k === 0) taken = false;
            world.invalidate();
          },
        }));
        triggers.push(ScrollTrigger.create({
          trigger: underground, start: 'top top', end: 'max',
          onToggle: (self) => {
            if (layer.current) layer.current.dataset.still = String(self.isActive && (taken || blurInto(still.current, canvas.current)));
            world.set({ offscreen: self.isActive });
          },
        }));
      }
      cleanup = () => triggers.forEach((t) => t.kill());
    });
    return () => { cancelled = true; cleanup(); };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.offscreen = offscreen ? 'true' : 'false';
    root.dataset.tier = tier;
    if (ready) root.dataset.world = 'ready';
  }, [offscreen, tier, ready]);

  return (
    <div ref={layer} className={styles.layer} aria-hidden="true" data-ready={ready ? 'true' : 'false'}>
      <Poster />
      <canvas ref={canvas} className={styles.canvas} />
      <div className={styles.legibility} />
      <div ref={focus} className={styles.focus} />
      <canvas ref={still} className={styles.still} width={240} height={135} />
    </div>
  );
}
