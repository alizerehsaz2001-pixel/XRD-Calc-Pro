import React, { useId, useMemo, useState } from 'react';
import { WHResult, WHModelComparisonItem } from '../../types';

/* ============================================================================
   1. EXECUTIVE WORKSTATION EMBLEM (Williamson-Hall Lattice + Regression Motif)
   ============================================================================ */
export const WHWorkstationEmblem: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 48 48"
      className={`${className} shrink-0 select-none`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`whEmbBg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#060a13" />
        </linearGradient>
        <linearGradient id={`whEmbLine-${uid}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="55%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#f43f5e" />
        </linearGradient>
      </defs>
      <rect
        x="1"
        y="1"
        width="46"
        height="46"
        rx="10"
        fill={`url(#whEmbBg-${uid})`}
        stroke="#334155"
        strokeWidth="1.2"
      />
      {/* Subtle coordinate reticle */}
      <path
        d="M10 10 L10 38 L39 38"
        fill="none"
        stroke="#334155"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Size floor dashed reference */}
      <line
        x1="10"
        y1="29"
        x2="38"
        y2="29"
        stroke="#10b981"
        strokeWidth="1.1"
        strokeDasharray="2.5 2"
        strokeOpacity="0.85"
      />
      {/* Strain wedge tint */}
      <polygon
        points="10,29 37,29 37,13"
        fill="#22d3ee"
        fillOpacity="0.14"
      />
      {/* Regression line */}
      <line
        x1="10"
        y1="29"
        x2="38"
        y2="12.5"
        stroke={`url(#whEmbLine-${uid})`}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Intercept node & Bragg reflections */}
      <circle cx="10" cy="29" r="2.7" fill="#10b981" stroke="#060a13" strokeWidth="1" />
      <circle cx="19" cy="24.2" r="2.3" fill="#22d3ee" stroke="#060a13" strokeWidth="0.9" />
      <circle cx="27.5" cy="18.2" r="2.3" fill="#22d3ee" stroke="#060a13" strokeWidth="0.9" />
      <circle cx="35" cy="14.5" r="2.3" fill="#f43f5e" stroke="#060a13" strokeWidth="0.9" />
      {/* Corner alignment ticks */}
      <path d="M5 10 L5 5 L10 5" fill="none" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="1" />
      <path d="M43 38 L43 43 L38 43" fill="none" stroke="#10b981" strokeOpacity="0.45" strokeWidth="1" />
    </svg>
  );
};

/* ============================================================================
   2. HEADER LIVE DECOUPLING OPTICAL STRIP (Mini W-H Locus + Size/Strain Ratio)
   ============================================================================ */
interface WHHeaderDecouplingGraphicProps {
  result: WHResult | null;
  strainModel: string;
  wavelength: number;
  constantK: number;
}

export const WHHeaderDecouplingGraphic: React.FC<WHHeaderDecouplingGraphicProps> = ({
  result,
  strainModel,
  wavelength,
  constantK,
}) => {
  const uid = useId().replace(/:/g, '');

  const summary = useMemo(() => {
    const pts = (result?.pointsExtended || []).filter((p) => !p.isExcluded);
    if (!result || pts.length < 2) {
      return {
        hasData: false,
        mapped: [] as { cx: number; cy: number; excluded: boolean }[],
        lineStart: { x: 8, y: 34 },
        lineEnd: { x: 112, y: 12 },
        floorY: 34,
        sizeSharePct: 50,
        strainSharePct: 50,
        photonKeV: 12.3984 / Math.max(0.1, wavelength),
      };
    }

    const allPts = result.pointsExtended || [];
    const xs = allPts.map((p) => p.x);
    const ys = allPts.map((p) => p.y);
    const minX = Math.min(0, ...xs);
    const maxX = Math.max(0.01, ...xs) * 1.08;
    const minY = Math.min(0, ...ys);
    const yAtMax = result.regression.intercept + result.regression.slope * maxX;
    const maxY = Math.max(0.0005, ...ys, result.regression.intercept, yAtMax) * 1.14;

    const plotL = 8;
    const plotR = 112;
    const plotT = 7;
    const plotB = 41;
    const xOf = (v: number) =>
      plotL + ((v - minX) / Math.max(1e-9, maxX - minX)) * (plotR - plotL);
    const yOf = (v: number) =>
      plotB -
      Math.max(0, Math.min(1, (v - minY) / Math.max(1e-9, maxY - minY))) *
        (plotB - plotT);

    const mapped = allPts.map((p) => ({
      cx: xOf(p.x),
      cy: yOf(p.y),
      excluded: Boolean(p.isExcluded),
    }));

    const yStart = result.regression.intercept + result.regression.slope * minX;
    const floorY = yOf(Math.max(minY, result.regression.intercept));

    // Estimate broadening share at median peak angle
    const medPeak = pts[Math.floor(pts.length / 2)];
    const thetaRad = ((medPeak?.twoTheta || 45) / 2) * (Math.PI / 180);
    const dNm = result.sizeInterceptNm > 0 && result.sizeInterceptNm < 500 ? result.sizeInterceptNm : 250;
    const betaD = (constantK * wavelength * 0.1) / Math.max(1, dNm * Math.cos(thetaRad));
    const betaEps = 4 * (Math.abs(result.strainPercent) / 100) * Math.tan(thetaRad);
    const total = Math.max(1e-9, betaD + betaEps);
    const sizeSharePct = Math.max(8, Math.min(92, (betaD / total) * 100));

    return {
      hasData: true,
      mapped,
      lineStart: { x: plotL, y: yOf(yStart) },
      lineEnd: { x: plotR, y: yOf(yAtMax) },
      floorY,
      sizeSharePct,
      strainSharePct: 100 - sizeSharePct,
      photonKeV: 12.3984 / Math.max(0.1, wavelength),
    };
  }, [result, wavelength, constantK]);

  return (
    <div className="hidden 2xl:flex items-center gap-3 px-3 py-2 rounded-lg bg-[#060A13] border border-slate-800/90 shrink-0">
      {/* Mini Live Regression Scope */}
      <svg viewBox="0 0 120 48" className="w-[120px] h-[46px] select-none">
        <defs>
          <linearGradient id={`whHdrWedge-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.22" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="112" height="40" rx="3" fill="#0B1120" stroke="#1e293b" strokeWidth="0.9" />
        {/* Baseline */}
        <line
          x1="8"
          y1={summary.floorY}
          x2="112"
          y2={summary.floorY}
          stroke="#10b981"
          strokeWidth="0.9"
          strokeDasharray="2.5 2"
          strokeOpacity="0.7"
        />
        {/* Wedge */}
        <polygon
          points={`${summary.lineStart.x},${summary.floorY} ${summary.lineEnd.x},${summary.floorY} ${summary.lineEnd.x},${summary.lineEnd.y}`}
          fill={`url(#whHdrWedge-${uid})`}
        />
        {/* Regression line */}
        <line
          x1={summary.lineStart.x}
          y1={summary.lineStart.y}
          x2={summary.lineEnd.x}
          y2={summary.lineEnd.y}
          stroke="#f43f5e"
          strokeWidth="1.6"
        />
        {/* Active points */}
        {summary.mapped.map((pt, i) => (
          <circle
            key={i}
            cx={pt.cx}
            cy={pt.cy}
            r={pt.excluded ? 1.8 : 2.3}
            fill={pt.excluded ? '#64748b' : '#22d3ee'}
            stroke="#060A13"
            strokeWidth="0.7"
            opacity={pt.excluded ? 0.5 : 1}
          />
        ))}
      </svg>

      {/* Size vs Microstrain Partition Micro-Readout */}
      <div className="w-[144px] font-mono tabular-nums space-y-1.5">
        <div className="flex items-center justify-between text-[9.5px] text-slate-400">
          <span className="text-slate-300 font-semibold">{strainModel}</span>
          <span className="text-cyan-300">{summary.photonKeV.toFixed(2)} keV</span>
        </div>
        <div className="h-1.5 w-full rounded-xs overflow-hidden flex bg-slate-800">
          <div
            className="h-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${summary.sizeSharePct}%` }}
            title={`Size broadening share ≈ ${summary.sizeSharePct.toFixed(0)}%`}
          />
          <div
            className="h-full bg-cyan-400 transition-all duration-300"
            style={{ width: `${summary.strainSharePct}%` }}
            title={`Microstrain broadening share ≈ ${summary.strainSharePct.toFixed(0)}%`}
          />
        </div>
        <div className="flex items-center justify-between text-[9px] text-slate-400">
          <span className="text-emerald-400">Size {summary.sizeSharePct.toFixed(0)}%</span>
          <span className="text-cyan-300">Strain {summary.strainSharePct.toFixed(0)}%</span>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. EXECUTIVE KPI MICRO-VISUALIZATIONS
   ============================================================================ */

/** Card 1: Log-scale Size Bias Comparator (Apparent Scherrer vs True Decoupled D_WH) */
export const KpiSizeBiasBar: React.FC<{
  sizeWhNm: number;
  apparentNm: number;
}> = ({ sizeWhNm, apparentNm }) => {
  const mapLog = (nm: number) => {
    const clamped = Math.max(2, Math.min(250, nm > 0 ? nm : 250));
    const pct = (Math.log10(clamped) - Math.log10(2)) / (Math.log10(250) - Math.log10(2));
    return Math.max(2, Math.min(98, pct * 100));
  };
  const whPct = mapLog(sizeWhNm > 0 && sizeWhNm < 500 ? sizeWhNm : 250);
  const appPct = apparentNm > 0 ? mapLog(apparentNm) : whPct;
  const leftEdge = Math.min(whPct, appPct);
  const spanWidth = Math.abs(whPct - appPct);

  return (
    <div className="mt-2 space-y-1">
      <div className="relative h-2 rounded-xs bg-slate-200 dark:bg-slate-800/90 overflow-visible">
        {/* Optimal 10-100 nm zone */}
        <div
          className="absolute top-0 bottom-0 bg-emerald-500/15 dark:bg-emerald-500/18"
          style={{ left: `${mapLog(10)}%`, width: `${mapLog(100) - mapLog(10)}%` }}
        />
        {/* Bias correction connector */}
        {apparentNm > 0 && spanWidth > 1 && (
          <div
            className="absolute top-0.5 bottom-0.5 bg-amber-400/70 dark:bg-amber-400/60"
            style={{ left: `${leftEdge}%`, width: `${spanWidth}%` }}
          />
        )}
        {/* Apparent Scherrer marker */}
        {apparentNm > 0 && (
          <div
            className="absolute -top-0.5 w-1.5 h-3 rounded-xs bg-amber-500 -translate-x-1/2"
            style={{ left: `${appPct}%` }}
            title={`Apparent Scherrer ⟨D⟩ = ${apparentNm.toFixed(1)} nm`}
          />
        )}
        {/* True W-H marker */}
        <div
          className="absolute -top-0.5 w-2 h-3 rounded-xs bg-emerald-500 dark:bg-emerald-400 -translate-x-1/2 shadow-xs"
          style={{ left: `${whPct}%` }}
          title={`True Decoupled D_WH = ${sizeWhNm.toFixed(1)} nm`}
        />
      </div>
      <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 dark:text-slate-400">
        <span>2nm</span>
        <span>Apparent → True D</span>
        <span>250nm</span>
      </div>
    </div>
  );
};

/** Card 2: Microstrain Slope Vector Glyph */
export const KpiStrainSlopeGlyph: React.FC<{
  strainPercent: number;
  slope: number;
  isInvertedModel: boolean;
}> = ({ strainPercent, slope, isInvertedModel }) => {
  const isNeg = !isInvertedModel && slope < 0;
  const mag = Math.min(1, Math.abs(strainPercent) / 0.5);
  const y2 = isNeg ? 11 + mag * 8 : 11 - mag * 8;
  const strokeColor = isNeg ? '#f59e0b' : Math.abs(strainPercent) < 0.04 ? '#10b981' : '#06b6d4';

  return (
    <svg viewBox="0 0 88 22" className="w-[88px] h-[22px] shrink-0 select-none" aria-hidden="true">
      <line x1="4" y1="11" x2="84" y2="11" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" strokeDasharray="2 2" />
      <polygon
        points={`10,11 78,11 78,${y2.toFixed(1)}`}
        fill={strokeColor}
        fillOpacity="0.16"
      />
      <line x1="10" y1="11" x2="78" y2={y2.toFixed(1)} stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
      <circle cx="10" cy="11" r="2.2" fill={strokeColor} />
      <circle cx="78" cy={y2} r="2.4" fill={strokeColor} />
    </svg>
  );
};

/** Card 3: Precision Semicircular R² Gauge */
export const KpiRSquaredArcGauge: React.FC<{ rSquared: number }> = ({ rSquared }) => {
  const clamped = Math.max(0, Math.min(1, rSquared || 0));
  const r = 16;
  const halfCirc = Math.PI * r;
  const dashOffset = halfCirc * (1 - clamped);
  const stroke = clamped >= 0.92 ? '#10b981' : clamped >= 0.8 ? '#06b6d4' : '#f59e0b';

  return (
    <svg viewBox="0 0 44 24" className="w-[44px] h-[24px] shrink-0 select-none" aria-hidden="true">
      <path
        d="M 6 20 A 16 16 0 0 1 38 20"
        fill="none"
        stroke="currentColor"
        className="text-slate-200 dark:text-slate-800"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M 6 20 A 16 16 0 0 1 38 20"
        fill="none"
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray={halfCirc}
        strokeDashoffset={dashOffset}
      />
      {/* 0.92 nominal threshold tick */}
      <circle cx="37.4" cy="16.1" r="1.3" fill="#10b981" />
    </svg>
  );
};

/** Card 4: Nanoscale Edge-Dislocation Density Mesh */
export const KpiDislocationDensityMesh: React.FC<{ rho10_14: number }> = ({ rho10_14 }) => {
  // Map dislocation density (0.05 to 25 × 10^14 m^-2) to 1..10 plotted core glyphs
  const count = Math.max(
    1,
    Math.min(10, Math.round(Math.log10(Math.max(0.05, rho10_14) * 20) * 3.4))
  );
  const positions = [
    [10, 7], [26, 15], [44, 8], [62, 16], [78, 7],
    [18, 17], [36, 15], [53, 7], [70, 14], [83, 16],
  ];

  return (
    <svg viewBox="0 0 92 22" className="w-[92px] h-[22px] shrink-0 select-none" aria-hidden="true">
      <rect
        x="0.5"
        y="0.5"
        width="91"
        height="21"
        rx="3"
        fill="none"
        stroke="currentColor"
        className="text-slate-200 dark:text-slate-800"
        strokeWidth="1"
      />
      <line x1="2" y1="11" x2="90" y2="11" stroke="currentColor" className="text-slate-200 dark:text-slate-800/80" strokeWidth="0.7" />
      {positions.slice(0, count).map(([x, y], i) => (
        <g key={i} transform={`translate(${x}, ${y})`}>
          {/* Edge dislocation inverted-T glyph (⊥) */}
          <line x1="-3.2" y1="2.5" x2="3.2" y2="2.5" stroke="#f43f5e" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="0" y1="2.5" x2="0" y2="-2.5" stroke="#f43f5e" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
};

/** Card 5: Stored Elastic Energy & Stiffness Bar */
export const KpiElasticEnergyBar: React.FC<{
  stressMPa?: number;
  youngsModulusGPa: number;
}> = ({ stressMPa, youngsModulusGPa }) => {
  const stressPct =
    stressMPa !== undefined ? Math.max(4, Math.min(100, (Math.abs(stressMPa) / 600) * 100)) : 0;
  const modulusPct = Math.max(5, Math.min(100, (youngsModulusGPa / 400) * 100));

  return (
    <div className="mt-2 space-y-1">
      <div className="h-1.5 w-full rounded-xs bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-amber-500 dark:bg-amber-400 transition-all duration-300"
          style={{ width: `${stressMPa !== undefined ? stressPct : modulusPct}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 dark:text-slate-400">
        <span>{stressMPa !== undefined ? '0 MPa' : '0 GPa'}</span>
        <span>{stressMPa !== undefined ? 'Elastic Stress' : 'Modulus E₀'}</span>
        <span>{stressMPa !== undefined ? '600+' : '400'}</span>
      </div>
    </div>
  );
};

/* ============================================================================
   4. 8-MODEL VISUAL COMPARISON STRIP (Tab 02: Multi-Model Matrix)
   ============================================================================ */
interface WHModelMatrixCompareStripProps {
  comparisons: WHModelComparisonItem[];
  activeModel: string;
  onSelectModel: (modelName: string) => void;
}

export const WHModelMatrixCompareStrip: React.FC<WHModelMatrixCompareStripProps> = ({
  comparisons,
  activeModel,
  onSelectModel,
}) => {
  const [hovered, setHovered] = useState<string | null>(null);
  if (!comparisons || comparisons.length === 0) return null;

  return (
    <div className="rounded-lg bg-[#060A13] border border-slate-800/90 p-3.5 mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-[10px] font-mono">
        <span className="text-slate-300 font-semibold">
          8-Model Linearity (R²) &amp; Size–Strain Convergence Spectrum
        </span>
        <span className="text-slate-400">
          Click any model bar to switch solver immediately
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 font-mono tabular-nums">
        {comparisons.map((m) => {
          const isActive = activeModel === m.modelName;
          const isHov = hovered === m.modelName;
          const r2 = Math.max(0, Math.min(1, m.rSquared));
          const barH = Math.max(8, Math.round(r2 * 56));
          const barColor = m.isBestFit
            ? '#34d399'
            : isActive
              ? '#22d3ee'
              : r2 >= 0.85
                ? '#38bdf8'
                : '#f59e0b';

          return (
            <button
              key={m.modelName}
              type="button"
              onClick={() => onSelectModel(m.modelName)}
              onMouseEnter={() => setHovered(m.modelName)}
              onMouseLeave={() => setHovered(null)}
              className={`p-2 rounded-md border text-left transition-all cursor-pointer flex flex-col justify-between ${
                isActive
                  ? 'bg-cyan-500/15 border-cyan-400/70'
                  : isHov
                    ? 'bg-slate-900 border-slate-600'
                    : 'bg-[#0B1120] border-slate-800/90'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[9.5px]">
                <span className={`font-bold truncate ${isActive ? 'text-white' : 'text-slate-300'}`}>
                  {m.modelName === 'Halder-Wagner'
                    ? 'H–W'
                    : m.modelName === 'Monshi-Scherrer'
                      ? 'Monshi'
                      : m.modelName}
                </span>
                {m.isBestFit && <span className="text-emerald-400 text-[9px]">★</span>}
              </div>

              {/* Vertical R² Bar Column */}
              <div className="h-[62px] flex items-end justify-center my-1.5 relative">
                {/* 0.92 reference hairline */}
                <div
                  className="absolute left-0 right-0 border-t border-dashed border-emerald-500/35"
                  style={{ bottom: `${Math.round(0.92 * 56)}px` }}
                />
                <div className="w-6 rounded-t-xs bg-slate-800/80 h-[56px] flex items-end overflow-hidden">
                  <div
                    className="w-full rounded-t-xs transition-all duration-300"
                    style={{ height: `${barH}px`, backgroundColor: barColor }}
                  />
                </div>
              </div>

              <div className="text-center space-y-0.5">
                <div className="text-[10px] font-bold text-white">{r2.toFixed(3)}</div>
                <div className="text-[8.5px] text-slate-400 truncate">
                  {m.sizeNm > 0 && m.sizeNm < 500 ? `${m.sizeNm.toFixed(0)}nm` : 'Bulk'} · {m.strainPercent.toFixed(2)}%
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
   5. ANISOTROPIC ELASTICITY POLAR MAP & DISLOCATION WALL SCHEMATIC (Tab 06)
   ============================================================================ */
interface WHAnisotropyPolarGraphicProps {
  result: WHResult | null;
  youngsModulusGPa: number;
  ch00Param: number;
  dislocationQParam: number;
  burgersVectorNm: number;
}

export const WHAnisotropyPolarGraphic: React.FC<WHAnisotropyPolarGraphicProps> = ({
  result,
  youngsModulusGPa,
  ch00Param,
  dislocationQParam,
  burgersVectorNm,
}) => {
  const uid = useId().replace(/:/g, '');

  const polarData = useMemo(() => {
    const cx = 148;
    const cy = 112;
    const maxR = 82;

    // Sample azimuth phi from 0° ([100], H²=0) to 45° ([110], H²=0.25) to 90° ([111], H²=1/3)
    // Mirror across 360° in 4 quadrants for symmetric cubic stereographic rosette
    const steps = 96;
    const contrastPts: string[] = [];
    const modulusPts: string[] = [];

    const maxC = Math.max(0.35, ch00Param * (1 + Math.max(0, -dislocationQParam * 0.34))) * 1.1;
    const activePts = (result?.pointsExtended || []).filter((p) => !p.isExcluded);
    const eVals = activePts.map((p) => p.eHklGPa || youngsModulusGPa);
    const maxE = Math.max(youngsModulusGPa * 1.35, ...eVals, 120);

    for (let i = 0; i <= steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      // Fold angle into [0, pi/4] for cubic [100]-[110]-[111] anisotropy proxy
      const fold = Math.abs(Math.sin(2 * ang)); // 0 at [100], 1 at [110]/[111] diagonals
      const h2 = 0.333 * Math.pow(fold, 1.35);
      const cVal = Math.max(0.02, ch00Param * (1 - dislocationQParam * h2));
      const rC = (cVal / maxC) * maxR;
      contrastPts.push(`${(cx + rC * Math.cos(ang)).toFixed(1)},${(cy - rC * Math.sin(ang)).toFixed(1)}`);

      // Approximate cubic E_hkl envelope from Reuss-Voigt cubic anisotropy
      const eEst = youngsModulusGPa * (0.86 + 0.36 * h2);
      const rE = Math.min(maxR, (eEst / maxE) * maxR);
      modulusPts.push(`${(cx + rE * Math.cos(ang)).toFixed(1)},${(cy - rE * Math.sin(ang)).toFixed(1)}`);
    }

    // Plot active reflections along [0, 45°] quadrant mapped by their cubic invariant H²
    const peakNodes = activePts.map((p, idx) => {
      const h2 = p.hSquared ?? 0;
      const frac = Math.min(1, Math.max(0, h2 / 0.3333));
      const ang = frac * (Math.PI / 4); // 0 rad = [100], pi/4 = [111]
      const cVal = p.contrastFactorC ?? Math.max(0.02, ch00Param * (1 - dislocationQParam * h2));
      const rC = Math.min(maxR, (cVal / maxC) * maxR);
      return {
        x: cx + rC * Math.cos(ang),
        y: cy - rC * Math.sin(ang),
        label: p.hkl ? `(${p.hkl.join('')})` : `#${idx + 1}`,
        cVal,
        eVal: p.eHklGPa || youngsModulusGPa,
      };
    });

    const rho = result?.dislocationDensity10_14 || 0;
    const meanSpacingNm = rho > 0 ? 100 / Math.sqrt(rho) : 0;
    const sizeNm =
      result && result.sizeInterceptNm > 0 && result.sizeInterceptNm < 500
        ? result.sizeInterceptNm
        : 60;
    const coresPerDomain = Math.max(2, Math.min(16, Math.round((sizeNm / Math.max(8, meanSpacingNm || 30)) * 3)));

    return {
      cx,
      cy,
      maxR,
      contrastPoly: contrastPts.join(' '),
      modulusPoly: modulusPts.join(' '),
      peakNodes,
      meanSpacingNm,
      sizeNm,
      coresPerDomain,
      rho,
    };
  }, [result, youngsModulusGPa, ch00Param, dislocationQParam]);

  return (
    <div className="rounded-lg bg-[#060A13] border border-slate-800/90 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[10px] font-mono">
        <span className="text-slate-200 font-semibold">
          Directional Contrast Rosette (C_hkl &amp; E_hkl) + Coherent Domain Dislocation Network
        </span>
        <span className="text-slate-400 tabular-nums">
          q = {dislocationQParam.toFixed(2)} · C_h00 = {ch00Param.toFixed(3)} · b = {burgersVectorNm} nm
        </span>
      </div>

      <svg viewBox="0 0 640 220" className="w-full h-auto block select-none font-mono">
        <defs>
          <pattern id={`whAnisoGrid-${uid}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.5" strokeOpacity="0.6" />
          </pattern>
          <radialGradient id={`whCoreGlow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="640" height="220" rx="6" fill={`url(#whAnisoGrid-${uid})`} />

        {/* LEFT PANEL: CUBIC ANISOTROPY POLAR ROSETTE */}
        <g>
          <text x="16" y="18" fill="#94a3b8" fontSize="9" fontWeight="bold">
            A. CUBIC DIRECTIONAL ENVELOPE (E_hkl vs C_hkl)
          </text>

          {/* Concentric rings */}
          {[0.33, 0.66, 1].map((frac, idx) => (
            <circle
              key={idx}
              cx={polarData.cx}
              cy={polarData.cy}
              r={polarData.maxR * frac}
              fill="none"
              stroke="#1e293b"
              strokeWidth="0.9"
              strokeDasharray={frac < 1 ? '2.5 2.5' : undefined}
            />
          ))}

          {/* Crystallographic axes [100], [010], [110] */}
          <line x1={polarData.cx - polarData.maxR - 8} y1={polarData.cy} x2={polarData.cx + polarData.maxR + 8} y2={polarData.cy} stroke="#334155" strokeWidth="0.9" />
          <line x1={polarData.cx} y1={polarData.cy - polarData.maxR - 8} x2={polarData.cx} y2={polarData.cy + polarData.maxR + 8} stroke="#334155" strokeWidth="0.9" />
          <line
            x1={polarData.cx - polarData.maxR * 0.72}
            y1={polarData.cy + polarData.maxR * 0.72}
            x2={polarData.cx + polarData.maxR * 0.72}
            y2={polarData.cy - polarData.maxR * 0.72}
            stroke="#334155"
            strokeWidth="0.8"
            strokeDasharray="2 2"
          />

          <text x={polarData.cx + polarData.maxR + 12} y={polarData.cy + 3} fill="#94a3b8" fontSize="8.5">[100]</text>
          <text x={polarData.cx} y={polarData.cy - polarData.maxR - 10} textAnchor="middle" fill="#94a3b8" fontSize="8.5">[010]</text>
          <text x={polarData.cx + polarData.maxR * 0.76} y={polarData.cy - polarData.maxR * 0.76} fill="#38bdf8" fontSize="8.5">[111]</text>

          {/* Young's Modulus Envelope (Emerald dashed) */}
          <polygon
            points={polarData.modulusPoly}
            fill="#10b981"
            fillOpacity="0.09"
            stroke="#10b981"
            strokeWidth="1.4"
            strokeDasharray="3 2"
          />

          {/* Ungár Contrast Factor Envelope (Cyan solid) */}
          <polygon
            points={polarData.contrastPoly}
            fill="#22d3ee"
            fillOpacity="0.16"
            stroke="#22d3ee"
            strokeWidth="1.8"
          />

          {/* Active Reflections */}
          {polarData.peakNodes.map((pt, idx) => (
            <g key={idx}>
              <circle cx={pt.x} cy={pt.y} r="3.4" fill="#f59e0b" stroke="#060A13" strokeWidth="1" />
              <text
                x={pt.x + 6}
                y={pt.y - 3 + (idx % 2) * 8}
                fill="#fde68a"
                fontSize="8"
                fontWeight="bold"
              >
                {pt.label}
              </text>
            </g>
          ))}

          {/* Legend bottom-left */}
          <g transform="translate(16, 206)">
            <line x1="0" y1="-3" x2="12" y2="-3" stroke="#22d3ee" strokeWidth="1.8" />
            <text x="16" y="0" fill="#94a3b8" fontSize="8">Contrast C_hkl</text>
            <line x1="100" y1="-3" x2="112" y2="-3" stroke="#10b981" strokeWidth="1.4" strokeDasharray="3 2" />
            <text x="116" y="0" fill="#94a3b8" fontSize="8">Stiffness E_hkl</text>
          </g>
        </g>

        {/* Divider */}
        <line x1="316" y1="14" x2="316" y2="206" stroke="#1e293b" strokeWidth="1.1" />

        {/* RIGHT PANEL: COHERENT DOMAIN & DISLOCATION SPACING L_d */}
        <g transform="translate(334, 0)">
          <text x="0" y="18" fill="#94a3b8" fontSize="9" fontWeight="bold">
            B. COHERENT DOMAIN (D_WH) &amp; DISLOCATION SPACING (L_d)
          </text>

          {/* Outer Grain Boundary Hexagonal Domain */}
          <polygon
            points="72,42 222,42 266,112 222,182 72,182 28,112"
            fill="#0B1120"
            stroke="#38bdf8"
            strokeWidth="1.4"
            strokeDasharray="4 2.5"
          />

          {/* Internal Lattice Planes */}
          {[62, 82, 102, 122, 142, 162].map((y, rowIdx) => (
            <line
              key={rowIdx}
              x1={rowIdx === 0 || rowIdx === 5 ? 64 : 44}
              y1={y}
              x2={rowIdx === 0 || rowIdx === 5 ? 230 : 250}
              y2={y}
              stroke="#1e293b"
              strokeWidth="1"
            />
          ))}

          {/* Plotted Edge Dislocation Cores (⊥) distributed inside domain */}
          {Array.from({ length: polarData.coresPerDomain }).map((_, i) => {
            const cols = 4;
            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = 86 + col * 40 + (row % 2) * 14;
            const y = 68 + row * 31;
            if (y > 168) return null;
            return (
              <g key={i} transform={`translate(${x}, ${y})`}>
                <circle r="11" fill={`url(#whCoreGlow-${uid})`} />
                <line x1="-5" y1="3" x2="5" y2="3" stroke="#f43f5e" strokeWidth="1.6" strokeLinecap="round" />
                <line x1="0" y1="3" x2="0" y2="-5" stroke="#f43f5e" strokeWidth="1.6" strokeLinecap="round" />
              </g>
            );
          })}

          {/* L_d Caliper between two adjacent cores */}
          <g transform="translate(86, 68)">
            <line x1="0" y1="-12" x2="40" y2="-12" stroke="#fbbf24" strokeWidth="1.1" />
            <line x1="0" y1="-15" x2="0" y2="-9" stroke="#fbbf24" strokeWidth="1.1" />
            <line x1="40" y1="-15" x2="40" y2="-9" stroke="#fbbf24" strokeWidth="1.1" />
            <text x="20" y="-17" textAnchor="middle" fill="#fde68a" fontSize="8" fontWeight="bold">
              L_d ≈ {polarData.meanSpacingNm > 0 ? `${polarData.meanSpacingNm.toFixed(1)}nm` : '—'}
            </text>
          </g>

          {/* Bottom Domain Caliper */}
          <line x1="28" y1="196" x2="266" y2="196" stroke="#10b981" strokeWidth="1.1" />
          <line x1="28" y1="192" x2="28" y2="200" stroke="#10b981" strokeWidth="1.1" />
          <line x1="266" y1="192" x2="266" y2="200" stroke="#10b981" strokeWidth="1.1" />
          <text x="147" y="210" textAnchor="middle" fill="#34d399" fontSize="8.5" fontWeight="bold">
            D_WH = {polarData.sizeNm.toFixed(1)} nm · ρ_WS = {polarData.rho.toFixed(2)}×10¹⁴ m⁻²
          </text>
        </g>
      </svg>
    </div>
  );
};
