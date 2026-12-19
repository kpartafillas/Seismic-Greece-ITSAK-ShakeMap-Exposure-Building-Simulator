import { X } from 'lucide-react';
import type { Locale } from '../types/seismic';
import { getTranslations } from '../messages/translations';

interface MethodologyModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
}

export default function MethodologyModal({ open, locale, onClose }: MethodologyModalProps) {
  if (!open) return null;
  const t = getTranslations(locale);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="methodology-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="methodology-title" className="text-base font-semibold text-slate-900">
            {t.methodology.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            aria-label={t.methodology.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">{t.methodology.s1Title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{t.methodology.s1Body}</p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">{t.methodology.s2Title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{t.methodology.s2Body}</p>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3 font-mono text-[11px] text-slate-800 space-y-1">
              <div>E = 0.65 · S_peak + 0.35 · S_freq</div>
              <div>S_peak = clamp(log10(PGA_max / 0.01) / log10(0.50 / 0.01), 0, 1)</div>
              <div>S_freq = clamp(ln(1 + N_felt) / ln(1 + N_99th), 0, 1)</div>
            </div>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">{t.methodology.s3Title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{t.methodology.s3Body}</p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">{t.methodology.s4Title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{t.methodology.s4Body}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono tabular-nums border border-slate-200 mt-2">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-2.5 py-1.5 text-left border-b border-slate-200">EC8 Soil</th>
                    <th className="px-2.5 py-1.5 text-right border-b border-slate-200">S</th>
                    <th className="px-2.5 py-1.5 text-right border-b border-slate-200">TB (s)</th>
                    <th className="px-2.5 py-1.5 text-right border-b border-slate-200">TC (s)</th>
                    <th className="px-2.5 py-1.5 text-right border-b border-slate-200">TD (s)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  <tr><td className="px-2.5 py-1">A (Rock)</td><td className="px-2.5 py-1 text-right">1.00</td><td className="px-2.5 py-1 text-right">0.15</td><td className="px-2.5 py-1 text-right">0.40</td><td className="px-2.5 py-1 text-right">2.00</td></tr>
                  <tr><td className="px-2.5 py-1">B (Dense/Stiff)</td><td className="px-2.5 py-1 text-right">1.20</td><td className="px-2.5 py-1 text-right">0.15</td><td className="px-2.5 py-1 text-right">0.50</td><td className="px-2.5 py-1 text-right">2.00</td></tr>
                  <tr><td className="px-2.5 py-1">C (Medium/Deep)</td><td className="px-2.5 py-1 text-right">1.15</td><td className="px-2.5 py-1 text-right">0.20</td><td className="px-2.5 py-1 text-right">0.60</td><td className="px-2.5 py-1 text-right">2.00</td></tr>
                  <tr><td className="px-2.5 py-1">D (Soft Clay)</td><td className="px-2.5 py-1 text-right">1.35</td><td className="px-2.5 py-1 text-right">0.20</td><td className="px-2.5 py-1 text-right">0.80</td><td className="px-2.5 py-1 text-right">2.00</td></tr>
                  <tr><td className="px-2.5 py-1">E (Shallow Soft)</td><td className="px-2.5 py-1 text-right">1.40</td><td className="px-2.5 py-1 text-right">0.15</td><td className="px-2.5 py-1 text-right">0.50</td><td className="px-2.5 py-1 text-right">2.00</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
          >
            {t.methodology.close}
          </button>
        </div>
      </div>
    </div>
  );
}
