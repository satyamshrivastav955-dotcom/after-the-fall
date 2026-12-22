import { hash, lerp, rgba, TAU } from '@/components/live/kit';
import { hex, mix, paint, type Pic } from './stage';

/** Painted scenery. Each piece is drawn once into its own picture, then moved by the camera. */
type C = CanvasRenderingContext2D;
export interface City { body: Pic; w: number; h: number; panes: readonly (readonly [number, number, number, number, number])[] }
export interface CityLook {
  w: number; h: number; seed: number; res?: number;
  /** Colour at the top of the towers, and the fog they sink into. */
  top: string; fog: string; rim: string;
  /** Side the light comes from: -1 left, 1 right. */
  side?: number;
  width: readonly [number, number]; height: readonly [number, number]; gap?: number;
  /** 0 = standing, 1 = wrecked. */
  ruin: number;
  /** Window cell. */
  cell?: readonly [number, number];
  fogAt?: number;
  /** Leave this x range empty. */
  clear?: readonly [number, number];
}

function roofline(c: C, x: number, w: number, y: number, h: number, seed: number, ruin: number) {
  c.beginPath(); c.moveTo(x, h);
  if (ruin < 0.05 || hash(seed + 5) > ruin + 0.25) {
    const step = hash(seed + 1);
    c.lineTo(x, y);
    if (step > 0.66) { c.lineTo(x + w * 0.22, y); c.lineTo(x + w * 0.22, y - w * 0.22); c.lineTo(x + w * 0.74, y - w * 0.22); c.lineTo(x + w * 0.74, y); }
    else if (step > 0.4) c.lineTo(x + w * 0.5, y - w * 0.14);
    c.lineTo(x + w, y);
  } else {
    const n = 5 + Math.floor(hash(seed + 2) * 4);
    const slope = (hash(seed + 3) - 0.5) * 2;
    for (let i = 0; i <= n; i += 1) {
      const u = i / n;
      const bite = (slope > 0 ? u : 1 - u) * Math.abs(slope) * w * 1.5 * ruin + hash(seed + i * 3.3) * w * 0.34 * ruin;
      const px = x + w * u;
      if (i) c.lineTo(px, y + bite * 0.92 + (hash(seed + i * 9.1) - 0.5) * w * 0.16);
      c.lineTo(px, y + bite);
    }
  }
  c.lineTo(x + w, h); c.closePath();
}

export function paintCity(o: CityLook): City {
  const panes: [number, number, number, number, number][] = [];
  const side = o.side ?? 1;
  const [cw, ch] = o.cell ?? [15, 22];
  const body = paint(o.w, o.h, o.res ?? 1, (c) => {
    let x = -o.width[1] * 0.4;
    let i = 0;
    while (x < o.w) {
      const s = o.seed * 100 + i * 7.7;
      const w = lerp(o.width[0], o.width[1], hash(s));
      const tall = lerp(o.height[0], o.height[1], Math.pow(hash(s + 1), 1.4));
      const y = o.h - tall;
      const next = x + w + (o.gap ?? 6) * hash(s + 2) * 3;
      if (o.clear && x + w > o.clear[0] && x < o.clear[1]) { x = next; i += 1; continue; }
      const tone = hash(s + 4) * 0.22;
      const shade = c.createLinearGradient(0, y, 0, o.h);
      shade.addColorStop(0, mix(o.top, o.fog, tone)); shade.addColorStop(o.fogAt ?? 0.85, mix(o.top, o.fog, 0.45 + tone)); shade.addColorStop(1, o.fog);
      // A wrecked tower keeps some of its frame standing above the break.
      if (o.ruin > 0.2 && hash(s + 6) < o.ruin) {
        c.strokeStyle = mix(o.top, o.fog, 0.25 + tone); c.lineWidth = Math.max(1.5, cw * 0.14);
        const up = tall * 0.16;
        for (let k = 0; k <= 4; k += 1) { const px = x + (w * k) / 4; const reach = up * hash(s + 20 + k); c.beginPath(); c.moveTo(px, y + w * 0.6); c.lineTo(px + (hash(s + 30 + k) - 0.5) * 5, y - reach); c.stroke(); }
        for (let k = 0; k < 4; k += 1) { if (hash(s + 40 + k) > 0.6) continue; const py = y + w * 0.3 - k * ch * 1.1; c.beginPath(); c.moveTo(x + w * 0.25 * Math.floor(hash(s + 50 + k) * 3), py); c.lineTo(x + w * (0.5 + 0.5 * hash(s + 60 + k)), py + 2); c.stroke(); }
      }
      roofline(c, x, w, y, o.h, s, o.ruin);
      c.fillStyle = shade; c.fill();
      c.save(); c.clip();
      // Light down one side, shade on the other.
      const g = c.createLinearGradient(x, 0, x + w, 0);
      const lit = rgba(o.rim, 0.3); const dark = 'rgba(0,0,0,0.22)';
      if (side > 0) { g.addColorStop(0, dark); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(0.93, rgba(o.rim, 0.07)); g.addColorStop(1, lit); }
      else { g.addColorStop(0, lit); g.addColorStop(0.07, rgba(o.rim, 0.07)); g.addColorStop(0.45, 'rgba(0,0,0,0)'); g.addColorStop(1, dark); }
      c.fillStyle = g; c.fillRect(x, y - w, w, o.h);
      const cols = Math.max(2, Math.floor((w - cw * 0.5) / cw));
      const inset = (w - cols * cw) / 2;
      const strip = hash(s + 8) > 0.6;
      for (let r = 0; r * ch < tall - ch; r += 1) {
        const py = y + ch * 0.7 + r * ch;
        if (strip) { c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(x + inset, py, w - inset * 2, ch * 0.42); }
        for (let k = 0; k < cols; k += 1) {
          const v = hash(s + r * 13.1 + k * 5.7);
          const [px, pw, ph] = [x + inset + k * cw + cw * 0.2, cw * 0.6, ch * 0.5];
          if (!strip) { c.fillStyle = v > 0.86 ? rgba(o.rim, 0.1) : `rgba(0,0,0,${0.16 + v * 0.16})`; c.fillRect(px, py, pw, ph); }
          panes.push([px, py, pw, ph, v]);
        }
      }
      // Stains and cracks.
      c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = 2;
      for (let k = 0; k < 3; k += 1) { const px = x + w * hash(s + 70 + k); c.beginPath(); c.moveTo(px, y); c.lineTo(px + (hash(s + 73 + k) - 0.5) * 14, y + tall * (0.2 + 0.4 * hash(s + 76 + k))); c.stroke(); }
      c.restore();
      // Roof clutter.
      const kit = hash(s + 9);
      c.strokeStyle = mix(o.top, o.fog, tone * 0.6); c.fillStyle = c.strokeStyle; c.lineWidth = Math.max(1.5, cw * 0.12);
      if (o.ruin < 0.5 || kit > 0.7) {
        if (kit < 0.32) { const px = x + w * 0.5; c.beginPath(); c.moveTo(px, y); c.lineTo(px, y - tall * 0.13); c.moveTo(px - 6, y - tall * 0.07); c.lineTo(px + 6, y - tall * 0.07); c.stroke(); }
        else if (kit < 0.55) { const r = Math.min(w * 0.16, cw * 1.2); c.fillRect(x + w * 0.62 - r, y - r * 2.4, r * 2, r * 1.6); c.beginPath(); c.moveTo(x + w * 0.62 - r * 1.1, y - r * 2.3); c.lineTo(x + w * 0.62, y - r * 3.2); c.lineTo(x + w * 0.62 + r * 1.1, y - r * 2.3); c.fill(); c.fillRect(x + w * 0.62 - r * 0.8, y - r, 2, r); c.fillRect(x + w * 0.62 + r * 0.6, y - r, 2, r); }
      }
      x = next; i += 1;
    }
  });
  return { body, w: o.w, h: o.h, panes };
}

/** The lit windows of a city, as their own picture so they can change colour. */
export function paintPanes(city: City, share: number, colors: readonly string[], res = 1): Pic {
  return paint(city.w, city.h, res, (c) => {
    for (const [x, y, w, h, v] of city.panes) {
      if (v > share) continue;
      c.globalAlpha = 0.45 + 0.55 * hash(v * 913);
      c.fillStyle = colors[Math.floor(hash(v * 377) * colors.length)];
      c.fillRect(x, y, w, h);
    }
  });
}

/** Rubble along the ground: `w` wide, its base on y = h. */
export function paintRubble(w: number, h: number, seed: number, color: string, rim: string, res = 1, wild = false): Pic {
  return paint(w, h, res, (c) => {
    c.fillStyle = color;
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w; x += 26) c.lineTo(x, h - h * (0.16 + 0.24 * hash(seed + x * 0.013) + 0.2 * Math.sin(x * 0.006 + seed) * Math.sin(x * 0.0021 + seed)));
    c.lineTo(w, h); c.fill();
    for (let i = 0; i < w / 60; i += 1) {
      const s = seed + i * 3.1;
      const [x, r] = [w * hash(s), h * (0.08 + 0.2 * hash(s + 1))];
      const y = h - h * (0.14 + 0.2 * hash(s + 2));
      c.save(); c.translate(x, y); c.rotate((hash(s + 3) - 0.5) * 1.3);
      c.fillStyle = color; c.fillRect(-r, -r * 0.5, r * 2, r);
      c.fillStyle = rgba(rim, 0.28); c.fillRect(-r, -r * 0.5, r * 2, Math.max(1, r * 0.07));
      c.restore();
      if (hash(s + 4) > 0.72) { c.strokeStyle = color; c.lineWidth = 2.5; for (let k = 0; k < 3; k += 1) { c.beginPath(); c.moveTo(x + k * 7, y); c.quadraticCurveTo(x + k * 9, y - h * 0.3, x + k * 12 + (hash(s + k) - 0.5) * 40, y - h * (0.35 + 0.3 * hash(s + k + 5))); c.stroke(); } }
      if (wild) {
        c.strokeStyle = color; c.lineWidth = 2;
        for (let k = 0; k < 7; k += 1) { const lean = (hash(s + k * 2.2) - 0.5) * h * 0.5; c.beginPath(); c.moveTo(x + k * 5, h); c.quadraticCurveTo(x + k * 5, h * 0.6, x + k * 5 + lean, h - h * (0.4 + 0.5 * hash(s + k))); c.stroke(); }
      }
    }
  });
}

/** An abandoned car, 300 x 110, standing on the bottom edge. */
export function paintCar(color: string, rim: string, seed = 1): Pic {
  return paint(300, 120, 1.2, (c) => {
    const flat = hash(seed) * 6;
    c.translate(0, 120); c.fillStyle = color;
    c.beginPath(); c.moveTo(10, -18); c.lineTo(12, -48); c.quadraticCurveTo(40, -60, 74, -62); c.lineTo(108, -96); c.quadraticCurveTo(160, -108, 200, -94); c.lineTo(232, -62); c.quadraticCurveTo(280, -58, 290, -40); c.lineTo(290, -16); c.closePath(); c.fill();
    for (const x of [66, 232]) { c.beginPath(); c.ellipse(x, -20 + flat * 0.4, 25, 21 - flat, 0, 0, TAU); c.fill(); c.strokeStyle = rgba(rim, 0.35); c.lineWidth = 2; c.beginPath(); c.arc(x, -20, 11, 0, TAU); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath(); c.moveTo(88, -63); c.lineTo(113, -90); c.lineTo(147, -96); c.lineTo(147, -63); c.fill(); c.beginPath(); c.moveTo(155, -63); c.lineTo(155, -96); c.quadraticCurveTo(180, -97, 194, -89); c.lineTo(214, -63); c.fill();
    c.strokeStyle = rgba(rim, 0.6); c.lineWidth = 2.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(14, -48); c.quadraticCurveTo(40, -60, 74, -62); c.lineTo(108, -96); c.quadraticCurveTo(160, -108, 200, -94); c.lineTo(232, -62); c.quadraticCurveTo(272, -58, 288, -42); c.stroke();
  });
}

/** A street lamp or power pole with the top bent over. */
export function paintPole(h: number, color: string, rim: string, bend: number, arms = false): Pic {
  return paint(240, h, 1, (c) => {
    c.translate(120, h); c.strokeStyle = color; c.lineCap = 'round'; c.lineWidth = 9;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0, -h * 0.6, bend * 26, -h * 0.86); c.stroke();
    if (arms) { c.lineWidth = 6; for (const k of [0.84, 0.74]) { c.beginPath(); c.moveTo(-62 + bend * 18, -h * k + 6 * bend); c.lineTo(62 + bend * 18, -h * k - 6 * bend); c.stroke(); } }
    else { c.lineWidth = 6; c.beginPath(); c.moveTo(bend * 26, -h * 0.86); c.quadraticCurveTo(bend * 34, -h * 0.96, bend * 34 + 60, -h * 0.95); c.stroke(); c.fillStyle = color; c.fillRect(bend * 34 + 48, -h * 0.955, 42, 12); }
    c.strokeStyle = rgba(rim, 0.5); c.lineWidth = 1.8; c.beginPath(); c.moveTo(4, 0); c.quadraticCurveTo(4, -h * 0.6, bend * 26 + 4, -h * 0.86); c.stroke();
  });
}

/** Asphalt with cracks, seen almost edge-on. */
export function paintGround(w: number, h: number, near: string, far: string, rim: string, seed: number): Pic {
  return paint(w, h, 1, (c) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, far); g.addColorStop(0.16, mix(far, near, 0.6)); g.addColorStop(1, near);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const [r, gr, b] = hex(rim);
    for (let i = 0; i < 150; i += 1) {
      const s = seed + i * 2.3; const y = Math.pow(hash(s), 2) * h; const k = y / h;
      c.fillStyle = `rgba(${r},${gr},${b},${0.05 + 0.1 * hash(s + 1) * (1 - k)})`;
      c.fillRect(w * hash(s + 2), y, 30 + 150 * hash(s + 3), 1 + 3 * k);
    }
    for (let i = 0; i < 26; i += 1) {
      const s = seed + i * 5.3; let [x, y] = [w * hash(s), h * hash(s + 1)];
      c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1 + (2 * y) / h; c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 6; k += 1) { x += 14 + 50 * hash(s + k); y += (hash(s + k + 9) - 0.5) * 14; c.lineTo(x, y); }
      c.stroke();
    }
    c.fillStyle = `rgba(${r},${gr},${b},0.16)`;
    for (let x = 40; x < w; x += 260) if (hash(x + seed) > 0.25) { c.beginPath(); c.moveTo(x, h * 0.36); c.lineTo(x + 120, h * 0.36); c.lineTo(x + 116, h * 0.36 + 9); c.lineTo(x - 8, h * 0.36 + 9); c.fill(); }
  });
}
