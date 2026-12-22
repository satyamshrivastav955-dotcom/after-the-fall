import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import { Uniform } from 'three';

/**
 * SIGNAL post effect: grain + vignette always; VHS adds scanlines, chroma offset, tracking wobble and
 * rare glitch bursts. Ported from PORTFOLIO src/components/world/shaders.ts (postFragment); the
 * blood / whiteout modes and the CRT barrel were dropped. VISION is the machine's own view (chapter 4):
 * wireframe line art in amber over a dark, cold image, with scanlines. The wireframe comes from the depth
 * buffer (second difference of 1/z, which is zero across any flat surface, so it marks silhouettes and creases
 * whatever the lighting); a weaker luminance edge adds windows and signs. Rain and fog write no depth, so they
 * stay texture instead of becoming geometry.
 * `inputBuffer`, `resolution`, `texelSize`, `readDepth`, `getViewZ` are postprocessing built-ins.
 */
const fragment = /* glsl */ `
uniform float uTime;
uniform float uVhs;
uniform float uGlitch;
uniform float uGrain;
uniform float uVignette;
uniform float uVision;

float h1(float n) { return fract(sin(n) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float invZ(const in vec2 p) { return 1.0 / max(-getViewZ(readDepth(p)), 0.05); }

void mainUv(inout vec2 uv) {
  float g = uGlitch;
  float tick = floor(uTime * 16.0);
  float rows = floor(uv.y * 26.0);
  float shift = step(1.0 - g * 0.6, h1(rows * 1.31 + tick));
  uv.x += shift * (h1(rows * 7.7 + tick) - 0.5) * 0.1 * g;
  float fine = floor(uv.y * 90.0);
  float tear = step(0.992 - g * 0.1, h1(fine + tick * 3.0));
  uv.x += tear * (h1(fine * 1.9 + tick) - 0.5) * 0.18 * g;
  uv.x += uVhs * sin(uv.y * 3.1 + uTime * 1.7) * 0.0007;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec3 col = inputColor.rgb;
  if (uVhs > 0.001) {
    float ca = 0.0011 * uVhs + uGlitch * 0.007;
    col.r = texture2D(inputBuffer, uv + vec2(ca, 0.0)).r;
    col.b = texture2D(inputBuffer, uv - vec2(ca, 0.0)).b;
    float sl = sin(uv.y * resolution.y * 1.6) * 0.5 + 0.5;
    col *= 1.0 - uVhs * 0.09 * sl;
    col = mix(col, col * vec3(1.02, 0.99, 0.94), uVhs * 0.5);
  }
  if (uVision > 0.001) {
    vec2 px = texelSize * 1.25;
    float l = luma(col);
    // Geometry: second difference of inverse depth, relative to the centre.
    float wc = invZ(uv);
    float wl = invZ(uv - vec2(px.x, 0.0));
    float wr = invZ(uv + vec2(px.x, 0.0));
    float wd = invZ(uv - vec2(0.0, px.y));
    float wu = invZ(uv + vec2(0.0, px.y));
    float crease = (abs(wl + wr - 2.0 * wc) + abs(wu + wd - 2.0 * wc)) / wc;
    float dist = -getViewZ(depth);
    float geo = smoothstep(0.006, 0.05, crease) * mix(0.22, 1.0, smoothstep(150.0, 35.0, dist));
    // Luminance edges (windows, signs), kept weaker than the geometry.
    float gx = luma(texture2D(inputBuffer, uv + vec2(px.x, 0.0)).rgb) - luma(texture2D(inputBuffer, uv - vec2(px.x, 0.0)).rgb);
    float gy = luma(texture2D(inputBuffer, uv + vec2(0.0, px.y)).rgb) - luma(texture2D(inputBuffer, uv - vec2(0.0, px.y)).rgb);
    float edge = smoothstep(0.04, 0.2, length(vec2(gx, gy)));
    vec3 vision = vec3(0.02, 0.04, 0.05) + pow(l, 0.8) * vec3(0.17, 0.3, 0.34);
    vision += geo * vec3(1.0, 0.62, 0.28) + edge * (1.0 - geo) * vec3(0.5, 0.36, 0.2) * 0.45;
    vision *= 0.84 + 0.16 * sin(uv.y * resolution.y * 0.9 - uTime * 7.0);
    vision += step(0.997, h1(floor(uv.y * 180.0) + floor(uTime * 12.0))) * 0.08;
    col = mix(col, vision, uVision);
  }
  float vig = smoothstep(0.98, 0.28, length(uv - 0.5));
  col *= mix(1.0, vig, uVignette);
  col += (h2(uv * resolution + uTime) - 0.5) * uGrain;
  outputColor = vec4(max(col, 0.0), inputColor.a);
}
`;

export class SignalEffect extends Effect {
  constructor() {
    super('SignalEffect', fragment, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH, // the VISION wireframe reads the depth buffer
      uniforms: new Map<string, Uniform>([
        ['uTime', new Uniform(0)],
        ['uVhs', new Uniform(0)],
        ['uGlitch', new Uniform(0)],
        ['uGrain', new Uniform(0.035)],
        ['uVignette', new Uniform(0.5)],
        ['uVision', new Uniform(0)],
      ]),
    });
  }

  set(values: { time: number; vhs: number; glitch: number; grain: number; vignette: number; vision: number }) {
    const u = this.uniforms;
    u.get('uTime')!.value = values.time;
    u.get('uVhs')!.value = values.vhs;
    u.get('uGlitch')!.value = values.glitch;
    u.get('uGrain')!.value = values.grain;
    u.get('uVignette')!.value = values.vignette;
    u.get('uVision')!.value = values.vision;
  }
}
