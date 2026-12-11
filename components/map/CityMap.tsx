'use client';

import maplibregl, { type GeoJSONSource, type Map as MapLibreMap, type PaddingOptions } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useReducedMotion } from './useReducedMotion';
import { cuisineStyle } from './cuisine';
import { avatarColor, initials } from '../../lib/people';
import { loadCityStyle } from './mapStyle';
import { GRID_BEARING, MEMORY_COLOR, SELECTED_COLOR, heightForRank, layoutPositions, lngLatOf, spotGeo, type MapSpot } from './spots';

// The real New York map (MapLibre + OpenStreetMap via OpenFreeMap) with the
// diary drawn on top:
//   * ranked food spots: colored 3D towers that spring up to their rank height
//   * memory places: violet pins
//   * a dark glass callout over each spot. Callouts never overlap each other
//     or any HUD panel marked data-map-obstacle: lower-ranked ones hide
//     until you zoom in or move the map.
// Selecting a spot flies the camera to it, keeping it clear of open panels
// (the padding prop).

export interface CityMapProps {
  spots: MapSpot[];
  selectedId: string | null;
  onSelect: (placeId: string | null) => void;
  /** Space covered by HUD panels, so focused spots land in the open area. */
  padding: PaddingOptions;
  /** Bump to fly back to the overview of all spots. */
  homeSignal: number;
  /** Bump to turn the map to face north. */
  northSignal: number;
  /** Element turned to match the map's heading (the compass needle). */
  compassRef?: RefObject<HTMLElement | null>;
}

const HOME_PITCH = 60;
/** The overview never zooms out past this: 3D buildings only load from zoom 13, and towers stay readable. */
const HOME_MIN_ZOOM = 13.05;
const HOME_MAX_ZOOM = 13.8;
const MIN_GAP = 6;

interface MarkerEntry {
  marker: maplibregl.Marker;
  el: HTMLDivElement;
  spot: MapSpot;
  key: string;
}

export function CityMap({ spots, selectedId, onSelect, padding, homeSignal, northSignal, compassRef }: CityMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const reducedMotion = useReducedMotion();

  // Latest props for map event handlers, which are attached once.
  const latest = useRef({ spots, selectedId, onSelect, padding, reducedMotion });
  useEffect(() => {
    latest.current = { spots, selectedId, onSelect, padding, reducedMotion };
  });

  const heights = useRef(new Map<string, number>());
  const positions = useMemo(() => layoutPositions(spots), [spots]);
  const positionsRef = useRef(positions);
  useEffect(() => {
    positionsRef.current = positions;
  }, [positions]);
  const posOf = (spot: MapSpot) => positionsRef.current.get(spot.place.id) ?? lngLatOf(spot.place);
  const markers = useRef(new Map<string, MarkerEntry>());
  const frame = useRef<number | null>(null);
  const placeCallouts = useRef<() => void>(() => {});

  // ---------------------------------------------------------------- create
  useEffect(() => {
    const abort = new AbortController();
    let map: MapLibreMap | null = null;
    setFailed(null);

    loadCityStyle(abort.signal)
      .then((style) => {
        if (abort.signal.aborted || !container.current) return;
        map = new maplibregl.Map({
          container: container.current,
          style,
          center: [-73.985, 40.735],
          zoom: 12.6,
          pitch: HOME_PITCH,
          bearing: GRID_BEARING,
          maxPitch: 72,
          minZoom: 10,
          maxZoom: 18.5,
          maxBounds: [
            [-74.45, 40.42],
            [-73.55, 41.0],
          ],
          attributionControl: false,
          canvasContextAttributes: { antialias: true },
        });
        mapRef.current = map;
        if (process.env.NODE_ENV !== 'production') (window as unknown as { __cityMap?: MapLibreMap }).__cityMap = map;
        map.addControl(
          new maplibregl.AttributionControl({ compact: true, customAttribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>' }),
          'bottom-left',
        );

        map.on('load', () => {
          const m = map!;
          const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };
          m.addSource('cd-towers', { type: 'geojson', data: empty });
          m.addSource('cd-beacons', { type: 'geojson', data: empty });
          m.addSource('cd-rings', { type: 'geojson', data: empty });
          m.addLayer({
            id: 'cd-rings',
            type: 'line',
            source: 'cd-rings',
            paint: { 'line-color': SELECTED_COLOR, 'line-width': 3, 'line-opacity': 0.9 },
          });
          m.addLayer({
            id: 'cd-towers',
            type: 'fill-extrusion',
            source: 'cd-towers',
            filter: ['!=', ['get', 'variant'], 'blueprint'],
            paint: {
              'fill-extrusion-color': ['get', 'color'],
              'fill-extrusion-height': ['get', 'h'],
              'fill-extrusion-opacity': 1,
              'fill-extrusion-vertical-gradient': true,
            },
          });
          m.addLayer({
            id: 'cd-blueprints',
            type: 'fill-extrusion',
            source: 'cd-towers',
            filter: ['==', ['get', 'variant'], 'blueprint'],
            paint: {
              'fill-extrusion-color': ['get', 'color'],
              'fill-extrusion-height': ['get', 'h'],
              'fill-extrusion-opacity': 0.38,
            },
          });
          m.addLayer({
            id: 'cd-beacons',
            type: 'fill-extrusion',
            source: 'cd-beacons',
            paint: {
              'fill-extrusion-color': ['get', 'color'],
              'fill-extrusion-base': ['get', 'base'],
              'fill-extrusion-height': ['get', 'top'],
              'fill-extrusion-opacity': 0.55,
            },
          });

          for (const layer of ['cd-towers', 'cd-blueprints']) {
            m.on('mouseenter', layer, () => (m.getCanvas().style.cursor = 'pointer'));
            m.on('mouseleave', layer, () => (m.getCanvas().style.cursor = ''));
          }
          m.on('click', (e) => {
            const hit = m.queryRenderedFeatures(e.point, { layers: ['cd-towers', 'cd-blueprints'] })[0];
            latest.current.onSelect((hit?.properties?.id as string | undefined) ?? null);
          });
          setReady(true);
        });

        let queued = false;
        const schedule = () => {
          if (queued) return;
          queued = true;
          requestAnimationFrame(() => {
            queued = false;
            placeCallouts.current();
          });
        };
        map.on('move', schedule);
        map.on('resize', schedule);
        map.on('rotate', () => {
          if (compassRef?.current) compassRef.current.style.transform = `rotate(${-map!.getBearing()}deg)`;
        });
        map.on('error', (e) => {
          // Tile hiccups are retried by MapLibre; only report a dead style.
          if (!map!.isStyleLoaded() && !map!.loaded()) console.warn('Map error', e.error);
        });
      })
      .catch((e: unknown) => {
        if (!abort.signal.aborted) setFailed(e instanceof Error ? e.message : 'The map could not load.');
      });

    const markerMap = markers.current;
    return () => {
      abort.abort();
      markerMap.forEach((m) => m.marker.remove());
      markerMap.clear();
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, [attempt, compassRef]);

  // --------------------------------------------------- callout collisions
  useEffect(() => {
    placeCallouts.current = () => {
      const map = mapRef.current;
      if (!map) return;
      const zoom = map.getZoom();
      const pitch = (map.getPitch() * Math.PI) / 180;
      const { selectedId: sel } = latest.current;
      const obstacles = [...document.querySelectorAll<HTMLElement>('[data-map-obstacle]')]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0);
      const box = map.getContainer().getBoundingClientRect();

      const entries = [...markers.current.values()].sort((a, b) => priority(a.spot, sel) - priority(b.spot, sel));
      const kept: DOMRect[] = [];
      for (const entry of entries) {
        const { spot, el, marker } = entry;
        const [lng, lat] = posOf(spot);
        // Lift the callout to the top of the tower.
        const metersPerPx = (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
        const towerPx = spot.place.kind === 'food' ? ((heights.current.get(spot.place.id) ?? 0) / metersPerPx) * Math.sin(pitch) : 0;
        marker.setOffset([0, -towerPx - 6]);

        const isSelected = spot.place.id === sel;
        const rank = spot.rank ?? 99;
        const wanted = isSelected || (zoom >= 14.2 ? true : zoom >= 12.8 ? rank <= 10 || spot.place.kind === 'place' : rank <= 3);

        const p = map.project([lng, lat]);
        const w = el.offsetWidth || 160;
        const h = el.offsetHeight || 44;
        const rect = new DOMRect(box.left + p.x - w / 2, box.top + p.y - towerPx - 6 - h, w, h);
        const onScreen = rect.right > box.left && rect.left < box.right && rect.bottom > box.top && rect.top < box.bottom;
        const blocked = obstacles.some((o) => overlaps(rect, o, 4)) || kept.some((k) => overlaps(rect, k, MIN_GAP));
        const show = wanted && onScreen && (isSelected ? !obstacles.some((o) => overlaps(rect, o, 4)) : !blocked);
        el.classList.toggle('is-visible', show);
        el.classList.toggle('is-selected', isSelected);
        if (show) kept.push(rect);
      }
    };
  });

  // -------------------------------------------- markers and tower heights
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    // Markers: create, update or remove one per spot.
    const seen = new Set<string>();
    for (const spot of spots) {
      const id = spot.place.id;
      seen.add(id);
      const key = calloutKey(spot);
      const existing = markers.current.get(id);
      if (existing && existing.key === key) {
        existing.spot = spot;
        existing.marker.setLngLat(posOf(spot));
        continue;
      }
      existing?.marker.remove();
      const el = buildCallout(spot);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        latest.current.onSelect(id);
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(posOf(spot)).addTo(map);
      // The list is the keyboard and screen-reader route to every place; keep map labels out of the tab order.
      el.removeAttribute('aria-label');
      el.removeAttribute('role');
      el.setAttribute('tabindex', '-1');
      markers.current.set(id, { marker, el, spot, key });
    }
    for (const [id, entry] of markers.current) {
      if (!seen.has(id)) {
        entry.marker.remove();
        markers.current.delete(id);
      }
    }

    // Towers spring up (or settle) to their rank height.
    const targets = new Map<string, number>();
    for (const s of spots) if (s.place.kind === 'food' && s.rank !== null) targets.set(s.place.id, heightForRank(s.rank));
    for (const id of [...heights.current.keys()]) if (!targets.has(id)) heights.current.delete(id);

    const draw = () => {
      const geo = spotGeo(latest.current.spots, heights.current, latest.current.selectedId, positionsRef.current);
      (map.getSource('cd-towers') as GeoJSONSource | undefined)?.setData(geo.towers);
      (map.getSource('cd-beacons') as GeoJSONSource | undefined)?.setData(geo.beacons);
      (map.getSource('cd-rings') as GeoJSONSource | undefined)?.setData(geo.rings);
      placeCallouts.current();
    };

    if (frame.current !== null) cancelAnimationFrame(frame.current);
    if (reducedMotion) {
      targets.forEach((h, id) => heights.current.set(id, h));
      draw();
      return;
    }
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let moving = false;
      targets.forEach((target, id) => {
        const cur = heights.current.get(id) ?? 0;
        const next = cur + (target - cur) * (1 - Math.exp(-dt * 5));
        if (Math.abs(target - next) > 0.5) moving = true;
        heights.current.set(id, Math.abs(target - next) > 0.5 ? next : target);
      });
      draw();
      frame.current = moving ? requestAnimationFrame(step) : null;
    };
    frame.current = requestAnimationFrame(step);
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, [spots, ready, reducedMotion]);

  // Selection ring and callout highlight.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const geo = spotGeo(spots, heights.current, selectedId, positionsRef.current);
    (map.getSource('cd-rings') as GeoJSONSource | undefined)?.setData(geo.rings);
    placeCallouts.current();
  }, [selectedId, spots, ready]);

  // ------------------------------------------------------------- camera
  const firstFit = useRef(true);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const spot = spots.find((s) => s.place.id === selectedId);
    const duration = reducedMotion ? 0 : 900;
    if (spot) {
      map.easeTo({ center: posOf(spot), zoom: Math.max(map.getZoom(), 14.6), padding, duration });
    } else {
      map.easeTo({ padding, duration: reducedMotion ? 0 : 300 });
    }
    // Only when the selection or panels change; data refreshes don't move the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, ready, padding.top, padding.right, padding.bottom, padding.left]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || spots.length === 0) return;
    if (!firstFit.current && homeSignal === 0) return;
    const animate = !firstFit.current && !reducedMotion;
    firstFit.current = false;
    flyHome(map, spots, latest.current.padding, animate);
    // Fit once when the spots first arrive, then only on request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeSignal, ready, spots.length > 0]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || northSignal === 0) return;
    map.easeTo({ bearing: 0, duration: reducedMotion ? 0 : 600 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [northSignal]);

  return (
    <div className="city-map">
      <div ref={container} className="city-map__canvas" />
      {failed && (
        <div className="city-map__error" role="alert">
          <p>The map could not load. {failed}</p>
          <button type="button" className="btn btn--secondary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

export default CityMap;

// ---------------------------------------------------------------------------

function flyHome(map: MapLibreMap, spots: readonly MapSpot[], padding: PaddingOptions, animate: boolean) {
  const points = spots.map((s) => lngLatOf(s.place));
  const lngs = points.map((p) => p[0]).sort((a, b) => a - b);
  const lats = points.map((p) => p[1]).sort((a, b) => a - b);
  const q = (v: number[], f: number) => v[Math.min(v.length - 1, Math.max(0, Math.round((v.length - 1) * f)))];
  // Frame the middle 70% of the spots (where most of them cluster), centered
  // on the median, so far-off places don't shrink the city to a flat map.
  // Pan or zoom out to see the rest.
  const bounds = new maplibregl.LngLatBounds([q(lngs, 0.15), q(lats, 0.15)], [q(lngs, 0.85), q(lats, 0.85)]);
  map.setPadding(padding);
  const cam = map.cameraForBounds(bounds, { padding: 40, bearing: GRID_BEARING, maxZoom: HOME_MAX_ZOOM });
  const zoom = Math.min(HOME_MAX_ZOOM, Math.max(HOME_MIN_ZOOM, (cam?.zoom ?? HOME_MIN_ZOOM) + 0.1));
  const target = { center: [q(lngs, 0.5), q(lats, 0.5)] as [number, number], zoom, bearing: GRID_BEARING, pitch: HOME_PITCH };
  if (animate) map.flyTo({ ...target, duration: 1200, essential: true });
  else map.jumpTo(target);
}

function priority(spot: MapSpot, selectedId: string | null): number {
  if (spot.place.id === selectedId) return -1;
  if (spot.place.kind === 'place') return 5 + (1 - Math.min(spot.memoryCount, 9) / 10);
  return spot.rank ?? 100;
}

function overlaps(a: DOMRect, b: DOMRect, gap: number): boolean {
  return a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
}

function calloutKey(spot: MapSpot): string {
  return JSON.stringify([
    spot.place.name,
    spot.place.cuisine,
    spot.place.neighborhood,
    spot.rank,
    spot.variant,
    spot.compareLabel,
    spot.memoryCount,
    spot.people.map((p) => p.id),
  ]);
}

function esc(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Callout element (plain DOM: MapLibre markers live outside React). */
function buildCallout(spot: MapSpot): HTMLDivElement {
  const el = document.createElement('div');
  const isPlace = spot.place.kind === 'place';
  el.className = `callout${isPlace ? ' callout--memory' : ''}${spot.variant !== 'normal' ? ` callout--${spot.variant}` : ''}`;
  el.setAttribute('aria-hidden', 'true');

  const meta = isPlace
    ? `${spot.memoryCount} ${spot.memoryCount === 1 ? 'memory' : 'memories'}${spot.place.neighborhood ? ` · ${spot.place.neighborhood}` : ''}`
    : [spot.place.cuisine, spot.place.neighborhood].filter(Boolean).join(' · ') || 'Restaurant';
  const shown = spot.people.slice(0, 3);
  const more = spot.people.length - shown.length;
  const avatars = shown.length
    ? `<span class="callout__avatars">${shown
        .map((p) => `<span class="avatar" style="background:${avatarColor(p.id)}">${esc(initials(p.name))}</span>`)
        .join('')}${more > 0 ? `<span class="avatar avatar--more">+${more}</span>` : ''}</span>`
    : '';
  const flagship = spot.rank !== null && spot.rank <= 3 && spot.variant !== 'blueprint';
  const rank =
    spot.rank !== null && !isPlace
      ? `<span class="callout__rank${flagship ? ' is-glowing' : ''}" style="--neon:${cuisineStyle(spot.place.cuisine).neon}">${spot.variant === 'blueprint' ? '' : '#'}${spot.variant === 'blueprint' ? 'Friend' : spot.rank}</span>`
      : '';
  const pin = isPlace ? `<span class="memory-pin" style="--pin:${MEMORY_COLOR}"></span>` : '';

  el.innerHTML = `<div class="callout__pill">${rank}${avatars}<span class="callout__text"><strong>${esc(spot.place.name)}</strong><span>${esc(meta)}</span>${
    spot.compareLabel ? `<span class="callout__compare">${esc(spot.compareLabel)}</span>` : ''
  }</span></div><span class="callout__stem"></span>${pin}`;
  return el;
}
