import { hash, lerp, noise, rgba, smooth, TAU } from '@/components/live/kit';
import { k7Cel, personCel } from './actors';
import { cel, shade, sleeve, SURVIVOR, Strip, type Look } from './body';
import { brushed, sweep, wall } from './brush';
import { giant, k7 } from './cast';
import { camera, io, out, span } from './shots';
import { cels, drift, emit, figure, glow, keep, mix, paint, put, solid, vapour, vignette, type Film, type Pic } from './stage';

/**
 * The two still shots. The silence after the machines go dark (rain, a red moon, one person left), and the entrance:
 * the survivor on top of a pole against the morning sun, with a crow for a hat.
 */

type P = readonly [number, number];
const poly = (pts: readonly P[]) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };

interface Set { left: Pic; right: Pic; deep: Pic; road: Pic; morning: Pic; works: Pic; worksFar: Pic; pole: Pic }
let set: Set | null = null;
export const nightSets = { prepare: () => (set ??= build()), drop: () => { set = null; } };

/** One black tower with a broken inner edge, thin balconies and a few windows. */
function slab(flip: boolean, seed: number): Pic {
  return brushed(paint(760, 1100, 0.9, (c) => {
    if (flip) { c.translate(760, 0); c.scale(-1, 1); }
    const g = c.createLinearGradient(0, 0, 700, 0); g.addColorStop(0, '#0a1114'); g.addColorStop(0.72, '#0c1417'); g.addColorStop(0.94, '#1c0d10'); g.addColorStop(1, '#4a0f12'); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, 0); let y = 0; let x = 660; c.lineTo(x, 0); let i = 0; while (y < 1100) { y += 40 + 150 * hash(seed + i); const nx = 640 + 50 * hash(seed + i + 40); c.lineTo(x, y); c.lineTo(nx, y); x = nx; i += 1; } c.lineTo(x, 1100); c.lineTo(0, 1100); c.fill();
    c.strokeStyle = '#120a0c'; c.lineWidth = 4; for (let k = 0; k < 26; k += 1) { const yy = 30 + 1000 * hash(seed + k * 3); const w = 20 + 56 * hash(seed + k * 5); c.beginPath(); c.moveTo(650, yy); c.lineTo(660 + w, yy); if (hash(seed + k) > 0.5) { c.lineTo(660 + w, yy + 18); c.lineTo(650, yy + 18); } c.stroke(); }
    c.fillStyle = 'rgba(120,150,160,0.09)'; for (let k = 0; k < 60; k += 1) c.fillRect(20 + 590 * hash(seed + k * 2.2), 1050 * hash(seed + k * 4.1), 8 + 40 * hash(seed + k), 5 + 5 * hash(seed + k + 7));
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 6; for (const k of [0.24, 0.5, 0.76]) { c.beginPath(); c.moveTo(660 * k, 0); c.lineTo(660 * k, 1100); c.stroke(); }
  }), wall(100, seed), { dark: '#05090b', light: '#2e454c', a: 0.34, size: 170 });
}
function industry(w: number, h: number, seed: number, color: string, light: string, res: number, stroke: number): Pic {
  return brushed(paint(w, h, res, (c) => {
    c.fillStyle = color; c.strokeStyle = color; c.lineCap = 'round';
    c.fillRect(0, h - 60, w, 60);
    let x = -40; let i = 0;
    while (x < w) {
      const s = seed + i * 5.7; const kind = hash(s); const r = hash(s + 1); const base = h;
      if (kind < 0.24) { // water tower
        const [tw, th] = [120 + 60 * r, h * (0.6 + 0.3 * r)]; c.lineWidth = 9; c.beginPath(); for (const k of [0.1, 0.36, 0.64, 0.9]) { c.moveTo(x + tw * k, base); c.lineTo(x + tw * (0.5 + (k - 0.5) * 0.74), base - th + 60); } for (let k = 1; k < 4; k += 1) { const y0 = base - (th - 60) * (k / 4); c.moveTo(x + tw * 0.08, y0); c.lineTo(x + tw * 0.92, y0 - 60); c.moveTo(x + tw * 0.92, y0); c.lineTo(x + tw * 0.08, y0 - 60); } c.stroke();
        c.beginPath(); c.moveTo(x, base - th - 60); c.quadraticCurveTo(x + tw / 2, base - th - 130, x + tw, base - th - 60); c.lineTo(x + tw, base - th + 40); c.quadraticCurveTo(x + tw / 2, base - th + 110, x, base - th + 40); c.fill(); x += tw + 50;
      } else if (kind < 0.5) { // chimneys
        for (let k = 0; k < 2 + Math.floor(r * 2); k += 1) { const ch = h * (0.6 + 0.4 * hash(s + k + 3)); c.beginPath(); c.moveTo(x, base); c.lineTo(x + 9, base - ch); c.lineTo(x + 33, base - ch); c.lineTo(x + 42, base); c.fill(); c.fillRect(x + 5, base - ch, 32, 12); x += 66; }
      } else if (kind < 0.74) { // works with a saw roof
        const [bw, bh] = [210 + 150 * r, h * (0.26 + 0.2 * r)]; c.beginPath(); c.moveTo(x, base); c.lineTo(x, base - bh); for (let k = 0; k < 4; k += 1) { c.lineTo(x + (bw * (k + 0.9)) / 4, base - bh - 52); c.lineTo(x + (bw * (k + 1)) / 4, base - bh); } c.lineTo(x + bw, base); c.fill(); c.lineWidth = 12; c.beginPath(); c.moveTo(x + bw, base - bh * 0.6); c.lineTo(x + bw + 90, base - bh * 0.6); c.lineTo(x + bw + 90, base); c.stroke(); x += bw + 60;
      } else { // pylon
        const [pw, ph] = [110, h * (0.78 + 0.2 * r)]; c.lineWidth = 6; c.beginPath(); c.moveTo(x, base); c.lineTo(x + pw * 0.44, base - ph); c.lineTo(x + pw, base); for (let k = 0; k < 6; k += 1) { const [a, b] = [k / 6, (k + 1) / 6]; c.moveTo(x + pw * 0.44 * a, base - ph * a); c.lineTo(x + pw - pw * 0.56 * b, base - ph * b); c.moveTo(x + pw - pw * 0.56 * a, base - ph * a); c.lineTo(x + pw * 0.44 * b, base - ph * b); } for (const k of [0.72, 0.86]) { c.moveTo(x - 24, base - ph * k); c.lineTo(x + pw + 14, base - ph * k); } c.stroke(); x += pw + 70;
      }
      i += 1;
    }
  }), wall(stroke, seed), { dark: color, light, a: 0.16, size: stroke * 1.5 });
}
function build(): Set {
  const deep = brushed(paint(1200, 620, 0.9, (c) => {
    for (const [row, tone] of [[0, '#6b1519'], [1, '#3a1318'], [2, '#1a1318']] as const) { let x = -30; let i = 0; while (x < 1200) { const s = row * 90 + i * 3.7; const w = 46 + 100 * hash(s); const h = (220 + 330 * Math.pow(hash(s + 1), 1.3)) * (1 - row * 0.2) * (Math.abs(x - 600) < 170 && row < 2 ? 0.62 : 1); const g = c.createLinearGradient(0, 620 - h, 0, 620); g.addColorStop(0, tone); g.addColorStop(1, '#18262c'); c.fillStyle = g; c.fillRect(x, 620 - h, w, h); c.fillRect(x + w * 0.3, 620 - h - 26 * hash(s + 2), w * 0.24, 40); c.strokeStyle = tone; c.lineWidth = 3; if (hash(s + 3) > 0.45) { c.beginPath(); c.moveTo(x + w * 0.5, 620 - h); c.lineTo(x + w * 0.5, 620 - h - 50 - 60 * hash(s + 4)); c.moveTo(x + w * 0.34, 620 - h - 30); c.lineTo(x + w * 0.7, 620 - h - 30); c.stroke(); } x += w * (0.8 + 0.5 * hash(s + 5)); i += 1; } }
  }), wall(60, 5), { dark: '#0a0c10', light: '#e8302a', a: 0.12, size: 80 });
  const road = brushed(paint(2200, 330, 0.8, (c) => { const g = c.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, '#16242a'); g.addColorStop(0.3, '#0d171b'); g.addColorStop(1, '#05090b'); c.fillStyle = g; c.fillRect(0, 0, 2200, 330); for (let i = 0; i < 90; i += 1) { const y = 330 * Math.pow(hash(i), 1.6); c.fillStyle = `rgba(${hash(i + 3) > 0.5 ? '4,8,10' : '46,70,78'},${0.12 + 0.2 * hash(i + 5)})`; c.fillRect(2200 * hash(i + 7), y, 90 + 420 * hash(i + 9), 2 + 8 * (y / 330)); } }), sweep(120, 3, 0.04));
  // The morning behind the pole.
  const morning = brushed(paint(2600, 1500, 0.45, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 1500); ([[0, '#0f2229'], [0.22, '#1f3f48'], [0.42, '#4d6e70'], [0.58, '#a39a7e'], [0.72, '#d9b88a'], [1, '#c79a6c']] as const).forEach(([k, v]) => g.addColorStop(k, v)); c.fillStyle = g; c.fillRect(0, 0, 2600, 1500);
    for (let i = 0; i < 34; i += 1) { c.fillStyle = `rgba(${i % 3 ? '232,206,164' : '20,44,52'},${0.05 + 0.1 * hash(i + 3)})`; c.beginPath(); c.ellipse(2600 * hash(i + 7), 200 + 900 * hash(i), 260 + 420 * hash(i + 11), 14 + 40 * hash(i + 13), -0.04, 0, TAU); c.fill(); }
  }), [{ size: 170, angle: -0.05, vary: 0.25, cover: 1, a: 0.85, seed: 14 }, { size: 80, angle: -0.05, vary: 0.4, cover: 0.45, a: 0.75, seed: 19 }], { dark: '#1b363e', light: '#ffe2b2', a: 0.12, size: 230 });
  const pole = brushed(paint(420, 760, 1.2, (c) => {
    const g = c.createLinearGradient(130, 0, 290, 0); g.addColorStop(0, '#0f0c0b'); g.addColorStop(0.25, '#2a201a'); g.addColorStop(0.68, '#4c392b'); g.addColorStop(1, '#8a6646'); c.fillStyle = g; c.fillRect(134, 10, 152, 750); c.fillStyle = '#0e0b0a'; c.fillRect(126, 0, 168, 16); c.fillStyle = '#e8bf8c'; c.fillRect(128, 0, 164, 3);
    c.strokeStyle = 'rgba(8,5,4,0.75)'; for (let i = 0; i < 26; i += 1) { c.lineWidth = 1.5 + 4 * hash(i); const x = 140 + 140 * hash(i + 2); c.beginPath(); c.moveTo(x, 20 + 420 * hash(i + 4)); c.bezierCurveTo(x + 8, 220, x - 10, 420, x + 12 * (hash(i + 6) - 0.5), 500 + 260 * hash(i + 8)); c.stroke(); }
    for (const [x, y, r] of [[186, 96, 11], [232, 214, 16], [204, 420, 13]] as const) { c.fillStyle = '#0c0908'; c.beginPath(); c.arc(x, y, r * 1.5, 0, TAU); c.fill(); c.fillStyle = '#7a6350'; c.beginPath(); c.arc(x + 2, y - 2, r, 0, TAU); c.fill(); }
    // Insulators and a crossbar.
    c.fillStyle = '#14100e'; c.fillRect(20, 268, 380, 26); for (const x of [36, 92, 318, 374]) { c.fillStyle = '#1b1512'; c.beginPath(); c.roundRect(x - 14, 224, 28, 44, 10); c.fill(); c.fillStyle = '#b9905f'; c.fillRect(x + 6, 230, 4, 32); }
  }), wall(46, 12), { dark: '#0a0706', light: '#d8a878', a: 0.2, size: 70 });
  return { left: slab(false, 3), right: slab(true, 17), deep, road, morning, worksFar: industry(2400, 560, 61, '#7d7f70', '#f0d6a6', 0.7, 60), works: industry(2600, 520, 77, '#31474c', '#e8c794', 0.9, 80), pole };
}

/** Someone in a long coat, seen from behind. Stands on 0,0. */
export function fromBehind(f: Film, H: number, look: Look, scarf: Strip, wind: number) {
  const tone = look.tone ?? 0.2; const dye = (s: string, d = 0) => mix(look.body, s, tone * (1 - d)); const lit = (s: string, k: number) => shade.rgb(dye(s), look.light.color, k * (0.3 + tone * 0.7)); const w = SURVIVOR;
  const breath = Math.sin(f.n * 1.5) * H * 0.003; const sway = Math.sin(f.n * 1.9) * wind * H * 0.01; const o: [number, number] = [look.light.x * H * 0.02, look.light.y * H * 0.02];
  scarf.update(f, 0.03, -0.835, [wind, 0]);
  figure(f, [-H * 0.6, -H * 1.12, H * 0.6, H * 0.05], H * 0.011, look.light, (c) => {
    for (const s of [-1, 1]) { cel(c, sleeve([[s * H * 0.05, -H * 0.36, H * 0.05], [s * H * 0.062, -H * 0.2, H * 0.043], [s * H * 0.066, -H * 0.05, H * 0.036]]), dye(w.trousers, 0.4), lit(w.trousers, 0.08), ...o); const b = new Path2D(); b.roundRect(s * H * 0.068 - H * 0.042, -H * 0.075, H * 0.084, H * 0.085, H * 0.025); cel(c, b, dye(w.boots, 0.4), lit(w.boots, 0.08), ...o); }
    for (const s of [-1, 1]) { cel(c, sleeve([[s * H * 0.122, -H * 0.775 + breath, H * 0.046], [s * H * 0.158, -H * 0.62, H * 0.04], [s * H * 0.15, -H * 0.47, H * 0.034]]), dye(w.coat, 0.4), lit(w.coat, 0.1), ...o); c.fillStyle = dye(w.gloves, 0.3); c.beginPath(); c.arc(s * H * 0.149, -H * 0.445, H * 0.028, 0, TAU); c.fill(); }
    const coat = new Path2D(); coat.moveTo(-H * 0.07, -H * 0.84 + breath); coat.quadraticCurveTo(-H * 0.15, -H * 0.82 + breath, -H * 0.142, -H * 0.72); coat.quadraticCurveTo(-H * 0.1, -H * 0.58, -H * 0.118, -H * 0.46); coat.quadraticCurveTo(-H * 0.16 + sway, -H * 0.34, -H * 0.158 + sway * 2, -H * 0.24); coat.lineTo(-H * 0.02 + sway, -H * 0.225); coat.lineTo(-H * 0.006 + sway * 0.4, -H * 0.4); coat.lineTo(H * 0.014 + sway, -H * 0.222); coat.lineTo(H * 0.165 + sway * 2.4, -H * 0.245); coat.quadraticCurveTo(H * 0.158 + sway, -H * 0.36, H * 0.118, -H * 0.46); coat.quadraticCurveTo(H * 0.1, -H * 0.58, H * 0.142, -H * 0.72); coat.quadraticCurveTo(H * 0.15, -H * 0.82 + breath, H * 0.07, -H * 0.84 + breath); coat.closePath(); cel(c, coat, dye(w.coat, 0.35), lit(w.coat, 0.14), ...o);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = H * 0.007; for (const x of [-0.09, -0.05, 0.05, 0.1]) { c.beginPath(); c.moveTo(x * H * 0.8, -H * 0.45); c.quadraticCurveTo(x * H * 1.1, -H * 0.36, x * H * 1.25 + sway, -H * 0.26); c.stroke(); }
    // Pack and bedroll, hood up.
    const bag = new Path2D(); bag.roundRect(-H * 0.092, -H * 0.75 + breath, H * 0.184, H * 0.26, H * 0.035); cel(c, bag, dye(w.pack!, 0.3), lit(w.pack!, 0.14), ...o); c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = H * 0.008; c.strokeRect(-H * 0.055, -H * 0.62, H * 0.11, H * 0.09); c.beginPath(); c.moveTo(-H * 0.092, -H * 0.66); c.lineTo(H * 0.092, -H * 0.66); c.stroke();
    const roll = new Path2D(); roll.roundRect(-H * 0.115, -H * 0.815 + breath, H * 0.23, H * 0.07, H * 0.034); cel(c, roll, dye('#8a6a45', 0.3), lit('#8a6a45', 0.16), ...o); c.fillStyle = 'rgba(0,0,0,0.4)'; for (const x of [-0.07, 0.06]) c.fillRect(x * H, -H * 0.815 + breath, H * 0.012, H * 0.07);
    const hood = new Path2D(); hood.moveTo(-H * 0.082, -H * 0.8 + breath); hood.bezierCurveTo(-H * 0.105, -H * 0.93, -H * 0.06, -H * 1.0, H * 0.002, -H * 1.005); hood.bezierCurveTo(H * 0.062, -H * 1.0, H * 0.105, -H * 0.93, H * 0.082, -H * 0.8 + breath); hood.quadraticCurveTo(0, -H * 0.77, -H * 0.082, -H * 0.8 + breath); hood.closePath(); cel(c, hood, dye(w.coat, 0.35), lit(w.coat, 0.16), ...o);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.moveTo(0, -H * 0.99); c.quadraticCurveTo(-H * 0.012, -H * 0.9, 0, -H * 0.81); c.moveTo(-H * 0.075, -H * 0.93); c.lineTo(H * 0.078, -H * 0.925); c.stroke();
    c.strokeStyle = dye('#2a2520'); c.lineWidth = H * 0.008; c.beginPath(); c.moveTo(H * 0.06, -H * 0.78); c.lineTo(H * 0.075 + sway, -H * 1.09); c.stroke();
  });
  const red = look.accent ?? 0.9; const s = w.scarf!;
  figure(f, [-H * 0.8, -H * 1.1, H * 0.8, 0], H * 0.008, { ...look.light, color: '#ff7a5a', a: 0.4 }, (c) => {
    c.fillStyle = mix(look.body, s, red * 0.75); c.beginPath(); c.ellipse(0, -H * 0.825 + breath, H * 0.092, H * 0.032, 0, 0, TAU); c.fill();
    c.beginPath(); const n = scarf.n; for (let i = 0; i < n; i += 1) { const [x, y] = scarf.point(i); c.lineTo(x * H, y * H - H * 0.022 * (1 - (i / n) * 0.3)); } for (let i = n - 1; i >= 0; i -= 1) { const [x, y] = scarf.point(i); c.lineTo(x * H, y * H + H * 0.022 * (1 - (i / n) * 0.3)); } c.closePath(); c.fill();
  });
}

const trail = new Strip(10, 0.42, 5, 0.75);
/** After the tape stops: nothing works, and it is raining. `t` runs 0..1 over the shot, T is the opening's clock. */
export function silence(f: Film, T: number, from: number, to: number) {
  const s = nightSets.prepare(); const { c, W } = f; const t = T - from; const len = to - from; const mid = W / 2; const tall = W < 900;
  const push = span(0, len, t); const G = tall ? 700 : 770;
  camera(f, mid, 520 - 24 * push, 1.02 + 0.07 * io(push), () => {
    const g = c.createLinearGradient(0, -60, 0, G); g.addColorStop(0, '#4a070c'); g.addColorStop(0.4, '#a5131a'); g.addColorStop(0.8, '#d62a24'); g.addColorStop(1, '#8a2a28'); c.fillStyle = g; c.fillRect(-100, -100, W + 200, G + 100);
    const [mx, my, R] = [mid - 26, 300 - 20 * push, tall ? 200 : 232];
    glow(f, mx, my, R * 2.2, '#ff3a24', 0.55);
    emit(f, (q) => { const m = q.createRadialGradient(mx - R * 0.35, my - R * 0.45, R * 0.05, mx, my, R); m.addColorStop(0, '#ff8a6c'); m.addColorStop(0.5, '#f9543c'); m.addColorStop(1, '#ea2418'); q.fillStyle = m; q.beginPath(); q.arc(mx, my, R, 0, TAU); q.fill(); }, 0.1);
    c.save(); c.beginPath(); c.arc(mx, my, R, 0, TAU); c.clip(); c.globalAlpha = 0.5; c.drawImage(vapour('#8f120e', 11, 0.36), mx - R * 1.3, my - R * 1.2, R * 2.8, R * 2.4); c.globalAlpha = 0.45; c.drawImage(vapour('#ffc0a0', 12, 0.5), mx - R * 1.5, my - R * 1.1, R * 2.4, R * 2); c.globalAlpha = 1; c.restore();
    drift(f, vapour('#4a0c10', 4, 0.42), 120, 420, 9, 0.6, 2200); drift(f, vapour('#e8423a', 7, 0.46), 420, 260, 14, 0.4, 1900);
    put(f, s.deep, mid - 600, G - 600, 1200, 620);
    // One of them, switched off mid-step.
    c.save(); c.translate(mid + (tall ? 90 : 176), G + 20); c.rotate(0.035); keep(f, 'dead-giant', [-260, -600, 260, 30], (h) => giant(h, 560, 0.9, { body: '#2c1216', light: { color: '#ff4a38', x: -0.8, y: -0.4, a: 0.55 } }, { color: '#ff3524', on: 0, look: [0, 1] }, { moving: 0.7 }), { strokes: wall(40, 9) }); const dying = 1 - smooth(0.25, 0.7, t); if (dying > 0.02) glow(f, 14, -518, 60, '#ff3524', dying * (0.6 + 0.4 * noise(T * 30)), true); c.restore();
    drift(f, vapour('#33474e', 3, 0.36), G - 250, 260, 12, 0.85, 2000, 300);
    // The towers either side. Their last windows go out one by one.
    const gap = tall ? 210 : 262; const close = 1 + 0.02 * push;
    put(f, s.left, mid - gap - 700 * close, -130, 760, 1100 * 0.84); put(f, s.right, mid + gap - 60 * close, -130, 760, 1100 * 0.84);
    emit(f, (q) => { for (let i = 0; i < 40; i += 1) { const side = hash(i) > 0.5 ? 1 : -1; const off = 0.1 + 0.95 * hash(i + 3); if (t > off) continue; const x = mid + side * (gap + 90 + 480 * hash(i + 5)); const y = 20 + 640 * hash(i + 7); q.fillStyle = rgba(hash(i + 9) > 0.8 ? '#ffb347' : '#ff2f24', off - t < 0.16 ? 0.35 + 0.65 * Math.round(noise(T * 40 + i)) : 0.95); q.fillRect(x, y, 14 + 26 * hash(i + 11), 9 + 16 * hash(i + 13)); } }, 0.9);
  });
  // Wet road: the picture above, upside down and broken up by the rain.
  const k = c.canvas.height / 1000; const line = Math.round(G * k); const depth = c.canvas.height - line;
  if (depth > 4) {
    c.save(); c.drawImage(s.road, -20, G - 6, W + 40, 1000 - G + 12);
    const m = mirror(f, line, depth); c.setTransform(1, 0, 0, 1, 0, 0);
    const rows = 26; for (let i = 0; i < rows; i += 1) { const a = i / rows; const wave = (Math.sin(a * 60 + f.n * 2.1) * 0.6 + (noise(a * 40 + f.n * 1.6) - 0.5) * 2) * (3 + 26 * a) * k; c.globalAlpha = (0.78 - 0.5 * a) * (0.55 + 0.45 * hash(i * 3.7)); c.drawImage(m, 0, Math.floor(a * m.height), m.width, Math.max(1, Math.ceil(m.height / rows)), wave, line + a * depth, c.canvas.width, Math.ceil(depth / rows) + 1); }
    c.restore();
    c.fillStyle = 'rgba(255,60,44,0.5)'; for (let i = 0; i < 12; i += 1) { const w = 60 + 320 * hash(i); c.fillRect(mid + (hash(i + 2) - 0.5) * 760 - w / 2, G + 3 + 200 * Math.pow(hash(i + 4), 2), w, 1.4 + 2 * hash(i + 6)); }
  }
  // The one who is left, and what is left of K-7.
  const z = 1.02 + 0.07 * io(push); const H = 236; const look: Look = { body: '#04070a', tone: 0.07, accent: 0.75, light: { color: '#ff5a48', x: 0.55, y: -0.8, a: 0.95 } };
  camera(f, mid, 520 - 24 * push, z, () => {
    const [px, py] = [mid + (tall ? 0 : 6), G + 92];
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.ellipse(px - 60, py + 5, 150, 10, 0.05, 0, TAU); c.fill();
    c.save(); c.translate(px, py); personCel(f, 'rain-hero', H, 12, (g) => fromBehind(g, H, look, trail, 0.9)); c.restore();
    c.save(); c.translate(px + 132, py + 8); cels(f, 'rain-k7', 6, [-170, -150, 150, 60], (g) => { const q = g.c; q.save(); q.translate(0, -14); q.rotate(1.42); q.translate(-20, 44); k7(g, 104, 0.3, { body: '#0a0f12', light: { color: '#ff5a48', x: -0.6, y: -0.8, a: 0.9 } }, { on: 0, shade: 0.72 }); q.restore(); });
    // One small light that has not given up.
    const blink = Math.max(kickAt(T, to - 1.05), kickAt(T, to - 0.4)); glow(f, 70, -62, 90, '#ff6a4a', blink, true); glow(f, 70, -62, 16, '#ffe0c8', blink, true); c.restore();
  });
  rain(f, 150, '#ffb0a0', 0.34); splashes(f, G + 20, '#ff9a8a');
  drift(f, vapour('#24353b', 5, 0.42), 820, 220, 22, 0.55, 2100);
  vignette(f, 0.6);
  // The picture comes back up out of black, slowly.
  c.fillStyle = `rgba(2,4,5,${1 - smooth(0.02, 0.5, t)})`; c.fillRect(-50, -50, W + 100, 1100);
  c.fillStyle = `rgba(2,4,5,${smooth(len - 0.14, len, t)})`; c.fillRect(-50, -50, W + 100, 1100);
}
const kickAt = (t: number, at: number) => (t < at ? 0 : Math.exp(-(t - at) * 7));
let glass: Pic | null = null;
function mirror(f: Film, line: number, depth: number): Pic {
  glass ??= document.createElement('canvas'); const [w, h] = [Math.ceil(f.c.canvas.width / 2), Math.ceil(depth / 2)]; if (glass.width !== w || glass.height !== h) { glass.width = w; glass.height = h; }
  const g = glass.getContext('2d')!; const reach = Math.min(line, depth * 2.6); g.setTransform(1, 0, 0, -1, 0, h); g.globalAlpha = 1; g.drawImage(f.c.canvas, 0, line - reach, f.c.canvas.width, reach, 0, 0, w, h); return glass;
}
export function rain(f: Film, n: number, color: string, a: number) {
  const { c } = f; c.strokeStyle = rgba(color, a); c.lineCap = 'round';
  for (const [k, w] of [[0, 1.1], [1, 2]] as const) { c.lineWidth = w; c.beginPath(); for (let i = k; i < n; i += 2) { const v = 1500 + 900 * hash(i) + k * 700; const y = ((hash(i + 3) * 1300 + f.n * v) % 1300) - 150; const x = ((hash(i + 5) * (f.W + 300) - f.n * v * 0.09) % (f.W + 300) + f.W + 300) % (f.W + 300) - 100; const l = 34 + 40 * hash(i + 7) + k * 30; c.moveTo(x, y); c.lineTo(x - l * 0.09, y + l); } c.stroke(); }
}
function splashes(f: Film, y0: number, color: string) { const { c } = f; c.strokeStyle = rgba(color, 0.4); c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < 40; i += 1) { const q = f.n * 2.6 + hash(i) * 5; const u = q % 1; const s = Math.floor(q) * 7.7 + i; const [x, y] = [f.W * hash(s), y0 + (960 - y0) * hash(s + 1)]; const r = (4 + 16 * u) * (0.5 + (y - y0) / 260); c.moveTo(x + r, y); c.ellipse(x, y, r, r * 0.24, 0, 0, TAU); } c.stroke(); }

// ------------------------------------------------------------------------------------------ the entrance
/** A crow. `flap` in radians; `spread` 0 = sitting, 1 = flying. */
export function crow(f: Film, x: number, y: number, s: number, flap: number, spread: number, dir: number, color: string, turn = 0) {
  const { c } = f; c.save(); c.translate(x, y); c.rotate(turn); c.scale(dir * s, s); c.fillStyle = color;
  if (spread < 0.5) {
    c.beginPath(); c.moveTo(0.62, -0.62); c.lineTo(0.98, -0.58); c.lineTo(0.66, -0.5); c.quadraticCurveTo(0.6, -0.16, 0.18, 0.06); c.lineTo(-0.9, 0.34); c.lineTo(-0.62, 0.16); c.lineTo(-1.02, 0.18); c.lineTo(-0.6, 0.0); c.quadraticCurveTo(-0.2, -0.5, 0.26, -0.5); c.quadraticCurveTo(0.38, -0.8, 0.62, -0.62); c.fill(); c.lineWidth = 0.055; c.strokeStyle = color; c.beginPath(); c.moveTo(0.06, 0.02); c.lineTo(0.1, 0.3); c.moveTo(0.24, 0); c.lineTo(0.27, 0.3); c.stroke();
  } else {
    const lift = Math.sin(flap); const fold = 0.35 + 0.65 * Math.max(0, Math.cos(flap * 0.98));
    c.beginPath(); c.moveTo(0.82, -0.06); c.quadraticCurveTo(0.56, -0.2, 0.34, -0.12); c.lineTo(-0.36, -0.06); c.lineTo(-0.98, -0.16); c.lineTo(-0.84, 0); c.lineTo(-1.0, 0.12); c.lineTo(-0.36, 0.09); c.quadraticCurveTo(0.24, 0.2, 0.56, 0.05); c.closePath(); c.fill();
    for (const [k, back] of [[1, 0], [0.86, 0.12]] as const) {
      const [tx, ty] = [-0.28 - back - 0.2 * (1 - fold), -lift * 1.25 * k]; c.beginPath(); c.moveTo(0.36, -0.04); c.quadraticCurveTo(0.34, ty * 0.62, tx + 0.34, ty * 1.02);
      // Fingers of the wing.
      for (let i = 0; i < 5; i += 1) { const u = i / 4; const [ex, ey] = [tx + 0.3 - 0.42 * u, ty * (1.08 - 0.34 * u)]; c.lineTo(ex, ey); c.lineTo(ex - 0.02, ey * 0.82 + 0.02); }
      c.quadraticCurveTo(-0.34 - back, ty * 0.3, -0.3, 0.02); c.closePath(); c.fill();
    }
  }
  c.restore();
}

const hang = [new Strip(9, 0.44, 2, 1.1), new Strip(7, 0.3, 8, 1.1)];
/** Crouched on top of the pole, facing us. The soles are on 0,0; `up` lifts the head. */
function perched(f: Film, H: number, look: Look, up: number) {
  const tone = look.tone ?? 0.5; const dye = (s: string, d = 0) => mix(look.body, s, tone * (1 - d)); const lit = (s: string, k: number) => shade.rgb(dye(s), look.light.color, k * (0.35 + tone * 0.65)); const w = SURVIVOR; const L: P = [look.light.x, look.light.y]; const o = (k: number): [number, number] => [L[0] * H * k, L[1] * H * k];
  const b = Math.sin(f.n * 1.7) * 0.004; const h = (x: number, y: number): [number, number] => [x * H, y * H]; const s3 = (x: number, y: number, r: number) => [x * H, y * H, r * H] as const;
  const box = [-H * 0.55, -H * 0.95, H * 0.55, H * 0.4] as const;
  figure(f, box, H * 0.007, look.light, (c) => {
    // Pack behind the shoulders, then the coat hanging off the back of the pole.
    const roll = new Path2D(); roll.roundRect(-H * 0.17, -H * 0.62, H * 0.34, H * 0.1, H * 0.05); cel(c, roll, dye('#8a6a45', 0.3), lit('#8a6a45', 0.24), ...o(0.02)); c.strokeStyle = dye('#2a2520'); c.lineWidth = H * 0.008; c.beginPath(); c.moveTo(...h(0.13, -0.6)); c.quadraticCurveTo(...h(0.15, -0.74), ...h(0.145 + Math.sin(f.n * 2) * 0.004, -0.87)); c.stroke();
    cel(c, poly([h(-0.12, -0.3), h(-0.17, 0.02), h(-0.2, 0.2 + b * 3), h(-0.13, 0.17), h(-0.09, 0.235), h(-0.06, 0.0), h(0.06, 0.0), h(0.1, 0.22), h(0.14, 0.16), h(0.2, 0.19 - b * 3), h(0.17, 0.02), h(0.12, -0.3)]), dye(w.coat, 0.55), lit(w.coat, 0.05), ...o(0.02));
    for (const s of [-1, 1]) {
      // Shin and boot first, the thigh comes over them.
      cel(c, sleeve([s3(s * 0.3, -0.27, 0.055), s3(s * 0.17, -0.12, 0.052), s3(s * 0.085, -0.045, 0.042)]), dye(w.trousers, 0.5), lit(w.trousers, 0.1), ...o(0.022));
      const boot = new Path2D(); boot.moveTo(...h(s * 0.03, -0.085)); boot.quadraticCurveTo(...h(s * 0.1, -0.12), ...h(s * 0.135, -0.07)); boot.quadraticCurveTo(...h(s * 0.165, -0.02), ...h(s * 0.15, 0.004)); boot.lineTo(...h(s * 0.016, 0.004)); boot.closePath(); cel(c, boot, dye(w.boots, 0.3), lit(w.boots, 0.24), ...o(0.014)); c.fillStyle = dye('#17110d'); c.fillRect(Math.min(s * 0.012, s * 0.156) * H, -H * 0.012, H * 0.144, H * 0.018); c.strokeStyle = 'rgba(230,200,160,0.4)'; c.lineWidth = H * 0.004; for (let i = 0; i < 3; i += 1) { c.beginPath(); c.moveTo(...h(s * (0.05 + i * 0.008), -0.075 + i * 0.018)); c.lineTo(...h(s * (0.115 + i * 0.006), -0.082 + i * 0.018)); c.stroke(); }
      cel(c, sleeve([s3(s * 0.06, -0.15, 0.08), s3(s * 0.19, -0.23, 0.082), s3(s * 0.325, -0.29, 0.064)]), dye(w.trousers, 0.22), lit(w.trousers, 0.24), ...o(0.036)); c.strokeStyle = 'rgba(0,0,0,0.36)'; c.lineWidth = H * 0.006; for (let i = 0; i < 4; i += 1) { c.beginPath(); c.moveTo(...h(s * (0.12 + i * 0.05), -0.15 - i * 0.016)); c.quadraticCurveTo(...h(s * (0.16 + i * 0.05), -0.2 - i * 0.016), ...h(s * (0.15 + i * 0.056), -0.255 - i * 0.012)); c.stroke(); }
    }
    // Body, folded forward.
    const torso = new Path2D(); torso.moveTo(...h(-0.075, -0.6)); torso.quadraticCurveTo(...h(-0.17, -0.585), ...h(-0.185, -0.5 + b)); torso.quadraticCurveTo(...h(-0.16, -0.3), ...h(-0.12, -0.12)); torso.lineTo(...h(0.12, -0.12)); torso.quadraticCurveTo(...h(0.16, -0.3), ...h(0.185, -0.5 + b)); torso.quadraticCurveTo(...h(0.17, -0.585), ...h(0.075, -0.6)); torso.closePath(); cel(c, torso, dye(w.coat, 0.4), lit(w.coat, 0.2), ...o(0.045));
    c.strokeStyle = dye('#231913'); c.lineWidth = H * 0.022; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(...h(s * 0.12, -0.575)); c.quadraticCurveTo(...h(s * 0.13, -0.42), ...h(s * 0.12, -0.24)); c.stroke(); } c.strokeStyle = 'rgba(0,0,0,0.36)'; c.lineWidth = H * 0.006; for (let i = 0; i < 5; i += 1) { c.beginPath(); c.moveTo(...h(-0.09 + i * 0.01, -0.2 - i * 0.055)); c.quadraticCurveTo(...h(0, -0.17 - i * 0.055), ...h(0.08 - i * 0.012, -0.215 - i * 0.05)); c.stroke(); }
    for (const s of [-1, 1]) {
      // Forearms rest on the knees, hands hang.
      cel(c, sleeve([s3(s * 0.165, -0.53 + b, 0.062), s3(s * 0.265, -0.41, 0.052), s3(s * 0.335, -0.33, 0.044)]), dye(w.coat, 0.28), lit(w.coat, 0.28), ...o(0.03)); cel(c, sleeve([s3(s * 0.33, -0.335, 0.046), s3(s * 0.39, -0.3, 0.04), s3(s * 0.418, -0.255, 0.035)]), dye(w.coat, 0.34), lit(w.coat, 0.24), ...o(0.024));
      const g = Math.sin(f.n * 1.3 + s) * 0.004; cel(c, sleeve([s3(s * 0.415, -0.26, 0.036), s3(s * 0.428 + g, -0.2, 0.035), s3(s * 0.42 + g, -0.15, 0.022)]), dye(w.gloves, 0.15), lit(w.gloves, 0.3), ...o(0.016)); c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = H * 0.005; for (const k of [-0.012, 0.002, 0.015]) { c.beginPath(); c.moveTo(...h(s * (0.424 + k) + g, -0.185)); c.lineTo(...h(s * (0.42 + k * 0.8) + g, -0.14)); c.stroke(); }
    }
  });
  hang[0].update(f, -0.015, -0.53, [0.32 + 0.2 * Math.sin(f.n * 0.9), 0]); hang[1].update(f, 0.03, -0.53, [0.4 + 0.2 * Math.sin(f.n * 1.1 + 1), 0]);
  const red = look.accent ?? 1; const sc = w.scarf!; const dr = (d: number) => mix(look.body, sc, red * (1 - d));
  figure(f, box, H * 0.006, { ...look.light, color: '#ffc09a' }, (c) => {
    for (const [k, w0, w1, d] of [[1, 0.062, 0.05, 0.42], [0, 0.085, 0.07, 0.08]] as const) {
      const st = hang[k]; const path = new Path2D(); const pts = Array.from({ length: st.n }, (_, i) => st.point(i)); pts.forEach(([x, y], i) => { const ww = lerp(w0, w1, i / (st.n - 1)) / 2; path.lineTo(...h(x - ww, y)); }); const [ex, ey] = pts[pts.length - 1]; for (let i = 1; i < 6; i += 1) path.lineTo(...h(ex - w1 / 2 + (w1 * i) / 6, ey + (i % 2 ? 0.05 + 0.02 * hash(i + k) : 0.006))); [...pts].reverse().forEach(([x, y], i) => { const ww = lerp(w1, w0, i / (st.n - 1)) / 2; path.lineTo(...h(x + ww, y)); }); path.closePath(); cel(c, path, dr(d + 0.35), dr(d), ...o(0.022));
      c.strokeStyle = 'rgba(60,6,4,0.5)'; c.lineWidth = H * 0.006; for (let i = 1; i < st.n - 1; i += 1) { const [x, y] = pts[i]; c.beginPath(); c.moveTo(...h(x - w0 * 0.4, y + 0.004 * (i % 3))); c.lineTo(...h(x + w0 * 0.42, y - 0.012 + 0.008 * (i % 2))); c.stroke(); }
    }
    for (const [y, r, d] of [[-0.545, 0.034, 0.3], [-0.578, 0.032, 0.08]] as const) cel(c, sleeve([s3(-0.115, y - 0.018, r * 0.8), s3(0, y + 0.022, r), s3(0.115, y - 0.018, r * 0.8)]), dr(d + 0.3), dr(d), ...o(0.012));
  });
  // Head: bowed, only the top of the hood; then it comes up and the goggles catch the sun.
  const hy = lerp(-0.62, -0.668, up);
  figure(f, box, H * 0.007, look.light, (c) => {
    c.save(); c.translate(0, hy * H); c.scale(H, H);
    const hood = new Path2D(); hood.moveTo(-0.132, 0.1); hood.bezierCurveTo(-0.128, 0.02, -0.142, -0.07, -0.074, -0.128); hood.quadraticCurveTo(-0.03, -0.158, 0.016, -0.182); hood.quadraticCurveTo(0.04, -0.15, 0.08, -0.124); hood.bezierCurveTo(0.142, -0.07, 0.126, 0.02, 0.134, 0.1); hood.quadraticCurveTo(0, 0.142, -0.132, 0.1); hood.closePath(); cel(c, hood, dye(w.coat, 0.3), lit(w.coat, 0.26), L[0] * 0.05, L[1] * 0.05);
    const open = lerp(0.055, 0, up); const dark = new Path2D(); dark.moveTo(-0.07, 0.09); dark.bezierCurveTo(-0.098, 0.02 + open, -0.078, -0.05 + open * 1.6, 0.006, -0.112 + open * 2.2); dark.bezierCurveTo(0.082, -0.05 + open * 1.6, 0.1, 0.02 + open, 0.072, 0.09); dark.quadraticCurveTo(0, 0.116, -0.07, 0.09); dark.closePath(); c.fillStyle = mix(look.body, '#000000', 0.4); c.fill(dark);
    c.save(); c.clip(dark); const face = new Path2D(); face.ellipse(0, 0.03 + open, 0.058, 0.074, 0, 0, TAU); cel(c, face, dye(w.skin, 0.62), lit(w.skin, 0.02), L[0] * 0.02, L[1] * 0.02); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 0.006; c.beginPath(); c.moveTo(-0.018, 0.074 + open); c.quadraticCurveTo(0.004, 0.08 + open, 0.022, 0.07 + open); c.stroke();
    c.fillStyle = dye('#1c1512'); c.fillRect(-0.1, -0.006 + open, 0.2, 0.026); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.031, 0.006 + open, 0.033, 0.029, 0, 0, TAU); c.fillStyle = dye('#3a2c22'); c.fill(); c.beginPath(); c.ellipse(s * 0.031, 0.006 + open, 0.024, 0.021, 0, 0, TAU); c.fillStyle = shade.rgb('#1a0f08', '#ffb765', 0.2 + 0.42 * up); c.fill(); c.fillStyle = `rgba(255,240,214,${0.25 + 0.65 * up})`; c.beginPath(); c.ellipse(s * 0.031 + 0.007, -0.002 + open, 0.007, 0.005, -0.5, 0, TAU); c.fill(); } c.restore();
    c.strokeStyle = 'rgba(0,0,0,0.32)'; c.lineWidth = 0.007; c.beginPath(); c.moveTo(0.014, -0.176); c.quadraticCurveTo(0.018, -0.14, 0.006, -0.112 + open * 2.2); c.moveTo(-0.118, -0.02); c.quadraticCurveTo(-0.09, 0.02, -0.096, 0.07); c.moveTo(0.12, -0.02); c.quadraticCurveTo(0.092, 0.02, 0.098, 0.07); c.stroke(); c.restore();
  });
  if (up > 0.5) { const a = smooth(0.5, 0.9, up); for (const s of [-1, 1]) { glow(f, s * 0.031 * H + H * 0.008, (hy - 0.002) * H, H * 0.022, '#fff0cf', a * 0.8, false); glow(f, s * 0.031 * H, (hy + 0.004) * H, H * 0.07, '#ffb765', a * 0.3, false); } }
}

/** `from` is the bar the name lands on, `beat` when the crows go, `to` the cut to the road. */
/** On a phone the same shot is a picture at the top of the page, with the name below it. */
export function entrance(f: Film, T: number, from: number, beat: number, to: number) {
  const { c, W } = f; const z = 0.6;
  if (W < 900) {
    c.fillStyle = '#0a1317'; c.fillRect(0, 0, W, 1000);
    c.save(); c.translate(0, -28); c.scale(z, z); outside({ ...f, W: W / z }, T, from, beat, to, true); c.restore();
    const g = c.createLinearGradient(0, 330, 0, 640); g.addColorStop(0, 'rgba(8,16,20,0)'); g.addColorStop(0.42, 'rgba(8,16,20,0.82)'); g.addColorStop(1, 'rgba(8,16,20,0.97)'); solid(f, (q) => { q.fillStyle = q === c ? g : '#000'; const m = q.globalAlpha; if (q !== c) q.globalAlpha = 0.9; q.fillRect(0, q === c ? 330 : 440, W, 700); q.globalAlpha = m; });
  } else outside(f, T, from, beat, to, false);
  // Dark on the side where the name goes.
  if (W >= 900) { const g = c.createLinearGradient(0, 0, W * 0.56, 0); g.addColorStop(0, 'rgba(9,20,25,0.72)'); g.addColorStop(0.6, 'rgba(9,20,25,0.42)'); g.addColorStop(1, 'rgba(9,20,25,0)'); c.fillStyle = g; c.fillRect(0, 0, W * 0.56, 1000); }
  vignette(f, 0.5);
  const leave = Math.pow(span(to - 0.32, to, T), 2);
  c.fillStyle = `rgba(255,241,216,${Math.exp(-(T - from) * 6) * 0.95})`; c.fillRect(0, 0, W, 1000);
  if (leave > 0) { c.fillStyle = `rgba(255,241,216,${leave * 0.95})`; c.fillRect(0, 0, W, 1000); }
}
function outside(f: Film, T: number, from: number, beat: number, to: number, tall: boolean) {
  const s = nightSets.prepare(); const { c, W } = f; const t = T - from;
  const u = span(0, to - from, t); const px = tall ? W * 0.5 : W * 0.68; const top = tall ? 560 : 600; const leave = Math.pow(span(to - 0.32, to, T), 2);
  camera(f, W / 2, 500 + lerp(34, -10, out(u)), lerp(1.16, 1.0, out(t / 2.2)) * (1 + leave * 0.35), () => {
    c.drawImage(s.morning, px - 1300, -300, 2600, 1500);
    const [sx, sy, R] = [px + 6, 372 - 26 * u, tall ? 300 : 356];
    glow(f, sx, sy, R * 2.3, '#ffd9a0', 0.5);
    emit(f, (q) => { const g = q.createRadialGradient(sx, sy + R * 0.2, R * 0.1, sx, sy, R); g.addColorStop(0, '#fff0d0'); g.addColorStop(0.7, '#ffe0b0'); g.addColorStop(1, '#ffc98c'); q.fillStyle = g; q.beginPath(); q.arc(sx, sy, R, 0, TAU); q.fill(); }, 0.1);
    c.save(); c.beginPath(); c.arc(sx, sy, R, 0, TAU); c.clip(); c.fillStyle = 'rgba(205,150,98,0.36)'; for (let i = 0; i < 6; i += 1) c.fillRect(sx - R, sy + R * (0.18 + i * 0.14) + Math.sin(f.n * 0.3 + i) * 3, R * 2, 5 + i * 5); c.restore();
    drift(f, vapour('#e9cfa2', 3, 0.4), 330, 280, 9, 0.6, 2300);
    put(f, s.worksFar, px - 1240 - 14 * u, 440, 2400, 560);
    drift(f, vapour('#e3c79a', 6, 0.36), 620, 280, 14, 0.85, 2100, 300);
    put(f, s.works, px - 1180 - 40 * u, 560, 2600, 520);
    drift(f, vapour('#b9a582', 4, 0.4), 760, 240, 22, 0.8, 1900);
    // Wires, one of them still up.
    c.strokeStyle = '#120d0b'; c.lineCap = 'round'; const y0 = top + 236; for (const [dx, w, sag, far] of [[-174, 4, 120, -900], [-118, 3, 160, -900], [108, 3, 150, 900], [164, 4, 110, 900]] as const) { c.lineWidth = w; const sw = Math.sin(f.n * 1.1 + dx) * 7; c.beginPath(); c.moveTo(px + dx, y0 - 4); if (dx === 108) c.bezierCurveTo(px + 190, y0 + 60, px + 196 + sw, y0 + 220, px + 176 + sw * 2, y0 + 420); else c.quadraticCurveTo(px + dx + far * 0.5, y0 + sag + sw, px + dx + far, y0 - 90); c.stroke(); }
    put(f, s.pole, px - 210, top - 2, 420, 760);
    const look: Look = { body: '#140d0b', tone: 0.36, accent: 1, light: { color: '#ffdca6', x: 0.5, y: -0.86, a: 1 } };
    // K-7 has opinions about the height.
    const gone = T > beat; c.save(); c.translate(px + 118, top + 236); c.rotate(-0.08 + Math.sin(f.n * 9) * 0.012 * (gone ? 1 : 2)); k7Cel(f, 'pole-k7', 118, 15, (g) => k7(g, 118, 0, { ...look, body: '#17130f' }, { sit: true, shade: 0.3, mood: T < beat + 0.55 ? 'scared' : 'happy', look: T < beat ? [-0.3, 1] : T < beat + 0.55 ? [0.2, -1] : [-0.4, 0], wave: smooth(beat + 0.5, beat + 0.7, T) })); c.restore();
    const H = tall ? 520 : 590; const up = io(span(beat - 0.12, beat + 0.42, T));
    c.save(); c.translate(px, top); cels(f, 'pole-hero', 15, [-H * 0.62, -H * 1.02, H * 0.62, H * 0.44], (g) => perched(g, H, look, up)); c.restore();
    // Crows.
    const ink = '#0b0a0b'; const headY = top - H * 0.76;
    if (!gone) crow(f, px + 8, headY - 8 + Math.sin(f.n * 1.7) * 1.4, 62, 0, 0, Math.sin(T * 1.3) > 0.2 ? 1 : -1, ink);
    for (let i = 0; i < 13; i += 1) {
      const lag = i ? 0.05 + 0.4 * hash(i + 2) : 0; const v = T - beat - lag; const side = i % 2 ? 1 : -1; const [ox, oy] = i ? [px + side * (110 + 60 * (i % 4)), i % 3 ? top + 224 : top + 262] : [px, headY - 10];
      if (v < 0) { if (i && i < 8) crow(f, px + [-174, -118, 176, -150, 206, -310, 330][i - 1], (i === 6 || i === 7 ? top + 262 : top + 214) + Math.sin(f.n * 1.4 + i) * 2 - 4, 36 + 8 * hash(i), 0, 0, i % 2 ? 1 : -1, ink); continue; }
      const a = i ? -Math.PI / 2 + side * (0.35 + 0.9 * hash(i + 4)) : -1.9; const d = 300 * v + 620 * v * v * (0.7 + 0.6 * hash(i + 6)); const size = (i ? 40 : 58) + v * (30 + 95 * hash(i + 8)); const x = ox + Math.cos(a) * d; const y = oy + Math.sin(a) * d * 0.72;
      crow(f, x, y, size, T * (17 - size * 0.02) + i * 1.7, 1, Math.cos(a) > 0 ? 1 : -1, ink, (Math.cos(a) > 0 ? -1 : 1) * 0.3);
    }
    if (gone) { c.fillStyle = ink; for (let i = 0; i < 16; i += 1) { const v = T - beat; const x = px + (hash(i) - 0.5) * 420 + Math.sin(v * 3 + i) * 30; const y = headY + 40 + v * (60 + 90 * hash(i + 3)) + (hash(i + 5) - 0.6) * 260; c.save(); c.translate(x, y); c.rotate(Math.sin(v * 4 + i) * 1.4); c.globalAlpha = 0.85 * (1 - span(1.2, 1.7, v)); c.beginPath(); c.ellipse(0, 0, 11, 2.6, 0, 0, TAU); c.fill(); c.restore(); } }
  });
}
