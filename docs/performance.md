# Performance — Dead City slice

Measured numbers only. Each row records where and how it was measured. Budgets come from `docs/pipeline.md`.

## The film opening, second cut (2026-12-22)

The home page is now drawn in plain Canvas 2D (`src/components/film/`). The tables further down describe the earlier 3D version, which is no longer mounted.

**All numbers here come from a laptop on battery with energy saver on** (44 % falling to 10 %), drawing on the Intel UHD iGPU at 1440x900 in headless Edge. Below about 20 % the machine throttles so hard that the same build gives 17 fps in one run and 27 fps in the next. They still have to be repeated on mains power.

| What | Before | After | Measured with |
|---|---|---|---|
| Frames per second, per shot (battery 32-44 %) | 14-19 | 88-144 | `scripts/film-speed.mjs` |
| Frames per second, whole film on the built site (battery 12-17 %) | 17 | 27 in one run, 17 in the next | real page, one run each |
| Longest pause in mid-film with sound (dev server) | 2.6 s | none over 120 ms | `scripts/check-music-sync.mjs` |
| Picture against music | median 19 ms, p95 26 ms | median 3 ms, p95 67 ms | same |
| One smoke texture | 578 ms | 52 ms | timed alone |
| Processor time to paint and brush the sets | 2.8 s, night sets left unbrushed | 1.0 s, everything brushed | timed alone |
| Canvas memory while the sets are painted | 644 MB | 277 MB | sum of live canvases |
| Canvas memory after the rehearsal | not measured | 392 MB, then 296 MB once unused drawings are freed | same |
| Longest freeze behind the gate (built site) | 5.9-7.6 s | 1.0-2.3 s | long-task log |
| Click on Enter to first film frame, clicking at once | 2.7 s and 9.3 s (two runs) | 6.4 s and 7.1 s at 10 % battery | same |

What made the difference:
- Characters are redrawn 8-30 times a second and moved on every frame (`cels()` in `stage.ts`), as in hand-drawn animation.
- Smoke is computed on a grid and blended, not worked out for every pixel.
- Brush strokes come from a few repeating sheets (`coat()` in `brush.ts`) in place of 116,000 single strokes.
- Scratch canvases give their memory back at once. Characters that left the stage two seconds ago do too.
- After each step of the preparation the page waits for the graphics card, so work cannot pile up into one long freeze.

Still open: short pauses of about half a second in some runs at very low battery. A browser trace shows them inside the graphics process, with only about 20 ms of drawing in them.

## Assets (manifest v13, graybox stage, 2026-12-20)

`npm run models:optimize -- --stage graybox` (gltf-transform: dedup, prune, weld, instance, meshopt, WebP textures). Since M2 the Blender build joins static meshes per material before export (`common.merge_static`, docs/pipeline.md):

| File | Size | Triangles | Nodes | Clips |
|---|---|---|---|---|
| `environment.glb` | 1,014.6 KB | 26,355 | 104 | — |
| `machine.glb` | 126.1 KB | 3,848 | 13 | `scan` |
| `engineer.glb` | 249.4 KB | 5,328 | 73 | `walk` |
| **Total** | **1,390.1 KB** | **35,531** | | |

M1 (manifest v10) was 1,273.4 KB / 34,894 triangles, with the machine as 67 nodes. The environment grew with the skybridge the opening flies through and the extended walk to the shaft.

Budget: ≤8 MB and ≤150k triangles on desktop; ≤4 MB and ≤60k on mobile. The same files serve both, so the mobile budget is met too.

## Fallback poster (LCP image)

`npm run poster:capture` (Stage 01 WebGL frame, 2560×1440, high tier), then `npm run images:prepare`:

| Width | WebP | AVIF |
|---|---|---|
| 960 | 30.7 KB | 19.8 KB |
| 1600 | 129.3 KB | 57.5 KB |
| 2560 | 574.8 KB | 245.3 KB |

Budget: ≤300 KB WebP for the poster a 1440 px desktop loads (1600w): **met**. The 2560w WebP is over 300 KB because rain streaks and grain compress poorly. It is only served to wide, high-DPR screens in browsers without AVIF; AVIF browsers get the 245 KB file.

## Runtime

`node scripts/measure-scene.mjs http://localhost:3100 1440 900` against the production export (`npx serve out -l 3100`). Headless Microsoft Edge, 1440×900, DPR 1, forced tier per row (`?quality=`), read from the `?debug` overlay after 8 s at each position. **Windows gave the browser the Intel UHD Graphics iGPU (ANGLE D3D11), not the RTX 4050**, so these are integrated-GPU numbers.

### M2 (2026-12-20, after the static merge)

| Tier | Position | fps | Draw calls | Triangles |
|---|---|---|---|---|
| high → medium* | Stage 01 hero frame | 69 | 93 | 44,447 |
| high → medium* | mid-street (50% scrub) | 71 | 84 | 43,939 |
| medium | hero | 68 | 93 | 44,447 |
| medium | mid-street | 71 | 84 | 43,939 |
| low | hero | 88 | 65 | 35,614 |
| low | mid-street | 92 | 60 | 35,294 |

\* On this iGPU the high tier stepped itself down to medium (drei `PerformanceMonitor`) before the readout, so the high rows show medium. M1's run did not step down. M2 adds an always-present reveal light, visible ink outlines, the depth texture for the machine view and the atmosphere driver, so high is heavier than before. The high tier on its own still has to be measured, ideally on the RTX 4050.

Against the budgets:
- **Draw calls: met on low, close on medium.** The hero frame dropped from 224 to 93 on medium and from 145 to 65 on low. The budget is ≤80: low meets it everywhere, and medium is 13 over at the hero frame and 4 over mid-street. Most of what is left is the ink outlines (one extra call per outlined mesh) and the rain, fog and light-cone layers.
- **Frame rate: met on the iGPU** for medium and low (68–92 fps).
- **Triangles: met.** The peak is 44k, under the 150k desktop budget. Low tier peaks at 36k, under the 60k mobile budget.

### Opening stalls and the warm-up (2026-12-21)

`node scripts/check-music-sync.mjs` plays the opening with sound in headless Edge, on the same iGPU. It logs where the picture is against where the music is, and records every main-thread task longer than 120 ms. The opening is music-led, so a stall shows as a skip in the picture.

| Build | Long tasks inside the opening (where) | Picture vs music |
|---|---|---|
| Before the warm-up | 1.2 s at 0.3 s (black); 0.17 s at 4.3 s; 0.87 s at 5.2 s; 0.28 s at 6.4 s (crane); in some runs ~1 s at 14.0 s (scan) | median 3–9 ms, p95 41–60 ms |
| Compile + texture upload only | 0.6 s at 0.1 s; 0.25 s at 4.1 s; 0.38 + 0.29 s at 5.6 s | median 5 ms, p95 61 ms |
| Plus one offscreen draw of everything | 0.6 s at 0.2 s; ~0.77 s at 1.7 s (both black) | median 2–7 ms, p95 6–30 ms |
| Plus the gate waiting for `warm` | none (all cost before the opening starts) | median 4–23 ms, worst 19–32 ms, 81–82 fps |

The remaining cost is about 1.3–2 s of shader work in total, which now happens at the gate. ANGLE on D3D11 finishes some of it on the first draw, which is why compiling alone was not enough. With an instant click the gate shows RECOVERING SIGNAL for 3.8–4.5 s in dev; a visitor who reads the gate first never waits.

### M1 (2026-12-20, before the merge)

| Tier | Position | fps | Draw calls | Triangles |
|---|---|---|---|---|
| high | Stage 01 hero frame | 60 | 364 | 79,050 |
| high | mid-street (50% scrub) | 56 | 161 | 44,406 |
| medium | hero | 94 | 224 | 44,063 |
| medium | mid-street | 80 | 74 | 22,751 |
| low | hero | 94 | 145 | 35,230 |
| low | mid-street | 86 | 64 | 22,066 |

The main causes were the machine shipping as 67 separate nodes (each outlined toon mesh costs a second call) and the high-tier reflector rendering the scene twice.

The pane browser inside the Claude app renders at 1–2 fps (a throttled background page), so no numbers are taken from it.

## Glass and new type (2026-12-24)

Satyam asked for blur instead of dark fades, a different typeface and a less crowded projects section.

- **Panes.** `--glass`, `--glass-bar` and their blurs live in `globals.css`. Without a graphics card (`data-tier='low'`), without `backdrop-filter`, or with `prefers-reduced-transparency`, they turn into solid panels.
- **Behind the Underground, the Forge index and the contact page** lies one 240 × 135 blurred copy of the film's last street (`blurInto` in `film-mount.tsx`). It is drawn once, so that glass costs nothing.
- **Measured** at 1440 × 810 on the charger, 25 to 30 % battery, production build, 144 Hz screen:

| Place | With glass | Every blur off |
| --- | --- | --- |
| Guitar neck | 62 to 73 fps | 82 to 96 fps |
| Project with its glass card | 61 to 73 fps | 95 to 116 fps |
| One project covering the next (full-screen blur) | 49 to 55 fps | 73 to 81 fps |
| Walk through the Dead City (13 % battery) | 54 to 65 fps | 52 to 74 fps |

- **Tried and dropped:** a soft blur behind the name in the hero, first as a CSS filter, then painted by the film. Both cost about 25 fps. A shade that lifts while scrolling does the job.
- On battery saver (12 %) everything runs at 28 fps, with or without glass.

## K-7 everywhere, and a gate that stays awake (2026-12-25)

K-7 now appears in every section, each on a small canvas. Measured against the version online since 2026-12-24 ("before"), both as production builds, same script, one after the other, 1440 × 810, charger, 79 % battery:

| Place | Before | Now |
| --- | --- | --- |
| Walk through the Dead City (three runs of each, longer script for the last two) | 51 to 71 fps | 47 to 76 fps |
| Guitar neck | 107 fps | 97 fps |
| Project index | 92 fps | 132 fps |
| Project with its scene | 89 fps | 127 fps |
| One project covering the next | 38 fps | 41 fps |
| Posters, records, skyline | 102 to 123 fps | 117 to 132 fps |
| Sunrise | 112 fps | 117 fps |

One run each apart from the walk, so differences of ten or fifteen frames mean little. What counts is that nothing got clearly slower.

- **The gate.** Painting the film's sets costs about 1 s of script and 4 to 5 s of waiting for the graphics card. The page used to wait by reading a pixel back, which froze it for up to 1.7 s at a time. It now asks a WebGL fence every few milliseconds (`pause` in `film.ts`). Longest block after the first three seconds: 1.7 s before, about 0.13 s now. The film itself is ready after 7 to 9 s on a first visit, as before.
- **K-7 at the gate** stands on the box at 16 fps until the film is ready, and jumps only after that.
- **Without WebGL** the old way of waiting is still used, so the tests, which switch WebGL off, need up to half a minute for some checks. The deployed version needs the same.
- **The wheel** glides with Lenis 1.3.32 (MIT), for a mouse or trackpad only. Touch, keyboard, links and the scroll bar are the browser's own.
