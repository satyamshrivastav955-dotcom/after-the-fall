# AFTER THE FALL — Cinematic expansion (development spec, draft 1)

This spec replaces the original Phases 03–05 plan in `docs/IMPLEMENTATION_ROADMAP.md`. Its source is Satyam's idea session on 2026-12-20 (the brief is in `docs/portfolio-brief.md`). Nothing in it is built yet. Every milestone ends with a visual checkpoint before the next one starts.


> **Direction change, 2026-12-22.** Satyam rejected the Blender station, room and guitar. The train, station and Forge plans below (M3a–M3c) are superseded and parked; `underground.glb` stays in the repo but the site does not load it. What replaced them, all built in the browser:
>
> | Section | Idea | Code |
> |---|---|---|
> | 02 Underground | A guitar neck played by the scroll. Every skill is a note; the music runs only while the page moves. | `components/strings/` |
> | 03 Forge | An index, then nine full-screen chapters, each with its own colours and a live scene. Every scene is captioned as an illustration and shows no figures. | `components/live/works.tsx`, `scenes-a.ts`, `scenes-b.ts`, `app/works.css` |
> | 04 Archive | Wins as gig posters, publications as a crate of records, GitHub contributions as a skyline (one tower per week, one lit window per contribution). | `components/live/reel.tsx`, `city.tsx`, `app/finale.css` |
> | 05 Last Horizon | Contact links on six strings that can be plucked, then the same city at sunrise. | `components/live/strings.tsx`, `city.tsx` |
>
> Plain HTML is always the default layout; the moving one switches on with `data-live="true"` and stays off for reduced motion and without JavaScript. QA: `scripts/shoot-many.mjs`, `scripts/check-neck-sound.mjs`.

> **The film, 2026-12-22.** Satyam also dropped the 3D opening. The opening and the Dead City are now one hand-drawn animation on a 2D canvas (`components/film/`), and the 3D street (`components/three/scene/`) is no longer mounted. He loved the first cut and asked for more realism, French-animation looks and movement like the game Vector. This is the second cut. His reference images set light, texture and staging only; every picture on the site is drawn by our own code, and nothing was traced or copied.
>
> | Seconds (`INTRO` in `three/config.ts`) | Shot | Code |
> |---|---|---|
> | 0–7.96 | A phone, "Accept all", a wall of screens that open their eyes, out of the window, the city turns red | `prologue.ts` `pullBack`, `watchers.ts` |
> | 7.96–10.61 | Everybody runs, including the furniture | `prologue.ts` `street` |
> | 10.61–13.27 | The machine climbs out of the fire and checks the manual | `beast.ts` `rise` |
> | 13.27–18.57 | Over the roofs with K-7: vault, slide, the long jump, the landing | `chase.ts` |
> | 18.57–20.25 | Its eye, and the lights go out | `prologue.ts` `eye` |
> | 20.25–22.85 | Rain, a red moon, one person, K-7 dead on the road | `night.ts` `silence` |
> | 22.85–25.71 | One lamp, one bench: K-7 is repaired | `prologue.ts` `workshop` |
> | 25.71–28.57 | On the pole with the crows; the name | `night.ts` `entrance` |
> | 28.57– | The road. From here the scroll walks: morning, rain at the red light, a golden afternoon, dusk at the stairs | `walk.ts`, `ruins.ts` |
>
> How it is made: `stage.ts` (light buffer, bloom, rim light, and `cels`: each character gets 8–30 new drawings a second while the camera moves on every frame), `body.ts` (one skeleton, recorded run/walk/roll from the CC0 Worker, key poses, cloth), `brush.ts` (brush strokes over every set). The film is fiction and marked IN-UNIVERSE; the facts next to it are real. The first cut is kept in `BLENDER/exports/film-v1/`. QA: `scripts/film-frames.mjs` (stills), `film-speed.mjs` (frames per second for every shot), `film-cost.mjs` (what a shot spends its time on), `shoot-film.mjs` (the real page), `check-music-sync.mjs`.

## Decisions (2026-12-20)

| Question | Decision |
|---|---|
| Visual style | **Stylized 3D with real light.** Cel-shaded characters, painted textures and skies, plus realistic rain, wet reflections, fog and light beams. This is the 90s anime film-background look the Dead City already has. No photoreal surfaces. |
| Ambition | **Cinematic + light exploration.** A handful of signature sequences, plus optional places to explore (the Engineer's room, later a map) that never hide the real content. Not a game, not a film you must sit through. |
| Sound | **Satyam supplies the music as audio files he has the rights to** (in `public/audio/`), plus ambience for each location. Songs he loves but doesn't own appear through **Spotify's official embed player** (click to load) in the Engineer's room. No Spotify API key goes into the site; a static site would expose it. |
| Structure | **Mixed.** The built shaft drop takes the Engineer from the Dead City into the Underground, which holds an abandoned station. A train then carries him to the Forge, the Archive and the Last Horizon. The next location loads during each ride. The menu still jumps anywhere. |

## The story spine

The visitor follows a mysterious Engineer through an abandoned world and discovers who he is and what he builds along the way. Three threads run through every chapter:

1. **The world comes back to life.** Cold teal rain becomes blue fluorescent light underground, then orange sparks, then dusty amber sunlight, and finally a clear golden sunset. The rain stops and the clouds break. At the end, the city's lights come back on.
2. **The machine is a recurring character.** It wakes up and scans the visitor in the Dead City. Its view of the world becomes the way into the skills. In the Forge it is being repaired. On the Last Horizon it stands down for good.
3. **Every discovery is real.** The fiction carries the content but never replaces it. Fictional labels are tagged IN-UNIVERSE. Every project, award and paper is shown with its real name, date and source, exactly as `docs/claims.md` lists it.

## Chapter by chapter

### 0 · Entry
- The first screen offers **ENTER WITH SOUND / ENTER SILENTLY**, with SKIP INTRO and the Résumé link visible. Browsers block sound until the visitor clicks, so this click is also what unlocks audio.
- The full opening plays once. Return visits go straight to the Dead City, with "Replay intro" in the corner.
- Without JavaScript or WebGL, and with reduced motion, the page shows the poster and all the content, as now.

### 1 · Opening re-cut (replaces Stage 00 / 01; target 15–20 s, skippable at any point)
1. Black screen, a faint electrical hum.
2. A distant mechanical sound.
3. The music cue starts (Satyam's track).
4. The camera travels over the ruined city (the existing `CAM_world` crane, reworked).
5. The giant machine is revealed.
6. The Engineer walks into frame. The camera slowly approaches him, and his name appears with the music. The `<h1>` is in the HTML from the first paint, as now.
7. The camera passes through a broken window into the Dead City. There is no loading screen between the film and the site.

Build note: if the city flyover looks better pre-rendered, Blender renders it to video (it encodes AV1/H.264 itself), and the video's last frame matches the live 3D camera so the hand-off is invisible. The decision is made by comparing quality and file size, not by default.

### 2 · Character reveal (replaces Stage 02 "Archive Activation")
- **Sequence:** a scanner beam sweeps the Engineer; blackout; an enormous amber energy pulse lights the whole street; his silhouette, backlit. Generic backlit-aura visual language only, no Sentry/Marvel design.
- **Card, tagged IN-UNIVERSE:**
  - `SUBJECT: SATYAM SHRIVASTAV`
  - `CLASSIFICATION: ENGINEER`
  - `THREAT LEVEL: UNKNOWN`
  - `BUILD CAPABILITY: UNDER EVALUATION`
- **The joke:** the last line hands off to the real, plain introduction. The humour is the contrast between the dramatic card and the ordinary introduction.

### 3 · The Dead City (rainy teal; existing scene)
- **The machine wakes up** as the visitor scrolls. Its sensor activates, the head slowly turns, the amber lights come on and the ground shakes slightly. The Engineer stops. The machine scans *the visitor*: `UNREGISTERED OPERATOR DETECTED`. Then it returns to standby.
- **The content stays as it is:** introduction, How I work, Education.

### 4 · Machine view → the Underground's skills
- The scan becomes the machine's own view of the world: wireframe geometry, detection boxes, tracking markers and identification labels. That interface then turns into the skills readout.
- A line connects it to the real work: "The real system behind this idea: ARGUS", linking to its card.
- **No invented numbers.** Labels are in-universe; there are no fake confidence scores or accuracy figures.

### 5 · The Underground (electric blue)
- The shaft drop arrives in a hidden settlement: terminals, workbenches, an abandoned **station**. Rain is muffled overhead. The skill groups sit on the terminals.
- **The Engineer's room** is just off the platform: a window over the city and a desk. Each object leads somewhere real:

| Object | Opens | Needs from Satyam |
|---|---|---|
| Laptop | GitHub profile and activity | — |
| Research papers | The five publications | DOIs for the four without one |
| Notebook | Short personal notes | The notes themselves |
| Cassette / radio | The music he listens to (Spotify embed, click to load) and his own tracks | Playlist link, tracks |
| Photo frame | One real memory or achievement | Photo + caption |
| Guitar, headphones, coffee | Only if they are true to him | Confirmation |

- This fills the empty Interests section with real content.

### 6 · Train → The Forge (burnt orange)
- The Engineer boards at the Underground station. A destination board shows `01 — DEAD CITY … 05 — LAST HORIZON`, and the scenery changes outside the window. The next location streams in during the ride.
- **The Forge** is an industrial workshop with sparks and smoke. **The machine from the Dead City is here, being repaired.**
- **Projects:** each project's blueprint draws itself as a wireframe and then assembles into a solid object (an upgrade of the planned Phase 04 diagrams). The nine cards and the three featured dossiers (ARGUS, GraphQL-Sentinel, Hybrid AI NIDS) stay readable as plain HTML.
- **Signature transition:** welding sparks become particles and re-form into the section's typography.

### 7 · Train → The Archive (vintage amber)
- Warm lamps and dusty sunlight; the rain has stopped.
- **Memory fragments:** painted stills with slow camera pans (the 90s anime technique), Freestyle ink lines and film grain. Only real events, each labelled "illustration of a real event" with the date and source:
  - Winner, Coimbatore Innovation Hackathon 2026 (ARGUS)
  - Winner, 1st rank, NewGen AI track, IKIGAI 2026, Indore (antAI)
  - The published papers
- **Signature transition:** a dive into a puddle's reflection opens a memory.

### 8 · Train → The Last Horizon (golden sunset)
- The end of the line: contact details, the résumé and the links.
- **Power restoration:** looking back, the city's buildings light up again and the clouds break. The machine stands down.

## M2 as built (2026-12-20)

Where the build differs from the plan above, or adds to it:
- **Opening, 21.13 s, cut to the music (2026-12-21).** The crane flies through the skybridge's broken window *during* the flyover, before the machine reveal. Every beat sits on the opening track's grid (`INTRO` in `src/components/three/config.ts`, the grids in `src/content/audio.ts`):
  - **0–2.65 s:** black. The hi-hat count-in ticks and a status line appears on each hat.
  - **2.65 s:** the first riff chord. The picture slams in and the crane begins. The window crossing (about 7.6–8.4 s) straddles the downbeat at 7.96 s.
  - **10.61 s:** the machine and SIGNAL DETECTED, on the bar. The name rises a beat later and the tagline a beat after that.
  - **13.27 s:** the scan, on the next riff cycle.
  - **14.6 s:** blackout, and the opening track **tape-stops**: playback rate 1 → 0.1 over 0.6 s with the pitch dropping. Half a second of silence follows.
  - **15.45 s:** the pulse. The reveal track's bar-2 kick lands on it; its riff comes in under the backlit silhouette, and bar 3 lands on the IN-UNIVERSE card (18.31 s).
  - **19.72–20.8 s:** the light returns. The reveal track plays on into the Dead City.
  - **The music is the clock.** While a track the opening started is playing (and through the silent gap, on the audio clock), the timeline follows the track instead of its own clock, so a late start or a dropped frame never moves a cut off its beat. Measured with `node scripts/check-music-sync.mjs` (headless Edge, 81 fps): the picture stays within 19–32 ms of the music for the whole opening.
- **Music director** (`src/components/audio/engine.ts`). It decides which track plays from the story state alone: the opening track until the blackout, then the reveal track. After the opening, scroll decides: the Dead City track, or the Underground track once the shaft passes 0.62 (back below 0.5). Each track keeps its place when it fades out and resumes there. The mix follows the story:
  - ducked while the machine wakes;
  - low-passed "through the machine" in its vision;
  - muffled and echoing down the shaft;
  - the Underground track opens up as the visitor arrives.

  A skipped intro or a return visit brings the Dead City track in at its riff. Sound off pauses everything, and sound on resumes.
- **Warm-up.** When the world mounts, every texture is uploaded, every shader compiled, and the whole scene drawn once offscreen (`fx/warmup.tsx`). Before this the crane stalled for up to 0.9 s as new streets came into view. If Enter is clicked before the warm-up has finished, the gate shows RECOVERING SIGNAL and rolls the opening once it has (at most 7 s). In the worst case, a click the instant the gate appears, that took 3.8–4.5 s in dev.
- **Entry gate.** It is shown on a first visit only: never with reduced motion, never without JavaScript, never on return visits in the same session. Escape, scrolling or SKIP INTRO skip it at any moment, including before the animation library has loaded. Ambience and cues are synthesised in the browser (rain, hum, machine, cues, and a pad when there is no opening track). Music comes from `src/content/audio.ts` (see Music below).
- **Machine wake** (street scroll 0.20–0.48). The camera and the Engineer hold. The sensor powers up and the head turns toward the camera, which looks up, with a short ground shake. A scan band sweeps down, UNREGISTERED OPERATOR DETECTED appears, and the machine returns to standby.
- **Machine view** (street 0.90 onwards, through the shaft):
  - The look is wireframe line art from the depth buffer, with a weaker luminance edge, over a dark cold image.
  - The HUD has detection boxes for the operator and the abandoned vehicles, with in-universe labels only.
  - The Engineer leads the camera to the maintenance shaft and climbs down the ladder. The feed loses him (VISUAL LOST // TARGET ENTERED SUBLEVEL) and fades into the Underground's skills readout, which links to ARGUS.
- **Weather and light.** Presets for the Dead City, the far street and the sublevel are blended by scroll. The reveal's blackout and pulse run through the same exposure.

## Set pieces for every chapter (Satyam, 2026-12-20)

Satyam's direction: **the same effort from the first screen to the last.** No chapter may be a plain section with a background. Each one gets at least one signature transition or set piece, built and checked as carefully as the opening. His ideas, placed where each one tells part of the story:

| Idea | Where | What it does |
|---|---|---|
| Massive mechanical doors | Shaft bottom → **Underground** | It replaces M2's fade to black. The Engineer reaches the bottom of the ladder, and blast doors grind open onto the station as the Underground loads. |
| Guitar, multilayer scroll | **Underground**, the Engineer's room | A guitar on the stand comes apart in layers as you scroll (body, pickups, strings, wiring). Each layer carries one real fact about him, then it reassembles. Sound: his own playing if he records it. |
| Flying camera (drone) | **Train rides** between locations | Between stations the camera leaves the train and flies between towers to the next location, which streams in on the way. |
| Welding transition | **Forge** entrance | Sparks from the machine under repair fill the screen, become particles and reform into the Forge's heading and project names. |
| Mechanical eye | **Forge** project dossiers | K-7's lens (the same eye that scanned him) fills the screen and opens as a circular portal into a project's inspection view, for ARGUS, GraphQL-Sentinel and Hybrid AI NIDS. |
| Blueprint materialization | **Forge** featured projects | A project starts as the M2 wireframe and assembles into a rendered object. The wireframe shader is already built. |
| Reflection transition | **Archive** → **Last Horizon** | The camera dives into a puddle, and the sunset sky in the reflection becomes the Last Horizon. |
| Power restoration | Whole site, finale at **Last Horizon** | Every skill group, project and record the visitor passes switches a block of the city back on (the atmosphere system's `windows` channel). At the Last Horizon the whole skyline is lit. |

**Music.** Satyam wants *Back in Black* on the opening and *Do I Wanna Know?* on the reveal (the aura moment). *Loser* (Tame Impala) is on the Underground for now. All three are commercial recordings, so the site cannot host them.

Since 2026-12-21 they are used as **local temp tracks**. Satyam: "use the music … till then use it"; he sorts the music out before any deploy.
- `npm run dev` copies them from the repo root into `public/audio/temp/`. Both locations are gitignored.
- The temp list in `src/content/audio.ts` only exists under `next dev`.
- `postbuild` deletes `out/audio/temp` and fails the build if any MP3 is left in `out/`.

Before deploying, replace each temp entry with one of these:
- **A cleared track.** His own recording, or a licence that allows hosting. Re-measure its beat grid and adjust `start`; `INTRO` only needs changing if the tempo differs.
- **The Spotify embed.** A click-to-load player plays the real track.

## M3 · The Line — build order (2026-12-21)

M3 runs as three stages. Each stage ends in a checkpoint with Satyam, and each is held to the opening's standard: a set piece, sound, music, HTML equivalents and measured performance.

| Stage | What | Lanes | Checkpoint |
|---|---|---|---|
| **M3a · Underground** | **Blockout** (`BLENDER/scripts/build_underground.py` → `underground.glb`, streamed while the visitor is in the street): shaft bottom → service hatch → corridor → blast doors → station hall with the platform, five skill terminals, workbenches, the track trench and a parked car, plus a lit doorway into the Engineer's room. **Web:** the shaft continues down the ladder; the Engineer pulls the door lever; the doors grind open (the wheel turns, then the leaves part, with sound) and the camera enters the hall. The skills readout moves onto the terminals (HTML stays the source). The Underground music zone (already wired) and an ambience of hum and drips. **The Engineer's room:** the guitar exploded-layers sequence, with one real fact per layer. | C: Blender. B: streaming, door, camera, HUD. A: terminal and room copy | Satyam reviews the station, the doors and the room |
| **M3b · The train** | The parked car becomes the train. A destination board shows `01 DEAD CITY … 05 LAST HORIZON`. The ride streams the next location; the drone camera leaves the train between towers. | C + B | Satyam reviews the ride |
| **M3c · The Forge** | The machine under repair; the welding-spark transition into the headings; mechanical-eye dossiers for ARGUS, GraphQL-Sentinel and Hybrid AI NIDS; blueprint materialization for the projects. Power restoration starts counting. | C + B + A | Satyam reviews the Forge |

**Underground layout** (Blender metres, z up, street at z 0; the shaft is at x −8.5, y 56, floor z −11.95):
- Corridor: x −7.4…−4, y 55…57.
- Vestibule: x −4…−0.6, y 51.5…60.5, 6.4 m tall.
- Blast doors: in the wall at x 0, opening y 52.5…59.5, 5.45 m tall. Leaves `DOOR_leaf_L/R` slide 3.6 m into wall pockets; the `DOOR_wheel` lock sits on the left leaf.
- Hall: x 0.6…19.5, y 30…100, ceiling z −3.
- Platform: x 0.6…13. Trench: x 13…19.5, floor z −13.35. Tunnel portals at both ends.
- Terminals: x ≈ 2.2, y 60 / 66.5 / 73 / 79.5 / 86, one per skill group in `src/content/skills.ts` order. Markers `HOT_terminal_<id>`.
- Engineer's room: doorway y 92.5…94.5 in the west wall; room x −6…0.25, y 89…98 (its wall stops 0.35 m short of the hall's, so no faces coincide).
- Camera keys: `CAM_under_*` (shaft → doors → hall) and `CAM_platform_*` (along the terminals to the room). The Engineer's route is `PATH_under_*`.

**Lighting.** Albedo × light is baked per vertex into `Col` / COLOR_0 on subdivided surfaces, from every fluorescent fixture, work lamp, screen and hazard lamp, each confined to its own space. All the static geometry therefore draws unlit with one material. Fluorescent tubes, screens and lamps are `M_emit_*`, so they can flicker.
- The fluorescents hang on rods 6.5 m above the platform and shine downward only, so the floor and the lower walls take the light while the vault, soot-darkened, stays near black. About 30 % of the tubes are dead.
- Amber emergency lamps light the shaft walls on the way down, and one over the hatch marks the bottom. Amber lamps also sit over both tunnel portals.
- The Blender previews (`BLENDER/tools/preview.py -- under`) render with the Standard view transform, because the web canvas is `flat` (no tone mapping): what the preview shows is what the browser draws, before fog.

**M3a blockout status (2026-12-21):** 51,332 triangles, 230 KB optimized, 60 baked lights. Totals across all GLBs: 1.62 MB, 86,887 triangles. Camera clearance: `under` 0.51 m, `platform` 1.58 m. `CAM_under_06` = `CAM_platform_00` is a crane up and back that shows the whole station, with the car waiting at the far end. Previews: `BLENDER/exports/previews/under/`.

**Needed from Satyam for M3a:** the guitar is confirmed by his request. Still needed: which other room objects are true to him (headphones, notebook, photo), and one real fact per guitar layer, or approval to draw them from his existing project and skill records.

## Palettes

The Dead City keeps its approved palette. The other locations take the proposed identities, and all text must pass contrast checks over every scene and poster.

| Location | Palette |
|---|---|
| Dead City (approved) | Void `#101B22` · Teal `#174451` · Steel `#456C78` · Amber `#C18D4F` · Dust `#D8D0BD` |
| Underground | `#172B42` · `#477B9B` · `#A9C6DC` |
| Forge | `#38241C` · `#C16B35` · `#F2C08A` |
| Archive | `#42382B` · `#BA945B` · `#F1D8A9` |
| Last Horizon | `#493B32` · `#D58C56` · `#FFE2B6` |

One lighting and weather system drives all of this from scroll: sky colour, fog, rain amount, sun angle and window lights, with a preset for each location blended in between.

## Sound

- **Off until the visitor chooses "enter with sound".** A persistent mute toggle, and the choice is remembered.
- **Ambience per location:** Dead City rain and machinery; Underground hum and dripping water; Forge welding and hammering; Archive wind and paper; Last Horizon wind and distant birds. Sources are CC0 (each download confirmed first) or recorded.
- **Music:** Satyam's files in `public/audio/`. For each file he provides the title, who made or performs it, and the licence (or "my own recording"). Each one is added to `docs/assets-ledger.md` and `/credits`. Commercial recordings he doesn't hold rights to can't be hosted; those go through the Spotify embed instead.
- **Spotify embed:** Spotify's official player, loaded only when clicked, since it sets Spotify's cookies. Logged-in Spotify users hear full tracks; everyone else gets previews. No API key.
- **Playback:** a small Web Audio mixer crossfades the ambience between locations and ducks it under the music. Encoded as Opus/AAC, streamed rather than preloaded.

## Recruiter safeguards (unchanged rules)

- The menu, SKIP INTRO and the Résumé link are always reachable; nothing important exists only inside 3D.
- Every sequence has an HTML equivalent; reduced motion gets posters and text.
- Return visits skip the full opening.
- Every on-site claim appears in `docs/claims.md`.

## Performance plan

- **First:** fix the Dead City's draw calls (364 at the hero frame against a budget of 80). Join the machine's static parts and the street props by material in Blender, then re-measure.
- **Then:** each location ships as its own set of GLBs, loaded during the shaft drop or the train ride. Only the current location and the next one are in memory.
- **Budgets per location:** ≤150k triangles, ≤80 draw calls, ≤8 MB desktop / ≤4 MB mobile.
- **Pre-rendered video** is used only where it clearly beats real-time rendering, with a matched last frame.
- **Measure** every milestone on the RTX 4050 and the integrated GPU with `scripts/measure-scene.mjs`.

## Milestones

| Milestone | Contents | Checkpoint |
|---|---|---|
| **M2 · The Signal** | Draw-call fix; entry gate + sound system; opening re-cut; character reveal; the machine wakes up; machine-view hand-off; the weather/light system (Dead City preset first) | Satyam reviews the new opening and the machine's awakening |
| **M3 · The Line** | Blast doors into the Underground; Underground scene + station + Engineer's room with the guitar sequence; the train, destination board and drone flights; per-location streaming; the Forge with the machine under repair, the welding transition, the mechanical-eye dossiers and blueprint materialization; power restoration starts counting | Satyam reviews the Underground, the train and the Forge |
| **M4 · Recovered Records** | Archive + memory fragments; the puddle-reflection dive; Last Horizon with the city fully restored; final sound and performance pass | Final review, then launch (old Phase 06) |
| **Later** | Illustrated world map; true hand-drawn 2D segments (needs an artist) | — |

## What Satyam provides

1. Music files in `public/audio/`, with title, performer and licence (or "own recording") for each.
2. A Spotify playlist or track links for the cassette (optional).
3. Real content for the room: short notes, one photo with a caption, confirmation of which objects are true to him (guitar, headphones and so on).
4. Dates and details for the memory fragments, and the DOIs for the four papers without one.
5. The CallShield / antAI reconciliation (open in `docs/claims.md`).
