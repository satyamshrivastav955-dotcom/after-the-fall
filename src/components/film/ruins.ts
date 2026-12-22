import { hash, lerp, rgba, TAU } from '@/components/live/kit';
import { brushed, dab, wall } from './brush';
import { paint, type Pic } from './stage';

/** The big broken things on the way: a motorway that stops in mid-air, a fairground wheel, and an arcade of arches. */
type C = CanvasRenderingContext2D;
export interface Ruin { pic: Pic; w: number; h: number }
const face = (c: C, h: number, top: string, fog: string) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(0.62, top); g.addColorStop(1, fog); return g; };
/** Light along the top and one side of whatever has been drawn so far. */
function rimmed(c: C, w: number, h: number, rim: string, dx: number, a: number) {
  const copy = paint(w, h, c.canvas.width / w, (q) => { q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(c.canvas, 0, 0); q.globalCompositeOperation = 'destination-out'; const k = c.canvas.width / w; q.drawImage(c.canvas, dx * k, 3 * k); q.globalCompositeOperation = 'source-in'; q.fillStyle = rim; q.fillRect(0, 0, c.canvas.width, c.canvas.height); q.restore(); });
  c.globalAlpha = a; c.drawImage(copy, 0, 0, w, h); c.globalAlpha = 1;
}
const bars = (c: C, x: number, y: number, n: number, seed: number, dir = 1) => { c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i < n; i += 1) { const l = 26 + 50 * hash(seed + i); c.moveTo(x, y + i * 7); c.quadraticCurveTo(x + dir * l * 0.6, y + i * 7 + 2, x + dir * l, y + i * 7 + l * (hash(seed + i + 4) - 0.2)); } c.stroke(); };

export function overpass(top: string, fog: string, rim: string): Ruin {
  const [w, h] = [1500, 560];
  const pic = paint(w, h, 0.85, (c) => {
    c.fillStyle = face(c, h, top, fog); c.strokeStyle = top;
    // The deck, ending in the air, and the part that came down.
    c.beginPath(); c.moveTo(58, 98); c.lineTo(830, 128); c.lineTo(852, 150); c.lineTo(820, 158); c.lineTo(838, 182); c.lineTo(74, 160); c.lineTo(40, 148); c.lineTo(66, 130); c.lineTo(26, 116); c.fill(); c.lineWidth = 5; c.beginPath(); c.moveTo(96, 66); c.lineTo(520, 84); c.moveTo(600, 87); c.lineTo(800, 95); c.stroke(); for (let i = 3; i < 26; i += 1) if (hash(i * 3.1) > 0.18) c.fillRect(i * 32, 62 + i * 1.3, 4, 40); bars(c, 52, 112, 5, 13, -1);
    bars(c, 838, 146, 5, 3); c.save(); c.translate(1010, 400); c.rotate(0.62); c.fillRect(-190, -30, 380, 54); c.restore(); c.save(); c.translate(1300, 150); c.beginPath(); c.moveTo(-60, -14); c.lineTo(168, -10); c.lineTo(150, 12); c.lineTo(176, 26); c.lineTo(140, 50); c.lineTo(-34, 46); c.lineTo(-50, 20); c.lineTo(-74, 14); c.fill(); c.restore(); bars(c, 1240, 150, 4, 9, -1);
    for (const [x, k] of [[170, 1], [470, 1], [760, 0.94], [1390, 1]] as const) { c.beginPath(); c.moveTo(x - 62, 150); c.lineTo(x + 62, 150); c.lineTo(x + 30, 206); c.lineTo(x + 26 * k, h); c.lineTo(x - 26 * k, h); c.lineTo(x - 30, 206); c.fill(); }
    // A bus that nearly made it.
    c.save(); c.translate(742, 112); c.rotate(0.2); c.beginPath(); c.roundRect(-70, -62, 170, 62, 8); c.fill(); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5; i += 1) c.fillRect(-60 + i * 31, -52, 24, 20); c.globalCompositeOperation = 'source-over'; c.beginPath(); c.arc(-40, 2, 13, 0, TAU); c.arc(66, 2, 13, 0, TAU); c.fill(); c.restore();
    c.lineWidth = 3; for (let i = 0; i < 8; i += 1) { const x = 60 + i * 96; const l = 40 + 120 * hash(i + 20); c.beginPath(); c.moveTo(x, 158); c.quadraticCurveTo(x + 8, 158 + l * 0.5, x - 4, 158 + l); c.stroke(); }
    rimmed(c, w, h, rim, -3, 0.75);
  });
  return { pic: brushed(pic, wall(44, 4), { dark: top, light: rim, a: 0.13 }), w, h };
}

export function wheel(top: string, fog: string, rim: string): Ruin {
  const [w, h, R] = [760, 780, 300];
  const pic = paint(w, h, 0.9, (c) => {
    c.fillStyle = face(c, h, top, fog); c.strokeStyle = top; c.lineCap = 'round';
    const [x, y] = [380, 350];
    c.lineWidth = 15; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 170, h); c.moveTo(x, y); c.lineTo(x + 170, h); c.stroke(); c.lineWidth = 6; c.beginPath(); c.moveTo(x - 110, h - 190); c.lineTo(x + 110, h - 190); c.stroke();
    // The rim lost a bite, and most of its cabins.
    const [a0, a1] = [-0.35, TAU - 1.08]; c.lineWidth = 9; c.beginPath(); c.arc(x, y, R, a0, a1); c.stroke(); c.lineWidth = 5; c.beginPath(); c.arc(x, y, R - 34, a0 + 0.05, a1 - 0.09); c.stroke();
    c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 22; i += 1) { const a = a0 + ((a1 - a0) * i) / 21; const b = a + (a1 - a0) / 42; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); c.moveTo(x + Math.cos(a) * (R - 34), y + Math.sin(a) * (R - 34)); if (i < 21) c.lineTo(x + Math.cos(b) * R, y + Math.sin(b) * R); } c.stroke();
    c.beginPath(); c.arc(x, y, 26, 0, TAU); c.fill();
    for (let i = 0; i < 11; i += 1) { if (i === 3 || i === 8) continue; const a = a0 + ((a1 - a0) * (i * 2)) / 21; const [gx, gy] = [x + Math.cos(a) * R, y + Math.sin(a) * R]; c.save(); c.translate(gx, gy); c.rotate((hash(i) - 0.5) * 0.7); c.beginPath(); c.moveTo(0, 0); c.lineTo(-24, 20); c.lineTo(24, 20); c.fill(); c.fillRect(-22, 20, 4, 26); c.fillRect(18, 20, 4, 26); c.beginPath(); c.roundRect(-25, 40, 50, 24, [2, 2, 12, 12]); c.fill(); c.restore(); }
    c.save(); c.translate(x + 236, h - 30); c.rotate(0.9); c.beginPath(); c.roundRect(-28, -20, 56, 38, 8); c.fill(); c.restore();
    rimmed(c, w, h, rim, 3, 0.8);
  });
  return { pic: brushed(pic, dab(26, 4), { dark: top, light: rim, a: 0.1 }), w, h };
}

export function arches(top: string, fog: string, rim: string): Ruin {
  const [w, h] = [1300, 640];
  const pic = paint(w, h, 0.85, (c) => {
    c.fillStyle = face(c, h, top, fog); c.strokeStyle = top;
    // One long wall with a broken top; then the openings are cut out of it.
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, 300); c.lineTo(44, 268); c.lineTo(80, 150); c.lineTo(150, 128); c.lineTo(168, 96); c.lineTo(330, 90); c.lineTo(352, 60); c.lineTo(520, 66); c.lineTo(560, 112); c.lineTo(612, 118); c.lineTo(640, 206); c.lineTo(722, 236); c.lineTo(740, 330); c.lineTo(800, 352); c.lineTo(812, h); c.fill();
    c.globalCompositeOperation = 'destination-out'; const cut = (x: number, y: number, r: number, b: number) => { c.beginPath(); c.moveTo(x - r, b); c.lineTo(x - r, y); c.arc(x, y, r, Math.PI, 0); c.lineTo(x + r, b); c.fill(); };
    for (const x of [140, 330, 520, 700]) cut(x, 460, 66, h); for (const x of [180, 276, 372, 468, 564]) cut(x, 230, 28, 330); c.globalCompositeOperation = 'source-over';
    c.fillRect(20, 352, 760, 12); c.fillRect(60, 180, 560, 8);
    // Columns that hold up nothing any more.
    for (const [x, y] of [[900, 210], [1010, 330], [1120, 250], [1230, 420]] as const) { c.fillRect(x - 24, y, 48, h - y); c.fillRect(x - 34, y - 12, 68, 18); c.fillRect(x - 32, h - 30, 64, 30); c.beginPath(); c.moveTo(x - 30, y - 10); c.lineTo(x - 12, y - 34 - 20 * hash(x)); c.lineTo(x + 8, y - 16); c.lineTo(x + 22, y - 28); c.lineTo(x + 32, y - 8); c.fill(); }
    c.save(); c.translate(1066, h - 26); c.rotate(-0.08); c.fillRect(-90, -24, 180, 44); c.restore();
    c.strokeStyle = rgba(rim, 0.12); c.lineWidth = 2; for (const x of [900, 1010, 1120, 1230]) for (let k = -1; k < 2; k += 1) { c.beginPath(); c.moveTo(x + k * 12, 440); c.lineTo(x + k * 12, h - 34); c.stroke(); }
    c.lineWidth = 3; c.strokeStyle = top; for (let i = 0; i < 26; i += 1) { const x = lerp(40, 700, hash(i * 1.7)); const y = 100 + 260 * hash(i * 2.9); const l = 30 + 90 * hash(i); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 6, y + l * 0.5, x - 5, y + l); c.stroke(); }
    rimmed(c, w, h, rim, 3, 0.8);
  });
  return { pic: brushed(pic, wall(40, 6), { dark: top, light: rim, a: 0.14 }), w, h };
}
