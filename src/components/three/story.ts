/**
 * Scroll-driven story beats shared by the camera, the scene, the HUD overlays and the sound engine
 * (M2 · The Signal). Everything here is a pure function of the live scroll values, so every layer agrees
 * on where the story is without sending messages to each other.
 */
import { clamp, smooth } from './scene/math';

/**
 * The machine wakes up while the visitor scrolls through the Dead City. Between `start` and `end` (fractions
 * of the street scrub) the camera and the Engineer both hold at `hold`, so the camera-to-Engineer pairing
 * that BLENDER/tools/camera_clearance.py verified is unchanged; the scroll then drives the wake instead.
 */
export const WAKE = { start: 0.2, end: 0.48, hold: 0.24 } as const;

/** Street travel (0..1) for the camera track and the Engineer, with the hold while the machine wakes. */
export function travel(street: number): number {
  const s = clamp(street);
  const { start, end, hold } = WAKE;
  if (s <= start) return (s / start) * hold;
  if (s < end) return hold;
  return hold + ((s - end) / (1 - end)) * (1 - hold);
}

/** 0..1 through the wake window. */
export function wakeAt(street: number): number {
  return clamp((street - WAKE.start) / (WAKE.end - WAKE.start));
}

/** Overlapping phases of the wake, each 0..1, from the wake progress `w`. It ends back in standby. */
export const wakePhase = {
  /** Sensor and lamps power up; they power down again at the end. */
  power: (w: number) => smooth(0, 0.16, w) * (1 - smooth(0.82, 1, w)),
  /** The sensor head turns toward the visitor (the camera). */
  turn: (w: number) => smooth(0.1, 0.4, w) * (1 - smooth(0.76, 0.98, w)),
  /** The camera looks up at the head. */
  look: (w: number) => smooth(0.04, 0.34, w) * (1 - smooth(0.8, 1, w)),
  /** The ground shakes as the hull shifts. */
  shake: (w: number) => smooth(0.12, 0.2, w) * (1 - smooth(0.26, 0.44, w)),
  /** The scan band sweeping down the screen, 0..1 (only meaningful while `scanOn`). */
  scan: (w: number) => clamp((w - 0.42) / 0.26),
  scanOn: (w: number) => w > 0.42 && w < 0.68,
  /** UNREGISTERED OPERATOR DETECTED. */
  detected: (w: number) => smooth(0.54, 0.58, w) * (1 - smooth(0.84, 0.9, w)),
};

/**
 * PATH_engineer_* keys the Engineer's walk is timed against (BLENDER/scripts/build_blockout.py ENGINEER_PATH):
 * key 4 ends M1's street walk, key 8 is where he is when the street scrub ends (ahead of the camera, nearing
 * the maintenance shaft), key 13 the top of the shaft ladder.
 */
export const WALK_KEYS = { street: 4, streetEnd: 8, ladder: 13 } as const;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Where the Engineer should be along his walk (0..1 of its arc length). `keys[i]` is the arc-length fraction at
 * PATH key i; `intro` is the opening's walk-in (0..1, or null once the opening is over).
 * - The walk-in and the street up to the wake hold keep M1's timing as fractions of the key-4 length, so the hero
 *   frame and the wake pairing that BLENDER/tools/camera_clearance.py verified are unchanged.
 * - After the wake he leads the camera down the street to key 8, then (shaft scroll) round to the ladder and down
 *   into the sublevel, where the machine's feed loses him. camera_clearance.py `walk_u` mirrors this.
 */
export function walkAt(keys: readonly number[], intro: number | null, street: number, shaft: number): number {
  const legacy = keys.length <= WALK_KEYS.ladder; // the placeholder graybox path has no shaft keys
  const k4 = legacy ? 1 : keys[WALK_KEYS.street];
  if (intro !== null) return clamp(intro * 0.22 * k4);
  const t = travel(street);
  if (legacy) return clamp(0.22 + t * 0.62 + shaft * 0.06);
  const atHold = (0.22 + Math.min(t, WAKE.hold) * 0.62) * k4;
  let u = t > WAKE.hold ? mix(atHold, keys[WALK_KEYS.streetEnd], (t - WAKE.hold) / (1 - WAKE.hold)) : atHold;
  if (shaft > 0) {
    const end = keys[WALK_KEYS.streetEnd];
    const top = keys[WALK_KEYS.ladder];
    u = shaft < 0.35 ? mix(end, top, smooth(0, 0.35, shaft)) : mix(top, 1, smooth(0.35, 0.8, shaft));
  }
  return clamp(u);
}

/** Machine view: the last stretch of the street, held through the shaft drop into the Underground. */
export function visionAt(street: number): number {
  return smooth(0.9, 0.97, street);
}

/** The feed "loses visual" as the Engineer drops into the sublevel. */
export function visionLostAt(shaft: number): number {
  return smooth(0.35, 0.55, shaft);
}
