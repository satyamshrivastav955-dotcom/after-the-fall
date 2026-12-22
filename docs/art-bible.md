# AFTER THE FALL — Art bible

One look across concept art, Blender scenes and the website. Every image prompt reuses the **blocks** below word for word. The fiction is art; the facts live in `docs/claims.md`.

## Pillars

1. **1990s Japanese OVA**: hand-painted backgrounds with flat cel-shaded characters on top.
2. **Scale and quiet**: the world is enormous and the human is small. Nobody is fighting.
3. **Petrol dusk**: teal and blue-grey everywhere; amber is precious and used sparingly.
4. **Weather is a character**: rain, fog, smoke, ash, wet reflections.
5. **Original**: no franchise designs, logos or recognisable characters. Prompts use generic style words only, never artist names or film titles.

## Palette

| Token | Hex | Use |
|---|---|---|
| Void | `#101B22` | deepest shadows, sky in fog, page background |
| Teal | `#174451` | shadow mass, fog body, ambient |
| Steel | `#456C78` | midtones, metal, rim of fog |
| Amber | `#C18D4F` | windows, machine lamps, practical lights (≤10% of frame) |
| Dust | `#D8D0BD` | highlights, rain glints, type |

Avoid: saturated neon (magenta, cyan), pure black, pure white, sunny skies.

## Prompt blocks (copy verbatim)

**STYLE**: 1990s Japanese hand-painted cel-animation background art, OVA era. Gouache and poster-paint texture in the backgrounds, a flat cel-shaded figure with clean thin ink lines, soft film grain, gentle halation around lights, strong atmospheric perspective, painterly rather than photoreal, cinematic widescreen composition. Not a modern 3D video-game look, no neon overload.

**PALETTE**: deep petrol-blue and teal shadows, blue-grey steel midtones, restrained warm amber light from windows and machine lamps, dusty pale highlights, a heavy damp atmosphere.

**ENGINEER** (fixed; never vary): a lone young man, an engineer, slim build, messy dark hair, a long weathered blue-grey industrial coat reaching below the knees, heavy industrial boots, a utility belt with pouches and small tools, a small canvas equipment bag slung over one shoulder, tired but determined expression. He walks calmly and is never fighting. Always small in frame.

**MACHINE** (fixed): an enormous original autonomous tracked machine, industrial-military, heavy caterpillar tracks, slab armour panels, a slim articulated sensor head with amber lenses, hanging cables and maintenance hatches, rain-streaked, dormant but watchful. Not a humanoid robot, with no recognisable franchise design.

**NEGATIVE**: no text, no letters, no readable signage, no logos, no watermark, no UI, no borders, no gore.

## Plates

| Plate | Status | Shot |
|---|---|---|
| **The Last Signal** (master) | Concept for milestone 1 | See below |
| Dead City, Underground, Forge, Archive, Last Horizon | Deferred until after the prototype review | — |

**The Last Signal (scene block):** a wide 16:9 establishing shot of a rain-soaked ruined futuristic city street at dusk.
- **Left:** abandoned shopfronts with rolled-down shutters, broken blank signboards, torn awnings, a dead traffic signal, the remnants of ordinary life.
- **Right:** the enormous tracked machine parked across half the street, partly lit by amber lamps.
- **Background:** a destroyed megacity of colossal towers dissolving into smoke, rain and industrial fog.
- **Foreground:** the engineer, slightly left of centre and small in frame, walking past the machine in a three-quarter back view.
- **Ground and light:** wet asphalt reflecting the amber light.
- **Composition:** calm negative space in the lower-left third for a title.

## 3D translation rules (Blender → web)

- **Backgrounds:** baked lighting, then a Kuwahara/painterly filter on textures, rendered unlit (`M_baked_*`). Distant towers become layered cards that fade into fog.
- **Engineer and machine:** toon ramp with 3 steps, thin ink outlines, amber rim light (`M_toon_*`).
- **Lights:** amber practicals only where a story reason exists (window, lamp, machine lens); teal fill; no pure-white key.
- **Camera:** long lenses for the establishing shot (≈ 28–35 mm equivalent, low height), slow cranes and pushes. No handheld shake except a faint idle drift.
- **Type over images:** keep a dark gradient under any text. Amber is for emphasis, Dust for body text.

## Approved concept

**Chosen: concept B** (`gemini-3.1-flash-image`, Figma file "AFTER THE FALL — Concept Art", node 1:3), picked by Satyam on 2026-12-20. A (`gpt-image-2.5-flare`, node 1:2) was rejected.

What B locks in for the 3D build:
- **Rendering:** crisp 90s cel-anime. Clear flat shadow shapes, clean ink lines on the figure, machine and vehicles, and painted but legible backgrounds. More saturated teal than A, with amber kept for lamps, windows and lenses.
- **Engineer:** larger and more readable than in A. A full figure in a three-quarter view, long blue-grey coat, dark messy hair, bag over the shoulder. In the opening shot he walks across the foreground street, left of centre.
- **Machine:** tank-like tracked chassis, armoured hull, a raised sensor head on a neck or arm, amber lamps. Parked on the right half of the street.
- **Street life:** dead traffic lights over the street, shopfronts with signboards (kept blank or unreadable, never real brands), lit windows and shop glow on the left.
- **Depth:** towers dissolving into teal fog behind, wet street reflections.
