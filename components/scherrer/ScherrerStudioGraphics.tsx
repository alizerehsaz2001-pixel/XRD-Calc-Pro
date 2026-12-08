import React, { useId, useMemo } from 'react';
import { ScherrerResult } from '../../types';
import { ScherrerMorphologyKMode } from '../../utils/physics';

/* -------------------------------------------------------------------------- */
/* 1. Workstation Geometric Crystallite + Bragg Emblem                        */
/* -------------------------------------------------------------------------- */
export const ScherrerWorkstationEmblem: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 44 44" className={`${className} shrink-0 select-none`} aria-hidden="true">
      <defs>
        <linearGradient id={`schEmblemBg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient id={`schPeakFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="42" height="42" rx="9" fill={`url(#schEmblemBg-${uid})`} stroke="#334155" strokeWidth="1" />
      {/* Isometric Coherent Domain Wireframe */}
      <polygon points="22,7 33,13.5 33,26.5 22,33 11,26.5 11,13.5" fill="none" stroke="#38bdf8" strokeWidth="1.15" strokeOpacity="0.8" />
      <line x1="22" y1="7" x2="22" y2="20" stroke="#38bdf8" strokeWidth="0.85" strokeDasharray="1.8 1.4" strokeOpacity="0.55" />
      <line x1="22" y1="20" x2="33" y2="26.5" stroke="#38bdf8" strokeWidth="0.85" strokeDasharray="1.8 1.4" strokeOpacity="0.55" />
      <line x1="22" y1="20" x2="11" y2="26.5" stroke="#38bdf8" strokeWidth="0.85" strokeDasharray="1.8 1.4" strokeOpacity="0.55" />
      {/* Parallel Bragg planes inside crystallite */}
      <line x1="14.5" y1="16.5" x2="29.5" y2="16.5" stroke="#94a3b8" strokeWidth="0.8" strokeOpacity="0.7" />
      <line x1="14.5" y1="21.5" x2="29.5" y2="21.5" stroke="#38bdf8" strokeWidth="0.95" />
      <line x1="14.5" y1="26.5" x2="29.5" y2="26.5" stroke="#94a3b8" strokeWidth="0.8" strokeOpacity="0.7" />
      {/* Analytical Scherrer Peak Overlay at Base */}
      <path d="M 6,36 C 12,36 16,35 19,25 C 20.6,19 23.4,19 25,25 C 28,35 32,36 38,36 Z" fill={`url(#schPeakFill-${uid})`} />
      <path d="M 6,36 C 12,36 16,35 19,25 C 20.6,19 23.4,19 25,25 C 28,35 32,36 38,36" fill="none" stroke="#f59e0b" strokeWidth="1.5" strokeLinecap="round" />
      {/* Incident & Diffracted Optical Rays */}
      <line x1="6" y1="9" x2="22" y2="21.5" stroke="#38bdf8" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="21.5" x2="38" y2="9" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="22" cy="21.5" r="2" fill="#fbbf24" />
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Live Header Optical Diffractogram & Wavelength Strip                    */
/* -------------------------------------------------------------------------- */
export const ScherrerHeaderBeamlineGraphic: React.FC<{
  wavelength: number;
  validResults: ScherrerResult[];
  avgSize: number;
  broadeningModel: string;
}> = ({ wavelength, validResults, avgSize, broadeningModel }) => {
  const uid = useId().replace(/:/g, '');

  const { areaPath, linePath, tickPositions, minDeg, maxDeg } = useMemo(() => {
    const W = 250;
    const base = 36;
    const topPad = 6;
    const plotH = base - topPad;

    if (!validResults.length) {
      return {
        areaPath: `M 0 ${base} L ${W} ${base}`,
        linePath: `M 0 ${base} L ${W} ${base}`,
        tickPositions: [] as number[],
        minDeg: 20,
        maxDeg: 80,
      };
    }

    const minD = Math.max(8, Math.floor(Math.min(...validResults.map(r => r.twoTheta)) - 5));
    const maxD = Math.min(125, Math.ceil(Math.max(...validResults.map(r => r.twoTheta)) + 5));
    const span = Math.max(10, maxD - minD);
    const maxInt = Math.max(...validResults.map(r => r.intensity || 100), 1);

    const N = 120;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const deg = minD + t * span;
      let val = 0.03;
      for (const pk of validResults) {
        const amp = (pk.intensity || 100) / maxInt;
        const hwhm = Math.max(0.45, Math.min(2.2, pk.fwhmObs * 2.4));
        const dx = deg - pk.twoTheta;
        const g = Math.exp(-Math.LN2 * (dx / hwhm) * (dx / hwhm));
        const l = 1 / (1 + (dx / hwhm) * (dx / hwhm));
        val += amp * (0.5 * g + 0.5 * l);
      }
      const norm = Math.min(1, val);
      pts.push({ x: t * W, y: base - norm * plotH });
    }

    const lPath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const aPath = `${lPath} L ${W} ${base} L 0 ${base} Z`;
    const ticks = validResults.slice(0, 8).map(pk => ((pk.twoTheta - minD) / span) * W);

    return { areaPath: aPath, linePath: lPath, tickPositions: ticks, minDeg: minD, maxDeg: maxD };
  }, [validResults]);

  // Harmonic wave path scaled inversely with wavelength
  const wavePath = useMemo(() => {
    const cycles = Math.max(3, Math.min(8, Math.round(7.5 / Math.max(0.55, wavelength))));
    const pts: string[] = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      const x = 6 + t * 54;
      const y = 21 + Math.sin(t * cycles * Math.PI * 2) * 4.5;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [wavelength]);

  const energyKeV = (12.3984 / Math.max(0.2, wavelength)).toFixed(2);

  return (
    <div className="hidden 2xl:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 shrink-0">
      <svg viewBox="0 0 330 44" className="w-[300px] h-10 block select-none font-mono" aria-label="Live beamline and diffraction envelope">
        <defs>
          <linearGradient id={`hdrSpecFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Left: Harmonic X-ray Source Wave */}
        <g>
          <path d={wavePath} fill="none" stroke="#38bdf8" strokeWidth="1.25" strokeLinecap="round" />
          <line x1="60" y1="21" x2="68" y2="21" stroke="#38bdf8" strokeWidth="1.2" />
          <polygon points="68,18.5 73,21 68,23.5" fill="#38bdf8" />
          <text x="6" y="10" fill="#94a3b8" fontSize="6.8">
            λ={wavelength.toFixed(4)}Å
          </text>
          <text x="6" y="38" fill="#38bdf8" fontSize="6.5">
            {energyKeV} keV
          </text>
        </g>

        {/* Divider */}
        <line x1="77" y1="5" x2="77" y2="39" stroke="#1e293b" strokeWidth="1" />

        {/* Right: Mini Analytical Diffractogram Envelope */}
        <g transform="translate(80, 0)">
          <line x1="0" y1="36" x2="250" y2="36" stroke="#334155" strokeWidth="0.8" />
          <path d={areaPath} fill={`url(#hdrSpecFill-${uid})`} />
          <path d={linePath} fill="none" stroke="#f59e0b" strokeWidth="1.35" strokeLinejoin="round" />
          {tickPositions.map((tx, idx) => (
            <line key={idx} x1={tx} y1="36" x2={tx} y2="40" stroke="#38bdf8" strokeWidth="1.1" />
          ))}
          <text x="2" y="9" fill="#94a3b8" fontSize="6.5">
            {minDeg}°–{maxDeg}° 2θ · {broadeningModel}
          </text>
          <text x="248" y="9" fill="#34d399" fontSize="6.8" fontWeight="bold" textAnchor="end">
            ⟨D⟩ {avgSize > 0 ? `${avgSize.toFixed(1)} nm` : '—'}
          </text>
        </g>
      </svg>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Miniature KPI Spark-Gauges (100% physics-driven SVG micro-graphics)     */
/* -------------------------------------------------------------------------- */
export const KpiDomainScaleBar: React.FC<{ sizeNm: number }> = ({ sizeNm }) => {
  // Logarithmic Scherrer window 2nm..250nm
  const logPct = useMemo(() => {
    if (!sizeNm || sizeNm <= 0) return 0;
    const minL = Math.log10(2);
    const maxL = Math.log10(250);
    const valL = Math.log10(Math.max(2, Math.min(250, sizeNm)));
    return Math.max(2, Math.min(98, ((valL - minL) / (maxL - minL)) * 100));
  }, [sizeNm]);

  return (
    <svg viewBox="0 0 140 16" className="w-full h-4 mt-1.5 block select-none" aria-hidden="true">
      {/* Optimal window zone (10nm - 100nm) */}
      <rect x="0" y="6" width="140" height="3" rx="1.5" className="fill-slate-200 dark:fill-slate-800" />
      <rect x="46" y="6" width="67" height="3" rx="1" className="fill-emerald-500/35 dark:fill-emerald-500/30" />
      {[0, 35, 70, 105, 140].map((x, idx) => (
        <line key={idx} x1={x} y1="4.5" x2={x} y2="10.5" className="stroke-slate-300 dark:stroke-slate-700" strokeWidth="0.8" />
      ))}
      <circle cx={(logPct / 100) * 140} cy="7.5" r="3.2" className="fill-amber-500 stroke-white dark:stroke-slate-950" strokeWidth="1" />
    </svg>
  );
};

export const KpiPlanesStackGlyph: React.FC<{ planes: number }> = ({ planes }) => {
  const count = Math.max(3, Math.min(6, Math.round(Math.log10(Math.max(10, planes)) * 2.3)));
  return (
    <svg viewBox="0 0 42 22" className="w-10 h-5 shrink-0 select-none" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => {
        const y = 3 + (i * 15) / Math.max(1, count - 1);
        return (
          <g key={i}>
            <line x1="4" y1={y} x2="34" y2={y} className="stroke-indigo-500/75 dark:stroke-indigo-400/75" strokeWidth="1.2" strokeDasharray={i % 2 === 0 ? undefined : '2.5 1.5'} />
            <circle cx="9" cy={y} r="1.2" className="fill-indigo-500 dark:fill-indigo-300" />
            <circle cx="19" cy={y} r="1.2" className="fill-indigo-500 dark:fill-indigo-300" />
            <circle cx="29" cy={y} r="1.2" className="fill-indigo-500 dark:fill-indigo-300" />
          </g>
        );
      })}
      <line x1="38" y1="3" x2="38" y2="18" className="stroke-amber-500" strokeWidth="1" />
      <line x1="36" y1="3" x2="40" y2="3" className="stroke-amber-500" strokeWidth="1" />
      <line x1="36" y1="18" x2="40" y2="18" className="stroke-amber-500" strokeWidth="1" />
    </svg>
  );
};

export const KpiMomentBalanceGlyph: React.FC<{ dv: number; da: number; dg: number }> = ({ dv, da, dg }) => {
  const maxV = Math.max(dv, da, dg, 1);
  const wV = Math.max(6, (dv / maxV) * 34);
  const wA = Math.max(6, (da / maxV) * 34);
  const wG = Math.max(6, (dg / maxV) * 34);
  return (
    <svg viewBox="0 0 40 22" className="w-10 h-5 shrink-0 select-none" aria-hidden="true">
      <rect x="2" y="2" width={wV} height="4" rx="1" className="fill-cyan-500" />
      <rect x="2" y="9" width={wA} height="4" rx="1" className="fill-sky-400/80" />
      <rect x="2" y="16" width={wG} height="4" rx="1" className="fill-slate-400 dark:fill-slate-500" />
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Habit Micro-Glyphs for Langford–Wilson K(hkl) Selector                  */
/* -------------------------------------------------------------------------- */
export const HabitMicroGlyph: React.FC<{ mode: ScherrerMorphologyKMode; className?: string }> = ({
  mode,
  className = 'w-4 h-4',
}) => {
  return (
    <svg viewBox="0 0 20 20" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="1.35" aria-hidden="true">
      {mode === 'Isotropic' && (
        <>
          <circle cx="10" cy="10" r="6.8" />
          <ellipse cx="10" cy="10" rx="6.8" ry="2.4" strokeDasharray="1.8 1.4" opacity="0.7" />
        </>
      )}
      {mode === 'Cube' && (
        <>
          <polygon points="10,2.5 17,6.2 17,13.8 10,17.5 3,13.8 3,6.2" />
          <path d="M 3,6.2 L 10,10 L 17,6.2 M 10,10 L 10,17.5" opacity="0.85" />
        </>
      )}
      {mode === 'Octahedron' && (
        <>
          <polygon points="10,2 17.2,10 10,18 2.8,10" />
          <path d="M 2.8,10 L 10,12.2 L 17.2,10 M 10,2 L 10,12.2 L 10,18" opacity="0.75" />
        </>
      )}
      {mode === 'Tetrahedron' && (
        <>
          <polygon points="10,2.5 17.5,15.2 2.5,15.2" />
          <path d="M 10,2.5 L 11.5,11.6 L 2.5,15.2 M 11.5,11.6 L 17.5,15.2" opacity="0.75" />
        </>
      )}
      {mode === 'HexagonalRod' && (
        <>
          <polygon points="6.5,2.5 13.5,2.5 15.5,5.2 15.5,14.8 13.5,17.5 6.5,17.5 4.5,14.8 4.5,5.2" />
          <path d="M 4.5,5.2 L 6.5,7.2 L 13.5,7.2 L 15.5,5.2 M 6.5,7.2 L 6.5,17.5 M 13.5,7.2 L 13.5,17.5" opacity="0.7" />
        </>
      )}
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Live Analytical Pseudo-Voigt Morphing Preview (η: 0 -> 1)               */
/* -------------------------------------------------------------------------- */
export const VoigtMorphMiniPreview: React.FC<{ eta: number }> = ({ eta }) => {
  const uid = useId().replace(/:/g, '');

  const { pvPath, pvArea, gaussPath, lorentzPath } = useMemo(() => {
    const W = 220;
    const H = 56;
    const base = 48;
    const amp = 38;
    const hwhm = 0.28;
    const N = 80;

    const pPts: string[] = [];
    const gPts: string[] = [];
    const lPts: string[] = [];

    for (let i = 0; i <= N; i++) {
      const u = (i / N) * 2 - 1; // -1..1
      const x = 10 + ((u + 1) / 2) * (W - 20);
      const g = Math.exp(-Math.LN2 * (u / hwhm) * (u / hwhm));
      const l = 1 / (1 + (u / hwhm) * (u / hwhm));
      const pv = (1 - eta) * g + eta * l;

      pPts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${(base - pv * amp).toFixed(1)}`);
      gPts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${(base - g * amp).toFixed(1)}`);
      lPts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${(base - l * amp).toFixed(1)}`);
    }

    const pStr = pPts.join(' ');
    return {
      pvPath: pStr,
      pvArea: `${pStr} L ${W - 10} ${base} L 10 ${base} Z`,
      gaussPath: gPts.join(' '),
      lorentzPath: lPts.join(' '),
    };
  }, [eta]);

  return (
    <svg viewBox="0 0 220 58" className="w-full h-14 rounded-lg bg-slate-950 border border-slate-200 dark:border-slate-800 block select-none font-mono">
      <defs>
        <linearGradient id={`voigtMiniFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <line x1="10" y1="48" x2="210" y2="48" stroke="#334155" strokeWidth="0.9" />
      <line x1="110" y1="8" x2="110" y2="48" stroke="#1e293b" strokeWidth="0.8" strokeDasharray="2 2" />
      {/* Reference Pure Gaussian & Pure Lorentzian */}
      <path d={gaussPath} fill="none" stroke="#38bdf8" strokeWidth="0.9" strokeDasharray="2 2" opacity="0.55" />
      <path d={lorentzPath} fill="none" stroke="#a855f7" strokeWidth="0.9" strokeDasharray="2 2" opacity="0.55" />
      {/* Active Pseudo-Voigt */}
      <path d={pvArea} fill={`url(#voigtMiniFill-${uid})`} />
      <path d={pvPath} fill="none" stroke="#fbbf24" strokeWidth="1.75" />
      <text x="14" y="13" fill="#38bdf8" fontSize="6.5">Gauss η=0</text>
      <text x="206" y="13" fill="#c084fc" fontSize="6.5" textAnchor="end">Lorentz η=1</text>
      <text x="110" y="55" fill="#94a3b8" fontSize="6.5" textAnchor="middle">
        Tail Weight: {Math.round(eta * 100)}% Cauchy · {Math.round((1 - eta) * 100)}% Gauss
      </text>
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Live Caglioti Instrument Resolution Function Preview                    */
/* -------------------------------------------------------------------------- */
export const CagliotiCurveMiniPreview: React.FC<{
  caglioti: { u: number; v: number; w: number };
  peakAngles: number[];
}> = ({ caglioti, peakAngles }) => {
  const uid = useId().replace(/:/g, '');

  const { curvePath, areaPath, peakDots, minF, maxF } = useMemo(() => {
    const W = 220;
    const base = 46;
    const top = 12;
    const plotH = base - top;
    const startDeg = 15;
    const endDeg = 105;

    const evalFwhm = (deg: number) => {
      const t = Math.tan((deg / 2) * (Math.PI / 180));
      return Math.sqrt(Math.max(1e-6, caglioti.u * t * t + caglioti.v * t + caglioti.w));
    };

    const samples: { deg: number; f: number }[] = [];
    for (let i = 0; i <= 60; i++) {
      const deg = startDeg + (i / 60) * (endDeg - startDeg);
      samples.push({ deg, f: evalFwhm(deg) });
    }
    const minVal = Math.min(...samples.map(s => s.f));
    const maxVal = Math.max(...samples.map(s => s.f), minVal + 0.02);

    const mapX = (deg: number) => 12 + ((deg - startDeg) / (endDeg - startDeg)) * (W - 24);
    const mapY = (f: number) => base - ((f - minVal) / (maxVal - minVal)) * plotH;

    const lPath = samples.map((s, i) => `${i === 0 ? 'M' : 'L'} ${mapX(s.deg).toFixed(1)} ${mapY(s.f).toFixed(1)}`).join(' ');
    const aPath = `${lPath} L ${W - 12} ${base} L 12 ${base} Z`;

    const dots = peakAngles
      .filter(d => d >= startDeg && d <= endDeg)
      .slice(0, 8)
      .map(d => ({ x: mapX(d), y: mapY(evalFwhm(d)) }));

    return { curvePath: lPath, areaPath: aPath, peakDots: dots, minF: minVal, maxF: maxVal };
  }, [caglioti, peakAngles]);

  return (
    <svg viewBox="0 0 220 56" className="w-full h-14 rounded-lg bg-slate-950 border border-slate-200 dark:border-slate-800 block select-none font-mono">
      <defs>
        <linearGradient id={`cagFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <line x1="12" y1="46" x2="208" y2="46" stroke="#334155" strokeWidth="0.9" />
      <path d={areaPath} fill={`url(#cagFill-${uid})`} />
      <path d={curvePath} fill="none" stroke="#38bdf8" strokeWidth="1.6" />
      {peakDots.map((dot, idx) => (
        <circle key={idx} cx={dot.x} cy={dot.y} r="2.1" fill="#fbbf24" stroke="#020617" strokeWidth="0.7" />
      ))}
      <text x="14" y="9" fill="#94a3b8" fontSize="6.5">
        β_inst(2θ) = √(U tan²θ + V tanθ + W)
      </text>
      <text x="206" y="9" fill="#38bdf8" fontSize="6.5" textAnchor="end">
        {minF.toFixed(3)}°–{maxF.toFixed(3)}°
      </text>
      <text x="14" y="54" fill="#64748b" fontSize="6">15°</text>
      <text x="110" y="54" fill="#64748b" fontSize="6" textAnchor="middle">60°</text>
      <text x="206" y="54" fill="#64748b" fontSize="6" textAnchor="end">105° 2θ</text>
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Physics-Driven Master Scherrer Law Dual Schematic                       */
/* -------------------------------------------------------------------------- */
export const MasterScherrerLiveSchematic: React.FC<{
  avgSize: number;
  coherentPlanes: number;
  wavelength: number;
  constantK: number;
  instFwhm: number;
  avgBetaSample: number;
  primaryTwoTheta: number;
}> = ({ avgSize, coherentPlanes, wavelength, constantK, instFwhm, avgBetaSample, primaryTwoTheta }) => {
  const uid = useId().replace(/:/g, '');

  // Compute physical Bragg angle visualization slope
  const thetaDeg = Math.max(12, Math.min(44, (primaryTwoTheta || 28.4) / 2));
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const beamDx = 48;
  const beamDy = Math.max(12, Math.min(28, beamDx * Math.tan(thetaRad) * 0.78));

  // Analytical observed vs instrumental curves
  const { obsPath, obsArea, instPath, fwhmHalfWidth } = useMemo(() => {
    const cx = 80;
    const base = 78;
    const amp = 56;
    const safeSample = Math.max(0.05, avgBetaSample || 0.25);
    const safeInst = Math.max(0.03, instFwhm || 0.08);
    const totalW = Math.sqrt(safeSample * safeSample + safeInst * safeInst);

    // Visual normalization so observed curve stays clearly framed
    const visObsHwhm = Math.max(11, Math.min(28, 12 + (safeSample / (safeSample + 0.3)) * 18));
    const visInstHwhm = Math.max(5, Math.min(visObsHwhm * 0.85, visObsHwhm * (safeInst / Math.max(0.04, totalW))));

    const oPts: string[] = [];
    const iPts: string[] = [];
    for (let k = 0; k <= 72; k++) {
      const x = 14 + (k / 72) * 132;
      const dx = x - cx;
      const pvObs = 0.55 * Math.exp(-Math.LN2 * (dx / visObsHwhm) ** 2) + 0.45 / (1 + (dx / visObsHwhm) ** 2);
      const pvInst = 0.7 * Math.exp(-Math.LN2 * (dx / visInstHwhm) ** 2) + 0.3 / (1 + (dx / visInstHwhm) ** 2);
      oPts.push(`${k === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${(base - pvObs * amp).toFixed(1)}`);
      iPts.push(`${k === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${(base - pvInst * (amp * 0.78)).toFixed(1)}`);
    }
    const oStr = oPts.join(' ');
    return {
      obsPath: oStr,
      obsArea: `${oStr} L 146 ${base} L 14 ${base} Z`,
      instPath: iPts.join(' '),
      fwhmHalfWidth: visObsHwhm,
    };
  }, [avgBetaSample, instFwhm]);

  const displayedPlanes = Math.max(4, Math.min(6, Math.round(Math.log10(Math.max(10, coherentPlanes || 40)) * 2.6)));
  const planeYs = Array.from({ length: displayedPlanes }, (_, i) => 28 + (i * 44) / Math.max(1, displayedPlanes - 1));

  return (
    <svg
      viewBox="0 0 340 126"
      className="w-full h-32 bg-[#060B15] rounded-xl border border-slate-200 dark:border-slate-800 select-none block font-mono"
      aria-label="Coherent domain thickness and Bragg peak broadening schematic"
    >
      <defs>
        <linearGradient id={`msObsGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#818cf8" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#818cf8" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Left: Coherent Domain Stack */}
      <g transform="translate(10, 10)">
        <rect x="0" y="0" width="152" height="106" rx="7" fill="#09101E" stroke="#1e293b" strokeWidth="1" />
        <text x="76" y="13" fill="#94a3b8" fontSize="6.8" fontWeight="bold" textAnchor="middle">
          COHERENT DOMAIN D = N·d
        </text>
        {planeYs.map((yPos, idx) => (
          <g key={idx}>
            <line x1="18" y1={yPos} x2="112" y2={yPos} stroke={idx === 1 ? '#38bdf8' : '#334155'} strokeWidth={idx === 1 ? '1.15' : '0.9'} strokeDasharray="3 2" />
            {[26, 45, 65, 85, 104].map((xPos, cIdx) => (
              <circle key={cIdx} cx={xPos} cy={yPos} r={idx === 1 ? '2.0' : '1.5'} fill={idx === 1 ? '#38bdf8' : '#64748b'} />
            ))}
          </g>
        ))}
        {/* Incident & Diffracted Bragg Rays at live theta */}
        <line x1={65 - beamDx} y1={Math.max(16, planeYs[1] - beamDy)} x2="65" y2={planeYs[1]} stroke="#38bdf8" strokeWidth="1.4" />
        <line x1="65" y1={planeYs[1]} x2={65 + beamDx} y2={Math.max(16, planeYs[1] - beamDy)} stroke="#fbbf24" strokeWidth="1.4" />
        <circle cx="65" cy={planeYs[1]} r="2.2" fill="#fbbf24" />
        {/* Caliper */}
        <line x1="124" y1="28" x2="124" y2="72" stroke="#f59e0b" strokeWidth="1.2" />
        <line x1="120" y1="28" x2="128" y2="28" stroke="#f59e0b" strokeWidth="1.2" />
        <line x1="120" y1="72" x2="128" y2="72" stroke="#f59e0b" strokeWidth="1.2" />
        <text x="137" y="50" fill="#fbbf24" fontSize="6.8" fontWeight="bold" textAnchor="middle" transform="rotate(-90 137 50)">
          D≈{avgSize > 0 ? avgSize.toFixed(1) : '25.0'}nm
        </text>
        <text x="76" y="96" fill="#38bdf8" fontSize="7" fontWeight="bold" textAnchor="middle">
          N ≈ {coherentPlanes || 80} planes · θ₀={thetaDeg.toFixed(1)}°
        </text>
      </g>

      {/* Right: Analytical Voigt Peak Broadening */}
      <g transform="translate(170, 10)">
        <rect x="0" y="0" width="160" height="106" rx="7" fill="#09101E" stroke="#1e293b" strokeWidth="1" />
        <text x="80" y="13" fill="#94a3b8" fontSize="6.8" fontWeight="bold" textAnchor="middle">
          PEAK BROADENING β_sample
        </text>
        <line x1="12" y1="78" x2="148" y2="78" stroke="#334155" strokeWidth="1" />
        <path d={obsArea} fill={`url(#msObsGrad-${uid})`} />
        <path d={obsPath} fill="none" stroke="#818cf8" strokeWidth="1.5" />
        <path d={instPath} fill="none" stroke="#f59e0b" strokeWidth="1.15" strokeDasharray="2.5 2" />
        {/* Calibrated FWHM Caliper */}
        <line x1={80 - fwhmHalfWidth} y1="50" x2={80 + fwhmHalfWidth} y2="50" stroke="#10b981" strokeWidth="1.4" />
        <circle cx={80 - fwhmHalfWidth} cy="50" r="1.9" fill="#10b981" />
        <circle cx={80 + fwhmHalfWidth} cy="50" r="1.9" fill="#10b981" />
        <text x="80" y="44" fill="#34d399" fontSize="6.8" fontWeight="bold" textAnchor="middle">
          β_s ≈ {(avgBetaSample || 0.25).toFixed(3)}°
        </text>
        <text x="80" y="96" fill="#cbd5e1" fontSize="6.8" textAnchor="middle">
          K={constantK} · λ={wavelength.toFixed(4)}Å
        </text>
      </g>
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. Williamson–Hall Strain Triage Mini Scatter & Regression Plot            */
/* -------------------------------------------------------------------------- */
export const WilliamsonHallTriageMiniPlot: React.FC<{
  validResults: ScherrerResult[];
  slope: number;
  rSquared: number;
}> = ({ validResults, slope, rSquared }) => {
  const isStrained = slope > 0.0002;

  const { pts, lineStart, lineEnd } = useMemo(() => {
    if (validResults.length < 2) {
      return { pts: [] as { x: number; y: number; label: string }[], lineStart: { x: 24, y: 60 }, lineEnd: { x: 210, y: 60 } };
    }

    const raw = validResults.map((r, i) => {
      const th = (r.twoTheta / 2) * (Math.PI / 180);
      const x = 4 * Math.sin(th);
      const y = r.betaCorrected * (Math.PI / 180) * Math.cos(th);
      return { x, y, label: r.hkl ? `(${r.hkl.join('')})` : `#${i + 1}` };
    });

    const minX = Math.min(...raw.map(p => p.x)) * 0.9;
    const maxX = Math.max(...raw.map(p => p.x)) * 1.08;
    const minY = Math.min(...raw.map(p => p.y)) * 0.8;
    const maxY = Math.max(...raw.map(p => p.y)) * 1.15;

    const meanX = raw.reduce((a, p) => a + p.x, 0) / raw.length;
    const meanY = raw.reduce((a, p) => a + p.y, 0) / raw.length;
    const intercept = meanY - slope * meanX;

    const mapX = (vx: number) => 26 + ((vx - minX) / Math.max(1e-6, maxX - minX)) * 184;
    const mapY = (vy: number) => 66 - ((vy - minY) / Math.max(1e-6, maxY - minY)) * 50;

    const y0 = Math.max(minY, Math.min(maxY, intercept + slope * minX));
    const y1 = Math.max(minY, Math.min(maxY, intercept + slope * maxX));

    return {
      pts: raw.map(p => ({ x: mapX(p.x), y: mapY(p.y), label: p.label })),
      lineStart: { x: mapX(minX), y: mapY(y0) },
      lineEnd: { x: mapX(maxX), y: mapY(y1) },
    };
  }, [validResults, slope]);

  return (
    <svg viewBox="0 0 226 84" className="w-full h-24 rounded-lg bg-[#060B15] border border-slate-200 dark:border-slate-800 block select-none font-mono">
      {/* Subtle Grid */}
      <line x1="26" y1="66" x2="212" y2="66" stroke="#334155" strokeWidth="1" />
      <line x1="26" y1="14" x2="26" y2="66" stroke="#334155" strokeWidth="1" />
      <line x1="26" y1="40" x2="212" y2="40" stroke="#1e293b" strokeWidth="0.7" strokeDasharray="2 2" />

      {/* Zero-slope reference line */}
      <line x1="26" y1={lineStart.y} x2="210" y2={lineStart.y} stroke="#475569" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.6" />

      {/* OLS Williamson-Hall Regression Line */}
      {pts.length >= 2 && (
        <line
          x1={lineStart.x}
          y1={lineStart.y}
          x2={lineEnd.x}
          y2={lineEnd.y}
          stroke={isStrained ? '#fb7185' : '#34d399'}
          strokeWidth="1.6"
        />
      )}

      {/* Reflection Scatter Points */}
      {pts.map((p, idx) => (
        <g key={idx}>
          <circle cx={p.x} cy={p.y} r="3" fill={isStrained ? '#f43f5e' : '#10b981'} stroke="#020617" strokeWidth="0.8" />
        </g>
      ))}

      {/* Axis labels */}
      <text x="30" y="12" fill="#94a3b8" fontSize="6.5">
        β·cosθ vs 4·sinθ (W-H Triage)
      </text>
      <text x="212" y="12" fill={isStrained ? '#fda4af' : '#6ee7b7'} fontSize="6.5" fontWeight="bold" textAnchor="end">
        ε≈{(slope * 100).toPrecision(2)}% · R²={rSquared.toFixed(2)}
      </text>
      <text x="119" y="78" fill="#64748b" fontSize="6.5" textAnchor="middle">
        4 sin θ (Reciprocal Vector)
      </text>
      <text x="10" y="42" fill="#64748b" fontSize="6.5" textAnchor="middle" transform="rotate(-90 10 42)">
        β cos θ
      </text>
    </svg>
  );
};
