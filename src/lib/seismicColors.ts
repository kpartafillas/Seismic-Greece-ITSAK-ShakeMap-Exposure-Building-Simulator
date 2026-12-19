import type { RiskTier } from '../types/seismic';

// Exact Perceptual Green-to-Red Ramp from specification:
// #1a9850 (0.0) -> #91cf60 (0.25) -> #fee08b (0.50) -> #fc8d59 (0.75) -> #d73027 (1.0)
export const EXPOSURE_COLOR_STOPS: [number, string][] = [
  [0.0, '#1a9850'],
  [0.25, '#91cf60'],
  [0.5, '#fee08b'],
  [0.75, '#fc8d59'],
  [1.0, '#d73027'],
];

export const EXPOSURE_GRADIENT_CSS =
  'linear-gradient(90deg, #1a9850 0%, #91cf60 25%, #fee08b 50%, #fc8d59 75%, #d73027 100%)';

export function exposureScoreToHex(score: number): string {
  const s = Math.max(0, Math.min(1, score));
  if (s < 0.25) return '#1a9850';
  if (s < 0.5) return '#66bd63';
  if (s < 0.7) return '#fdae61';
  if (s < 0.85) return '#f46d43';
  return '#d73027';
}

export function mmiToRoman(mmi: number): string {
  const rounded = Math.max(1, Math.min(10, Math.round(mmi)));
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  return romans[rounded - 1] || 'I';
}

export function riskTierStyles(tier: RiskTier): {
  text: string;
  bg: string;
  border: string;
  bar: string;
} {
  switch (tier) {
    case 'low':
      return {
        text: 'text-emerald-800',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
        bar: '#1a9850',
      };
    case 'moderate':
      return {
        text: 'text-amber-800',
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        bar: '#d97706',
      };
    case 'high':
      return {
        text: 'text-orange-800',
        bg: 'bg-orange-50',
        border: 'border-orange-200',
        bar: '#ea580c',
      };
    case 'critical':
      return {
        text: 'text-red-800',
        bg: 'bg-red-50',
        border: 'border-red-200',
        bar: '#d73027',
      };
  }
}

export const EMS98_DAMAGE_COLORS = {
  none: '#1a9850',
  slight: '#91cf60',
  moderate: '#fee08b',
  heavy: '#fc8d59',
  very_heavy: '#d73027',
};
