/**
 * Music. Two kinds of entry; for each role the first one listed plays:
 * - `hosted`: files served from /public/audio/ that Satyam holds the rights to (his own recordings, or a licence
 *   that allows hosting on a public site). Each needs a line in docs/assets-ledger.md and a credit on /credits.
 * - `temp`: commercial reference tracks Satyam dropped in the repo root to cut the picture against
 *   (2026-12-20: "use the music … till then use it"; he sorts the music out before any deploy).
 *   Since 2026-12-22 every role has a hosted track, so these only play if a hosted one is taken out.
 *   `npm run music:temp` (run by `predev`) copies them to public/audio/temp/, which is gitignored; this list is empty
 *   outside `next dev`, so they never reach a production bundle, and `postbuild` deletes out/audio/temp as well.
 *
 * Roles follow the story (INTRO in components/three/config.ts holds the beats):
 * - opening: from the entry gate until the blackout, where it tape-stops;
 * - reveal: drops on the amber pulse, then carries the Dead City;
 * - underground: crossfades in as the visitor climbs down the shaft.
 * With no track for a role the opening falls back to a pad synthesized in the browser (nothing to licence).
 */
export type MusicRole = 'opening' | 'reveal' | 'underground';

export interface Track {
  id: string;
  role: MusicRole;
  /** Path under /public. Streamed with an <audio> element routed through the Web Audio mixer. */
  src: string;
  title: string;
  performer: string;
  /** Licence, 'Own recording', or 'Temp — not cleared' for local reference tracks. */
  licence: string;
  /** Seconds into the file that line up with the role's cue: INTRO.music for 'opening', INTRO.pulse for 'reveal'. */
  start: number;
  /** Where to begin when the visitor arrives some other way (skipped intro, return visit). Defaults to `start`. */
  zoneStart?: number;
  /** Linear gain so tracks sit at a similar loudness (measured: 90th-percentile 100 ms RMS). */
  gain?: number;
  /** Local reference only: never committed, built or deployed. */
  temp?: boolean;
}

const CC_BY = 'CC BY 4.0';

/*
 * Three tracks by Kevin MacLeod (approved 2026-12-22), prepared by scripts/prepare-music.py. Beat grids measured from the
 * files; the film's cuts fall within 20 ms of a beat:
 * - Organic Grunge, film cut: sped up 1.6 % so that its bars are the film's (2.653 s). One bar through a phone speaker,
 *   then the full riff on INTRO.hit.
 * - Neo Western: 84.005 BPM, bars at 0.025 s + n × 2.857 s. It starts on bar 15 (42.88 s), nearly silent; its drums come in
 *   at 43.59 and 45.02 s and the full groove at 45.74 s, which is the name (INTRO.card). The next bar is INTRO.hero.
 * - ZigZag: 80 BPM, from the top.
 */
const hosted: Track[] = [
  { id: 'organic-grunge', role: 'opening', src: '/audio/organic-grunge-film.mp3', title: 'Organic Grunge', performer: 'Kevin MacLeod', licence: CC_BY, start: 0, gain: 0.59 },
  { id: 'neo-western', role: 'reveal', src: '/audio/neo-western.mp3', title: 'Neo Western', performer: 'Kevin MacLeod', licence: CC_BY, start: 42.879, gain: 0.49 },
  { id: 'zigzag', role: 'underground', src: '/audio/zigzag.mp3', title: 'ZigZag', performer: 'Kevin MacLeod', licence: CC_BY, start: 0, gain: 0.55 },
];

/*
 * Beat grids measured from the files (ffmpeg → onset flux, 2026-12-20):
 * - Back in Black: hi-hat count-in 3.39 / 4.06 / 4.71 / 5.36 s, first riff chord 6.01 s, beat ≈ 0.664 s (≈90 BPM).
 *   start 3.36 → the hats tick under the archive header and the riff lands on INTRO.hit (2.65 s).
 * - Do I Wanna Know?: bars at 0.86 / 3.67 / 6.52 / 9.32 s, beat ≈ 0.706 s (85 BPM), the riff comes in at ≈ 5.75 s.
 *   start 3.66 → bar 2's kick on the pulse, the riff under the silhouette and bar 3 on the IN-UNIVERSE card.
 * - Loser: first sound 0.21 s, full band from ≈ 10.5 s.
 */
const temp: Track[] = process.env.NODE_ENV === 'development'
  ? [
      {
        id: 'temp-back-in-black', role: 'opening', src: '/audio/temp/back-in-black.mp3',
        title: 'Back in Black', performer: 'AC/DC', licence: 'Temp — not cleared', start: 3.36, gain: 0.55, temp: true,
      },
      {
        id: 'temp-do-i-wanna-know', role: 'reveal', src: '/audio/temp/do-i-wanna-know.mp3',
        title: 'Do I Wanna Know?', performer: 'Arctic Monkeys', licence: 'Temp — not cleared', start: 3.66, zoneStart: 6.45, gain: 0.49, temp: true,
      },
      {
        id: 'temp-loser', role: 'underground', src: '/audio/temp/loser.mp3',
        title: 'Loser', performer: 'Tame Impala', licence: 'Temp — not cleared', start: 0, gain: 0.33, temp: true,
      },
    ]
  : [];

export const music: Track[] = [...hosted, ...temp];

/** The track for a moment in the story, or null (the opening then uses the synthesized pad). */
export function trackFor(role: MusicRole): Track | null {
  return music.find((track) => track.role === role) ?? null;
}
