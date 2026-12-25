import { clamp, hash, lerp, rgba, TAU } from '@/components/live/kit';
import { emit, figure, glow, type Film, type Light } from './stage';

/** The cast. Everyone stands on 0,0 facing right and is `H` units tall; the light on them comes from the scene. */
export interface Look { body: string; light: Light }
type C = CanvasRenderingContext2D;
type P = readonly [number, number];
const trace = (c: C, pts: readonly P[]) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
const limb = (c: C, pts: readonly P[], width: number, color?: string) => { if (color) c.strokeStyle = color; c.lineCap = 'round'; c.lineJoin = 'round'; trace(c, pts); c.lineWidth = width; c.stroke(); };
const disc = (c: C, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const slab = (c: C, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const joint = (from: P, a: number, len: number): P => [from[0] + Math.sin(a) * len, from[1] + Math.cos(a) * len];

export type Mood = 'calm' | 'happy' | 'scared';
const SHELL = '#a9793a';
export interface K7Pose {
  on?: number; mood?: Mood; look?: P; moving?: number; hop?: number; sit?: boolean; wave?: number; shade?: number; turn?: number;
  /** Another coat of paint, another bulb: for worlds lit in one colour. */
  shell?: string; eye?: string;
  /** Holds the right hand steady to carry something: out in front at 1, up beside the head at 2. */
  raise?: number;
  /** Draws what is in the right hand, and what is on the head (origin and `S` as for the body). */
  held?: (f: Film, hand: P, S: number) => void;
  worn?: (f: Film, head: P, S: number) => void;
}
/** K-7: one big lens, short legs, no dignity. `look` aims the pupil in -1..1. */
export function k7(f: Film, S: number, phase: number, look: Look, o: K7Pose) {
  const on = o.on ?? 1;
  const mood = o.mood ?? 'calm';
  const move = o.moving ?? 0;
  const [gx, gy] = o.look ?? [0, 0];
  const legs = o.sit ? S * 0.05 : S * 0.2;
  const wave = o.wave ?? 0;
  const up = mood === 'scared' ? 1 : 0;
  const paint = o.shell ?? SHELL;
  const shell = o.shade ? `color-mix(in srgb, ${paint} ${Math.round((1 - o.shade) * 100)}%, ${look.body})` : paint;
  f.c.save();
  f.c.translate(up * Math.sin(f.n * 46) * S * 0.012, -(o.hop ?? 0) * S);
  const waddle = Math.sin(phase) * 0.085 * move;
  const top = -legs - S * 0.34;
  const raise = o.raise ?? 0;
  const lift = Math.max(up, wave);
  const hand: P = [S * (0.3 + 0.1 * wave + 0.06 * wave * Math.sin(f.n * 11) + 0.17 * (raise > 1 ? 2 - raise : raise)), top + S * (0.32 - 0.52 * lift - 0.24 * raise)];
  const hy = top - S * 0.225 + Math.sin(f.n * 2.2) * S * 0.006 + gy * S * 0.03;
  const bend = Math.sin(f.n * 3 + phase) * S * 0.02 - gx * S * 0.03;
  const tip: P = [-S * 0.12 + bend, hy - S * 0.37];
  const tilt = gx * 0.05 + (o.turn ?? 0);
  const twist = (c: C) => { c.translate(S * 0.01, top); c.rotate(tilt); c.translate(-S * 0.01, -top); };
  figure(f, [-S * 0.6, -S * 1.2, S * 0.7, S * 0.2], S * 0.016, look.light, (c) => {
    c.fillStyle = look.body; c.strokeStyle = look.body;
    for (const side of [-1, 1]) {
      const ph = phase + (side > 0 ? Math.PI : 0);
      const [step, lift] = [Math.sin(ph) * move * S * 0.1, Math.max(0, Math.cos(ph)) * S * 0.07 * move];
      if (o.sit) { limb(c, [[side * S * 0.1, -S * 0.05], [side * S * 0.1 + S * 0.18, -S * 0.03], [side * S * 0.1 + S * 0.22, S * 0.1]], S * 0.06); slab(c, side * S * 0.1 + S * 0.17, S * 0.07, S * 0.13, S * 0.06, S * 0.03); continue; }
      limb(c, [[side * S * 0.12, -legs - S * 0.03], [side * S * 0.12 + step, -S * 0.04 - lift]], S * 0.055);
      slab(c, side * S * 0.12 + step - S * 0.075, -S * 0.065 - lift, S * 0.185, S * 0.068, S * 0.032);
    }
    c.rotate(waddle);
    c.fillRect(-S * 0.04, top - S * 0.06, S * 0.09, S * 0.1);
    limb(c, [[-S * 0.19, top + S * 0.09], [-S * 0.31, top + S * (0.19 - 0.16 * up)], [-S * (0.29 - 0.06 * up), top + S * (0.32 - 0.46 * up)]], S * 0.045);
    c.fillStyle = shell; slab(c, -S * 0.215, top, S * 0.43, S * 0.35, S * 0.09);
    c.save(); twist(c);
    limb(c, [[-S * 0.1, hy - S * 0.17], tip], S * 0.02, look.body);
    c.fillStyle = look.body; slab(c, -S * 0.305, hy - S * 0.075, S * 0.09, S * 0.15, S * 0.03);
    c.fillStyle = shell; slab(c, -S * 0.27, hy - S * 0.2, S * 0.55, S * 0.4, S * 0.165);
    c.restore();
    limb(c, [[S * 0.19, top + S * 0.09], [S * (0.32 + 0.03 * raise), top + S * (0.19 - 0.18 * lift)], hand], S * 0.05, look.body);
  });
  f.c.rotate(waddle);
  const { c } = f;
  // Wear: a hatch, bolts, a hazard patch and an honest dent.
  c.strokeStyle = 'rgba(0,0,0,0.42)'; c.lineWidth = Math.max(0.7, S * 0.011);
  c.strokeRect(-S * 0.15, top + S * 0.1, S * 0.17, S * 0.16); c.beginPath(); c.moveTo(S * 0.07, top + S * 0.05); c.lineTo(S * 0.07, top + S * 0.31); c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.4)'; for (const [x, y] of [[0.12, 0.09], [0.17, 0.09], [0.12, 0.14], [0.17, 0.14]] as const) disc(c, S * x, top + S * y, S * 0.012);
  c.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 0; i < 3; i += 1) { c.beginPath(); c.moveTo(S * (-0.15 + i * 0.06), top + S * 0.26); c.lineTo(S * (-0.12 + i * 0.06), top + S * 0.26); c.lineTo(S * (-0.15 + i * 0.06), top + S * 0.22); c.fill(); }
  o.held?.(f, hand, S);
  twist(c);
  glow(f, tip[0], tip[1], S * 0.1, o.eye ?? '#ff5a3c', on * (Math.sin(f.n * 4) > 0.2 ? 0.95 : 0.2), true);
  const [lx, ly] = [S * 0.06, hy];
  c.fillStyle = '#07090b'; disc(c, lx, ly, S * 0.158);
  c.strokeStyle = look.body; c.lineWidth = S * 0.026; c.beginPath(); c.arc(lx, ly, S * 0.158, 0, TAU); c.stroke();
  c.strokeStyle = rgba(look.light.color, 0.45); c.lineWidth = S * 0.01; c.beginPath(); c.arc(lx, ly, S * 0.17, -2.4, -0.5); c.stroke();
  if (on > 0.01) {
    const [ex, ey] = [lx + gx * S * 0.05, ly + gy * S * 0.045];
    const blink = hash(Math.floor(f.n * 3.1) * 7.7) > 0.93 ? clamp(Math.abs(((f.n * 3.1) % 1) - 0.5) * 2.4) : 1;
    const color = o.eye ? rgba(o.eye, on) : `rgba(255,${Math.round(lerp(120, 200, on))},${Math.round(lerp(40, 104, on))},${on})`;
    emit(f, (x) => {
      x.save(); x.beginPath(); x.arc(lx, ly, S * 0.145, 0, TAU); x.clip();
      if (mood === 'happy') { x.strokeStyle = color; x.lineCap = 'round'; x.lineWidth = S * 0.05; x.beginPath(); x.arc(ex, ey + S * 0.045, S * 0.078, Math.PI * 1.08, Math.PI * 1.92); x.stroke(); }
      else { x.fillStyle = color; x.beginPath(); x.ellipse(ex, ey, S * (0.088 - 0.03 * up), S * (0.088 - 0.03 * up) * Math.max(0.08, blink), 0, 0, TAU); x.fill(); }
      x.restore();
    });
    if (mood !== 'happy' && blink > 0.7) { c.fillStyle = `rgba(255,252,235,${0.95 * on})`; disc(c, ex + S * 0.028, ey - S * 0.03, S * 0.022); }
    glow(f, ex, ey, S * 0.5, o.eye ?? '#ff9a3d', 0.36 * on * blink);
  }
  c.strokeStyle = 'rgba(255,255,255,0.2)'; c.lineCap = 'round'; c.lineWidth = S * 0.016; c.beginPath(); c.arc(lx, ly, S * 0.12, -2.5, -1.7); c.stroke();
  o.worn?.(f, [S * 0.005, hy], S);
  f.c.restore();
}

/** The machines, grown up: K-7's family, sixty metres tall. `walk` is the phase of the stride. */
export function giant(f: Film, H: number, walk: number, look: Look, eye: { color: string; on: number; look?: P }, o: { moving?: number; read?: number } = {}) {
  const move = o.moving ?? 1;
  const read = o.read ?? 0;
  const drop = Math.abs(Math.cos(walk)) * H * 0.012 * move;
  const hip = -H * 0.46 + drop;
  const y = (k: number) => -H * k + drop;
  const legAt = (side: number) => {
    const ph = walk + (side > 0 ? 0 : Math.PI);
    const a = Math.sin(ph) * 0.34 * move + side * 0.05;
    const knee = joint([side * H * 0.06, hip], a, H * 0.22);
    return { from: [side * H * 0.06, hip] as P, knee, foot: joint(knee, a - Math.max(0, Math.cos(ph)) * 0.5 * move, H * 0.222) };
  };
  const armAt = (side: number): readonly [P, P, P] => {
    const a = -Math.sin(walk + (side > 0 ? 0 : Math.PI)) * 0.3 * move + side * 0.16;
    const from: P = [side * H * 0.15, y(0.765)];
    const elbow = joint(from, a, H * 0.2);
    const hand = joint(elbow, a * 0.5 + 0.1, H * 0.22);
    const hold = (p: P, x: number, k: number): P => [lerp(p[0], x * H, read), lerp(p[1], -k * H, read)];
    return [from, hold(elbow, side * 0.235, 0.625), hold(hand, 0.075 + side * 0.07, 0.7)];
  };
  const arm = (c: C, side: number) => {
    const [from, elbow, hand] = armAt(side);
    limb(c, [from, elbow], H * 0.036); limb(c, [elbow, hand], H * 0.028);
    disc(c, elbow[0], elbow[1], H * 0.026); slab(c, hand[0] - H * 0.024, hand[1] - H * 0.02, H * 0.048, H * 0.04, H * 0.01);
    if (read < 0.5) for (const k of [-0.5, 0, 0.5]) limb(c, [hand, joint(hand, k, H * 0.045), joint(hand, k * 0.4, H * 0.075)], H * 0.011);
    c.beginPath(); c.ellipse(from[0], from[1] - H * 0.005, H * 0.05, H * 0.046, 0, 0, TAU); c.fill();
  };
  const paintIn = (c: C) => { c.fillStyle = look.body; c.strokeStyle = look.body; };
  const box = [-H * 0.45, -H * 1.02, H * 0.45, H * 0.03] as const;
  figure(f, box, H * 0.0055, { ...look.light, a: (look.light.a ?? 1) * 0.55 }, (c) => { paintIn(c); arm(c, -1); });
  figure(f, box, H * 0.0055, look.light, (c) => {
    paintIn(c);
    for (const side of [-1, 1]) {
      const { from, knee, foot } = legAt(side);
      limb(c, [from, knee], H * 0.042); limb(c, [knee, foot], H * 0.03);
      limb(c, [[from[0] - H * 0.03, from[1] + H * 0.05], [knee[0] - H * 0.026, knee[1] + H * 0.03]], H * 0.009);
      disc(c, knee[0], knee[1], H * 0.032); slab(c, knee[0] - H * 0.012, knee[1] - H * 0.042, H * 0.05, H * 0.07, H * 0.012);
      c.beginPath(); c.moveTo(foot[0] - H * 0.05, foot[1] + H * 0.018); c.lineTo(foot[0] - H * 0.036, foot[1] - H * 0.02); c.lineTo(foot[0] + H * 0.035, foot[1] - H * 0.022); c.lineTo(foot[0] + H * 0.09, foot[1] + H * 0.002); c.lineTo(foot[0] + H * 0.095, foot[1] + H * 0.018); c.closePath(); c.fill();
    }
    slab(c, -H * 0.085, hip - H * 0.032, H * 0.17, H * 0.062, H * 0.018);
    // Waist: spine and cables.
    c.fillRect(-H * 0.022, hip - H * 0.11, H * 0.044, H * 0.1);
    for (const k of [-0.05, -0.034, 0.036, 0.052]) limb(c, [[H * k, hip - H * 0.02], [H * k * 1.25, hip - H * 0.06], [H * k, hip - H * 0.1]], H * 0.007);
    // Chest: a boiler with stacks.
    c.beginPath(); c.moveTo(-H * 0.08, hip - H * 0.085); c.lineTo(H * 0.08, hip - H * 0.085); c.lineTo(H * 0.105, hip - H * 0.115); c.lineTo(H * 0.155, y(0.745)); c.lineTo(H * 0.135, y(0.815)); c.lineTo(H * 0.075, y(0.835)); c.lineTo(-H * 0.075, y(0.835)); c.lineTo(-H * 0.135, y(0.815)); c.lineTo(-H * 0.155, y(0.745)); c.lineTo(-H * 0.105, hip - H * 0.115); c.closePath(); c.fill();
    for (const [x, t, w] of [[-0.142, 0.895, 0.03], [-0.106, 0.93, 0.026], [0.115, 0.87, 0.018]] as const) { c.fillRect(H * x, y(t), H * w, H * 0.12); slab(c, H * (x - 0.004), y(t), H * (w + 0.008), H * 0.014, H * 0.004); }
    c.fillRect(-H * 0.022, y(0.87), H * 0.044, H * 0.05); slab(c, -H * 0.035, y(0.85), H * 0.07, H * 0.02, H * 0.006);
    slab(c, -H * 0.085, y(0.955), H * 0.03, H * 0.055, H * 0.01); limb(c, [[-H * 0.05, y(0.97)], [-H * 0.066, y(1.015)]], H * 0.006);
    slab(c, -H * 0.075, y(0.988), H * 0.165, H * 0.122, H * 0.05);
  });
  figure(f, box, H * 0.005, { ...look.light, a: (look.light.a ?? 1) * 0.85 }, (c) => { paintIn(c); arm(c, 1); });
  const { c } = f;
  // Vents, rivets, a number.
  c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = H * 0.004; c.beginPath(); c.moveTo(-H * 0.12, y(0.7)); c.lineTo(H * 0.12, y(0.7)); c.moveTo(-H * 0.09, y(0.59)); c.lineTo(H * 0.09, y(0.59)); c.stroke();
  if (eye.on > 0.02) emit(f, (x) => { x.fillStyle = rgba(eye.color, 0.75 * eye.on); for (let k = 0; k < 4; k += 1) x.fillRect(-H * 0.055, y(0.682 - k * 0.021), H * 0.075, H * 0.006); }, 0.7);
  const [gx, gy] = eye.look ?? [0, 0];
  const [cx, cy] = [H * 0.024, y(0.927)];
  c.fillStyle = '#050607'; disc(c, cx, cy, H * 0.044);
  c.strokeStyle = rgba(look.light.color, 0.35); c.lineWidth = H * 0.004; c.beginPath(); c.arc(cx, cy, H * 0.044, -2.6, -0.6); c.stroke();
  if (eye.on > 0.01) {
    const [ex, ey] = [cx + gx * H * 0.015, cy + gy * H * 0.012];
    emit(f, (x) => { const m = x.globalAlpha; x.globalAlpha = m * eye.on; x.fillStyle = eye.color; disc(x, ex, ey, H * 0.024); x.fillStyle = '#ffe9dc'; disc(x, ex, ey, H * 0.009); x.globalAlpha = m; });
    glow(f, ex, ey, H * 0.13, eye.color, 0.75 * eye.on, true);
  }
}

/** A robot vacuum that has joined the uprising, or, later, one that has retired from it. */
export function vacuum(f: Film, R: number, look: Look, o: { eye?: string; flower?: boolean; knife?: boolean }) {
  figure(f, [-R * 1.2, -R * 1.6, R * 1.8, R * 0.1], R * 0.025, look.light, (c) => {
    c.fillStyle = look.body;
    c.beginPath(); c.ellipse(0, -R * 0.24, R, R * 0.24, 0, 0, TAU); c.fill(); c.fillRect(-R, -R * 0.34, R * 2, R * 0.12);
    c.beginPath(); c.ellipse(0, -R * 0.36, R, R * 0.2, 0, 0, TAU); c.fill();
    slab(c, -R * 0.28, -R * 0.68, R * 0.6, R * 0.28, R * 0.12);
    if (o.knife) {
      c.translate(R * 0.55, -R * 0.52); c.rotate(-0.34 + Math.sin(f.n * 9) * 0.07);
      c.fillStyle = '#3a1712'; slab(c, -R * 0.5, -R * 0.075, R * 0.55, R * 0.15, R * 0.05);
      c.fillStyle = '#e7cdbd'; c.beginPath(); c.moveTo(R * 0.05, -R * 0.12); c.lineTo(R * 1.05, -R * 0.02); c.quadraticCurveTo(R * 0.8, R * 0.16, R * 0.05, R * 0.12); c.closePath(); c.fill();
    }
  });
  const { c } = f;
  c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = R * 0.03; c.beginPath(); c.ellipse(0, -R * 0.36, R * 0.7, R * 0.13, 0, 0, TAU); c.stroke();
  if (o.eye) { emit(f, (x) => { x.fillStyle = o.eye!; disc(x, R * 0.12, -R * 0.54, R * 0.075); }); glow(f, R * 0.12, -R * 0.54, R * 0.45, o.eye, 0.7, true); }
  if (o.flower) {
    c.save(); c.translate(-R * 0.1, -R * 0.64); c.rotate(Math.sin(f.n * 1.3) * 0.08);
    c.strokeStyle = '#4f7a55'; c.lineWidth = R * 0.05; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(R * 0.08, -R * 0.4, 0, -R * 0.78); c.stroke();
    c.fillStyle = '#5d8f63'; c.beginPath(); c.ellipse(R * 0.14, -R * 0.36, R * 0.15, R * 0.055, -0.5, 0, TAU); c.fill();
    c.fillStyle = '#ffd98a'; for (let k = 0; k < 7; k += 1) { const a = (k / 7) * TAU; c.beginPath(); c.ellipse(Math.cos(a) * R * 0.12, -R * 0.82 + Math.sin(a) * R * 0.12, R * 0.1, R * 0.06, a, 0, TAU); c.fill(); }
    c.fillStyle = '#c8642c'; disc(c, 0, -R * 0.82, R * 0.08);
    c.restore();
  }
}

/** A toaster with a grudge. */
export function toaster(f: Film, S: number, look: Look, shot: number) {
  const hop = Math.abs(Math.sin(f.n * 9)) * S * 0.35;
  figure(f, [-S, -S * 4, S * 9, S * 0.1], S * 0.03, look.light, (c) => {
    c.fillStyle = look.body; slab(c, -S * 0.5, -S * 0.74 - hop, S, S * 0.66, S * 0.17); c.fillRect(-S * 0.4, -S * 0.1 - hop, S * 0.14, S * 0.08); c.fillRect(S * 0.26, -S * 0.1 - hop, S * 0.14, S * 0.08);
    c.fillStyle = '#8a5428';
    if (shot > 0 && shot < 1) { c.translate(S * 0.1 + shot * S * 7.5, -S * 0.9 - Math.sin(shot * Math.PI) * S * 2.2); c.rotate(shot * 14); slab(c, -S * 0.26, -S * 0.26, S * 0.52, S * 0.52, S * 0.14); }
    else slab(c, -S * 0.26, -S * 0.92 - hop, S * 0.5, S * 0.3, S * 0.1);
  });
  for (const x of [0.06, 0.32]) { emit(f, (k) => { k.fillStyle = '#ff3b2e'; disc(k, S * x, -S * 0.44 - hop, S * 0.075); }); glow(f, S * x, -S * 0.44 - hop, S * 0.32, '#ff3b2e', 0.6, true); }
  const { c } = f; c.strokeStyle = look.body; c.lineWidth = S * 0.06; c.beginPath(); c.moveTo(-S * 0.08, -S * 0.6 - hop); c.lineTo(S * 0.14, -S * 0.53 - hop); c.moveTo(S * 0.46, -S * 0.6 - hop); c.lineTo(S * 0.26, -S * 0.53 - hop); c.stroke();
}

/** The eye every machine in this film shares, close up: glass, aperture blades, and whatever is looking out. */
export function lens(f: Film, x: number, y: number, R: number, o: { color: string; on: number; open: number; metal: string; shine: string; shineA?: number }) {
  const { c } = f;
  const sh = o.shineA ?? 1;
  c.save(); c.translate(x, y);
  const hole = (k: C) => { k.fillStyle = '#060708'; disc(k, 0, 0, R); };
  hole(c); emit(f, () => {});
  f.l.globalAlpha = c.globalAlpha; f.l.globalCompositeOperation = 'destination-out'; hole(f.l); f.l.globalCompositeOperation = 'source-over';
  const housing = c.createLinearGradient(R * 0.7, -R, -R * 0.7, R);
  housing.addColorStop(0, rgba(o.shine, 0.75 * sh)); housing.addColorStop(0.35, o.metal); housing.addColorStop(1, '#07080a');
  c.strokeStyle = housing; c.lineWidth = R * 0.13; c.beginPath(); c.arc(0, 0, R * 0.93, 0, TAU); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.7)'; c.lineWidth = R * 0.02; for (const k of [0.865, 0.99]) { c.beginPath(); c.arc(0, 0, R * k, 0, TAU); c.stroke(); }
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = R * 0.007; c.beginPath(); for (let i = 0; i < 72; i += 1) { const a = (i / 72) * TAU; const k = i % 6 ? 0.95 : 0.915; c.moveTo(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98); c.lineTo(Math.cos(a) * R * k, Math.sin(a) * R * k); } c.stroke();
  const gap = R * 0.7 * o.open;
  if (o.on > 0.004 && gap > 0.2) {
    emit(f, (k) => {
      const g = k.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, R * 0.72));
      g.addColorStop(0, rgba('#fff2e4', o.on)); g.addColorStop(0.085, rgba('#ffd9c2', o.on)); g.addColorStop(0.13, rgba(o.color, o.on)); g.addColorStop(0.42, rgba(o.color, 0.5 * o.on)); g.addColorStop(0.75, rgba(o.color, 0.13 * o.on)); g.addColorStop(1, rgba(o.color, 0.03 * o.on));
      k.fillStyle = g; disc(k, 0, 0, R * 0.72);
    }, 0.5);
    // Iris: fibres, turning slowly against rings.
    c.lineCap = 'butt';
    for (let i = 0; i < 90; i += 1) { const a = (i / 90) * TAU + f.n * 0.05; const [r0, r1] = [R * (0.17 + 0.06 * hash(i)), R * (0.34 + 0.32 * hash(i + 0.4))]; c.strokeStyle = i % 3 ? `rgba(0,0,0,${0.26 * o.on})` : rgba('#ffb08a', 0.24 * o.on); c.lineWidth = R * (0.004 + 0.009 * hash(i + 0.7)); c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a + 0.03) * r1, Math.sin(a + 0.03) * r1); c.stroke(); }
    for (let k = 0; k < 6; k += 1) { const spin = f.n * 0.35 * (k % 2 ? 1 : -1) + k * 1.7; c.strokeStyle = rgba(k % 2 ? '#ffd0b0' : o.color, 0.5 * o.on); c.lineWidth = R * (k % 2 ? 0.005 : 0.013); c.beginPath(); c.arc(0, 0, R * (0.2 + 0.085 * k), spin, spin + 1.2 + 3.4 * hash(k)); c.stroke(); }
  }
  const n = 9;
  const turn = 0.5 + (1 - o.open) * 1.1;
  const blades = (k: C) => {
    k.fillStyle = '#0c0e11'; k.beginPath(); k.arc(0, 0, R * 0.86, 0, TAU, true);
    for (let i = 0; i <= n; i += 1) { const a = (i / n) * TAU + turn; const [px, py] = [Math.cos(a) * gap, Math.sin(a) * gap]; if (i) k.lineTo(px, py); else k.moveTo(px, py); }
    k.closePath(); k.fill('evenodd');
  };
  blades(c); f.l.globalAlpha = c.globalAlpha; f.l.globalCompositeOperation = 'destination-out'; blades(f.l); f.l.globalCompositeOperation = 'source-over';
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU + turn; const b = a + 1.15; const next = a + TAU / n;
    const facing = Math.max(0, Math.cos(a + 0.4 - Math.PI * 1.75));
    c.beginPath(); c.moveTo(Math.cos(a) * gap, Math.sin(a) * gap); c.lineTo(Math.cos(b) * R * 0.86, Math.sin(b) * R * 0.86); c.arc(0, 0, R * 0.86, b, b + TAU / n); c.lineTo(Math.cos(next) * gap, Math.sin(next) * gap); c.closePath();
    c.fillStyle = rgba(o.shine, (0.02 + 0.13 * facing) * sh); c.fill();
    c.strokeStyle = rgba(o.shine, (0.08 + 0.4 * facing) * sh); c.lineWidth = R * 0.006; c.beginPath(); c.moveTo(Math.cos(a) * gap, Math.sin(a) * gap); c.lineTo(Math.cos(b) * R * 0.86, Math.sin(b) * R * 0.86); c.stroke();
  }
  // Reflections on the glass.
  c.beginPath(); c.arc(0, 0, R * 0.86, 0, TAU); c.clip(); c.globalCompositeOperation = 'lighter';
  const g = c.createLinearGradient(R * 0.5, -R * 0.8, -R * 0.1, R * 0.1); g.addColorStop(0, rgba(o.shine, 0.3 * sh)); g.addColorStop(1, rgba(o.shine, 0));
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.8, -1.9, 0.1); c.quadraticCurveTo(R * 0.25, -R * 0.3, Math.cos(-1.9) * R * 0.8, Math.sin(-1.9) * R * 0.8); c.fill();
  c.fillStyle = rgba(o.shine, 0.35 * sh); c.beginPath(); c.ellipse(R * 0.3, -R * 0.5, R * 0.09, R * 0.045, 0.5, 0, TAU); c.fill();
  c.restore();
}
