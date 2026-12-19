import type { EakZone, LocationPreset, MunicipalityInfo } from '../src/types/seismic.js';

export interface GeoPolygon {
  name: string;
  ring: [number, number][]; // [lon, lat]
}

export interface SeismicZonePolygon {
  id: string;
  zone: EakZone;
  ag_g: number;
  label_en: string;
  label_el: string;
  rings: [number, number][][]; // array of exterior rings [lon, lat]
}

// Official Greek EAK 2000 Seismic Hazard Zone Polygons covering 100% of Greek territory
// Zone III (0.36g): Ionian Islands (Kefalonia, Zakynthos, Lefkada, Ithaca)
// Zone II (0.24g): Western Greece, Gulf of Corinth, Thessaly/Sporades/Skyros, Evia, Chalkidiki/N. Aegean, East Aegean, Dodecanese, Southern Cyclades (Milos-Santorini-Amorgos), Crete & Kythira
// Zone I (0.16g): Central Attica/Athens, Thessaloniki/Macedonia/Thrace, Eastern Peloponnese, Northern & Central Cyclades (Syros, Naxos, Paros, Mykonos, Tinos, Andros, Kea, Sifnos)
export const EAK_ZONE_POLYGONS: SeismicZonePolygon[] = [
  {
    id: 'eak-zone-i-baseline',
    zone: 'I',
    ag_g: 0.16,
    label_en: 'EAK Zone I (0.16g) — Mainland Core & N./Central Cyclades',
    label_el: 'Ζώνη ΕΑΚ I (0.16g) — Ηπειρωτικός Πυρήνας & Β./Κεντρ. Κυκλάδες',
    rings: [
      // Complete Greek territorial envelope (rendered beneath Zones II & III so every region belongs visibly to a zone)
      [
        [19.30, 41.78],
        [26.68, 41.78],
        [26.68, 39.50],
        [27.45, 37.90],
        [29.68, 36.25],
        [28.50, 35.10],
        [26.55, 34.75],
        [23.25, 34.75],
        [21.10, 36.45],
        [19.90, 37.50],
        [19.30, 39.85],
        [19.30, 41.78],
      ],
    ],
  },
  {
    id: 'eak-zone-ii-arc',
    zone: 'II',
    ag_g: 0.24,
    label_en: 'EAK Zone II (0.24g) — West Greece, Corinth, Evia, Sporades, East Aegean, Dodecanese, S. Cyclades & Crete',
    label_el: 'Ζώνη ΕΑΚ II (0.24g) — Δυτ. Ελλάδα, Κορινθιακός, Εύβοια, Σποράδες, Αν. Αιγαίο, Δωδεκάνησα, Ν. Κυκλάδες & Κρήτη',
    rings: [
      // Western Peloponnese -> Gulf of Corinth -> Boeotia -> Evia -> Thessaly -> Sporades & Skyros
      [
        [19.55, 39.90],
        [20.65, 39.88],
        [21.20, 39.25],
        [21.55, 39.58],
        [22.05, 40.15],
        [22.90, 40.05],
        [24.35, 39.42],
        [24.82, 38.75],
        [24.68, 38.00],
        [24.22, 37.88],
        [23.55, 38.10], // Central Athens core stays in Zone I; W. Attica/Magoula/Corinth sit in Zone II
        [23.22, 37.82],
        [22.65, 37.75],
        [22.45, 36.85],
        [21.55, 36.68],
        [21.12, 37.45],
        [21.08, 38.45],
        [20.70, 39.00],
        [20.02, 39.20],
        [19.55, 39.90],
      ],
      // Chalkidiki & North Aegean Rift corridor (incl. Limnos & Samothraki)
      [
        [23.22, 40.88],
        [24.48, 40.95],
        [25.78, 40.62],
        [25.72, 39.46],
        [24.65, 39.50],
        [23.75, 39.85],
        [23.15, 40.25],
        [23.22, 40.88],
      ],
      // East Aegean Islands (Lesvos, Chios, Psara, Samos, Ikaria)
      [
        [25.48, 39.42],
        [27.08, 39.40],
        [27.28, 37.48],
        [25.88, 37.46],
        [25.48, 38.45],
        [25.48, 39.42],
      ],
      // Southern Cyclades (Milos, Folegandros, Ios, Santorini, Amorgos, Anafi) + Complete Dodecanese (Patmos to Kastellorizo)
      [
        [24.26, 36.88],
        [25.55, 36.94],
        [26.25, 37.44],
        [27.25, 37.42],
        [27.72, 37.05],
        [29.66, 36.24],
        [29.52, 36.04],
        [28.25, 35.78],
        [27.02, 35.22],
        [26.68, 35.65],
        [25.15, 36.18],
        [24.24, 36.52],
        [24.26, 36.88],
      ],
      // Crete, Gavdos & Kythira / Antikythera
      [
        [22.80, 36.44],
        [23.42, 36.36],
        [23.78, 35.72],
        [26.48, 35.42],
        [26.38, 34.78],
        [23.40, 34.82],
        [22.80, 36.44],
      ],
    ],
  },
  {
    id: 'eak-zone-iii-ionian',
    zone: 'III',
    ag_g: 0.36,
    label_en: 'EAK Zone III (0.36g) — Ionian Arc',
    label_el: 'Ζώνη ΕΑΚ III (0.36g) — Ιόνιο Τόξο',
    rings: [
      [
        [20.22, 38.94],
        [20.88, 38.92],
        [21.05, 38.30],
        [21.12, 37.58],
        [20.52, 37.54],
        [20.24, 38.10],
        [20.22, 38.94],
      ],
    ],
  },
];

// Comprehensive land & archipelago polygons for H3 polyfill across ALL of Greece
// (Mainland, Peloponnese, Crete, Evia, Ionian, ALL Cyclades, Sporades, Saronic, Kythira, North/East Aegean, Dodecanese)
export const GREECE_LAND_POLYGONS: [number, number][][] = [
  // Mainland Greece + Peloponnese
  [
    [20.02, 39.68], [20.68, 40.35], [21.05, 40.85], [22.15, 41.15],
    [23.60, 41.42], [24.85, 41.48], [26.15, 41.65], [26.55, 41.35],
    [26.05, 40.82], [24.65, 40.88], [23.85, 40.70], [24.02, 40.15],
    [23.35, 40.02], [22.90, 40.58], [22.58, 40.42], [22.72, 39.85],
    [23.32, 39.15], [22.88, 39.32], [22.95, 38.85], [23.58, 38.32],
    [24.05, 38.05], [24.02, 37.66], [23.62, 37.92], [23.02, 37.95],
    [23.42, 37.45], [22.95, 37.35], [23.02, 36.68], [22.48, 36.40],
    [22.38, 36.95], [21.92, 36.78], [21.62, 37.02], [21.30, 37.82],
    [21.75, 38.28], [22.42, 38.10], [22.05, 38.38], [21.08, 38.45],
    [20.72, 38.95], [20.22, 39.42], [20.02, 39.68],
  ],
  // Evia
  [
    [23.02, 38.98], [23.52, 38.95], [24.22, 38.58], [24.58, 38.00],
    [24.30, 37.98], [23.85, 38.35], [23.58, 38.46], [23.22, 38.75],
    [23.02, 38.98],
  ],
  // Sporades (Skiathos, Skopelos, Alonnisos)
  [
    [23.36, 39.28], [24.04, 39.30], [24.02, 39.04], [23.36, 39.04],
    [23.36, 39.28],
  ],
  // Skyros
  [
    [24.40, 38.98], [24.72, 38.98], [24.72, 38.74], [24.40, 38.74],
    [24.40, 38.98],
  ],
  // Saronic & Argolic Islands (Salamina, Aegina, Poros, Hydra, Spetses)
  [
    [23.08, 37.94], [23.60, 37.94], [23.62, 37.24], [23.08, 37.24],
    [23.08, 37.94],
  ],
  // Kythira & Antikythera
  [
    [22.86, 36.40], [23.38, 36.36], [23.38, 35.80], [22.86, 35.86],
    [22.86, 36.40],
  ],
  // Crete & Gavdos
  [
    [23.48, 35.62], [24.20, 35.60], [25.18, 35.42], [26.32, 35.34],
    [26.26, 34.96], [25.15, 34.92], [24.08, 34.80], [23.50, 35.16],
    [23.48, 35.62],
  ],
  // Kefalonia & Ithaca
  [
    [20.32, 38.52], [20.82, 38.52], [20.84, 38.04], [20.34, 38.08],
    [20.32, 38.52],
  ],
  // Zakynthos
  [
    [20.58, 37.96], [21.02, 37.92], [21.04, 37.62], [20.60, 37.66],
    [20.58, 37.96],
  ],
  // Lefkada
  [
    [20.52, 38.90], [20.80, 38.88], [20.78, 38.54], [20.52, 38.56],
    [20.52, 38.90],
  ],
  // Corfu & Paxoi
  [
    [19.60, 39.86], [20.26, 39.84], [20.28, 39.12], [19.80, 39.16],
    [19.60, 39.86],
  ],
  // COMPLETE CYCLADES ARCHIPELAGO:
  // 1. Northern Cyclades (Andros, Tinos, Mykonos)
  [
    [24.68, 38.02], [25.52, 37.76], [25.52, 37.36], [24.72, 37.54],
    [24.68, 38.02],
  ],
  // 2. Western Cyclades (Kea, Kythnos, Serifos, Sifnos, Milos, Kimolos)
  [
    [24.22, 37.74], [24.84, 37.68], [24.84, 36.60], [24.24, 36.60],
    [24.22, 37.74],
  ],
  // 3. Central Cyclades (Syros, Paros, Antiparos, Naxos, Small Cyclades)
  [
    [24.82, 37.56], [25.72, 37.54], [25.72, 36.86], [24.82, 36.88],
    [24.82, 37.56],
  ],
  // 4. Southern Cyclades (Folegandros, Sikinos, Ios, Santorini/Thira, Amorgos, Anafi)
  [
    [24.82, 36.94], [26.12, 36.96], [26.10, 36.28], [24.82, 36.34],
    [24.82, 36.94],
  ],
  // Lesvos
  [
    [25.80, 39.40], [26.66, 39.36], [26.68, 38.94], [25.84, 38.98],
    [25.80, 39.40],
  ],
  // Chios & Psara
  [
    [25.52, 38.66], [26.20, 38.64], [26.18, 38.14], [25.52, 38.18],
    [25.52, 38.66],
  ],
  // Samos, Ikaria & Fourni
  [
    [25.98, 37.84], [27.12, 37.84], [27.12, 37.50], [25.98, 37.50],
    [25.98, 37.84],
  ],
  // Northern & Central Dodecanese (Patmos, Leros, Kalymnos, Astypalaia, Kos, Nisyros, Tilos, Symi)
  [
    [26.24, 37.42], [27.38, 37.40], [27.94, 36.68], [27.86, 36.36],
    [26.24, 36.44], [26.24, 37.42],
  ],
  // Southern Dodecanese (Rhodes, Karpathos, Kasos)
  [
    [26.82, 36.52], [28.30, 36.50], [28.12, 35.84], [27.32, 35.34],
    [26.82, 35.36], [26.82, 36.52],
  ],
  // Kastellorizo
  [
    [29.50, 36.20], [29.66, 36.20], [29.66, 36.08], [29.50, 36.08],
    [29.50, 36.20],
  ],
  // Limnos, Agios Efstratios & Samothraki (North Aegean)
  [
    [24.92, 40.56], [25.76, 40.54], [25.72, 39.48], [24.92, 39.48],
    [24.92, 40.56],
  ],
  // Thasos
  [
    [24.48, 40.84], [24.84, 40.82], [24.82, 40.54], [24.48, 40.56],
    [24.48, 40.84],
  ],
];

interface MunicipalitySeed {
  name_en: string;
  name_el: string;
  region_en: string;
  region_el: string;
  lat: number;
  lon: number;
  eak_zone: EakZone;
}

export const GREEK_MUNICIPALITIES: MunicipalitySeed[] = [
  { name_en: 'Municipality of Athens', name_el: 'Δήμος Αθηναίων', region_en: 'Attica', region_el: 'Αττική', lat: 37.9838, lon: 23.7275, eak_zone: 'I' },
  { name_en: 'Municipality of Piraeus', name_el: 'Δήμος Πειραιώς', region_en: 'Attica', region_el: 'Αττική', lat: 37.9429, lon: 23.6469, eak_zone: 'I' },
  { name_en: 'Municipality of Elefsina – Magoula', name_el: 'Δήμος Ελευσίνας – Μαγούλας', region_en: 'Attica', region_el: 'Αττική', lat: 38.0785, lon: 23.5240, eak_zone: 'II' },
  { name_en: 'Municipality of Thessaloniki', name_el: 'Δήμος Θεσσαλονίκης', region_en: 'Central Macedonia', region_el: 'Κεντρική Μακεδονία', lat: 40.6401, lon: 22.9444, eak_zone: 'I' },
  { name_en: 'Municipality of Patras', name_el: 'Δήμος Πατρέων', region_en: 'Western Greece', region_el: 'Δυτική Ελλάδα', lat: 38.2466, lon: 21.7346, eak_zone: 'II' },
  { name_en: 'Municipality of Aigialeia (Aigio)', name_el: 'Δήμος Αιγιαλείας (Αίγιο)', region_en: 'Western Greece', region_el: 'Δυτική Ελλάδα', lat: 38.2485, lon: 22.0815, eak_zone: 'II' },
  { name_en: 'Municipality of Corinth', name_el: 'Δήμος Κορινθίων', region_en: 'Peloponnese', region_el: 'Πελοπόννησος', lat: 37.9401, lon: 22.9322, eak_zone: 'II' },
  { name_en: 'Municipality of Heraklion', name_el: 'Δήμος Ηρακλείου', region_en: 'Crete', region_el: 'Κρήτη', lat: 35.3387, lon: 25.1442, eak_zone: 'II' },
  { name_en: 'Municipality of Minoa Pediada (Arkalochori)', name_el: 'Δήμος Μινώα Πεδιάδας (Αρκαλοχώρι)', region_en: 'Crete', region_el: 'Κρήτη', lat: 35.1476, lon: 25.2647, eak_zone: 'II' },
  { name_en: 'Municipality of Chania', name_el: 'Δήμος Χανίων', region_en: 'Crete', region_el: 'Κρήτη', lat: 35.5138, lon: 24.0180, eak_zone: 'II' },
  { name_en: 'Municipality of Rethymno', name_el: 'Δήμος Ρεθύμνης', region_en: 'Crete', region_el: 'Κρήτη', lat: 35.3693, lon: 24.4730, eak_zone: 'II' },
  { name_en: 'Municipality of Sitia', name_el: 'Δήμος Σητείας', region_en: 'Crete', region_el: 'Κρήτη', lat: 35.2073, lon: 26.1057, eak_zone: 'II' },
  { name_en: 'Municipality of Argostoli (Kefalonia)', name_el: 'Δήμος Αργοστολίου (Κεφαλονιά)', region_en: 'Ionian Islands', region_el: 'Ιόνια Νησιά', lat: 38.1794, lon: 20.4892, eak_zone: 'III' },
  { name_en: 'Municipality of Lixouri (Kefalonia)', name_el: 'Δήμος Ληξουρίου (Κεφαλονιά)', region_en: 'Ionian Islands', region_el: 'Ιόνια Νησιά', lat: 38.2017, lon: 20.4369, eak_zone: 'III' },
  { name_en: 'Municipality of Zakynthos', name_el: 'Δήμος Ζακύνθου', region_en: 'Ionian Islands', region_el: 'Ιόνια Νησιά', lat: 37.7870, lon: 20.8999, eak_zone: 'III' },
  { name_en: 'Municipality of Lefkada', name_el: 'Δήμος Λευκάδας', region_en: 'Ionian Islands', region_el: 'Ιόνια Νησιά', lat: 38.8334, lon: 20.7069, eak_zone: 'III' },
  { name_en: 'Municipality of Corfu', name_el: 'Δήμος Κεντρικής Κέρκυρας', region_en: 'Ionian Islands', region_el: 'Ιόνια Νησιά', lat: 39.6243, lon: 19.9217, eak_zone: 'II' },
  { name_en: 'Municipality of Larissa', name_el: 'Δήμος Λαρισαίων', region_en: 'Thessaly', region_el: 'Θεσσαλία', lat: 39.6390, lon: 22.4191, eak_zone: 'II' },
  { name_en: 'Municipality of Elassona', name_el: 'Δήμος Ελασσόνας', region_en: 'Thessaly', region_el: 'Θεσσαλία', lat: 39.8943, lon: 22.1890, eak_zone: 'II' },
  { name_en: 'Municipality of Tyrnavos', name_el: 'Δήμος Τυρνάβου', region_en: 'Thessaly', region_el: 'Θεσσαλία', lat: 39.7365, lon: 22.2886, eak_zone: 'II' },
  { name_en: 'Municipality of Volos', name_el: 'Δήμος Βόλου', region_en: 'Thessaly', region_el: 'Θεσσαλία', lat: 39.3666, lon: 22.9507, eak_zone: 'II' },
  { name_en: 'Municipality of East Samos', name_el: 'Δήμος Ανατολικής Σάμου', region_en: 'North Aegean', region_el: 'Βόρειο Αιγαίο', lat: 37.7547, lon: 26.9778, eak_zone: 'II' },
  { name_en: 'Municipality of West Samos (Karlovasi)', name_el: 'Δήμος Δυτικής Σάμου (Καρλόβασι)', region_en: 'North Aegean', region_el: 'Βόρειο Αιγαίο', lat: 37.7915, lon: 26.7042, eak_zone: 'II' },
  { name_en: 'Municipality of Mytilene (Lesvos)', name_el: 'Δήμος Μυτιλήνης (Λέσβος)', region_en: 'North Aegean', region_el: 'Βόρειο Αιγαίο', lat: 39.1067, lon: 26.5547, eak_zone: 'II' },
  { name_en: 'Municipality of Chios', name_el: 'Δήμος Χίου', region_en: 'North Aegean', region_el: 'Βόρειο Αιγαίο', lat: 38.3678, lon: 26.1358, eak_zone: 'II' },
  { name_en: 'Municipality of Kos', name_el: 'Δήμος Κω', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 36.8933, lon: 27.2889, eak_zone: 'II' },
  { name_en: 'Municipality of Rhodes', name_el: 'Δήμος Ρόδου', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 36.4341, lon: 28.2176, eak_zone: 'II' },
  { name_en: 'Municipality of Thira (Santorini)', name_el: 'Δήμος Θήρας (Σαντορίνη)', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 36.4167, lon: 25.4324, eak_zone: 'II' },
  { name_en: 'Municipality of Amorgos', name_el: 'Δήμος Αμοργού', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 36.8322, lon: 25.8981, eak_zone: 'II' },
  { name_en: 'Municipality of Milos', name_el: 'Δήμος Μήλου', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 36.7445, lon: 24.4264, eak_zone: 'II' },
  { name_en: 'Municipality of Syros – Ermoupoli', name_el: 'Δήμος Σύρου – Ερμούπολης', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 37.4446, lon: 24.9429, eak_zone: 'I' },
  { name_en: 'Municipality of Naxos & Small Cyclades', name_el: 'Δήμος Νάξου & Μικρών Κυκλάδων', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 37.1036, lon: 25.3763, eak_zone: 'I' },
  { name_en: 'Municipality of Paros', name_el: 'Δήμος Πάρου', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 37.0853, lon: 25.1522, eak_zone: 'I' },
  { name_en: 'Municipality of Mykonos', name_el: 'Δήμος Μυκόνου', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 37.4467, lon: 25.3289, eak_zone: 'I' },
  { name_en: 'Municipality of Tinos', name_el: 'Δήμος Τήνου', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 37.5390, lon: 25.1634, eak_zone: 'I' },
  { name_en: 'Municipality of Andros', name_el: 'Δήμος Άνδρου', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 37.8372, lon: 24.9367, eak_zone: 'I' },
  { name_en: 'Municipality of Kalymnos', name_el: 'Δήμος Καλυμνίων', region_en: 'South Aegean', region_el: 'Νότιο Αιγαίο', lat: 36.9506, lon: 26.9854, eak_zone: 'II' },
  { name_en: 'Municipality of Skiathos (Sporades)', name_el: 'Δήμος Σκιάθου (Σποράδες)', region_en: 'Thessaly', region_el: 'Θεσσαλία', lat: 39.1623, lon: 23.4909, eak_zone: 'II' },
  { name_en: 'Municipality of Skyros', name_el: 'Δήμος Σκύρου', region_en: 'Central Greece', region_el: 'Στερεά Ελλάδα', lat: 38.9039, lon: 24.5650, eak_zone: 'II' },
  { name_en: 'Municipality of Kythira', name_el: 'Δήμος Κυθήρων', region_en: 'Attica', region_el: 'Αττική', lat: 36.1530, lon: 22.9870, eak_zone: 'II' },
  { name_en: 'Municipality of Chalkida (Evia)', name_el: 'Δήμος Χαλκιδέων (Εύβοια)', region_en: 'Central Greece', region_el: 'Στερεά Ελλάδα', lat: 38.4636, lon: 23.5994, eak_zone: 'II' },
  { name_en: 'Municipality of Mantoudi – Limni – Agia Anna', name_el: 'Δήμος Μαντουδίου – Λίμνης – Αγ. Άννας', region_en: 'Central Greece', region_el: 'Στερεά Ελλάδα', lat: 38.7980, lon: 23.4810, eak_zone: 'II' },
  { name_en: 'Municipality of Thebes', name_el: 'Δήμος Θηβαίων', region_en: 'Central Greece', region_el: 'Στερεά Ελλάδα', lat: 38.3204, lon: 23.3177, eak_zone: 'II' },
  { name_en: 'Municipality of Lamia', name_el: 'Δήμος Λαμιέων', region_en: 'Central Greece', region_el: 'Στερεά Ελλάδα', lat: 38.8997, lon: 22.4335, eak_zone: 'II' },
  { name_en: 'Municipality of Kalamata', name_el: 'Δήμος Καλαμάτας', region_en: 'Peloponnese', region_el: 'Πελοπόννησος', lat: 37.0389, lon: 22.1142, eak_zone: 'II' },
  { name_en: 'Municipality of Pyrgos (Ilia)', name_el: 'Δήμος Πύργου (Ηλεία)', region_en: 'Western Greece', region_el: 'Δυτική Ελλάδα', lat: 37.6731, lon: 21.4410, eak_zone: 'II' },
  { name_en: 'Municipality of Agrinio', name_el: 'Δήμος Αγρινίου', region_en: 'Western Greece', region_el: 'Δυτική Ελλάδα', lat: 38.6214, lon: 21.4078, eak_zone: 'II' },
  { name_en: 'Municipality of Tripoli', name_el: 'Δήμος Τρίπολης', region_en: 'Peloponnese', region_el: 'Πελοπόννησος', lat: 37.5089, lon: 22.3794, eak_zone: 'I' },
  { name_en: 'Municipality of Ioannina', name_el: 'Δήμος Ιωαννιτών', region_en: 'Epirus', region_el: 'Ήπειρος', lat: 39.6650, lon: 20.8537, eak_zone: 'II' },
  { name_en: 'Municipality of Kozani', name_el: 'Δήμος Κοζάνης', region_en: 'Western Macedonia', region_el: 'Δυτική Μακεδονία', lat: 40.3006, lon: 21.7889, eak_zone: 'I' },
  { name_en: 'Municipality of Florina', name_el: 'Δήμος Φλώρινας', region_en: 'Western Macedonia', region_el: 'Δυτική Μακεδονία', lat: 40.7819, lon: 21.4098, eak_zone: 'I' },
  { name_en: 'Municipality of Kavala', name_el: 'Δήμος Καβάλας', region_en: 'Eastern Macedonia & Thrace', region_el: 'Ανατολική Μακεδονία & Θράκη', lat: 40.9396, lon: 24.4019, eak_zone: 'I' },
  { name_en: 'Municipality of Alexandroupoli', name_el: 'Δήμος Αλεξανδρούπολης', region_en: 'Eastern Macedonia & Thrace', region_el: 'Ανατολική Μακεδονία & Θράκη', lat: 40.8457, lon: 25.8739, eak_zone: 'I' },
  { name_en: 'Municipality of Polygyros (Chalkidiki)', name_el: 'Δήμος Πολυγύρου (Χαλκιδική)', region_en: 'Central Macedonia', region_el: 'Κεντρική Μακεδονία', lat: 40.3766, lon: 23.4437, eak_zone: 'II' },
  { name_en: 'Municipality of Limnos', name_el: 'Δήμος Λήμνου', region_en: 'North Aegean', region_el: 'Βόρειο Αιγαίο', lat: 39.8744, lon: 25.0630, eak_zone: 'II' },
];

export const LOCATION_PRESETS: LocationPreset[] = [
  {
    id: 'kefalonia',
    name_en: 'Argostoli, Kefalonia',
    name_el: 'Αργοστόλι, Κεφαλονιά',
    lat: 38.1794,
    lon: 20.4892,
    note_en: 'EAK Zone III (0.36g) · 2014 ARG2 0.40g',
    note_el: 'Ζώνη ΕΑΚ III (0.36g) · 2014 ARG2 0.40g',
  },
  {
    id: 'lixouri',
    name_en: 'Lixouri (Paliki), Kefalonia',
    name_el: 'Ληξούρι (Παλική), Κεφαλονιά',
    lat: 38.2017,
    lon: 20.4369,
    note_en: 'EAK Zone III (0.36g) · 2014 LXR1 0.68g epicenter',
    note_el: 'Ζώνη ΕΑΚ III (0.36g) · Επίκεντρο 2014 LXR1 0.68g',
  },
  {
    id: 'elassona',
    name_en: 'Tyrnavos – Elassona',
    name_el: 'Τύρναβος – Ελασσόνα',
    lat: 39.748,
    lon: 22.256,
    note_en: '2021 M6.3 Damasi–Tyrnavos sequence',
    note_el: 'Ακολουθία Μ6.3 Δαμασίου–Τυρνάβου 2021',
  },
  {
    id: 'samos',
    name_en: 'Karlovasi, Samos',
    name_el: 'Καρλόβασι, Σάμος',
    lat: 37.7915,
    lon: 26.7042,
    note_en: '2020 M6.9 Samos earthquake',
    note_el: 'Σεισμός Σάμου Μ6.9 (2020)',
  },
  {
    id: 'arkalochori',
    name_en: 'Arkalochori, Crete',
    name_el: 'Αρκαλοχώρι, Κρήτη',
    lat: 35.1476,
    lon: 25.2647,
    note_en: '2021 M6.0 shallow crustal event',
    note_el: 'Επιφανειακός σεισμός Μ6.0 (2021)',
  },
  {
    id: 'corinth-gap',
    name_en: 'Corinth (Seismic Gap)',
    name_el: 'Κόρινθος (Σεισμικό Κενό)',
    lat: 37.9401,
    lon: 22.9322,
    note_en: 'Zone II (0.24g) · Quiet 2012–2026 gap example',
    note_el: 'Ζώνη II (0.24g) · Παράδειγμα σεισμικού κενού',
  },
  {
    id: 'kalamata-gap',
    name_en: 'Kalamata (Seismic Gap)',
    name_el: 'Καλαμάτα (Σεισμικό Κενό)',
    lat: 37.0389,
    lon: 22.1142,
    note_en: 'Zone II (0.24g) · Historically quiet since 2012',
    note_el: 'Ζώνη II (0.24g) · Χαμηλή πρόσφατη σεισμικότητα',
  },
  {
    id: 'athens',
    name_en: 'Athens Center',
    name_el: 'Κέντρο Αθήνας',
    lat: 37.9838,
    lon: 23.7275,
    note_en: 'Zone I (0.16g) · 2019 M5.1 Magoula felt shaking',
    note_el: 'Ζώνη I (0.16g) · Αισθητός σεισμός Μαγούλας 2019',
  },
  {
    id: 'thessaloniki',
    name_en: 'Thessaloniki',
    name_el: 'Θεσσαλονίκη',
    lat: 40.6401,
    lon: 22.9444,
    note_en: 'Zone I (0.16g) · Northern Aegean basin',
    note_el: 'Ζώνη I (0.16g) · Λεκάνη Βορείου Αιγαίου',
  },
  {
    id: 'santorini',
    name_en: 'Thira, Santorini',
    name_el: 'Θήρα, Σαντορίνη',
    lat: 36.4167,
    lon: 25.4324,
    note_en: 'Zone II (0.24g) · 2025 Santorini–Amorgos swarm',
    note_el: 'Ζώνη II (0.24g) · Σμηνοσειρά Σαντορίνης–Αμοργού 2025',
  },
];

export function zoneToAg(zone: EakZone): number {
  if (zone === 'III') return 0.36;
  if (zone === 'II') return 0.24;
  return 0.16;
}

export function pointInRing(lon: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function getEakZoneAtPoint(lat: number, lon: number): { zone: EakZone; ag_g: number } {
  const zoneIII = EAK_ZONE_POLYGONS.find((z) => z.zone === 'III');
  if (zoneIII && zoneIII.rings.some((ring) => pointInRing(lon, lat, ring))) {
    return { zone: 'III', ag_g: 0.36 };
  }
  const zoneII = EAK_ZONE_POLYGONS.find((z) => z.zone === 'II');
  if (zoneII && zoneII.rings.some((ring) => pointInRing(lon, lat, ring))) {
    return { zone: 'II', ag_g: 0.24 };
  }
  return { zone: 'I', ag_g: 0.16 };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function lookupMunicipality(lat: number, lon: number): MunicipalityInfo {
  let best = GREEK_MUNICIPALITIES[0];
  let bestDist = Infinity;

  for (const m of GREEK_MUNICIPALITIES) {
    const d = haversineKm(lat, lon, m.lat, m.lon);
    if (d < bestDist) {
      bestDist = d;
      best = m;
    }
  }

  const polygonZone = getEakZoneAtPoint(lat, lon);
  // If very close to a named municipality centroid (<15 km), trust the authoritative municipality zone; otherwise polygon zone
  const zone: EakZone = bestDist < 15 ? best.eak_zone : polygonZone.zone;
  const ag_g = zoneToAg(zone);

  if (bestDist > 42) {
    return {
      name_en: `Offshore / Regional Zone near ${best.name_en.replace('Municipality of ', '')}`,
      name_el: `Θαλάσσια / Ευρύτερη Περιοχή πλησίον ${best.name_el.replace('Δήμος ', '')}`,
      region_en: best.region_en,
      region_el: best.region_el,
      eak_zone: zone,
      ag_g,
      distance_to_center_km: Math.round(bestDist * 10) / 10,
    };
  }

  return {
    name_en: best.name_en,
    name_el: best.name_el,
    region_en: best.region_en,
    region_el: best.region_el,
    eak_zone: zone,
    ag_g,
    distance_to_center_km: Math.round(bestDist * 10) / 10,
  };
}

export function getEakZonesGeoJson() {
  return {
    type: 'FeatureCollection' as const,
    features: EAK_ZONE_POLYGONS.map((z) => ({
      type: 'Feature' as const,
      id: z.id,
      properties: {
        id: z.id,
        zone: z.zone,
        ag_g: z.ag_g,
        label_en: z.label_en,
        label_el: z.label_el,
      },
      geometry: {
        type: 'MultiPolygon' as const,
        coordinates: z.rings.map((ring) => [ring]),
      },
    })),
  };
}
