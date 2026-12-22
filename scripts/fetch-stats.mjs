// Pulls public activity for the handles in src/content/handles.json and writes a
// snapshot the site reads at build time. A failed request keeps the previous
// snapshot for that source and never fails the build.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const handlesPath = resolve(root, 'src/content/handles.json');
const statsPath = resolve(root, 'src/content/generated/stats.json');
const timeout = () => AbortSignal.timeout(15_000);

async function readJson(path, fallback) {
  try { return JSON.parse(await readFile(path, 'utf8')); } catch { return fallback; }
}

async function github(username) {
  const response = await fetch(`https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`, { signal: timeout() });
  if (!response.ok) throw new Error(`GitHub activity responded ${response.status}`);
  const body = await response.json();
  const days = body.contributions.map((day) => [day.date, day.count, day.level]);
  return { username, total: days.reduce((sum, day) => sum + day[1], 0), days };
}

const leetcodeQuery = `query($u:String!){
  matchedUser(username:$u){ username profile{ ranking } submitStatsGlobal{ acSubmissionNum{ difficulty count } } }
  userContestRanking(username:$u){ rating globalRanking attendedContestsCount topPercentage }
}`;

async function leetcode(username) {
  const response = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json', referer: 'https://leetcode.com' },
    body: JSON.stringify({ query: leetcodeQuery, variables: { u: username } }),
    signal: timeout(),
  });
  if (!response.ok) throw new Error(`LeetCode responded ${response.status}`);
  const { data } = await response.json();
  if (!data?.matchedUser) throw new Error(`LeetCode user "${username}" not found`);
  const solved = Object.fromEntries(data.matchedUser.submitStatsGlobal.acSubmissionNum.map((row) => [row.difficulty.toLowerCase(), row.count]));
  const contest = data.userContestRanking;
  return {
    username,
    ranking: data.matchedUser.profile?.ranking ?? null,
    solved: { all: solved.all ?? 0, easy: solved.easy ?? 0, medium: solved.medium ?? 0, hard: solved.hard ?? 0 },
    contest: contest ? { rating: Math.round(contest.rating), globalRanking: contest.globalRanking, attended: contest.attendedContestsCount, topPercentage: contest.topPercentage } : null,
  };
}

const handles = await readJson(handlesPath, {});
const previous = await readJson(statsPath, { generatedAt: null, github: null, leetcode: null });
const next = { generatedAt: previous.generatedAt, github: previous.github, leetcode: previous.leetcode };

for (const [source, fetcher] of [['github', github], ['leetcode', leetcode]]) {
  const username = handles[source];
  if (!username) { next[source] = null; continue; }
  try {
    next[source] = await fetcher(username);
    next.generatedAt = new Date().toISOString();
    console.log(`stats: ${source} updated for ${username}`);
  } catch (error) {
    console.warn(`stats: ${source} not updated (${error.message}); keeping the previous snapshot`);
    if (previous[source]?.username !== username) next[source] = null;
  }
}

await mkdir(dirname(statsPath), { recursive: true });
await writeFile(statsPath, `${JSON.stringify(next)}\n`);
