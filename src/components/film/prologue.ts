import { clamp, hash, lerp, noise, smooth, TAU } from '@/components/live/kit';
import { INTRO as I } from '@/components/three/config';
import { giantCel, k7Cel, personCel, toasterCel, vacuumCel } from './actors';
import { dropBook, rise } from './beast';
import { blend, clip, CROWD, person, POSES, SURVIVOR, Wardrobe, type Bones, type Clothes, type Look } from './body';
import { brushed, dab, sweep, wall } from './brush';
import { giant, k7, lens, toaster, vacuum } from './cast';
import { chase, chaseSets } from './chase';
import { paintCar, paintCity, paintGround, paintPanes, paintRubble, type City } from './city';
import { entrance, nightSets, silence } from './night';
import { beam, black, camera, DISPLAY, io, kick, out, span, wash } from './shots';
import { at, cels, drift, emit, figure, glow, mix, paint, puff, put, sky, solid, vapour, vignette, type Film } from './stage';
import { screens } from './watchers';

/**
 * Why the world looks like this, in half a minute. Times are seconds on the opening timeline (three/config.ts INTRO),
 * so every cut sits on the music.
 *   a phone → a wall of eyes → out of the window → the street → the machine and its manual → the roofs → its eye
 *   → dark, rain, one person and one dead robot → another eye, being repaired → the morning after
 */
// ---------------------------------------------------------------------------------------------- sets
type Home = ReturnType<typeof buildHome>;
type Night = ReturnType<typeof buildCity>;
type War = ReturnType<typeof buildWar>;
type Shop = ReturnType<typeof buildShop>;
let home: Home | null = null; let night: Night | null = null; let war: War | null = null; let shop: Shop | null = null;
/** Go over a finished city with the brush. */
const painted = (city: City, size: number, seed: number, dark: string, light: string, a = 0.18): City => { brushed(city.body, wall(size, seed), { dark, light, a }); return city; };

function buildHome() {
  const terms = paint(600, 1200, 1, (c) => {
    c.fillStyle = '#e8eef3'; c.fillRect(0, 0, 600, 1200);
    c.fillStyle = '#9fb0bd'; for (let i = 0; i < 34; i += 1) { const y = 290 + i * 46; if (y > 880) break; c.fillRect(56, y, 300 + 190 * hash(i * 3.1), 14); }
  });
  const page = paint(600, 2400, 0.7, (c) => {
    c.fillStyle = '#e8eef3'; c.fillRect(0, 0, 600, 2400);
    for (let i = 0; i < 60; i += 1) { const y = 20 + i * 40; if (hash(i * 7.7) > 0.86) continue; c.fillStyle = hash(i * 9.1) > 0.9 ? '#5d7280' : '#a9b8c3'; c.fillRect(56, y, 250 + 238 * hash(i * 3.1), 13); }
  });
  const chrome = paint(600, 1200, 1, (c) => {
    c.fillStyle = '#e8eef3'; c.fillRect(0, 0, 600, 262); c.fillRect(0, 880, 600, 320);
    c.fillStyle = '#14222c'; c.font = `700 62px ${DISPLAY}`; c.fillText("We've updated", 56, 128); c.fillText('our terms', 56, 190);
    c.fillStyle = '#6d818f'; c.font = `500 30px ${DISPLAY}`; c.fillText('Page 1 of 4,812', 56, 238);
    c.fillStyle = '#1f6bff'; c.beginPath(); c.roundRect(48, 930, 504, 118, 59); c.fill();
    c.fillStyle = '#fff'; c.font = `700 54px ${DISPLAY}`; c.textAlign = 'center'; c.fillText('Accept all', 300, 1007);
    c.fillStyle = '#93a5b1'; c.font = `500 32px ${DISPLAY}`; c.fillText('Read them first', 300, 1112);
  });
  const thanks = paint(600, 1200, 1, (c) => {
    const g = c.createRadialGradient(300, 470, 40, 300, 500, 800); g.addColorStop(0, '#ff4a33'); g.addColorStop(0.5, '#c4131a'); g.addColorStop(1, '#4b0509');
    c.fillStyle = g; c.fillRect(0, 0, 600, 1200);
    c.fillStyle = '#1b0305'; c.beginPath(); c.arc(300, 470, 170, 0, TAU); c.fill();
    c.fillStyle = '#ff5a40'; c.beginPath(); c.arc(300, 470, 92, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(300, 470, 36, 0, TAU); c.fill();
    c.textAlign = 'center'; c.fillStyle = '#ffe9e2'; c.font = `700 78px ${DISPLAY}`; c.fillText('Thank you', 300, 800); c.font = `500 48px ${DISPLAY}`; c.fillText('for accepting.', 300, 862);
  });
  // The wall of the building, 7 x 12 flats, with a hole where our window is.
  const [px, py] = [1400, 900];
  const flats = (lit: string[], red: boolean) => paint(7 * px, 12 * py, 0.1, (c) => {
    for (let col = 0; col < 7; col += 1) for (let row = 0; row < 12; row += 1) {
      if (col === 3 && row === 4) continue;
      const s = col * 13.7 + row * 5.1;
      const [x, y] = [col * px + 140, row * py + 120];
      if (hash(s) > (red ? 0.94 : 0.74)) continue;
      const g = c.createLinearGradient(0, y, 0, y + 660); const tone = lit[Math.floor(hash(s + 1) * lit.length)];
      g.addColorStop(0, tone); g.addColorStop(1, mix(tone, '#101a22', 0.45)); c.fillStyle = g; c.fillRect(x, y, 1120, 660);
      if (hash(s + 2) > 0.45) { c.fillStyle = 'rgba(8,12,16,0.88)'; const hx = x + 260 + 600 * hash(s + 3); c.beginPath(); c.arc(hx, y + 330, 74, 0, TAU); c.fill(); c.beginPath(); c.ellipse(hx, y + 660, 190, 250, 0, Math.PI, TAU); c.fill(); }
      c.fillStyle = 'rgba(8,12,16,0.85)'; c.fillRect(x + 350, y, 26, 660);
    }
  });
  const facade = brushed(paint(7 * px, 12 * py, 0.12, (c) => {
    const g = c.createLinearGradient(0, 0, 7 * px, 12 * py); g.addColorStop(0, '#26333f'); g.addColorStop(1, '#0e161d');
    c.fillStyle = g; c.fillRect(0, 0, 7 * px, 12 * py);
    for (let i = 0; i < 90; i += 1) { c.fillStyle = `rgba(0,0,0,${0.05 + 0.1 * hash(i)})`; c.fillRect(7 * px * hash(i + 0.3), 12 * py * hash(i + 0.6), 60 + 200 * hash(i + 0.9), 900); }
    for (let row = 0; row <= 12; row += 1) { c.fillStyle = 'rgba(150,180,200,0.13)'; c.fillRect(0, row * py, 7 * px, 22); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, row * py + 22, 7 * px, 26); }
    for (let col = 0; col < 7; col += 1) for (let row = 0; row < 12; row += 1) { const [x, y] = [col * px + 140, row * py + 120]; c.fillStyle = '#0a1016'; c.fillRect(x - 26, y - 26, 1172, 712); c.fillStyle = '#121c25'; c.fillRect(x, y, 1120, 660); c.fillStyle = 'rgba(170,200,220,0.16)'; c.fillRect(x - 40, y + 690, 1200, 24); }
  }), wall(46, 2), { dark: '#060b0f', light: '#5f8197', a: 0.2 });
  facade.getContext('2d')!.clearRect(3 * px + 140, 4 * py + 120, 1120, 660);
  return { terms, page, chrome, thanks, facade, warmFlats: flats(WARM, false), redFlats: flats(RED, true) };
}
const WARM = ['#ffcf8f', '#ffb765', '#ffe3b8', '#9fd0ff'];
const RED = ['#ff3b2e', '#e0241d', '#ff6a45'];
function buildCity() {
  const nightFar = painted(paintCity({ w: 2700, h: 560, seed: 3, top: '#2b4256', fog: '#40596b', rim: '#9fc4dd', width: [50, 120], height: [180, 540], ruin: 0, cell: [11, 15], res: 0.8 }), 50, 3, '#16283a', '#9fc4dd');
  const nightMid = painted(paintCity({ w: 2700, h: 640, seed: 8, top: '#182838', fog: '#2a4152', rim: '#86aeca', width: [90, 190], height: [180, 600], ruin: 0, cell: [15, 21], clear: [1130, 1570] }), 70, 8, '#0c1620', '#86aeca');
  const nightNear = painted(paintCity({ w: 3000, h: 420, seed: 12, top: '#0b141c', fog: '#0a1219', rim: '#5f8197', width: [170, 330], height: [120, 400], ruin: 0, cell: [22, 30], res: 0.7 }), 80, 12, '#05090d', '#5f8197');
  const lamps = { far: [paintPanes(nightFar, 0.34, WARM, 0.8), paintPanes(nightFar, 0.4, RED, 0.8)], mid: [paintPanes(nightMid, 0.32, WARM), paintPanes(nightMid, 0.4, RED)], near: [paintPanes(nightNear, 0.2, WARM, 0.6), paintPanes(nightNear, 0.26, RED, 0.6)] };
  return { nightFar, nightMid, nightNear, lamps };
}
function buildWar() {
  const burntFar = painted(paintCity({ w: 2600, h: 620, seed: 21, top: '#5b2a22', fog: '#a3492b', rim: '#ffb36a', side: -1, width: [60, 140], height: [180, 600], ruin: 0.5, cell: [12, 17], res: 0.7 }), 80, 1, '#2a0c08', '#ffb36a', 0.2);
  const burnt = painted(paintCity({ w: 2600, h: 660, seed: 25, top: '#24110f', fog: '#6b2c1d', rim: '#ff9a52', side: -1, width: [120, 260], height: [200, 640], ruin: 0.75, cell: [18, 25], gap: 40 }), 90, 1, '#120706', '#ff9a52', 0.2);
  const fires = paintPanes(burnt, 0.12, ['#ff8a3a', '#ff5a2a', '#ffc070']);
  const warRoad = brushed(paintGround(2400, 200, '#0a0504', '#54241a', '#ff9a52', 5), sweep(110, 5), { dark: '#070302', light: '#ff9a52', a: 0.14 });
  const warRubble = brushed(paintRubble(2400, 130, 9, '#0c0605', '#ff9a52'), dab(40, 2));
  const heap = brushed(paintRubble(2400, 240, 9, '#0c0605', '#ff9a52'), dab(60, 4));
  const warCar = brushed(paintCar('#0d0706', '#ff9a52', 2), dab(30, 3));
  const nearRubble = paintRubble(2000, 260, 17, '#050303', '#5a2418', 0.12);
  return { burntFar, burnt, fires, warRoad, warRubble, heap, warCar, nearRubble };
}
function buildShop() {
  const room = brushed(paint(2400, 1000, 0.9, (c) => {
    const g = c.createRadialGradient(1170, 520, 60, 1170, 560, 1050);
    g.addColorStop(0, '#6e4526'); g.addColorStop(0.3, '#3d2a1e'); g.addColorStop(0.7, '#17171a'); g.addColorStop(1, '#0a0d11');
    c.fillStyle = g; c.fillRect(0, 0, 2400, 1000);
    c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 3; for (let x = 60; x < 2400; x += 118) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 870); c.stroke(); }
    for (let i = 0; i < 70; i += 1) { c.fillStyle = `rgba(0,0,0,${0.03 + 0.07 * hash(i)})`; c.fillRect(2400 * hash(i + 0.2), 800 * hash(i + 0.4), 30 + 160 * hash(i + 0.6), 8 + 60 * hash(i + 0.8)); }
    const ink = '#140e0b'; const edge = 'rgba(255,190,120,0.42)';
    // Tool board.
    c.fillStyle = '#2b1d14'; c.fillRect(1290, 240, 470, 230); c.strokeStyle = edge; c.lineWidth = 2; c.strokeRect(1290, 240, 470, 230);
    c.strokeStyle = ink; c.lineCap = 'round';
    ([[1330, 270, 150, 12], [1375, 268, 120, 16], [1420, 272, 170, 10], [1470, 270, 100, 20], [1525, 268, 140, 12]] as const).forEach(([x, y, h, w], i) => { c.lineWidth = w; c.beginPath(); c.moveTo(x, y + 14); c.lineTo(x, y + h); c.stroke(); c.fillStyle = ink; if (i % 2) { c.beginPath(); c.arc(x, y + h, w * 1.1, 0, TAU); c.fill(); } else c.fillRect(x - w * 1.4, y + 8, w * 2.8, 24); });
    c.lineWidth = 9; c.beginPath(); c.arc(1660, 352, 56, 0, TAU); c.stroke(); c.lineWidth = 4; for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; c.beginPath(); c.moveTo(1660, 352); c.lineTo(1660 + Math.cos(a) * 54, 352 + Math.sin(a) * 54); c.stroke(); }
    // Shelves with parts, and a row of eyes that did not make it.
    for (const [x, y, w] of [[1330, 190, 420], [1820, 330, 430], [1820, 480, 430], [70, 640, 210]] as const) {
      c.fillStyle = ink; c.fillRect(x, y, w, 14); c.fillStyle = edge; c.fillRect(x, y, w, 1.6);
      for (let px2 = x + 14; px2 < x + w - 30;) { const s = px2 * 0.37; const bw = 24 + 46 * hash(s); const bh = 24 + 62 * hash(s + 1); c.fillStyle = ink; if (hash(s + 2) > 0.6) { c.beginPath(); c.arc(px2 + bw / 2, y - bw / 2, bw / 2, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,190,120,0.3)'; c.lineWidth = 2; c.beginPath(); c.arc(px2 + bw / 2, y - bw / 2, bw / 4, 0, TAU); c.stroke(); } else { c.beginPath(); c.roundRect(px2, y - bh, bw, bh, 5); c.fill(); c.fillStyle = 'rgba(255,190,120,0.18)'; c.fillRect(px2, y - bh, bw, 2); } px2 += bw + 10 + 26 * hash(s + 3); }
    }
    // Cables.
    c.strokeStyle = '#0d0b0b'; for (let i = 0; i < 9; i += 1) { const x = 700 + i * 170; c.lineWidth = 3 + 5 * hash(i); c.beginPath(); c.moveTo(x, -10); c.quadraticCurveTo(x + 60 + 90 * hash(i + 3), 90 + 170 * hash(i + 5), x + 200 + 60 * hash(i + 7), -10); c.stroke(); }
    // Floor.
    const fl = c.createLinearGradient(0, 860, 0, 1000); fl.addColorStop(0, '#2a1b12'); fl.addColorStop(1, '#080707'); c.fillStyle = fl; c.fillRect(0, 860, 2400, 140);
    const spot = c.createRadialGradient(1170, 900, 20, 1170, 900, 620); spot.addColorStop(0, 'rgba(255,170,90,0.3)'); spot.addColorStop(1, 'rgba(255,170,90,0)'); c.save(); c.translate(0, 900); c.scale(1, 0.16); c.translate(0, -900); c.fillStyle = spot; c.fillRect(300, 300, 1800, 1300); c.restore();
  }), [{ size: 110, angle: 1.3, vary: 0.7, cover: 0.35, a: 0.6, seed: 5 }, { size: 46, angle: 1.3, vary: 0.9, cover: 0.2, a: 0.6, seed: 8 }], { dark: '#070605', light: '#ffb873', a: 0.13, size: 170 });
  {
    const c = room.getContext('2d')!;
    // Window: open to the city, drawn live.
    c.clearRect(330, 170, 400, 370);
    c.strokeStyle = '#0d0c0d'; c.lineWidth = 22; c.strokeRect(330, 170, 400, 370); c.lineWidth = 10; c.beginPath(); c.moveTo(530, 170); c.lineTo(530, 540); c.moveTo(330, 350); c.lineTo(730, 350); c.stroke();
    c.fillStyle = '#15100d'; c.fillRect(300, 540, 460, 26);
  }
  const bench = brushed(paint(1100, 260, 1, (c) => {
    c.fillStyle = '#1c120c'; c.fillRect(0, 20, 1100, 26); c.fillRect(60, 40, 34, 220); c.fillRect(1000, 40, 34, 220); c.fillRect(60, 130, 960, 14);
    const g = c.createLinearGradient(0, 0, 1100, 0); g.addColorStop(0, 'rgba(255,190,120,0.1)'); g.addColorStop(0.32, 'rgba(255,214,160,0.95)'); g.addColorStop(1, 'rgba(255,190,120,0.08)'); c.fillStyle = g; c.fillRect(0, 18, 1100, 4);
    c.fillStyle = '#120c09'; ([[610, 0, 60, 20], [690, -4, 26, 24], [760, 6, 90, 14], [900, -10, 46, 30]] as const).forEach(([x, y, w, h]) => { c.fillRect(x, y, w, h); });
  }), sweep(50, 4), { dark: '#080504', light: '#ffc27a', a: 0.12 });
  const dawn = painted(paintCity({ w: 1200, h: 460, seed: 33, top: '#2d4654', fog: '#7d9aa3', rim: '#d7e6e6', side: -1, width: [50, 120], height: [120, 420], ruin: 0.8, cell: [12, 16], res: 0.8 }), 60, 7, '#1f3642', '#e8e2c8');
  return { room, bench, dawn };
}
/**
 * Paint the sets ahead of time, one step at a time so the page stays responsive; `drop` frees them after the opening.
 */
export const prologueSets = {
  steps: [() => { home ??= buildHome(); }, () => { night ??= buildCity(); }, () => { war ??= buildWar(); }, () => { shop ??= buildShop(); }, () => { chaseSets.prepare(); }, () => { nightSets.prepare(); }] as readonly (() => void)[],
  prepare: () => { for (const step of prologueSets.steps) step(); },
  drop: () => { home = null; night = null; war = null; shop = null; chaseSets.drop(); nightSets.drop(); dropBook(); },
};

// --------------------------------------------------------------------------------------------- shots
const HOME = 0.047;
const WAR: Look = { body: '#1c0906', tone: 0.24, accent: 1, light: { color: '#ffa65e', x: 0.75, y: 0.5 } };

/** From the phone in someone's hand to the whole city, in one pull back. */
function pullBack(f: Film, s: Home & Night, T: number) {
  const { c, W } = f;
  // Two moves: back to where whoever is holding the phone has a wall of screens in front of them, then out of the window.
  const back = io(span(2.72, 3.75, T)); const pull = io(span(4.85, 6.75, T));
  const near = Math.min(7.6, W / 76);
  const S = Math.exp(lerp(lerp(Math.log(near * (1 - 0.05 * span(0, 2.65, T))), Math.log(1.34 - 0.1 * span(3.4, 5, T)), back), Math.log(HOME), pull)) * (1 - 0.05 * span(6.7, 7.9, T));
  const z = 1 - HOME / S;
  const turned = T >= 2.65;
  const wave = Math.pow(span(5.5, 7.55, T), 1.7) * (W * 0.75 + 500);
  const dive = Math.pow(span(7.42, 7.96, T), 2.4);
  const hold = back * (1 - pull);
  const fy = lerp(462, 560, smooth(0, 1, pull)) + dive * 260;
  const lit = (x: CanvasRenderingContext2D, draw: () => void, red: () => void, cx: number, cy: number, k: number) => {
    // The change spreads out from one window.
    if (wave <= 0) { draw(); return; }
    x.save(); x.beginPath(); x.rect(-1e5, -1e5, 2e5, 2e5); x.arc(cx, cy, wave / k, 0, TAU, true); x.clip(); draw(); x.restore();
    x.save(); x.beginPath(); x.arc(cx, cy, wave / k, 0, TAU); x.clip(); red(); x.restore();
  };
  const heat = smooth(5.9, 7.7, T);
  // From inside, and from close outside, the house hides the city.
  if (S * 4900 < W / 2 + 80 || S * 4050 < fy + 80) {
    sky(f, [[0, mix('#0a1522', '#1a0a10', heat)], [0.4, mix('#1c3348', '#4a1719', heat)], [0.62, mix('#47667c', '#a8382a', heat)], [1, '#20303c']]);
    drift(f, vapour('#5f7d92', 2), 120, 420, 14, 0.4 * (1 - heat)); drift(f, vapour('#d6452f', 4), 160, 460, 22, 0.5 * heat);
    const layer = (d: number, body: typeof s.nightFar, lamps: HTMLCanvasElement[], base: number, a = 1) => {
      if (d - z <= 0.03) return;
      const k = d / (d - z);
      if (k > 14) return;
      const m = c.globalAlpha; c.globalAlpha = m * a * (d < 1 ? smooth(9, 3, k) : 1);
      at(f, W / 2, fy, k * (1 + dive * (1.6 / d)), () => {
        const [x, y] = [-body.w / 2, base - body.h - 560];
        put(f, body.body, x, y, body.w, body.h);
        emit(f, (q) => { const g = q.globalAlpha; q.globalAlpha = g * 0.9; lit(q, () => q.drawImage(lamps[0], x, y, body.w, body.h), () => q.drawImage(lamps[1], x, y, body.w, body.h), 0, 0, k); q.globalAlpha = g; }, 0.7);
      });
      c.globalAlpha = m;
    };
    layer(2.6, s.nightFar, s.lamps.far, 870);
    // They were behind the skyline the whole time.
    const k2 = 2 / (2 - z);
    ([[-0.33, 740, 6.64], [0.34, 800, 6.97], [0.04, 660, 7.3]] as const).forEach(([gx, H, beat], i) => {
      const up = out(span(beat - 0.75, beat + 0.15, T));
      if (up <= 0) return;
      at(f, W / 2 + gx * Math.min(W, 1700) * k2 * (1 + dive), fy + 330 * k2 + (1 - up) * H * 0.9, k2 * (1 + dive * 0.9), () => {
        const on = T > beat ? (T < beat + 0.12 ? 0.4 + 0.6 * Math.round(noise(T * 60)) : 1) : 0;
        giantCel(f, `rise-${i}`, H, 12, (g) => giant(g, H, 0.5 + i, { body: mix('#152330', '#2a0e13', heat), light: { color: heat > 0.5 ? '#ff7a55' : '#8fb4cc', x: 0, y: 0.6, a: 0.8 } }, { color: '#ff3524', on, look: [-gx, 0.4] }, { moving: 0.35 }));
        if (on) beam(f, H * 0.03, -H * 0.925, H * 1.5, 1.2 - gx * 2 + Math.sin(f.n * 0.8 + i) * 0.35, '#ff4a35', 0.3 * on);
      });
    });
    drift(f, vapour(heat > 0.5 ? '#b3402f' : '#4d6a7d', 6), 470, 300, 30, 0.55);
    layer(1.55, s.nightMid, s.lamps.mid, 950);
  }
  // Home.
  at(f, W / 2 - 70 * S * hold, fy + 52 * S * hold, S * (1 + dive * 1.6), () => {
    if (S > 0.3) room(f, s, T, turned, (S * 7.6) / near);
    const [x, y] = [-3 * 1400 - 700, -4 * 900 - 450];
    if (S < 2.2) {
      if (S <= 0.3) solid(f, (q) => { q.fillStyle = turned ? '#c22a1c' : '#ffc07a'; q.fillRect(-560, -330, 1120, 660); });
      solid(f, (q) => { q.fillStyle = '#0c141b'; q.fillRect(x, y + 10790, 9800, 6000); });
      put(f, s.facade, x, y, 9800, 10800);
      emit(f, (q) => lit(q, () => q.drawImage(s.warmFlats, x, y, 9800, 10800), () => q.drawImage(s.redFlats, x, y, 9800, 10800), 0, 0, S), 0.3);
      if (S <= 0.3) emit(f, (q) => { q.fillStyle = 'rgba(255,52,34,0.95)'; q.fillRect(-560, -330, 1120, 660); }, 1);
    }
  });
  if (wave > 0 && wave < W) { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(255,70,45,${0.5 * (1 - wave / W)})`; c.lineWidth = 10 + wave * 0.05; c.beginPath(); c.arc(W / 2, fy, wave, 0, TAU); c.stroke(); c.restore(); }
  if (S < 1 && 0.62 - z > 0.03) {
    const k = 0.62 / (0.62 - z);
    if (k < 9) { c.globalAlpha = smooth(9, 3, k); at(f, W / 2, fy, k * (1 + dive * 2.4), () => { const n = s.nightNear; put(f, n.body, -n.w / 2, 90, n.w, n.h); emit(f, (q) => lit(q, () => q.drawImage(s.lamps.near[0], -n.w / 2, 90, n.w, n.h), () => q.drawImage(s.lamps.near[1], -n.w / 2, 90, n.w, n.h), 0, 0, k)); }); c.globalAlpha = 1; }
  }
  vignette(f, 0.55);
  // Before the tap there is only the light of the screen.
  black(f, 1 - smooth(0.15, 1.1, T));
}

/** The flat. Units: the phone is 50 x 100 and sits on 0,0. */
function room(f: Film, s: Home, T: number, turned: boolean, S: number) {
  const { c } = f;
  const glare = turned ? '#ff4a33' : '#cfe4f5';
  const flash = kick(T, 2.65, 0.7);
  if (S < 7) {
    solid(f, (q) => { const g = q.createLinearGradient(-560, -330, 560, 330); g.addColorStop(0, '#4b3a30'); g.addColorStop(0.45, '#2b2a30'); g.addColorStop(1, '#141920'); q.fillStyle = g; q.fillRect(-600, -340, 1200, 690); q.fillStyle = '#0f1317'; q.fillRect(-600, 268, 1200, 90); });
    // One lamp, and every screen they own.
    glow(f, -400, -120, 420, '#ffb765', 0.55 * (1 - smooth(3.1, 4, T)));
    screens(f, T - 2.65, [145, -28], smooth(4.62, 4.7, T));
    // The first one to switch sides.
    const eye = turned && T > 3.05;
    c.save(); c.translate(-300, 300); vacuumCel(f, 'home-vacuum', 66, 8, (g) => vacuum(g, 66, { body: '#0c1013', light: { color: '#ffce8f', x: -0.6, y: -1 } }, { eye: eye ? '#ff3524' : '#6fe0a0' })); c.restore();
    // Couch.
    solid(f, (q) => { q.fillStyle = '#1b2229'; q.beginPath(); q.roundRect(-170, 128, 700, 260, 34); q.fill(); q.fillStyle = 'rgba(255,190,120,0.16)'; q.fillRect(-150, 128, 640, 3); });
  } else solid(f, (q) => { q.fillStyle = '#0a0d11'; q.fillRect(-300, -300, 600, 600); });
  // Phone.
  glow(f, 0, 0, 190, glare, (0.3 + 0.5 * flash) * (S > 0.6 ? 1 : 0.6));
  solid(f, (q) => { q.fillStyle = '#05070a'; q.beginPath(); q.roundRect(-27.5, -53, 55, 106, 7); q.fill(); });
  c.save(); c.beginPath(); c.roundRect(-25, -50, 50, 100, 5); c.clip();
  if (turned) emit(f, (q) => { q.save(); q.beginPath(); q.roundRect(-25, -50, 50, 100, 5); q.clip(); q.drawImage(s.thanks, -25, -50, 50, 100); q.restore(); }, 0.32);
  else {
    const flick = T * 1.4 + 2.2 * smooth(0.5, 1.7, T) * T;
    const scroll = (flick * 90) % 98;
    emit(f, (q) => { q.save(); q.beginPath(); q.roundRect(-25, -50, 50, 100, 5); q.clip(); const m = q.globalAlpha; q.globalAlpha = m * 0.92; q.drawImage(s.page, -25, -28 - scroll, 50, 200); q.drawImage(s.chrome, -25, -50, 50, 100); q.globalAlpha = m; q.restore(); }, 0.2);
    const press = smooth(2.5, 2.64, T); if (press > 0) { c.fillStyle = `rgba(10,40,120,${0.45 * press})`; c.beginPath(); c.roundRect(-21, 27.5, 42, 9.8, 4.9); c.fill(); }
  }
  c.restore();
  if (flash > 0.02) glow(f, 0, 32, 120, '#ff6a4a', flash, true);
  // The hand that did it.
  const skin = turned ? '#3a1613' : '#1f2a34'; const nail = turned ? '#8a3a2c' : '#5b7386';
  const tipX = lerp(lerp(17, 14, smooth(0.5, 1.7, T)), 4, smooth(1.9, 2.45, T)) + smooth(2.9, 3.4, T) * 12;
  const tipY = lerp(12 + Math.sin(T * 7) * 6 * (1 - smooth(1.6, 2.1, T)), 33, smooth(1.9, 2.5, T)) - Math.sin(span(2.38, 2.66, T) * Math.PI) * 4 + smooth(2.9, 3.4, T) * 6;
  const lit = { color: glare, x: -1, y: -0.55, a: 0.9 };
  cels(f, 'hand', S > 5 ? 24 : 12, [-60, -30, 140, 160], (g) => {
  figure(g, [-60, -30, 140, 160], 0.75, { ...lit, x: 1, y: -0.2 }, (q) => {
    q.lineCap = 'round'; q.strokeStyle = skin; for (const [y, k] of [[-6, 5], [7, 6], [20, 6], [32, 4]] as const) { q.lineWidth = 10.6; q.beginPath(); q.moveTo(-40, y + 6); q.lineTo(-29 + k * 0.6, y); q.stroke(); }
    q.strokeStyle = nail; q.lineWidth = 3.2; for (const [y, k] of [[-6, 5], [7, 6], [20, 6], [32, 4]] as const) { q.beginPath(); q.moveTo(-31 + k * 0.6, y - 1.6); q.lineTo(-28.6 + k * 0.6, y - 2.2); q.stroke(); }
  }, 0.4);
  figure(g, [-60, -30, 140, 160], 0.75, lit, (q) => {
    q.lineCap = 'round'; q.lineJoin = 'round'; q.strokeStyle = skin;
    q.fillStyle = skin; q.beginPath(); q.moveTo(26, 62); q.quadraticCurveTo(30, 28, 50, 30); q.quadraticCurveTo(74, 62, 92, 150); q.lineTo(8, 150); q.quadraticCurveTo(4, 78, 26, 62); q.fill();
    q.lineWidth = 14; q.beginPath(); q.moveTo(48, 54); q.quadraticCurveTo(lerp(50, tipX, 0.45) + 9, lerp(52, tipY, 0.4) - 3, tipX + 6, tipY + 3); q.stroke();
    q.lineWidth = 11; q.beginPath(); q.moveTo(tipX + 8, tipY + 2.5); q.lineTo(tipX + 1.5, tipY + 3.2); q.stroke();
    // The cuff, the creases at the joints, the nail.
    q.fillStyle = turned ? '#1c0a0a' : '#111920'; q.beginPath(); q.moveTo(18, 96); q.quadraticCurveTo(46, 84, 72, 92); q.lineTo(100, 160); q.lineTo(2, 160); q.fill(); q.strokeStyle = 'rgba(0,0,0,0.35)'; q.lineWidth = 1; q.beginPath(); q.moveTo(tipX + 13, tipY - 1.5); q.quadraticCurveTo(tipX + 15, tipY + 3, tipX + 13, tipY + 8); q.moveTo(36, 44); q.quadraticCurveTo(42, 52, 40, 62); q.stroke();
    q.strokeStyle = nail; q.lineWidth = 3.6; q.beginPath(); q.moveTo(tipX + 0.5, tipY + 0.4); q.lineTo(tipX + 4, tipY - 0.4); q.stroke();
  }, 0.4);
  });
  // Head and shoulders of whoever is holding it.
  if (S < 6.4) {
    c.globalAlpha = smooth(6.4, 4.6, S);
    cels(f, 'holder', 8, [-120, -190, 380, 410], (g) => figure(g, [-120, -190, 380, 410], 2.1, { color: glare, x: lerp(-1, 0.25, smooth(3.2, 3.9, T)), y: lerp(-0.1, -1, smooth(3.2, 3.9, T)), a: 0.75 + 0.25 * flash }, (q) => {
      q.fillStyle = '#0b0f14';
      q.beginPath(); q.moveTo(-60, 400); q.quadraticCurveTo(-58, 158, 56, 112); q.quadraticCurveTo(96, 96, 98, 44); q.lineTo(192, 44); q.quadraticCurveTo(196, 98, 250, 116); q.quadraticCurveTo(350, 156, 350, 400); q.fill();
      q.beginPath(); q.ellipse(145, -28, 68, 88, 0, 0, TAU); q.fill(); q.beginPath(); q.ellipse(76, -20, 9, 20, 0.15, 0, TAU); q.fill(); q.beginPath(); q.ellipse(214, -20, 9, 20, -0.15, 0, TAU); q.fill();
      q.beginPath(); q.moveTo(72, -20); q.bezierCurveTo(58, -120, 96, -146, 150, -142); q.bezierCurveTo(204, -146, 232, -108, 217, -16); q.quadraticCurveTo(206, 40, 178, 30); q.lineTo(112, 30); q.quadraticCurveTo(82, 34, 72, -20); q.fill();
// Bed hair.
      for (let k = 0; k < 15; k += 1) { const u = k / 14; const [a, l] = [lerp(-3.3, 0.12, u), 14 + 20 * hash(k * 1.9) * Math.sin(u * Math.PI)]; const [x, y] = [146 + Math.cos(a) * 66, -58 + Math.sin(a) * 78]; const lean = a + 0.5 - 0.9 * hash(k + 4); q.beginPath(); q.moveTo(x + Math.sin(a) * 13, y - Math.cos(a) * 13); q.quadraticCurveTo(x + Math.cos(a) * l * 0.7, y + Math.sin(a) * l * 0.7, x + Math.cos(lean) * l * 1.25, y + Math.sin(lean) * l * 1.25); q.quadraticCurveTo(x + Math.cos(a) * l * 0.3, y + Math.sin(a) * l * 0.3, x - Math.sin(a) * 13, y + Math.cos(a) * 13); q.lineTo(146, -50); q.fill(); }
      // Hoodie: seams and the hood lying on the shoulders.
      q.fillStyle = '#131a21'; q.beginPath(); q.moveTo(46, 122); q.quadraticCurveTo(145, 60, 250, 122); q.quadraticCurveTo(222, 208, 146, 214); q.quadraticCurveTo(70, 206, 46, 122); q.fill(); q.strokeStyle = 'rgba(0,0,0,0.5)'; q.lineWidth = 3; q.beginPath(); q.moveTo(74, 128); q.quadraticCurveTo(146, 172, 222, 128); q.moveTo(-6, 176); q.quadraticCurveTo(12, 270, 6, 400); q.moveTo(296, 176); q.quadraticCurveTo(280, 270, 286, 400); q.stroke();
    }, 0.35));
    c.globalAlpha = 1;
  }
  // Window frame and curtains.
  if (S < 1.16) solid(f, (q) => {
    q.fillStyle = '#0a1016'; q.fillRect(-196, -340, 18, 690);
    for (const side of [-1, 1]) { q.fillStyle = side < 0 ? '#29303a' : '#1a2129'; q.beginPath(); q.moveTo(side * 600, -340); q.lineTo(side * 500, -340); q.quadraticCurveTo(side * 470, 0, side * 520, 350); q.lineTo(side * 600, 350); q.fill(); }
  });
}

const CAST = { chair: new Wardrobe(2), survivor: new Wardrobe(6) };
/** One second of a run is this many turns of the clip. */
const PACE = 1.42;
const hero: Clothes = SURVIVOR;
const chair = (H: number) => (c: CanvasRenderingContext2D, b: Bones) => {
  const [x, y] = [((b.armN.end[0] + b.armF.end[0]) / 2) * H, Math.min(b.armN.end[1], b.armF.end[1]) * H]; c.save(); c.translate(x, y - H * 0.02); c.rotate(-0.14); c.fillStyle = '#7a4a2a';
  c.fillRect(-H * 0.24, -H * 0.04, H * 0.46, H * 0.05); for (const k of [-0.22, 0.18]) c.fillRect(H * k, -H * 0.36, H * 0.034, H * 0.34); c.translate(H * 0.21, 0); c.rotate(0.2); c.fillRect(-H * 0.02, 0, H * 0.037, H * 0.34); c.fillRect(-H * 0.02, H * 0.12, H * 0.037, H * 0.1); c.restore();
};

/** Street level. Everybody runs, including the furniture. */
function street(f: Film, s: War, T: number) {
  const { c, W } = f; const run = T - I.street; const track = run * 620; const ground = 850; const close = W < 900 ? 1.12 : 1.42;
  const blast = [7.96, 8.62, 9.29, 9.95].reduce((a, b) => a + kick(T, b, 0.35), 0); const near = smooth(9.5, 10.6, T); const step = kick(T, 9.95, 0.5) + kick(T, 10.4, 0.4);
  const [sx, sy] = [(noise(T * 38) - 0.5) * (blast * 14 + step * 40 + near * 14), (noise(T * 41 + 9) - 0.5) * (blast * 12 + step * 52 + near * 16)];
  camera(f, W / 2 + sx, 882 - 392 / close + sy, close, () => {
    const g = c.createLinearGradient(0, -100, 0, 900); g.addColorStop(0, '#1a0709'); g.addColorStop(0.34, '#5a1812'); g.addColorStop(0.62, '#b5441f'); g.addColorStop(0.86, '#f08a3c'); g.addColorStop(1, '#ffbd6b'); c.fillStyle = g; c.fillRect(-300, -300, W + 600, 1500);
    glow(f, W * 0.62, 720, 760, '#ffb55e', 0.7);
    drift(f, vapour('#2a0b0a', 9, 0.36), -60, 560, 34, 0.9, 2600); drift(f, vapour('#6b2416', 3, 0.4), 120, 520, 60, 0.75, 2000, 500);
    const roll = (pic: HTMLCanvasElement, speed: number, y: number, w: number, h: number, paintIt = put) => { let x = -((track * speed) % w) - 200; if (x > -200) x -= w; for (; x < W + 200; x += w) paintIt(f, pic, x, y, w + 1, h); };
    roll(s.burntFar.body, 0.16, 250, 2600, 620);
    [[7.96, 0.8, 560, 340], [8.62, 0.24, 560, 300], [9.29, 0.72, 600, 380], [9.95, 0.42, 520, 460]].forEach(([b, x, y, r], i) => boom(f, W * x, y, r, T - b, i));
    ([[0.1, 610, 1.3], [0.9, 540, 0.4]] as const).forEach(([gx, h, ph], i) => { c.save(); c.translate(W / 2 + ((gx - 0.5) * W) / close + run * (i ? -40 : 46), 800); giantCel(f, `street-${i}`, h, 12, (g, lag) => giant(g, h, ph + (run - lag) * 2.4, { body: '#4a1c14', light: { color: '#ffb066', x: i ? -0.8 : 0.8, y: 0.5, a: 0.7 } }, { color: '#ff3524', on: 1, look: [i ? -1 : 1, 0.5] })); beam(f, h * 0.03, -h * 0.925, h * 1.1, (i ? 2.35 : 0.75) + Math.sin(run * 1.6 + i) * 0.3, '#ff6a4a', 0.42); c.restore(); });
    drift(f, vapour('#8a3419', 7, 0.4), 420, 420, 90, 0.7, 2100);
    roll(s.burnt.body, 0.42, 230, 2600, 660); roll(s.fires, 0.42, 230, 2600, 660, (ff, p, x, y, w, h) => emit(ff, (q) => q.drawImage(p, x, y, w, h)));
    roll(s.warRubble, 1, ground - 112, 2400, 130); roll(s.warRoad, 1, ground, 2400, 220);
    for (let i = 0; i < 4; i += 1) put(f, s.warCar, 420 + i * 1130 - track, ground - 116, 300, 120);
    // Everyone, and what is after them. They pull away as the ground starts to move.
    const away = Math.pow(clamp(T - 9.85, 0, 3), 2) * 1500; const wind = [-2.6, 0] as const;
    const at0 = (x: number, draw: () => void, lag = 1) => { const px = W / 2 + ((x - 0.5) * Math.max(W, 1000)) / close * 1.06 + away * lag; if (px > W + 400) return; c.save(); c.translate(px, ground + 30); c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(0, 4, 80, 8, 0, 0, TAU); c.fill(); draw(); c.restore(); };
    const legs = (off: number) => (lag: number) => clip('run', (run - lag) * PACE + off);
    const cast = (x: number, key: string, H: number, rate: number, pose: (lag: number) => readonly number[], wear: Clothes, cloth: Wardrobe | null, carry?: (c: CanvasRenderingContext2D, b: Bones) => void) => at0(x, () => personCel(f, key, H, rate, (g, lag) => person(g, H, pose(lag), WAR, wear, cloth, { wind, carry })));
    cast(0.92, 'street-c', 205, 15, legs(0.3), CROWD[1], null); cast(0.76, 'street-hero', 226, 20, legs(0), hero, CAST.survivor);
    at0(0.665, () => k7Cel(f, 'street-k7', 112, 15, (g, lag) => k7(g, 112, (run - lag) * 27, { body: '#1c0906', light: WAR.light }, { mood: 'scared', moving: 1, look: [Math.sin(run * 5) > 0 ? -0.9 : 0.8, -0.2], shade: 0.45 })));
    cast(0.54, 'street-chair', 232, 15, (lag) => { const p = [...legs(0.55)(lag)]; p[6] = 2.74; p[7] = 2.95; p[8] = 2.6; p[9] = 3.1; return p; }, CROWD[0], null, chair(232));
    at0(0.4 + 0.02 * Math.sin(run * 3), () => vacuumCel(f, 'street-knife', 74, 10, (g) => vacuum(g, 74, WAR, { eye: '#ff3524', knife: true })), 0.9);
    at0(0.27 + 0.02 * Math.sin(run * 2.3), () => toasterCel(f, 'street-toaster', 74, 15, (g, lag) => toaster(g, 74, WAR, ((run - lag) * 1.51) % 1.4)), 0.8);
    at0(0.13, () => vacuumCel(f, 'street-vacuum', 58, 8, (g) => vacuum(g, 58, WAR, { eye: '#ff3524' })), 0.7);
    for (let i = 0; i < 42; i += 1) { const life = (run * (0.24 + 0.3 * hash(i)) + hash(i + 40)) % 1; const x = ((hash(i + 80) * (W + 300) - track * (0.4 + hash(i)) * 0.6) % (W + 300) + W + 300) % (W + 300) - 150; glow(f, x + Math.sin(run * 3 + i) * 16, ground + 30 - life * 1100, 5 + 7 * hash(i + 3), '#ff9a4a', (1 - life) * 0.9, true); }
    let nx = -((track * 1.9) % 2000) - 200; for (; nx < W + 200; nx += 2000) put(f, s.nearRubble, nx, ground + 62, 2000, 210);
    // Something is coming up.
    if (near > 0) { glow(f, W * 0.6, 980, 1100, '#ffb04a', near * 0.85); glow(f, W * 0.6, 1000, 700, '#ffd98a', near * near * 0.8, true); }
  });
  vignette(f, 0.5);
  wash(f, '#ffd9a0', kick(T, I.street, 0.7) * 1.1 + Math.pow(near, 4) * 0.9);
}

function boom(f: Film, x: number, y: number, r: number, age: number, seed: number) {
  if (age < 0 || age > 2.2) return;
  const flash = Math.exp(-age * 5);
  glow(f, x, y, r * (1.2 + age), '#ffb25e', flash, false);
  glow(f, x, y, r * 0.6 * (1 + age), '#ffe2b4', flash * 0.8, true);
  const { c } = f;
  const smoke = [puff('#ffcf8a', '#ffffff'), puff('#8a2f16', '#ff9a4a'), puff('#1d0b0a', '#7a2a16')];
  for (let i = 0; i < 11; i += 1) {
    const q = seed * 31 + i; const a = hash(q) * TAU; const d = r * 0.5 * out(age * 0.9) * (0.3 + 0.7 * hash(q + 1));
    const [px, py, pr] = [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 - age * 120 * (0.4 + hash(q + 5)), r * (0.24 + 0.28 * hash(q + 2)) * (0.55 + age * 0.75)];
    const heat = clamp(1 - age * 1.7 + 0.35 * hash(q + 3)); const fade = Math.max(0, 1 - age / 2.1);
    c.save(); c.translate(px, py); c.rotate((hash(q + 6) - 0.5) * age); 
    c.globalAlpha = fade * 0.9; c.drawImage(smoke[2], -pr, -pr, pr * 2, pr * 2); c.globalAlpha = fade * Math.min(1, heat * 1.6); c.drawImage(smoke[1], -pr, -pr, pr * 2, pr * 2); c.globalAlpha = fade * clamp(heat * 2 - 1); c.drawImage(smoke[0], -pr * 0.8, -pr * 0.8, pr * 1.6, pr * 1.6); c.restore();
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 14; i += 1) { const a = -Math.PI * hash(seed + i * 2.7); const v = r * (1.3 + 1.6 * hash(i + seed)); glow(f, x + Math.cos(a) * v * age, y + Math.sin(a) * v * age + 420 * age * age, 9, '#ffc27a', clamp(1 - age * 0.9), true); }
}

/** Inside the eye, until somebody switches it off. */
function eye(f: Film, T: number) {
  const { c, W } = f;
  c.fillStyle = '#0a0202'; c.fillRect(0, 0, W, 1000);
  const R = 1430 * (1 + 0.05 * span(I.scan[0], I.scan[1], T));
  const dead = smooth(I.blackout[0], I.blackout[1] - 0.02, T);
  lens(f, W / 2, 500, R, { color: '#ff2a1c', on: 1 - dead, open: 0.92 * (1 - dead) + 0.012, metal: '#2c1210', shine: '#ff9a6a', shineA: 1 - 0.75 * dead });
  const sweep = span(I.scan[0], I.scan[1] - 0.08, T);
  if (sweep > 0 && sweep < 1) { emit(f, (q) => { const y = lerp(40, 960, sweep); const g = q.createLinearGradient(0, y - 170, 0, y + 4); g.addColorStop(0, 'rgba(255,120,90,0)'); g.addColorStop(0.9, 'rgba(255,130,100,0.22)'); g.addColorStop(1, 'rgba(255,214,190,0.8)'); q.fillStyle = g; q.fillRect(0, y - 170, W, 174); }, 0.6); }
  black(f, dead);
}

const bencher = new Wardrobe(12);
/** Another eye. This one is being repaired. */
function workshop(f: Film, s: Shop, T: number) {
  const { c, W } = f;
  const t = T - I.pulse;
  const leave = Math.pow(span(2.4, 2.9, t), 2.2);
  const bx = 1196;
  const by = 642;
  const S = 196;
  const eyeAt = [bx + S * 0.06, by - S * 0.63] as const;
  const back = out(t / 1.75);
  const zoom = Math.exp(lerp(Math.log(13), Math.log(W < 900 ? 1.02 : 1.42), back)) * (1 - 0.03 * span(1.35, 2.55, t)) * Math.exp(leave * 2);
  const cam = [lerp(eyeAt[0], W < 900 ? 1085 : 1010, smooth(0, 1, back)), lerp(eyeAt[1], 530, back)] as const;
  const lamp = t < 0.09 ? 1 : t < 0.15 ? 0.25 : t < 0.2 ? 0.95 : t < 0.24 ? 0.5 : 1;
  const on = t < 1.41 ? 0 : t < 1.79 ? Math.round(noise(T * 34)) * 0.7 : 1;
  camera(f, lerp(cam[0], 530, leave), lerp(cam[1], 355, leave), zoom, () => {
    // Outside the window: morning.
    c.save(); c.beginPath(); c.rect(326, 166, 410, 380); c.clip();
    const g = c.createLinearGradient(0, 170, 0, 540); g.addColorStop(0, '#2f4f5e'); g.addColorStop(0.7, '#8fa9a8'); g.addColorStop(1, '#e2d6b8'); solid(f, (q) => { q.fillStyle = g; q.fillRect(326, 166, 410, 380); });
    glow(f, 470, 430, 150, '#fff0cf', 0.75, true);
    put(f, s.dawn.body, -120, 200, 1200, 460); drift(f, vapour('#cfdcd8', 3), 380, 190, 12, 0.7, 1300); c.restore();
    c.globalAlpha = 1; put(f, s.room, 0, 0, 2400, 1000);
    // Lamp and its cone.
    c.save(); c.globalCompositeOperation = 'lighter';
    const cone = c.createLinearGradient(0, 260, 0, 660); cone.addColorStop(0, `rgba(255,205,140,${0.42 * lamp})`); cone.addColorStop(1, 'rgba(255,170,90,0.02)');
    c.fillStyle = cone; c.beginPath(); c.moveTo(1128, 262); c.lineTo(1212, 262); c.lineTo(1520, 660); c.lineTo(820, 660); c.fill(); c.restore();
    c.strokeStyle = '#0d0b0b'; c.lineWidth = 6; c.beginPath(); c.moveTo(1170, -20); c.lineTo(1170, 210); c.stroke();
    solid(f, (q) => { q.fillStyle = '#120d0a'; q.beginPath(); q.moveTo(1150, 206); q.lineTo(1190, 206); q.lineTo(1232, 264); q.lineTo(1108, 264); q.fill(); });
    emit(f, (q) => { const m = q.globalAlpha; q.globalAlpha = m * lamp; q.fillStyle = '#fff0cf'; q.beginPath(); q.ellipse(1170, 266, 48, 9, 0, 0, TAU); q.fill(); q.globalAlpha = m; });
    glow(f, 1170, 268, 230, '#ffc27a', 0.6 * lamp); glow(f, 1170, 268, 90, '#ffd9a0', 0.7 * lamp, true);
    c.globalAlpha = 1;
    const look: Look = { body: '#1a110d', light: { color: '#ffc583', x: 0.62, y: -1, a: lamp } };
    const glance = smooth(1.55, 1.85, t); const fuss = Math.sin(f.n * 7) * 0.035 * (1 - glance);
    // The stool, and the survivor bent over the work.
    solid(f, (q) => { q.fillStyle = '#140d0a'; q.fillRect(858, 716, 132, 16); q.strokeStyle = '#140d0a'; q.lineWidth = 9; q.lineCap = 'round'; q.beginPath(); q.moveTo(878, 730); q.lineTo(862, 866); q.moveTo(970, 730); q.lineTo(986, 866); q.moveTo(870, 806); q.lineTo(978, 806); q.stroke(); });
    const pose = [...blend(POSES.bench, POSES.benchUp, glance)]; pose[7] += fuss; pose[9] -= fuss * 0.6;
    c.save(); c.translate(926, 868); personCel(f, 'bench', 440, 12, (g) => person(g, 440, pose, { body: '#1a110d', tone: 0.5, accent: 0.9, light: { ...look.light, a: 0.9 * lamp } }, { ...hero, hood: false, pack: undefined }, bencher, { wind: [-0.15, 0], carry: (q, b) => { q.strokeStyle = '#9a8468'; q.lineWidth = 7; q.lineCap = 'round'; q.beginPath(); q.moveTo(b.armN.end[0] * 440 + 6, b.armN.end[1] * 440); q.lineTo(b.armN.end[0] * 440 + 52, b.armN.end[1] * 440 - 16); q.stroke(); } })); c.restore();
    // Sparks from the soldering iron, until it works.
    const arc = t < 1.35 && Math.sin(T * 21) + Math.sin(T * 13.7) > 0.4 ? 1 : 0;
    glow(f, 1138, 578, 90, '#bfe3ff', arc * 0.9, true);
    for (let i = 0; i < 16 * arc; i += 1) { const a = -2.6 + hash(Math.floor(T * 26) + i * 3) * 2; const d = 20 + 80 * hash(i + Math.floor(T * 26)); glow(f, 1138 + Math.cos(a) * d, 578 + Math.sin(a) * d + d * d * 0.004, 7, '#ffe0a8', 0.9, true); }
    put(f, s.bench, 780, by - 20, 1100, 260);
    // Power cable.
    c.strokeStyle = '#0d0a09'; c.lineWidth = 7; c.beginPath(); c.moveTo(bx + 30, by - 34); c.bezierCurveTo(bx + 120, by - 60, bx + 90, by + 30, bx + 250, by - 4); c.stroke();
    const joy = smooth(2.15, 2.3, t);
    c.save(); c.translate(bx, by);
    k7Cel(f, 'bench-k7', S, 15, (g) => k7(g, S, 0, { body: '#1d1511', light: { color: '#ffd9a0', x: -0.1, y: -1, a: lamp } }, { shade: 0.35, on, sit: true, mood: joy > 0.5 ? 'happy' : 'calm', look: [lerp(-1, 0.1, smooth(2, 2.15, t)), lerp(-0.7, 0, smooth(2, 2.15, t))], wave: joy, hop: Math.abs(Math.sin(clamp((t - 2.17) * 2.6) * Math.PI)) * 0.1 }));
    c.restore();
    if (zoom > 2.2) lens(f, eyeAt[0], eyeAt[1], S * 0.168, { color: '#ffb14a', on, open: 0.5, metal: '#3a2718', shine: '#ffc583', shineA: smooth(2.2, 4, zoom) * lamp });
    for (let i = 0; i < 40; i += 1) { const y = 280 + ((hash(i) * 400 + t * (6 + 10 * hash(i + 4))) % 390); const x = 1170 + (hash(i + 9) - 0.5) * (y - 220) * 1.4 + Math.sin(t + i) * 8; glow(f, x, y, 2.4 + 2 * hash(i + 2), '#ffdcae', 0.5 * lamp * (0.4 + 0.6 * noise(t * 2 + i)), false); }
  });
  vignette(f, 0.62);
  wash(f, '#fff1d8', Math.pow(leave, 1.6));
}

/** Draws the opening at `T` seconds. Returns false once the story has reached the present day. */
export function prologue(f: Film, T: number): boolean {
  if (T >= I.hero) return false;
  prologueSets.prepare();
  if (!home || !night || !war || !shop) return true;
  if (T < I.street) pullBack(f, { ...home, ...night }, T);
  else if (T < I.machineReveal) street(f, war, T);
  else if (T < I.chase) rise(f, T, { far: war.burntFar.body, rubble: war.heap });
  else if (T < I.scan[0]) chase(f, T, { far: war.burntFar.body, mid: war.burnt.body });
  else if (T < I.blackout[1]) eye(f, T);
  else if (T < I.pulse) silence(f, T, I.blackout[1], I.pulse);
  else if (T < I.card) workshop(f, shop, T);
  else entrance(f, T, I.card, (I.card + I.hero) / 2, I.hero);
  return true;
}
