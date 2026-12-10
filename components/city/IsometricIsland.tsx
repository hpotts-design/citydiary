'use client';

import { ContactShadows, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { ConeGeometry, CylinderGeometry, IcosahedronGeometry, Object3D, type Group, type InstancedMesh } from 'three';
import { GRASS_MARGIN, LOT_SIZE, ROAD_WIDTH, hash01, type CityLayout } from './layout';

// A stylized floating city block: a grass-topped slab with a rocky underside,
// asphalt roads with dashed lane markings between pavement lots, a faint map
// grid, and low-poly trees on empty lots and around the edge. Buildings are
// passed in as children so they bob with the island.

export const PAVEMENT_TOP = 0.16;

interface IsometricIslandProps {
  layout: CityLayout;
  reducedMotion: boolean;
  children?: ReactNode;
}

export function IsometricIsland({ layout, reducedMotion, children }: IsometricIslandProps) {
  const bob = useRef<Group>(null);
  const { span, islandSize, lotsPerSide, emptyLots } = layout;

  useFrame((state) => {
    if (!bob.current) return;
    bob.current.position.y = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.6) * 0.12;
  });

  const lots = useMemo(() => {
    const pitch = LOT_SIZE + ROAD_WIDTH;
    const start = -span / 2 + ROAD_WIDTH + LOT_SIZE / 2;
    return Array.from({ length: lotsPerSide * lotsPerSide }, (_, i) => ({
      x: start + (i % lotsPerSide) * pitch,
      z: start + Math.floor(i / lotsPerSide) * pitch,
    }));
  }, [span, lotsPerSide]);

  const trees = useMemo(() => {
    const out: Array<{ x: number; z: number; scale: number; shade: number; pine: boolean }> = [];
    // A small grove on each empty lot
    for (const lot of emptyLots) {
      const count = 2 + Math.floor(hash01(lot.col, lot.row, 1) * 3);
      for (let i = 0; i < count; i++) {
        out.push({
          x: lot.x + (hash01(lot.col, lot.row, i, 2) - 0.5) * (LOT_SIZE - 1),
          z: lot.z + (hash01(lot.col, lot.row, i, 3) - 0.5) * (LOT_SIZE - 1),
          scale: 0.8 + hash01(lot.col, lot.row, i, 4) * 0.5,
          shade: hash01(lot.col, lot.row, i, 5),
          pine: hash01(lot.col, lot.row, i, 6) > 0.6,
        });
      }
    }
    // A row along the grass margin
    const edge = span / 2 + GRASS_MARGIN / 2;
    const steps = Math.floor(span / 2.4);
    for (let i = 0; i <= steps; i++) {
      const t = -span / 2 + (i * span) / steps;
      for (const [x, z, k] of [
        [t, -edge, 0],
        [t, edge, 1],
        [-edge, t, 2],
        [edge, t, 3],
      ] as const) {
        if (hash01(i, k, 7) < 0.35) continue; // leave gaps
        out.push({ x, z, scale: 0.7 + hash01(i, k, 8) * 0.4, shade: hash01(i, k, 9), pine: hash01(i, k, 10) > 0.5 });
      }
    }
    return out;
  }, [emptyLots, span]);

  return (
    <group ref={bob}>
      {/* Island body: grass slab, soil layer, rocky underside */}
      <RoundedBox args={[islandSize, 0.8, islandSize]} radius={0.3} smoothness={4} position={[0, -0.4, 0]}>
        <meshStandardMaterial color="#8CC084" roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[islandSize - 0.4, 1.1, islandSize - 0.4]} radius={0.3} smoothness={3} position={[0, -1.25, 0]}>
        <meshStandardMaterial color="#A47551" roughness={1} />
      </RoundedBox>
      <mesh position={[0, -5.4, 0]} rotation={[0, Math.PI / 4, 0]}>
        <cylinderGeometry args={[(islandSize - 0.6) / Math.SQRT2, 0.5, 8, 4, 3]} />
        <meshStandardMaterial color="#6F5646" roughness={1} flatShading />
      </mesh>

      {/* Asphalt under the whole paved area; lots sit on top */}
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[span, 0.06, span]} />
        <meshStandardMaterial color="#4B5563" roughness={0.9} />
      </mesh>
      <LaneMarkings span={span} lotsPerSide={lotsPerSide} />
      {lots.map((lot, i) => (
        <RoundedBox
          key={i}
          args={[LOT_SIZE, PAVEMENT_TOP, LOT_SIZE]}
          radius={0.05}
          smoothness={2}
          position={[lot.x, PAVEMENT_TOP / 2, lot.z]}
        >
          <meshStandardMaterial color="#ECE6DB" roughness={0.9} />
        </RoundedBox>
      ))}

      {/* Faint map grid across the paved area */}
      <gridHelper args={[span, Math.round(span), '#64748B', '#94A3B8']} position={[0, PAVEMENT_TOP + 0.004, 0]}>
        <lineBasicMaterial attach="material" color="#64748B" transparent opacity={0.18} />
      </gridHelper>

      <Trees trees={trees} />

      <ContactShadows
        position={[0, PAVEMENT_TOP + 0.01, 0]}
        scale={islandSize}
        resolution={1024}
        far={12}
        blur={2.4}
        opacity={0.45}
        color="#1E293B"
      />

      <group position={[0, PAVEMENT_TOP, 0]}>{children}</group>
    </group>
  );
}

// ---------------------------------------------------------------------------

function LaneMarkings({ span, lotsPerSide }: { span: number; lotsPerSide: number }) {
  const ref = useRef<InstancedMesh>(null);
  const dashes = useMemo(() => {
    const out: Array<{ x: number; z: number; alongX: boolean }> = [];
    const pitch = LOT_SIZE + ROAD_WIDTH;
    for (let line = 0; line <= lotsPerSide; line++) {
      const c = -span / 2 + ROAD_WIDTH / 2 + line * pitch;
      for (let t = -span / 2 + 0.6; t < span / 2 - 0.3; t += 1.1) {
        out.push({ x: t, z: c, alongX: true });
        out.push({ x: c, z: t, alongX: false });
      }
    }
    return out;
  }, [span, lotsPerSide]);

  useLayoutEffect(() => {
    if (!ref.current) return;
    const dummy = new Object3D();
    dashes.forEach((d, i) => {
      dummy.position.set(d.x, 0.065, d.z);
      dummy.rotation.set(0, d.alongX ? 0 : Math.PI / 2, 0);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [dashes]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, dashes.length]} key={dashes.length}>
      <boxGeometry args={[0.5, 0.01, 0.07]} />
      <meshBasicMaterial color="#F8FAFC" />
    </instancedMesh>
  );
}

const trunkGeometry = new CylinderGeometry(0.07, 0.1, 0.5, 6);
const leafyGeometry = new IcosahedronGeometry(0.45, 0);
const pineGeometry = new ConeGeometry(0.42, 1.0, 7);
const GREENS = ['#3F8F4F', '#4FA25D', '#2F7A44', '#5DB06A'];

function Trees({ trees }: { trees: Array<{ x: number; z: number; scale: number; shade: number; pine: boolean }> }) {
  return (
    <group position={[0, PAVEMENT_TOP, 0]}>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} scale={t.scale}>
          <mesh geometry={trunkGeometry} position={[0, 0.25, 0]}>
            <meshStandardMaterial color="#7A5235" roughness={1} />
          </mesh>
          <mesh geometry={t.pine ? pineGeometry : leafyGeometry} position={[0, t.pine ? 0.95 : 0.8, 0]}>
            <meshStandardMaterial color={GREENS[Math.floor(t.shade * GREENS.length)]} roughness={0.9} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}
