/**
 * Writes the fallback poster set read by src/components/three/config.ts (POSTER):
 *   public/fallback/dead-city-poster-{960,1600,2560}.{avif,webp}
 * from a 16:9 source (default: the WebGL capture from scripts/capture-poster.mjs).
 *
 *   npm run images:prepare -- [source.png]
 */
import { mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const src = path.resolve(process.argv[2] ?? 'BLENDER/exports/poster/dead-city-poster.png');
const outDir = path.resolve('public/fallback');
const WIDTHS = [960, 1600, 2560];
const BUDGET_KB = 300; // LCP poster budget (docs/pipeline.md), checked on the 1600w WebP a 1440 px desktop loads

mkdirSync(outDir, { recursive: true });
const meta = await sharp(src).metadata();
console.log(`source ${path.relative(process.cwd(), src)} ${meta.width}x${meta.height}`);

let over = false;
for (const width of WIDTHS) {
  const height = Math.round((width * 9) / 16);
  const resized = sharp(src).resize(width, height, { fit: 'cover', position: 'centre' });
  const files = {
    // Rain streaks and film grain compress poorly; the 2560w file only serves large high-DPR screens without AVIF.
    webp: await resized.clone().webp({ quality: width >= 2560 ? 50 : 72, effort: 6, smartSubsample: true }).toFile(path.join(outDir, `dead-city-poster-${width}.webp`)),
    avif: await resized.clone().avif({ quality: 46, effort: 6 }).toFile(path.join(outDir, `dead-city-poster-${width}.avif`)),
  };
  const kb = (f) => (statSync(path.join(outDir, `dead-city-poster-${width}.${f}`)).size / 1024).toFixed(1);
  console.log(`${String(width).padEnd(5)} webp ${kb('webp').padStart(6)} KB   avif ${kb('avif').padStart(6)} KB   (${files.webp.width}x${files.webp.height})`);
  if (width === 1600 && Number(kb('webp')) > BUDGET_KB) over = true;
}
if (over) {
  console.warn(`warning: 1600w WebP is over the ${BUDGET_KB} KB LCP budget`);
  process.exitCode = 1;
}
