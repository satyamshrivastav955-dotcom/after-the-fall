/**
 * Lane B constants. The asset paths follow docs/pipeline.md (Lane C → Lane B contract).
 */

/**
 * /public/fallback/dead-city-poster-*.{avif,webp}: the Stage 01 WebGL frame, captured by
 * `npm run poster:capture` and sized by `npm run images:prepare`. Recapture after changing the scene.
 */
export const POSTER_READY = true;

export const POSTER = {
  base: '/fallback/dead-city-poster',
  widths: [960, 1600, 2560] as const,
  formats: ['avif', 'webp'] as const,
  aspect: 16 / 9,
};

export const MODELS_BASE = '/models/dead-city/';
export const MANIFEST_URL = `${MODELS_BASE}manifest.json`;

/** Palette from the art bible, also mirrored as CSS variables in globals.css. */
export const PALETTE = {
  void: '#101b22',
  voidDeep: '#0a1217',
  teal: '#174451',
  steel: '#456c78',
  amber: '#c18d4f',
  amberHot: '#f0b46a',
  dust: '#d8d0bd',
} as const;

/**
 * Opening timeline in seconds. The picture is components/film; the copy and the sound cues follow the same numbers.
 *
 * Cut to the music (src/content/audio.ts has the beat grids). With its `start` at 3.36 s the opening track's hi-hats
 * tick under the first shot and its first riff chord is `hit`. Its bars are 2.654 s: 5.31 / 7.96 (the street) / 10.61
 * (the machine) / 13.27 (the roofs) / 15.92 (the leap) / 18.57 (its eye), and it tape-stops into the blackout.
 * Then 2.6 s of rain and nothing else. The reveal track drops on `pulse`; its bars land on `card` (the name) and
 * `hero` (the page). Without music the same beats still read.
 */
export const INTRO = {
  seconds: 31.4,
  clank: 1.3,
  music: 0,
  hit: 2.65,
  fadeIn: [2.65, 3.15],
  /** Kept for the retired 3D camera (components/three/camera-rig). */
  crane: [2.65, 9.95],
  settle: [9.95, 13.27],
  walk: [8.0, 13.27],
  /** Out of the window. */
  whoosh: 5.0,
  street: 7.96,
  machineReveal: 10.61,
  chase: 13.27,
  leap: 15.92,
  scan: [18.57, 19.9],
  blackout: [19.9, 20.25],
  /** The reveal track drops: one lamp, one bench. */
  pulse: 22.85,
  aura: [22.95, 23.8],
  /** The name. */
  card: 25.71,
  /** The road, and the rest of the page. */
  hero: 28.57,
  restore: [29.0, 30.2],
} as const;

/** Opening timeline length in seconds. */
export const INTRO_SECONDS = INTRO.seconds;

/** Fraction of the opening at which the camera has reached the Stage 01 end frame. The reveal then holds it. */
export const INTRO_CAMERA_END = INTRO.settle[1] / INTRO.seconds;
