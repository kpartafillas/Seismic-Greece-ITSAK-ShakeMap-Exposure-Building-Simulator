import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import * as h3 from 'h3-js';
import { Crosshair, Layers, RefreshCw, Compass } from 'lucide-react';
import type {
  GeoJsonFeatureCollection,
  Locale,
  LocationPreset,
  MapMetric,
  SeismicEvent,
  SyncItsakResponse,
} from '../types/seismic';
import { getTranslations } from '../messages/translations';
import { EXPOSURE_GRADIENT_CSS } from '../lib/seismicColors';

interface SeismicMapProps {
  locale: Locale;
  mapLayer: GeoJsonFeatureCollection | null;
  seismicZones: GeoJsonFeatureCollection | null;
  events: SeismicEvent[];
  presets: LocationPreset[];
  metric: MapMetric;
  onMetricChange: (m: MapMetric) => void;
  showEakZones: boolean;
  onToggleEakZones: () => void;
  showEpicenters: boolean;
  onToggleEpicenters: () => void;
  yearStart: number;
  yearEnd: number;
  onYearStartChange: (y: number) => void;
  onYearEndChange: (y: number) => void;
  selectedPoint: { lat: number; lon: number; h3Res7?: string } | null;
  onSelectPoint: (lat: number, lon: number) => void;
  onSyncItsak: () => Promise<void>;
  isSyncing: boolean;
  syncResult: SyncItsakResponse | null;
}

const GREECE_CENTER: [number, number] = [23.6, 38.2];
const GREECE_ZOOM = 5.65;

// Explicit same-origin worker URL prevents Vite pre-bundled maplibre-gl from looking inside .vite/deps
maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');

export default function SeismicMap({
  locale,
  mapLayer,
  seismicZones,
  events,
  presets,
  metric,
  onMetricChange,
  showEakZones,
  onToggleEakZones,
  showEpicenters,
  onToggleEpicenters,
  yearStart,
  yearEnd,
  onYearStartChange,
  onYearEndChange,
  selectedPoint,
  onSelectPoint,
  onSyncItsak,
  isSyncing,
  syncResult,
}: SeismicMapProps) {
  const t = getTranslations(locale);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [hoverCoord, setHoverCoord] = useState<{
    lat: number;
    lon: number;
    score?: number;
    pga?: number;
    eakZone?: string;
  } | null>(null);
  const onSelectRef = useRef(onSelectPoint);
  onSelectRef.current = onSelectPoint;

  // Initialize MapLibre GL JS once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: GREECE_CENTER,
      zoom: GREECE_ZOOM,
      minZoom: 4.5,
      maxZoom: 12.5,
      attributionControl: false,
      style: {
        version: 8,
        sources: {
          'carto-light': {
            type: 'raster',
            tiles: [
              'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
              'https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
              'https://c.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
            ],
            tileSize: 256,
            attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
          },
        },
        layers: [
          {
            id: 'background-ocean',
            type: 'background',
            paint: { 'background-color': '#eef2f6' },
          },
          {
            id: 'carto-light-layer',
            type: 'raster',
            source: 'carto-light',
            paint: { 'raster-opacity': 0.92 },
          },
        ],
      },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

    map.on('load', () => {
      // 1. H3 Exposure Hexagons source & layers
      map.addSource('h3-exposure', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'h3-exposure-fill',
        type: 'fill',
        source: 'h3-exposure',
        paint: {
          'fill-color': [
            'interpolate',
            ['linear'],
            ['get', 'active_score'],
            0.0, '#1a9850',
            0.25, '#91cf60',
            0.50, '#fee08b',
            0.75, '#fc8d59',
            1.0, '#d73027',
          ],
          'fill-opacity': 0.66,
        },
      });

      map.addLayer({
        id: 'h3-exposure-outline',
        type: 'line',
        source: 'h3-exposure',
        paint: {
          'line-color': '#ffffff',
          'line-width': 0.45,
          'line-opacity': 0.42,
        },
      });

      // 2. EAK Seismic Hazard Zones Overlay (Zone II & Zone III boundaries)
      map.addSource('eak-zones', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'eak-zones-fill',
        type: 'fill',
        source: 'eak-zones',
        paint: {
          'fill-color': [
            'match',
            ['get', 'zone'],
            'III', 'rgba(153, 27, 27, 0.10)',
            'II', 'rgba(30, 58, 138, 0.06)',
            'I', 'rgba(100, 116, 139, 0.04)',
            'rgba(0,0,0,0)',
          ],
        },
      });

      map.addLayer({
        id: 'eak-zones-line',
        type: 'line',
        source: 'eak-zones',
        paint: {
          'line-color': [
            'match',
            ['get', 'zone'],
            'III', '#991b1b',
            'II', '#1e3a8a',
            'I', '#475569',
            '#64748b',
          ],
          'line-width': [
            'match',
            ['get', 'zone'],
            'III', 2.4,
            'II', 1.6,
            'I', 1.15,
            1.0,
          ],
          'line-dasharray': [4, 2.5],
          'line-opacity': 0.88,
        },
      });

      // 3. Historical Epicenters Layer
      map.addSource('epicenters', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'epicenters-circle',
        type: 'circle',
        source: 'epicenters',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['get', 'magnitude'],
            4.8, 3.5,
            5.8, 6.0,
            6.9, 10.0,
          ],
          'circle-color': '#0f172a',
          'circle-opacity': 0.55,
          'circle-stroke-width': 1.25,
          'circle-stroke-color': '#ffffff',
        },
      });

      // 4. Clicked Point + Exact H3 Res-7 Hexagon Highlight
      map.addSource('selected-cell', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'selected-cell-outline',
        type: 'line',
        source: 'selected-cell',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: {
          'line-color': '#0f172a',
          'line-width': 2.5,
        },
      });

      map.addLayer({
        id: 'selected-point-marker',
        type: 'circle',
        source: 'selected-cell',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-radius': 6.5,
          'circle-color': '#1d4ed8',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
        },
      });

      setMapReady(true);
    });

    map.on('mousemove', (e: maplibregl.MapMouseEvent) => {
      const features = map.queryRenderedFeatures(e.point, { layers: ['h3-exposure-fill'] });
      const props = features[0]?.properties;
      setHoverCoord({
        lat: e.lngLat.lat,
        lon: e.lngLat.lng,
        score: props?.active_score !== undefined ? Number(props.active_score) : undefined,
        pga: props?.max_surface_pga !== undefined ? Number(props.max_surface_pga) : undefined,
        eakZone: props?.eak_zone ? String(props.eak_zone) : undefined,
      });
    });

    map.on('click', (e: maplibregl.MapMouseEvent) => {
      const { lat, lng } = e.lngLat;
      if (lat >= 34.5 && lat <= 42.5 && lng >= 18.8 && lng <= 29.8) {
        onSelectRef.current(lat, lng);
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update H3 Exposure GeoJSON data
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !mapLayer) return;
    const src = map.getSource('h3-exposure') as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(mapLayer as unknown as Parameters<maplibregl.GeoJSONSource['setData']>[0]);
  }, [mapLayer, mapReady]);

  // Update EAK Seismic Zones GeoJSON & visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('eak-zones') as maplibregl.GeoJSONSource | undefined;
    if (src && seismicZones) {
      src.setData(seismicZones as unknown as Parameters<maplibregl.GeoJSONSource['setData']>[0]);
    }
    const vis = showEakZones ? 'visible' : 'none';
    if (map.getLayer('eak-zones-fill')) map.setLayoutProperty('eak-zones-fill', 'visibility', vis);
    if (map.getLayer('eak-zones-line')) map.setLayoutProperty('eak-zones-line', 'visibility', vis);
  }, [seismicZones, showEakZones, mapReady]);

  // Update Epicenters GeoJSON & visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('epicenters') as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData({
        type: 'FeatureCollection',
        features: events.map((ev) => ({
          type: 'Feature',
          id: ev.id,
          properties: {
            id: ev.id,
            magnitude: ev.magnitude,
            depth_km: ev.depth_km,
            title: locale === 'el' ? ev.location_name_el : ev.location_name_en,
          },
          geometry: {
            type: 'Point',
            coordinates: [ev.lon, ev.lat],
          },
        })),
      });
    }
    if (map.getLayer('epicenters-circle')) {
      map.setLayoutProperty('epicenters-circle', 'visibility', showEpicenters ? 'visible' : 'none');
    }
  }, [events, showEpicenters, locale, mapReady]);

  // Update Selected Point + exact H3 Res-7 hexagon
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('selected-cell') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    if (!selectedPoint) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const cellId = selectedPoint.h3Res7 || h3.latLngToCell(selectedPoint.lat, selectedPoint.lon, 7);
    const ring = h3.cellToBoundary(cellId, true);

    src.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { h3_res7: cellId },
          geometry: {
            type: 'Polygon',
            coordinates: [ring],
          },
        },
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'Point',
            coordinates: [selectedPoint.lon, selectedPoint.lat],
          },
        },
      ],
    });
  }, [selectedPoint, mapReady]);

  const handlePresetChange = (presetId: string) => {
    const found = presets.find((p) => p.id === presetId);
    if (!found) return;
    onSelectPoint(found.lat, found.lon);
    mapRef.current?.flyTo({
      center: [found.lon, found.lat],
      zoom: 7.4,
      duration: 750,
    });
  };

  const handleResetView = () => {
    mapRef.current?.flyTo({
      center: GREECE_CENTER,
      zoom: GREECE_ZOOM,
      duration: 600,
    });
  };

  return (
    <div className="relative h-full w-full bg-slate-100 overflow-hidden select-none">
      {/* MapLibre Canvas */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Top-Left Floating Map Control Console */}
      <div className="absolute top-3 left-3 z-10 w-[320px] max-w-[calc(100%-56px)] bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg p-3 shadow-sm space-y-3">
        {/* Metric Segmented Control */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              {t.controls.metricLabel}
            </span>
            <button
              type="button"
              onClick={handleResetView}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
              title="Reset Greece extent"
            >
              <Compass className="w-3 h-3" />
              GR
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 rounded-md">
            {(
              [
                ['composite', t.controls.combined],
                ['peak', t.controls.peak],
                ['freq', t.controls.freq],
              ] as [MapMetric, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onMetricChange(key)}
                className={`px-2 py-1.5 text-[11px] font-medium rounded transition-colors truncate cursor-pointer ${
                  metric === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Overlay Toggles */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleEakZones}
            className={`flex-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
              showEakZones
                ? 'bg-blue-50 border-blue-300 text-blue-900'
                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
            }`}
          >
            {t.controls.eakOverlay}
          </button>
          <button
            type="button"
            onClick={onToggleEpicenters}
            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
              showEpicenters
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
            }`}
          >
            {t.controls.epicenters}
          </button>
        </div>

        {/* Year Range Sliders */}
        <div className="pt-1 border-t border-slate-100">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-slate-500 font-medium">{t.controls.yearWindow}</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {yearStart} – {yearEnd}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="range"
              min={2012}
              max={yearEnd}
              value={yearStart}
              onChange={(e) => onYearStartChange(Number(e.target.value))}
              aria-label="Start year"
              className="w-full h-1.5 cursor-pointer"
            />
            <input
              type="range"
              min={yearStart}
              max={2026}
              value={yearEnd}
              onChange={(e) => onYearEndChange(Number(e.target.value))}
              aria-label="End year"
              className="w-full h-1.5 cursor-pointer"
            />
          </div>
        </div>

        {/* Quick Preset Jump + Live ITSAK Sync */}
        <div className="pt-1 border-t border-slate-100 flex items-center gap-2">
          <select
            aria-label={t.controls.quickJump}
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) handlePresetChange(e.target.value);
            }}
            className="flex-1 min-w-0 text-[11px] bg-slate-50 border border-slate-200 rounded-md px-2 py-1.5 text-slate-700 focus:outline-none focus:border-blue-600"
          >
            <option value="" disabled>
              {t.controls.quickJump}
            </option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {locale === 'el' ? p.name_el : p.name_en}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onSyncItsak}
            disabled={isSyncing}
            className="px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            title="Fetch live ShakeMaps from shakemaps.itsak.gr with 0.5s polite delay & local cache"
          >
            <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? t.controls.syncing : t.controls.syncItsak}
          </button>
        </div>

        {syncResult && (
          <p className="text-[10px] leading-snug text-slate-600 bg-slate-50 border border-slate-200 rounded px-2 py-1.5">
            {syncResult.message}
          </p>
        )}
      </div>

      {/* Bottom-Left Perceptual Green-to-Red Legend */}
      <div className="absolute bottom-8 left-3 z-10 w-[268px] bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg p-3 shadow-sm">
        <div className="text-[11px] font-semibold text-slate-900">{t.legend.title}</div>
        <div className="text-[10px] text-slate-500 mb-2">{t.legend.formula}</div>
        <div
          className="h-2.5 w-full rounded-xs border border-slate-200/80"
          style={{ background: EXPOSURE_GRADIENT_CSS }}
        />
        <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-600 mt-1">
          <span>{t.legend.low}</span>
          <span>{t.legend.mid}</span>
          <span>{t.legend.high}</span>
        </div>

        {showEakZones && (
          <div className="mt-2.5 pt-2 border-t border-slate-100 grid grid-cols-3 gap-1 text-[10px] text-slate-600">
            <span className="flex items-center gap-1 whitespace-nowrap">
              <span className="w-2.5 h-0 border-t-2 border-dashed border-slate-600 inline-block shrink-0" />
              I (0.16g)
            </span>
            <span className="flex items-center gap-1 whitespace-nowrap">
              <span className="w-2.5 h-0 border-t-2 border-dashed border-blue-900 inline-block shrink-0" />
              II (0.24g)
            </span>
            <span className="flex items-center gap-1 whitespace-nowrap">
              <span className="w-2.5 h-0 border-t-2 border-dashed border-red-800 inline-block shrink-0" />
              III (0.36g)
            </span>
          </div>
        )}
      </div>

      {/* Bottom-Right Coordinate & Probe HUD */}
      <div className="absolute bottom-3 right-3 z-10 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-md px-2.5 py-1.5 shadow-sm text-[11px] font-mono tabular-nums text-slate-700 flex items-center gap-2">
        <Crosshair className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        {hoverCoord ? (
          <>
            <span>
              {hoverCoord.lat.toFixed(3)}°N, {hoverCoord.lon.toFixed(3)}°E
            </span>
            {hoverCoord.eakZone && (
              <>
                <span className="text-slate-300">|</span>
                <span className="font-semibold text-slate-900">EAK {hoverCoord.eakZone}</span>
              </>
            )}
            {hoverCoord.score !== undefined && (
              <>
                <span className="text-slate-300">|</span>
                <span>E={hoverCoord.score.toFixed(2)}</span>
              </>
            )}
            {hoverCoord.pga !== undefined && hoverCoord.pga > 0 && (
              <>
                <span className="text-slate-300">|</span>
                <span>{hoverCoord.pga.toFixed(3)}g</span>
              </>
            )}
          </>
        ) : (
          <span className="text-slate-400">38.200°N, 23.600°E</span>
        )}
      </div>
    </div>
  );
}
