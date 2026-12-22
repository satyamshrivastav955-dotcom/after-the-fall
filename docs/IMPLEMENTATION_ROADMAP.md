# AFTER THE FALL — Implementation roadmap

Six phases. **Milestone 1 = Phase 01 + Phase 02**, followed by Satyam's review before Phase 03 begins.

> **Re-planned 2026-12-20:** Phases 03–05 below are superseded by **`docs/cinematic-expansion.md`**: milestones M2 *The Signal*, M3 *The Line* and M4 *Recovered Records*, with the shaft + train structure, sound and the recurring machine. Phase 06 (Launch) still applies after M4. The sections below are kept for their acceptance criteria, which still hold.
The detailed plan for Milestone 1 is in `docs/IMPLEMENTATION_PLAN.md`; lane ownership and the GLB contract are in `docs/pipeline.md`.

Rules that hold in every phase:
- Facts come only from `src/content/{profile,projects,skills}.ts` and are listed in `docs/claims.md` with their source and hedge.
- Lore comes only from `src/content/world.ts` and is always shown with the IN-UNIVERSE tag.
- The site must work fully without WebGL and without JavaScript. 3D is progressive enhancement.
- Static export only (`output: 'export'`): no server actions, rewrites, headers, proxy or ISR.

---

## Phase 01 — Web foundation (Lane A)

**Deliverables**
- Content ported from PORTFOLIO. ReproCheck added (09), GraphQL-Sentinel refreshed from its README and BENCHMARKS.md, and a `proof` line on every project.
- Root layout: metadata with a title template, JSON-LD `Person`, skip link, persistent keyboard-accessible nav (01–05, Résumé, GitHub, Contact) that collapses on mobile.
- Home sections: 01 Dead City (intro, education), 02 Underground (skill groups as terminal readouts), 03 Forge (nine equal cards), 04 Archive (wins, publications, stats snapshot), 05 Horizon (contact).
- Routes: `/resume/` (ATS-friendly, print stylesheet, no images or canvas), `/satyam-shrivastav.vcf`, `sitemap.xml`, `robots.txt`, `/credits/`, the "SIGNAL LOST" 404.
- Scripts: `resume:pdf`, `stats`.
- Playwright + axe baseline; `docs/claims.md`.

**Depends on:** Step 0 (scaffold, dependencies, ownership table).

**Acceptance**
- `tsc`, `lint` (Lane A files) and `build` pass; every route is emitted as static.
- With JavaScript off: exactly one `<h1>` and all five section headings are present.
- Every nav anchor resolves; external links carry `rel="noopener"`.
- `/resume/` contains no `img` or `canvas`.
- No horizontal overflow at 320, 768, 1440 or 1920 px.
- axe: zero serious or critical violations on `/` and `/resume/`.
- Every Forge card shows the real project name as its heading and a separate IN-UNIVERSE designation.

## Phase 02 — Dead City vertical slice (Lanes B and C)

**Deliverables**
- Blender: ruined street, megastructures, an original tracked machine, THE ENGINEER (CC0 rig plus custom coat), `CAM_* / LGT_* / FX_* / HOT_*` markers. Exported as GLB, optimised with gltf-transform (meshopt, WebP ≤ 2K, LOD).
- Poster renders for the no-WebGL / reduced-motion fallback (`public/fallback/`).
- R3F layer: lazy `<Canvas>` after first paint, quality tiers, rain/fog/ash, amber cones, grain/VHS post with a CLEAN / VHS toggle, camera rig on `CAM_*`, scroll scrub through `#dead-city`, transition into `#underground`, `?debug` overlay.
- Opening: Stage 00 The World → 01 The Last Signal → 02 Archive Activation, SKIP INTRO, the page's only `<h1>`.
- `/credits/` filled from `docs/assets-ledger.md`.

**Depends on:** Phase 01 section ids and `data-scene` hooks (`#dead-city` transparent at ~220vh, `#underground` with `data-scene="underground"`), the GLB naming contract, and Satyam's concept pick plus one asset confirmation.

**Acceptance**
- Budgets in `docs/IMPLEMENTATION_PLAN.md`: 60 fps desktop at DPR ≤ 1.5, 30+ fps on the low tier, ≤ 150k triangles and ≤ 80 draw calls, Dead City GLBs ≤ 8 MB (≤ 4 MB mobile), poster ≤ 300 KB.
- Lighthouse Performance ≥ 90, Accessibility ≥ 95, CLS ≤ 0.1. Figures go into `docs/performance.md` as measured.
- Keyboard: SKIP INTRO is reachable and works; the nav stays focusable while the intro plays.
- Reduced motion shows the poster plus "Play intro". WebGL off shows the poster and leaves content untouched.
- Every third-party asset is in the credits with its licence.

**Checkpoint:** Satyam reviews the slice before Phase 03.

## Phase 03 — Remaining environments

**Deliverables**
- Concept plates, then Blender scenes for 02 The Underground (terminals, workbenches), 03 The Forge (industrial workshop), 04 The Archive and 05 The Last Horizon (the road out).
- Camera-path continuity across all five locations, with per-location fallbacks and posters.
- Section layouts upgraded from the solid void/teal panels to scene-backed layouts where the scene supports legibility.

**Depends on:** Phase 02 pipeline (export, optimise, camera rig, tiers) and Satyam's approval of the slice.

**Acceptance**
- Each location keeps Phase 02's budgets on its own and while transitioning.
- Text contrast passes axe over every scene and poster.
- The no-WebGL path still reads as a complete site.

## Phase 04 — Project depth

**Deliverables**
- Three featured dossiers (GraphQL-Sentinel, ARGUS, Hybrid AI NIDS) at `/projects/<id>/`, built from the existing evidence, decisions and limitations fields.
- Nine architecture blueprints as accessible SVG (text alternatives, no rasterised text).
- A Forge carousel / inspection view, with the nine-card grid kept as the no-JS baseline.
- Project media re-added to `src/content/media.ts` only together with the files themselves, keeping their hedged captions.
- Forge cards and résumé gain dossier links once the pages exist.

**Depends on:** Phase 01 content model, the Phase 03 Forge environment (for the carousel), and the CallShield question in `docs/claims.md` being settled.

**Acceptance**
- Every figure in a dossier appears in `docs/claims.md` with source and hedge.
- Blueprints pass axe; each has a text description equivalent to the diagram.
- Dossiers work without WebGL and are listed in the sitemap.

## Phase 05 — Polish and hardening

**Deliverables**
- Motion pass (GSAP timelines, reduced-motion variants), sound off by default if sound is added at all.
- Cross-device QA: Android mid-range, iOS Safari, low-memory devices, 200% zoom, Windows High Contrast.
- Performance pass against the budgets; image and GLB re-optimisation.
- Test expansion: keyboard path through the intro, reduced motion, WebGL-off screenshots, visual baselines.

**Depends on:** Phases 02–04 feature-complete.

**Acceptance**
- All Playwright suites green on desktop and Pixel 7; axe zero serious/critical on every route.
- Lighthouse targets met on the production build, recorded in `docs/performance.md`.

## Phase 06 — Launch

**Deliverables**
- `profile.siteUrl` set, which turns on canonicals, sitemap URLs, the résumé QR code and share metadata.
- An OG image (rendered from a Blender poster) once a production origin exists.
- `npm run stats` refresh and `npm run resume:pdf`; `profile.resume` pointed at `/resume.pdf`.
- Hosting for the static `out/` directory (provider chosen by Satyam), plus a remote repository if Satyam wants one.

**Depends on:** Satyam's decisions on domain, host and repository. Nothing is pushed or deployed without Satyam's go-ahead.

**Acceptance**
- The production URL serves every route; `sitemap.xml` lists only real pages; `robots.txt` points at it.
- The résumé PDF matches `/resume/`.
- Final claims review: every on-site figure re-checked against `docs/claims.md`.

---

## Milestone 1 status

| Phase | Status | Notes |
|---|---|---|
| 01 Web foundation | **Done (Lane A)** | All Phase 01 deliverables are in place. Test results are in the Lane A report. The only open items are content decisions in `docs/claims.md` (CallShield, DOIs, siteUrl). |
| 02 Dead City slice | In progress (Lanes B and C) | Tracked in `docs/pipeline.md`, `docs/art-bible.md`, `docs/assets-ledger.md` and `docs/performance.md`. |
| 03–06 | Not started | Starts after Satyam's review of Milestone 1. |
