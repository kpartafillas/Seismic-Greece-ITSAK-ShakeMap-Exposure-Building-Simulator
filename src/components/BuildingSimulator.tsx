import { useEffect, useState } from 'react';
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AreaHistoryResponse,
  BuildingAssessResponse,
  BuildingModifiers,
  CodeEra,
  ConstructionMaterial,
  ImportanceClass,
  Locale,
  ScenarioType,
  SoilClass,
  StructuralSystem,
} from '../types/seismic';
import { getTranslations } from '../messages/translations';
import { postBuildingAssessment } from '../lib/api';
import { EMS98_DAMAGE_COLORS, riskTierStyles } from '../lib/seismicColors';

interface BuildingSimulatorProps {
  locale: Locale;
  history: AreaHistoryResponse | null;
  onSelectLocation?: (lat: number, lon: number) => void;
}

const SYSTEMS_BY_MATERIAL: Record<ConstructionMaterial, StructuralSystem[]> = {
  rc: ['moment_frame', 'dual_shear_wall'],
  urm: ['load_bearing_stone', 'load_bearing_brick'],
  steel: ['moment_frame', 'braced_frame'],
  timber: ['timber_frame'],
  mixed: ['confined_masonry'],
};

export default function BuildingSimulator({
  locale,
  history,
  onSelectLocation,
}: BuildingSimulatorProps) {
  const t = getTranslations(locale);

  const [scenario, setScenario] = useState<ScenarioType>('eak_design');
  const [customMag, setCustomMag] = useState(6.3);
  const [customDist, setCustomDist] = useState(15);

  const [material, setMaterial] = useState<ConstructionMaterial>('rc');
  const [structuralSystem, setStructuralSystem] = useState<StructuralSystem>('moment_frame');
  const [codeEra, setCodeEra] = useState<CodeEra>('1959_1984');
  const [soilClass, setSoilClass] = useState<SoilClass>('C');
  const [floors, setFloors] = useState(5);
  const [importanceClass, setImportanceClass] = useState<ImportanceClass>('II');
  const [modifiers, setModifiers] = useState<BuildingModifiers>({
    pilotis_soft_story: true,
    short_columns: false,
    irregularity_pounding: false,
    unrepaired_damage: false,
    kanepe_retrofit: false,
  });

  const applyKefaloniaBenchmark = (
    preset: 'argostoli_museum' | 'lixouri_hospital' | 'lixouri_modern'
  ) => {
    setScenario('historical_max');
    setMaterial('rc');
    setStructuralSystem('moment_frame');
    setSoilClass('C');

    if (preset === 'argostoli_museum') {
      // Archaeological Museum of Argostoli (built 1960 by P. Karantinos, 2F RC + masonry, damaged & closed in 2014)
      onSelectLocation?.(38.1774, 20.4892);
      setCodeEra('1959_1984');
      setFloors(2);
      setImportanceClass('III');
      setModifiers({
        pilotis_soft_story: false,
        short_columns: true,
        irregularity_pounding: true,
        unrepaired_damage: true,
        kanepe_retrofit: false,
      });
    } else if (preset === 'lixouri_hospital') {
      // Mantzavinato General Hospital of Lixouri (1960s, 3F RC frame, short columns + Jan 26->Feb 3 shock, evacuated)
      onSelectLocation?.(38.2017, 20.4369);
      setCodeEra('1959_1984');
      setFloors(3);
      setImportanceClass('IV');
      setModifiers({
        pilotis_soft_story: false,
        short_columns: true,
        irregularity_pounding: false,
        unrepaired_damage: true,
        kanepe_retrofit: false,
      });
    } else {
      // Modern EAK 2000 low-rise RC control building in Lixouri (survived 0.68g with zero collapse, D0–D1)
      onSelectLocation?.(38.2017, 20.4369);
      setCodeEra('2003_present');
      setFloors(2);
      setImportanceClass('II');
      setModifiers({
        pilotis_soft_story: false,
        short_columns: false,
        irregularity_pounding: false,
        unrepaired_damage: false,
        kanepe_retrofit: false,
      });
    }
  };

  const [result, setResult] = useState<BuildingAssessResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Condition structural system automatically whenever construction material changes
  const handleMaterialChange = (nextMat: ConstructionMaterial) => {
    setMaterial(nextMat);
    const allowed = SYSTEMS_BY_MATERIAL[nextMat];
    if (!allowed.includes(structuralSystem)) {
      setStructuralSystem(allowed[0]);
    }
  };

  // Run Eurocode 8 + EMS-98 backend calculation whenever parameters or clicked location change
  useEffect(() => {
    let active = true;
    const lat = history?.lat ?? 37.9838;
    const lon = history?.lon ?? 23.7275;
    const eak_zone = history?.municipality.eak_zone ?? 'I';
    const ag_g = history?.municipality.ag_g ?? 0.16;
    const historical_rock_pga = history ? history.summary.max_rock_pga : 0.08;
    const historical_surface_pga = history ? history.summary.max_surface_pga : 0.10;
    const historical_has_rock_grid = history ? history.summary.governing_has_rock_grid : true;

    setLoading(true);
    setError(null);

    postBuildingAssessment({
      lat,
      lon,
      eak_zone,
      ag_g,
      historical_rock_pga,
      historical_surface_pga,
      historical_has_rock_grid,
      scenario,
      custom_magnitude: customMag,
      custom_distance_km: customDist,
      material,
      structural_system: structuralSystem,
      code_era: codeEra,
      soil_class: soilClass,
      floors,
      importance_class: importanceClass,
      modifiers,
    })
      .then((res) => {
        if (active) setResult(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Simulation failed');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    history,
    scenario,
    customMag,
    customDist,
    material,
    structuralSystem,
    codeEra,
    soilClass,
    floors,
    importanceClass,
    modifiers,
  ]);

  const toggleModifier = (key: keyof BuildingModifiers) => {
    setModifiers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allowedSystems = SYSTEMS_BY_MATERIAL[material];
  const siteLabel = history
    ? locale === 'el'
      ? history.municipality.name_el
      : history.municipality.name_en
    : locale === 'el'
      ? 'Δήμος Αθηναίων (Προεπιλογή — Κάντε κλικ στον χάρτη)'
      : 'Municipality of Athens (Default — Click map to change)';

  const eakZone = history?.municipality.eak_zone ?? 'I';
  const agG = history?.municipality.ag_g ?? 0.16;
  const histRock = history?.summary.max_rock_pga;

  const damageData = result
    ? [
        { key: 'none', label: t.simulator.damageStates.none, value: result.damage_probabilities.none, color: EMS98_DAMAGE_COLORS.none },
        { key: 'slight', label: t.simulator.damageStates.slight, value: result.damage_probabilities.slight, color: EMS98_DAMAGE_COLORS.slight },
        { key: 'moderate', label: t.simulator.damageStates.moderate, value: result.damage_probabilities.moderate, color: EMS98_DAMAGE_COLORS.moderate },
        { key: 'heavy', label: t.simulator.damageStates.heavy, value: result.damage_probabilities.heavy, color: EMS98_DAMAGE_COLORS.heavy },
        { key: 'very_heavy', label: t.simulator.damageStates.very_heavy, value: result.damage_probabilities.very_heavy, color: EMS98_DAMAGE_COLORS.very_heavy },
      ]
    : [];

  const tierStyle = result ? riskTierStyles(result.risk_tier) : null;
  const narrative = result ? result.explanation[locale] : null;

  return (
    <div className="p-5 space-y-5">
      {/* Preliminary Engineering Disclaimer */}
      <div className="border border-slate-200 bg-slate-100/80 rounded-lg p-3 space-y-1">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
          <Info className="w-3.5 h-3.5 text-blue-700 shrink-0" />
          <span>{t.simulator.disclaimerTitle}</span>
        </div>
        <p className="text-[11px] text-slate-600 leading-relaxed">{t.simulator.disclaimerBody}</p>
      </div>

      {/* Auto-filled Site Strip */}
      <div className="border border-slate-200 bg-white rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <span className="text-slate-400 mr-1.5">{t.simulator.locationBanner}:</span>
          <span className="font-semibold text-slate-900">{siteLabel}</span>
        </div>
        <div className="font-mono tabular-nums text-[11px] text-slate-600">
          EAK {eakZone} ({agG.toFixed(2)}g) · rock_grid{' '}
          {histRock !== null && histRock !== undefined ? `${histRock.toFixed(3)}g` : 'N/A'}
        </div>
      </div>

      {/* Documented 2014 Kefalonia Case Studies */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-slate-500">{t.simulator.benchmarkLabel}</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            ['argostoli_museum', 'lixouri_hospital', 'lixouri_modern'] as const
          ).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => applyKefaloniaBenchmark(key)}
              className="px-2 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-blue-400 hover:text-blue-800 hover:bg-blue-50/40 transition-colors truncate cursor-pointer text-left"
              title={t.simulator.benchmarks[key]}
            >
              {t.simulator.benchmarks[key]}
            </button>
          ))}
        </div>
      </div>

      {/* Building Parameters Form */}
      <div className="space-y-4">
        {/* Scenario Selector */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            {t.simulator.scenarioLabel}
          </label>
          <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 rounded-md">
            {(
              [
                ['historical_max', t.simulator.scenarioHistorical],
                ['eak_design', t.simulator.scenarioEak],
                ['custom', t.simulator.scenarioCustom],
              ] as [ScenarioType, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScenario(key)}
                className={`px-2 py-1.5 text-[11px] font-medium rounded transition-colors truncate cursor-pointer ${
                  scenario === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Scenario Sliders */}
        {scenario === 'custom' && (
          <div className="grid grid-cols-2 gap-3 p-3 bg-white border border-slate-200 rounded-lg">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-600">{t.simulator.customMag}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  M{customMag.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={4.5}
                max={7.5}
                step={0.1}
                value={customMag}
                onChange={(e) => setCustomMag(Number(e.target.value))}
                className="w-full h-1.5 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-600">{t.simulator.customDist}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {customDist} km
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={120}
                step={1}
                value={customDist}
                onChange={(e) => setCustomDist(Number(e.target.value))}
                className="w-full h-1.5 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Main Construction Material & Conditioned Structural System */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="sim-material" className="block text-xs font-medium text-slate-700 mb-1">
              {t.simulator.materialLabel}
            </label>
            <select
              id="sim-material"
              value={material}
              onChange={(e) => handleMaterialChange(e.target.value as ConstructionMaterial)}
              className="w-full text-xs bg-white border border-slate-200 rounded-md px-2.5 py-2 text-slate-900 focus:outline-none focus:border-blue-600"
            >
              {(['rc', 'urm', 'steel', 'timber', 'mixed'] as ConstructionMaterial[]).map((m) => (
                <option key={m} value={m}>
                  {t.simulator.materials[m]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sim-system" className="block text-xs font-medium text-slate-700 mb-1">
              {t.simulator.systemLabel}
            </label>
            <select
              id="sim-system"
              value={structuralSystem}
              onChange={(e) => setStructuralSystem(e.target.value as StructuralSystem)}
              className="w-full text-xs bg-white border border-slate-200 rounded-md px-2.5 py-2 text-slate-900 focus:outline-none focus:border-blue-600"
            >
              {allowedSystems.map((sys) => (
                <option key={sys} value={sys}>
                  {t.simulator.systems[sys]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Construction Era & EC8 Soil Class */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="sim-era" className="block text-xs font-medium text-slate-700 mb-1">
              {t.simulator.eraLabel}
            </label>
            <select
              id="sim-era"
              value={codeEra}
              onChange={(e) => setCodeEra(e.target.value as CodeEra)}
              className="w-full text-xs bg-white border border-slate-200 rounded-md px-2.5 py-2 text-slate-900 focus:outline-none focus:border-blue-600"
            >
              {(['pre_1959', '1959_1984', '1985_1994', '1995_2002', '2003_present'] as CodeEra[]).map(
                (era) => (
                  <option key={era} value={era}>
                    {t.simulator.eras[era]}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label htmlFor="sim-soil" className="block text-xs font-medium text-slate-700 mb-1">
              {t.simulator.soilLabel}
            </label>
            <select
              id="sim-soil"
              value={soilClass}
              onChange={(e) => setSoilClass(e.target.value as SoilClass)}
              className="w-full text-xs bg-white border border-slate-200 rounded-md px-2.5 py-2 text-slate-900 focus:outline-none focus:border-blue-600"
            >
              {(['A', 'B', 'C', 'D', 'E'] as SoilClass[]).map((sc) => (
                <option key={sc} value={sc}>
                  {t.simulator.soils[sc]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* EC8 Importance Class (Building Use) */}
        <div>
          <label htmlFor="sim-importance" className="block text-xs font-medium text-slate-700 mb-1">
            {t.simulator.importanceLabel}
          </label>
          <select
            id="sim-importance"
            value={importanceClass}
            onChange={(e) => setImportanceClass(e.target.value as ImportanceClass)}
            className="w-full text-xs bg-white border border-slate-200 rounded-md px-2.5 py-2 text-slate-900 focus:outline-none focus:border-blue-600"
          >
            {(['II', 'III', 'IV'] as ImportanceClass[]).map((cls) => (
              <option key={cls} value={cls}>
                {t.simulator.importanceClasses[cls]}
              </option>
            ))}
          </select>
        </div>

        {/* Floors Slider */}
        <div className="border border-slate-200 bg-white rounded-lg p-3">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-700">{t.simulator.floorsLabel}</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {floors} {locale === 'el' ? (floors === 1 ? 'όροφος' : 'όροφοι') : floors === 1 ? 'story' : 'stories'}
              {result && (
                <span className="text-slate-500 font-normal ml-2">
                  (T ≈ {result.fundamental_period_s.toFixed(2)}s)
                </span>
              )}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={14}
            step={1}
            value={floors}
            onChange={(e) => setFloors(Number(e.target.value))}
            aria-label={t.simulator.floorsLabel}
            className="w-full h-1.5 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-1">
            <span>1</span>
            <span>4</span>
            <span>7</span>
            <span>10</span>
            <span>14</span>
          </div>
        </div>

        {/* Vulnerability Modifiers */}
        <div>
          <div className="text-xs font-medium text-slate-700 mb-2">
            {t.simulator.modifiersLabel}
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {(
              [
                'pilotis_soft_story',
                'short_columns',
                'irregularity_pounding',
                'unrepaired_damage',
                'kanepe_retrofit',
              ] as (keyof BuildingModifiers)[]
            ).map((modKey) => {
              const checked = modifiers[modKey];
              const isRetrofit = modKey === 'kanepe_retrofit';
              return (
                <label
                  key={modKey}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-md border text-xs cursor-pointer transition-colors ${
                    checked
                      ? isRetrofit
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-amber-50/70 border-amber-300 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleModifier(modKey)}
                    className="rounded border-slate-300 accent-blue-700"
                  />
                  <span className="flex-1">{t.simulator.modifiers[modKey]}</span>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results Section */}
      {error && (
        <div className="border border-red-200 bg-red-50 rounded-lg p-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {result && tierStyle && narrative && (
        <div className={`space-y-4 pt-3 border-t border-slate-200 ${loading ? 'opacity-65' : ''}`}>
          {/* Top Risk Summary Strip */}
          <div className={`border rounded-lg p-4 ${tierStyle.bg} ${tierStyle.border}`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className={`text-xs font-semibold ${tierStyle.text}`}>
                  {t.simulator.riskTiers[result.risk_tier]}
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5 leading-snug">
                  {narrative.headline}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] text-slate-500">{t.simulator.riskScore}</div>
                <div className={`text-2xl font-mono font-bold tabular-nums ${tierStyle.text}`}>
                  {result.risk_score}
                  <span className="text-xs font-normal text-slate-500">/100</span>
                </div>
              </div>
            </div>

            {/* Key Engineering Readouts */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3 pt-3 border-t border-slate-200/70 text-xs">
              <div>
                <div className="text-[10px] text-slate-500">{t.simulator.basePga}</div>
                <div className="font-mono font-semibold tabular-nums text-slate-900">
                  {result.base_pga_g.toFixed(3)}g
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">{t.simulator.periodT}</div>
                <div className="font-mono font-semibold tabular-nums text-slate-900">
                  {result.fundamental_period_s.toFixed(2)}s
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">{t.simulator.spectralSa}</div>
                <div className="font-mono font-semibold tabular-nums text-blue-800">
                  {result.spectral_acceleration_g.toFixed(3)}g
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">{t.simulator.vulnIndex}</div>
                <div className="font-mono font-semibold tabular-nums text-slate-900">
                  {result.vulnerability_index_v.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* Engineering Warnings (Resonance / Liquefaction / No Rock Grid / Public Facility Disruption) */}
          {(result.warnings.resonance ||
            result.warnings.liquefaction ||
            result.warnings.rock_grid_unavailable ||
            result.warnings.operational_disruption) && (
            <div className="space-y-2">
              {result.warnings.rock_grid_unavailable && (
                <div className="border border-blue-200 bg-blue-50 rounded-lg p-3 flex items-start gap-2 text-xs text-blue-900">
                  <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <span>{t.simulator.warnNoRockGrid}</span>
                </div>
              )}
              {result.warnings.operational_disruption && (
                <div className="border border-orange-300 bg-orange-50 rounded-lg p-3 flex items-start gap-2 text-xs text-orange-950">
                  <AlertTriangle className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                  <span>
                    {t.simulator.warnOperationalDisruption.replace('{cls}', result.importance_class)}
                  </span>
                </div>
              )}
              {result.warnings.resonance && (
                <div className="border border-amber-300 bg-amber-50 rounded-lg p-3 flex items-start gap-2 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{t.simulator.warnResonance.replace('{soil}', result.ec8_params.soil_class)}</span>
                </div>
              )}
              {result.warnings.liquefaction && (
                <div className="border border-red-300 bg-red-50 rounded-lg p-3 flex items-start gap-2 text-xs text-red-900">
                  <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <span>{t.simulator.warnLiquefaction.replace('{soil}', result.ec8_params.soil_class)}</span>
                </div>
              )}
            </div>
          )}

          {/* Chart 1: Eurocode 8 Type 1 Elastic Response Spectrum Sa(T) */}
          <div className="border border-slate-200 bg-white rounded-lg p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h4 className="text-xs font-semibold text-slate-900">
                {t.simulator.spectrumChartTitle}
              </h4>
              <span className="text-[10px] font-mono tabular-nums text-slate-500">
                S={result.ec8_params.S.toFixed(2)} · TB={result.ec8_params.T_B}s · TC={result.ec8_params.T_C}s
              </span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={result.spectrum_curve} margin={{ top: 8, right: 12, left: -18, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="2 2" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="period_s"
                    type="number"
                    domain={[0, 2.5]}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    tickFormatter={(v) => `${v}s`}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    tickFormatter={(v) => `${Number(v).toFixed(2)}g`}
                  />
                  <Tooltip
                    formatter={(val, name) => [`${Number(val).toFixed(3)}g`, String(name)]}
                    labelFormatter={(l) => `T = ${Number(l).toFixed(2)}s`}
                    contentStyle={{
                      fontSize: 11,
                      borderRadius: 6,
                      border: '1px solid #cbd5e1',
                    }}
                  />
                  <ReferenceLine
                    x={result.fundamental_period_s}
                    stroke="#d73027"
                    strokeDasharray="3 3"
                    strokeWidth={1.5}
                    label={{
                      value: `T=${result.fundamental_period_s.toFixed(2)}s`,
                      position: 'top',
                      fill: '#b91c1c',
                      fontSize: 10,
                    }}
                  />
                  <Line
                    type="linear"
                    dataKey="sa_selected_g"
                    name={`${t.simulator.spectrumSelected} (${result.ec8_params.soil_class})`}
                    stroke="#1d4ed8"
                    strokeWidth={2.2}
                    dot={false}
                  />
                  <Line
                    type="linear"
                    dataKey="sa_soil_b_g"
                    name={t.simulator.spectrumSoilB}
                    stroke="#64748b"
                    strokeWidth={1.3}
                    strokeDasharray="4 3"
                    dot={false}
                  />
                  <Line
                    type="linear"
                    dataKey="sa_rock_a_g"
                    name={t.simulator.spectrumRockA}
                    stroke="#94a3b8"
                    strokeWidth={1}
                    strokeDasharray="2 2"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: EMS-98 5-State Damage Probability Distribution */}
          <div className="border border-slate-200 bg-white rounded-lg p-3.5">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold text-slate-900">
                {t.simulator.damageChartTitle}
              </h4>
              <span className="text-[10px] font-mono tabular-nums text-slate-500">
                μD = {result.mean_damage_grade.toFixed(2)} / 5.0
              </span>
            </div>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={damageData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 2" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 9.5, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip
                    formatter={(v) => [`${Number(v).toFixed(1)}%`, 'Probability']}
                    contentStyle={{ fontSize: 11, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                  <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                    {damageData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} stroke="#0f172a20" />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-5 gap-1 mt-2 pt-2 border-t border-slate-100 text-center">
              {damageData.map((d) => (
                <div key={d.key}>
                  <div className="text-[11px] font-mono font-semibold tabular-nums text-slate-900">
                    {d.value.toFixed(1)}%
                  </div>
                  <div className="text-[9.5px] text-slate-500 truncate">{d.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Bilingual Engineering Behavior Explanation */}
          <div className="border border-slate-200 bg-white rounded-lg p-4 space-y-3">
            <div>
              <h4 className="text-xs font-semibold text-slate-900 mb-1">
                {t.simulator.behaviorHeading}
              </h4>
              <p className="text-xs text-slate-700 leading-relaxed">{narrative.structural_behavior}</p>
              <p className="text-xs text-slate-600 leading-relaxed mt-2">{narrative.soil_interaction}</p>
            </div>
            <div className="pt-2.5 border-t border-slate-100">
              <h5 className="text-xs font-semibold text-slate-900 mb-1.5">
                {t.simulator.recommendationsHeading}
              </h5>
              <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                {narrative.recommendations.map((rec, i) => (
                  <li key={i} className="leading-relaxed">
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
