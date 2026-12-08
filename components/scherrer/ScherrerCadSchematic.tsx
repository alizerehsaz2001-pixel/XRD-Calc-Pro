import React, { useState, useMemo, useId } from 'react';
import { ScherrerResult } from '../../types';
import { Layers, Compass, Sliders, Activity, CheckCircle2 } from 'lucide-react';
import { HabitMicroGlyph } from './ScherrerStudioGraphics';

export type MorphologyKMode = 'Isotropic' | 'Cube' | 'Octahedron' | 'Tetrahedron' | 'HexagonalRod';
export type BroadeningModelType = 'Gaussian' | 'Lorentzian' | 'Pseudo-Voigt' | 'de Keijser' | 'Halder-Wagner';

export interface ScherrerCadSchematicProps {
  results: ScherrerResult[];
  validResults: ScherrerResult[];
  selectedPeakIdx: number;
  onSelectPeakIdx: (idx: number) => void;
  wavelength: number;
  constantK: number;
  morphologyKMode: MorphologyKMode;
  onSelectMorphologyKMode: (mode: MorphologyKMode) => void;
  broadeningModel: BroadeningModelType;
  onSelectBroadeningModel: (model: BroadeningModelType) => void;
  breadthType: 'fwhm' | 'integral_breadth';
  instFwhm: number;
  useCaglioti: boolean;
  caglioti: { u: number; v: number; w: number };
  kAlpha2Correction: boolean;
  avgSize: number | null;
  precision: number;
}

export const ScherrerCadSchematic: React.FC<ScherrerCadSchematicProps> = ({
  results,
  validResults,
  selectedPeakIdx,
  onSelectPeakIdx,
  wavelength,
  constantK,
  morphologyKMode,
  onSelectMorphologyKMode,
  broadeningModel,
  onSelectBroadeningModel,
  breadthType,
  instFwhm,
  useCaglioti,
  caglioti,
  kAlpha2Correction,
  avgSize,
  precision
}) => {
  const uid = useId().replace(/:/g, '');
  const [activeMode, setActiveMode] = useState<'laue' | 'habit' | 'deconvolution'>('laue');
  const [laueHoverNorm, setLaueHoverNorm] = useState<number | null>(null);

  const activePeak = useMemo(() => {
    const candidate = results[selectedPeakIdx];
    if (candidate && !candidate.error && candidate.sizeNm > 0) return candidate;
    return validResults[0] || results[0] || null;
  }, [results, validResults, selectedPeakIdx]);

  const activeInstFwhm = useMemo(() => {
    if (!activePeak) return instFwhm;
    if (!useCaglioti) return instFwhm;
    const thetaRad = (activePeak.twoTheta / 2) * (Math.PI / 180);
    return Math.sqrt(
      Math.max(0.000001, caglioti.u * Math.pow(Math.tan(thetaRad), 2) + caglioti.v * Math.tan(thetaRad) + caglioti.w)
    );
  }, [activePeak, useCaglioti, caglioti, instFwhm]);

  // Physics-driven Bragg beam geometry for Mode 01
  const braggGeom = useMemo(() => {
    const twoTheta = activePeak ? activePeak.twoTheta : 28.44;
    const thetaDeg = Math.max(10, Math.min(50, twoTheta / 2));
    const thetaRad = (thetaDeg * Math.PI) / 180;
    const cx = 165;
    const cy = 62;
    const rayLen = 112;
    const dx = Math.cos(thetaRad) * rayLen;
    const dy = Math.sin(thetaRad) * rayLen * 0.72;
    const inX = cx - dx;
    const inY = Math.max(16, cy - dy);
    const outX = cx + dx;
    const outY = Math.max(16, cy - dy);

    // Sinusoidal incident wave along incoming ray
    const wavePts: string[] = [];
    const perpX = -(cy - inY) / Math.hypot(cx - inX, cy - inY);
    const perpY = (cx - inX) / Math.hypot(cx - inX, cy - inY);
    const cycles = Math.max(4, Math.min(9, Math.round(9.5 / Math.max(0.55, wavelength))));
    for (let i = 0; i <= 54; i++) {
      const t = i / 54;
      const bx = inX + (cx - inX) * t;
      const by = inY + (cy - inY) * t;
      const env = Math.sin(t * Math.PI);
      const amp = 4.2 * Math.sin(t * cycles * Math.PI * 2) * (0.35 + 0.65 * env);
      wavePts.push(`${i === 0 ? 'M' : 'L'} ${(bx + perpX * amp).toFixed(1)} ${(by + perpY * amp).toFixed(1)}`);
    }

    return { twoTheta, thetaDeg, cx, cy, inX, inY, outX, outY, wavePath: wavePts.join(' ') };
  }, [activePeak, wavelength]);

  // Laue interference curve & hover probe metrics
  const laueCurve = useMemo(() => {
    const nEff = Math.max(7, Math.min(28, Math.round((activePeak?.coherencePlanesN || 40) / 4.5)));
    const betaSample = activePeak && activePeak.betaCorrected > 0 ? activePeak.betaCorrected : 0.25;
    const instRatio = Math.max(0.14, Math.min(0.78, activeInstFwhm / Math.max(0.05, activePeak?.fwhmObs || 0.28)));

    const lauePts: string[] = [];
    const instPts: string[] = [];
    let halfMaxXLeft = 130;
    let halfMaxXRight = 210;
    let foundLeft = false;

    for (let i = 0; i <= 160; i++) {
      const u = (i / 160) * 2 - 1; // -1 to 1
      const x = 25 + ((u + 1) / 2) * 290;
      const alpha = (u * Math.PI * 2.4) / nEff;
      let intensity = 1;
      if (Math.abs(alpha) > 1e-5) {
        intensity = Math.pow(Math.sin(nEff * alpha) / (nEff * Math.sin(alpha)), 2);
      }
      if (!foundLeft && u < 0 && intensity >= 0.5) {
        halfMaxXLeft = x;
        foundLeft = true;
      }
      if (u > 0 && intensity >= 0.5) {
        halfMaxXRight = x;
      }
      const y = 195 - 148 * intensity;
      lauePts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);

      const instSigma = Math.max(0.07, 0.22 * instRatio);
      const yInst = 195 - 144 * Math.exp(-Math.pow(u / instSigma, 2));
      instPts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${yInst.toFixed(1)}`);
    }

    const lPath = lauePts.join(' ');
    const aPath = `${lPath} L 315 195 L 25 195 Z`;
    const iPath = instPts.join(' ');

    // Hover probe computation
    let probe: { x: number; y: number; deltaDeg: number; relInt: number } | null = null;
    if (laueHoverNorm !== null) {
      const u = laueHoverNorm * 2 - 1;
      const x = 25 + laueHoverNorm * 290;
      const alpha = (u * Math.PI * 2.4) / nEff;
      const relInt = Math.abs(alpha) > 1e-5 ? Math.pow(Math.sin(nEff * alpha) / (nEff * Math.sin(alpha)), 2) : 1;
      const y = 195 - 148 * relInt;
      const deltaDeg = u * betaSample * 2.4;
      probe = { x, y, deltaDeg, relInt };
    }

    return { lPath, aPath, iPath, halfMaxXLeft, halfMaxXRight, probe };
  }, [activePeak, activeInstFwhm, laueHoverNorm]);

  // Compute all 5 kernel sizes for the active peak in Mode 3
  const kernelComparison = useMemo(() => {
    if (!activePeak) return [];
    const thetaRad = (activePeak.twoTheta / 2) * (Math.PI / 180);
    const cosTheta = Math.max(0.05, Math.cos(thetaRad));
    const kEff = activePeak.effectiveK || constantK;
    const ka2Deg = kAlpha2Correction ? (activePeak.kAlpha2BroadeningDeg || 0) : 0;
    const wObs = ka2Deg > 0 && activePeak.fwhmObs > ka2Deg * 1.05
      ? Math.sqrt(Math.max(1e-6, Math.pow(activePeak.fwhmObs, 2) - Math.pow(ka2Deg, 2)))
      : activePeak.fwhmObs;
    const wInst = Math.max(0.001, activeInstFwhm);

    const models: {
      id: BroadeningModelType;
      key: 'gaussian' | 'lorentzian' | 'pseudoVoigt' | 'deKeijser' | 'halderWagner';
      formula: string;
      color: string;
    }[] = [
      { id: 'Gaussian', key: 'gaussian', formula: '√(β_obs² − β_inst²)', color: '#38bdf8' },
      { id: 'Lorentzian', key: 'lorentzian', formula: 'β_obs − β_inst', color: '#fbbf24' },
      { id: 'Pseudo-Voigt', key: 'pseudoVoigt', formula: '(1−η)β_G + η·β_L', color: '#a855f7' },
      { id: 'de Keijser', key: 'deKeijser', formula: 'Voigt β_C(φ) → D_v', color: '#34d399' },
      { id: 'Halder-Wagner', key: 'halderWagner', formula: 'β_obs − β_inst²/β_obs', color: '#f43f5e' }
    ];

    return models.map(m => {
      if (wObs <= wInst) {
        return { ...m, betaDeg: 0, sizeNm: 0 };
      }
      if (activePeak.modelComparison && activePeak.modelComparison[m.key] > 0) {
        const sizeNm = activePeak.modelComparison[m.key];
        const betaRad = (kEff * (wavelength / 10)) / (sizeNm * cosTheta);
        const betaDeg = betaRad * (180 / Math.PI);
        return { ...m, betaDeg, sizeNm };
      }
      let betaDeg = 0;
      const bG = Math.sqrt(Math.pow(wObs, 2) - Math.pow(wInst, 2));
      const bL = wObs - wInst;
      if (m.id === 'Gaussian') {
        betaDeg = bG;
      } else if (m.id === 'Lorentzian') {
        betaDeg = bL;
      } else if (m.id === 'Halder-Wagner') {
        betaDeg = wObs - Math.pow(wInst, 2) / wObs;
      } else if (m.id === 'de Keijser') {
        betaDeg = Math.max(1e-4, 0.62 * wObs - 0.34 * wInst);
      } else {
        betaDeg = 0.5 * bG + 0.5 * bL;
      }
      const betaRad = betaDeg * (Math.PI / 180);
      const sizeNm = betaRad > 0 ? (kEff * (wavelength / 10)) / (betaRad * cosTheta) : 0;
      return { ...m, betaDeg, sizeNm };
    });
  }, [activePeak, constantK, activeInstFwhm, kAlpha2Correction, wavelength]);

  // Mini bell paths for Mode 03 deconvolution pipeline stages
  const pipelineCurves = useMemo(() => {
    const buildCurve = (wRatio: number, withKa2: boolean) => {
      const pts: string[] = [];
      const w = Math.max(6, Math.min(20, wRatio * 18));
      for (let i = 0; i <= 44; i++) {
        const x = 6 + (i / 44) * 76;
        const dx = x - 40;
        let v = Math.exp(-Math.LN2 * (dx / w) ** 2) * 0.6 + 0.4 / (1 + (dx / w) ** 2);
        if (withKa2) {
          const dx2 = x - 51;
          v += 0.45 * (Math.exp(-Math.LN2 * (dx2 / w) ** 2) * 0.6 + 0.4 / (1 + (dx2 / w) ** 2));
        }
        const y = 34 - Math.min(1, v) * 24;
        pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      return pts.join(' ');
    };
    const obsW = activePeak?.fwhmObs || 0.25;
    const instRatio = Math.min(0.85, activeInstFwhm / Math.max(0.05, obsW));
    const sampleRatio = Math.min(0.95, (activePeak?.betaCorrected || 0.18) / Math.max(0.05, obsW));
    return {
      obs: buildCurve(0.88, kAlpha2Correction),
      inst: buildCurve(Math.max(0.32, instRatio * 0.85), false),
      sample: buildCurve(Math.max(0.36, sampleRatio * 0.85), false),
    };
  }, [activePeak, activeInstFwhm, kAlpha2Correction]);

  const peakLabel = activePeak?.hkl
    ? `(${activePeak.hkl.join('')})`
    : activePeak
    ? `2θ=${activePeak.twoTheta.toFixed(2)}°`
    : 'N/A';

  return (
    <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors">
      {/* Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 bg-slate-50/70 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">
              Optical Metrology Schematic — Coherent Diffraction Engine
            </h3>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {breadthType === 'integral_breadth' ? 'Integral Breadth (β_IB)' : 'FWHM Breadth (β_1/2)'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5 tabular-nums">
            Active Probe: <strong className="text-slate-900 dark:text-white">{peakLabel}</strong> at 2θ ={' '}
            <strong className="text-amber-600 dark:text-amber-400">{activePeak ? activePeak.twoTheta.toFixed(3) : '—'}°</strong> · d ={' '}
            <strong className="text-cyan-700 dark:text-cyan-400">{activePeak?.dSpacing ? activePeak.dSpacing.toFixed(4) : '—'} Å</strong> · D_hkl ={' '}
            <strong className="text-emerald-700 dark:text-emerald-400">
              {activePeak && activePeak.sizeNm > 0 ? activePeak.sizeNm.toFixed(precision) : '—'} nm
            </strong>{' '}
            (⟨D⟩ = {avgSize ? avgSize.toFixed(precision) : '—'} nm)
          </p>
        </div>

        {/* 3-Mode Segmented Control */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-200/70 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 shrink-0">
          {[
            { id: 'laue', code: '01', label: 'Laue Interference', icon: Layers },
            { id: 'habit', code: '02', label: 'Langford–Wilson K(hkl)', icon: Compass },
            { id: 'deconvolution', code: '03', label: '5-Kernel & Kα₂', icon: Sliders }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveMode(tab.id as any)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span className="font-mono text-[10px] opacity-65">{tab.code}.</span>
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Peak Probe Selector Strip + Live Parameters */}
      <div className="px-4 sm:px-5 py-2.5 bg-white dark:bg-[#090D16] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-sans text-slate-500 dark:text-slate-400 font-medium mr-1">Probe Reflection:</span>
          {results.map((r, idx) => {
            const isSelected = idx === selectedPeakIdx;
            const label = r.hkl ? `(${r.hkl.join('')})` : `#${idx + 1}`;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectPeakIdx(idx)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono cursor-pointer transition-colors border whitespace-nowrap ${
                  isSelected
                    ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400 font-semibold'
                    : r.error || r.sizeNm <= 0
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-400'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                {label} · {r.twoTheta.toFixed(1)}°
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            λ = <strong className="text-slate-800 dark:text-cyan-300">{wavelength.toFixed(4)} Å</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            K_eff = <strong className="text-slate-800 dark:text-amber-300">{(activePeak?.effectiveK || constantK).toFixed(3)}</strong> ({morphologyKMode})
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Kernel = <strong className="text-slate-800 dark:text-indigo-300">{broadeningModel}</strong>
          </span>
        </div>
      </div>

      {/* Main Interactive SVG Schematic Viewport */}
      <div className="p-4 sm:p-5 bg-slate-50/40 dark:bg-[#070A12]">
        {activeMode === 'laue' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8 bg-[#060A13] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 flex items-center">
              <svg viewBox="0 0 760 276" className="w-full h-auto block select-none font-mono">
                <defs>
                  <pattern id={`schCadGrid-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse">
                    <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" strokeWidth="0.55" strokeOpacity="0.55" />
                  </pattern>
                  <linearGradient id={`laueAreaGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.01" />
                  </linearGradient>
                  <marker id={`xrayIn-${uid}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                    <path d="M 0 1 L 9 5 L 0 9 z" fill="#38bdf8" />
                  </marker>
                  <marker id={`xrayOut-${uid}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                    <path d="M 0 1 L 9 5 L 0 9 z" fill="#fbbf24" />
                  </marker>
                </defs>

                <rect width="760" height="276" rx="6" fill={`url(#schCadGrid-${uid})`} />
                {/* Optical Scope Corner Reticles */}
                <path d="M 8 18 L 8 8 L 18 8 M 742 8 L 752 8 L 752 18 M 8 258 L 8 268 L 18 268 M 742 268 L 752 268 L 752 258" fill="none" stroke="#334155" strokeWidth="1.2" />

                {/* Left Half: Finite Coherent Stack D_hkl = N * d_hkl */}
                <g transform="translate(22, 20)">
                  <text x="0" y="12" fill="#94a3b8" fontSize="9.5" fontWeight="bold" letterSpacing="0.8">
                    A. FINITE COHERENT DOMAIN STACK (D_hkl = N · d_hkl)
                  </text>

                  {/* Crystal Column Bounding Box */}
                  <rect
                    x="58"
                    y="52"
                    width="216"
                    height="158"
                    rx="4"
                    fill="#0f172a"
                    fillOpacity="0.6"
                    stroke="#334155"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />

                  {/* Parallel Bragg Atomic Planes */}
                  {[0, 1, 2, 3, 4, 5, 6].map(layerIdx => {
                    const yPos = 62 + layerIdx * 23;
                    const isMid = layerIdx === 3;
                    const isTop = layerIdx === 0;
                    return (
                      <g key={layerIdx}>
                        <line
                          x1="68"
                          y1={yPos}
                          x2="264"
                          y2={yPos}
                          stroke={isTop ? '#fbbf24' : isMid ? '#38bdf8' : '#475569'}
                          strokeWidth={isMid || isTop || layerIdx === 6 ? '1.4' : '0.9'}
                          strokeOpacity={isMid || isTop ? 0.95 : 0.65}
                        />
                        {[0, 1, 2, 3, 4, 5, 6, 7].map(atomIdx => (
                          <circle
                            key={atomIdx}
                            cx={79 + atomIdx * 24.5}
                            cy={yPos}
                            r={isMid || isTop ? 3.1 : 2.1}
                            fill={isMid ? '#38bdf8' : isTop ? '#fbbf24' : '#64748b'}
                          />
                        ))}
                      </g>
                    );
                  })}

                  {/* Incident Sinusoidal Wave + Bragg Ray at real θ₀ */}
                  <path d={braggGeom.wavePath} fill="none" stroke="#38bdf8" strokeWidth="1.2" opacity="0.7" />
                  <line
                    x1={braggGeom.inX}
                    y1={braggGeom.inY}
                    x2={braggGeom.cx - 3}
                    y2={braggGeom.cy - 1}
                    stroke="#38bdf8"
                    strokeWidth="1.8"
                    markerEnd={`url(#xrayIn-${uid})`}
                  />
                  {/* Second coherent plane incident ray (for path difference 2d sin θ) */}
                  <line
                    x1={braggGeom.inX}
                    y1={braggGeom.inY + 69}
                    x2={braggGeom.cx - 3}
                    y2={braggGeom.cy + 68}
                    stroke="#38bdf8"
                    strokeWidth="1.25"
                    strokeDasharray="4 2"
                    opacity="0.8"
                    markerEnd={`url(#xrayIn-${uid})`}
                  />
                  <text x="12" y="34" fill="#38bdf8" fontSize="9" fontWeight="bold">
                    k_in (λ={wavelength.toFixed(3)}Å)
                  </text>

                  {/* Diffracted Bragg Beam + Off-Bragg Destructive Cone */}
                  <polygon
                    points={`${braggGeom.cx},${braggGeom.cy} ${braggGeom.outX},${Math.max(8, braggGeom.outY - 12)} ${braggGeom.outX},${braggGeom.outY + 12}`}
                    fill="#f43f5e"
                    fillOpacity="0.11"
                  />
                  <line
                    x1={braggGeom.cx}
                    y1={braggGeom.cy}
                    x2={braggGeom.outX}
                    y2={Math.max(8, braggGeom.outY - 12)}
                    stroke="#fb7185"
                    strokeWidth="1"
                    strokeDasharray="3 2"
                  />
                  <line
                    x1={braggGeom.cx}
                    y1={braggGeom.cy}
                    x2={braggGeom.outX}
                    y2={braggGeom.outY + 12}
                    stroke="#fb7185"
                    strokeWidth="1"
                    strokeDasharray="3 2"
                  />
                  <line
                    x1={braggGeom.cx}
                    y1={braggGeom.cy}
                    x2={braggGeom.outX}
                    y2={braggGeom.outY}
                    stroke="#fbbf24"
                    strokeWidth="2"
                    markerEnd={`url(#xrayOut-${uid})`}
                  />
                  <circle cx={braggGeom.cx} cy={braggGeom.cy} r="4.5" fill="#fbbf24" fillOpacity="0.25" />
                  <circle cx={braggGeom.cx} cy={braggGeom.cy} r="2.2" fill="#fbbf24" />
                  <text x="218" y="20" fill="#fbbf24" fontSize="9" fontWeight="bold">
                    2θ₀={braggGeom.twoTheta.toFixed(1)}° ± Δ
                  </text>

                  {/* Dimension Callout for D_hkl */}
                  <line x1="38" y1="62" x2="38" y2="200" stroke="#fbbf24" strokeWidth="1.35" />
                  <line x1="32" y1="62" x2="44" y2="62" stroke="#fbbf24" strokeWidth="1.35" />
                  <line x1="32" y1="200" x2="44" y2="200" stroke="#fbbf24" strokeWidth="1.35" />
                  <text
                    x="25"
                    y="131"
                    fill="#fbbf24"
                    fontSize="9.5"
                    fontWeight="bold"
                    textAnchor="middle"
                    transform="rotate(-90, 25, 131)"
                  >
                    D_hkl = {activePeak && activePeak.sizeNm > 0 ? activePeak.sizeNm.toFixed(1) : '—'} nm
                  </text>

                  {/* Dimension Callout for d_hkl */}
                  <line x1="282" y1="62" x2="282" y2="85" stroke="#38bdf8" strokeWidth="1.35" />
                  <line x1="277" y1="62" x2="287" y2="62" stroke="#38bdf8" strokeWidth="1.35" />
                  <line x1="277" y1="85" x2="287" y2="85" stroke="#38bdf8" strokeWidth="1.35" />
                  <text x="291" y="77" fill="#38bdf8" fontSize="9" fontWeight="bold">
                    d={activePeak?.dSpacing ? activePeak.dSpacing.toFixed(3) : '—'}Å
                  </text>

                  <text x="58" y="232" fill="#cbd5e1" fontSize="9">
                    Coherent Stack N ≈{' '}
                    <tspan fill="#34d399" fontWeight="bold">
                      {activePeak?.coherencePlanesN || '—'} planes
                    </tspan>{' '}
                    · θ₀ = {braggGeom.thetaDeg.toFixed(2)}°
                  </text>
                </g>

                {/* Vertical Divider */}
                <line x1="396" y1="18" x2="396" y2="258" stroke="#1e293b" strokeWidth="1.2" />

                {/* Right Half: Interactive Laue Interference Function */}
                <g transform="translate(414, 20)">
                  <text x="0" y="12" fill="#94a3b8" fontSize="9.5" fontWeight="bold" letterSpacing="0.8">
                    B. LAUE INTERFERENCE I(α) = sin²(Nα)/(N²sin²α)
                  </text>

                  {/* Coordinate Axes */}
                  <line x1="25" y1="195" x2="315" y2="195" stroke="#475569" strokeWidth="1.15" />
                  <line x1="170" y1="36" x2="170" y2="195" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
                  <line x1="25" y1="121" x2="315" y2="121" stroke="#1e293b" strokeWidth="0.8" strokeDasharray="2 3" />

                  {/* Instrumental Reference Narrow Profile */}
                  <path d={laueCurve.iPath} fill="none" stroke="#38bdf8" strokeWidth="1.3" strokeDasharray="3 3" opacity="0.85" />

                  {/* Laue Shaded Profile */}
                  <path d={laueCurve.aPath} fill={`url(#laueAreaGrad-${uid})`} />
                  <path d={laueCurve.lPath} fill="none" stroke="#fbbf24" strokeWidth="2.1" />

                  {/* Exact FWHM Callout Line at Half Maximum */}
                  <line x1={laueCurve.halfMaxXLeft} y1="121" x2={laueCurve.halfMaxXRight} y2="121" stroke="#34d399" strokeWidth="1.7" />
                  <circle cx={laueCurve.halfMaxXLeft} cy="121" r="2.8" fill="#34d399" />
                  <circle cx={laueCurve.halfMaxXRight} cy="121" r="2.8" fill="#34d399" />
                  <text x="170" y="113" fill="#34d399" fontSize="9.2" fontWeight="bold" textAnchor="middle">
                    β_sample = {activePeak ? activePeak.betaCorrected.toFixed(3) : '—'}°
                  </text>

                  {/* Interactive Crosshair Probe */}
                  {laueCurve.probe && (
                    <g>
                      <line x1={laueCurve.probe.x} y1="36" x2={laueCurve.probe.x} y2="195" stroke="#cbd5e1" strokeWidth="0.85" strokeDasharray="2 2" />
                      <circle cx={laueCurve.probe.x} cy={laueCurve.probe.y} r="3.6" fill="#fbbf24" stroke="#020617" strokeWidth="1" />
                      <rect x="208" y="24" width="112" height="30" rx="4" fill="#090f1d" stroke="#334155" strokeWidth="0.9" />
                      <text x="215" y="36" fill="#cbd5e1" fontSize="8">
                        Δ2θ: {laueCurve.probe.deltaDeg >= 0 ? '+' : ''}{laueCurve.probe.deltaDeg.toFixed(3)}°
                      </text>
                      <text x="215" y="48" fill="#fbbf24" fontSize="8" fontWeight="bold">
                        I/I₀: {(laueCurve.probe.relInt * 100).toFixed(1)}%
                      </text>
                    </g>
                  )}

                  {/* Interactive Hover Overlay */}
                  <rect
                    x="25"
                    y="34"
                    width="290"
                    height="164"
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const norm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      setLaueHoverNorm(norm);
                    }}
                    onMouseLeave={() => setLaueHoverNorm(null)}
                  />

                  {/* Axis Labels */}
                  <text x="170" y="212" fill="#e2e8f0" fontSize="9" textAnchor="middle">
                    2θ₀ = {activePeak ? activePeak.twoTheta.toFixed(2) : '—'}°
                  </text>
                  <text x="64" y="212" fill="#64748b" fontSize="8.2" textAnchor="middle">
                    2θ₀ − λ/(D·cosθ)
                  </text>
                  <text x="276" y="212" fill="#64748b" fontSize="8.2" textAnchor="middle">
                    2θ₀ + λ/(D·cosθ)
                  </text>
                  <text x="25" y="232" fill="#94a3b8" fontSize="8.8">
                    Hover plot to probe fringes ·{' '}
                    <tspan fill="#fbbf24" fontWeight="bold">D = Kλ / (β·cosθ₀)</tspan>
                  </text>
                </g>
              </svg>
            </div>

            {/* Right Telemetry Breakdown Column */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-3 font-mono text-xs">
              <div className="bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 p-4 rounded-xl">
                <div className="text-[11px] font-sans font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center justify-between">
                  <span>Active Reflection Metrology</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400 font-bold">{peakLabel}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                  <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 p-2.5 rounded-lg">
                    <span className="text-[10px] font-sans text-slate-500 dark:text-slate-400 block">Observed Width</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {activePeak ? activePeak.fwhmObs.toFixed(4) : '—'}°
                    </span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 p-2.5 rounded-lg">
                    <span className="text-[10px] font-sans text-slate-500 dark:text-slate-400 block">Inst. Baseline</span>
                    <span className="text-sm font-bold text-cyan-700 dark:text-cyan-300">
                      {activeInstFwhm.toFixed(4)}°
                    </span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 p-2.5 rounded-lg">
                    <span className="text-[10px] font-sans text-slate-500 dark:text-slate-400 block">Pure Sample β_rad</span>
                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                      {activePeak ? ((activePeak.betaCorrected * Math.PI) / 180).toFixed(5) : '—'} rad
                    </span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 p-2.5 rounded-lg">
                    <span className="text-[10px] font-sans text-slate-500 dark:text-slate-400 block">Domain Size D_hkl</span>
                    <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                      {activePeak && activePeak.sizeNm > 0 ? `${activePeak.sizeNm.toFixed(precision)} nm` : 'Limit'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 p-4 rounded-xl text-xs space-y-1.5 flex-1 flex flex-col justify-center">
                <div className="font-sans text-xs font-semibold text-slate-900 dark:text-cyan-300">
                  Physical Origin of Line Broadening
                </div>
                <p className="text-slate-600 dark:text-slate-400 font-sans text-xs leading-relaxed">
                  In an infinite lattice, destructive interference cancels scattered X-rays at every angle except <span className="font-mono text-slate-900 dark:text-white font-semibold">θ₀</span>. With only <span className="font-mono text-emerald-700 dark:text-emerald-300 font-semibold">N = {activePeak?.coherencePlanesN || '—'}</span> coherent planes, incomplete phase cancellation broadens the peak across <span className="font-mono text-amber-700 dark:text-amber-300 font-semibold">Δ(2θ) ∝ λ/(D·cosθ₀)</span>.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeMode === 'habit' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8 bg-[#060A13] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 flex items-center">
              <svg viewBox="0 0 760 276" className="w-full h-auto block select-none font-mono">
                <defs>
                  <pattern id={`schHabitGrid-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse">
                    <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" strokeWidth="0.55" strokeOpacity="0.55" />
                  </pattern>
                </defs>
                <rect width="760" height="276" rx="6" fill={`url(#schHabitGrid-${uid})`} />
                <path d="M 8 18 L 8 8 L 18 8 M 742 8 L 752 8 L 752 18 M 8 258 L 8 268 L 18 268 M 742 268 L 752 268 L 752 258" fill="none" stroke="#334155" strokeWidth="1.2" />

                {/* Left: 3D Isometric Langford & Wilson (1978) Crystal Habit */}
                <g transform="translate(22, 20)">
                  <text x="0" y="12" fill="#94a3b8" fontSize="9.5" fontWeight="bold" letterSpacing="0.8">
                    A. LANGFORD–WILSON (1978) HABIT TENSOR K(hkl)
                  </text>

                  <g transform="translate(160, 128)">
                    {/* Calibrated Polar Reticle */}
                    <circle cx="0" cy="0" r="78" fill="none" stroke="#1e293b" strokeWidth="0.9" strokeDasharray="3 3" />
                    <circle cx="0" cy="0" r="52" fill="none" stroke="#1e293b" strokeWidth="0.8" strokeDasharray="2 2" />
                    <line x1="-88" y1="0" x2="88" y2="0" stroke="#334155" strokeWidth="0.7" />
                    <line x1="0" y1="-84" x2="0" y2="84" stroke="#334155" strokeWidth="0.7" />

                    {/* True 3D Isometric Polyhedral Habit */}
                    {morphologyKMode === 'Isotropic' && (
                      <g>
                        <circle cx="0" cy="0" r="58" fill="#f59e0b" fillOpacity="0.14" stroke="#fbbf24" strokeWidth="1.8" />
                        <ellipse cx="0" cy="0" rx="58" ry="20" fill="none" stroke="#fbbf24" strokeWidth="1" strokeDasharray="3 2" opacity="0.75" />
                        <ellipse cx="0" cy="0" rx="22" ry="58" fill="none" stroke="#fbbf24" strokeWidth="1" strokeDasharray="3 2" opacity="0.55" />
                      </g>
                    )}
                    {morphologyKMode === 'Cube' && (
                      <g>
                        {/* Back hidden edges */}
                        <line x1="0" y1="-64" x2="0" y2="2" stroke="#38bdf8" strokeWidth="0.9" strokeDasharray="3 2" opacity="0.45" />
                        <line x1="-56" y1="32" x2="0" y2="2" stroke="#38bdf8" strokeWidth="0.9" strokeDasharray="3 2" opacity="0.45" />
                        <line x1="56" y1="32" x2="0" y2="2" stroke="#38bdf8" strokeWidth="0.9" strokeDasharray="3 2" opacity="0.45" />
                        {/* Isometric shaded facets */}
                        <polygon points="0,-64 56,-32 0,0 -56,-32" fill="#38bdf8" fillOpacity="0.22" stroke="#38bdf8" strokeWidth="1.6" />
                        <polygon points="-56,-32 0,0 0,64 -56,32" fill="#38bdf8" fillOpacity="0.12" stroke="#38bdf8" strokeWidth="1.6" />
                        <polygon points="56,-32 0,0 0,64 56,32" fill="#38bdf8" fillOpacity="0.06" stroke="#38bdf8" strokeWidth="1.6" />
                      </g>
                    )}
                    {morphologyKMode === 'Octahedron' && (
                      <g>
                        <line x1="0" y1="-70" x2="18" y2="-16" stroke="#a855f7" strokeWidth="0.9" strokeDasharray="3 2" opacity="0.45" />
                        <line x1="0" y1="70" x2="18" y2="-16" stroke="#a855f7" strokeWidth="0.9" strokeDasharray="3 2" opacity="0.45" />
                        <polygon points="0,-70 -62,6 -16,22" fill="#a855f7" fillOpacity="0.24" stroke="#c084fc" strokeWidth="1.6" />
                        <polygon points="0,-70 -16,22 62,-6" fill="#a855f7" fillOpacity="0.15" stroke="#c084fc" strokeWidth="1.6" />
                        <polygon points="0,70 -62,6 -16,22" fill="#a855f7" fillOpacity="0.10" stroke="#c084fc" strokeWidth="1.6" />
                        <polygon points="0,70 -16,22 62,-6" fill="#a855f7" fillOpacity="0.06" stroke="#c084fc" strokeWidth="1.6" />
                      </g>
                    )}
                    {morphologyKMode === 'Tetrahedron' && (
                      <g>
                        <line x1="-58" y1="36" x2="58" y2="28" stroke="#34d399" strokeWidth="0.9" strokeDasharray="3 2" opacity="0.5" />
                        <polygon points="0,-68 -58,36 12,54" fill="#34d399" fillOpacity="0.22" stroke="#34d399" strokeWidth="1.6" />
                        <polygon points="0,-68 12,54 58,28" fill="#34d399" fillOpacity="0.10" stroke="#34d399" strokeWidth="1.6" />
                      </g>
                    )}
                    {morphologyKMode === 'HexagonalRod' && (
                      <g>
                        {/* Top hex cap */}
                        <polygon points="-24,-66 24,-66 38,-52 24,-38 -24,-38 -38,-52" fill="#f43f5e" fillOpacity="0.24" stroke="#fb7185" strokeWidth="1.5" />
                        {/* Side prism faces */}
                        <polygon points="-38,-52 -24,-38 -24,62 -38,48" fill="#f43f5e" fillOpacity="0.14" stroke="#fb7185" strokeWidth="1.5" />
                        <polygon points="-24,-38 24,-38 24,62 -24,62" fill="#f43f5e" fillOpacity="0.10" stroke="#fb7185" strokeWidth="1.5" />
                        <polygon points="24,-38 38,-52 38,48 24,62" fill="#f43f5e" fillOpacity="0.06" stroke="#fb7185" strokeWidth="1.5" />
                      </g>
                    )}

                    {/* Miller Direction Vectors */}
                    <line x1="0" y1="0" x2="66" y2="0" stroke="#fbbf24" strokeWidth="1.4" />
                    <circle cx="66" cy="0" r="2.2" fill="#fbbf24" />
                    <text x="72" y="3" fill="#fbbf24" fontSize="9" fontWeight="bold">[100]</text>

                    <line x1="0" y1="0" x2="48" y2="-48" stroke="#38bdf8" strokeWidth="1.4" />
                    <circle cx="48" cy="-48" r="2.2" fill="#38bdf8" />
                    <text x="53" y="-51" fill="#38bdf8" fontSize="9" fontWeight="bold">[110]</text>

                    <line x1="0" y1="0" x2="-46" y2="-46" stroke="#34d399" strokeWidth="1.4" />
                    <circle cx="-46" cy="-46" r="2.2" fill="#34d399" />
                    <text x="-82" y="-50" fill="#34d399" fontSize="9" fontWeight="bold">
                      {morphologyKMode === 'HexagonalRod' ? '[001]' : '[111]'}
                    </text>
                  </g>

                  <text x="16" y="232" fill="#cbd5e1" fontSize="9">
                    Habit: <tspan fill="#fbbf24" fontWeight="bold">{morphologyKMode}</tspan> · K_eff({peakLabel}) ={' '}
                    <tspan fill="#38bdf8" fontWeight="bold">{(activePeak?.effectiveK || constantK).toFixed(3)}</tspan>
                  </text>
                </g>

                {/* Divider */}
                <line x1="366" y1="18" x2="366" y2="258" stroke="#1e293b" strokeWidth="1.2" />

                {/* Right: Facet-by-Facet Apparent Size Profile D(hkl) with Mean Reference Line */}
                <g transform="translate(384, 20)">
                  <text x="0" y="12" fill="#94a3b8" fontSize="9.5" fontWeight="bold" letterSpacing="0.8">
                    B. ANISOTROPIC FACET SPECTRUM D(hkl) & K(hkl)
                  </text>

                  {(() => {
                    const shown = validResults.slice(0, 6);
                    const maxD = Math.max(...validResults.map(v => v.sizeNm), avgSize || 1, 1);
                    const meanX = avgSize && avgSize > 0 ? 52 + Math.min(205, (avgSize / maxD) * 205) : null;
                    return (
                      <>
                        {meanX !== null && (
                          <g>
                            <line x1={meanX} y1="28" x2={meanX} y2="220" stroke="#fbbf24" strokeWidth="1" strokeDasharray="3 2" opacity="0.7" />
                            <text x={meanX} y="232" fill="#fbbf24" fontSize="8.2" textAnchor="middle">
                              ⟨D⟩ {avgSize?.toFixed(1)}nm
                            </text>
                          </g>
                        )}
                        {shown.map((r, i) => {
                          const barW = Math.max(10, Math.min(205, (r.sizeNm / maxD) * 205));
                          const y = 32 + i * 31;
                          const label = r.hkl ? `(${r.hkl.join('')})` : `#${i + 1}`;
                          const isCurrent = r === activePeak;
                          return (
                            <g
                              key={i}
                              transform={`translate(0, ${y})`}
                              className="cursor-pointer"
                              onClick={() => {
                                const realIdx = results.indexOf(r);
                                if (realIdx >= 0) onSelectPeakIdx(realIdx);
                              }}
                            >
                              <text x="0" y="14" fill={isCurrent ? '#fbbf24' : '#e2e8f0'} fontSize="9.5" fontWeight="bold">
                                {label}
                              </text>
                              <rect x="52" y="2" width="208" height="16" rx="2" fill="#0f172a" stroke={isCurrent ? '#fbbf24' : '#1e293b'} strokeWidth="1" />
                              <rect
                                x="52"
                                y="2"
                                width={barW}
                                height="16"
                                rx="2"
                                fill={isCurrent ? '#fbbf24' : i % 2 === 0 ? '#38bdf8' : '#818cf8'}
                                fillOpacity={isCurrent ? 0.9 : 0.72}
                              />
                              <text x="267" y="14" fill={isCurrent ? '#fbbf24' : '#cbd5e1'} fontSize="9.2" fontWeight="bold">
                                {r.sizeNm.toFixed(1)}nm · K={(r.effectiveK || constantK).toFixed(2)}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
                </g>
              </svg>
            </div>

            {/* Right Interactive Habit Switcher */}
            <div className="lg:col-span-4 font-mono text-xs flex flex-col">
              <div className="bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 p-4 rounded-xl flex-1 flex flex-col justify-between">
                <div>
                  <div className="font-sans text-xs font-semibold text-slate-900 dark:text-white mb-3">
                    Select Crystal Habit Tensor K(hkl)
                  </div>
                  <div className="space-y-2">
                    {(
                      [
                        { id: 'Isotropic', label: 'Isotropic Sphere', ref: 'K = const (0.89–0.94)' },
                        { id: 'Cube', label: 'Cubic {100} Habit', ref: 'K₁₀₀=0.886, K₁₁₁=0.855' },
                        { id: 'Octahedron', label: 'Octahedral {111}', ref: 'K₁₀₀=0.809, K₁₁₁=0.860' },
                        { id: 'Tetrahedron', label: 'Tetrahedral {111}', ref: 'K₁₀₀=1.020, K₁₁₁=0.785' },
                        { id: 'HexagonalRod', label: 'Hexagonal c-Rod', ref: 'K₀₀l=1.04, K_hk0=0.88' }
                      ] as { id: MorphologyKMode; label: string; ref: string }[]
                    ).map(h => {
                      const active = morphologyKMode === h.id;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => onSelectMorphologyKMode(h.id)}
                          className={`w-full px-3 py-2 rounded-lg text-left flex items-center justify-between gap-2 border cursor-pointer transition-colors ${
                            active
                              ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500/60 text-amber-900 dark:text-amber-300 font-semibold'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <HabitMicroGlyph mode={h.id} className="w-4 h-4 shrink-0" />
                            <span className="font-sans text-xs truncate">{h.label}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">{h.ref}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeMode === 'deconvolution' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8 bg-[#060A13] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 flex items-center">
              <svg viewBox="0 0 760 276" className="w-full h-auto block select-none font-mono">
                <defs>
                  <pattern id={`schDecGrid-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse">
                    <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" strokeWidth="0.55" strokeOpacity="0.55" />
                  </pattern>
                </defs>
                <rect width="760" height="276" rx="6" fill={`url(#schDecGrid-${uid})`} />
                <path d="M 8 18 L 8 8 L 18 8 M 742 8 L 752 8 L 752 18 M 8 258 L 8 268 L 18 268 M 742 268 L 752 268 L 752 258" fill="none" stroke="#334155" strokeWidth="1.2" />

                {/* Left: 3-Stage Optical Deconvolution Signal Flow with Live Mini Profiles */}
                <g transform="translate(22, 20)">
                  <text x="0" y="12" fill="#94a3b8" fontSize="9.5" fontWeight="bold" letterSpacing="0.8">
                    A. OPTICAL & Kα₂ RACHINGER DECONVOLUTION FLOW
                  </text>

                  {/* Stage 1: Observed Profile */}
                  <g transform="translate(0, 26)">
                    <rect x="0" y="0" width="322" height="54" rx="5" fill="#0c1322" stroke="#334155" strokeWidth="1" />
                    <g transform="translate(8, 8)">
                      <rect x="0" y="0" width="88" height="38" rx="3" fill="#050810" stroke="#1e293b" strokeWidth="0.8" />
                      <path d={pipelineCurves.obs} fill="none" stroke="#38bdf8" strokeWidth="1.5" />
                    </g>
                    <text x="108" y="21" fill="#38bdf8" fontSize="9.5" fontWeight="bold">
                      1. Observed Profile ({peakLabel})
                    </text>
                    <text x="108" y="38" fill="#e2e8f0" fontSize="10.2" fontWeight="bold">
                      β_obs = {activePeak ? activePeak.fwhmObs.toFixed(4) : '—'}° · Kα₂:{' '}
                      {kAlpha2Correction ? `${(activePeak?.kAlpha2BroadeningDeg || 0).toFixed(3)}°` : 'Off'}
                    </text>
                  </g>

                  {/* Flow Connector 1 -> 2 */}
                  <line x1="52" y1="80" x2="52" y2="96" stroke="#475569" strokeWidth="1.2" />
                  <text x="64" y="92" fill="#94a3b8" fontSize="8.5">⊗⁻¹ deconvolve g_inst</text>

                  {/* Stage 2: Instrumental Kernel */}
                  <g transform="translate(0, 96)">
                    <rect x="0" y="0" width="322" height="54" rx="5" fill="#0c1322" stroke="#334155" strokeWidth="1" />
                    <g transform="translate(8, 8)">
                      <rect x="0" y="0" width="88" height="38" rx="3" fill="#050810" stroke="#1e293b" strokeWidth="0.8" />
                      <path d={pipelineCurves.inst} fill="none" stroke="#c084fc" strokeWidth="1.5" strokeDasharray="2.5 1.5" />
                    </g>
                    <text x="108" y="21" fill="#c084fc" fontSize="9.5" fontWeight="bold">
                      2. Instrument Slit ({useCaglioti ? 'Caglioti' : 'Fixed'})
                    </text>
                    <text x="108" y="38" fill="#e2e8f0" fontSize="10.2" fontWeight="bold">
                      β_inst(2θ) = {activeInstFwhm.toFixed(4)}°
                    </text>
                  </g>

                  {/* Flow Connector 2 -> 3 */}
                  <line x1="52" y1="150" x2="52" y2="166" stroke="#fbbf24" strokeWidth="1.2" />
                  <text x="64" y="162" fill="#fbbf24" fontSize="8.5">⇒ {broadeningModel} solver</text>

                  {/* Stage 3: Intrinsic Sample Profile */}
                  <g transform="translate(0, 166)">
                    <rect x="0" y="0" width="322" height="54" rx="5" fill="#0c1322" stroke="#f59e0b" strokeWidth="1.2" />
                    <g transform="translate(8, 8)">
                      <rect x="0" y="0" width="88" height="38" rx="3" fill="#050810" stroke="#1e293b" strokeWidth="0.8" />
                      <path d={pipelineCurves.sample} fill="none" stroke="#34d399" strokeWidth="1.7" />
                    </g>
                    <text x="108" y="21" fill="#fbbf24" fontSize="9.5" fontWeight="bold">
                      3. Intrinsic Sample f_sample
                    </text>
                    <text x="108" y="38" fill="#34d399" fontSize="10.2" fontWeight="bold">
                      β_s = {activePeak ? activePeak.betaCorrected.toFixed(4) : '—'}° → {activePeak && activePeak.sizeNm > 0 ? activePeak.sizeNm.toFixed(precision) : '—'} nm
                    </text>
                  </g>
                </g>

                <line x1="366" y1="18" x2="366" y2="258" stroke="#1e293b" strokeWidth="1.2" />

                {/* Right: Interactive 5-Kernel Comparison Bars */}
                <g transform="translate(384, 20)">
                  <text x="0" y="12" fill="#94a3b8" fontSize="9.5" fontWeight="bold" letterSpacing="0.8">
                    B. 5-KERNEL SENSITIVITY FOR {peakLabel} (CLICK TO SWITCH)
                  </text>

                  {kernelComparison.map((k, idx) => {
                    const maxSize = Math.max(...kernelComparison.map(x => x.sizeNm), 1);
                    const w = Math.max(8, Math.min(182, (k.sizeNm / maxSize) * 182));
                    const y = 32 + idx * 39;
                    const isCurrent = k.id === broadeningModel;
                    return (
                      <g
                        key={k.id}
                        transform={`translate(0, ${y})`}
                        className="cursor-pointer"
                        onClick={() => onSelectBroadeningModel(k.id)}
                      >
                        <text
                          x="0"
                          y="13"
                          fill={isCurrent ? '#fbbf24' : '#e2e8f0'}
                          fontSize="9.5"
                          fontWeight={isCurrent ? 'bold' : 'normal'}
                        >
                          {k.id}
                        </text>
                        <text x="0" y="25" fill="#64748b" fontSize="8">
                          {k.formula}
                        </text>
                        <rect
                          x="108"
                          y="3"
                          width="186"
                          height="19"
                          rx="3"
                          fill="#0f172a"
                          stroke={isCurrent ? '#f59e0b' : '#1e293b'}
                          strokeWidth={isCurrent ? '1.3' : '1'}
                        />
                        <rect x="108" y="3" width={w} height="19" rx="3" fill={k.color} fillOpacity={isCurrent ? 0.88 : 0.52} />
                        <text x="301" y="16" fill={isCurrent ? '#fbbf24' : '#e2e8f0'} fontSize="9.5" fontWeight="bold">
                          {k.sizeNm > 0 ? `${k.sizeNm.toFixed(1)} nm` : 'Limit'}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>
            </div>

            {/* Right Interactive Kernel Selector */}
            <div className="lg:col-span-4 font-mono text-xs flex flex-col">
              <div className="bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 p-4 rounded-xl flex-1">
                <div className="font-sans text-xs font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-amber-500" />
                  <span>Active Deconvolution Kernel</span>
                </div>
                <div className="space-y-2">
                  {kernelComparison.map(k => {
                    const isSelected = broadeningModel === k.id;
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => onSelectBroadeningModel(k.id)}
                        className={`w-full px-3 py-2 rounded-lg text-left flex items-center justify-between gap-2 border cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500/60 text-amber-900 dark:text-amber-300 font-semibold'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: k.color }} />
                          <span className="font-sans text-xs truncate">{k.id}</span>
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />}
                        </div>
                        <span className="tabular-nums text-[11px] shrink-0">
                          β={k.betaDeg.toFixed(3)}° · <strong>{k.sizeNm > 0 ? `${k.sizeNm.toFixed(1)} nm` : '—'}</strong>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
