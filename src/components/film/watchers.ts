import { clamp, hash, lerp, noise, rgba, smooth, TAU } from '@/components/live/kit';
import { out, span } from './shots';
import { cels, emit, glow, solid, type Film } from './stage';

/** A wall of screens. First they are off, then red, and then, one after another, each of them opens an eye. */
type C = CanvasRenderingContext2D;
/** x, y, width, height, tilt, when it wakes (seconds after the tap), how close the eye is. */
const SCREENS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [-70, -318, 400, 262, 0, 1.33, 1],
  [-352, -300, 252, 158, -0.02, 0.66, 1.1], [-566, -322, 190, 124, 0.025, 1.0, 1.7], [-592, -176, 224, 168, -0.015, 0.83, 0.95], [-346, -124, 176, 120, 0.02, 1.16, 2.1], [-150, -36, 92, 74, 0, 1.5, 0.9],
  [358, -326, 230, 150, 0.018, 0.5, 1.2], [350, -152, 128, 100, -0.02, 1.08, 1.8], [494, -160, 118, 190, 0, 0.75, 1.0], [352, -38, 126, 92, 0.015, 1.41, 1.0], [-560, 10, 158, 108, 0.03, 1.24, 1.4], [-384, 12, 110, 84, -0.03, 1.58, 1.0],
];

function lookOut(q: C, w: number, h: number, zoom: number, open: number, gx: number, gy: number, n: number, seed: number) {
  // Everything in units of the eye: half its width is 1.
  const u = Math.min(w * 0.42, h * 0.78) * zoom; q.save(); q.scale(u, u);
  const lid = 0.06 + 0.52 * open; const low = 0.05 + 0.34 * open;
  const upper = (k: number, dy = 0) => { q.moveTo(-1.02 * k, 0.1 + dy); q.bezierCurveTo(-0.55 * k, -lid * 1.5 + dy, 0.42 * k, -lid * 1.62 + dy, 1.04 * k, -0.04 + dy); };
  const lower = () => { q.bezierCurveTo(0.5, low * 1.36, -0.45, low * 1.5, -1.02, 0.1); };
  // Skin: brow shadow, socket, cheek.
  const s = q.createRadialGradient(0.1, -0.1, 0.2, 0, 0, 1.9); s.addColorStop(0, '#c81e10'); s.addColorStop(0.5, '#8d120b'); s.addColorStop(1, '#3a0504'); q.fillStyle = s; q.fillRect(-4, -4, 8, 8);
  q.fillStyle = 'rgba(30,2,2,0.5)'; q.beginPath(); q.moveTo(-1.5, -0.62); q.quadraticCurveTo(-0.1, -1.36, 1.55, -0.72); q.quadraticCurveTo(0.2, -1.02, -1.5, -0.62); q.fill(); q.fillStyle = 'rgba(255,90,50,0.35)'; q.beginPath(); q.moveTo(-1.1, 0.5); q.quadraticCurveTo(0, 0.95, 1.3, 0.42); q.quadraticCurveTo(0.2, 1.4, -1.1, 0.5); q.fill();
  // The ball, the iris and the pupil.
  q.save(); q.beginPath(); upper(1); lower(); q.clip();
  const ball = q.createLinearGradient(0, -0.6, 0, 0.5); ball.addColorStop(0, '#7a0f08'); ball.addColorStop(0.45, '#ff6a40'); ball.addColorStop(1, '#e8401f'); q.fillStyle = ball; q.fillRect(-1.2, -1, 2.4, 2);
  const [ix, iy, ir] = [gx * 0.4, -0.06 + gy * 0.2, 0.44]; const iris = q.createRadialGradient(ix, iy, 0.08, ix, iy, ir); iris.addColorStop(0, '#2a0302'); iris.addColorStop(0.55, '#8a1409'); iris.addColorStop(0.86, '#4a0805'); iris.addColorStop(1, '#160101'); q.fillStyle = iris; q.beginPath(); q.arc(ix, iy, ir, 0, TAU); q.fill();
  q.strokeStyle = 'rgba(255,120,70,0.55)'; q.lineWidth = 0.012; q.beginPath(); for (let i = 0; i < 44; i += 1) { const a = (i / 44) * TAU; const r0 = 0.19 + 0.05 * hash(i + seed); const r1 = 0.3 + 0.1 * hash(i + seed + 9); q.moveTo(ix + Math.cos(a) * r0, iy + Math.sin(a) * r0); q.lineTo(ix + Math.cos(a + 0.05) * r1, iy + Math.sin(a + 0.05) * r1); } q.stroke();
  q.fillStyle = '#0a0000'; q.beginPath(); q.arc(ix, iy, 0.155 + 0.02 * Math.sin(n * 2 + seed), 0, TAU); q.fill();
  q.fillStyle = '#ffd9c8'; q.beginPath(); q.ellipse(ix + 0.14, iy - 0.15, 0.062, 0.05, 0.4, 0, TAU); q.fill(); q.fillStyle = 'rgba(255,190,160,0.5)'; q.beginPath(); q.ellipse(ix - 0.14, iy + 0.16, 0.05, 0.03, 0.4, 0, TAU); q.fill();
  q.fillStyle = 'rgba(20,0,0,0.42)'; q.beginPath(); upper(1.05); q.lineTo(1.1, 0.12); q.bezierCurveTo(0.4, -lid * 1.05, -0.5, -lid * 0.95, -1.05, 0.22); q.fill(); q.restore();
  // Lids and lashes, in ink.
  q.strokeStyle = '#120101'; q.lineCap = 'round'; q.lineWidth = 0.075; q.beginPath(); upper(1); q.stroke(); q.lineWidth = 0.028; q.beginPath(); q.moveTo(1.04, -0.04); lower(); q.stroke(); q.lineWidth = 0.032; q.beginPath(); upper(1.08, -0.17); q.stroke();
  q.fillStyle = '#120101'; for (let i = 0; i < 17; i += 1) { const k = i / 16; const x = lerp(-0.84, 1.02, k); const y = -lid * 1.18 * Math.sin((k * 0.92 + 0.06) * Math.PI) + 0.04; const a = lerp(-2.5, -0.5, k); const l = (0.2 + 0.13 * Math.sin(k * Math.PI) + 0.05 * hash(i + seed)) * (0.7 + 0.3 * open); q.beginPath(); q.moveTo(x - 0.024, y); q.quadraticCurveTo(x + Math.cos(a) * l * 0.5 - 0.02, y + Math.sin(a) * l * 0.7, x + Math.cos(a) * l, y + Math.sin(a) * l); q.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 0.03, y + Math.sin(a) * l * 0.5, x + 0.024, y); q.fill(); }
  q.lineWidth = 0.018; q.beginPath(); for (let i = 0; i < 12; i += 1) { const k = i / 11; const x = lerp(-0.7, 0.85, k); const y = low * 1.02 * Math.sin((k * 0.9 + 0.08) * Math.PI) + 0.03; q.moveTo(x, y); q.lineTo(x + lerp(-0.08, 0.08, k), y + 0.12); } q.stroke();
  q.restore();
}

/** `t` is seconds since the tap. `person` is where whoever is holding the phone stands, in room units; at `turn` they all look at us instead. */
export function screens(f: Film, t: number, person: readonly [number, number], turn: number) {
  SCREENS.forEach(([x, y, w, h, a, wake, zoom], i) => {
    const on = t > wake ? (t < wake + 0.14 ? 0.35 + 0.65 * Math.round(noise(t * 70 + i)) : 1) : 0;
    const open = out(span(wake + 0.16 + 0.1 * hash(i), wake + 0.5 + 0.12 * hash(i), t)) * (1 - 0.94 * Math.exp(-Math.pow((((t + hash(i) * 3) % 2.7) - 2.1) / 0.055, 2)));
    f.c.save(); f.c.translate(x + w / 2, y + h / 2); f.c.rotate(a);
    // Cheap screens: a dozen pictures a second.
    cels(f, `screen-${i}`, t < wake + 0.6 ? 15 : 10, [-w / 2 - 10, -h / 2 - 10, w / 2 + 10, h / 2 + 10], (o) => {
    const { c } = o;
    solid(o, (q) => { q.fillStyle = '#07090b'; q.beginPath(); q.roundRect(-w / 2 - 9, -h / 2 - 9, w + 18, h + 18, 7); q.fill(); if (!on) { const g = q.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, '#1b2327'); g.addColorStop(0.4, '#0d1215'); g.addColorStop(1, '#090c0e'); q.fillStyle = g; q.fillRect(-w / 2, -h / 2, w, h); } });
    if (on) {
      const [mx, my] = [x + w / 2, y + h / 2]; const k = clamp(turn); const gx = lerp(clamp((person[0] - mx) / 300, -1, 1), 0, k); const gy = lerp(clamp((person[1] - my) / 260, -1, 1), 0, k);
      emit(o, (q) => { q.save(); q.beginPath(); q.rect(-w / 2, -h / 2, w, h); q.clip(); const m = q.globalAlpha; q.globalAlpha = m * on; if (t < wake + 0.1) { q.fillStyle = '#ff3a1e'; q.fillRect(-w / 2, -h / 2, w, h); } else lookOut(q, w, h, zoom, open, gx, gy, f.n, i * 7); q.globalAlpha = m; q.restore(); }, 0.55);
      // Scan lines, a fault now and then, the curve of the glass.
      c.fillStyle = 'rgba(0,0,0,0.26)'; for (let yy = -h / 2; yy < h / 2; yy += 4.4) c.fillRect(-w / 2, yy, w, 1.7);
      if (noise(f.n * 3 + i * 5) > 0.8) { const yy = (hash(Math.floor(f.n * 14) + i) - 0.5) * h; c.fillStyle = 'rgba(255,150,110,0.4)'; c.fillRect(-w / 2, yy, w, 3 + 7 * hash(i)); }
      const g = c.createLinearGradient(-w / 2, -h / 2, w * 0.1, h * 0.3); g.addColorStop(0, 'rgba(255,220,200,0.18)'); g.addColorStop(0.5, 'rgba(255,220,200,0)'); c.fillStyle = g; c.fillRect(-w / 2, -h / 2, w, h);
    }
    c.strokeStyle = rgba(on ? '#ff6a44' : '#9fc4dd', on ? 0.5 : 0.2); c.lineWidth = 1.6; c.strokeRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16);
    });
    f.c.restore();
  });
  const lit = smooth(0.5, 1.7, t); if (lit > 0) glow(f, 20, -150, 760, '#ff2a14', 0.34 * lit);
}
