import { gaze, landed, leap, sketch, Unit } from './unit';
import { clamp, ease, glow, halo, hash, lerp, line, sans, noise, rgba, smooth, TAU, type Draw } from './kit';

/** Face Blockchain: a face read line by line, its digest linked into a chain. Touch a block and everything after it breaks. */
export function face(): Draw {
  const ICE = '#dfeef7';
  const BAD = '#ff5a4d';
  const ROWS = 92;
  const COLS = 64;
  const bump = (x: number, y: number, mx: number, my: number, sx: number, sy: number) => Math.exp(-(((x - mx) / sx) ** 2) - (((y - my) / sy) ** 2));
  // Half-width and relief of a head, y from 1 (crown) to -1 (chin).
  const width = (y: number) => 0.72 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(y), y > 0 ? 2.5 : 4.5))) * (y < 0 ? 1 - 0.36 * Math.pow(-y, 1.5) : 1);
  const relief = (x: number, y: number) => 0.25 * bump(x, y, 0, -0.1, 0.1, 0.1) + 0.16 * bump(x, y, 0, 0.1, 0.075, 0.24)
    - 0.13 * (bump(x, y, -0.27, 0.17, 0.14, 0.085) + bump(x, y, 0.27, 0.17, 0.14, 0.085)) + 0.07 * (bump(x, y, -0.27, 0.16, 0.08, 0.05) + bump(x, y, 0.27, 0.16, 0.08, 0.05))
    + 0.08 * (bump(x, y, -0.27, 0.33, 0.2, 0.06) + bump(x, y, 0.27, 0.33, 0.2, 0.06)) + 0.09 * bump(x, y, 0, -0.44, 0.17, 0.045) + 0.07 * bump(x, y, 0, -0.55, 0.14, 0.045)
    - 0.05 * bump(x, y, 0, -0.5, 0.2, 0.018) + 0.1 * bump(x, y, 0, -0.82, 0.17, 0.12) + 0.05 * (bump(x, y, -0.42, -0.08, 0.16, 0.18) + bump(x, y, 0.42, -0.08, 0.16, 0.18));
  const mesh = Array.from({ length: ROWS }, (_, j) => {
    const y = lerp(0.985, -0.985, j / (ROWS - 1));
    const half = width(y);
    return Array.from({ length: COLS }, (_, i) => { const u = lerp(-1, 1, i / (COLS - 1)); const x = u * half; return [x, y, 0.62 * Math.sqrt(Math.max(0, 1 - u * u)) * Math.sqrt(Math.max(0.05, 1 - y * y * 0.8)) + relief(x, y)] as const; });
  });
  const SHADES = 7;
  // Lambert light from the upper left, precomputed on the undistorted head.
  const shade = mesh.map((row, j) => row.map((q, i) => {
    const a = row[Math.max(0, i - 1)], b = row[Math.min(COLS - 1, i + 1)], u = mesh[Math.max(0, j - 1)][i], d = mesh[Math.min(ROWS - 1, j + 1)][i];
    const nx = -(b[2] - a[2]) / Math.max(1e-3, b[0] - a[0]);
    const ny = -(u[2] - d[2]) / Math.max(1e-3, u[1] - d[1]);
    const n = Math.hypot(nx, ny, 1);
    return q ? Math.round(clamp((nx * -0.5 + ny * 0.62 + 0.6) / n) * (SHADES - 1)) : 0;
  }));
  let yaw = 0;
  let pitch = 0;
  const clerk = new Unit();
  const digest = (seed: number) => Array.from({ length: 8 }, (_, i) => '0123456789abcdef'[Math.floor(hash(seed * 17 + i) * 16)]).join('');
  return ({ c, t, dt, p, mouse, cx, cy, r }) => {
    const R = r * 0.74;
    const fy = cy - r * 0.2;
    yaw = ease(yaw, mouse ? clamp((mouse.x - cx) / (r * 2), -0.75, 0.75) : 0.55 * Math.sin(t * 0.45), 4, dt);
    pitch = ease(pitch, mouse ? clamp((mouse.y - fy) / (r * 4), -0.25, 0.25) : 0.06 * Math.sin(t * 0.7), 4, dt);
    const [cyaw, syaw, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const scan = (t * 0.22) % 1.3;
    halo(c, cx, fy, R * 1.5, ICE, 0.08);
    const at = ([x, y, z]: readonly [number, number, number]): [number, number, number] => {
      const X = x * cyaw + z * syaw;
      const Z = z * cyaw - x * syaw;
      const Y = y * cp + Z * sp;
      const k = 2.9 / (3.3 - Z);
      return [cx + X * R * k, fy - Y * R * k, Z];
    };
    c.lineJoin = 'round';
    // Lit like a relief: every segment belongs to one of a few brightnesses, so the whole head is a dozen strokes.
    const points = mesh.map((row) => row.map(at));
    const rowAt = scan * (ROWS - 1);
    for (const read of [0, 1]) for (let k = 0; k < SHADES; k += 1) {
      const lum = 0.05 + 0.95 * Math.pow(k / (SHADES - 1), 1.5);
      c.beginPath();
      for (let j = 0; j < ROWS; j += 1) {
        if ((j < rowAt ? 1 : 0) !== read) continue;
        const q = points[j];
        for (let i = 1; i < COLS; i += 1) if (shade[j][i] === k) { c.moveTo(q[i - 1][0], q[i - 1][1]); c.lineTo(q[i][0], q[i][1]); }
      }
      c.strokeStyle = rgba(ICE, lum * (0.55 + read * 0.45));
      c.lineWidth = Math.max(1, ((R * 2) / ROWS) * (0.18 + 0.5 * lum));
      c.stroke();
    }
    for (let j = Math.max(0, Math.ceil(rowAt - 7)); j <= Math.min(ROWS - 1, rowAt + 7); j += 1) {
      line(c, points[j].map(([x, y]) => [x, y] as [number, number]));
      c.strokeStyle = rgba('#ffffff', 0.6 * (1 - Math.abs(j - rowAt) / 8)); c.lineWidth = 1.6; c.stroke();
    }
    if (scan < 1) { const y = fy - lerp(0.985, -0.985, scan) * R; line(c, [[cx - R * 0.95, y], [cx + R * 0.95, y]]); glow(c, '#ffffff', 1.2, 0.8); }
    // The chain.
    const N = 5;
    const size = r * 0.27;
    const step = r * 0.42;
    const y = cy + r * 0.86;
    let broken = -1;
    for (let i = 0; i < N; i += 1) { const x = cx + (i - (N - 1) / 2) * step; if (mouse && Math.abs(mouse.x - x) < size * 0.6 && Math.abs(mouse.y - y) < size * 0.6) broken = i; }
    for (let i = 0; i < N; i += 1) {
      const a = smooth(0.08 + i * 0.11, 0.2 + i * 0.11, p);
      if (a <= 0) continue;
      const x = cx + (i - (N - 1) / 2) * step;
      const bad = broken >= 0 && i >= broken;
      const color = bad ? BAD : ICE;
      const wob = bad ? Math.sin(t * 40 + i) * 2 : 0;
      const s = size * lerp(1.5, 1, a);
      c.fillStyle = rgba(color, 0.1 * a); c.fillRect(x - s / 2, y - s / 2 + wob, s, s);
      c.strokeStyle = rgba(color, a); c.lineWidth = 1.6; c.strokeRect(x - s / 2, y - s / 2 + wob, s, s);
      if (i) { line(c, [[x - step + size / 2, y], [x - size / 2, y]]); c.setLineDash(bad ? [3, 6] : []); c.lineWidth = 3; c.strokeStyle = rgba(color, a); c.stroke(); c.setLineDash([]); }
      c.textAlign = 'center'; c.fillStyle = rgba(color, a);
      const px = Math.max(9, r * 0.034);
      c.font = sans(px, 500);
      const h = digest(i + (bad ? 90 + Math.floor(t * 9) : a < 1 ? Math.floor(t * 24) * 7 : 0));
      c.fillText(h.slice(0, 4), x, y - 2 + wob); c.fillText(h.slice(4), x, y + px * 1.15 + wob);
      c.textAlign = 'left';
    }
    if (broken >= 0) { c.font = sans(Math.max(12, r * 0.045), 600); c.textAlign = 'center'; c.fillStyle = BAD; c.fillText('DIGEST DOES NOT MATCH', cx, y + size * 0.95); c.textAlign = 'left'; }
    // K-7 follows the record, block by block. Break one and the ground goes with it.
    {
      const S = r * 0.36;
      const go = clamp((p - 0.13) / 0.11, 0, N - 1 + 0.999);
      const i = p < 0.13 ? 0 : Math.min(N - 1, Math.floor(go));
      const jump = p < 0.13 || i === N - 1 ? 0 : clamp((go - i - 0.35) / 0.65);
      const l = leap(jump);
      const shaky = broken >= 0 && broken <= i;
      const x = cx + (i + l.along - (N - 1) / 2) * step;
      const foot = y - size / 2 - l.up * S * 0.5 + (shaky ? Math.sin(t * 40 + i) * 2 : 0);
      const up = p < 0.1 ? 1 - smooth(0.02, 0.1, p) : 0;
      if (up < 1) clerk.draw(c, x, foot - up * r * 0.5, S, t, {
        mood: shaky || up > 0 ? 'scared' : jump > 0.2 || i === N - 1 ? 'happy' : 'calm', look: gaze(cx - x, fy - foot + S * 0.77, S * 0.8), wave: shaky ? 0 : l.up * 0.9, body: '#0c1116', light: { color: '#eaf6ff', x: cx - x, y: -r },
      }, { squash: jump ? 0 : landed((go - i) * 0.6), a: 1 - up });
    }
  };
}

/** TaskOrbit: tasks are moons. Finished work moves out an orbit, reviews send some back, clashing deadlines flash. */
export function orbit(): Draw {
  const STAGES = ['BRIEF', 'ALLOCATE', 'EXECUTE', 'REVIEW', 'DELIVER'];
  const HUES = ['#ffb45c', '#ff7a4d', '#c7a6ff', '#7f9bff', '#74e0d0'];
  const moons = Array.from({ length: 17 }, (_, i) => ({ a: hash(i) * TAU, stage: i % 5, at: (i % 5) + 0, next: 1.5 + hash(i + 40) * 7, s: lerp(5, 11, hash(i + 11)), hue: HUES[i % 5], back: 0 }));
  const stars = Array.from({ length: 150 }, (_, i) => [hash(i), hash(i + 500), hash(i + 900)] as const);
  let tilt = 0.4;
  let turn = -0.22;
  const rider = new Unit();
  let ride = 2.2;
  return ({ c, w, h, t, dt, p, mouse, cx, cy, r: free }) => {
    const r = Math.min(w * 0.38, free * 1.75);
    tilt = ease(tilt, mouse ? clamp(0.4 + (mouse.y - cy) / (r * 3), 0.16, 0.8) : 0.4 + 0.05 * Math.sin(t * 0.4), 3, dt);
    turn = ease(turn, mouse ? clamp(-0.22 + (mouse.x - cx) / (r * 5), -0.6, 0.3) : -0.22, 3, dt);
    stars.forEach(([x, y, z]) => { c.fillStyle = rgba('#ffffff', 0.12 + 0.5 * z * (0.6 + 0.4 * Math.sin(t * 2 + z * 40))); c.fillRect(x * w, y * h, 1 + z, 1 + z); });
    const R = (stage: number) => r * (0.32 + stage * 0.21) * lerp(0.6, 1, smooth(0, 0.3, p));
    const [ct, st] = [Math.cos(turn), Math.sin(turn)];
    const at = (radius: number, a: number): [number, number, number] => { const x = Math.cos(a) * radius; const y = Math.sin(a) * radius * tilt; return [cx + x * ct - y * st, cy + x * st + y * ct, Math.sin(a)]; };
    const draw = (front: boolean) => {
      STAGES.forEach((name, i) => {
        const [from, to] = front ? [0, Math.PI] : [Math.PI, TAU];
        c.beginPath(); c.ellipse(cx, cy, R(i), R(i) * tilt, turn, from, to);
        c.strokeStyle = rgba(HUES[i], front ? 0.75 : 0.28); c.lineWidth = front ? 1.6 : 1; c.stroke();
        if (!front) return;
        const [x, y] = at(R(i), 2.62 - i * 0.12);
        c.font = sans(Math.max(11, r * 0.036), 600);
        const wide = c.measureText(name).width + 14;
        c.fillStyle = '#120d2e'; c.fillRect(x - wide / 2, y - 9, wide, 18);
        c.fillStyle = HUES[i]; c.textAlign = 'center'; c.fillText(name, x, y + 4); c.textAlign = 'left';
      });
      moons.forEach((m) => {
        if (Math.sin(m.a) > 0 !== front) return;
        const radius = R(m.at);
        const size = m.s * (0.86 + 0.2 * Math.sin(m.a));
        for (let k = 5; k > 0; k -= 1) {
          const [ax, ay] = at(radius, m.a - k * 0.08);
          const [bx, by] = at(radius, m.a - (k - 1) * 0.08);
          line(c, [[ax, ay], [bx, by]]); c.strokeStyle = rgba(HUES[m.stage], 0.6 * (1 - k / 6)); c.lineWidth = size * 1.5 * (1 - k / 7); c.stroke();
        }
        const [x, y] = at(radius, m.a);
        c.fillStyle = HUES[m.stage]; c.beginPath(); c.arc(x, y, size, 0, TAU); c.fill();
        halo(c, x, y, m.s * 3.4, HUES[m.stage], 0.35);
        if (m.back > 0) { c.font = sans(11, 500); c.fillStyle = '#fff'; c.fillText('REVISION', x + 12, y - 10); }
      });
      // K-7 was given a task too, and is sitting on it.
      if (Math.sin(ride) > 0 !== front) return;
      const [x, y, near] = at(R(2.5), ride);
      const S = r * 0.23 * (0.9 + 0.22 * near);
      const rock = S * 0.34;
      halo(c, x, y, rock * 2.6, '#ffb45c', 0.3);
      const g = c.createRadialGradient(x - rock * 0.35, y - rock * 0.4, rock * 0.1, x, y, rock); g.addColorStop(0, '#ffdca6'); g.addColorStop(0.6, '#c07b4a'); g.addColorStop(1, '#4b2a45');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, rock, 0, TAU); c.fill();
      c.fillStyle = 'rgba(60,24,50,.38)'; for (const [a, b, q] of [[0.3, 0.35, 0.2], [-0.45, 0.3, 0.13], [0.05, 0.68, 0.1]] as const) { c.beginPath(); c.ellipse(x + a * rock, y + b * rock, q * rock, q * rock * 0.7, 0, 0, TAU); c.fill(); }
      const left = x > cx;
      rider.draw(c, x, y - rock * 0.82, S, t, { sit: true, mood: near > 0.55 ? 'happy' : 'calm', wave: smooth(0.55, 0.85, near), look: gaze((cx - x) * (left ? -1 : 1), cy - y + S, S), body: '#1a0f2c', light: { color: '#ffd79a', x: left ? 0.9 : 0.9, y: (cy - y) / r - 0.2 } }, { flip: left, turn: Math.sin(t * 1.4) * 0.06 });
    };
    ride += 0.3 * dt;
    moons.forEach((m, i) => {
      m.a += (0.62 / Math.pow(1 + m.at, 0.85)) * dt;
      m.at = ease(m.at, m.stage, 1.7, dt);
      m.back = Math.max(0, m.back - dt);
      m.next -= dt;
      if (m.next < 0) {
        if (m.stage === 3 && hash(Math.floor(t) + i) > 0.6) { m.stage = 2; m.back = 2; } else m.stage = (m.stage + 1) % 5;
        m.next = 3 + hash(i + Math.floor(t * 3)) * 5;
      }
    });
    draw(false);
    halo(c, cx, cy, r * 0.42, '#ffb45c', 0.55);
    c.fillStyle = '#ffd79a'; c.beginPath(); c.arc(cx, cy, r * 0.12, 0, TAU); c.fill();
    c.font = sans(Math.max(10, r * 0.034), 600); c.fillStyle = '#2a1430'; c.textAlign = 'center'; c.fillText('PROJECT', cx, cy + 4); c.textAlign = 'left';
    draw(true);
    // Two tasks too close on one orbit: overlapping deadlines.
    let shown = 0;
    for (let i = 0; i < moons.length && shown < 1; i += 1) for (let j = i + 1; j < moons.length && shown < 1; j += 1) {
      const [a, b] = [moons[i], moons[j]];
      const gap = Math.abs(Math.atan2(Math.sin(a.a - b.a), Math.cos(a.a - b.a)));
      if (a.stage !== b.stage || Math.abs(a.at - b.at) > 0.15 || gap > 0.3) continue;
      shown += 1;
      const [ax, ay] = at(R(a.at), a.a);
      const [bx, by] = at(R(b.at), b.a);
      const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
      const pulse = 0.5 + 0.5 * Math.sin(t * 12);
      c.beginPath(); c.arc(mx, my, 30 + pulse * 8, 0, TAU); glow(c, '#ff5a3c', 2, 0.7 + 0.3 * pulse);
      c.font = sans(12, 600); c.fillStyle = '#ff8a6e'; c.fillText('DEADLINE CONFLICT', mx + 46, my + 4);
    }
  };
}

/** Student Intelligence: ink on paper. One path among many, the factors that push it, and a what-if you can bend. */
export function student(): Draw {
  const INK = '#1d2a55';
  const RED = '#c8362b';
  const wobble = (x: number, seed: number) => (noise(x * 0.05 + seed) - 0.5) * 3;
  let bend = 0.5;
  return ({ c, h, t, dt, p, mouse, cx, cy, r }) => {
    const left = cx - r * 1.12;
    const right = cx + r * 0.86;
    const top = cy - r * 0.8;
    const bottom = cy + r * 0.8;
    const drawn = smooth(0, 0.42, p);
    const hand = (px: number, weight = 600) => `${weight} ${px}px Caveat, cursive`;
    c.lineCap = c.lineJoin = 'round';
    // Axes, drawn by hand.
    c.strokeStyle = INK; c.lineWidth = 2.4;
    line(c, Array.from({ length: 40 }, (_, i) => [left + wobble(i * 5, 1), lerp(top, bottom, i / 39)] as [number, number])); c.stroke();
    line(c, Array.from({ length: 60 }, (_, i) => [lerp(left, right + 20, i / 59), bottom + wobble(i * 5, 2)] as [number, number])); c.stroke();
    const px = Math.max(20, r * 0.085);
    const bands: [string, number, string][] = [['High', 0.16, '#1f7a4d'], ['Medium', 0.5, '#a9720f'], ['Low', 0.84, RED]];
    bands.forEach(([name, v, color]) => {
      const y = lerp(top, bottom, v);
      c.fillStyle = rgba(color, 0.1); c.fillRect(left + 4, y - r * 0.24, right - left - 4, r * 0.48);
      c.font = hand(px * 1.25, 700); c.fillStyle = color; c.fillText(name, right + 14, y + px * 0.4);
    });
    const mid = lerp(left, right, 0.46);
    const path = (end: number, seed: number, amount: number): [number, number][] => Array.from({ length: 90 }, (_, i) => {
      const u = (i / 89) * amount;
      const x = lerp(left + 6, right, u);
      const past = 0.56 + (noise(seed * 9 + u * 7) - 0.5) * 0.3 * Math.min(1, u * 5);
      const k = smooth(0.42, 1, u);
      return [x, lerp(top, bottom, lerp(past, end + (noise(seed + u * 9) - 0.5) * 0.04, k))];
    });
    // The class.
    for (let i = 0; i < 46; i += 1) {
      const end = clamp(0.08 + 0.84 * hash(i + 3) + (noise(t * 0.25 + i) - 0.5) * 0.05);
      line(c, path(end, i, clamp(drawn * 1.4 - hash(i) * 0.4)));
      c.strokeStyle = rgba(end < 0.33 ? '#1f7a4d' : end < 0.67 ? '#a9720f' : RED, 0.26); c.lineWidth = 1.2; c.stroke();
    }
    // This student.
    const now = smooth(0.25, 0.6, p);
    const one = path(0.82, 77, now);
    line(c, one); c.strokeStyle = INK; c.lineWidth = 4.5; c.stroke();
    if (now > 0.02) { const [x, y] = one[one.length - 1]; c.fillStyle = INK; c.beginPath(); c.arc(x, y, 7, 0, TAU); c.fill(); }
    // What if: bends to the pointer, or drifts by itself.
    const aim = mouse ? clamp((mouse.y - top) / (bottom - top)) : 0.3 + 0.14 * Math.sin(t * 0.8);
    bend = ease(bend, aim, 5, dt);
    const whatIf = smooth(0.5, 0.74, p);
    if (whatIf > 0) {
      const from = path(0.82, 77, 1);
      const to = path(bend, 77, 1).map(([x, y], i) => (i < 40 ? from[i] : [x, y]) as [number, number]).slice(38, 38 + Math.ceil(52 * whatIf));
      line(c, to); c.setLineDash([12, 10]); c.lineDashOffset = -t * 26; c.strokeStyle = '#2f58d6'; c.lineWidth = 3.6; c.stroke(); c.setLineDash([]);
      const [x, y] = to[to.length - 1];
      c.beginPath(); c.arc(x, y, 10, 0, TAU); c.stroke();
      c.font = hand(px * 1.2, 700); c.fillStyle = '#2f58d6';
      c.fillText('what if…?', mid + r * 0.2, clamp(y - px * 0.9, top + px, bottom));
    }
    // K-7 walks the line as it is drawn. When there is a better one, he takes it.
    if (now > 0.02) {
      const S = r * 0.36;
      const [ax, ay] = one[one.length - 8];
      const change = smooth(0.93, 1, whatIf);
      const [bx, by] = change > 0 ? path(bend, 77, 1)[82] : [ax, ay];
      const l = leap(change);
      const walking = now < 1 && now > 0 ? 1 : 0;
      sketch(c, lerp(ax, bx, l.along), lerp(ay, by, l.along) - l.up * S * 0.7 - 5, S, INK, {
        width: Math.max(2, r * 0.0085), fill: '#fbf5e6', cap: true, rough: 0.011, beat: t, phase: now * 46, moving: walking, look: change > 0.9 ? [0, 0] : [0.7, whatIf > 0 ? -0.9 : 0.4], happy: change > 0.5, raise: change > 0.5 ? 1 : 0, turn: change < 0.5 && !walking ? 0.05 : 0,
      });
    }
    // Attribution: bars that push up or down.
    const why = smooth(0.34, 0.56, p);
    const bars = [-0.5, -0.32, 0.22, 0.62, 0.4];
    bars.forEach((v, i) => {
      const x = left + r * 0.12 + i * r * 0.09;
      const size = v * r * 0.3 * why * (0.94 + 0.06 * Math.sin(t * 2 + i));
      const y0 = top + r * 0.24;
      c.fillStyle = v < 0 ? '#1f7a4d' : RED; c.globalAlpha = 0.8; c.fillRect(x, Math.min(y0, y0 + size), r * 0.055, Math.abs(size)); c.globalAlpha = 1;
    });
    if (why > 0) { c.font = hand(px, 600); c.fillStyle = rgba(INK, why); c.fillText('why: what pushed it', left + r * 0.1, top - 4); }
    void h;
  };
}

/** ReproCheck: one snapshot printed twice, then laid over itself. Whatever differs is drift. */
export function reprocheck(): Draw {
  const N = 17;
  const PAPER = '#dcecff';
  const DRIFT = '#ffd23e';
  const cell = (x: number, y: number) => { const m = Math.min(x, N - 1 - x); return hash(m * 13 + y * 71) > 0.47 || (m > 5 && y > 3 && y < 13); };
  const drift = new Set([44, 45, 62, 131, 148, 149, 150, 203, 204, 221, 236]);
  return ({ c, w, h, t, p, mouse, cx, cy, r }) => {
    // Drafting grid.
    c.lineWidth = 1;
    const g = 28;
    c.beginPath();
    for (let x = (w / 2) % g; x < w; x += g) { c.moveTo(x, 0); c.lineTo(x, h); }
    for (let y = (h / 2) % g; y < h; y += g) { c.moveTo(0, y); c.lineTo(w, y); }
    c.strokeStyle = 'rgba(220,236,255,.075)'; c.stroke();
    const printed = smooth(0.02, 0.5, p) * N * N;
    const merge = smooth(0.56, 0.74, p);
    const s = (r * 0.98) / N;
    const size = s * N;
    const apart = mouse && merge > 0.9 ? clamp((mouse.x - cx) / r, -1, 1) * 0.12 : 0;
    const gap = lerp(r * 0.56, 0, merge) + Math.abs(apart) * r;
    const y0 = cy - size / 2;
    const px = Math.max(12, r * 0.045);
    [-1, 1].forEach((side) => {
      const x0 = cx + side * gap - size / 2;
      c.strokeStyle = rgba(PAPER, 0.8); c.lineWidth = 1.4; c.strokeRect(x0 - 8, y0 - 8, size + 16, size + 16);
      for (let i = 0; i < N * N && i < printed; i += 1) {
        const [x, y] = [i % N, Math.floor(i / N)];
        const odd = side > 0 && drift.has(i);
        if (cell(x, y) === odd) continue;
        const fresh = Math.max(0, 1 - (printed - i) / 12);
        c.fillStyle = rgba(fresh > 0 ? '#ffffff' : PAPER, merge > 0.5 ? 0.42 : 0.82);
        c.fillRect(x0 + x * s + 1, y0 + y * s + 1, s - 2, s - 2);
      }
      if (printed < N * N) {
        const row = Math.floor(printed / N);
        const y = y0 + (row + 0.5) * s;
        const x = x0 + (printed % N) * s;
        line(c, [[x0 - 20, y], [x0 + size + 20, y]]); c.strokeStyle = rgba('#ffffff', 0.55); c.lineWidth = 1; c.stroke();
        halo(c, x, y, s * 3, '#ffffff', 0.7); c.fillStyle = '#fff'; c.fillRect(x - 7, y - 11, 14, 22);
      }
      c.font = sans(px, 600); c.fillStyle = rgba(PAPER, 1 - merge); c.textAlign = 'center';
      c.fillText(`${side < 0 ? 'BUILD A' : 'BUILD B'}${printed < N * N ? '' : ' · exit 0 ✓'}`, x0 + size / 2, y0 + size + 24 + px * 0.6); c.textAlign = 'left';
      // Two of the same K-7, printed from one drawing. Look at the antenna.
      const S = r * 0.4;
      const from = printed < N * N ? [((printed % N) / N - 0.5) * 1.4, 0.9] as const : [-side * (1 - merge) * 0.9, 0] as const;
      const going = merge > 0 && merge < 1 ? 1 : 0;
      c.globalAlpha = lerp(1, 0.6, merge);
      sketch(c, x0 + size / 2, y0 - 9, S, PAPER, { width: Math.max(1.4, r * 0.006), fill: merge > 0.5 ? undefined : 'rgba(15,63,134,.9)', droop: side > 0, look: [from[0] * (side > 0 ? 1 : 1), from[1]], phase: merge * 22, moving: going });
      c.globalAlpha = 1;
    });
    // The check: a line sweeps the overlay, and each difference is ringed.
    const sweep = smooth(0.74, 0.92, p);
    if (sweep > 0) {
      const sx = cx - size / 2 + sweep * size;
      line(c, [[sx, y0 - r * 0.46], [sx, y0 + size + 26]]); glow(c, DRIFT, 1.6, 1 - smooth(0.96, 1, sweep));
      drift.forEach((i) => {
        const [x, y] = [cx - size / 2 + ((i % N) + 0.5) * s, y0 + (Math.floor(i / N) + 0.5) * s];
        if (x > sx) return;
        c.fillStyle = DRIFT; c.fillRect(x - s / 2 + 1, y - s / 2 + 1, s - 2, s - 2);
        c.strokeStyle = rgba(DRIFT, 0.5 + 0.5 * Math.sin(t * 6 + i)); c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, s * 1.15, 0, TAU); c.stroke();
      });
      const S = r * 0.4;
      if (sx > cx - S * 0.1) {
        c.strokeStyle = rgba(DRIFT, 0.6 + 0.4 * Math.sin(t * 6)); c.lineWidth = 2; c.beginPath(); c.ellipse(cx - S * 0.21, y0 - 9 - S * 1.05, S * 0.24, S * 0.2, 0, 0, TAU); c.stroke();
      }
      c.textAlign = 'center'; c.font = sans(px * 1.25, 600); c.fillStyle = rgba(DRIFT, sweep); c.fillText('BOTH PASSED. NOT THE SAME.', cx, y0 + size + 46); c.textAlign = 'left';
    }
  };
}
