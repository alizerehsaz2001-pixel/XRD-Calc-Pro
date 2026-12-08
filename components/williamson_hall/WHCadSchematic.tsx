import React, { useState, useMemo, useId } from 'react';
import { WHResult } from '../../types';
import { Compass, Atom, CheckCircle2, HelpCircle, ArrowRight } from 'lucide-react';

export type WHStrainModelType =
  | 'UDM'
  | 'USDM'
  | 'UDEDM'
  | 'SSP'
  | 'Halder-Wagner'
  | 'mWH'
  | 'Stephens'
  | 'Monshi-Scherrer';

export interface WHCadSchematicProps {
  result: WHResult | null;
  strainModel: WHStrainModelType;
  onSelectStrainModel: (model: WHStrainModelType) => void;
  wavelength: number;
  constantK: number;
  broadeningModel: 'Gaussian' | 'Lorentzian' | 'Pseudo-Voigt';
  instFwhm: number;
  isDecouplingEnabled: boolean;
  burgersVectorNm: number;
  youngsModulusGPa: number;
}

const MODEL_GUIDE: {
  id: WHStrainModelType;
  code: string;
  shortName: string;
  fullName: string;
  xLabel: string;
  yLabel: string;
  whenToUse: string;
  physicsPlainEnglish: string;
}[] = [
  {
    id: 'UDM',
    code: '01',
    shortName: 'UDM (Isotropic)',
    fullName: 'Uniform Deformation Model',
    xLabel: '4·sin(θ)',
    yLabel: 'β·cos(θ)',
    whenToUse: 'Best starting model for isotropic powders and nanoparticles.',
    physicsPlainEnglish:
      'Assumes microstrain ε is uniform in all crystallographic directions (isotropic elasticity).',
  },
  {
    id: 'USDM',
    code: '02',
    shortName: 'USDM (Uniform Stress)',
    fullName: 'Uniform Stress Deformation Model',
    xLabel: '4·sin(θ) / E_hkl',
    yLabel: 'β·cos(θ)',
    whenToUse: 'Use when points scatter in UDM due to direction-dependent stiffness E_hkl.',
    physicsPlainEnglish:
      'Assumes uniform lattice stress σ across planes; softer planes (low E_hkl) strain more.',
  },
  {
    id: 'UDEDM',
    code: '03',
    shortName: 'UDEDM (Energy Density)',
    fullName: 'Uniform Deformation Energy Density',
    xLabel: '4·sin(θ) · √(2/E_hkl)',
    yLabel: 'β·cos(θ)',
    whenToUse:
      'Use for heavily deformed metals/ceramics where stored elastic energy density u is uniform.',
    physicsPlainEnglish: 'Relates microstrain to stored elastic energy density u = ½·ε²·E_hkl.',
  },
  {
    id: 'SSP',
    code: '04',
    shortName: 'SSP (Size–Strain Plot)',
    fullName: 'Size–Strain Plot Method',
    xLabel: 'd² · β*',
    yLabel: '(d · β*)²',
    whenToUse: 'Best when high-angle peaks are noisy or overlapping; weights low/mid-angle peaks.',
    physicsPlainEnglish:
      'Models size broadening as Lorentzian and microstrain as Gaussian for higher R² stability.',
  },
  {
    id: 'Halder-Wagner',
    code: '05',
    shortName: 'Halder–Wagner',
    fullName: 'Halder–Wagner Voigt Parabolic Method',
    xLabel: 'β_HW / (tan θ · sin θ)',
    yLabel: '(β_HW / tan θ)²',
    whenToUse: 'Ideal for symmetric Voigt line profiles in nanocrystalline oxides and alloys.',
    physicsPlainEnglish:
      'Uses parabolic Voigt deconvolution β_HW = β_obs(1 − β_inst²/β_obs²) to decouple D and ε.',
  },
  {
    id: 'mWH',
    code: '06',
    shortName: 'mWH (Ungár Dislocation)',
    fullName: 'Modified W–H (Dislocation Contrast)',
    xLabel: 'K · √C_hkl',
    yLabel: 'ΔK = βcosθ/λ',
    whenToUse:
      'Use when anisotropic strain is caused by screw/edge dislocations (e.g., FCC/BCC metals).',
    physicsPlainEnglish:
      'Scales strain by average dislocation contrast factor C_hkl = C_h00(1 − q·H²).',
  },
  {
    id: 'Stephens',
    code: '07',
    shortName: 'Stephens Tensor',
    fullName: 'Stephens Anisotropic Microstrain',
    xLabel: '4sinθ·√(1+η·H²)',
    yLabel: 'β·cos(θ)',
    whenToUse: 'Use for cubic/tetragonal crystals showing strong (hkl)-dependent broadening.',
    physicsPlainEnglish:
      'Models 4th-rank directional microstrain tensor (S_400, S_220) across Miller indices using invariant H².',
  },
  {
    id: 'Monshi-Scherrer',
    code: '08',
    shortName: 'Monshi–Scherrer',
    fullName: 'Monshi–Scherrer Logarithmic Fit',
    xLabel: 'ln(1 / cos θ)',
    yLabel: 'ln(β_rad)',
    whenToUse: 'Use to verify pure Scherrer size consistency across multiple reflections via log regression.',
    physicsPlainEnglish: 'Log-linearized Scherrer formulation minimizing least-squares error in D.',
  },
];

export const WHCadSchematic: React.FC<WHCadSchematicProps> = ({
  result,
  strainModel,
  onSelectStrainModel,
  wavelength,
  constantK,
  broadeningModel,
  instFwhm,
  isDecouplingEnabled,
  burgersVectorNm,
}) => {
  const uid = useId().replace(/:/g, '');
  const [activeTab, setActiveTab] = useState<'howto' | 'models' | 'lattice'>('howto');
  const [hoveredPtIdx, setHoveredPtIdx] = useState<number | null>(null);

  const activePoints = useMemo(() => {
    return (result?.pointsExtended || []).filter((p) => !p.isExcluded);
  }, [result]);

  const meanApparentScherrerNm = useMemo(() => {
    if (activePoints.length === 0) return 0;
    const valid = activePoints.filter(
      (p) => p.singlePeakSizeNm > 0 && p.singlePeakSizeNm < 1000
    );
    if (valid.length === 0) return 0;
    return valid.reduce((s, p) => s + p.singlePeakSizeNm, 0) / valid.length;
  }, [activePoints]);

  const bestFitModel = useMemo(() => {
    if (!result?.modelComparisons || result.modelComparisons.length === 0) return null;
    return result.modelComparisons.find((m) => m.isBestFit) || result.modelComparisons[0];
  }, [result]);

  const currentModelInfo = useMemo(() => {
    return MODEL_GUIDE.find((m) => m.id === strainModel) || MODEL_GUIDE[0];
  }, [strainModel]);

  // Physics-driven geometry for Mode 01 live W-H optical decoupling scope
  const livePlot = useMemo(() => {
    const plotW = 355;
    const plotH = 136;
    const topY = 24;
    const baseY = topY + plotH;

    if (!result || !result.pointsExtended || result.pointsExtended.length === 0) {
      return {
        points: [] as {
          cx: number;
          cy: number;
          yFitPx: number;
          hkl: string;
          twoTheta: number;
          x: number;
          y: number;
          residual: number;
          dApp: number;
          excluded: boolean;
        }[],
        yIntPx: 114,
        yEndPx: 42,
        slopeRegime: 'positive' as 'positive' | 'flat' | 'negative',
      };
    }

    const all = result.pointsExtended;
    const xs = all.map((p) => p.x);
    const ys = all.map((p) => p.y);
    const minX = Math.min(0, ...xs);
    const maxX = Math.max(1e-4, ...xs) * 1.1;
    const yInt = result.regression.intercept;
    const yAtMax = yInt + result.regression.slope * maxX;
    const minY = Math.min(0, ...ys, yInt, yAtMax);
    const maxY = Math.max(1e-5, ...ys, yInt, yAtMax) * 1.16;

    const xOf = (v: number) =>
      ((v - minX) / Math.max(1e-9, maxX - minX)) * plotW;
    const yOf = (v: number) =>
      baseY -
      Math.max(0, Math.min(1, (v - minY) / Math.max(1e-9, maxY - minY))) * plotH;

    const points = all.map((p, idx) => {
      const yFit = result.regression.intercept + result.regression.slope * p.x;
      return {
        cx: xOf(p.x),
        cy: yOf(p.y),
        yFitPx: yOf(yFit),
        hkl: p.hkl ? `(${p.hkl.join('')})` : `#${idx + 1}`,
        twoTheta: p.twoTheta,
        x: p.x,
        y: p.y,
        residual: p.residual ?? p.y - yFit,
        dApp: p.singlePeakSizeNm,
        excluded: Boolean(p.isExcluded),
      };
    });

    const isInverted = strainModel === 'SSP' || strainModel === 'Halder-Wagner';
    const slopeRegime: 'positive' | 'flat' | 'negative' =
      !isInverted && result.regression.slope < 0
        ? 'negative'
        : Math.abs(result.strainPercent) < 0.04
          ? 'flat'
          : 'positive';

    return {
      points,
      yIntPx: yOf(yInt + result.regression.slope * minX),
      yEndPx: yOf(yAtMax),
      slopeRegime,
    };
  }, [result, strainModel]);

  const hoveredPoint =
    hoveredPtIdx !== null && livePlot.points[hoveredPtIdx]
      ? livePlot.points[hoveredPtIdx]
      : null;

  // Dynamic microstrain broadening width for Mode 03 Bragg peak visualizer
  const strainBroadenScale = useMemo(() => {
    const eps = Math.abs(result?.strainPercent ?? 0.15);
    return Math.max(1.35, Math.min(2.6, 1.3 + eps * 2.2));
  }, [result]);

  const buildMiniPeakPath = (
    cx: number,
    baseY: number,
    height: number,
    sigma: number
  ) => {
    const pts: string[] = [];
    for (let i = -24; i <= 24; i++) {
      const dx = i * 2.4;
      const u = dx / sigma;
      const val = 0.5 * Math.exp(-Math.LN2 * u * u) + 0.5 / (1 + u * u);
      pts.push(`${(cx + dx).toFixed(1)},${(baseY - val * height).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm dark:shadow-2xl overflow-hidden">
      {/* Header Bar */}
      <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-[#080C15] border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">
              Optical Size–Strain Decoupling Schematic
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              · {currentModelInfo.shortName}
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            Single-peak Scherrer ⟨D<sub>app</sub>⟩ ={' '}
            <strong className="text-amber-700 dark:text-amber-300">
              {meanApparentScherrerNm > 0 ? `${meanApparentScherrerNm.toFixed(1)} nm` : '—'}
            </strong>{' '}
            → Decoupled True Size D<sub>WH</sub> ={' '}
            <strong className="text-emerald-700 dark:text-emerald-300">
              {result && result.sizeInterceptNm > 0 && result.sizeInterceptNm < 500
                ? `${result.sizeInterceptNm.toFixed(2)} nm`
                : 'Bulk (>250 nm)'}
            </strong>{' '}
            · Microstrain ε ={' '}
            <strong className="text-sky-700 dark:text-cyan-300">
              {result ? `${result.strainPercent.toFixed(3)}%` : '—'}
            </strong>
          </p>
        </div>

        {/* 3-Mode Segmented Control */}
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#060911] rounded-lg border border-slate-200 dark:border-slate-800 shrink-0"
          role="tablist"
          aria-label="Williamson-Hall optical schematic modes"
        >
          {[
            { id: 'howto' as const, code: '01.', label: 'Decoupling Scope', icon: HelpCircle },
            { id: 'models' as const, code: '02.', label: '8-Model Selector', icon: Compass },
            { id: 'lattice' as const, code: '03.', label: 'Lattice & Peak Physics', icon: Atom },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-white dark:bg-cyan-500/15 text-slate-900 dark:text-cyan-200 border border-slate-200 dark:border-cyan-500/40 font-semibold shadow-xs'
                    : 'border border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span className="text-[10.5px] opacity-65">{tab.code}</span>
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Schematic Viewport */}
      <div className="p-4 sm:p-5 bg-white dark:bg-[#0B0F19]">
        {/* ==================== MODE 01: LIVE DECOUPLING OPTICAL SCOPE ==================== */}
        {activeTab === 'howto' && (
          <div className="space-y-4">
            {/* 3-Step Clean Editorial Guide */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="bg-slate-50/80 dark:bg-[#080C16] border border-slate-200 dark:border-slate-800 p-3.5 rounded-lg">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    01. Dual Broadening Physics
                  </span>
                  <span className="text-[10.5px] font-mono text-amber-700 dark:text-amber-300">
                    β = β_D + β_ε
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Finite crystallite size (<span className="font-mono text-emerald-700 dark:text-emerald-400">β_D ∝ 1/cosθ</span>) and non-uniform microstrain (<span className="font-mono text-sky-700 dark:text-cyan-300">β_ε ∝ 4ε·tanθ</span>) scale differently with Bragg angle θ.
                </p>
              </div>

              <div className="bg-slate-50/80 dark:bg-[#080C16] border border-slate-200 dark:border-slate-800 p-3.5 rounded-lg">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    02. Linearization by cos(θ)
                  </span>
                  <span className="text-[10.5px] font-mono text-sky-700 dark:text-cyan-300">
                    Y = c + m·X
                  </span>
                </div>
                <div className="mt-1.5 px-2.5 py-1.5 rounded-md bg-white dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-center tabular-nums">
                  <span className="text-amber-700 dark:text-amber-300 font-bold">β·cosθ</span>
                  <span className="text-slate-400"> = </span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">Kλ/D</span>
                  <span className="text-slate-400"> + </span>
                  <span className="text-sky-700 dark:text-cyan-300 font-bold">ε</span>
                  <span className="text-slate-400">·(4sinθ)</span>
                </div>
              </div>

              <div className="bg-slate-50/80 dark:bg-[#080C16] border border-slate-200 dark:border-slate-800 p-3.5 rounded-lg font-mono tabular-nums">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-sans text-xs font-semibold text-slate-900 dark:text-white">
                    03. Live Decoupled Readout
                  </span>
                  <span className="text-[10.5px] text-emerald-700 dark:text-emerald-400">
                    R² {result ? result.regression.rSquared.toFixed(3) : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                  <span>
                    D<sub>WH</sub>{' '}
                    <strong className="text-emerald-700 dark:text-emerald-300">
                      {result && result.sizeInterceptNm > 0 && result.sizeInterceptNm < 500
                        ? `${result.sizeInterceptNm.toFixed(1)} nm`
                        : '>250 nm'}
                    </strong>
                  </span>
                  <span>
                    ε{' '}
                    <strong className="text-sky-700 dark:text-cyan-300">
                      {result ? `${result.strainPercent.toFixed(3)}%` : '—'}
                    </strong>
                  </span>
                  <span>
                    Bias{' '}
                    <strong className="text-amber-700 dark:text-amber-300">
                      {result && meanApparentScherrerNm > 0 && result.sizeInterceptNm > 0 && result.sizeInterceptNm < 500
                        ? `${((result.sizeInterceptNm - meanApparentScherrerNm) / meanApparentScherrerNm * 100 >= 0 ? '+' : '')}${(((result.sizeInterceptNm - meanApparentScherrerNm) / meanApparentScherrerNm) * 100).toFixed(0)}%`
                        : '—'}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Calibrated Dark Optical Scope + Live Diagnosis */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-8 rounded-lg bg-[#060A13] border border-slate-800 p-3 relative">
                <svg
                  viewBox="0 0 720 225"
                  className="w-full h-auto block select-none font-mono"
                  onMouseLeave={() => setHoveredPtIdx(null)}
                >
                  <defs>
                    <pattern
                      id={`whCadGrid-${uid}`}
                      width="24"
                      height="24"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M 24 0 L 0 0 0 24"
                        fill="none"
                        stroke="#1e293b"
                        strokeWidth="0.6"
                        strokeOpacity="0.6"
                      />
                    </pattern>
                    <linearGradient id={`whWedge-${uid}`} x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.06" />
                      <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.22" />
                    </linearGradient>
                  </defs>
                  <rect width="720" height="225" rx="4" fill={`url(#whCadGrid-${uid})`} />

                  {/* Corner Optical Reticles */}
                  <path d="M 8 18 L 8 8 L 18 8" fill="none" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="1.2" />
                  <path d="M 712 207 L 712 217 L 702 217" fill="none" stroke="#10b981" strokeOpacity="0.45" strokeWidth="1.2" />

                  {/* Left Panel: LIVE DATA DECOUPLING SPACE */}
                  <g transform="translate(46, 16)">
                    <text x="0" y="12" fill="#cbd5e1" fontSize="9.5" fontWeight="bold">
                      LIVE LINEARIZED SPACE: {currentModelInfo.yLabel} vs. {currentModelInfo.xLabel}
                    </text>

                    {/* Axes */}
                    <line x1="0" y1="24" x2="0" y2="160" stroke="#475569" strokeWidth="1.3" />
                    <line x1="0" y1="160" x2="358" y2="160" stroke="#475569" strokeWidth="1.3" />

                    {/* Shaded Size Floor Region */}
                    <rect
                      x="0"
                      y={livePlot.yIntPx}
                      width="355"
                      height={Math.max(0, 160 - livePlot.yIntPx)}
                      fill="#10b981"
                      fillOpacity="0.09"
                    />
                    <line
                      x1="0"
                      y1={livePlot.yIntPx}
                      x2="355"
                      y2={livePlot.yIntPx}
                      stroke="#10b981"
                      strokeWidth="1.3"
                      strokeDasharray="4 3"
                    />

                    {/* Shaded Microstrain Wedge */}
                    <polygon
                      points={`0,${livePlot.yIntPx.toFixed(1)} 355,${livePlot.yIntPx.toFixed(1)} 355,${livePlot.yEndPx.toFixed(1)}`}
                      fill={`url(#whWedge-${uid})`}
                    />

                    {/* Live OLS Regression Line */}
                    <line
                      x1="0"
                      y1={livePlot.yIntPx}
                      x2="355"
                      y2={livePlot.yEndPx}
                      stroke="#f43f5e"
                      strokeWidth="2.1"
                    />

                    {/* Intercept Caliper Node */}
                    <circle
                      cx="0"
                      cy={livePlot.yIntPx}
                      r="4.5"
                      fill="#10b981"
                      stroke="#060A13"
                      strokeWidth="1.4"
                    />
                    <text
                      x="8"
                      y={Math.max(34, livePlot.yIntPx - 6)}
                      fill="#34d399"
                      fontSize="8.8"
                      fontWeight="bold"
                    >
                      Intercept c = {result ? result.regression.intercept.toExponential(2) : '—'}
                    </text>

                    {/* Actual Plotted Dataset Reflections with Interactive Hover */}
                    {livePlot.points.map((pt, idx) => {
                      const isHov = hoveredPtIdx === idx;
                      return (
                        <g
                          key={idx}
                          onMouseEnter={() => setHoveredPtIdx(idx)}
                          className="cursor-crosshair"
                          opacity={pt.excluded ? 0.35 : 1}
                        >
                          <circle cx={pt.cx} cy={pt.cy} r="11" fill="transparent" />
                          {!pt.excluded && (
                            <line
                              x1={pt.cx}
                              y1={pt.cy}
                              x2={pt.cx}
                              y2={pt.yFitPx}
                              stroke={isHov ? '#fbbf24' : '#64748b'}
                              strokeWidth={isHov ? '1.4' : '0.9'}
                              strokeDasharray="2 2"
                            />
                          )}
                          {isHov && (
                            <circle
                              cx={pt.cx}
                              cy={pt.cy}
                              r="8"
                              fill="#22d3ee"
                              fillOpacity="0.2"
                              stroke="#22d3ee"
                              strokeWidth="1.1"
                            />
                          )}
                          <circle
                            cx={pt.cx}
                            cy={pt.cy}
                            r={isHov ? 4.4 : 3.5}
                            fill={pt.excluded ? '#64748b' : isHov ? '#fbbf24' : '#22d3ee'}
                            stroke="#060A13"
                            strokeWidth="1.1"
                          />
                          <text
                            x={pt.cx}
                            y={Math.max(32, pt.cy - 8)}
                            textAnchor="middle"
                            fill={isHov ? '#fde68a' : '#cbd5e1'}
                            fontSize="8"
                            fontWeight={isHov ? 'bold' : 'normal'}
                          >
                            {pt.hkl}
                          </text>
                        </g>
                      );
                    })}

                    {/* Live Hover Probe HUD */}
                    {hoveredPoint ? (
                      <g transform="translate(8, 174)">
                        <text x="0" y="10" fill="#fde68a" fontSize="8.8" fontWeight="bold">
                          Probe {hoveredPoint.hkl} ({hoveredPoint.twoTheta.toFixed(2)}°) · X={hoveredPoint.x.toFixed(3)} · Y={hoveredPoint.y.toExponential(2)} · D_app={hoveredPoint.dApp.toFixed(1)} nm
                        </text>
                      </g>
                    ) : (
                      <text x="178" y="184" textAnchor="middle" fill="#94a3b8" fontSize="8.8">
                        X = {currentModelInfo.xLabel} · Hover any reflection to inspect residual
                      </text>
                    )}
                  </g>

                  <line x1="436" y1="16" x2="436" y2="206" stroke="#1e293b" strokeWidth="1.1" />

                  {/* Right Panel: Live-Highlighted Slope Regime Guide */}
                  <g transform="translate(454, 16)">
                    <text x="0" y="12" fill="#cbd5e1" fontSize="9.5" fontWeight="bold">
                      SLOPE REGIME DIAGNOSIS
                    </text>

                    {[
                      {
                        key: 'positive',
                        y: 26,
                        title: '1. Positive Slope (m > 0)',
                        desc: 'Tensile / defect microstrain ε',
                        color: '#34d399',
                        line: { x1: 12, y1: 35, x2: 52, y2: 12, dash: undefined },
                      },
                      {
                        key: 'flat',
                        y: 82,
                        title: '2. Flat Slope (m ≈ 0)',
                        desc: 'Strain-free (D_WH ≈ D_Scherrer)',
                        color: '#38bdf8',
                        line: { x1: 12, y1: 23, x2: 52, y2: 23, dash: undefined },
                      },
                      {
                        key: 'negative',
                        y: 138,
                        title: '3. Negative / Anisotropic',
                        desc: 'Switch to USDM, SSP or mWH',
                        color: '#f59e0b',
                        line: { x1: 12, y1: 12, x2: 52, y2: 35, dash: '3 2' },
                      },
                    ].map((item) => {
                      const active = livePlot.slopeRegime === item.key;
                      return (
                        <g key={item.key} transform={`translate(0, ${item.y})`}>
                          <rect
                            x="0"
                            y="0"
                            width="246"
                            height="46"
                            rx="4"
                            fill={active ? '#0F1A2E' : '#0B0F19'}
                            stroke={active ? item.color : '#1e293b'}
                            strokeWidth={active ? '1.3' : '0.9'}
                          />
                          <line
                            x1={item.line.x1}
                            y1={item.line.y1}
                            x2={item.line.x2}
                            y2={item.line.y2}
                            stroke={item.color}
                            strokeWidth="2.1"
                            strokeDasharray={item.line.dash}
                          />
                          <text x="64" y="19" fill={item.color} fontSize="9.2" fontWeight="bold">
                            {item.title}
                          </text>
                          <text x="64" y="34" fill="#94a3b8" fontSize="8.4">
                            {item.desc}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              </div>

              {/* Right 4 Cols: Automated Fit Diagnosis & Deconvolution Summary */}
              <div className="lg:col-span-4 flex flex-col justify-between gap-3">
                <div className="bg-slate-50/80 dark:bg-[#080C16] border border-slate-200 dark:border-slate-800 p-4 rounded-lg space-y-2.5 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Automated Fit Diagnosis
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      R² ={' '}
                      <strong className="text-slate-900 dark:text-white">
                        {result ? result.regression.rSquared.toFixed(4) : '—'}
                      </strong>
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {result ? (
                      result.regression.slope < 0 &&
                      strainModel !== 'SSP' &&
                      strainModel !== 'Halder-Wagner' ? (
                        <>
                          Your regression slope is{' '}
                          <strong className="text-amber-700 dark:text-amber-300">negative</strong>,
                          indicating compressive lattice relaxation or strong elastic anisotropy across{' '}
                          <span className="font-mono">(hkl)</span> planes. Switching to{' '}
                          <strong>SSP</strong> or <strong>Halder–Wagner</strong> is recommended.
                        </>
                      ) : result.regression.rSquared >= 0.92 ? (
                        <>
                          Strong linear correlation (
                          <strong className="text-emerald-700 dark:text-emerald-300">
                            R² = {result.regression.rSquared.toFixed(3)}
                          </strong>
                          ). The <strong className="text-slate-900 dark:text-white">{strainModel}</strong>{' '}
                          model cleanly separates coherent domain size (
                          <strong className="text-emerald-700 dark:text-emerald-300">
                            {result.sizeInterceptNm.toFixed(1)} nm
                          </strong>
                          ) from lattice microstrain (
                          <strong className="text-sky-700 dark:text-cyan-300">
                            {result.strainPercent.toFixed(3)}%
                          </strong>
                          ).
                        </>
                      ) : (
                        <>
                          Moderate directional scatter (
                          <strong className="text-amber-700 dark:text-amber-300">
                            R² = {result.regression.rSquared.toFixed(3)}
                          </strong>
                          ) under <strong className="text-slate-900 dark:text-white">{strainModel}</strong>.
                          This typically reflects anisotropic Young&apos;s modulus{' '}
                          <span className="font-mono">E_hkl</span> or dislocation contrast{' '}
                          <span className="font-mono">C_hkl</span>.
                        </>
                      )
                    ) : (
                      'Enter at least 2 reflections to diagnose size–strain linearity.'
                    )}
                  </p>

                  {bestFitModel && bestFitModel.modelName !== strainModel && (
                    <button
                      type="button"
                      onClick={() => onSelectStrainModel(bestFitModel.modelName as WHStrainModelType)}
                      className="w-full py-2 px-3 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 border border-emerald-300 dark:border-emerald-500/40 rounded-lg text-emerald-800 dark:text-emerald-300 text-xs font-mono font-semibold flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <span className="truncate">
                        Apply Best Fit: {bestFitModel.modelName} (R²={bestFitModel.rSquared.toFixed(3)})
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 ml-2" />
                    </button>
                  )}
                </div>

                <div className="bg-slate-50/80 dark:bg-[#080C16] border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 rounded-lg text-xs font-mono flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">IRF Deconvolution</span>
                  <strong className="text-amber-700 dark:text-amber-300 truncate">
                    {isDecouplingEnabled ? `${broadeningModel} (β₀=${instFwhm}°)` : 'Bypassed (Raw)'}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== MODE 02: 8-MODEL DECISION MATRIX ==================== */}
        {activeTab === 'models' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>
                Select any model below to switch the Williamson–Hall formalism and compare decoupled{' '}
                <strong className="font-mono text-emerald-700 dark:text-emerald-300">D</strong>,{' '}
                <strong className="font-mono text-sky-700 dark:text-cyan-300">ε</strong>, and{' '}
                <strong className="font-mono text-amber-700 dark:text-amber-300">R²</strong>.
              </span>
              {bestFitModel && (
                <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                  Highest Linearity: {bestFitModel.label} · R² = {bestFitModel.rSquared.toFixed(4)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {MODEL_GUIDE.map((m) => {
                const isSelected = strainModel === m.id;
                const liveComp = result?.modelComparisons?.find((c) => c.modelName === m.id);
                const isBest = liveComp?.isBestFit;
                const r2Pct = liveComp ? Math.max(0, Math.min(100, liveComp.rSquared * 100)) : 0;

                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectStrainModel(m.id)}
                    className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-sky-50/70 dark:bg-cyan-500/10 border-sky-400 dark:border-cyan-500/60'
                        : 'bg-white dark:bg-[#080C16] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5 mb-1">
                        <span className="text-xs font-mono font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          {isSelected && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />
                          )}
                          <span>{m.shortName}</span>
                        </span>
                        {isBest && (
                          <span className="text-[10px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                            ★ Best R²
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug mb-1.5">
                        {m.whenToUse}
                      </p>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug">
                        {m.physicsPlainEnglish}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-800/90 space-y-1.5">
                      <div className="h-1 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isBest ? 'bg-emerald-500' : isSelected ? 'bg-sky-500 dark:bg-cyan-400' : 'bg-slate-400 dark:bg-slate-600'
                          }`}
                          style={{ width: `${r2Pct}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1 font-mono text-[10px] tabular-nums">
                        <div>
                          <span className="text-slate-500 block text-[8.5px]">Size D</span>
                          <strong className="text-emerald-700 dark:text-emerald-300">
                            {liveComp && liveComp.sizeNm > 0 && liveComp.sizeNm < 500
                              ? `${liveComp.sizeNm.toFixed(1)}nm`
                              : 'Bulk'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[8.5px]">Strain ε</span>
                          <strong className="text-sky-700 dark:text-cyan-300">
                            {liveComp ? `${liveComp.strainPercent.toFixed(3)}%` : '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[8.5px]">Fit R²</span>
                          <strong className="text-amber-700 dark:text-amber-300">
                            {liveComp ? liveComp.rSquared.toFixed(3) : '—'}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== MODE 03: ATOMIC LATTICE & BRAGG PEAK CONSEQUENCE ==================== */}
        {activeTab === 'lattice' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8 rounded-lg bg-[#060A13] border border-slate-800 p-3">
              <svg viewBox="0 0 720 238" className="w-full h-auto block select-none font-mono">
                <defs>
                  <pattern
                    id={`whLatGrid-${uid}`}
                    width="24"
                    height="24"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 24 0 L 0 0 0 24"
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth="0.6"
                      strokeOpacity="0.55"
                    />
                  </pattern>
                  <radialGradient id={`whDislocGlow-${uid}`} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.55" />
                    <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width="720" height="238" rx="4" fill={`url(#whLatGrid-${uid})`} />

                {/* 1. UNSTRAINED FINITE DOMAIN */}
                <g transform="translate(18, 16)">
                  <text x="104" y="10" textAnchor="middle" fill="#34d399" fontSize="9.2" fontWeight="bold">
                    01. UNSTRAINED DOMAIN (ε = 0)
                  </text>
                  <rect x="8" y="18" width="192" height="114" rx="4" fill="#0B1120" stroke="#1e293b" />
                  {[0, 1, 2, 3, 4].map((r) => (
                    <g key={r}>
                      <line
                        x1="24"
                        y1={33 + r * 21}
                        x2="184"
                        y2={33 + r * 21}
                        stroke="#10b981"
                        strokeOpacity="0.35"
                        strokeWidth="1"
                      />
                      {[0, 1, 2, 3, 4, 5].map((c) => (
                        <circle key={c} cx={32 + c * 28} cy={33 + r * 21} r="2.9" fill="#34d399" />
                      ))}
                    </g>
                  ))}
                  {/* Synchronized Sharp Peak Inset */}
                  <rect x="8" y="140" width="192" height="54" rx="4" fill="#0B1120" stroke="#1e293b" />
                  <line x1="22" y1="184" x2="186" y2="184" stroke="#334155" strokeWidth="0.9" />
                  <polyline
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="1.8"
                    points={buildMiniPeakPath(104, 184, 34, 8)}
                  />
                  <text x="104" y="208" textAnchor="middle" fill="#cbd5e1" fontSize="8.3">
                    Uniform d₀ → Sharp Peak (Size D Only)
                  </text>
                </g>

                {/* 2. UNIFORM MACROSTRAIN */}
                <g transform="translate(256, 16)">
                  <text x="104" y="10" textAnchor="middle" fill="#fbbf24" fontSize="9.2" fontWeight="bold">
                    02. UNIFORM MACROSTRAIN (+Δd)
                  </text>
                  <rect x="8" y="18" width="192" height="114" rx="4" fill="#0B1120" stroke="#1e293b" />
                  {[0, 1, 2, 3, 4].map((r) => (
                    <g key={r}>
                      <line
                        x1="24"
                        y1={28 + r * 23.5}
                        x2="184"
                        y2={28 + r * 23.5}
                        stroke="#f59e0b"
                        strokeOpacity="0.38"
                        strokeWidth="1"
                      />
                      {[0, 1, 2, 3, 4, 5].map((c) => (
                        <circle key={c} cx={32 + c * 28} cy={28 + r * 23.5} r="2.9" fill="#fbbf24" />
                      ))}
                    </g>
                  ))}
                  {/* Shifted Peak Inset (Dashed reference + Solid shifted) */}
                  <rect x="8" y="140" width="192" height="54" rx="4" fill="#0B1120" stroke="#1e293b" />
                  <line x1="22" y1="184" x2="186" y2="184" stroke="#334155" strokeWidth="0.9" />
                  <polyline
                    fill="none"
                    stroke="#34d399"
                    strokeOpacity="0.45"
                    strokeWidth="1.1"
                    strokeDasharray="2.5 2"
                    points={buildMiniPeakPath(112, 184, 34, 8)}
                  />
                  <polyline
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="1.8"
                    points={buildMiniPeakPath(86, 184, 34, 8)}
                  />
                  <text x="148" y="154" fill="#fbbf24" fontSize="7.8" fontWeight="bold">
                    ← Δ2θ shift
                  </text>
                  <text x="104" y="208" textAnchor="middle" fill="#cbd5e1" fontSize="8.3">
                    Peak Shifts 2θ · Zero Extra Broadening
                  </text>
                </g>

                {/* 3. NON-UNIFORM MICROSTRAIN + DISLOCATION CORE */}
                <g transform="translate(494, 16)">
                  <text x="104" y="10" textAnchor="middle" fill="#38bdf8" fontSize="9.2" fontWeight="bold">
                    03. MICROSTRAIN (±Δd/d₀ · W–H)
                  </text>
                  <rect x="8" y="18" width="192" height="114" rx="4" fill="#0B1120" stroke="#06b6d4" strokeWidth="1.2" />

                  {/* Edge dislocation strain core glow */}
                  <circle cx="104" cy="75" r="24" fill={`url(#whDislocGlow-${uid})`} />

                  {/* Distorted lattice planes & extra half-plane */}
                  {[0, 1, 2, 3, 4].map((r) => {
                    const rowPts = [0, 1, 2, 3, 4, 5].map((c) => {
                      const bend = (r < 2 ? -1 : 1) * Math.exp(-Math.pow((c - 2.5) / 1.8, 2)) * 4.5;
                      const dx = Math.sin(r * 1.15 + c * 0.9) * 3.2;
                      return { x: 32 + c * 28 + dx, y: 33 + r * 21 + bend };
                    });
                    return (
                      <g key={r}>
                        <polyline
                          fill="none"
                          stroke="#38bdf8"
                          strokeOpacity="0.38"
                          strokeWidth="1"
                          points={rowPts.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ')}
                        />
                        {rowPts.map((pt, c) => (
                          <circle key={c} cx={pt.x} cy={pt.y} r="2.8" fill="#38bdf8" />
                        ))}
                      </g>
                    );
                  })}

                  {/* Extra half-plane symbol (⊥) */}
                  <g transform="translate(104, 75)">
                    <line x1="-6" y1="3" x2="6" y2="3" stroke="#f43f5e" strokeWidth="2" strokeLinecap="round" />
                    <line x1="0" y1="3" x2="0" y2="-8" stroke="#f43f5e" strokeWidth="2" strokeLinecap="round" />
                  </g>

                  {/* Broadened Peak Inset responding to live strainPercent */}
                  <rect x="8" y="140" width="192" height="54" rx="4" fill="#0B1120" stroke="#1e293b" />
                  <line x1="22" y1="184" x2="186" y2="184" stroke="#334155" strokeWidth="0.9" />
                  <polyline
                    fill="none"
                    stroke="#34d399"
                    strokeOpacity="0.45"
                    strokeWidth="1.1"
                    strokeDasharray="2.5 2"
                    points={buildMiniPeakPath(104, 184, 34, 8)}
                  />
                  <polyline
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="1.9"
                    points={buildMiniPeakPath(104, 184, 26, 8 * strainBroadenScale)}
                  />
                  <text x="155" y="154" fill="#38bdf8" fontSize="7.8" fontWeight="bold">
                    β_ε=4εtanθ
                  </text>
                  <text x="104" y="208" textAnchor="middle" fill="#38bdf8" fontSize="8.3" fontWeight="bold">
                    Symmetric Broadening (Live ε = {result ? result.strainPercent.toFixed(3) : '—'}%)
                  </text>
                </g>
              </svg>
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-3">
              <div className="bg-slate-50/80 dark:bg-[#080C16] border border-slate-200 dark:border-slate-800 p-4 rounded-lg space-y-2.5 flex-1">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Williamson–Smallman Dislocation Relation
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Williamson–Hall quantifies <strong>Type III non-uniform microstrain</strong> (
                  <span className="font-mono text-sky-700 dark:text-cyan-300">ε = Δd/d₀</span>),
                  where tensile and compressive zones coexist around dislocation cores (
                  <span className="font-mono text-rose-600 dark:text-rose-400">⊥</span>) inside a
                  coherent domain.
                </p>
                <div className="bg-white dark:bg-[#060A13] p-2.5 rounded-md border border-slate-200 dark:border-slate-800 text-center font-mono text-xs text-rose-700 dark:text-rose-300 font-bold tabular-nums">
                  ρ = (2√3·|ε|) / (D·b) ={' '}
                  {result?.dislocationDensity10_14
                    ? `${result.dislocationDensity10_14.toFixed(2)} × 10¹⁴ m⁻²`
                    : '—'}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center justify-between pt-1 tabular-nums">
                  <span>Burgers b = {burgersVectorNm} nm</span>
                  <span>λ = {wavelength} Å · K = {constantK}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
