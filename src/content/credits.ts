/**
 * Third-party assets used on the site (3D models, textures, HDRIs, fonts and so on).
 * Lane C fills this list from docs/assets-ledger.md as assets are confirmed and imported.
 * Every entry needs a source URL and a licence. CC-BY entries must name the creator.
 */
export interface Credit {
  /** What it is, e.g. "Abandoned car" or "Concrete wall texture". */
  asset: string;
  /** Creator or studio, as the source names them. */
  creator: string;
  /** Library or site, e.g. "Poly Haven", "Quaternius (Poly Pizza)". */
  source: string;
  url: string;
  licence: 'CC0' | 'CC-BY 4.0' | 'CC-BY 3.0' | 'OFL-1.1' | 'MIT' | string;
  /** Where it appears, e.g. "Dead City environment". */
  usedIn: string;
  /** What was changed, if anything. Required by CC-BY when the asset was modified. */
  modifications?: string;
}

const CC0 = 'CC0 1.0 (public domain)';

/** Mirrors docs/assets-ledger.md and BLENDER/assets/third_party/<asset>/SOURCE.txt. */
export const credits: Credit[] = [
  {
    asset: 'Worker (rigged character)', creator: 'Quaternius', source: 'Poly Pizza', url: 'https://poly.pizza/m/Yg2bQZO6Hj', licence: CC0,
    usedIn: 'How people move in the opening film and the Dead City (run, walk, roll); THE ENGINEER',
    modifications: 'Hard hat and moustache removed; long coat, collar, hair, belt with pouches and shoulder bag added; long sleeves; toon repaint; only the walk clip kept.',
  },
  {
    asset: 'Taxi', creator: 'Quaternius', source: 'Poly Pizza', url: 'https://poly.pizza/m/x43lOScTpN', licence: CC0,
    usedIn: 'Abandoned vehicle, Dead City street',
    modifications: 'Faded paint with rust detail, darkened glass and dead lamps, tilted as a wreck.',
  },
  {
    asset: 'Truck', creator: 'Quaternius', source: 'Poly Pizza', url: 'https://poly.pizza/m/cXw6oiFtZ8', licence: CC0,
    usedIn: 'Abandoned vehicle, Dead City street',
    modifications: 'Colour atlas desaturated and darkened; darkened glass and dead lamps.',
  },
  {
    asset: 'Car', creator: 'Quaternius', source: 'Poly Pizza', url: 'https://poly.pizza/m/Cz6yDaUcM9', licence: CC0,
    usedIn: 'Abandoned vehicles (three), Dead City street',
    modifications: 'Two faded paint variants with rust detail, darkened glass and dead lamps, tilted as wrecks.',
  },
  {
    asset: 'Covered Car', creator: 'MP', source: 'Poly Haven', url: 'https://polyhaven.com/a/covered_car', licence: CC0,
    usedIn: 'Abandoned vehicle, Dead City street',
    modifications: 'Decimated for the web; tarp repainted into the palette from its own texture.',
  },
  {
    asset: 'Concrete Wall 008 (texture)', creator: 'Dario Barresi, Charlotte Baglioni', source: 'Poly Haven', url: 'https://polyhaven.com/a/concrete_wall_008', licence: CC0,
    usedIn: 'Building facades, Dead City',
    modifications: 'Luminance detail only, folded into the generated facade textures.',
  },
  {
    asset: 'Asphalt 02 (texture)', creator: 'Rob Tuytel', source: 'Poly Haven', url: 'https://polyhaven.com/a/asphalt_02', licence: CC0,
    usedIn: 'Street surface, Dead City',
    modifications: 'Repainted into the palette at low contrast.',
  },
  {
    asset: 'Rusted Shutter (texture)', creator: 'Dimitrios Savva', source: 'Poly Haven', url: 'https://polyhaven.com/a/rusted_shutter', licence: CC0,
    usedIn: 'Shopfront shutters, Dead City',
    modifications: 'Repainted into the palette at low contrast.',
  },
  {
    asset: 'Rusty Metal 02 (texture)', creator: 'Rob Tuytel', source: 'Poly Haven', url: 'https://polyhaven.com/a/rusty_metal_02', licence: CC0,
    usedIn: 'Machine armour and vehicle paint, Dead City',
    modifications: 'Repainted into the palette at low contrast.',
  },
  {
    asset: 'Kloppenheim 07 Pure Sky (HDRI)', creator: 'Greg Zaal, Jarod Guest', source: 'Poly Haven', url: 'https://polyhaven.com/a/kloppenheim_07_puresky', licence: CC0,
    usedIn: 'Blender look-dev lighting only (not shipped)',
  },
];

/** Typefaces are self-hosted via @fontsource; all four are SIL Open Font License 1.1. */
export const fontCredits: Credit[] = [
  { asset: 'Barlow Condensed', creator: 'Jeremy Tribby', source: 'Google Fonts via Fontsource', url: 'https://fonts.google.com/specimen/Barlow+Condensed', licence: 'OFL-1.1', usedIn: 'Display type' },
  { asset: 'IBM Plex Sans', creator: 'IBM / Mike Abbink', source: 'Google Fonts via Fontsource', url: 'https://fonts.google.com/specimen/IBM+Plex+Sans', licence: 'OFL-1.1', usedIn: 'Body type' },
  { asset: 'IBM Plex Mono', creator: 'IBM / Mike Abbink', source: 'Google Fonts via Fontsource', url: 'https://fonts.google.com/specimen/IBM+Plex+Mono', licence: 'OFL-1.1', usedIn: 'Technical labels' },
  { asset: 'Caveat', creator: 'Impallari Type', source: 'Google Fonts via Fontsource', url: 'https://fonts.google.com/specimen/Caveat', licence: 'OFL-1.1', usedIn: 'Handwritten annotations' },
];
