'use client';

import { useId, useState } from 'react';
import { IN_UNIVERSE } from '@/content/world';
import styles from './opening.module.css';

/**
 * Optional exploration: a marker the film pins to K-7 (#atf-hotspot, film/film.ts). It only shows while
 * the film is live and the opening is on screen; the log line is fiction and tagged as such.
 */
export function Hotspot() {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div id="atf-hotspot" className={styles.hotspot} data-visible="false">
      <button type="button" className={styles.hotspotButton} aria-expanded={open} aria-controls={panel} onClick={() => setOpen((v) => !v)}>
        <span className={styles.hotspotRing} aria-hidden="true" />
        <span className="sr-only">Inspect the small robot</span>
      </button>
      <div id={panel} className={styles.hotspotPanel} hidden={!open}>
        <p className={styles.hotspotHead}>FIELD LOG · UNIT K-7 <span className="tag-iu">{IN_UNIVERSE}</span></p>
        <p>Found in eleven pieces, back on its feet with nine. Carries nothing, helps with everything, and is scared of other robots, which is fair.</p>
      </div>
    </div>
  );
}
