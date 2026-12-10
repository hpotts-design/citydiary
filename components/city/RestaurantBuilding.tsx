'use client';

import { Edges, RoundedBox } from '@react-three/drei';
import { useFrame, type ThreeElements, type ThreeEvent } from '@react-three/fiber';
import { createContext, useContext, useMemo, useRef, useState, type RefObject } from 'react';
import { AdditiveBlending, MeshBasicMaterial, type Group, type MeshStandardMaterial } from 'three';
import type { Place } from '../../types/citydiary';
import { cuisineStyle, type CuisineStyle } from './cuisine';
import type { BuildingVariant } from './layout';
import { SpotCallout, type Person } from './SpotCallout';
import { easeFactor } from './useReducedMotion';

// Every building is procedural: boxes, rounded boxes, cylinders and cones.
//
//   rank 1-3   flagship tower, neon corner pillars, glowing rooftop rank badge
//   rank 4-10  storefront with a striped awning and lit window
//   rank 11+   street-level food cart with a striped umbrella
//
// Height eases toward its target in useFrame, so a building springs up when it
// first appears and grows or shrinks smoothly when its rank changes. Parts in
// the `body` group are unit height and are scaled; parts in the `top` group
// ride on the roof at the current height.
//
// Compare mode variants:
//   consensus  both people ranked it: dual-color light beacon + a badge with
//              both ranks ("You: #1 | Sam: #3")
//   blueprint  only the friend ranked it: translucent holographic blueprint

export type Tier = 'flagship' | 'storefront' | 'cart';

export function tierForRank(rank: number): Tier {
  if (rank <= 3) return 'flagship';
  if (rank <= 10) return 'storefront';
  return 'cart';
}

export function heightForRank(rank: number): number {
  const tier = tierForRank(rank);
  if (tier === 'flagship') return 9 - (rank - 1) * 1.5; // 9, 7.5, 6
  if (tier === 'storefront') return 3.4 - (rank - 4) * 0.2; // 3.4 down to 2.2
  return 1.55; // umbrella top
}

export const TIER_LABELS: Record<Tier, string> = {
  flagship: 'Flagship tower',
  storefront: 'Storefront',
  cart: 'Food cart',
};

export interface RestaurantBuildingProps {
  place: Place;
  rank: number;
  position: [number, number, number];
  selected: boolean;
  onSelect: (placeId: string) => void;
  /** Seconds to wait before springing up, for a staggered entrance. */
  delay?: number;
  reducedMotion: boolean;
  /** Fixed DOM layer for drei <Html> labels. */
  labelLayer: RefObject<HTMLDivElement>;
  variant?: BuildingVariant;
  /** Compare badge text for consensus landmarks. */
  compareLabel?: string;
  memoryCount?: number;
  /** People who ranked it or left memories (callout avatars). */
  people?: readonly Person[];
  /** Show the callout even when not hovered (zoomed in close). */
  showCallout?: boolean;
}

/** Compare mode colors: you (blue) and your friend (pink). */
export const COMPARE_COLORS = { you: '#3B82F6', friend: '#EC4899' } as const;

// Blueprint skin: when set, every part renders with this hologram material.
const SkinContext = createContext<MeshBasicMaterial | null>(null);

function Mat(props: ThreeElements['meshStandardMaterial']) {
  const hologram = useContext(SkinContext);
  if (hologram) {
    return (
      <>
        <primitive object={hologram} attach="material" />
        <Edges color="#7DD3FC" threshold={20} />
      </>
    );
  }
  return <meshStandardMaterial {...props} />;
}

const MIN_HEIGHT = 0.001;

export function RestaurantBuilding({
  place,
  rank,
  position,
  selected,
  onSelect,
  delay = 0,
  reducedMotion,
  labelLayer,
  variant = 'normal',
  compareLabel,
  memoryCount = 0,
  people = [],
  showCallout = false,
}: RestaurantBuildingProps) {
  const hologram = useMemo(
    () =>
      variant === 'blueprint'
        ? new MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.26, depthWrite: false })
        : null,
    [variant],
  );
  const tier = tierForRank(rank);
  const target = heightForRank(rank);
  const style = cuisineStyle(place.cuisine);

  const root = useRef<Group>(null);
  const firstPosition = useRef(position);
  const height = useRef(MIN_HEIGHT);
  const startAt = useRef<number | null>(null);
  const body = useRef<Group>(null);
  const top = useRef<Group>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((state, delta) => {
    if (startAt.current === null) startAt.current = state.clock.elapsedTime + (reducedMotion ? 0 : delay);
    const goal = state.clock.elapsedTime < startAt.current ? MIN_HEIGHT : target;
    height.current += (goal - height.current) * easeFactor(delta, 3.2, reducedMotion);
    const h = Math.max(MIN_HEIGHT, height.current);
    // Glide to a new lot when the layout changes (e.g. a spot was added)
    if (root.current) {
      const k = easeFactor(delta, 4, reducedMotion);
      root.current.position.x += (position[0] - root.current.position.x) * k;
      root.current.position.z += (position[2] - root.current.position.z) * k;
    }
    if (body.current) body.current.scale.y = h;
    if (top.current) {
      top.current.position.y = h;
      top.current.visible = h > 0.05;
    }
    if (hologram) hologram.opacity = reducedMotion ? 0.26 : 0.22 + Math.sin(state.clock.elapsedTime * 3 + rank) * 0.06;
  });

  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  };
  const handleOut = () => {
    setHovered(false);
    document.body.style.cursor = '';
  };
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onSelect(place.id);
  };

  return (
    <SkinContext.Provider value={hologram}>
    <group ref={root} position={firstPosition.current} onPointerOver={handleOver} onPointerOut={handleOut} onClick={handleClick}>
      {/* Selection ring on the pavement */}
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[1.55, 1.75, 48]} />
          <meshBasicMaterial color="#15803D" toneMapped={false} />
        </mesh>
      )}

      <group ref={body} scale={[1, MIN_HEIGHT, 1]}>
        {tier === 'flagship' && <FlagshipBody style={style} />}
        {tier === 'storefront' && <StorefrontBody style={style} />}
      </group>

      {tier === 'storefront' && <StorefrontFront style={style} />}
      {tier === 'cart' && <FoodCart style={style} />}

      <group ref={top} visible={false}>
        {tier === 'flagship' && (
<FlagshipCrown style={style} rank={rank} reducedMotion={reducedMotion} />
        )}
        {variant === 'consensus' && (
<ConsensusBeacon reducedMotion={reducedMotion} />
        )}
        {tier === 'storefront' && <StorefrontRoof style={style} />}
        {tier === 'cart' && <CartUmbrella style={style} />}
        <SpotCallout
          labelLayer={labelLayer}
          y={tier === 'flagship' ? 1.9 : tier === 'storefront' ? 1.0 : 0.5}
          name={place.name}
          meta={[
            variant === 'blueprint' ? 'Friend only' : null,
            place.cuisine ?? 'Restaurant',
            memoryCount > 0 ? `${memoryCount} ${memoryCount === 1 ? 'memory' : 'memories'}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          people={people}
          rank={variant === 'blueprint' ? undefined : variant === 'consensus' ? undefined : rank}
          neon={tier === 'flagship' && variant === 'normal' ? style.neon : undefined}
          compare={variant === 'consensus' ? compareLabel : undefined}
          visible={hovered || selected || showCallout || tier === 'flagship' || variant === 'consensus'}
          selected={selected}
        />
      </group>
    </group>
    </SkinContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Flagship tower (rank 1-3)
// ---------------------------------------------------------------------------

function FlagshipBody({ style }: { style: CuisineStyle }) {
  const pillars = useMemo(
    () =>
      [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const,
    [],
  );
  return (
    <>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[2.1, 1, 2.1]} />
        <Mat color={style.dark} metalness={0.45} roughness={0.3} />
      </mesh>
      {/* Lit window columns on the two faces the camera sees most */}
      {[-0.55, 0, 0.55].map((x) => (
        <mesh key={`fz${x}`} position={[x, 0.5, 1.056]}>
          <boxGeometry args={[0.26, 0.96, 0.02]} />
          <Mat color={style.base} emissive={style.base} emissiveIntensity={0.55} />
        </mesh>
      ))}
      {[-0.55, 0, 0.55].map((z) => (
        <mesh key={`fx${z}`} position={[1.056, 0.5, z]}>
          <boxGeometry args={[0.02, 0.96, 0.26]} />
          <Mat color={style.base} emissive={style.base} emissiveIntensity={0.55} />
        </mesh>
      ))}
      {/* Neon corner pillars */}
      {pillars.map(([sx, sz]) => (
        <mesh key={`${sx}${sz}`} position={[sx * 1.07, 0.5, sz * 1.07]}>
          <boxGeometry args={[0.09, 1, 0.09]} />
          <Mat color={style.neon} emissive={style.neon} emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

function FlagshipCrown({ style, rank, reducedMotion }: { style: CuisineStyle; rank: number; reducedMotion: boolean }) {
  const glow = useRef<MeshStandardMaterial>(null);
  useFrame((state) => {
    if (!glow.current) return;
    glow.current.emissiveIntensity = reducedMotion ? 2.4 : 2.1 + Math.sin(state.clock.elapsedTime * 2.4 + rank) * 0.6;
  });
  return (
    <>
      <RoundedBox args={[1.7, 0.32, 1.7]} radius={0.08} smoothness={3} position={[0, 0.16, 0]}>
        <Mat color={style.dark} metalness={0.5} roughness={0.35} />
      </RoundedBox>
      {/* Neon band around the crown */}
      {(
        [
          [0, 1.08, 2.2, 0.08],
          [0, -1.08, 2.2, 0.08],
          [1.08, 0, 0.08, 2.2],
          [-1.08, 0, 0.08, 2.2],
        ] as const
      ).map(([x, z, w, d]) => (
        <mesh key={`${x}${z}`} position={[x, 0.04, z]}>
          <boxGeometry args={[w, 0.08, d]} />
          <Mat color={style.neon} emissive={style.neon} emissiveIntensity={2.4} toneMapped={false} />
        </mesh>
      ))}
      {/* Glowing badge disc */}
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.55, 0.55, 0.1, 32]} />
        <Mat ref={glow} color={style.neon} emissive={style.neon} emissiveIntensity={2.4} toneMapped={false} />
      </mesh>
      {rank === 1 && (
        <mesh position={[0, 1.1, 0]}>
          <cylinderGeometry args={[0.03, 0.05, 1.3, 8]} />
          <Mat color="#CBD5E1" metalness={0.8} roughness={0.2} />
        </mesh>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Storefront (rank 4-10)
// ---------------------------------------------------------------------------

const AWNING_STRIPES = 7;

function StorefrontBody({ style }: { style: CuisineStyle }) {
  return (
    <mesh position={[0, 0.5, 0]}>
      <boxGeometry args={[2.4, 1, 2.0]} />
      <Mat color={style.base} roughness={0.85} />
    </mesh>
  );
}

function StorefrontFront({ style }: { style: CuisineStyle }) {
  const width = 2.2;
  const stripe = width / AWNING_STRIPES;
  return (
    <group position={[0, 0, 1.0]}>
      {/* Window and door */}
      <mesh position={[-0.3, 0.62, 0.02]}>
        <boxGeometry args={[1.3, 0.75, 0.04]} />
        <Mat color="#FFF4D6" emissive="#FFE7A8" emissiveIntensity={0.7} />
      </mesh>
      <mesh position={[0.75, 0.5, 0.02]}>
        <boxGeometry args={[0.45, 1.0, 0.04]} />
        <Mat color={style.dark} />
      </mesh>
      {/* Striped awning, tilted down toward the street */}
      <group position={[0, 1.22, 0.38]} rotation={[0.42, 0, 0]}>
        {Array.from({ length: AWNING_STRIPES }, (_, i) => (
          <mesh key={i} position={[-width / 2 + stripe * (i + 0.5), 0, 0]}>
            <boxGeometry args={[stripe, 0.05, 0.8]} />
            <Mat color={i % 2 === 0 ? style.base : '#FFFFFF'} roughness={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function StorefrontRoof({ style }: { style: CuisineStyle }) {
  return (
    <>
      <RoundedBox args={[2.55, 0.16, 2.15]} radius={0.05} smoothness={2} position={[0, 0.08, 0]}>
        <Mat color={style.dark} roughness={0.8} />
      </RoundedBox>
      <mesh position={[0.6, 0.35, -0.4]}>
        <boxGeometry args={[0.5, 0.4, 0.5]} />
        <Mat color="#9CA3AF" metalness={0.4} roughness={0.5} />
      </mesh>
    </>
  );
}

// ---------------------------------------------------------------------------
// Food cart (rank 11+)
// ---------------------------------------------------------------------------

function FoodCart({ style }: { style: CuisineStyle }) {
  return (
    <group>
      <RoundedBox args={[1.2, 0.55, 0.7]} radius={0.08} smoothness={3} position={[0, 0.5, 0]}>
        <Mat color={style.base} roughness={0.6} />
      </RoundedBox>
      <mesh position={[0, 0.8, 0]}>
        <boxGeometry args={[1.25, 0.05, 0.75]} />
        <Mat color="#E5E7EB" metalness={0.6} roughness={0.3} />
      </mesh>
      {[-0.4, 0.4].map((x) => (
        <mesh key={x} position={[x, 0.18, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.17, 0.17, 0.08, 16]} />
          <Mat color="#1F2937" />
        </mesh>
      ))}
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.6, 8]} />
        <Mat color="#9CA3AF" />
      </mesh>
    </group>
  );
}

function CartUmbrella({ style }: { style: CuisineStyle }) {
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[0, -0.12, 0]} rotation={[0, (i * Math.PI) / 4, 0]}>
          <coneGeometry args={[0.85, 0.3, 2, 1, true, 0, Math.PI / 4]} />
          <Mat color={i % 2 === 0 ? style.base : '#FFFFFF'} side={2} roughness={0.7} />
        </mesh>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Consensus landmark beacon (compare mode)
// ---------------------------------------------------------------------------

function ConsensusBeacon({ reducedMotion }: { reducedMotion: boolean }) {
  const spin = useRef<Group>(null);
  useFrame((state, delta) => {
    if (spin.current && !reducedMotion) spin.current.rotation.y += delta * 1.1;
    if (spin.current) spin.current.scale.y = reducedMotion ? 1 : 0.92 + Math.sin(state.clock.elapsedTime * 2) * 0.08;
  });
  return (
    <>
      <group ref={spin}>
        {(
          [
            [COMPARE_COLORS.you, 0.32],
            [COMPARE_COLORS.friend, -0.32],
          ] as const
        ).map(([color, offset]) => (
          <mesh key={color} position={[offset, 7, 0]}>
            <cylinderGeometry args={[0.14, 0.3, 14, 12, 1, true]} />
            <meshBasicMaterial
              color={color}
              transparent
              opacity={0.5}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 1.0, 40]} />
        <meshBasicMaterial color={COMPARE_COLORS.friend} transparent opacity={0.7} toneMapped={false} />
      </mesh>
    </>
  );
}
