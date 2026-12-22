/**
 * QA for the music-led opening (src/components/audio/engine.ts › introClock, opening-client.tsx › follow).
 * Plays the opening with sound in headless Microsoft Edge on the hardware GPU and logs, every frame, where the
 * picture is (INTRO seconds) against where the music says it should be, plus the moment each music call fires.
 *
 *   npm run dev                       (temp tracks are dev-only: src/content/audio.ts)
 *   node scripts/check-music-sync.mjs [baseUrl=http://localhost:3000] [introSeconds=31.4]
 */
import { chromium } from 'playwright';

const [base = 'http://localhost:3000', seconds = '31.4'] = process.argv.slice(2);
const INTRO_SECONDS = Number(seconds);
const browser = await chromium.launch({
  channel: process.env.MEASURE_BROWSER ?? 'msedge',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  // The page skips the opening when it needs over 4 s to start. The dev server on battery does, so wait longer here.
  await page.addInitScript(() => { const later = window.setTimeout.bind(window); window.setTimeout = (fn, ms, ...rest) => later(fn, ms === 4000 ? 60_000 : ms, ...rest); });
  await page.goto(`${base.replace(/\/$/, '')}/?debug`, { waitUntil: 'load', timeout: 120_000 });
  await page.evaluate(() => { sessionStorage.removeItem('atf-intro-seen'); localStorage.removeItem('atf-sound'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.intro === 'gate' && document.documentElement.dataset.world === 'ready', null, { timeout: 45_000 }).catch(() => { throw new Error('The entry gate never came up. On a slow or throttled machine the page needs over 4 s to start and then skips the opening; try again on mains power.'); });
  await page.waitForFunction(() => {
    const s = window.__atfSound;
    return s && [...s.decks.values()].every((d) => d.el.readyState >= 3 || d.track.role === 'underground');
  }, null, { timeout: 60_000 });

  await page.evaluate((introSeconds) => {
    const s = window.__atfSound;
    const L = window.__atfLive;
    const log = (window.__sync = { frames: [], calls: [], long: [] });
    // Long main-thread tasks (> 50 ms): with the music as the clock, each one shows as a skip in the picture.
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) log.long.push({ start: e.startTime, ms: e.duration, pic: L.introProgress * introSeconds });
    }).observe({ type: 'longtask', buffered: false });
    const pic = () => L.introProgress * introSeconds;
    for (const name of ['music', 'tapeStop', 'reveal', 'endIntro']) {
      const fn = s[name].bind(s);
      s[name] = (...args) => { log.calls.push({ name, pic: pic(), clock: s.introClock(), at: performance.now() }); return fn(...args); };
    }
    const frame = () => {
      const a = s.active;
      log.frames.push({ at: performance.now(), intro: document.documentElement.dataset.intro, pic: pic(), clock: s.introClock(), role: a?.track.role ?? null, rate: s.decks.get('opening')?.el.playbackRate ?? null });
      if (document.documentElement.dataset.intro !== 'done' || log.frames.length < 30) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, INTRO_SECONDS);

  const clicked = await page.evaluate(() => performance.now());
  await page.getByRole('button', { name: 'Enter with sound' }).click();
  await page.waitForFunction(() => document.documentElement.dataset.intro === 'done', null, { timeout: 60_000 });
  const marks = await page.evaluate(() => performance.getEntriesByType('mark').filter((m) => m.name.startsWith('atf-')).map((m) => [m.name, m.startTime]));
  console.log(`marks (s from the Enter click): ${marks.map(([n, t]) => `${n.replace('atf-', '')} ${((t - clicked) / 1000).toFixed(2)}`).join(' · ') || 'none'}`);
  await page.waitForTimeout(1500);

  const { frames, calls, after } = await page.evaluate(() => {
    const s = window.__atfSound;
    const reveal = s.decks.get('reveal');
    return { ...window.__sync, after: { active: s.active?.track.role ?? null, revealAt: reveal?.el.currentTime ?? null, revealPaused: reveal?.el.paused ?? null } };
  });
  const playing = frames.filter((f) => f.intro === 'playing');
  const span = (playing.at(-1)?.at ?? 0) - (playing[0]?.at ?? 0);
  const led = playing.filter((f) => f.clock !== null);
  const drift = led.map((f) => f.pic - f.clock);
  const worst = drift.reduce((m, d) => Math.max(m, Math.abs(d)), 0);
  const mean = drift.reduce((a, d) => a + Math.abs(d), 0) / Math.max(1, drift.length);
  console.log(`frames ${playing.length} over ${(span / 1000).toFixed(2)} s → ${(playing.length / (span / 1000)).toFixed(1)} fps`);
  const sorted = drift.map(Math.abs).sort((a, b) => a - b);
  const pct = (q) => ((sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0) * 1000).toFixed(0);
  console.log(`music-led frames ${led.length}/${playing.length}; |picture − music| median ${pct(0.5)} ms, p95 ${pct(0.95)} ms, mean ${(mean * 1000).toFixed(0)} ms, worst ${(worst * 1000).toFixed(0)} ms`);
  const bad = led.filter((f) => Math.abs(f.pic - f.clock) > 0.1);
  if (bad.length) console.log(`frames off by > 100 ms: ${bad.length}, at music ${bad.slice(0, 6).map((f) => `${f.clock.toFixed(2)} (picture ${f.pic.toFixed(2)})`).join(', ')}`);
  const long = (await page.evaluate(() => window.__sync.long)).filter((t) => t.ms > 120);
  console.log(`long tasks > 120 ms during the opening: ${long.length ? long.map((t) => `${t.ms.toFixed(0)} ms at ${t.pic.toFixed(2)} s`).join(', ') : 'none'}`);
  if (calls[0]) console.log(`opening rolled ${((calls[0].at - clicked) / 1000).toFixed(2)} s after the click (the gate waits for the world to be warm)`);
  for (const c of calls) console.log(`call ${c.name.padEnd(8)} at picture ${c.pic.toFixed(3)} s, music ${c.clock === null ? '—' : c.clock.toFixed(3) + ' s'}`);
  const tape = playing.filter((f) => f.rate !== null && f.rate < 0.999);
  if (tape.length) console.log(`tape stop: rate ${tape[0].rate.toFixed(2)} → ${tape.at(-1).rate.toFixed(2)} over ${((tape.at(-1).at - tape[0].at) / 1000).toFixed(2)} s`);
  console.log('after the opening:', after);

  // The director: zone changes by scroll, the sound toggle, a skipped intro, a returning visitor.
  const state = () => page.evaluate(() => {
    const s = window.__atfSound;
    const deck = (role) => { const d = s.decks.get(role); return d ? `${d.el.paused ? 'paused' : 'playing'} @${d.el.currentTime.toFixed(1)}` : 'none'; };
    return `active ${s.active?.track.role ?? '—'} · shaft ${window.__atfLive.shaft.toFixed(2)} · opening ${deck('opening')} · reveal ${deck('reveal')} · underground ${deck('underground')}`;
  });
  const scrollTo = (selector, edge) => page.evaluate(([sel, at]) => {
    const el = document.querySelector(sel);
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, at === 'top' ? top : top - window.innerHeight * 0.5);
  }, [selector, edge]);
  await scrollTo('[data-scene="underground"]', 'top');
  await page.waitForTimeout(3000);
  console.log('down the shaft  :', await state());
  await scrollTo('[data-scene="dead-city"]', 'mid');
  await page.waitForTimeout(3000);
  console.log('back up         :', await state());
  await page.getByRole('button', { name: /^Sound/ }).click();
  await page.waitForTimeout(1200);
  console.log('sound off       :', await state());
  await page.getByRole('button', { name: /^Sound/ }).click();
  await page.waitForTimeout(1500);
  console.log('sound on        :', await state());

  // Returning visitor (intro seen this session, sound on): music starts on the first key press.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.intro === 'done' && window.__atfSound, null, { timeout: 60_000 });
  await page.keyboard.press('Shift');
  await page.waitForTimeout(2500);
  console.log('return visit    :', await state());

  // Skipped mid-opening: the opening track goes, the reveal track comes in at its riff.
  await page.evaluate(() => sessionStorage.removeItem('atf-intro-seen'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.intro === 'gate', null, { timeout: 60_000 });
  await page.getByRole('button', { name: 'Enter with sound' }).click();
  await page.waitForTimeout(5000);
  console.log('5 s into opening:', await state());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(2500);
  console.log('after skip      :', await state());
} finally {
  await browser.close();
}
