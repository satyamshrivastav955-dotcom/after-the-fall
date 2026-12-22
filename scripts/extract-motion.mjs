/**
 * Samples clips of the CC0 Quaternius Worker rig into side-view joint angles for the film's own characters
 * (src/components/film/body.ts). Only the movement is used, none of the model.
 *   node scripts/extract-motion.mjs [--print]
 * Angles are radians: limbs from straight down, positive forward; spine and head from straight up, positive forward.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const SOURCE = 'BLENDER/assets/third_party/quaternius_worker/quaternius_worker.glb';
const CLIPS = { run: ['Run', 20], walk: ['Walk', 24], roll: ['Roll', 24], idle: ['Idle', 10] };
globalThis.self ??= globalThis;
const bytes = readFileSync(SOURCE);
const gltf = await new Promise((ok, no) => new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '', ok, no));
const root = gltf.scene;
const mixer = new THREE.AnimationMixer(root);
const bone = {}; root.traverse((o) => { bone[o.name] ??= o; });
const name = (n) => bone[n] ?? bone[n.replace('.', '')] ?? (() => { throw new Error(`no bone ${n}: ${Object.keys(bone).slice(0, 40)}`); })();
const v = new THREE.Vector3();
// Facing +Z, so screen x is z, and the side towards the viewer is the character's right.
const at = (n) => { name(n).getWorldPosition(v); return [v.z, v.y, v.x]; };
/** Where a bone points, as an angle from straight down. */
const q = new THREE.Quaternion();
const points = (n) => { name(n).getWorldQuaternion(q); v.set(0, 1, 0).applyQuaternion(q); return Math.atan2(v.z, -v.y); };
const down = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1]);
const up = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const out = {};
for (const [key, [clipName, n]] of Object.entries(CLIPS)) {
  const clip = gltf.animations.find((a) => a.name.endsWith(`|${clipName}`));
  mixer.stopAllAction(); const action = mixer.clipAction(clip); action.reset().play();
  const frames = [];
  for (let i = 0; i < n; i += 1) {
    mixer.setTime((clip.duration * i) / n); root.updateMatrixWorld(true);
    const hips = at('Hips'); const [ll, lr] = [at('UpperLeg.L'), at('UpperLeg.R')];
    const torso = at('Torso'); const neck = at('Neck'); const head = at('Head');
    const limb = (s) => { const [hip, knee, ankle] = [`UpperLeg.${s}`, `LowerLeg.${s}`, `Foot.${s}`].map(at); return { hip, knee, ankle, foot: points(`Foot.${s}`) }; };
    const arm = (s) => { const [sh, el, wr] = [`UpperArm.${s}`, `LowerArm.${s}`, `Wrist.${s}`].map(at); return { sh, el, wr }; };
    const [L, R, A, B] = [limb('L'), limb('R'), arm('L'), arm('R')];
    const leg = Math.hypot(...[0, 1, 2].map((k) => R.hip[k] - R.knee[k])) + Math.hypot(...[0, 1, 2].map((k) => R.knee[k] - R.ankle[k]));
    const mid = [(ll[0] + lr[0]) / 2, (ll[1] + lr[1]) / 2];
    frames.push({ hips: [hips[0], hips[1]], leg, low: Math.min(L.ankle[1], R.ankle[1]),
      // near = right side
      v: [up(mid, torso), up(torso, neck), up(neck, head), (B.sh[0] - A.sh[0]) / leg, (R.hip[0] - L.hip[0]) / leg,
        down(B.sh, B.el), down(B.el, B.wr), down(A.sh, A.el), down(A.el, A.wr),
        down(R.hip, R.knee), down(R.knee, R.ankle), R.foot, down(L.hip, L.knee), down(L.knee, L.ankle), L.foot] });
  }
  // Unwrap, and turn the feet's height into time in the air.
  const base = Math.min(...frames.map((f) => f.low));
  const rows = frames.map((f) => [Math.max(0, (f.low - base) / f.leg), ...f.v]);
  for (let k = 1; k < rows[0].length; k += 1) for (let i = 1; i < rows.length; i += 1) { while (rows[i][k] - rows[i - 1][k] > Math.PI) rows[i][k] -= Math.PI * 2; while (rows[i][k] - rows[i - 1][k] < -Math.PI) rows[i][k] += Math.PI * 2; }
  out[key] = { seconds: +clip.duration.toFixed(3), rows: rows.map((r) => r.map((x) => +x.toFixed(3))) };
}
if (process.argv.includes('--print')) for (const [k, c] of Object.entries(out)) { console.log(k, c.seconds); for (const r of c.rows) console.log(r.map((x) => x.toFixed(2).padStart(6)).join(' ')); }
const body = Object.entries(out).map(([k, c]) => `  ${k}: { seconds: ${c.seconds}, rows: [\n${c.rows.map((r) => `    [${r.join(', ')}],`).join('\n')}\n  ] },`).join('\n');
writeFileSync('src/components/film/motion-data.ts', `/**
 * Made by scripts/extract-motion.mjs from the CC0 Quaternius "Worker" rig (docs/assets-ledger.md). Do not edit.
 * Each row: air, spine, chest, head, shoulder twist, hip twist, near arm (upper, lower), far arm (upper, lower),
 * near leg (thigh, shin, foot), far leg (thigh, shin, foot). Radians; twists and air in leg lengths.
 */
export const CLIPS = {
${body}
} as const;
`);
console.log('written', JSON.stringify(out).length, 'bytes');
