/**
 * Puts the finished build online: npm run build && npm run deploy
 * Only out/ is uploaded, from a clean folder. Never run `vercel` in the project root: that would also send the reference
 * music and pictures lying there. The folder's name is the name of the Vercel project.
 */
import { execSync } from 'node:child_process';
import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PROJECT = 'satyam-after-the-fall';
// Music goes online only from public/audio/, for tracks Satyam holds the rights to (src/content/audio.ts).
const files = await readdir('out', { recursive: true });
const temp = files.filter((f) => /audio[\\/]temp/i.test(f));
if (!files.includes('index.html') || temp.length) { console.error(temp.length ? `Not deployed: temporary music in out/ (${temp.join(', ')})` : 'Not deployed: run `npm run build` first.'); process.exit(1); }

const base = await mkdtemp(path.join(tmpdir(), 'atf-deploy-'));
try {
  const dir = path.join(base, PROJECT);
  await cp('out', dir, { recursive: true });
  await cp('vercel.json', path.join(dir, 'vercel.json'));
  execSync('vercel deploy --prod --yes', { cwd: dir, stdio: 'inherit' });
} finally {
  // Windows keeps the folder locked for a moment after the upload; a leftover copy in the temp folder does no harm.
  await rm(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => {});
}
