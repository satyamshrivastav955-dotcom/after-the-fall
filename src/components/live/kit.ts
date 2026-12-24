/** Shared by the project scenes (scenes.ts) and their runner (live-scene.tsx). Plain 2D canvas, no libraries. */
export interface Frame {
  c: CanvasRenderingContext2D;
  /** CSS pixels. */
  w: number;
  h: number;
  /** Seconds; stands still when motion is paused. */
  t: number;
  dt: number;
  /** 0 as the panel starts to rise into view, 1 as it is about to be covered by the next. */
  p: number;
  /** Pointer in CSS pixels, or null when it is not over the panel. */
  mouse: { x: number; y: number } | null;
  /** Centre and size of the area the text leaves free. */
  cx: number;
  cy: number;
  r: number;
}
export type Draw = (f: Frame) => void;

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = (current: number, target: number, rate: number, dt: number) => current + (target - current) * (1 - Math.exp(-rate * dt));
export const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** Smooth 1D value noise, 0..1. */
export const noise = (x: number) => { const i = Math.floor(x); const f = x - i; const u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u); };
export const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
export const sans = (px: number, weight = 500) => `${weight} ${px}px Manrope, system-ui, sans-serif`;

export function line(c: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], close = false) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
}

/** A stroke with a cheap glow: wide and faint, then thin and bright. */
export function glow(c: CanvasRenderingContext2D, color: string, width: number, strength = 1) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = rgba(color, 0.1 * strength); c.lineWidth = width * 7; c.stroke();
  c.strokeStyle = rgba(color, 0.2 * strength); c.lineWidth = width * 3; c.stroke();
  c.restore();
  c.strokeStyle = rgba(color, Math.min(1, 0.95 * strength)); c.lineWidth = width; c.stroke();
}

/** One soft dot per colour, drawn once and then stamped. */
const sprites = new Map<string, HTMLCanvasElement>();

export function halo(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
  if (r <= 0 || a <= 0) return;
  let sprite = sprites.get(color);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = 128;
    const s = sprite.getContext('2d')!;
    const g = s.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, rgba(color, 1));
    g.addColorStop(0.5, rgba(color, 0.32));
    g.addColorStop(1, rgba(color, 0));
    s.fillStyle = g;
    s.fillRect(0, 0, 128, 128);
    sprites.set(color, sprite);
  }
  const before = c.globalAlpha;
  c.globalAlpha = before * Math.min(1, a);
  c.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  c.globalAlpha = before;
}

/** Corner brackets, like a detection box. */
export function brackets(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k = 10) {
  c.beginPath();
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    const px = x + w * sx;
    const py = y + h * sy;
    c.moveTo(px + (sx ? -k : k), py);
    c.lineTo(px, py);
    c.lineTo(px, py + (sy ? -k : k));
  }
  c.stroke();
}
