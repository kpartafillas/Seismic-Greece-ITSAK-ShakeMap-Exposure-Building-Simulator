import type {
  AreaHistoryResponse,
  BuildingAssessRequest,
  BuildingAssessResponse,
  GeoJsonFeatureCollection,
  LocationPreset,
  MapMetric,
  SeismicEvent,
  SyncItsakResponse,
} from '../types/seismic';

export async function fetchMapLayer(
  metric: MapMetric,
  yearStart: number,
  yearEnd: number
): Promise<GeoJsonFeatureCollection> {
  const res = await fetch(
    `/api/map-layer?metric=${encodeURIComponent(metric)}&yearStart=${yearStart}&yearEnd=${yearEnd}`
  );
  if (!res.ok) throw new Error('Failed to load map exposure layer');
  return res.json();
}

export async function fetchSeismicZones(): Promise<GeoJsonFeatureCollection> {
  const res = await fetch('/api/seismic-zones');
  if (!res.ok) throw new Error('Failed to load EAK seismic zones');
  return res.json();
}

export async function fetchEvents(yearStart: number, yearEnd: number): Promise<SeismicEvent[]> {
  const res = await fetch(`/api/events?yearStart=${yearStart}&yearEnd=${yearEnd}`);
  if (!res.ok) throw new Error('Failed to load earthquake events');
  const data = await res.json();
  return data.events || [];
}

export async function fetchPresets(): Promise<LocationPreset[]> {
  const res = await fetch('/api/presets');
  if (!res.ok) throw new Error('Failed to load location presets');
  const data = await res.json();
  return data.presets || [];
}

export async function fetchAreaHistory(
  lat: number,
  lon: number,
  yearStart: number,
  yearEnd: number
): Promise<AreaHistoryResponse> {
  const res = await fetch(
    `/api/area-history?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&yearStart=${yearStart}&yearEnd=${yearEnd}`
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to inspect location');
  }
  return res.json();
}

export async function postBuildingAssessment(
  payload: BuildingAssessRequest
): Promise<BuildingAssessResponse> {
  const res = await fetch('/api/building-assess', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to compute building assessment');
  }
  return res.json();
}

export async function postSyncItsak(limit = 5): Promise<SyncItsakResponse> {
  const res = await fetch('/api/sync-itsak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ limit }),
  });
  if (!res.ok) throw new Error('ITSAK archive sync failed');
  return res.json();
}
