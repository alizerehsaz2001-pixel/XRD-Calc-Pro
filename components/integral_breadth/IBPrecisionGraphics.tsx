import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Plus, RotateCcw, Edit3, Check, X, Trash2 } from 'lucide-react';
import { IBAdvancedInput, IBAdvancedResult, IBModelComparisonItem } from '../../types';
import {
  IB_PHI_CAUCHY,
  IB_PHI_GAUSS,
  IBSeparationMethodKey,
  computeDeKeijserVoigtFractions,
  synthesizeIBPeakProfile
} from '../../utils/physics';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const MODEL_META: Record<
  IBSeparationMethodKey,
  { title: string; xLabel: string; yLabel: string; eqHint: string }
> = {
  udm: {
    title: 'Uniform Deformation Model (UDM)',
    xLabel: '4 sin(θ)',
    yLabel: 'β_s · cos(θ)  (rad)',
    eqHint: 'β cosθ = Kλ/D + 4ε sinθ'
  },
  usdm: {
    title: 'Uniform Stress Deformation (USDM)',
    xLabel: '4 sin(θ) / E_hkl  (GPa⁻¹)',
    yLabel: 'β_s · cos(θ)  (rad)',
    eqHint: 'β cosθ = Kλ/D + 4σ sinθ / E_hkl'
  },
  udedm: {
    title: 'Uniform Deformation Energy Density (UDEDM)',
    xLabel: '4 sin(θ) · √(2/E_hkl)',
    yLabel: 'β_s · cos(θ)  (rad)',
    eqHint: 'β cosθ = Kλ/D + 4√(2u/E_hkl) sinθ'
  },
  ssp: {
    title: 'Size–Strain Plot (SSP)',
    xLabel: '(d_hkl · β_s · cosθ)²',
    yLabel: '(d_hkl² · β_s · cosθ) / λ',
    eqHint: '(dβcosθ)² = (Kλ/D)(d²βcosθ) + (ε/2)²'
  },
  hw: {
    title: 'Halder–Wagner Parabolic Plot',
    xLabel: 'β* / (s*)²  (nm)',
    yLabel: '(β* / s*)²',
    eqHint: '(β*/s*)² = (1/D)(β*/s*²) + (2ε)²'
  },
  mwh: {
    title: 'Modified Williamson–Hall (Ungár mWH)',
    xLabel: 's · √C̄_hkl  (nm⁻¹)',
    yLabel: 'β* = β cosθ / λ  (nm⁻¹)',
    eqHint: 'β* = 1/D + α(ρ) · s√C̄_hkl'
  },
  gwh: {
    title: 'Gaussian Quadrature W–H',
    xLabel: '(4 sinθ)²',
    yLabel: '(β_s · cosθ)²  (rad²)',
    eqHint: '(βcosθ)² = (Kλ/D)² + (4ε sinθ)²'
  }
};

/**
 * 1. Primary Separation Regression Plot with 95% Confidence Band,
 *    (hkl) annotations, click-to-inspect/exclude points, and crosshair HUD.
 */
export const IBRegressionPlotGraphic: React.FC<{
  result: IBAdvancedResult;
  separationMethod: IBSeparationMethodKey;
  selectedPeakIdx: number;
  onSelectPeak: (idx: number) => void;
  onToggleExclude: (idx: number) => void;
}> = ({ result, separationMethod, selectedPeakIdx, onSelectPeak, onToggleExclude }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const meta = MODEL_META[separationMethod] || MODEL_META.udm;
  const pts = result.pointsExtended || [];
  const reg = result.regression;

  const W = 560;
  const H = 278;
  const padL = 64;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const { minX, maxX, minY, maxY } = useMemo(() => {
    if (pts.length === 0) return { minX: 0, maxX: 1, minY: 0, maxY: 1 };
    const xs = pts.map((p) => p.x);
    const ys = pts.flatMap((p) => {
      const arr = [p.y];
      if (p.fitY !== undefined && Number.isFinite(p.fitY)) arr.push(p.fitY);
      if (p.fitY !== undefined && p.ci95HalfWidth !== undefined) {
        arr.push(p.fitY + p.ci95HalfWidth, p.fitY - p.ci95HalfWidth);
      }
      return arr;
    });
    const xLo = Math.min(0, ...xs);
    const xHi = Math.max(...xs) * 1.12;
    const yLoRaw = Math.min(0, reg.intercept, ...ys);
    const yHiRaw = Math.max(...ys) * 1.16;
    const spanY = Math.max(1e-7, yHiRaw - yLoRaw);
    return {
      minX: xLo,
      maxX: Math.max(xLo + 1e-6, xHi),
      minY: yLoRaw - spanY * 0.05,
      maxY: yHiRaw + spanY * 0.04
    };
  }, [pts, reg.intercept]);

  const xOf = (x: number) => padL + clamp((x - minX) / (maxX - minX), 0, 1) * plotW;
  const yOf = (y: number) => padT + (1 - clamp((y - minY) / (maxY - minY), 0, 1)) * plotH;

  // Build 95% confidence band ribbon sorted by x
  const ciPolygon = useMemo(() => {
    const active = pts
      .filter((p) => !p.isExcluded && p.fitY !== undefined && p.ci95HalfWidth !== undefined && p.ci95HalfWidth > 0)
      .sort((a, b) => a.x - b.x);
    if (active.length < 2) return '';
    const upper = active.map((p) => `${xOf(p.x).toFixed(1)},${yOf(p.fitY! + p.ci95HalfWidth!).toFixed(1)}`);
    const lower = [...active].reverse().map((p) => `${xOf(p.x).toFixed(1)},${yOf(p.fitY! - p.ci95HalfWidth!).toFixed(1)}`);
    return [...upper, ...lower].join(' ');
  }, [pts, minX, maxX, minY, maxY]);

  const activeFocus = hoverIdx !== null ? pts[hoverIdx] : pts[selectedPeakIdx] || pts[0];

  const fmtSci = (v: number) => {
    if (Math.abs(v) === 0) return '0';
    if (Math.abs(v) < 0.005 || Math.abs(v) >= 1000) return v.toExponential(2);
    return v.toFixed(4);
  };

  return (
    <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-3.5 py-2 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-[#0A101D]">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-100">{meta.title}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] text-cyan-400">{meta.eqHint}</span>
        </div>
        <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums text-slate-400">
          <span>
            R² = <strong className="text-emerald-300">{reg.rSquared.toFixed(4)}</strong>
          </span>
          <span className="text-slate-700">·</span>
          <span>
            Slope = <strong className="text-amber-300">{fmtSci(reg.slope)}</strong>
          </span>
          <span className="text-slate-700">·</span>
          <span>
            Int = <strong className="text-cyan-300">{fmtSci(reg.intercept)}</strong>
          </span>
        </div>
      </div>

      {/* SVG Plot */}
      <div className="relative px-2 pt-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[272px] cursor-crosshair select-none block">
          {/* Y Grid */}
          {Array.from({ length: 5 }).map((_, i) => {
            const val = minY + (i / 4) * (maxY - minY);
            const y = yOf(val);
            return (
              <g key={i}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#1E293B" strokeWidth="0.7" strokeDasharray="2 3" />
                <text x={padL - 7} y={y + 3} textAnchor="end" fill="#64748B" fontSize="9" fontFamily="ui-monospace, monospace">
                  {fmtSci(val)}
                </text>
              </g>
            );
          })}

          {/* X Grid */}
          {Array.from({ length: 5 }).map((_, i) => {
            const val = minX + (i / 4) * (maxX - minX);
            const x = xOf(val);
            return (
              <g key={i}>
                <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#1E293B" strokeWidth="0.7" strokeDasharray="2 3" />
                <text x={x} y={padT + plotH + 14} textAnchor="middle" fill="#64748B" fontSize="9" fontFamily="ui-monospace, monospace">
                  {fmtSci(val)}
                </text>
              </g>
            );
          })}

          {/* x = 0 intercept reference */}
          {minX <= 0 && maxX >= 0 && (
            <line x1={xOf(0)} y1={padT} x2={xOf(0)} y2={padT + plotH} stroke="#334155" strokeWidth="1" />
          )}

          {/* 95% Confidence Band */}
          {ciPolygon && <polygon points={ciPolygon} fill="#22D3EE" fillOpacity="0.11" />}

          {/* Regression line spanning from minX to maxX */}
          <line
            x1={xOf(minX)}
            y1={yOf(reg.intercept + reg.slope * minX)}
            x2={xOf(maxX)}
            y2={yOf(reg.intercept + reg.slope * maxX)}
            stroke="#22D3EE"
            strokeWidth="2"
          />

          {/* Intercept pin at x = 0 */}
          {minX <= 0 && maxX >= 0 && (
            <circle cx={xOf(0)} cy={yOf(reg.intercept)} r="4" fill="#34D399" stroke="#070B14" strokeWidth="1.2" />
          )}

          {/* Residual stems + reflection scatter nodes */}
          {pts.map((p, idx) => {
            const cx = xOf(p.x);
            const cy = yOf(p.y);
            const fitCy = p.fitY !== undefined ? yOf(p.fitY) : cy;
            const isSel = idx === selectedPeakIdx;
            const isHov = idx === hoverIdx;
            const hklStr = p.hkl ? `(${p.hkl.join('')})` : `${p.twoTheta.toFixed(1)}°`;
            return (
              <g
                key={idx}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() => onSelectPeak(idx)}
                onDoubleClick={() => onToggleExclude(idx)}
                className="cursor-pointer"
              >
                {/* Residual stem */}
                {!p.isExcluded && (
                  <line
                    x1={cx}
                    y1={cy}
                    x2={cx}
                    y2={fitCy}
                    stroke="#F59E0B"
                    strokeOpacity={isSel || isHov ? 0.85 : 0.35}
                    strokeWidth={isSel || isHov ? 1.4 : 0.9}
                    strokeDasharray="2 2"
                  />
                )}
                {/* Node */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSel || isHov ? 6 : 4.2}
                  fill={p.isExcluded ? '#070B14' : isSel ? '#FCD34D' : '#22D3EE'}
                  stroke={p.isExcluded ? '#64748B' : '#070B14'}
                  strokeWidth={p.isExcluded ? 1.5 : 1.2}
                  strokeDasharray={p.isExcluded ? '2 1.5' : undefined}
                />
                {/* (hkl) label */}
                <text
                  x={cx}
                  y={Math.max(padT + 9, cy - 9)}
                  textAnchor="middle"
                  fill={p.isExcluded ? '#64748B' : isSel || isHov ? '#FCD34D' : '#CBD5E1'}
                  fontSize="9"
                  fontWeight={isSel || isHov ? 700 : 400}
                  fontFamily="ui-monospace, monospace"
                >
                  {hklStr}
                </text>
              </g>
            );
          })}

          {/* Axis labels */}
          <text x={padL + plotW / 2} y={H - 6} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="ui-monospace, monospace">
            {meta.xLabel}
          </text>
          <text
            x={14}
            y={padT + plotH / 2}
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="10"
            fontFamily="ui-monospace, monospace"
            transform={`rotate(-90 14 ${padT + plotH / 2})`}
          >
            {meta.yLabel}
          </text>
        </svg>
      </div>

      {/* Bottom HUD */}
      <div className="px-3.5 py-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#090E1A] text-[11px] font-mono tabular-nums text-slate-400">
        <div className="flex items-center gap-3">
          <span className="text-cyan-300">━ Fit ± 95% CI</span>
          <span className="text-emerald-300">● Intercept</span>
          <span className="text-slate-500">Click node to inspect · Double-click to exclude</span>
        </div>
        {activeFocus && (
          <div className="text-slate-200">
            2θ={activeFocus.twoTheta.toFixed(2)}° · β_s={activeFocus.betaSampleDeg.toFixed(3)}° · D_pk={activeFocus.singlePeakSizeNm.toFixed(1)} nm · Res={fmtSci(activeFocus.residual ?? 0)}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 2. Studentized Residuals & Leverage Diagnostic Strip
 */
export const IBResidualsBarGraphic: React.FC<{
  result: IBAdvancedResult;
  selectedPeakIdx: number;
  onSelectPeak: (idx: number) => void;
}> = ({ result, selectedPeakIdx, onSelectPeak }) => {
  const pts = result.pointsExtended || [];
  if (pts.length === 0) return null;

  const maxAbsStud = Math.max(2.5, ...pts.map((p) => Math.abs(p.studentizedResidual ?? 0)));

  return (
    <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Studentized Residuals & Reflection Fit Diagnostics
        </div>
        <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-3">
          <span>RMSE = {(result.regression.rmse ?? 0).toExponential(2)}</span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span>Durbin–Watson = {(result.regression.durbinWatson ?? 2).toFixed(2)}</span>
          {result.regression.fStatistic !== undefined && (
            <>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span>F = {result.regression.fStatistic.toFixed(1)}</span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2">
        {pts.map((p, idx) => {
          const stud = p.studentizedResidual ?? 0;
          const pct = clamp((Math.abs(stud) / maxAbsStud) * 100, 6, 100);
          const isWarn = Math.abs(stud) > 2.0;
          const isSel = idx === selectedPeakIdx;
          const hklStr = p.hkl ? `(${p.hkl.join('')})` : `${p.twoTheta.toFixed(1)}°`;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectPeak(idx)}
              className={`text-left px-2.5 py-2 rounded border transition-colors cursor-pointer ${
                p.isExcluded
                  ? 'opacity-45 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/30'
                  : isSel
                  ? 'border-cyan-500/70 bg-cyan-50/70 dark:bg-cyan-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/60 dark:bg-[#0E1424]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{hklStr}</span>
                <span className={isWarn ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}>
                  {stud >= 0 ? '+' : ''}
                  {stud.toFixed(2)}σ
                </span>
              </div>
              <div className="h-1.5 mt-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${isWarn ? 'bg-rose-500' : stud >= 0 ? 'bg-cyan-500' : 'bg-amber-500'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/**
 * 3. Signature Integral Breadth Geometric Inspector:
 *    Voigt Profile I(2θ) + Equivalent-Area Rectangle (Width β = Area / I_max)
 *    + FWHM Marker + Live Lorentzian (Size) vs Gaussian (Strain) Decomposition
 */
export const IBVoigtRectangleInspector: React.FC<{
  result: IBAdvancedResult;
  selectedPeakIdx: number;
  onSelectPeak: (idx: number) => void;
  voigtShapePhi: number;
  onChangeVoigtShapePhi: (phi: number) => void;
  instVoigtPhi: number;
}> = ({
  result,
  selectedPeakIdx,
  onSelectPeak,
  voigtShapePhi,
  onChangeVoigtShapePhi
}) => {
  const pts = result.pointsExtended || [];
  const pk = pts[selectedPeakIdx] || pts[0];

  const profileData = useMemo(() => {
    if (!pk) return null;
    const betaObs = Math.max(0.04, pk.betaObsDeg);
    const phi = clamp(pk.shapeFactorPhi ?? voigtShapePhi, IB_PHI_CAUCHY, IB_PHI_GAUSS);
    const fwhm = pk.fwhmObsDeg ?? betaObs * phi;
    const { fCauchy, fGauss, voigtK } = computeDeKeijserVoigtFractions(phi);

    // Synthesize exact Faddeeva-Voigt profile using area = iMax * betaObs
    const iMaxNorm = 1000;
    const areaNorm = iMaxNorm * betaObs;
    const synth = synthesizeIBPeakProfile(pk.twoTheta, fwhm, areaNorm, iMaxNorm, 120);
    const span = Math.max(betaObs * 3.2, 0.35);

    const curves = synth.dataPoints.map((pt) => {
      const dx = pt.twoTheta - pk.twoTheta;
      return {
        dx,
        twoTheta: pt.twoTheta,
        voigt: pt.exactVoigtIntensity / iMaxNorm,
        lorentz: (pt.cauchyIntensity / iMaxNorm) * fCauchy,
        gauss: (pt.gaussIntensity / iMaxNorm) * fGauss
      };
    });

    return {
      pk,
      betaObs,
      betaInst: pk.betaInstDeg,
      betaSample: pk.betaSampleDeg,
      fwhm,
      phi,
      fCauchy,
      fGauss,
      voigtK,
      span,
      curves
    };
  }, [pk, voigtShapePhi]);

  if (!profileData) return null;

  const W = 580;
  const H = 264;
  const padL = 48;
  const padR = 24;
  const padT = 26;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minDx = profileData.curves[0]?.dx ?? -1;
  const maxDx = profileData.curves[profileData.curves.length - 1]?.dx ?? 1;
  const xOf = (dx: number) => padL + clamp((dx - minDx) / Math.max(1e-5, maxDx - minDx), 0, 1) * plotW;
  const yOf = (v: number) => padT + (1 - clamp(v, 0, 1.08) / 1.08) * plotH;

  const voigtLine = profileData.curves
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${xOf(c.dx).toFixed(1)} ${yOf(c.voigt).toFixed(1)}`)
    .join(' ');
  const voigtArea = `${voigtLine} L ${xOf(maxDx).toFixed(1)} ${yOf(0).toFixed(1)} L ${xOf(minDx).toFixed(1)} ${yOf(0).toFixed(1)} Z`;
  const lorLine = profileData.curves
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${xOf(c.dx).toFixed(1)} ${yOf(c.lorentz).toFixed(1)}`)
    .join(' ');
  const gauLine = profileData.curves
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${xOf(c.dx).toFixed(1)} ${yOf(c.gauss).toFixed(1)}`)
    .join(' ');

  const rectLeftX = xOf(-profileData.betaObs / 2);
  const rectRightX = xOf(profileData.betaObs / 2);
  const fwhmLeftX = xOf(-profileData.fwhm / 2);
  const fwhmRightX = xOf(profileData.fwhm / 2);
  const yHalf = yOf(0.5);

  return (
    <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
      {/* Header & Peak Selector */}
      <div className="px-4 py-2.5 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-[#0A101D]">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-100">
            Integral Breadth Geometry & Voigt Decomposition
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] text-cyan-400">
            β = Area / I_max = {profileData.betaObs.toFixed(4)}°
          </span>
        </div>

        {/* Interactive peak selector */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {pts.map((p, idx) => {
            const active = idx === selectedPeakIdx;
            const hklStr = p.hkl ? `(${p.hkl.join('')})` : `${p.twoTheta.toFixed(1)}°`;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectPeak(idx)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono tabular-nums cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {hklStr}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Optical Diagram */}
      <div className="px-2 pt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[256px] block select-none">
          <defs>
            <linearGradient id="ibVoigtGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal gridlines */}
          {[0, 0.25, 0.5, 0.75, 1.0].map((v) => (
            <g key={v}>
              <line x1={padL} y1={yOf(v)} x2={W - padR} y2={yOf(v)} stroke="#1E293B" strokeWidth={v === 0 ? 1 : 0.7} strokeDasharray={v === 0 ? undefined : '2 3'} />
              <text x={padL - 7} y={yOf(v) + 3} textAnchor="end" fill="#64748B" fontSize="9" fontFamily="ui-monospace, monospace">
                {v.toFixed(2)}
              </text>
            </g>
          ))}

          {/* Equivalent-Area Rectangle (Height = I_max = 1.0, Width = β_obs) */}
          <rect
            x={rectLeftX}
            y={yOf(1.0)}
            width={Math.max(2, rectRightX - rectLeftX)}
            height={yOf(0) - yOf(1.0)}
            fill="#F59E0B"
            fillOpacity="0.11"
            stroke="#F59E0B"
            strokeWidth="1.3"
            strokeDasharray="4 3"
          />
          <text
            x={(rectLeftX + rectRightX) / 2}
            y={yOf(1.0) - 6}
            textAnchor="middle"
            fill="#FCD34D"
            fontSize="9.5"
            fontFamily="ui-monospace, monospace"
          >
            Equivalent Area Rectangle: β_obs = {profileData.betaObs.toFixed(3)}°
          </text>

          {/* Voigt area & curves */}
          <path d={voigtArea} fill="url(#ibVoigtGrad)" />
          <path d={lorLine} fill="none" stroke="#34D399" strokeWidth="1.4" strokeDasharray="3 3" strokeOpacity="0.85" />
          <path d={gauLine} fill="none" stroke="#A78BFA" strokeWidth="1.4" strokeDasharray="5 3" strokeOpacity="0.85" />
          <path d={voigtLine} fill="none" stroke="#22D3EE" strokeWidth="2.2" />

          {/* FWHM caliper at I = 0.5 */}
          <line x1={fwhmLeftX} y1={yHalf} x2={fwhmRightX} y2={yHalf} stroke="#F8FAFC" strokeWidth="1.4" />
          <circle cx={fwhmLeftX} cy={yHalf} r="3" fill="#F8FAFC" />
          <circle cx={fwhmRightX} cy={yHalf} r="3" fill="#F8FAFC" />
          <text
            x={fwhmRightX + 7}
            y={yHalf + 3}
            fill="#E2E8F0"
            fontSize="9.5"
            fontFamily="ui-monospace, monospace"
          >
            FWHM = {profileData.fwhm.toFixed(3)}° (φ = {profileData.phi.toFixed(3)})
          </text>

          {/* X-axis tick labels */}
          {[-1, -0.5, 0, 0.5, 1].map((frac) => {
            const dx = frac * maxDx;
            return (
              <text
                key={frac}
                x={xOf(dx)}
                y={padT + plotH + 15}
                textAnchor="middle"
                fill="#64748B"
                fontSize="9"
                fontFamily="ui-monospace, monospace"
              >
                {(profileData.pk.twoTheta + dx).toFixed(2)}°
              </text>
            );
          })}

          <text x={padL + plotW / 2} y={H - 5} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="ui-monospace, monospace">
            Diffraction Angle 2θ (deg)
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
            Norm. Intensity
          </text>
        </svg>
      </div>

      {/* Interactive Shape Factor φ Scrubber + Single-Line Component Readout */}
      <div className="px-4 py-3 border-t border-slate-800/80 bg-[#090E1A] space-y-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0">
            Voigt Shape φ = FWHM/β
          </span>
          <input
            type="range"
            min={Number(IB_PHI_CAUCHY.toFixed(4))}
            max={Number(IB_PHI_GAUSS.toFixed(4))}
            step={0.005}
            value={voigtShapePhi}
            onChange={(e) => onChangeVoigtShapePhi(Number(e.target.value))}
            className="flex-1 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
            aria-label="Voigt shape factor phi scrubber"
          />
          <span className="font-mono text-[11px] tabular-nums text-cyan-300 whitespace-nowrap shrink-0">
            {voigtShapePhi.toFixed(3)} ({voigtShapePhi < 0.72 ? 'Cauchy/Size-dominated' : voigtShapePhi > 0.86 ? 'Gaussian/Strain-dominated' : 'Mixed Voigt'})
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80 text-[11px] font-mono tabular-nums">
          <div>
            <div className="text-slate-500">Cauchy Size (β_L)</div>
            <div className="text-emerald-300 font-semibold mt-0.5">
              {(profileData.pk.cauchyBetaL_deg ?? 0).toFixed(4)}° ({(profileData.fCauchy * 100).toFixed(0)}%)
            </div>
          </div>
          <div>
            <div className="text-slate-500">Gaussian Strain (β_G)</div>
            <div className="text-violet-300 font-semibold mt-0.5">
              {(profileData.pk.gaussianBetaG_deg ?? 0).toFixed(4)}° ({(profileData.fGauss * 100).toFixed(0)}%)
            </div>
          </div>
          <div>
            <div className="text-slate-500">Deconvolved β_sample</div>
            <div className="text-cyan-300 font-semibold mt-0.5">
              {profileData.betaSample.toFixed(4)}° (inst {profileData.betaInst.toFixed(3)}°)
            </div>
          </div>
          <div>
            <div className="text-slate-500">Single-Line D_V / D_A</div>
            <div className="text-slate-100 font-semibold mt-0.5">
              {(profileData.pk.volumeWeightedSizeDvNm ?? profileData.pk.singlePeakSizeNm).toFixed(1)} / {(profileData.pk.areaWeightedSizeDaNm ?? profileData.pk.singlePeakSizeNm * 0.65).toFixed(1)} nm
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 4. 7-Model Integral Breadth Benchmark Matrix (Interactive Click-to-Select Model)
 */
export const IBModelBenchmarkMatrixGraphic: React.FC<{
  result: IBAdvancedResult;
  activeSeparationMethod: IBSeparationMethodKey;
  onSelectModel: (method: IBSeparationMethodKey) => void;
}> = ({ result, activeSeparationMethod, onSelectModel }) => {
  const models = result.modelComparisons || [];
  if (models.length === 0) return null;

  const modelNameToKey: Record<IBModelComparisonItem['modelName'], IBSeparationMethodKey> = {
    UDM: 'udm',
    USDM: 'usdm',
    UDEDM: 'udedm',
    SSP: 'ssp',
    'Halder-Wagner': 'hw',
    mWH: 'mwh',
    'Gaussian-WH': 'gwh'
  };

  const maxSize = Math.max(10, ...models.map((m) => Math.min(400, m.sizeNm)));
  const maxStrain = Math.max(0.05, ...models.map((m) => m.strainPercent));

  return (
    <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-900 dark:text-white">
            7-Model Integral Breadth Benchmark Matrix
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Click any model to activate its regression plot
          </span>
        </div>
        {result.exactVoigtBenchmark && (
          <div className="font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-400">
            Exact Voigt NLS: D_V={result.exactVoigtBenchmark.sizeNm.toFixed(1)} nm · ε={result.exactVoigtBenchmark.strainPercent.toFixed(3)}% · R²={result.exactVoigtBenchmark.rSquaredBeta.toFixed(4)}
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A101D] text-[11px] font-sans text-slate-500 dark:text-slate-400">
              <th className="px-4 py-2 font-medium">Model</th>
              <th className="px-3 py-2 font-medium min-w-[155px]">Crystallite Size D_V (nm)</th>
              <th className="px-3 py-2 font-medium min-w-[140px]">Microstrain ε (%)</th>
              <th className="px-3 py-2 font-medium">R²</th>
              <th className="px-3 py-2 font-medium text-right">Regime</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
            {models.map((item) => {
              const key = modelNameToKey[item.modelName];
              const isActive = key === activeSeparationMethod;
              const sizePct = clamp((Math.min(400, item.sizeNm) / maxSize) * 100, 4, 100);
              const strainPct = clamp((item.strainPercent / maxStrain) * 100, 3, 100);
              return (
                <tr
                  key={item.modelName}
                  onClick={() => onSelectModel(key)}
                  className={`cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-cyan-50/80 dark:bg-cyan-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                  }`}
                >
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className={`font-sans font-semibold ${isActive ? 'text-cyan-700 dark:text-cyan-300' : 'text-slate-900 dark:text-slate-100'}`}>
                        {item.modelName}
                      </span>
                      {item.isBestFit && (
                        <span className="text-[10px] font-sans font-medium text-emerald-700 dark:text-emerald-400">
                          ● Best fit
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.sizeNm.toFixed(1)}
                      </span>
                      {item.sizeErrorNm !== undefined && (
                        <span className="text-[10px] text-slate-400">±{item.sizeErrorNm.toFixed(1)}</span>
                      )}
                    </div>
                    <div className="h-1.5 mt-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-cyan-500 dark:bg-cyan-400" style={{ width: `${sizePct}%` }} />
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        {item.strainPercent.toFixed(3)}%
                      </span>
                      {item.strainErrorPercent !== undefined && (
                        <span className="text-[10px] text-slate-400">±{item.strainErrorPercent.toFixed(3)}</span>
                      )}
                    </div>
                    <div className="h-1.5 mt-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-amber-500 dark:bg-amber-400" style={{ width: `${strainPct}%` }} />
                    </div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={
                        item.rSquared >= 0.96
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : item.rSquared >= 0.85
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }
                    >
                      {item.rSquared.toFixed(4)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap font-sans text-[11px] text-slate-500 dark:text-slate-400">
                    {item.fitRegime === 'nnls_zero_strain'
                      ? 'Zero-strain floor'
                      : item.fitRegime === 'exact_voigt_nls'
                      ? 'Nonlinear Voigt'
                      : 'Linear'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/**
 * 5. Visual Reflections Matrix Table (Synced Optical Stick Strip + Breadth & Cauchy/Gauss Bars + Inline CRUD)
 */
export const IBReflectionsMatrixTable: React.FC<{
  parsedPeaks: IBAdvancedInput[];
  result: IBAdvancedResult;
  excludedIndices: number[];
  selectedPeakIdx: number;
  onSelectPeak: (idx: number) => void;
  onToggleExclude: (idx: number) => void;
  onRestoreAllExcluded: () => void;
  onUpdatePeak: (idx: number, updated: IBAdvancedInput) => void;
  onAddPeak: (pk: IBAdvancedInput) => void;
  onDeletePeak: (idx: number) => void;
}> = ({
  parsedPeaks,
  result,
  excludedIndices,
  selectedPeakIdx,
  onSelectPeak,
  onToggleExclude,
  onRestoreAllExcluded,
  onUpdatePeak,
  onAddPeak,
  onDeletePeak
}) => {
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [draft, setDraft] = useState({ twoTheta: '', area: '', iMax: '', hkl: '' });
  const [showAdd, setShowAdd] = useState(false);
  const [newPeak, setNewPeak] = useState({ twoTheta: '85.00', area: '420', iMax: '850', hkl: '3 3 1' });

  const ext = result.pointsExtended || [];
  const maxBeta = Math.max(0.1, ...ext.map((p) => p.betaObsDeg));

  const startEdit = (idx: number) => {
    const pk = parsedPeaks[idx];
    if (!pk) return;
    setEditingIdx(idx);
    setDraft({
      twoTheta: pk.twoTheta.toFixed(2),
      area: pk.area.toFixed(1),
      iMax: pk.iMax.toFixed(0),
      hkl: pk.hkl ? pk.hkl.join(' ') : ''
    });
  };

  const parseHkl = (s: string): [number, number, number] | undefined => {
    const nums = s
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter((n) => Number.isFinite(n));
    return nums.length === 3 ? [nums[0], nums[1], nums[2]] : undefined;
  };

  const commitEdit = (idx: number) => {
    const tt = Number(draft.twoTheta);
    const ar = Number(draft.area);
    const im = Number(draft.iMax);
    if (Number.isFinite(tt) && Number.isFinite(ar) && Number.isFinite(im) && ar > 0 && im > 0) {
      onUpdatePeak(idx, { twoTheta: tt, area: ar, iMax: im, hkl: parseHkl(draft.hkl) });
    }
    setEditingIdx(null);
  };

  const handleAdd = () => {
    const tt = Number(newPeak.twoTheta);
    const ar = Number(newPeak.area);
    const im = Number(newPeak.iMax);
    if (!Number.isFinite(tt) || !Number.isFinite(ar) || !Number.isFinite(im) || ar <= 0 || im <= 0) return;
    onAddPeak({ twoTheta: tt, area: ar, iMax: im, hkl: parseHkl(newPeak.hkl) });
    setShowAdd(false);
  };

  return (
    <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-900 dark:text-white">
            Bragg Reflections & Breadth Matrix
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {parsedPeaks.length - excludedIndices.length}/{parsedPeaks.length} active peaks
          </span>
        </div>

        <div className="flex items-center gap-2">
          {excludedIndices.length > 0 && (
            <button
              type="button"
              onClick={onRestoreAllExcluded}
              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-cyan-500/60 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restore {excludedIndices.length}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="px-2.5 py-1 rounded bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white text-[11px] font-medium flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Add Peak</span>
          </button>
        </div>
      </div>

      {/* Inline Add Peak Bar */}
      {showAdd && (
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0A101D] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-end gap-2 text-xs">
          <div className="w-24">
            <label className="block text-[10px] text-slate-500 mb-0.5">2θ (°)</label>
            <input type="number" step="0.05" value={newPeak.twoTheta} onChange={(e) => setNewPeak({ ...newPeak, twoTheta: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B14] font-mono text-xs" />
          </div>
          <div className="w-24">
            <label className="block text-[10px] text-slate-500 mb-0.5">Area (cts·°)</label>
            <input type="number" step="1" value={newPeak.area} onChange={(e) => setNewPeak({ ...newPeak, area: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B14] font-mono text-xs" />
          </div>
          <div className="w-24">
            <label className="block text-[10px] text-slate-500 mb-0.5">I_max (cts)</label>
            <input type="number" step="10" value={newPeak.iMax} onChange={(e) => setNewPeak({ ...newPeak, iMax: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B14] font-mono text-xs" />
          </div>
          <div className="w-24">
            <label className="block text-[10px] text-slate-500 mb-0.5">h k l</label>
            <input type="text" value={newPeak.hkl} onChange={(e) => setNewPeak({ ...newPeak, hkl: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B14] font-mono text-xs" />
          </div>
          <div className="flex items-center gap-1.5 ml-auto">
            <button type="button" onClick={handleAdd} className="px-3 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium cursor-pointer">
              Insert
            </button>
            <button type="button" onClick={() => setShowAdd(false)} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs cursor-pointer">
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A101D] text-[11px] font-sans text-slate-500 dark:text-slate-400">
              <th className="px-3 py-2 font-medium">2θ / (hkl)</th>
              <th className="px-3 py-2 font-medium">d (Å)</th>
              <th className="px-3 py-2 font-medium min-w-[130px]">β_obs → β_s (°)</th>
              <th className="px-3 py-2 font-medium min-w-[140px]">β_L (Size) / β_G (Strain)</th>
              <th className="px-3 py-2 font-medium">D_pk (nm)</th>
              <th className="px-3 py-2 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
            {parsedPeaks.map((pk, idx) => {
              const row = ext[idx];
              const isExcluded = excludedIndices.includes(idx);
              const isSel = idx === selectedPeakIdx;
              const isEdit = editingIdx === idx;
              const betaObs = row?.betaObsDeg ?? pk.area / Math.max(1e-6, pk.iMax);
              const betaS = row?.betaSampleDeg ?? betaObs;
              const betaL = row?.cauchyBetaL_deg ?? 0;
              const betaG = row?.gaussianBetaG_deg ?? 0;
              const totalLG = Math.max(1e-5, betaL + betaG);

              return (
                <tr
                  key={idx}
                  onClick={() => !isEdit && onSelectPeak(idx)}
                  className={`transition-colors ${
                    isExcluded
                      ? 'opacity-40 bg-slate-50/70 dark:bg-slate-900/30'
                      : isSel
                      ? 'bg-cyan-50/80 dark:bg-cyan-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-900/45 cursor-pointer'
                  }`}
                >
                  <td className="px-3 py-2 whitespace-nowrap">
                    {isEdit ? (
                      <div className="flex gap-1">
                        <input type="number" step="0.05" value={draft.twoTheta} onChange={(e) => setDraft({ ...draft, twoTheta: e.target.value })} className="w-16 px-1.5 py-0.5 rounded border border-cyan-500 bg-white dark:bg-[#070B14] text-xs" />
                        <input type="text" value={draft.hkl} onChange={(e) => setDraft({ ...draft, hkl: e.target.value })} className="w-14 px-1.5 py-0.5 rounded border border-slate-400 bg-white dark:bg-[#070B14] text-xs" />
                      </div>
                    ) : (
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{pk.twoTheta.toFixed(2)}°</span>
                        {pk.hkl && <span className="ml-1.5 text-[11px] text-cyan-700 dark:text-cyan-400">({pk.hkl.join('')})</span>}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-400">
                    {row?.dSpacing ? row.dSpacing.toFixed(3) : '—'}
                  </td>

                  <td className="px-3 py-2 whitespace-nowrap">
                    {isEdit ? (
                      <div className="flex gap-1">
                        <input type="number" step="1" value={draft.area} onChange={(e) => setDraft({ ...draft, area: e.target.value })} className="w-16 px-1.5 py-0.5 rounded border border-amber-500 bg-white dark:bg-[#070B14] text-xs" title="Area" />
                        <input type="number" step="10" value={draft.iMax} onChange={(e) => setDraft({ ...draft, iMax: e.target.value })} className="w-16 px-1.5 py-0.5 rounded border border-amber-500 bg-white dark:bg-[#070B14] text-xs" title="I_max" />
                      </div>
                    ) : (
                      <div className="w-32">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-500">{betaObs.toFixed(3)}</span>
                          <span className="text-cyan-700 dark:text-cyan-300 font-semibold">→ {betaS.toFixed(3)}</span>
                        </div>
                        <div className="h-1.5 mt-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-cyan-500 dark:bg-cyan-400" style={{ width: `${clamp((betaS / maxBeta) * 100, 4, 100)}%` }} />
                        </div>
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2">
                    <div className="min-w-[130px]">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="text-emerald-700 dark:text-emerald-400">L {betaL.toFixed(3)}°</span>
                        <span className="text-violet-700 dark:text-violet-400">G {betaG.toFixed(3)}°</span>
                      </div>
                      <div className="h-1.5 mt-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
                        <div className="h-full bg-emerald-500" style={{ width: `${(betaL / totalLG) * 100}%` }} />
                        <div className="h-full bg-violet-500" style={{ width: `${(betaG / totalLG) * 100}%` }} />
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-2 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                    {row ? row.singlePeakSizeNm.toFixed(1) : '—'}
                  </td>

                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {isEdit ? (
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={(e) => { e.stopPropagation(); commitEdit(idx); }} className="p-1 rounded bg-emerald-600 text-white cursor-pointer"><Check className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={(e) => { e.stopPropagation(); setEditingIdx(null); }} className="p-1 rounded border border-slate-300 dark:border-slate-700 text-slate-500 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={(e) => { e.stopPropagation(); startEdit(idx); }} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer" title="Edit peak">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={(e) => { e.stopPropagation(); onToggleExclude(idx); }} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer" title={isExcluded ? 'Include peak' : 'Exclude outlier'}>
                          {isExcluded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        {parsedPeaks.length > 2 && (
                          <button type="button" onClick={(e) => { e.stopPropagation(); onDeletePeak(idx); }} className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950/50 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer" title="Delete peak">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
