// Deterministic grid cell for a spot added by name (no coordinates).
//
// The name is normalized and hashed (FNV-1a, 32-bit) to a starting cell in
// HASH_AREA. If that cell is taken (or not allowed, e.g. water or a park),
// it steps to the next cell in row order, wrapping around, until it finds an
// open one. The same name and the same
// occupied cells always give the same result.

export interface GridCell {
  grid_x: number;
  grid_z: number;
}

/** Cells where hashed spots land: roughly lower and midtown Manhattan plus north Brooklyn. */
export const HASH_AREA = { minX: 120, maxX: 160, minZ: 70, maxZ: 200 } as const;

export function normalizeSpotName(name: string): string {
  return name.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function gridCellForName(
  name: string,
  occupied: Iterable<GridCell>,
  isAllowed: (gridX: number, gridZ: number) => boolean = () => true,
): GridCell {
  const width = HASH_AREA.maxX - HASH_AREA.minX + 1;
  const depth = HASH_AREA.maxZ - HASH_AREA.minZ + 1;
  const total = width * depth;
  const taken = new Set<string>();
  for (const cell of occupied) taken.add(`${cell.grid_x},${cell.grid_z}`);

  const start = fnv1a32(normalizeSpotName(name)) % total;
  for (let i = 0; i < total; i++) {
    const index = (start + i) % total;
    const cell = { grid_x: HASH_AREA.minX + (index % width), grid_z: HASH_AREA.minZ + Math.floor(index / width) };
    if (!taken.has(`${cell.grid_x},${cell.grid_z}`) && isAllowed(cell.grid_x, cell.grid_z)) return cell;
  }
  throw new Error('No open grid cells left in HASH_AREA.');
}
