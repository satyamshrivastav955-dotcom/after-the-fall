import { INTRO } from '@/components/three/config';
import type { Tier } from '@/components/three/quality';
import { live, world } from '@/components/three/store';
import { freshBrush, washBrush } from './brush';
import { prologue, prologueSets } from './prologue';
import { Stage } from './stage';
import { resetWalk, walk, walkSets } from './walk';

/**
 * Runs the film on one canvas: the opening while it plays (its clock is the opening timeline, so the picture follows
 * the music), then the walk through the city, which follows the scroll. Draws nothing while it is covered or hidden,
 * and only on demand when motion is off.
 */
const BUDGET: Record<Tier, number> = { high: 2.1e6, medium: 1.5e6, low: 0.9e6 };
/**
 * One frame from every shot, drawn behind the entry gate so nothing is uploaded to the GPU mid-shot. The ones that need
 * the most new smoke and light come first: if the rehearsal is cut short, only cheap ones are left for the film itself.
 */
const REHEARSAL = [8.7, 11.7, 13.9, 21.5, 4.4, INTRO.hero + 0.1, 6.9, 26.2, 23.4, 17.7, 10.2, 14.9, 1.2, 3.2, 12.6, 16.4, 5.6, INTRO.hero + 1.1, 25, 27.8, 19.2];

export function runFilm(canvas: HTMLCanvasElement): () => void {
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return () => {};
  const stage = new Stage(canvas, context);
  let raf = 0; let last = 0; let clock = 0; let scale = 1; let slow = 0; let seen = 0; let dead = false; let dropAt = 0; let rolling = false; let every = 1; let beat = 0;

  const size = () => {
    const [w, h] = [window.innerWidth, window.innerHeight];
    const fit = Math.sqrt(BUDGET[world.get().tier] / Math.max(1, w * h));
    stage.size(w, h, Math.min(window.devicePixelRatio || 1, 2, fit) * scale);
  };
  const shoot = (dt: number, seconds?: number) => {
    const s = world.get();
    clock += dt;
    const f = stage.begin(clock, dt, live.pointerX, live.pointerY);
    const playing = seconds !== undefined || s.intro === 'playing';
    const T = seconds ?? live.introProgress * INTRO.seconds;
    if (!(playing && prologue(f, T))) walk(f, playing ? { street: 0, shaft: 0, reveal: T } : s.reducedMotion ? { street: 0, shaft: 0, reveal: 99 } : { street: live.street, shaft: live.shaft, reveal: 99 });
    stage.bloom(1);
    if (playing) stage.bars(Math.min(1, T / 0.8) * (1 - Math.min(1, Math.max(0, (T - INTRO.hero - 0.8) / 1.5))));
    stage.grain();
    if (s.signal === 'vhs') stage.vhs(clock);
    pin(s.intro === 'done' && live.street < 0.03);
  };
  // The marker on K-7 (components/opening/hotspot.tsx).
  const pin = (show: boolean) => {
    const el = document.getElementById('atf-hotspot');
    if (!el) return;
    if (el.dataset.visible !== String(show)) el.dataset.visible = String(show);
    if (show) el.style.transform = `translate(${Math.round(live.hotspotX)}px, ${Math.round(live.hotspotY - window.scrollY)}px)`;
  };
  const moving = () => { const s = world.get(); return !s.paused && !s.reducedMotion; };
  const covered = () => { const s = world.get(); return s.hidden || s.offscreen; };
  const tick = (now: number) => {
    raf = 0;
    if (dead || !rolling || covered()) return;
    // On a machine that cannot keep up at the lowest resolution, leave frames out so the page itself stays quick.
    beat += 1; if (every > 1 && beat % every && moving()) { raf = requestAnimationFrame(tick); return; }
    const real = last ? (now - last) / 1000 : 0;
    last = now;
    shoot(moving() ? Math.min(0.05, real) : 0);
    if (moving()) {
      // Give up pixels before giving up frames.
      if (real > 0 && real < 0.5) {
        seen += 1; if (real > 0.0215 * every) slow += 1;
        if (seen >= (every > 1 ? 15 : 50) || slow > 31) { if (slow > seen * 0.6) { if (scale > 0.5) { scale *= 0.84; size(); } else every = Math.min(4, every + 1); } seen = 0; slow = 0; }
      }
      raf = requestAnimationFrame(tick);
    }
    if (dropAt && now > dropAt) { dropAt = 0; if (world.get().intro === 'done') prologueSets.drop(); }
  };
  const wake = () => { if (rolling && !raf && !covered()) { if (moving()) last = 0; raf = requestAnimationFrame(tick); } };
  const onResize = () => { size(); wake(); };
  let intro = world.get().intro;
  const unsubscribe = world.subscribe(() => {
    const next = world.get().intro;
    if (next !== intro) { if (next === 'done') { dropAt = performance.now() + 4000; } else if (next === 'playing') { dropAt = 0; freshBrush(); resetWalk(); } intro = next; }
    wake();
  });
  window.addEventListener('resize', onResize);
  world.invalidate = wake;
  size();

  /**
   * Lets the page breathe until the graphics card has caught up. Without that the work piles up unseen, and the page
   * freezes for seconds at the end. A fence is asked now and then whether the card is there yet, so buttons, scrolling
   * and the clock keep running meanwhile. Without WebGL one pixel is read back, which waits as well but holds the page.
   */
  const flag = document.createElement('canvas'); flag.width = flag.height = 1;
  const gl = world.get().failed ? null : flag.getContext('webgl2', { antialias: false, depth: false });
  const sleep = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });
  const pause = async () => {
    const sync = gl && !gl.isContextLost() ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!gl || !sync) {
      const probe = document.createElement('canvas').getContext('2d'); if (probe) { probe.fillRect(0, 0, 1, 1); probe.getImageData(0, 0, 1, 1); probe.canvas.width = 0; }
      return sleep(0);
    }
    gl.flush();
    const since = performance.now();
    do await sleep(8); while (!dead && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - since < 3000);
    gl.deleteSync(sync);
  };
  const release = () => gl?.getExtension('WEBGL_lose_context')?.loseContext();
  const idle = () => new Promise<void>((done) => { if ('requestIdleCallback' in window) window.requestIdleCallback(() => done(), { timeout: 1500 }); else setTimeout(done, 200); });
  void (async () => {
    // Lettering is painted into the sets from the fourth one on. The skyline does not have to wait for it.
    const fonts = Promise.all(['700 40px Syne', '500 40px Manrope', '600 40px Manrope', '700 40px Manrope'].map((font) => document.fonts.load(font))).catch(() => {});
    freshBrush(); const began = performance.now(); const took = () => performance.now() - began;
    for (const [i, step] of walkSets.steps.entries()) { if (i === 3) await fonts; if (dead) return; step(); await pause(); }
    if (dead) return;
    shoot(0, world.get().intro === 'gate' || world.get().intro === 'pending' ? INTRO.hero + 0.2 : undefined);
    rolling = true;
    world.set({ ready: true });
    const premiere = () => { const i = world.get().intro; return i === 'gate' || i === 'pending'; };
    if (premiere()) {
      rolling = false;
      await pause();
      for (const step of prologueSets.steps) { if (dead) return; step(); await pause(); }
      washBrush();
      // A slow machine gets a shorter rehearsal, above all once somebody is waiting at the gate.
      const late = took() + 2500;
      for (const T of REHEARSAL) { if (dead || !premiere() || took() > (live.waiting ? Math.min(late, 4000) : late)) break; shoot(0, T); await pause(); }
      for (const step of walkSets.later) { if (dead || live.waiting || took() > 5000) break; step(); await pause(); }
      washBrush();
      rolling = true;
      resetWalk();
    }
    if (dead) return;
    world.set({ warm: true });
    release();
    wake();
    // The rest of the day is painted while the visitor is still reading the first screen.
    while (world.get().intro !== 'done') { await new Promise((done) => { setTimeout(done, 500); }); if (dead) return; }
    for (const step of walkSets.later) { await idle(); if (dead) return; step(); }
    washBrush();
  })();

  return () => {
    dead = true;
    release();
    cancelAnimationFrame(raf);
    unsubscribe();
    window.removeEventListener('resize', onResize);
    world.invalidate = () => {};
    prologueSets.drop(); walkSets.drop(); washBrush();
  };
}
