/**
 * Music. Two kinds of entry:
 * - `hosted`: files served from /public/audio/ that Satyam holds the rights to (his own recordings, or a licence
 *   that allows hosting on a public site). Each needs a line in docs/assets-ledger.md and a credit on /credits.
 * - `temp`: commercial reference tracks Satyam dropped in the repo root to cut the picture against
 *   (2026-12-20: "use the music … till then use it"; he sorts the music out before any deploy).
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

const hosted: Track[] = [];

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
