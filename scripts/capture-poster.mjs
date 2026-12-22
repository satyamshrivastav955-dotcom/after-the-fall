/**
 * Draws the hero frame of the film (src/components/film/walk.ts) at 2560x1440 as the poster the page shows before the
 * film starts and without JavaScript. Then run `npm run images:prepare`. Needs no server.
 *
 *   npm run poster:capture
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const out = path.resolve('BLENDER/exports/poster/dead-city-poster.png');
const raw = `${out}.raw.png`;
mkdirSync(path.dirname(out), { recursive: true });
const run = spawnSync(process.execPath, ['scripts/film-frames.mjs', raw, '2560x1440', '1', 's0'], { stdio: 'inherit' });
if (run.status !== 0) throw new Error('film-frames failed');
await sharp(raw).extract({ left: 0, top: 0, width: 2560, height: 1440 }).toFile(out);
rmSync(raw);
console.log('poster source ->', out);
