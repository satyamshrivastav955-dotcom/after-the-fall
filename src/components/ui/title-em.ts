import type { CSSProperties } from 'react';

/** Advance widths of Syne 800 capitals in hundredths of an em, so a title can be sized to fill its line exactly. */
const WIDTHS: Record<string, number> = {
  A: 116, B: 114, C: 132, D: 130, E: 114, F: 113, G: 134, H: 128, I: 42, J: 100, K: 122, L: 94, M: 158,
  N: 130, O: 133, P: 118, Q: 133, R: 123, S: 106, T: 110, U: 129, V: 116, W: 188, X: 114, Y: 107, Z: 120,
  '0': 117, '1': 53, '2': 103, '3': 106, '4': 109, '5': 101, '6': 113, '7': 106, '8': 108, '9': 115,
  ' ': 31, '-': 59, '&': 122, '+': 78, '/': 62, '.': 35, ',': 30, "'": 30,
};

const width = (text: string) => [...text.toUpperCase()].reduce((sum, letter) => sum + (WIDTHS[letter] ?? 130), 0) / 100;

/** `--em`: the whole title on one line. `--em-word`: its longest word, for narrow screens where it may wrap. */
export const titleEm = (text: string): CSSProperties => ({
  '--em': width(text).toFixed(2),
  '--em-word': Math.max(...text.split(/(?<=-)|\s/).map(width)).toFixed(2),
}) as CSSProperties;
