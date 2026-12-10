import { cellCenter, project } from '../../lib/nycGeo';
import type { Place } from '../../types/citydiary';

// Places each spot at its real New York position (lat/lng, or the center of
// its grid cell when it was added by name). Spots closer than MIN_GAP are
// nudged apart, better-ranked spots staying put, so buildings never overlap.
// Same input, same layout.

export const MIN_GAP = 2.9;

export type BuildingVariant = 'normal' | 'consensus' | 'blueprint';

export interface CityEntry {
  place: Place;
  /** 1 = best. For memory places (kind 'place') it is only used for ordering. */
  rank: number;
  /** Compare mode: both people ranked it, or only the friend did. */
  variant?: BuildingVariant;
  /** Compare mode badge, e.g. "You: #1 | Sam: #3". */
  compareLabel?: string;
  /** People who ranked it or left memories (callout avatars). */
  people?: Array<{ id: string; name: string }>;
  /** Number of memories (notes or photos) on this place. */
  memoryCount?: number;
}

export interface PlacedEntry extends CityEntry {
  x: number;
  z: number;
}

export interface CityLayout {
  placed: PlacedEntry[];
  /** Area that frames every spot: the camera's home view. */
  home: { x: number; z: number; size: number };
}

export function geoPosition(place: Place): [number, number] {
  const [lat, lng] =
    place.lat !== null && place.lng !== null ? [place.lat, place.lng] : cellCenter(place.grid_x, place.grid_z);
  return project(lat, lng);
}

export function layoutCity(entries: readonly CityEntry[]): CityLayout {
  const ordered = [...entries].sort(
    (a, b) => kindOrder(a) - kindOrder(b) || a.rank - b.rank || a.place.id.localeCompare(b.place.id),
  );
  const placed: PlacedEntry[] = [];

  for (const entry of ordered) {
    let [x, z] = geoPosition(entry.place);
    for (let pass = 0; pass < 24; pass++) {
      let moved = false;
      for (const other of placed) {
        const dx = x - other.x;
        const dz = z - other.z;
        const dist = Math.hypot(dx, dz);
        if (dist >= MIN_GAP) continue;
        // Push away from the other spot; if exactly on top, use a stable angle.
        const angle = dist > 1e-6 ? Math.atan2(dz, dx) : hash01(entry.place.id.length, pass) * Math.PI * 2 + hashString(entry.place.id);
        x = other.x + Math.cos(angle) * MIN_GAP;
        z = other.z + Math.sin(angle) * MIN_GAP;
        moved = true;
      }
      if (!moved) break;
    }
    placed.push({ ...entry, x, z });
  }

  return { placed, home: homeFor(placed) };
}

function kindOrder(entry: CityEntry): number {
  return entry.place.kind === 'place' ? 1 : 0;
}

function homeFor(placed: readonly PlacedEntry[]): CityLayout['home'] {
  if (placed.length === 0) return { x: 0, z: 0, size: 60 };
  // Frame the middle of the pack (10th-90th percentile) so one far-away spot
  // doesn't zoom the whole city out; the user can still pan to it.
  const xs = placed.map((p) => p.x).sort((a, b) => a - b);
  const zs = placed.map((p) => p.z).sort((a, b) => a - b);
  const q = (v: number[], f: number) => v[Math.min(v.length - 1, Math.max(0, Math.round((v.length - 1) * f)))];
  const [minX, maxX, minZ, maxZ] = [q(xs, 0.1), q(xs, 0.9), q(zs, 0.1), q(zs, 0.9)];
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, size: Math.max(36, Math.max(maxX - minX, maxZ - minZ) + 16) };
}

/** Small deterministic pseudo-random number in [0, 1) from integers. */
export function hash01(...values: number[]): number {
  let h = 2166136261;
  for (const v of values) {
    h ^= v + 0x9e3779b9;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  return ((h >>> 0) % 100000) / 100000;
}

function hashString(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return (Math.abs(h) % 628) / 100;
}
