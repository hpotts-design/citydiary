'use client';

import { Html, Line } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { useMemo, useState, type ReactNode, type RefObject } from 'react';
import { LANDMARKS, project, type LandmarkKind } from '../../lib/nycGeo';

// Procedural models of a few landmarks so the skyline reads as New York.
// Hovering one shows its name. They are scenery, not spots.

export const LANDMARK_POINTS: Array<[number, number]> = LANDMARKS.flatMap((l) => {
  const a = project(l.at[0], l.at[1]);
  if (!l.to) return [a];
  const b = project(l.to[0], l.to[1]);
  return [a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]];
});

const LIMESTONE = '#E4DCCB';
const STEEL = '#C9D1DB';
const GLASS = '#9FC3E6';

export function Landmarks({ labelLayer }: { labelLayer: RefObject<HTMLDivElement> }) {
  return (
    <>
      {LANDMARKS.map((l) => {
        const [x, z] = project(l.at[0], l.at[1]);
        if (l.kind === 'brooklyn-bridge' && l.to) {
          const [x2, z2] = project(l.to[0], l.to[1]);
          return (
            <Hoverable key={l.kind} name={l.name} labelLayer={labelLayer} labelAt={[(x + x2) / 2, 4.2, (z + z2) / 2]}>
              <BrooklynBridge from={[x, z]} to={[x2, z2]} />
            </Hoverable>
          );
        }
        return (
          <Hoverable key={l.kind} name={l.name} labelLayer={labelLayer} labelAt={[x, labelHeight(l.kind), z]}>
            <group position={[x, 0, z]}>{model(l.kind)}</group>
          </Hoverable>
        );
      })}
    </>
  );
}

function labelHeight(kind: LandmarkKind): number {
  return { 'empire-state': 13.5, chrysler: 11, 'one-wtc': 17.5, flatiron: 3.4, liberty: 4.4, 'brooklyn-bridge': 4 }[kind];
}

function model(kind: LandmarkKind): ReactNode {
  switch (kind) {
    case 'empire-state':
      return (
        <group rotation={[0, -0.5, 0]}>
          <Box w={2.2} h={1.4} d={1.6} y={0} color={LIMESTONE} />
          <Box w={1.6} h={5.8} d={1.2} y={1.4} color={LIMESTONE} />
          <Box w={1.2} h={2.6} d={0.95} y={7.2} color={LIMESTONE} />
          <Box w={0.75} h={1.4} d={0.75} y={9.8} color={LIMESTONE} />
          <mesh position={[0, 11.2 + 0.25, 0]}>
            <boxGeometry args={[0.5, 0.5, 0.5]} />
            <meshStandardMaterial color="#9CD3FF" emissive="#6FB9FF" emissiveIntensity={0.9} />
          </mesh>
          <mesh position={[0, 12.6, 0]}>
            <cylinderGeometry args={[0.04, 0.14, 2.2, 8]} />
            <meshStandardMaterial color={STEEL} metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      );
    case 'chrysler':
      return (
        <group rotation={[0, -0.5, 0]}>
          <Box w={1.7} h={1.2} d={1.7} y={0} color={LIMESTONE} />
          <Box w={1.25} h={6} d={1.25} y={1.2} color="#D7D9DE" />
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[0, 7.45 + i * 0.5, 0]}>
              <cylinderGeometry args={[0.55 - i * 0.12, 0.62 - i * 0.12, 0.5, 4, 1]} />
              <meshStandardMaterial color="#E8EDF2" metalness={0.9} roughness={0.15} />
            </mesh>
          ))}
          <mesh position={[0, 10.1, 0]}>
            <coneGeometry args={[0.16, 1.4, 8]} />
            <meshStandardMaterial color="#F1F5F9" metalness={0.95} roughness={0.1} />
          </mesh>
        </group>
      );
    case 'one-wtc':
      return (
        <group>
          <mesh position={[0, 7, 0]} rotation={[0, Math.PI / 4, 0]}>
            <cylinderGeometry args={[0.45, 1.45, 14, 4, 1]} />
            <meshStandardMaterial color={GLASS} metalness={0.7} roughness={0.12} />
          </mesh>
          <mesh position={[0, 15.4, 0]}>
            <cylinderGeometry args={[0.03, 0.08, 2.8, 6]} />
            <meshStandardMaterial color={STEEL} metalness={0.8} roughness={0.2} />
          </mesh>
        </group>
      );
    case 'flatiron':
      return (
        <mesh position={[0, 1.4, 0]} rotation={[0, 0.35, 0]}>
          <cylinderGeometry args={[1.0, 1.0, 2.8, 3, 1]} />
          <meshStandardMaterial color="#E9D8BE" roughness={0.8} />
        </mesh>
      );
    case 'liberty':
      return (
        <group scale={1.4}>
          <Box w={1.1} h={0.9} d={1.1} y={-0.25} color="#C7C2B6" />
          <mesh position={[0, 1.25, 0]}>
            <cylinderGeometry args={[0.16, 0.34, 1.3, 10]} />
            <meshStandardMaterial color="#7CC2AE" roughness={0.6} />
          </mesh>
          <mesh position={[0, 2.02, 0]}>
            <sphereGeometry args={[0.15, 12, 10]} />
            <meshStandardMaterial color="#7CC2AE" roughness={0.6} />
          </mesh>
          <mesh position={[0.18, 2.3, 0]} rotation={[0, 0, -0.2]}>
            <cylinderGeometry args={[0.04, 0.05, 0.7, 6]} />
            <meshStandardMaterial color="#7CC2AE" roughness={0.6} />
          </mesh>
          <mesh position={[0.25, 2.72, 0]}>
            <coneGeometry args={[0.08, 0.22, 8]} />
            <meshStandardMaterial color="#FFB347" emissive="#FF9A2E" emissiveIntensity={1.6} toneMapped={false} />
          </mesh>
        </group>
      );
    default:
      return null;
  }
}

function Box({ w, h, d, y, color }: { w: number; h: number; d: number; y: number; color: string }) {
  return (
    <mesh position={[0, y + h / 2, 0]}>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={color} roughness={0.8} />
    </mesh>
  );
}

function BrooklynBridge({ from, to }: { from: [number, number]; to: [number, number] }) {
  const [x1, z1] = from;
  const [x2, z2] = to;
  const length = Math.hypot(x2 - x1, z2 - z1);
  const angle = Math.atan2(z2 - z1, x2 - x1);
  const deckY = 0.9;
  const towerH = 3.2;
  const towers = [0.27, 0.73];

  const cables = useMemo(() => {
    // Simple main cables: anchor, up to each tower top, sag between, down to anchor.
    const pts = (side: number) => {
      const out: Array<[number, number, number]> = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        let y: number;
        if (t < towers[0]) y = deckY + (t / towers[0]) * (towerH - deckY);
        else if (t > towers[1]) y = deckY + ((1 - t) / (1 - towers[1])) * (towerH - deckY);
        else {
          const u = (t - towers[0]) / (towers[1] - towers[0]);
          y = towerH - 4 * u * (1 - u) * (towerH - deckY - 0.3);
        }
        out.push([t * length - length / 2, y, side]);
      }
      return out;
    };
    return [pts(0.28), pts(-0.28)];
  }, [length]);

  return (
    <group position={[(x1 + x2) / 2, 0, (z1 + z2) / 2]} rotation={[0, -angle, 0]}>
      <mesh position={[0, deckY, 0]}>
        <boxGeometry args={[length, 0.14, 0.7]} />
        <meshStandardMaterial color="#9AA3AD" roughness={0.7} />
      </mesh>
      {towers.map((t) => (
        <group key={t} position={[t * length - length / 2, 0, 0]}>
          {[-0.3, 0.3].map((side) => (
            <mesh key={side} position={[0, towerH / 2, side]}>
              <boxGeometry args={[0.32, towerH, 0.22]} />
              <meshStandardMaterial color="#C8A98A" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, towerH - 0.2, 0]}>
            <boxGeometry args={[0.32, 0.35, 0.84]} />
            <meshStandardMaterial color="#C8A98A" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {cables.map((points, i) => (
        <Line key={i} points={points} color="#5B6470" lineWidth={1.2} />
      ))}
    </group>
  );
}

function Hoverable({
  name,
  labelAt,
  labelLayer,
  children,
}: {
  name: string;
  labelAt: [number, number, number];
  labelLayer: RefObject<HTMLDivElement>;
  children: ReactNode;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <group
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {children}
      <Html center portal={labelLayer} position={labelAt} zIndexRange={[25, 5]} style={NO_POINTER}>
        <div className={`building-label landmark-label${hovered ? ' is-visible' : ''}`} aria-hidden="true">
          <strong>{name}</strong>
          <span>Landmark</span>
        </div>
      </Html>
    </group>
  );
}

const NO_POINTER = { pointerEvents: 'none' } as const;
