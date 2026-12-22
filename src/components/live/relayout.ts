'use client';

import { useEffect, useRef } from 'react';

/**
 * Call when a section switches between its plain and its animated layout: the page changes height, so scroll
 * triggers are measured again and a visitor who arrived on a #link is put back where the link points.
 */
export function useRelayout(flag: boolean) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; if (!flag) return undefined; }
    const id = requestAnimationFrame(() => {
      const target = window.location.hash.length > 1 ? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) : null;
      if (target && performance.now() < 8000) target.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
      void import('gsap/ScrollTrigger').then(({ ScrollTrigger }) => ScrollTrigger.refresh());
    });
    return () => cancelAnimationFrame(id);
  }, [flag]);
}
