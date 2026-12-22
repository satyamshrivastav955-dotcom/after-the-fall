/**
 * Quality tiers. Detection is local only: no benchmark download (drei's useDetectGPU fetches
 * detect-gpu's benchmark tables from a public CDN on every visit, which we avoid for privacy and speed).
 * Heuristics pick a starting tier; drei's <PerformanceMonitor> steps it down at runtime if fps drops.
 */
export type Tier = 'high' | 'medium' | 'low';

export interface Quality {
  tier: Tier;
  /** [min, max] device-pixel-ratio passed to <Canvas dpr>. */
  dpr: [number, number];
  rain: number;
  splashes: number;
  ash: number;
  fogCards: number;
  /** Max real point lights at LGT_amber markers (cones are always drawn, they are cheap). */
  pointLights: number;
  reflector: boolean;
  bloom: boolean;
  /** 'full' = shader post (grain/vignette/VHS); 'none' = skip the composer (CSS grain instead). */
  post: 'full' | 'none';
  outlines: boolean;
  multisampling: number;
  windows: number;
}

export const QUALITY: Record<Tier, Quality> = {
  high: { tier: 'high', dpr: [1, 1.5], rain: 4000, splashes: 260, ash: 600, fogCards: 8, pointLights: 4, reflector: true, bloom: true, post: 'full', outlines: true, multisampling: 0, windows: 420 },
  medium: { tier: 'medium', dpr: [1, 1.25], rain: 2000, splashes: 120, ash: 300, fogCards: 6, pointLights: 2, reflector: false, bloom: false, post: 'full', outlines: true, multisampling: 0, windows: 260 },
  low: { tier: 'low', dpr: [1, 1], rain: 800, splashes: 0, ash: 0, fogCards: 4, pointLights: 1, reflector: false, bloom: false, post: 'none', outlines: false, multisampling: 0, windows: 140 },
};

/** Integrated laptop GPUs: they run the full scene, but the reflector and bloom cost too much. */
const INTEGRATED_GPU = /intel\(r\) (uhd|iris|graphics)|intel.*(uhd|iris)|radeon\(tm\) graphics|radeon graphics/i;
const WEAK_GPU = /swiftshader|llvmpipe|softpipe|software|mali-[34]|mali-t[0-9]|adreno \(tm\) [2-5]\d\d|powervr|intel\(r\) hd graphics [2-5]\d{2,3}\b|gma/i;

export function stepDown(tier: Tier): Tier {
  return tier === 'high' ? 'medium' : 'low';
}

function queryOverride(): Tier | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('quality');
  return value === 'high' || value === 'medium' || value === 'low' ? value : null;
}

export interface Probe {
  webgl: boolean;
  renderer: string;
}

/** Creates a throwaway context to check WebGL support and read the renderer string. */
export function probeWebGL(): Probe {
  try {
    const canvas = document.createElement('canvas');
    // Same power preference as the real canvas, so hybrid laptops report the GPU that will actually render.
    const attributes: WebGLContextAttributes = { powerPreference: 'high-performance' };
    const gl = (canvas.getContext('webgl2', attributes) || canvas.getContext('webgl', attributes)) as WebGLRenderingContext | null;
    if (!gl) return { webgl: false, renderer: '' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { webgl: true, renderer };
  } catch {
    return { webgl: false, renderer: '' };
  }
}

export function detectTier(probe: Probe): Tier {
  const override = queryOverride();
  if (override) return override;
  if (WEAK_GPU.test(probe.renderer)) return 'low';
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const narrow = window.innerWidth < 760;
  if (coarse || narrow) return 'low';
  const memory = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 8;
  if (memory <= 4 || cores <= 4 || INTEGRATED_GPU.test(probe.renderer)) return 'medium';
  return 'high';
}
