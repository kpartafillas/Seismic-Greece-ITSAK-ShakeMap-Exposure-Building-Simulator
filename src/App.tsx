/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  AreaHistoryResponse,
  GeoJsonFeatureCollection,
  Locale,
  LocationPreset,
  MapMetric,
  SeismicEvent,
  SyncItsakResponse,
} from './types/seismic';
import {
  fetchAreaHistory,
  fetchEvents,
  fetchMapLayer,
  fetchPresets,
  fetchSeismicZones,
  postSyncItsak,
} from './lib/api';
import { getTranslations } from './messages/translations';
import SeismicMap from './components/SeismicMap';
import HistoryDrawer from './components/HistoryDrawer';
import BuildingSimulator from './components/BuildingSimulator';
import MethodologyModal from './components/MethodologyModal';

type InspectorTab = 'history' | 'simulator';

export default function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [activeTab, setActiveTab] = useState<InspectorTab>('history');
  const [methodologyOpen, setMethodologyOpen] = useState(false);

  // Map controls state
  const [metric, setMetric] = useState<MapMetric>('composite');
  const [showEakZones, setShowEakZones] = useState(true);
  const [showEpicenters, setShowEpicenters] = useState(true);
  const [yearStart, setYearStart] = useState(2012);
  const [yearEnd, setYearEnd] = useState(2026);

  // Geospatial data
  const [mapLayer, setMapLayer] = useState<GeoJsonFeatureCollection | null>(null);
  const [seismicZones, setSeismicZones] = useState<GeoJsonFeatureCollection | null>(null);
  const [events, setEvents] = useState<SeismicEvent[]>([]);
  const [presets, setPresets] = useState<LocationPreset[]>([]);

  // Selected location & Regional History
  const [selectedPoint, setSelectedPoint] = useState<{ lat: number; lon: number; h3Res7?: string } | null>({
    lat: 38.1794,
    lon: 20.4892,
  });
  const [history, setHistory] = useState<AreaHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Live ITSAK archive sync
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<SyncItsakResponse | null>(null);
  const [dataVersion, setDataVersion] = useState(0);

  const t = getTranslations(locale);

  // Load static EAK zones & presets once
  useEffect(() => {
    fetchSeismicZones().then(setSeismicZones).catch(() => {});
    fetchPresets().then(setPresets).catch(() => {});
  }, []);

  // Load H3 exposure layer + events whenever metric, year range, or live sync changes
  useEffect(() => {
    let active = true;
    Promise.all([fetchMapLayer(metric, yearStart, yearEnd), fetchEvents(yearStart, yearEnd)])
      .then(([layer, evs]) => {
        if (!active) return;
        setMapLayer(layer);
        setEvents(evs);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [metric, yearStart, yearEnd, dataVersion]);

  // Load Grid-Based Regional History whenever selected coordinate or year window changes
  useEffect(() => {
    if (!selectedPoint) return;
    let active = true;
    setHistoryLoading(true);
    setHistoryError(null);

    fetchAreaHistory(selectedPoint.lat, selectedPoint.lon, yearStart, yearEnd)
      .then((data) => {
        if (!active) return;
        setHistory(data);
        if (selectedPoint.h3Res7 !== data.h3_res7) {
          setSelectedPoint((prev) => (prev ? { ...prev, h3Res7: data.h3_res7 } : prev));
        }
      })
      .catch((err) => {
        if (active) setHistoryError(err instanceof Error ? err.message : 'Failed to load history');
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedPoint?.lat, selectedPoint?.lon, yearStart, yearEnd, dataVersion]);

  const handleSelectPoint = useCallback((lat: number, lon: number) => {
    setSelectedPoint({ lat, lon });
  }, []);

  const handleSyncItsak = async () => {
    setIsSyncing(true);
    setSyncResult(null);
    try {
      const report = await postSyncItsak(5);
      setSyncResult(report);
      setDataVersion((v) => v + 1);
    } catch {
      setSyncResult({
        attempted: 0,
        downloaded: 0,
        from_cache: 0,
        failed: 1,
        total_events_loaded: events.length,
        live_cached_events: 0,
        message: 'Could not reach live ITSAK host; using calibrated historical archive.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-50 text-slate-900 overflow-hidden">
      {/* Clean 3-Zone Top Bar */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-5 flex items-center justify-between gap-8 z-20">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('history');
          }}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          {t.brand}
        </a>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              activeTab === 'history' ? 'text-slate-900 border-b-2 border-blue-700' : ''
            }`}
          >
            {t.nav.map}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              activeTab === 'simulator' ? 'text-slate-900 border-b-2 border-blue-700' : ''
            }`}
          >
            {t.nav.simulator}
          </button>
          <button
            type="button"
            onClick={() => setMethodologyOpen(true)}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5"
          >
            {t.nav.methodology}
          </button>
        </nav>

        {/* Zone 3: Bilingual EN | ΕΛ Switcher */}
        <div className="flex items-center shrink-0">
          <div
            className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                locale === 'en'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale('el')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                locale === 'el'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              ΕΛ
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workstation: Interactive Map Stage + Inspector Drawer */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left/Primary Map Viewport */}
        <section className="relative flex-1 min-h-[42vh] lg:min-h-0 lg:h-full">
          <SeismicMap
            locale={locale}
            mapLayer={mapLayer}
            seismicZones={seismicZones}
            events={events}
            presets={presets}
            metric={metric}
            onMetricChange={setMetric}
            showEakZones={showEakZones}
            onToggleEakZones={() => setShowEakZones((v) => !v)}
            showEpicenters={showEpicenters}
            onToggleEpicenters={() => setShowEpicenters((v) => !v)}
            yearStart={yearStart}
            yearEnd={yearEnd}
            onYearStartChange={setYearStart}
            onYearEndChange={setYearEnd}
            selectedPoint={selectedPoint}
            onSelectPoint={handleSelectPoint}
            onSyncItsak={handleSyncItsak}
            isSyncing={isSyncing}
            syncResult={syncResult}
          />
        </section>

        {/* Right Side Inspector Drawer */}
        <aside className="w-full lg:w-[470px] xl:w-[500px] shrink-0 bg-slate-50 border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col min-h-0 h-[52vh] lg:h-full">
          {/* Segmented Drawer Tabs */}
          <div className="shrink-0 bg-white border-b border-slate-200 px-4 py-2.5">
            <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.tabs.history}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('simulator')}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'simulator'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.tabs.simulator}
              </button>
            </div>
          </div>

          {/* Scrollable Drawer Body */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'history' ? (
              <HistoryDrawer
                locale={locale}
                history={history}
                loading={historyLoading}
                error={historyError}
                presets={presets}
                onSelectPreset={handleSelectPoint}
                onLaunchSimulator={() => setActiveTab('simulator')}
              />
            ) : (
              <BuildingSimulator
                locale={locale}
                history={history}
                onSelectLocation={handleSelectPoint}
              />
            )}
          </div>
        </aside>
      </main>

      {/* Quiet Attribution & Licensing Footer */}
      <footer className="shrink-0 bg-white border-t border-slate-200 px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>{t.footer.attribution}</span>
        <button
          type="button"
          onClick={() => setMethodologyOpen(true)}
          className="text-blue-700 hover:text-blue-900 font-medium whitespace-nowrap cursor-pointer"
        >
          {t.footer.disclaimerLink}
        </button>
      </footer>

      <MethodologyModal
        open={methodologyOpen}
        locale={locale}
        onClose={() => setMethodologyOpen(false)}
      />
    </div>
  );
}
