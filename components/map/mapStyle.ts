import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';

// The real New York base map: OpenFreeMap's "Liberty" style (OpenStreetMap
// data: streets, coastline, parks and 3D buildings; free, no key), recolored
// into the warm, sandy look of the design references. Only colors and
// visibility change; the data and layer order are OpenFreeMap's.

export const BASE_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export const PALETTE = {
  land: '#F2EADD',
  water: '#A7D3EA',
  waterLine: '#93C6E1',
  park: '#CFE3B5',
  wood: '#BFD9A2',
  road: '#FFFFFF',
  roadCasing: '#E3D5BF',
  rail: '#D9CBB4',
  building: '#EADFCC',
  building3d: '#F1E7D6',
  label: '#5F5444',
  waterLabel: '#3F6F8C',
} as const;

const HIDDEN = /^(natural_earth|poi_|road_one_way|highway-shield|road_shield|boundary|label_country|label_state|aeroway|landuse_(residential|track|pitch))/;

export async function loadCityStyle(signal?: AbortSignal): Promise<StyleSpecification> {
  const res = await fetch(BASE_STYLE_URL, { signal });
  if (!res.ok) throw new Error(`Map style failed to load (${res.status}).`);
  const style = (await res.json()) as StyleSpecification;
  style.layers = style.layers.filter((layer) => !HIDDEN.test(layer.id)).map(recolor);
  style.sky = {
    'sky-color': '#CFE4F6',
    'horizon-color': '#F4EEE4',
    'fog-color': '#F4EEE4',
    'sky-horizon-blend': 0.6,
    'horizon-fog-blend': 0.7,
    'fog-ground-blend': 0.5,
  };
  style.light = { anchor: 'viewport', color: '#FFFFFF', intensity: 0.35, position: [1.4, 200, 35] };
  return style;
}

function recolor(layer: LayerSpecification): LayerSpecification {
  const l = structuredClone(layer) as LayerSpecification & { paint?: Record<string, unknown>; layout?: Record<string, unknown> };
  const paint = (l.paint ??= {});
  const id = l.id;

  if (l.type === 'background') paint['background-color'] = PALETTE.land;
  else if (id === 'water') paint['fill-color'] = PALETTE.water;
  else if (l.type === 'line' && id.startsWith('waterway')) paint['line-color'] = PALETTE.waterLine;
  else if (id === 'park' || id === 'landcover_grass' || id === 'landuse_cemetery') {
    paint['fill-color'] = PALETTE.park;
    paint['fill-opacity'] = 0.9;
  } else if (id === 'park_outline') l.layout = { ...(l.layout ?? {}), visibility: 'none' };
  else if (id === 'landcover_wood') paint['fill-color'] = PALETTE.wood;
  else if (id === 'landcover_sand') paint['fill-color'] = '#EFE3C8';
  else if (id.startsWith('landuse_')) paint['fill-color'] = PALETTE.land;
  else if (id === 'building') paint['fill-color'] = PALETTE.building;
  else if (id === 'building-3d') {
    l.minzoom = 13;
    paint['fill-extrusion-color'] = PALETTE.building3d;
    paint['fill-extrusion-opacity'] = 0.92;
  } else if (l.type === 'line' && /rail/.test(id)) paint['line-color'] = PALETTE.rail;
  else if (l.type === 'line' && /casing/.test(id)) paint['line-color'] = PALETTE.roadCasing;
  else if (l.type === 'line' && /^(road|bridge|tunnel)_/.test(id)) paint['line-color'] = PALETTE.road;
  else if (id === 'road_area_pattern') l.layout = { ...(l.layout ?? {}), visibility: 'none' };
  else if (l.type === 'symbol') {
    paint['text-color'] = /^water/.test(id) ? PALETTE.waterLabel : PALETTE.label;
    paint['text-halo-color'] = 'rgba(255,255,255,0.9)';
    paint['text-halo-width'] = 1.2;
  }
  return l;
}
