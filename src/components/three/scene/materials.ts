import * as THREE from 'three';
import { PALETTE } from '../config';

/** 3-step cel ramp shared by every toon material (nearest filtering keeps the bands hard). */
let ramp: THREE.DataTexture | null = null;
export function toonRamp(): THREE.DataTexture {
  if (ramp) return ramp;
  const data = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 255, 255, 255, 255]);
  ramp = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return ramp;
}

export function toon(color: THREE.ColorRepresentation, extra: Partial<THREE.MeshToonMaterialParameters> = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: toonRamp(), ...extra });
}

export function emissive(color: THREE.ColorRepresentation, intensity = 2.2) {
  return new THREE.MeshStandardMaterial({ color: '#000000', emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 1, metalness: 0 });
}

export const INK = PALETTE.voidDeep;

/**
 * Converts Lane C's GLB materials by name prefix (docs/pipeline.md):
 * M_baked_* → unlit (baked texture × COLOR_0 vertex shading), M_toon_* → toon ramp,
 * M_emit_* → kept as glTF emissive (flicker candidates), M_glass_* → transparent.
 * Returns the toon meshes (for outlines), emissive materials (flicker, wake, light level) and the baked
 * materials (the light-and-weather system scales them).
 */
export function convertMaterials(root: THREE.Object3D) {
  const toonMeshes: THREE.Mesh[] = [];
  const emissives: THREE.MeshStandardMaterial[] = [];
  const baked: THREE.MeshBasicMaterial[] = [];
  const cache = new Map<string, THREE.Material>();
  const ids = new Map<THREE.Material, number>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    // Baked shading lives in COLOR_0. Only enable vertex colours where the attribute exists,
    // otherwise WebGL feeds (0,0,0) and the surface renders black.
    const hasColor = Boolean(mesh.geometry.getAttribute('color'));
    const swap = (material: THREE.Material) => {
      if (!ids.has(material)) ids.set(material, ids.size);
      const key = `${ids.get(material)}:${hasColor ? 1 : 0}`;
      const cached = cache.get(key);
      if (cached) return cached;
      const source = material as THREE.MeshStandardMaterial;
      const name = material.name || '';
      let next: THREE.Material = material;
      if (name.startsWith('M_baked_')) {
        // Lane C exports the bake as baseColor or (graybox v5) as an emissive texture over a black base.
        const map = source.map ?? source.emissiveMap ?? null;
        if (map) {
          map.colorSpace = THREE.SRGBColorSpace;
          map.wrapS = THREE.RepeatWrapping; // UVs run outside [0, 1]
          map.wrapT = THREE.RepeatWrapping;
          map.needsUpdate = true;
        }
        const basic = new THREE.MeshBasicMaterial({
          name, map, vertexColors: hasColor, color: map || hasColor ? 0xffffff : source.color,
          fog: true, side: source.side, transparent: source.transparent, alphaTest: source.alphaTest,
        });
        baked.push(basic);
        next = basic;
      } else if (name.startsWith('M_toon_')) {
        next = new THREE.MeshToonMaterial({ name, map: source.map ?? null, color: source.color, gradientMap: toonRamp(), side: source.side });
      } else if (name.startsWith('M_emit_')) {
        if (source.isMeshStandardMaterial && !emissives.includes(source)) emissives.push(source);
      } else if (name.startsWith('M_glass_')) {
        source.transparent = true;
        source.opacity = Math.min(source.opacity, 0.45);
        source.depthWrite = false;
      }
      cache.set(key, next);
      return next;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    // Outline only all-toon meshes; signboards and other emissive parts stay clean.
    if (list.every((m) => m.name.startsWith('M_toon_'))) toonMeshes.push(mesh);
  });
  return { toonMeshes, emissives, baked };
}
