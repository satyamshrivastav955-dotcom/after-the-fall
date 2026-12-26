import { sketch, Unit } from './unit';
import { clamp, ease, halo, hash, lerp, line, rgba, sans, smooth, TAU, type Draw } from './kit';

/**
 * After the Fall: this site, looking at itself. A screen shows the site, which has a screen in it, and so on. Scrolling
 * goes in: under the picture is a drawing, under that the plain page, under that the code, and the code draws the picture.
 */
export function chronicle(): Draw {
  /** Each screen is this much smaller than the one it stands in. */
  const R = 0.42;
  const AMBER = '#ffb45c';
  const CREAM = '#f3e9d2';
  const SAYS = ['The picture.', 'Under it, a drawing.', 'Under that, a page.', 'Under everything, code.', 'And the code draws the picture.'];
  const TOWERS = Array.from({ length: 22 }, (_, i) => 0.08 + hash(i * 3.1) * 0.24);
  // The loop below, as written.
  const CODE = ['const s = R ** (m - f);', 'c.translate(px * (1 - s), py * (1 - s));', 'c.scale(s, s);', 'draw(n + m);'];
  const ROBOT = ['   o    ', ' .-|--. ', ' | (o)| ', " '----' ", ' /[__]\\ ', '  d  b  '];
  const GROUND = 0.34;
  const unit = new Unit();
  let [mx, my] = [0, 0];
  return ({ c, t, dt, p, mouse, cx, cy, r }) => {
    const [W, H] = [r * 2.06, r * 1.24];
    const top = cy - r * 0.08;
    // Where the next screen stands. It follows the pointer a little, and so does every one inside it.
    mx = ease(mx, mouse ? clamp((mouse.x - cx) / W, -0.6, 0.6) : 0.12 * Math.sin(t * 0.4), 4, dt);
    my = ease(my, mouse ? clamp((mouse.y - top) / H, -0.6, 0.6) : 0.1 * Math.sin(t * 0.55), 4, dt);
    const [nx, ny] = [(0.19 + mx * 0.05) * W, (-0.03 + my * 0.05) * H];
    // Four steps in, with a rest on each.
    const step = clamp((p - 0.12) / 0.8) * 4;
    const z = Math.min(4, Math.floor(step) + smooth(0.3, 0.95, step % 1)) + 0.02 * (1 - Math.cos(t * 0.6));
    const n = Math.floor(z);
    const f = z - n;
    // The one point that is at the same place on every screen.
    const [px, py] = [nx / (1 - R), ny / (1 - R)];
    let drawn = false;

    const level = (kind: number, s: number) => {
      const ground = GROUND * H;
      const S = H * 0.44;
      const kx = -0.27 * W;
      const thin = (width: number) => { c.lineWidth = width / s; };
      const [sw, sh] = [W * R, H * R];
      const tower = (i: number) => [lerp(-0.5, 0.5, i / TOWERS.length) * W, ground - TOWERS[i] * H, W / TOWERS.length - W * 0.004, TOWERS[i] * H] as const;
      const title = H * 0.078;
      const [tx, ty] = [-0.455 * W, -0.355 * H];
      if (kind === 0) {
        const g = c.createLinearGradient(0, -H / 2, 0, ground); g.addColorStop(0, '#0f2a35'); g.addColorStop(0.55, '#5b4a48'); g.addColorStop(1, '#e08a4a');
        c.fillStyle = g; c.fillRect(-W / 2, -H / 2, W, H);
        halo(c, kx, ground - S * 0.55, S * 1.5, '#ffd9a0', 0.6);
        c.fillStyle = '#ffe3ae'; c.beginPath(); c.arc(kx, ground - S * 0.55, S * 0.66, 0, TAU); c.fill();
        c.fillStyle = '#1d2b33'; TOWERS.forEach((_, i) => { if (Math.abs(tower(i)[0] + W * 0.02 - kx) > S * 0.62) c.fillRect(...tower(i)); });
        c.fillStyle = rgba(AMBER, 0.75); TOWERS.forEach((_, i) => { const [x, y, w, h] = tower(i); if (Math.abs(x + W * 0.02 - kx) > S * 0.62) for (let k = 0; k < 5; k += 1) if (hash(i * 7 + k) > 0.45 && h > H * (0.05 + k * 0.045)) c.fillRect(x + w * (0.2 + 0.4 * (k % 2)), y + H * (0.025 + k * 0.045), w * 0.16, H * 0.014); });
        c.fillStyle = '#0a1115'; c.fillRect(-W / 2, ground, W, H / 2 - ground);
        c.fillStyle = '#0a1115'; c.fillRect(nx - W * 0.012, ny, W * 0.024, ground - ny); c.fillRect(nx - W * 0.07, ground - H * 0.014, W * 0.14, H * 0.016);
        c.beginPath(); c.roundRect(nx - sw / 2 - W * 0.012, ny - sh / 2 - W * 0.012, sw + W * 0.024, sh + W * 0.024, W * 0.014); c.fill();
        c.fillStyle = CREAM; c.font = `800 ${title}px Syne, sans-serif`; c.fillText('AFTER', tx, ty + title * 0.2); c.fillText('THE FALL', tx, ty + title * 1.2);
        // One drawing for all of them; the first is the largest.
        const pose = { look: [0.95, -0.25] as const, wave: 0.5 + 0.5 * Math.sin(t * 1.3), mood: 'happy' as const, body: '#120d0b', light: { color: '#ffd092', x: -0.4, y: -0.7 } };
        if (!drawn) { unit.redraw(Math.min(640, S * Math.abs(c.getTransform().a)), t, pose); drawn = true; }
        unit.stamp(c, kx, ground + H * 0.02, S);
      } else if (kind === 1) {
        c.fillStyle = '#0b171c'; c.fillRect(-W / 2, -H / 2, W, H);
        c.strokeStyle = rgba(CREAM, 0.34); thin(1.2);
        c.beginPath(); TOWERS.forEach((_, i) => c.rect(...tower(i))); c.stroke();
        c.fillStyle = '#0b171c'; c.beginPath(); c.arc(kx, ground - S * 0.55, S * 0.66, 0, TAU); c.fill(); c.strokeStyle = rgba(AMBER, 0.9); thin(1.8); c.stroke();
        c.save(); c.clip(); c.beginPath(); for (let i = -9; i < 10; i += 1) { c.moveTo(kx + i * S * 0.13, ground); c.lineTo(kx + i * S * 0.13 + S * 0.9, ground - S * 1.3); } c.strokeStyle = rgba(AMBER, 0.22); thin(1); c.stroke(); c.restore();
        c.strokeStyle = CREAM; thin(1.6); line(c, [[-W / 2, ground], [W / 2, ground]]); c.stroke();
        line(c, [[nx - W * 0.012, ny + sh / 2], [nx - W * 0.012, ground]]); c.stroke(); line(c, [[nx + W * 0.012, ny + sh / 2], [nx + W * 0.012, ground]]); c.stroke();
        c.fillStyle = '#0b171c'; c.beginPath(); c.roundRect(nx - sw / 2 - W * 0.012, ny - sh / 2 - W * 0.012, sw + W * 0.024, sh + W * 0.024, W * 0.014); c.fill(); c.stroke();
        c.font = `800 ${title}px Syne, sans-serif`; thin(1.2); c.strokeText('AFTER', tx, ty + title * 0.2); c.strokeText('THE FALL', tx, ty + title * 1.2);
        sketch(c, kx, ground, S, CREAM, { width: Math.max(1.3 / s, S * 0.014), fill: '#0b171c', look: [0.95, -0.25], raise: 0.5 + 0.5 * Math.sin(t * 1.3), rough: 0.008, beat: t });
      } else if (kind === 2) {
        const INK = '#1f3440';
        c.fillStyle = '#efe7d6'; c.fillRect(-W / 2, -H / 2, W, H);
        const tag = (x: number, y: number, w: number, h: number, name: string, fill: string | null) => {
          c.beginPath(); c.rect(x, y, w, h); if (fill) { c.fillStyle = fill; c.fill(); }
          c.strokeStyle = rgba(INK, 0.8); thin(1.4); c.setLineDash(fill ? [] : [5 / s, 5 / s]); c.stroke(); c.setLineDash([]);
          c.font = sans(H * 0.036, 700); c.fillStyle = INK; c.fillText(name, x + W * 0.01, y + H * 0.045);
        };
        tag(-0.475 * W, -0.465 * H, 0.95 * W, 0.065 * H, '<nav>', '#d9cdb4');
        tag(-0.475 * W, -0.375 * H, 0.95 * W, 0.84 * H, '<main>', null);
        tag(-0.455 * W, -0.3 * H, 0.37 * W, 0.15 * H, '<h1>', '#e3d8c0');
        c.font = sans(H * 0.055, 800); c.fillText('After the Fall', -0.445 * W, -0.185 * H);
        tag(-0.455 * W, -0.11 * H, 0.37 * W, 0.45 * H, '<p>', '#e3d8c0');
        c.fillStyle = rgba(INK, 0.45); for (let i = 0; i < 6; i += 1) c.fillRect(-0.44 * W, (-0.03 + i * 0.056) * H, (i === 5 ? 0.2 : 0.29 + 0.045 * hash(i + 4)) * W, H * 0.014);
        tag(nx - sw / 2 - W * 0.014, ny - sh / 2 - H * 0.065, sw + W * 0.028, sh + H * 0.09, '<section>', '#d9cdb4');
        tag(nx - sw / 2 - W * 0.014, 0.3 * H, sw + W * 0.028, 0.1 * H, '<a href>', '#ffcf8a');
      } else {
        c.fillStyle = '#080d11'; c.fillRect(-W / 2, -H / 2, W, H);
        const size = H * 0.043;
        const mono = (k: number) => `600 ${k}px ui-monospace, Consolas, monospace`;
        c.font = mono(size); const typed = Math.floor(t * 14) % 260;
        let left = typed < 110 ? typed : 999;
        CODE.forEach((text, i) => { const y = (-0.4 + i * 0.067) * H; c.fillStyle = 'rgba(243,233,210,.32)'; c.fillText(String(i + 1), -0.47 * W, y); const show = text.slice(0, Math.max(0, left)); left -= text.length; c.fillStyle = i === 3 ? AMBER : '#8fd8c0'; c.fillText(show, -0.435 * W, y); });
        const big = H * 0.075; c.font = mono(big); c.fillStyle = AMBER;
        ROBOT.forEach((text, i) => c.fillText(text, -0.43 * W, (-0.06 + i * 0.078) * H));
        c.strokeStyle = rgba('#8fd8c0', 0.6); thin(1.4); c.strokeRect(nx - sw / 2 - W * 0.008, ny - sh / 2 - W * 0.008, sw + W * 0.016, sh + W * 0.016);
        c.font = mono(size * 0.8); c.fillStyle = rgba('#8fd8c0', 0.8); c.fillText('draw(n + 1)', nx - sw / 2, ny + sh / 2 + H * 0.065);
      }
    };

    halo(c, cx, top, W * 0.75, AMBER, 0.12);
    c.fillStyle = '#04080a'; c.beginPath(); c.roundRect(cx - W / 2 - 9, top - H / 2 - 9, W + 18, H + 18, 18); c.fill();
    c.strokeStyle = rgba(CREAM, 0.3); c.lineWidth = 1.2; c.stroke();
    c.save();
    c.beginPath(); c.roundRect(cx - W / 2, top - H / 2, W, H, 10); c.clip();
    c.translate(cx, top);
    for (let m = 0; m < 7; m += 1) {
      const s = R ** (m - f);
      if (s * W < 5) break;
      c.save();
      c.translate(px * (1 - s), py * (1 - s));
      c.scale(s, s);
      c.beginPath(); c.rect(-W / 2, -H / 2, W, H); c.clip();
      level((n + m) % 4, s);
      c.restore();
    }
    c.restore();
    const at = Math.min(4, Math.floor(z + 0.45));
    const size = Math.max(14, r * 0.058);
    c.textAlign = 'center'; c.font = sans(size, 700); c.fillStyle = at === 4 ? AMBER : CREAM;
    c.fillText(SAYS[at], cx, top + H / 2 + size * 2.3);
    c.textAlign = 'left';
  };
}
