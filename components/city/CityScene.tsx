'use client';

import { OrbitControls, OrthographicCamera } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef, useState, type RefObject } from 'react';
import { CameraRig, DEFAULT_VIEW_DIRECTION } from './CameraRig';
import { IsometricIsland } from './IsometricIsland';
import { LANDMARK_POINTS, Landmarks } from './Landmarks';
import { layoutCity, type CityEntry } from './layout';
import { MemoryPin } from './MemoryPin';
import { RestaurantBuilding, heightForRank } from './RestaurantBuilding';
import type { Person } from './SpotCallout';
import { useReducedMotion } from './useReducedMotion';

export interface SceneEntry extends CityEntry {
  people?: Person[];
}

export interface CitySceneProps {
  entries: SceneEntry[];
  selectedId: string | null;
  onSelect: (placeId: string | null) => void;
  /** Pixels to shift a focused spot so it stays clear of open sheets. */
  focusOffset?: { x: number; y: number };
  /** Bump to send the camera home and facing north-east (Esc, recenter button). */
  resetSignal?: number;
  /** Compass needle element the camera turns with its heading. */
  compassRef?: RefObject<HTMLElement | null>;
}

/** Zoom level above which every spot shows its callout, not just the top ones. */
const CALLOUT_ZOOM = 15;

export function CityScene({ entries, selectedId, onSelect, focusOffset, resetSignal = 0, compassRef }: CitySceneProps) {
  const reducedMotion = useReducedMotion();
  const layout = useMemo(() => layoutCity(entries), [entries]);
  const [closeUp, setCloseUp] = useState(false);
  // drei <Html> callouts render into this fixed layer. Without a fixed target
  // they remount when the canvas connects its events, which drops some.
  const labelLayer = useRef<HTMLDivElement>(null!);
  const initialCamera = useRef<[number, number, number]>([
    layout.home.x + DEFAULT_VIEW_DIRECTION.x * 120,
    DEFAULT_VIEW_DIRECTION.y * 120,
    layout.home.z + DEFAULT_VIEW_DIRECTION.z * 120,
  ]);

  const focus = useMemo<[number, number, number] | null>(() => {
    const hit = layout.placed.find((p) => p.place.id === selectedId);
    if (!hit) return null;
    const h = hit.place.kind === 'place' ? 2.4 : heightForRank(hit.rank) * 0.45;
    return [hit.x, h, hit.z];
  }, [layout, selectedId]);

  return (
    <div className="city-scene">
      <Canvas dpr={[1, 2]} onPointerMissed={() => onSelect(null)} gl={{ antialias: true }}>
        <OrthographicCamera makeDefault position={initialCamera.current} zoom={8} near={-500} far={1500} />
        <OrbitControls
          makeDefault
          target={[layout.home.x, 0, layout.home.z]}
          enableDamping
          dampingFactor={0.08}
          minPolarAngle={Math.PI / 8}
          maxPolarAngle={Math.PI / 2.4}
          minZoom={2}
          maxZoom={120}
          zoomToCursor
        />
        <ZoomWatcher threshold={CALLOUT_ZOOM} onChange={setCloseUp} />

        <hemisphereLight args={['#FFFFFF', '#C9B79C', 1.05]} />
        <directionalLight position={[60, 110, 40]} intensity={1.8} color="#FFF4E0" />
        <directionalLight position={[-50, 40, -70]} intensity={0.4} color="#CFE2FF" />

        <IsometricIsland layout={layout} keepClear={LANDMARK_POINTS} reducedMotion={reducedMotion}>
          <Landmarks labelLayer={labelLayer} />
          {layout.placed.map((entry) => {
            const common = {
              place: entry.place,
              selected: entry.place.id === selectedId,
              onSelect,
              labelLayer,
              reducedMotion,
              people: entry.people ?? [],
              showCallout: closeUp,
            };
            return entry.place.kind === 'place' ? (
              <MemoryPin
                key={entry.place.id}
                {...common}
                position={[entry.x, 0, entry.z]}
                memoryCount={entry.memoryCount ?? 0}
              />
            ) : (
              <RestaurantBuilding
                key={entry.place.id}
                {...common}
                rank={entry.rank}
                position={[entry.x, 0, entry.z]}
                delay={0.15 + Math.min(entry.rank, 20) * 0.08}
                variant={entry.variant}
                compareLabel={entry.compareLabel}
                memoryCount={entry.memoryCount}
              />
            );
          })}
        </IsometricIsland>

        <CameraRig
          focus={focus}
          home={layout.home}
          offsetX={focus ? focusOffset?.x ?? 0 : 0}
          offsetY={focus ? focusOffset?.y ?? 0 : 0}
          resetSignal={resetSignal}
          compassRef={compassRef}
          reducedMotion={reducedMotion}
        />
      </Canvas>
      <div ref={labelLayer} className="label-layer" />
    </div>
  );
}

function ZoomWatcher({ threshold, onChange }: { threshold: number; onChange: (closeUp: boolean) => void }) {
  const camera = useThree((s) => s.camera);
  const last = useRef<boolean | null>(null);
  useFrame(() => {
    const closeUp = camera.zoom >= threshold;
    if (closeUp !== last.current) {
      last.current = closeUp;
      onChange(closeUp);
    }
  });
  return null;
}

export default CityScene;
