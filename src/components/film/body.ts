import { clamp, hash, lerp, noise, rgba, TAU } from '@/components/live/kit';
import { CLIPS } from './motion-data';
import { figure, mix, type Film, type Light } from './stage';

/**
 * People. A side-view skeleton moved by real motion (motion-data.ts) or by keyed poses, wearing drawn clothes that are
 * lit in two tones, with cloth that is simulated: the scarf and the coat tails react to every step and landing.
 * Everyone stands on 0,0 facing right and is `H` units tall.
 */
export interface Look {
  /** The colour of shadow in this scene. */
  body: string;
  light: Light;
  /** 0 = pure silhouette, 1 = full colour of the clothes. */
  tone?: number;
  /** The same for the scarf, which stays bright when everything else goes dark. */
  accent?: number;
}
type C = CanvasRenderingContext2D;
export type P = readonly [number, number];

/**
 * air, spine, chest, head, shoulder twist, hip twist, near arm (upper, lower), far arm (upper, lower),
 * near leg (thigh, shin, foot), far leg (thigh, shin, foot).
 */
export type Pose = readonly number[];
const FLAT = Math.PI / 2;
export const POSES = {
  stand: [0, 0, 0.05, 0.08, 0.02, 0.06, -0.1, 0.1, 0.14, 0.32, 0.07, -0.05, FLAT, -0.06, -0.12, FLAT],
  /** Gathering for a jump: the weight drops and the arms go back. */
  load: [0, 0.5, 0.72, 0.42, -0.1, 0.05, -1.05, -0.5, -0.8, -0.25, 1.1, -0.62, FLAT, 0.35, -0.95, 1.1],
  push: [0, 0.3, 0.42, 0.2, 0.18, -0.06, 0.9, 1.5, -0.6, 0.35, -0.62, -0.72, 0.62, 1.5, 0.2, 1.7],
  /** In the air, at full stretch. */
  leap: [0, 0.2, 0.34, 0.14, 0.2, -0.1, 2.15, 2.55, -1.2, -0.5, -0.85, -1.35, 0.1, 1.5, 0.95, 1.9],
  /** Coming down: the legs reach for the roof. */
  reach: [0, 0.2, 0.42, 0.42, 0.0, 0.0, 1.45, 1.75, -1.3, -0.9, 1.0, 0.45, 1.75, 0.78, 0.2, 1.6],
  land: [0, 0.82, 1.12, 0.66, -0.04, 0.02, 0.72, 1.1, 0.25, 0.75, 1.5, -0.72, FLAT, 1.05, -1.0, 1.2],
  /** Speed vault: one hand on the ledge, legs thrown through to the side. */
  vault: [0, 0.72, 0.95, 0.5, -0.12, 0.05, 0.22, 0.05, -1.35, -0.6, 1.12, 0.7, 1.6, 0.55, -0.7, 0.8],
  vaultOut: [0, 0.4, 0.62, 0.3, -0.18, 0.06, -0.75, -0.35, 0.8, 1.6, 1.35, 0.55, 1.75, -0.2, -0.9, 0.6],
  /** Knees first, leaning right back, under the pipe. */
  slide: [0, -1.16, -0.98, 0.16, 0.06, 0.05, -1.25, -0.95, 0.62, 1.3, 1.3, 1.52, 2.7, 1.62, -0.35, 1.2],
  crouch: [0, 0.42, 0.7, 0.4, 0.04, 0.03, 0.75, 1.15, 0.5, 1.15, 1.85, -0.62, FLAT, 1.65, -0.8, 1.35],
  /** On one knee, lifting something small. */
  kneel: [0, 0.28, 0.5, 0.62, 0.06, 0.02, 0.62, 1.4, 0.85, 1.55, 1.52, -0.1, FLAT, 0.05, -1.45, 0.0],
  /** At the bench, both hands on the work. */
  bench: [0, 0.34, 0.6, 0.82, 0.05, 0.03, 0.62, 1.72, 0.42, 1.6, 1.12, 0.06, FLAT, 1.02, -0.16, FLAT],
  benchUp: [0, 0.2, 0.36, 0.1, 0.05, 0.03, 0.5, 1.5, 0.35, 1.42, 1.12, 0.06, FLAT, 1.02, -0.16, FLAT],
  look: [0, -0.02, -0.02, -0.28, 0.03, 0.06, -0.12, 0.08, 0.1, 0.28, 0.08, -0.04, FLAT, -0.08, -0.14, FLAT],
} satisfies Record<string, Pose>;

export const blend = (a: Pose, b: Pose, t: number): Pose => {
  const k = clamp(t);
  if (k <= 0) return a; if (k >= 1) return b;
  return a.map((v, i) => { let d = b[i] - v; if (i) { while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; } return v + d * k; });
};
/** A clip at `u` turns through its loop (or once through, for the roll). */
export function clip(name: keyof typeof CLIPS, u: number): Pose {
  const rows = CLIPS[name].rows as readonly Pose[];
  const x = (((u % 1) + 1) % 1) * rows.length;
  const i = Math.floor(x);
  return blend(rows[i % rows.length], rows[(i + 1) % rows.length], x - i);
}
/** Poses on a timeline, eased from one to the next. `snap` < 1 leaves a pose late and arrives fast. */
export function keyed(keys: readonly (readonly [number, Pose, number?])[], t: number): Pose {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    if (t > keys[i][0]) continue;
    const u = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
    const s = keys[i][2] ?? 1;
    const k = Math.pow(u, s);
    return blend(keys[i - 1][1], keys[i][1], k * k * (3 - 2 * k));
  }
  return keys[keys.length - 1][1];
}

// ------------------------------------------------------------------------------------------- skeleton
/** Lengths in body heights: an adult, seven and a half heads tall. */
const BONE = { thigh: 0.245, shin: 0.242, sole: 0.042, spine: 0.135, chest: 0.165, neck: 0.075, upper: 0.16, lower: 0.145, toe: 0.092 };
const drop = (p: P, a: number, len: number): P => [p[0] + Math.sin(a) * len, p[1] + Math.cos(a) * len];
const rise = (p: P, a: number, len: number): P => [p[0] + Math.sin(a) * len, p[1] - Math.cos(a) * len];
export interface Limb { root: P; mid: P; end: P; turn: number }
export interface Bones { hip: P; waist: P; neck: P; head: P; tilt: number; lean: number; armN: Limb; armF: Limb; legN: Limb; legF: Limb }

/** Joint positions in body heights. The lowest part of the body rests on y = 0, lifted by the pose's own air. */
export function bones(p: Pose, float = false): Bones {
  const hip0: P = [0, 0];
  const waist = rise(hip0, p[1], BONE.spine);
  const neck = rise(waist, p[2], BONE.chest);
  const head = rise(neck, lerp(p[2], p[3], 0.7), BONE.neck + 0.03);
  const sh = p[4] * 0.235; const hp = p[5] * 0.235;
  const shoulder = rise(neck, p[2], -0.028);
  const arm = (s: number, a: number, b: number): Limb => { const root: P = [shoulder[0] + sh * s, shoulder[1]]; const mid = drop(root, a, BONE.upper); return { root, mid, end: drop(mid, b, BONE.lower), turn: b }; };
  const leg = (s: number, a: number, b: number, foot: number): Limb => { const root: P = [hip0[0] + hp * s, hip0[1]]; const mid = drop(root, a, BONE.thigh); return { root, mid, end: drop(mid, b, BONE.shin), turn: foot }; };
  const out: Bones = { hip: hip0, waist, neck, head, tilt: p[3], lean: p[2], armN: arm(1, p[6], p[7]), armF: arm(-1, p[8], p[9]), legN: leg(1, p[10], p[11], p[12]), legF: leg(-1, p[13], p[14], p[15]) };
  if (float) return out;
  let low = Math.max(out.hip[1] + 0.075, out.neck[1] + 0.07, out.head[1] + 0.08, out.waist[1] + 0.08);
  for (const l of [out.legN, out.legF]) {
    // Heel and ball of the foot, under the ankle.
    const s = sole(l); low = Math.max(low, l.mid[1] + 0.045, s.heel[1], s.toe[1]);
  }
  return shift(out, 0, -low - p[0] * 0.47);
}
const sole = (l: Limb) => {
  const a = l.turn - FLAT; // 0 = flat
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (x: number, y: number): P => [l.end[0] + x * c + y * s, l.end[1] - x * s + y * c];
  return { heel: at(-0.03, BONE.sole), toe: at(BONE.toe, BONE.sole), at };
};
export function shift(b: Bones, x: number, y: number): Bones {
  const m = (p: P): P => [p[0] + x, p[1] + y];
  const l = (k: Limb): Limb => ({ root: m(k.root), mid: m(k.mid), end: m(k.end), turn: k.turn });
  return { ...b, hip: m(b.hip), waist: m(b.waist), neck: m(b.neck), head: m(b.head), armN: l(b.armN), armF: l(b.armF), legN: l(b.legN), legF: l(b.legF) };
}

// ---------------------------------------------------------------------------------------------- cloth
/** A strip of cloth hanging from a moving point, in body heights. Verlet, with its own memory between frames. */
export class Strip {
  private x: number[]; private y: number[]; private ox: number[]; private oy: number[]; private last = Number.NaN;
  constructor(readonly n: number, readonly len: number, private seed: number, private weight = 1, private stiff = 0) { this.x = new Array(n).fill(0); this.y = [...this.x]; this.ox = [...this.x]; this.oy = [...this.x]; }
  /** `wind` is the air moving past the figure in body heights per second. */
  update(f: Film, ax: number, ay: number, wind: P, away = 0) {
    const { x, y, ox, oy, n } = this;
    const gap = f.n - this.last;
    const seg = this.len / (n - 1);
    const step = (h: number, t: number) => {
      const flutter = Math.hypot(wind[0], wind[1]);
      for (let i = 1; i < n; i += 1) {
        const k = i / (n - 1);
        const gust = (noise(t * 3.1 + this.seed + k * 2.2) - 0.5) * (0.5 + flutter * 1.1) + Math.sin(t * (7 + flutter * 3) - k * 5.2 + this.seed) * flutter * 0.42;
        const fx = wind[0] * 5.2 + gust * wind[1] * -2 + (noise(t * 2.3 + this.seed * 3 + k) - 0.5) * 0.7;
        const fy = 9.2 * this.weight + wind[1] * 5.2 + gust * (4.6 + flutter);
        const [vx, vy] = [(x[i] - ox[i]) * 0.955, (y[i] - oy[i]) * 0.955];
        ox[i] = x[i]; oy[i] = y[i];
        x[i] += vx + fx * h * h; y[i] += vy + fy * h * h;
      }
      for (let pass = 0; pass < 5; pass += 1) {
        x[0] = ax; y[0] = ay;
        if (this.stiff) { x[1] = lerp(x[1], ax + Math.sin(away) * seg, this.stiff); y[1] = lerp(y[1], ay + Math.cos(away) * seg, this.stiff); }
        for (let i = 1; i < n; i += 1) {
          const [dx, dy] = [x[i] - x[i - 1], y[i] - y[i - 1]];
          const d = Math.hypot(dx, dy) || 1e-6; const e = (d - seg) / d;
          const share = i === 1 ? 1 : 0.5;
          x[i] -= dx * e * share; y[i] -= dy * e * share;
          if (i > 1) { x[i - 1] += dx * e * 0.5; y[i - 1] += dy * e * 0.5; }
        }
      }
    };
    if (!(gap >= 0 && gap < 0.3)) {
      // A new shot: hang it out along the wind and let it settle.
      const a = Math.atan2(wind[0] * 5.2, 9.2 * this.weight + wind[1] * 5.2);
      for (let i = 0; i < n; i += 1) { x[i] = ox[i] = ax + Math.sin(a) * seg * i; y[i] = oy[i] = ay + Math.cos(a) * seg * i; }
      for (let i = 0; i < 50; i += 1) step(1 / 60, f.n - (50 - i) / 60);
    } else if (gap > 0) { const m = Math.max(1, Math.round(gap * 60)); for (let i = 1; i <= m; i += 1) step(gap / m, this.last + (gap * i) / m); }
    this.last = f.n;
  }
  /** Keep the strip on one side of a leg. */
  clear(a: P, b: P, r: number, side: number) {
    for (let i = 1; i < this.n; i += 1) {
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; const l2 = dx * dx + dy * dy || 1e-6;
      const t = clamp(((this.x[i] - a[0]) * dx + (this.y[i] - a[1]) * dy) / l2);
      const [px, py] = [a[0] + dx * t, a[1] + dy * t]; const l = Math.sqrt(l2);
      const [nx, ny] = [(dy / l) * side, (-dx / l) * side];
      const d = (this.x[i] - px) * nx + (this.y[i] - py) * ny;
      if (d < r && d > -0.16) { this.x[i] += nx * (r - d) * 0.7; this.y[i] += ny * (r - d) * 0.7; }
    }
  }
  point(i: number): P { return [this.x[i], this.y[i]]; }
}

/** Draw a strip as a ribbon that turns light and dark as it folds. */
function ribbon(c: C, s: Strip, H: number, w0: number, w1: number, dark: string, base: string, lit: string, light: P) {
  const edge: [P, P][] = [];
  for (let i = 0; i < s.n; i += 1) {
    const [a, b] = [s.point(Math.max(0, i - 1)), s.point(Math.min(s.n - 1, i + 1))];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const k = i / (s.n - 1);
    const w = lerp(w0, w1, k) * 0.5; const [x, y] = s.point(i);
    const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    edge.push([[(x + nx * w) * H, (y + ny * w) * H], [(x - nx * w) * H, (y - ny * w) * H]]);
  }
  c.fillStyle = base; c.beginPath(); edge.forEach(([a], i) => (i ? c.lineTo(a[0], a[1]) : c.moveTo(a[0], a[1])));
  // Torn end.
  const [ea, eb] = edge[edge.length - 1]; const tip = s.point(s.n - 1); const pre = s.point(s.n - 2);
  const [tx, ty] = [(tip[0] - pre[0]) * H, (tip[1] - pre[1]) * H];
  for (let k = 1; k < 5; k += 1) { const u = k / 5; const cut = k % 2 ? 0.55 : -0.1; c.lineTo(lerp(ea[0], eb[0], u) + tx * cut, lerp(ea[1], eb[1], u) + ty * cut); }
  for (let i = edge.length - 1; i >= 0; i -= 1) c.lineTo(edge[i][1][0], edge[i][1][1]);
  c.closePath(); c.fill();
  for (let i = 1; i < s.n; i += 1) {
    const [a, b] = [s.point(i - 1), s.point(i)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const turn = (-(b[1] - a[1]) * light[0] + (b[0] - a[0]) * light[1]) / l;
    const v = Math.sin(i * 0.95 + turn * 1.6 + s.len * 9);
    c.fillStyle = turn * 0.75 + v * 0.35 > 0.1 ? lit : turn * 0.75 + v * 0.35 < -0.35 ? dark : base;
    const [p, q] = [edge[i - 1], edge[i]]; const half = 0.5 + 0.22 * v;
    c.beginPath(); c.moveTo(p[0][0], p[0][1]); c.lineTo(q[0][0], q[0][1]); c.lineTo(lerp(q[0][0], q[1][0], half), lerp(q[0][1], q[1][1], half)); c.lineTo(lerp(p[0][0], p[1][0], half * 0.9), lerp(p[0][1], p[1][1], half * 0.9)); c.closePath(); c.fill();
  }
}

// --------------------------------------------------------------------------------------------- clothes
/** Outline around a bent line whose thickness changes from point to point. */
export function sleeve(pts: readonly (readonly [number, number, number])[]): Path2D {
  const path = new Path2D(); const left: P[] = []; const right: P[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(n - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    const [x, y, r] = pts[i]; left.push([x + nx * r, y + ny * r]); right.push([x - nx * r, y - ny * r]);
  }
  const run = (q: readonly P[], first: boolean) => {
    if (first) path.moveTo(q[0][0], q[0][1]); else path.lineTo(q[0][0], q[0][1]);
    for (let i = 1; i < q.length - 1; i += 1) path.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2);
    path.lineTo(q[q.length - 1][0], q[q.length - 1][1]);
  };
  run(left, true); run([...right].reverse(), false); path.closePath();
  for (const i of [0, n - 1]) { const [x, y, r] = pts[i]; path.moveTo(x + r, y); path.arc(x, y, r, 0, TAU, true); }
  return path;
}
/** Two tones: the shape in shadow, and the same shape moved towards the light on top. */
export function cel(c: C, path: Path2D, dark: string, lit: string, lx: number, ly: number) {
  c.fillStyle = dark; c.fill(path);
  c.save(); c.clip(path); c.translate(lx, ly); c.fillStyle = lit; c.fill(path); c.restore();
}

export interface Clothes { coat: string; trousers: string; boots: string; gloves: string; skin: string; hair: string; pack?: string; scarf?: string; hood?: boolean; long?: boolean; shirt?: string }
export const SURVIVOR: Clothes = { coat: '#6d5f4b', trousers: '#3f4a52', boots: '#4a3426', gloves: '#c48a34', skin: '#a8714a', hair: '#1a1412', pack: '#5a5c40', scarf: '#d2432a', hood: true, long: true };
export const CROWD: readonly Clothes[] = [
  { coat: '#7c4a3a', trousers: '#39434d', boots: '#2b2220', gloves: '#a8714a', skin: '#a8714a', hair: '#1b1310' },
  { coat: '#4d6470', trousers: '#4a4038', boots: '#2b2220', gloves: '#8d5b3a', skin: '#8d5b3a', hair: '#120d0c' },
  { coat: '#8a7a55', trousers: '#2f3a44', boots: '#3a2a22', gloves: '#c08a63', skin: '#c08a63', hair: '#3a2417' },
];

/** What one person's cloth remembers between frames. */
export class Wardrobe {
  scarf: Strip[]; tail: Strip[];
  constructor(seed = 1) {
    this.scarf = [new Strip(11, 0.5, seed, 0.72), new Strip(9, 0.36, seed + 4.7, 0.8)];
    this.tail = [new Strip(7, 0.37, seed + 2.1, 1.15, 0.3), new Strip(7, 0.36, seed + 3.3, 1.25, 0.3), new Strip(7, 0.32, seed + 5.9, 1.4, 0.3)];
  }
}

export interface PersonOptions {
  /** Air past the figure, body heights per second (running into it: negative x). */
  wind?: P;
  /** Draw where the pose puts it instead of standing it on the ground. */
  float?: boolean;
  /** Something in the hands: drawn between the far arm and the near arm. */
  carry?: (c: C, b: Bones) => void;
  /** Weight of the edge light. */
  edge?: number;
  /** Shade over the far limbs, 0..1. */
  goggles?: boolean;
}

/** Draw a person. Returns the skeleton in body heights, so the scene can put things in their hands. */
export function person(f: Film, H: number, pose: Pose, look: Look, wear: Clothes, cloth: Wardrobe | null, o: PersonOptions = {}): Bones {
  const b = bones(pose, o.float);
  const tone = look.tone ?? 0.4;
  const ln = Math.hypot(look.light.x, look.light.y) || 1;
  const L: P = [look.light.x / ln, look.light.y / ln];
  const power = look.light.a ?? 1;
  const dye = (color: string, deep = 0) => mix(look.body, color, tone * (1 - deep));
  const glowOf = (color: string, k = 0.3) => blendRgb(dye(color), look.light.color, k * power * (0.35 + tone * 0.65));
  const red = look.accent ?? Math.min(1, tone + 0.3);
  const dyeRed = (color: string, deep = 0) => mix(look.body, color, red * (1 - deep));
  const litRed = (color: string, k: number) => blendRgb(dyeRed(color), look.light.color, k * power * (0.35 + red * 0.65));
  const edge = H * 0.0085 * (o.edge ?? 1);
  const box = [-H * 0.85, -H * 1.25 + b.head[1] * H * 0.1, H * 0.85, H * 0.2] as const;
  const wind = o.wind ?? [0, 0];
  const S = (p: P, r: number): readonly [number, number, number] => [p[0] * H, p[1] * H, r * H];
  const between = (p: P, q: P, k: number): P => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
  const off = (k: number): [number, number] => [L[0] * H * k, L[1] * H * k];

  const arm = (c: C, a: Limb, far: boolean) => {
    const deep = far ? 0.45 : 0;
    const path = sleeve([S(a.root, 0.044), S(between(a.root, a.mid, 0.55), 0.04), S(a.mid, 0.035), S(between(a.mid, a.end, 0.5), 0.033), S(between(a.mid, a.end, 0.9), 0.03)]);
    cel(c, path, dye(wear.coat, 0.3 + deep), glowOf(wear.coat, far ? 0.06 : 0.22), ...off(0.026));
    // Creases at the elbow.
    c.strokeStyle = rgba('#000000', 0.32); c.lineWidth = H * 0.006; c.lineCap = 'round';
    const bend = Math.abs(a.turn - Math.atan2(a.mid[0] - a.root[0], a.mid[1] - a.root[1]));
    for (let i = 0; i < 3 && bend > 0.2; i += 1) { const p = between(a.root, a.mid, 0.82 + i * 0.09); c.beginPath(); c.moveTo((p[0] - 0.024) * H, (p[1] + 0.004 * i) * H); c.quadraticCurveTo(p[0] * H, (p[1] + 0.012) * H, (p[0] + 0.02) * H, (p[1] - 0.004) * H); c.stroke(); }
    // Glove: cuff, palm, thumb.
    const g: P = drop(a.end, a.turn, 0.022);
    const hand = sleeve([S(between(a.mid, a.end, 0.88), 0.031), S(a.end, 0.027), S(g, 0.028), S(drop(g, a.turn + 0.5, 0.03), 0.017)]);
    cel(c, hand, dye(wear.gloves, 0.25 + deep), glowOf(wear.gloves, far ? 0.08 : 0.25), ...off(0.018));
  };
  const leg = (c: C, l: Limb, far: boolean) => {
    const deep = far ? 0.45 : 0;
    const path = sleeve([S(l.root, 0.064), S(between(l.root, l.mid, 0.4), 0.06), S(between(l.root, l.mid, 0.85), 0.047), S(l.mid, 0.044), S(between(l.mid, l.end, 0.35), 0.044), S(between(l.mid, l.end, 0.62), 0.036)]);
    cel(c, path, dye(wear.trousers, 0.3 + deep), glowOf(wear.trousers, far ? 0.06 : 0.2), ...off(0.034));
    c.strokeStyle = rgba('#000000', 0.34); c.lineWidth = H * 0.007; c.lineCap = 'round';
    for (let i = 0; i < 3; i += 1) { const p = between(l.root, l.mid, 0.9 + i * 0.07); c.beginPath(); c.moveTo((p[0] - 0.034) * H, (p[1] - 0.01 + 0.004 * i) * H); c.quadraticCurveTo(p[0] * H, (p[1] + 0.008) * H, (p[0] + 0.022) * H, (p[1] - 0.004) * H); c.stroke(); }
    // Boot: shaft, foot with a heel, sole.
    const s = sole(l); const a = s.at;
    const shaft = sleeve([S(between(l.mid, l.end, 0.52), 0.043), S(between(l.mid, l.end, 0.8), 0.036), S(l.end, 0.034)]);
    const boot = new Path2D(); const pt = (x: number, y: number) => { const p = a(x, y); return [p[0] * H, p[1] * H] as const; };
    boot.moveTo(...pt(-0.036, -0.03)); boot.lineTo(...pt(0.03, -0.032)); boot.quadraticCurveTo(...pt(0.044, -0.004), ...pt(0.078, 0.004)); boot.quadraticCurveTo(...pt(0.108, 0.012), ...pt(0.106, 0.034)); boot.lineTo(...pt(-0.04, 0.034)); boot.quadraticCurveTo(...pt(-0.046, 0.004), ...pt(-0.036, -0.03)); boot.closePath();
    cel(c, boot, dye(wear.boots, 0.3 + deep), glowOf(wear.boots, far ? 0.06 : 0.22), ...off(0.02));
    cel(c, shaft, dye(wear.boots, 0.3 + deep), glowOf(wear.boots, far ? 0.06 : 0.22), ...off(0.02));
    c.fillStyle = dye('#17110d', 0.4); c.beginPath(); c.moveTo(...pt(-0.042, 0.031)); c.lineTo(...pt(0.11, 0.031)); c.lineTo(...pt(0.106, 0.043)); c.lineTo(...pt(0.02, 0.043)); c.lineTo(...pt(0.012, 0.038)); c.lineTo(...pt(-0.004, 0.044)); c.lineTo(...pt(-0.04, 0.044)); c.closePath(); c.fill();
    c.strokeStyle = rgba('#000000', 0.4); c.lineWidth = H * 0.006; for (const k of [0.6, 0.72, 0.84]) { const p = between(l.mid, l.end, k); const u = l.end[1] - l.mid[1]; const v = l.end[0] - l.mid[0]; const m = Math.hypot(u, v) || 1; c.beginPath(); c.moveTo((p[0] - (u / m) * 0.032) * H, (p[1] + (v / m) * 0.032) * H); c.lineTo((p[0] + (u / m) * 0.036) * H, (p[1] - (v / m) * 0.036) * H); c.stroke(); }
  };

  // Along the back and the front of the body.
  const axis = (p: P, q: P) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l] as const; };
  const n0 = axis(b.hip, b.waist); const n1 = axis(b.waist, b.neck);
  const front = (p: P, n: readonly [number, number], k: number): readonly [number, number] => [(p[0] + n[0] * k) * H, (p[1] + n[1] * k) * H];
  const mid = [(n0[0] + n1[0]) / 2, (n0[1] + n1[1]) / 2] as const;
  const seat = drop(b.hip, -Math.atan2(b.waist[0] - b.hip[0], b.hip[1] - b.waist[1]) + 0, 0.03);

  if (cloth && wear.long) {
    const belt = between(b.hip, b.waist, 0.25);
    const angle = -pose[1] * 0.7;
    const roots: P[] = [[belt[0] - n0[0] * 0.066, belt[1] - n0[1] * 0.066], [belt[0] - n0[0] * 0.03, belt[1] - n0[1] * 0.03 + 0.01], [belt[0] + n0[0] * 0.02, belt[1] + n0[1] * 0.02 + 0.015]];
    cloth.tail.forEach((s, i) => { s.update(f, roots[i][0], roots[i][1], [wind[0] * 0.8, wind[1] * 0.8], angle - 0.25 + i * 0.12); for (const l of [b.legN, b.legF]) { s.clear(l.root, l.mid, 0.05 - i * 0.014, -1); s.clear(l.mid, l.end, 0.04 - i * 0.012, -1); } });
  }
  const pack = between(b.waist, b.neck, 0.45);
  if (cloth && wear.scarf) { const k = between(b.neck, b.head, 0.12); cloth.scarf.forEach((s, i) => s.update(f, k[0] - n1[0] * 0.05, k[1] - n1[1] * 0.05 + i * 0.012, [wind[0], wind[1] - 0.02], -0.4)); }

  // Far side.
  figure(f, box, edge, { ...look.light, a: power * 0.5 }, (c) => { arm(c, b.armF, true); leg(c, b.legF, true); });
  if (cloth && wear.scarf) { const s = wear.scarf; figure(f, box, edge * 0.7, { ...look.light, a: power * 0.6 }, (c) => ribbon(c, cloth.scarf[1], H, 0.05, 0.034, dyeRed(s, 0.55), dyeRed(s, 0.35), litRed(s, 0.12), L)); }
  if (o.carry) figure(f, box, edge, { ...look.light, a: power * 0.8 }, (c) => o.carry!(c, b));

  figure(f, box, edge, look.light, (c) => {
    leg(c, b.legN, false);
    if (wear.pack) {
      // Pack: bedroll on top, side pocket, a mug on a strap, a little mast.
      const a = Math.atan2(b.neck[0] - b.waist[0], b.waist[1] - b.neck[1]);
      c.save(); c.translate((pack[0] - n1[0] * 0.13) * H, (pack[1] - n1[1] * 0.13) * H); c.rotate(a);
      const bag = new Path2D(); bag.roundRect(-0.075 * H, -0.12 * H, 0.15 * H, 0.25 * H, 0.035 * H); cel(c, bag, dye(wear.pack, 0.35), glowOf(wear.pack, 0.22), L[0] * H * 0.03, L[1] * H * 0.03);
      const roll = new Path2D(); roll.roundRect(-0.095 * H, -0.185 * H, 0.18 * H, 0.075 * H, 0.037 * H); cel(c, roll, dye('#8a6a45', 0.3), glowOf('#8a6a45', 0.26), L[0] * H * 0.018, L[1] * H * 0.018);
      const pocket = new Path2D(); pocket.roundRect(-0.092 * H, -0.02 * H, 0.06 * H, 0.11 * H, 0.018 * H); cel(c, pocket, dye(wear.pack, 0.45), glowOf(wear.pack, 0.14), L[0] * H * 0.015, L[1] * H * 0.015);
      c.strokeStyle = rgba('#000000', 0.4); c.lineWidth = H * 0.007; c.beginPath(); c.moveTo(-0.055 * H, -0.185 * H); c.lineTo(-0.055 * H, -0.112 * H); c.moveTo(0.03 * H, -0.185 * H); c.lineTo(0.03 * H, -0.112 * H); c.moveTo(-0.07 * H, -0.045 * H); c.lineTo(0.07 * H, -0.045 * H); c.stroke();
      const sway = Math.sin(f.n * 7) * 0.006 + wind[0] * 0.006;
      c.strokeStyle = dye('#2a2520', 0.4); c.lineWidth = H * 0.007; c.beginPath(); c.moveTo(-0.02 * H, -0.18 * H); c.quadraticCurveTo(-0.03 * H, -0.27 * H, (-0.035 + sway) * H, -0.34 * H); c.stroke(); c.fillStyle = c.strokeStyle; c.beginPath(); c.arc((-0.035 + sway) * H, -0.34 * H, H * 0.01, 0, TAU); c.fill();
      c.restore();
    }
    // Coat tails: panels between the strips.
    if (cloth && wear.long) {
      const [s0, s1, s2] = cloth.tail; const n = s0.n;
      const panel = (p: Strip, q: Strip) => { const path = new Path2D(); for (let i = 0; i < n; i += 1) { const [x, y] = p.point(i); if (i) path.lineTo(x * H, y * H); else path.moveTo(x * H, y * H); } const [ex, ey] = p.point(n - 1); const [fx, fy] = q.point(n - 1); path.lineTo(lerp(ex, fx, 0.4) * H, (lerp(ey, fy, 0.4) + 0.012) * H); for (let i = n - 1; i >= 0; i -= 1) { const [x, y] = q.point(i); path.lineTo(x * H, y * H); } path.closePath(); return path; };
      cel(c, panel(s0, s1), dye(wear.coat, 0.35), glowOf(wear.coat, 0.2), ...off(0.03));
      cel(c, panel(s1, s2), dye(wear.coat, 0.5), glowOf(wear.coat, 0.1), ...off(0.022));
      // The front flap rides on the near thigh.
      const t = Math.atan2(b.legN.mid[0] - b.legN.root[0], b.legN.mid[1] - b.legN.root[1]);
      const ride = clamp(t, -0.5, 1.5) * 0.86 + 0.06;
      const [ra, rb] = [between(b.hip, b.waist, 0.3), between(b.hip, b.waist, 0.2)];
      const flap = new Path2D(); const f0 = front(ra, n0, 0.07); const f1 = front(rb, n0, -0.03);
      const e0 = drop([ra[0] + n0[0] * 0.07, ra[1] + n0[1] * 0.07], ride, 0.235); const e1 = drop([rb[0] - n0[0] * 0.03, rb[1] - n0[1] * 0.03], ride - 0.16, 0.265);
      flap.moveTo(...f0); flap.quadraticCurveTo(lerp(f0[0], e0[0] * H, 0.5) + H * 0.02, lerp(f0[1], e0[1] * H, 0.5), e0[0] * H, e0[1] * H); flap.lineTo(e1[0] * H, e1[1] * H); flap.lineTo(...f1); flap.closePath();
      cel(c, flap, dye(wear.coat, 0.3), glowOf(wear.coat, 0.24), ...off(0.03));
      c.strokeStyle = rgba('#000000', 0.3); c.lineWidth = H * 0.006; for (const k of [0.35, 0.68]) { c.beginPath(); c.moveTo(lerp(f0[0], f1[0], k), lerp(f0[1], f1[1], k) + H * 0.03); c.lineTo(lerp(e0[0], e1[0], k) * H, (lerp(e0[1], e1[1], k) - 0.02) * H); c.stroke(); }
    }
    // Body: seat, waist, chest, shoulders.
    const w = wear.long ? 1 : 0.92;
    const torso = new Path2D();
    torso.moveTo(...front(seat, n0, 0.062 * w)); torso.quadraticCurveTo(...front(b.hip, n0, 0.074 * w), ...front(between(b.hip, b.waist, 0.6), n0, 0.064 * w)); torso.quadraticCurveTo(...front(b.waist, mid, 0.07 * w), ...front(between(b.waist, b.neck, 0.45), n1, 0.088 * w)); torso.quadraticCurveTo(...front(between(b.waist, b.neck, 0.86), n1, 0.092 * w), ...front(b.neck, n1, 0.05));
    torso.lineTo(...front(b.neck, n1, -0.045)); torso.quadraticCurveTo(...front(between(b.waist, b.neck, 0.86), n1, -0.088 * w), ...front(between(b.waist, b.neck, 0.45), n1, -0.082 * w)); torso.quadraticCurveTo(...front(b.waist, mid, -0.072 * w), ...front(between(b.hip, b.waist, 0.4), n0, -0.066 * w)); torso.quadraticCurveTo(...front(b.hip, n0, -0.08 * w), ...front(seat, n0, -0.066 * w)); torso.closePath();
    cel(c, torso, dye(wear.coat, 0.3), glowOf(wear.coat, 0.24), ...off(0.04));
    // Belt, straps, seams.
    const [ba, bb] = [between(b.hip, b.waist, 0.34), between(b.hip, b.waist, 0.34)];
    c.strokeStyle = dye('#2a1f17', 0.4); c.lineWidth = H * 0.02; c.lineCap = 'butt'; c.beginPath(); c.moveTo(...front(ba, n0, 0.066 * w)); c.lineTo(...front(bb, n0, -0.066 * w)); c.stroke();
    c.fillStyle = glowOf('#c49a55', 0.3); const [bx, by] = front(ba, n0, 0.04); c.fillRect(bx - H * 0.011, by - H * 0.011, H * 0.022, H * 0.022);
    if (wear.pack) { c.strokeStyle = dye('#2a1f17', 0.3); c.lineWidth = H * 0.017; c.beginPath(); c.moveTo(...front(between(b.waist, b.neck, 0.98), n1, -0.04)); c.quadraticCurveTo(...front(between(b.waist, b.neck, 0.8), n1, 0.085), ...front(between(b.waist, b.neck, 0.1), n1, -0.03)); c.stroke(); }
    c.strokeStyle = rgba('#000000', 0.3); c.lineWidth = H * 0.006; for (let i = 0; i < 3; i += 1) { const k = 0.12 + i * 0.13; c.beginPath(); c.moveTo(...front(between(b.waist, b.neck, k), n1, 0.06 - i * 0.012)); c.quadraticCurveTo(...front(between(b.waist, b.neck, k - 0.06), n1, 0.02), ...front(between(b.waist, b.neck, k - 0.02), n1, -0.02 - i * 0.01)); c.stroke(); }
    head(c, b, H, wear, dye, glowOf, off, L, f.n, wind);
  });
  if (cloth && wear.scarf) {
    const s = wear.scarf;
    figure(f, box, edge * 0.75, { ...look.light, color: blendHex(look.light.color, '#ff9b7a', 0.45) }, (c) => {
      ribbon(c, cloth.scarf[0], H, 0.056, 0.036, dyeRed(s, 0.45), dyeRed(s, 0.15), litRed(s, 0.2), L);
      // Wrapped twice round the neck.
      const k = between(b.neck, b.head, 0.2);
      for (const [dy, r] of [[0.012, 0.03], [-0.018, 0.026]] as const) { const p = front(k, n1, 0.056); const q = front(k, n1, -0.054); const path = sleeve([[p[0], p[1] + dy * H, r * H * 0.8], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + (dy + 0.018) * H, r * H], [q[0], q[1] + dy * H, r * H * 0.85]]); cel(c, path, dyeRed(s, 0.4), litRed(s, 0.16), ...off(0.016)); }
    });
  }
  figure(f, box, edge, { ...look.light, a: power * 0.85 }, (c) => arm(c, b.armN, false));
  return b;
}

function head(c: C, b: Bones, H: number, wear: Clothes, dye: (s: string, d?: number) => string, lit: (s: string, k?: number) => string, off: (k: number) => [number, number], L: P, n: number, wind: P) {
  const turn = b.tilt;
  c.save(); c.translate(b.head[0] * H, b.head[1] * H); c.rotate(turn); c.scale(H, H);
  const [ox, oy] = (() => { const [x, y] = off(1); const cs = Math.cos(-turn); const sn = Math.sin(-turn); return [(x * cs - y * sn) / H, (x * sn + y * cs) / H]; })();
  const shape = (path: Path2D, color: string, deep: number, k: number, d: number) => cel(c, path, dye(color, deep), lit(color, k), ox * d, oy * d);
  // Neck, then a face in profile: brow, nose, lips, chin.
  const neck = new Path2D(); neck.moveTo(-0.034, 0.02); neck.lineTo(0.026, 0.03); neck.lineTo(0.034, 0.12); neck.lineTo(-0.05, 0.12); neck.closePath(); shape(neck, wear.skin, 0.5, 0.1, 0.02);
  const face = new Path2D(); face.moveTo(0.0, -0.062); face.quadraticCurveTo(0.05, -0.066, 0.058, -0.03); face.lineTo(0.056, -0.012); face.lineTo(0.076, 0.012); face.lineTo(0.062, 0.02); face.lineTo(0.064, 0.03); face.lineTo(0.059, 0.036); face.lineTo(0.061, 0.045); face.quadraticCurveTo(0.054, 0.066, 0.032, 0.064); face.quadraticCurveTo(-0.01, 0.052, -0.02, 0.02); face.lineTo(-0.03, -0.03); face.closePath();
  shape(face, wear.skin, 0.25, 0.3, 0.03);
  c.fillStyle = dye('#120c0a', 0.2); c.beginPath(); c.ellipse(0.045, -0.006, 0.008, 0.005, 0.2, 0, TAU); c.fill();
  if (wear.hood) {
    // Hood: deep, with the face set back inside it, and goggles pushed up on the front.
    const flutter = wind[0] * 0.006 * Math.sin(n * 13);
    const inside = new Path2D(); inside.moveTo(0.078, -0.07); inside.quadraticCurveTo(0.044, -0.01, 0.05, 0.075); inside.lineTo(-0.03, 0.08); inside.lineTo(-0.03, -0.06); inside.closePath(); c.fillStyle = rgba('#000000', 0.45); c.fill(inside);
    // The cloth hangs over the brow, runs back to a soft point and bunches on the shoulders.
    const hood = new Path2D(); hood.moveTo(0.074, -0.074); hood.quadraticCurveTo(0.052, -0.122, -0.006, -0.126); hood.bezierCurveTo(-0.07, -0.126, -0.12, -0.094, -0.146 + flutter, -0.05); hood.quadraticCurveTo(-0.118, -0.03, -0.108 + flutter, 0.02); hood.quadraticCurveTo(-0.108, 0.082, -0.128, 0.128); hood.lineTo(0.05, 0.128); hood.quadraticCurveTo(0.056, 0.1, 0.034, 0.078); hood.quadraticCurveTo(0.004, 0.046, 0.012, 0.0); hood.quadraticCurveTo(0.022, -0.046, 0.074, -0.074); hood.closePath();
    shape(hood, wear.coat, 0.34, 0.26, 0.05);
    c.strokeStyle = rgba('#000000', 0.32); c.lineWidth = 0.007; c.lineCap = 'round'; c.beginPath(); c.moveTo(0.03, -0.1); c.quadraticCurveTo(-0.03, -0.07, -0.034, 0.02); c.moveTo(-0.12, -0.052); c.quadraticCurveTo(-0.076, -0.04, -0.062, 0.0); c.moveTo(0.02, 0.07); c.quadraticCurveTo(-0.03, 0.06, -0.088, 0.09); c.moveTo(0.03, 0.098); c.quadraticCurveTo(-0.02, 0.09, -0.07, 0.112); c.stroke();
    c.strokeStyle = lit(wear.coat, 0.5); c.lineWidth = 0.006; c.beginPath(); c.moveTo(0.074, -0.074); c.quadraticCurveTo(0.022, -0.046, 0.012, 0.0); c.quadraticCurveTo(0.004, 0.046, 0.034, 0.078); c.stroke();
    const strap = new Path2D(); strap.moveTo(0.05, -0.1); strap.quadraticCurveTo(-0.03, -0.1, -0.122, -0.034); strap.lineTo(-0.116, -0.018); strap.quadraticCurveTo(-0.03, -0.08, 0.05, -0.08); strap.closePath(); c.fillStyle = dye('#231a14', 0.3); c.fill(strap);
    const gog = new Path2D(); gog.roundRect(0.03, -0.112, 0.046, 0.038, 0.012); shape(gog, '#2f2a26', 0.3, 0.2, 0.012);
    c.fillStyle = lit('#ffb765', 0.6); c.beginPath(); c.ellipse(0.06, -0.093, 0.0125, 0.0135, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(0.057, -0.098, 0.004, 0, TAU); c.fill();
  } else {
    const hair = new Path2D(); hair.moveTo(0.056, -0.034); hair.quadraticCurveTo(0.034, -0.044, 0.018, -0.03); hair.quadraticCurveTo(0.004, -0.004, -0.004, 0.012); hair.quadraticCurveTo(-0.02, 0.03, -0.036, 0.044); hair.bezierCurveTo(-0.082, 0.02, -0.092, -0.06, -0.04, -0.09); hair.bezierCurveTo(0.0, -0.112, 0.066, -0.1, 0.066, -0.062); hair.closePath();
    shape(hair, wear.hair, 0.2, 0.18, 0.02);
    c.fillStyle = dye(wear.hair, 0.2); for (let i = 0; i < 6; i += 1) { const a = -2.7 + i * 0.36; const k = 0.022 + 0.014 * hash(i + wear.hair.charCodeAt(3)); const blow = wind[0] * 0.012; c.beginPath(); c.moveTo(-0.014 + Math.cos(a) * 0.066, -0.03 + Math.sin(a) * 0.066); c.lineTo(-0.014 + Math.cos(a + 0.14) * (0.07 + k) + blow, -0.03 + Math.sin(a + 0.14) * (0.07 + k)); c.lineTo(-0.014 + Math.cos(a + 0.4) * 0.066, -0.03 + Math.sin(a + 0.4) * 0.066); c.fill(); }
    c.fillStyle = dye(wear.skin, 0.4); c.beginPath(); c.ellipse(-0.012, 0.0, 0.011, 0.017, 0.1, 0, TAU); c.fill();
  }
  c.restore();
}

/** What the other drawings need from this file. */
export const shade = { parse: (s: string) => parse(s), rgb: (a: string, b: string, t: number) => blendRgb(a, b, t) };
const parse = (s: string): [number, number, number] => { if (s[0] === '#') { const v = parseInt(s.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; } const m = s.match(/\d+(\.\d+)?/g)!; return [+m[0], +m[1], +m[2]]; };
function blendRgb(a: string, b: string, t: number) { const [x, y] = [parse(a), parse(b)]; const k = clamp(t); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], k))).join(',')})`; }
function blendHex(a: string, b: string, t: number) { const [x, y] = [parse(a), parse(b)]; return `#${x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join('')}`; }
