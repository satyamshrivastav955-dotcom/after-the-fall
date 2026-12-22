/** A sheet of the film's people: `node scripts/film-poses.mjs out.png run walk roll leap …` (clips in 8 steps, or one keyed pose). */
import { filmPage } from './lib/film-page.mjs';
const [out, ...names] = process.argv.slice(2);
const [W, h] = [1600, 260];
const { browser, page } = await filmPage(W, h * names.length);
await page.evaluate(async ({ names, W, h }) => {
  const { Stage } = await import('/components/film/stage.js');
  const { person, clip, POSES, SURVIVOR, CROWD, Wardrobe } = await import('/components/film/body.js');
  for (const name of names) {
    const canvas = document.createElement('canvas'); document.body.append(canvas); document.body.style.gap = 0;
    const stage = new Stage(canvas, canvas.getContext('2d', { alpha: false })); stage.size(W, h, 1);
    const loop = ['run', 'walk', 'roll', 'idle'].includes(name);
    const crowd = name.startsWith('crowd');
    const secs = { run: 0.72, walk: 1.2, roll: 1.1, idle: 1.6 }[name] ?? 1;
    const wind = { run: [-2.6, 0], walk: [-0.7, 0], roll: [-1.4, 0], leap: [-3, -0.6], push: [-2.6, 0.3], vault: [-2.4, 0], slide: [-2.4, 0] }[name] ?? [-0.35, 0];
    const f0 = stage.begin(0, 1 / 60, 0, 0); f0.c.fillStyle = '#8a6a50'; f0.c.fillRect(0, 0, f0.W, 1000); f0.c.fillStyle = '#2a2622'; f0.c.fillRect(0, 940, f0.W, 60);
    const n = 8; const cloth = Array.from({ length: n }, (_, i) => new Wardrobe(1 + i));
    for (let i = 0; i < n; i += 1) {
      const c = document.createElement('canvas'); c.width = 1; c.height = 1;
      for (let k = 30; k >= 0; k -= 1) {
        const t = 5 + (i / n) * secs - k / 60;
        const f = { ...f0, n: t, dt: 1 / 60, c: k ? c.getContext('2d') : f0.c, l: k ? c.getContext('2d') : f0.l };
        const pose = loop ? clip(name, i / n - k / 60 / secs) : crowd ? clip('run', i / n - k / 60 / 0.72) : POSES[name];
        f.c.save(); f.c.translate(f0.W * (i + 0.5) / n, 940);
        const tone = loop || crowd ? 0.75 : [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1][i];
        person(f, 800, pose, { body: '#1a1512', tone, light: { color: '#ffd9a0', x: 0.7, y: -0.7 } }, crowd ? CROWD[i % 3] : SURVIVOR, cloth[i], { wind });
        f.c.restore();
      }
    }
    stage.bloom(1);
  }
}, { names, W, h });
await page.screenshot({ path: out });
await browser.close();
