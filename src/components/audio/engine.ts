'use client';

import { INTRO } from '@/components/three/config';
import { smooth } from '@/components/three/scene/math';
import { live, world, type WorldState } from '@/components/three/store';
import { wakeAt, wakePhase } from '@/components/three/story';
import { music as tracks, type MusicRole, type Track } from '@/content/audio';

/**
 * AFTER THE FALL sound (docs/cinematic-expansion.md › Sound). A small Web Audio mixer:
 * - ambience (rain, electrical hum, machine rumble) synthesized from noise and oscillators, so no
 *   downloads and nothing to licence; it follows the scroll (muffled in the shaft, rumble as the machine wakes);
 * - one-shot cues for the opening and the machine's awakening, also synthesized;
 * - music: the tracks content/audio.ts lists, one per moment of the story (opening → reveal → underground),
 *   streamed through <audio> elements into the mixer; with no opening track, a synthesized pad.
 * Off until the visitor chooses sound. The choice is remembered, but audio only ever starts inside a click
 * or key press (browser autoplay rules).
 *
 * The music director (loop → direct) decides which track should be playing from the story state alone: the opening
 * track until the blackout, the reveal track from the pulse, then by scroll (Dead City, or the Underground once the
 * visitor is far enough down the shaft). The opening timeline's calls (music, tapeStop, reveal) only make those
 * changes land on the exact frame; the director catches everything else (sound turned on mid-way, a skipped intro,
 * a return visit, scrolling back up). While a track the opening started is playing, introClock() reports where the
 * music is, and the timeline follows it.
 */

export type Cue =
  | 'clank' | 'whoosh' | 'reveal' | 'scan' | 'powerDown' | 'pulse' | 'restore'
  | 'servo' | 'sweep' | 'alert' | 'vision' | 'lost';

const STORAGE_KEY = 'atf-sound';

export function readSoundPreference(): boolean {
  try { return localStorage.getItem(STORAGE_KEY) === 'on'; } catch { return false; }
}

export function writeSoundPreference(on: boolean) {
  try { localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off'); } catch { /* storage may be blocked */ }
}

type Ctor = typeof AudioContext;

/** One music track: its element and its strip in the mixer (tone → level, plus a send to the reverb). */
interface Deck {
  track: Track;
  el: HTMLAudioElement;
  tone: BiquadFilterNode | null;
  level: GainNode | null;
  wet: GainNode | null;
  failed: boolean;
  /** Has played at least once: a zone track resumes where it stopped. */
  played: boolean;
  /** Started by the opening timeline at an exact beat: its playhead is the opening's clock. */
  anchored: boolean;
  /** Fading or tape-stopping out; parked (paused) when that finishes unless it is wanted again first. */
  leaving: boolean;
  /** Bumped by every play / leave so a stale fade never parks a track that was started again. */
  token: number;
  /** Paused because the tab is hidden. */
  hidden: boolean;
}

type Want = { role: MusicRole; at: (deck: Deck) => number } | 'hold' | null;

/** Releases one step of an AudioParam automation without a click. */
function hold(param: AudioParam, at: number) {
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(at);
  else { const v = param.value; param.cancelScheduledValues(at); param.setValueAtTime(v, at); }
}

/** Low-pass cutoff on an exponential scale: k 0 → open, k 1 → `closed` Hz. */
function cutoff(k: number, closed: number) {
  return 20000 * Math.pow(closed / 20000, Math.min(1, Math.max(0, k)));
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private ambience!: GainNode;
  private sfx!: GainNode;
  private musicBus!: GainNode;
  private send!: GainNode;
  private noise!: AudioBuffer;
  private rainGain!: GainNode;
  private rainLowpass!: BiquadFilterNode;
  private humGain!: GainNode;
  private rumbleGain!: GainNode;
  private on = false;
  private raf = 0;
  private lastTick = 0;
  private lastSpin = 0;
  private prev = { wake: 0, vision: 0, lost: 0 };
  private pad: { gain: GainNode; stop: (at: number) => void } | null = null;
  private decks = new Map<MusicRole, Deck>();
  private active: Deck | null = null;
  private zone: MusicRole = 'reveal';
  /** Between the tape stop and the pulse no track is playing: the audio clock keeps the opening's time. */
  private gap: { ctxAt: number; introT: number } | null = null;
  /** On the guitar neck the scroll drives the tape: motor speed 0..1, and whether it has run down to a stop. */
  private motor = 1;
  private stalled = false;
  private analyser: AnalyserNode | null = null;
  private spectrum = new Uint8Array(0);
  private guitar: { input: AudioNode; cache: Map<number, AudioBuffer> } | null = null;
  private armed = false;

  get running() { return this.on; }

  /** Starts (or resumes) audio. Call only from a click / key handler. Returns false if Web Audio is missing. */
  start(): boolean {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AC: Ctor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.build(this.ctx);
      document.addEventListener('visibilitychange', this.onVisibility);
    }
    const ctx = this.ctx;
    this.prepare();
    for (const deck of this.decks.values()) { this.attach(deck); if (deck.track.role === 'reveal') deck.el.preload = 'auto'; }
    this.unlock();
    void ctx.resume();
    this.on = true;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0.9, now, 0.35);
    this.prev = this.snapshot();
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
    return true;
  }

  stop() {
    this.on = false;
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0, now, 0.12);
    for (const deck of this.decks.values()) if (!deck.el.paused) this.leave(deck, 0.3);
    this.stopPad();
    window.setTimeout(() => { if (!this.on && this.ctx?.state === 'running') void this.ctx.suspend(); }, 700);
  }

  /** Returning visitor who chose sound last time: start on their first click or key press. */
  armOnGesture() {
    if (this.armed || this.on) return;
    this.armed = true;
    const go = () => {
      window.removeEventListener('pointerdown', go, true);
      window.removeEventListener('keydown', go, true);
      this.armed = false;
      if (world.get().sound && !this.on) this.start();
    };
    window.addEventListener('pointerdown', go, true);
    window.addEventListener('keydown', go, true);
  }

  private onVisibility = () => {
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    const deck = this.active;
    if (document.hidden) {
      void ctx.suspend();
      if (deck && !deck.el.paused) { deck.hidden = true; deck.el.pause(); }
    } else {
      void ctx.resume();
      if (deck?.hidden) { deck.hidden = false; void deck.el.play().catch(() => {}); }
    }
  };

  // ---------------------------------------------------------------- graph

  private build(ctx: AudioContext) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(comp);

    this.ambience = this.gain(0.0, this.master);
    this.sfx = this.gain(0.9, this.master);
    this.musicBus = this.gain(0.8, this.master);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.72;
    this.spectrum = new Uint8Array(this.analyser.frequencyBinCount);
    this.musicBus.connect(this.analyser);

    const verb = ctx.createConvolver();
    verb.buffer = this.impulse(ctx, 3.2, 2.4);
    verb.connect(this.master);
    this.send = this.gain(0.9, verb);

    this.noise = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = this.noise.getChannelData(ch);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }

    // Rain: broadband hiss plus a band of heavier drops, both from looping stereo noise.
    this.rainGain = this.gain(0, this.ambience);
    this.rainLowpass = this.filter('lowpass', 6500, 0.5, this.rainGain);
    const hiss = this.filter('highpass', 900, 0.5, this.rainLowpass);
    this.loopNoise(1).connect(hiss);
    const drops = this.gain(0.55, this.rainLowpass);
    const dropsBand = this.filter('bandpass', 2300, 0.9, drops);
    this.loopNoise(0.63).connect(dropsBand);
    const flutter = ctx.createOscillator();
    flutter.frequency.value = 0.11;
    const flutterDepth = this.gain(0.18, drops.gain);
    flutter.connect(flutterDepth);
    flutter.start();

    // Electrical hum: 50 Hz mains with harmonics and a faint fluorescent buzz.
    this.humGain = this.gain(0, this.ambience);
    const humTone = this.filter('lowpass', 420, 0.7, this.humGain);
    for (const [freq, level, type] of [[50, 0.5, 'sine'], [100, 0.3, 'sine'], [150, 0.07, 'sawtooth']] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.connect(this.gain(level, humTone));
      osc.start();
    }
    const buzz = ctx.createOscillator();
    buzz.type = 'sawtooth';
    buzz.frequency.value = 100;
    buzz.connect(this.filter('bandpass', 1900, 7, this.gain(0.05, this.humGain)));
    buzz.start();

    // Machine: sub rumble that swells as it wakes.
    this.rumbleGain = this.gain(0, this.ambience);
    this.loopNoise(0.5).connect(this.filter('lowpass', 110, 0.9, this.rumbleGain));
    const sub = ctx.createOscillator();
    sub.frequency.value = 37;
    sub.connect(this.gain(0.35, this.rumbleGain));
    sub.start();
  }

  private gain(value: number, to: AudioNode | AudioParam) {
    const g = this.ctx!.createGain();
    g.gain.value = value;
    if (to instanceof AudioParam) g.connect(to); else g.connect(to);
    return g;
  }

  private filter(type: BiquadFilterType, freq: number, q: number, to: AudioNode) {
    const f = this.ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(to);
    return f;
  }

  private loopNoise(rate: number) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = rate;
    src.start(0, Math.random() * 2.5);
    return src;
  }

  private impulse(ctx: AudioContext, seconds: number, decay: number) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
    return buffer;
  }

  // ---------------------------------------------------------------- ambience follows the story

  private snapshot() {
    const s = world.get();
    const story = s.intro === 'done' && !s.reducedMotion;
    return {
      wake: story ? wakeAt(live.street) : 0,
      // The machine's-eye view went with the 3D street; its muffling is kept for the shaft only.
      vision: 0,
      lost: 0,
    };
  }

  private loop = (time: number) => {
    this.raf = 0;
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    this.raf = requestAnimationFrame(this.loop);
    this.spin(Math.min(0.1, (time - this.lastSpin) / 1000));
    this.lastSpin = time;
    if (time - this.lastTick < 90) return;
    this.lastTick = time;

    const s = world.get();
    const now = ctx.currentTime;
    const introT = live.introProgress * INTRO.seconds;
    // Opening: hum alone on black, then the street fades in with the picture.
    const street = s.intro === 'gate' ? 0 : s.intro === 'playing' ? smooth(INTRO.fadeIn[0], INTRO.fadeIn[1], introT) : 1;
    const shaft = live.shaft;
    const dark = 1 - 0.85 * live.blackout;
    const snap = this.snapshot();
    const power = wakePhase.power(snap.wake);

    this.ambience.gain.setTargetAtTime(1, now, 0.4);
    this.rainGain.gain.setTargetAtTime(0.2 * street * (1 - 0.6 * smooth(0, 0.7, shaft)) * (1 - 0.9 * live.neck) * dark, now, 0.25);
    this.rainLowpass.frequency.setTargetAtTime(6500 - 5700 * smooth(0, 0.6, shaft), now, 0.3);
    this.humGain.gain.setTargetAtTime((0.028 + 0.06 * smooth(0.2, 1, shaft)) * (0.4 + 0.6 * dark), now, 0.3);
    this.rumbleGain.gain.setTargetAtTime((0.04 * street + 0.4 * power) * dark, now, 0.2);

    // Machine awakening and machine view: one-shot cues when scrolling forward through a beat.
    const p = this.prev;
    if (p.wake < 0.1 && snap.wake >= 0.1) this.cue('servo');
    if (p.wake < 0.42 && snap.wake >= 0.42) this.cue('sweep');
    if (p.wake < 0.55 && snap.wake >= 0.55) this.cue('alert');
    if (p.wake < 0.8 && snap.wake >= 0.8) this.cue('servo');
    if (p.vision < 0.5 && snap.vision >= 0.5) this.cue('vision');
    if (p.lost < 0.5 && snap.lost >= 0.5) this.cue('lost');
    this.prev = snap;

    this.direct(s, introT, snap, now);
  };

  // ---------------------------------------------------------------- music

  /** Creates the music elements and starts buffering around each cue. Safe to call early (the entry gate). */
  prepare() {
    if (typeof window === 'undefined') return;
    for (const track of tracks) {
      if (this.decks.has(track.role)) continue;
      const el = new Audio();
      // Only the film's own track loads for everyone; the longer ones wait until the visitor has chosen sound (start).
      el.preload = track.role === 'opening' ? 'auto' : 'metadata';
      el.loop = track.role !== 'opening';
      el.preservesPitch = false; // the tape stop drops the pitch with the speed
      const deck: Deck = { track, el, tone: null, level: null, wet: null, failed: false, played: false, anchored: false, leaving: false, token: 0, hidden: false };
      el.addEventListener('error', () => {
        deck.failed = true;
        if (this.active === deck) this.active = null;
        // A missing opening file (e.g. the temp tracks not copied): fall back to the pad mid-opening.
        if (track.role === 'opening' && this.on && world.get().intro === 'playing') this.startPad();
      });
      el.addEventListener('loadedmetadata', () => {
        if (el.paused && !deck.played) el.currentTime = track.start;
      }, { once: true });
      el.src = track.src;
      this.decks.set(track.role, deck);
      if (this.ctx) this.attach(deck);
    }
  }

  private deck(role: MusicRole): Deck | null {
    const deck = this.decks.get(role);
    return deck && !deck.failed ? deck : null;
  }

  private attach(deck: Deck) {
    const ctx = this.ctx;
    if (!ctx || deck.level) return;
    deck.level = this.gain(0, this.musicBus);
    deck.wet = this.gain(0, this.send);
    deck.tone = this.filter('lowpass', 20000, 0.5, deck.level);
    deck.tone.connect(deck.wet);
    ctx.createMediaElementSource(deck.el).connect(deck.tone);
  }

  /** Safari only lets an <audio> element start outside a gesture if it played inside one: touch each element once. */
  private unlock() {
    for (const deck of this.decks.values()) {
      if (deck.played || !deck.el.paused || deck.failed) continue;
      const { el } = deck;
      el.play().then(() => { if (this.active !== deck) { el.pause(); el.currentTime = deck.track.start; } }).catch(() => {});
    }
  }

  /** Starts a track at `at` seconds into the file and makes it the one playing; the others fade out. */
  private play(deck: Deck, at: number, opts: { anchored?: boolean; fade?: number } = {}) {
    const ctx = this.ctx;
    if (!ctx || deck.failed) return;
    this.attach(deck);
    const { el } = deck;
    deck.token += 1;
    deck.leaving = false;
    deck.hidden = false;
    deck.anchored = !!opts.anchored;
    deck.played = true;
    this.gap = null;
    el.playbackRate = 1;
    if (Math.abs(el.currentTime - at) > 0.2) el.currentTime = at;
    const now = ctx.currentTime;
    const gain = deck.level!.gain;
    const fade = opts.fade ?? 0.9;
    hold(gain, now);
    if (fade < 0.05) { gain.setValueAtTime(0, now); gain.linearRampToValueAtTime(deck.track.gain ?? 0.5, now + 0.012); }
    else gain.setTargetAtTime(deck.track.gain ?? 0.5, now, fade / 3);
    for (const other of this.decks.values()) {
      if (other !== deck && !other.el.paused && !other.leaving) this.leave(other, opts.anchored ? 0.4 : 1.1);
    }
    this.active = deck;
    void el.play().catch(() => {});
  }

  /** Fades a track out, then pauses it (a zone track keeps its place for when the visitor comes back). */
  private leave(deck: Deck, seconds: number) {
    const ctx = this.ctx;
    if (!ctx || deck.leaving) return;
    deck.leaving = true;
    deck.anchored = false;
    deck.token += 1;
    const token = deck.token;
    if (this.active === deck) this.active = null;
    const now = ctx.currentTime;
    if (deck.level) { hold(deck.level.gain, now); deck.level.gain.setTargetAtTime(0, now, seconds / 4); }
    window.setTimeout(() => { if (deck.token === token) this.park(deck); }, seconds * 1000);
  }

  private park(deck: Deck) {
    const { el } = deck;
    el.pause();
    el.playbackRate = 1;
    deck.leaving = false;
    deck.anchored = false;
    // The opening track always restarts from its cue; the reveal track too if it is parked by a replayed opening.
    const replay = deck.track.role === 'reveal' && world.get().intro === 'playing';
    if (deck.track.role === 'opening' || replay) el.currentTime = deck.track.start;
    if (this.active === deck) this.active = null;
  }

  /** The opening's music cue (INTRO.music): the opening track from its cue point, or the synthesized pad. */
  music() {
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    const deck = this.deck('opening');
    if (!deck) { this.startPad(); return; }
    // Already started by the entry gate's click (startOpening): leave it running.
    if (this.active === deck && !deck.el.paused && Math.abs(deck.el.currentTime - deck.track.start) < 0.75) return;
    this.play(deck, deck.track.start, { anchored: true, fade: 0 });
  }

  /** From the entry gate's click: starts the opening track and resolves once it is audible (at most `timeout` ms). */
  startOpening(timeout = 1200): Promise<void> {
    this.music();
    const deck = this.active;
    if (!deck || deck.track.role !== 'opening' || deck.el.readyState >= 3) return Promise.resolve();
    const { el } = deck;
    return new Promise((resolve) => {
      const done = () => {
        window.clearTimeout(timer);
        el.removeEventListener('playing', done);
        el.removeEventListener('error', done);
        resolve();
      };
      const timer = window.setTimeout(done, timeout);
      el.addEventListener('playing', done);
      el.addEventListener('error', done);
    });
  }

  /** The blackout (INTRO.blackout): the opening track winds down like a tape machine losing power. */
  tapeStop(seconds = 0.62) {
    const deck = this.active;
    const ctx = this.ctx;
    if (!ctx || !deck || deck.track.role !== 'opening' || deck.el.paused) return;
    const { el } = deck;
    this.gap = { ctxAt: ctx.currentTime, introT: INTRO.music + el.currentTime - deck.track.start };
    deck.leaving = true;
    deck.anchored = false;
    deck.token += 1;
    const token = deck.token;
    this.active = null;
    const from = performance.now();
    const now = ctx.currentTime;
    if (deck.level) { hold(deck.level.gain, now); deck.level.gain.setTargetAtTime(0, now + seconds * 0.5, seconds * 0.18); }
    const step = () => {
      if (deck.token !== token) return;
      const k = Math.min(1, (performance.now() - from) / (seconds * 1000));
      el.playbackRate = Math.max(0.0625, 1 - 0.92 * Math.pow(k, 1.4));
      if (k < 1) requestAnimationFrame(step); else this.park(deck);
    };
    requestAnimationFrame(step);
  }

  /** The amber pulse (INTRO.pulse): the reveal track drops in on the beat. */
  reveal() {
    const deck = this.deck('reveal');
    if (!this.ctx || !this.on || !deck) return;
    this.play(deck, deck.track.start, { anchored: true, fade: 0 });
  }

  /** The opening finished: the reveal track plays on into the Dead City; the pad fades. */
  endIntro() {
    this.stopPad();
    this.gap = null;
    if (this.active) this.active.anchored = false;
  }

  /** The opening was skipped: the opening track and the pad go; the director brings in the Dead City track. */
  skipIntro() {
    this.stopPad();
    this.gap = null;
    const opening = this.decks.get('opening');
    if (opening && !opening.el.paused) this.leave(opening, 0.45);
  }

  /**
   * Where the opening is according to the music, in INTRO seconds, while a track the opening started is playing
   * steadily; otherwise null (the timeline then keeps its own time).
   */
  introClock(): number | null {
    const deck = this.active;
    const ctx = this.ctx;
    if (!this.on || !ctx) return null;
    if (this.gap && !deck && ctx.state === 'running') {
      const t = this.gap.introT + ctx.currentTime - this.gap.ctxAt;
      if (t < INTRO.pulse + 0.4) return t;
      this.gap = null; // no reveal track came in: the timeline runs on its own again
    }
    if (!deck || !deck.anchored || deck.leaving || deck.el.paused || deck.el.seeking || deck.el.readyState < 3) return null;
    const t = deck.el.currentTime - deck.track.start;
    if (deck.track.role === 'opening') return INTRO.music + t;
    if (deck.track.role === 'reveal') return INTRO.pulse + t;
    return null;
  }

  /** Which track the story wants right now. */
  private want(s: WorldState, introT: number): Want {
    if (s.intro === 'playing') {
      if (introT < INTRO.blackout[0]) return { role: 'opening', at: (d: Deck) => d.track.start + introT - INTRO.music };
      if (introT < INTRO.pulse) return 'hold'; // the tape stop and the silence before the pulse
      return { role: 'reveal', at: (d: Deck) => d.track.start + introT - INTRO.pulse };
    }
    if (s.intro !== 'done') return null;
    // The street's track carries on through the guitar neck, where the scroll plays it; the next one takes over
    // with the projects.
    this.zone = live.below ? 'underground' : 'reveal';
    return { role: this.zone, at: (d: Deck) => (d.played ? d.el.currentTime : d.track.zoneStart ?? d.track.start) };
  }

  private direct(s: WorldState, introT: number, snap: ReturnType<SoundEngine['snapshot']>, now: number) {
    if (!this.decks.size) return;
    const want = this.want(s, introT);
    if (want !== 'hold') {
      const deck = want ? this.deck(want.role) : null;
      if (!deck) {
        if (this.active) this.leave(this.active, 0.9);
      } else if (this.active !== deck || (deck.el.paused && !deck.hidden && !this.stalled)) {
        const opening = s.intro === 'playing';
        this.play(deck, want!.at(deck), { anchored: opening, fade: opening ? 0.05 : 0.9 });
      }
    }

    // Mix the playing track with the story: ducked under the machine waking, heard "through the machine" in its
    // vision, muffled and echoing down the shaft; the Underground track opens up as the visitor arrives.
    const deck = this.active;
    if (!deck?.level || !deck.tone || !deck.wet) return;
    let level = 1;
    let closed = 0;
    let wet = 0;
    if (s.intro === 'done') {
      if (deck.track.role !== 'underground') {
        // Down the shaft the street's track is muffled and echoing; on the neck it opens up again, and its level
        // follows the tape's motor.
        const shaft = live.shaft * (1 - live.neck);
        const vision = snap.vision * (1 - live.neck);
        level = (1 - 0.5 * wakePhase.power(snap.wake)) * (1 - 0.3 * vision) * (1 - 0.6 * smooth(0.25, 0.62, shaft)) * Math.sqrt(this.motor);
        closed = Math.max(0.55 * vision, smooth(0, 0.55, shaft));
        wet = 0.4 * smooth(0.1, 0.5, shaft);
      }
    }
    deck.level.gain.setTargetAtTime((deck.track.gain ?? 0.5) * level, now, 0.25);
    deck.tone.frequency.setTargetAtTime(cutoff(closed, 600), now, 0.2);
    deck.wet.gain.setTargetAtTime(wet, now, 0.3);
  }

  /**
   * The guitar neck: the scroll is the tape's motor. Scrolling brings the track up to speed, resting lets it wind
   * down to a stop, and it picks up from the same place. Anywhere else the motor just runs.
   */
  private spin(dt: number) {
    const deck = this.active;
    const driven = live.neck > 0.5 && !!deck && deck.track.role === 'reveal' && world.get().intro === 'done';
    if (!driven) {
      if (this.stalled || this.motor !== 1) {
        this.motor = 1;
        this.stalled = false;
        if (deck && !deck.leaving) deck.el.playbackRate = 1;
      }
      return;
    }
    const target = live.play > 0.05 ? 1 : 0;
    this.motor += (target - this.motor) * (1 - Math.exp(-(target ? 7 : 3.6) * dt));
    if (target && this.motor > 0.985) this.motor = 1;
    const { el } = deck;
    if (this.motor < 0.08) {
      if (!el.paused) { this.stalled = true; el.pause(); }
      return;
    }
    if (this.stalled && target) { this.stalled = false; void el.play().catch(() => {}); }
    if (!this.stalled && Math.abs(el.playbackRate - this.motor) > 0.01) el.playbackRate = Math.max(0.0625, this.motor);
  }

  /** Energy of the playing music in six bands (0..1), low string to high. Returns false when nothing is playing. */
  bands(out: Float32Array): boolean {
    const deck = this.active;
    if (!this.on || !this.analyser || !this.ctx || !deck || deck.el.paused) { out.fill(0); return false; }
    this.analyser.getByteFrequencyData(this.spectrum);
    const hz = this.ctx.sampleRate / this.analyser.fftSize;
    const edges = [50, 120, 220, 380, 700, 1500, 3600];
    for (let i = 0; i < 6; i += 1) {
      const from = Math.max(1, Math.floor(edges[i] / hz));
      const to = Math.max(from + 1, Math.ceil(edges[i + 1] / hz));
      let peak = 0;
      for (let k = from; k < to; k += 1) peak = Math.max(peak, this.spectrum[k]);
      out[i] = Math.pow(peak / 255, 2.4);
    }
    return true;
  }

  /**
   * A plucked guitar string (Karplus–Strong: a burst of noise circulating in a tuned delay), through a little
   * overdrive and a speaker-shaped filter. Synthesized here, so there is nothing to licence.
   */
  pluck(midi: number, velocity = 0.7, pan = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.on || document.hidden) return;
    if (!this.guitar) {
      const speaker = this.filter('lowpass', 4200, 0.8, this.gain(0.5, this.sfx));
      speaker.connect(this.gain(0.22, this.send));
      const drive = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < curve.length; i += 1) { const x = (i / (curve.length - 1)) * 2 - 1; curve[i] = Math.tanh(x * 2.6) / Math.tanh(2.6); }
      drive.curve = curve;
      drive.connect(speaker);
      this.guitar = { input: this.filter('highpass', 70, 0.7, drive), cache: new Map() };
    }
    let buffer = this.guitar.cache.get(midi);
    if (!buffer) {
      const rate = ctx.sampleRate;
      // The averaging filter in the loop below adds half a sample of delay; the rest is split between two taps.
      const period = rate / (440 * Math.pow(2, (midi - 69) / 12)) - 0.5;
      const n = Math.floor(period);
      const frac = period - n;
      buffer = ctx.createBuffer(1, Math.floor(rate * 2.4), rate);
      const data = buffer.getChannelData(0);
      // The pick: noise with the top taken off, combed as if plucked an eighth of the way along the string.
      const line = new Float32Array(n + 3);
      let last = 0;
      for (let i = 0; i < line.length; i += 1) { last = last * 0.45 + (Math.random() * 2 - 1) * 0.55; line[i] = last; }
      const comb = Math.max(1, Math.floor(n / 8));
      for (let i = line.length - 1; i >= comb; i -= 1) line[i] -= line[i - comb] * 0.7;
      const damping = 0.9975 - Math.max(0, midi - 50) * 0.00006;
      data.set(line);
      for (let i = line.length; i < data.length; i += 1) {
        data[i] = damping * 0.5 * ((1 - frac) * data[i - n] + data[i - n - 1] + frac * data[i - n - 2]);
      }
      this.guitar.cache.set(midi, buffer);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    const g = this.gain(0.75 * velocity, panner);
    panner.connect(this.guitar.input);
    src.connect(g);
    src.start();
    // Let the string die away rather than cut: a short release at the end of the buffer.
    g.gain.setTargetAtTime(0, ctx.currentTime + 1.7, 0.18);
  }

  /** No opening track: a slow synthesized pad (D minor 7 add 9). */
  private startPad() {
    const ctx = this.ctx;
    if (!ctx) return;
    this.pad?.stop(ctx.currentTime + 0.5);
    const t = ctx.currentTime;
    const gain = this.gain(0, this.musicBus);
    gain.connect(this.send);
    const tone = this.filter('lowpass', 620, 0.8, gain);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    lfo.connect(this.gain(260, tone.frequency));
    lfo.start(t);
    // D minor 7 (add 9) voiced low: D2 A2 D3 F3 C4 E4, each as a detuned pair.
    const notes = [73.42, 110, 146.83, 174.61, 261.63, 329.63];
    const oscs: OscillatorNode[] = [lfo];
    notes.forEach((freq, i) => {
      for (const cents of [-7, 6]) {
        const osc = ctx.createOscillator();
        osc.type = i < 2 ? 'sawtooth' : 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = cents;
        osc.connect(this.gain(i < 2 ? 0.16 : 0.22, tone));
        osc.start(t);
        oscs.push(osc);
      }
    });
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 4.5);
    this.pad = {
      gain,
      stop: (at: number) => {
        gain.gain.cancelScheduledValues(at);
        gain.gain.setTargetAtTime(0, at, 1.2);
        oscs.forEach((osc) => { try { osc.stop(at + 6); } catch { /* already stopped */ } });
      },
    };
  }

  private stopPad() {
    if (this.ctx && this.pad) { this.pad.stop(this.ctx.currentTime + 0.1); this.pad = null; }
  }

  // ---------------------------------------------------------------- cues

  cue(name: Cue) {
    const ctx = this.ctx;
    if (!ctx || !this.on || document.hidden) return;
    const t = ctx.currentTime + 0.01;
    switch (name) {
      // The opening track's count-in takes the place of the distant clank.
      case 'clank': return this.active?.track.role === 'opening' ? undefined : this.clank(t);
      case 'whoosh': return this.whoosh(t, 2.4, 0.2);
      case 'reveal': return this.groan(t);
      case 'scan': return this.chirps(t, 3, 1.4, 1500, 2700, 0.05);
      case 'powerDown': return this.sweepTone(t, 'sine', 190, 28, 0.55, 0.3);
      case 'pulse': return this.pulse(t);
      case 'restore': return this.sweepTone(t, 'sine', 60, 140, 1.1, 0.12);
      case 'servo': return this.servo(t);
      case 'sweep': return this.chirps(t, 2, 1.3, 700, 1700, 0.045);
      case 'alert': return this.alert(t);
      case 'vision': return this.staticBurst(t, 0.3);
      case 'lost': { this.sweepTone(t, 'square', 900, 260, 0.7, 0.03); return this.staticBurst(t + 0.05, 0.5); }
    }
  }

  private envelope(g: GainNode, t: number, attack: number, peak: number, release: number) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  }

  private noiseBurst(t: number, dur: number, to: AudioNode) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.connect(to);
    src.start(t, Math.random() * 2);
    src.stop(t + dur);
  }

  /** Distant metal impact: resonant partials, a thud and a long low tail, mostly reverb. */
  private clank(t: number) {
    const ctx = this.ctx!;
    const far = this.filter('lowpass', 1500, 0.7, this.gain(0.5, this.sfx));
    far.connect(this.gain(1.4, this.send));
    [[187, 0.09, 2.2], [433, 0.06, 1.6], [811, 0.035, 1.1], [1290, 0.02, 0.8]].forEach(([freq, level, decay]) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq;
      const g = this.gain(0, far);
      osc.connect(g);
      this.envelope(g, t, 0.004, level, decay);
      osc.start(t);
      osc.stop(t + decay + 0.1);
    });
    const hit = this.gain(0, this.filter('bandpass', 520, 5, far));
    this.envelope(hit, t, 0.003, 0.9, 0.35);
    this.noiseBurst(t, 0.4, hit);
    const tail = this.gain(0, this.filter('lowpass', 85, 0.8, this.sfx));
    this.envelope(tail, t + 0.05, 0.25, 0.7, 2.6);
    this.noiseBurst(t, 3, tail);
  }

  private whoosh(t: number, dur: number, level: number) {
    const ctx = this.ctx!;
    const pan = ctx.createStereoPanner();
    pan.connect(this.sfx);
    pan.pan.setValueAtTime(-0.7, t);
    pan.pan.linearRampToValueAtTime(0.7, t + dur);
    const g = this.gain(0, pan);
    const band = this.filter('bandpass', 300, 0.9, g);
    band.frequency.setValueAtTime(300, t);
    band.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.5);
    band.frequency.exponentialRampToValueAtTime(450, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + dur * 0.5);
    g.gain.linearRampToValueAtTime(0, t + dur);
    this.noiseBurst(t, dur + 0.1, band);
  }

  /** The machine revealed: a low hull groan with a servo whine. */
  private groan(t: number) {
    const ctx = this.ctx!;
    const g = this.gain(0, this.filter('lowpass', 260, 1.2, this.sfx));
    g.connect(this.gain(0.6, this.send));
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(46, t);
    osc.frequency.linearRampToValueAtTime(63, t + 3);
    osc.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + 1.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
    osc.start(t);
    osc.stop(t + 3.7);
    this.whine(t + 0.4, 330, 420, 1.8, 0.025);
  }

  private whine(t: number, from: number, to: number, dur: number, level: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.linearRampToValueAtTime(to, t + dur * 0.7);
    osc.frequency.linearRampToValueAtTime(from * 0.9, t + dur);
    const g = this.gain(0, this.filter('bandpass', 1000, 9, this.sfx));
    osc.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.15);
    g.gain.linearRampToValueAtTime(level * 0.8, t + dur - 0.2);
    g.gain.linearRampToValueAtTime(0, t + dur);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** Head turn: geared motor up and down, ending in a clunk. */
  private servo(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, t);
    osc.frequency.linearRampToValueAtTime(86, t + 1.2);
    osc.frequency.linearRampToValueAtTime(60, t + 1.8);
    const g = this.gain(0, this.filter('lowpass', 320, 1.5, this.sfx));
    osc.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.2);
    g.gain.linearRampToValueAtTime(0, t + 1.9);
    osc.start(t);
    osc.stop(t + 2);
    this.whine(t, 260, 520, 1.8, 0.02);
    const clunk = this.gain(0, this.filter('bandpass', 280, 3, this.sfx));
    this.envelope(clunk, t + 1.85, 0.004, 0.7, 0.3);
    this.noiseBurst(t + 1.85, 0.35, clunk);
  }

  /** Scanner: rising chirps panned across the stereo field. */
  private chirps(t: number, count: number, dur: number, from: number, to: number, level: number) {
    const ctx = this.ctx!;
    const pan = ctx.createStereoPanner();
    pan.connect(this.sfx);
    pan.connect(this.gain(0.3, this.send));
    pan.pan.setValueAtTime(-0.8, t);
    pan.pan.linearRampToValueAtTime(0.8, t + dur);
    const each = dur / count;
    for (let i = 0; i < count; i += 1) {
      const start = t + i * each;
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + each * 0.8);
      const g = this.gain(0, pan);
      osc.connect(g);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(level, start + 0.03);
      g.gain.linearRampToValueAtTime(0, start + each * 0.85);
      osc.start(start);
      osc.stop(start + each);
    }
    const hiss = this.gain(0, this.filter('bandpass', 4200, 3, pan));
    hiss.gain.setValueAtTime(0, t);
    hiss.gain.linearRampToValueAtTime(level * 0.6, t + 0.1);
    hiss.gain.linearRampToValueAtTime(0, t + dur);
    this.noiseBurst(t, dur, hiss);
  }

  private sweepTone(t: number, type: OscillatorType, from: number, to: number, dur: number, level: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = this.gain(0, this.filter('lowpass', 2400, 0.7, this.sfx));
    osc.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** The amber energy pulse: sub drop, a rushing swell and a high shimmer left ringing in the reverb. */
  private pulse(t: number) {
    const ctx = this.ctx!;
    const sub = ctx.createOscillator();
    sub.frequency.setValueAtTime(74, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + 1.7);
    const subGain = this.gain(0, this.sfx);
    sub.connect(subGain);
    this.envelope(subGain, t, 0.02, 0.75, 2.2);
    sub.start(t);
    sub.stop(t + 2.4);
    const rush = this.gain(0, this.sfx);
    rush.connect(this.gain(0.8, this.send));
    const lp = this.filter('lowpass', 200, 0.7, rush);
    lp.frequency.setValueAtTime(200, t);
    lp.frequency.exponentialRampToValueAtTime(5200, t + 0.25);
    lp.frequency.exponentialRampToValueAtTime(380, t + 1.6);
    this.envelope(rush, t, 0.06, 0.3, 1.6);
    this.noiseBurst(t, 1.8, lp);
    [880, 1318.5].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq;
      const g = this.gain(0, this.send);
      osc.connect(g);
      this.envelope(g, t + 0.1, 0.4, 0.018, 2.4);
      osc.start(t + 0.1);
      osc.stop(t + 3);
    });
  }

  private alert(t: number) {
    const ctx = this.ctx!;
    const out = this.filter('lowpass', 2400, 0.7, this.sfx);
    [880, 660, 880, 660].forEach((freq, i) => {
      const start = t + i * 0.19;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      const g = this.gain(0, out);
      osc.connect(g);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.045, start + 0.01);
      g.gain.setValueAtTime(0.045, start + 0.12);
      g.gain.linearRampToValueAtTime(0, start + 0.14);
      osc.start(start);
      osc.stop(start + 0.16);
    });
  }

  private staticBurst(t: number, dur: number) {
    const g = this.gain(0, this.filter('highpass', 2600, 0.7, this.sfx));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.02);
    g.gain.linearRampToValueAtTime(0.04, t + dur * 0.5);
    g.gain.linearRampToValueAtTime(0, t + dur);
    this.noiseBurst(t, dur, g);
    this.sweepTone(t + 0.02, 'sine', 1760, 1700, 0.06, 0.04);
    this.sweepTone(t + 0.12, 'sine', 2350, 2300, 0.06, 0.03);
  }
}

export const sound = new SoundEngine();
