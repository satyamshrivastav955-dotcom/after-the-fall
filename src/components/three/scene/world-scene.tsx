'use client';

import { MeshReflectorMaterial } from '@react-three/drei';
import { Component, Suspense, useCallback, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { CameraRig } from '../camera-rig';
import { MANIFEST_URL } from '../config';
import { AtmosDriver } from '../fx/atmos-driver';
import { Ash, FogCards, Lights } from '../fx/atmosphere';
import { HudSync } from '../fx/hud-sync';
import { MotionClock } from '../fx/motion';
import { Rain } from '../fx/rain';
import { RevealFx } from '../fx/reveal';
import { Warmup } from '../fx/warmup';
import type { Quality } from '../quality';
import { EngineerMover, PlaceholderEngineer, PlaceholderMachine } from './actors';
import { MarkersContext, useMarkers } from './context';
import { GltfWorld, type Manifest } from './gltf-world';
import { DEFAULT_MARKERS, type Markers } from './markers';
import { PlaceholderCity } from './placeholder-city';

type Source = { kind: 'loading' } | { kind: 'placeholder' } | { kind: 'gltf'; manifest: Manifest };

function useManifest(): Source {
  const [source, setSource] = useState<Source>({ kind: 'loading' });
  useEffect(() => {
    let cancelled = false;
    fetch(MANIFEST_URL, { cache: 'no-cache' })
      .then((response) => (response.ok ? response.json() : null))
      .then((json: Manifest | null) => {
        if (cancelled) return;
        const ok = json && json.files?.environment && json.files?.machine && json.files?.engineer;
        setSource(ok ? { kind: 'gltf', manifest: json } : { kind: 'placeholder' });
      })
      .catch(() => { if (!cancelled) setSource({ kind: 'placeholder' }); });
    return () => { cancelled = true; };
  }, []);
  return source;
}

/** Wet-street sheen: a reflector laid just above GROUND_street (desktop tier only). */
function WetGround() {
  const { ground } = useMarkers();
  const w = ground.max.x - ground.min.x;
  const d = ground.max.y - ground.min.y;
  return (
    <mesh position={[(ground.min.x + ground.max.x) / 2, ground.y + 0.012, (ground.min.y + ground.max.y) / 2]} rotation-x={-Math.PI / 2} renderOrder={1}>
      <planeGeometry args={[w, d]} />
      <MeshReflectorMaterial
        resolution={512}
        blur={[260, 60]}
        mixBlur={1}
        mixStrength={1.6}
        mixContrast={1}
        roughness={0.85}
        metalness={0.35}
        depthScale={0.6}
        minDepthThreshold={0.4}
        maxDepthThreshold={1.2}
        mirror={0.45}
        color="#0d1519"
        transparent
        opacity={0.75}
      />
    </mesh>
  );
}

function Placeholder({ quality, children }: { quality: Quality; children: ReactNode }) {
  const speedRef = useRef(0);
  return (
    <MarkersContext.Provider value={DEFAULT_MARKERS}>
      <PlaceholderCity quality={quality} />
      <PlaceholderMachine outlines={quality.outlines} />
      <EngineerMover path={DEFAULT_MARKERS.path} speedRef={speedRef} facing={1}>
        <PlaceholderEngineer speedRef={speedRef} outlines={quality.outlines} />
      </EngineerMover>
      {children}
    </MarkersContext.Provider>
  );
}

function Gltf({ manifest, quality, children }: { manifest: Manifest; quality: Quality; children: ReactNode }) {
  const [markers, setMarkers] = useState<Markers | null>(null);
  const onMarkers = useCallback((m: Markers) => setMarkers(m), []);
  return (
    <>
      <GltfWorld manifest={manifest} quality={quality} onMarkers={onMarkers} />
      {markers && <MarkersContext.Provider value={markers}>{children}</MarkersContext.Provider>}
    </>
  );
}

/** Everything inside the canvas: world (GLB or placeholder), lights, effects, camera. */
export function WorldScene({ quality }: { quality: Quality }) {
  const source = useManifest();
  const reduced = quality.rain === 0;
  const shared = (
    <>
      <Lights pointLights={quality.pointLights} />
      <FogCards count={quality.fogCards} />
      {!reduced && <Rain count={quality.rain} splashes={quality.splashes} />}
      {quality.ash > 0 && <Ash count={quality.ash} />}
      {quality.reflector && <WetGround />}
      <RevealFx />
      <CameraRig />
      <HudSync />
      <Warmup />
    </>
  );

  return (
    <>
      <MotionClock />
      <AtmosDriver />
      {source.kind === 'placeholder' && <Placeholder quality={quality}>{shared}</Placeholder>}
      {source.kind === 'gltf' && (
        <GltfBoundary fallback={<Placeholder quality={quality}>{shared}</Placeholder>}>
          <Suspense fallback={null}>
            <Gltf manifest={source.manifest} quality={quality}>{shared}</Gltf>
          </Suspense>
        </GltfBoundary>
      )}
    </>
  );
}


/** If a GLB fails to load or parse, fall back to the placeholder scene instead of losing the canvas. */
class GltfBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('[after-the-fall] GLB load failed, using placeholder scene', error, info.componentStack);
  }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
