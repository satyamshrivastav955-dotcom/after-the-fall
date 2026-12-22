# Pipeline and lane contract

This is the shared contract between the three lanes. Change it only by agreement, and record the change here.

## File ownership

| Owner | Paths |
|---|---|
| **Step 0 (done)** | `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `.gitignore`. **No lane edits these.** If a dependency is missing, report it instead of installing it. |
| **Lane A — web foundation** | `src/app/**` (including `globals.css`, `layout.tsx`, `page.tsx`), `src/content/**`, `src/lib/**`, `src/components/{nav,sections,resume,ui}/**`, `scripts/{export-resume-pdf,fetch-stats}.mjs`, `tests/**`, `playwright.config.ts`, `docs/{IMPLEMENTATION_ROADMAP,claims}.md`, `.claude/launch.json` |
| **Lane B — 3D web layer** | `src/components/three/**`, `src/components/opening/**`, `src/components/audio/**`, `scripts/{music-temp,check-music-sync}.mjs` |
| **Lane C — world / Blender** | `BLENDER/**` (except the user's `Untitled.blend`), `public/models/**`, `public/fallback/**`, `scripts/{optimize-models,prepare-images,blender-build}.mjs`, `docs/{art-bible,assets-ledger,performance}.md` |

Read-only source to copy from: `C:\Users\satya\PROJECTS\PORTFOLIO`. Never edit, stash, commit or reset anything there.

No lane commits, pushes or adds remotes. The branch is `milestone-1/dead-city`.

## Page skeleton (ids and data attributes)

`page.tsx` (Lane A) renders, in order:
1. `<ExperienceMount />` (Lane B): a fixed, `aria-hidden` canvas plus a poster fallback behind the page.
2. `<main id="main">`, containing:
   - `<Opening />` (Lane B): `<section id="top" data-scene="opening">`. It holds the page's only `<h1>` (`profile.name`), rendered on the server.
   - `#dead-city` `data-scene="dead-city"`: 01, intro and education (Lane A).
   - `#underground` `data-scene="underground"`: 02, skills teaser (Lane A).
   - `#forge`, `#archive`, `#horizon`: 03–05, plain real-content stubs (Lane A).

Lane B binds ScrollTrigger to `[data-scene="…"]` and never changes the HTML content of Lane A's sections. Shared CSS tokens live in `src/app/globals.css`: `--void --teal --steel --amber --dust`, the fonts, `--nav-h`, `--gutter`.

## 3D asset contract (Lane C → Lane B)

**Location:** `public/models/dead-city/`. Lane B loads everything through **`manifest.json`**, so swapping graybox for final assets needs no code change:

```json
{
  "version": 1,
  "stage": "graybox",
  "files": { "environment": "environment.glb", "machine": "machine.glb", "engineer": "engineer.glb" },
  "poster": { "base": "/fallback/dead-city-poster", "widths": [960, 1600, 2560], "formats": ["avif", "webp"], "aspect": "16/9" }
}
```

If the manifest is missing, Lane B shows built-in placeholder primitives at the positions described below. If the poster is missing, it shows a CSS gradient in the palette.

**Space and units:**
- glTF is Y-up and in metres.
- Blender's +Y (down the street) becomes glTF −Z, and Blender's +Z becomes glTF +Y.
- The origin is the street centre where the Engineer stands in the Stage 01 frame.
- The street runs from about z = +44 to z = −130 in glTF, about 14 m wide (x ∈ [−7, 7]). Sidewalks run x ∈ ±[7, 10] and buildings start at |x| = 10. Megastructures sit at z −170…−430. The maintenance shaft is at x −8.5, z −56.
- Camera shots (glTF; `fov` is vertical degrees, matching three.js):
  - `world` (fov 34): cranes down from (−8, 60, 80), levels off at window height and flies straight through the skybridge's broken bay (x −3.75, crossing its faces at y ≈ 5.3 and 4.9), then settles at (−3.6, 1.8, 34). The pass through the bay is at 0.88–0.92 of the shot's arc length, so the opening's timing can slow down there.
  - `signal` (fov 24, long lens): settles at (−3.0, 1.7, 28) looking at (−1.0, 12.5, −55). This is the hero/poster frame.
  - `street` (fov 30): cranes up to y 3.2 through (−3.8, 3.2, 6) and (−4.6, 3.2, −26), then runs to (−6, 2.4, −46). Since M2 the Engineer stays ahead of it (5.6 m at the closest, at the end of the street), so the camera follows him to the shaft.
  - `shaft` (fov 40): crests the front guard rail and hangs over the opening at (−8.5, 1.8, −55.6), looking down.
  - The Engineer's path (`PATH_engineer_00..15`, `ENGINEER_PATH` in `build_blockout.py`). Keys 00–04 are M1's walk: he steps off the left kerb at (−7, 0, 6) and crosses diagonally to x ≈ −1.6 by z −15, reaching (−1.8, 0, −24) and passing about 1.6 m outside the machine's left track. M2 extends it to the maintenance shaft. He goes right of the barriers, reaching key 08 (−4.8, 0, −51.5) when the street scrub ends, then passes right of the open hatch and steps up onto the far sidewalk. He goes through the gap in the shaft's back rail (key 12) to the top of the ladder (key 13) and climbs down to y −9 (key 15). Debris is kept out of this corridor.
  - The web side times the walk against these keys (`story.ts` `WALK_KEYS` / `walkAt`). The opening walk-in and the street up to the wake hold keep M1's timing as fractions of the key-04 length, so the hero and wake pairings are unchanged. After the wake he walks to key 08 with the street scrub, then round to the ladder (shaft 0–0.35) and down (0.35–0.8). On the ladder he faces the rungs. When he is out of shot (a fast scroll carried the camera past him) he catches up quickly, then walks back into frame at a human pace.
- The machine (concept B, right half of frame) stands at x = +5.6, z = −16, yawed −28° toward the street, about 14 m tall. Its glacis lamp is `LGT_amber_02` (intensity 6: it is only 1.5–3 m from the hull) and its sensor lens is `LGT_amber_03`. `HOT_machine` sits on the hull front by the lamps at (3.4, 5.6, −9.4).
- `LGT_amber_00` is a shopfront lamp about 6 m from the Engineer's Stage 01 mark, a warm side rim on the high tier.
- Abandoned vehicles (`covered_car_00`, `taxi_01`, `truck_02`, `car_03..05`) use `M_toon_vehicle_*` materials. The export-time static merge joins them per material, so their `VEH_` names do not survive (only `VEH_covered_car_00`, alone in its material). Use the `TRK_vehicle_<nn>` markers to find them. The bus is still a graybox proxy.
- A ruined glazed skybridge spans the street between the first blocks, behind the Stage 01 camera: faces at z 42.4 and 39.6, deck y 3.0–3.4, window band y 3.9–6.3, roof y 6.8–7.25, nine mullions at x = −10 … 10 every 2.5 m. Bay 2 (x −5 … −2.5) has no glass on either face, only shards on its frame, and the `world` crane flies through it. The roof is collapsed over bay 6 (x 5 … 7.5), with the fallen slab leaning inside. Its panes are `M_toon_bridge_glass` (GPU-instanced). The shards and floor glass are `merged_env_M_toon_bridge_glass`. The first blocks' shopfront awnings and signs that would poke through its ends are removed. The bridge is never in the Stage 01, street or shaft frames.
- The Blender preview camera `PREVIEW_cam` uses `sensor_fit = VERTICAL`, so Blender previews match the web framing.
- `BLENDER/tools/camera_clearance.py` checks every shot against the exported geometry and, on `street` and `shaft`, the Engineer's head (same centripetal, arc-length curve as `camera-rig.tsx`, and the same `walkAt` pairing). `world` reports its pass through the skybridge bay separately. Every shot must keep ≥ 0.5 m. `walk` checks the Engineer's own route: his body axis at knee, chest and head height against the scene, excluding the ground he stands on and the shaft he climbs down. It needs ≥ 0.3 m. Run it after moving any `CAM_`, `PATH_` or prop: `blender -b BLENDER/dead_city.blend --factory-startup -P BLENDER/tools/camera_clearance.py -- world signal street shaft walk`.
  - Latest run (manifest v13, 2026-12-20):
    - street: geometry ≥ 1.63 m, Engineer head ≥ 5.64 m.
    - shaft: geometry ≥ 0.73 m, Engineer head ≥ 5.67 m.
    - walk: ≥ 0.42 m everywhere except key 00, M1's standing start, which is 0.29 m from `gantry_0_pole`. That point is about 34 m from the camera when the walk-in begins.
- **Order matters:** `build_all.py` writes `BLENDER/exports/graybox/*.glb`, and the site only sees them after `npm run models:optimize -- --stage graybox` copies and optimizes them into `public/models/dead-city/` (bumping the manifest). Run the optimize step after every Blender build. `build_all.py` exits 0 even when a step raises, so check its log for `build_all done`.

**Node names** (exported with **custom properties → extras**, which three.js reads as `userData`):

| Name | Type | Meaning |
|---|---|---|
| `CAM_<shot>_<nn>` | empty | Camera path points. `shot` ∈ `world` (Stage 00 crane), `signal` (Stage 01), `street` (scroll scrub), `shaft` (transition down). Optional extra `fov` (vertical, degrees) |
| `TGT_<shot>_<nn>` | empty | Look-at target paired with the `CAM_` of the same index |
| `PATH_engineer_<nn>` | empty | Walk path for the Engineer, in order |
| `LGT_amber_<nn>` | empty | Practical light. Extras: `intensity` (number), `distance` (m), `flicker` (0–1), `cone` (0/1) |
| `LGT_fill_teal`, `LGT_key_moon` | empty | Fill and key light positions, aimed at the origin |
| `FX_rain_volume` | empty | Rain bounds: centre = position, half extents = scale |
| `FX_fog_<nn>` | empty | Fog card centre. Authored in Blender as scale (half-width, half-height, 0.1), which glTF stores as scale (x, 0.1, z). Lane B treats a thin glTF Y as "height = scale.z" and stands the card upright facing +Z. Cards below street level (glTF y < −0.5, the shaft's `FX_fog_05`) lie flat because the shaft shot looks down |
| `GROUND_street` | mesh | Wet ground. Lane B may use a reflector on it (desktop tier only) |
| `HOT_machine` | empty | Optional hotspot anchor |
| `TRK_vehicle_<nn>` | empty | One per abandoned vehicle (`00` covered car … `05` car), at the centre of its world-space bounding box. Extras: `hx`, `hy`, `hz` (half extents in **Blender** axes, metres, so the glTF half size is (hx, hz, hy)) and `label` (`covered car`, `taxi`, `truck`, `car`). For the machine-view detection boxes. |
| `merged_<env\|machine>[_sensor]_<material>` | mesh | Static parts joined per material at export (see Static merge). Names are not stable: find things by material name, marker or `ACTOR_`/`machine_sensor`, never by a part name |
| `ACTOR_machine` | root (machine.glb) | Clip `scan` (loop). The sensor head node is `machine_sensor` |
| `ACTOR_engineer` | root (engineer.glb) | Skinned Worker-based character (9 meshes, 5.3k tris) facing glTF −Z, so Lane B uses `EngineerMover facing={-1}`. Clip `walk` (in-place loop; Lane B scales `timeScale` by walking speed). Lane B moves the root along `PATH_engineer_*` |

**Material prefixes:**
- `M_baked_*`: lighting is already baked. The Blender exporter writes the bake as an **emissive texture over a black base colour**. Lane B takes `map ?? emissiveMap` and multiplies by `COLOR_0` vertex shading, rendered unlit (`MeshBasicMaterial`, fog on).
- `M_toon_*`: Lane B swaps in `MeshToonMaterial` with the same colour or map (`baseColorTexture` → WebP painted textures), plus ink outlines on the high and medium tiers. drei `<Outlines>` measures `thickness` in screen pixels when `screenspace` is false (its default), so the values are 1.6 px (machine) and 1.1 px (Engineer). M1's 0.05 / 0.012 drew nothing but still cost a draw call each. `COLOR_0` is ignored on toon materials, so `M_toon_roof`'s vertex colours are dropped (harmless).
- `M_emit_*`: emissive windows and lamps; bloom and flicker candidates.
- `M_glass_*`: transparent.

**Delivery:** Lane C exports the **graybox** (stage `graybox`, all three files, every marker present) first, then the **final** set under the same names (stage `final`).

**Optimization:** `npm run models:optimize` runs gltf-transform with dedup, prune, weld, instance, meshopt and WebP ≤2K. Drei's `useGLTF` decodes meshopt.

**Static merge (draw calls):** `build_all.py` runs `common.merge_static` on `ATF_MACHINE` and `ATF_ENV` (never `ATF_ENGINEER`) right before export. Set `ATF_NO_MERGE=1` to skip it for look-dev.
- It bakes modifiers and curve bevels first, then splits multi-material meshes per used slot.
- It joins objects with the same parent, material, presence of the `Col` colour attribute and presence of UVs. Baked `COLOR_0` is never mixed with meshes that lack it, and only one UV layer (`UVMap`) is kept.
- It skips:
  - the marker prefixes `GROUND_street`, `CAM_`, `TGT_`, `PATH_`, `LGT_`, `FX_`, `HOT_`, `ACTOR_` and `TRK_`;
  - objects with children;
  - meshes shared by three or more objects (`instance({ min: 3 })` already turns those into one `EXT_mesh_gpu_instancing` draw call). A mesh shared by only two objects is never instanced, so it is copied and merged.
- Children of `machine_sensor` merge only among themselves and stay parented to it, so the `scan` clip still moves the whole head.
- Material names never change.
- Result (manifest v11): `machine.glb` has 13 nodes and 11 primitives (was 67 nodes and 65). `environment.glb` has 33 draw primitives (was 57), including the new skybridge.

## Budgets

| | Desktop (RTX 4050) | Mobile / low tier |
|---|---|---|
| Frame rate | 60 fps @ DPR ≤1.5 | 30+ fps @ DPR 1 |
| Triangles / draw calls | ≤150k / ≤80 | ≤60k |
| Dead City GLB total | ≤8 MB | ≤4 MB |
| Rain | ~4k streaks | ≤1k, no reflector, grain-only post |
| Poster (LCP) | ≤300 KB WebP | same |
