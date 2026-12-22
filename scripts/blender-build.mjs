// Rebuild the Dead City GLBs headlessly from BLENDER/scripts, then optimize them.
//   npm run blender:build              -> stage "final"
//   npm run blender:build -- graybox
// Blender is found via BLENDER_PATH, then PATH, then the default Windows install folder.
// Close the scene in the Blender UI first (or save it) so the file isn't written by two processes.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const stage = process.argv[2] ?? 'final';

function findBlender() {
  if (process.env.BLENDER_PATH && existsSync(process.env.BLENDER_PATH)) return process.env.BLENDER_PATH;
  const probe = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['blender'], { encoding: 'utf8' });
  if (probe.status === 0) return probe.stdout.split(/\r?\n/)[0].trim();
  const base = 'C:/Program Files/Blender Foundation';
  if (existsSync(base)) {
    const versions = readdirSync(base).filter((d) => d.startsWith('Blender')).sort().reverse();
    for (const v of versions) {
      const exe = join(base, v, 'blender.exe');
      if (existsSync(exe)) return exe;
    }
  }
  throw new Error('Blender not found: set BLENDER_PATH to blender.exe');
}

const blender = findBlender();
const blend = join(root, 'BLENDER/dead_city.blend');
const script = join(root, 'BLENDER/scripts/build_all.py');
console.log(`blender: ${blender}\nstage:   ${stage}`);
const run = spawnSync(blender, ['-b', blend, '--factory-startup', '-P', script, '--', stage], { stdio: 'inherit' });
if (run.status !== 0) process.exit(run.status ?? 1);
const opt = spawnSync(process.execPath, [join(root, 'scripts/optimize-models.mjs'), '--stage', stage], { stdio: 'inherit' });
process.exit(opt.status ?? 0);
