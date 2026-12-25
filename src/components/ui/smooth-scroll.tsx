'use client';

import { useEffect } from 'react';
import { useMoving } from '@/components/live/reel';

/**
 * A mouse wheel moves the page in steps; this lets it glide between them, so the pinned scenes move like film.
 * Wheel only: touch screens already glide, and nobody who asks for less motion gets it. The page is still scrolled by
 * the browser itself, so links, the keyboard and the scroll bar work as always; using one of them ends the glide.
 */
export function SmoothScroll() {
  const moving = useMoving();
  useEffect(() => {
    if (!moving || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    const off = new AbortController();
    void import('lenis').then(({ default: Lenis }) => {
      if (off.signal.aborted) return;
      const lenis = new Lenis({ autoRaf: true, lerp: 0.12, syncTouch: false, allowNestedScroll: true });
      const yield_ = () => { if (lenis.isScrolling === 'smooth') lenis.reset(); };
      window.addEventListener('pointerdown', yield_, { capture: true, passive: true, signal: off.signal });
      window.addEventListener('keydown', yield_, { capture: true, signal: off.signal });
      off.signal.addEventListener('abort', () => lenis.destroy());
    }).catch(() => {}); // Without it the wheel simply moves the page the usual way.
    return () => off.abort();
  }, [moving]);
  return null;
}
