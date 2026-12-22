# AFTER THE FALL — Final implementation plan (Milestone 1)

Milestone 1 = **foundation + one polished DEAD CITY vertical slice**, built in Blender, exported as GLB, and rendered with React Three Fiber in the real Next.js site. Satyam reviews the visual direction before anything expands.

## Workspace

`C:\Users\satya\PORTFOLIO_V_X`, with `git init` only (no commits, no remote).

| Path | Role |
|---|---|
| `/` (root) | Next.js 16 app (static export) |
| `BLENDER/` | 3D source: `scripts/` (bpy), `dead_city.blend` (working scene), `exports/` (raw GLBs) |
| `BLENDER/Untitled.blend`, `OTHER/` | Left untouched |
| `public/models/dead-city/` | Optimized GLBs used by the site |
| `public/fallback/` | Blender poster renders (AVIF/WebP) |

Other locations:
- `C:\Users\satya\PROJECTS\PORTFOLIO` stays **read-only**: files are copied out and never edited, committed, stashed or reset there.
- The partial `C:\Users\satya\PROJECTS\after-the-fall` left by the stopped scaffold is **deleted permanently**. It holds only a fresh Next.js scaffold and node_modules created in this session.

## Status checks (done)

- **Blender MCP**: connected. Blender 5.3.1, add-on 2.9 (up to date), data sharing **off**.
- **Asset libraries** in the add-on (Poly Haven, Poly Pizza, Sketchfab): currently **off**.
- **Paid MCP features** (generate_3d / generate_image / generate_video / render_cloud): off, and **not used**.
- **Tooling**: Node 24, npm 11, uv 0.12, RTX 4050 6 GB.

## How the work runs in parallel

**Step 0 (Claude, before the lanes):**
- Scaffold Next.js 16 at the root and install **all** dependencies once, so no lane touches `package.json` or the lockfile.
- `git init`.
- Stub mount points: `opening/opening.tsx`, `three/experience-mount.tsx`.
- Write `docs/pipeline.md` with the GLB naming contract and the file-ownership table below.

Then three lanes run at once. Each owns separate files.

### Lane A — Web foundation (background agent)

- Port the verified content from PORTFOLIO.
- Content fixes:
  - add a **ReproCheck** entry, sourced only from its README
  - refresh **GraphQL-Sentinel** from its README and `BENCHMARKS.md` (199 passed)
  - hero line reads "Computer Engineering · Software Developer · AI Systems"
  - `world.ts` holds lore only
- Routes: `/resume` (ATS-friendly, no theme art) + PDF export, vCard, sitemap, robots, SEO metadata, `/credits`, the "SIGNAL LOST" 404.
- Navigation: persistent nav (01–05, Résumé, GitHub, Contact), skip link.
- Sections:
  - **Dead City** HTML (intro + education)
  - **Underground** teaser with the real skill groups
  - plain but real-content stubs for **Forge / Archive / Horizon** so every nav link resolves
- Docs: `docs/IMPLEMENTATION_ROADMAP.md` (phases 01–06, deliverables, acceptance criteria), `docs/claims.md` (every figure → source file).
- Baseline Playwright + axe tests.
- **Owns:**
  - `src/app/**`, `src/content/**`, `src/lib/**`
  - `src/components/{nav,sections,resume}/**`
  - `scripts/{export-resume-pdf,fetch-stats}.mjs`
  - `tests/**`
  - `docs/{IMPLEMENTATION_ROADMAP,claims}.md`

### Lane B — 3D web layer (background agent)

- `<Canvas>` lazy-loaded after first paint (`ssr:false`).
- Quality tiers: DPR, particle counts, effects.
- Pauses when the tab is hidden; under `prefers-reduced-motion`, shows the poster with a "Play intro" button.
- Atmosphere: rain streaks and splashes, fog cards, ash, amber light cones with flicker.
- Post effect: grain, scanlines and VHS, ported from PORTFOLIO's `shaders.ts`, with a CLEAN / VHS toggle.
- Camera rig reading `CAM_*` markers, with a GSAP timeline that drives:
  - **Stage 00 The World → 01 The Last Signal → 02 Archive Activation** (title reveal, SKIP INTRO)
  - scroll scrub
  - pointer parallax
  - the transition into the Underground
- Works against Lane C's graybox GLB, with a built-in placeholder until it lands.
- `?debug` overlay showing fps, draw calls and triangles.
- **Owns:** `src/components/three/**`, `src/components/opening/**`.

### Lane C — World and Blender (Claude, this session; the only Blender MCP client)

1. **Concept (checkpoint):**
   - `docs/art-bible.md` (style, palette, fixed ENGINEER description).
   - Figma The Last Signal at 16:9 with two models, about 2–4 credit calls. **Satyam picks.**
2. **Blockout in Blender**:
   - street, megastructures, machine volume, Engineer proxy
   - `CAM_* / LGT_* / FX_* / HOT_*` markers
   - export a **graybox GLB early** so Lane B can wire the camera and effects
3. **Assets (one confirmation):**
   - A shortlist of CC0 assets, each with filename, source, size and license: vehicles, debris, a rigged walk-cycle character base, an HDRI, concrete/asphalt/rust textures.
   - Satyam confirms once, then they are imported.
   - CC-BY only when clearly better, and credited.
4. **Build:**
   - procedural ruined street and megastructures
   - an **original** tracked autonomous machine
   - THE ENGINEER: CC0 rig plus coat, hair, belt and bag, with a walk cycle
   - toon and painterly materials, baked lighting
4. **Export and fallback:**
   - export, then gltf-transform (meshopt, WebP ≤2K, LOD)
   - poster renders from `CAM_*` for the no-WebGL / reduced-motion fallback
- **Owns:**
  - `BLENDER/**`, `public/models/**`, `public/fallback/**`
  - `scripts/{optimize-models,prepare-images}.mjs`
  - `docs/{art-bible,assets-ledger}.md`

### Integration and verification (Claude, after the lanes)

- Final GLBs in; tune materials, lights and camera against the approved concept; mobile tier and fallbacks.
- Build checks: `typecheck`, `lint`, `build` (static export), `resume:pdf`, `models:optimize` budget report.
- Playwright:
  - content and `<h1>` present with JS disabled
  - keyboard nav and SKIP INTRO
  - reduced motion
  - WebGL disabled
  - `/resume` has no art
  - no horizontal overflow at 320–1920 px
  - axe reports no serious or critical violations
- Browser-pane screenshots at 1440 and 375 px, fps, draw calls and triangles, and Lighthouse. Results are written to `docs/performance.md` **as measured**.
- Report with run instructions. **Checkpoint: Satyam reviews before Phase 03.**

## Budgets (acceptance targets)

| | Desktop (RTX 4050) | Mobile / low tier |
|---|---|---|
| Frame rate | 60 fps @ DPR ≤1.5 | 30+ fps @ DPR 1 |
| Triangles / draw calls | ≤150k / ≤80 | ≤60k (LOD1) |
| Dead City GLB total | ≤8 MB | ≤4 MB |
| Rain particles | ~4k | ≤1k, no reflector, grain-only post |
| Poster (LCP) | ≤300 KB WebP | same |

Web targets: Lighthouse Performance ≥90, Accessibility ≥95, CLS ≤0.1.

## What Satyam does

- **Pick the concept** at checkpoint 1.
- **Confirm the asset shortlist** once.
- Optional: in Blender, go to Edit → Preferences → Add-ons → MCP for Blender and switch on **Poly Haven** and **Poly Pizza** (both CC0). Imports then go straight into Blender; otherwise Claude downloads the confirmed files directly.
- Keep Blender open with the MCP server running. Avoid editing the scene while Claude is driving it.

## Not in this milestone (Phases 03–06)

- Full Underground, Forge, Archive and Horizon environments.
- The three featured dossiers (GraphQL-Sentinel, ARGUS, Hybrid AI NIDS).
- Nine architecture SVG blueprints and the project carousel.
- Remaining environment concept plates.
- Deployment.
