import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import type { BuildingAssessRequest, MapMetric } from './src/types/seismic.js';
import {
  getEakZonesGeoJson,
  LOCATION_PRESETS,
} from './server/greeceGeo.js';
import {
  buildMapLayerGeoJson,
  getAllEvents,
  getDatasetStats,
  queryAreaHistory,
} from './server/h3Engine.js';
import { assessBuildingBehavior } from './server/seismicEngine.js';
import {
  loadCachedItsakEventsOnBoot,
  syncLiveItsakArchive,
} from './server/itsakIngest.js';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Load any previously cached ITSAK ShakeMaps from data/cache/
  loadCachedItsakEventsOnBoot();

  // Serve MapLibre GL JS v6 worker directly at a stable same-origin URL
  app.get('/maplibre-gl-worker.mjs', (_req, res) => {
    const workerPath = path.resolve(
      process.cwd(),
      'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'
    );
    res.type('application/javascript; charset=utf-8');
    res.sendFile(workerPath);
  });

  // API: Health & Dataset Metadata
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      ...getDatasetStats(),
    });
  });

  // API: Location presets for quick inspection
  app.get('/api/presets', (_req, res) => {
    res.json({ presets: LOCATION_PRESETS });
  });

  // API: Official Greek EAK Seismic Hazard Zones GeoJSON
  app.get('/api/seismic-zones', (_req, res) => {
    res.json(getEakZonesGeoJson());
  });

  // API: Earthquake events list within year window
  app.get('/api/events', (req, res) => {
    const yearStart = Math.max(2012, Math.min(2026, Number(req.query.yearStart) || 2012));
    const yearEnd = Math.max(yearStart, Math.min(2026, Number(req.query.yearEnd) || 2026));
    const events = getAllEvents(yearStart, yearEnd);
    res.json({
      count: events.length,
      yearStart,
      yearEnd,
      events,
    });
  });

  // API: H3 Hexagonal Exposure Layer (Green -> Red)
  app.get('/api/map-layer', (req, res) => {
    const rawMetric = String(req.query.metric || 'composite');
    const metric: MapMetric =
      rawMetric === 'peak' || rawMetric === 'freq' ? rawMetric : 'composite';
    const yearStart = Math.max(2012, Math.min(2026, Number(req.query.yearStart) || 2012));
    const yearEnd = Math.max(yearStart, Math.min(2026, Number(req.query.yearEnd) || 2026));

    const geojson = buildMapLayerGeoJson(metric, yearStart, yearEnd);
    res.json(geojson);
  });

  // API: Click-to-Inspect Regional History (Grid-Based H3 Res-7 Query — NOT epicenter radius)
  app.get('/api/area-history', (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 33 || lat > 43 || lon < 18 || lon > 30) {
      res.status(400).json({ error: 'Coordinates must be within Greece (lat 33–43, lon 18–30).' });
      return;
    }

    const yearStart = Math.max(2012, Math.min(2026, Number(req.query.yearStart) || 2012));
    const yearEnd = Math.max(yearStart, Math.min(2026, Number(req.query.yearEnd) || 2026));

    const result = queryAreaHistory(lat, lon, yearStart, yearEnd);
    res.json(result);
  });

  // API: Eurocode 8 Type 1 Sa(T) + EMS-98 / OASP Building Behavior Simulator
  app.post('/api/building-assess', (req, res) => {
    const body = req.body as Partial<BuildingAssessRequest>;
    if (
      !body ||
      !body.material ||
      !body.structural_system ||
      !body.code_era ||
      !body.soil_class ||
      !body.scenario ||
      !Number.isFinite(Number(body.floors))
    ) {
      res.status(400).json({ error: 'Invalid building assessment payload.' });
      return;
    }

    const sanitized: BuildingAssessRequest = {
      lat: Number(body.lat) || 37.9838,
      lon: Number(body.lon) || 23.7275,
      eak_zone: body.eak_zone === 'III' || body.eak_zone === 'II' ? body.eak_zone : 'I',
      ag_g: Number(body.ag_g) || 0.16,
      historical_rock_pga:
        body.historical_rock_pga === null || body.historical_rock_pga === undefined
          ? null
          : Number(body.historical_rock_pga),
      historical_surface_pga: Number(body.historical_surface_pga) || 0.02,
      historical_has_rock_grid: body.historical_has_rock_grid !== false,
      scenario: body.scenario,
      custom_magnitude: body.custom_magnitude !== undefined ? Number(body.custom_magnitude) : 6.2,
      custom_distance_km: body.custom_distance_km !== undefined ? Number(body.custom_distance_km) : 18,
      material: body.material,
      structural_system: body.structural_system,
      code_era: body.code_era,
      soil_class: body.soil_class,
      floors: Math.max(1, Math.min(20, Math.round(Number(body.floors)))),
      importance_class:
        body.importance_class === 'III' || body.importance_class === 'IV'
          ? body.importance_class
          : 'II',
      modifiers: {
        pilotis_soft_story: Boolean(body.modifiers?.pilotis_soft_story),
        short_columns: Boolean(body.modifiers?.short_columns),
        irregularity_pounding: Boolean(body.modifiers?.irregularity_pounding),
        unrepaired_damage: Boolean(body.modifiers?.unrepaired_damage),
        kanepe_retrofit: Boolean(body.modifiers?.kanepe_retrofit),
      },
    };

    const assessment = assessBuildingBehavior(sanitized);
    res.json(assessment);
  });

  // API: Polite Live Sync from https://shakemaps.itsak.gr (0.5s delay + local data/cache/)
  app.post('/api/sync-itsak', async (req, res) => {
    const limit = Math.max(1, Math.min(10, Number(req.body?.limit) || 5));
    try {
      const report = await syncLiveItsakArchive(limit);
      res.json(report);
    } catch (err) {
      res.status(500).json({
        error: 'Sync failed',
        detail: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  });

  // Mount Vite dev middleware or serve static production build
  const distPath = path.resolve(process.cwd(), 'dist');
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Seismic Greece server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
