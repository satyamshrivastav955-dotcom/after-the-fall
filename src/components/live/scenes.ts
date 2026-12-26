import type { ProjectId } from '@/content/types';
import type { Draw } from './kit';
import { callshield, nexus, nids, nightwatch, sentinel } from './scenes-a';
import { face, orbit, student, worksthere } from './scenes-b';
import { chronicle } from './scenes-c';

/** One drawing per project: an illustration of what it does, never a screenshot, with no figures in it. */
export const scenes: Record<ProjectId, () => Draw> = {
  oculyx: nightwatch,
  callshield,
  'graphql-sentinel': sentinel,
  'hybrid-ai-nids': nids,
  'nexus-1': nexus,
  'face-blockchain': face,
  taskorbit: orbit,
  'student-intelligence': student,
  worksthere,
  'after-the-fall': chronicle,
};
