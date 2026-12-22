'use client';

import { useSyncExternalStore } from 'react';
import type { Tier } from './quality';

/**
 * Tiny framework-free store shared by the DOM (opening, controls) and the WebGL layer.
 * `state` is reactive (React subscribes). `live` holds per-frame values that are mutated in place
 * and read inside useFrame, so scrolling and the intro timeline never cause React re-renders.
 */
/** `gate`: first visit, waiting on ENTER WITH SOUND / ENTER SILENTLY. */
export type IntroState = 'pending' | 'gate' | 'playing' | 'done';
export type SignalMode = 'clean' | 'vhs';

export interface WorldState {
  signal: SignalMode;
  /** User pressed PAUSE MOTION. */
  paused: boolean;
  reducedMotion: boolean;
  /** document.hidden */
  hidden: boolean;
  /** The 3D layer is fully covered by later sections. */
  offscreen: boolean;
  intro: IntroState;
  tier: Tier;
  /** First WebGL frame rendered. */
  ready: boolean;
  /** The world is built: GLBs parsed, shaders compiled, every object drawn once (fx/warmup.tsx). */
  warm: boolean;
  /** WebGL unavailable or crashed; the poster stays. */
  failed: boolean;
  debug: boolean;
  hotspotOpen: boolean;
  /** Visitor chose sound (remembered in localStorage). Audio only starts after a click or key press. */
  sound: boolean;
}

export const live = {
  /** 0..1 over the whole opening timeline. */
  introProgress: 0,
  /** Somebody has pressed Enter and is waiting for the film to be ready. */
  waiting: false,
  /** 0..1 scroll scrub through [data-scene="dead-city"]. */
  street: 0,
  /** 0..1 as [data-scene="underground"] rises to the top of the viewport. */
  shaft: 0,
  /** Pointer in -1..1. */
  pointerX: 0,
  pointerY: 0,
  /** Hotspot screen position in CSS px, written by the canvas each frame (NaN = hidden). */
  hotspotX: Number.NaN,
  hotspotY: Number.NaN,
  /** Character reveal, tweened by the opening timeline (all 0 = neutral scene). */
  blackout: 0,
  pulse: 0,
  aura: 0,
  /** Intro scanner sweep across the Engineer, 0..1; -1 when off. */
  scanBeam: -1,
  /** 0..1: the visitor is on the guitar neck (components/strings). The scroll plays the music there. */
  neck: 0,
  /** 0..1: how much the scroll is playing right now (1 while moving, falls to 0 when it rests). */
  play: 0,
  /** The projects have come up: the last music zone. */
  below: false,
};

let state: WorldState = {
  signal: 'clean',
  paused: false,
  reducedMotion: false,
  hidden: false,
  offscreen: false,
  intro: 'pending',
  tier: 'medium',
  ready: false,
  warm: false,
  failed: false,
  debug: false,
  hotspotOpen: false,
  sound: false,
};

const listeners = new Set<() => void>();

export const world = {
  get(): WorldState {
    return state;
  },
  set(partial: Partial<WorldState>) {
    let changed = false;
    for (const key of Object.keys(partial) as (keyof WorldState)[]) {
      if (state[key] !== partial[key]) { changed = true; break; }
    }
    if (!changed) return;
    state = { ...state, ...partial };
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  /** Wakes an on-demand render loop (set by the canvas). */
  invalidate: (() => {}) as () => void,
  /** Requests from the DOM to the opening timeline (set by the opening client). */
  skipIntro: (() => {}) as () => void,
  playIntro: (() => {}) as () => void,
};

const serverState = state;

export function useWorld<T>(selector: (s: WorldState) => T): T {
  return useSyncExternalStore(world.subscribe, () => selector(world.get()), () => selector(serverState));
}
