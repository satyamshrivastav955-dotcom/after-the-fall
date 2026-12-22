import type { SkillGroup } from '@/content/types';

/**
 * The skills written as guitar tablature. Every skill is one note: a string, a fret and a moment. The riff is
 * original (G minor pentatonic, third position), phrased so each skill group is its own lick.
 */
export interface TabNote {
  /** Index over the whole score, and into the [data-note] list items. */
  index: number;
  group: number;
  label: string;
  /** 0 = low E … 5 = high E. */
  string: number;
  fret: number;
  /** Position in the score; one unit is one fret of travel along the neck. */
  t: number;
}

/** Open strings, low to high (MIDI): E A D G B E. */
export const OPEN = [40, 45, 50, 55, 59, 64] as const;
export const midi = (string: number, fret: number) => OPEN[string] + fret;

/** One lick per group: [string, fret]. Longer groups run on through the phrase again. */
const LICKS: [number, number][][] = [
  [[0, 3], [1, 5], [2, 5], [2, 3], [1, 3], [0, 3]],
  [[1, 5], [2, 3], [2, 5], [3, 3], [3, 5], [4, 3], [3, 5], [3, 3], [2, 5], [2, 3]],
  [[5, 3], [4, 6], [4, 3], [3, 5], [3, 3], [2, 5], [3, 3], [2, 5]],
  [[0, 6], [1, 3], [1, 5], [2, 3], [2, 5], [3, 3], [2, 5]],
  [[2, 5], [3, 3], [3, 5], [4, 3], [4, 6], [5, 3], [5, 6], [5, 3], [4, 6], [5, 6]],
];

const STEP = 1;
/** Rest between groups: time for the camera to move and the next title to land. */
export const REST = 3.2;
export const LEAD_IN = 3;

export function writeTab(groups: SkillGroup[]) {
  const notes: TabNote[] = [];
  const starts: number[] = [];
  let t = LEAD_IN;
  groups.forEach((group, g) => {
    starts.push(t);
    const lick = LICKS[g % LICKS.length];
    group.items.forEach((label, i) => {
      const [string, fret] = lick[i % lick.length];
      notes.push({ index: notes.length, group: g, label, string, fret, t });
      t += STEP;
    });
    t += REST - STEP;
  });
  return { notes, starts, length: t - REST + 2.2 };
}
