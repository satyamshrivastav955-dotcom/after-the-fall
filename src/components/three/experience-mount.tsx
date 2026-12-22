'use client';

import dynamic from 'next/dynamic';
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { POSTER, POSTER_READY } from './config';
import { detectTier, probeWebGL } from './quality';
import { live, useWorld, world } from './store';
import styles from './experience.module.css';

const Experience = dynamic(() => import('./experience'), { ssr: false, loading: () => null });

class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) {
    console.warn('[after-the-fall] WebGL layer failed; keeping the static poster.', error);
    world.set({ failed: true });
  }
  render() { return this.state.failed ? null : this.props.children; }
}

function Poster() {
  if (!POSTER_READY) return null;
  const sizes = '100vw';
  const srcSet = (format: string) => POSTER.widths.map((w) => `${POSTER.base}-${w}.${format} ${w}w`).join(', ');
  return (
    <picture className={styles.poster}>
      {POSTER.formats.map((format) => <source key={format} type={`image/${format}`} srcSet={srcSet(format)} sizes={sizes} />)}
      <img src={`${POSTER.base}-1600.webp`} alt="" width={1600} height={900} fetchPriority="high" decoding="async" />
    </picture>
  );
}

/**
 * Fixed, aria-hidden 3D layer behind <main>. Renders the poster (or palette backdrop) on the server,
 * then lazily mounts the WebGL canvas after first paint. Owns the scroll/pointer/visibility wiring
 * that feeds the store, and mirrors state onto <html data-world data-tier>.
 */
export function ExperienceMount() {
  const [start, setStart] = useState(false);
  const ready = useWorld((s) => s.ready);
  const failed = useWorld((s) => s.failed);
  const tier = useWorld((s) => s.tier);
  const debug = useWorld((s) => s.debug);
  const offscreen = useWorld((s) => s.offscreen);
  const fade = useRef<HTMLDivElement>(null);

  // Environment probes, preferences and the lazy start.
  useEffect(() => {
    const root = document.documentElement;
    const params = new URLSearchParams(window.location.search);
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    // QA hook: ?motion=reduce forces the reduced-motion path (browsers without an emulation toggle).
    const forceReduced = params.get('motion') === 'reduce';
    const probe = probeWebGL();
    world.set({
      debug: params.has('debug'),
      reducedMotion: forceReduced || motionQuery.matches,
      hidden: document.hidden,
      tier: probe.webgl ? detectTier(probe) : 'low',
      failed: !probe.webgl,
    });
    root.dataset.world = probe.webgl ? 'loading' : 'fallback';

    const onMotion = () => world.set({ reducedMotion: forceReduced || motionQuery.matches });
    const onVisibility = () => world.set({ hidden: document.hidden });
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      live.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      live.pointerY = (event.clientY / window.innerHeight) * 2 - 1;
    };
    // In on-demand mode (paused / reduced motion) a scroll still needs one frame, e.g. to hide the hotspot.
    const onScroll = () => world.invalidate();
    motionQuery.addEventListener('change', onMotion);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    let idle = 0;
    let timer = 0;
    if (probe.webgl) {
      const begin = () => setStart(true);
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      // After first paint: wait for idle (max 1.2 s) so the canvas never competes with the LCP.
      timer = window.setTimeout(() => { if (ric) idle = ric(begin, { timeout: 1200 }); else begin(); }, 60);
    }
    return () => {
      motionQuery.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(timer);
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (idle && cic) cic(idle);
    };
  }, []);

  // Scroll wiring: street scrub through #dead-city, shaft as #underground rises, fade-to-black, offscreen pause.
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
            if (fade.current) fade.current.style.opacity = String(Math.min(1, self.progress * 1.25));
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

  // The story overlays (components/story) hide while the 3D layer is covered and not rendering.
  useEffect(() => { document.documentElement.dataset.offscreen = offscreen ? 'true' : 'false'; }, [offscreen]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.tier = tier;
    if (failed) root.dataset.world = 'fallback';
    else if (ready) root.dataset.world = 'ready';
  }, [tier, ready, failed]);

  return (
    <div className={styles.layer} aria-hidden="true" data-ready={ready && !failed ? 'true' : 'false'}>
      <div className={styles.backdrop}>
        <div className={styles.skyline} />
      </div>
      <Poster />
      <div className={styles.canvas}>
        {start && !failed && (
          <CanvasBoundary>
            <Experience />
          </CanvasBoundary>
        )}
      </div>
      <div className={styles.legibility} />
      <div className={styles.grain} data-on={tier === 'low' || failed ? 'true' : 'false'} />
      <div ref={fade} className={styles.fade} />
      {debug && <output id="atf-debug" className={styles.debug}>starting…</output>}
    </div>
  );
}
