import type { K7Pose } from '@/components/film/cast';
import { clamp, ease, smooth } from './kit';
import { footing, gaze, landed, Unit } from './unit';

/** A moustache made of paper. It has fooled nobody. */
const moustache: NonNullable<K7Pose['worn']> = ({ c }, [x, y], S) => {
  c.save(); c.translate(x + S * 0.055, y + S * 0.165); c.rotate(0.06); c.scale(1.32, 1.5);
  c.fillStyle = '#140c08'; c.beginPath(); c.moveTo(0, -S * 0.03);
  for (const k of [1, -1]) { c.bezierCurveTo(k * S * 0.1, -S * 0.085, k * S * 0.17, S * 0.02, k * S * 0.24, -S * 0.045); c.bezierCurveTo(k * S * 0.21, S * 0.075, k * S * 0.07, S * 0.075, 0, S * 0.03); if (k > 0) c.lineTo(0, -S * 0.03); }
  c.closePath(); c.lineJoin = 'round'; c.lineWidth = S * 0.045; c.strokeStyle = '#efe2c4'; c.stroke(); c.fill(); c.restore();
};

/** Up on the box, and waiting there until the film behind the gate is ready. */
export const WAIT = 1.1;
/** When each attempt starts, in seconds, and how long after that his feet hit the box. */
const TRIES = [1.7, 5.4, 9.4] as const;
export const HIT = 0.62;

/**
 * K-7 against "I am not a robot": he jumps on the box, it thinks about it, and says no. Three attempts, the last one in
 * disguise, then he lets it go. `hit(i)` is called when attempt `i` lands.
 */
export function gateAct(hit: (attempt: number) => void) {
  const unit = new Unit();
  let done = -1;
  let look: readonly [number, number] = [0, 0];
  return ({ c, w, h, t, clock, dt, mouse, human }: { c: CanvasRenderingContext2D; w: number; h: number; t: number; clock: number; dt: number; mouse: { x: number; y: number } | null; human: boolean }) => {
    const S = Math.min(h * 0.72, 104);
    const foot = h - 4;
    let jump = 0; let squash = 0; let sad = 0; let next = -1;
    TRIES.forEach((at, i) => {
      const k = (t - at) / HIT;
      if (human && i > done) return;
      if (t >= at - 0.5) next = i;
      if (k > 0 && k < 1) jump = 4 * k * (1 - k);
      if (k > -0.4 && k <= 0) squash = Math.max(squash, 0.14 * smooth(-0.4, 0, k));
      if (k >= 1) { squash = Math.max(squash, landed(t - at - HIT)); if (done < i) { done = i; hit(i); } }
      sad = Math.max(sad, smooth(at + 1.5, at + 1.7, t) * (1 - smooth(at + 2.9, at + 3.2, t)));
    });
    // He comes up from behind the box, and puts the moustache on while nobody is looking.
    const up = smooth(0.15, 0.75, t);
    const hidden = t > TRIES[2] - 0.95 && t < TRIES[2] - 0.35 && !human ? Math.sin(clamp((t - TRIES[2] + 0.95) / 0.6) * Math.PI) : 0;
    const x = Math.max(S * 0.85, w * 0.25);
    const eyes = human || (next === 2 && t > TRIES[2] + 1.6) ? [0, 0] as const : jump > 0 || sad > 0.3 ? [0.2, 0.95] as const : mouse ? gaze(mouse.x - x, mouse.y - foot + S * 0.77, S) : [0.4, 0.5] as const;
    look = [ease(look[0], eyes[0], 10, dt), ease(look[1], eyes[1], 10, dt)];
    if (up > 0.9 && hidden < 0.1) footing(c, x, foot, S, '#ffb45c', 0.7);
    unit.draw(c, x, foot + (1 - up + hidden) * S * 1.25 - jump * S * 0.24, S, clock, {
      look, mood: human ? 'scared' : jump > 0.15 || (t > TRIES[2] + 3.2) ? 'happy' : 'calm', wave: t > TRIES[2] + 3.4 && !human ? 0.8 : jump * 0.7, turn: sad * 0.12,
      worn: t > TRIES[2] - 0.65 && !human ? moustache : undefined, body: '#0c1215', light: { color: '#ffcf96', x: 0.6, y: -0.9 },
    }, { squash });
  };
}
