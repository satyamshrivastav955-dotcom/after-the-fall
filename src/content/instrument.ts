import { projects } from './projects';
import { skillGroups } from './skills';
import type { ProjectId } from './types';

/**
 * The guitar in the Engineer's room (M3a): six layers, each standing for one real record.
 * The guitar is set dressing from the story. It says nothing about whether Satyam plays one. The facts restate
 * projects.ts / skills.ts with the same limits and add no figures; docs/claims.md lists them.
 */
export interface GuitarLayer {
  /** Matches the GTR_<id> node in underground.glb. */
  id: 'strings' | 'pickups' | 'guard' | 'neck' | 'electronics' | 'body';
  part: string;
  /** Name of the record the layer stands for. */
  record: string;
  /** What the part does on a guitar: the reason for the pairing. */
  role: string;
  /** The fact. */
  fact: string;
  href: string;
}

const project = (id: ProjectId) => {
  const found = projects.find((item) => item.id === id);
  if (!found) throw new Error(`instrument.ts: unknown project ${id}`);
  return { record: found.name, href: `#system-${id}` };
};

const languages = skillGroups.find((group) => group.id === 'languages')!;
const list = (items: string[]) => `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** Front to back, the order the layers come off. */
export const guitarLayers: GuitarLayer[] = [
  {
    id: 'strings', part: 'Strings', record: languages.name, href: `#skills-${languages.id}`,
    role: 'Everything starts here.',
    fact: `The languages I write in: ${list(languages.items)}.`,
  },
  {
    id: 'pickups', part: 'Pickups', ...project('oculyx'),
    role: 'They turn movement into a signal.',
    fact: 'Oculyx follows people in a camera picture, notices when somebody seems to fall and looks twice before it raises the alarm.',
  },
  {
    id: 'guard', part: 'Pickguard', ...project('graphql-sentinel'),
    role: 'It takes the hits meant for the body.',
    fact: 'GraphQL-Sentinel parses each query, scores its risk and answers ALLOW, THROTTLE or BLOCK before it reaches the API.',
  },
  {
    id: 'neck', part: 'Neck', ...project('nexus-1'),
    role: 'Where intent becomes movement.',
    fact: 'NEXUS-1 turns plain-language instructions into arm movements, then checks where the object ended up. It runs in simulation only.',
  },
  {
    id: 'electronics', part: 'Electronics', ...project('hybrid-ai-nids'),
    role: 'Many inputs, one output.',
    fact: 'Hybrid AI NIDS blends supervised, anomaly and sequence models of network traffic into one risk signal. It is a research implementation.',
  },
  {
    id: 'body', part: 'Body', ...project('worksthere'),
    role: 'Everything else is bolted to it.',
    fact: 'WorksThere takes only the files git tracks, then installs, builds and tests them in a clean container.',
  },
];
