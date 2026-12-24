# Assets ledger — AFTER THE FALL

Every asset that ends up in `public/` or in a Blender build is listed here, with where it came from and its licence. Third-party rows are copied into `src/content/credits.ts`, which the `/credits` page renders. **Each third-party download is confirmed with Satyam first** (filename, source, size, licence) before it is fetched.

Rules: CC0 first. CC-BY only when clearly better, and then the creator is credited with any modifications listed. No assets that imitate a recognisable franchise design. No readable brand names on signage.

## Original (made for this project)

| Asset | How it is made | Ships in | Notes |
|---|---|---|---|
| Dead City street, buildings, overpass, megastructures, props | Procedural, `BLENDER/scripts/build_blockout.py` and `build_dressing.py` | `public/models/dead-city/environment.glb` | Rebuilt from scripts with `npm run blender:build` |
| Facade textures `tex_facade_near`, `tex_facade_tower` | Generated with numpy in `build_dressing.py` (painterly window grid) | Embedded in `environment.glb` as WebP | Saved to `BLENDER/textures/*.png` |
| Baked shading and fog | Vertex colours (`Col` → `COLOR_0`) computed in `build_dressing.py` | `environment.glb` | |
| The tracked machine | Kitbashed from primitives, `BLENDER/scripts/build_machine.py` | `public/models/dead-city/machine.glb` | Original design: offset crane boom carrying an armoured sensor pod. Deliberately unlike any film robot |
| The opening film and the walk through the Dead City: every set, character, machine and prop | Drawn by code, `src/components/film/` | Drawn in the browser; still poster in `public/fallback/` | Original. Satyam's reference images were used for mood only, are not in the repo's `public/`, and nothing was traced from them |
| THE ENGINEER's coat, collar, hair, belt, pouches, bag | Skinned bmesh parts in `BLENDER/scripts/build_engineer.py`, weighted to the Worker rig | `public/models/dead-city/engineer.glb` | Built on the CC0 Worker base below |
| Painted textures `tex_asphalt`, `tex_shutter`, `tex_machine_armour*`, `tex_vehicle_*` | `common.painted_texture`: the CC0 maps below reduced to luminance detail and repainted in palette tints | Embedded in the GLBs as WebP | Saved to `BLENDER/textures/*.png` |

## Reference only (never shipped)

| Asset | Source | Use |
|---|---|---|
| Concept art B "The Last Signal" (90s cel-anime) | AI-generated in Figma (`gemini-3.1-flash-image`), file "AFTER THE FALL — Concept Art", node 1:3 | Visual target for the 3D scene. Not downloaded or bundled |
| Concept art A | AI-generated in Figma (`gpt-image-2.5-flare`), node 1:2 | Not chosen |

## Third-party (approved by Satyam from `docs/asset-shortlist.html`, downloaded 2026-12-20)

`BLENDER/tools/fetch_assets.py` downloads the approved set into `BLENDER/assets/third_party/<folder>/` (gitignored; re-fetch with `python -I BLENDER/tools/fetch_assets.py`). Each folder has a `SOURCE.txt` with the page URL, licence, creator, byte count and SHA-256. 11 assets, 15,140,288 bytes in total. All CC0, so no attribution is required, but every shipped asset is still credited on `/credits` (`src/content/credits.ts`).

| Asset | Creator · source | Licence | Used for | Changes | Status |
|---|---|---|---|---|---|
| [Worker](https://poly.pizza/m/Yg2bQZO6Hj) | Quaternius · Poly Pizza | CC0 | THE ENGINEER base mesh, rig and walk | Hard hat and moustache removed; coat, collar, hair, belt, pouches, bag added; long sleeves; toon repaint; only `walk` kept. Its run, walk, roll and idle motion is also used, as joint angles, for the people in the film (`scripts/extract-motion.mjs` → `src/components/film/motion-data.ts`) | Shipped in `engineer.glb` |
| [Taxi](https://poly.pizza/m/x43lOScTpN) | Quaternius · Poly Pizza | CC0 | `VEH_taxi_01` | Faded paint + rust detail, dark glass, dead lamps, wreck tilt | Shipped in `environment.glb` |
| [Truck](https://poly.pizza/m/cXw6oiFtZ8) | Quaternius · Poly Pizza | CC0 | `VEH_truck_02` | Atlas desaturated ×0.5, dark glass, dead lamps | Shipped in `environment.glb` |
| [Car](https://poly.pizza/m/Cz6yDaUcM9) | Quaternius · Poly Pizza | CC0 | `VEH_car_03..05` | Two paint variants + rust detail, dark glass, dead lamps, wreck tilt | Shipped in `environment.glb` |
| [Covered Car](https://polyhaven.com/a/covered_car) | MP · Poly Haven | CC0 | `VEH_covered_car_00` | Decimated 12.6k → 3.5k tris; tarp repainted from its own diffuse | Shipped in `environment.glb` |
| [Concrete Wall 008](https://polyhaven.com/a/concrete_wall_008) | Dario Barresi, Charlotte Baglioni · Poly Haven | CC0 | Facade texture detail | Luminance detail folded into the generated facades | Shipped (baked into `tex_facade_*`) |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel · Poly Haven | CC0 | `GROUND_street` | Repainted to palette, contrast 0.32 | Shipped (`tex_asphalt`) |
| [Rusted Shutter](https://polyhaven.com/a/rusted_shutter) | Dimitrios Savva · Poly Haven | CC0 | Shopfront shutters | Repainted to palette, contrast 0.30 | Shipped (`tex_shutter`) |
| [Rusty Metal 02](https://polyhaven.com/a/rusty_metal_02) | Rob Tuytel · Poly Haven | CC0 | Machine armour, vehicle paint | Repainted to palette, contrast 0.12 (armour) | Shipped (`tex_machine_armour*`, `tex_vehicle_*`) |
| [Kloppenheim 07 Pure Sky](https://polyhaven.com/a/kloppenheim_07_puresky) | Greg Zaal, Jarod Guest · Poly Haven | CC0 | Blender preview lighting at strength 0.05 | None | Blender only, never exported |
| [Rusty Metal Grid](https://polyhaven.com/a/rusty_metal_grid) | Amal Kumar · Poly Haven | CC0 | Tried for the machine armour | Its regular seams read as stacked masonry at hero distance, so it was swapped for Rusty Metal 02 | Downloaded, not used; not credited on `/credits` |

## Fonts

Self-hosted via @fontsource, all SIL OFL 1.1 and listed in `src/content/credits.ts`: Syne (titles), Manrope (text and labels), Caveat (handwriting). Until 2026-12-24 the site used Barlow Condensed, IBM Plex Sans and IBM Plex Mono; Satyam found that they did not suit it.

## Audio

**Music, shipped since 2026-12-22.** Three tracks by Kevin MacLeod (incompetech.com), CC BY 4.0, approved by Satyam and credited on `/credits`. The originals are in `music-src/` (gitignored); `scripts/prepare-music.py` makes the web versions.

| Track | Role | File | Change |
|---|---|---|---|
| [Organic Grunge](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200001) | opening | `organic-grunge-film.mp3`, 0.54 MB | 27 s cut, 1.6 % faster, first bar through a phone speaker, fades |
| [Neo Western](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100615) | reveal, Dead City, guitar neck | `neo-western.mp3`, 2.33 MB | 128 kbit/s |
| [ZigZag](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600049) | from the projects on | `zigzag.mp3`, 3.60 MB | 128 kbit/s |

Everything else is synthesised in the browser with the Web Audio API (`src/components/audio/engine.ts`): rain and wind from filtered noise, the 50 Hz hum, the machine rumble, every cue, a generated reverb impulse, and the pad the opening falls back to when its track does not load. Songs Satyam does not own are not hosted; they can only appear through the click-to-load Spotify embed.

**Local temp tracks (not cleared, never shipped).** Satyam supplied these on 2026-12-20 to cut the picture against until he sorts out the music before deploying.

| Track | Performer | Role | Status |
|---|---|---|---|
| Back in Black | AC/DC | opening | temp, dev server only |
| Do I Wanna Know? | Arctic Monkeys | reveal → Dead City | temp, dev server only |
| Loser | Tame Impala | Underground | temp, dev server only |

How they are kept out:
- The root MP3s and their copies in `public/audio/temp/` are gitignored.
- The `temp` list in `src/content/audio.ts` is empty unless `NODE_ENV` is `development`, so no title or path reaches a production bundle.
- `postbuild` (`scripts/music-temp.mjs --strip`) deletes `out/audio/temp` and fails if any `.mp3` remains in `out/`.
- Checked 2026-12-21: `npm run build` leaves no MP3, and no track name or file name, anywhere in `out/`.
