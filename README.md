# Seismic Greece — ITSAK ShakeMap Exposure & Eurocode 8 Building Simulator

A personal, **non-commercial educational portfolio web application** that ingests historical earthquake ShakeMap data for Greece from **ITSAK-EPPO (`shakemaps.itsak.gr`)**, visualizes composite seismic exposure on an interactive Uber H3 Green-to-Red map, provides localized grid-based earthquake history on click, and estimates structural building behavior using **Eurocode 8 (Type 1)** and **EMS-98 / OASP Rapid Visual Screening** fragility methodology.

---

## Attribution & Licensing (CC BY-NC-ND 4.0)

- **Seismic Data Attribution:** ShakeMap ground-motion archives are produced by the **Institute of Engineering Seismology and Earthquake Engineering (ITSAK-EPPO — `https://shakemaps.itsak.gr`)** and the **Aristotle University of Thessaloniki (AUTH) Seismological Station**.
- **License:** ITSAK ShakeMaps are distributed under **Creative Commons Attribution-NonCommercial-NoDerivatives 4.0 International (CC BY-NC-ND 4.0)**.
- **Non-Commercial & Polite Ingestion Notice:** This project is strictly non-commercial and educational. The live ITSAK ingestion module caches immutable event files locally under `data/cache/{event_id}/`, never re-downloads cached archives, and enforces a strict `0.5s` delay between HTTP requests.
- **Engineering Disclaimer:** The Building Behavior Simulator is a **preliminary educational risk & behavior estimator** inspired by Eurocode 8, OASP Rapid Visual Screening, and EMS-98. It does **not** replace a site inspection or KANEPE (*ΚΑΝ.ΕΠΕ.*) structural assessment by a licensed civil engineer.

---

## System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    Bilingual React + TypeScript Frontend                │
│  MapLibre GL JS (H3 Green→Red + EAK I/II/III) · Recharts · EN | ΕΛ      │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ REST JSON (/api/*)
┌───────────────────────────────▼─────────────────────────────────────────┐
│                    Express + TypeScript Backend (server.ts)             │
│  ├── /api/map-layer        H3 composite exposure GeoJSON (Peak + Freq)  │
│  ├── /api/seismic-zones    Official Greek EAK Hazard Zones (I/II/III)   │
│  ├── /api/area-history     Grid-based H3 Res-7 query (NOT radius!)      │
│  ├── /api/building-assess  EC8 Type 1 Sa(T) + EMS-98 / OASP engine      │
│  └── /api/sync-itsak       Polite ITSAK archive scraper (0.5s + cache)  │
└───────────────┬───────────────────────────────────┬─────────────────────┘
                │                                   │
┌───────────────▼────────────────┐   ┌──────────────▼─────────────────────┐
│   data/cache/{event_id}/       │   │  Uber H3 Spatial Index (h3-js)     │
│   info.json · grid.xml.zip     │   │  Greece Polyfill + Res-7 Lookup    │
│   rock_grid.xml.zip            │   │  Greek Municipalities & EAK Zones  │
└────────────────────────────────┘   └────────────────────────────────────┘
```

---

## Key Scientific & Engineering Safeguards

1. **Composite Seismic Exposure Index ($E \in [0, 1]$):**
   $$E = 0.65 \cdot S_{\text{peak}} + 0.35 \cdot S_{\text{freq}}$$
   - $S_{\text{peak}} = \text{clamp}\left(\frac{\log_{10}(\text{PGA}_{\max} / 0.01)}{\log_{10}(0.50 / 0.01)},\ 0,\ 1\right)$
   - $S_{\text{freq}} = \text{clamp}\left(\frac{\ln(1 + N_{\text{felt}})}{\ln(1 + N_{99\text{th}})},\ 0,\ 1\right)$ (where felt is $\text{MMI} \ge 4.0$ or $\text{PGA} \ge 0.02\text{g}$)
   - Perceptual ramp: `#1a9850` (0.0) → `#91cf60` (0.25) → `#fee08b` (0.50) → `#fc8d59` (0.75) → `#d73027` (1.0).

2. **Anti-Bias "Green Seismic Gap" Safeguard:**
   - Overlays official Greek **EAK 2000 Seismic Hazard Zones** (`I: 0.16g`, `II: 0.24g`, `III: 0.36g`).
   - Automatically displays a prominent **Seismic Gap Warning** whenever a clicked location shows low recent exposure ($E < 0.25$) while sitting inside EAK Zone II or III.

3. **Grid-Based Regional History (Zero Epicenter-Radius Bias):**
   - Queries impacting earthquakes directly at the clicked coordinate's **H3 Resolution 7** cell for events producing $\text{MMI} \ge 3.0$ or $\text{PGA} \ge 0.01\text{g}$ at that exact location, sorted by local shaking intensity.
   - Large offshore earthquakes felt inland are never clipped by arbitrary radius cutoffs, and deep Hellenic Arc subduction earthquakes (65–90 km depth) never outrank shallow damaging crustal earthquakes.

4. **No Soil Double-Counting & Full Eurocode 8 Type 1 Response Spectrum $S_a(T)$:**
   - Historical Max simulations originate strictly from bedrock-normalized `rock_grid.xml`. If `rock_grid.xml` is unavailable for a legacy event, the soil multiplier $S$ is disabled with an explicit explanation.
   - Implements all four branches of EN 1998-1 Table 3.2 Type 1 $S_a(T)$ across Soil Classes A–E so mid-rise buildings accurately receive higher spectral demand on Soil C ($T_C = 0.60\text{s}$) than Soil B ($T_C = 0.50\text{s}$).
   - Flags **Soil-Structure Resonance** ($T \in [T_B, T_C]$ on Soil C/D/E) and **Liquefaction / Nonlinear Ground Failure** (Soil D/E with base PGA $> 0.15\text{g}$).

---

## Local Development & Verification

```bash
npm install
npm run dev          # Starts full-stack Express + Vite server on http://localhost:3000
npx tsx scripts/verify_engine.ts   # Runs EC8 Sa(T), No-Double-Count, and H3 Grid History checks
npm run build        # Production frontend bundle
```
