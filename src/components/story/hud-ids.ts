/** DOM ids shared by the story overlays (story-hud.tsx) and the canvas that drives them (fx/hud-sync.tsx). */
export const HUD_IDS = {
  reticle: 'atf-reticle',
  flash: 'atf-flash',
  wake: 'atf-wake',
  vision: 'atf-vision',
} as const;

/** Detection boxes in the machine view: the Engineer plus up to six tracked vehicles. */
export const VISION_BOX_COUNT = 7;
