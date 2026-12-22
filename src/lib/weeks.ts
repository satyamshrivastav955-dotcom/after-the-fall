import type { GithubStats } from '@/content/stats';

/** Contributions per week of the snapshot, oldest first. */
export function contributionWeeks(github: GithubStats | null): number[] {
  const days = github?.days ?? [];
  return Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => days.slice(i * 7, i * 7 + 7).reduce((sum, [, count]) => sum + count, 0));
}
