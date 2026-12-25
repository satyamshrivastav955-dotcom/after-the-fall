import { clamp, ease, lerp, smooth } from '@/components/live/kit';
import { gaze, landed, leap, SHEET, Unit } from '@/components/live/unit';
import type { TabNote } from './tab';

/**
 * K-7 plays the guitar with his feet: he jumps from skill to skill as they arrive, runs along the board between two
 * groups and waves at the end. Where he is follows from the score position alone, so scrolling back plays it backwards.
 */
export interface Spot { x: number; y: number }
export interface Ride {
  t: number;
  /** How fast the score moves, in notes per second. */
  speed: number;
  /** Seconds since the scroll last moved. */
  idle: number;
  time: number;
  dt: number;
  /** Height in CSS pixels, and the lean of the neck at the pick. */
  S: number;
  lean: number;
  pointer: Spot | null;
  /** 0..1: how loud the music is, and how hard a string was just strummed. */
  beat: number;
  strum: number;
  /** Screen positions: the top edge of a note's label, and the board at the pick, `x` strings from the middle. */
  note: (note: TabNote) => Spot;
  board: (x: number) => Spot;
}

/** Notes he stays on a label before he jumps, and notes a jump takes when there is time for one. */
const STAY = 0.34;
const JUMP = 0.66;

export function makeRider(notes: TabNote[], element: HTMLCanvasElement) {
  const unit = new Unit(element);
  const last = notes.length - 1;
  let run = 0;
  let side = 1;
  let look: readonly [number, number] = [0, 0];
  let nod = 0;
  /** Returns where he stands across the board and how high he is, for his shadow. */
  return (r: Ride): { x: number; up: number } => {
    const { t, S } = r;
    let i = -1;
    while (i < last && notes[i + 1].t <= t) i += 1;
    const [here, next] = [notes[i], notes[i + 1]];
    const string = (n: TabNote) => n.string - 2.5;
    const since = here ? t - here.t : 9;
    const until = next ? next.t - t : 9;
    const close = here && next && next.t - here.t < 1.5;
    // Where across the board he runs while there is no note to stand on.
    const across = here && next ? lerp(string(here), string(next), smooth(here.t + 0.8, next.t - 0.8, t)) * 0.7 : here ? lerp(string(here), 0, smooth(0.4, 1.4, since)) : next ? string(next) * smooth(2.4, 0.6, until) * 0.7 : 0;
    let at: Spot;
    let up = 0;
    let squash = 0;
    let feet = across;
    let grounded = false;
    const hop = (a: Spot, b: Spot, k: number, from: number, to: number, high: number) => { const l = leap(k); at = { x: lerp(a.x, b.x, l.along), y: lerp(a.y, b.y, l.along) - l.up * S * high }; up = l.up; feet = lerp(from, to, l.along); };
    at = r.board(across);
    if (here && since < STAY) { at = r.note(here); feet = string(here); squash = landed(since, 0.3); }
    else if (close) hop(r.note(here), r.note(next), (since - STAY) / (next.t - here.t - STAY), string(here), string(next), 0.55);
    else if (here && since < STAY + JUMP) hop(r.note(here), r.board(across), (since - STAY) / JUMP, string(here), across, 0.4);
    else if (next && until < JUMP) hop(r.board(across), r.note(next), 1 - until / JUMP, across, string(next), 0.7);
    else grounded = true;

    run = ease(run, grounded ? clamp(r.speed * 0.9) : 0, 12, r.dt || 0.016);
    if (close && since >= STAY) side = next.string === here.string ? side : next.string > here.string ? 1 : -1;
    const done = !next && grounded;
    nod = ease(nod, r.beat, 18, r.dt);
    const resting = r.idle > 1.2;
    const eyes = r.pointer && resting ? gaze(r.pointer.x - at.x, r.pointer.y - (at.y - S * 0.77), S)
      : grounded && !done ? [0.1, -0.95] as const : next && !done ? gaze(r.note(next).x - at.x, r.note(next).y - at.y, S * 0.6) : [0, 0] as const;
    look = [ease(look[0], eyes[0] * side, 9, r.dt), ease(look[1], eyes[1], 9, r.dt)];

    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    unit.redraw(S * dpr, r.time, {
      phase: t * 7.4, moving: run, look, hop: r.strum * 0.1 + (grounded ? 0 : nod * 0.05),
      mood: done || (up > 0.25 && !grounded) ? 'happy' : 'calm',
      wave: done ? 1 : up > 0.1 ? up * 0.9 : 0,
      turn: (nod - 0.3) * 0.12,
      light: { color: '#ffc98a', x: 0.35, y: -1 }, body: '#17110e',
    });
    const k = (S * dpr) / unit.size;
    const [w, h] = [element.width / dpr, element.height / dpr];
    element.style.width = `${w}px`;
    element.style.height = `${h}px`;
    element.style.opacity = '1';
    element.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0) translate(${((SHEET.left / SHEET.wide) * 100).toFixed(2)}%, ${((SHEET.top / SHEET.high) * 100).toFixed(2)}%) rotate(${(r.lean * (grounded ? 1 : 0.35) + (up ? side * up * 0.1 : 0)).toFixed(3)}rad) scale(${(side * k * (1 + squash * 0.7)).toFixed(4)}, ${(k * (1 - squash)).toFixed(4)})`;
    return { x: feet, up: grounded ? 0 : 0.35 + up };
  };
}
