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
  if (rank <= 3) return [300, 260, 230][rank - 1];
  if (rank <= 10) return 170 - (rank - 4) * 12;
  return 45;
}

const HALF_SIZE: Record<Tier, number> = { flagship: 24, storefront: 19, cart: 12 };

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

export interface SpotGeo {
  towers: FeatureCollection;
  beacons: FeatureCollection;
  rings: FeatureCollection;
}

/** heights: current (animated) height per place id, in meters. */
export function spotGeo(spots: readonly MapSpot[], heights: ReadonlyMap<string, number>, selectedId: string | null): SpotGeo {
  const towers: Feature[] = [];
  const beacons: Feature[] = [];
  const rings: Feature[] = [];

  for (const spot of spots) {
    if (spot.place.kind !== 'food' || spot.rank === null) continue;
    const center = lngLatOf(spot.place);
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
      const rise = 140 + (h / 300) * 80;
      for (const [side, c] of [
        [-1, COMPARE_COLORS.you],
        [1, COMPARE_COLORS.friend],
      ] as const) {
        beacons.push({
          type: 'Feature',
          properties: { color: c, base: h, top: h + rise },
          geometry: { type: 'Polygon', coordinates: [footprint(offset(center, side * 7, 0), 4)] },
        });
      }
    }
    if (spot.place.id === selectedId) {
      rings.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [footprint(center, HALF_SIZE[tier] + 14)] },
      });
    }
  }
  return {
    towers: { type: 'FeatureCollection', features: towers },
    beacons: { type: 'FeatureCollection', features: beacons },
    rings: { type: 'FeatureCollection', features: rings },
  };
}
