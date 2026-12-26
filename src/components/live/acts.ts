import { projects } from '@/content/projects';
import type { ProjectId } from '@/content/types';
import { personCel } from '@/components/film/actors';
import { blend, person, POSES, SURVIVOR, Wardrobe } from '@/components/film/body';
import type { Film } from '@/components/film/stage';
import { camp } from './camp';
import { clamp, ease, halo, hash, lerp, rgba, smooth, TAU } from './kit';
import { footing, gaze, headphones, landed, lantern, leap, Unit } from './unit';

/** K-7 between the big scenes: what he does in the index, on the archive wall, on the roofs, on the strings and at dawn. */
export interface Act { c: CanvasRenderingContext2D; w: number; h: number; t: number; dt: number; p: number; mouse: { x: number; y: number } | null; el: HTMLElement }

const LAMPS: Record<ProjectId, string> = {
  oculyx: '#7fe0a6', callshield: '#ff7486', 'graphql-sentinel': '#c3a6ff', 'hybrid-ai-nids': '#6fbdff', 'nexus-1': '#ffc02e',
  'face-blockchain': '#cfe9f7', taskorbit: '#ffa24a', 'student-intelligence': '#ff8f6b', worksthere: '#7aa4ff', 'after-the-fall': '#ffe2a8',
};

/** A sagging wire with one bulb per project. The ones that have been seen are on. */
function wire() {
  const on = new Map<ProjectId, number>();
  return (c: CanvasRenderingContext2D, from: readonly [number, number], to: readonly [number, number], sag: number, size: number, t: number, dt: number, hot: string | null) => {
    const lit = camp.lit();
    const at = (u: number): [number, number] => [lerp(from[0], to[0], u), lerp(from[1], to[1], u) + 4 * u * (1 - u) * sag * (1 + 0.03 * Math.sin(t * 1.1))];
    c.strokeStyle = '#05080a'; c.lineWidth = Math.max(1.6, size * 0.2); c.beginPath();
    for (let i = 0; i <= 40; i += 1) { const [x, y] = at(i / 40); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.stroke(); c.strokeStyle = 'rgba(200,214,220,.28)'; c.lineWidth = 1; c.stroke();
    projects.forEach(({ id }, i) => {
      const goal = lit.has(id) ? 1 : 0;
      const k = ease(on.get(id) ?? (dt ? 0 : goal), goal, 3, dt); on.set(id, k);
      // A bulb that has just been switched on stutters first.
      const power = Math.max(k * (k > 0.02 && k < 0.7 && hash(Math.floor(t * 19) + i) > 0.55 ? 0.25 : 1), hot === id ? 0.45 : 0);
      const [x, y] = at((i + 0.7) / (projects.length + 0.4));
      const swing = Math.sin(t * 1.3 + i * 0.9) * 0.08;
      c.save(); c.translate(x, y); c.rotate(swing);
      c.fillStyle = '#0b1013'; c.fillRect(-size * 0.24, 0, size * 0.48, size * 0.62);
      if (power > 0.01) halo(c, 0, size * 1.2, size * (3.4 + 0.25 * Math.sin(t * 5 + i * 3)), LAMPS[id], 0.62 * power);
      c.beginPath(); c.arc(0, size * 1.2, size * 0.66, 0, TAU);
      c.fillStyle = `rgba(150,170,180,${0.2 * (1 - power)})`; c.fill();
      if (power > 0.01) { c.fillStyle = rgba(LAMPS[id], power); c.fill(); c.fillStyle = `rgba(255,253,244,${0.85 * power})`; c.beginPath(); c.arc(0, size * 1.16, size * 0.32, 0, TAU); c.fill(); }
      else { c.strokeStyle = 'rgba(200,214,220,.5)'; c.lineWidth = 1; c.stroke(); }
      c.restore();
    });
  };
}

/** Over the index: one lamp per project on a wire, and the one who hung them. */
export function index() {
  const unit = new Unit();
  const lamps = wire();
  let seen = -1;
  let joy = 0;
  let look: readonly [number, number] = [0, 0];
  return ({ c, w, h, t, dt, mouse, el }: Act) => {
    const row = el.closest('.forge-head')?.querySelector<HTMLElement>('.forge-index a:is(:hover, :focus-visible)');
    const hot = row?.closest('li')?.dataset.world ?? null;
    const count = camp.count();
    if (seen >= 0 && count > seen) joy = 1;
    seen = count;
    joy = Math.max(0, joy - dt * 0.6);
    const S = Math.min(h * 0.5, 150);
    const [x, foot] = [S * 0.62, h - 8];
    const all = count === projects.length;
    lamps(c, [0, h * 0.07], [w - 2, h * 0.03], h * 0.13, clamp(w / 44, 6, 10), t, dt, hot);
    footing(c, x, foot, S, all ? '#ffb45c' : null);
    const eyes = row && mouse ? gaze(mouse.x - x, mouse.y - foot + S * 0.77, S) : count ? [0.6 + 0.4 * Math.sin(t * 0.5), -0.9] as const : mouse ? gaze(mouse.x - x, mouse.y - foot + S * 0.77, S) : [0.7, 0] as const;
    look = [ease(look[0], eyes[0], 8, dt), ease(look[1], eyes[1], 8, dt)];
    unit.draw(c, x, foot, S, t, { look, raise: hot ? 0.95 : 0, wave: joy > 0 || all ? Math.max(joy, all ? 0.8 : 0) : 0, mood: joy > 0 || all ? 'happy' : 'calm', hop: joy * Math.abs(Math.sin(t * 7)) * 0.14, body: '#0c1318', light: { color: '#ffd9a0', x: 0.7, y: -0.9 } });
  };
}

/** By the posters: he put them up, and jumps at every one that lands. */
export function wall() {
  const unit = new Unit();
  return ({ c, w, h, t, p }: Act) => {
    const S = Math.min(h * 0.62, w * 0.6);
    const [x, foot] = [w * 0.42, h - 3];
    const hits = [0.33, 0.69];
    let hop = 0; let squash = 0; let proud = 0;
    for (const at of hits) { const k = (p - at) / 0.05; if (k > 0 && k < 1) hop = 4 * k * (1 - k) * 0.2; squash = Math.max(squash, landed(k - 1, 0.6)); if (p > at) proud = 1; }
    const next = p < 0.33 ? smooth(0.06, 0.33, p) : smooth(0.42, 0.69, p);
    footing(c, x, foot, S, null);
    unit.draw(c, x, foot, S, t, {
      hop, look: [0.95, lerp(-0.9, -0.2, next)], mood: proud && p > 0.72 ? 'happy' : 'calm', raise: 1.1 + 0.25 * Math.sin(t * 4) * (next > 0 && next < 1 ? 1 : 0.15), body: '#120c09', light: { color: '#ffc98a', x: 0.9, y: -0.5 },
      // A wallpaper brush, still dripping.
      held: (f, [a, b], s) => { const g = f.c; g.save(); g.translate(a, b); g.rotate(0.5); g.fillStyle = '#6b4526'; g.fillRect(-s * 0.018, -s * 0.18, s * 0.036, s * 0.24); g.fillStyle = '#2a2321'; g.fillRect(-s * 0.1, -s * 0.235, s * 0.2, s * 0.06); g.fillStyle = '#e9dfc6'; g.beginPath(); g.roundRect(-s * 0.1, -s * 0.33, s * 0.2, s * 0.1, s * 0.03); g.fill(); g.restore(); },
    }, { squash });
  };
}

/** By the crate of records: the house DJ. */
export function crate() {
  const unit = new Unit();
  let last = 0; let flick = 0;
  return ({ c, w, h, t, dt, p }: Act) => {
    const S = Math.min(h * 0.66, w * 0.6);
    const [x, foot] = [w * 0.42, h - 3];
    // Scrolling flips a record; he throws his arm up with it.
    flick = Math.max(flick * Math.exp(-dt * 3), clamp(Math.abs(p - last) * 60)); last = p;
    const beat = Math.abs(Math.sin(t * 3.6));
    footing(c, x, foot, S, null);
    unit.draw(c, x, foot, S, t, { worn: headphones('#ffb02e'), hop: beat * 0.045, turn: Math.sin(t * 3.6) * 0.09, wave: flick, look: [0.8, -0.2], mood: flick > 0.3 ? 'happy' : 'calm', body: '#120c09', light: { color: '#ffc98a', x: 0.9, y: -0.5 } }, { squash: (1 - beat) * 0.05 });
  };
}

/** On the roofs: he switches the windows on. `roof(i)` is the height of a tower right now, `at` how far the light has come. */
export function roofs() {
  const unit = new Unit();
  let pos = -1; let step = 0; let pace = 0; let side = 1;
  return (a: { c: CanvasRenderingContext2D; w: number; h: number; t: number; dt: number; slot: number; at: number; last: number; done: boolean; roof: (i: number) => number }) => {
    const { c, h, t, dt, slot, last } = a;
    const S = clamp(h * 0.105, 50, 96);
    const before = pos;
    pos = pos < 0 ? a.at : ease(pos, a.at, 5, dt);
    const speed = dt ? (pos - before) / dt : 0;
    if (Math.abs(speed) > 0.25) side = speed > 0 ? 1 : -1;
    pace = ease(pace, clamp(Math.abs(speed) * 0.5), 10, dt);
    step += (Math.abs(pos - before) * slot) / (S * 0.07);
    const i = Math.min(last, Math.floor(pos)); const k = pos - i; const j = Math.min(last, i + 1);
    const l = leap((k - 0.45) / 0.55);
    const climb = Math.abs(a.roof(j) - a.roof(i));
    const x = (pos + 0.5) * slot;
    const y = lerp(a.roof(i), a.roof(j), l.along) - l.up * Math.min(S * 0.5, S * 0.12 + climb * 0.35) * (last > i ? 1 : 0);
    halo(c, x + side * S * 0.4, y - S * 0.5, S * 1.9, '#ffb45c', 0.3);
    unit.draw(c, x, y, S, t, { phase: step, moving: pace, raise: a.done ? 0 : 0.95, wave: a.done ? 1 : 0, held: a.done ? undefined : lantern('#ffb45c'), mood: a.done || l.up > 0.5 ? 'happy' : 'calm', look: a.done ? [0, 0] : [0.7, 0.4], body: '#0a1217', light: { color: '#ffcf8f', x: 0.8, y: -0.3 } }, { flip: side < 0 && !a.done });
  };
}

/** On the strings: a tightrope act. `dip(u)` is how far his string is from its place there. */
export function rope() {
  const unit = new Unit();
  let u = -1; let step = 0; let pace = 0; let side = -1; let air = 0; let fright = 0;
  return (a: { c: CanvasRenderingContext2D; w: number; t: number; dt: number; S: number; y: number; range: readonly [number, number]; dip: (u: number) => number; amp: number; age: number; mouse: { x: number; y: number } | null }) => {
    const { c, w, t, dt, S, range } = a;
    const mid = (range[0] + range[1]) / 2;
    const goal = a.mouse && a.mouse.x / w > range[0] - 0.08 ? clamp(a.mouse.x / w, range[0], range[1]) : mid + (range[1] - mid) * Math.sin(t * 0.22);
    if (u < 0) u = goal;
    const before = u;
    u += clamp(goal - u, -0.05 * dt, 0.05 * dt);
    const moved = (u - before) * w;
    if (Math.abs(moved) > 0.02) side = moved > 0 ? 1 : -1;
    pace = ease(pace, dt && Math.abs(moved) / dt > w * 0.012 ? 1 : 0, 6, dt);
    step += Math.abs(moved) / (S * 0.062);
    // A string that is struck throws him up; he comes down when it has calmed.
    if (a.age < 0.05 && a.amp > 8) { air = 1; fright = 1; }
    air = Math.max(0, air - dt * 1.5); fright = Math.max(0, fright - dt * 0.8);
    const up = 4 * air * (1 - air);
    const wobble = Math.sin(t * 2.1) * 0.07 + Math.sin(t * 9) * 0.1 * fright;
    const x = u * w;
    const y = a.y + a.dip(u) * 0.8 - up * S * 0.4;
    unit.draw(c, x, y, S, t, {
      phase: step, moving: pace * (1 - up), mood: fright > 0.35 ? 'scared' : 'calm', look: a.mouse && fright < 0.2 ? gaze((a.mouse.x - x) * side, a.mouse.y - y + S * 0.77, S) : [0.4, 0.8], turn: -wobble * 0.7,
      raise: fright > 0.35 ? 0 : 0.8, body: '#0b0f12', light: { color: '#ffc98a', x: 0.5, y: -0.8 },
      // The pole every tightrope walker needs.
      held: fright > 0.35 ? undefined : (f, [, b], s) => { f.c.strokeStyle = '#c9b48a'; f.c.lineWidth = s * 0.026; f.c.lineCap = 'round'; f.c.beginPath(); f.c.moveTo(-s * 0.78, b + s * 0.06 + wobble * s); f.c.quadraticCurveTo(0, b - s * 0.02, s * 0.98, b + s * 0.06 - wobble * s); f.c.stroke(); },
    }, { flip: side < 0, turn: wobble, squash: air === 0 ? landed(a.age - 0.72) : 0 });
  };
}

/** The last scene: two of them on a roof, the lamps of everything the visitor has seen, and the sun. */
export function dawn() {
  const unit = new Unit();
  const lamps = wire();
  const cloth = new Wardrobe(3);
  const light = document.createElement('canvas'); light.width = light.height = 8;
  const l = light.getContext('2d')!;
  return ({ c, w, h, t, dt, p }: Omit<Act, 'mouse' | 'el'>) => {
    const half = Math.min(w * 0.46, h * 0.44);
    const [cx, top] = [w * 0.5, h * 0.905];
    const rise = smooth(0.05, 0.85, p);
    const DARK = '#0d080c';
    // The roof they are standing on.
    c.fillStyle = DARK;
    c.fillRect(cx - half, top, half * 2, h - top); c.fillRect(cx - half * 1.03, top - h * 0.012, half * 2.06, h * 0.02);
    c.fillRect(cx - half * 0.8, top - h * 0.075, half * 0.2, h * 0.08); c.fillRect(cx - half * 0.82, top - h * 0.085, half * 0.24, h * 0.014);
    const [a, b] = [cx - half * 0.95, cx + half * 0.95]; const mast = h * 0.39;
    for (const x of [a, b]) c.fillRect(x - 2, top - mast, 4, mast);
    c.strokeStyle = rgba('#ffb978', 0.5 * rise); c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx - half * 1.03, top - h * 0.012); c.lineTo(cx + half * 1.03, top - h * 0.012); c.stroke();
    lamps(c, [a, top - mast + 4], [b, top - mast + 4], h * 0.045, clamp(half / 44, 5, 9), t, dt, null);

    const foot = top - h * 0.012;
    const H = h * 0.27;
    const S = H * 0.46;
    const sun = { color: '#ffd092', x: 0.25, y: -0.75, a: 0.35 + 0.65 * rise };
    const film: Film = { c, l, W: w, n: t, dt, px: 0, py: 0, unit: 1 };
    c.save(); c.translate(cx - half * 0.14, foot);
    personCel(film, 'dawn-hero', H, 15, (g) => person(g, H, blend(POSES.stand, POSES.look, smooth(0.25, 0.6, p)), { body: '#170d12', tone: 0.2 + 0.25 * rise, accent: 0.65 + 0.3 * rise, light: sun }, { ...SURVIVOR, hood: false }, cloth, { wind: [-0.7 - 0.3 * Math.sin(t * 0.7), 0] }));
    c.restore();
    // When it is all the way up, he remembers that somebody is watching.
    const bye = smooth(0.86, 0.95, p);
    unit.draw(c, cx + half * 0.24, foot, S, t, { look: bye > 0.5 ? [0, 0] : [lerp(0.2, -0.2, rise), -0.75], mood: bye > 0.5 ? 'happy' : 'calm', wave: bye, hop: bye * Math.abs(Math.sin(t * 5)) * 0.08, shade: 0.5 - 0.3 * rise, body: '#170d12', light: sun });
  };
}
