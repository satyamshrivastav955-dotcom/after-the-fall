/**
 * Measures the Dead City scene per quality tier from the ?debug overlay (fps · draw calls · tris · tier · dpr)
 * in headless Microsoft Edge on the hardware GPU, at the Stage 01 hero frame and mid-street.
 *
 *   npm run build && npm start      (or npm run dev; dev numbers run a little lower)
 *   node scripts/measure-scene.mjs [baseUrl=http://localhost:3000] [width=1440] [height=900]
 *
 * Numbers depend on which GPU Windows hands the browser (see the renderer line); record them as measured.
 */
import { chromium } from 'playwright';

const [base = 'http://localhost:3000', width = '1440', height = '900'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: process.env.MEASURE_BROWSER ?? 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
const readout = (page) => page.evaluate(() => {
  const el = [...document.querySelectorAll('body *')].find((e) => e.children.length === 0 && /calls\s+\d+/.test(e.textContent ?? ''));
  return el?.textContent?.replace(/\s+/g, ' ').trim() ?? 'no debug readout';
});

try {
  for (const tier of ['high', 'medium', 'low']) {
    const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) }, deviceScaleFactor: 1 });
    await page.goto(`${base.replace(/\/$/, '')}/?debug&quality=${tier}`, { waitUntil: 'load', timeout: 120_000 });
    if (tier === 'high') {
      console.log('renderer:', await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
        const ext = gl?.getExtension('WEBGL_debug_renderer_info');
        return gl ? String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'no WebGL';
      }));
    }
    await page.waitForFunction(() => document.documentElement.dataset.world === 'ready', null, { timeout: 180_000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(8000);
    const hero = await readout(page);
    // Mid-street: half-way through the #dead-city scrub.
    await page.evaluate(() => {
      const el = document.querySelector('[data-scene="dead-city"]');
      if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight + el.getBoundingClientRect().height * 0.5);
    });
    await page.waitForTimeout(8000);
    const street = await readout(page);
    const finalTier = await page.evaluate(() => document.documentElement.dataset.tier);
    console.log(`${tier.padEnd(6)} hero:   ${hero}`);
    console.log(`${''.padEnd(6)} street: ${street}${finalTier !== tier ? `   (stepped down to ${finalTier})` : ''}`);
    await page.close();
  }
} finally {
  await browser.close();
}
