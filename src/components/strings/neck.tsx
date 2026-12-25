'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SkillGroup } from '@/content/types';
import { live, useWorld } from '@/components/three/store';
import { useRelayout } from '@/components/live/relayout';
import { titleEm } from '@/components/ui/title-em';
import type { NeckState } from './neck-scene';
import { writeTab } from './tab';
import styles from './neck.module.css';

const NeckScene = dynamic(() => import('./neck-scene'), { ssr: false, loading: () => null });

/** Scroll per note, in viewport heights. */
const VH_PER_NOTE = 0.13;

/**
 * 02 · the skills as a guitar neck. The markup is an ordinary list of skill groups and works on its own (no
 * JavaScript, no WebGL, reduced motion). When the picture can run, the section becomes a long pinned track: the
 * scroll flies the visitor along the neck, every skill is a note that is struck as it passes the pick, and its
 * entry in the real list lights up.
 */
export function Neck({ groups, head, bar, foot, skip, hint }: { groups: SkillGroup[]; head: ReactNode; bar: ReactNode; foot: ReactNode; skip: string; hint: string }) {
  const track = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [mounted, setMounted] = useState(false);
  const failed = useWorld((s) => s.failed);
  const reduced = useWorld((s) => s.reducedMotion);
  const hidden = useWorld((s) => s.hidden);
  const tier = useWorld((s) => s.tier);
  const on = mounted && !failed && !reduced;
  const tab = useMemo(() => writeTab(groups), [groups]);
  const items = useRef<HTMLElement[]>([]);
  const state = useRef<NeckState>({
    target: 0,
    t: 0,
    chips: [],
    unit: null,
    onHit: (note, played) => { const el = items.current[note.index]; if (el) el.dataset.on = played ? 'true' : 'false'; },
  });

  // One tick later, so the store has probed WebGL and the motion preference (experience-mount.tsx).
  useEffect(() => { const id = window.setTimeout(() => setMounted(true), 0); return () => window.clearTimeout(id); }, []);
  useRelayout(on);

  useEffect(() => {
    const el = track.current;
    if (!on || !el) return undefined;
    items.current = [...(list.current?.querySelectorAll<HTMLElement>('[data-note]') ?? [])];
    const sections = [...(list.current?.querySelectorAll<HTMLElement>('[data-group]') ?? [])];
    let current = -2;
    const read = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height - vh)));
      const t = p * tab.length;
      state.current.target = t;
      live.neck = rect.top < vh * 0.35 && rect.bottom > vh * 0.7 ? 1 : 0;
      let g = -1;
      tab.starts.forEach((start, i) => { if (t >= start - 2.2) g = i; });
      if (g !== current) {
        current = g;
        sections.forEach((section, i) => { section.dataset.state = i === g ? 'on' : i < g ? 'past' : 'next'; });
        el.dataset.group = String(g);
      }
    };
    const approach = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNear(true); }, { rootMargin: '120% 0px' });
    const visible = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting));
    approach.observe(el);
    visible.observe(el);
    read();
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    return () => {
      approach.disconnect();
      visible.disconnect();
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
      live.neck = 0;
      sections.forEach((section) => { delete section.dataset.state; });
      items.current.forEach((item) => { delete item.dataset.on; });
    };
  }, [on, tab]);

  const onReady = useCallback(() => setReady(true), []);

  return (
    <div ref={track} className={styles.track} data-neck="" data-live={on ? 'true' : 'false'} data-ready={ready ? 'true' : 'false'}
      style={on ? { height: `${Math.round((tab.length * VH_PER_NOTE + 1) * 100)}vh` } : undefined}>
      <div className={styles.stage}>
        {on && (
          <div className={styles.canvas} aria-hidden="true">
            {near && <NeckScene {...tab} state={state} active={active && !hidden} tier={tier} onReady={onReady} />}
          </div>
        )}
        {on && (
          <div className={styles.chips} aria-hidden="true">
            {tab.notes.map((note) => (
              <span key={note.index} ref={(el) => { state.current.chips[note.index] = el; }} className={styles.chip} data-on="false">{note.label}</span>
            ))}
            <canvas ref={(el) => { state.current.unit = el; }} className={styles.unit} />
          </div>
        )}
        <div className={`container ${styles.copy}`}>
          <div className={styles.head}>
            {head}
            {on && <a className={styles.skip} href="#forge">{skip} <span aria-hidden="true">↓</span></a>}
          </div>
          <div ref={list} className={`terminal terminal--vision ${styles.readout}`}>
            <div className="terminal__bar">{bar}</div>
            <div className="terminal__body">
              {groups.map((group, g) => (
                <section className="terminal__group" key={group.id} data-group={g} style={titleEm(group.name)} aria-labelledby={`skills-${group.id}`}>
                  <h3 id={`skills-${group.id}`}>
                    <span className="terminal__id" aria-hidden="true">{String(g + 1).padStart(2, '0')}</span>
                    {group.name}
                  </h3>
                  <ul className="terminal__items">
                    {group.items.map((item) => <li key={item} data-note="">{item}</li>)}
                  </ul>
                </section>
              ))}
            </div>
            {foot}
          </div>
          {on && <p className={styles.hint} aria-hidden="true">{hint}</p>}
        </div>
      </div>
    </div>
  );
}
