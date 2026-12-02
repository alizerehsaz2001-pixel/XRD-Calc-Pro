import React, { useMemo, useState } from 'react';
import { Scale, X, ChevronDown, ChevronUp } from 'lucide-react';
import { useSettings } from '../SettingsContext';
import { COLOR_VISION_MODES, getThemeSpec } from '../../utils/themeSystem';
import { ShiftedPeak } from './RegistryDiffractogramPanel';
import { ChemicalFormula, computeUnitCellVolume, formatFixed, toUnicodeFormula } from './formatters';

interface RegistryComparisonPanelProps {
  comparedMaterials: string[];
  materials: any[];
  isExpanded: boolean;
  onToggleExpand: () => void;
  onRemoveMaterial: (name: string) => void;
  onClearAll: () => void;
  wavelength: number;
  fwhm: number;
  getShiftedPeaks: (mat: any, wavelength: number) => ShiftedPeak[];
}

type CompareSpan = '10-90' | '15-65' | '20-80';

export const RegistryComparisonPanel: React.FC<RegistryComparisonPanelProps> = ({
  comparedMaterials,
  materials,
  isExpanded,
  onToggleExpand,
  onRemoveMaterial,
  onClearAll,
  wavelength,
  fwhm,
  getShiftedPeaks,
}) => {
  const { theme, colorVisionMode } = useSettings();
  const spec = getThemeSpec(theme);
  const dark = spec.isDark;

  const [scaleMode, setScaleMode] = useState<'linear' | 'sqrt'>('linear');
  const [layoutMode, setLayoutMode] = useState<'overlay' | 'stacked'>('overlay');
  const [spanMode, setSpanMode] = useState<CompareSpan>('10-90');
  const [hoveredTwoTheta, setHoveredTwoTheta] = useState<number | null>(null);

  const [min2T, max2T] = useMemo(() => {
    if (spanMode === '15-65') return [15, 65];
    if (spanMode === '20-80') return [20, 80];
    return [10, 90];
  }, [spanMode]);

  // 4-phase CVD-safe distinct colors calibrated for light & dark contrast
  const phaseColors = useMemo(() => {
    const cvd = COLOR_VISION_MODES.find((m) => m.id === colorVisionMode);
    if (colorVisionMode !== 'normal' && cvd) {
      return [cvd.swatches[0], cvd.swatches[1], cvd.swatches[2], dark ? '#A78BFA' : '#6D28D9'];
    }
    return dark
      ? ['#22D3EE', '#FBBF24', '#34D399', '#FB7185']
      : ['#0284C7', '#D97706', '#059669', '#E11D48'];
  }, [colorVisionMode, dark]);

  const resolvedMaterials = useMemo(
    () =>
      comparedMaterials.map((name, idx) => {
        const mat = materials.find((m) => m.name === name);
        const peaks = mat ? getShiftedPeaks(mat, wavelength) : [];
        const primaryPeak = peaks.reduce(
          (best, cur) => (cur.intensity > best.intensity ? cur : best),
          peaks[0] || { twoTheta: 0, intensity: 0, dSpacing: 0 }
        );
        const cellVolume = computeUnitCellVolume(mat?.latticeParams);
        return {
          name,
          mat,
          peaks,
          primaryPeak,
          cellVolume,
          color: phaseColors[idx % phaseColors.length],
        };
      }),
    [comparedMaterials, materials, wavelength, getShiftedPeaks, phaseColors]
  );

  // Max bounds for inline comparison micro-bars
  const maxBounds = useMemo(() => {
    const maxDensity = Math.max(1, ...resolvedMaterials.map((r) => Number(r.mat?.density) || 0));
    const maxModulus = Math.max(1, ...resolvedMaterials.map((r) => Number(r.mat?.elasticModulus) || 0));
    const maxVolume = Math.max(1, ...resolvedMaterials.map((r) => r.cellVolume || 0));
    return { maxDensity, maxModulus, maxVolume };
  }, [resolvedMaterials]);

  const transformVal = (v: number) => {
    const c = Math.min(100, Math.max(0, v));
    return scaleMode === 'sqrt' ? (Math.sqrt(c) / 10) * 100 : c;
  };

  // Plot geometry with clean left gutter
  const W = 820;
  const padLeft = layoutMode === 'stacked' ? 88 : 44;
  const padRight = 16;
  const padTop = 20;
  const plotW = W - padLeft - padRight;
  const isStacked = layoutMode === 'stacked';
  const laneH = 54;
  const plotH = isStacked ? Math.max(140, resolvedMaterials.length * laneH + 10) : 164;
  const plotBottom = padTop + plotH;
  const tickStripH = isStacked ? 0 : 24;
  const H = plotBottom + tickStripH + 26;

  const toX = (deg: number) => padLeft + ((deg - min2T) / Math.max(1, max2T - min2T)) * plotW;

  const xTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let deg = Math.ceil(min2T / 10) * 10; deg <= max2T; deg += 10) {
      ticks.push(deg);
    }
    return ticks;
  }, [min2T, max2T]);

  const containerCls = dark
    ? 'bg-slate-900/90 border-slate-700/80 text-slate-100'
    : 'bg-white border-slate-300 text-slate-900 shadow-sm';
  const mutedText = dark ? 'text-slate-400' : 'text-slate-500';
  const rowHover = dark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50';

  if (comparedMaterials.length === 0) return null;

  return (
    <section
      id="comparison-suite-section"
      className={`rounded-2xl border p-5 sm:p-6 transition-colors ${containerCls}`}
    >
      {/* Header */}
      <div
        className={`flex flex-wrap justify-between items-center gap-3 pb-4 border-b ${
          dark ? 'border-slate-800' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
              dark
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                : 'bg-amber-50 border-amber-200 text-amber-700'
            }`}
          >
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight uppercase">
              Phase Comparison Workbench
            </h2>
            <p className={`text-[11px] font-mono tabular-nums ${mutedText}`}>
              {comparedMaterials.length} / 4 reference phases staged · λ = {wavelength.toFixed(4)} Å · FWHM{' '}
              {fwhm.toFixed(2)}°
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleExpand}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              isExpanded
                ? dark
                  ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                  : 'bg-indigo-600 border-indigo-600 text-white'
                : dark
                ? 'bg-slate-950 border-slate-700 text-slate-200 hover:border-slate-600'
                : 'bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100'
            }`}
          >
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{isExpanded ? 'Collapse Matrix' : 'Expand Comparison'}</span>
          </button>

          <button
            type="button"
            onClick={onClearAll}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              dark
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
            }`}
          >
            Clear All
          </button>
        </div>
      </div>

      {/* Collapsed Quick Phase Controls */}
      {!isExpanded ? (
        <div className="flex flex-wrap items-center gap-2 pt-3">
          {resolvedMaterials.map((item) => (
            <div
              key={item.name}
              className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs font-mono ${
                dark ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: item.color }} />
              <ChemicalFormula formula={item.mat?.formula || item.name} className="font-semibold" />
              <span className={`text-[10px] ${mutedText}`}>({item.name})</span>
              <button
                type="button"
                onClick={() => onRemoveMaterial(item.name)}
                className="text-slate-400 hover:text-rose-500 cursor-pointer"
                title={`Remove ${item.name}`}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6 pt-5">
          {/* Side-by-Side Crystallographic Matrix with Inline Magnitude Bars */}
          <div
            className={`overflow-x-auto rounded-xl border ${
              dark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50/40'
            }`}
          >
            <table className="w-full text-left border-collapse text-xs font-mono min-w-[700px] tabular-nums">
              <thead>
                <tr className={`border-b ${dark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-100/80'}`}>
                  <th className={`py-3 px-4 text-[10px] uppercase tracking-wider font-bold w-44 ${mutedText}`}>
                    Parameter
                  </th>
                  {resolvedMaterials.map((item, idx) => (
                    <th key={item.name} className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="font-sans font-bold text-xs truncate max-w-[150px]" title={item.name}>
                          {item.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveMaterial(item.name)}
                          className={`p-0.5 rounded hover:text-rose-500 cursor-pointer ${mutedText}`}
                          title={`Remove phase #${idx + 1}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={dark ? 'divide-y divide-slate-800/70' : 'divide-y divide-slate-200/70'}>
                <tr className={rowHover}>
                  <td className={`py-2.5 px-4 text-[10px] uppercase font-bold ${mutedText}`}>Formula</td>
                  {resolvedMaterials.map((item) => (
                    <td key={item.name} className="py-2.5 px-4 text-center font-bold text-sm">
                      <ChemicalFormula formula={item.mat?.formula} />
                    </td>
                  ))}
                </tr>
                <tr className={rowHover}>
                  <td className={`py-2.5 px-4 text-[10px] uppercase font-bold ${mutedText}`}>Crystal System</td>
                  {resolvedMaterials.map((item) => (
                    <td key={item.name} className="py-2.5 px-4 text-center font-sans font-semibold">
                      {item.mat?.crystalSystem || '—'}
                    </td>
                  ))}
                </tr>
                <tr className={rowHover}>
                  <td className={`py-2.5 px-4 text-[10px] uppercase font-bold ${mutedText}`}>Space Group</td>
                  {resolvedMaterials.map((item) => (
                    <td key={item.name} className="py-2.5 px-4 text-center font-bold text-indigo-600 dark:text-indigo-300">
                      {item.mat?.spaceGroup || '—'}
                    </td>
                  ))}
                </tr>
                <tr className={rowHover}>
                  <td className={`py-2.5 px-4 text-[10px] uppercase font-bold ${mutedText}`}>I₁₀₀ Primary Peak</td>
                  {resolvedMaterials.map((item) => (
                    <td key={item.name} className="py-2.5 px-4 text-center">
                      {item.primaryPeak.twoTheta > 0 ? (
                        <div>
                          <span className="font-bold">{item.primaryPeak.twoTheta.toFixed(2)}°</span>
                          <span className={`text-[10px] ml-1.5 ${mutedText}`}>
                            d = {item.primaryPeak.dSpacing.toFixed(3)} Å
                          </span>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                </tr>
                <tr className={rowHover}>
                  <td className={`py-2.5 px-4 text-[10px] uppercase font-bold ${mutedText}`}>Density (ρ)</td>
                  {resolvedMaterials.map((item) => {
                    const val = Number(item.mat?.density) || 0;
                    const pct = Math.min(100, (val / maxBounds.maxDensity) * 100);
                    return (
                      <td key={item.name} className="py-2.5 px-4 text-center">
                        {val > 0 ? (
                          <div className="space-y-1 max-w-[140px] mx-auto">
                            <div>
                              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                                {val.toFixed(2)}
                              </span>
                              <span className={`text-[10px] ml-1 ${mutedText}`}>g/cm³</span>
                            </div>
                            <div className={`h-1 rounded-full overflow-hidden ${dark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                              <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: item.color }} />
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr className={rowHover}>
                  <td className={`py-2.5 px-4 text-[10px] uppercase font-bold ${mutedText}`}>Elastic Modulus (E)</td>
                  {resolvedMaterials.map((item) => {
                    const val = Number(item.mat?.elasticModulus) || 0;
                    const pct = Math.min(100, (val / maxBounds.maxModulus) * 100);
                    return (
                      <td key={item.name} className="py-2.5 px-4 text-center">
                        {val > 0 ? (
                          <div className="space-y-1 max-w-[140px] mx-auto">
                            <div>
                              <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                                {val.toFixed(0)}
                              </span>
                              <span className={`text-[10px] ml-1 ${mutedText}`}>GPa</span>
                            </div>
                            <div className={`h-1 rounded-full overflow-hidden ${dark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                              <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: item.color }} />
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr className={rowHover}>
                  <td className={`py-2.5 px-4 text-[10px] uppercase font-bold ${mutedText}`}>Molecular Weight</td>
                  {resolvedMaterials.map((item) => (
                    <td key={item.name} className="py-2.5 px-4 text-center">
                      {item.mat?.molecularWeight ? (
                        <>
                          <span className="font-semibold">{formatFixed(item.mat.molecularWeight, 2)}</span>
                          <span className={`text-[10px] ml-1 ${mutedText}`}>g/mol</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                </tr>
                <tr className={rowHover}>
                  <td className={`py-2.5 px-4 text-[10px] uppercase font-bold ${mutedText}`}>Unit Cell &amp; Volume</td>
                  {resolvedMaterials.map((item) => {
                    const lp = item.mat?.latticeParams;
                    return (
                      <td key={item.name} className="py-2.5 px-4 text-center text-[11px]">
                        {lp ? (
                          <div>
                            <div className="font-semibold">
                              {formatFixed(lp.a, 3)} · {formatFixed(lp.b, 3)} · {formatFixed(lp.c, 3)} Å
                            </div>
                            <div className={`text-[10px] ${mutedText}`}>
                              {formatFixed(lp.alpha, 1)}° / {formatFixed(lp.beta, 1)}° / {formatFixed(lp.gamma, 1)}°
                              {item.cellVolume ? ` · V ${item.cellVolume.toFixed(1)} Å³` : ''}
                            </div>
                          </div>
                        ) : (
                          <span className={mutedText}>Standard PDF</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>

          {/* Comparative Diffractogram Graphic (Overlay & Stacked Waterfall) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider">
                  Comparative Powder Diffractogram
                </h3>

                {/* Overlay vs Stacked Toggle */}
                <div
                  className={`inline-flex rounded-lg border p-0.5 text-[10px] font-mono ${
                    dark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'
                  }`}
                >
                  {(['overlay', 'stacked'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setLayoutMode(m)}
                      className={`px-2 py-0.5 rounded font-semibold capitalize cursor-pointer whitespace-nowrap shrink-0 ${
                        layoutMode === m
                          ? dark
                            ? 'bg-cyan-500/20 text-cyan-200'
                            : 'bg-slate-900 text-white'
                          : mutedText
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {/* Linear vs sqrt(I) */}
                <div
                  className={`inline-flex rounded-lg border p-0.5 text-[10px] font-mono ${
                    dark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'
                  }`}
                >
                  {(['linear', 'sqrt'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setScaleMode(m)}
                      className={`px-2 py-0.5 rounded font-semibold uppercase cursor-pointer whitespace-nowrap shrink-0 ${
                        scaleMode === m
                          ? dark
                            ? 'bg-indigo-500/25 text-indigo-200'
                            : 'bg-indigo-600 text-white'
                          : mutedText
                      }`}
                    >
                      {m === 'sqrt' ? '√I' : 'Linear'}
                    </button>
                  ))}
                </div>

                {/* Window Span */}
                <div
                  className={`inline-flex rounded-lg border p-0.5 text-[10px] font-mono ${
                    dark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'
                  }`}
                >
                  {(['10-90', '15-65', '20-80'] as CompareSpan[]).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpanMode(sp)}
                      className={`px-2 py-0.5 rounded font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        spanMode === sp
                          ? dark
                            ? 'bg-slate-800 text-white'
                            : 'bg-white text-slate-900 shadow-xs'
                          : mutedText
                      }`}
                    >
                      {sp}°
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 font-mono text-[10px]">
                {hoveredTwoTheta !== null && (() => {
                  const sinT = Math.sin((hoveredTwoTheta / 2) * (Math.PI / 180));
                  const d = wavelength / (2 * sinT);
                  const q = (2 * Math.PI) / d;
                  return (
                    <span className="font-bold tabular-nums">
                      2θ {hoveredTwoTheta.toFixed(2)}° · d {d.toFixed(4)} Å · Q {q.toFixed(3)} Å⁻¹
                    </span>
                  );
                })()}
                {resolvedMaterials.map((item) => (
                  <div key={item.name} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: item.color }} />
                    <ChemicalFormula formula={item.mat?.formula || item.name} className="font-semibold" />
                  </div>
                ))}
              </div>
            </div>

            <div
              className="relative w-full rounded-xl border overflow-hidden select-none cursor-crosshair"
              style={{ backgroundColor: spec.tokens.canvas, borderColor: spec.tokens.border }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const svgX = ((e.clientX - rect.left) / rect.width) * W;
                const rel = Math.max(0, Math.min(1, (svgX - padLeft) / plotW));
                setHoveredTwoTheta(min2T + rel * (max2T - min2T));
              }}
              onMouseLeave={() => setHoveredTwoTheta(null)}
            >
              <svg className="w-full block" style={{ height: isStacked ? `${Math.min(340, H)}px` : '246px' }} viewBox={`0 0 ${W} ${H}`}>
                {/* Left Axis Gutter */}
                <rect x="0" y="0" width={padLeft} height={plotBottom} fill={spec.tokens.surface} fillOpacity="0.55" />
                <line x1={padLeft} y1={padTop} x2={padLeft} y2={plotBottom} stroke={spec.tokens.border} strokeWidth="1" />

                {/* Vertical Gridlines */}
                {xTicks.map((deg) => {
                  const x = toX(deg);
                  return (
                    <line
                      key={`cgrid-v-${deg}`}
                      x1={x}
                      y1={padTop}
                      x2={x}
                      y2={plotBottom}
                      stroke={spec.tokens.border}
                      strokeOpacity={dark ? 0.3 : 0.4}
                      strokeWidth="0.85"
                      strokeDasharray="3,3"
                    />
                  );
                })}

                {!isStacked && (
                  <>
                    {[0.25, 0.5, 0.75, 1.0].map((frac, gIdx) => {
                      const y = plotBottom - frac * plotH;
                      return (
                        <g key={`cgrid-h-${gIdx}`}>
                          <line
                            x1={padLeft}
                            y1={y}
                            x2={W - padRight}
                            y2={y}
                            stroke={spec.tokens.border}
                            strokeOpacity={dark ? 0.35 : 0.45}
                            strokeWidth="0.85"
                            strokeDasharray="3,3"
                          />
                          <text
                            x={padLeft - 6}
                            y={y + 3}
                            textAnchor="end"
                            fill={spec.tokens.textMuted}
                            fontSize="8.5"
                            fontFamily="ui-monospace, monospace"
                          >
                            {scaleMode === 'sqrt' ? `${Math.round(frac * frac * 100)}%` : `${Math.round(frac * 100)}%`}
                          </text>
                        </g>
                      );
                    })}

                    {/* Bragg tick strip */}
                    <rect x="0" y={plotBottom} width={W} height={tickStripH} fill={spec.tokens.surfaceAlt} />
                    <line x1="0" y1={plotBottom} x2={W} y2={plotBottom} stroke={spec.tokens.border} strokeWidth="1" />
                    <text
                      x={padLeft - 6}
                      y={plotBottom + 15}
                      textAnchor="end"
                      fill={spec.tokens.textMuted}
                      fontSize="8"
                      fontFamily="ui-monospace, monospace"
                      fontWeight="700"
                    >
                      hkl
                    </text>
                  </>
                )}

                {resolvedMaterials.map((item, idx) => {
                  const steps = 320;
                  const sigma = Math.max(0.04, fwhm / 2.35482);
                  const laneBottom = isStacked ? padTop + (idx + 1) * laneH - 4 : plotBottom;
                  const ampH = isStacked ? laneH - 12 : plotH;

                  let path = '';
                  for (let i = 0; i <= steps; i++) {
                    const twoTheta = min2T + (i / steps) * (max2T - min2T);
                    let intensity = 0;
                    for (const p of item.peaks) {
                      const diff = twoTheta - p.twoTheta;
                      if (Math.abs(diff) < 5) {
                        intensity += p.intensity * Math.exp(-(diff * diff) / (2 * sigma * sigma));
                      }
                    }
                    const baseline = 0.8 * Math.exp(-twoTheta / 38);
                    const finalVal = transformVal(intensity + baseline);
                    const x = padLeft + (i / steps) * plotW;
                    const y = laneBottom - (finalVal / 100) * ampH;
                    const safeY = Number.isFinite(y) ? y : laneBottom;
                    path += (i === 0 ? 'M ' : 'L ') + `${x.toFixed(1)},${safeY.toFixed(1)} `;
                  }

                  return (
                    <g key={item.name}>
                      {isStacked && (
                        <>
                          <line
                            x1={padLeft}
                            y1={laneBottom}
                            x2={W - padRight}
                            y2={laneBottom}
                            stroke={spec.tokens.border}
                            strokeWidth="0.9"
                          />
                          <rect x="8" y={laneBottom - 18} width="6" height="6" rx="1" fill={item.color} />
                          <text
                            x="18"
                            y={laneBottom - 12}
                            fill={spec.tokens.textPrimary}
                            fontSize="9.5"
                            fontFamily="ui-monospace, monospace"
                            fontWeight="700"
                          >
                            {toUnicodeFormula(item.mat?.formula || item.name).slice(0, 10)}
                          </text>
                          <text
                            x="18"
                            y={laneBottom - 2}
                            fill={spec.tokens.textMuted}
                            fontSize="7.8"
                            fontFamily="ui-monospace, monospace"
                          >
                            {item.primaryPeak.twoTheta > 0 ? `I₁₀₀ ${item.primaryPeak.twoTheta.toFixed(1)}°` : ''}
                          </text>
                        </>
                      )}
                      <path
                        d={path}
                        fill="none"
                        stroke={item.color}
                        strokeWidth="1.85"
                        strokeOpacity="0.95"
                        strokeLinejoin="round"
                      />
                      {!isStacked &&
                        item.peaks.map((pk, pIdx) => {
                          const tx = toX(pk.twoTheta);
                          if (tx < padLeft || tx > W - padRight) return null;
                          return (
                            <line
                              key={`ctick-${idx}-${pIdx}`}
                              x1={tx}
                              y1={plotBottom + 3 + idx * 5}
                              x2={tx}
                              y2={plotBottom + 7 + idx * 5}
                              stroke={item.color}
                              strokeWidth="1.8"
                            />
                          );
                        })}
                    </g>
                  );
                })}

                {/* Hover Crosshair */}
                {hoveredTwoTheta !== null && (
                  <line
                    x1={toX(hoveredTwoTheta)}
                    y1={padTop}
                    x2={toX(hoveredTwoTheta)}
                    y2={plotBottom + tickStripH}
                    stroke={spec.tokens.accent}
                    strokeWidth="1"
                    strokeDasharray="2,2"
                  />
                )}

                {/* Bottom Scale */}
                <rect x="0" y={plotBottom + tickStripH} width={W} height="26" fill={spec.tokens.surface} />
                <line
                  x1="0"
                  y1={plotBottom + tickStripH}
                  x2={W}
                  y2={plotBottom + tickStripH}
                  stroke={spec.tokens.border}
                  strokeWidth="1"
                />
                {xTicks.map((deg, idx) => {
                  const x = toX(deg);
                  const anchor = idx === 0 && x < padLeft + 14 ? 'start' : idx === xTicks.length - 1 && x > W - padRight - 14 ? 'end' : 'middle';
                  return (
                    <g key={`cax-${deg}`}>
                      <line
                        x1={x}
                        y1={plotBottom + tickStripH}
                        x2={x}
                        y2={plotBottom + tickStripH + 5}
                        stroke={spec.tokens.textSecondary}
                        strokeWidth="1"
                      />
                      <text
                        x={x}
                        y={plotBottom + tickStripH + 18}
                        textAnchor={anchor}
                        fill={spec.tokens.textSecondary}
                        fontSize="9.5"
                        fontFamily="ui-monospace, monospace"
                        fontWeight="600"
                      >
                        {deg}°{idx === Math.floor(xTicks.length / 2) ? ' 2θ' : ''}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
