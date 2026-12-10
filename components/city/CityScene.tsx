'use client';

import { OrbitControls, OrthographicCamera } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import { CameraRig } from './CameraRig';
import { IsometricIsland, PAVEMENT_TOP } from './IsometricIsland';
import { layoutCity, type CityEntry } from './layout';
import { RestaurantBuilding, heightForRank } from './RestaurantBuilding';
import { useReducedMotion } from './useReducedMotion';

export interface CitySceneProps {
  entries: CityEntry[];
  selectedId: string | null;
  onSelect: (placeId: string | null) => void;
  /** Pixels the focused building is shifted left to stay clear of the drawer. */
  focusOffsetX?: number;
}

export function CityScene({ entries, selectedId, onSelect, focusOffsetX = 0 }: CitySceneProps) {
  const reducedMotion = useReducedMotion();
  const layout = useMemo(() => layoutCity(entries), [entries]);
  const [userHasOrbited, setUserHasOrbited] = useState(false);
  // drei <Html> labels render into this fixed layer. Without a fixed target they
  // remount when the canvas connects its events, which drops some labels.
  const labelLayer = useRef<HTMLDivElement>(null!);

  const focus = useMemo<[number, number, number] | null>(() => {
    const hit = layout.placed.find((p) => p.place.id === selectedId);
    if (!hit) return null;
    return [hit.lot.x, PAVEMENT_TOP + heightForRank(hit.rank) * 0.45, hit.lot.z];
  }, [layout, selectedId]);

  return (
    <div className="city-scene">
    <Canvas dpr={[1, 2]} onPointerMissed={() => onSelect(null)} gl={{ antialias: true }}>
      <OrthographicCamera makeDefault position={[32, 30, 32]} zoom={18} near={-200} far={500} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minPolarAngle={Math.PI / 7}
        maxPolarAngle={Math.PI / 2.35}
        minZoom={6}
        maxZoom={90}
        autoRotate={!reducedMotion && !selectedId && !userHasOrbited}
        autoRotateSpeed={0.35}
        onStart={() => setUserHasOrbited(true)}
      />

      <hemisphereLight args={['#FFFFFF', '#B9A48A', 1.1]} />
      <directionalLight position={[14, 26, 10]} intensity={1.7} />
      <directionalLight position={[-12, 10, -16]} intensity={0.35} color="#BFD7FF" />

      <IsometricIsland layout={layout} reducedMotion={reducedMotion}>
        {layout.placed.map((entry) => (
          <RestaurantBuilding
            key={entry.place.id}
            place={entry.place}
            rank={entry.rank}
            position={[entry.lot.x, 0, entry.lot.z]}
            selected={entry.place.id === selectedId}
            onSelect={onSelect}
            delay={0.15 + entry.rank * 0.09}
            reducedMotion={reducedMotion}
            labelLayer={labelLayer}
          />
        ))}
      </IsometricIsland>

      <CameraRig focus={focus} islandSize={layout.islandSize} offsetX={focus ? focusOffsetX : 0} reducedMotion={reducedMotion} />
    </Canvas>
    <div ref={labelLayer} className="label-layer" />
    </div>
  );
}

export default CityScene;
