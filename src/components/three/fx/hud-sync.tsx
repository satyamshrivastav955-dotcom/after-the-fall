'use client';

/* eslint-disable react-hooks/immutability -- scratch vectors and DOM styles are mutated imperatively in the frame loop, outside React render. */

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useMarkers } from '../scene/context';
import { smooth } from '../scene/math';
import { registry } from '../scene/registry';
import { live, world } from '../store';
import { visionAt, visionLostAt, wakeAt, wakePhase } from '../story';
import { HUD_IDS, VISION_BOX_COUNT } from '@/components/story/hud-ids';
import { machineView } from '@/content/world';

interface Rect { x: number; y: number; w: number; h: number }

const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new THREE.Vector3(x, y, z))));

/**
 * Drives the DOM overlays of the story (components/story/story-hud.tsx) from the canvas, after the camera
 * has moved: the intro reticle and amber flash on the Engineer, the machine's wake scan, and the machine-view
 * detection boxes. Writes styles directly (no React renders). Everything hides under reduced motion.
 */
export function HudSync() {
  const markers = useMarkers();
  const els = useRef<Record<string, HTMLElement | null>>({});
  const labelled = useRef<unknown>(null);
  const v = useMemo(() => ({ p: new THREE.Vector3(), c: new THREE.Vector3() }), []);
  const targets = useMemo(() => [
    { label: machineView.operator, half: new THREE.Vector3(0.42, 0.95, 0.42), center: null as THREE.Vector3 | null },
    ...markers.tracks.slice(0, VISION_BOX_COUNT - 1).map((track) => ({ label: `${machineView.vehicle} · ${track.label.toUpperCase()}`, half: track.half, center: track.center })),
  ], [markers.tracks]);

  const el = (id: string) => (els.current[id] ??= document.getElementById(id));

  useFrame((state) => {
    const { camera, size } = state;
    const s = world.get();
    const story = !s.reducedMotion;

    const project = (center: THREE.Vector3, half: THREE.Vector3): Rect | null => {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const corner of corners) {
        v.p.copy(corner).multiply(half).add(center).project(camera);
        if (v.p.z > 1 || v.p.z < -1) return null;
        const x = (v.p.x * 0.5 + 0.5) * size.width;
        const y = (-v.p.y * 0.5 + 0.5) * size.height;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      if (maxX < 0 || minX > size.width || maxY < 0 || minY > size.height) return null;
      return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    };
    const place = (node: HTMLElement, r: Rect) => {
      node.style.transform = `translate3d(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px, 0)`;
      node.style.width = `${r.w.toFixed(1)}px`;
      node.style.height = `${r.h.toFixed(1)}px`;
    };

    const engineer = registry.engineer;
    let engineerRect: Rect | null = null;
    if (engineer) {
      engineer.getWorldPosition(v.c);
      v.c.y += 0.92;
      engineerRect = project(v.c, targets[0].half);
    }

    // Intro: reticle while the scanner sweeps, amber flash centred on the Engineer.
    const reticle = el(HUD_IDS.reticle);
    if (reticle) {
      const on = story && live.scanBeam >= 0 && engineerRect !== null;
      reticle.dataset.on = on ? 'true' : 'false';
      if (on && engineerRect) {
        const pad = Math.max(10, engineerRect.h * 0.25);
        place(reticle, { x: engineerRect.x - pad, y: engineerRect.y - pad, w: engineerRect.w + pad * 2, h: engineerRect.h + pad * 2 });
      }
    }
    const flash = el(HUD_IDS.flash);
    if (flash) {
      const amount = story ? live.pulse : 0;
      flash.style.opacity = amount.toFixed(3);
      if (amount > 0 && engineerRect) {
        flash.style.setProperty('--x', `${(engineerRect.x + engineerRect.w / 2).toFixed(0)}px`);
        flash.style.setProperty('--y', `${(engineerRect.y + engineerRect.h * 0.4).toFixed(0)}px`);
      }
    }

    // The machine wakes: scan band down the screen, then UNREGISTERED OPERATOR DETECTED.
    const w = story && s.intro === 'done' ? wakeAt(live.street) : 0;
    const wake = el(HUD_IDS.wake);
    if (wake) {
      const scanOn = wakePhase.scanOn(w);
      const detected = wakePhase.detected(w);
      wake.dataset.on = scanOn || detected > 0.01 ? 'true' : 'false';
      wake.style.setProperty('--scan', wakePhase.scan(w).toFixed(4));
      wake.style.setProperty('--band', scanOn ? '1' : '0');
      wake.style.setProperty('--detected', detected.toFixed(3));
    }

    // Machine view: detection boxes on the Engineer and the abandoned vehicles.
    const vision = story && s.intro === 'done' ? visionAt(live.street) : 0;
    const lost = story ? visionLostAt(live.shaft) : 0;
    const root = el(HUD_IDS.vision);
    if (root) {
      root.dataset.on = vision > 0.01 ? 'true' : 'false';
      // Gone before the Underground covers the screen: the skills must read cleanly.
      root.style.setProperty('--vision', (vision * (1 - smooth(0.75, 1, live.shaft))).toFixed(3));
      root.style.setProperty('--lost', lost.toFixed(3));
      const boxes = root.querySelectorAll<HTMLElement>('[data-box]');
      if (labelled.current !== targets && boxes.length) {
        boxes.forEach((box, i) => { const label = box.querySelector('[data-label]'); if (label) label.textContent = targets[i]?.label ?? ''; });
        labelled.current = targets;
      }
      boxes.forEach((box, i) => {
        const target = targets[i];
        let rect: Rect | null = null;
        if (vision > 0.01 && lost < 0.99 && target) {
          // The operator box drops as soon as the feed reports him lost (he is on the shaft ladder by then).
          if (i === 0) rect = lost < 0.35 ? engineerRect : null;
          else if (target.center && target.center.distanceTo(camera.position) < 70) rect = project(target.center, target.half);
        }
        const show = rect !== null && rect.w < size.width * 0.7 && rect.h > 6;
        box.dataset.on = show ? 'true' : 'false';
        if (show && rect) place(box, rect);
      });
    }
  }, -0.5);

  return null;
}
