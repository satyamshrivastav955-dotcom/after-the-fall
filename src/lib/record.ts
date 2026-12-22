import { projects } from '@/content/projects';
import type { Certification, LensId, ProjectGroup } from '@/content/types';
import type { GithubStats } from '@/content/stats';

export type Lens = LensId | 'all';

export const lenses: { id: Lens; label: string; group?: ProjectGroup }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'ai', label: 'AI & vision', group: 'Perception & AI' },
  { id: 'security', label: 'Security & trust', group: 'Security systems' },
  { id: 'software', label: 'Software', group: 'Software & trust' },
];

/** Items without an explicit lens list belong to every lens. */
export function inLens(item: { lenses?: LensId[] }, lens: Lens) {
  return lens === 'all' || !item.lenses || item.lenses.includes(lens);
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthLabel(issued: string) {
  const [year, month] = issued.split('-');
  return month ? `${months[Number(month) - 1]} ${year}` : year;
}

export function groupByYear(certifications: Certification[]) {
  const sorted = [...certifications].sort((a, b) => b.issued.localeCompare(a.issued));
  const groups: { year: string; items: Certification[] }[] = [];
  for (const item of sorted) {
    const year = item.issued.slice(0, 4);
    const group = groups.find((entry) => entry.year === year);
    if (group) group.items.push(item);
    else groups.push({ year, items: [item] });
  }
  return groups;
}

const normalize = (value: string) => value.trim().toLowerCase();

/** Same technology, allowing a version suffix (YOLOv8 matches YOLO) once both names are long enough to be unambiguous. */
function sameTechnology(a: string, b: string) {
  const [left, right] = [normalize(a), normalize(b)];
  if (left === right) return true;
  const [short, long] = left.length <= right.length ? [left, right] : [right, left];
  return short.length >= 4 && long.startsWith(short) && /^d|^vd/.test(long.slice(short.length));
}

/** Case studies whose stack lists the skill. */
export function projectsUsing(skill: string) {
  return projects.filter((project) => project.stack.some((entry) => sameTechnology(entry, skill)));
}

/** Technologies shared by at least two case studies; falls back to the top few when nothing repeats. */
export function stackFrequency(limit = 8) {
  const counts = new Map<string, number>();
  for (const project of projects) {
    for (const entry of new Set(project.stack)) counts.set(entry, (counts.get(entry) ?? 0) + 1);
  }
  const ranked = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));
  const repeated = ranked.filter((row) => row.count > 1);
  return (repeated.length >= 4 ? repeated : ranked).slice(0, limit);
}

export function githubSummary(github: GithubStats) {
  let activeDays = 0;
  let longest = 0;
  let run = 0;
  let tallest = { date: '', count: 0 };
  for (const [date, count] of github.days) {
    if (count > 0) {
      activeDays += 1;
      run += 1;
      longest = Math.max(longest, run);
      if (count > tallest.count) tallest = { date, count };
    } else {
      run = 0;
    }
  }
  return { total: github.total, activeDays, longestStreak: longest, tallest };
}

/** Lay days out as Sunday-first week columns. */
export function githubWeeks(github: GithubStats) {
  const weeks: ([string, number, number] | null)[][] = [];
  const firstWeekday = new Date(`${github.days[0][0]}T00:00:00Z`).getUTCDay();
  github.days.forEach((day, index) => {
    const slot = index + firstWeekday;
    const week = Math.floor(slot / 7);
    (weeks[week] ??= Array(7).fill(null))[slot % 7] = day;
  });
  return weeks;
}

export function formatDay(date: string) {
  const [year, month, day] = date.split('-');
  return `${months[Number(month) - 1]} ${Number(day)}, ${year}`;
}

export function bibtex(publication: { title: string; kind: string; venue: string; year: number; authors: string[]; doi?: string; url?: string }) {
  const last = publication.authors[0]?.split(' ').at(-1)?.toLowerCase().replace(/[^a-z]/g, '') || 'author';
  const word = publication.title.replace(/^sample:\s*/i, '').split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '') ?? 'paper';
  const type = publication.kind === 'journal' ? 'article' : publication.kind === 'conference' ? 'inproceedings' : 'misc';
  const venueField = type === 'article' ? 'journal' : type === 'inproceedings' ? 'booktitle' : 'howpublished';
  const fields = [
    ['title', publication.title],
    ['author', publication.authors.join(' and ')],
    [venueField, publication.venue],
    ['year', String(publication.year)],
    ...(publication.doi ? [['doi', publication.doi]] : []),
    ...(publication.url ? [['url', publication.url]] : []),
  ];
  return `@${type}{${last}${publication.year}${word},\n${fields.map(([key, value]) => `  ${key} = {${value}}`).join(',\n')}\n}`;
}
