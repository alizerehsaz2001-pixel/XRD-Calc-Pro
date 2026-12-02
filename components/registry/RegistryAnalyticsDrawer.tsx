import React, { useMemo, useState } from 'react';
import { Layers, Box, Compass, BarChart3, ChevronDown, ChevronUp } from 'lucide-react';
import { useSettings } from '../SettingsContext';
import { getThemeSpec } from '../../utils/themeSystem';

interface RegistryAnalyticsDrawerProps {
  isOpen: boolean;
  onToggle: () => void;
  stats: {
    totalCount: number;
    uniqueElements: number;
    avgDensity: string;
    maxDensity: { val: number; mat: string };
    categoryDistribution: Array<{ name: string; count: number }>;
    systemDistribution: Array<{ name: string; count: number }>;
  };
  materials?: Array<{ density?: number; elasticModulus?: number; name?: string }>;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  selectedCrystalSystem: string;
  onSelectCrystalSystem: (sys: string) => void;
  getCategoryThemeColor: (category: string) => string;
  renderCrystalSystemIcon: (sysName: string, isActive: boolean) => React.ReactNode;
}

const BAR_HEX: Record<string, string> = {
  amber: '#F59E0B',
  blue: '#3B82F6',
  cyan: '#06B6D4',
  fuchsia: '#D946EF',
  rose: '#F43F5E',
  orange: '#F97316',
  yellow: '#EAB308',
  emerald: '#10B981',
  violet: '#8B5CF6',
  purple: '#A855F7',
  teal: '#14B8A6',
  slate: '#64748B',
};

const BAR_CLS: Record<string, string> = {
  amber: 'bg-amber-500',
  blue: 'bg-blue-500',
  cyan: 'bg-cyan-500',
  fuchsia: 'bg-fuchsia-500',
  rose: 'bg-rose-500',
  orange: 'bg-orange-500',
  yellow: 'bg-yellow-500',
  emerald: 'bg-emerald-500',
  violet: 'bg-violet-500',
  purple: 'bg-purple-500',
  teal: 'bg-teal-500',
  slate: 'bg-slate-500',
};

export const RegistryAnalyticsDrawer: React.FC<RegistryAnalyticsDrawerProps> = ({
  isOpen,
  onToggle,
  stats,
  materials = [],
  selectedCategory,
  onSelectCategory,
  selectedCrystalSystem,
  onSelectCrystalSystem,
  getCategoryThemeColor,
  renderCrystalSystemIcon,
}) => {
  const { theme } = useSettings();
  const spec = getThemeSpec(theme);
  const dark = spec.isDark;
  const [hoveredBin, setHoveredBin] = useState<number | null>(null);

  const cardCls = dark
    ? 'bg-slate-900/80 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-xs';
  const mutedText = dark ? 'text-slate-400' : 'text-slate-500';

  // Compute 10-bin density histogram (0..20+ g/cm^3, step 2)
  const densityHist = useMemo(() => {
    const bins = Array.from({ length: 10 }, (_, i) => ({
      lo: i * 2,
      hi: i === 9 ? 25 : (i + 1) * 2,
      label: i === 9 ? '18+' : `${i * 2}–${(i + 1) * 2}`,
      count: 0,
    }));
    let validCount = 0;
    for (const m of materials) {
      const d = Number(m?.density);
      if (Number.isFinite(d) && d > 0) {
        validCount++;
        const idx = Math.min(9, Math.max(0, Math.floor(d / 2)));
        bins[idx].count++;
      }
    }
    const maxCount = Math.max(1, ...bins.map((b) => b.count));
    const meanVal = parseFloat(stats.avgDensity) || 0;
    return { bins, maxCount, validCount, meanVal };
  }, [materials, stats.avgDensity]);

  return (
    <div className={`rounded-xl border transition-colors ${cardCls}`}>
      {/* Compact Always-Visible Summary Toggle Bar */}
      <button
        type="button"
        onClick={onToggle}
        className={`w-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-left cursor-pointer transition-colors rounded-xl ${
          dark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'
        }`}
      >
        <div className="flex items-center gap-2.5 flex-wrap text-xs font-mono">
          <BarChart3 className={`w-4 h-4 shrink-0 ${dark ? 'text-cyan-400' : 'text-indigo-600'}`} />
          <span className="font-bold uppercase tracking-wider">
            Taxonomy &amp; Symmetry Distribution
          </span>
          <span className={`text-[11px] tabular-nums ${mutedText}`}>
            · Mean ρ {stats.avgDensity} g/cm³ · Max {Number(stats.maxDensity.val || 0).toFixed(2)} g/cm³
          </span>
          {selectedCategory !== 'All' && (
            <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
              · Category: {selectedCategory}
            </span>
          )}
          {selectedCrystalSystem !== 'All' && (
            <span className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">
              · System: {selectedCrystalSystem}
            </span>
          )}
        </div>

        <span className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 ${mutedText}`}>
          <span>{isOpen ? 'Hide Analytics' : 'Show Distribution'}</span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </span>
      </button>

      {/* Expandable Interactive Analytics Grid */}
      {isOpen && (
        <div
          className={`p-4 sm:p-5 border-t space-y-5 ${
            dark ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          {/* Proportional Stacked Category Composition Ribbon */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className={`uppercase font-semibold tracking-wider ${mutedText}`}>
                Registry Composition by Taxonomy
              </span>
              <span className={`tabular-nums ${mutedText}`}>
                {stats.totalCount.toLocaleString('en-US')} phases across {stats.categoryDistribution.length} classes
              </span>
            </div>
            <div
              className={`h-2.5 w-full rounded-md overflow-hidden flex gap-px ${
                dark ? 'bg-slate-950' : 'bg-slate-200'
              }`}
            >
              {stats.categoryDistribution.map(({ name, count }) => {
                const pct = (count / Math.max(1, stats.totalCount)) * 100;
                const colorKey = getCategoryThemeColor(name);
                const hex = BAR_HEX[colorKey] || '#64748B';
                const isActive = selectedCategory === name;
                const dimmed = selectedCategory !== 'All' && !isActive;
                return (
                  <button
                    key={`seg-${name}`}
                    type="button"
                    onClick={() => onSelectCategory(isActive ? 'All' : name)}
                    style={{
                      width: `${Math.max(1.2, pct)}%`,
                      backgroundColor: hex,
                      opacity: dimmed ? 0.28 : 1,
                    }}
                    className="h-full transition-opacity cursor-pointer hover:opacity-90"
                    title={`${name}: ${count} phases (${pct.toFixed(1)}%)`}
                    aria-label={`Filter by ${name} (${count} phases)`}
                  />
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Taxonomy Distribution */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Taxonomy Phase Distribution</span>
                  <span className={`text-[10px] font-normal normal-case ${mutedText}`}>(click to filter)</span>
                </h3>
                {selectedCategory !== 'All' && (
                  <button
                    type="button"
                    onClick={() => onSelectCategory('All')}
                    className="text-[10px] font-mono font-semibold text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
                  >
                    Clear Category ×
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[256px] overflow-y-auto pr-1 custom-scrollbar">
                {stats.categoryDistribution.map(({ name, count }) => {
                  const percent = (count / Math.max(1, stats.totalCount)) * 100;
                  const color = getCategoryThemeColor(name);
                  const isActive = selectedCategory === name;
                  const barCls = BAR_CLS[color] || 'bg-slate-500';

                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => onSelectCategory(isActive ? 'All' : name)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? dark
                            ? 'bg-indigo-500/15 border-indigo-400/60'
                            : 'bg-indigo-50 border-indigo-400'
                          : dark
                          ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                          : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex justify-between items-baseline text-[11px] mb-1.5 gap-2">
                        <span className="font-semibold truncate flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-xs shrink-0 ${barCls}`} />
                          <span className="truncate">{name}</span>
                        </span>
                        <span className="font-mono tabular-nums shrink-0">
                          <strong className="text-xs">{count}</strong>
                          <span className={`text-[10px] ml-1 ${mutedText}`}>{percent.toFixed(1)}%</span>
                        </span>
                      </div>
                      <div className={`h-1 w-full rounded-full overflow-hidden ${dark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                        <div
                          className={`h-full rounded-full ${barCls}`}
                          style={{ width: `${Math.max(4, percent)}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Crystal Symmetry Systems + Density Distribution Histogram */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2">
                    <Box className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Crystal Symmetry Systems</span>
                  </h3>
                  {selectedCrystalSystem !== 'All' && (
                    <button
                      type="button"
                      onClick={() => onSelectCrystalSystem('All')}
                      className="text-[10px] font-mono font-semibold text-cyan-600 dark:text-cyan-300 hover:underline cursor-pointer"
                    >
                      Clear System ×
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {stats.systemDistribution.slice(0, 6).map(({ name, count }) => {
                    const percent = ((count / Math.max(1, stats.totalCount)) * 100).toFixed(0);
                    const isSysActive = selectedCrystalSystem.toLowerCase() === name.toLowerCase();
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => onSelectCrystalSystem(isSysActive ? 'All' : name)}
                        className={`p-2.5 rounded-lg border text-left flex flex-col justify-between transition-colors cursor-pointer ${
                          isSysActive
                            ? dark
                              ? 'bg-cyan-500/15 border-cyan-400/60'
                              : 'bg-cyan-50 border-cyan-500'
                            : dark
                            ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                            : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          {renderCrystalSystemIcon(name, isSysActive)}
                          <span className={`text-[10px] font-mono tabular-nums font-semibold ${mutedText}`}>
                            {percent}%
                          </span>
                        </div>
                        <div className="mt-2">
                          <span className="block text-[10px] font-bold uppercase tracking-wider truncate">
                            {name}
                          </span>
                          <div className="font-mono tabular-nums">
                            <span className="text-base font-bold text-cyan-600 dark:text-cyan-400">
                              {count}
                            </span>
                            <span className={`text-[10px] ml-1 ${mutedText}`}>phases</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Density Histogram Graphic + Peak Reference */}
              <div
                className={`p-3 rounded-lg border space-y-2 ${
                  dark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>Density Distribution (ρ)</span>
                  </span>
                  <span className={`tabular-nums ${mutedText}`}>
                    {hoveredBin !== null
                      ? `${densityHist.bins[hoveredBin].label} g/cm³ · ${densityHist.bins[hoveredBin].count} phases`
                      : `μ = ${stats.avgDensity} · Max ${Number(stats.maxDensity.val || 0).toFixed(2)} g/cm³`}
                  </span>
                </div>

                {densityHist.validCount > 0 && (
                  <svg className="w-full h-16 block" viewBox="0 0 300 66">
                    {/* Baseline */}
                    <line x1="6" y1="48" x2="294" y2="48" stroke={spec.tokens.border} strokeWidth="0.9" />
                    {densityHist.bins.map((bin, idx) => {
                      const barW = 24;
                      const gap = 4.8;
                      const x = 8 + idx * (barW + gap);
                      const h = bin.count > 0 ? Math.max(4, (bin.count / densityHist.maxCount) * 38) : 1;
                      const y = 48 - h;
                      const isHov = hoveredBin === idx;
                      return (
                        <g
                          key={bin.label}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredBin(idx)}
                          onMouseLeave={() => setHoveredBin(null)}
                        >
                          <rect
                            x={x}
                            y={y}
                            width={barW}
                            height={h}
                            rx="2"
                            fill={isHov ? spec.tokens.chartCalc : spec.tokens.chartObs}
                            fillOpacity={bin.count > 0 ? (isHov ? 0.95 : 0.72) : 0.18}
                          />
                          {idx % 2 === 0 && (
                            <text
                              x={x + barW / 2}
                              y="60"
                              textAnchor="middle"
                              fill={spec.tokens.textMuted}
                              fontSize="8"
                              fontFamily="ui-monospace, monospace"
                            >
                              {bin.lo}
                            </text>
                          )}
                        </g>
                      );
                    })}
                    {/* Mean vertical reference line */}
                    {densityHist.meanVal > 0 && (() => {
                      const meanX = 8 + Math.min(9.5, densityHist.meanVal / 2) * 28.8;
                      return (
                        <g>
                          <line
                            x1={meanX}
                            y1="6"
                            x2={meanX}
                            y2="48"
                            stroke="#10B981"
                            strokeWidth="1.3"
                            strokeDasharray="2.5,2"
                          />
                          <text
                            x={Math.min(266, meanX + 4)}
                            y="13"
                            fill="#10B981"
                            fontSize="8"
                            fontFamily="ui-monospace, monospace"
                            fontWeight="700"
                          >
                            μ {stats.avgDensity}
                          </text>
                        </g>
                      );
                    })()}
                  </svg>
                )}

                <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/80 text-[10px] font-mono">
                  <span className={`truncate ${mutedText}`} title={stats.maxDensity.mat}>
                    Peak: <strong className={dark ? 'text-slate-200' : 'text-slate-800'}>{stats.maxDensity.mat || 'N/A'}</strong>
                  </span>
                  <span className="tabular-nums shrink-0">
                    <strong className="text-xs">{Number(stats.maxDensity.val || 0).toFixed(2)}</strong>
                    <span className={`ml-1 ${mutedText}`}>g/cm³</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
