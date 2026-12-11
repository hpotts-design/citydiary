import { cellCenter } from '../../lib/nycGeo';
import type { Feature, FeatureCollection, Position } from 'geojson';
import type { Place } from '../../types/citydiary';
import { cuisineStyle } from './cuisine';

// What the map draws for each place, and the GeoJSON behind it. Ranked food
// spots become colored towers whose height and footprint follow the rank:
//   ranks 1-3   flagship towers (tallest, glowing beacon in compare mode)
//   ranks 4-10  storefronts
//   ranks 11+   street-level carts
// Memory places (kind 'place') are pins, drawn as HTML markers instead.

export interface Person {
  id: string;
  name: string;
}

export type SpotVariant = 'normal' | 'consensus' | 'blueprint';

export interface MapSpot {
  place: Place;
  /** Rank in the list being shown (1 = best). Null for memory places. */
  rank: number | null;
  variant: SpotVariant;
  /** Compare mode line, e.g. "You #1 · Sam #3". */
  compareLabel?: string;
  people: Person[];
  memoryCount: number;
}

export type Tier = 'flagship' | 'storefront' | 'cart';

export const TIER_LABELS: Record<Tier, string> = {
  flagship: 'Flagship tower',
  storefront: 'Storefront',
  cart: 'Food cart',
};

export function tierForRank(rank: number): Tier {
  return rank <= 3 ? 'flagship' : rank <= 10 ? 'storefront' : 'cart';
}

/** Tower height in meters. Tall enough to stand out over Midtown at a glance. */
export function heightForRank(rank: number): number {
  if (rank <= 3) return [420, 370, 330][rank - 1];
  if (rank <= 10) return 240 - (rank - 4) * 14;
  return 70;
}

/** Half the footprint width in meters: chunky enough to read from the overview. */
const HALF_SIZE: Record<Tier, number> = { flagship: 46, storefront: 36, cart: 24 };

export const COMPARE_COLORS = { you: '#2563EB', friend: '#DB2777' } as const;
export const SELECTED_COLOR = '#15803D';
export const MEMORY_COLOR = '#7C3AED';
/** Manhattan's street grid runs about 29 degrees east of true north. */
export const GRID_BEARING = 29;

export function lngLatOf(place: Place): [number, number] {
  if (place.lat !== null && place.lng !== null) return [place.lng, place.lat];
  const [lat, lng] = cellCenter(place.grid_x, place.grid_z);
  return [lng, lat];
}

/** A square footprint, turned to line up with the Manhattan grid. */
function footprint([lng, lat]: [number, number], half: number): Position[] {
  const mLat = 1 / 111_320;
  const mLng = 1 / (111_320 * Math.cos((lat * Math.PI) / 180));
  const a = (GRID_BEARING * Math.PI) / 180;
  const corners = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
    [-half, -half],
  ];
  return corners.map(([x, y]) => {
    const east = x * Math.cos(a) + y * Math.sin(a);
    const north = -x * Math.sin(a) + y * Math.cos(a);
    return [lng + east * mLng, lat + north * mLat];
  });
}

function offset([lng, lat]: [number, number], eastM: number, northM: number): [number, number] {
  return [lng + eastM / (111_320 * Math.cos((lat * Math.PI) / 180)), lat + northM / 111_320];
}

/**
 * Where each spot is drawn. Towers whose footprints would touch are nudged
 * apart (better-ranked spots stay put), so neighbors a block apart stay two
 * towers. Same input, same result.
 */
export function layoutPositions(spots: readonly MapSpot[]): Map<string, [number, number]> {
  const ordered = [...spots].sort(
    (a, b) => (a.rank ?? 999) - (b.rank ?? 999) || a.place.id.localeCompare(b.place.id),
  );
  const placed: Array<{ id: string; x: number; y: number; r: number }> = [];
  const out = new Map<string, [number, number]>();
  for (const spot of ordered) {
    const [lng0, lat0] = lngLatOf(spot.place);
    const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180);
    const r = spot.place.kind === 'food' && spot.rank !== null ? HALF_SIZE[tierForRank(spot.rank)] * 1.3 : 30;
    let x = lng0 * kx;
    let y = lat0 * 111_320;
    for (let pass = 0; pass < 30; pass++) {
      let moved = false;
      for (const o of placed) {
        const dx = x - o.x;
        const dy = y - o.y;
        const d = Math.hypot(dx, dy);
        const need = r + o.r + 12;
        if (d >= need) continue;
        const angle = d > 1e-6 ? Math.atan2(dy, dx) : (hash(spot.place.id) % 360) * (Math.PI / 180);
        x = o.x + Math.cos(angle) * need;
        y = o.y + Math.sin(angle) * need;
        moved = true;
      }
      if (!moved) break;
    }
    placed.push({ id: spot.place.id, x, y, r });
    out.set(spot.place.id, [x / kx, y / 111_320]);
  }
  return out;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h;
}

export interface SpotGeo {
  towers: FeatureCollection;
  beacons: FeatureCollection;
  rings: FeatureCollection;
}

/** heights: current (animated) height per place id, in meters. */
export function spotGeo(
  spots: readonly MapSpot[],
  heights: ReadonlyMap<string, number>,
  selectedId: string | null,
  positions: ReadonlyMap<string, [number, number]>,
): SpotGeo {
  const towers: Feature[] = [];
  const beacons: Feature[] = [];
  const rings: Feature[] = [];

  for (const spot of spots) {
    if (spot.place.kind !== 'food' || spot.rank === null) continue;
    const center = positions.get(spot.place.id) ?? lngLatOf(spot.place);
    const tier = tierForRank(spot.rank);
    const h = heights.get(spot.place.id) ?? 0;
    const color = spot.variant === 'blueprint' ? COMPARE_COLORS.friend : cuisineStyle(spot.place.cuisine).base;
    towers.push({
      type: 'Feature',
      id: towers.length,
      properties: { id: spot.place.id, color, h, variant: spot.variant },
      geometry: { type: 'Polygon', coordinates: [footprint(center, HALF_SIZE[tier])] },
    });
    if (spot.variant === 'consensus' && h > 1) {
      // Dual-color beacon: two light columns rising from the roof.
      const rise = 200 + (h / 420) * 120;
      for (const [side, c] of [
        [-1, COMPARE_COLORS.you],
        [1, COMPARE_COLORS.friend],
      ] as const) {
        beacons.push({
          type: 'Feature',
          properties: { color: c, base: h, top: h + rise },
          geometry: { type: 'Polygon', coordinates: [footprint(offset(center, side * 12, 0), 7)] },
        });
      }
    }
    if (spot.place.id === selectedId) {
      rings.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [footprint(center, HALF_SIZE[tier] + 22)] },
      });
    }
  }
  return {
    towers: { type: 'FeatureCollection', features: towers },
    beacons: { type: 'FeatureCollection', features: beacons },
    rings: { type: 'FeatureCollection', features: rings },
  };
}
