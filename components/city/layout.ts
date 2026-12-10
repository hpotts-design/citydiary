import type { Place } from '../../types/crumbtrail';

// Lays ranked places out on the island's square grid of lots, keeping their
// rough NYC geography (grid_x west to east, grid_z north to south). Real
// coordinates are far apart and sometimes share a cell, so each place snaps
// to the nearest free lot. Better-ranked places choose first. Same input,
// same layout.

export const LOT_SIZE = 3.2;
export const ROAD_WIDTH = 1.3;
export const GRASS_MARGIN = 1.4;

export interface CityEntry {
  place: Place;
  /** 1 = best. */
  rank: number;
}

export interface Lot {
  col: number;
  row: number;
  x: number;
  z: number;
}

export interface PlacedEntry extends CityEntry {
  lot: Lot;
}

export interface CityLayout {
  lotsPerSide: number;
  /** Width of the paved area (lots + roads). */
  span: number;
  /** Width of the whole island top, grass included. */
  islandSize: number;
  placed: PlacedEntry[];
  emptyLots: Lot[];
}

export function lotsPerSideFor(count: number): number {
  return Math.max(4, Math.ceil(Math.sqrt(count * 2.2)));
}

export function spanFor(lotsPerSide: number): number {
  return lotsPerSide * LOT_SIZE + (lotsPerSide + 1) * ROAD_WIDTH;
}

function lotAt(col: number, row: number, lotsPerSide: number): Lot {
  const start = -spanFor(lotsPerSide) / 2 + ROAD_WIDTH + LOT_SIZE / 2;
  const pitch = LOT_SIZE + ROAD_WIDTH;
  return { col, row, x: start + col * pitch, z: start + row * pitch };
}

function scaleToLots(value: number, min: number, max: number, lotsPerSide: number): number {
  if (max <= min) return (lotsPerSide - 1) / 2;
  return ((value - min) / (max - min)) * (lotsPerSide - 1);
}

export function layoutCity(entries: readonly CityEntry[]): CityLayout {
  const lotsPerSide = lotsPerSideFor(entries.length);
  const span = spanFor(lotsPerSide);
  const xs = entries.map((e) => e.place.grid_x);
  const zs = entries.map((e) => e.place.grid_z);
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];

  const allLots: Lot[] = [];
  for (let row = 0; row < lotsPerSide; row++)
    for (let col = 0; col < lotsPerSide; col++) allLots.push(lotAt(col, row, lotsPerSide));

  const taken = new Set<string>();
  const byRank = [...entries].sort((a, b) => a.rank - b.rank || a.place.id.localeCompare(b.place.id));
  const placed: PlacedEntry[] = [];

  for (const entry of byRank) {
    const wantCol = scaleToLots(entry.place.grid_x, minX, maxX, lotsPerSide);
    const wantRow = scaleToLots(entry.place.grid_z, minZ, maxZ, lotsPerSide);
    let best: Lot | null = null;
    let bestDist = Infinity;
    for (const lot of allLots) {
      if (taken.has(`${lot.col},${lot.row}`)) continue;
      const d = (lot.col - wantCol) ** 2 + (lot.row - wantRow) ** 2;
      if (d < bestDist) {
        best = lot;
        bestDist = d;
      }
    }
    if (!best) break; // more places than lots; cannot happen with lotsPerSideFor
    taken.add(`${best.col},${best.row}`);
    placed.push({ ...entry, lot: best });
  }

  return {
    lotsPerSide,
    span,
    islandSize: span + GRASS_MARGIN * 2,
    placed,
    emptyLots: allLots.filter((lot) => !taken.has(`${lot.col},${lot.row}`)),
  };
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
