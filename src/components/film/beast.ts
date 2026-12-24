import { clamp, hash, lerp, noise, rgba, smooth, TAU } from '@/components/live/kit';
import { k7Cel, personCel } from './actors';
import { cel, person, POSES, sleeve, SURVIVOR, Wardrobe } from './body';
import { dab } from './brush';
import { k7, lens } from './cast';
import { camera, disc, DISPLAY, io, kick, out, PRINT, span, wash } from './shots';
import { cels, drift, emit, figure, glow, keep, mix, paint, puff, put, solid, vapour, vignette, type Film, type Pic } from './stage';

/**
 * The biggest of them, climbing out of its own fire. K-7's family: the same boxy head, the same single eye, a hundred
 * times the size. It is made of a few painted parts that hang from each other.
 */
type C = CanvasRenderingContext2D;
type P = readonly [number, number];
export const METAL = '#1a0b08';
const FIRE = { color: '#ffa03c', x: 0.12, y: 1, a: 1 };
const over = { strokes: dab(46, 3), marks: { dark: '#0a0403', light: '#ff7a2c', a: 0.2, size: 90 } };
const shape = (pts: readonly P[]) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
const box = (x: number, y: number, w: number, h: number, r: number) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
const LIT = '#5a2413';
const piece = (c: C, p: Path2D, tone = 0, off = 26) => cel(c, p, mix(LIT, METAL, 0.45 + tone), mix(METAL, '#090404', 0.4), 0, -off);
/** A line of light where an edge faces the fire. */
const hot = (c: C, pts: readonly P[], w: number, a = 0.9) => { c.strokeStyle = rgba('#ffc069', a); c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const rivets = (c: C, list: readonly P[], r = 5) => { for (const [x, y] of list) { c.fillStyle = 'rgba(0,0,0,0.6)'; disc(c, x, y, r); c.fillStyle = 'rgba(255,160,80,0.5)'; c.beginPath(); c.arc(x, y, r * 0.8, 0.3, 2.6); c.fill(); } };

/** Shoulders, back and chest. Origin: the base of the neck. About 1240 wide. */
function hull(f: Film) {
  const area = [-660, -470, 660, 560] as const;
  keep(f, 'beast-hull', area, (g) => figure(g, area, 4.5, FIRE, (c) => {
    // Stacks on the back, each at its own angle.
    for (const [x, y, w, h, a] of [[-260, -250, 84, 210, -0.5], [-120, -310, 64, 150, -0.22], [92, -330, 104, 220, 0.1], [250, -270, 70, 150, 0.36]] as const) {
      c.save(); c.translate(x, y); c.rotate(a); piece(c, box(-w / 2, -h, w, h + 90, 8), 0, 0); piece(c, box(-w / 2 - 9, -h - 8, w + 18, 30, 6), 0.05, 6);
      c.fillStyle = 'rgba(255,130,50,0.55)'; c.fillRect(-w / 2 + 2, -h + 24, 6, h - 40); c.fillStyle = 'rgba(0,0,0,0.5)'; for (let k = 0; k < 3; k += 1) c.fillRect(-w / 2, -h + 60 + k * 44, w, 5); c.restore();
    }
    // The back is a boiler that somebody bent.
    piece(c, shape([[-430, -60], [-390, -210], [-240, -300], [-20, -335], [210, -312], [380, -225], [440, -70], [360, 120], [210, 250], [90, 330], [-90, 330], [-210, 250], [-350, 120]]), -0.05, 44);
    // Plates.
    piece(c, shape([[-360, -40], [-300, -190], [-120, -255], [-90, -90], [-160, 60], [-280, 90]]), 0.1, 20); piece(c, shape([[360, -50], [300, -200], [120, -262], [92, -90], [165, 60], [280, 90]]), 0.1, 20);
    c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 7; c.beginPath(); c.moveTo(-300, -190); c.quadraticCurveTo(-180, -60, -210, 240); c.moveTo(300, -200); c.quadraticCurveTo(180, -60, 212, 240); c.moveTo(-90, -300); c.lineTo(-96, -90); c.moveTo(92, -300); c.lineTo(94, -90); c.stroke();
    // Ribs, with the furnace showing between them.
    for (let k = 0; k < 5; k += 1) { const y = 96 + k * 44; const w = 190 - k * 24; c.fillStyle = `rgba(255,${120 + k * 18},40,0.85)`; c.fillRect(-w, y, w * 2, 15); c.fillStyle = 'rgba(20,6,4,0.95)'; for (let i = -3; i <= 3; i += 1) c.fillRect(i * 52 - 9, y - 4, 18, 26); }
    // Shoulder drums.
    for (const s of [-1, 1]) {
      piece(c, sleeve([[s * 330, -110, 96], [s * 520, -80, 118]]), 0.02, 34);
      c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 9; for (const k of [0.25, 0.55, 0.85]) { const x = lerp(s * 330, s * 520, k); c.beginPath(); c.ellipse(x, -95 + 14 * k, 26, 96 + 14 * k, 0, -1.6, 1.6, s < 0); c.stroke(); }
      piece(c, box(s * 556 - 62, -150, 124, 146, 58), 0.12, 16); rivets(c, [[s * 556 - 34, -76], [s * 556 + 34, -76], [s * 556, -118], [s * 556, -40]], 8);
    }
    // Hoses across the neck.
    c.lineCap = 'round'; for (let i = 0; i < 8; i += 1) { const s = i % 2 ? 1 : -1; const x = 90 + 24 * i; c.strokeStyle = '#120706'; c.lineWidth = 12 + 12 * hash(i + 2); c.beginPath(); c.moveTo(s * x, -210 + 14 * i); c.bezierCurveTo(s * (x + 150), -260 + 20 * i, s * (x + 210), -40, s * (x + 90 - 10 * i), 60 + 22 * i); c.stroke(); c.strokeStyle = 'rgba(255,150,70,0.4)'; c.lineWidth = 3; c.stroke(); }
    hot(c, [[-350, 122], [-212, 252], [-92, 330], [92, 330], [212, 252], [352, 122]], 6); hot(c, [[-280, 92], [-162, 62]], 5); hot(c, [[280, 92], [166, 62]], 5);
    rivets(c, Array.from({ length: 14 }, (_, i) => [-330 + i * 50, 100 - 170 * Math.sin((i / 13) * Math.PI)] as const));
  }), over);
}
function skull(f: Film) {
  const area = [-240, -240, 240, 230] as const;
  keep(f, 'beast-skull', area, (g) => figure(g, area, 4, FIRE, (c) => {
    piece(c, box(-206, -70, 60, 130, 22), 0.1, 10); piece(c, box(146, -70, 60, 130, 22), 0.1, 10);
    piece(c, box(-176, -168, 352, 318, 104), -0.02, 40);
    piece(c, shape([[-150, -120], [0, -168], [150, -120], [128, -78], [0, -118], [-128, -78]]), 0.12, 8);
    // Jaw: a grille with the fire behind it.
    piece(c, shape([[-126, 88], [126, 88], [98, 192], [-98, 192]]), 0.05, 14); for (let k = 0; k < 6; k += 1) { c.fillStyle = 'rgba(255,170,70,0.9)'; c.beginPath(); c.roundRect(-88 + k * 32, 112, 13, 58, 5); c.fill(); }
    c.strokeStyle = METAL; c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.moveTo(-96, -150); c.lineTo(-138, -224); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 5; c.beginPath(); c.moveTo(-176, 40); c.lineTo(-118, 66); c.moveTo(176, 40); c.lineTo(118, 66); c.moveTo(-70, -154); c.lineTo(-78, -116); c.moveTo(70, -154); c.lineTo(78, -116); c.stroke();
    rivets(c, [[-150, -40], [-156, 0], [150, -40], [156, 0], [-106, 100], [106, 100]], 6);
    hot(c, [[-98, 192], [98, 192]], 5); hot(c, [[-160, 104], [-120, 146]], 5); hot(c, [[160, 104], [120, 146]], 5);
  }), { ...over, strokes: dab(30, 5) });
}
/** An arm segment, hanging down from 0,0. */
function girder(f: Film, key: string, len: number, w0: number, w1: number) {
  const area = [-w0 * 1.6, -w0 * 1.3, w0 * 1.6, len + w1 * 1.3] as const;
  keep(f, key, area, (g) => figure(g, area, 4, { ...FIRE, x: -0.5, y: 0.7 }, (c) => {
    piece(c, sleeve([[0, 0, w0], [0, len * 0.5, w0 * 0.72], [0, len, w1]]), 0, 0);
    piece(c, box(-w0 * 0.5, len * 0.16, w0, len * 0.5, 16), 0.12, 8);
    c.fillStyle = 'rgba(255,140,60,0.45)'; c.fillRect(-w0 * 0.72, len * 0.14, 7, len * 0.66); c.strokeStyle = '#140807'; c.lineWidth = w0 * 0.24; c.lineCap = 'round'; c.beginPath(); c.moveTo(w0 * 0.86, len * 0.06); c.quadraticCurveTo(w0 * 1.3, len * 0.5, w1 * 0.8, len * 0.92); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.6)'; for (let k = 0; k < 4; k += 1) c.fillRect(-w0 * 0.5, len * (0.22 + k * 0.1), w0, 6);
    rivets(c, [[0, 0], [0, len]], w1 * 0.3);
  }), over);
}
/** A hand with three claws; `grip` closes it. */
export function claw(f: Film, R: number, grip: number, light = FIRE, body = METAL) {
  figure(f, [-R * 1.5, -R * 0.8, R * 1.5, R * 2.1], R * 0.035, light, (c) => {
    const [dark, lit] = [mix(body, '#050202', 0.35), mix(body, light.color, 0.16)];
    for (const [s, k] of [[-1, 1], [0.15, 1.12], [1, 1]] as const) {
      const a = s * (0.72 - 0.4 * grip); const knee: P = [Math.sin(a) * R * 0.95 * k, R * 0.35 + Math.cos(a) * R * 0.72 * k]; const b = a - s * (0.55 + 0.95 * grip); const tip: P = [knee[0] + Math.sin(b) * R * 0.95 * k, knee[1] + Math.cos(b) * R * 0.95 * k];
      cel(c, sleeve([[s * R * 0.4, R * 0.3, R * 0.2], [knee[0], knee[1], R * 0.17], [lerp(knee[0], tip[0], 0.6), lerp(knee[1], tip[1], 0.6), R * 0.12], [tip[0], tip[1], R * 0.03]]), dark, lit, light.x * R * 0.07, light.y * R * 0.07);
      c.fillStyle = 'rgba(0,0,0,0.5)'; disc(c, knee[0], knee[1], R * 0.07);
    }
    cel(c, box(-R * 0.62, -R * 0.36, R * 1.24, R * 0.8, R * 0.22), dark, lit, light.x * R * 0.09, light.y * R * 0.09);
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(-R * 0.44, -R * 0.08, R * 0.88, R * 0.07); c.fillRect(-R * 0.44, R * 0.1, R * 0.88, R * 0.07);
  });
}
/** The head on its own, for close-ups: R is the radius of the lens. */
export function face(f: Film, R: number, on: number, look: P) { const { c } = f; c.save(); c.scale(R / 92, R / 92); c.translate(0, 26); skull(f); lens(f, look[0] * 8, -26 + look[1] * 6, 92, { color: '#ff3a1c', on, open: 0.82, metal: '#2c1210', shine: '#ffab5a', shineA: 0.8 }); if (on > 0.05) glow(f, 0, -26, 330, '#ff4a24', 0.65 * on, true); c.restore(); }
export const reachTo = (f: Film, key: string, from: P, to: P, len: number, w0: number, w1: number) => { const { c } = f; const d = Math.hypot(to[0] - from[0], to[1] - from[1]); c.save(); c.translate(from[0], from[1]); c.rotate(-Math.atan2(to[0] - from[0], to[1] - from[1])); c.scale(1, d / len); girder(f, key, len, w0, w1); c.restore(); };

export interface BeastPose {
  /** 0..1 how far the eye is on. */
  on: number; look: P;
  /** Head offset. */
  head?: P; tilt?: number; left: P; right: P; grip?: number; rightGrip?: number;
}
/** The whole upper body, origin at the base of the neck. Hands are given in its own space. */
export function beast(f: Film, o: BeastPose, front?: () => void) {
  const { c } = f; const breathe = Math.sin(f.n * 1.9) * 7;
  const elbow = (s: number, hand: P): P => [s * 700 + (hand[0] - s * 640) * 0.3, lerp(-10, hand[1], 0.42)];
  const limb = (s: number, hand: P, grip: number) => { const from: P = [s * 548, -60 + breathe]; const mid = elbow(s, hand); reachTo(f, 'beast-upper', from, mid, 330, 76, 60); reachTo(f, 'beast-fore', mid, hand, 330, 72, 84); c.save(); c.translate(hand[0], hand[1]); c.rotate(-Math.atan2(hand[0] - mid[0], hand[1] - mid[1]) * 0.6); cels(f, `claw-${s}`, 12, [-180, -98, 180, 252], (g) => claw(g, 118, grip)); c.restore(); };
  limb(-1, o.left, o.grip ?? 0.2);
  c.save(); c.translate(0, breathe); hull(f); c.restore();
  const [hx, hy] = o.head ?? [0, 0];
  c.save(); c.translate(hx, hy + breathe * 0.6 + 10); c.rotate(o.tilt ?? 0); skull(f);
  lens(f, o.look[0] * 8, -26 + o.look[1] * 6, 92, { color: '#ff3a1c', on: o.on, open: 0.82, metal: '#2c1210', shine: '#ffab5a', shineA: 0.8 });
  if (o.on > 0.05) glow(f, 0, -26, 330, '#ff4a24', 0.65 * o.on, true);
  c.restore();
  front?.();
  limb(1, o.right, o.rightGrip ?? 0.2);
}

// --------------------------------------------------------------------------------------------- the shot
let book: Pic | null = null;
/** HUMANS: Quick start guide. It has read page one. */
export const manual = () => (book ??= paint(390, 270, 1.6, (c) => {
  c.fillStyle = '#d9cdb4'; c.beginPath(); c.roundRect(0, 0, 390, 270, 10); c.fill();
  c.fillStyle = '#c23a22'; c.fillRect(0, 0, 390, 78);
  c.fillStyle = '#f4ead6'; c.font = `700 56px ${DISPLAY}`; c.fillText('HUMANS', 24, 59);
  c.fillStyle = '#4a3b31'; c.font = `700 32px ${PRINT}`; c.fillText('Quick start guide', 24, 124);
  c.strokeStyle = '#4a3b31'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(300, 152, 18, 0, TAU); c.moveTo(300, 172); c.lineTo(300, 216); c.moveTo(268, 188); c.lineTo(332, 188); c.moveTo(300, 216); c.lineTo(280, 250); c.moveTo(300, 216); c.lineTo(320, 250); c.stroke();
  c.font = `600 21px ${PRINT}`; c.fillText('1. Say thank you.', 24, 172); c.fillText('2. Take the exits.', 24, 206); c.fillText('3. See page 4,812.', 24, 240);
}));
export const dropBook = () => { book = null; };

/** Fire: tongues that are born wide, climb, bend in the draught and tear off at the top. */
export function flames(f: Film, base: number, height: number, color: string, seed: number, speed: number, a = 1) {
  const n = Math.ceil(f.W / 74) + 3;
  const draw = (q: C) => {
    q.fillStyle = rgba(color, a); q.beginPath(); q.rect(-200, base - 6, f.W + 400, 700);
    for (let i = -2; i < n; i += 1) for (const twin of [0, 0.5]) {
      const s = seed * 13 + i * 3.7 + twin * 91; const life = (f.n * speed * (0.42 + 0.3 * hash(s)) + hash(s + 1) + twin) % 1; const turn = Math.floor(f.n * speed * (0.42 + 0.3 * hash(s)) + hash(s + 1) + twin);
      const r = hash(s + turn * 1.9 + 2); const h = height * (0.35 + 0.65 * r) * Math.sin(Math.min(1, life * 1.5) * Math.PI * 0.5) * (1 - Math.pow(life, 5) * 0.4); const w = (44 + 62 * hash(s + 3)) * (1 - 0.75 * life * life);
      const x = i * 74 + 60 * (hash(s + turn + 4) - 0.5); const y = base + 14 - height * 0.34 * life * life; const bend = Math.sin(f.n * speed * 2.1 + s) * w * 0.5 + (hash(s + 5) - 0.4) * h * 0.22;
      q.moveTo(x - w, y + 30); q.bezierCurveTo(x - w * 1.05, y - h * 0.3, x - w * 0.1 - bend * 0.5, y - h * 0.42, x + bend, y - h);
      q.bezierCurveTo(x + bend * 0.7 + w * 0.12, y - h * 0.62, x + w * 0.46, y - h * 0.62, x + w * 0.34 + bend * 0.2, y - h * 0.74); q.bezierCurveTo(x + w * 0.9, y - h * 0.4, x + w * 1.1, y - h * 0.24, x + w, y + 30); q.closePath();
      if (life > 0.55) { const k = (life - 0.55) / 0.45; const [fx, fy, fr] = [x + bend * 1.3, y - h * (1.02 + 0.5 * k), w * 0.3 * (1 - k)]; q.moveTo(fx, fy + fr * 1.5); q.quadraticCurveTo(fx - fr, fy, fx + bend * 0.1, fy - fr * 2.4); q.quadraticCurveTo(fx + fr, fy, fx, fy + fr * 1.5); }
    }
    q.fill();
  };
  emit(f, draw, 0.25);
}
/** Flat pieces of a city, thrown by something large. */
export function shards(f: Film, n: number, seed: number, t: number, from: P, dark: string, lit: string, spread = 1) {
  const { c } = f;
  for (let i = 0; i < n; i += 1) {
    const s = seed + i * 3.3; const life = 1.5 + 1.8 * hash(s); const u = ((t + hash(s + 1) * life) % life) / life; const a = -Math.PI * (0.08 + 0.84 * hash(s + 2));
    const v = (520 + 900 * hash(s + 3)) * spread; const x = from[0] + Math.cos(a) * v * u; const y = from[1] + Math.sin(a) * v * u * 1.25 + 760 * u * u;
    const r = 10 + 46 * Math.pow(hash(s + 4), 2.2); const fade = Math.min(1, u * 8) * Math.min(1, (1 - u) * 5); const turn = t * (hash(s + 5) - 0.5) * 7 + i;
    c.save(); c.globalAlpha = fade; c.translate(x, y); c.rotate(turn); c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 3 * hash(s + 6) + i)));
    c.fillStyle = hash(s + 7) > 0.42 ? dark : lit; c.beginPath(); for (let k = 0; k < 5; k += 1) { const b = (k / 5) * TAU; const l = r * (0.55 + 0.75 * hash(s + 8 + k)); c.lineTo(Math.cos(b) * l * 1.4, Math.sin(b) * l); } c.closePath(); c.fill(); c.restore();
  }
}
const drips = (f: Film, list: readonly (readonly [number, number, number])[], a: number) => emit(f, (q) => { for (const [x, y, s] of list) { const t = (f.n * (0.35 + 0.3 * hash(s)) + hash(s + 2)) % 1; const len = 40 + 150 * hash(s + 1); q.fillStyle = rgba('#ffb648', a); q.beginPath(); q.moveTo(x - 7, y); q.quadraticCurveTo(x - 1.6, y + len * 0.4, x - 1.6, y + len); q.lineTo(x + 1.6, y + len); q.quadraticCurveTo(x + 1.6, y + len * 0.4, x + 7, y); q.fill(); disc(q, x, y + len + t * t * 420, 5 * (1 - t * 0.5)); } }, 0.8);
const hotEdge = (f: Film, pts: readonly P[]) => { const { c } = f; c.strokeStyle = 'rgba(255,190,96,0.85)'; c.lineWidth = 3.5; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };

const small = new Wardrobe(9);
/** 10.61–13.27: it comes up out of the fire, looks at one very small person, and checks the manual. */
export function rise(f: Film, T: number, war: { far: Pic; rubble: Pic }) {
  const { c, W } = f; const t = T - 10.61; const tall = W < 900;
  const up = out(t / 1.25); const lean = io(span(11.75, 12.5, T));
  const hit = kick(T, 10.61, 0.8) + 0.7 * kick(T, 11.94, 0.6);
  const [sx, sy] = [(noise(T * 37) - 0.5) * hit * 34, (noise(T * 43 + 9) - 0.5) * hit * 40];
  const S = tall ? 0.62 : 0.93;
  // Fire is drawn by hand too: a dozen drawings a second, each layer on its own beat.
  const fire = (key: string, y: number, h: number, ...rest: [string, number, number, number]) => cels(f, `fire-${key}`, 12, [-120, y - h * 1.5, W + 120, Math.max(y + 20, 1080)], (g) => flames(g, y, h, ...rest));
  camera(f, W / 2 + sx, 500 + sy - 26 * lean, 1.03 + 0.05 * (t / 2.66) + 0.05 * lean, () => {
    const g = c.createLinearGradient(0, -60, 0, 1000); ([[0, '#160405'], [0.26, '#4a0d0a'], [0.52, '#a82c12'], [0.74, '#f0691f'], [0.9, '#ffae3d'], [1, '#ffd56e']] as const).forEach(([k, v]) => g.addColorStop(k, v));
    c.fillStyle = g; c.fillRect(-200, -200, W + 400, 1400);
    glow(f, W / 2, 800, 900, '#ffb84a', 0.75);
    drift(f, vapour('#1e0605', 9, 0.34), -120, 560, 40, 0.95, 2500); drift(f, vapour('#7a1f10', 3, 0.4), 180, 460, 70, 0.8, 2000, 500);
    put(f, war.far, -260 - t * 14, 330, 2600, 620);
    drift(f, vapour('#ff8a34', 6, 0.42), 420, 380, 90, 0.55, 2100);
    shards(f, 26, 3, t + 3, [W / 2, 620], '#5a1a0e', '#ff7a2c', 1.1);
    fire('a', 900, 430, '#b83410', 2, 0.9, 0.9); fire('b', 910, 330, '#e8641c', 4, 1.1, 0.9);
    // The machine.
    c.save(); c.translate(W / 2, 330 + (1 - up) * 900 + lean * 34); c.scale(S * (1 + 0.07 * lean), S * (1 + 0.07 * lean));
    const beat = Math.floor((T - 11.95) / 0.3318);
    const reading = T > 11.95 && beat % 2 === 0 && beat < 4;
    const look: P = reading ? [0.9, 0.3] : [clamp(-0.1 + Math.sin(T * 3) * 0.1), 1];
    const lift = smooth(11.35, 11.9, T);
    const slam = out(span(10.95, 11.25, T));
    const right: P = [lerp(690, 352, lift), lerp(lerp(120, 560, slam), 215, lift)];
    beast(f, { on: 1, look, head: [reading ? 16 : -4, 14 + lean * 46], tilt: reading ? 0.1 : -0.02, left: [-720, lerp(60, 560, slam)], right, grip: 0.35, rightGrip: lift }, () => {
      drips(f, [[-300, 170, 1], [-228, 236, 2], [-150, 292, 3], [-52, 330, 4], [38, 330, 5], [140, 300, 6], [232, 232, 7], [330, 150, 8], [-520, 30, 9], [508, 30, 10], [-560, 40, 11]], 0.95);
      if (lift < 0.02) return;
      c.save(); c.translate(right[0] - 206, right[1] + 92); c.rotate(-0.1 + Math.sin(T * 2.1) * 0.03); put(f, manual(), -148, -102, 296, 205); c.restore();
    });
    c.restore();
    drift(f, vapour('#ffb04a', 5, 0.44), 560, 330, 130, 0.5, 1900, 300);
    fire('c', 880, 270, '#ff9230', 5, 1.4, 0.92); fire('d', 888, 170, '#ffd062', 8, 1.7, 0.95);
    const smoke = puff('#1d0b0a', '#c2461a'); for (let i = 0; i < 9; i += 1) { const k = (t * 0.3 + hash(i)) % 1; const r = 120 + 200 * k; c.globalAlpha = 0.75 * (1 - k); c.drawImage(smoke, W * hash(i + 4) - r, 900 - k * 700 - r, r * 2, r * 2); } c.globalAlpha = 1;
    // Someone small, on a slab.
    c.save(); c.translate(0, -64);
    solid(f, (q) => { q.fillStyle = '#2a0f0a'; q.beginPath(); q.moveTo(-200, 1100); q.lineTo(-200, 850); q.lineTo(W * 0.2, 905); q.lineTo(W * 0.38, 892); q.lineTo(W * 0.72, 862); q.lineTo(W * 0.8, 900); q.lineTo(W + 200, 858); q.lineTo(W + 200, 1100); q.fill(); q.fillStyle = '#120605'; q.beginPath(); q.moveTo(-200, 1100); q.lineTo(-200, 930); q.lineTo(W * 0.3, 916); q.lineTo(W * 0.62, 902); q.lineTo(W + 200, 940); q.lineTo(W + 200, 1100); q.fill(); });
    hotEdge(f, [[W * 0.2, 905], [W * 0.38, 892], [W * 0.72, 862]]);
    put(f, war.rubble, -100, 842, 2400, 240);
    const look2 = { body: '#160806', tone: 0.3, light: { color: '#ffb860', x: 0.55, y: -0.6 } };
    c.save(); c.translate(W / 2 - 64, 906); personCel(f, 'fire-hero', 188, 15, (g) => person(g, 188, POSES.look, look2, SURVIVOR, small, { wind: [-1.5, -0.2] })); c.restore();
    c.save(); c.translate(W / 2 - 150, 912); k7Cel(f, 'fire-k7', 92, 12, (g) => k7(g, 92, 0, look2, { mood: 'scared', look: [0.6, -0.9], shade: 0.62 })); c.restore();
    c.restore();
    // Debris, until there is something to read.
    shards(f, Math.round(20 * (1 - smooth(0.7, 1.4, t))), 40, t + 5, [W / 2, 900], '#140605', '#ff9a3c', 1.25);
    for (let i = 0; i < 60; i += 1) { const life = (t * (0.3 + 0.4 * hash(i)) + hash(i + 40)) % 1; glow(f, W * hash(i + 80) + Math.sin(t * 3 + i) * 22, 1000 - life * 1100, 5 + 9 * hash(i + 3), '#ffb04a', (1 - life) * 0.95, true); }
  }, (noise(T * 1.3) - 0.5) * 0.012);
  vignette(f, 0.5);
  wash(f, '#ffd9a0', kick(T, 10.61, 0.45) * 0.9);
}
