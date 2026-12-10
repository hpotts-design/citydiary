// Simplified New York geography for the 3D map.
//
// Coastlines are hand-simplified polygons ([lat, lng]); accurate to roughly a
// block, which is plenty for a stylized model city. The scene uses 1 unit =
// 100 m: x grows east, z grows south, origin near Union Square.

import { NYC_GRID } from '../types/citydiary';

export type LatLng = readonly [number, number];

export const ORIGIN: LatLng = [40.735, -73.99];
const UNITS_PER_DEG_LAT = 1110.0; // 111.0 km
const UNITS_PER_DEG_LNG = 843.6; // 84.36 km at 40.73 N

/** Area the diorama covers. */
export const MAP_BOUNDS = { south: 40.6, north: 40.88, west: -74.06, east: -73.9 } as const;

export function project(lat: number, lng: number): [number, number] {
  return [(lng - ORIGIN[1]) * UNITS_PER_DEG_LNG, -(lat - ORIGIN[0]) * UNITS_PER_DEG_LAT];
}

export function unproject(x: number, z: number): [number, number] {
  return [ORIGIN[0] - z / UNITS_PER_DEG_LAT, ORIGIN[1] + x / UNITS_PER_DEG_LNG];
}

/** Center of a grid cell (types/citydiary NYC_GRID) as lat/lng. */
export function cellCenter(gridX: number, gridZ: number): [number, number] {
  return [NYC_GRID.maxLat - (gridZ + 0.5) * NYC_GRID.latStep, NYC_GRID.minLng + (gridX + 0.5) * NYC_GRID.lngStep];
}

// ---------------------------------------------------------------------------
// Land
// ---------------------------------------------------------------------------

export interface LandArea {
  name: string;
  points: LatLng[];
  /** Street grid angle in degrees clockwise from north, for filler blocks. */
  gridAngle: number;
  density: 'dense' | 'medium' | 'low';
}

export const MANHATTAN: LatLng[] = [
  [40.7003, -74.0141], [40.7046, -74.0192], [40.7113, -74.0167], [40.722, -74.0126], [40.735, -74.0103],
  [40.7465, -74.009], [40.756, -74.004], [40.765, -73.9985], [40.774, -73.993], [40.786, -73.985],
  [40.8, -73.973], [40.815, -73.9615], [40.83, -73.952], [40.848, -73.9455], [40.862, -73.935],
  [40.872, -73.9295], [40.878, -73.923], [40.8745, -73.911], [40.866, -73.916], [40.852, -73.926],
  [40.84, -73.932], [40.828, -73.9345], [40.815, -73.934], [40.804, -73.93], [40.796, -73.929],
  [40.788, -73.937], [40.778, -73.942], [40.77, -73.948], [40.76, -73.957], [40.75, -73.9665],
  [40.742, -73.9715], [40.733, -73.974], [40.725, -73.9715], [40.717, -73.976], [40.711, -73.979],
  [40.709, -73.99], [40.707, -73.999], [40.704, -74.006], [40.701, -74.011],
];

export const LAND: LandArea[] = [
  { name: 'Manhattan', points: MANHATTAN, gridAngle: 29, density: 'dense' },
  {
    name: 'Brooklyn and Queens',
    gridAngle: 20,
    density: 'medium',
    points: [
      [40.704, -73.9935], [40.699, -73.999], [40.692, -74.001], [40.685, -74.0045], [40.678, -74.015],
      [40.672, -74.019], [40.663, -74.018], [40.652, -74.023], [40.642, -74.03], [40.63, -74.039],
      [40.615, -74.042], [40.6, -74.036], [40.6, -73.9], [40.785, -73.9], [40.779, -73.912],
      [40.778, -73.927], [40.77, -73.935], [40.76, -73.942], [40.748, -73.956], [40.738, -73.958],
      [40.728, -73.96], [40.72, -73.962], [40.712, -73.968], [40.706, -73.976], [40.703, -73.985],
    ],
  },
  {
    name: 'The Bronx',
    gridAngle: 0,
    density: 'low',
    points: [
      [40.88, -73.915], [40.876, -73.909], [40.866, -73.913], [40.852, -73.923], [40.84, -73.929],
      [40.828, -73.931], [40.815, -73.93], [40.806, -73.925], [40.803, -73.915], [40.8, -73.9], [40.88, -73.9],
    ],
  },
  {
    name: 'New Jersey',
    gridAngle: 10,
    density: 'low',
    points: [
      [40.88, -74.06], [40.88, -73.945], [40.85, -73.958], [40.82, -73.975], [40.79, -74.0], [40.77, -74.013],
      [40.745, -74.025], [40.72, -74.034], [40.7, -74.042], [40.69, -74.056], [40.67, -74.06],
    ],
  },
  {
    name: 'Roosevelt Island',
    gridAngle: 29,
    density: 'low',
    points: [[40.771, -73.942], [40.77, -73.9405], [40.752, -73.9565], [40.751, -73.959], [40.7525, -73.959]],
  },
  {
    name: 'Governors Island',
    gridAngle: 0,
    density: 'low',
    points: [[40.693, -74.015], [40.69, -74.011], [40.685, -74.0175], [40.6865, -74.023], [40.6905, -74.0205]],
  },
  {
    name: 'Liberty Island',
    gridAngle: 0,
    density: 'low',
    points: [[40.6908, -74.0467], [40.6898, -74.0436], [40.6878, -74.0448], [40.6888, -74.0478]],
  },
];

export const PARKS: Array<{ name: string; points: LatLng[] }> = [
  {
    name: 'Central Park',
    points: [[40.7644, -73.973], [40.7681, -73.9819], [40.8006, -73.958], [40.7968, -73.9493]],
  },
  {
    name: 'Prospect Park',
    points: [[40.672, -73.97], [40.661, -73.98], [40.652, -73.972], [40.655, -73.963], [40.668, -73.962]],
  },
];

// ---------------------------------------------------------------------------
// Landmarks (procedural models in components/city/Landmarks.tsx)
// ---------------------------------------------------------------------------

export type LandmarkKind = 'empire-state' | 'chrysler' | 'one-wtc' | 'flatiron' | 'liberty' | 'brooklyn-bridge';

export const LANDMARKS: Array<{ kind: LandmarkKind; name: string; at: LatLng; to?: LatLng }> = [
  { kind: 'empire-state', name: 'Empire State Building', at: [40.7484, -73.9857] },
  { kind: 'chrysler', name: 'Chrysler Building', at: [40.7516, -73.9755] },
  { kind: 'one-wtc', name: 'One World Trade Center', at: [40.7127, -74.0134] },
  { kind: 'flatiron', name: 'Flatiron Building', at: [40.7411, -73.9897] },
  { kind: 'liberty', name: 'Statue of Liberty', at: [40.6893, -74.0455] },
  { kind: 'brooklyn-bridge', name: 'Brooklyn Bridge', at: [40.7093, -74.0012], to: [40.7022, -73.9898] },
];

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

export function pointInPolygon(lat: number, lng: number, polygon: readonly LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i];
    const [yj, xj] = polygon[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function landAt(lat: number, lng: number): LandArea | null {
  return LAND.find((area) => pointInPolygon(lat, lng, area.points)) ?? null;
}

export function inPark(lat: number, lng: number): boolean {
  return PARKS.some((park) => pointInPolygon(lat, lng, park.points));
}

/** True when a grid cell's center is on land, outside parks, inside the map. Used to place spots added by name. */
export function isBuildableCell(gridX: number, gridZ: number): boolean {
  const [lat, lng] = cellCenter(gridX, gridZ);
  if (lat < MAP_BOUNDS.south || lat > MAP_BOUNDS.north || lng < MAP_BOUNDS.west || lng > MAP_BOUNDS.east) return false;
  const land = landAt(lat, lng);
  return !!land && land.name !== 'Liberty Island' && land.name !== 'New Jersey' && !inPark(lat, lng);
}
