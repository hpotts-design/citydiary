'use client';

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useRef, useState, type RefObject } from 'react';
import type { Group } from 'three';
import type { Place } from '../../types/citydiary';
import { SpotCallout, type Person } from './SpotCallout';
import { easeFactor } from './useReducedMotion';

// A glossy 3D map pin for places that hold memories rather than rankings:
// a teardrop head on a soft glow ring, gently bobbing and turning.

export const MEMORY_COLOR = '#7C3AED';

interface MemoryPinProps {
  place: Place;
  position: [number, number, number];
  memoryCount: number;
  people: readonly Person[];
  selected: boolean;
  onSelect: (placeId: string) => void;
  labelLayer: RefObject<HTMLDivElement>;
  reducedMotion: boolean;
  showCallout: boolean;
}

export function MemoryPin({
  place,
  position,
  memoryCount,
  people,
  selected,
  onSelect,
  labelLayer,
  reducedMotion,
  showCallout,
}: MemoryPinProps) {
  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const grow = useRef(0.001);
  const [hovered, setHovered] = useState(false);

  useFrame((state, delta) => {
    grow.current += (1 - grow.current) * easeFactor(delta, 3, reducedMotion);
    if (root.current) {
      root.current.scale.setScalar(grow.current);
      const k = easeFactor(delta, 4, reducedMotion);
      root.current.position.x += (position[0] - root.current.position.x) * k;
      root.current.position.z += (position[2] - root.current.position.z) * k;
    }
    if (head.current && !reducedMotion) {
      head.current.position.y = 2.2 + Math.sin(state.clock.elapsedTime * 1.6 + place.name.length) * 0.15;
      head.current.rotation.y += delta * 0.6;
    }
  });

  return (
    <group
      ref={root}
      position={position}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = '';
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect(place.id);
      }}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.45, selected ? 1.25 : 0.95, 40]} />
        <meshBasicMaterial color={selected ? '#15803D' : MEMORY_COLOR} transparent opacity={0.45} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 1.4, 8]} />
        <meshStandardMaterial color="#E9E5F5" />
      </mesh>
      <group ref={head} position={[0, 2.2, 0]}>
        {/* Teardrop: sphere on an inverted cone */}
        <mesh>
          <sphereGeometry args={[0.62, 32, 24]} />
          <meshStandardMaterial color={MEMORY_COLOR} metalness={0.25} roughness={0.18} />
        </mesh>
        <mesh position={[0, -0.62, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.5, 0.85, 32]} />
          <meshStandardMaterial color={MEMORY_COLOR} metalness={0.25} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0.02, 0.56]}>
          <circleGeometry args={[0.3, 32]} />
          <meshStandardMaterial color="#FFFFFF" emissive="#FFFFFF" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0, 0.02, -0.56]} rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[0.3, 32]} />
          <meshStandardMaterial color="#FFFFFF" emissive="#FFFFFF" emissiveIntensity={0.4} />
        </mesh>
      </group>
      <SpotCallout
        labelLayer={labelLayer}
        y={3.4}
        name={place.name}
        meta={`${memoryCount} ${memoryCount === 1 ? 'memory' : 'memories'}${place.neighborhood ? ` · ${place.neighborhood}` : ''}`}
        people={people}
        visible={hovered || selected || showCallout}
        selected={selected}
      />
    </group>
  );
}
