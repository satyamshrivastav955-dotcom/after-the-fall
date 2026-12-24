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
  /** Link to the licence text. Required for CC-BY. */
  licenceUrl?: string;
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

const CC_BY = { licence: 'Creative Commons: By Attribution 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/', creator: 'Kevin MacLeod', source: 'incompetech.com' };

/** Music in public/audio/ (src/content/audio.ts), prepared by scripts/prepare-music.py. */
export const musicCredits: Credit[] = [
  { ...CC_BY, asset: '“Organic Grunge”', url: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200001', usedIn: 'The opening film', modifications: 'A 27-second cut, sped up by 1.6 %; the first bar is filtered to sound like a phone speaker; faded in and out.' },
  { ...CC_BY, asset: '“Neo Western”', url: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100615', usedIn: 'The name reveal, the Dead City and the guitar neck', modifications: 'Compressed for the web; volume and tone follow the scroll.' },
  { ...CC_BY, asset: '“ZigZag”', url: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600049', usedIn: 'From the projects down to the last horizon', modifications: 'Compressed for the web; volume and tone follow the scroll.' },
];

/** Typefaces are self-hosted via @fontsource; all four are SIL Open Font License 1.1. */
export const fontCredits: Credit[] = [
  { asset: 'Syne', creator: 'Bonjour Monde, Lucas Descroix', source: 'Google Fonts via Fontsource', url: 'https://fonts.google.com/specimen/Syne', licence: 'OFL-1.1', usedIn: 'Titles, and the signs in the film' },
  { asset: 'Manrope', creator: 'Mikhail Sharanda, Mirko Velimirovic', source: 'Google Fonts via Fontsource', url: 'https://fonts.google.com/specimen/Manrope', licence: 'OFL-1.1', usedIn: 'Text and labels' },
  { asset: 'Caveat', creator: 'Impallari Type', source: 'Google Fonts via Fontsource', url: 'https://fonts.google.com/specimen/Caveat', licence: 'OFL-1.1', usedIn: 'Handwritten annotations' },
];
