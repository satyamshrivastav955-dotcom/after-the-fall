import type { ProjectId } from '@/content/types';
import type { Draw } from './kit';
import { argus, callshield, nexus, nids, sentinel } from './scenes-a';
import { face, orbit, reprocheck, student } from './scenes-b';

/** One drawing per project: an illustration of what it does, never a screenshot, with no figures in it. */
export const scenes: Record<ProjectId, () => Draw> = {
  argus,
  callshield,
  'graphql-sentinel': sentinel,
  'hybrid-ai-nids': nids,
  'nexus-1': nexus,
  'face-blockchain': face,
  taskorbit: orbit,
  'student-intelligence': student,
  reprocheck,
};
