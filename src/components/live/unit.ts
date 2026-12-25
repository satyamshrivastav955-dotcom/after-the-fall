import { k7, type K7Pose } from '@/components/film/cast';
import { emit, glow as soft, type Film, type Light } from '@/components/film/stage';
import { clamp, halo, noise, rgba, TAU } from './kit';

/**
 * K-7 outside the film. The same drawing (film/cast.ts), on a small sheet of its own: a new drawing fourteen times a
 * second like every character in the film, while the place it is stamped at moves on every frame. That is the look,
 * and it is why one more character costs next to nothing.
 */
export interface Pose extends K7Pose {
  /** Where the legs are in their stride. */
  phase?: number;
  /** Colour of everything that is not painted shell. */
  body?: string;
  light?: Light;
}
const RATE = 14;
/** Room around the feet, in heights: left, up, right, down. */
const BOX = [-0.85, -1.6, 1.05, 0.34] as const;
const [WIDE, HIGH] = [BOX[2] - BOX[0], BOX[3] - BOX[1]];
const LAMP: Light = { color: '#ffd9a0', x: 0.6, y: -0.8 };

export class Unit {
  readonly canvas: HTMLCanvasElement;
  /** Device pixels per height in the current drawing. */
  size = 0;
  private light = document.createElement('canvas');
  private tick = -1;

  constructor(canvas = document.createElement('canvas')) { this.canvas = canvas; this.light.width = this.light.height = 8; }

  /** Makes a new drawing when it is time for one. `px` is K-7's height in device pixels, `t` the clock in seconds. */
  redraw(px: number, t: number, pose: Pose) {
    if (px < 4) return;
    const tick = Math.floor((performance.now() / 1000) * RATE);
    const fits = px <= this.size * 1.04 && px >= this.size * 0.55;
    if (fits && tick === this.tick) return;
    this.tick = tick;
    if (!fits) { this.size = Math.ceil((px * 1.12) / 8) * 8; this.canvas.width = Math.ceil(WIDE * this.size); this.canvas.height = Math.ceil(HIGH * this.size); }
    const S = this.size;
    const c = this.canvas.getContext('2d')!;
    const l = this.light.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const film: Film = { c, l, W: 1000, n: t, dt: 1 / RATE, px: 0, py: 0, unit: 1, lights: [] };
    c.setTransform(1, 0, 0, 1, -BOX[0] * S, -BOX[1] * S);
    k7(film, S, pose.phase ?? 0, { body: pose.body ?? '#15110f', light: pose.light ?? LAMP }, pose);
    // Its lamps shine over the finished drawing.
    const lights = film.lights!;
    film.lights = undefined;
    for (const s of lights) { c.setTransform(s.m); c.globalAlpha = s.a; soft(film, ...s.at); }
  }

  /** Stamps the drawing with its feet on x,y. */
  stamp(c: CanvasRenderingContext2D, x: number, y: number, S: number, o: { flip?: boolean; turn?: number; a?: number; squash?: number } = {}) {
    if (!this.size) return;
    c.save();
    c.translate(x, y);
    if (o.turn) c.rotate(o.turn);
    const q = o.squash ?? 0;
    c.scale((o.flip ? -1 : 1) * (1 + q * 0.7), 1 - q);
    if (o.a !== undefined) c.globalAlpha *= o.a;
    c.drawImage(this.canvas, BOX[0] * S, BOX[1] * S, WIDE * S, HIGH * S);
    c.restore();
  }

  draw(c: CanvasRenderingContext2D, x: number, y: number, S: number, t: number, pose: Pose, o: { flip?: boolean; turn?: number; a?: number; squash?: number } = {}) {
    this.redraw(S * Math.abs(c.getTransform().a), t, pose);
    this.stamp(c, x, y, S, o);
  }
}
/** For a sheet that is itself an element on the page: its corner, and its size, in heights. */
export const SHEET = { left: BOX[0], top: BOX[1], wide: WIDE, high: HIGH } as const;

/** How far through a jump: the way there, the height of the arc (0..1), and the squash on landing. */
export const leap = (k: number) => { const u = clamp(k); return { along: u * u * (3 - 2 * u), up: 4 * u * (1 - u) }; };
export const landed = (since: number, long = 0.22) => (since >= 0 && since < long ? 0.16 * (1 - since / long) * Math.cos((since / long) * 5) : 0);
/** Turns a direction in pixels into where the pupil goes. */
export const gaze = (dx: number, dy: number, reach: number): readonly [number, number] => { const n = Math.max(reach, Math.hypot(dx, dy)); return [dx / n, dy / n]; };

type Held = NonNullable<K7Pose['held']>;
type Worn = NonNullable<K7Pose['worn']>;
const bar = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

/** A storm lamp that swings a little. */
export const lantern = (color = '#ffb45c', on = 1): Held => (f, [x, y], S) => {
  const { c } = f;
  c.save(); c.translate(x, y); c.rotate(Math.sin(f.n * 2.6) * 0.16);
  c.strokeStyle = '#0d0b0a'; c.lineWidth = S * 0.016; c.beginPath(); c.arc(0, S * 0.075, S * 0.07, Math.PI, TAU); c.stroke();
  c.fillStyle = '#0d0b0a'; bar(c, -S * 0.075, S * 0.075, S * 0.15, S * 0.035, S * 0.012); bar(c, -S * 0.085, S * 0.235, S * 0.17, S * 0.04, S * 0.014);
  emit(f, (k) => { k.fillStyle = rgba(color, 0.25 + 0.75 * on); k.beginPath(); k.roundRect(-S * 0.055, S * 0.11, S * 0.11, S * 0.125, S * 0.03); k.fill(); k.fillStyle = `rgba(255,250,230,${on})`; k.beginPath(); k.ellipse(0, S * 0.18, S * 0.018, S * 0.036, 0, 0, TAU); k.fill(); });
  soft(f, 0, S * 0.17, S * (0.5 + 0.03 * noise(f.n * 7)), color, 0.75 * on, true);
  c.restore();
};

/** A telephone receiver on a curly cord, held to where an ear would be. */
export const receiver = (color: string): Held => (f, [x, y], S) => {
  const { c } = f;
  c.save(); c.translate(x, y); c.rotate(0.14);
  c.strokeStyle = color; c.lineWidth = S * 0.062; c.lineCap = 'round'; c.beginPath(); c.arc(-S * 0.12, 0, S * 0.15, -1.1, 1.1); c.stroke();
  c.fillStyle = color; for (const k of [-1, 1]) bar(c, -S * 0.115, k * S * 0.135 - S * 0.045, S * 0.12, S * 0.09, S * 0.03);
  c.restore();
  c.strokeStyle = color; c.lineWidth = S * 0.012; c.beginPath();
  for (let i = 0; i <= 60; i += 1) { const u = i / 60; const px = x - S * 0.04 + Math.sin(u * 70) * S * 0.02 + Math.sin(u * 3) * S * 0.1; const py = y + S * 0.16 + u * S * 0.48; if (i) c.lineTo(px, py); else c.moveTo(px, py); }
  c.stroke();
};

/** A round sign on a stick, like a crossing guard's. */
export const paddle = (color: string, mark: string): Held => (f, [x, y], S) => {
  const { c } = f;
  c.save(); c.translate(x, y); c.rotate(Math.sin(f.n * 3) * 0.06);
  c.strokeStyle = '#0d0b0a'; c.lineWidth = S * 0.028; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, S * 0.08); c.lineTo(0, -S * 0.24); c.stroke();
  emit(f, (k) => { k.fillStyle = color; k.beginPath(); k.arc(0, -S * 0.38, S * 0.17, 0, TAU); k.fill(); }, 0.4);
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = S * 0.018; c.beginPath(); c.arc(0, -S * 0.38, S * 0.142, 0, TAU); c.stroke();
  c.strokeStyle = '#fff'; c.lineWidth = S * 0.036; c.lineJoin = 'round'; c.beginPath();
  if (mark === 'ok') { c.moveTo(-S * 0.065, -S * 0.375); c.lineTo(-S * 0.015, -S * 0.325); c.lineTo(S * 0.07, -S * 0.43); }
  else if (mark === 'no') { c.moveTo(-S * 0.055, -S * 0.435); c.lineTo(S * 0.055, -S * 0.325); c.moveTo(S * 0.055, -S * 0.435); c.lineTo(-S * 0.055, -S * 0.325); }
  else { for (const k of [-0.035, 0.035]) { c.moveTo(S * k, -S * 0.43); c.lineTo(S * k, -S * 0.33); } }
  c.stroke();
  soft(f, 0, -S * 0.38, S * 0.36, color, 0.5, true);
  c.restore();
};

/** Headphones, a size too big. */
export const headphones = (color: string): Worn => ({ c }, [x, y], S) => {
  c.strokeStyle = '#0c0b0c'; c.lineWidth = S * 0.05; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - S * 0.03, S * 0.262, Math.PI * 1.04, Math.PI * 1.96); c.stroke();
  for (const k of [-1, 1]) { c.fillStyle = '#0c0b0c'; bar(c, x + k * S * 0.27 - S * 0.055, y - S * 0.12, S * 0.11, S * 0.23, S * 0.045); c.fillStyle = color; bar(c, x + k * S * 0.285 - S * 0.03, y - S * 0.075, S * 0.06, S * 0.14, S * 0.026); }
};

/** The other half of the family: K-7 as a line drawing, for blueprints and exercise books. */
export function sketch(c: CanvasRenderingContext2D, x: number, y: number, S: number, ink: string, o: { width?: number; fill?: string; phase?: number; moving?: number; look?: readonly [number, number]; hop?: number; flip?: boolean; raise?: number; droop?: boolean; happy?: boolean; rough?: number; beat?: number; cap?: boolean; turn?: number } = {}) {
  const move = o.moving ?? 0;
  const ph = o.phase ?? 0;
  const [gx, gy] = o.look ?? [0, 0];
  const rough = (o.rough ?? 0) * S;
  // A shaky hand: every line is a little off, and off differently on the next drawing.
  let n = Math.floor((o.beat ?? 0) * 7) * 13;
  const j = () => { n += 1; return (noise(n * 1.73) - 0.5) * 2 * rough; };
  const path = (pts: readonly (readonly [number, number])[], close = false) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a * S + j(), b * S + j()) : c.moveTo(a * S + j(), b * S + j()))); if (close) c.closePath(); };
  const box = (a: number, b: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(a * S + j(), b * S + j(), w * S + j(), h * S + j(), r * S); if (o.fill) { c.fillStyle = o.fill; c.fill(); } c.stroke(); };
  c.save();
  c.translate(x, y - (o.hop ?? 0) * S); if (o.turn) c.rotate(o.turn); if (o.flip) c.scale(-1, 1);
  c.strokeStyle = ink; c.lineWidth = o.width ?? S * 0.03; c.lineCap = c.lineJoin = 'round';
  for (const side of [-1, 1]) {
    const p = ph + (side > 0 ? Math.PI : 0); const step = Math.sin(p) * 0.1 * move; const lift = Math.max(0, Math.cos(p)) * 0.07 * move;
    path([[side * 0.12, -0.2], [side * 0.12 + step, -0.06 - lift]]); c.stroke();
    box(side * 0.12 + step - 0.075, -0.062 - lift, 0.185, 0.06, 0.025);
  }
  c.rotate(Math.sin(ph) * 0.08 * move);
  const r = o.raise ?? 0;
  path([[-0.21, -0.45], [-0.31, -0.35], [-0.29, -0.22]]); c.stroke();
  path([[0.21, -0.45], [0.34, -0.36 - 0.12 * r], [0.31 + 0.12 * r, -0.22 - 0.46 * r]]); c.stroke();
  box(-0.215, -0.54, 0.43, 0.35, 0.08);
  path([[-0.14, -0.44], [0.02, -0.44], [0.02, -0.29], [-0.14, -0.29]], true); c.stroke();
  const hy = -0.765 + gy * 0.02;
  if (o.droop) path([[-0.1, hy - 0.19], [-0.15, hy - 0.3], [-0.27, hy - 0.31], [-0.32, hy - 0.2]]); else path([[-0.1, hy - 0.19], [-0.13, hy - 0.37]]);
  c.stroke();
  c.beginPath(); c.arc((o.droop ? -0.325 : -0.13) * S, (o.droop ? hy - 0.18 : hy - 0.39) * S, 0.026 * S, 0, TAU); c.stroke();
  box(-0.27, hy - 0.2, 0.55, 0.4, 0.15);
  c.beginPath(); c.ellipse(0.06 * S + j(), hy * S + j(), 0.155 * S, 0.155 * S, 0, 0, TAU); c.stroke();
  c.fillStyle = ink;
  if (o.happy) { c.beginPath(); c.arc((0.06 + gx * 0.04) * S, (hy + 0.05) * S, 0.075 * S, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
  else { c.beginPath(); c.arc((0.06 + gx * 0.06) * S, (hy + gy * 0.05) * S, 0.062 * S, 0, TAU); c.fill(); }
  if (o.cap) {
    path([[-0.27, hy - 0.22], [0.03, hy - 0.33], [0.36, hy - 0.22], [0.04, hy - 0.12]], true); if (o.fill) { c.fillStyle = o.fill; c.fill(); } c.stroke();
    path([[0.36, hy - 0.22], [0.38, hy - 0.06]]); c.stroke();
  }
  c.restore();
}

/** A soft pool of light and shade under the feet, so K-7 stands on things instead of floating. */
export function footing(c: CanvasRenderingContext2D, x: number, y: number, S: number, color: string | null, a = 1) {
  c.save(); c.translate(x, y); c.scale(1, 0.2);
  if (color) halo(c, 0, 0, S * 0.8, color, 0.3 * a);
  halo(c, 0, 0, S * 0.36, '#000000', 0.75 * a);
  c.restore();
}
