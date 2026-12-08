import React, { useId } from 'react';
import { IBAdvancedResult, IBModelComparisonItem } from '../../types';
import {
  IB_PHI_CAUCHY,
  IB_PHI_GAUSS,
  IBSeparationMethodKey,
  computeDeKeijserVoigtFractions,
  computeExactPseudoVoigtEtaFromPhi,
  computeVoigtH,
  computeErfcx,
} from '../../utils/physics';

/* ============================================================================
 * 1. Workstation Geometric Emblem (Faddeeva-Voigt Peak + Stokes-Wilson Box)
 * ============================================================================ */
export const IBWorkstationEmblem: React.FC<{ dark?: boolean }> = ({ dark = true }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 44 44"
      className="w-11 h-11 shrink-0 select-none"
      role="img"
      aria-label="Integral Breadth Voigt Deconvolution Emblem"
    >
      <defs>
        <linearGradient id={`ibEmbBg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={dark ? '#111827' : '#F8FAFC'} />
          <stop offset="100%" stopColor={dark ? '#060A13' : '#EFF6FF'} />
        </linearGradient>
        <linearGradient id={`ibEmbFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EC4899" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#EC4899" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <rect
        x="1.5"
        y="1.5"
        width="41"
        height="41"
        rx="10"
        fill={`url(#ibEmbBg-${uid})`}
        stroke={dark ? '#334155' : '#CBD5E1'}
        strokeWidth="1.2"
      />
      {/* Subtle coordinate crosshair */}
      <line x1="7" y1="34" x2="37" y2="34" stroke={dark ? '#334155' : '#CBD5E1'} strokeWidth="1" />
      <line x1="22" y1="8" x2="22" y2="36" stroke={dark ? '#1E293B' : '#E2E8F0'} strokeWidth="0.9" strokeDasharray="2 2" />
      {/* Equivalent Stokes-Wilson Rectangle (Area = I_max * beta_IB) */}
      <rect
        x="15"
        y="11"
        width="14"
        height="23"
        fill="#10B981"
        fillOpacity={dark ? '0.14' : '0.12'}
        stroke="#10B981"
        strokeWidth="1.2"
        strokeDasharray="2.5 1.8"
        rx="1"
      />
      {/* Voigt Diffraction Peak */}
      <path
        d="M 7 34 C 13 33.5, 16 27, 18.5 18 C 20 12.8, 21 11, 22 11 C 23 11, 24 12.8, 25.5 18 C 28 27, 31 33.5, 37 34 Z"
        fill={`url(#ibEmbFill-${uid})`}
      />
      <path
        d="M 7 34 C 13 33.5, 16 27, 18.5 18 C 20 12.8, 21 11, 22 11 C 23 11, 24 12.8, 25.5 18 C 28 27, 31 33.5, 37 34"
        fill="none"
        stroke="#EC4899"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* FWHM Caliper line at 0.5 I_max */}
      <line x1="16.5" y1="22.5" x2="27.5" y2="22.5" stroke="#38BDF8" strokeWidth="1.4" />
      <circle cx="16.5" cy="22.5" r="1.6" fill="#38BDF8" />
      <circle cx="27.5" cy="22.5" r="1.6" fill="#38BDF8" />
      {/* Peak apex node */}
      <circle cx="22" cy="11" r="2" fill="#F472B6" />
    </svg>
  );
};

/* ============================================================================
 * 2. Header Live Voigt & Stokes-Wilson Telemetry Optical Strip
 * ============================================================================ */
export const IBHeaderVoigtStrip: React.FC<{
  result: IBAdvancedResult | null;
  voigtShapePhi: number;
  wavelength: number;
  separationMethod: IBSeparationMethodKey;
}> = ({ result, voigtShapePhi, wavelength, separationMethod }) => {
  const uid = useId().replace(/:/g, '');
  const phi = Math.min(IB_PHI_GAUSS, Math.max(IB_PHI_CAUCHY, voigtShapePhi));
  const fracs = computeDeKeijserVoigtFractions(phi);
  const h0 = fracs.voigtK > 100 ? 1 : computeErfcx(fracs.voigtK);

  const W = 276;
  const H = 68;
  const cx = 86;
  const baseY = 52;
  const peakH = 38;
  const boxHalfW = 24;
  const fwhmHalfW = boxHalfW * phi;

  const curvePts: string[] = [];
  for (let i = 0; i <= 56; i++) {
    const px = 14 + (i / 56) * 144;
    const dx = (px - cx) / (boxHalfW * 2); // in units of beta
    let v = 0;
    if (fracs.fGauss < 1e-4) {
      const gL = Math.max(1e-4, fracs.fCauchy / Math.PI);
      v = 1 / (1 + (dx / gL) * (dx / gL));
    } else if (fracs.fCauchy < 1e-4) {
      const uG = (Math.sqrt(Math.PI) * dx) / fracs.fGauss;
      v = Math.exp(-uG * uG);
    } else {
      const uV = (Math.sqrt(Math.PI) * dx) / fracs.fGauss;
      v = Math.min(1, Math.max(0, computeVoigtH(fracs.voigtK, uV) / Math.max(1e-12, h0)));
    }
    curvePts.push(`${px.toFixed(1)},${(baseY - v * peakH).toFixed(1)}`);
  }

  const areaPoly = `14,${baseY} ${curvePts.join(' ')} 158,${baseY}`;
  const cauchyPct = Math.round(fracs.fCauchy * 100);
  const gaussPct = Math.round(fracs.fGauss * 100);
  const kev = 12.3984 / Math.max(0.1, wavelength);
  const activeCount = (result?.pointsExtended || []).filter((p) => !p.isExcluded).length;
  const r2 = result?.regression.rSquared ?? 0;

  return (
    <div className="bg-[#060A13] border border-slate-800 rounded-xl px-2.5 py-2 shrink-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-[264px] h-[64px] block select-none font-mono"
        role="img"
        aria-label="Live Voigt profile and Cauchy-Gaussian decomposition strip"
      >
        <defs>
          <linearGradient id={`ibHdrGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EC4899" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#EC4899" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Left optical scope */}
        <rect x="6" y="4" width="160" height="58" rx="4" fill="#0B1120" stroke="#1E293B" strokeWidth="0.9" />
        <line x1="14" y1={baseY} x2="158" y2={baseY} stroke="#334155" strokeWidth="0.9" />

        {/* Equivalent box */}
        <rect
          x={cx - boxHalfW}
          y={baseY - peakH}
          width={boxHalfW * 2}
          height={peakH}
          fill="#10B981"
          fillOpacity="0.11"
          stroke="#10B981"
          strokeWidth="1"
          strokeDasharray="3 2"
        />

        {/* Voigt peak */}
        <polygon points={areaPoly} fill={`url(#ibHdrGrad-${uid})`} />
        <polyline fill="none" stroke="#F472B6" strokeWidth="1.7" points={curvePts.join(' ')} />

        {/* FWHM caliper */}
        <line
          x1={cx - fwhmHalfW}
          y1={baseY - peakH * 0.5}
          x2={cx + fwhmHalfW}
          y2={baseY - peakH * 0.5}
          stroke="#38BDF8"
          strokeWidth="1.3"
        />
        <circle cx={cx - fwhmHalfW} cy={baseY - peakH * 0.5} r="1.8" fill="#38BDF8" />
        <circle cx={cx + fwhmHalfW} cy={baseY - peakH * 0.5} r="1.8" fill="#38BDF8" />

        <text x="12" y="14" fill="#94A3B8" fontSize="7" fontWeight="600">
          φ={phi.toFixed(3)}
        </text>
        <text x="160" y="14" textAnchor="end" fill="#10B981" fontSize="7" fontWeight="700">
          {separationMethod.toUpperCase()}
        </text>
        <text x="86" y="60" textAnchor="middle" fill="#64748B" fontSize="6.5">
          Area = I_max · β_IB
        </text>

        {/* Right Telemetry Stack */}
        <text x="174" y="14" fill="#94A3B8" fontSize="7" fontWeight="600">
          VOIGT SHARE
        </text>
        <text x="270" y="14" textAnchor="end" fill="#E2E8F0" fontSize="7.2" fontWeight="700">
          {activeCount} peaks
        </text>

        {/* f_C / f_G stacked bar */}
        <rect x="174" y="19" width="96" height="6" rx="2" fill="#1E293B" />
        <rect
          x="174"
          y="19"
          width={Math.max(4, (fracs.fCauchy / Math.max(0.01, fracs.fCauchy + fracs.fGauss)) * 96)}
          height="6"
          rx="2"
          fill="#38BDF8"
        />
        <rect
          x={174 + (fracs.fCauchy / Math.max(0.01, fracs.fCauchy + fracs.fGauss)) * 96}
          y="19"
          width={Math.max(4, (fracs.fGauss / Math.max(0.01, fracs.fCauchy + fracs.fGauss)) * 96)}
          height="6"
          rx="2"
          fill="#F59E0B"
        />
        <text x="174" y="34" fill="#38BDF8" fontSize="7">
          f_C {cauchyPct}%
        </text>
        <text x="270" y="34" textAnchor="end" fill="#F59E0B" fontSize="7">
          f_G {gaussPct}%
        </text>

        <line x1="174" y1="41" x2="270" y2="41" stroke="#1E293B" strokeWidth="0.8" />
        <text x="174" y="52" fill="#94A3B8" fontSize="7">
          {kev.toFixed(2)} keV
        </text>
        <text
          x="270"
          y="52"
          textAnchor="end"
          fill={r2 >= 0.95 ? '#10B981' : r2 >= 0.85 ? '#C084FC' : '#F59E0B'}
          fontSize="7.6"
          fontWeight="700"
        >
          R² {result ? r2.toFixed(4) : '—'}
        </text>
        <text x="174" y="62" fill="#64748B" fontSize="6.5">
          k = {fracs.voigtK < 50 ? fracs.voigtK.toFixed(2) : '∞'}
        </text>
        <text x="270" y="62" textAnchor="end" fill="#64748B" fontSize="6.5">
          η = {(computeExactPseudoVoigtEtaFromPhi(phi) * 100).toFixed(0)}%
        </text>
      </svg>
    </div>
  );
};

/* ============================================================================
 * 3. Five Executive KPI Micro-Visualizations
 * ============================================================================ */

/** KPI 1: Log-scale domain span comparing Area-weighted Da, Volume-weighted Dv, and Spherical D_sph */
export const KpiIBDomainPolydispersityBar: React.FC<{
  dVolNm: number;
  dAreaNm?: number;
  dSphNm?: number;
  dark?: boolean;
}> = ({ dVolNm, dAreaNm, dSphNm, dark = true }) => {
  const minLog = Math.log10(3);
  const maxLog = Math.log10(300);
  const pos = (v: number) => {
    if (!v || v <= 0) return 0;
    const clamped = Math.min(300, Math.max(3, v));
    return ((Math.log10(clamped) - minLog) / (maxLog - minLog)) * 100;
  };
  const pDa = pos(dAreaNm || dVolNm * 0.65);
  const pDv = pos(dVolNm);
  const pSph = pos(dSphNm || dVolNm * (4 / 3));

  return (
    <svg viewBox="0 0 180 28" className="w-full h-7 block select-none font-mono" aria-hidden="true">
      {/* Track */}
      <rect x="4" y="11" width="172" height="5" rx="2.5" fill={dark ? '#1E293B' : '#E2E8F0'} />
      {/* Polydispersity span from Da to D_sph */}
      {dVolNm > 0 && (
        <rect
          x={4 + (Math.min(pDa, pSph) / 100) * 172}
          y="11"
          width={Math.max(3, (Math.abs(pSph - pDa) / 100) * 172)}
          height="5"
          rx="2"
          fill="#10B981"
          fillOpacity="0.4"
        />
      )}
      {/* Da tick */}
      {dVolNm > 0 && (
        <line
          x1={4 + (pDa / 100) * 172}
          y1="7"
          x2={4 + (pDa / 100) * 172}
          y2="19"
          stroke="#38BDF8"
          strokeWidth="1.6"
        />
      )}
      {/* Dv primary marker */}
      {dVolNm > 0 && (
        <circle cx={4 + (pDv / 100) * 172} cy="13.5" r="3.6" fill="#10B981" stroke={dark ? '#0B0F19' : '#FFFFFF'} strokeWidth="1.2" />
      )}
      {/* D_sph tick */}
      {dVolNm > 0 && (
        <line
          x1={4 + (pSph / 100) * 172}
          y1="8"
          x2={4 + (pSph / 100) * 172}
          y2="18"
          stroke="#F472B6"
          strokeWidth="1.4"
        />
      )}
      <text x="4" y="26" fill={dark ? '#64748B' : '#64748B'} fontSize="6.5">3nm</text>
      <text x="90" y="26" textAnchor="middle" fill={dark ? '#94A3B8' : '#475569'} fontSize="6.5">Da · Dv · D_sph</text>
      <text x="176" y="26" textAnchor="end" fill={dark ? '#64748B' : '#64748B'} fontSize="6.5">300nm</text>
    </svg>
  );
};

/** KPI 2: Strain Regime Meter showing upper-bound ε & RMS strain magnitude */
export const KpiIBVoigtStrainGauge: React.FC<{
  strainPercent: number;
  rmsStrainPercent?: number;
  dark?: boolean;
}> = ({ strainPercent, rmsStrainPercent, dark = true }) => {
  const epsMilli = (strainPercent / 100) * 1000;
  const rmsMilli = ((rmsStrainPercent ?? strainPercent * Math.sqrt(2 / Math.PI)) / 100) * 1000;
  const maxScale = Math.max(4, epsMilli * 1.35);
  const wEps = Math.min(172, Math.max(4, (epsMilli / maxScale) * 172));
  const wRms = Math.min(172, Math.max(3, (rmsMilli / maxScale) * 172));

  return (
    <svg viewBox="0 0 180 28" className="w-full h-7 block select-none font-mono" aria-hidden="true">
      <rect x="4" y="8" width="172" height="5" rx="2.5" fill={dark ? '#1E293B' : '#E2E8F0'} />
      <rect x="4" y="8" width={wEps} height="5" rx="2.5" fill="#06B6D4" fillOpacity="0.45" />
      <rect x="4" y="8" width={wRms} height="5" rx="2.5" fill="#06B6D4" />
      {/* Scale ticks */}
      {[0.25, 0.5, 0.75].map((t) => (
        <line
          key={t}
          x1={4 + t * 172}
          y1="6"
          x2={4 + t * 172}
          y2="15"
          stroke={dark ? '#0B0F19' : '#FFFFFF'}
          strokeWidth="1"
        />
      ))}
      <text x="4" y="24" fill="#06B6D4" fontSize="6.5">RMS {rmsMilli.toFixed(2)}</text>
      <text x="176" y="24" textAnchor="end" fill={dark ? '#64748B' : '#64748B'} fontSize="6.5">
        ε {epsMilli.toFixed(2)}×10⁻³
      </text>
    </svg>
  );
};

/** KPI 3: Elastic Stress & Energy Density Bar */
export const KpiIBStressEnergyMeter: React.FC<{
  stressMPa?: number;
  energyKjM3?: number;
  youngsModulusGPa: number;
  dark?: boolean;
}> = ({ stressMPa = 0, energyKjM3 = 0, youngsModulusGPa, dark = true }) => {
  const norm = Math.min(1, Math.max(0, stressMPa / Math.max(400, stressMPa * 1.25)));
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 180 28" className="w-full h-7 block select-none font-mono" aria-hidden="true">
      <defs>
        <linearGradient id={`ibStressGrad-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect x="4" y="8" width="172" height="5" rx="2.5" fill={dark ? '#1E293B' : '#E2E8F0'} />
      <rect x="4" y="8" width={Math.max(4, norm * 172)} height="5" rx="2.5" fill={`url(#ibStressGrad-${uid})`} />
      <text x="4" y="24" fill={dark ? '#94A3B8' : '#475569'} fontSize="6.5">
        E₀ {youngsModulusGPa} GPa
      </text>
      <text x="176" y="24" textAnchor="end" fill="#EC4899" fontSize="6.5">
        u {energyKjM3.toFixed(1)} kJ/m³
      </text>
    </svg>
  );
};

/** KPI 4: Dynamic Dislocation Density Lattice Field (⊥ cores) */
export const KpiIBDislocationField: React.FC<{
  dislocation10_14?: number;
  dark?: boolean;
}> = ({ dislocation10_14 = 0, dark = true }) => {
  // Number of dislocation cores scales logarithmically with density
  const logCount = dislocation10_14 > 0 ? Math.min(9, Math.max(2, Math.round(2 + Math.log10(dislocation10_14 + 1) * 3.2))) : 2;
  const coords = [
    [22, 13], [52, 19], [80, 11], [112, 18], [146, 12],
    [36, 17], [96, 16], [130, 11], [164, 18]
  ];
  return (
    <svg viewBox="0 0 180 28" className="w-full h-7 block select-none font-mono" aria-hidden="true">
      <rect x="4" y="4" width="172" height="20" rx="4" fill={dark ? '#070A12' : '#F8FAFC'} stroke={dark ? '#1E293B' : '#E2E8F0'} strokeWidth="0.9" />
      {/* Lattice guide lines */}
      {[10, 14, 18].map((y) => (
        <line key={y} x1="8" y1={y} x2="172" y2={y} stroke={dark ? '#1E293B' : '#E2E8F0'} strokeWidth="0.7" />
      ))}
      {coords.slice(0, logCount).map(([x, y], i) => (
        <g key={i} transform={`translate(${x}, ${y})`}>
          <circle cx="0" cy="0" r="4.5" fill="#F59E0B" fillOpacity="0.14" />
          <line x1="-3" y1="2" x2="3" y2="2" stroke="#F59E0B" strokeWidth="1.2" />
          <line x1="0" y1="2" x2="0" y2="-3" stroke="#F59E0B" strokeWidth="1.2" />
        </g>
      ))}
    </svg>
  );
};

/** KPI 5: Semicircular Precision R² Arc Dial */
export const KpiIBFitQualityDial: React.FC<{
  rSquared: number;
  dark?: boolean;
}> = ({ rSquared, dark = true }) => {
  const clamped = Math.min(1, Math.max(0, rSquared));
  const arcLen = Math.PI * 22; // r = 22
  const fillLen = clamped * arcLen;
  const strokeColor = clamped >= 0.95 ? '#10B981' : clamped >= 0.85 ? '#A855F7' : '#F59E0B';
  // 0.92 nominal threshold angle (from PI to 0)
  const threshAngle = Math.PI * (1 - 0.92);
  const tx = 30 + Math.cos(threshAngle) * 22;
  const ty = 26 - Math.sin(threshAngle) * 22;

  return (
    <svg viewBox="0 0 60 30" className="w-14 h-7 shrink-0 select-none" aria-hidden="true">
      <path
        d="M 8 26 A 22 22 0 0 1 52 26"
        fill="none"
        stroke={dark ? '#1E293B' : '#E2E8F0'}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M 8 26 A 22 22 0 0 1 52 26"
        fill="none"
        stroke={strokeColor}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={`${fillLen.toFixed(1)} ${arcLen.toFixed(1)}`}
      />
      {/* 0.92 calibration tick */}
      <circle cx={tx} cy={ty} r="1.8" fill={dark ? '#F8FAFC' : '#0F172A'} />
    </svg>
  );
};

/* ============================================================================
 * 4. Model Matrix Convergence Bar Strip (Exact Voigt NLS + 7 Linear Models)
 * ============================================================================ */
export const IBModelMatrixCompareStrip: React.FC<{
  comparisons: IBModelComparisonItem[];
  exactVoigt?: IBAdvancedResult['exactVoigtBenchmark'];
  activeMethod: IBSeparationMethodKey;
  isExactVoigtActive: boolean;
  onSelectMethod: (m: IBSeparationMethodKey) => void;
  onSelectExactVoigt: () => void;
  dark?: boolean;
}> = ({
  comparisons,
  exactVoigt,
  activeMethod,
  isExactVoigtActive,
  onSelectMethod,
  onSelectExactVoigt,
  dark = true,
}) => {
  const items: Array<{
    key: string;
    label: string;
    r2: number;
    sizeNm: number;
    strainMilli: number;
    isBest: boolean;
    isActive: boolean;
    isVoigtNLS?: boolean;
    onClick: () => void;
  }> = [];

  if (exactVoigt) {
    items.push({
      key: 'exact_voigt_nls',
      label: 'Voigt-LM',
      r2: exactVoigt.rSquaredBeta,
      sizeNm: exactVoigt.sizeNm,
      strainMilli: exactVoigt.strainPercent * 10,
      isBest: false,
      isActive: isExactVoigtActive,
      isVoigtNLS: true,
      onClick: onSelectExactVoigt,
    });
  }

  comparisons.forEach((m) => {
    const mapped: IBSeparationMethodKey =
      m.modelName === 'Halder-Wagner'
        ? 'hw'
        : m.modelName === 'Gaussian-WH'
        ? 'gwh'
        : (m.modelName.toLowerCase() as IBSeparationMethodKey);
    items.push({
      key: m.modelName,
      label: m.modelName === 'Halder-Wagner' ? 'H-W' : m.modelName === 'Gaussian-WH' ? 'GWH' : m.modelName,
      r2: Math.max(0, Math.min(1, m.rSquared || 0)),
      sizeNm: m.sizeNm,
      strainMilli: (m.strainPercent / 100) * 1000,
      isBest: !!m.isBestFit,
      isActive: !isExactVoigtActive && activeMethod === mapped,
      onClick: () => onSelectMethod(mapped),
    });
  });

  if (items.length === 0) return null;

  return (
    <div
      className={`rounded-xl border p-3.5 mb-3 ${
        dark ? 'bg-[#060A13] border-slate-800' : 'bg-slate-50 border-slate-200'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5 text-[10px] font-mono">
        <span className={dark ? 'text-slate-300 font-semibold' : 'text-slate-700 font-semibold'}>
          Multi-Model R² &amp; Domain Convergence Strip (Click bar to activate solver)
        </span>
        <span className={dark ? 'text-slate-500' : 'text-slate-500'}>
          {items.length} simultaneous estimators
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 font-mono tabular-nums">
        {items.map((item) => {
          const barPct = Math.max(8, Math.min(100, item.r2 * 100));
          const barColor = item.isVoigtNLS
            ? 'bg-emerald-500'
            : item.isBest
            ? 'bg-emerald-400'
            : item.isActive
            ? 'bg-pink-500'
            : 'bg-sky-500/75';
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                item.isActive
                  ? dark
                    ? 'bg-pink-500/15 border-pink-500/60'
                    : 'bg-pink-50 border-pink-400'
                  : item.isVoigtNLS
                  ? dark
                    ? 'bg-emerald-500/10 border-emerald-500/35 hover:border-emerald-400/60'
                    : 'bg-emerald-50/70 border-emerald-300 hover:border-emerald-400'
                  : dark
                  ? 'bg-[#0B1120] border-slate-800 hover:border-slate-700'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[9.5px] font-bold">
                <span className={`truncate ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {item.label}
                </span>
                {item.isBest && <span className="text-emerald-500">★</span>}
              </div>

              <div className="my-2 h-11 flex items-end">
                <div
                  className={`w-full rounded-sm transition-all ${barColor}`}
                  style={{ height: `${barPct}%` }}
                />
              </div>

              <div className="space-y-0.5 text-[8.5px]">
                <div className={`font-bold ${dark ? 'text-purple-300' : 'text-purple-700'}`}>
                  R² {item.r2.toFixed(3)}
                </div>
                <div className={dark ? 'text-slate-400' : 'text-slate-600'}>
                  {item.sizeNm > 0 ? `${item.sizeNm.toFixed(0)}nm` : 'Bulk'} · {item.strainMilli.toFixed(1)}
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
 * 5. Continuum Elastic & Krill-Birringer Domain Tensor Graphic (Tab: Tensors)
 * ============================================================================ */
export const IBContinuumTensorGraphic: React.FC<{
  result: IBAdvancedResult | null;
  youngsModulusGPa: number;
  voigtShapePhi: number;
  dark?: boolean;
}> = ({ result, youngsModulusGPa, voigtShapePhi, dark = true }) => {
  const uid = useId().replace(/:/g, '');
  const dVol = result?.sizeInterceptNm && result.sizeInterceptNm > 0 ? result.sizeInterceptNm : 42;
  const dArea = result?.areaWeightedSizeNm && result.areaWeightedSizeNm > 0 ? result.areaWeightedSizeNm : dVol * 0.66;
  const sigmaG = result?.logNormalSigmaG && result.logNormalSigmaG > 1 ? result.logNormalSigmaG : 1.35;
  const stressMPa = result?.stressMPa ?? 0;
  const strainPct = result?.strainPercent ?? 0;
  const fracs = computeDeKeijserVoigtFractions(voigtShapePhi);

  // Anisotropic E_hkl spread from pointsExtended
  const pts = (result?.pointsExtended || []).filter((p) => !p.isExcluded);
  const eValues = pts.map((p) => p.eHklGPa || youngsModulusGPa);
  const eMin = eValues.length > 0 ? Math.min(...eValues) : youngsModulusGPa * 0.85;
  const eMax = eValues.length > 0 ? Math.max(...eValues) : youngsModulusGPa * 1.15;

  // Hooke's law curve coordinates (x: strain 0..max, y: stress 0..max)
  const maxStrain = Math.max(0.35, strainPct * 1.35);
  const maxStress = Math.max(300, stressMPa * 1.35, (maxStrain / 100) * youngsModulusGPa * 1000);
  const sx = (ePct: number) => 46 + Math.min(1, Math.max(0, ePct / maxStrain)) * 184;
  const sy = (sMpa: number) => 122 - Math.min(1, Math.max(0, sMpa / maxStress)) * 90;

  const ptX = sx(strainPct);
  const ptY = sy(stressMPa);

  return (
    <div
      className={`rounded-xl border p-3 mb-4 ${
        dark ? 'bg-[#060A13] border-slate-800' : 'bg-slate-50 border-slate-200'
      }`}
    >
      <svg
        viewBox="0 0 640 152"
        className="w-full h-auto block select-none font-mono"
        role="img"
        aria-label="Continuum Hooke stress-strain energy diagram and coherent crystallite morphology"
      >
        <defs>
          <linearGradient id={`ibEnergyFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EC4899" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#EC4899" stopOpacity="0.04" />
          </linearGradient>
        </defs>

        {/* Left Scope: Hooke's Law Stress-Strain & Elastic Energy Density u = 1/2 σ ε */}
        <rect x="6" y="6" width="246" height="140" rx="6" fill="#0B1120" stroke="#1E293B" strokeWidth="1" />
        <text x="16" y="21" fill="#E2E8F0" fontSize="8.5" fontWeight="700">
          HOOKE ELASTIC ENERGY DENSITY (u = ½σε)
        </text>

        {/* Axes */}
        <line x1="46" y1="122" x2="236" y2="122" stroke="#475569" strokeWidth="1" />
        <line x1="46" y1="30" x2="46" y2="122" stroke="#475569" strokeWidth="1" />

        {/* Anisotropic E_hkl wedge */}
        <polygon
          points={`46,122 ${sx(maxStrain).toFixed(1)},${sy((maxStrain / 100) * eMax * 1000).toFixed(1)} ${sx(maxStrain).toFixed(1)},${sy((maxStrain / 100) * eMin * 1000).toFixed(1)}`}
          fill="#38BDF8"
          fillOpacity="0.08"
        />

        {/* Shaded elastic energy triangle */}
        <polygon points={`46,122 ${ptX.toFixed(1)},${ptY.toFixed(1)} ${ptX.toFixed(1)},122`} fill={`url(#ibEnergyFill-${uid})`} />

        {/* Isotropic E_0 line */}
        <line
          x1="46"
          y1="122"
          x2={sx(maxStrain)}
          y2={sy((maxStrain / 100) * youngsModulusGPa * 1000)}
          stroke="#EC4899"
          strokeWidth="1.6"
          strokeDasharray="4 2"
        />

        {/* Current working point */}
        <line x1={ptX} y1={ptY} x2={ptX} y2="122" stroke="#06B6D4" strokeWidth="1" strokeDasharray="2 2" />
        <line x1="46" y1={ptY} x2={ptX} y2={ptY} stroke="#EC4899" strokeWidth="1" strokeDasharray="2 2" />
        <circle cx={ptX} cy={ptY} r="4" fill="#F472B6" stroke="#0B1120" strokeWidth="1.4" />

        <text x="42" y="36" textAnchor="end" fill="#64748B" fontSize="7">{maxStress.toFixed(0)}</text>
        <text x="42" y="124" textAnchor="end" fill="#64748B" fontSize="7">0</text>
        <text x="140" y="137" textAnchor="middle" fill="#94A3B8" fontSize="7.5">
          Lattice Strain ε (%) · E₀ = {youngsModulusGPa} GPa
        </text>
        <text x="234" y="42" textAnchor="end" fill="#F472B6" fontSize="7.5" fontWeight="700">
          σ = {stressMPa.toFixed(1)} MPa
        </text>
        <text x="234" y="54" textAnchor="end" fill="#F59E0B" fontSize="7.5">
          u = {(result?.energyDensityKjM3 ?? 0).toFixed(2)} kJ/m³
        </text>

        {/* Right Scope: Coherent Domain Column Geometry (D_a, D_v, D_sph) & Voigt Coupling */}
        <rect x="262" y="6" width="372" height="140" rx="6" fill="#0B1120" stroke="#1E293B" strokeWidth="1" />
        <text x="274" y="21" fill="#E2E8F0" fontSize="8.5" fontWeight="700">
          COHERENT CRYSTALLITE DOMAIN &amp; VOIGT MIXING STATE
        </text>

        {/* Hexagonal Coherent Grain Illustration */}
        <g transform="translate(334, 82)">
          {/* Outer spherical equivalent circle D_sph */}
          <circle cx="0" cy="0" r="46" fill="none" stroke="#F472B6" strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.6" />
          {/* Hexagonal domain boundary D_v */}
          <polygon
            points="0,-38 33,-19 33,19 0,38 -33,19 -33,-19"
            fill="#10B981"
            fillOpacity="0.12"
            stroke="#10B981"
            strokeWidth="1.6"
          />
          {/* Area-weighted core circle D_a */}
          <circle
            cx="0"
            cy="0"
            r={Math.max(12, Math.min(34, (dArea / Math.max(1, dVol)) * 35))}
            fill="#38BDF8"
            fillOpacity="0.14"
            stroke="#38BDF8"
            strokeWidth="1.2"
            strokeDasharray="2 2"
          />
          {/* Atomic plane lines inside grain */}
          {[-18, -9, 0, 9, 18].map((y) => (
            <line key={y} x1="-24" y1={y} x2="24" y2={y} stroke="#10B981" strokeOpacity="0.28" strokeWidth="0.9" />
          ))}
          {/* Edge dislocation markers */}
          <g transform="translate(-10, -4)">
            <line x1="-3.5" y1="2" x2="3.5" y2="2" stroke="#F59E0B" strokeWidth="1.3" />
            <line x1="0" y1="2" x2="0" y2="-3.5" stroke="#F59E0B" strokeWidth="1.3" />
          </g>
          <g transform="translate(12, 9)">
            <line x1="-3.5" y1="2" x2="3.5" y2="2" stroke="#F59E0B" strokeWidth="1.3" />
            <line x1="0" y1="2" x2="0" y2="-3.5" stroke="#F59E0B" strokeWidth="1.3" />
          </g>
        </g>

        {/* Right-side Quantitative Column Readouts */}
        <g transform="translate(402, 34)">
          <rect x="0" y="0" width="220" height="28" rx="4" fill="#060A13" stroke="#1E293B" />
          <text x="9" y="12" fill="#94A3B8" fontSize="7">VOLUME / AREA WEIGHTED DIAMETERS</text>
          <text x="9" y="23" fill="#10B981" fontSize="8.5" fontWeight="700">
            D_v {dVol.toFixed(1)} nm · D_a {dArea.toFixed(1)} nm · D_v/D_a {(dVol / Math.max(0.1, dArea)).toFixed(2)}
          </text>

          <rect x="0" y="36" width="220" height="28" rx="4" fill="#060A13" stroke="#1E293B" />
          <text x="9" y="48" fill="#94A3B8" fontSize="7">KRILL–BIRRINGER LOG-NORMAL SPREAD</text>
          <text x="9" y="59" fill="#38BDF8" fontSize="8.5" fontWeight="700">
            D₀ {(result?.logNormalMedianD0Nm ?? dArea * 0.9).toFixed(1)} nm · σ_g = {sigmaG.toFixed(3)} · D_sph {(result?.meanSphericalDiameterNm ?? dVol * 1.333).toFixed(1)} nm
          </text>

          <rect x="0" y="72" width="220" height="30" rx="4" fill="#060A13" stroke="#1E293B" />
          <text x="9" y="84" fill="#94A3B8" fontSize="7">DE KEIJSER–VOIGT PROFILE PARTITION</text>
          <rect x="9" y="90" width="128" height="6" rx="2" fill="#1E293B" />
          <rect x="9" y="90" width={Math.max(4, fracs.fCauchy * 128)} height="6" rx="2" fill="#38BDF8" />
          <rect
            x={9 + fracs.fCauchy * 128}
            y="90"
            width={Math.max(4, (1 - fracs.fCauchy) * 128)}
            height="6"
            rx="2"
            fill="#F59E0B"
          />
          <text x="212" y="96" textAnchor="end" fill="#E2E8F0" fontSize="7.5" fontWeight="700">
            φ = {voigtShapePhi.toFixed(3)}
          </text>
        </g>
      </svg>
    </div>
  );
};
