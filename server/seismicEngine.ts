import type {
  BuildingAssessRequest,
  BuildingAssessResponse,
  CodeEra,
  ConstructionMaterial,
  DamageProbabilities,
  ImportanceClass,
  RiskTier,
  SoilClass,
  SpectrumPoint,
  StructuralSystem,
} from '../src/types/seismic.js';
import { estimateGmpeShaking } from './h3Engine.js';

// Eurocode 8 (EN 1998-1 §4.2.5) / Greek EAK 2000 Importance Factors gamma_I
export const EC8_IMPORTANCE_FACTORS: Record<ImportanceClass, number> = {
  II: 1.0,  // Standard residential / commercial buildings (Σ2)
  III: 1.2, // Public assembly, schools, museums, cultural facilities (Σ3)
  IV: 1.4,  // Critical infrastructure: hospitals, emergency centers, civil protection (Σ4)
};

export interface Ec8SoilParams {
  S: number;
  T_B: number;
  T_C: number;
  T_D: number;
}

// Eurocode 8 (EN 1998-1:2004, Table 3.2) Type 1 Elastic Response Spectrum Parameters
export const EC8_TYPE1_SOIL_PARAMS: Record<SoilClass, Ec8SoilParams> = {
  A: { S: 1.00, T_B: 0.15, T_C: 0.40, T_D: 2.00 },
  B: { S: 1.20, T_B: 0.15, T_C: 0.50, T_D: 2.00 },
  C: { S: 1.15, T_B: 0.20, T_C: 0.60, T_D: 2.00 },
  D: { S: 1.35, T_B: 0.20, T_C: 0.80, T_D: 2.00 },
  E: { S: 1.40, T_B: 0.15, T_C: 0.50, T_D: 2.00 },
};

/**
 * Full 4-branch Eurocode 8 Type 1 Elastic Horizontal Response Spectrum Sa(T) in g.
 * eta = 1.0 (5% viscous damping).
 */
export function computeEc8Type1Sa(
  ag_g: number,
  period_s: number,
  soilClass: SoilClass,
  disableSoilFactor = false
): number {
  const rawParams = EC8_TYPE1_SOIL_PARAMS[soilClass];
  // When rock_grid is unavailable for a legacy historical ShakeMap, disable soil amplification S to prevent double-counting
  const S = disableSoilFactor ? 1.0 : rawParams.S;
  const { T_B, T_C, T_D } = rawParams;
  const eta = 1.0;
  const T = Math.max(0, period_s);

  if (T < T_B) {
    return ag_g * S * (1 + (T / T_B) * (2.5 * eta - 1));
  }
  if (T <= T_C) {
    return ag_g * S * 2.5 * eta;
  }
  if (T <= T_D) {
    return ag_g * S * 2.5 * eta * (T_C / T);
  }
  return ag_g * S * 2.5 * eta * ((T_C * T_D) / (T * T));
}

/**
 * Estimate fundamental building vibration period T (seconds) from material, structural system, and floors N.
 * Matches specification:
 * - RC Moment Frame: 0.085 * N
 * - RC Shear Wall / Masonry: 0.05 * N
 * - Structural Steel: 0.10 * N (Moment Frame) / 0.075 * N (Braced/Dual)
 * - Timber: 0.06 * N
 */
export function estimateFundamentalPeriod(
  material: ConstructionMaterial,
  structuralSystem: StructuralSystem,
  floors: number
): number {
  const N = Math.max(1, Math.min(25, floors));
  let coeff = 0.085;

  if (material === 'rc') {
    coeff = structuralSystem === 'dual_shear_wall' ? 0.05 : 0.085;
  } else if (material === 'urm') {
    coeff = 0.05;
  } else if (material === 'steel') {
    coeff = structuralSystem === 'braced_frame' ? 0.075 : 0.10;
  } else if (material === 'timber') {
    coeff = 0.06;
  } else if (material === 'mixed') {
    coeff = 0.055;
  }

  return Math.round(coeff * N * 1000) / 1000;
}

/**
 * Baseline EMS-98 / RISK-UE WP4 Vulnerability Index V0 (Milutinovic & Trendafiloski 2003; Lagomarsino & Giovinazzi 2006)
 * calibrated to Greek seismic code eras (Pre-1959, 1959 RD, 1984/85, NEAK 1995, EAK 2000 / EC8).
 */
function computeBaselineVulnerability(
  material: ConstructionMaterial,
  structuralSystem: StructuralSystem,
  codeEra: CodeEra
): number {
  const eraDelta: Record<CodeEra, number> = {
    pre_1959: 0.12,
    '1959_1984': 0.07,
    '1985_1994': 0.0,
    '1995_2002': -0.07,
    '2003_present': -0.13,
  };

  let base = 0.52;
  if (material === 'rc') {
    base = structuralSystem === 'dual_shear_wall' ? 0.47 : 0.52;
  } else if (material === 'urm') {
    base = structuralSystem === 'load_bearing_stone' ? 0.80 : 0.72;
  } else if (material === 'steel') {
    base = structuralSystem === 'braced_frame' ? 0.42 : 0.46;
  } else if (material === 'timber') {
    base = 0.50;
  } else if (material === 'mixed') {
    base = 0.62;
  }

  // URM gains less from modern RC ductility codes, though modern mortar/lintels help modestly
  const eraScale = material === 'urm' ? 0.45 : material === 'mixed' ? 0.75 : 1.0;
  const v0 = base + eraDelta[codeEra] * eraScale;
  return Math.round(Math.max(0.22, Math.min(0.95, v0)) * 1000) / 1000;
}

/**
 * Beta/Binomial probability distribution across the 5 EMS-98 Damage States from Mean Damage Grade mu_D in [0, 5].
 * States: D0 (None), D1 (Slight), D2 (Moderate), D3 (Heavy), D4-5 (Very Heavy / Collapse).
 */
function computeEms98DamageProbabilities(muD: number): DamageProbabilities {
  const p = Math.max(0.005, Math.min(0.995, muD / 5.0));
  const n = 5;
  // Binomial(5, p) probabilities for k = 0..5, combining D4 + D5 into "very_heavy"
  const comb = [1, 5, 10, 10, 5, 1];
  const raw = comb.map((c, k) => c * Math.pow(p, k) * Math.pow(1 - p, n - k));

  const none = raw[0] * 100;
  const slight = raw[1] * 100;
  const moderate = raw[2] * 100;
  const heavy = raw[3] * 100;
  const very_heavy = (raw[4] + raw[5]) * 100;

  // Round cleanly to 1 decimal while ensuring exact sum to 100.0
  const rNone = Math.round(none * 10) / 10;
  const rSlight = Math.round(slight * 10) / 10;
  const rMod = Math.round(moderate * 10) / 10;
  const rHeavy = Math.round(heavy * 10) / 10;
  const rVeryHeavy = Math.max(0, Math.round((100 - rNone - rSlight - rMod - rHeavy) * 10) / 10);

  return {
    none: rNone,
    slight: rSlight,
    moderate: rMod,
    heavy: rHeavy,
    very_heavy: rVeryHeavy,
  };
}

function buildBilingualExplanation(
  req: BuildingAssessRequest,
  res: {
    fundamental_period_s: number;
    spectral_acceleration_g: number;
    risk_tier: RiskTier;
    resonance: boolean;
    liquefaction: boolean;
    rock_grid_unavailable: boolean;
    operational_disruption: boolean;
    nonlinear_soil_damping_applied: boolean;
    importance_class: ImportanceClass;
    importance_factor: number;
    base_pga_g: number;
  }
): BuildingAssessResponse['explanation'] {
  const { material, structural_system, code_era, soil_class, floors, modifiers } = req;

  // Material-specific structural behavior narratives
  let behavEn = '';
  let behavEl = '';

  if (material === 'rc') {
    const isDual = structural_system === 'dual_shear_wall';
    behavEn = isDual
      ? `For this ${floors}-story Reinforced Concrete dual/shear-wall building (T ≈ ${res.fundamental_period_s.toFixed(2)}s), shear walls significantly limit inter-story drift and protect non-structural brick infill partitions under lateral spectral demand of ${res.spectral_acceleration_g.toFixed(2)}g.`
      : `For this ${floors}-story Reinforced Concrete moment frame (T ≈ ${res.fundamental_period_s.toFixed(2)}s), lateral seismic inertia is resisted primarily by beam-column flexural bending. At Sa(T) = ${res.spectral_acceleration_g.toFixed(2)}g, brick infill walls typically crack first (diagonal X-cracking) before plastic hinging initiates at column/beam ends.`;
    behavEl = isDual
      ? `Για αυτό το ${floors}-όροφο κτίριο από Ωπλισμένο Σκυρόδεμα με τοιχώματα/μεικτό σύστημα (T ≈ ${res.fundamental_period_s.toFixed(2)}s), τα τοιχώματα περιορίζουν σημαντικά τις σχετικές μετακινήσεις ορόφων και προστατεύουν τις τοιχοπληρώσεις υπό φασματική επιτάχυνση Sa(T) = ${res.spectral_acceleration_g.toFixed(2)}g.`
      : `Για αυτό το ${floors}-όροφο πλαίσιο Ωπλισμένου Σκυροδέματος (T ≈ ${res.fundamental_period_s.toFixed(2)}s), οι σεισμικές δυνάμεις παραλαμβάνονται κυρίως μέσω κάμψης δοκών-υποστυλωμάτων. Υπό Sa(T) = ${res.spectral_acceleration_g.toFixed(2)}g, οι μη φέρουσες τοιχοπληρώσεις ρηγματώνονται πρώτες (διαγώνιες ρωγμές) πριν αναπτυχθούν πλαστικές αρθρώσεις στους κόμβους.`;

    if (modifiers.pilotis_soft_story) {
      behavEn += ' The open Pilotis / Soft Story concentrates inelastic drift demand into the ground-floor columns, elevating the risk of soft-story shear/flexural failure.';
      behavEl += ' Η ύπαρξη Πιλοτής / Μαλακού Ορόφου συγκεντρώνει τις ανελαστικές παραμορφώσεις στα υποστυλώματα του ισογείου, αυξάνοντας αισθητά τον κίνδυνο αστοχίας ορόφου.';
    }
    if (modifiers.short_columns) {
      behavEn += ' Captive Short Columns attract disproportionately high shear forces and are prone to brittle diagonal shear cracking.';
      behavEl += ' Τα Βραχέα Υποστυλώματα προσελκύουν δυσανάλογα μεγάλες τέμνουσες δυνάμεις και είναι επιρρεπή σε ψαθυρή διαγώνια διατμητική αστοχία.';
    }
  } else if (material === 'urm') {
    behavEn = `For this ${floors}-story Unreinforced Masonry (${structural_system === 'load_bearing_stone' ? 'stone' : 'brick'}) structure (T ≈ ${res.fundamental_period_s.toFixed(2)}s), stiff load-bearing walls carry both gravity and seismic shear. Because unreinforced masonry lacks tensile ductility, strong shaking (Sa = ${res.spectral_acceleration_g.toFixed(2)}g) can trigger in-plane diagonal shear cracking around window piers and out-of-plane wall overturning if floor-to-wall ties are weak.`;
    behavEl = `Για αυτή τη ${floors}-όροφη κατασκευή από Φέρουσα Τοιχοποιία (${structural_system === 'load_bearing_stone' ? 'λιθοδομή' : 'πλινθοδομή'}, T ≈ ${res.fundamental_period_s.toFixed(2)}s), οι δύσκαμπτοι τοίχοι παραλαμβάνουν ταυτόχρονα κατακόρυφα και σεισμικά φορτία. Λόγω χαμηλής εφελκυστικής πλαστιμότητας, υπό Sa(T) = ${res.spectral_acceleration_g.toFixed(2)}g ενδέχεται να εμφανιστούν διαγώνιες διατμητικές ρωγμές στα υποστυλώματα τοιχοποιίας και εκτός επιπέδου ανατροπή σε ασύνδετους τοίχους.`;
  } else if (material === 'steel') {
    behavEn = `For this ${floors}-story Structural Steel building (T ≈ ${res.fundamental_period_s.toFixed(2)}s), lower structural mass and high material ductility generally provide resilient energy dissipation under Sa(T) = ${res.spectral_acceleration_g.toFixed(2)}g. Performance hinges on welded/bolted beam-column connection detailing, brace buckling resistance, and drift control of facade claddings.`;
    behavEl = `Για αυτή τη ${floors}-όροφη Μεταλλική Κατασκευή (T ≈ ${res.fundamental_period_s.toFixed(2)}s), η μικρότερη μάζα και η υψηλή πλαστιμότητα του χάλυβα προσφέρουν ευνοϊκή απορρόφηση σεισμικής ενέργειας υπό Sa(T) = ${res.spectral_acceleration_g.toFixed(2)}g. Η απόκριση εξαρτάται από τη διαμόρφωση των κόμβων σύνδεσης, την αποφυγή λυγισμού συνδέσμων δυσκαμψίας και τον έλεγχο μετακινήσεων των επενδύσεων.`;
  } else if (material === 'timber') {
    behavEn = `For this ${floors}-story Timber structure (T ≈ ${res.fundamental_period_s.toFixed(2)}s), the favorable strength-to-weight ratio keeps inertial forces low at Sa(T) = ${res.spectral_acceleration_g.toFixed(2)}g. Seismic safety depends critically on anchorage to the foundation, metal connectors, and moisture/decay condition of load-bearing members.`;
    behavEl = `Για αυτή τη ${floors}-όροφη Ξύλινη Κατασκευή (T ≈ ${res.fundamental_period_s.toFixed(2)}s), η ευνοϊκή αναλογία αντοχής-βάρους διατηρεί χαμηλές τις αδρανειακές δυνάμεις υπό Sa(T) = ${res.spectral_acceleration_g.toFixed(2)}g. Η σεισμική ασφάλεια εξαρτάται κρίσιμα από την αγκύρωση στη θεμελίωση, τους μεταλλικούς συνδέσμους και τη διατήρηση του ξύλου χωρίς φθορές υγρασίας.`;
  } else {
    behavEn = `For this ${floors}-story Mixed / Confined Masonry building (T ≈ ${res.fundamental_period_s.toFixed(2)}s), concrete tie-columns and ring beams improve box action compared to unreinforced masonry, yet stiffness contrasts between RC and masonry zones can concentrate shear cracks under Sa(T) = ${res.spectral_acceleration_g.toFixed(2)}g.`;
    behavEl = `Για αυτή τη ${floors}-όροφη Μεικτή / Περιζωσμένη Τοιχοποιία (T ≈ ${res.fundamental_period_s.toFixed(2)}s), τα διαζώματα και τα περιμετρικά στοιχεία Ω/Σ βελτιώνουν τη χωρική συνεργασία σε σχέση με την απλή φέρουσα τοιχοποιία, ωστόσο οι ασυνέχειες δυσκαμψίας ενδέχεται να συγκεντρώσουν διατμητικές ρωγμές υπό Sa(T) = ${res.spectral_acceleration_g.toFixed(2)}g.`;
  }

  if (code_era === 'pre_1959' || code_era === '1959_1984') {
    behavEn += ' Buildings predating the 1984/85 Greek seismic code revision typically lack modern stirrup confinement and capacity-design detailing.';
    behavEl += ' Κτίρια προ του αναθεωρημένου κανονισμού 1984/85 συνήθως στερούνται πυκνών συνδετήρων περίσφιγξης και ικανοτικού σχεδιασμού κόμβων.';
  }
  if (modifiers.kanepe_retrofit) {
    behavEn += ' Engineered retrofitting per KANEPE substantially increases deformation capacity and reduces heavy-damage probability.';
    behavEl += ' Η μελετημένη ενίσχυση κατά ΚΑΝ.ΕΠΕ. αυξάνει ουσιαστικά την ικανότητα παραμόρφωσης και μειώνει την πιθανότητα βαριών βλαβών.';
  }

  // Soil interaction explanation
  let soilEn = `On EC8 Soil Class ${soil_class}, the Type 1 elastic spectrum amplifies base shaking (${res.base_pga_g.toFixed(3)}g) to Sa(T) = ${res.spectral_acceleration_g.toFixed(3)}g at T = ${res.fundamental_period_s.toFixed(2)}s.`;
  let soilEl = `Σε Κατηγορία Εδάφους ΕΚ8 ${soil_class}, το ελαστικό φάσμα Τύπου 1 ενισχύει τη βασική επιτάχυνση (${res.base_pga_g.toFixed(3)}g) σε Sa(T) = ${res.spectral_acceleration_g.toFixed(3)}g για T = ${res.fundamental_period_s.toFixed(2)}s.`;

  if (res.rock_grid_unavailable) {
    soilEn = `Rock-normalized grid data (rock_grid.xml) is unavailable for the governing legacy event; to strictly avoid soil double-counting, the custom EC8 soil factor S was disabled and the surface PGA (${res.base_pga_g.toFixed(3)}g) was used directly.`;
    soilEl = `Δεν διατίθεται αρχείο βραχώδους υποβάθρου (rock_grid.xml) για το κυρίαρχο παλαιό συμβάν· προς αποφυγή διπλής μέτρησης εδαφικής ενίσχυσης, ο συντελεστής εδάφους S απενεργοποιήθηκε και χρησιμοποιήθηκε απευθείας η επιφανειακή PGA (${res.base_pga_g.toFixed(3)}g).`;
  }
  if (res.resonance) {
    soilEn += ` WARNING: The building's fundamental period (${res.fundamental_period_s.toFixed(2)}s) sits directly on the peak spectral plateau [TB, TC] of Soil ${soil_class}, creating soil-structure resonance.`;
    soilEl += ` ΠΡΟΕΙΔΟΠΟΙΗΣΗ: Η ιδιοπερίοδος του κτιρίου (${res.fundamental_period_s.toFixed(2)}s) εμπίπτει στην κορυφαία φασματική πλατφόρμα [TB, TC] του Εδάφους ${soil_class}, προκαλώντας συντονισμό εδάφους-κατασκευής.`;
  }
  if (res.liquefaction) {
    soilEn += ` WARNING: Soft/loose Soil ${soil_class} under >0.15g base bedrock acceleration carries elevated risk of liquefaction, differential settlement, or nonlinear ground failure.`;
    soilEl += ` ΠΡΟΕΙΔΟΠΟΙΗΣΗ: Χαλαρό/μαλακό Έδαφος ${soil_class} υπό βασική επιτάχυνση >0.15g παρουσιάζει αυξημένο κίνδυνο ρευστοποίησης, διαφορικών καθιζήσεων ή μη γραμμικής εδαφικής αστοχίας.`;
  }
  if (res.nonlinear_soil_damping_applied) {
    soilEn += ' Under extreme near-fault bedrock shaking (>0.30g), high-strain nonlinear soil damping slightly limits short-period amplification while increasing ground deformation.';
    soilEl += ' Υπό ακραία επιτάχυνση βραχώδους υποβάθρου (>0.30g), η μη γραμμική απόσβεση μαλακών εδαφών περιορίζει ελαφρώς τη βραχυπερίοδη ενίσχυση αλλά αυξάνει τις εδαφικές παραμορφώσεις.';
  }
  if (res.operational_disruption) {
    const classLabelEn = res.importance_class === 'IV' ? 'Class IV critical facility (Hospital / Civil Protection, γI = 1.4)' : 'Class III public facility (School / Museum / Assembly, γI = 1.2)';
    const classLabelEl = res.importance_class === 'IV' ? 'κρίσιμη υποδομή Κατηγορίας Σ4 (Νοσοκομείο / Πολιτική Προστασία, γI = 1.4)' : 'δημόσιο κτίριο Κατηγορίας Σ3 (Σχολείο / Μουσείο / Συνάθροιση, γI = 1.2)';
    soilEn += ` PUBLIC FACILITY IMPACT: As an EC8 ${classLabelEn}, expected Moderate-to-Heavy damage (D2–D3+) would likely require immediate safety evacuation and suspension of public operations even without structural collapse.`;
    soilEl += ` ΕΠΙΠΤΩΣΗ ΣΕ ΔΗΜΟΣΙΟ ΚΤΙΡΙΟ: Ως ${classLabelEl}, οι αναμενόμενες μέτριες έως σοβαρές βλάβες (D2–D3+) πιθανότατα θα επέβαλαν άμεση εκκένωση και αναστολή λειτουργίας ακόμα και χωρίς κατάρρευση.`;
  }

  const headlineMap: Record<RiskTier, { en: string; el: string }> = {
    low: {
      en: 'Low Expected Structural Damage — Mostly Operational / Cosmetic Cracking',
      el: 'Χαμηλή Αναμενόμενη Βλάβη — Κυρίως Λειτουργικό / Τριχοειδείς Ρωγμές',
    },
    moderate: {
      en: 'Moderate Seismic Risk — Non-Structural Cracking & Localized Structural Repair',
      el: 'Μέτριος Σεισμικός Κίνδυνος — Βλάβες Τοιχοπληρώσεων & Τοπικές Επισκευές',
    },
    high: {
      en: 'High Seismic Vulnerability — Potential Heavy Structural Damage',
      el: 'Υψηλή Σεισμική Τρωτότητα — Πιθανότητα Σοβαρών Φερουσών Βλαβών',
    },
    critical: {
      en: 'Critical Vulnerability — Priority Structural Evaluation Recommended',
      el: 'Κρίσιμη Τρωτότητα — Συνιστάται Κατά Προτεραιότητα Στατικός Έλεγχος',
    },
  };

  const recsEn: string[] = [];
  const recsEl: string[] = [];

  if (res.risk_tier === 'high' || res.risk_tier === 'critical') {
    recsEn.push('Commission a licensed Greek Civil Engineer for an OASP Secondary Assessment and KANEPE structural evaluation.');
    recsEl.push('Αναθέστε σε διπλωματούχο Πολιτικό Μηχανικό δευτεροβάθμιο έλεγχο ΟΑΣΠ και αποτίμηση κατά ΚΑΝ.ΕΠΕ.');
  }
  if (modifiers.pilotis_soft_story) {
    recsEn.push('Investigate ground-floor RC column jacketing or added shear walls to eliminate the soft-story mechanism.');
    recsEl.push('Εξετάστε μανδύες ενίσχυσης υποστυλωμάτων ή προσθήκη τοιχωμάτων στο ισόγειο για άρση του μαλακού ορόφου.');
  }
  if (modifiers.short_columns) {
    recsEn.push('Confine captive short columns with FRP wraps or steel jackets to prevent brittle shear failure.');
    recsEl.push('Περισφίξτε τα βραχέα υποστυλώματα με υφάσματα FRP ή μεταλλικούς μανδύες για αποτροπή ψαθυρής διατμητικής αστοχίας.');
  }
  if (modifiers.unrepaired_damage) {
    recsEn.push('Prioritize structural inspection and epoxy/grout repair of existing cracks before future seismic loading.');
    recsEl.push('Δώστε προτεραιότητα στον έλεγχο και την αποκατάσταση υφιστάμενων ρηγματώσεων πριν από μελλοντική σεισμική φόρτιση.');
  }
  if (recsEn.length === 0) {
    recsEn.push('Secure heavy non-structural contents (bookcases, water heaters, parapets) and maintain structural drainage/waterproofing.');
    recsEl.push('Ασφαλίστε βαριά μη φέροντα στοιχεία (βιβλιοθήκες, θερμοσίφωνες, στηθαία) και συντηρείτε τη στεγάνωση του φέροντος οργανισμού.');
  }

  return {
    en: {
      headline: headlineMap[res.risk_tier].en,
      structural_behavior: behavEn,
      soil_interaction: soilEn,
      recommendations: recsEn,
    },
    el: {
      headline: headlineMap[res.risk_tier].el,
      structural_behavior: behavEl,
      soil_interaction: soilEl,
      recommendations: recsEl,
    },
  };
}

export function assessBuildingBehavior(req: BuildingAssessRequest): BuildingAssessResponse {
  const T = estimateFundamentalPeriod(req.material, req.structural_system, req.floors);
  const ec8Raw = EC8_TYPE1_SOIL_PARAMS[req.soil_class];
  const importanceClass: ImportanceClass = req.importance_class ?? 'II';
  const importanceFactor = EC8_IMPORTANCE_FACTORS[importanceClass];

  // Determine base PGA and enforce No Soil Double-Counting rule
  let basePga = req.ag_g;
  let basePgaBasis: BuildingAssessResponse['base_pga_basis'] = 'eak_design';
  let soilMultiplierDisabled = false;
  let rockGridUnavailable = false;

  if (req.scenario === 'historical_max') {
    if (req.historical_has_rock_grid && req.historical_rock_pga !== null && req.historical_rock_pga > 0) {
      basePga = req.historical_rock_pga;
      basePgaBasis = 'rock_grid';
    } else if (!req.historical_has_rock_grid) {
      // STRICT SAFEGUARD: Never multiply surface grid.xml PGA by EC8 soil factor S
      basePga = Math.max(0.01, req.historical_surface_pga);
      basePgaBasis = 'surface_no_soil_multiplier';
      soilMultiplierDisabled = true;
      rockGridUnavailable = true;
    } else {
      // Quiet location with negligible historical shaking (< 0.01g)
      basePga = Math.max(0.008, req.historical_rock_pga ?? 0.008);
      basePgaBasis = 'rock_grid';
    }
  } else if (req.scenario === 'eak_design') {
    // Under EAK 2000 / EC8 EN 1998-1 §4.2.5, design bedrock acceleration is scaled by importance factor gamma_I
    basePga = req.ag_g * importanceFactor;
    basePgaBasis = 'eak_design';
  } else {
    // Custom scenario: compute bedrock PGA from user-specified Magnitude + Epicenter Distance
    const mag = Math.max(4.0, Math.min(7.8, req.custom_magnitude ?? 6.2));
    const dist = Math.max(1, Math.min(250, req.custom_distance_km ?? 18));
    const gmpe = estimateGmpeShaking(mag, dist, 11.0, 'normal');
    basePga = gmpe.rock_pga;
    basePgaBasis = 'custom_gmpe';
  }

  const Sa = computeEc8Type1Sa(basePga, T, req.soil_class, soilMultiplierDisabled);

  // Engineering Warnings
  const resonance =
    !soilMultiplierDisabled &&
    (req.soil_class === 'C' || req.soil_class === 'D' || req.soil_class === 'E') &&
    T >= ec8Raw.T_B &&
    T <= ec8Raw.T_C;

  const liquefaction =
    !soilMultiplierDisabled &&
    (req.soil_class === 'D' || req.soil_class === 'E') &&
    basePga > 0.15;

  // Vulnerability Index V = V0 + sum(Delta V) per RISK-UE WP4 / OASP RVS
  const v0 = computeBaselineVulnerability(req.material, req.structural_system, req.code_era);
  let deltaV = 0;

  // RISK-UE WP4 height modifier: low-rise RC/steel (1–2F) have lower axial column load & higher overstrength;
  // high-rise RC (6+F) carry elevated P-Delta & axial demand; taller URM (3+F) are significantly more vulnerable.
  if (req.material === 'rc' || req.material === 'steel') {
    if (req.floors <= 2) deltaV -= 0.04;
    else if (req.floors >= 6) deltaV += 0.04;
  } else if (req.material === 'urm' && req.floors >= 3) {
    deltaV += 0.05;
  }

  if (req.modifiers.pilotis_soft_story) deltaV += 0.11;
  if (req.modifiers.short_columns) deltaV += 0.06;
  if (req.modifiers.irregularity_pounding) deltaV += 0.05;
  if (req.modifiers.unrepaired_damage) deltaV += 0.08;
  if (resonance) deltaV += 0.03;
  if (liquefaction) deltaV += 0.04;
  if (req.modifiers.kanepe_retrofit) deltaV -= 0.15;

  const V = Math.round(Math.max(0.10, Math.min(0.98, v0 + deltaV)) * 1000) / 1000;

  // Map EC8 spectral acceleration Sa(T) to effective Greek EMS-98 macroseismic intensity.
  // On the short-period rising branch [0, T_B], smoothly scale effective demand from 0.76 * PGA_surf (at T=0)
  // up to 1.00 * PGA_surf (= Sa/2.5 at T=T_B) so 1-story vs 2-story buildings stay physically distinct without
  // under-counting rigid masonry. For T >= T_B, pure Sa(T) / 2.5 governs strictly.
  const effectiveS = soilMultiplierDisabled ? 1.0 : ec8Raw.S;
  const surfacePga = basePga * effectiveS;
  let effectiveDemandG: number;
  if (T < ec8Raw.T_B) {
    const u = Sa / Math.max(1e-6, 2.5 * surfacePga); // [0.40, 1.00]
    const ramp = 0.76 + 0.24 * Math.max(0, Math.min(1, (u - 0.4) / 0.6));
    effectiveDemandG = surfacePga * ramp;
  } else {
    effectiveDemandG = Sa / 2.5;
  }

  // High-strain nonlinear soil damping cap (NEHRP / GEER 2014 Kefalonia):
  // Under extreme bedrock PGA (>0.30g), soft soils C/D/E experience increased hysteretic shear damping
  // that moderately saturates effective acceleration (bounded >= 0.90 so Soil C > Soil B for mid-rise holds everywhere).
  let nonlinearSoilDampingApplied = false;
  if (
    !soilMultiplierDisabled &&
    (req.soil_class === 'C' || req.soil_class === 'D' || req.soil_class === 'E') &&
    basePga > 0.30
  ) {
    const excess = basePga - 0.30;
    const nlFactor = Math.max(0.90, 1.0 - 0.35 * excess);
    effectiveDemandG *= nlFactor;
    nonlinearSoilDampingApplied = true;
  }

  const pgaCmS2 = Math.max(0.005, effectiveDemandG) * 980.665;
  // Tselentis & Danciu (2008, BSSA) empirical PGA-to-EMS/MMI equation calibrated on Greek strong-motion data
  const rawI = -0.946 + 3.563 * Math.log10(pgaCmS2);
  const effectiveIntensity = Math.round(Math.max(2.0, Math.min(11.5, rawI)) * 100) / 100;

  // Lagomarsino & Giovinazzi (2006) / RISK-UE EMS-98 Macroseismic Fragility Curve
  // calibrated to Greek building reconnaissance (incl. 2014 Kefalonia Paliki sequence):
  const muD = Math.max(
    0.05,
    Math.min(4.95, 2.5 * (1 + Math.tanh((effectiveIntensity + 6.25 * V - 12.65) / 2.3)))
  );

  const damageProbs = computeEms98DamageProbabilities(muD);

  // Risk Score (0–100) derived monotonically from mean damage grade mu_D
  const riskScore = Math.round(Math.max(2, Math.min(98, (muD / 4.1) * 100)));
  let riskTier: RiskTier = 'low';
  if (riskScore >= 75) riskTier = 'critical';
  else if (riskScore >= 52) riskTier = 'high';
  else if (riskScore >= 28) riskTier = 'moderate';

  // Public building operational disruption warning (Class III schools/museums or Class IV hospitals facing >= D2 damage)
  const operationalDisruption =
    (importanceClass === 'III' || importanceClass === 'IV') &&
    (muD >= 1.8 || damageProbs.moderate + damageProbs.heavy + damageProbs.very_heavy >= 55);

  // Generate EC8 Type 1 Elastic Response Spectrum curve (0.0s to 2.5s) for Recharts
  const periods = [
    0.0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0, 2.25, 2.5,
  ];
  // Ensure building's exact period T is included cleanly
  if (T <= 2.5 && !periods.some((p) => Math.abs(p - T) < 0.005)) {
    periods.push(T);
    periods.sort((a, b) => a - b);
  }

  const spectrum_curve: SpectrumPoint[] = periods.map((p) => ({
    period_s: Math.round(p * 1000) / 1000,
    sa_selected_g: Math.round(computeEc8Type1Sa(basePga, p, req.soil_class, soilMultiplierDisabled) * 1000) / 1000,
    sa_soil_b_g: Math.round(computeEc8Type1Sa(basePga, p, 'B', soilMultiplierDisabled) * 1000) / 1000,
    sa_rock_a_g: Math.round(computeEc8Type1Sa(basePga, p, 'A', false) * 1000) / 1000,
  }));

  const explanation = buildBilingualExplanation(req, {
    fundamental_period_s: T,
    spectral_acceleration_g: Sa,
    risk_tier: riskTier,
    resonance,
    liquefaction,
    rock_grid_unavailable: rockGridUnavailable,
    operational_disruption: operationalDisruption,
    nonlinear_soil_damping_applied: nonlinearSoilDampingApplied,
    importance_class: importanceClass,
    importance_factor: importanceFactor,
    base_pga_g: basePga,
  });

  return {
    scenario_used: req.scenario,
    base_pga_g: Math.round(basePga * 10000) / 10000,
    base_pga_basis: basePgaBasis,
    soil_multiplier_disabled: soilMultiplierDisabled,
    importance_class: importanceClass,
    importance_factor: importanceFactor,
    nonlinear_soil_damping_applied: nonlinearSoilDampingApplied,
    ec8_params: {
      soil_class: req.soil_class,
      S: soilMultiplierDisabled ? 1.0 : ec8Raw.S,
      T_B: ec8Raw.T_B,
      T_C: ec8Raw.T_C,
      T_D: ec8Raw.T_D,
    },
    fundamental_period_s: T,
    spectral_acceleration_g: Math.round(Sa * 10000) / 10000,
    effective_intensity_ems: effectiveIntensity,
    vulnerability_index_v0: v0,
    vulnerability_delta: Math.round(deltaV * 1000) / 1000,
    vulnerability_index_v: V,
    mean_damage_grade: Math.round(muD * 100) / 100,
    risk_score: riskScore,
    risk_tier: riskTier,
    damage_probabilities: damageProbs,
    warnings: {
      resonance,
      liquefaction,
      rock_grid_unavailable: rockGridUnavailable,
      operational_disruption: operationalDisruption,
    },
    spectrum_curve,
    explanation,
  };
}
