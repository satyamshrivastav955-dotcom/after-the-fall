import type { ProjectId } from '@/content/types';

/**
 * Which projects this visitor has looked at, for as long as the tab is open. Each one lights a lamp: on the wire over
 * the project index, and over the roof in the closing scene. It never leaves the browser.
 */
const KEY = 'atf-camp';
let lit: ReadonlySet<ProjectId> | null = null;
const listeners = new Set<() => void>();

const read = (): ReadonlySet<ProjectId> => {
  if (lit) return lit;
  try { lit = new Set(JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as ProjectId[]); } catch { lit = new Set(); }
  return lit;
};

export const camp = {
  lit: read,
  count: () => read().size,
  light(id: ProjectId) {
    if (read().has(id)) return;
    lit = new Set([...read(), id]);
    try { sessionStorage.setItem(KEY, JSON.stringify([...lit])); } catch { /* storage may be blocked */ }
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
};
