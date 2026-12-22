import { cels, type Film } from './stage';

/** Characters as cels (see `cels` in stage.ts): their size, and the room their limbs, scarf and antennae need. */
type Draw = (g: Film, lag: number) => void;
export const personCel = (f: Film, key: string, H: number, rate: number, draw: Draw) => cels(f, key, rate, [-H * 0.86, -H * 1.3, H * 0.86, H * 0.21], draw);
export const k7Cel = (f: Film, key: string, S: number, rate: number, draw: Draw) => cels(f, key, rate, [-S * 0.75, -S * 1.5, S * 0.85, S * 0.3], draw);
export const giantCel = (f: Film, key: string, H: number, rate: number, draw: Draw) => cels(f, key, rate, [-H * 0.46, -H * 1.06, H * 0.46, H * 0.04], draw);
export const vacuumCel = (f: Film, key: string, R: number, rate: number, draw: Draw) => cels(f, key, rate, [-R * 1.25, -R * 1.7, R * 1.9, R * 0.15], draw);
export const toasterCel = (f: Film, key: string, S: number, rate: number, draw: Draw) => cels(f, key, rate, [-S, -S * 4, S * 9, S * 0.15], draw);
