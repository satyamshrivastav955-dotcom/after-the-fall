import { footing, gaze, headphones, lantern, paddle, receiver, Unit } from './unit';
import { brackets, clamp, ease, glow, halo, hash, lerp, line, sans, noise, rgba, smooth, TAU, type Draw } from './kit';

/** Oculyx: a night camera. People walk through; the beam finds them and boxes lock on; one falls, gets a second look, and the alert goes out. */
export function nightwatch(): Draw {
  const GREEN = '#7fe0a6';
  const RED = '#ff6b3d';
  const people = Array.from({ length: 8 }, (_, i) => ({ lane: hash(i + 1), speed: (i % 2 ? -1 : 1) * lerp(0.035, 0.07, hash(i + 9)), at: hash(i + 21), seen: 0 }));
  let beam = { x: 0, y: 0 };
  // K-7 has the night shift, with the only warm light in the picture.
  const guard = new Unit();
  const rounds = { x: -1, v: 0, seen: 0, step: 0 };
  return ({ c, w, h, t, dt, p, mouse, cy }) => {
    const horizon = h * 0.2;
    const floor = Math.min(h * 0.68, cy * 1.85);
    // Ground grid.
    c.lineWidth = 1;
    c.strokeStyle = rgba(GREEN, 0.09);
    c.beginPath();
    for (let i = -14; i <= 14; i += 1) { c.moveTo(w / 2 + i * w * 0.045, horizon); c.lineTo(w / 2 + i * w * 0.22, floor + 60); }
    for (let i = 0; i < 9; i += 1) { const y = horizon + (floor + 60 - horizon) * Math.pow(i / 8, 2); c.moveTo(0, y); c.lineTo(w, y); }
    c.stroke();
    const aim = mouse ?? { x: w * (0.5 + 0.36 * Math.sin(t * 0.42)), y: floor * (0.72 + 0.1 * Math.sin(t * 0.7)) };
    beam = { x: ease(beam.x || aim.x, aim.x, 5, dt), y: ease(beam.y || aim.y, aim.y, 5, dt) };
    const reach = Math.max(190, w * 0.21);
    halo(c, beam.x, beam.y, reach * 1.5, GREEN, 0.16);
    const fall = smooth(0.52, 0.6, p);
    let fallen = null as [number, number] | null;
    let label = null as [number, number] | null;
    let hurt = null as { x: number; foot: number; H: number } | null;
    [...people].map((q, i) => ({ q, i })).sort((a, b) => a.q.lane - b.q.lane).forEach(({ q, i }) => {
      const down = i === 3 ? fall : 0;
      const k = 0.34 + q.lane * 0.66;
      const H = h * 0.31 * k;
      const foot = lerp(horizon + h * 0.17, floor, q.lane);
      const u = i === 3 ? lerp(0.3 + 0.22 * smooth(0.2, 0.52, p), 0.52, down) : ((q.at + t * q.speed) % 1.2 + 1.2) % 1.2 - 0.1;
      const x = u * w;
      const phase = t * (3.6 + hash(i) * 0.9) * (1 - down) + i;
      const s = Math.sin(phase);
      const dir = q.speed > 0 || i === 3 ? 1 : -1;
      const J = (px: number, py: number): [number, number] => {
        const a = down * 1.42 * dir;
        const X = px * H * dir * (1 - down) + (py * Math.sin(a) + px * dir * Math.cos(a) * down) * H;
        const Y = -(py * Math.cos(a) - px * Math.sin(a) * dir * down) * H;
        return [x + X, foot + Y - down * H * 0.06];
      };
      const head = J(0.02, 0.93), neck = J(0.01, 0.82), hip = J(0, 0.5);
      const kneeA = J(0.1 * s + 0.05, 0.26), footA = J(0.21 * s - 0.03 * (1 - s), 0.02 + 0.05 * Math.max(0, -Math.cos(phase)));
      const kneeB = J(-0.1 * s + 0.05, 0.26), footB = J(-0.21 * s - 0.03 * (1 + s), 0.02 + 0.05 * Math.max(0, Math.cos(phase)));
      const elbowA = J(-0.09 * s - 0.03, 0.63), handA = J(-0.18 * s + 0.05, 0.48);
      const elbowB = J(0.09 * s - 0.03, 0.63), handB = J(0.18 * s + 0.05, 0.48);
      const d = Math.hypot(x - beam.x, foot - H * 0.5 - beam.y);
      q.seen = ease(q.seen, d < reach || (i === 3 && p > 0.45) ? 1 : 0, 7, dt);
      // Body: a dark figure, a little lighter in the beam.
      c.lineCap = c.lineJoin = 'round';
      c.strokeStyle = c.fillStyle = `rgb(${lerp(20, 44, q.seen)},${lerp(48, 92, q.seen)},${lerp(37, 68, q.seen)})`;
      c.lineWidth = H * 0.085;
      line(c, [hip, kneeA, footA]); c.stroke();
      line(c, [hip, kneeB, footB]); c.stroke();
      c.lineWidth = H * 0.15; line(c, [neck, hip]); c.stroke();
      c.lineWidth = H * 0.06; line(c, [neck, elbowA, handA]); c.stroke();
      line(c, [neck, elbowB, handB]); c.stroke();
      c.beginPath(); c.arc(head[0], head[1], H * 0.072, 0, TAU); c.fill();
      if (q.seen < 0.03) return;
      const hot = down > 0.4;
      const color = hot ? RED : GREEN;
      const joints = [head, neck, hip, kneeA, footA, kneeB, footB, elbowA, handA, elbowB, handB];
      const xs = joints.map((j) => j[0]);
      const ys = joints.map((j) => j[1]);
      const pad = 12 + (1 - q.seen) * 26;
      const [x0, y0, x1, y1] = [Math.min(...xs) - pad, Math.min(...ys) - pad - 4, Math.max(...xs) + pad, Math.max(...ys) + pad];
      // Only the outline: Oculyx judges the shape of the box, not the pose.
      c.fillStyle = rgba(color, 0.07 * q.seen); c.fillRect(x0, y0, x1 - x0, y1 - y0);
      c.lineWidth = 1; c.strokeStyle = rgba(color, 0.28 * q.seen); c.strokeRect(x0, y0, x1 - x0, y1 - y0);
      c.lineWidth = hot ? 2.4 : 1.6;
      c.fillStyle = c.strokeStyle = rgba(color, q.seen);
      brackets(c, x0, y0, x1 - x0, y1 - y0, 12);
      c.font = sans(12, 500);
      if (hot) { fallen = [x1, y0]; label = [x0, y1]; hurt = { x, foot, H }; } else c.fillText(`PERSON ${String(i + 1).padStart(2, '0')}`, x0, y0 - 8);
    });
    if (label) { c.font = sans(14, 600); c.fillStyle = RED; c.fillText(p < 0.62 ? 'POSSIBLE FALL' : 'FALL CONFIRMED', label[0], label[1] + 20); }
    // He walks his round, gets filed under the wrong heading, and is the first to arrive when somebody falls.
    {
      const S = h * 0.2;
      const help = hurt as { x: number; foot: number; H: number } | null;
      const goal = help ? help.x + help.H * 1.3 : w * (0.74 + 0.1 * Math.sin(t * 0.32));
      if (rounds.x < 0) rounds.x = goal;
      const before = rounds.x;
      rounds.x += clamp(goal - rounds.x, -w * (help ? 0.34 : 0.05) * dt, w * (help ? 0.34 : 0.05) * dt);
      rounds.v = ease(rounds.v, dt ? (rounds.x - before) / dt : 0, 8, dt);
      rounds.step += Math.abs(rounds.x - before) / (S * 0.062);
      const [x, foot] = [rounds.x, floor + h * 0.012];
      const pace = clamp(Math.abs(rounds.v) / (w * 0.035));
      const there = help && Math.abs(goal - rounds.x) < 4;
      rounds.seen = ease(rounds.seen, Math.hypot(x - beam.x, foot - S / 2 - beam.y) < reach * 1.15 || !!help ? 1 : 0, 6, dt);
      const left = help ? true : rounds.v < -4;
      footing(c, x, foot, S, '#ffb45c');
      halo(c, x + (left ? -1 : 1) * S * 0.45, foot - S * 0.5, S * 1.5, '#ffb45c', 0.22);
      guard.draw(c, x, foot, S, t, {
        phase: rounds.step, moving: pace, shell: '#6b6a3c', body: '#0a1510', light: { color: '#ffd9a0', x: 0.9, y: -0.4 }, raise: 0.75, held: lantern('#ffb45c'),
        mood: help && !there ? 'scared' : 'calm', look: help ? [0.9, 0.5] : [Math.sin(t * 0.9) * 0.8, 0.1],
      }, { flip: left });
      if (rounds.seen > 0.05) {
        const pad = (1 - rounds.seen) * 24;
        const known = p > 0.4;
        c.strokeStyle = c.fillStyle = rgba(known ? GREEN : '#ffcf7a', rounds.seen); c.lineWidth = 1.6;
        brackets(c, x - S * 0.42 - pad, foot - S * 1.14 - pad, S * 0.96 + pad * 2, S * 1.2 + pad * 2, 12);
        const name = known ? 'NOT A PERSON' : 'TOASTER?';
        c.font = sans(12, 600); c.fillText(name, Math.min(x - S * 0.42 - pad, w - c.measureText(name).width - 10), foot - S * 1.14 - pad - 8);
      }
    }
    // Confirmed by the second look: the alert travels to a phone.
    const sent = smooth(0.62, 0.72, p);
    if (fallen && sent > 0) {
      const [fx, fy] = fallen;
      const [px, py] = [w * 0.93, h * 0.29];
      const mid: [number, number] = [(fx + px) / 2, Math.min(fy, py) - h * 0.12];
      const at = (k: number): [number, number] => [lerp(lerp(fx, mid[0], k), lerp(mid[0], px, k), k), lerp(lerp(fy, mid[1], k), lerp(mid[1], py, k), k)];
      line(c, Array.from({ length: 40 }, (_, i) => at((i / 39) * sent)));
      c.setLineDash([4, 7]); c.strokeStyle = rgba(RED, 0.8); c.lineWidth = 1.6; c.stroke(); c.setLineDash([]);
      const [hx, hy] = at(sent);
      halo(c, hx, hy, 34, RED, 0.55);
      const lit = smooth(0.96, 1, sent);
      const buzz = lit * Math.sin(t * 60) * 1.8 * (0.5 + 0.5 * Math.sign(Math.sin(t * 3)));
      c.strokeStyle = rgba(lit ? RED : GREEN, 0.4 + 0.6 * lit); c.lineWidth = 2; c.fillStyle = '#05110c';
      c.beginPath(); c.roundRect(px - 24 + buzz, py - 44, 48, 88, 8); c.fill(); c.stroke();
      if (lit) { halo(c, px, py, 95, RED, 0.3); c.fillStyle = RED; c.fillRect(px - 15 + buzz, py - 26, 30, 21); c.fillStyle = rgba(RED, 0.6); c.fillRect(px - 15 + buzz, py + 3, 30, 3); c.fillRect(px - 15 + buzz, py + 11, 19, 3); }
    }
    // Scan lines.
    c.fillStyle = 'rgba(0,0,0,.16)';
    for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
  };
}

/** CallShield: a voice as a ring. A sweep listens to it, the suspect parts turn red, and the shield closes. */
export function callshield(): Draw {
  const CALM = '#9fd8ff';
  const RISK = '#ff3f58';
  const N = 220;
  const SIGNALS = ['VOICE', 'VIDEO', 'MESSAGE', 'IDENTITY'];
  let gap = 0;
  const camp = new Unit();
  return ({ c, w, h, t, dt, p, mouse, cx, cy, r }) => {
    const R = r * 0.56;
    const swept = smooth(0.2, 0.55, p) * TAU;
    const shield = smooth(0.58, 0.72, p);
    gap = ease(gap, mouse ? clamp(1 - Math.abs(Math.hypot(mouse.x - cx, mouse.y - cy) - R) / 160) : 0, 6, dt);
    halo(c, cx, cy, R * 2.4, shield > 0.5 ? CALM : RISK, 0.1 + 0.06 * Math.sin(t * 2));
    const ang = mouse ? Math.atan2(mouse.y - cy, mouse.x - cx) : 0;
    c.lineCap = 'round';
    for (let i = 0; i < N; i += 1) {
      const a = (i / N) * TAU - Math.PI / 2;
      const talk = 0.3 + 0.7 * noise(t * 1.6 + 40);
      const v = (0.15 + 0.85 * Math.pow(noise(i * 0.33 + t * 2.4) * noise(i * 0.09 - t * 0.9 + 9), 0.9)) * talk;
      const near = mouse ? Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang))) / 0.6) * gap : 0;
      const len = R * (0.06 + 0.62 * v * (1 - 0.72 * shield) + near * 0.35);
      const seg = noise(i * 0.12 + 3.7);
      const risky = seg > 0.52 && (i / N) * TAU < swept;
      c.strokeStyle = rgba(risky ? RISK : CALM, risky ? 0.95 : 0.5);
      c.lineWidth = Math.max(1.4, (TAU * R) / N * 0.42);
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * (R - len * 0.16), cy + Math.sin(a) * (R - len * 0.16));
      c.lineTo(cx + Math.cos(a) * (R + len), cy + Math.sin(a) * (R + len));
      c.stroke();
    }
    // The listening sweep.
    if (swept > 0.01 && swept < TAU - 0.01) {
      const a = swept - Math.PI / 2;
      line(c, [[cx + Math.cos(a) * R * 0.82, cy + Math.sin(a) * R * 0.82], [cx + Math.cos(a) * R * 1.75, cy + Math.sin(a) * R * 1.75]]);
      glow(c, '#ffffff', 1.6, 0.8);
    }
    // The signals it combines, one arc each.
    SIGNALS.forEach((name, i) => {
      const mid = (i / 4) * TAU - Math.PI / 4;
      const got = smooth(i / 4 + 0.12, i / 4 + 0.25, swept / TAU);
      const out = R * lerp(1.98, 1.78, shield);
      const half = lerp(0.42, TAU / 8 + 0.012, shield);
      c.beginPath(); c.arc(cx, cy, out, mid - half, mid + half);
      if (got > 0) glow(c, shield > 0.5 ? CALM : '#ffd0d6', lerp(1.5, 4, shield), 0.3 + 0.7 * got);
      else { c.strokeStyle = rgba(CALM, 0.2); c.lineWidth = 1.2; c.stroke(); }
      c.font = sans(Math.max(11, r * 0.036), 500);
      c.textAlign = Math.cos(mid) > 0 ? 'left' : 'right';
      c.fillStyle = rgba('#ffffff', 0.35 + 0.65 * got);
      c.fillText(name, cx + Math.cos(mid) * (out + 18), cy + Math.sin(mid) * (out + 18) + 4);
    });
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.font = sans(Math.max(12, r * 0.04), 500);
    const says = '“I am definitely a human.”';
    c.fillText(shield > 0.6 ? 'LIKELY A SCAM' : p < 0.14 ? 'INCOMING CALL' : says.slice(0, Math.ceil(smooth(0.14, 0.26, p) * says.length)), cx, cy + R * 0.56);
    // K-7 took the call.
    const doubt = swept / TAU;
    const S = R * 0.92;
    footing(c, cx, cy + R * 0.36, S, shield > 0.5 ? CALM : RISK);
    camp.draw(c, cx, cy + R * 0.36, S, t, {
      held: receiver(shield > 0.5 ? '#4d7f9c' : '#c23a4c'), raise: 1.85, mood: shield > 0.6 ? 'happy' : p < 0.14 ? 'calm' : doubt > 0.75 ? 'scared' : 'calm',
      look: [Math.sin(t * 1.3) * 0.5 * (1 - doubt), -0.3 * doubt], turn: 0.1 * Math.sin(t * 1.1), hop: shield > 0.6 ? Math.max(0, Math.sin(t * 7)) * 0.05 : 0,
      body: '#1c0a10', light: { color: shield > 0.5 ? CALM : '#ff9aa8', x: 0.5, y: -0.9 },
    });
    c.textAlign = 'left';
    void w; void h;
  };
}

/** GraphQL-Sentinel: queries arrive as trees. Each is walked, scored at the gate, and let through, slowed or shattered. */
export function sentinel(): Draw {
  type Kind = 'ALLOW' | 'THROTTLE' | 'BLOCK';
  interface Node { x: number; y: number; from: number; depth: number }
  interface Query { kind: Kind; nodes: Node[]; age: number; row: number; bits: { x: number; y: number; vx: number; vy: number }[] }
  const COLOR: Record<Kind, string> = { ALLOW: '#7ce7c0', THROTTLE: '#ffc95e', BLOCK: '#ff4f7b' };
  const ORDER: Kind[] = ['ALLOW', 'BLOCK', 'ALLOW', 'THROTTLE', 'BLOCK', 'ALLOW'];
  let n = 0;
  let wait = 0;
  let list: Query[] = [];
  let heat = 0;
  let heatColor = COLOR.ALLOW;
  let said: Kind = 'ALLOW';
  const keeper = new Unit();
  const grow = (kind: Kind, seed: number): Node[] => {
    const depth = kind === 'ALLOW' ? 2 : kind === 'THROTTLE' ? 2 : 5;
    const nodes: Node[] = [{ x: 0, y: 0, from: -1, depth: 0 }];
    let level = [0];
    for (let d = 1; d <= depth; d += 1) {
      const next: number[] = [];
      const total = kind === 'THROTTLE' && d === 2 ? 12 : kind === 'BLOCK' ? Math.min(11, d * 2 + 1) : 2 + d;
      for (let i = 0; i < total; i += 1) {
        const parent = level[Math.floor((i / total) * level.length)];
        nodes.push({ x: -d * (kind === 'BLOCK' ? 34 : 40), y: (i - (total - 1) / 2) * (kind === 'THROTTLE' ? 17 : 20) + (hash(seed + d * 13 + i) - 0.5) * 9, from: parent, depth: d });
        next.push(nodes.length - 1);
      }
      level = next;
    }
    return nodes;
  };
  return ({ c, w, h, t, dt, cx, cy, r }) => {
    const z = clamp(r / 230, 0.75, 1.7);
    const gate = cx + r * 0.36;
    const top = cy - r * 0.8;
    const bottom = cy + r * 0.8;
    wait -= dt;
    if (wait <= 0) { list.push({ kind: ORDER[n % ORDER.length], nodes: grow(ORDER[n % ORDER.length], n * 7), age: 0, row: [0, -1, 1][n % 3], bits: [] }); n += 1; wait = 1.25; }
    // The API behind the gate.
    for (let i = 0; i < 7; i += 1) {
      c.strokeStyle = rgba('#e9ddff', 0.3 + 0.16 * Math.sin(t * 1.5 + i)); c.lineWidth = 1.2;
      c.strokeRect(gate + r * 0.62 + i * 5, cy - r * 0.34 - i * 5, r * 0.42, r * 0.68);
    }
    c.font = sans(12, 500); c.fillStyle = rgba('#e9ddff', 0.75); c.fillText('UPSTREAM API', gate + r * 0.62, cy + r * 0.34 + 24);
    // The gate.
    heat = ease(heat, 0, 2.4, dt);
    halo(c, gate, cy, r * 0.7, heatColor, 0.06 + heat * 0.3);
    line(c, [[gate, top], [gate, bottom]]);
    glow(c, heat > 0.08 ? heatColor : '#b9a2ff', 2, 0.6 + heat * 0.6);
    for (let i = 0; i < 26; i += 1) { c.fillStyle = rgba('#b9a2ff', 0.25 + 0.6 * noise(i * 2 + t * 3)); c.fillRect(gate - 5, lerp(top, bottom, i / 25) - 1, 10, 2); }
    list.forEach((q) => {
      q.age += dt;
      const color = COLOR[q.kind];
      const y0 = cy + q.row * r * 0.52;
      const reach = 2.6; // seconds to the gate
      const scan = clamp((q.age - 1.1) / 1.4);
      const past = Math.max(0, q.age - reach);
      let x = lerp(-60, gate - 14, 1 - Math.pow(1 - clamp(q.age / reach), 1.7));
      if (q.kind === 'ALLOW') x += past * r * 0.55;
      if (q.kind === 'THROTTLE') x += Math.max(0, past - 1.6) * r * 0.42 + Math.sin(past * 30) * (past > 0 && past < 1.6 ? 2 : 0);
      if (past > 0 && past < dt * 1.5) { heat = 1; heatColor = color; said = q.kind; }
      if (q.kind === 'BLOCK' && q.age < 1.7) { c.font = sans(Math.max(12, r * 0.05), 500); c.fillStyle = rgba('#e9ddff', 1 - smooth(1.3, 1.7, q.age)); c.fillText('“just one thing”', x + 14, y0 + 5); }
      const fade = q.kind === 'BLOCK' ? 1 : 1 - smooth(0.9, 1.4, (x - gate) / (r * 0.7));
      if (q.kind === 'BLOCK' && past > 0) {
        if (!q.bits.length) q.bits = q.nodes.map((node, i) => ({ x: x + node.x * z, y: y0 + node.y * z, vx: -60 - hash(i + 3) * 320, vy: (hash(i * 3 + 1) - 0.5) * 420 }));
        const a = 1 - clamp(past / 1.3);
        q.bits.forEach((b) => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 260 * dt; c.fillStyle = rgba(color, a); c.fillRect(b.x - 3 * z, b.y - 3 * z, 6 * z, 6 * z); });
      } else {
        q.nodes.forEach((node) => {
          if (node.from < 0) return;
          const parent = q.nodes[node.from];
          const lit = scan * 6 > node.depth;
          c.strokeStyle = lit ? rgba(past > 0 || scan >= 1 ? color : '#e9ddff', 0.75 * fade) : rgba('#b9a2ff', 0.32 * fade); c.lineWidth = lit ? 1.6 : 1;
          const [ax, ay, bx, by] = [x + parent.x * z, y0 + parent.y * z, x + node.x * z, y0 + node.y * z];
          c.beginPath(); c.moveTo(ax, ay); c.bezierCurveTo(ax - 16 * z, ay, bx + 16 * z, by, bx, by); c.stroke();
        });
        q.nodes.forEach((node) => {
          const lit = scan * 6 > node.depth;
          c.fillStyle = rgba(lit ? (scan >= 1 ? color : '#ffffff') : '#b9a2ff', (lit ? 1 : 0.5) * fade);
          c.beginPath(); c.arc(x + node.x * z, y0 + node.y * z, (node.depth ? 3.2 : 6) * z, 0, TAU); c.fill();
        });
      }
      if (past > 0) {
        const a = q.kind === 'BLOCK' ? 1 - smooth(1, 1.6, past) : fade;
        c.font = sans(Math.max(14, r * 0.07), 600); c.fillStyle = rgba(color, a);
        c.fillText(q.kind, gate + 18, y0 - 18 * z);
      }
    });
    list = list.filter((q) => q.age < 7.5);
    // The gatekeeper, and his one piece of equipment.
    const S = r * 0.44;
    const [kx, foot] = [gate + r * 0.17, cy + r * 1.02];
    line(c, [[gate - r * 0.22, foot], [gate + r * 0.6, foot]]); glow(c, '#b9a2ff', 1.4, 0.6);
    footing(c, kx, foot, S, heatColor);
    keeper.draw(c, kx, foot, S, t, {
      held: paddle(said === 'ALLOW' ? '#1f9c74' : said === 'THROTTLE' ? '#c98a16' : '#d42a58', said === 'ALLOW' ? 'ok' : said === 'THROTTLE' ? 'wait' : 'no'),
      raise: 0.35 + 0.65 * smooth(0.05, 0.5, heat), mood: said === 'BLOCK' && heat > 0.25 ? 'scared' : said === 'ALLOW' && heat > 0.1 ? 'happy' : 'calm', look: [-0.8, -0.7],
      hop: heat * 0.08 * Math.abs(Math.sin(t * 12)), body: '#150a2b', light: { color: heat > 0.08 ? heatColor : '#cdb8ff', x: -0.7, y: -0.8 },
    });
    void w; void h;
  };
}

/** Hybrid AI NIDS: traffic runs through four models that each see it differently, and fuses into one signal. */
export function nids(): Draw {
  const BLUE = '#5db4ff';
  const HOT = '#ff5a3c';
  const MODELS = ['RANDOM FOREST', 'AUTOENCODER', 'ISOLATION FOREST', 'LSTM'];
  const packets = Array.from({ length: 420 }, (_, i) => ({ x: hash(i) * 1.1, lane: Math.floor(hash(i + 50) * 4), off: (hash(i + 99) - 0.5) * 2, v: lerp(0.09, 0.2, hash(i + 7)), bad: hash(i + 31) > 0.985 }));
  const score = new Array(220).fill(0) as number[];
  const flash = [0, 0, 0, 0];
  let step = 0;
  let level = 0;
  const ears = new Unit();
  return ({ c, w, t, dt, mouse, cx, cy, r }) => {
    const mid = cx - r * 0.12;
    const join = cx + r * 0.62;
    const laneY = (i: number) => cy + (i - 1.5) * r * 0.42;
    c.globalCompositeOperation = 'lighter';
    let hit = 0;
    packets.forEach((q, i) => {
      const before = q.x;
      q.x += q.v * dt * (0.85 + 0.3 * noise(t * 0.7 + q.lane));
      if (q.x > 1.02) q.x = -0.04;
      const X = q.x * w;
      const spread = smooth(-0.02, (mid / w) * 0.9, q.x);
      const fuse = smooth(mid / w, join / w, q.x);
      let Y = lerp(cy + (q.off * 2 + q.lane - 1.5) * r * 0.24, laneY(q.lane) + q.off * r * 0.1, spread);
      Y = lerp(Y, cy + q.off * 5, fuse);
      Y += Math.sin(q.x * 14 + i) * 5 * (1 - fuse);
      if (mouse) { const d = Math.hypot(X - mouse.x, Y - mouse.y); if (d < 110) Y += ((Y - mouse.y) / (d + 1)) * (110 - d) * 0.55; }
      const seen = X > mid;
      if (q.bad && before * w <= mid && X > mid) { flash[q.lane] = 1; }
      if (q.bad && before * w <= join && X > join) hit = 1;
      if (X > join) return;
      const len = 7 + q.v * 60;
      c.strokeStyle = q.bad && seen ? rgba(HOT, 1) : rgba(BLUE, q.bad ? 0.55 : 0.34);
      c.lineWidth = q.bad && seen ? 3 : 1.5;
      c.beginPath(); c.moveTo(X - len, Y); c.lineTo(X, Y); c.stroke();
      if (q.bad && seen) {
        halo(c, X, Y, 22, HOT, 0.4);
        // Up close it has legs.
        c.lineWidth = 1.5; c.beginPath();
        for (const k of [-5, 0, 5]) for (const s of [-1, 1]) { const kick = Math.sin(t * 26 + k * 2 + s) * 3; c.moveTo(X + k, Y + s * 3); c.lineTo(X + k + kick, Y + s * 11); }
        c.stroke(); c.fillStyle = HOT; c.beginPath(); c.ellipse(X, Y, 10, 5, 0, 0, TAU); c.fill();
      }
    });
    c.globalCompositeOperation = 'source-over';
    // Four lenses.
    MODELS.forEach((name, i) => {
      flash[i] = ease(flash[i], 0, 2.2, dt);
      const y = laneY(i);
      const R = r * 0.165;
      halo(c, mid, y, R * 2, flash[i] > 0.1 ? HOT : BLUE, 0.12 + flash[i] * 0.4);
      c.lineWidth = 1.6; c.strokeStyle = flash[i] > 0.1 ? rgba(HOT, 0.95) : rgba(BLUE, 0.9);
      c.beginPath(); c.ellipse(mid, y, R * 0.42, R, 0, 0, TAU); c.stroke();
      c.strokeStyle = rgba('#ffffff', 0.35); c.lineWidth = 1;
      if (i === 0) for (let k = 0; k < 3; k += 1) { const yy = y - R * 0.5 + k * R * 0.45; line(c, [[mid - 9, yy + 9], [mid, yy - 4], [mid + 9, yy + 9]]); c.stroke(); }
      if (i === 1) { line(c, [[mid - 14, y - R * 0.6], [mid, y - R * 0.12], [mid + 14, y - R * 0.6]]); c.stroke(); line(c, [[mid - 14, y + R * 0.6], [mid, y + R * 0.12], [mid + 14, y + R * 0.6]]); c.stroke(); }
      if (i === 2) { for (let k = 0; k < 9; k += 1) { c.beginPath(); c.arc(mid + (hash(k) - 0.5) * 16, y + (hash(k + 4) - 0.5) * R * 0.7, 1.6, 0, TAU); c.stroke(); } line(c, [[mid - 14, y + R * 0.52], [mid + 14, y + R * 0.4]]); c.stroke(); }
      if (i === 3) { line(c, Array.from({ length: 22 }, (_, k) => [mid - 12 + k * 1.15, y + Math.sin(k * 0.8 + t * 5) * R * 0.3] as [number, number])); c.stroke(); }
      c.font = sans(Math.max(11, r * 0.034), 500); c.fillStyle = 'rgba(255,255,255,.82)'; c.textAlign = 'right';
      c.fillText(name, mid - R * 0.42 - 14, y - R * 0.72); c.textAlign = 'left';
    });
    // One fused risk signal, drawn like a monitor trace.
    if (hit) level = 1;
    level = ease(level, 0, 2.6, dt);
    step += dt * 60;
    while (step >= 1) { score.push(0.05 * noise(t * 9 + step) + level * Math.abs(Math.sin(t * 34)) * 0.95); score.shift(); step -= 1; }
    line(c, score.map((v, i) => [lerp(w + 4, join, i / (score.length - 1)), cy - v * r * 0.5] as [number, number]));
    glow(c, level > 0.15 ? HOT : BLUE, 2.2, 1);
    halo(c, join, cy, 26 + level * 60, level > 0.15 ? HOT : BLUE, 0.7);
    // K-7 listens in on the one line that comes out.
    const S = r * 0.54;
    const [kx, foot] = [join + r * 0.3, cy + r * 0.8];
    const alarm = level > 0.15;
    c.beginPath(); c.moveTo(join, cy); c.bezierCurveTo(join - r * 0.02, cy + r * 0.26, kx - S * 0.75, cy + r * 0.2, kx - S * 0.29, foot - S * 0.72);
    c.strokeStyle = rgba(alarm ? HOT : BLUE, 0.9); c.lineWidth = 2; c.stroke();
    footing(c, kx, foot, S, alarm ? HOT : BLUE);
    ears.draw(c, kx, foot, S, t, { worn: headphones(alarm ? '#ff5a3c' : '#3f8fd0'), mood: alarm ? 'scared' : 'calm', look: alarm ? [-1, 0] : [0.3 * Math.sin(t * 0.7), 0.4], turn: alarm ? 0 : Math.sin(t * 3.2) * 0.05, hop: alarm ? level * 0.14 * Math.abs(Math.sin(t * 15)) : 0, body: '#071224', light: { color: alarm ? '#ff9a7a' : '#9fd2ff', x: -0.9, y: -0.5 } });
    c.font = sans(Math.max(11, r * 0.036), 500); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText('ONE RISK SIGNAL', kx, foot + 30); c.textAlign = 'left';
  };
}

/** NEXUS-1: an arm that stacks what it is told to, then checks. It follows the mouse when there is one. */
export function nexus(): Draw {
  const YELLOW = '#ffc02e';
  const L = [0.66, 0.6, 0.2];
  const COLORS = ['#e8e2d3', '#ff6b35', '#4fb7c9'];
  type V = [number, number];
  let tip: V = [0, 0];
  let clock = 0;
  const boss = new Unit();
  let duck = 0;
  const placed = [0, 0, 0];
  return ({ c, w, h, t, dt, mouse, cx, cy, r, p }) => {
    const table = Math.min(cy + r * 0.72, h * 0.66);
    const base: V = [cx - r * 0.1, table];
    const size = r * 0.17;
    const home = (i: number): V => [cx - r * 0.95 + i * size * 1.4, table - size / 2];
    const goal = (i: number): V => [cx + r * 0.74, table - size / 2 - i * size];
    clock += dt;
    const cycle = 3.4;
    const total = cycle * 3 + 3.2;
    const at = clock % total;
    const job = Math.floor(at / cycle);
    const k = (at % cycle) / cycle;
    const carrying = job < 3 && k > 0.3 && k < 0.82;
    const blocks: V[] = [0, 1, 2].map((i) => (i < job || job >= 3 ? goal(i) : home(i)));
    let want: V;
    if (job < 3) {
      const [a, b] = [home(job), goal(job)];
      const up = table - r * 0.8;
      if (k < 0.3) want = [lerp(tip[0], a[0], 0.2), k < 0.17 ? lerp(tip[1], a[1] - r * 0.3, 0.2) : a[1] - size / 2];
      else if (k < 0.42) want = [a[0], lerp(a[1] - size / 2, up, smooth(0.3, 0.42, k))];
      else if (k < 0.68) want = [lerp(a[0], b[0], smooth(0.42, 0.68, k)), up - Math.sin(smooth(0.42, 0.68, k) * Math.PI) * r * 0.1];
      else if (k < 0.82) want = [b[0], lerp(up, b[1] - size / 2, smooth(0.68, 0.8, k))];
      else want = [b[0] - r * 0.12, b[1] - r * 0.4];
    } else want = [cx + r * 0.42, table - r * 0.95 + Math.sin(t * 1.6) * 8];
    if (mouse && mouse.y < table) want = [mouse.x, mouse.y];
    if (!tip[0]) tip = [base[0] + 60, base[1] - r * 0.7];
    tip = [ease(tip[0], want[0], 9, dt), ease(tip[1], want[1], 9, dt)];
    // Two-bone reach with the elbow up; the wrist always points down.
    const wrist: V = [tip[0], tip[1] - L[2] * r];
    const [dx, dy] = [wrist[0] - base[0], wrist[1] - base[1]];
    const d = clamp(Math.hypot(dx, dy), 0.2 * r, (L[0] + L[1]) * r * 0.999);
    const dir = Math.atan2(dy, dx);
    const inner = Math.acos(clamp((L[0] ** 2 + (d / r) ** 2 - L[1] ** 2) / (2 * L[0] * (d / r)), -1, 1));
    const lift = dir + (dx >= 0 ? -inner : inner);
    const joints: V[] = [base, [base[0] + Math.cos(lift) * L[0] * r, base[1] + Math.sin(lift) * L[0] * r], [base[0] + Math.cos(dir) * d, base[1] + Math.sin(dir) * d]];
    const J: V[] = [base, joints[1], joints[2], [joints[2][0], joints[2][1] + L[2] * r * 0.62]];
    const held: V = [J[3][0], J[3][1] + r * 0.075 + size / 2];
    if (carrying && !mouse) blocks[job] = held;
    // Table, target and shadow.
    const edge = Math.max(0, cx - r * 1.3);
    c.fillStyle = 'rgba(255,192,46,.05)'; c.fillRect(edge, table, w - edge, h - table);
    line(c, [[edge, table], [w, table]]); c.strokeStyle = rgba(YELLOW, 0.5); c.lineWidth = 1.5; c.stroke();
    c.setLineDash([5, 6]); c.strokeStyle = rgba(YELLOW, 0.55); c.strokeRect(goal(0)[0] - size / 2 - 5, table - size * 3 - 5, size + 10, size * 3 + 5); c.setLineDash([]);
    blocks.forEach(([x, y], i) => {
      placed[i] = ease(placed[i], i < job || job >= 3 ? 1 : 0, 6, dt);
      c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x - size / 2 + 4, table, size, 7);
      c.fillStyle = COLORS[i]; c.fillRect(x - size / 2, y - size / 2, size, size - 2);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + size * 0.28, y - size / 2, size * 0.22, size - 2);
    });
    // The arm.
    const seg = (a: V, b: V, width: number, color: string) => { c.lineCap = 'round'; line(c, [a, b]); c.strokeStyle = '#1b1507'; c.lineWidth = width + 7; c.stroke(); c.strokeStyle = color; c.lineWidth = width; c.stroke(); };
    c.fillStyle = '#2b2415'; c.beginPath(); c.roundRect(base[0] - r * 0.17, table - r * 0.09, r * 0.34, r * 0.09, 6); c.fill();
    seg(J[0], J[1], r * 0.12, YELLOW); seg(J[1], J[2], r * 0.095, YELLOW); seg(J[2], J[3], r * 0.055, '#d9d2c0');
    J.slice(0, 3).forEach(([x, y], i) => { c.fillStyle = '#1b1507'; c.beginPath(); c.arc(x, y, r * (0.082 - i * 0.012), 0, TAU); c.fill(); c.strokeStyle = '#fff3cf'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * 0.03, 0, TAU); c.stroke(); });
    const grip = (carrying ? size / 2 : size * 0.66);
    for (const s of [-1, 1]) { line(c, [[J[3][0], J[3][1]], [J[3][0] + s * grip, J[3][1] + r * 0.02], [J[3][0] + s * grip, J[3][1] + r * 0.02 + size * 0.75]]); c.strokeStyle = '#d9d2c0'; c.lineWidth = r * 0.022; c.stroke(); }
    // The one giving the orders keeps his head down when something comes over.
    {
      const S = r * 0.42;
      const kx = cx + r * 0.35;
      const over = Math.abs(J[3][0] - kx) < r * 0.3 ? smooth(table - S * 2.1, table - S * 1.3, J[3][1] + (carrying ? size : 0)) : 0;
      duck = ease(duck, over, 12, dt);
      const done = job >= 3 && !mouse;
      footing(c, kx, table + 3, S, null);
      boss.draw(c, kx, table + 2, S, t, {
        raise: done ? 0 : 0.9 - duck * 0.7, wave: done ? 1 : 0, mood: done ? 'happy' : duck > 0.3 ? 'scared' : 'calm', look: gaze(J[3][0] - kx, J[3][1] - table + S * 0.77, S), hop: done ? Math.abs(Math.sin(t * 6)) * 0.12 : 0,
        body: '#1b1507', light: { color: '#ffe2a0', x: -0.3, y: -1 },
      }, { squash: duck * 0.34 });
    }
    // Where the tip has been told to go.
    c.strokeStyle = rgba('#ffffff', 0.7); c.lineWidth = 1.2;
    c.beginPath(); c.arc(want[0], want[1], 11 + Math.sin(t * 5) * 2, 0, TAU); c.moveTo(want[0] - 18, want[1]); c.lineTo(want[0] + 18, want[1]); c.moveTo(want[0], want[1] - 18); c.lineTo(want[0], want[1] + 18); c.stroke();
    // The instruction, typed out; the check at the end.
    const text = '> stack the three blocks on the marked spot';
    c.font = sans(Math.max(13, r * 0.046), 500); c.fillStyle = YELLOW;
    const tx = Math.max(24, cx - r * 1.12);
    const ty = table + Math.max(34, r * 0.14);
    c.fillText(text.slice(0, Math.floor(smooth(0.06, 0.34, p) * text.length)) + (Math.sin(t * 6) > 0 ? '▌' : ''), tx, ty);
    if (job >= 3) { c.fillStyle = '#9be8b4'; c.fillText('✓ position checked', tx, ty + Math.max(22, r * 0.075)); }
  };
}
