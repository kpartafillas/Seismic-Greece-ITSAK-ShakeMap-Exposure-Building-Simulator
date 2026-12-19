import assert from 'node:assert/strict';
import {
  assessBuildingBehavior,
  computeEc8Type1Sa,
  estimateFundamentalPeriod,
} from '../server/seismicEngine.js';
import { queryAreaHistory } from '../server/h3Engine.js';

// Test 1: EC8 Type 1 Sa(T) Soil B vs. Soil C for mid-rise RC moment frame (7 stories -> T = 0.595s)
const T_midrise = estimateFundamentalPeriod('rc', 'moment_frame', 7);
assert.equal(T_midrise, 0.595, '7-story RC moment frame fundamental period must be 0.595s');

const saSoilB = computeEc8Type1Sa(0.24, T_midrise, 'B');
const saSoilC = computeEc8Type1Sa(0.24, T_midrise, 'C');
assert.ok(
  saSoilC > saSoilB,
  `Expected Soil C Sa(0.595s)=${saSoilC.toFixed(4)}g > Soil B Sa(0.595s)=${saSoilB.toFixed(4)}g due to Soil C wider plateau TC=0.60s`
);

// Test 2: No Soil Double-Counting when rock_grid is unavailable on a legacy historical event
const legacyAssess = assessBuildingBehavior({
  lat: 36.4341,
  lon: 28.2176,
  eak_zone: 'II',
  ag_g: 0.24,
  historical_rock_pga: null,
  historical_surface_pga: 0.14,
  historical_has_rock_grid: false,
  scenario: 'historical_max',
  material: 'rc',
  structural_system: 'moment_frame',
  code_era: '1985_1994',
  soil_class: 'D',
  floors: 5,
  modifiers: {
    pilotis_soft_story: false,
    short_columns: false,
    irregularity_pounding: false,
    unrepaired_damage: false,
    kanepe_retrofit: false,
  },
});
assert.equal(legacyAssess.soil_multiplier_disabled, true, 'Soil multiplier must be disabled without rock_grid');
assert.equal(legacyAssess.ec8_params.S, 1.0, 'Effective S must be forced to 1.0 when rock_grid is absent');
assert.equal(legacyAssess.warnings.rock_grid_unavailable, true, 'Must emit rock_grid_unavailable warning');

// Test 3: Resonance & Liquefaction warnings on Soil D under 0.24g EAK design
const resLiqAssess = assessBuildingBehavior({
  lat: 38.2466,
  lon: 21.7346,
  eak_zone: 'II',
  ag_g: 0.24,
  historical_rock_pga: 0.12,
  historical_surface_pga: 0.15,
  historical_has_rock_grid: true,
  scenario: 'eak_design',
  material: 'rc',
  structural_system: 'moment_frame',
  code_era: '1959_1984',
  soil_class: 'D',
  floors: 6, // T = 0.51s inside [0.20, 0.80]
  modifiers: {
    pilotis_soft_story: true,
    short_columns: false,
    irregularity_pounding: false,
    unrepaired_damage: false,
    kanepe_retrofit: false,
  },
});
assert.equal(resLiqAssess.warnings.resonance, true, 'Must flag Soil-Structure Resonance for T=0.51s on Soil D');
assert.equal(resLiqAssess.warnings.liquefaction, true, 'Must flag Liquefaction for Soil D with base PGA 0.24g > 0.15g');

// Test 4: Grid-Based Regional History ranks shallow damaging quake ahead of deep subduction quake
// Inspect Arkalochori, Crete (2021 shallow M6.0 vs 2021 deep Karpathos M6.0 @ 68km depth)
const creteHistory = queryAreaHistory(35.1476, 25.2647, 2012, 2026);
assert.ok(creteHistory.events.length >= 2, 'Arkalochori should record multiple impacting events');
assert.equal(
  creteHistory.events[0].event_id,
  'auth2021szyt',
  'Shallow damaging M6.0 Arkalochori event must rank #1 by local PGA'
);

// Test 5: Seismic Gap Warning triggers for quiet Zone II city (Corinth)
const corinthHistory = queryAreaHistory(37.9401, 22.9322, 2012, 2026);
assert.equal(corinthHistory.municipality.eak_zone, 'II', 'Corinth must map to EAK Zone II');
assert.equal(
  corinthHistory.summary.seismic_gap_warning,
  true,
  `Corinth (E=${corinthHistory.summary.composite_score}) in Zone II should trigger Seismic Gap Warning`
);

// Test 6: Realistic Risk Score calibration across scenarios (no compression <= 10/100)
const modernZoneIII = assessBuildingBehavior({
  lat: 38.1794, lon: 20.4892, eak_zone: 'III', ag_g: 0.36,
  historical_rock_pga: 0.31, historical_surface_pga: 0.42, historical_has_rock_grid: true,
  scenario: 'eak_design', material: 'rc', structural_system: 'moment_frame',
  code_era: '2003_present', soil_class: 'B', floors: 4,
  modifiers: { pilotis_soft_story: false, short_columns: false, irregularity_pounding: false, unrepaired_damage: false, kanepe_retrofit: false },
});
const oldPilotisZoneIII = assessBuildingBehavior({
  lat: 38.1794, lon: 20.4892, eak_zone: 'III', ag_g: 0.36,
  historical_rock_pga: 0.31, historical_surface_pga: 0.42, historical_has_rock_grid: true,
  scenario: 'eak_design', material: 'rc', structural_system: 'moment_frame',
  code_era: '1959_1984', soil_class: 'C', floors: 5,
  modifiers: { pilotis_soft_story: true, short_columns: false, irregularity_pounding: false, unrepaired_damage: false, kanepe_retrofit: false },
});
const oldUrmZoneII = assessBuildingBehavior({
  lat: 35.1476, lon: 25.2647, eak_zone: 'II', ag_g: 0.24,
  historical_rock_pga: 0.41, historical_surface_pga: 0.60, historical_has_rock_grid: true,
  scenario: 'eak_design', material: 'urm', structural_system: 'load_bearing_stone',
  code_era: 'pre_1959', soil_class: 'C', floors: 2,
  modifiers: { pilotis_soft_story: false, short_columns: false, irregularity_pounding: false, unrepaired_damage: false, kanepe_retrofit: false },
});
const midriseSoilB = assessBuildingBehavior({
  lat: 38.2466, lon: 21.7346, eak_zone: 'II', ag_g: 0.24,
  historical_rock_pga: 0.12, historical_surface_pga: 0.15, historical_has_rock_grid: true,
  scenario: 'eak_design', material: 'rc', structural_system: 'moment_frame',
  code_era: '1985_1994', soil_class: 'B', floors: 7,
  modifiers: { pilotis_soft_story: false, short_columns: false, irregularity_pounding: false, unrepaired_damage: false, kanepe_retrofit: false },
});
const midriseSoilC = assessBuildingBehavior({
  lat: 38.2466, lon: 21.7346, eak_zone: 'II', ag_g: 0.24,
  historical_rock_pga: 0.12, historical_surface_pga: 0.15, historical_has_rock_grid: true,
  scenario: 'eak_design', material: 'rc', structural_system: 'moment_frame',
  code_era: '1985_1994', soil_class: 'C', floors: 7,
  modifiers: { pilotis_soft_story: false, short_columns: false, irregularity_pounding: false, unrepaired_damage: false, kanepe_retrofit: false },
});

assert.ok(modernZoneIII.risk_score >= 16 && modernZoneIII.risk_score <= 36, `Modern Zone III score=${modernZoneIII.risk_score} should be Low-Moderate (~22)`);
assert.ok(oldPilotisZoneIII.risk_score >= 65, `1959-1984 Pilotis Zone III score=${oldPilotisZoneIII.risk_score} should be High-Critical (>=65)`);
assert.ok(oldUrmZoneII.risk_score >= 62, `Pre-1959 Stone URM Zone II score=${oldUrmZoneII.risk_score} should be High (>=62)`);
assert.ok(midriseSoilC.risk_score > midriseSoilB.risk_score, `Mid-rise Soil C (${midriseSoilC.risk_score}) must exceed Soil B (${midriseSoilB.risk_score})`);

// Test 7: 2014 Kefalonia Public Building Back-Analysis (Argostoli Museum, Mantzavinato Hospital, Lixouri Modern Control)
const lixouriHistory = queryAreaHistory(38.2017, 20.4369, 2012, 2026);
const chavriataHistory = queryAreaHistory(38.183, 20.386, 2012, 2026);
const argostoliHistory = queryAreaHistory(38.1774, 20.4892, 2012, 2026);

assert.ok(lixouriHistory.summary.max_surface_pga >= 0.60 && lixouriHistory.summary.max_surface_pga <= 0.74, `Lixouri LXR1 PGA=${lixouriHistory.summary.max_surface_pga}g should match real 0.68g`);
assert.ok(chavriataHistory.summary.max_surface_pga >= 0.62 && chavriataHistory.summary.max_surface_pga <= 0.80, `Chavriata CHV1 PGA=${chavriataHistory.summary.max_surface_pga}g should match real 0.77g`);
assert.ok(argostoliHistory.summary.max_surface_pga >= 0.36 && argostoliHistory.summary.max_surface_pga <= 0.48, `Argostoli ARG2 PGA=${argostoliHistory.summary.max_surface_pga}g should match real Jan 26 0.40g`);

const argMuseum1F = assessBuildingBehavior({
  lat: 38.1774, lon: 20.4892, eak_zone: 'III', ag_g: 0.36,
  historical_rock_pga: argostoliHistory.summary.max_rock_pga,
  historical_surface_pga: argostoliHistory.summary.max_surface_pga,
  historical_has_rock_grid: true, scenario: 'historical_max',
  material: 'rc', structural_system: 'moment_frame', code_era: '1959_1984',
  soil_class: 'C', floors: 1, importance_class: 'III',
  modifiers: { pilotis_soft_story: false, short_columns: true, irregularity_pounding: true, unrepaired_damage: true, kanepe_retrofit: false },
});
const argMuseum2F = assessBuildingBehavior({
  lat: 38.1774, lon: 20.4892, eak_zone: 'III', ag_g: 0.36,
  historical_rock_pga: argostoliHistory.summary.max_rock_pga,
  historical_surface_pga: argostoliHistory.summary.max_surface_pga,
  historical_has_rock_grid: true, scenario: 'historical_max',
  material: 'rc', structural_system: 'moment_frame', code_era: '1959_1984',
  soil_class: 'C', floors: 2, importance_class: 'III',
  modifiers: { pilotis_soft_story: false, short_columns: true, irregularity_pounding: true, unrepaired_damage: true, kanepe_retrofit: false },
});
const lixHospital = assessBuildingBehavior({
  lat: 38.2017, lon: 20.4369, eak_zone: 'III', ag_g: 0.36,
  historical_rock_pga: lixouriHistory.summary.max_rock_pga,
  historical_surface_pga: lixouriHistory.summary.max_surface_pga,
  historical_has_rock_grid: true, scenario: 'historical_max',
  material: 'rc', structural_system: 'moment_frame', code_era: '1959_1984',
  soil_class: 'C', floors: 3, importance_class: 'IV',
  modifiers: { pilotis_soft_story: false, short_columns: true, irregularity_pounding: false, unrepaired_damage: true, kanepe_retrofit: false },
});
const lixModern = assessBuildingBehavior({
  lat: 38.2017, lon: 20.4369, eak_zone: 'III', ag_g: 0.36,
  historical_rock_pga: lixouriHistory.summary.max_rock_pga,
  historical_surface_pga: lixouriHistory.summary.max_surface_pga,
  historical_has_rock_grid: true, scenario: 'historical_max',
  material: 'rc', structural_system: 'moment_frame', code_era: '2003_present',
  soil_class: 'C', floors: 2, importance_class: 'II',
  modifiers: { pilotis_soft_story: false, short_columns: false, irregularity_pounding: false, unrepaired_damage: false, kanepe_retrofit: false },
});

assert.ok(argMuseum2F.risk_score > argMuseum1F.risk_score, `2F (${argMuseum2F.risk_score}) must exceed 1F (${argMuseum1F.risk_score}) on rising EC8 branch`);
assert.equal(argMuseum2F.risk_tier, 'high', `Argostoli Museum (1960) expected High risk (heavy D2-D3 damage, no collapse), got ${argMuseum2F.risk_tier}`);
assert.equal(argMuseum2F.warnings.operational_disruption, true, 'Argostoli Museum (Class III) must flag operational disruption');
assert.ok(lixHospital.risk_score >= 70 && lixHospital.warnings.resonance && lixHospital.warnings.operational_disruption, 'Mantzavinato Hospital must flag high/critical risk, resonance, and evacuation/disruption');
assert.ok(lixModern.risk_tier === 'low' && lixModern.damage_probabilities.very_heavy < 2.0, `Modern 2003+ Lixouri RC must predict Low risk & <2% collapse (got tier=${lixModern.risk_tier}, D4-5=${lixModern.damage_probabilities.very_heavy}%)`);

console.log('ALL SCIENTIFIC & GEOSPATIAL VERIFICATION CHECKS PASSED:', {
  T_midrise,
  saSoilB: Number(saSoilB.toFixed(4)),
  saSoilC: Number(saSoilC.toFixed(4)),
  midriseSoilBScore: midriseSoilB.risk_score,
  midriseSoilCScore: midriseSoilC.risk_score,
  modernZoneIIIScore: modernZoneIII.risk_score,
  oldPilotisZoneIIIScore: oldPilotisZoneIII.risk_score,
  oldUrmZoneIIScore: oldUrmZoneII.risk_score,
  creteTopEvent: creteHistory.events[0].event_id,
  creteTopLocalPga: creteHistory.events[0].surface_pga,
  corinthScore: corinthHistory.summary.composite_score,
  corinthGapWarning: corinthHistory.summary.seismic_gap_warning,
  kefalonia2014: {
    lixouriSurfPga: lixouriHistory.summary.max_surface_pga,
    chavriataSurfPga: chavriataHistory.summary.max_surface_pga,
    argostoliSurfPga: argostoliHistory.summary.max_surface_pga,
    argMuseum1F: { score: argMuseum1F.risk_score, muD: argMuseum1F.mean_damage_grade, tier: argMuseum1F.risk_tier },
    argMuseum2F: { score: argMuseum2F.risk_score, muD: argMuseum2F.mean_damage_grade, tier: argMuseum2F.risk_tier, probs: argMuseum2F.damage_probabilities },
    lixHospital: { score: lixHospital.risk_score, muD: lixHospital.mean_damage_grade, tier: lixHospital.risk_tier, probs: lixHospital.damage_probabilities },
    lixModern: { score: lixModern.risk_score, muD: lixModern.mean_damage_grade, tier: lixModern.risk_tier, probs: lixModern.damage_probabilities },
  },
});
