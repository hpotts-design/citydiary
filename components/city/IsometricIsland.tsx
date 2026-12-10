'use client';

import { ContactShadows, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  Color,
  ExtrudeGeometry,
  IcosahedronGeometry,
  Object3D,
  Shape,
  type Group,
  type InstancedMesh,
} from 'three';
import { LAND, MAP_BOUNDS, PARKS, project, type LandArea, type LatLng, landAt, inPark, unproject } from '../../lib/nycGeo';
import { hash01, type CityLayout } from './layout';

// New York as a floating architectural model: a slab of harbor water with the
// boroughs raised on top, Central Park and Prospect Park in green, a white
// street grid of filler blocks (instanced, so thousands are cheap) that rises
// in Midtown and the Financial District, and park trees. Spots and landmarks
// are passed in as children so they float with the island.

export const LAND_TOP = 0.35;
const PARK_TOP = 0.42;

const [WEST_X, NORTH_Z] = project(MAP_BOUNDS.north, MAP_BOUNDS.west);
const [EAST_X, SOUTH_Z] = project(MAP_BOUNDS.south, MAP_BOUNDS.east);
const MAP_W = EAST_X - WEST_X;
const MAP_D = SOUTH_Z - NORTH_Z;
const MAP_CX = (WEST_X + EAST_X) / 2;
const MAP_CZ = (NORTH_Z + SOUTH_Z) / 2;

const MIDTOWN = project(40.7549, -73.984);
const FIDI = project(40.7075, -74.0105);
/** Keep filler blocks this far from spots and landmarks so those stay visible. */
const CLEARANCE = 2.1;

interface IsometricIslandProps {
  layout: CityLayout;
  /** Extra points to keep clear of filler blocks (landmarks). */
  keepClear: ReadonlyArray<[number, number]>;
  reducedMotion: boolean;
  children?: ReactNode;
}

export function IsometricIsland({ layout, keepClear, reducedMotion, children }: IsometricIslandProps) {
  const bob = useRef<Group>(null);

  useFrame((state) => {
    if (!bob.current) return;
    bob.current.position.y = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.5) * 0.25;
  });

  const clear = useMemo(
    () => [...layout.placed.map((p) => [p.x, p.z] as [number, number]), ...keepClear],
    [layout.placed, keepClear],
  );

  return (
    <group ref={bob}>
      {/* Slab: harbor water on top, slate sides */}
      <RoundedBox args={[MAP_W + 1.2, 4, MAP_D + 1.2]} radius={0.6} smoothness={3} position={[MAP_CX, -2.05, MAP_CZ]}>
        <meshStandardMaterial color="#4A5D73" roughness={0.9} />
      </RoundedBox>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[MAP_CX, 0.002, MAP_CZ]}>
        <planeGeometry args={[MAP_W, MAP_D]} />
        <meshStandardMaterial color="#8FC7EA" roughness={0.35} metalness={0.1} />
      </mesh>

      {LAND.map((area) => (
        <Extruded key={area.name} points={area.points} depth={LAND_TOP} color="#ECEEF2" />
      ))}
      {PARKS.map((park) => (
        <Extruded key={park.name} points={park.points} depth={PARK_TOP} color="#A8D69B" />
      ))}
      {/* Central Park reservoir */}
      <mesh position={[...withY(project(40.7855, -73.9625), PARK_TOP + 0.005)]} rotation={[-Math.PI / 2, 0, 0.5]}>
        <circleGeometry args={[2.4, 32]} />
        <meshStandardMaterial color="#8FC7EA" roughness={0.3} />
      </mesh>

      {/* Faint survey grid over the whole model, 1 km squares */}
      <gridHelper args={[Math.max(MAP_W, MAP_D), Math.round(Math.max(MAP_W, MAP_D) / 10)]} position={[MAP_CX, 0.01, MAP_CZ]}>
        <lineBasicMaterial attach="material" color="#FFFFFF" transparent opacity={0.22} />
      </gridHelper>

      <FillerBlocks clear={clear} />
      <ParkTrees />

      <ContactShadows
        position={[layout.home.x, LAND_TOP + 0.01, layout.home.z]}
        scale={layout.home.size * 1.4}
        resolution={1024}
        far={14}
        blur={2.2}
        opacity={0.35}
        color="#1E293B"
      />

      <group position={[0, LAND_TOP, 0]}>{children}</group>
    </group>
  );
}

function withY([x, z]: [number, number], y: number): [number, number, number] {
  return [x, y, z];
}

// ---------------------------------------------------------------------------

function Extruded({ points, depth, color }: { points: readonly LatLng[]; depth: number; color: string }) {
  const geometry = useMemo(() => {
    const shape = new Shape();
    points.forEach(([lat, lng], i) => {
      const [x, z] = project(lat, lng);
      if (i === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    shape.closePath();
    return new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 1 });
  }, [points, depth]);
  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]}>
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Filler blocks: the street grid, as one instanced mesh
// ---------------------------------------------------------------------------

const DENSITY = {
  dense: { along: 0.8, across: 2.7, length: 1.05, depth: 0.58, split: true, keep: 0.97 },
  medium: { along: 1.25, across: 1.6, length: 1.2, depth: 0.9, split: false, keep: 0.72 },
  low: { along: 1.8, across: 1.8, length: 1.2, depth: 1.1, split: false, keep: 0.5 },
} as const;

const MANHATTAN_TONES = ['#FFFFFF', '#F3F1EC', '#E8E6E1', '#DCDDE2', '#EDE6DA'].map((c) => new Color(c));
const BOROUGH_TONES = ['#E9DCCB', '#DECBB6', '#F1E8DC', '#E3E1DC'].map((c) => new Color(c));

interface Block {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  angle: number;
  tone: Color;
}

function blocksFor(area: LandArea, clear: ReadonlyArray<[number, number]>): Block[] {
  const cfg = DENSITY[area.density];
  const theta = (area.gridAngle * Math.PI) / 180;
  // Unit vectors in scene space: "avenue" runs up the grid, "street" across it.
  const avenue: [number, number] = [Math.sin(theta), -Math.cos(theta)];
  const street: [number, number] = [Math.cos(theta), Math.sin(theta)];

  const projected = area.points.map(([lat, lng]) => project(lat, lng));
  const xs = projected.map((p) => p[0]);
  const zs = projected.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const radius = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + 2;

  const out: Block[] = [];
  const iMax = Math.ceil(radius / cfg.along);
  const jMax = Math.ceil(radius / cfg.across);
  for (let i = -iMax; i <= iMax; i++) {
    for (let j = -jMax; j <= jMax; j++) {
      const parts = cfg.split ? [-0.55, 0.55] : [0];
      for (let k = 0; k < parts.length; k++) {
        const x = cx + avenue[0] * i * cfg.along + street[0] * (j * cfg.across + parts[k] * cfg.length);
        const z = cz + avenue[1] * i * cfg.along + street[1] * (j * cfg.across + parts[k] * cfg.length);
        const r = hash01(i + 5000, j + 5000, k, area.points.length);
        if (r > cfg.keep) continue;
        const [lat, lng] = unproject(x, z);
        if (lat < MAP_BOUNDS.south || lat > MAP_BOUNDS.north || lng < MAP_BOUNDS.west || lng > MAP_BOUNDS.east) continue;
        if (landAt(lat, lng) !== area || inPark(lat, lng)) continue;
        if (clear.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < CLEARANCE * CLEARANCE)) continue;
        out.push({
          x,
          z,
          w: cfg.length,
          d: cfg.depth,
          h: heightAt(x, z, area.density, hash01(i, j, k, 9), hash01(i, j, k, 11)),
          angle: Math.atan2(street[1], street[0]),
          tone: pick(area.density === 'dense' ? MANHATTAN_TONES : BOROUGH_TONES, hash01(i, j, k, 13)),
        });
      }
    }
  }
  return out;
}

function heightAt(x: number, z: number, density: LandArea['density'], r1: number, r2: number): number {
  if (density === 'low') return 0.2 + r1 * 0.5;
  if (density === 'medium') return 0.25 + r1 * 0.75;
  const midtown = 6.5 * Math.exp(-((x - MIDTOWN[0]) ** 2 + (z - MIDTOWN[1]) ** 2) / (2 * 14 ** 2));
  const fidi = 6 * Math.exp(-((x - FIDI[0]) ** 2 + (z - FIDI[1]) ** 2) / (2 * 7 ** 2));
  const spike = r2 > 0.93 ? 1.5 + r2 * 2 : 0;
  return 0.5 + r1 * 1.2 + (midtown + fidi) * (0.55 + r1 * 0.6) + spike;
}

function FillerBlocks({ clear }: { clear: ReadonlyArray<[number, number]> }) {
  const ref = useRef<InstancedMesh>(null);
  const blocks = useMemo(() => LAND.flatMap((area) => blocksFor(area, clear)), [clear]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new Object3D();
    blocks.forEach((b, i) => {
      dummy.position.set(b.x, LAND_TOP + b.h / 2, b.z);
      dummy.rotation.set(0, -b.angle, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, b.tone);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [blocks]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, blocks.length]} key={blocks.length}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.85} />
    </instancedMesh>
  );
}

// ---------------------------------------------------------------------------
// Park trees
// ---------------------------------------------------------------------------

const leafGeometry = new IcosahedronGeometry(0.32, 0);
const GREENS = ['#4C9A5B', '#5DAE69', '#3F8A4F', '#6BBF73'].map((c) => new Color(c));

function ParkTrees() {
  const ref = useRef<InstancedMesh>(null);
  const trees = useMemo(() => {
    const out: Array<{ x: number; z: number; s: number; c: Color }> = [];
    PARKS.forEach((park, p) => {
      const projected = park.points.map(([lat, lng]) => project(lat, lng));
      const xs = projected.map((q) => q[0]);
      const zs = projected.map((q) => q[1]);
      for (let n = 0; n < 1400; n++) {
        const x = Math.min(...xs) + hash01(p, n, 1) * (Math.max(...xs) - Math.min(...xs));
        const z = Math.min(...zs) + hash01(p, n, 2) * (Math.max(...zs) - Math.min(...zs));
        const [lat, lng] = unproject(x, z);
        if (!inPark(lat, lng)) continue;
        const reservoir = project(40.7855, -73.9625);
        if ((x - reservoir[0]) ** 2 + (z - reservoir[1]) ** 2 < 2.8 ** 2) continue;
        out.push({ x, z, s: 0.7 + hash01(p, n, 3) * 0.7, c: pick(GREENS, hash01(p, n, 4)) });
      }
    });
    return out;
  }, []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new Object3D();
    trees.forEach((t, i) => {
      dummy.position.set(t.x, PARK_TOP + 0.3 * t.s, t.z);
      dummy.scale.setScalar(t.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, t.c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [trees]);

  return (
    <instancedMesh ref={ref} args={[leafGeometry, undefined, trees.length]} key={trees.length}>
      <meshStandardMaterial roughness={0.9} flatShading />
    </instancedMesh>
  );
}

function pick<T>(items: readonly T[], r: number): T {
  return items[Math.min(items.length - 1, Math.floor(r * items.length))];
}
