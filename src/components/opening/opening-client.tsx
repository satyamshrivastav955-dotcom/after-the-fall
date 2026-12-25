'use client';

import { SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { readSoundPreference, sound, writeSoundPreference } from '@/components/audio/engine';
import { INTRO } from '@/components/three/config';
import { live, useWorld, world, type IntroState } from '@/components/three/store';
import { gate, subtitles } from '@/content/world';
import { RobotCheck } from './robot-check';
import styles from './opening.module.css';

type Win = Window & { __atfIntro?: 'pending' | 'skip' | 'timeout' | 'gate' | 'running' };

function setIntro(state: Exclude<IntroState, 'pending'>) {
  const win = window as Win;
  win.__atfIntro = state === 'gate' ? 'gate' : state === 'playing' ? 'running' : 'skip';
  world.set({ intro: state });
  document.documentElement.dataset.intro = state;
  if (state === 'done') {
    live.introProgress = 1;
    try { sessionStorage.setItem('atf-intro-seen', '1'); } catch { /* storage may be blocked */ }
  }
  world.invalidate();
}

/** Neutral reveal values: what the scene shows whenever the opening is not mid-sequence. */
function resetReveal() {
  live.blackout = 0;
  live.pulse = 0;
  live.aura = 0;
  live.scanBeam = -1;
}

/**
 * Owns the opening timeline (GSAP). The DOM sequence is the single source of truth: it publishes
 * live.introProgress (the camera rig follows it) and the reveal values (blackout, pulse, aura, scanner),
 * and fires the sound cues, so copy, camera and sound stay in sync and the opening still works without
 * audio. While a music track the opening started is playing, the timeline follows the music instead of
 * its own clock (sound.introClock), so a late start or a dropped frame never moves a cut off its beat. On a first visit it waits at the entry gate. Renders the SKIP / PLAY / REPLAY INTRO button.
 */
export function IntroDirector() {
  const intro = useWorld((s) => s.intro);
  const reduced = useWorld((s) => s.reducedMotion);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const win = window as Win;
    const section = button.current?.closest('[data-scene="opening"]') as HTMLElement | null;
    const pendingStyle = () => document.getElementById('atf-intro-pending');
    // 'gate' too: React's dev-mode effect replay runs this twice, and the first run already moved to the gate.
    const shouldPlay = win.__atfIntro === 'pending' || win.__atfIntro === 'gate';

    const soundOn = readSoundPreference();
    world.set({ sound: soundOn });
    if (soundOn) sound.armOnGesture();
    // Start buffering the music while the gate is up (or for a returning visitor who chose sound).
    if (shouldPlay || soundOn) sound.prepare();
    if (!section) return;

    let cancelled = false;
    let held = false; // the picture is waiting for the music to catch up
    let manual = false; // __atfSeek is holding a frame: don't follow the music
    let unfollow = () => {};
    let timeline: { restart(): void; progress(): number; progress(value: number, suppressEvents?: boolean): unknown; play(from?: number): unknown; pause(): unknown; kill(): void } | null = null;

    // Skip / play work from the first moment the gate is up; GSAP loads after hydration. An early "play" starts
    // the timeline as soon as it exists; an early skip just lands on the end state.
    const skip = () => {
      if (world.get().intro === 'done' && (!timeline || timeline.progress() >= 1)) return;
      // Jump to the end without firing every sound cue on the way.
      timeline?.progress(1, true);
      pendingStyle()?.remove();
      held = false;
      resetReveal();
      setIntro('done');
      sound.skipIntro();
    };
    const play = () => {
      window.scrollTo({ top: 0, behavior: 'auto' });
      resetReveal();
      held = false;
      manual = false;
      setIntro('playing');
      sound.music(); // inside the click, so the browser lets it start; a no-op if the gate already started it
      if (timeline) {
        pendingStyle()?.remove();
        timeline.restart();
      }
    };
    world.skipIntro = skip;
    world.playIntro = play;
    const onKey = (event: KeyboardEvent) => {
      const state = world.get().intro;
      if (event.key === 'Escape' && (state === 'playing' || state === 'gate')) skip();
    };
    const onScroll = () => {
      const state = world.get().intro;
      if (window.scrollY > 40 && (state === 'playing' || state === 'gate')) skip();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });

    if (shouldPlay) {
      // Hold at the gate; GSAP takes over the hidden states below, then the pre-paint style can go.
      setIntro('gate');
    } else {
      pendingStyle()?.remove();
      setIntro('done');
    }

    import('gsap').then(({ gsap }) => {
      if (cancelled) return;
      const q = (selector: string) => Array.from(section.querySelectorAll<HTMLElement>(selector));
      const curtain = section.querySelector<HTMLElement>('#atf-curtain');
      const stages = q('[data-stage]');
      const types = q('[data-anim="type"]');
      const lines = q('[data-anim="line"]');
      const blocks = q('[data-anim="block"]');
      const erasEls = q('[data-anim="era"]');
      const names = q('[data-anim="name"]');
      const fades = q('[data-anim="fade"]');
      const term = q('[data-anim="term"]');
      const spoken = q('[data-subtitle]');
      const I = INTRO;
      const cue = (name: Parameters<typeof sound.cue>[0]) => () => sound.cue(name);

      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: 'power3.out' },
        onUpdate: () => { live.introProgress = tl.progress(); world.invalidate(); },
        onComplete: () => { setIntro('done'); sound.endIntro(); },
      });
      tl.set(live, { blackout: 0, pulse: 0, aura: 0, scanBeam: -1 }, 0)
        .set(stages, { opacity: 1 }, 0)
        // The film has the screen to itself; its shots are cut to the same times (film/prologue.ts).
        .call(() => sound.music(), [], I.music)
        .fromTo(curtain ?? [], { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.3, ease: 'none' }, 0)
        .call(cue('clank'), [], I.clank)
        .call(cue('whoosh'), [], I.whoosh)
        .call(cue('reveal'), [], I.machineReveal)
        // On the roofs: a hand comes down, a long jump, and the landing.
        .call(cue('clank'), [], I.chase + 1.45)
        .call(cue('whoosh'), [], I.leap)
        .call(cue('clank'), [], I.leap + 1.08)
        .call(cue('scan'), [], I.scan[0])
        // Lights out, and the tape with them. Then one lamp.
        .call(cue('powerDown'), [], I.blackout[0])
        .call(() => sound.tapeStop(), [], I.blackout[0])
        .to(live, { blackout: 1, duration: I.blackout[1] - I.blackout[0], ease: 'power2.in' }, I.blackout[0])
        .call(cue('pulse'), [], I.pulse)
        .call(() => sound.reveal(), [], I.pulse)
        .to(live, { pulse: 1, duration: 0.1, ease: 'power2.out' }, I.pulse)
        .to(live, { pulse: 0, duration: 1.2, ease: 'power2.out' }, I.pulse + 0.1)
        .to(live, { aura: 1, duration: I.aura[1] - I.aura[0], ease: 'power2.out' }, I.aura[0])
        // The next bar: morning, and the name.
        .fromTo(names, { yPercent: 105 }, { yPercent: 0, duration: 1.0, stagger: 0.16, ease: 'power4.out' }, I.card)
        .fromTo(types[1] ?? [], { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.6, ease: 'steps(20)' }, I.card + 0.35)
        .fromTo(fades, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.2 }, I.card + 0.7)
        .fromTo(blocks, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.5 }, I.hero + 0.6)
        .fromTo(term, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05, stagger: 0.2 }, I.hero + 0.8)
        .fromTo(types[0], { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.6, ease: 'steps(24)' }, I.restore[0])
        .fromTo(lines, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, stagger: 0.12 }, I.restore[0] + 0.2)
        .fromTo(erasEls, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.14 }, I.restore[0] + 0.3)
        .call(cue('restore'), [], I.restore[0])
        .to(live, { blackout: 0, aura: 0, duration: I.restore[1] - I.restore[0], ease: 'power1.inOut' }, I.restore[0])
        .to({}, { duration: 0.001 }, I.seconds - 0.001);
      subtitles.forEach((line, i) => {
        if (!spoken[i]) return;
        tl.fromTo(spoken[i], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.22, ease: 'none' }, line.from).to(spoken[i], { autoAlpha: 0, duration: 0.22, ease: 'none' }, line.to);
      });
      timeline = tl;

      // Follow the music: jump ahead if the picture fell behind it, wait if it ran ahead (the track buffering).
      const follow = () => {
        if (manual || world.get().intro !== 'playing') return;
        const heard = sound.introClock();
        if (heard === null) {
          if (held) { held = false; tl.play(); }
          return;
        }
        const drift = heard - tl.time();
        if (drift > 0.08) tl.time(Math.min(heard, I.seconds - 0.002));
        else if (drift < -0.08) { if (!held) { held = true; tl.pause(); } }
        else if (held) { held = false; tl.play(); }
      };
      gsap.ticker.add(follow);
      unfollow = () => gsap.ticker.remove(follow);
      // QA only (?debug): hold the opening at an exact second, e.g. __atfSeek(15.2), to inspect a beat.
      if (world.get().debug || new URLSearchParams(window.location.search).has('debug')) {
        (window as Win & { __atfSound?: typeof sound }).__atfSound = sound;
        (window as Win & { __atfSeek?: (seconds: number) => void }).__atfSeek = (seconds) => {
          manual = true;
          setIntro('playing');
          tl.pause();
          tl.seek(seconds, true);
          live.introProgress = tl.progress();
          world.invalidate();
        };
      }

      const state = world.get().intro;
      pendingStyle()?.remove();
      if (shouldPlay && state === 'gate') {
        tl.progress(0).pause();
      } else if (shouldPlay && state === 'playing') {
        tl.restart(); // "Enter" was pressed before GSAP had loaded
      } else {
        tl.progress(1, true);
        resetReveal();
        tl.pause();
      }
    });

    return () => {
      cancelled = true;
      unfollow();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
      timeline?.kill();
      world.skipIntro = () => {};
      world.playIntro = () => {};
    };
  }, []);

  const playing = intro === 'playing' || intro === 'gate';
  const label = playing ? 'Skip intro' : reduced ? 'Play intro' : 'Replay intro';
  return (
    <button
      ref={button}
      type="button"
      className={styles.skip}
      data-state={intro}
      onClick={() => (playing ? world.skipIntro() : world.playIntro())}
    >
      {label}{playing && <span className={styles.skipKey} aria-hidden="true">ESC</span>}
    </button>
  );
}

/**
 * Resolves once the film's sets are painted and every shot has been drawn once, or after `timeout`.
 * The opening waits on it so no shot ever stutters in.
 */
function worldSettled(timeout: number): Promise<void> {
  return new Promise((resolve) => {
    let finished = false;
    let timer = 0;
    let unsubscribe = () => {};
    const done = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      unsubscribe();
      resolve();
    };
    const check = () => { if (world.get().warm) done(); };
    timer = window.setTimeout(done, timeout);
    unsubscribe = world.subscribe(check);
    check();
  });
}

/**
 * Chapter 0: ENTER WITH SOUND / ENTER SILENTLY on a first visit (the click is also what browsers require
 * before audio can play). The nav, SKIP INTRO and the Résumé stay reachable. Shown by the pre-paint style
 * until hydration, then by html[data-intro="gate"]; never shown without JavaScript or under reduced motion.
 */
export function EntryGate() {
  const [waiting, setWaiting] = useState(false);
  const enter = (withSound: boolean) => {
    if (waiting) return;
    // Audio has to be switched on inside the click; the track itself may start a moment later.
    const on = withSound && sound.start();
    if (!on) sound.stop();
    writeSoundPreference(on);
    world.set({ sound: on });
    setWaiting(true);
    live.waiting = true;
    // Let the film finish its sets (≤ 5 s), then start the music and roll the picture once it is audible (≤ 1.2 s),
    // so the first cut lands on the beat. A skip in the meantime (Escape, scroll, the skip link) wins.
    void worldSettled(5000)
      .then(() => (on && world.get().intro === 'gate' ? sound.startOpening() : undefined))
      .then(() => {
        setWaiting(false);
        live.waiting = false;
        if (world.get().intro === 'gate') world.playIntro();
      });
  };
  return (
    <div id="atf-gate" className={styles.gate} role="region" aria-labelledby="atf-gate-title">
      <div className={styles.gateInner}>
        <p className={styles.gateKicker}>{gate.kicker}</p>
        <p id="atf-gate-title" className={styles.gateTitle}>{gate.title}</p>
        <p className={styles.gateSubtitle}>{gate.subtitle}</p>
        <div className={styles.gateActions}>
          <button type="button" className={styles.gatePrimary} onClick={() => enter(true)} aria-disabled={waiting || undefined}>
            <span className={styles.gateIcon} aria-hidden="true" /> {gate.withSound}
          </button>
          <button type="button" className={styles.gateSecondary} onClick={() => enter(false)} aria-disabled={waiting || undefined}>{gate.silent}</button>
        </div>
        <p className={styles.gateWaiting} role="status" aria-live="polite">{waiting ? gate.waiting : ''}</p>
        <p className={styles.gateNote}>{gate.note}</p>
        <p className={styles.gateLinks}>
          <button type="button" onClick={() => world.skipIntro()}>{gate.skip}</button>
          <Link href="/resume/">{gate.resume} <span aria-hidden="true">→</span></Link>
        </p>
        <RobotCheck />
      </div>
    </div>
  );
}

/**
 * Bottom-right cluster: SOUND, plus SIGNAL CLEAN / VHS and PAUSE MOTION once the film is running. On a phone it is one
 * small round button that opens the three, so nothing lies on top of the text.
 */
export function SignalControls() {
  const signal = useWorld((s) => s.signal);
  const paused = useWorld((s) => s.paused);
  const soundOn = useWorld((s) => s.sound);
  const [open, setOpen] = useState(false);
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (event: PointerEvent) => { if (!group.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); group.current?.querySelector('button')?.focus(); } };
    window.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape);
    return () => { window.removeEventListener('pointerdown', outside); window.removeEventListener('keydown', escape); };
  }, [open]);
  const toggleSound = () => {
    const next = !soundOn;
    if (next && !sound.start()) return;
    if (!next) sound.stop();
    writeSoundPreference(next);
    world.set({ sound: next });
  };
  return (
    <div ref={group} className={styles.controls} role="group" aria-label="Sound and visual effects" data-open={open ? 'true' : 'false'}>
      <button type="button" className={styles.controlsToggle} aria-expanded={open} aria-label="Sound and effects" onClick={() => setOpen(!open)}>
        <SlidersHorizontal aria-hidden="true" size={18} strokeWidth={2.2} />
      </button>
      <button type="button" aria-pressed={soundOn} onClick={toggleSound}>
        <span className={styles.controlLabel}>Sound</span> {soundOn ? 'On' : 'Off'}
      </button>
      <button
        type="button"
        data-needs-3d=""
        aria-pressed={signal === 'vhs'}
        onClick={() => world.set({ signal: signal === 'vhs' ? 'clean' : 'vhs' })}
      >
        <span className={styles.controlLabel}>Signal</span> {signal === 'vhs' ? 'VHS' : 'Clean'}
      </button>
      <button type="button" data-needs-3d="" aria-pressed={paused} onClick={() => { world.set({ paused: !paused }); world.invalidate(); }}>
        {paused ? 'Resume motion' : 'Pause motion'}
      </button>
    </div>
  );
}
