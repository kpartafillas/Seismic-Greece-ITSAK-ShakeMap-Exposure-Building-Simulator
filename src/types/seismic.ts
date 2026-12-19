export type Locale = 'en' | 'el';

export type EakZone = 'I' | 'II' | 'III';

export type MapMetric = 'composite' | 'peak' | 'freq';

export type ConstructionMaterial = 'rc' | 'urm' | 'steel' | 'timber' | 'mixed';

export type StructuralSystem =
  | 'moment_frame'
  | 'dual_shear_wall'
  | 'load_bearing_stone'
  | 'load_bearing_brick'
  | 'braced_frame'
  | 'timber_frame'
  | 'confined_masonry';

export type CodeEra =
  | 'pre_1959'
  | '1959_1984'
  | '1985_1994'
  | '1995_2002'
  | '2003_present';

export type SoilClass = 'A' | 'B' | 'C' | 'D' | 'E';

export type ImportanceClass = 'II' | 'III' | 'IV';

export type ScenarioType = 'historical_max' | 'eak_design' | 'custom';

export type RiskTier = 'low' | 'moderate' | 'high' | 'critical';

export interface SeismicEvent {
  id: string;
  occurred_at: string;
  year: number;
  magnitude: number;
  depth_km: number;
  location_name_en: string;
  location_name_el: string;
  lat: number;
  lon: number;
  max_pga: number; // in g
  max_rock_pga: number; // in g
  max_mmi: number;
  has_rock_grid: boolean;
  station_count: number;
  source: 'itsak_live_cache' | 'itsak_catalog';
  itsak_url: string;
  fault_type?: 'normal' | 'strike_slip' | 'reverse' | 'subduction';
}

export interface LocalEventImpact {
  event_id: string;
  occurred_at: string;
  year: number;
  magnitude: number;
  depth_km: number;
  location_name_en: string;
  location_name_el: string;
  epicenter_lat: number;
  epicenter_lon: number;
  distance_km: number;
  surface_pga: number; // in g
  rock_pga: number | null; // in g, null if has_rock_grid is false
  mmi: number;
  uncertainty: number; // 0.0 (dense stations) to 1.0 (pure GMPE)
  observation_basis: 'measured' | 'hybrid' | 'model_estimated';
  station_count: number;
  has_rock_grid: boolean;
  source: 'itsak_live_cache' | 'itsak_catalog';
  itsak_url: string;
}

export interface MunicipalityInfo {
  name_en: string;
  name_el: string;
  region_en: string;
  region_el: string;
  eak_zone: EakZone;
  ag_g: number;
  distance_to_center_km: number;
}

export interface YearlyCount {
  year: number;
  count: number;
  max_pga: number;
}

export interface MagnitudeBin {
  bin: string;
  count: number;
}

export interface AreaHistoryResponse {
  lat: number;
  lon: number;
  h3_res7: string;
  municipality: MunicipalityInfo;
  summary: {
    max_surface_pga: number;
    max_rock_pga: number | null;
    governing_event_id: string | null;
    governing_has_rock_grid: boolean;
    max_mmi: number;
    felt_count: number;
    total_impact_count: number;
    composite_score: number;
    peak_score: number;
    freq_score: number;
    seismic_gap_warning: boolean;
  };
  events: LocalEventImpact[];
  yearly_counts: YearlyCount[];
  magnitude_distribution: MagnitudeBin[];
}

export interface BuildingModifiers {
  pilotis_soft_story: boolean;
  short_columns: boolean;
  irregularity_pounding: boolean;
  unrepaired_damage: boolean;
  kanepe_retrofit: boolean;
}

export interface BuildingAssessRequest {
  lat: number;
  lon: number;
  eak_zone: EakZone;
  ag_g: number;
  historical_rock_pga: number | null;
  historical_surface_pga: number;
  historical_has_rock_grid: boolean;
  scenario: ScenarioType;
  custom_magnitude?: number;
  custom_distance_km?: number;
  material: ConstructionMaterial;
  structural_system: StructuralSystem;
  code_era: CodeEra;
  soil_class: SoilClass;
  floors: number;
  importance_class?: ImportanceClass;
  modifiers: BuildingModifiers;
}

export interface DamageProbabilities {
  none: number;       // D0
  slight: number;     // D1
  moderate: number;   // D2
  heavy: number;      // D3
  very_heavy: number; // D4-D5
}

export interface SpectrumPoint {
  period_s: number;
  sa_selected_g: number;
  sa_soil_b_g: number;
  sa_rock_a_g: number;
}

export interface BuildingAssessResponse {
  scenario_used: ScenarioType;
  base_pga_g: number;
  base_pga_basis: 'rock_grid' | 'surface_no_soil_multiplier' | 'eak_design' | 'custom_gmpe';
  soil_multiplier_disabled: boolean;
  importance_class: ImportanceClass;
  importance_factor: number;
  nonlinear_soil_damping_applied: boolean;
  ec8_params: {
    soil_class: SoilClass;
    S: number;
    T_B: number;
    T_C: number;
    T_D: number;
  };
  fundamental_period_s: number;
  spectral_acceleration_g: number;
  effective_intensity_ems: number;
  vulnerability_index_v0: number;
  vulnerability_delta: number;
  vulnerability_index_v: number;
  mean_damage_grade: number;
  risk_score: number; // 0 - 100
  risk_tier: RiskTier;
  damage_probabilities: DamageProbabilities;
  warnings: {
    resonance: boolean;
    liquefaction: boolean;
    rock_grid_unavailable: boolean;
    operational_disruption: boolean;
  };
  spectrum_curve: SpectrumPoint[];
  explanation: {
    en: {
      headline: string;
      structural_behavior: string;
      soil_interaction: string;
      recommendations: string[];
    };
    el: {
      headline: string;
      structural_behavior: string;
      soil_interaction: string;
      recommendations: string[];
    };
  };
}

export interface LocationPreset {
  id: string;
  name_en: string;
  name_el: string;
  lat: number;
  lon: number;
  note_en: string;
  note_el: string;
}

export interface SyncItsakResponse {
  attempted: number;
  downloaded: number;
  from_cache: number;
  failed: number;
  total_events_loaded: number;
  live_cached_events: number;
  message: string;
}

export interface GeoJsonFeature {
  type: 'Feature';
  id?: string | number;
  properties: Record<string, unknown>;
  geometry: {
    type: 'Point' | 'Polygon' | 'MultiPolygon' | 'LineString';
    coordinates: unknown;
  };
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
  meta?: {
    n99th?: number;
    cell_count?: number;
    [key: string]: unknown;
  };
}

