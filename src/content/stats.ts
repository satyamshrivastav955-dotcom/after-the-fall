import generated from './generated/stats.json';

export interface GithubStats { username: string; total: number; days: [string, number, number][]; }
export interface LeetcodeStats {
  username: string;
  ranking: number | null;
  solved: { all: number; easy: number; medium: number; hard: number };
  contest: { rating: number; globalRanking: number; attended: number; topPercentage: number } | null;
}
export interface Stats { generatedAt: string | null; github: GithubStats | null; leetcode: LeetcodeStats | null; }

export const stats = generated as unknown as Stats;
