// AFTER THE FALL: optimize Blender exports into web-ready GLBs and write the manifest.
//
//   npm run models:optimize                  # uses BLENDER/exports/<newest stage>
//   npm run models:optimize -- --stage final
//
// Steps per file: dedup, prune, weld, instance (EXT_mesh_gpu_instancing), resample animations,
// WebP textures ≤2K (sharp), meshopt compression. Writes public/models/dead-city/*.glb plus
// manifest.json with a size/triangle report checked against the budgets in docs/pipeline.md.
import { existsSync } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, instance, meshopt, prune, resample, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const stageArg = args.includes('--stage') ? args[args.indexOf('--stage') + 1] : null;
const stage = stageArg ?? (existsSync(join(root, 'BLENDER/exports/final')) ? 'final' : 'graybox');
const source = join(root, 'BLENDER/exports', stage);
const target = join(root, 'public/models/dead-city');
const FILES = { environment: 'environment.glb', machine: 'machine.glb', engineer: 'engineer.glb', underground: 'underground.glb' };
const BUDGET = { bytes: 8 * 1024 * 1024, triangles: 150_000 };

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

function countTriangles(document) {
  let total = 0;
  const instancesFor = new Map();
  for (const node of document.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const batch = node.getExtension('EXT_mesh_gpu_instancing');
    const count = batch ? batch.getAttribute('TRANSLATION')?.getCount() ?? 1 : 1;
    instancesFor.set(mesh, (instancesFor.get(mesh) ?? 0) + count);
  }
  for (const [mesh, count] of instancesFor) {
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      const verts = prim.getAttribute('POSITION')?.getCount() ?? 0;
      total += ((indices ? indices.getCount() : verts) / 3) * count;
    }
  }
  return Math.round(total);
}

await mkdir(target, { recursive: true });
const report = {};
for (const [key, file] of Object.entries(FILES)) {
  const input = join(source, file);
  if (!existsSync(input)) {
    console.warn(`skip ${file}: not found in ${source}`);
    continue;
  }
  const document = await io.read(input);
  await document.transform(
    dedup(),
    instance({ min: 3 }),
    weld(),
    resample(),
    prune({ keepLeaves: true, keepExtras: true }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048], quality: 82 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const output = join(target, file);
  await io.write(output, document);
  const bytes = (await stat(output)).size;
  const triangles = countTriangles(document);
  const nodes = document.getRoot().listNodes().length;
  const animations = document.getRoot().listAnimations().map((a) => a.getName());
  report[key] = { bytes, triangles, nodes, animations };
  console.log(`${file.padEnd(16)} ${(bytes / 1024).toFixed(1).padStart(8)} KB  ${String(triangles).padStart(7)} tris  ${nodes} nodes  [${animations.join(', ')}]`);
}

const totals = Object.values(report).reduce((acc, r) => ({ bytes: acc.bytes + r.bytes, triangles: acc.triangles + r.triangles }), { bytes: 0, triangles: 0 });
console.log(`TOTAL            ${(totals.bytes / 1024).toFixed(1).padStart(8)} KB  ${String(totals.triangles).padStart(7)} tris  (budget ${(BUDGET.bytes / 1048576).toFixed(0)} MB / ${BUDGET.triangles} tris)`);
if (totals.bytes > BUDGET.bytes || totals.triangles > BUDGET.triangles) {
  console.warn('WARNING: over the desktop budget in docs/pipeline.md');
  process.exitCode = 1;
}

const manifestPath = join(target, 'manifest.json');
const previous = existsSync(manifestPath) ? JSON.parse(await readFile(manifestPath, 'utf8')) : {};
const manifest = {
  version: (previous.version ?? 0) + 1,
  stage,
  files: Object.fromEntries(Object.entries(FILES).filter(([key]) => report[key])),
  poster: previous.poster ?? { base: '/fallback/dead-city-poster', widths: [960, 1600, 2560], formats: ['avif', 'webp'], aspect: '16/9' },
  report: { ...report, totals, generatedAt: new Date().toISOString() },
};
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`manifest v${manifest.version} (${stage}) -> ${manifestPath}`);
