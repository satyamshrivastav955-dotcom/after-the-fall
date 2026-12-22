import { clamp, hash, lerp, rgba } from '@/components/live/kit';
import { brushed, brushTile, type Marks, type Stroke } from './brush';

/**
 * The film's picture engine: plain 2D canvas, but lit like a film. Everything that shines is also drawn into a small
 * light buffer; everything solid erases that buffer where it stands in front. The buffer is then blurred and added
 * back over the frame, which gives real bloom around lamps, eyes and explosions.
 * Units: the frame is always 1000 high and W wide.
 */
export interface Film {
  c: CanvasRenderingContext2D;
  l: CanvasRenderingContext2D;
  W: number;
  /** Idle clock in seconds (stops when motion is paused). */
  n: number;
  dt: number;
  /** Pointer in -1..1. */
  px: number;
  py: number;
  /** Pixels per film unit in the frame itself. */
  unit: number;
  /** While a cel is being drawn: its soft lights, which are added to the frame afterwards so they never clip. */
  lights?: Soft[];
}
interface Soft { m: DOMMatrix; a: number; at: readonly [number, number, number, string, number, boolean] }
export type Pic = HTMLCanvasElement;
type RGB = readonly [number, number, number];

const LIGHT = 0.25;
export const hex = (s: string): RGB => { const v = parseInt(s.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
/** `a` may also be an rgb() colour, so mixes can be mixed again. */
const tint = (s: string): RGB => { if (s[0] === '#') return hex(s); const m = s.match(/\d+(\.\d+)?/g)!; return [+m[0], +m[1], +m[2]]; };
export const mix = (a: string, b: string, t: number) => { const [x, y] = [tint(a), tint(b)]; const k = clamp(t); return `rgb(${Math.round(lerp(x[0], y[0], k))},${Math.round(lerp(x[1], y[1], k))},${Math.round(lerp(x[2], y[2], k))})`; };

/** A picture painted once, in film units, at `res` pixels per unit. */
export function paint(w: number, h: number, res: number, draw: (c: CanvasRenderingContext2D) => void): Pic {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * res));
  canvas.height = Math.max(1, Math.round(h * res));
  const c = canvas.getContext('2d')!;
  c.scale(res, res);
  draw(c);
  return canvas;
}

export class Stage {
  private light: Pic[];
  private l: CanvasRenderingContext2D;
  constructor(private canvas: HTMLCanvasElement, private c: CanvasRenderingContext2D) {
    this.light = [LIGHT, LIGHT / 2, LIGHT / 4, LIGHT / 8].map(() => document.createElement('canvas'));
    this.l = this.light[0].getContext('2d')!;
  }
  size(w: number, h: number, dpr: number) {
    const [W, H] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (this.canvas.width === W && this.canvas.height === H) return;
    this.canvas.width = W; this.canvas.height = H;
    this.light.forEach((p, i) => { p.width = Math.max(1, Math.round((W * LIGHT) / 2 ** i)); p.height = Math.max(1, Math.round((H * LIGHT) / 2 ** i)); });
  }
  begin(n: number, dt: number, px: number, py: number): Film {
    const { c, l, canvas } = this;
    const s = canvas.height / 1000;
    c.setTransform(s, 0, 0, s, 0, 0);
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1;
    l.clearRect(0, 0, l.canvas.width, l.canvas.height);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    return { c, l, W: canvas.width / s, n, dt, px, py, unit: s };
  }
  /** Film grain. Also hides the banding of long dark gradients. */
  grain() {
    const { c, canvas } = this;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    const tile = c.createPattern(grainTile(), 'repeat');
    if (tile) { const [x, y] = [Math.floor(Math.random() * NOISE), Math.floor(Math.random() * NOISE)]; c.translate(-x, -y); c.fillStyle = tile; c.fillRect(0, 0, canvas.width + NOISE, canvas.height + NOISE); }
    c.restore();
  }
  /** Cinema bars, 0..1. Not on tall screens, which have no height to give away. */
  bars(k: number) {
    const { c, canvas } = this;
    if (k <= 0 || canvas.width < canvas.height) return;
    const h = Math.round(canvas.height * 0.085 * k);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, h); c.fillRect(0, canvas.height - h, canvas.width, h); c.restore();
  }
  /** SIGNAL: VHS. Slipping lines, a colour ghost and scanlines. */
  vhs(n: number) {
    const { c, canvas } = this; const { width: w, height: h } = canvas;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.24; c.drawImage(canvas, Math.round(w * 0.004), 0);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    const beat = Math.floor(n * 11);
    for (let i = 0; i < 5; i += 1) { const y = Math.floor(hash(beat + i * 3.1) * h); const band = Math.floor(3 + hash(beat + i * 7.7) * h * 0.035); const slip = Math.round((hash(beat + i * 5.3) - 0.5) * w * 0.03); c.drawImage(canvas, 0, y, w, band, slip, y, w, band); }
    const roll = ((n * 0.13) % 1) * h * 1.3 - h * 0.15; c.fillStyle = 'rgba(200,230,240,0.05)'; c.fillRect(0, roll, w, h * 0.12);
    c.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.5);
    c.restore();
  }
  /** Blur the light buffer by stepping it down and back up, then add it over the frame in a single pass. */
  bloom(amount: number) {
    const { c, canvas, light } = this;
    const ctx = light.map((p) => p.getContext('2d')!);
    for (let i = 1; i < light.length; i += 1) { const x = ctx[i]; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'copy'; x.drawImage(light[i - 1], 0, 0, light[i].width, light[i].height); }
    for (let i = light.length - 2; i >= 0; i -= 1) { const x = ctx[i]; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'lighter'; x.globalAlpha = [1, 0.95, 0.8][i]; x.drawImage(light[i + 1], 0, 0, light[i].width, light[i].height); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, 0.5 * amount); c.drawImage(light[0], 0, 0, canvas.width, canvas.height);
    c.restore();
  }
}

const NOISE = 256;
let speck: Pic | null = null;
const grainTile = () => {
  if (speck) return speck;
  speck = document.createElement('canvas'); speck.width = speck.height = NOISE;
  const c = speck.getContext('2d')!; const img = c.createImageData(NOISE, NOISE);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v > 127 ? 255 : 0; img.data[i + 3] = Math.abs(v - 127) * 0.07; }
  c.putImageData(img, 0, 0); return speck;
};

const follow = (f: Film) => {
  const m = f.c.getTransform();
  const k = f.l.canvas.height / f.c.canvas.height;
  f.l.setTransform(m.a * k, m.b * k, m.c * k, m.d * k, m.e * k, m.f * k);
  f.l.globalAlpha = f.c.globalAlpha;
};
/** Draws something that shines: into the frame and into the light buffer. Big bright areas want a low `power`. */
export function emit(f: Film, draw: (c: CanvasRenderingContext2D) => void, power = 1) {
  draw(f.c);
  follow(f);
  f.l.globalAlpha *= power;
  f.l.globalCompositeOperation = 'source-over';
  draw(f.l);
}
/** Draws something solid: into the frame, and as a hole in the light buffer. */
export function solid(f: Film, draw: (c: CanvasRenderingContext2D) => void) {
  draw(f.c);
  follow(f);
  f.l.globalCompositeOperation = 'destination-out';
  draw(f.l);
}
export const put = (f: Film, pic: Pic, x: number, y: number, w: number, h: number) => solid(f, (c) => c.drawImage(pic, x, y, w, h));

/** Where the light on a character comes from (a direction, y down) and how strong it is. */
export interface Light { color: string; x: number; y: number; a?: number }
const pads = new Map<string, Pic>();
const SIZES = [96, 128, 192, 256, 384, 512, 768, 1024, 1536, 2048, 3072, 4096];
const fitting = (n: number) => SIZES.find((s) => s >= n) ?? n;
/**
 * Scratch paper, by size. A canvas that has been read and is then changed gets copied whole by the browser, so each
 * figure uses paper of about its own size, wipes all of it, and never touches it again once it has been read.
 */
const pad = (i: number, w: number, h: number) => {
  const [W, H] = [fitting(w), fitting(h)]; const key = `${i}:${W}:${H}`;
  let p = pads.get(key);
  if (!p) { p = document.createElement('canvas'); p.width = W; p.height = H; pads.set(key, p); }
  const c = p.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
  return c;
};
/**
 * A lit character. Its silhouette is drawn on its own first; the edge that faces the light is that shape minus the
 * same shape moved away from the light, so every fold and limb catches it. `edge` is the width of that rim.
 */
export function figure(f: Film, box: readonly [number, number, number, number], edge: number, light: Light, draw: (c: CanvasRenderingContext2D) => void, brush = 1) {
  const m = f.c.getTransform();
  const [px, py]: [number[], number[]] = [[], []];
  for (const [x, y] of [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]]) { px.push(m.a * x + m.c * y + m.e); py.push(m.b * x + m.d * y + m.f); }
  const x0 = Math.max(0, Math.floor(Math.min(...px))); const y0 = Math.max(0, Math.floor(Math.min(...py)));
  const w = Math.min(f.c.canvas.width, Math.ceil(Math.max(...px))) - x0; const h = Math.min(f.c.canvas.height, Math.ceil(Math.max(...py))) - y0;
  if (w <= 1 || h <= 1) return;
  const a = pad(0, w, h);
  a.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0); a.save(); draw(a); a.restore();
  a.setTransform(1, 0, 0, 1, 0, 0); a.globalAlpha = 1; a.globalCompositeOperation = 'source-atop';
  const [cx, cy, r] = [w / 2, h / 2, Math.max(w, h) / 2];
  const n = Math.hypot(light.x, light.y) || 1; const [ux, uy] = [light.x / n, light.y / n];
  const power = light.a ?? 1;
  const g = a.createLinearGradient(cx + ux * r, cy + uy * r, cx - ux * r * 0.5, cy - uy * r * 0.5);
  g.addColorStop(0, rgba(light.color, 0.2 * power)); g.addColorStop(1, rgba(light.color, 0));
  a.fillStyle = g; a.fillRect(0, 0, w, h);
  // Brush marks, repainted eight times a second. They sit on the character, not on the screen.
  const marks = a.createPattern(brushTile(Math.floor(f.n * 8)), 'repeat');
  if (marks) { const u = Math.hypot(m.a, m.b) * 1.1 * clamp(((box[3] - box[1]) * Math.hypot(m.a, m.b)) / 900, 0.35, 1.6) / Math.max(0.2, Math.hypot(m.a, m.b)); a.save(); a.translate(m.e - x0, m.f - y0); a.scale(u, u); a.globalAlpha = brush; a.fillStyle = marks; a.fillRect((x0 - m.e) / u, (y0 - m.f) / u, w / u, h / u); a.restore(); }
  const thin = Math.max(1.1, edge * Math.hypot(m.a, m.b));
  // One pass for both edges: the shape, minus most of itself moved a little, minus all of itself moved further.
  const rim = pad(1, w, h);
  rim.drawImage(a.canvas, 0, 0, w, h, 0, 0, w, h);
  rim.globalCompositeOperation = 'destination-out'; rim.globalAlpha = 0.79; rim.drawImage(a.canvas, 0, 0, w, h, -ux * thin, -uy * thin, w, h);
  rim.globalAlpha = 1; rim.drawImage(a.canvas, 0, 0, w, h, -ux * thin * 3.4, -uy * thin * 3.4, w, h);
  rim.globalCompositeOperation = 'source-in'; rim.fillStyle = light.color; rim.fillRect(0, 0, w, h);
  const { c, l } = f; const k = l.canvas.height / c.canvas.height;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(a.canvas, 0, 0, w, h, x0, y0, w, h); c.globalAlpha *= Math.min(1, 0.95 * power); c.drawImage(rim.canvas, 0, 0, w, h, x0, y0, w, h); c.restore();
  l.setTransform(k, 0, 0, k, 0, 0); l.globalAlpha = c.globalAlpha; l.globalCompositeOperation = 'destination-out'; l.drawImage(a.canvas, 0, 0, w, h, x0, y0, w, h);
  l.globalCompositeOperation = 'source-over'; l.globalAlpha = Math.min(1, 0.3 * power * c.globalAlpha); l.drawImage(rim.canvas, 0, 0, w, h, x0, y0, w, h);
}

const kept = new Map<string, { pic: Pic; unit: number }>();
/**
 * For things that never change: drawn once, at the size they appear, and reused. `unit` is pixels per film unit;
 * the picture is redone only when the frame itself changes size.
 */
export function keep(f: Film, key: string, box: readonly [number, number, number, number], draw: (g: Film) => void, paintOver?: { strokes: readonly Stroke[]; marks?: Marks }) {
  const unit = f.unit;
  const [w, h] = [box[2] - box[0], box[3] - box[1]];
  let hit = kept.get(key);
  if (!hit || Math.abs(hit.unit - unit) > 0.12 * unit) {
    const own = document.createElement('canvas'); own.width = 1; own.height = 1;
    const pic = paint(w, h, unit, (c) => { c.translate(-box[0], -box[1]); draw({ ...f, c, l: own.getContext('2d')!, lights: undefined }); });
    if (paintOver) brushed(pic, paintOver.strokes.map((s) => ({ ...s, size: s.size * unit })), paintOver.marks && { ...paintOver.marks, size: paintOver.marks.size && paintOver.marks.size * unit });
    hit = { pic, unit }; kept.set(key, hit);
  }
  put(f, hit.pic, box[0], box[1], w, h);
}
export const dropKept = () => { kept.clear(); cel.clear(); };

interface Cel { c: Pic; l: Pic; tick: number; k: number; x: number; y: number; w: number; h: number; seen: number; lights: Soft[] }
const cel = new Map<string, Cel>();
/** Pixels redrawn so far in this frame. Past the budget a character keeps its last drawing a little longer. */
let spent = 0; let turn = -1;
const ENOUGH = 0.3;
/**
 * Hand-drawn animation: a character gets a new drawing `rate` times a second, while the camera moves on every frame.
 * That is how it is done on paper, and it is also what keeps this fast: a lit character costs fifty times more to draw
 * than to move. Every character changes on its own beat, so the work spreads out. `draw` gets a film to draw into and
 * how far (in seconds) its drawing lies behind the present, for poses that follow the timeline.
 */
export function cels(f: Film, key: string, rate: number, box: readonly [number, number, number, number], draw: (g: Film, lag: number) => void) {
  const m = f.c.getTransform(); const { width: cw, height: ch } = f.c.canvas;
  let k = Math.hypot(m.a, m.b); if (k < 1e-4) return;
  // Only the part that can be seen, with room for the camera to move until the next drawing.
  const back = m.inverse(); let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [u, v] of [[0, 0], [cw, 0], [0, ch], [cw, ch]]) { const [x, y] = [back.a * u + back.c * v + back.e, back.b * u + back.d * v + back.f]; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const cut = (g: number) => [Math.max(box[0], x0 - g), Math.max(box[1], y0 - g), Math.min(box[2], x1 + g), Math.min(box[3], y1 + g)] as const;
  const need = cut(0); if (need[2] <= need[0] || need[3] <= need[1]) return;
  let hit = cel.get(key);
  if (!hit) {
    // A new face on stage: whoever left it more than two seconds ago hands their canvases back.
    for (const [name, old] of cel) if (Math.abs(f.n - old.seen) > 2) { old.c.width = old.l.width = 0; cel.delete(name); }
    hit = { c: document.createElement('canvas'), l: document.createElement('canvas'), tick: Number.NaN, k: 0, x: 0, y: 0, w: 0, h: 0, seen: -9, lights: [] }; cel.set(key, hit);
  }
  let sum = 0; for (let i = 0; i < key.length; i += 1) sum = sum * 1.7 + key.charCodeAt(i); const phase = hash(sum);
  const tick = Math.floor(f.n * rate + phase);
  const covers = hit.x <= need[0] + 0.01 && hit.y <= need[1] + 0.01 && hit.x + hit.w >= need[2] - 0.01 && hit.y + hit.h >= need[3] - 0.01;
  if (turn !== f.n) { turn = f.n; spent = 0; }
  const must = !covers || f.dt <= 0 || Math.abs(f.n - hit.seen) > 0.12 || Math.max(k / hit.k, hit.k / k) > 1.3 || tick - hit.tick > 3;
  if (must || (tick !== hit.tick && spent < ENOUGH)) {
    const [a, b, d, e] = cut(0.12 * Math.max(x1 - x0, y1 - y0)); const [w, h] = [d - a, e - b];
    k *= Math.min(1, Math.sqrt((1.25 * cw * ch) / (w * h * k * k)));
    const [pw, ph] = [Math.ceil(w * k) + 1, Math.ceil(h * k) + 1]; spent += (pw * ph) / (cw * ch);
    if (hit.c.width < pw || hit.c.height < ph) { hit.c.width = Math.ceil(Math.max(hit.c.width, pw * 1.12) / 4) * 4; hit.c.height = Math.ceil(Math.max(hit.c.height, ph * 1.12) / 4) * 4; hit.l.width = hit.c.width * LIGHT; hit.l.height = hit.c.height * LIGHT; }
    const [c, l] = [hit.c.getContext('2d')!, hit.l.getContext('2d')!];
    for (const q of [c, l]) { q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, q.canvas.width, q.canvas.height); }
    c.save(); c.setTransform(k, 0, 0, k, -a * k, -b * k);
    const n = f.dt <= 0 ? f.n : Math.min(f.n, Math.max((tick - phase) / rate, f.n - 1 / rate));
    const lights: Soft[] = []; draw({ ...f, c, l, n, dt: f.dt <= 0 ? 0 : 1 / rate, lights }, f.n - n); c.restore();
    const home = new DOMMatrix([k, 0, 0, k, -a * k, -b * k]).inverse(); for (const s of lights) s.m = home.multiply(s.m);
    Object.assign(hit, { tick, k, x: a, y: b, w, h, lights });
  }
  hit.seen = f.n;
  const { c, l } = f; const { x, y, w, h } = hit; const [sw, sh] = [w * hit.k, h * hit.k];
  c.drawImage(hit.c, 0, 0, sw, sh, x, y, w, h);
  follow(f); l.globalCompositeOperation = 'destination-out'; l.drawImage(hit.c, 0, 0, sw, sh, x, y, w, h);
  l.globalCompositeOperation = 'lighter'; l.drawImage(hit.l, 0, 0, sw * LIGHT, sh * LIGHT, x, y, w, h);
  for (const s of hit.lights) { c.save(); c.transform(s.m.a, s.m.b, s.m.c, s.m.d, s.m.e, s.m.f); c.globalAlpha *= s.a; glow(f, ...s.at); c.restore(); }
}

const dots = new Map<string, Pic>();
/** A soft round light. */
export function glow(f: Film, x: number, y: number, r: number, color: string, a = 1, bright = false) {
  if (a <= 0.003 || r <= 0) return;
  if (f.lights) { f.lights.push({ m: f.c.getTransform(), a: f.c.globalAlpha, at: [x, y, r, color, a, bright] }); return; }
  let dot = dots.get(color);
  if (!dot) {
    dot = paint(128, 128, 1, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      [[0, 1], [0.12, 0.72], [0.3, 0.34], [0.6, 0.09], [1, 0]].forEach(([at, v]) => g.addColorStop(at, rgba(color, v)));
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    });
    dots.set(color, dot);
  }
  const draw = (c: CanvasRenderingContext2D) => { const [m, o] = [c.globalAlpha, c.globalCompositeOperation]; c.globalCompositeOperation = 'lighter'; c.globalAlpha = m * Math.min(1, a); c.drawImage(dot!, x - r, y - r, r * 2, r * 2); c.globalAlpha = m; c.globalCompositeOperation = o; };
  if (bright) emit(f, draw); else draw(f.c);
}

const grid = (x: number, y: number, s: number) => hash(x * 57.31 + y * 131.7 + s * 17.9);
/** Smooth noise over a w x h picture, `cx` by `cy` cells: the grid is worked out once, then only blended. */
function clouds(sum: Float32Array, w: number, h: number, cx: number, cy: number, wrap: number, seed: number, a: number) {
  const [gw, gh] = [cx + 2, cy + 2]; const at = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j += 1) for (let i = 0; i < gw; i += 1) at[j * gw + i] = grid(i % wrap, j, seed);
  const ease3 = (k: number) => k * k * (3 - 2 * k); const col = new Int32Array(w); const mixX = new Float32Array(w);
  for (let x = 0; x < w; x += 1) { const u = (x / w) * cx; col[x] = Math.floor(u); mixX[x] = ease3(u - col[x]); }
  for (let y = 0; y < h; y += 1) {
    const v = (y / h) * cy; const j = Math.floor(v); const q = ease3(v - j); const [top, low] = [j * gw, (j + 1) * gw];
    for (let x = 0; x < w; x += 1) { const i = col[x]; const u = mixX[x]; const p0 = at[top + i]; const p1 = at[low + i]; sum[y * w + x] += a * ((p0 + (at[top + i + 1] - p0) * u) * (1 - q) + (p1 + (at[low + i + 1] - p1) * u) * q); }
  }
}
const vapours = new Map<string, Pic>();
/** Smoke and fog: tileable cloud in one colour, painted once per colour. */
export function vapour(color: string, seed = 1, cut = 0.42): Pic {
  const key = `${color}${seed}${cut}`;
  const old = vapours.get(key);
  if (old) return old;
  const [w, h] = [384, 192];
  const pic = document.createElement('canvas');
  pic.width = w; pic.height = h;
  const c = pic.getContext('2d')!;
  const img = c.createImageData(w, h);
  const [r, g, b] = hex(color);
  const sum = new Float32Array(w * h); for (let o = 0; o < 5; o += 1) clouds(sum, w, h, 4 * 2 ** o, 3 * 2 ** o, 4 * 2 ** o, seed + o, 0.5 ** (o + 1));
  for (let y = 0; y < h; y += 1) {
    const edge = 255 * Math.pow(Math.sin((y / h) * Math.PI), 0.8);
    for (let x = 0; x < w; x += 1) { const i = (y * w + x) * 4; img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = clamp((sum[y * w + x] - cut) / (0.92 - cut)) * edge; }
  }
  c.putImageData(img, 0, 0);
  vapours.set(key, pic);
  return pic;
}
const puffs = new Map<string, Pic>();
/** One billow of smoke, lit from below. */
export function puff(color: string, lit: string): Pic {
  const key = color + lit; const old = puffs.get(key); if (old) return old;
  const n = 176; const pic = document.createElement('canvas'); pic.width = pic.height = n;
  const c = pic.getContext('2d')!; const img = c.createImageData(n, n);
  const [dark, hot] = [hex(color), hex(lit)]; const seed = color.charCodeAt(2) + color.charCodeAt(5);
  const sum = new Float32Array(n * n); for (let o = 0; o < 4; o += 1) clouds(sum, n, n, 4 * 2 ** o, 4 * 2 ** o, 64, seed + o, 0.5 ** (o + 1));
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
    const [u, v] = [(x / n) * 2 - 1, (y / n) * 2 - 1];
    const q = sum[y * n + x];
    // Billows: the noise eats into a ball, and its hollows stay dark.
    const body = clamp((1.02 - Math.hypot(u, v) - (0.62 - q) * 1.15) * 2.6);
    const glowing = clamp((q - 0.34) * 2.1 + v * 0.35);
    const at = (y * n + x) * 4;
    for (let ch = 0; ch < 3; ch += 1) img.data[at + ch] = lerp(dark[ch], hot[ch], glowing);
    img.data[at + 3] = 255 * body * body * (3 - 2 * body) * 0.9;
  }
  c.putImageData(img, 0, 0);
  puffs.set(key, pic); return pic;
}
/** A drifting band of cloud across the frame. */
export function drift(f: Film, pic: Pic, y: number, h: number, speed: number, a: number, width = 2200, offset = 0) {
  if (a <= 0.003) return;
  const m = f.c.globalAlpha;
  f.c.globalAlpha = m * a;
  let x = -((((f.n * speed + offset) % width) + width) % width);
  for (; x < f.W; x += width) f.c.drawImage(pic, x, y, width + 1, h);
  f.c.globalAlpha = m;
}
export function sky(f: Film, stops: readonly (readonly [number, string])[], h = 1000) {
  const g = f.c.createLinearGradient(0, 0, 0, h);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  f.c.fillStyle = g;
  f.c.fillRect(-20, -20, f.W + 40, 1040);
}
/** Darker edges; `dusk` darkens the whole frame in the same pass. */
export function vignette(f: Film, a: number, dusk = 0) {
  const g = f.c.createRadialGradient(f.W / 2, 500, 360, f.W / 2, 500, Math.max(700, f.W * 0.62));
  g.addColorStop(0, `rgba(3,9,13,${dusk})`); g.addColorStop(1, `rgba(1,4,6,${1 - (1 - a) * (1 - dusk)})`);
  f.c.fillStyle = g; f.c.fillRect(0, 0, f.W, 1000);
}
/** Runs `draw` with the origin at x,y and a zoom around it. */
export function at(f: Film, x: number, y: number, zoom: number, draw: () => void, turn = 0) {
  f.c.save(); f.c.translate(x, y); if (turn) f.c.rotate(turn); f.c.scale(zoom, zoom); draw(); f.c.restore();
}
