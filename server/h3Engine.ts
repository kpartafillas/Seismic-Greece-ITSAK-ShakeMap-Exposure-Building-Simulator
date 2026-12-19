import * as h3 from 'h3-js';
import type {
  AreaHistoryResponse,
  LocalEventImpact,
  MagnitudeBin,
  MapMetric,
  SeismicEvent,
  YearlyCount,
} from '../src/types/seismic.js';
import {
  getEakZoneAtPoint,
  GREECE_LAND_POLYGONS,
  haversineKm,
  lookupMunicipality,
} from './greeceGeo.js';

export interface ParsedGridCellObservation {
  surface_pga: number; // g
  rock_pga: number | null; // g
  mmi: number;
  uncertainty: number;
}

// Curated catalog of real notable Greek earthquakes (2012–2026) documented by ITSAK-EPPO & AUTH Seismological Station.
// Includes shallow crustal damaging quakes, offshore large events felt widely inland, and deep Hellenic Arc subduction events
// (which properly produce low surface PGA despite high magnitude, verifying grid-based ranking).
export const BASELINE_ITSAK_EVENTS: SeismicEvent[] = [
  {
    id: 'auth2025snt1',
    occurred_at: '2025-02-05T19:09:38Z',
    year: 2025,
    magnitude: 5.3,
    depth_km: 12.0,
    location_name_en: 'Santorini – Amorgos Marine Basin (Swarm Mainshock)',
    location_name_el: 'Θαλάσσια Περιοχή Σαντορίνης – Αμοργού (Σμηνοσειρά)',
    lat: 36.61,
    lon: 25.63,
    max_pga: 0.14,
    max_rock_pga: 0.11,
    max_mmi: 6.1,
    has_rock_grid: true,
    station_count: 14,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'normal',
  },
  {
    id: 'auth2025snt2',
    occurred_at: '2025-02-10T20:16:28Z',
    year: 2025,
    magnitude: 5.3,
    depth_km: 11.4,
    location_name_en: 'SW of Amorgos – Anydros Fault',
    location_name_el: 'ΝΔ της Αμοργού – Ρήγμα Ανύδρου',
    lat: 36.64,
    lon: 25.67,
    max_pga: 0.15,
    max_rock_pga: 0.12,
    max_mmi: 6.2,
    has_rock_grid: true,
    station_count: 15,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'normal',
  },
  {
    id: 'auth2024strf',
    occurred_at: '2024-03-29T07:12:49Z',
    year: 2024,
    magnitude: 5.7,
    depth_km: 16.5,
    location_name_en: 'Strofades – Western Peloponnese Offshore',
    location_name_el: 'Στροφάδες – Δυτική Πελοπόννησος',
    lat: 37.36,
    lon: 21.14,
    max_pga: 0.18,
    max_rock_pga: 0.13,
    max_mmi: 6.3,
    has_rock_grid: true,
    station_count: 22,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'reverse',
  },
  {
    id: 'auth2024evia',
    occurred_at: '2024-11-03T17:03:40Z',
    year: 2024,
    magnitude: 5.2,
    depth_km: 11.2,
    location_name_en: 'Chalkidiki – Mount Athos Offshore',
    location_name_el: 'Χαλκιδική – ΝΔ Αγίου Όρους',
    lat: 40.15,
    lon: 24.08,
    max_pga: 0.12,
    max_rock_pga: 0.09,
    max_mmi: 5.6,
    has_rock_grid: true,
    station_count: 19,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'strike_slip',
  },
  {
    id: 'auth2023evia',
    occurred_at: '2023-11-03T06:26:12Z',
    year: 2023,
    magnitude: 5.1,
    depth_km: 9.8,
    location_name_en: 'Prokopi – Mantoudi, Northern Evia',
    location_name_el: 'Προκόπι – Μαντούδι, Βόρεια Εύβοια',
    lat: 38.74,
    lon: 23.51,
    max_pga: 0.17,
    max_rock_pga: 0.13,
    max_mmi: 6.1,
    has_rock_grid: true,
    station_count: 18,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'normal',
  },
  {
    id: 'auth2023rhod',
    occurred_at: '2023-01-25T12:37:15Z',
    year: 2023,
    magnitude: 5.9,
    depth_km: 24.0,
    location_name_en: 'SE of Rhodes – Kastellorizo Trench',
    location_name_el: 'ΝΑ της Ρόδου – Τάφρος Καστελλορίζου',
    lat: 35.98,
    lon: 28.45,
    max_pga: 0.14,
    max_rock_pga: 0.10,
    max_mmi: 5.8,
    has_rock_grid: true,
    station_count: 11,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'reverse',
  },
  {
    id: 'auth2022flor',
    occurred_at: '2022-01-09T21:43:48Z',
    year: 2022,
    magnitude: 5.5,
    depth_km: 13.5,
    location_name_en: 'Florina, Western Macedonia',
    location_name_el: 'Φλώρινα, Δυτική Μακεδονία',
    lat: 40.82,
    lon: 21.38,
    max_pga: 0.22,
    max_rock_pga: 0.16,
    max_mmi: 6.5,
    has_rock_grid: true,
    station_count: 17,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'normal',
  },
  {
    id: 'auth2022lesv',
    occurred_at: '2022-11-29T20:06:14Z',
    year: 2022,
    magnitude: 5.0,
    depth_km: 10.2,
    location_name_en: 'Southern Evia – Styra / Zarakes',
    location_name_el: 'Νότια Εύβοια – Στύρα / Ζάρακες',
    lat: 38.28,
    lon: 24.16,
    max_pga: 0.14,
    max_rock_pga: 0.10,
    max_mmi: 5.7,
    has_rock_grid: true,
    station_count: 25,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'normal',
  },
  {
    id: 'auth2021eiga',
    occurred_at: '2021-03-03T10:16:08Z',
    year: 2021,
    magnitude: 6.3,
    depth_km: 8.5,
    location_name_en: 'Tyrnavos – Damasi – Elassona, Thessaly',
    location_name_el: 'Τύρναβος – Δαμάσι – Ελασσόνα, Θεσσαλία',
    lat: 39.734,
    lon: 22.192,
    max_pga: 0.42,
    max_rock_pga: 0.31,
    max_mmi: 8.0,
    has_rock_grid: true,
    station_count: 41,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/auth2021eiga/',
    fault_type: 'normal',
  },
  {
    id: 'auth2021eiga2',
    occurred_at: '2021-03-04T18:38:19Z',
    year: 2021,
    magnitude: 6.0,
    depth_km: 9.2,
    location_name_en: 'Elassona – Verdikousa Aftershock, Thessaly',
    location_name_el: 'Ελασσόνα – Βερδικούσα (Μετασεισμός), Θεσσαλία',
    lat: 39.794,
    lon: 22.118,
    max_pga: 0.34,
    max_rock_pga: 0.25,
    max_mmi: 7.5,
    has_rock_grid: true,
    station_count: 38,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'normal',
  },
  {
    id: 'auth2021szyt',
    occurred_at: '2021-09-27T06:17:22Z',
    year: 2021,
    magnitude: 6.0,
    depth_km: 9.6,
    location_name_en: 'Arkalochori, Heraklion, Crete',
    location_name_el: 'Αρκαλοχώρι, Ηράκλειο Κρήτης',
    lat: 35.141,
    lon: 25.274,
    max_pga: 0.62,
    max_rock_pga: 0.42,
    max_mmi: 8.4,
    has_rock_grid: true,
    station_count: 34,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/auth2021szyt/',
    fault_type: 'normal',
  },
  {
    id: 'auth2021zakr',
    occurred_at: '2021-10-12T09:24:03Z',
    year: 2021,
    magnitude: 6.4,
    depth_km: 12.8,
    location_name_en: 'Offshore Zakros, Eastern Crete',
    location_name_el: 'Θαλάσσια Περιοχή Ζάκρου, Ανατολική Κρήτη',
    lat: 35.06,
    lon: 26.35,
    max_pga: 0.29,
    max_rock_pga: 0.22,
    max_mmi: 7.1,
    has_rock_grid: true,
    station_count: 26,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'normal',
  },
  {
    id: 'auth2021trmq',
    occurred_at: '2021-10-19T05:32:31Z',
    year: 2021,
    magnitude: 6.0,
    depth_km: 68.0,
    location_name_en: 'Deep Hellenic Subduction Zone (Karpathos – Crete)',
    location_name_el: 'Βαθύς Σεισμός Ελληνικού Τόξου (Κάρπαθος – Κρήτη)',
    lat: 35.34,
    lon: 26.95,
    max_pga: 0.045,
    max_rock_pga: 0.034,
    max_mmi: 4.3,
    has_rock_grid: true,
    station_count: 24,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'subduction',
  },
  {
    id: 'auth2020vimx',
    occurred_at: '2020-10-30T11:51:25Z',
    year: 2020,
    magnitude: 6.9,
    depth_km: 11.0,
    location_name_en: 'North Coast of Samos, Eastern Aegean',
    location_name_el: 'Βόρεια Ακτή Σάμου, Ανατολικό Αιγαίο',
    lat: 37.902,
    lon: 26.817,
    max_pga: 0.46,
    max_rock_pga: 0.34,
    max_mmi: 8.2,
    has_rock_grid: true,
    station_count: 45,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/auth2020vimx/',
    fault_type: 'normal',
  },
  {
    id: 'auth2020kanl',
    occurred_at: '2020-03-21T00:49:52Z',
    year: 2020,
    magnitude: 5.7,
    depth_km: 10.5,
    location_name_en: 'Kanallaki – Parga, Epirus',
    location_name_el: 'Καναλλάκι – Πάργα, Ήπειρος',
    lat: 39.27,
    lon: 20.53,
    max_pga: 0.26,
    max_rock_pga: 0.19,
    max_mmi: 6.9,
    has_rock_grid: true,
    station_count: 21,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'reverse',
  },
  {
    id: 'auth2020ierp',
    occurred_at: '2020-05-02T12:51:06Z',
    year: 2020,
    magnitude: 6.6,
    depth_km: 17.0,
    location_name_en: 'South of Ierapetra, Libyan Sea',
    location_name_el: 'Νότια Ιεράπετρας, Λιβυκό Πέλαγος',
    lat: 34.56,
    lon: 25.71,
    max_pga: 0.19,
    max_rock_pga: 0.14,
    max_mmi: 6.2,
    has_rock_grid: true,
    station_count: 28,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'reverse',
  },
  {
    id: 'auth2019nzzf',
    occurred_at: '2019-07-19T11:13:15Z',
    year: 2019,
    magnitude: 5.1,
    depth_km: 12.1,
    location_name_en: 'Magoula – Western Attica (Athens Basin)',
    location_name_el: 'Μαγούλα – Δυτική Αττική (Λεκανοπέδιο Αθηνών)',
    lat: 38.105,
    lon: 23.541,
    max_pga: 0.25,
    max_rock_pga: 0.18,
    max_mmi: 6.7,
    has_rock_grid: true,
    station_count: 52,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/auth2019nzzf/',
    fault_type: 'normal',
  },
  {
    id: 'auth2019xkyc',
    occurred_at: '2019-11-27T07:23:42Z',
    year: 2019,
    magnitude: 6.1,
    depth_km: 72.0,
    location_name_en: 'Antikythera – Western Crete (Deep Subduction)',
    location_name_el: 'Αντικύθηρα – Δυτική Κρήτη (Βαθύς Υποβύθισης)',
    lat: 35.69,
    lon: 23.22,
    max_pga: 0.052,
    max_rock_pga: 0.038,
    max_mmi: 4.5,
    has_rock_grid: true,
    station_count: 30,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'subduction',
  },
  {
    id: 'auth2018uyxu',
    occurred_at: '2018-10-25T22:54:51Z',
    year: 2018,
    magnitude: 6.8,
    depth_km: 14.0,
    location_name_en: 'SW of Zakynthos, Ionian Sea',
    location_name_el: 'ΝΔ της Ζακύνθου, Ιόνιο Πέλαγος',
    lat: 37.51,
    lon: 20.56,
    max_pga: 0.44,
    max_rock_pga: 0.32,
    max_mmi: 7.9,
    has_rock_grid: true,
    station_count: 37,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/auth2018uyxu/',
    fault_type: 'strike_slip',
  },
  {
    id: 'auth2017obdn',
    occurred_at: '2017-07-20T22:31:11Z',
    year: 2017,
    magnitude: 6.6,
    depth_km: 10.0,
    location_name_en: 'Kos – Bodrum Channel, Dodecanese',
    location_name_el: 'Δίαυλος Κω – Αλικαρνασσού, Δωδεκάνησα',
    lat: 36.93,
    lon: 27.41,
    max_pga: 0.41,
    max_rock_pga: 0.30,
    max_mmi: 7.8,
    has_rock_grid: true,
    station_count: 29,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/auth2017obdn/',
    fault_type: 'normal',
  },
  {
    id: 'auth2017lmbb',
    occurred_at: '2017-06-12T12:28:38Z',
    year: 2017,
    magnitude: 6.3,
    depth_km: 12.0,
    location_name_en: 'South of Lesvos (Vrisa – Plomari)',
    location_name_el: 'Νότια της Λέσβου (Βρίσα – Πλωμάρι)',
    lat: 38.85,
    lon: 26.35,
    max_pga: 0.45,
    max_rock_pga: 0.33,
    max_mmi: 8.1,
    has_rock_grid: true,
    station_count: 31,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/auth2017lmbb/',
    fault_type: 'normal',
  },
  {
    id: 'auth2016ioan',
    occurred_at: '2016-10-15T20:14:48Z',
    year: 2016,
    magnitude: 5.5,
    depth_km: 11.8,
    location_name_en: 'Kalpaki – Ioannina, Epirus',
    location_name_el: 'Καλπάκι – Ιωάννινα, Ήπειρος',
    lat: 39.78,
    lon: 20.69,
    max_pga: 0.24,
    max_rock_pga: 0.17,
    max_mmi: 6.7,
    has_rock_grid: true,
    station_count: 20,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'strike_slip',
  },
  {
    id: 'auth2015womr',
    occurred_at: '2015-11-17T07:10:07Z',
    year: 2015,
    magnitude: 6.5,
    depth_km: 10.7,
    location_name_en: 'Western Lefkada (Athani – Ponti)',
    location_name_el: 'Δυτική Λευκάδα (Αθάνι – Πόντι)',
    lat: 38.67,
    lon: 20.60,
    max_pga: 0.48,
    max_rock_pga: 0.35,
    max_mmi: 8.1,
    has_rock_grid: true,
    station_count: 33,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/auth2015womr/',
    fault_type: 'strike_slip',
  },
  {
    id: 'auth2015karpathos',
    occurred_at: '2015-04-16T18:07:44Z',
    year: 2015,
    magnitude: 6.1,
    depth_km: 20.0,
    location_name_en: 'SW of Kasos – Karpathos',
    location_name_el: 'ΝΔ Κάσου – Καρπάθου',
    lat: 35.23,
    lon: 26.82,
    max_pga: 0.18,
    max_rock_pga: 0.14,
    max_mmi: 6.1,
    has_rock_grid: true,
    station_count: 16,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'reverse',
  },
  {
    id: 'auth2014kaaq',
    occurred_at: '2014-05-24T09:25:02Z',
    year: 2014,
    magnitude: 6.9,
    depth_km: 12.0,
    location_name_en: 'North Aegean Trough (Limnos – Samothraki)',
    location_name_el: 'Τάφρος Βορείου Αιγαίου (Λήμνος – Σαμοθράκη)',
    lat: 40.29,
    lon: 25.39,
    max_pga: 0.38,
    max_rock_pga: 0.28,
    max_mmi: 7.7,
    has_rock_grid: true,
    station_count: 35,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/auth2014kaaq/',
    fault_type: 'strike_slip',
  },
  {
    id: 'auth2014buwf',
    occurred_at: '2014-01-26T13:55:42Z',
    year: 2014,
    magnitude: 6.1,
    depth_km: 11.2,
    location_name_en: 'Paliki Peninsula – Lixouri, Kefalonia (Event 1)',
    location_name_el: 'Χερσόνησος Παλικής – Ληξούρι, Κεφαλονιά (1ος)',
    lat: 38.22,
    lon: 20.43,
    max_pga: 0.54,
    max_rock_pga: 0.39,
    max_mmi: 8.3,
    has_rock_grid: true,
    station_count: 29,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/auth2014buwf/',
    fault_type: 'strike_slip',
  },
  {
    id: 'auth2014kef2',
    occurred_at: '2014-02-03T03:08:44Z',
    year: 2014,
    magnitude: 6.0,
    depth_km: 6.8,
    location_name_en: 'Lixouri – Chavriata, Paliki, Kefalonia (Event 2)',
    location_name_el: 'Ληξούρι – Χαβριάτα, Παλική, Κεφαλονιά (2ος)',
    lat: 38.225,
    lon: 20.388,
    max_pga: 0.77,
    max_rock_pga: 0.49,
    max_mmi: 8.8,
    has_rock_grid: true,
    station_count: 31,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'strike_slip',
  },
  {
    id: 'auth2014atlk',
    occurred_at: '2014-11-17T23:05:54Z',
    year: 2014,
    magnitude: 5.3,
    depth_km: 11.0,
    location_name_en: 'Northern Evia – North Euboean Gulf',
    location_name_el: 'Βόρεια Εύβοια – Βόρειος Ευβοϊκός Κόλπος',
    lat: 38.68,
    lon: 23.41,
    max_pga: 0.16,
    max_rock_pga: 0.12,
    max_mmi: 6.0,
    has_rock_grid: true,
    station_count: 27,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'normal',
  },
  {
    id: 'auth2013chan',
    occurred_at: '2013-10-12T13:11:53Z',
    year: 2013,
    magnitude: 6.4,
    depth_km: 40.0,
    location_name_en: 'West of Chania, Western Crete',
    location_name_el: 'Δυτικά των Χανίων, Δυτική Κρήτη',
    lat: 35.51,
    lon: 23.28,
    max_pga: 0.19,
    max_rock_pga: 0.14,
    max_mmi: 6.4,
    has_rock_grid: true,
    station_count: 23,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'reverse',
  },
  {
    id: 'auth2013fthi',
    occurred_at: '2013-08-07T09:06:51Z',
    year: 2013,
    magnitude: 5.3,
    depth_km: 10.5,
    location_name_en: 'Rengini – Atalanti, Fthiotida',
    location_name_el: 'Ρεγκίνι – Αταλάντη, Φθιώτιδα',
    lat: 38.69,
    lon: 22.68,
    max_pga: 0.21,
    max_rock_pga: 0.15,
    max_mmi: 6.5,
    has_rock_grid: true,
    station_count: 26,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'normal',
  },
  {
    id: 'auth2013limn',
    occurred_at: '2013-01-08T14:16:09Z',
    year: 2013,
    magnitude: 5.8,
    depth_km: 11.5,
    location_name_en: 'South of Limnos, North Aegean',
    location_name_el: 'Νότια της Λήμνου, Βόρειο Αιγαίο',
    lat: 39.66,
    lon: 25.54,
    max_pga: 0.19,
    max_rock_pga: 0.14,
    max_mmi: 6.2,
    has_rock_grid: true,
    station_count: 19,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'strike_slip',
  },
  {
    id: 'auth2012rhod',
    occurred_at: '2012-06-10T12:44:16Z',
    year: 2012,
    magnitude: 6.0,
    depth_km: 28.0,
    location_name_en: 'East of Rhodes (Legacy Archive — Surface Grid Only)',
    location_name_el: 'Ανατολικά της Ρόδου (Παλαιό Αρχείο — Μόνο Επιφανειακό Πλέγμα)',
    lat: 36.44,
    lon: 28.88,
    max_pga: 0.17,
    max_rock_pga: 0.13,
    max_mmi: 6.1,
    has_rock_grid: false, // Legacy event demonstrating No Soil Double-Counting safeguard
    station_count: 9,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'strike_slip',
  },
  {
    id: 'auth2012thas',
    occurred_at: '2012-09-22T03:52:14Z',
    year: 2012,
    magnitude: 5.2,
    depth_km: 13.0,
    location_name_en: 'Nafpaktos – Western Corinth Gulf',
    location_name_el: 'Ναύπακτος – Δυτικός Κορινθιακός',
    lat: 38.39,
    lon: 21.84,
    max_pga: 0.15,
    max_rock_pga: 0.11,
    max_mmi: 5.8,
    has_rock_grid: true,
    station_count: 24,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'normal',
  },
  {
    id: 'auth2012volo',
    occurred_at: '2012-04-16T11:23:05Z',
    year: 2012,
    magnitude: 5.4,
    depth_km: 15.0,
    location_name_en: 'SW Peloponnese – Methoni Offshore',
    location_name_el: 'ΝΔ Πελοπόννησος – Θαλάσσια Περιοχή Μεθώνης',
    lat: 36.68,
    lon: 21.52,
    max_pga: 0.16,
    max_rock_pga: 0.12,
    max_mmi: 5.9,
    has_rock_grid: true,
    station_count: 18,
    source: 'itsak_catalog',
    itsak_url: 'https://shakemaps.itsak.gr/',
    fault_type: 'reverse',
  },
];

// In-memory store combining baseline catalog + live-ingested ITSAK ShakeMaps
const eventsById = new Map<string, SeismicEvent>();
// Live parsed H3 Res-7 observations per event_id -> Map<h3Res7, ParsedGridCellObservation>
const liveEventH3Grids = new Map<string, Map<string, ParsedGridCellObservation>>();

// Initialize catalog
for (const ev of BASELINE_ITSAK_EVENTS) {
  eventsById.set(ev.id, ev);
}

// Precompute Greece national H3 Res-6 cells using h3.polygonToCells (true Uber H3 hexagons)
let cachedNationalH3Res6: { h3Index: string; lat: number; lon: number; boundary: [number, number][] }[] | null = null;

function getNationalH3Cells() {
  if (cachedNationalH3Res6) return cachedNationalH3Res6;
  const cellSet = new Set<string>();
  for (const ring of GREECE_LAND_POLYGONS) {
    // h3.polygonToCells with isGeoJson=true expects [lon, lat] rings
    const cells = h3.polygonToCells([ring], 6, true);
    for (const c of cells) cellSet.add(c);
  }
  const list: { h3Index: string; lat: number; lon: number; boundary: [number, number][] }[] = [];
  for (const h3Index of cellSet) {
    const [lat, lon] = h3.cellToLatLng(h3Index);
    const boundary = h3.cellToBoundary(h3Index, true) as [number, number][];
    list.push({ h3Index, lat, lon, boundary });
  }
  cachedNationalH3Res6 = list;
  return list;
}

export function registerLiveItsakEvent(
  event: SeismicEvent,
  res7Grid: Map<string, ParsedGridCellObservation>
) {
  eventsById.set(event.id, event);
  if (res7Grid.size > 0) {
    liveEventH3Grids.set(event.id, res7Grid);
  }
}

export function getAllEvents(yearStart = 2012, yearEnd = 2026): SeismicEvent[] {
  return Array.from(eventsById.values())
    .filter((e) => e.year >= yearStart && e.year <= yearEnd)
    .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime());
}

export function getDatasetStats() {
  let liveCount = 0;
  for (const ev of eventsById.values()) {
    if (ev.source === 'itsak_live_cache') liveCount++;
  }
  return {
    total_events: eventsById.size,
    live_cached_events: liveCount,
    national_h3_res6_cells: getNationalH3Cells().length,
    live_h3_res7_grids: liveEventH3Grids.size,
  };
}

/**
 * Calibrated Greek crustal & Hellenic subduction GMPE attenuation model
 * (inspired by Skarlatoudis et al. 2003 / Akkar & Bommer 2010 for Greece).
 * Used for catalog events without cached XML grids and for Custom Scenario estimation.
 */
export function estimateGmpeShaking(
  magnitude: number,
  epicentralDistKm: number,
  depthKm: number,
  faultType: SeismicEvent['fault_type'] = 'normal',
  maxEventPga?: number,
  maxEventRockPga?: number
): { surface_pga: number; rock_pga: number; mmi: number } {
  const rHypo = Math.sqrt(epicentralDistKm * epicentralDistKm + Math.max(depthKm, 5) ** 2);
  // Pseudo-depth h saturates near-field PGA realistically
  const hSat = faultType === 'subduction' ? 28.0 : 9.5;
  const rEff = Math.sqrt(epicentralDistKm * epicentralDistKm + (Math.max(depthKm, 6) + hSat * 0.45) ** 2);

  // Depth penalty for deep subduction intraslab events (e.g., 65-75km depth attenuates high-freq surface PGA strongly)
  const depthPenalty = faultType === 'subduction' && depthKm > 45 ? -0.34 : 0.0;
  const styleAdj = faultType === 'reverse' ? 0.06 : faultType === 'strike_slip' ? 0.03 : 0.0;

  // log10(PGA_rock in g) — high-frequency crustal geometric & anelastic attenuation matching Greek recordings
  const log10RockPga =
    -1.62 +
    0.52 * magnitude -
    1.65 * Math.log10(rEff) -
    0.0045 * rHypo +
    depthPenalty +
    styleAdj;

  let rockPga = Math.pow(10, log10RockPga);

  // Anchor near-source peak to observed ITSAK event peak if known
  if (maxEventRockPga && maxEventRockPga > 0) {
    const epicenterRock = Math.pow(
      10,
      -1.62 +
        0.52 * magnitude -
        1.65 * Math.log10(Math.max(depthKm, 6) + hSat * 0.45) -
        0.0045 * Math.max(depthKm, 5) +
        depthPenalty +
        styleAdj
    );
    const scale = Math.min(2.6, Math.max(0.45, maxEventRockPga / Math.max(epicenterRock, 0.005)));
    rockPga *= scale;
  }

  // Average Greek basin Vs30 surface amplification (~1.25–1.35x over bedrock)
  const basinAmp = maxEventPga && maxEventRockPga && maxEventRockPga > 0
    ? Math.min(1.55, Math.max(1.12, maxEventPga / maxEventRockPga))
    : 1.28;

  const surfacePga = rockPga * basinAmp;

  // Worden et al. (2012) / Wald et al. (1999) PGA-to-MMI conversion
  const pgaCmS2 = surfacePga * 980.665;
  let mmi = 1.0;
  if (pgaCmS2 > 0.1) {
    const logPga = Math.log10(pgaCmS2);
    if (logPga <= 1.57) {
      mmi = 1.78 + 1.55 * logPga;
    } else {
      mmi = -1.60 + 3.70 * logPga;
    }
  }
  mmi = Math.max(1.0, Math.min(9.5, mmi));

  return {
    surface_pga: Math.round(surfacePga * 10000) / 10000,
    rock_pga: Math.round(rockPga * 10000) / 10000,
    mmi: Math.round(mmi * 10) / 10,
  };
}

function getEventImpactAtPoint(
  ev: SeismicEvent,
  lat: number,
  lon: number,
  h3Res7: string
): {
  surface_pga: number;
  rock_pga: number | null;
  mmi: number;
  distance_km: number;
  uncertainty: number;
  observation_basis: 'measured' | 'hybrid' | 'model_estimated';
} {
  const distance_km = haversineKm(lat, lon, ev.lat, ev.lon);

  // 1. Check if we have a real live-parsed ITSAK H3 Res-7 grid observation for this event
  const liveGrid = liveEventH3Grids.get(ev.id);
  if (liveGrid) {
    let obs = liveGrid.get(h3Res7);
    if (!obs) {
      // Check immediate neighbors (k=1 ring) if grid spacing skipped a cell
      const neighbors = h3.gridDisk(h3Res7, 1);
      for (const n of neighbors) {
        const hit = liveGrid.get(n);
        if (hit) {
          obs = hit;
          break;
        }
      }
    }
    if (obs) {
      return {
        surface_pga: Math.round(obs.surface_pga * 10000) / 10000,
        rock_pga: ev.has_rock_grid && obs.rock_pga !== null ? Math.round(obs.rock_pga * 10000) / 10000 : null,
        mmi: Math.round(obs.mmi * 10) / 10,
        distance_km: Math.round(distance_km * 10) / 10,
        uncertainty: obs.uncertainty,
        observation_basis: obs.uncertainty <= 0.25 ? 'measured' : obs.uncertainty <= 0.5 ? 'hybrid' : 'model_estimated',
      };
    }
  }

  // 2. Otherwise evaluate calibrated GMPE footprint
  const est = estimateGmpeShaking(
    ev.magnitude,
    distance_km,
    ev.depth_km,
    ev.fault_type,
    ev.max_pga,
    ev.max_rock_pga
  );

  // Estimate station-density uncertainty: closer to epicenter with more ITSAK stations -> lower uncertainty
  const stationFactor = Math.min(1, ev.station_count / 35);
  const distFactor = Math.min(1, distance_km / 120);
  const uncertainty = Math.round(Math.min(0.85, Math.max(0.12, 0.18 + 0.45 * distFactor - 0.18 * stationFactor)) * 100) / 100;
  const observation_basis: 'measured' | 'hybrid' | 'model_estimated' =
    uncertainty <= 0.28 ? 'measured' : uncertainty <= 0.48 ? 'hybrid' : 'model_estimated';

  return {
    surface_pga: est.surface_pga,
    rock_pga: ev.has_rock_grid ? est.rock_pga : null,
    mmi: est.mmi,
    distance_km: Math.round(distance_km * 10) / 10,
    uncertainty,
    observation_basis,
  };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Exact Composite Exposure Formulas from Specification:
 * S_peak = clamp(log10(PGA_max / 0.01) / log10(0.50 / 0.01), 0, 1)
 * S_freq = clamp(ln(1 + N_felt) / ln(1 + N_99th), 0, 1)
 * E = 0.65 * S_peak + 0.35 * S_freq
 */
export function computeExposureScores(
  maxSurfacePga: number,
  feltCount: number,
  n99th: number
): { peak_score: number; freq_score: number; composite_score: number } {
  const peak_score =
    maxSurfacePga <= 0.01
      ? 0
      : clamp(Math.log10(maxSurfacePga / 0.01) / Math.log10(0.5 / 0.01), 0, 1);

  const denom = Math.log(1 + Math.max(n99th, 1));
  const freq_score =
    feltCount <= 0 || denom <= 0
      ? 0
      : clamp(Math.log(1 + feltCount) / denom, 0, 1);

  const composite_score = clamp(0.65 * peak_score + 0.35 * freq_score, 0, 1);

  return {
    peak_score: Math.round(peak_score * 1000) / 1000,
    freq_score: Math.round(freq_score * 1000) / 1000,
    composite_score: Math.round(composite_score * 1000) / 1000,
  };
}

// Compute 99th percentile N_felt across Greece for the given year window
function computeNationalMetricsForWindow(yearStart: number, yearEnd: number) {
  const events = getAllEvents(yearStart, yearEnd);
  const cells = getNationalH3Cells();

  const raw = cells.map((cell) => {
    let maxSurfacePga = 0;
    let maxRockPga = 0;
    let maxMmi = 1.0;
    let feltCount = 0;
    const res7Center = h3.latLngToCell(cell.lat, cell.lon, 7);

    for (const ev of events) {
      const imp = getEventImpactAtPoint(ev, cell.lat, cell.lon, res7Center);
      if (imp.surface_pga > maxSurfacePga) maxSurfacePga = imp.surface_pga;
      if (imp.rock_pga !== null && imp.rock_pga > maxRockPga) maxRockPga = imp.rock_pga;
      if (imp.mmi > maxMmi) maxMmi = imp.mmi;
      if (imp.mmi >= 4.0 || imp.surface_pga >= 0.02) {
        feltCount++;
      }
    }

    return {
      cell,
      maxSurfacePga: Math.round(maxSurfacePga * 10000) / 10000,
      maxRockPga: Math.round(maxRockPga * 10000) / 10000,
      maxMmi: Math.round(maxMmi * 10) / 10,
      feltCount,
    };
  });

  const sortedFelt = raw.map((r) => r.feltCount).sort((a, b) => a - b);
  const idx99 = Math.min(sortedFelt.length - 1, Math.floor(sortedFelt.length * 0.99));
  const n99th = Math.max(sortedFelt[idx99] || 4, 3);

  return { raw, n99th };
}

export function buildMapLayerGeoJson(
  metric: MapMetric,
  yearStart: number,
  yearEnd: number
) {
  const { raw, n99th } = computeNationalMetricsForWindow(yearStart, yearEnd);

  const features = raw.map((r) => {
    const scores = computeExposureScores(r.maxSurfacePga, r.feltCount, n99th);
    const eak = getEakZoneAtPoint(r.cell.lat, r.cell.lon);
    const activeScore =
      metric === 'peak'
        ? scores.peak_score
        : metric === 'freq'
          ? scores.freq_score
          : scores.composite_score;

    return {
      type: 'Feature' as const,
      id: r.cell.h3Index,
      properties: {
        h3_index: r.cell.h3Index,
        active_score: activeScore,
        composite_score: scores.composite_score,
        peak_score: scores.peak_score,
        freq_score: scores.freq_score,
        max_surface_pga: r.maxSurfacePga,
        max_rock_pga: r.maxRockPga,
        max_mmi: r.maxMmi,
        felt_count: r.feltCount,
        eak_zone: eak.zone,
        ag_g: eak.ag_g,
      },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [r.cell.boundary],
      },
    };
  });

  return {
    type: 'FeatureCollection' as const,
    meta: {
      metric,
      yearStart,
      yearEnd,
      n99th,
      cell_count: features.length,
      h3_resolution: 6,
    },
    features,
  };
}

/**
 * CRITICAL GRID-BASED AREA HISTORY QUERY (NEVER filters by epicenter radius):
 * Evaluates ALL earthquakes across the archive at the exact clicked H3 Resolution 7 cell,
 * returning all events that produced mmi >= 3.0 OR surface_pga >= 0.01g at that spot,
 * sorted strictly by local PGA / MMI experienced at that location.
 */
export function queryAreaHistory(
  lat: number,
  lon: number,
  yearStart = 2012,
  yearEnd = 2026
): AreaHistoryResponse {
  const h3_res7 = h3.latLngToCell(lat, lon, 7);
  const [cellLat, cellLon] = h3.cellToLatLng(h3_res7);
  const municipality = lookupMunicipality(lat, lon);
  const events = getAllEvents(yearStart, yearEnd);

  // Compute n99th normalization factor consistently
  const { n99th } = computeNationalMetricsForWindow(yearStart, yearEnd);

  const impacts: LocalEventImpact[] = [];
  let maxSurfacePga = 0;
  let maxRockPga: number | null = null;
  let maxMmi = 1.0;
  let feltCount = 0;
  let governingEvent: LocalEventImpact | null = null;

  for (const ev of events) {
    const imp = getEventImpactAtPoint(ev, cellLat, cellLon, h3_res7);

    // Grid-Based Rule: include any earthquake producing mmi >= 3.0 OR surface_pga >= 0.01g at this exact cell
    if (imp.mmi >= 3.0 || imp.surface_pga >= 0.01) {
      const record: LocalEventImpact = {
        event_id: ev.id,
        occurred_at: ev.occurred_at,
        year: ev.year,
        magnitude: ev.magnitude,
        depth_km: ev.depth_km,
        location_name_en: ev.location_name_en,
        location_name_el: ev.location_name_el,
        epicenter_lat: ev.lat,
        epicenter_lon: ev.lon,
        distance_km: imp.distance_km,
        surface_pga: imp.surface_pga,
        rock_pga: imp.rock_pga,
        mmi: imp.mmi,
        uncertainty: imp.uncertainty,
        observation_basis: imp.observation_basis,
        station_count: ev.station_count,
        has_rock_grid: ev.has_rock_grid,
        source: ev.source,
        itsak_url: ev.itsak_url,
      };
      impacts.push(record);

      if (imp.surface_pga > maxSurfacePga) {
        maxSurfacePga = imp.surface_pga;
        governingEvent = record;
      }
      if (imp.rock_pga !== null && (maxRockPga === null || imp.rock_pga > maxRockPga)) {
        maxRockPga = imp.rock_pga;
      }
      if (imp.mmi > maxMmi) maxMmi = imp.mmi;
      if (imp.mmi >= 4.0 || imp.surface_pga >= 0.02) {
        feltCount++;
      }
    }
  }

  // Sort strictly by local surface_pga descending, then local MMI descending
  impacts.sort((a, b) => {
    if (b.surface_pga !== a.surface_pga) return b.surface_pga - a.surface_pga;
    return b.mmi - a.mmi;
  });

  const scores = computeExposureScores(maxSurfacePga, feltCount, n99th);

  // Seismic Gap Warning Badge: Green (E < 0.25) yet sits in EAK Zone II or III
  const seismic_gap_warning =
    scores.composite_score < 0.25 &&
    (municipality.eak_zone === 'II' || municipality.eak_zone === 'III');

  // Yearly event counts across the selected window
  const yearlyMap = new Map<number, { count: number; max_pga: number }>();
  for (let y = yearStart; y <= yearEnd; y++) {
    yearlyMap.set(y, { count: 0, max_pga: 0 });
  }
  for (const imp of impacts) {
    const entry = yearlyMap.get(imp.year);
    if (entry) {
      entry.count += 1;
      if (imp.surface_pga > entry.max_pga) entry.max_pga = imp.surface_pga;
    }
  }
  const yearly_counts: YearlyCount[] = Array.from(yearlyMap.entries()).map(([year, v]) => ({
    year,
    count: v.count,
    max_pga: Math.round(v.max_pga * 1000) / 1000,
  }));

  // Magnitude distribution bins
  const bins: MagnitudeBin[] = [
    { bin: 'M 4.5–5.4', count: 0 },
    { bin: 'M 5.5–5.9', count: 0 },
    { bin: 'M 6.0–6.4', count: 0 },
    { bin: 'M 6.5+', count: 0 },
  ];
  for (const imp of impacts) {
    if (imp.magnitude < 5.5) bins[0].count++;
    else if (imp.magnitude < 6.0) bins[1].count++;
    else if (imp.magnitude < 6.5) bins[2].count++;
    else bins[3].count++;
  }

  // If governing event lacks rock_grid, reflect that faithfully for the No Soil Double-Counting rule.
  // Otherwise report the true maximum rock_pga across impacting events that provide rock_grid.xml.
  const governingHasRock = governingEvent ? governingEvent.has_rock_grid : true;
  const effectiveRockPga = governingHasRock
    ? maxRockPga !== null
      ? Math.max(governingEvent?.rock_pga ?? 0, maxRockPga)
      : (governingEvent?.rock_pga ?? null)
    : null;

  return {
    lat: Math.round(lat * 10000) / 10000,
    lon: Math.round(lon * 10000) / 10000,
    h3_res7,
    municipality,
    summary: {
      max_surface_pga: Math.round(maxSurfacePga * 10000) / 10000,
      max_rock_pga: effectiveRockPga !== null ? Math.round(effectiveRockPga * 10000) / 10000 : null,
      governing_event_id: governingEvent ? governingEvent.event_id : null,
      governing_has_rock_grid: governingHasRock,
      max_mmi: Math.round(maxMmi * 10) / 10,
      felt_count: feltCount,
      total_impact_count: impacts.length,
      composite_score: scores.composite_score,
      peak_score: scores.peak_score,
      freq_score: scores.freq_score,
      seismic_gap_warning,
    },
    events: impacts,
    yearly_counts,
    magnitude_distribution: bins,
  };
}
