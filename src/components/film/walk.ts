import { clamp, ease, hash, lerp, noise, rgba, smooth, TAU } from '@/components/live/kit';
import { live } from '@/components/three/store';
import { INTRO } from '@/components/three/config';
import { k7Cel, personCel, vacuumCel } from './actors';
import { blend, clip, person, POSES, SURVIVOR, Wardrobe, type Look, type Pose } from './body';
import { brushed, dab, sweep, wall } from './brush';
import { giant, k7, lens, vacuum, type Mood } from './cast';
import { paintCar, paintCity, paintGround, paintPole, paintRubble } from './city';
import { crow, rain } from './night';
import { arches, overpass, wheel, type Ruin } from './ruins';
import { DISPLAY } from './shots';
import { drift, dropKept, emit, figure, glow, keep, mix, paint, put, solid, vapour, vignette, type Film, type Pic } from './stage';

/**
 * After the story: the survivor and K-7 cross the dead city as the visitor scrolls. The first frame is the hero of the
 * page. The day goes by on the way: a morning with a machine that is almost dead, rain at a traffic light nobody told,
 * a golden afternoon with an old enemy and a flower, and dusk at the stairs down to the next section.
 */
export interface Walk {
  /** 0..1 through the Dead City section. */
  street: number;
  /** 0..1 as the next section rises. */
  shaft: number;
  /** Seconds on the opening timeline (the last shot of the opening lands here), or a large number. */
  reveal: number;
}
const ROAD = 4650;
const LIGHT = 2280;
const HOLD = [0.42, 0.55] as const;
const HEAD = 1120;
const FLOWER = 3330;
const STAIRS = 4720;
/** Where the survivor is for a given scroll: the walk stops for a red light. */
export function roadAt(s: number): number {
  if (s < HOLD[0]) return (s / HOLD[0]) * (LIGHT - 150);
  if (s < HOLD[1]) return LIGHT - 150;
  return lerp(LIGHT - 150, ROAD, (s - HOLD[1]) / (1 - HOLD[1]));
}

const DAWN: Look = { body: '#0c181f', light: { color: '#ffe0ad', x: 0.55, y: -0.85 } };

/** The light of the day, by distance walked. `grade` tints everything behind the figures; `body` and `light` are theirs. */
interface Hour { at: number; sky: readonly string[]; halo: string; sun: string; sunA: number; grade: string; g: number; shade: string; s: number; body: string; light: string; wet: number }
const HOURS: readonly Hour[] = [
  { at: 0, sky: ['#0a1820', '#122b36', '#2b5160', '#6f9192', '#b9ac88', '#d3b98a'], halo: '#f2b873', sun: '#ffe2ae', sunA: 1, grade: '#7f9a92', g: 0, shade: '#0c1a22', s: 0, body: '#0c181f', light: '#ffe0ad', wet: 0 },
  { at: 2130, sky: ['#101b24', '#1d2f3b', '#38505d', '#5f7a85', '#8499a0', '#9caeb0'], halo: '#a9bcc0', sun: '#c9d6d6', sunA: 0.16, grade: '#4d7386', g: 0.62, shade: '#16262f', s: 0.2, body: '#0b161d', light: '#cfe3ea', wet: 1 },
  { at: 3330, sky: ['#2a1a1c', '#5c2e22', '#a35528', '#e39140', '#ffc46a', '#ffe0a0'], halo: '#ffb347', sun: '#fff0c4', sunA: 1, grade: '#d98534', g: 0.66, shade: '#3a1a10', s: 0.06, body: '#1a0f0c', light: '#ffd07a', wet: 0 },
  { at: 4560, sky: ['#0b0a1c', '#1c1636', '#432649', '#83384f', '#c95a4c', '#f08a58'], halo: '#f0704a', sun: '#ff9a6a', sunA: 0.9, grade: '#6a3d78', g: 0.66, shade: '#120c24', s: 0.36, body: '#0c0a18', light: '#ff9d76', wet: 0 },
];
/** Which two hours we are between, and how far. Each holds for a while before the next one takes over. */
function hourAt(d: number): readonly [Hour, Hour, number] {
  let i = 0; while (i < HOURS.length - 2 && d > HOURS[i + 1].at) i += 1;
  const [a, b] = [HOURS[i], HOURS[i + 1]];
  return [a, b, smooth(0.3, 0.82, (d - a.at) / (b.at - a.at))];
}
/** Sky, sun and its glow, centred on the sun. It hardly moves, so each hour is painted once. */
const paintSky = (h: Hour) => paint(3600, 1900, 0.3, (c) => {
  c.translate(1800, 1250);
  const air = c.createLinearGradient(0, -730, 0, 270); [0, 0.3, 0.55, 0.76, 0.9, 1].forEach((k, i) => air.addColorStop(k, h.sky[i]));
  c.fillStyle = air; c.fillRect(-1800, -1250, 3600, 1900);
  // Dry strokes that thin out at both ends, lighter towards the sun.
  for (let i = 0; i < 900; i += 1) {
    const [x, y] = [3600 * hash(i * 1.31) - 1800, 1250 * hash(i * 2.17) - 1000]; const l = 160 + 620 * hash(i + 3); const w = (3 + 15 * hash(i + 9)) * (1 - 0.5 * hash(i + 2)); const near = Math.exp(-(x * x + y * y) / 6e5); const tip = 12 * (hash(i + 11) - 0.5);
    c.fillStyle = mix(h.sky[i % 4 === 0 ? 1 : 2 + (i % 3)], h.halo, 0.12 + 0.6 * near); c.globalAlpha = 0.035 + 0.06 * hash(i + 6);
    c.beginPath(); c.moveTo(x - l / 2, y); c.quadraticCurveTo(x - l * 0.1, y - w + tip, x + l / 2, y + tip); c.quadraticCurveTo(x + l * 0.1, y + w + tip, x - l / 2, y); c.fill();
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'lighter';
  for (const [r, a] of [[860, 0.42], [380, 0.34]] as const) { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); ([[0, 1], [0.12, 0.72], [0.3, 0.34], [0.6, 0.09], [1, 0]] as const).forEach(([at, v]) => g.addColorStop(at, rgba(h.halo, v * a * (0.35 + 0.65 * h.sunA)))); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }
});

type Set = { far: Pic; mid: Pic; nearGreen: Pic } & ReturnType<typeof buildRoad>;
let set: Partial<Set> = {};
/** Painted after the first frame is up, because nobody can see them from there. */
const skies: (Pic | undefined)[] = []; const ruins: (Ruin | undefined)[] = [];
const RIM = '#ffe6bd';

// Each ruin stands in its own layer: x along the road where the walkers pass it, how far away it is, how high its foot sits.
const RUINS = [[() => overpass('#18303a', '#4a636a', RIM), 1980, 0.6, 26], [() => wheel('#1c333c', '#5a6f6e', RIM), 3300, 0.5, 40], [() => arches('#162a34', '#455c64', RIM), 4560, 0.62, 22]] as const;
const buildFar = () => {
  const rim = RIM;
  const skyline = paintCity({ w: 2400, h: 620, seed: 41, top: '#4d727b', fog: '#c2bd9f', rim, side: 1, width: [60, 130], height: [150, 600], ruin: 0.55, cell: [12, 17], res: 0.7, fogAt: 0.7 }); const far = brushed(skyline.body, wall(56, 2), { dark: '#35565f', light: rim, a: 0.14 });
  return far;
};
const buildMid = () => {
  const rim = RIM;
  const blocks = paintCity({ w: 2600, h: 660, seed: 47, top: '#26434e', fog: '#7f958f', rim, side: 1, width: [110, 240], height: [170, 640], ruin: 0.75, cell: [17, 24], gap: 60, fogAt: 0.8, clear: [690, 1120] }); const mid = brushed(blocks.body, wall(76, 5), { dark: '#1b333d', light: rim, a: 0.15 });
  return mid;
};
function buildNear() {
  const rim = RIM;
  const front = paintCity({ w: 3000, h: 700, seed: 53, top: '#132630', fog: '#33505a', rim, side: 1, width: [200, 400], height: [160, 680], ruin: 0.85, cell: [26, 36], gap: 190, clear: [430, 1010] }); brushed(front.body, wall(92, 9), { dark: '#0b1a22', light: rim, a: 0.13 });
  // Green has started to take the ruins back.
  const vines = paint(3000, 700, 0.8, (c) => {
    for (let i = 0; i < 46; i += 1) { const x = 3000 * hash(i * 3.7); const y = 700 - 520 * hash(i * 2.3); const n = 6 + Math.floor(16 * hash(i)); c.strokeStyle = i % 3 ? '#1d3b36' : '#2a4b3c'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < n; k += 1) c.lineTo(x + Math.sin(k * 0.9 + i) * 8, y + k * 11); c.stroke(); c.fillStyle = c.strokeStyle; for (let k = 0; k < n; k += 1) { c.beginPath(); c.ellipse(x + Math.sin(k * 0.9 + i) * 8 + (k % 2 ? 6 : -6), y + k * 11, 6, 3.4, k, 0, TAU); c.fill(); } }
  });
  const nearGreen = paint(3000, 700, 1, (c) => { c.drawImage(front.body, 0, 0, 3000, 700); c.globalCompositeOperation = 'source-atop'; c.drawImage(vines, 0, 0, 3000, 700); });
  return nearGreen;
}
function buildRoad() {
  const rim = RIM;
  const road = brushed(paintGround(2600, 260, '#081116', '#3c5359', rim, 7), sweep(120, 3), { dark: '#060d11', light: rim, a: 0.12 });
  const rubble = brushed(paintRubble(2600, 120, 31, '#10212a', rim, 1, true), dab(34, 5));
  const front = paintRubble(2400, 300, 37, '#04090c', '#2c4650', 0.14, true);
  const cars = [paintCar('#11222b', rim, 3), paintCar('#152a33', rim, 5)];
  const lamp = paintPole(470, '#0f1e26', rim, 0.8);
  const pole = paintPole(520, '#0f1e26', rim, -0.5, true);
  const sign = paint(520, 150, 1.4, (c) => {
    c.fillStyle = '#0d1b22'; c.beginPath(); c.roundRect(0, 0, 520, 104, 10); c.fill(); c.fillRect(60, 100, 14, 50); c.fillRect(446, 100, 14, 50);
    c.strokeStyle = rgba('#ffb765', 0.55); c.lineWidth = 3; c.beginPath(); c.roundRect(9, 9, 502, 86, 6); c.stroke();
  });
  const signText = paint(520, 104, 1.6, (c) => { c.fillStyle = '#ffc47d'; c.font = `700 46px ${DISPLAY}`; c.textBaseline = 'middle'; c.textAlign = 'center'; c.letterSpacing = '2px'; c.translate(261, 55); c.scale(1, 1.32); c.fillText('UNDERGROUND', 0, 0); });
  return { road, rubble, front, cars, lamp, pole, sign, signText };
}
/** Painted in steps, so a slow machine can breathe between them. */
export const walkSets = {
  steps: [() => { set.far ??= buildFar(); }, () => { set.mid ??= buildMid(); }, () => { set.nearGreen ??= buildNear(); }, () => { if (!set.road) Object.assign(set, buildRoad()); }, () => { skies[0] ??= paintSky(HOURS[0]); }] as readonly (() => void)[],
  later: [...HOURS.slice(1).map((h, i) => () => { skies[i + 1] ??= paintSky(h); }), ...RUINS.map(([make], i) => () => { ruins[i] ??= make(); })] as readonly (() => void)[],
  prepare: () => { for (const step of walkSets.steps) step(); },
  drop: () => { set = {}; skies.length = 0; ruins.length = 0; dropKept(); },
};

/** Where everyone is, eased from frame to frame so a flick of the wheel becomes a run and not a jump. */
const me = { d: Number.NaN, v: 0, pal: 0, face: 1, palV: 0, stair: 0, shy: 0, joy: 0, steps: 0, palSteps: 0 };
export const resetWalk = () => { me.d = Number.NaN; };

const roll = (f: Film, pic: Pic, x: number, y: number, w: number, h: number) => { let k = ((x % w) + w) % w; if (k > 0) k -= w; for (; k < f.W; k += w) put(f, pic, k, y, w + 1, h); };

export function walk(f: Film, o: Walk) {
  walkSets.prepare();
  const s = set as Set;
  const { c } = f;
  const tallest = f.W < 720;
  const target = roadAt(o.street);
  const still = f.dt <= 0;
  if (Number.isNaN(me.d) || still) { Object.assign(me, { d: target, v: 0, pal: target - 128, face: 1, stair: o.shaft, shy: 0, joy: 0 }); }
  else {
    const before = me.d;
    me.d = ease(me.d, target, 5, f.dt);
    me.v = ease(me.v, (me.d - before) / f.dt, 12, f.dt);
    me.stair = ease(me.stair, o.shaft, 8, f.dt);
    if (Math.abs(me.v) > 24) me.face = me.v > 0 ? 1 : -1;
    const behind = me.d - me.face * 128;
    const palBefore = me.pal;
    me.pal = ease(me.pal, behind, 3.4, f.dt);
    me.palV = ease(me.palV, (me.pal - palBefore) / f.dt, 12, f.dt);
  }
  const H = 196; const S = 104;
  const playing = o.reveal < 60; const since = o.reveal - INTRO.hero;
  const speed = Math.abs(me.v); const going = playing && since < 2.2 ? 0 : clamp(speed / 120); const running = smooth(250, 520, speed);
  // `steps` counts whole strides; a running stride covers more than twice the ground.
  me.steps += (speed * f.dt) / (H * lerp(0.95, 2.1, running)); me.palSteps += (Math.abs(me.palV) * f.dt * TAU) / 74;

  // The last shot of the opening: pull back from two small figures to the whole morning.
  const arrive = playing ? 1 - Math.pow(1 - clamp(since / 2.5), 3) : 1;
  const G = 806;
  const anchor = tallest ? f.W * 0.56 : f.W * 0.61;
  const down = smooth(0, 1, me.stair);
  // On a phone the picture is a window at the top of the page, so the camera sits further back and higher up.
  const base = tallest ? 0.74 : 1;
  const zoom = base * lerp(1.75, 1, arrive);
  const [px, py] = [f.px * 14, f.py * 7];
  const way = down * 560;
  const cam = me.d + way * 0.7 - (still ? 0 : clamp(me.v * 0.05, -60, 60));
  const night = 0.1 + 0.3 * smooth(0.6, 1, o.street);
  const [ha, hb, hk] = hourAt(me.d); const tint = (k: 'halo' | 'sun' | 'light' | 'body') => mix(ha[k], hb[k], hk); const num = (k: 'sunA' | 'wet') => lerp(ha[k], hb[k], hk);
  const horizon = G - 34;

  c.save();
  c.translate(anchor, tallest ? 420 : lerp(G - 70, G, arrive)); c.scale(zoom, zoom); c.translate(-anchor, -G - (tallest ? 0 : o.shaft * 1120));
  const view: Film = { ...f, W: f.W };
  const wide = f.W / zoom + 400; const left = anchor - anchor / zoom - 60;
  // Everything below is drawn from `left`, over `wide`, so the camera can pull back without running out of set.
  const world: Film = { ...view, W: wide };
  c.translate(left, 0);
  const sx = (x: number, k = 1) => anchor - left + (x - cam) * k - px * k;
  const sun = [sx(cam) + 46 + px * 0.96 - me.d * 0.02, horizon - 236 + py * 0.3 + o.street * 130] as const;
  const blaze = 1 + 0.9 * (playing ? Math.exp(-since * 1.6) : 0);
  const paintedSky = (h: Hour) => { const i = HOURS.indexOf(h); return (skies[i] ??= paintSky(h)); };
  if (hk < 1) c.drawImage(paintedSky(ha), sun[0] - 1800, sun[1] - 1250, 3600, 1900);
  if (hk > 0) { c.globalAlpha = hk; c.drawImage(paintedSky(hb), sun[0] - 1800, sun[1] - 1250, 3600, 1900); c.globalAlpha = 1; }
  if (blaze > 1.02) glow(f, sun[0], sun[1], 860 * blaze, '#f2b873', 0.5 * (blaze - 1));
  const shine = num('sunA'); c.globalAlpha = shine;
  emit(f, (q) => { const m = q.globalAlpha; q.globalAlpha = m * shine; const disc = tint('sun'); const g = q.createRadialGradient(sun[0], sun[1] - 30, 20, sun[0], sun[1], 134); g.addColorStop(0, mix(disc, '#ffffff', 0.35)); g.addColorStop(0.75, disc); g.addColorStop(1, mix(disc, tint('halo'), 0.6)); q.fillStyle = g; q.beginPath(); q.arc(sun[0], sun[1], 134, 0, TAU); q.fill(); q.globalAlpha = m; }, 0.2);
  // Bands of haze across the disc.
  c.save(); c.beginPath(); c.arc(sun[0], sun[1], 135, 0, TAU); c.clip(); c.fillStyle = mix(tint('halo'), '#5a4632', 0.35); c.globalAlpha = 0.4 * shine; for (let i = 0; i < 4; i += 1) { const y = sun[1] + 22 + i * 31; c.fillRect(sun[0] - 140, y + Math.sin(f.n * 0.2 + i) * 3, 280, 5 + i * 4); } c.restore(); c.globalAlpha = 1;
  drift(world, vapour('#17323d', 2, 0.38), 90, 290, 7, 0.9, 2600);

  roll(world, s.far, sx(0, 0.07) - 300, G - 590 + py * 0.2, 2400, 620);
  // One of them never got up again.
  c.save(); c.translate(sx(0, 0.1) - (tallest ? 190 : 330), G + 44); c.rotate(-0.06);
  keep(f, 'giant', [-280, -640, 280, 40], (g) => giant(g, 610, 0.4, { body: '#2c4a55', light: { color: '#ffe6b8', x: 1, y: 0.2, a: 0.75 } }, { color: '#ff3524', on: 0, look: [1, 1] }, { moving: 0.2 })); c.restore();
  flock(f, sun[0] - 330, sun[1] - 170, mix(tint('body'), ha.sky[2], 0.35));
  drift(world, vapour('#c3c3aa', 6, 0.36), G - 360, 300, 16, 0.85, 2400);
  roll(world, s.mid, sx(0, 0.2) - 900, G - 590 + py * 0.4, 2600, 660);
  drift(world, vapour('#a3b3a8', 3, 0.36), G - 250, 230, 24, 0.75, 2100, 300);
  roll(world, s.nearGreen, sx(0, 0.44) - 700, G - 640 + py * 0.7, 3000, 700);
  RUINS.forEach(([make, x, k, y], i) => { const at = anchor - left + (x - cam) * k - px * k; if (at < -1000 || at > wide + 700) return; const r = (ruins[i] ??= make()); put(f, r.pic, at - r.w * 0.42, G + y - r.h + py * 0.5, r.w, r.h); });
  drift(world, vapour('#6f8d90', 7, 0.4), G - 160, 170, 38, 0.8, 1900);
  // Sun through the gaps.
  c.save(); c.globalCompositeOperation = 'lighter'; c.translate(sun[0], sun[1]);
  for (let i = 0; i < 5; i += 1) { const a = 1.0 + i * 0.36 + Math.sin(f.n * 0.13 + i * 2) * 0.05; const g = c.createLinearGradient(0, 0, Math.cos(a) * 950, Math.sin(a) * 950); g.addColorStop(0, 'rgba(255,224,170,0)'); g.addColorStop(0.3, `rgba(255,224,170,${(0.05 + 0.05 * noise(f.n * 0.4 + i * 9)) * shine})`); g.addColorStop(1, 'rgba(255,224,170,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - 0.05) * 950, Math.sin(a - 0.05) * 950); c.lineTo(Math.cos(a + 0.05) * 950, Math.sin(a + 0.05) * 950); c.fill(); }
  c.restore();

  // The far kerb.
  const on = (x: number, w = 700) => sx(x) > -w && sx(x) < wide + w;
  wires(f, sx, wide, G);
  roll(world, s.rubble, sx(0), G - 98, 2600, 120);
  for (let i = -1; i < 9; i += 1) { const x = 260 + i * 640; if (Math.abs(x - LIGHT) < 200 || Math.abs(x - STAIRS - 200) < 460 || !on(x)) continue; put(f, i % 2 ? s.pole : s.lamp, sx(x) - 120, G - (i % 2 ? 520 : 470) + 12, 240, i % 2 ? 520 : 470); }
  ([[-560, 0], [700, 1], [1760, 0], [2820, 1], [3860, 0]] as const).forEach(([x, k]) => { if (on(x)) { c.save(); c.translate(sx(x), G + 14); if (k) c.scale(-1, 1); put(f, s.cars[k], -150, -120, 300, 120); c.restore(); } });
  if (on(HEAD, 900)) fallen(f, sx(HEAD), G + 16, Math.exp(-Math.pow((me.d - HEAD + 40) / 330, 2)));
  solid(f, (q) => { const g = q.createLinearGradient(0, G + 230, 0, G + 900); g.addColorStop(0, '#081116'); g.addColorStop(1, '#04090c'); q.fillStyle = g; q.fillRect(-20, G + 230, wide + 40, 1500); });
  if (o.shaft > 0) under(f, sx, wide, G);
  roll(world, s.road, sx(0), G + 8, 2600, 260);
  if (on(LIGHT)) crossing(f, sx(LIGHT), G, o.street, num('wet'));
  if (on(FLOWER)) { c.save(); c.translate(sx(FLOWER), G + 18); put(f, s.cars[1], -300, -124, 300, 120); c.translate(76, 6); vacuumCel(f, 'walk-flower', 70, 10, (g) => vacuum(g, 70, { ...DAWN, body: '#33474f' }, { eye: '#7fe0a8', flower: true })); c.restore(); }
  // The hour of the day, laid over everything behind them.
  const veil = (h: Hour, k: number) => { if (k < 0.01 || (!h.g && !h.s)) return; c.globalCompositeOperation = 'soft-light'; c.globalAlpha = h.g * k; c.fillStyle = h.grade; c.fillRect(-20, -1400, wide + 40, 4200); c.globalCompositeOperation = 'color'; c.globalAlpha = h.g * 0.5 * k; c.fillRect(-20, -1400, wide + 40, 4200); c.globalCompositeOperation = 'multiply'; c.globalAlpha = h.s * k; c.fillStyle = h.shade; c.fillRect(-20, -1400, wide + 40, 4200); };
  c.save(); veil(ha, 1 - hk); veil(hb, hk); c.restore();
  const stairs = on(STAIRS, 1200);
  if (stairs) station(f, s, sx(STAIRS), G);

  const wet = num('wet') * (1 - down);
  if (wet > 0.02) puddles(f, wide, G, wet, tint('halo'), sx(0));

  // K-7 and the survivor.
  const near = (x: number, r: number) => Math.exp(-Math.pow((me.d - x) / r, 2));
  const fear = near(HEAD - 60, 230);
  const joy = near(FLOWER - 20, 210);
  const waiting = o.street > HOLD[0] - 0.01 && o.street < HOLD[1] && going < 0.4;
  if (!still) { me.shy = ease(me.shy, fear > 0.5 ? 1 : 0, 5, f.dt); me.joy = ease(me.joy, joy > 0.5 ? 1 : 0, 6, f.dt); } else { me.shy = fear > 0.5 ? 1 : 0; me.joy = joy > 0.5 ? 1 : 0; }
  const mood: Mood = me.shy > 0.5 ? 'scared' : me.joy > 0.5 || (playing && since > 1.1) ? 'happy' : 'calm';
  const foot = G + 34;
  const drop = (x: number) => clamp(x - STAIRS - 10, 0, 520) * 0.62;
  const enter = playing ? lerp(-150, 0, smooth(0.2, 2, since)) : 0;
  const heroX = me.d + way; const palX = me.pal - me.shy * 26 + way * 0.94 + enter;
  const lookX = clamp((f.px * (f.W / 2) + f.W / 2 - sx(palX)) / 420, -1, 1) * (me.face);
  const walkTo = (x: number, draw: (light: Look) => void) => {
    c.save(); c.translate(sx(x), foot + drop(x));
    c.fillStyle = 'rgba(0,0,0,0.34)'; c.beginPath(); c.ellipse(-26, 3, 92, 8, 0, 0, TAU); c.fill();
    const inside = clamp(drop(x) / 200); const light = { ...DAWN.light, color: inside > 0.4 ? '#ffb765' : tint('light'), x: inside > 0.4 ? 0.8 : DAWN.light.x, y: inside > 0.4 ? 0.4 : DAWN.light.y };
    c.scale(me.face, 1); draw({ body: tint('body'), tone: 0.42, accent: 0.95, light: { ...light, x: light.x * me.face } }); c.restore();
  };
  const palGoing = playing && enter < -2 ? 1 : clamp(Math.abs(me.palV) / 120 + (down > 0.01 && down < 0.98 ? 0.6 : 0));
  walkTo(palX, (l) => k7Cel(f, 'walk-k7', S, 20, (g) => k7(g, S, enter < -2 && playing ? o.reveal * 17 : me.palSteps + down * 40, l, {
    on: 1, mood, moving: palGoing, wave: me.joy, hop: me.joy * Math.abs(Math.sin(f.n * 5)) * 0.12 + (waiting ? Math.max(0, Math.sin(f.n * 7)) * 0.02 : 0),
    look: waiting ? [0.7, o.street > 0.5 ? 0 : -0.8] : me.shy > 0.5 ? [0.9, -0.3] : going > 0.3 ? [0.8, 0] : [lookX, clamp(f.py * 0.9 + 0.1, -1, 1)], shade: 0.3,
  })));
  const stairsWalk = down > 0.01 && down < 0.98 ? 0.85 : 0; const move = Math.max(going, stairsWalk); const u = me.steps + down * 3.4;
  const up = playing ? 0.6 : waiting ? 0.7 * smooth(0.2, 0.8, noise(f.n * 0.3)) : 0.35 * (1 - going);
  const rest: Pose = blend(clip('idle', f.n * 0.22), POSES.look, 0.35 + 0.5 * up); const stride = blend(clip('walk', u), clip('run', u), running);
  walkTo(heroX, (l) => personCel(f, 'walk-hero', H, 15 + Math.round(3 * move) * 5, (g) => person(g, H, blend(rest, stride, move), l, SURVIVOR, cloth, { wind: [-0.35 - 0.35 * noise(f.n * 0.6) - Math.min(2.6, speed / 210) - 0.5 * wet, 0] })));
  // Screen position of K-7's antenna, for the marker on the hero.
  if (o.street < 0.05) { const p = c.getTransform(); const k = window.innerHeight / c.canvas.height; const [hx, hy] = [sx(palX) - 4, foot - S * 1.02]; live.hotspotX = (p.a * hx + p.e) * k; live.hotspotY = (p.d * hy + p.f) * k; }

  // In front of the lens: rubble, grass, dust.
  const open = smooth(ROAD - 500, ROAD - 60, me.d);
  if (open < 1) { c.globalAlpha = 1 - open; roll(world, s.front, sx(0, 1.7), G + 84 + py, 2400, 300); c.globalAlpha = 1; }
  for (let i = 0; i < 46; i += 1) { const k = 0.6 + 1.2 * hash(i); const x = (((hash(i + 9) * wide * 1.3 - cam * k * 0.7 + f.n * (8 + 16 * hash(i + 3))) % (wide + 80)) + wide + 80) % (wide + 80) - 40; const y = G - 640 * hash(i + 5) + Math.sin(f.n * 0.6 + i) * 18; glow(f, x, y, 2 + 5 * hash(i + 7) * k, '#ffe6bd', (0.12 + 0.4 * noise(f.n * 0.7 + i * 3)) * (1 - night * 0.6) * (1 - wet)); }
  if (wet > 0.02) rain(world, Math.round(170 * wet), '#cfe0e6', 0.34 * wet);
  c.restore();
  vignette(f, 0.5, night * 0.62);
  if (playing) { c.fillStyle = `rgba(255,241,216,${Math.exp(-since * 4.4)})`; c.fillRect(0, 0, f.W, 1000); }
}

const cloth = new Wardrobe(21);
/** The crows from the pole, in no hurry. */
function flock(f: Film, x: number, y: number, color: string) {
  for (let i = 0; i < 8; i += 1) { const bx = x + ((f.n * (13 + 5 * hash(i)) + i * 83) % 760) - 80; const by = y + Math.sin(i * 2.1) * 60 + Math.sin(f.n * 0.8 + i) * 9; const glide = noise(f.n * 0.5 + i * 7) > 0.55; crow(f, bx, by, 9 + 9 * hash(i + 2), glide ? 0.25 : Math.sin(f.n * 8 + i * 1.7) * 0.9, 1, 1, color); }
}
/** Standing water: broken bits of sky on the road, and rings where the rain lands. */
function puddles(f: Film, wide: number, G: number, a: number, color: string, x0: number) {
  const { c } = f; c.save(); c.globalCompositeOperation = 'lighter';
  c.fillStyle = color;
  for (let i = 0; i < 8; i += 1) { const x = ((((hash(i * 3.3) * 2600 + x0) % 2600) + 2600) % 2600) - 300; if (x > wide + 300) continue; const y = G + 44 + 120 * hash(i + 4); const w = 80 + 150 * hash(i + 8); for (let k = 0; k < 7; k += 1) { const l = w * (1 - Math.abs(k - 3) * 0.24) * (0.8 + 0.4 * hash(i * 7 + k)); c.globalAlpha = a * (0.05 + 0.07 * noise(f.n * 0.8 + i * 4 + k)); c.fillRect(x - l + 40 * (hash(i + k * 3) - 0.5), y + (k - 3) * 4.2, l * 2, 3.4); } }
  c.globalAlpha = 0.4 * a; c.strokeStyle = color; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 34; i += 1) { const q = f.n * 2.4 + hash(i) * 5; const u = q % 1; const k = Math.floor(q) * 7.7 + i; const [x, y] = [wide * hash(k), G + 26 + 170 * hash(k + 1)]; const r = 3 + 15 * u; c.moveTo(x + r, y); c.ellipse(x, y, r, r * 0.24, 0, 0, TAU); } c.stroke(); c.restore();
}

function wires(f: Film, sx: (x: number) => number, wide: number, G: number) {
  const { c } = f; c.strokeStyle = 'rgba(9,20,26,0.9)'; c.lineWidth = 2.4;
  for (let i = -1; i < 8; i += 2) { const [a, b] = [260 + i * 640, 260 + (i + 2) * 640]; if (sx(b) < -100 || sx(a) > wide + 100) continue; for (const k of [432, 386]) { const sway = Math.sin(f.n * 0.9 + i) * 6; c.beginPath(); c.moveTo(sx(a) - 60, G - k); if (hash(i + k) > 0.72) { c.quadraticCurveTo(sx(a) + 180, G - k + 230 + sway, sx(a) + 230, G - 6); } else c.quadraticCurveTo((sx(a) + sx(b)) / 2 + sway, G - k + 170, sx(b) - 60, G - k); c.stroke(); } }
}

/** A machine's head in the road. It notices. */
function fallen(f: Film, x: number, y: number, near: number) {
  const { c } = f; const R = 210;
  c.save(); c.translate(x, y - 128); c.rotate(-0.34);
  const hull = [-R * 1.9, -R * 1.5, R * 1.6, R * 1.1] as const;
  keep(f, 'head', hull, (h) => figure(h, hull, 3, { color: '#ffe0ad', x: 0.4, y: -1 }, (q) => {
    q.fillStyle = '#16272e'; q.beginPath(); q.roundRect(-R * 1.15, -R * 0.86, R * 2.3, R * 1.7, R * 0.68); q.fill();
    q.beginPath(); q.roundRect(-R * 1.36, -R * 0.36, R * 0.4, R * 0.72, R * 0.12); q.fill();
    q.strokeStyle = '#16272e'; q.lineWidth = 12; q.lineCap = 'round'; q.beginPath(); q.moveTo(-R * 0.6, -R * 0.8); q.lineTo(-R * 0.85, -R * 1.32); q.stroke();
    for (let i = 0; i < 6; i += 1) { q.lineWidth = 7 + 5 * hash(i); q.beginPath(); q.moveTo(-R * 1.0, R * (0.1 + i * 0.1)); q.quadraticCurveTo(-R * 1.6, R * (0.1 + i * 0.12), -R * (1.5 + 0.35 * hash(i + 2)), R * 0.9); q.stroke(); }
  }));
  c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-R * 0.72, -R * 0.84); c.lineTo(-R * 0.62, R * 0.8); c.moveTo(-R * 1.1, R * 0.34); c.lineTo(-R * 0.68, R * 0.34); c.stroke();
  c.fillStyle = 'rgba(60,96,78,0.55)'; for (let i = 0; i < 26; i += 1) { c.beginPath(); c.ellipse(-R * 0.9 + R * 1.5 * hash(i), -R * (0.8 - 0.14 * hash(i + 3)), 12 + 16 * hash(i + 1), 6 + 5 * hash(i + 2), 0, 0, TAU); c.fill(); }
  const on = near * (0.3 + 0.35 * noise(f.n * 9)) * (noise(f.n * 2.7) > 0.25 ? 1 : 0.3);
  lens(f, R * 0.26, 0, R * 0.62, { color: '#ff3a26', on, open: 0.16 + 0.34 * near, metal: '#24353b', shine: '#cfe0dc', shineA: 0.75 });
  if (on > 0.02) glow(f, R * 0.26, 0, R * 1.1, '#ff3a26', on * 0.5, true);
  c.restore();
}

/** Nobody told the traffic light. */
function crossing(f: Film, x: number, G: number, street: number, wet: number) {
  const { c } = f;
  c.fillStyle = 'rgba(214,214,190,0.2)'; for (let i = 0; i < 7; i += 1) { const y = G + 18 + i * 13 + i * i * 1.1; c.beginPath(); c.moveTo(x - 76 - i * 7, y); c.lineTo(x + 60 - i * 7, y); c.lineTo(x + 58 - i * 8, y + 7 + i); c.lineTo(x - 80 - i * 8, y + 7 + i); c.fill(); }
  const go = street > (HOLD[0] + HOLD[1]) / 2 + 0.02;
  // Its colour on the wet road, broken up by the rain.
  if (wet > 0.02) emit(f, (q) => { const m = q.globalAlpha; q.fillStyle = go ? '#4fe39a' : '#ff4433'; for (let i = 0; i < 26; i += 1) { const w = (46 - i) * (0.35 + 0.9 * noise(f.n * 2.2 + i * 5)); q.globalAlpha = m * wet * 0.5 * (1 - i / 28) * (0.35 + 0.65 * noise(f.n * 3 + i * 9)); q.fillRect(x - 12 - w / 2 + (noise(f.n * 1.7 + i * 3) - 0.5) * 16, G + 26 + i * 7.2, w, 3.4); } q.globalAlpha = m; }, 0.6);
  c.save(); c.translate(x + 96, G + 16);
  keep(f, 'signal', [-150, -460, 60, 20], (h) => figure(h, [-150, -460, 60, 20], 2.4, DAWN.light, (q) => {
    q.fillStyle = '#0d1b22'; q.fillRect(-6, -430, 12, 446); q.fillRect(-104, -424, 110, 9);
    q.beginPath(); q.roundRect(-132, -424, 48, 122, 9); q.fill(); for (const y of [-414, -376, -338]) { q.beginPath(); q.moveTo(-134, y - 4); q.lineTo(-76, y - 8); q.lineTo(-76, y); q.fill(); }
    q.beginPath(); q.roundRect(-26, -212, 40, 56, 6); q.fill();
  }));
  const bulb = (bx: number, y: number, r: number, color: string, lit: boolean) => { c.fillStyle = lit ? color : 'rgba(0,0,0,0.45)'; if (lit) { emit(f, (q) => { q.fillStyle = color; q.beginPath(); q.arc(bx, y, r, 0, TAU); q.fill(); }); glow(f, bx, y, r * 9, color, 0.55, true); } else { c.beginPath(); c.arc(bx, y, r, 0, TAU); c.fill(); } };
  bulb(-108, -400, 13, '#ff4433', !go); bulb(-108, -363, 13, '#ffb13d', false); bulb(-108, -326, 13, '#4fe39a', go);
  bulb(-6, -196, 9, '#ff4433', !go); bulb(-6, -172, 9, '#4fe39a', go);
  c.restore();
}

/** Under the road, seen in section while the visitor goes down. */
function under(f: Film, sx: (x: number) => number, wide: number, G: number) {
  const { c } = f;
  c.lineCap = 'round';
  for (let i = 0; i < 5; i += 1) { const y = G + 300 + i * 74; c.strokeStyle = i % 2 ? '#0d1a20' : '#132730'; c.lineWidth = 12 + 16 * hash(i + 2); c.beginPath(); c.moveTo(-20, y); c.lineTo(wide + 20, y); c.stroke(); c.strokeStyle = 'rgba(255,224,170,0.07)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-20, y - 7 - 6 * hash(i + 2)); c.lineTo(wide + 20, y - 7 - 6 * hash(i + 2)); c.stroke(); for (let k = 0; k < 9; k += 1) { const x = sx(ROAD - 1500 + k * 420 + i * 130); c.fillStyle = '#16303a'; c.fillRect(x, y - 17, 16, 34); } }
}

/** The way down. Somebody has kept the sign working. */
function station(f: Film, s: Set, x: number, G: number) {
  const { c } = f;
  // The shaft in section: a tiled back wall lit from below, and steps cut into the dark.
  const pit = () => { c.beginPath(); c.moveTo(x, G + 26); c.lineTo(x + 590, G + 26); c.lineTo(x + 590, G + 640); c.lineTo(x, G + 640); c.closePath(); };
  solid(f, (q) => { q.fillStyle = '#05090c'; q.fillRect(x, G + 26, 590, 620); });
  c.save(); pit(); c.clip();
  const wall = c.createLinearGradient(x + 80, G + 40, x + 540, G + 470); wall.addColorStop(0, '#16242a'); wall.addColorStop(0.45, '#4a3624'); wall.addColorStop(1, '#d58a45');
  c.fillStyle = wall; c.fillRect(x, G + 26, 590, 620);
  c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 2; c.beginPath(); for (let k = 0; k < 24; k += 1) { const y = G + 26 + k * 26; c.moveTo(x, y); c.lineTo(x + 590, y); for (let i = 0; i < 12; i += 1) { const tx = x + i * 52 + (k % 2) * 26; c.moveTo(tx, y); c.lineTo(tx, y + 26); } } c.stroke();
  const shade = c.createLinearGradient(0, G + 26, 0, G + 150); shade.addColorStop(0, 'rgba(3,8,11,0.75)'); shade.addColorStop(1, 'rgba(3,8,11,0)'); c.fillStyle = shade; c.fillRect(x, G + 26, 590, 130);
  glow(f, x + 560, G + 420, 420, '#ffab5c', 0.6);
  c.fillStyle = '#060d11'; c.beginPath(); c.moveTo(x - 10, G + 700); c.lineTo(x - 10, G + 36); for (let i = 0; i < 19; i += 1) { c.lineTo(x + 10 + i * 31, G + 36 + i * 19.2); c.lineTo(x + 10 + (i + 1) * 31, G + 36 + i * 19.2); } c.lineTo(x + 640, G + 700); c.fill();
  for (let i = 0; i < 19; i += 1) { c.fillStyle = rgba('#ffc27a', 0.25 + (0.7 * i) / 19); c.fillRect(x + 10 + i * 31, G + 35 + i * 19.2, 31, 2.6); }
  c.restore();
  // Railings and the sign.
  c.save(); c.translate(x, G + 20);
  keep(f, 'rail', [-190, -430, 660, 30], (h) => figure(h, [-190, -430, 660, 30], 2.4, DAWN.light, (q) => {
    q.strokeStyle = '#0d1b22'; q.lineCap = 'round'; q.lineWidth = 8; q.beginPath(); q.moveTo(560, 8); q.lineTo(560, -92); q.lineTo(96, -92); q.stroke(); q.lineWidth = 4; for (let i = 0; i < 12; i += 1) { q.beginPath(); q.moveTo(120 + i * 40, 8); q.lineTo(120 + i * 40, -92); q.stroke(); }
    q.fillStyle = '#0d1b22'; q.fillRect(-122, -330, 13, 340); q.fillRect(334, -330, 13, 340);
  }));
  put(f, s.sign, -152, -400, 520, 150);
  const alive = noise(f.n * 8) > 0.16 ? 1 : 0.35;
  emit(f, (q) => { const m = q.globalAlpha; q.globalAlpha = m * alive; q.drawImage(s.signText, -152, -400, 520, 104); q.globalAlpha = m; }, 0.8);
  glow(f, 108, -348, 330, '#ffab5c', 0.28 * alive);
  c.restore();
}
