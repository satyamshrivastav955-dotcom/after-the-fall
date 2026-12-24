// Local temp music (src/content/audio.ts › temp). Two modes:
//   node scripts/music-temp.mjs          copy the reference MP3s from the repo root into public/audio/temp/
//   node scripts/music-temp.mjs --strip  delete out/audio/temp after `next build` and fail if out/ holds an .mp3 that is not a hosted, licensed track
// public/audio/temp/ and /*.mp3 are gitignored: these recordings are not cleared for hosting.
import { copyFile, mkdir, readdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Root file name → name the app requests. Missing files are skipped: the app falls back to the synthesized pad. */
const TRACKS = {
  'ACDC - Back In Black.mp3': 'back-in-black.mp3',
  'Arctic Monkeys - Do I Wanna Know.mp3': 'do-i-wanna-know.mp3',
  'Tame Impala - Loser.mp3': 'loser.mp3',
};

async function size(file) {
  try { return (await stat(file)).size; } catch { return -1; }
}

async function copy() {
  const dir = path.join(root, 'public', 'audio', 'temp');
  await mkdir(dir, { recursive: true });
  for (const [from, to] of Object.entries(TRACKS)) {
    const src = path.join(root, from);
    const dst = path.join(dir, to);
    const bytes = await size(src);
    if (bytes < 0) { console.log(`music:temp  skip ${from} (not in the repo root)`); continue; }
    if (bytes === await size(dst)) continue;
    await copyFile(src, dst);
    console.log(`music:temp  ${from} → public/audio/temp/${to} (${(bytes / 1048576).toFixed(1)} MB)`);
  }
}

async function findMp3(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await findMp3(full));
    else if (entry.name.toLowerCase().endsWith('.mp3')) found.push(full);
  }
  return found;
}

async function strip() {
  const out = path.join(root, 'out');
  await rm(path.join(out, 'audio', 'temp'), { recursive: true, force: true });
  if (await size(out) < 0) return;
  // Hosted tracks are the ones src/content/audio.ts names directly under /audio/; each needs a credit on /credits.
  const listed = new Set([...(await readFile(path.join(root, 'src', 'content', 'audio.ts'), 'utf8')).matchAll(/'\/audio\/([\w-]+\.mp3)'/g)].map((m) => m[1]));
  const left = (await findMp3(out)).filter((file) => path.dirname(file) !== path.join(out, 'audio') || !listed.has(path.basename(file)));
  if (left.length) {
    console.error(`music:temp  MP3s left in out/ (not cleared for hosting):\n  ${left.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`music:temp  out/ has no temp music (${listed.size} licensed tracks)`);
}

await (process.argv.includes('--strip') ? strip() : copy());
