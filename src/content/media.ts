import type { ProjectAsset, ProjectId } from './types';

// Reviewed repository media (screenshots, recordings, benchmark figures).
// Intentionally empty: none of PORTFOLIO's media files were copied into this site, and nothing may point at a
// missing file. Re-add entries in Phase 04 together with the files themselves, keeping their hedged captions.
export const projectMedia: Partial<Record<ProjectId, ProjectAsset[]>> = {};
