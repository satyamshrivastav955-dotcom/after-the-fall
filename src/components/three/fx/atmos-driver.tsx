'use client';

/* eslint-disable react-hooks/immutability -- scene background, fog and material colours are three.js state, updated imperatively in the frame loop outside React render. */

import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { atmos, PRESETS, updateAtmos } from '../scene/atmos';
import { registry } from '../scene/registry';

/**
 * Applies the light-and-weather blend (scene/atmos.ts) every frame: sky, fog and the baked surfaces.
 * Lights, rain, fog cards and emissives read `atmos` themselves. Runs before everything else.
 */
export function AtmosDriver() {
  const scene = useThree((state) => state.scene);
  const background = useMemo(() => PRESETS.deadCity.sky.clone(), []);
  const fog = useMemo(() => new THREE.Fog(PRESETS.deadCity.haze.clone(), PRESETS.deadCity.fogNear, PRESETS.deadCity.fogFar), []);

  useLayoutEffect(() => {
    scene.background = background;
    scene.fog = fog;
    return () => { scene.background = null; scene.fog = null; };
  }, [scene, background, fog]);

  useFrame(() => {
    updateAtmos();
    const lit = Math.min(1, atmos.exposure);
    background.copy(atmos.sky).multiplyScalar(lit);
    fog.color.copy(atmos.haze).multiplyScalar(lit);
    fog.near = atmos.fogNear;
    fog.far = atmos.fogFar;
    for (const material of registry.baked) {
      const base = (material.userData.base as THREE.Color | undefined) ?? (material.userData.base = material.color.clone());
      material.color.copy(base).multiply(atmos.tint).multiplyScalar(atmos.exposure);
    }
  }, -5);

  return null;
}
