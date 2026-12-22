import type * as THREE from 'three';

/**
 * Scene objects other systems need to reach every frame (light/weather driver, reveal effects, HUD tracker).
 * Written by whichever world is mounted (GLB or placeholder), cleared on unmount. three.js objects only;
 * nothing here triggers React renders.
 */
export const registry = {
  /** Unlit baked surfaces (M_baked_*): the light/weather system scales their colour. */
  baked: new Set<THREE.MeshBasicMaterial>(),
  /** The group EngineerMover moves along PATH_engineer_*. */
  engineer: null as THREE.Object3D | null,
  machine: null as THREE.Object3D | null,
  sensor: null as THREE.Object3D | null,
  /** The sensor's lens (amber eye), if the GLB has one. */
  lens: null as THREE.Object3D | null,
};
