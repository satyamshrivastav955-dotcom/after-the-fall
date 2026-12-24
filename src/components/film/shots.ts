import { clamp, rgba, TAU } from '@/components/live/kit';
import { at, solid, type Film } from './stage';

/** Small things every shot uses: easing on the opening's clock, the camera, and full-frame washes. */
export const io = (t: number) => { const k = clamp(t); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
export const out = (t: number) => 1 - Math.pow(1 - clamp(t), 4);
export const span = (a: number, b: number, t: number) => clamp((t - a) / (b - a));
/** A hit that dies away: 1 at `hit`, about 0.02 after `tail` seconds. */
export const kick = (t: number, hit: number, tail = 0.5) => (t < hit ? 0 : Math.exp((-(t - hit) / tail) * 4));
/** Everything inside is seen by a camera at cx,cy. */
export const camera = (f: Film, cx: number, cy: number, zoom: number, draw: () => void, turn = 0) => at(f, f.W / 2, 500, zoom, () => { f.c.translate(-cx, -cy); draw(); }, turn);
const flat = (f: Film, draw: () => void) => { const k = f.c.canvas.height / 1000; f.c.save(); f.c.setTransform(k, 0, 0, k, 0, 0); draw(); f.c.restore(); };
export const wash = (f: Film, color: string, a: number) => { if (a > 0.002) flat(f, () => { f.c.fillStyle = rgba(color, Math.min(1, a)); f.c.fillRect(0, 0, f.W, 1000); }); };
export const black = (f: Film, a: number) => { if (a <= 0.002) return; solid(f, (c) => { const m = c.globalAlpha; c.globalAlpha = Math.min(1, a); c.fillStyle = '#030506'; c.fillRect(-50, -50, f.W + 100, 1100); c.globalAlpha = m; }); };
/** Lettering inside the picture: signs and titles, and everything the machines print small. */
export const DISPLAY = 'Syne, "Arial Black", sans-serif';
export const PRINT = 'Manrope, system-ui, sans-serif';
export function beam(f: Film, x: number, y: number, len: number, a: number, color: string, power: number) {
  const { c } = f;
  c.save(); c.translate(x, y); c.rotate(a); c.globalCompositeOperation = 'lighter';
  const g = c.createLinearGradient(0, 0, len, 0); g.addColorStop(0, rgba(color, power)); g.addColorStop(1, rgba(color, 0));
  c.fillStyle = g; c.beginPath(); c.moveTo(0, -4); c.lineTo(len, -len * 0.13); c.lineTo(len, len * 0.13); c.lineTo(0, 4); c.fill(); c.restore();
}
export const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
