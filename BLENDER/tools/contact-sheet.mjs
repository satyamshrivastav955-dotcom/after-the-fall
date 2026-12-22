// node BLENDER/tools/contact-sheet.mjs out.png cols a.png b.png ...  (tiles images left-to-right, top-to-bottom)
import sharp from 'sharp';
const [out, colsArg, ...files] = process.argv.slice(2);
const cols = Number(colsArg);
const metas = await Promise.all(files.map((f) => sharp(f).metadata()));
const w = Math.max(...metas.map((m) => m.width)), h = Math.max(...metas.map((m) => m.height));
const rows = Math.ceil(files.length / cols);
await sharp({ create: { width: w * cols, height: h * rows, channels: 3, background: '#101b22' } })
  .composite(files.map((f, i) => ({ input: f, left: (i % cols) * w, top: Math.floor(i / cols) * h })))
  .png().toFile(out);
console.log('sheet', out, `${w * cols}x${h * rows}`);
