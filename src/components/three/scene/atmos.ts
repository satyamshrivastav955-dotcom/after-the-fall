import * as THREE from 'three';
import { PALETTE } from '../config';
import { live } from '../store';
import { smooth } from './math';

/**
 * One light-and-weather system driven by scroll (docs/cinematic-expansion.md › Palettes): sky colour, fog,
 * rain amount, light level, window lights, and a tint on the baked surfaces. Each location is a preset and
 * the scroll blends between them; the opening's reveal (blackout, amber pulse) rides on top.
 * M2 ships the Dead City presets and the sublevel the shaft drops into.
 */
export interface Preset {
  sky: THREE.Color;
  haze: THREE.Color;
  fogNear: number;
  fogFar: number;
  /** Rain amount 0..1. */
  rain: number;
  /** Scale on the real lights (toon-shaded machine and Engineer). */
  light: number;
  /** Scale on window and sign emissives. */
  windows: number;
  /** Multiplier on the unlit baked surfaces. */
  tint: THREE.Color;
}

const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);

export const PRESETS = {
  /** The approved Dead City look: cold teal rain. */
  deadCity: { sky: mix(PALETTE.void, PALETTE.teal, 0.22), haze: mix(PALETTE.void, PALETTE.teal, 0.32), fogNear: 14, fogFar: 520, rain: 1, light: 1, windows: 1, tint: new THREE.Color(1, 1, 1) },
  /** Far end of the street: the rain eases and the haze lifts a little (the first hint of the world returning). */
  deadCityFar: { sky: mix(PALETTE.void, PALETTE.teal, 0.27), haze: mix(PALETTE.void, PALETTE.teal, 0.38), fogNear: 16, fogFar: 560, rain: 0.78, light: 1.05, windows: 1.12, tint: new THREE.Color(1.02, 1.02, 1.03) },
  /** The shaft into the Underground: electric blue (#172B42 · #477B9B · #A9C6DC). */
  sublevel: { sky: new THREE.Color('#172b42'), haze: new THREE.Color('#1c3550'), fogNear: 3, fogFar: 140, rain: 0, light: 0.8, windows: 0.6, tint: new THREE.Color('#bcd2e6') },
} satisfies Record<string, Preset>;

/** The current blend, recomputed once per frame by <AtmosDriver/> and read by lights, rain, fog and materials. */
export const atmos = {
  sky: new THREE.Color(),
  haze: new THREE.Color(),
  fogNear: 14,
  fogFar: 520,
  rain: 1,
  light: 1,
  windows: 1,
  tint: new THREE.Color(1, 1, 1),
  /** Overall brightness: 1 normally, near 0 in the reveal's blackout, above 1 in the amber pulse. */
  exposure: 1,
};

const AMBER_FLASH = new THREE.Color(PALETTE.amberHot).multiplyScalar(1.15);

function blend(a: Preset, b: Preset, t: number) {
  atmos.sky.copy(a.sky).lerp(b.sky, t);
  atmos.haze.copy(a.haze).lerp(b.haze, t);
  atmos.fogNear = THREE.MathUtils.lerp(a.fogNear, b.fogNear, t);
  atmos.fogFar = THREE.MathUtils.lerp(a.fogFar, b.fogFar, t);
  atmos.rain = THREE.MathUtils.lerp(a.rain, b.rain, t);
  atmos.light = THREE.MathUtils.lerp(a.light, b.light, t);
  atmos.windows = THREE.MathUtils.lerp(a.windows, b.windows, t);
  atmos.tint.copy(a.tint).lerp(b.tint, t);
}

const scratch = { ...PRESETS.deadCity, sky: new THREE.Color(), haze: new THREE.Color(), tint: new THREE.Color() };

export function updateAtmos() {
  blend(PRESETS.deadCity, PRESETS.deadCityFar, smooth(0.25, 1, live.street));
  scratch.sky.copy(atmos.sky);
  scratch.haze.copy(atmos.haze);
  scratch.tint.copy(atmos.tint);
  Object.assign(scratch, { fogNear: atmos.fogNear, fogFar: atmos.fogFar, rain: atmos.rain, light: atmos.light, windows: atmos.windows });
  blend(scratch, PRESETS.sublevel, smooth(0.1, 0.7, live.shaft));
  // The reveal: blackout, then an amber pulse that floods the street.
  atmos.exposure = Math.max(0.035, 1 - 0.95 * live.blackout) + 0.85 * live.pulse;
  atmos.tint.lerp(AMBER_FLASH, Math.min(1, live.pulse * 1.2));
}
