import { hash, lerp, TAU } from '@/components/live/kit';
import type { Pic } from './stage';

/**
 * Paint. A set is first drawn cleanly (city.ts), then gone over with a dry brush: every stroke picks up the colour that
 * is under it, spread out, so edges turn ragged and flat areas break up the way they do in a painted background.
 * It all happens once, before the film starts; a finished picture costs nothing extra to show.
 */
const BRUSH = [160, 40] as const;
let tips: Pic[] | null = null;
const bristles = (): Pic[] => {
  if (tips) return tips;
  tips = Array.from({ length: 6 }, (_, k) => {
    const [w, h] = BRUSH; const pic = document.createElement('canvas'); pic.width = w; pic.height = h;
    const c = pic.getContext('2d')!; const img = c.createImageData(w, h);
    for (let y = 0; y < h; y += 1) {
      const s = k * 91 + y * 3.7;
      // Each bristle starts and stops on its own and carries its own amount of paint.
      const [from, to] = [w * 0.16 * hash(s), w * (1 - 0.3 * hash(s + 1))];
      const edge = Math.sin((Math.PI * (y + 0.5)) / h); const load = hash(s + 2) > 0.12 ? 0.8 + 0.2 * hash(s + 3) : 0.25;
      for (let x = 0; x < w; x += 1) {
        const dry = hash(k * 13 + y * 7.9 + Math.floor(x / 11) * 3.1) > 1.15 * (x / w) - 0.35 ? 1 : 0.2;
        const a = x < from || x > to ? 0 : Math.min(1, (x - from) / 10) * Math.min(1, (to - x) / 26) * load * Math.min(1, edge * 4) * dry;
        const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = 255 * a;
      }
    }
    c.putImageData(img, 0, 0); return pic;
  });
  return tips;
};

const sheet = (w: number, h: number) => { const p = document.createElement('canvas'); p.width = Math.max(1, Math.round(w)); p.height = Math.max(1, Math.round(h)); return p; };

/** Hand a canvas's memory back at once. Waiting for the garbage collector leaves hundreds of megabytes on the card. */
const free = (...pics: Pic[]) => { for (const p of pics) { p.width = 0; p.height = 0; } };

export interface Stroke {
  /** Length of a stroke in the picture's own pixels. */
  size: number;
  /** Direction in radians and how much it varies. */
  angle: number; vary?: number;
  /** Share of the picture that gets covered, roughly. */
  cover?: number;
  /** Strength of the paint. */
  a?: number;
  seed?: number;
  /** How far a stroke smears its colour: 1 = its own length. */
  smear?: number;
}

/** Light and dark marks laid over the finished paint: scumbled highlights and thin shadow. */
export interface Marks { dark: string; light: string; a: number; size?: number }

/** A layer of strokes: how long, how much they vary in direction, how many per square of their own length. */
interface Coat { size: number; vary: number; per: number; flat?: number; thin?: number; tone?: string; twice?: boolean }
/** The repeating sheets lie tilted under the picture, so that the repeat never lines up with a roof or a wall. */
const TILT = 0.23; const SPAN = 9;
const coats = new Map<string, { pic: Pic; size: number }>();
/** One repeating sheet, nine strokes wide. A picture is covered by laying the sheet over it, not stroke by stroke. */
function coat({ size, vary: loose, per: many, flat = 1, thin = 0.7, tone = '', twice = false }: Coat) {
  // Rounded, so that pictures share sheets.
  const near = Math.min(80, 2 ** (Math.round(Math.log2(size) * 2) / 2)); const vary = Math.round(loose * 8) / 8; const per = Math.max(0.5, Math.round(many * 2) / 2); const key = [near, vary, per, flat, thin].map((v) => v.toFixed(2)).join() + tone + twice;
  let made = coats.get(key); if (made) return made;
  const n = Math.round(near * SPAN); const pic = sheet(n, n); const k = pic.getContext('2d')!; const tip = bristles(); const reach = near * 0.75;
  for (let i = 0; i < per * SPAN * SPAN; i += 1) {
    const q = near + per * 7 + i * 1.37; const len = near * (0.6 + 0.8 * hash(q)); const a = -TILT + (hash(q + 0.3) - 0.5) * 2 * vary + (hash(q + 0.5) > 0.5 ? Math.PI : 0);
    const [co, si] = [Math.cos(a) * (len / BRUSH[0]), Math.sin(a) * (len / BRUSH[0])]; const [x, y] = [n * hash(q + 0.7), n * hash(q + 0.9)]; k.globalAlpha = thin + (1 - thin) * hash(q + 0.2);
    for (const px of [x, x < reach ? x + n : x > n - reach ? x - n : NaN]) for (const py of [y, y < reach ? y + n : y > n - reach ? y - n : NaN]) { if (px !== px || py !== py) continue; k.setTransform(co, si, -si * flat, co * flat, px, py); k.drawImage(tip[i % tip.length], -BRUSH[0] / 2, -BRUSH[1] / 2); }
  }
  if (tone) { k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = 1; k.globalCompositeOperation = 'source-in'; k.fillStyle = tone; k.fillRect(0, 0, n, n); }
  // A second helping in the sheet saves a second pass over every picture.
  if (twice) { const again = sheet(n, n); again.getContext('2d')!.drawImage(pic, 0, 0); k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = 1; k.drawImage(again, 0, 0); free(again); }
  made = { pic, size: near }; coats.set(key, made); return made;
}
/** Cover a whole canvas with a sheet, in the given direction. */
function cover(k: CanvasRenderingContext2D, w: number, h: number, what: Coat, angle: number, seed: number) {
  const { pic, size } = coat(what); const s = what.size / size; const a = angle + TILT; const n = pic.width * s;
  const pattern = k.createPattern(pic, 'repeat')!; pattern.setTransform(new DOMMatrix([Math.cos(a) * s, Math.sin(a) * s, -Math.sin(a) * s, Math.cos(a) * s, n * hash(seed), n * hash(seed + 0.5)]));
  k.fillStyle = pattern; k.fillRect(0, 0, w, h);
}
/** The sheets are only needed while sets are being painted. */
export const washBrush = () => { for (const { pic } of coats.values()) free(pic); coats.clear(); };

/**
 * Brushing every set takes about a second on a slow laptop with a graphics card. Without one it can take far longer, so
 * past this many milliseconds the remaining pictures stay as they were painted.
 */
const PATIENCE = 2200;
let used = 0;
export const freshBrush = () => { used = 0; };
/** Go over a picture with brush strokes. Edges are pushed out by some strokes and eaten away by others. */
export function brushed(pic: Pic, strokes: readonly Stroke[], marks?: Marks): Pic {
  if (used > PATIENCE) return pic;
  const started = performance.now();
  const c = pic.getContext('2d')!; const [w, h] = [pic.width, pic.height];
  /** Strokes that carry the colours of `from`, which is a small copy of the picture. */
  const load = (what: Coat, angle: number, seed: number, from: Pic) => {
    const q = what.size >= 56 ? 0.5 : 1; const layer = sheet(w * q, h * q); const k = layer.getContext('2d')!; const [lw, lh] = [layer.width, layer.height];
    cover(k, lw, lh, { ...what, size: what.size * q }, angle, seed); k.globalCompositeOperation = 'source-in'; k.drawImage(from, 0, 0, lw, lh); return layer;
  };
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  strokes.forEach((s, pass) => {
    const per = (s.cover ?? 0.6) / (0.25 * 0.55); const vary = s.vary ?? 0.3; const seed = (s.seed ?? 1) * 100 + pass * 17;
    // The colour under the strokes, smeared. Its soft edge says where the outline of the picture is.
    const step = Math.max(2, s.size * 0.24 * (s.smear ?? 1)); const small = sheet(w / step, h / step);
    const m = small.getContext('2d')!; const half = sheet(w / 4, h / 4); half.getContext('2d')!.drawImage(pic, 0, 0, half.width, half.height); // In two steps: much cheaper than one good one.
    m.imageSmoothingQuality = 'high'; m.drawImage(half, 0, 0, small.width, small.height); free(half);
    // Eat into the outline.
    const holes = sheet(small.width, small.height); const o = holes.getContext('2d')!; o.fillStyle = '#000'; o.fillRect(0, 0, holes.width, holes.height); o.globalCompositeOperation = 'destination-out'; o.drawImage(small, 0, 0); o.drawImage(small, 0, 0);
    const bites = load({ size: s.size * 0.7, vary: vary * 1.6, per: per * 0.5 * 0.49, twice: true }, s.angle, seed + 31, holes);
    c.globalCompositeOperation = 'destination-out'; c.drawImage(bites, 0, 0, w, h); free(bites, holes);
    // Then lay the strokes on, as thick at the outline as anywhere else.
    m.globalCompositeOperation = 'source-over'; for (let i = 0; i < 2; i += 1) m.drawImage(small, 0, 0);
    const paint = load({ size: s.size, vary, per }, s.angle, seed, small);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = s.a ?? 0.8; c.drawImage(paint, 0, 0, w, h); c.globalAlpha = 1; free(paint, small);
  });
  if (marks) {
    const s = strokes[0]; const size = marks.size ?? s.size * 1.5;
    c.globalCompositeOperation = 'source-atop';
    for (const [tone, share, seed] of [[marks.dark, 0.5, 991], [marks.light, 0.4, 1777]] as const) {
      c.globalAlpha = marks.a; cover(c, w, h, { size, vary: (s.vary ?? 0.3) * 0.8, per: share / 0.25, flat: tone === marks.light ? 0.55 : 1, thin: 0.1, tone }, s.angle, seed);
    }
  }
  c.restore();
  used += performance.now() - started;
  return pic;
}

/** Buildings: mostly vertical, with a finer pass that keeps the windows readable. */
export const wall = (size: number, seed = 1): Stroke[] => [{ size, angle: TAU / 4, vary: 0.28, cover: 0.5, a: 0.92, seed, smear: 0.7 }, { size: size * 0.45, angle: TAU / 4, vary: 0.7, cover: 0.3, a: 0.85, seed: seed + 3 }];
/** Ground, water, clouds: laid on sideways. */
export const sweep = (size: number, seed = 1, vary = 0.12): Stroke[] => [{ size, angle: 0, vary, cover: 0.75, a: 0.85, seed }, { size: size * 0.45, angle: 0, vary: vary * 1.6, cover: 0.4, a: 0.7, seed: seed + 5 }];
/** Anything small or round. */
export const dab = (size: number, seed = 1): Stroke[] => [{ size, angle: 0.8, vary: 1.5, cover: 0.45, a: 0.7, seed }, { size: size * 0.5, angle: 0.8, vary: 1.5, cover: 0.3, a: 0.7, seed: seed + 7 }];

const TILE = 512;
let grains: Pic[] | null = null;
/**
 * A tileable sheet of brush marks in light and dark, in three versions. Characters are drawn with it on top, and the
 * version changes a few times a second, like frames that were painted by hand.
 */
export const brushTile = (frame: number): Pic => {
  grains ??= [0, 1, 2].map((v) => {
    const p = sheet(TILE, TILE); const c = p.getContext('2d')!; const dye = (t: Pic, color: string) => { const d = sheet(...BRUSH); const x = d.getContext('2d')!; x.drawImage(t, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, ...BRUSH); return d; };
    const tip = bristles().map((t) => [dye(t, '#e8b98a'), dye(t, '#000')] as const);
    for (let i = 0; i < 420; i += 1) {
      const q = v * 501 + i * 1.7; const len = 50 + 120 * hash(q); const a = 0.9 + (hash(q + 0.3) - 0.5) * 1.5; const [co, si] = [Math.cos(a) * (len / BRUSH[0]), Math.sin(a) * (len / BRUSH[0])];
      const [x, y] = [TILE * hash(q + 0.7), TILE * hash(q + 0.9)]; const light = hash(q + 0.11) > 0.55 ? 0 : 1;
      c.globalAlpha = lerp(0.1, 0.26, hash(q + 0.2)) * (light ? 1 : 0.2);
      for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) { if (x + ox < -90 || x + ox > TILE + 90 || y + oy < -90 || y + oy > TILE + 90) continue; c.setTransform(co, si, -si, co, x + ox, y + oy); c.drawImage(tip[i % 6][light], -BRUSH[0] / 2, -BRUSH[1] / 2); }
    }
    return p;
  });
  return grains[((frame % 3) + 3) % 3];
};
