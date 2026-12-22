/**
 * Stills from the film, without the site around it. Bundles src/components/film in memory (nothing is written).
 *   node scripts/film-frames.mjs <out.png> <WxH> <cols> <spec> …
 * spec: `12.5` = opening at 12.5 s, `s0.4` = the walk at street 0.4, `d0.5` = the way down at 0.5. Prints draw times.
 */
import { filmPage } from './lib/film-page.mjs';

const [out, size, colsArg, ...specs] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const { browser, page } = await filmPage(Number(colsArg) * (w + 6), Math.ceil(specs.length / Number(colsArg)) * (h + 6));
await page.evaluate(async ({ w, h, specs }) => {
  const { Stage } = await import('/components/film/stage.js');
  const { prologue, prologueSets } = await import('/components/film/prologue.js');
  const walk = await import('/components/film/walk.js');
  const t0 = performance.now(); prologueSets.prepare(); const t1 = performance.now(); walk.walkSets.prepare();
  console.log(`sets: prologue ${Math.round(t1 - t0)} ms, walk ${Math.round(performance.now() - t1)} ms`);
  for (const spec of specs) {
    const canvas = document.createElement('canvas'); document.body.append(canvas);
    const stage = new Stage(canvas, canvas.getContext('2d', { alpha: false })); stage.size(w, h, 1);
    const v = Number(spec.replace(/^[a-z]/, ''));
    const a = performance.now();
    const f = stage.begin(Number.isFinite(+spec) ? v : 3 + v * 10, 1 / 60, 0, 0);
    // Roll in for half a second, so cloth and followers are already moving.
    if (Number.isFinite(+spec)) { walk.resetWalk(); for (let i = 15; i >= 0; i -= 1) { const t = v - i / 30; const g = stage.begin(t, 1 / 30, 0, 0); if (!prologue(g, t)) walk.walk(g, { street: 0, shaft: 0, reveal: t }); } }
    else {
      // Arrive the way a visitor does, so the figures are mid-stride.
      const at = (k) => (spec[0] === 'd' ? { street: 1, shaft: Math.max(0, v - 0.15 * (1 - k)), reveal: 99 } : { street: Math.max(0, v - 0.03 * (1 - k)), shaft: 0, reveal: 99 });
      walk.resetWalk(); walk.walk({ ...f, dt: 0 }, at(0));
      for (let i = 1; i <= 50; i += 1) walk.walk({ ...stage.begin(3 + v * 10 + i / 60, 1 / 60, 0, 0) }, at(i / 50));
    }
    stage.bloom(1); canvas.getContext('2d').getImageData(0, 0, 1, 1);
    console.log(`${spec}: ${(performance.now() - a).toFixed(1)} ms`);
  }
}, { w, h, specs });
await page.screenshot({ path: out });
await browser.close();
