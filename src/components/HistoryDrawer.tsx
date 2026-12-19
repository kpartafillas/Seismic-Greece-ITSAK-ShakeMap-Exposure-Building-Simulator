import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AreaHistoryResponse, Locale, LocationPreset } from '../types/seismic';
import { getTranslations } from '../messages/translations';
import { exposureScoreToHex, mmiToRoman } from '../lib/seismicColors';

interface HistoryDrawerProps {
  locale: Locale;
  history: AreaHistoryResponse | null;
  loading: boolean;
  error: string | null;
  presets: LocationPreset[];
  onSelectPreset: (lat: number, lon: number) => void;
  onLaunchSimulator: () => void;
}

type SortKey = 'local_pga' | 'date' | 'magnitude';

export default function HistoryDrawer({
  locale,
  history,
  loading,
  error,
  presets,
  onSelectPreset,
  onLaunchSimulator,
}: HistoryDrawerProps) {
  const t = getTranslations(locale);
  const [sortBy, setSortBy] = useState<SortKey>('local_pga');

  const sortedEvents = useMemo(() => {
    if (!history) return [];
    const copy = [...history.events];
    if (sortBy === 'date') {
      copy.sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime());
    } else if (sortBy === 'magnitude') {
      copy.sort((a, b) => b.magnitude - a.magnitude || b.surface_pga - a.surface_pga);
    } else {
      copy.sort((a, b) => b.surface_pga - a.surface_pga || b.mmi - a.mmi);
    }
    return copy;
  }, [history, sortBy]);

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-5 w-48 bg-slate-200 animate-pulse rounded" />
        <div className="h-3 w-72 bg-slate-100 animate-pulse rounded" />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="h-20 bg-slate-100 animate-pulse rounded-lg" />
          <div className="h-20 bg-slate-100 animate-pulse rounded-lg" />
        </div>
        <div className="h-40 bg-slate-100 animate-pulse rounded-lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="border border-red-200 bg-red-50 rounded-lg p-4 text-sm text-red-800">
          {error}
        </div>
      </div>
    );
  }

  if (!history) {
    return (
      <div className="p-6 space-y-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-base">
            <MapPin className="w-4 h-4 text-blue-700 shrink-0" />
            <h2>{t.history.promptTitle}</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">{t.history.promptBody}</p>
        </div>

        <div className="border-t border-slate-200 pt-4">
          <div className="text-xs font-medium text-slate-500 mb-3">
            {t.controls.quickJump}
          </div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white overflow-hidden">
            {presets.slice(0, 6).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPreset(p.lat, p.lon)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    {locale === 'el' ? p.name_el : p.name_en}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {locale === 'el' ? p.note_el : p.note_en}
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const { municipality, summary } = history;
  const munName = locale === 'el' ? municipality.name_el : municipality.name_en;
  const regName = locale === 'el' ? municipality.region_el : municipality.region_en;
  const scoreColor = exposureScoreToHex(summary.composite_score);

  return (
    <div className="p-5 space-y-5">
      {/* Location Title & Clean Unboxed Metadata */}
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold text-slate-900 leading-snug">{munName}</h2>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span>{regName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-700">
            {t.history.eakZone} {municipality.eak_zone} ({municipality.ag_g.toFixed(2)}g)
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {history.lat.toFixed(3)}°N, {history.lon.toFixed(3)}°E
          </span>
        </div>
        <div className="text-[11px] font-mono tabular-nums text-slate-400">
          {t.history.h3Cell}: {history.h3_res7}
        </div>
      </div>

      {/* Seismic Gap Warning Banner (Anti-Bias Safeguard) */}
      {summary.seismic_gap_warning && (
        <div className="border border-amber-300 bg-amber-50 rounded-lg p-3.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{t.history.seismicGapTitle}</span>
          </div>
          <p className="text-xs text-amber-800 leading-relaxed">
            {t.history.seismicGapBody
              .replace('{zone}', municipality.eak_zone)
              .replace('{ag}', municipality.ag_g.toFixed(2))}
          </p>
        </div>
      )}

      {/* Key Tabular Metrics Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="border border-slate-200 bg-white rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{t.history.maxLocalPga}</div>
          <div className="mt-1 flex items-baseline">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {summary.max_surface_pga.toFixed(3)}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1">g</span>
          </div>
          <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500">
            {t.history.rockPgaNote}:{' '}
            {summary.max_rock_pga !== null ? `${summary.max_rock_pga.toFixed(3)}g` : 'N/A'}
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-lg p-3">
          <div className="text-[11px] text-slate-500">{t.history.maxLocalMmi}</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {mmiToRoman(summary.max_mmi)}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              ({summary.max_mmi.toFixed(1)})
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {t.history.feltEvents}:{' '}
            <span className="font-mono font-medium text-slate-800">{summary.felt_count}</span>
          </div>
        </div>
      </div>

      {/* Composite Exposure Strip + Direct Simulator CTA */}
      <div className="border border-slate-200 bg-white rounded-lg p-3.5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[11px] text-slate-500">{t.history.exposureIndex}</div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span
              className="text-lg font-mono font-semibold tabular-nums"
              style={{ color: scoreColor }}
            >
              {summary.composite_score.toFixed(2)}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              S_peak {summary.peak_score.toFixed(2)} · S_freq {summary.freq_score.toFixed(2)}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onLaunchSimulator}
          className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
        >
          <span>{t.tabs.simulator}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Charts: Yearly Counts & Magnitude Distribution */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="border border-slate-200 bg-white rounded-lg p-3">
          <div className="text-xs font-medium text-slate-700 mb-2">{t.history.eventsPerYear}</div>
          <div className="h-32 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={history.yearly_counts} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 2" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#64748b' }} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: 11,
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                  }}
                />
                <Bar dataKey="count" fill="#1d4ed8" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-lg p-3">
          <div className="text-xs font-medium text-slate-700 mb-2">{t.history.magDistribution}</div>
          <div className="h-32 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={history.magnitude_distribution} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 2" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="bin" tick={{ fontSize: 9, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: 11,
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                  }}
                />
                <Bar dataKey="count" fill="#475569" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Sortable Grid-Based Historical Earthquakes List */}
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-900">
              {t.history.eventsTitle} ({sortedEvents.length})
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{t.history.eventsSubtitle}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <select
              aria-label={t.history.sortBy}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="text-[11px] bg-white border border-slate-200 rounded px-2 py-1 text-slate-700 focus:outline-none focus:border-blue-600"
            >
              <option value="local_pga">{t.history.sortLocalPga}</option>
              <option value="date">{t.history.sortDate}</option>
              <option value="magnitude">{t.history.sortMag}</option>
            </select>
          </div>
        </div>

        {sortedEvents.length === 0 ? (
          <div className="border border-slate-200 bg-white rounded-lg p-4 text-xs text-slate-500">
            {t.history.noEvents}
          </div>
        ) : (
          <div className="border border-slate-200 bg-white rounded-lg divide-y divide-slate-100 overflow-hidden">
            {sortedEvents.map((ev) => {
              const title = locale === 'el' ? ev.location_name_el : ev.location_name_en;
              const dateStr = ev.occurred_at.slice(0, 10);
              const basisLabel =
                ev.observation_basis === 'measured'
                  ? t.history.measured
                  : ev.observation_basis === 'hybrid'
                    ? t.history.hybrid
                    : t.history.modelEstimated;

              return (
                <div key={ev.event_id} className="p-3 hover:bg-slate-50/70 transition-colors space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 leading-snug">
                        <span className="font-mono tabular-nums text-blue-800 mr-1.5">
                          M{ev.magnitude.toFixed(1)}
                        </span>
                        {title}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 flex flex-wrap items-center gap-x-1.5">
                        <span>{dateStr}</span>
                        <span>·</span>
                        <span>{ev.distance_km.toFixed(0)} km</span>
                        <span>·</span>
                        <span>h={ev.depth_km.toFixed(0)} km</span>
                        <span>·</span>
                        <span className="font-sans">{basisLabel} ({ev.station_count} st.)</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-semibold tabular-nums text-slate-900">
                        {ev.surface_pga.toFixed(3)}g
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500">
                        MMI {mmiToRoman(ev.mmi)} ({ev.mmi.toFixed(1)})
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-mono tabular-nums">
                      {ev.has_rock_grid && ev.rock_pga !== null
                        ? `rock_grid: ${ev.rock_pga.toFixed(3)}g`
                        : 'rock_grid: N/A (legacy surface only)'}
                    </span>
                    <a
                      href={ev.itsak_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-700 hover:text-blue-900 font-medium inline-flex items-center gap-1"
                    >
                      <span>{t.history.openItsak}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Primary CTA */}
      <button
        type="button"
        onClick={onLaunchSimulator}
        className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
      >
        <span>{t.history.simulateCta}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
