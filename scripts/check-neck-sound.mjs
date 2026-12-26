/**
 * QA for the music under the scroll: on the guitar neck the track must play while the page scrolls and stop at rest,
 * and the projects must bring in the next track. Needs `npm run dev` (temp tracks are dev-only).
 *   node scripts/check-neck-sound.mjs [baseUrl]
 */
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:3000';
const browser = await chromium.launch({ channel: process.env.MEASURE_BROWSER ?? 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { sessionStorage.setItem('atf-intro-seen', '1'); });
  await page.goto(`${base}/?debug`, { waitUntil: 'load', timeout: 60_000 });
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /sound/i }).first().click();
  const decks = () => page.evaluate(() => [...window.__atfSound.decks.values()].map((d) => ({ role: d.track.role, playing: !d.el.paused, rate: +d.el.playbackRate.toFixed(2), at: +d.el.currentTime.toFixed(2) })));
  const to = (sel, vh) => page.evaluate(([s, k]) => window.scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY + k * innerHeight, behavior: 'instant' }), [sel, vh]);
  await to('[data-neck]', 0.3);
  await page.waitForTimeout(3000);
  console.log('neck, at rest   ', JSON.stringify(await decks()));
  await page.evaluate(async () => { const s = performance.now(); let y = scrollY; while (performance.now() - s < 2500) { y += 9; window.scrollTo({ top: y, behavior: 'instant' }); await new Promise(requestAnimationFrame); } });
  console.log('neck, scrolling ', JSON.stringify(await decks()));
  await page.waitForTimeout(2500);
  console.log('neck, let go    ', JSON.stringify(await decks()));
  await to('#system-oculyx', 0.2);
  await page.waitForTimeout(3000);
  console.log('projects        ', JSON.stringify(await decks()));
  await to('#horizon', 0);
  await page.mouse.move(400, 300); await page.mouse.move(420, 640, { steps: 12 });
  await page.waitForTimeout(800);
  console.log('contact strings ', JSON.stringify(await decks()));
  console.log(errors.length ? errors.join('\n') : 'no page errors');
} finally {
  await browser.close();
}
