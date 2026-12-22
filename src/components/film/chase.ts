import { clamp, hash, lerp, noise, rgba, smooth, TAU } from '@/components/live/kit';
import { giantCel, k7Cel, personCel } from './actors';
import { claw, face, METAL, reachTo, shards } from './beast';
import { blend, bones, clip, keyed, person, POSES, SURVIVOR, Wardrobe, type Pose } from './body';
import { brushed, dab, wall } from './brush';
import { giant, k7, lens } from './cast';
import { beam, camera, io, kick, out, span, wash } from './shots';
import { cels, drift, emit, figure, glow, keep, paint, puff, put, solid, vapour, vignette, type Film, type Pic } from './stage';

/**
 * 13.27–18.57, two bars across the roofs. The run and the roll are recorded motion, the vault, slide and leap are keyed
 * on the same skeleton, and the ground under them is real: hands and feet land where the roof is.
 */
type P = readonly [number, number];
export const CHASE = { from: 13.27, vault: 14.24, slam: 14.72, slide: 15.27, leap: 15.92, touch: 17.0, stop: 18.02, to: 18.57 } as const;
const H = 290; const S = 150; const ROOF = 760; const LOWER = 84; const CYCLE = 640;

// Speed over time, integrated once, so every place on the roof can be named by when it is reached.
const STEP = 1 / 120;
const speed = (T: number) => (T < CHASE.leap ? 880 - 130 * Math.exp(-Math.pow((T - CHASE.slide) / 0.22, 2)) : T < CHASE.touch ? lerp(620, 560, span(CHASE.leap, CHASE.touch, T)) : T < 17.55 ? 700 : 700 * (1 - smooth(17.55, CHASE.stop, T)));
const track = (() => { const a: number[] = [0]; for (let T = CHASE.from; T < CHASE.to + 1; T += STEP) a.push(a[a.length - 1] + speed(T) * STEP); return a; })();
const xAt = (T: number) => { const k = Math.max(0, (T - CHASE.from) / STEP); const i = Math.min(track.length - 2, Math.floor(k)); return T < CHASE.from ? (T - CHASE.from) * 880 : lerp(track[i], track[i + 1], k - i); };
const EDGE = xAt(CHASE.leap) + 46; const FAR = xAt(CHASE.touch) - 70;
const BOX = { x: xAt(CHASE.vault) + 26, w: 150, h: 118 }; const PIPE = { x: xAt(CHASE.slide) + 40, y: 176 };
const roofAt = (x: number) => (x > (EDGE + FAR) / 2 ? ROOF + LOWER : ROOF);

/** Pose and height above the roof for the survivor. */
function runner(T: number): { pose: Pose; lift: number } {
  const x = xAt(T); const run = clip('run', x / CYCLE);
  if (T > 13.94 && T < 14.62) {
    const pose = keyed([[13.94, run], [14.08, POSES.push], [CHASE.vault - 0.03, POSES.vault, 0.8], [CHASE.vault + 0.06, POSES.vault], [14.42, POSES.vaultOut], [14.62, run]], T);
    const hand = -bones(pose).armN.end[1] * H;
    // While the hand is on the box, the hand decides how high the body is.
    const hold = smooth(14.1, CHASE.vault - 0.03, T) * (1 - smooth(CHASE.vault + 0.07, 14.4, T));
    const hop = Math.sin(span(14.02, 14.56, T) * Math.PI) * 104;
    return { pose, lift: lerp(hop, BOX.h + 12 - hand, hold) };
  }
  if (T > 14.94 && T < 15.66) return { pose: keyed([[14.94, run], [15.06, POSES.load], [15.17, POSES.slide, 0.8], [15.4, POSES.slide], [15.52, POSES.crouch], [15.66, run]], T), lift: 0 };
  if (T > 15.82 && T < CHASE.touch) {
    const pose = keyed([[15.82, run], [CHASE.leap, POSES.push], [16.18, POSES.leap, 0.8], [16.6, blend(POSES.leap, POSES.reach, 0.25)], [16.9, POSES.reach], [CHASE.touch, POSES.land, 1.6]], T);
    const u = span(CHASE.leap, CHASE.touch, T);
    return { pose, lift: u <= 0 ? 0 : 4 * u * (1 - u) * 176 - LOWER * (u > 0 ? 1 : 0) * u + LOWER * (xAt(T) > (EDGE + FAR) / 2 ? 1 : 0) };
  }
  if (T >= CHASE.touch && T < 17.62) return { pose: T < 17.08 ? POSES.land : blend(POSES.land, clip('roll', lerp(0.1, 0.86, span(17.08, 17.6, T))), span(17.08, 17.16, T)), lift: 0 };
  if (T >= 17.62) return { pose: keyed([[17.62, clip('roll', 0.87)], [17.78, POSES.crouch], [17.98, blend(POSES.load, POSES.look, 0.45)], [18.2, POSES.look]], T), lift: 0 };
  return { pose: run, lift: 0 };
}

interface Set { sky: Pic; block: Pic; unit: Pic; tank: Pic; aerial: Pic; stack: Pic; line: Pic; edgeA: Pic }
let set: Set | null = null;
export const chaseSets = {
  prepare: () => (set ??= build()),
  drop: () => { set = null; },
};
const RIM = '#ff9a5a';
function build(): Set {
  const marks = { dark: '#070203', light: '#ff7a3c', a: 0.2 };
  const sky = brushed(paint(2000, 1300, 0.5, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 1300); ([[0, '#0d0508'], [0.24, '#2b0a10'], [0.46, '#7a1a18'], [0.62, '#c93f22'], [0.74, '#f58a3e'], [1, '#ffb765']] as const).forEach(([k, v]) => g.addColorStop(k, v)); c.fillStyle = g; c.fillRect(0, 0, 2000, 1300);
    for (let i = 0; i < 26; i += 1) { const y = 120 + 760 * hash(i); c.fillStyle = `rgba(${i % 3 ? '20,6,10' : '255,140,80'},${0.05 + 0.1 * hash(i + 3)})`; c.beginPath(); c.ellipse(2000 * hash(i + 7), y, 260 + 420 * hash(i + 11), 16 + 46 * hash(i + 13), -0.05, 0, TAU); c.fill(); }
  }), [{ size: 150, angle: -0.06, vary: 0.2, cover: 0.9, a: 0.8, seed: 4 }, { size: 70, angle: -0.06, vary: 0.35, cover: 0.4, a: 0.7, seed: 9 }]);
  // The roof and the wall under it: 1200 wide, repeats.
  const block = brushed(paint(1200, 720, 0.9, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, '#26100e'); g.addColorStop(0.1, '#1a0a0a'); g.addColorStop(0.55, '#2a100d'); g.addColorStop(1, '#7a2a14'); c.fillStyle = g; c.fillRect(0, 0, 1200, 720);
    c.fillStyle = '#3a1712'; c.fillRect(0, 0, 1200, 30); c.fillStyle = '#0d0506'; c.fillRect(0, 30, 1200, 12);
    for (let col = 0; col < 10; col += 1) for (let row = 0; row < 4; row += 1) { const s = col * 7.3 + row * 3.1; const [x, y] = [34 + col * 118, 92 + row * 152]; c.fillStyle = hash(s) > 0.88 ? '#e8702e' : '#0c0506'; c.fillRect(x, y, 66, 96); c.fillStyle = rgba(RIM, 0.12 + 0.05 * row); c.fillRect(x - 6, y + 98, 78, 6); if (hash(s + 2) > 0.6) { c.strokeStyle = '#120708'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 33, y); c.lineTo(x + 33, y + 96); c.moveTo(x, y + 44); c.lineTo(x + 66, y + 44); c.stroke(); } }
    for (let i = 0; i < 40; i += 1) { c.fillStyle = `rgba(0,0,0,${0.08 + 0.14 * hash(i)})`; c.fillRect(1200 * hash(i + 2), 40, 8 + 40 * hash(i + 4), 500 * hash(i + 6)); }
  }), wall(80, 6), marks);
  const unit = brushed(paint(200, 150, 1.4, (c) => {
    c.translate(20, 20); c.fillStyle = '#4a2018'; c.beginPath(); c.roundRect(0, 0, BOX.w, 130, 8); c.fill(); c.fillStyle = '#1c0b0a'; c.beginPath(); c.arc(52, 66, 40, 0, TAU); c.fill(); c.strokeStyle = '#5a2a1e'; c.lineWidth = 5; for (let i = 0; i < 5; i += 1) { const a = i * 1.26; c.beginPath(); c.moveTo(52, 66); c.lineTo(52 + Math.cos(a) * 38, 66 + Math.sin(a) * 38); c.stroke(); }
    c.fillStyle = '#1c0b0a'; for (let i = 0; i < 6; i += 1) c.fillRect(104, 26 + i * 15, 34, 7); c.fillStyle = '#ffb173'; c.fillRect(2, 0, BOX.w - 4, 5);
  }), dab(34, 2), marks);
  const tank = brushed(paint(420, 640, 0.9, (c) => {
    c.strokeStyle = '#1a0a0a'; c.lineWidth = 15; c.beginPath(); for (const x of [80, 340]) { c.moveTo(x, 640); c.lineTo(x + (x < 200 ? 20 : -20), 280); } c.moveTo(80, 600); c.lineTo(320, 320); c.moveTo(340, 600); c.lineTo(100, 320); c.stroke();
    const g = c.createLinearGradient(50, 0, 370, 0); g.addColorStop(0, '#120606'); g.addColorStop(0.7, '#3d1812'); g.addColorStop(1, '#8a3a20'); c.fillStyle = g; c.fillRect(56, 80, 308, 214); c.beginPath(); c.moveTo(36, 88); c.lineTo(210, 6); c.lineTo(384, 88); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 6; for (const y of [130, 190, 250]) { c.beginPath(); c.moveTo(56, y); c.lineTo(364, y); c.stroke(); } c.lineWidth = 3; for (let x = 76; x < 360; x += 24) { c.beginPath(); c.moveTo(x, 84); c.lineTo(x, 292); c.stroke(); }
  }), wall(60, 8), marks);
  const aerial = brushed(paint(160, 420, 1, (c) => { c.strokeStyle = '#150808'; c.lineWidth = 9; c.beginPath(); c.moveTo(80, 420); c.lineTo(84, 20); c.stroke(); c.lineWidth = 6; for (const [y, w] of [[40, 40], [84, 58], [128, 70], [172, 44]] as const) { c.beginPath(); c.moveTo(82 - w, y); c.lineTo(82 + w, y + 8); c.stroke(); } }), dab(30, 4), marks);
  const stack = brushed(paint(300, 900, 0.7, (c) => { const g = c.createLinearGradient(0, 0, 300, 0); g.addColorStop(0, '#050203'); g.addColorStop(1, '#1d0b0a'); c.fillStyle = g; c.fillRect(40, 30, 220, 870); c.fillRect(20, 0, 260, 60); }), wall(110, 3));
  const line = paint(520, 230, 1, (c) => { c.strokeStyle = '#160808'; c.lineWidth = 9; c.beginPath(); c.moveTo(12, 230); c.lineTo(12, 20); c.moveTo(508, 230); c.lineTo(508, 20); c.stroke(); c.lineWidth = 2.5; c.beginPath(); c.moveTo(12, 24); c.quadraticCurveTo(260, 62, 508, 24); c.stroke(); });
  const edgeA = brushed(paint(330, 300, 0.9, (c) => { c.fillStyle = '#26100e'; c.beginPath(); c.moveTo(0, 0); c.lineTo(320, 0); c.lineTo(306, 60); c.lineTo(322, 120); c.lineTo(250, 170); c.lineTo(230, 240); c.lineTo(120, 224); c.lineTo(70, 286); c.lineTo(20, 200); c.closePath(); c.fill(); c.fillStyle = '#3a1712'; c.fillRect(0, 0, 320, 30); c.strokeStyle = '#120708'; c.lineWidth = 5; for (let i = 0; i < 6; i += 1) { c.beginPath(); c.moveTo(60 + i * 46, 190 + 40 * hash(i)); c.lineTo(66 + i * 50, 262 + 30 * hash(i + 2)); c.stroke(); } }), dab(44, 6), marks);
  return { sky, block, unit, tank, aerial, stack, line, edgeA };
}

const wardrobe = new Wardrobe(3);
const LOOK = { body: '#1c0508', tone: 0.13, accent: 1, light: { color: '#ffb27a', x: 0.75, y: -0.62, a: 1 } };
/** The scarf has to read against a red sky, so it is the one bright thing on the roof. */
const WEAR = { ...SURVIVOR, scarf: '#ff5a30' };

export function chase(f: Film, T: number, war: { far: Pic; mid: Pic }) {
  const s = chaseSets.prepare(); const { c, W } = f; const tall = W < 900;
  const x = xAt(T); const { pose, lift } = runner(T); const floor = roofAt(x); const y = floor - lift;
  const slow = smooth(CHASE.leap - 0.05, 16.15, T) * (1 - smooth(16.75, CHASE.touch, T));
  const meet = io(span(17.6, 18.12, T)); const dive = Math.pow(span(18.12, CHASE.to, T), 2.6);
  const headX = xAt(CHASE.stop) + (tall ? 350 : 560); const headY = lerp(ROOF + 760, ROOF - 190, out(span(17.42, 17.98, T)));
  const jolt = kick(T, CHASE.slam, 0.5) * 0.8 + kick(T, CHASE.leap + 0.04, 0.55) + kick(T, CHASE.touch, 0.3) * 0.45 + kick(T, 17.5, 0.5) * 0.5;
  const shake = 5 + jolt * 44;
  const zoom = (tall ? 0.92 : 1) * lerp(lerp(1.28, 1.5, slow), 1.12, meet) * (1 + dive * 10.6);
  const ahead = tall ? lerp(lerp(60, -34, slow), 190, meet) : lerp(lerp(210, 70, slow), 290, meet);
  const cx = lerp(x + ahead, headX, smooth(0, 0.5, dive)) + (noise(T * 31) - 0.5) * shake;
  const follow = lerp(ROOF, floor - lift * 0.75, 0.6);
  const cy = lerp(lerp(follow - (tall ? lerp(120, 215, slow) : 175), ROOF - 160, meet), headY, smooth(0, 0.5, dive)) + (noise(T * 35 + 7) - 0.5) * shake;
  const par = (k: number, draw: (left: number) => void) => { c.save(); c.translate(cx * (1 - k), (cy - 500) * (1 - k) * 0.8); draw(cx * k); c.restore(); };
  const wide = W / Math.min(zoom, 1) + 500;
  const strip = (pic: Pic, k: number, yy: number, w: number, h: number) => { const from = cx - wide / 2; let px = Math.floor((from - cx * (1 - k)) / w) * w; for (; px < from - cx * (1 - k) + wide; px += w) put(f, pic, px, yy, w + 1, h); };

  camera(f, cx, cy, zoom, () => {
    if (dive < 0.5) {
      c.drawImage(s.sky, cx - 1500, cy - 1000, 3000, 1950);
      // The moon has turned up for this.
      const [mx, my] = [cx + (tall ? 40 : 60) + (x - xAt(16.45)) * -0.06, cy - 130]; const R = tall ? 210 : 262;
      glow(f, mx, my, R * 2.2, '#ff5a30', 0.38);
      emit(f, (q) => { const g = q.createRadialGradient(mx + R * 0.3, my - R * 0.4, R * 0.1, mx, my, R); g.addColorStop(0, '#ffae84'); g.addColorStop(0.55, '#f9764a'); g.addColorStop(1, '#dd4526'); q.fillStyle = g; q.beginPath(); q.arc(mx, my, R, 0, TAU); q.fill(); }, 0.07);
      c.save(); c.beginPath(); c.arc(mx, my, R, 0, TAU); c.clip(); for (let i = 0; i < 11; i += 1) { c.fillStyle = `rgba(150,40,20,${0.12 + 0.12 * hash(i)})`; c.beginPath(); c.ellipse(mx + (hash(i + 2) - 0.5) * R * 1.6, my + (hash(i + 4) - 0.5) * R * 1.6, R * (0.08 + 0.2 * hash(i + 6)), R * (0.06 + 0.13 * hash(i + 8)), hash(i) * 3, 0, TAU); c.fill(); } c.restore();
      c.save(); c.translate(cx - W, cy - 640); drift(f, vapour('#1c070b', 9, 0.36), 60, 560, 40, 0.9, 2600); drift(f, vapour('#8a2a18', 3, 0.42), 420, 420, 80, 0.6, 2000, 500); c.restore();
      par(0.12, () => strip(war.far, 0.12, 330, 2600, 620));
      par(0.2, (left) => { for (const [gx, h, ph, d] of [[-420, 760, 0.4, 1], [560, 900, 1.8, -1]] as const) { c.save(); c.translate(left + gx + (T - 15.9) * 60 * d, 960); if (d < 0) c.scale(-1, 1); giantCel(f, `roofs-${gx}`, h, 12, (g, lag) => giant(g, h, ph + (T - lag) * 2.2, { body: '#5a1b17', light: { color: '#ff8a55', x: 0.7 * d, y: 0.4, a: 0.45 } }, { color: '#ff3524', on: 1, look: [0.4, 0.6] })); beam(f, h * 0.03, -h * 0.925, h * 1.2, 0.55 + Math.sin(T * 1.7 + gx) * 0.3, '#ff6a4a', 0.4); c.restore(); } });
      c.save(); c.translate(cx - W, cy - 500); drift(f, vapour('#8f2a1c', 6, 0.3), 120, 620, 70, 0.7, 2300, 700); drift(f, vapour('#b8431f', 6, 0.42), 520, 380, 110, 0.75, 2100); c.restore();
      par(0.42, () => strip(war.mid, 0.42, 420, 2600, 660));
      glow(f, (EDGE + FAR) / 2, ROOF + 520, 760, '#ff8a3c', 0.8); c.save(); c.translate(cx - W, 0); drift(f, vapour('#e8702e', 5, 0.44), ROOF + 60, 420, 90, 0.6, 1900, 300); c.restore();
      props(f, s, T, x, cx, wide);
      roofs(f, s, T, cx, wide);
    }
    pal(f, T, x, y, pose);
    const wind: P = [-speed(T) / H * (T > 17.05 && T < 17.6 ? 0.4 : 0.95), slow * 0.5 * (T < 16.4 ? 1 : -1.6)];
    if (dive < 0.75) { c.save(); c.translate(x, y); if (lift < 20) { c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(-10, 4 + lift, 110, 9, 0, 0, TAU); c.fill(); } personCel(f, 'roofs-hero', H, 24, (g, lag) => person(g, H, lag ? runner(T - lag).pose : pose, LOOK, WEAR, wardrobe, { wind, float: false })); c.restore(); }
    dust(f, T);
    slam(f, s, T);
    if (T > 17.3) {
      // It was on the other side the whole time.
      c.save(); c.translate(headX, headY);
      cels(f, 'roofs-face', 15, [-240, -200, 240, 320], (g) => face(g, 128, 1, [T < 18.0 ? -0.9 : lerp(-0.9, 0, smooth(18.0, 18.12, T)), 0.4])); c.restore();
      if (dive > 0.03) lens(f, headX + 2, headY + 3, 128, { color: '#ff2a1c', on: 1, open: lerp(0.82, 0.92, dive), metal: '#2c1210', shine: '#ff9a6a' });
      shards(f, 10, 70, T - 17.4, [headX, ROOF + 40], '#1a0908', '#ff9a5a', 0.8);
      if (dive < 0.3) put(f, s.block, headX - 260, ROOF + LOWER, 1200, 720);
    }
    for (let i = 0; i < 40; i += 1) { const ph = (hash(i) + T * (0.2 + 0.3 * hash(i + 3))) % 1; const px = cx - wide / 2 + ((hash(i + 80) * wide - x * 0.3 * (0.5 + hash(i))) % wide + wide) % wide; glow(f, px, cy + 560 - ph * 1200, 4 + 8 * hash(i + 5), '#ffa04a', (1 - ph) * 0.9, true); }
    // Things that go past close to the lens.
    if (T < 15.7) for (let i = 0; i < 7; i += 1) { const wx = 500 + i * 1180; const px = cx + (wx - cx) * 1.9; if (Math.abs(px - cx) > wide) continue; c.globalAlpha = 0.94; put(f, i % 2 ? s.aerial : s.stack, px, cy + (i % 2 ? 60 : 190), i % 2 ? 230 : 340, i % 2 ? 600 : 1000); c.globalAlpha = 1; }
  }, (noise(T * 2.1) - 0.5) * 0.016 + slow * -0.025);
  vignette(f, 0.55);
  wash(f, '#ffb27a', kick(T, CHASE.from, 0.3) * 0.7 + kick(T, CHASE.leap + 0.04, 0.22) * 0.35);
}

function roofs(f: Film, s: Set, T: number, cx: number, wide: number) {
  const { c } = f; const end = T > CHASE.leap ? EDGE - 240 : EDGE;
  const run = (from: number, to: number, y: number) => { c.save(); c.beginPath(); c.rect(from, y - 40, to - from, 1400); c.clip(); f.l.save(); for (let k = Math.floor((Math.max(from, cx - wide / 2) - from) / 1200); from + k * 1200 < Math.min(to, cx + wide / 2); k += 1) c.drawImage(s.block, from + k * 1200, y, 1201, 720); f.l.restore(); c.restore(); solid(f, (q) => { const g = q.globalAlpha; q.globalAlpha = 0; q.fillRect(from, y, to - from, 720); q.globalAlpha = g; }); c.strokeStyle = rgba('#ffb173', 0.75); c.lineWidth = 3.4; c.beginPath(); c.moveTo(from, y + 1); for (let q = from; q < to; q += 90) c.lineTo(q + 45, y + (hash(q) - 0.5) * 3); c.lineTo(to, y + 1); c.stroke(); };
  run(-1600, end, ROOF); run(FAR, FAR + 3600, ROOF + LOWER);
  // The end of the roof goes down with the hand on it.
  if (T > CHASE.leap) { const t = T - CHASE.leap; c.save(); c.translate(end, ROOF + 420 * t * t); c.rotate(0.34 * t + 0.3 * t * t); put(f, s.edgeA, 0, 0, 330, 300); c.restore(); }
}
function props(f: Film, s: Set, T: number, x: number, cx: number, wide: number) {
  const { c } = f; const near = (px: number, w = 400) => Math.abs(px - cx) < wide / 2 + w;
  if (near(560)) put(f, s.tank, 420, ROOF - 630, 420, 640);
  for (const px of [-300, 960, 1500, FAR + 260]) if (near(px)) put(f, s.aerial, px, roofAt(px) - 330, 130, 340);
  // Washing that nobody came back for.
  const wx = 1070; if (near(wx, 600)) { put(f, s.line, wx, ROOF - 226, 520, 230); cels(f, 'washing', 12, [wx, ROOF - 240, wx + 520, ROOF], (g) => figure(g, [wx, ROOF - 240, wx + 520, ROOF], 2, LOOK.light, (q) => { for (const [k, w, h, color] of [[0.18, 78, 96, '#5a4438'], [0.4, 54, 120, '#7a2a20'], [0.6, 88, 84, '#3a3a40'], [0.82, 50, 104, '#6a5a44']] as const) { const ax = wx + 520 * k; const ay = ROOF - 200 + 30 * Math.sin(k * Math.PI); const sway = Math.sin(f.n * 5 + k * 9) * 16 - 26; q.fillStyle = color; q.beginPath(); q.moveTo(ax - w / 2, ay); q.lineTo(ax + w / 2, ay + 2); q.quadraticCurveTo(ax + w / 2 + sway * 0.4, ay + h * 0.6, ax + w / 2 + sway, ay + h); q.lineTo(ax - w / 2 + sway, ay + h - 5); q.quadraticCurveTo(ax - w / 2 + sway * 0.3, ay + h * 0.5, ax - w / 2, ay); q.fill(); } })); }
  // Every dish on the roof turns to watch.
  for (const px of [240, 1330, 2060, FAR + 120, FAR + 520]) {
    if (!near(px)) continue; const base = roofAt(px); const a = Math.atan2(-120, x - px);
    c.save(); c.translate(px, base); keep(f, 'dish-post', [-14, -84, 14, 4], (g) => { g.c.strokeStyle = '#170909'; g.c.lineWidth = 8; g.c.beginPath(); g.c.moveTo(0, 4); g.c.lineTo(0, -80); g.c.stroke(); }); c.translate(0, -84); c.rotate(a);
    keep(f, 'dish', [-30, -60, 60, 60], (g) => figure(g, [-30, -60, 60, 60], 2.4, { color: RIM, x: 0.6, y: -0.8 }, (q) => { q.fillStyle = '#2a110e'; q.beginPath(); q.moveTo(16, -50); q.quadraticCurveTo(-26, 0, 16, 50); q.quadraticCurveTo(6, 0, 16, -50); q.fill(); q.strokeStyle = '#2a110e'; q.lineWidth = 4; q.beginPath(); q.moveTo(0, 0); q.lineTo(44, 0); q.stroke(); q.fillRect(38, -6, 14, 12); }));
    emit(f, (q) => { q.fillStyle = '#ff3524'; q.beginPath(); q.arc(50, 0, 5, 0, TAU); q.fill(); }); glow(f, 50, 0, 34, '#ff3524', 0.8, true); c.restore();
  }
  if (near(BOX.x)) { put(f, s.unit, BOX.x - 20, ROOF - BOX.h - 20, 200, 150); }
  if (near(PIPE.x, 700)) {
    c.save(); c.translate(PIPE.x, ROOF); const area = [-80, -PIPE.y - 130, 260, 12] as const;
    keep(f, 'pipe', area, (g) => figure(g, area, 3, LOOK.light, (q) => { q.fillStyle = '#2c120f'; q.fillRect(-34, -PIPE.y - 90, 20, 280); q.fillRect(214, -PIPE.y - 90, 20, 280); q.beginPath(); q.roundRect(-76, -PIPE.y - 84, 336, 84, 26); q.fill(); q.fillStyle = 'rgba(0,0,0,0.45)'; for (const k of [-20, 60, 140, 216]) q.fillRect(k, -PIPE.y - 88, 12, 92); q.fillStyle = 'rgba(255,150,90,0.25)'; q.fillRect(-70, -PIPE.y - 74, 324, 10); }), { strokes: dab(36, 5), marks: { dark: '#070203', light: '#ff7a3c', a: 0.2 } });
    const jet = noise(f.n * 5) * 0.6; const steam = puff('#7a3a28', '#ffd0a8'); for (let i = 0; i < 5; i += 1) { const k = (f.n * 1.4 + i / 5) % 1; c.globalAlpha = (1 - k) * 0.5 * (0.5 + jet); c.drawImage(steam, 180 + k * 60 - 40 * (0.5 + k), -PIPE.y - 80 - k * 170 - 40, 80 * (0.5 + k), 80 * (0.5 + k)); } c.globalAlpha = 1; c.restore();
  }
}
/** Dust from feet and landings. */
function dust(f: Film, T: number) {
  const { c } = f; const cloud = puff('#4a1c16', '#ffb07a');
  for (const [t0, n, r] of [[14.52, 7, 60], [15.12, 12, 70], [CHASE.leap - 0.02, 7, 60], [CHASE.touch, 16, 110], [17.62, 12, 80]] as const) {
    const t = T - t0; if (t < 0 || t > 0.9) continue; const x = xAt(t0); const y = roofAt(x + 5);
    for (let i = 0; i < n; i += 1) { const k = t / 0.9; const px = x + (hash(i + t0) - 0.35) * r * 4 * out(k) + 60 * k; const s = r * (0.35 + 0.8 * hash(i + 3)) * (0.4 + k); c.globalAlpha = 0.8 * (1 - k) * (1 - k); c.drawImage(cloud, px - s, y - s * 0.9 - 40 * k * hash(i + 5), s * 2, s * 1.6); } c.globalAlpha = 1;
  }
}
/** The hand: once too early, once exactly where the survivor was. */
function slam(f: Film, s: Set, T: number) {
  const { c } = f;
  for (const [t0, x, y] of [[CHASE.slam, xAt(CHASE.slam) - 330, ROOF], [CHASE.leap + 0.04, EDGE - 170, ROOF]] as const) {
    const t = T - t0; if (t < -0.3 || t > 1.5) continue;
    const down = t < 0 ? Math.pow(1 + t / 0.3, 3) : 1; const sink = t > 0 && t0 > 15 ? 420 * t * t : 0; const lift = t0 < 15 ? smooth(0.35, 1.1, t) : 0;
    const hy = lerp(y - 1150, y - 150, down) + sink - lift * 1100; const hx = x - 60 * (1 - down);
    if (t > 0) { const cloud = puff('#3a1512', '#ff9a5a'); for (let i = 0; i < 18; i += 1) { const k = t / 1.3; if (k > 1) break; const a = -Math.PI * hash(i + 2); const r = 90 + 130 * hash(i + 4); c.globalAlpha = 0.9 * (1 - k); c.drawImage(cloud, x + Math.cos(a) * 340 * out(k) - r, y + Math.sin(a) * 210 * out(k) - r, r * 2, r * 2); } c.globalAlpha = 1; }
    c.save(); reachTo(f, 'beast-fore', [hx - 360, hy - 900], [hx, hy], 330, 72, 84); c.translate(hx, hy); c.rotate(0.12); claw(f, 150, 0.15 + 0.3 * clamp(t * 4), { color: RIM, x: 0.8, y: -0.4, a: 1 }, METAL); c.restore();
    if (t > 0) { shards(f, 22, t0, clamp(t, 0, 1.4), [x + 40, y - 10], '#1d0a09', '#8a3a20', 0.75); for (let i = 0; i < 12; i += 1) { const a = -Math.PI * hash(i + 21); const v = 500 + 500 * hash(i + 23); glow(f, x + Math.cos(a) * v * t, y + Math.sin(a) * v * t + 900 * t * t, 8, '#ffc27a', clamp(1 - t * 1.4), true); } }
  }
}
/** K-7 has short legs and strong feelings about this. */
function pal(f: Film, T: number, x: number, y: number, pose: Pose) {
  const { c } = f; const look = { body: '#1c0508', light: { ...LOOK.light, a: 0.95 } };
  const held = smooth(15.72, 15.9, T) * (1 - smooth(16.98, 17.02, T));
  const own = Math.min(x - 185 + 26 * Math.sin(T * 9), T > 17.7 ? x - 118 : 1e9);
  if (held > 0.5) {
    const b = bones(pose); const [hx, hy] = [x + b.armF.end[0] * H, y + b.armF.end[1] * H];
    c.save(); c.translate(hx, hy + 8); c.rotate(0.95 + Math.sin(T * 13) * 0.16 - span(16.4, 17, T) * 0.7); c.translate(-S * 0.3, S * 0.74);
    k7Cel(f, 'roofs-k7-held', S, 20, (g, lag) => k7(g, S, (T - lag) * 34, look, { mood: 'scared', moving: 1, look: [0.6, 0.8], shade: 0.58 })); c.restore(); return;
  }
  let [px, py, spin, hop] = [own, roofAt(own), 0, 0];
  const over = (T - (CHASE.vault + 0.2)) / 0.42; if (Math.abs(over - 0.5) <= 0.5) hop = Math.sin(over * Math.PI) * 1.15;
  if (T >= 16.98) {
    // Let go at the landing: two bounces and a somersault.
    const t = T - 16.98; px = Math.min(lerp(x - 60, x - 118, clamp(t)), x - 60); py = roofAt(px + 400) ; hop = t < 0.34 ? Math.sin((t / 0.34) * Math.PI) * 0.7 : t < 0.6 ? Math.sin(((t - 0.34) / 0.26) * Math.PI) * 0.3 : 0; spin = clamp(t / 0.6) * TAU;
  }
  const going = T > 17.95 ? 0 : 1; const seen = T > 17.8;
  c.save(); c.translate(px, py); c.translate(0, -hop * S - S * 0.5); c.rotate(spin); c.translate(0, S * 0.5);
  if (!hop) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(0, 3, 62, 7, 0, 0, TAU); c.fill(); }
  k7Cel(f, 'roofs-k7', S, 15, (g, lag) => k7(g, S, (T - lag) * 34, look, { mood: 'scared', moving: going, look: seen ? [1, -0.6] : [Math.sin(T * 2.4) > 0 ? -0.9 : 0.9, -0.2], shade: 0.58 })); c.restore();
}
