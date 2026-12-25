'use client';

import { useEffect, useRef, useState } from 'react';
import { useWorld } from '@/components/three/store';
import { gate } from '@/content/world';
import styles from './opening.module.css';

type Mark = 'empty' | 'busy' | 'no' | 'yes';

/**
 * A joke at the entrance: K-7 tries to pass "I am not a robot" and keeps failing (live/gate-act.ts). Visitors can tick
 * it too. Nothing depends on it and it never stands in the way of the buttons above.
 */
export function RobotCheck() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const human = useRef(false);
  const [mark, setMark] = useState<Mark>('empty');
  const [verdict, setVerdict] = useState('');
  const open = useWorld((s) => s.intro === 'gate');
  const warm = useWorld((s) => s.warm);
  // The film gets ready behind the gate and keeps the graphics card busy. K-7 only stands there until it is done, so his
  // jumps never stutter.
  const [late, setLate] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setLate(true), 9000); return () => window.clearTimeout(id); }, []);
  const go = useRef(false);
  useEffect(() => { go.current = warm || late; }, [warm, late]);

  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext('2d');
    if (!open || !el || !c) return undefined;
    let frame = 0;
    let last = 0;
    let t = 0;
    let clock = 0;
    let gone = false;
    let mouse: { x: number; y: number } | null = null;
    const timers: number[] = [];
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(() => { if (!human.current) run(); }, ms));
    const hit = (attempt: number) => {
      if (human.current) return;
      setMark('busy'); setVerdict('');
      later(800, () => { setMark('no'); setVerdict(gate.check.verdicts[attempt]); });
      if (attempt < gate.check.verdicts.length - 1) later(2600, () => { setMark('empty'); setVerdict(''); });
    };
    void import('@/components/live/gate-act').then(({ gateAct, WAIT }) => {
      if (gone) return;
      const act = gateAct(hit);
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        // Few frames while he waits: the film needs the graphics card more than he does.
        if (!go.current && t >= WAIT && now - last < 60) return;
        const dt = Math.min(go.current ? 0.05 : 0.1, last ? (now - last) / 1000 : 0.016);
        last = now; clock += dt; t = go.current ? t + dt : Math.min(WAIT, t + dt);
        const [w, h] = [el.clientWidth, el.clientHeight];
        const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        if (w && h) {
          if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
          c.setTransform(dpr, 0, 0, dpr, 0, 0);
          c.clearRect(0, 0, w, h);
          const box = mouse && el.getBoundingClientRect();
          act({ c, w, h, t, clock, dt, mouse: mouse && box ? { x: mouse.x - box.left, y: mouse.y - box.top } : null, human: human.current });
        }
      };
      frame = requestAnimationFrame(loop);
    });
    const move = (event: PointerEvent) => { mouse = event.pointerType === 'touch' ? null : { x: event.clientX, y: event.clientY }; };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { gone = true; cancelAnimationFrame(frame); timers.forEach((id) => window.clearTimeout(id)); window.removeEventListener('pointermove', move); };
  }, [open]);

  return (
    <div className={styles.check}>
      <canvas ref={canvas} className={styles.checkScene} aria-hidden="true" />
      <button type="button" className={styles.checkBox} data-mark={mark} aria-pressed={mark === 'yes'} aria-label={gate.check.spoken}
        onClick={() => { human.current = true; setMark('yes'); setVerdict(gate.check.human); }}>
        <span className={styles.checkMark} aria-hidden="true" />
        <span>{gate.check.label}</span>
        <span className={styles.checkVerdict} aria-hidden="true">{verdict}</span>
      </button>
    </div>
  );
}
