/** Looks at one painted set: `node scripts/film-sets.mjs out.png "<expression returning a canvas>" …` with city, brush and stage in scope. */
import { filmPage } from './lib/film-page.mjs';
const [out, ...list] = process.argv.slice(2);
const { browser, page } = await filmPage(1600, 420 * list.length);
await page.evaluate(async (list) => {
  const m = { ...(await import('/components/film/stage.js')), ...(await import('/components/film/city.js')), ...(await import('/components/film/brush.js')) };
  document.body.style.gap = 0; document.body.style.background = 'linear-gradient(#b98a5c,#e2b98a)';
  for (const e of list) { const t = performance.now(); const pic = new Function(...Object.keys(m), `return ${e}`)(...Object.values(m)); pic.getContext('2d').getImageData(0, 0, 1, 1); console.log(`${Math.round(performance.now() - t)} ms ${pic.width}x${pic.height}`); pic.style.cssText = 'height:420px;width:1600px;object-fit:cover;object-position:left bottom'; document.body.append(pic); }
}, list);
await page.screenshot({ path: out }); await browser.close();
