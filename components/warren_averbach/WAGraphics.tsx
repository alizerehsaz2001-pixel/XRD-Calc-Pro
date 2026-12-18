import React, { useMemo, useState } from 'react';
import { WAResult } from '../../types';

// Shared coordinate projection helpers
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const ORDER_COLORS = ['#22D3EE', '#F59E0B', '#34D399', '#A78BFA'];

/**
 * 1. Interactive Polycrystalline Column-Length & Strain Cross-Section Microscope
 * Visualizes coherent crystallite columns normal to (hkl), Fourier probe length L,
 * coherent overlap (D - L) contributing to A_S(L), lattice distortion, and Wilkens dislocation field.
 */
export const WAColumnCrossSectionGraphic: React.FC<{
  result: WAResult;
  selectedL: number;
  onSelectL: (L: number) => void;
  hklLabel: string;
}> = ({ result, selectedL, onSelectL, hklLabel }) => {
  const m = result.metrics;
  const maxL = Math.max(15, ...(result.sizeDistribution.map(p => p.L_nm)));
  const D0 = m?.logNormalMedianNm || m?.areaWeightedColumnLengthNm || 14;
  const sigma = m?.logNormalSigma || 0.38;
  const Da = m?.areaWeightedColumnLengthNm || 14;
  const Re = m?.wilkensCutoffRadiusNm || 45;
  const rho14 = m?.dislocationDensity10_14 || 1.5;

  // Find active point closest to selectedL
  const activeSizePt = useMemo(() => {
    if (result.sizeDistribution.length === 0) return null;
    return result.sizeDistribution.reduce((best, curr) =>
      Math.abs(curr.L_nm - selectedL) < Math.abs(best.L_nm - selectedL) ? curr : best
    , result.sizeDistribution[0]);
  }, [result.sizeDistribution, selectedL]);

  const activeStrainPt = useMemo(() => {
    if (result.strainDistribution.length === 0) return null;
    return result.strainDistribution.reduce((best, curr) =>
      Math.abs(curr.L_nm - selectedL) < Math.abs(best.L_nm - selectedL) ? curr : best
    , result.strainDistribution[0]);
  }, [result.strainDistribution, selectedL]);

  // Deterministic quantile-sampled crystallite columns from log-normal(D0, sigma)
  const columns = useMemo(() => {
    // Inverse standard normal quantiles for 18 representative columns (shuffled aesthetically)
    const zOrder = [
      -1.35, -0.35, 0.72, -0.82, 1.48, 0.15, -0.58, 1.05, 0.42,
      -1.08, 0.92, -0.12, 1.72, 0.28, -0.68, 0.56, -0.22, 1.18
    ];
    const maxColH = Math.max(maxL * 1.15, Da * 2.1, 20);
    return zOrder.map((z, idx) => {
      const lengthNm = clamp(D0 * Math.exp(z * sigma * 0.85), 2.0, maxColH * 0.96);
      return { idx, lengthNm, maxColH };
    });
  }, [D0, sigma, maxL, Da]);

  const rmsPct = (activeStrainPt?.rms_strain || 0) * 100;
  const asVal = activeSizePt?.A_size ?? 1.0;
  const maxColH = columns[0]?.maxColH || 30;

  // Dislocation symbols scaled cleanly to rho (2 to 10 symbols)
  const dislocationCount = clamp(Math.round(2 + Math.log10(Math.max(0.2, rho14) + 1) * 4.5), 2, 10);
  const dislocPositions = useMemo(() => {
    const pts: { x: number; y: number; sign: 1 | -1 }[] = [];
    for (let i = 0; i < dislocationCount; i++) {
      const fracX = (i + 0.65) / (dislocationCount + 0.3);
      const fracY = 0.25 + ((i * 37) % 55) / 100;
      pts.push({ x: 52 + fracX * 430, y: 26 + fracY * 116, sign: i % 2 === 0 ? 1 : -1 });
    }
    return pts;
  }, [dislocationCount]);

  const W = 520;
  const H = 188;
  const padL = 44;
  const padR = 22;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yFromNm = (nm: number) => padT + plotH - clamp(nm / maxColH, 0, 1) * plotH;
  const yProbe = yFromNm(selectedL);

  const coherentCount = columns.filter(c => c.lengthNm > selectedL).length;

  return (
    <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
      {/* Header Strip */}
      <div className="px-3.5 py-2 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-[#0A101D]">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-100 tracking-tight">
            Coherent Column Cross-Section
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] text-cyan-400">
            g ∥ {hklLabel}
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-slate-400">
          <span>
            L = <strong className="text-cyan-300">{selectedL.toFixed(1)} nm</strong>
          </span>
          <span className="text-slate-700">·</span>
          <span>
            A_S(L) = <strong className="text-slate-100">{asVal.toFixed(3)}</strong>
          </span>
          <span className="text-slate-700">·</span>
          <span>
            ε_rms = <strong className="text-amber-300">{rmsPct.toFixed(3)}%</strong>
          </span>
        </div>
      </div>

      {/* Optical SVG Viewport */}
      <div className="relative px-2 pt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[182px] select-none block">
          <defs>
            <linearGradient id="waColCoherent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#0891B2" stopOpacity="0.14" />
            </linearGradient>
            <linearGradient id="waColBelow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0.16" />
            </linearGradient>
          </defs>

          {/* Subtle height gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac, i) => {
            const y = padT + plotH * (1 - frac);
            const nmVal = frac * maxColH;
            return (
              <g key={i}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="#1E293B"
                  strokeWidth={frac === 0 ? 1 : 0.7}
                  strokeDasharray={frac === 0 ? undefined : '2 3'}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="9"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {nmVal.toFixed(0)}
                </text>
              </g>
            );
          })}

          {/* Y axis label */}
          <text
            x={11}
            y={padT + plotH / 2}
            textAnchor="middle"
            fill="#64748B"
            fontSize="9"
            fontFamily="ui-monospace, SFMono-Regular, monospace"
            transform={`rotate(-90 11 ${padT + plotH / 2})`}
          >
            Column D (nm)
          </text>

          {/* Render coherent crystallite columns */}
          {columns.map((col, idx) => {
            const colStep = plotW / columns.length;
            const x = padL + idx * colStep + 2.5;
            const colW = Math.max(8, colStep - 5);
            const yTop = yFromNm(col.lengthNm);
            const yBase = yFromNm(0);
            const isCoherent = col.lengthNm > selectedL;
            const overlapH = isCoherent ? Math.max(0, yProbe - yTop) : 0;

            // Lattice plane ripples modulated by rms microstrain
            const planeCount = Math.max(2, Math.floor((yBase - yTop) / 9));
            const strainAmp = clamp(rmsPct * 3.2, 0.2, 2.2);

            return (
              <g key={idx}>
                {/* Base column body */}
                <rect
                  x={x}
                  y={yTop}
                  width={colW}
                  height={Math.max(1, yBase - yTop)}
                  fill="url(#waColBelow)"
                  stroke={isCoherent ? '#1E3A5F' : '#1E293B'}
                  strokeWidth="0.8"
                  rx="1"
                />
                {/* Coherent overlap region (D - L) contributing to A_S(L) */}
                {isCoherent && overlapH > 0 && (
                  <rect
                    x={x}
                    y={yTop}
                    width={colW}
                    height={overlapH}
                    fill="url(#waColCoherent)"
                    stroke="#22D3EE"
                    strokeOpacity="0.65"
                    strokeWidth="0.9"
                    rx="1"
                  />
                )}
                {/* Crystal lattice planes (warped subtly by microstrain) */}
                {Array.from({ length: planeCount }).map((_, pIdx) => {
                  const py = yBase - (pIdx + 0.7) * 9;
                  if (py <= yTop + 2) return null;
                  const bend = Math.sin(idx * 1.4 + pIdx * 0.9) * strainAmp;
                  return (
                    <path
                      key={pIdx}
                      d={`M ${x + 1.5} ${py} Q ${x + colW / 2} ${py + bend} ${x + colW - 1.5} ${py}`}
                      fill="none"
                      stroke={py < yProbe && isCoherent ? '#67E8F9' : '#475569'}
                      strokeOpacity={py < yProbe && isCoherent ? 0.45 : 0.28}
                      strokeWidth="0.65"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Dislocation core markers & Wilkens screening halo */}
          {dislocPositions.map((dp, idx) => (
            <g key={idx} opacity={0.8}>
              <circle
                cx={dp.x}
                cy={dp.y}
                r={clamp(Re / 4.5, 5, 16)}
                fill="none"
                stroke="#F59E0B"
                strokeOpacity="0.16"
                strokeWidth="0.8"
                strokeDasharray="2 2"
              />
              {/* Edge dislocation inverted-T glyph */}
              <path
                d={
                  dp.sign === 1
                    ? `M ${dp.x - 3.5} ${dp.y + 2} H ${dp.x + 3.5} M ${dp.x} ${dp.y + 2} V ${dp.y - 3.5}`
                    : `M ${dp.x - 3.5} ${dp.y - 2} H ${dp.x + 3.5} M ${dp.x} ${dp.y - 2} V ${dp.y + 3.5}`
                }
                stroke="#F59E0B"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </g>
          ))}

          {/* Area-weighted mean <D>_A dashed reference line */}
          {Da <= maxColH && (
            <g>
              <line
                x1={padL}
                y1={yFromNm(Da)}
                x2={W - padR}
                y2={yFromNm(Da)}
                stroke="#34D399"
                strokeWidth="1"
                strokeDasharray="4 3"
                strokeOpacity="0.7"
              />
              <text
                x={W - padR - 4}
                y={yFromNm(Da) - 4}
                textAnchor="end"
                fill="#34D399"
                fontSize="9"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
              >
                ⟨D⟩_A = {Da.toFixed(1)} nm
              </text>
            </g>
          )}

          {/* Active Fourier Probe Length L horizontal laser line */}
          <g>
            <line
              x1={padL}
              y1={yProbe}
              x2={W - padR}
              y2={yProbe}
              stroke="#22D3EE"
              strokeWidth="1.5"
            />
            <rect
              x={padL + 4}
              y={Math.max(padT + 2, yProbe - 15)}
              width={118}
              height={13}
              rx={2}
              fill="#070B14"
              fillOpacity="0.88"
              stroke="#22D3EE"
              strokeOpacity="0.45"
              strokeWidth="0.7"
            />
            <text
              x={padL + 9}
              y={Math.max(padT + 11, yProbe - 5.5)}
              fill="#67E8F9"
              fontSize="9"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              Probe L = {selectedL.toFixed(1)} nm
            </text>
          </g>

          {/* Bottom legend strip inside canvas */}
          <text
            x={padL}
            y={H - 7}
            fill="#64748B"
            fontSize="9"
            fontFamily="ui-monospace, SFMono-Regular, monospace"
          >
            Coherent columns (D &gt; L): {coherentCount}/{columns.length}  ·  ⊥ Dislocations (ρ={rho14.toFixed(2)}×10¹⁴ m⁻², R_e*={Re.toFixed(1)} nm)
          </text>
        </svg>
      </div>

      {/* Synchronized L-Probe Scrubber Bar */}
      <div className="px-3.5 py-2 border-t border-slate-800/80 flex items-center gap-3 bg-[#090E1A]">
        <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0">
          Probe L
        </span>
        <input
          type="range"
          min={result.sizeDistribution[0]?.L_nm || 1}
          max={maxL}
          step={0.5}
          value={selectedL}
          onChange={(e) => {
            const raw = Number(e.target.value);
            if (result.sizeDistribution.length > 0) {
              const nearest = result.sizeDistribution.reduce((best, c) =>
                Math.abs(c.L_nm - raw) < Math.abs(best.L_nm - raw) ? c : best
              , result.sizeDistribution[0]);
              onSelectL(nearest.L_nm);
            } else {
              onSelectL(raw);
            }
          }}
          className="flex-1 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          aria-label="Fourier correlation length L scrubber"
        />
        <span className="font-mono text-[11px] text-cyan-300 tabular-nums whitespace-nowrap shrink-0 w-16 text-right">
          {selectedL.toFixed(1)} nm
        </span>
      </div>
    </div>
  );
};

/**
 * 2. Warren-Averbach Separation Plot: ln A(L, s) vs s^2 = 1/d^2
 * Multi-L iso-distance regression family extrapolating to s^2 = 0 -> ln A_S(L)
 */
export const WAOrderSeparationChart: React.FC<{
  result: WAResult;
  selectedL: number;
  onSelectL: (L: number) => void;
}> = ({ result, selectedL, onSelectL }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const plots = result.orderPlots || [];

  // Choose up to 6 cleanly spaced iso-L slices plus always include selectedL
  const visiblePlots = useMemo(() => {
    if (plots.length <= 6) return plots;
    const indices = new Set<number>([0, plots.length - 1]);
    for (let k = 1; k < 5; k++) {
      indices.add(Math.round((k * (plots.length - 1)) / 5));
    }
    const selIdx = plots.findIndex(p => Math.abs(p.L_nm - selectedL) < 0.15);
    if (selIdx >= 0) indices.add(selIdx);
    return Array.from(indices).sort((a, b) => a - b).map(i => plots[i]);
  }, [plots, selectedL]);

  const activePlot = useMemo(() => {
    if (plots.length === 0) return null;
    return plots.reduce((best, curr) =>
      Math.abs(curr.L_nm - selectedL) < Math.abs(best.L_nm - selectedL) ? curr : best
    , plots[0]);
  }, [plots, selectedL]);

  const W = 520;
  const H = 250;
  const padL = 54;
  const padR = 22;
  const padT = 20;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const { maxS2, minLnA, maxLnA } = useMemo(() => {
    let mxS2 = 1.0;
    let mnY = -3.0;
    let mxY = 0.15;
    const allPts = visiblePlots.flatMap(p => p.points);
    if (allPts.length > 0) {
      mxS2 = Math.max(...allPts.map(pt => pt.s2)) * 1.12;
      mnY = Math.min(...allPts.map(pt => pt.lnA), ...visiblePlots.map(p => p.intercept)) - 0.35;
      mxY = Math.max(0.15, ...visiblePlots.map(p => p.intercept + 0.15));
    }
    return { maxS2: Math.max(0.5, mxS2), minLnA: Math.min(-0.6, mnY), maxLnA: Math.max(0.15, mxY) };
  }, [visiblePlots]);

  const xOf = (s2: number) => padL + clamp(s2 / maxS2, 0, 1) * plotW;
  const yOf = (lnA: number) => padT + ((maxLnA - lnA) / Math.max(0.2, maxLnA - minLnA)) * plotH;

  if (plots.length === 0) {
    return (
      <div className="bg-[#070B14] border border-slate-800 rounded-lg p-6 text-center text-xs text-slate-400">
        Provide at least 2 harmonic reflection orders to compute the Warren–Averbach separation plot.
      </div>
    );
  }

  return (
    <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
      <div className="px-3.5 py-2 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-[#0A101D]">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-100">Warren–Averbach Separation</span>
          <span className="text-slate-600">·</span>
          <span className="font-mono text-[11px] text-slate-400">ln A(L, s) vs s² = 1/d²</span>
        </div>
        {activePlot && (
          <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums text-slate-400">
            <span>
              L = <strong className="text-cyan-300">{activePlot.L_nm.toFixed(1)} nm</strong>
            </span>
            <span className="text-slate-700">·</span>
            <span>
              A_S = <strong className="text-emerald-300">{activePlot.A_size.toFixed(3)}</strong>
            </span>
            <span className="text-slate-700">·</span>
            <span>
              R² = <strong className="text-slate-200">{activePlot.r2.toFixed(4)}</strong>
            </span>
          </div>
        )}
      </div>

      <div className="relative px-2 pt-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[242px] cursor-crosshair select-none block">
          {/* Horizontal grid */}
          {Array.from({ length: 5 }).map((_, i) => {
            const val = minLnA + (i / 4) * (maxLnA - minLnA);
            const y = yOf(val);
            return (
              <g key={i}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#1E293B" strokeWidth="0.7" strokeDasharray="2 3" />
                <text x={padL - 7} y={y + 3} textAnchor="end" fill="#64748B" fontSize="9.5" fontFamily="ui-monospace, monospace">
                  {val.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Vertical grid + s^2 = 0 intercept axis */}
          {Array.from({ length: 5 }).map((_, i) => {
            const val = (i / 4) * maxS2;
            const x = xOf(val);
            return (
              <g key={i}>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + plotH}
                  stroke={i === 0 ? '#334155' : '#1E293B'}
                  strokeWidth={i === 0 ? 1.2 : 0.7}
                  strokeDasharray={i === 0 ? undefined : '2 3'}
                />
                <text x={x} y={padT + plotH + 14} textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="ui-monospace, monospace">
                  {val.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* ln A = 0 reference */}
          {maxLnA >= 0 && minLnA <= 0 && (
            <line x1={padL} y1={yOf(0)} x2={W - padR} y2={yOf(0)} stroke="#475569" strokeWidth="0.9" strokeDasharray="4 3" />
          )}

          {/* Iso-L regression lines */}
          {visiblePlots.map((pl, idx) => {
            const isActive = activePlot && Math.abs(pl.L_nm - activePlot.L_nm) < 0.15;
            const isHovered = hoverIdx === idx;
            const lastS2 = pl.points[pl.points.length - 1]?.s2 || maxS2 * 0.85;
            const x0 = xOf(0);
            const y0 = yOf(pl.intercept);
            const x1 = xOf(lastS2);
            const y1 = yOf(pl.intercept + pl.slope * lastS2);
            const strokeColor = isActive ? '#22D3EE' : isHovered ? '#38BDF8' : '#475569';
            const strokeOp = isActive ? 1 : isHovered ? 0.9 : 0.55;

            return (
              <g
                key={pl.L_nm}
                onClick={() => onSelectL(pl.L_nm)}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                {/* Invisible hit line */}
                <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="transparent" strokeWidth="10" />
                {/* Regression line */}
                <line
                  x1={x0}
                  y1={y0}
                  x2={x1}
                  y2={y1}
                  stroke={strokeColor}
                  strokeOpacity={strokeOp}
                  strokeWidth={isActive ? 2.1 : 1.2}
                />
                {/* Intercept marker at s^2 = 0 */}
                <circle
                  cx={x0}
                  cy={y0}
                  r={isActive ? 4 : 2.3}
                  fill={isActive ? '#34D399' : '#64748B'}
                  stroke="#070B14"
                  strokeWidth="1"
                />
                {/* Data points per harmonic order */}
                {pl.points.map((pt) => (
                  <circle
                    key={pt.orderIndex}
                    cx={xOf(pt.s2)}
                    cy={yOf(pt.lnA)}
                    r={isActive ? 4.2 : 2.5}
                    fill={isActive ? ORDER_COLORS[(pt.orderIndex - 1) % ORDER_COLORS.length] : '#94A3B8'}
                    fillOpacity={isActive ? 1 : 0.65}
                    stroke="#070B14"
                    strokeWidth="1"
                  />
                ))}
                {/* End label */}
                <text
                  x={Math.min(W - padR - 2, x1 + 5)}
                  y={clamp(y1 + 3, padT + 10, padT + plotH - 4)}
                  fill={isActive ? '#67E8F9' : '#64748B'}
                  fontSize="9"
                  fontWeight={isActive ? 700 : 400}
                  fontFamily="ui-monospace, monospace"
                >
                  {pl.L_nm.toFixed(0)}nm
                </text>
              </g>
            );
          })}

          {/* Axis Labels */}
          <text x={padL + plotW / 2} y={H - 5} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="ui-monospace, monospace">
            s² = 1 / d² (Å⁻²)
          </text>
          <text
            x={13}
            y={padT + plotH / 2}
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="10"
            fontFamily="ui-monospace, monospace"
            transform={`rotate(-90 13 ${padT + plotH / 2})`}
          >
            ln A(L, s)
          </text>
        </svg>
      </div>

      {/* Footer legend & interactive L selector */}
      <div className="px-3.5 py-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#090E1A]">
        <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
          <span>Intercept (s²=0): ln A_S(L)</span>
          <span className="text-slate-700">·</span>
          <span>Slope: −2π²L²⟨ε_L²⟩</span>
        </div>
        <div className="flex items-center gap-1 overflow-x-auto">
          {visiblePlots.map((pl) => {
            const active = activePlot && Math.abs(pl.L_nm - activePlot.L_nm) < 0.15;
            return (
              <button
                key={pl.L_nm}
                type="button"
                onClick={() => onSelectL(pl.L_nm)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono tabular-nums cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                L={pl.L_nm}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/**
 * 3. Size Fourier Coefficient A_S(L) Decay & Hook-Effect Tangent Extrapolation
 */
export const WASizeDecayHookChart: React.FC<{
  result: WAResult;
  selectedL: number;
  onSelectL: (L: number) => void;
}> = ({ result, selectedL, onSelectL }) => {
  const [hoverL, setHoverL] = useState<number | null>(null);
  const pts = result.sizeDistribution;
  const m = result.metrics;
  const Da = m?.areaWeightedColumnLengthNm || 15;
  const Dv = m?.volumeWeightedColumnLengthNm || 20;
  const hookMin = m?.hookFitWindowMinNm ?? 1;
  const hookMax = m?.hookFitWindowMaxNm ?? 5;

  const W = 520;
  const H = 250;
  const padL = 50;
  const padR = 22;
  const padT = 20;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxL = Math.max(10, ...pts.map(p => p.L_nm), Math.min(Da * 1.12, 80));
  const maxY = Math.max(1.08, ...(pts.map(p => p.A_size_raw ?? p.A_size)));

  const xOf = (L: number) => padL + clamp(L / maxL, 0, 1) * plotW;
  const yOf = (A: number) => padT + ((maxY - clamp(A, 0, maxY)) / maxY) * plotH;

  const areaPath = useMemo(() => {
    if (pts.length === 0) return '';
    const coords = [{ L: 0, A: 1.0 }, ...pts.map(p => ({ L: p.L_nm, A: p.A_size }))];
    const linePart = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${xOf(c.L).toFixed(1)} ${yOf(c.A).toFixed(1)}`).join(' ');
    const lastL = coords[coords.length - 1].L;
    return `${linePart} L ${xOf(lastL).toFixed(1)} ${yOf(0).toFixed(1)} L ${xOf(0).toFixed(1)} ${yOf(0).toFixed(1)} Z`;
  }, [pts, maxL, maxY]);

  const linePath = useMemo(() => {
    if (pts.length === 0) return '';
    const coords = [{ L: 0, A: 1.0 }, ...pts.map(p => ({ L: p.L_nm, A: p.A_size }))];
    return coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${xOf(c.L).toFixed(1)} ${yOf(c.A).toFixed(1)}`).join(' ');
  }, [pts, maxL, maxY]);

  const rawPath = useMemo(() => {
    if (pts.length === 0) return '';
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.L_nm).toFixed(1)} ${yOf(p.A_size_raw ?? p.A_size).toFixed(1)}`).join(' ');
  }, [pts, maxL, maxY]);

  const activePt = useMemo(() => {
    const target = hoverL ?? selectedL;
    if (pts.length === 0) return null;
    return pts.reduce((best, c) => (Math.abs(c.L_nm - target) < Math.abs(best.L_nm - target) ? c : best), pts[0]);
  }, [pts, hoverL, selectedL]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (pts.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const Lval = clamp(((relX - padL) / plotW) * maxL, 0, maxL);
    setHoverL(Lval);
  };

  return (
    <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
      <div className="px-3.5 py-2 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-[#0A101D]">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-100">Size Fourier Decay A_S(L)</span>
          <span className="text-slate-600">·</span>
          <span className="font-mono text-[11px] text-slate-400">Hook Tangent & Integral Area</span>
        </div>
        <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums text-slate-400">
          <span>
            ⟨D⟩_A = <strong className="text-emerald-300">{Da.toFixed(2)} nm</strong>
          </span>
          <span className="text-slate-700">·</span>
          <span>
            ⟨D⟩_V = <strong className="text-cyan-300">{Dv.toFixed(2)} nm</strong>
          </span>
        </div>
      </div>

      <div className="relative px-2 pt-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-[242px] cursor-crosshair select-none block"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverL(null)}
          onClick={() => activePt && onSelectL(activePt.L_nm)}
        >
          <defs>
            <linearGradient id="waAsArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Shaded Hook-tangent OLS fit window */}
          <rect
            x={xOf(hookMin)}
            y={padT}
            width={Math.max(4, xOf(hookMax) - xOf(hookMin))}
            height={plotH}
            fill="#F59E0B"
            fillOpacity="0.08"
          />

          {/* Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1.0].map((val) => {
            const y = yOf(val);
            return (
              <g key={val}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#1E293B" strokeWidth={val === 0 ? 1 : 0.7} strokeDasharray={val === 0 ? undefined : '2 3'} />
                <text x={padL - 7} y={y + 3} textAnchor="end" fill="#64748B" fontSize="9.5" fontFamily="ui-monospace, monospace">
                  {val.toFixed(2)}
                </text>
              </g>
            );
          })}

          {Array.from({ length: 6 }).map((_, i) => {
            const lv = (i / 5) * maxL;
            const x = xOf(lv);
            return (
              <g key={i}>
                <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#1E293B" strokeWidth="0.7" strokeDasharray="2 3" />
                <text x={x} y={padT + plotH + 14} textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="ui-monospace, monospace">
                  {lv.toFixed(0)}
                </text>
              </g>
            );
          })}

          {/* Shaded integral under A_S(L) -> <D>_V / 2 */}
          {areaPath && <path d={areaPath} fill="url(#waAsArea)" />}

          {/* Raw Hook-affected A_S(L) */}
          {rawPath && (
            <path d={rawPath} fill="none" stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="3 3" strokeOpacity="0.7" />
          )}

          {/* Hook-corrected A_S(L) */}
          {linePath && <path d={linePath} fill="none" stroke="#22D3EE" strokeWidth="2.1" />}

          {/* Initial tangent line from (0, 1) to (<D>_A, 0) */}
          <line
            x1={xOf(0)}
            y1={yOf(1.0)}
            x2={xOf(Math.min(Da, maxL))}
            y2={yOf(Math.max(0, 1 - Math.min(Da, maxL) / Da))}
            stroke="#34D399"
            strokeWidth="1.5"
            strokeDasharray="5 3"
          />

          {/* Intercept pin at L = <D>_A */}
          {Da <= maxL && (
            <g>
              <circle cx={xOf(Da)} cy={yOf(0)} r="4" fill="#34D399" stroke="#070B14" strokeWidth="1.2" />
              <text
                x={Math.min(W - padR - 4, xOf(Da) + 5)}
                y={yOf(0) - 7}
                fill="#34D399"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="ui-monospace, monospace"
              >
                ⟨D⟩_A={Da.toFixed(1)}nm
              </text>
            </g>
          )}

          {/* Data nodes */}
          {pts.map((p) => {
            const isSel = Math.abs(p.L_nm - selectedL) < 0.15;
            return (
              <circle
                key={p.L_nm}
                cx={xOf(p.L_nm)}
                cy={yOf(p.A_size)}
                r={isSel ? 4.2 : 2.4}
                fill={isSel ? '#67E8F9' : '#22D3EE'}
                stroke="#070B14"
                strokeWidth="1"
              />
            );
          })}

          {/* Interactive Crosshair */}
          {activePt && (
            <g>
              <line
                x1={xOf(activePt.L_nm)}
                y1={padT}
                x2={xOf(activePt.L_nm)}
                y2={padT + plotH}
                stroke="#67E8F9"
                strokeOpacity="0.45"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <circle cx={xOf(activePt.L_nm)} cy={yOf(activePt.A_size)} r="5" fill="none" stroke="#67E8F9" strokeWidth="1.5" />
            </g>
          )}

          {/* Axis labels */}
          <text x={padL + plotW / 2} y={H - 5} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="ui-monospace, monospace">
            Correlation Length L (nm)
          </text>
          <text
            x={13}
            y={padT + plotH / 2}
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="10"
            fontFamily="ui-monospace, monospace"
            transform={`rotate(-90 13 ${padT + plotH / 2})`}
          >
            A_S(L)
          </text>
        </svg>
      </div>

      {/* Bottom HUD */}
      <div className="px-3.5 py-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#090E1A] text-[11px] font-mono tabular-nums text-slate-400">
        <div className="flex items-center gap-3">
          <span className="text-cyan-300">━ Corrected A_S</span>
          <span className="text-amber-300">┄ Raw A_S</span>
          <span className="text-emerald-300">┄ Tangent (1−L/⟨D⟩_A)</span>
        </div>
        {activePt && (
          <div className="text-slate-300">
            L={activePt.L_nm.toFixed(1)} nm · A_S={activePt.A_size.toFixed(4)} · dA/dL={(activePt.dAs_dL ?? 0).toFixed(4)}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 4. Column-Length Distribution P_V(L), P_N(L), and Exact Log-Normal Fit
 */
export const WAColumnDistributionChart: React.FC<{
  result: WAResult;
  selectedL: number;
  onSelectL: (L: number) => void;
}> = ({ result, selectedL, onSelectL }) => {
  const [hoverL, setHoverL] = useState<number | null>(null);
  const pts = result.sizeDistribution;
  const m = result.metrics;
  const Dn = m?.numberWeightedColumnLengthNm || 10;
  const Da = m?.areaWeightedColumnLengthNm || 14;
  const Dv = m?.volumeWeightedColumnLengthNm || 20;
  const D0 = m?.logNormalMedianNm || 12;
  const sig = m?.logNormalSigma || 0.4;

  const W = 520;
  const H = 250;
  const padL = 48;
  const padR = 22;
  const padT = 22;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxL = Math.max(10, ...pts.map(p => p.L_nm));

  const xOf = (L: number) => padL + clamp(L / maxL, 0, 1) * plotW;
  const yOf = (v: number) => padT + (1 - clamp(v, 0, 1.05) / 1.05) * plotH;

  const pvAreaPath = useMemo(() => {
    if (pts.length === 0) return '';
    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.L_nm).toFixed(1)} ${yOf(p.Pv_L).toFixed(1)}`).join(' ');
    return `${line} L ${xOf(pts[pts.length - 1].L_nm).toFixed(1)} ${yOf(0).toFixed(1)} L ${xOf(pts[0].L_nm).toFixed(1)} ${yOf(0).toFixed(1)} Z`;
  }, [pts, maxL]);

  const pvLine = useMemo(() => pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.L_nm).toFixed(1)} ${yOf(p.Pv_L).toFixed(1)}`).join(' '), [pts, maxL]);
  const pnLine = useMemo(() => pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.L_nm).toFixed(1)} ${yOf(p.Pn_L ?? 0).toFixed(1)}`).join(' '), [pts, maxL]);

  // Smooth analytical log-normal curve sampled at 80 points
  const lnCurvePath = useMemo(() => {
    const mu = Math.log(Math.max(0.5, D0));
    const samples: { L: number; v: number }[] = [];
    let maxVal = 1e-9;
    for (let i = 1; i <= 80; i++) {
      const L = (i / 80) * maxL;
      const pdf = (1 / (L * sig * Math.sqrt(2 * Math.PI))) * Math.exp(-Math.pow(Math.log(L) - mu, 2) / (2 * sig * sig));
      if (pdf > maxVal) maxVal = pdf;
      samples.push({ L, v: pdf });
    }
    return samples
      .map((s, i) => `${i === 0 ? 'M' : 'L'} ${xOf(s.L).toFixed(1)} ${yOf(s.v / maxVal).toFixed(1)}`)
      .join(' ');
  }, [D0, sig, maxL]);

  const activePt = useMemo(() => {
    const target = hoverL ?? selectedL;
    if (pts.length === 0) return null;
    return pts.reduce((best, c) => (Math.abs(c.L_nm - target) < Math.abs(best.L_nm - target) ? c : best), pts[0]);
  }, [pts, hoverL, selectedL]);

  return (
    <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
      <div className="px-3.5 py-2 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-[#0A101D]">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-100">Column-Length Distribution</span>
          <span className="text-slate-600">·</span>
          <span className="font-mono text-[11px] text-slate-400">P_V(L) = L·d²A_S/dL²</span>
        </div>
        <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums text-slate-400">
          <span>
            D₀ = <strong className="text-amber-300">{D0.toFixed(1)} nm</strong>
          </span>
          <span className="text-slate-700">·</span>
          <span>
            σ = <strong className="text-slate-100">{sig.toFixed(3)}</strong>
          </span>
          <span className="text-slate-700">·</span>
          <span>
            FWHM = <strong className="text-cyan-300">{(m?.crystalliteSizeDistributionFWHMNm || 0).toFixed(1)} nm</strong>
          </span>
        </div>
      </div>

      <div className="relative px-2 pt-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-[242px] cursor-crosshair select-none block"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * W;
            setHoverL(clamp(((relX - padL) / plotW) * maxL, 0, maxL));
          }}
          onMouseLeave={() => setHoverL(null)}
          onClick={() => activePt && onSelectL(activePt.L_nm)}
        >
          <defs>
            <linearGradient id="waPvFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1.0].map((v) => {
            const y = yOf(v);
            return (
              <g key={v}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#1E293B" strokeWidth={v === 0 ? 1 : 0.7} strokeDasharray={v === 0 ? undefined : '2 3'} />
                <text x={padL - 7} y={y + 3} textAnchor="end" fill="#64748B" fontSize="9.5" fontFamily="ui-monospace, monospace">
                  {v.toFixed(2)}
                </text>
              </g>
            );
          })}

          {Array.from({ length: 6 }).map((_, i) => {
            const lv = (i / 5) * maxL;
            const x = xOf(lv);
            return (
              <g key={i}>
                <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#1E293B" strokeWidth="0.7" strokeDasharray="2 3" />
                <text x={x} y={padT + plotH + 14} textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="ui-monospace, monospace">
                  {lv.toFixed(0)}
                </text>
              </g>
            );
          })}

          {pvAreaPath && <path d={pvAreaPath} fill="url(#waPvFill)" />}
          {pvLine && <path d={pvLine} fill="none" stroke="#22D3EE" strokeWidth="2" />}
          {pnLine && <path d={pnLine} fill="none" stroke="#34D399" strokeWidth="1.3" strokeDasharray="3 3" strokeOpacity="0.85" />}
          {lnCurvePath && <path d={lnCurvePath} fill="none" stroke="#F59E0B" strokeWidth="1.6" />}

          {/* Moment markers: <D>_N, <D>_A, <D>_V */}
          {[
            { label: '⟨D⟩_N', val: Dn, color: '#34D399', yOff: 10 },
            { label: '⟨D⟩_A', val: Da, color: '#22D3EE', yOff: 22 },
            { label: '⟨D⟩_V', val: Dv, color: '#A78BFA', yOff: 34 }
          ].map((mk) =>
            mk.val <= maxL ? (
              <g key={mk.label}>
                <line x1={xOf(mk.val)} y1={padT} x2={xOf(mk.val)} y2={padT + plotH} stroke={mk.color} strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.65" />
                <text
                  x={Math.min(W - padR - 2, xOf(mk.val) + 3)}
                  y={padT + mk.yOff}
                  fill={mk.color}
                  fontSize="9"
                  fontFamily="ui-monospace, monospace"
                >
                  {mk.label} {mk.val.toFixed(1)}
                </text>
              </g>
            ) : null
          )}

          {activePt && (
            <g>
              <line x1={xOf(activePt.L_nm)} y1={padT} x2={xOf(activePt.L_nm)} y2={padT + plotH} stroke="#67E8F9" strokeOpacity="0.45" strokeWidth="1" />
              <circle cx={xOf(activePt.L_nm)} cy={yOf(activePt.Pv_L)} r="4" fill="#22D3EE" stroke="#070B14" strokeWidth="1.2" />
            </g>
          )}

          <text x={padL + plotW / 2} y={H - 5} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="ui-monospace, monospace">
            Column Length L (nm)
          </text>
          <text
            x={13}
            y={padT + plotH / 2}
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="10"
            fontFamily="ui-monospace, monospace"
            transform={`rotate(-90 13 ${padT + plotH / 2})`}
          >
            Norm. Density
          </text>
        </svg>
      </div>

      <div className="px-3.5 py-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#090E1A] text-[11px] font-mono tabular-nums text-slate-400">
        <div className="flex items-center gap-3">
          <span className="text-cyan-300">━ P_V(L)</span>
          <span className="text-emerald-300">┄ P_N(L)</span>
          <span className="text-amber-300">━ Log-Normal Fit</span>
        </div>
        {activePt && (
          <div className="text-slate-300">
            L={activePt.L_nm.toFixed(1)} nm · P_V={activePt.Pv_L.toFixed(3)} · CDF={((activePt.cumulative_Pv ?? 0) * 100).toFixed(1)}%
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 5. RMS Microstrain & Exact Krivoglaz-Wilkens f*(L / R_e*) Plot
 * Supports toggling between Physical Space (RMS % vs L) and Wilkens Space (<e^2> vs f*(L/R_e*)).
 */
export const WAStrainWilkensChart: React.FC<{
  result: WAResult;
  selectedL: number;
  onSelectL: (L: number) => void;
}> = ({ result, selectedL, onSelectL }) => {
  const [mode, setMode] = useState<'physical' | 'wilkens_linear'>('physical');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const pts = result.strainDistribution;
  const m = result.metrics;

  const W = 520;
  const H = 250;
  const padL = 54;
  const padR = 22;
  const padT = 22;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const data = useMemo(() => {
    return pts.map((p) => ({
      L_nm: p.L_nm,
      x: mode === 'physical' ? p.L_nm : (p.wilkensFStar ?? 0),
      yObs: mode === 'physical' ? p.rms_strain * 100 : (p.ms_strain ?? p.rms_strain * p.rms_strain) * 1e6,
      yFit: mode === 'physical' ? (p.wilkens_fit_rms ?? 0) * 100 : (p.wilkens_fit_ms ?? 0) * 1e6,
      fStar: p.wilkensFStar ?? 0
    }));
  }, [pts, mode]);

  const maxX = Math.max(0.5, ...data.map(d => d.x)) * 1.06;
  const maxY = Math.max(0.05, ...data.map(d => Math.max(d.yObs, d.yFit))) * 1.15;
  const xOf = (v: number) => padL + clamp(v / maxX, 0, 1) * plotW;
  const yOf = (v: number) => padT + (1 - clamp(v / maxY, 0, 1)) * plotH;

  const sortedForLine = useMemo(() => [...data].sort((a, b) => a.x - b.x), [data]);
  const obsPath = useMemo(() => sortedForLine.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(d.x).toFixed(1)} ${yOf(d.yObs).toFixed(1)}`).join(' '), [sortedForLine, maxX, maxY]);
  const fitPath = useMemo(() => sortedForLine.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(d.x).toFixed(1)} ${yOf(d.yFit).toFixed(1)}`).join(' '), [sortedForLine, maxX, maxY]);

  const activePt = hoverIdx !== null ? data[hoverIdx] : data.reduce((best, c) => (Math.abs(c.L_nm - selectedL) < Math.abs(best.L_nm - selectedL) ? c : best), data[0]);

  return (
    <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
      <div className="px-3.5 py-2 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-[#0A101D]">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-100">Microstrain & Wilkens Dislocation Fit</span>
          <span className="text-slate-600">·</span>
          <span className="font-mono text-[11px] text-amber-300">
            R² = {(m?.wilkensR2 ?? 0).toFixed(4)}
          </span>
        </div>
        <div className="flex items-center gap-1 p-0.5 rounded bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => setMode('physical')}
            className={`px-2 py-0.5 rounded text-[11px] font-mono cursor-pointer transition-colors whitespace-nowrap ${
              mode === 'physical' ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            ε_rms(L)
          </button>
          <button
            type="button"
            onClick={() => setMode('wilkens_linear')}
            className={`px-2 py-0.5 rounded text-[11px] font-mono cursor-pointer transition-colors whitespace-nowrap ${
              mode === 'wilkens_linear' ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            ⟨ε²⟩ vs f*(η)
          </button>
        </div>
      </div>

      <div className="relative px-2 pt-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[242px] cursor-crosshair select-none block">
          {[0, 0.25, 0.5, 0.75, 1.0].map((frac) => {
            const val = frac * maxY;
            const y = yOf(val);
            return (
              <g key={frac}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#1E293B" strokeWidth={frac === 0 ? 1 : 0.7} strokeDasharray={frac === 0 ? undefined : '2 3'} />
                <text x={padL - 7} y={y + 3} textAnchor="end" fill="#64748B" fontSize="9.5" fontFamily="ui-monospace, monospace">
                  {mode === 'physical' ? val.toFixed(2) : val.toFixed(1)}
                </text>
              </g>
            );
          })}

          {Array.from({ length: 6 }).map((_, i) => {
            const xv = (i / 5) * maxX;
            const x = xOf(xv);
            return (
              <g key={i}>
                <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#1E293B" strokeWidth="0.7" strokeDasharray="2 3" />
                <text x={x} y={padT + plotH + 14} textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="ui-monospace, monospace">
                  {mode === 'physical' ? xv.toFixed(0) : xv.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Exact Wilkens f*(L/R_e*) fitted model */}
          {fitPath && <path d={fitPath} fill="none" stroke="#22D3EE" strokeWidth="1.8" strokeDasharray="5 3" />}
          {/* Observed WA microstrain curve */}
          {obsPath && mode === 'physical' && <path d={obsPath} fill="none" stroke="#F59E0B" strokeWidth="2" />}

          {/* Screening cutoff marker if within chart */}
          {mode === 'physical' && m && m.wilkensCutoffRadiusNm <= maxX && (
            <g>
              <line
                x1={xOf(m.wilkensCutoffRadiusNm)}
                y1={padT}
                x2={xOf(m.wilkensCutoffRadiusNm)}
                y2={padT + plotH}
                stroke="#34D399"
                strokeWidth="1"
                strokeDasharray="3 3"
                strokeOpacity="0.6"
              />
              <text
                x={Math.min(W - padR - 4, xOf(m.wilkensCutoffRadiusNm) + 4)}
                y={padT + 12}
                fill="#34D399"
                fontSize="9"
                fontFamily="ui-monospace, monospace"
              >
                R_e*={m.wilkensCutoffRadiusNm.toFixed(1)}nm
              </text>
            </g>
          )}

          {/* Interactive points */}
          {data.map((d, idx) => {
            const isSel = Math.abs(d.L_nm - selectedL) < 0.15;
            return (
              <circle
                key={d.L_nm}
                cx={xOf(d.x)}
                cy={yOf(d.yObs)}
                r={isSel || hoverIdx === idx ? 4.8 : 3.1}
                fill={isSel ? '#FCD34D' : '#F59E0B'}
                stroke="#070B14"
                strokeWidth="1"
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() => onSelectL(d.L_nm)}
              />
            );
          })}

          <text x={padL + plotW / 2} y={H - 5} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="ui-monospace, monospace">
            {mode === 'physical' ? 'Correlation Length L (nm)' : 'Wilkens Function f*(L / R_e*)'}
          </text>
          <text
            x={13}
            y={padT + plotH / 2}
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="10"
            fontFamily="ui-monospace, monospace"
            transform={`rotate(-90 13 ${padT + plotH / 2})`}
          >
            {mode === 'physical' ? 'RMS Strain (%)' : '⟨ε²⟩ (×10⁻⁶)'}
          </text>
        </svg>
      </div>

      <div className="px-3.5 py-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#090E1A] text-[11px] font-mono tabular-nums text-slate-400">
        <div className="flex items-center gap-3">
          <span className="text-amber-300">● Empirical WA</span>
          <span className="text-cyan-300">┄ Wilkens f*(L/R_e*)</span>
        </div>
        {activePt && (
          <div className="text-slate-300">
            L={activePt.L_nm.toFixed(1)} nm · Obs={activePt.yObs.toFixed(3)}{mode === 'physical' ? '%' : '×10⁻⁶'} · Fit={activePt.yFit.toFixed(3)} · f*={activePt.fStar.toFixed(2)}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 6. Bragg Profile <-> Fourier Cosine Transform Dual Optical Scope
 * Visually bridges reciprocal-space Bragg peak broadening with real-space Fourier decay A(L, s_k)
 */
export const WABraggFourierBridgeChart: React.FC<{
  result: WAResult;
  selectedL: number;
  onSelectL: (L: number) => void;
}> = ({ result, selectedL, onSelectL }) => {
  const table = result.harmonicsTable || [];
  const orders = result.metrics?.reciprocalOrders || [];
  const maxL = Math.max(10, ...table.map(r => r.L_nm));

  // Synthesize normalized Bragg intensity profiles around Δs = 0 via inverse cosine Fourier sum
  // I_k(Δs) = 1 + 2 * Σ A_k(L_j) cos(2π L_j Δs) ΔL_j  (shows exact physical peak broadening per order!)
  const braggProfiles = useMemo(() => {
    if (table.length < 2) return [];
    const orderCount = Math.min(3, orders.length || 2);
    const maxDs = 0.22; // nm^-1 around peak center
    const samples = 90;
    const curves: { order: number; dA: number; twoTheta?: number; pts: { ds: number; intensity: number }[] }[] = [];

    for (let k = 0; k < orderCount; k++) {
      const rawPts: { ds: number; val: number }[] = [];
      let peakVal = 1e-6;
      for (let i = 0; i <= samples; i++) {
        const ds = -maxDs + (2 * maxDs * i) / samples;
        let sum = 0.5;
        for (let j = 0; j < table.length; j++) {
          const row = table[j];
          const A = k === 0 ? row.A1_sample : k === 1 ? row.A2_sample : (row.A3_sample ?? row.A2_sample);
          const dL = j === 0 ? row.L_nm : row.L_nm - table[j - 1].L_nm;
          sum += A * Math.cos(2 * Math.PI * row.L_nm * ds) * dL;
        }
        const val = Math.max(0, sum);
        if (val > peakVal) peakVal = val;
        rawPts.push({ ds, val });
      }
      curves.push({
        order: k + 1,
        dA: orders[k]?.d_A || 2.0 / (k + 1),
        twoTheta: orders[k]?.twoThetaCuDeg,
        pts: rawPts.map(p => ({ ds: p.ds, intensity: p.val / peakVal }))
      });
    }
    return curves;
  }, [table, orders]);

  const W = 460;
  const H = 205;
  const padL = 42;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xDs = (ds: number) => padL + ((ds + 0.22) / 0.44) * plotW;
  const yNorm = (v: number) => padT + (1 - clamp(v, 0, 1.02) / 1.02) * plotH;
  const xL = (L: number) => padL + clamp(L / maxL, 0, 1) * plotW;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Left Scope: Reciprocal-Space Bragg Profiles I(Δs) */}
      <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-3.5 py-2 border-b border-slate-800/90 flex items-center justify-between bg-[#0A101D]">
          <span className="text-xs font-semibold text-slate-100">Reciprocal-Space Harmonics I(Δs)</span>
          <span className="font-mono text-[11px] text-slate-400">Inverse Cosine FT</span>
        </div>
        <div className="px-2 pt-1">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[196px] block select-none">
            {[0, 0.5, 1.0].map((v) => (
              <g key={v}>
                <line x1={padL} y1={yNorm(v)} x2={W - padR} y2={yNorm(v)} stroke="#1E293B" strokeWidth="0.7" strokeDasharray={v === 0 ? undefined : '2 3'} />
                <text x={padL - 6} y={yNorm(v) + 3} textAnchor="end" fill="#64748B" fontSize="9" fontFamily="ui-monospace, monospace">
                  {v.toFixed(1)}
                </text>
              </g>
            ))}
            <line x1={xDs(0)} y1={padT} x2={xDs(0)} y2={padT + plotH} stroke="#334155" strokeWidth="0.9" strokeDasharray="3 3" />
            {braggProfiles.map((curve, idx) => {
              const path = curve.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xDs(p.ds).toFixed(1)} ${yNorm(p.intensity).toFixed(1)}`).join(' ');
              return (
                <path
                  key={curve.order}
                  d={path}
                  fill="none"
                  stroke={ORDER_COLORS[idx % ORDER_COLORS.length]}
                  strokeWidth={idx === 0 ? 2 : 1.7}
                  strokeOpacity={0.92}
                />
              );
            })}
            <text x={padL + plotW / 2} y={H - 5} textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="ui-monospace, monospace">
              Δs = s − s_hkl (nm⁻¹)
            </text>
          </svg>
        </div>
        <div className="px-3.5 py-2 border-t border-slate-800/80 flex flex-wrap items-center gap-3 bg-[#090E1A] text-[11px] font-mono tabular-nums text-slate-400">
          {braggProfiles.map((c, i) => (
            <span key={c.order} style={{ color: ORDER_COLORS[i % ORDER_COLORS.length] }}>
              ━ Ord {c.order} (d={c.dA.toFixed(3)} Å{c.twoTheta ? `, 2θ=${c.twoTheta.toFixed(1)}°` : ''})
            </span>
          ))}
        </div>
      </div>

      {/* Right Scope: Real-Space Fourier Decay A(L, s_k) */}
      <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-3.5 py-2 border-b border-slate-800/90 flex items-center justify-between bg-[#0A101D]">
          <span className="text-xs font-semibold text-slate-100">Harmonic Fourier Decay A(L, s_k)</span>
          <span className="font-mono text-[11px] text-cyan-300 tabular-nums">A = A_S · A_D</span>
        </div>
        <div className="px-2 pt-1">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-[196px] block select-none cursor-crosshair"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = ((e.clientX - rect.left) / rect.width) * W;
              const Lval = clamp(((relX - padL) / plotW) * maxL, 0, maxL);
              if (table.length > 0) {
                const nearest = table.reduce((best, r) => (Math.abs(r.L_nm - Lval) < Math.abs(best.L_nm - Lval) ? r : best), table[0]);
                onSelectL(nearest.L_nm);
              }
            }}
          >
            {[0, 0.25, 0.5, 0.75, 1.0].map((v) => (
              <g key={v}>
                <line x1={padL} y1={yNorm(v)} x2={W - padR} y2={yNorm(v)} stroke="#1E293B" strokeWidth="0.7" strokeDasharray={v === 0 ? undefined : '2 3'} />
                <text x={padL - 6} y={yNorm(v) + 3} textAnchor="end" fill="#64748B" fontSize="9" fontFamily="ui-monospace, monospace">
                  {v.toFixed(2)}
                </text>
              </g>
            ))}

            {/* Size envelope A_S(L) dashed white/slate */}
            <path
              d={`M ${xL(0)} ${yNorm(1)} ` + table.map(r => `L ${xL(r.L_nm).toFixed(1)} ${yNorm(r.A_size).toFixed(1)}`).join(' ')}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              strokeOpacity="0.85"
            />
            {/* Order 1 */}
            <path
              d={`M ${xL(0)} ${yNorm(1)} ` + table.map(r => `L ${xL(r.L_nm).toFixed(1)} ${yNorm(r.A1_sample).toFixed(1)}`).join(' ')}
              fill="none"
              stroke={ORDER_COLORS[0]}
              strokeWidth="1.9"
            />
            {/* Order 2 */}
            <path
              d={`M ${xL(0)} ${yNorm(1)} ` + table.map(r => `L ${xL(r.L_nm).toFixed(1)} ${yNorm(r.A2_sample).toFixed(1)}`).join(' ')}
              fill="none"
              stroke={ORDER_COLORS[1]}
              strokeWidth="1.8"
            />
            {/* Order 3 if present */}
            {table.some(r => r.A3_sample !== undefined) && (
              <path
                d={`M ${xL(0)} ${yNorm(1)} ` + table.filter(r => r.A3_sample !== undefined).map(r => `L ${xL(r.L_nm).toFixed(1)} ${yNorm(r.A3_sample!).toFixed(1)}`).join(' ')}
                fill="none"
                stroke={ORDER_COLORS[2]}
                strokeWidth="1.6"
              />
            )}

            {/* Synchronized vertical L probe */}
            <line x1={xL(selectedL)} y1={padT} x2={xL(selectedL)} y2={padT + plotH} stroke="#67E8F9" strokeWidth="1.2" strokeDasharray="3 2" />

            <text x={padL + plotW / 2} y={H - 5} textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="ui-monospace, monospace">
              Correlation Length L (nm)
            </text>
          </svg>
        </div>
        <div className="px-3.5 py-2 border-t border-slate-800/80 flex flex-wrap items-center gap-3 bg-[#090E1A] text-[11px] font-mono text-slate-400">
          <span className="text-slate-200">┄ Size A_S(L)</span>
          <span className="text-cyan-300">━ Order 1</span>
          <span className="text-amber-300">━ Order 2</span>
          {table.some(r => r.A3_sample !== undefined) && <span className="text-emerald-300">━ Order 3</span>}
        </div>
      </div>
    </div>
  );
};
