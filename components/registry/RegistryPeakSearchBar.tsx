import React from 'react';
import { Crosshair, X } from 'lucide-react';
import { useSettings } from '../SettingsContext';
import { isDarkTheme } from '../../utils/themeSystem';

export type PeakSearchMode = 'twoTheta' | 'dSpacing';

interface RegistryPeakSearchBarProps {
  query: string;
  onQueryChange: (val: string) => void;
  mode: PeakSearchMode;
  onModeChange: (mode: PeakSearchMode) => void;
  tolerance: number;
  onToleranceChange: (tol: number) => void;
  wavelength: number;
  matchedCount: number;
  parsedTargets: number[];
}

const EXAMPLE_QUERIES = [
  { label: 'Si (28.44, 47.30)', mode: 'twoTheta' as PeakSearchMode, query: '28.44, 47.30, 56.12' },
  { label: 'α-Quartz (26.64, 20.86)', mode: 'twoTheta' as PeakSearchMode, query: '26.64, 20.86, 50.14' },
  { label: 'Anatase (25.28, 48.05)', mode: 'twoTheta' as PeakSearchMode, query: '25.28, 37.80, 48.05' },
  { label: 'Austenite γ-Fe (43.58, 50.79)', mode: 'twoTheta' as PeakSearchMode, query: '43.58, 50.79, 74.67' },
  { label: 'd-Spacing (3.135, 1.920 Å)', mode: 'dSpacing' as PeakSearchMode, query: '3.135, 1.920, 1.637' },
];

export const RegistryPeakSearchBar: React.FC<RegistryPeakSearchBarProps> = ({
  query,
  onQueryChange,
  mode,
  onModeChange,
  tolerance,
  onToleranceChange,
  wavelength,
  matchedCount,
  parsedTargets,
}) => {
  const { theme } = useSettings();
  const dark = isDarkTheme(theme);

  const surfaceCls = dark
    ? 'bg-slate-950/75 border-cyan-500/30 text-slate-100'
    : 'bg-cyan-50/40 border-cyan-300 text-slate-900';
  const inputCls = dark
    ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-cyan-600';
  const mutedText = dark ? 'text-slate-400' : 'text-slate-600';

  return (
    <div className={`p-3.5 rounded-xl border space-y-3 ${surfaceCls}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crosshair className={`w-4 h-4 ${dark ? 'text-cyan-400' : 'text-cyan-700'}`} />
          <span className="text-xs font-mono font-bold uppercase tracking-wider">
            Hanawalt Bragg Peak Search-Match
          </span>
          <span className={`text-[10px] font-mono ${mutedText}`}>
            (λ = {wavelength.toFixed(4)} Å)
          </span>
        </div>

        {/* Mode Switcher */}
        <div
          className={`inline-flex rounded-lg border p-0.5 text-[10px] font-mono ${
            dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onModeChange('twoTheta');
              if (tolerance < 0.08) onToleranceChange(0.35);
            }}
            className={`px-2.5 py-0.5 rounded font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'twoTheta'
                ? dark
                  ? 'bg-cyan-500/25 text-cyan-200'
                  : 'bg-cyan-700 text-white'
                : mutedText
            }`}
          >
            2θ (°)
          </button>
          <button
            type="button"
            onClick={() => {
              onModeChange('dSpacing');
              if (tolerance > 0.15) onToleranceChange(0.03);
            }}
            className={`px-2.5 py-0.5 rounded font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'dSpacing'
                ? dark
                  ? 'bg-cyan-500/25 text-cyan-200'
                  : 'bg-cyan-700 text-white'
                : mutedText
            }`}
          >
            d-Spacing (Å)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
        <div className="md:col-span-8 relative">
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={
              mode === 'twoTheta'
                ? 'Enter 1–5 observed 2θ peaks, e.g. 28.44, 47.30, 56.12'
                : 'Enter 1–5 observed d-spacings (Å), e.g. 3.135, 1.920, 1.637'
            }
            className={`w-full px-3 py-2 pr-8 rounded-lg border text-xs font-mono font-semibold outline-none transition-colors ${inputCls}`}
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
              title="Clear peak search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="md:col-span-4 flex items-center gap-2 font-mono text-[11px]">
          <span className={`shrink-0 font-semibold ${mutedText}`}>
            Tol ±{mode === 'twoTheta' ? `${tolerance.toFixed(2)}°` : `${tolerance.toFixed(3)} Å`}
          </span>
          <input
            type="range"
            min={mode === 'twoTheta' ? 0.1 : 0.005}
            max={mode === 'twoTheta' ? 1.0 : 0.1}
            step={mode === 'twoTheta' ? 0.05 : 0.005}
            value={tolerance}
            onChange={(e) => onToleranceChange(parseFloat(e.target.value))}
            className="flex-1 h-1.5 rounded-lg appearance-none cursor-pointer accent-cyan-600 dark:accent-cyan-400 bg-slate-300 dark:bg-slate-700"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`text-[10px] font-mono uppercase font-semibold ${mutedText}`}>Quick Match:</span>
          {EXAMPLE_QUERIES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                onModeChange(ex.mode);
                onToleranceChange(ex.mode === 'twoTheta' ? 0.35 : 0.03);
                onQueryChange(ex.query);
              }}
              className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold cursor-pointer transition-colors ${
                dark
                  ? 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400 hover:text-cyan-200'
                  : 'bg-white border-slate-300 text-slate-700 hover:border-cyan-600 hover:text-cyan-800'
              }`}
            >
              {ex.label}
            </button>
          ))}
        </div>

        {parsedTargets.length > 0 && (
          <span className="text-[11px] font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {matchedCount} phase{matchedCount === 1 ? '' : 's'} matched ({parsedTargets.length} line
            {parsedTargets.length === 1 ? '' : 's'})
          </span>
        )}
      </div>
    </div>
  );
};
