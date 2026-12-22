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

/**
 * The fixed, aria-hidden picture behind <main>: a still on the server, then the film (film.ts). Owns the scroll,
 * pointer and visibility wiring that feeds the store, and mirrors state onto <html data-world data-tier>.
 */
export function FilmMount() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const fade = useRef<HTMLDivElement>(null);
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

  // Scroll: the walk through #dead-city, the way down as #underground rises, fade to black, then stop drawing.
  useEffect(() => {
    let cancelled = false;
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
          onUpdate: (self) => { live.street = self.progress; world.invalidate(); },
        }));
      }
      if (underground) {
        triggers.push(ScrollTrigger.create({
          trigger: underground, start: 'top bottom', end: 'top top',
          onUpdate: (self) => {
            live.shaft = self.progress;
            if (fade.current) fade.current.style.opacity = String(Math.min(1, Math.max(0, self.progress * 1.6 - 0.6)));
            world.invalidate();
          },
        }));
        triggers.push(ScrollTrigger.create({
          trigger: underground, start: 'top top', end: 'max',
          onToggle: (self) => world.set({ offscreen: self.isActive }),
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
    <div className={styles.layer} aria-hidden="true" data-ready={ready ? 'true' : 'false'}>
      <Poster />
      <canvas ref={canvas} className={styles.canvas} />
      <div className={styles.legibility} />
      <div ref={fade} className={styles.fade} />
    </div>
  );
}
