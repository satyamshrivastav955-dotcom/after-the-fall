/**
 * Next.js on Windows writes the preload files of a static export as `resume/__next.resume/__PAGE__.txt`, but the browser
 * asks for `resume/__next.resume.__PAGE__.txt` (next/dist/export/index.js joins them with "\", then replaces only "/").
 * This adds the flat names next to them. On other systems there is nothing to do.
 */
import { copyFile, readdir } from 'node:fs/promises';
import path from 'node:path';

let made = 0;
async function flatten(dir, target, name) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const from = path.join(dir, entry.name);
    if (entry.isDirectory()) await flatten(from, target, `${name}.${entry.name}`);
    else { await copyFile(from, path.join(target, `${name}.${entry.name}`)); made += 1; }
  }
}
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === '_next') continue;
    if (entry.name.startsWith('__next.')) await flatten(path.join(dir, entry.name), dir, entry.name);
    else await walk(path.join(dir, entry.name));
  }
}
await walk('out');
console.log(`segments    ${made} preload files renamed for the browser`);
