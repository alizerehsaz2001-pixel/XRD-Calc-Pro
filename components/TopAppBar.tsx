import React, { useState, useRef, useEffect, useMemo, useId } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronDown,
  Database,
  RefreshCw,
  CheckCircle2,
  WifiOff,
  Terminal,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Check,
  Palette,
  Activity,
  Layers,
  AlertTriangle,
  Info,
  X,
  FlaskConical,
  SlidersHorizontal,
  User,
  LogOut,
  LogIn,
  Settings2,
  FileDown,
  BookOpen,
  Compass,
  Sun,
  Moon,
  Contrast,
  Monitor,
  ShieldCheck
} from 'lucide-react';
import LanguageSelector from './LanguageSelector';
import { SAMPLE_PRESETS, SamplePreset } from './QuickWorkflowRibbon';
import { DisplayModeSwitcher } from './DisplayModeSwitcher';
import { useSettings } from './SettingsContext';
import {
  THEME_REGISTRY,
  ThemeId,
  ContrastLevel,
  getThemeContrastAudit,
  getThemeSpec,
  isDarkTheme,
} from '../utils/themeSystem';

export type Module = string;

export interface ToastAlert {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message: string;
  timestamp: number;
  actionLabel?: string;
  onAction?: () => void;
}

export type ThemeType = ThemeId;

export interface ThemeOption {
  id: ThemeType;
  label: string;
  nativeLabel: string;
  polarity: 'light' | 'dark';
  swatchHex: [string, string, string];
}

export const THEME_OPTIONS: ThemeOption[] = THEME_REGISTRY.map((spec) => ({
  id: spec.id,
  label: spec.label,
  nativeLabel: spec.subtitle,
  polarity: spec.polarity,
  swatchHex: spec.swatchHex,
}));

interface AnodeSourceSpec {
  id: string;
  element: string;
  atomicNumber: number;
  label: string;
  ka1: number;
  ka2: number;
  kb: number;
  energyKeV: number;
  absorptionEdgeKeV: number;
  color: string;
  strokeHex: string;
  notes: string;
}

const ANODE_SOURCES: AnodeSourceSpec[] = [
  {
    id: 'cu-ka1',
    element: 'Cu',
    atomicNumber: 29,
    label: 'Cu Kα₁',
    ka1: 1.540598,
    ka2: 1.544426,
    kb: 1.39225,
    energyKeV: 8.0478,
    absorptionEdgeKeV: 8.979,
    color: 'text-cyan-600 dark:text-cyan-400',
    strokeHex: '#06b6d4',
    notes: 'Standard high-flux laboratory powder diffractometer source'
  },
  {
    id: 'cu-ka-avg',
    element: 'Cu',
    atomicNumber: 29,
    label: 'Cu Kα (avg)',
    ka1: 1.54184,
    ka2: 1.54443,
    kb: 1.39225,
    energyKeV: 8.0413,
    absorptionEdgeKeV: 8.979,
    color: 'text-indigo-600 dark:text-indigo-400',
    strokeHex: '#6366f1',
    notes: 'Unresolved Kα₁/Kα₂ weighted doublet (2:1 intensity ratio)'
  },
  {
    id: 'mo-ka1',
    element: 'Mo',
    atomicNumber: 42,
    label: 'Mo Kα₁',
    ka1: 0.709319,
    ka2: 0.713609,
    kb: 0.632305,
    energyKeV: 17.4793,
    absorptionEdgeKeV: 20.0,
    color: 'text-violet-600 dark:text-violet-400',
    strokeHex: '#8b5cf6',
    notes: 'Short-wavelength high-Q penetration for PDF & single-crystal'
  },
  {
    id: 'co-ka1',
    element: 'Co',
    atomicNumber: 27,
    label: 'Co Kα₁',
    ka1: 1.78901,
    ka2: 1.7929,
    kb: 1.62083,
    energyKeV: 6.9303,
    absorptionEdgeKeV: 7.709,
    color: 'text-emerald-600 dark:text-emerald-400',
    strokeHex: '#10b981',
    notes: 'Suppresses Fe fluorescence in ferrous alloys & steels'
  },
  {
    id: 'cr-ka1',
    element: 'Cr',
    atomicNumber: 24,
    label: 'Cr Kα₁',
    ka1: 2.28976,
    ka2: 2.293663,
    kb: 2.08492,
    energyKeV: 5.4147,
    absorptionEdgeKeV: 5.989,
    color: 'text-amber-600 dark:text-amber-400',
    strokeHex: '#f59e0b',
    notes: 'High angular dispersion for residual stress & low-angle peaks'
  },
  {
    id: 'ag-ka1',
    element: 'Ag',
    atomicNumber: 47,
    label: 'Ag Kα₁',
    ka1: 0.559421,
    ka2: 0.563813,
    kb: 0.497082,
    energyKeV: 22.1629,
    absorptionEdgeKeV: 25.514,
    color: 'text-sky-600 dark:text-sky-400',
    strokeHex: '#0ea5e9',
    notes: 'Ultra-high reciprocal space coverage for pair distribution (PDF)'
  }
];

/**
 * Compute Si(111) calibrant Bragg angle (2θ in degrees) for NIST SRM 640f (d_111 = 3.1355 Å).
 */
function computeSi111TwoTheta(wavelength: number): number {
  const sinTheta = Math.min(0.985, Math.max(0.05, wavelength / (2 * 3.1355)));
  return (2 * Math.asin(sinTheta) * 180) / Math.PI;
}

/**
 * Bespoke Crystallographic Brand Emblem SVG:
 * Depicts calibrated optical fiducials, Ewald reciprocal sphere arc, (hkl) crystal lattice planes,
 * harmonic incident wave k0, diffracted Bragg beam k, scattering vector Q, and angle arc θ.
 */
export const CrystallographicBrandEmblem: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  theme?: string;
}> = ({ size = 'md', theme = 'dark' }) => {
  const uid = useId().replace(/:/g, '');
  const dim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-9 h-9' : 'w-8 h-8';
  const isCyber = theme === 'cyberpunk';
  const isDark = isCyber || isDarkTheme(theme as ThemeId);

  const bgId = `xrd-bg-${uid}`;
  const beamInId = `xrd-in-${uid}`;
  const beamOutId = `xrd-out-${uid}`;
  const vertexGlowId = `xrd-vx-${uid}`;

  return (
    <div
      className={`${dim} relative rounded-lg flex items-center justify-center overflow-hidden shrink-0 border transition-transform duration-150 group-hover:scale-[1.04] ${
        isCyber
          ? 'bg-black border-cyan-400/75 shadow-[0_0_8px_rgba(0,240,255,0.28)]'
          : isDark
          ? 'bg-slate-950 border-slate-700/90 ring-1 ring-inset ring-indigo-400/20'
          : 'bg-slate-950 border-slate-800/80 ring-1 ring-inset ring-indigo-500/25 shadow-2xs'
      }`}
    >
      <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isCyber ? '#050b14' : '#131936'} />
            <stop offset="100%" stopColor={isCyber ? '#010306' : '#070b14'} />
          </linearGradient>
          <linearGradient id={beamInId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="1" />
          </linearGradient>
          <linearGradient id={beamOutId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="1" />
            <stop offset="55%" stopColor="#818cf8" stopOpacity="1" />
            <stop offset="100%" stopColor="#c084fc" stopOpacity="0.95" />
          </linearGradient>
          <radialGradient id={vertexGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Optical Instrument Plate */}
        <rect width="36" height="36" fill={`url(#${bgId})`} />

        {/* Subtle Corner Fiducial Reticles */}
        <path
          d="M 2.5 6 L 2.5 2.5 L 6 2.5 M 30 2.5 L 33.5 2.5 L 33.5 6 M 2.5 30 L 2.5 33.5 L 6 33.5 M 30 33.5 L 33.5 33.5 L 33.5 30"
          fill="none"
          stroke={isCyber ? '#00f0ff' : '#64748b'}
          strokeWidth="0.7"
          opacity="0.45"
        />

        {/* Ewald Reciprocal Sphere Arc */}
        <path
          d="M 4.5 26.5 A 19.5 19.5 0 0 1 31.5 9.5"
          fill="none"
          stroke={isCyber ? '#00f0ff' : '#6366f1'}
          strokeWidth="0.75"
          strokeDasharray="1.8 1.6"
          opacity="0.55"
        />

        {/* (hkl) Crystal Lattice Planes with Depth Falloff */}
        <line x1="5.5" y1="22.5" x2="30.5" y2="22.5" stroke="#cbd5e1" strokeWidth="0.85" opacity="0.65" />
        <line x1="7.5" y1="26.8" x2="28.5" y2="26.8" stroke="#64748b" strokeWidth="0.7" strokeDasharray="2 1.4" opacity="0.5" />
        <line x1="9.5" y1="31" x2="26.5" y2="31" stroke="#475569" strokeWidth="0.6" strokeDasharray="1.5 1.5" opacity="0.38" />

        {/* Periodic Atomic Lattice Sites */}
        {[8.5, 13.25, 22.75, 27.5].map((cx) => (
          <circle key={`r1-${cx}`} cx={cx} cy={22.5} r="1.15" fill="#e2e8f0" />
        ))}
        {[11, 18, 25].map((cx) => (
          <circle key={`r2-${cx}`} cx={cx} cy={26.8} r="0.95" fill="#94a3b8" opacity="0.78" />
        ))}

        {/* Incident Wavefront Ripples along k0 */}
        <path d="M 7.2 14.3 A 4 4 0 0 1 11.4 10.6" fill="none" stroke="#38bdf8" strokeWidth="0.65" opacity="0.55" />
        <path d="M 10.4 17.2 A 4 4 0 0 1 14.2 13.8" fill="none" stroke="#22d3ee" strokeWidth="0.65" opacity="0.7" />

        {/* Incident X-Ray Beam k0 */}
        <line x1="4.5" y1="9.5" x2="18" y2="22.5" stroke={`url(#${beamInId})`} strokeWidth="1.7" strokeLinecap="round" />

        {/* Diffracted Bragg Beam k */}
        <line x1="18" y1="22.5" x2="31.5" y2="9.5" stroke={`url(#${beamOutId})`} strokeWidth="1.75" strokeLinecap="round" />

        {/* Secondary Higher-Order 2θ Reflection Ray */}
        <line x1="18" y1="22.5" x2="28.5" y2="5.5" stroke="#38bdf8" strokeWidth="0.85" strokeDasharray="1.4 1.4" opacity="0.65" />

        {/* Scattering Vector Q (Surface Normal) */}
        <line x1="18" y1="22.5" x2="18" y2="7.2" stroke="#f59e0b" strokeWidth="1.05" strokeDasharray="1.6 1.1" />
        <polygon points="18,4.8 16.4,7.8 19.6,7.8" fill="#f59e0b" />

        {/* Bragg Angle Arc θ */}
        <path d="M 23.8 22.5 A 5.8 5.8 0 0 0 22.1 18.4" fill="none" stroke="#38bdf8" strokeWidth="0.95" />

        {/* Central Bragg Diffraction Vertex */}
        <circle cx="18" cy="22.5" r="4.5" fill={`url(#${vertexGlowId})`} />
        <circle cx="18" cy="22.5" r="2.05" fill="#22d3ee" />
        <circle cx="18" cy="22.5" r="0.95" fill="#ffffff" />
      </svg>
    </div>
  );
};

/**
 * Calibrated 2θ Goniometer Vernier Hairline Scale along the bottom edge of the Top Bar.
 * Marks 10°–90° 2θ ticks and dynamically indicates the active anode's Si(111) calibrant angle.
 */
const GoniometerVernierRule: React.FC<{
  wavelength: number;
  strokeHex: string;
  isDark: boolean;
  isCyber: boolean;
}> = ({ wavelength, strokeHex, isDark, isCyber }) => {
  const si111 = computeSi111TwoTheta(wavelength);
  // Map 2θ ∈ [10°, 90°] onto x ∈ [80, 1360] in a 1440-wide viewBox
  const markerX = Math.max(80, Math.min(1360, 80 + ((si111 - 10) / 80) * 1280));

  return (
    <svg
      className="absolute bottom-0 left-0 right-0 w-full h-[5px] pointer-events-none select-none"
      preserveAspectRatio="none"
      viewBox="0 0 1440 5"
      aria-hidden="true"
    >
      {/* Major & minor 2θ degree ticks */}
      {Array.from({ length: 65 }).map((_, idx) => {
        const x = 80 + idx * 20;
        const isMajor = idx % 8 === 0;
        const isMid = idx % 4 === 0 && !isMajor;
        return (
          <line
            key={idx}
            x1={x}
            y1={5}
            x2={x}
            y2={isMajor ? 0.5 : isMid ? 2 : 3.2}
            stroke={isCyber ? '#00f0ff' : isDark ? '#64748b' : '#94a3b8'}
            strokeWidth={isMajor ? 1.2 : 0.8}
            opacity={isMajor ? (isDark ? 0.55 : 0.65) : isMid ? 0.35 : 0.22}
          />
        );
      })}
      {/* Live Calibrant Reflection Peak Indicator */}
      <path
        d={`M ${(markerX - 18).toFixed(1)} 5 Q ${(markerX - 5).toFixed(1)} 4.8 ${markerX.toFixed(1)} 0.6 Q ${(markerX + 5).toFixed(1)} 4.8 ${(markerX + 18).toFixed(1)} 5`}
        fill={strokeHex}
        fillOpacity="0.28"
        stroke={strokeHex}
        strokeWidth="1.15"
      />
      <circle cx={markerX} cy={1.3} r="1.2" fill={strokeHex} />
    </svg>
  );
};

/**
 * Live Physics-Driven Mini Bragg-Brentano Optics Schematic inside the Top Bar Beamline Button.
 * Beam angle physically responds to active wavelength λ via Si(111) Bragg's Law (nλ = 2d sinθ),
 * and incident wave oscillation density reflects photon energy (shorter λ -> tighter harmonic wave).
 */
const LiveBraggOpticsMiniature: React.FC<{
  wavelength: number;
  strokeHex: string;
}> = ({ wavelength, strokeHex }) => {
  const uid = useId().replace(/:/g, '');
  const si111TwoTheta = computeSi111TwoTheta(wavelength);
  // Visual angle θ mapped cleanly from physical Si(111) θ (5°–22°) into [18°, 50°] for crisp readability
  const thetaDeg = si111TwoTheta / 2;
  const visualAngleRad = ((Math.min(50, Math.max(18, 12 + thetaDeg * 1.65))) * Math.PI) / 180;

  const cx = 29;
  const cy = 16.5;
  const rayLen = 21;
  const dx = Math.cos(visualAngleRad) * rayLen;
  const dy = Math.sin(visualAngleRad) * rayLen;

  const xIn = cx - dx;
  const yIn = cy - dy;
  const xOut = cx + dx;
  const yOut = cy - dy;

  // Build subtle sinusoidal incident beam path whose frequency scales inversely with wavelength
  const cycles = Math.round(Math.min(5, Math.max(2, 4.2 / Math.max(0.55, wavelength))));
  const steps = cycles * 6;
  const ux = (cx - xIn) / rayLen;
  const uy = (cy - yIn) / rayLen;
  const nx = -uy;
  const ny = ux;
  let wavePath = `M ${xIn.toFixed(1)} ${yIn.toFixed(1)}`;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const envelope = Math.sin(Math.PI * t);
    const amp = 1.15 * envelope * Math.sin(t * cycles * Math.PI * 2);
    const px = xIn + (cx - xIn) * t + nx * amp;
    const py = yIn + (cy - yIn) * t + ny * amp;
    wavePath += ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
  }

  // Bragg angle arc on the right side
  const arcR = 7.5;
  const arcEndX = cx + Math.cos(visualAngleRad) * arcR;
  const arcEndY = cy - Math.sin(visualAngleRad) * arcR;

  return (
    <svg
      viewBox="0 0 58 22"
      className="w-[56px] h-[22px] shrink-0 rounded-[5px] bg-slate-950 border border-slate-800/90"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`vx-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={strokeHex} stopOpacity="0.85" />
          <stop offset="100%" stopColor={strokeHex} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Subtle Goniometer Arc */}
      <path
        d="M 9 16.5 A 20 20 0 0 1 49 16.5"
        fill="none"
        stroke="#334155"
        strokeWidth="0.65"
        strokeDasharray="1.5 1.5"
      />

      {/* Scattering Normal */}
      <line x1={cx} y1={cy} x2={cx} y2={3.5} stroke="#475569" strokeWidth="0.6" strokeDasharray="1.2 1.2" />

      {/* Sample Crystal Stage & (hkl) Lattice Sites */}
      <line x1="12" y1={cy} x2="46" y2={cy} stroke="#64748b" strokeWidth="0.9" />
      <line x1="16" y1="19.3" x2="42" y2="19.3" stroke="#334155" strokeWidth="0.6" strokeDasharray="2 1.5" />
      {[16, 22.5, 35.5, 42].map((x) => (
        <circle key={x} cx={x} cy={cy} r="0.9" fill="#94a3b8" />
      ))}

      {/* Harmonic Incident X-Ray Beam */}
      <path d={wavePath} fill="none" stroke={strokeHex} strokeWidth="1.25" strokeLinecap="round" />

      {/* Diffracted Bragg Beam */}
      <line
        x1={cx}
        y1={cy}
        x2={xOut.toFixed(1)}
        y2={yOut.toFixed(1)}
        stroke="#38bdf8"
        strokeWidth="1.3"
        strokeLinecap="round"
      />

      {/* Detector Receiving Slit */}
      <circle cx={xOut} cy={yOut} r="1.4" fill="none" stroke="#e2e8f0" strokeWidth="0.85" />

      {/* Bragg θ Sector Arc */}
      <path
        d={`M ${(cx + arcR).toFixed(1)} ${cy} A ${arcR} ${arcR} 0 0 0 ${arcEndX.toFixed(1)} ${arcEndY.toFixed(1)}`}
        fill="none"
        stroke="#f59e0b"
        strokeWidth="0.95"
      />

      {/* Diffraction Vertex */}
      <circle cx={cx} cy={cy} r="3.2" fill={`url(#vx-${uid})`} />
      <circle cx={cx} cy={cy} r="1.35" fill="#ffffff" />
    </svg>
  );
};

/**
 * Dynamic Characteristic X-Ray Emission Spectrum & Bragg Optics Panel inside the Beamline Popover.
 * Plots real scaled wavelength coordinates (0.40–2.50 Å) for Bremsstrahlung, Kβ, Kα₁, and Kα₂.
 */
const DynamicBeamlineSpectrumSVG: React.FC<{
  activeAnode: AnodeSourceSpec;
  wavelength: number;
}> = ({ activeAnode, wavelength }) => {
  const uid = useId().replace(/:/g, '');
  const minLambda = 0.35;
  const maxLambda = 2.55;
  const xMin = 14;
  const xMax = 296;
  const baseY = 64;

  const mapX = (lam: number) => {
    const clamped = Math.max(minLambda, Math.min(maxLambda, lam));
    return xMin + ((clamped - minLambda) / (maxLambda - minLambda)) * (xMax - xMin);
  };

  // Sample continuous Bremsstrahlung + characteristic Lorentzian peaks (Kβ, Kα₁, Kα₂)
  const spectrumPath = useMemo(() => {
    const samples = 130;
    const pts: string[] = [];
    const duaneHuntCutoff = Math.max(0.28, activeAnode.ka1 * 0.32);

    for (let i = 0; i <= samples; i++) {
      const lam = minLambda + (i / samples) * (maxLambda - minLambda);
      const x = mapX(lam);

      // Kramers-like Bremsstrahlung continuum
      let yVal = 0;
      if (lam > duaneHuntCutoff) {
        const u = (lam - duaneHuntCutoff) / Math.max(0.15, activeAnode.ka1 * 0.55);
        yVal += 10.5 * u * Math.exp(1 - u) * 0.85;
      }

      // Characteristic Kβ, Kα₁ (1.0), Kα₂ (0.5) sharp peaks
      const lorentz = (center: number, gamma: number, height: number) =>
        height / (1 + Math.pow((lam - center) / gamma, 2));

      yVal += lorentz(activeAnode.kb, 0.015, 22);
      yVal += lorentz(activeAnode.ka1, 0.013, 48);
      yVal += lorentz(activeAnode.ka2, 0.014, 24);

      const y = Math.max(8, baseY - Math.min(54, yVal));
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [activeAnode.ka1, activeAnode.ka2, activeAnode.kb]);

  const fillPath = `${spectrumPath} L ${xMax} ${baseY} L ${xMin} ${baseY} Z`;
  const xKa1 = mapX(activeAnode.ka1);
  const xKa2 = mapX(activeAnode.ka2);
  const xKb = mapX(activeAnode.kb);
  const labelFlip = xKa1 > 215;

  const si111 = computeSi111TwoTheta(wavelength);
  const qMax = (4 * Math.PI) / Math.max(0.1, wavelength);

  return (
    <div className="rounded-lg bg-slate-950 border border-slate-800/95 p-2.5 mb-3">
      <div className="flex items-center justify-between text-[9.5px] font-mono text-slate-400 mb-1.5">
        <span className="truncate">
          EMISSION SPECTRUM · {activeAnode.label.toUpperCase()}
        </span>
        <span className="tabular-nums text-cyan-300 shrink-0">
          Si(111) 2θ = {si111.toFixed(2)}° · Qₘₐₓ = {qMax.toFixed(1)} Å⁻¹
        </span>
      </div>

      <svg viewBox="0 0 310 82" className="w-full h-[82px] overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`specFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={activeAnode.strokeHex} stopOpacity="0.42" />
            <stop offset="100%" stopColor={activeAnode.strokeHex} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Reference Horizontal Grid */}
        <line x1={xMin} y1={baseY} x2={xMax} y2={baseY} stroke="#334155" strokeWidth="1" />
        <line x1={xMin} y1="38" x2={xMax} y2="38" stroke="#1e293b" strokeWidth="0.6" strokeDasharray="2 2" />
        <line x1={xMin} y1="14" x2={xMax} y2="14" stroke="#1e293b" strokeWidth="0.6" strokeDasharray="2 2" />

        {/* Standard Anode Wavelength Fiducials along baseline */}
        {[
          { el: 'Ag', lam: 0.5594 },
          { el: 'Mo', lam: 0.7093 },
          { el: 'Cu', lam: 1.5406 },
          { el: 'Co', lam: 1.789 },
          { el: 'Cr', lam: 2.2898 },
        ].map((ref) => {
          const rx = mapX(ref.lam);
          const isActiveRef = Math.abs(ref.lam - wavelength) < 0.02;
          return (
            <g key={ref.el}>
              <line
                x1={rx}
                y1={baseY}
                x2={rx}
                y2={baseY + 3.5}
                stroke={isActiveRef ? activeAnode.strokeHex : '#475569'}
                strokeWidth={isActiveRef ? 1.4 : 0.8}
              />
              <text
                x={rx}
                y={76}
                textAnchor="middle"
                fill={isActiveRef ? activeAnode.strokeHex : '#64748b'}
                fontSize="7.2"
                fontWeight={isActiveRef ? 'bold' : 'normal'}
                fontFamily="monospace"
              >
                {ref.el}
              </text>
            </g>
          );
        })}

        {/* Kβ Filter Band */}
        <rect
          x={Math.max(xMin, xKb - 7)}
          y="12"
          width="14"
          height={baseY - 12}
          fill="#f43f5e"
          fillOpacity="0.09"
          stroke="#f43f5e"
          strokeWidth="0.55"
          strokeDasharray="2 2"
        />

        {/* Spectrum Fill & Stroke */}
        <path d={fillPath} fill={`url(#specFill-${uid})`} />
        <path d={spectrumPath} fill="none" stroke={activeAnode.strokeHex} strokeWidth="1.45" strokeLinejoin="round" />

        {/* Kβ Marker */}
        <circle cx={xKb} cy={baseY - 26} r="1.8" fill="#fb7185" />
        <text
          x={xKb}
          y={29}
          textAnchor="middle"
          fill="#fb7185"
          fontSize="7"
          fontFamily="monospace"
        >
          Kβ
        </text>

        {/* Kα₁ Primary Line Marker */}
        <line x1={xKa1} y1="10" x2={xKa1} y2={baseY} stroke={activeAnode.strokeHex} strokeWidth="0.65" strokeDasharray="1.5 1.5" opacity="0.7" />
        <circle cx={xKa1} cy="11" r="2.4" fill={activeAnode.strokeHex} />
        <circle cx={xKa1} cy="11" r="1" fill="#ffffff" />
        <text
          x={labelFlip ? xKa1 - 6 : xKa1 + 6}
          y="14"
          textAnchor={labelFlip ? 'end' : 'start'}
          fill="#e2e8f0"
          fontSize="7.8"
          fontWeight="bold"
          fontFamily="monospace"
        >
          Kα₁ {activeAnode.ka1.toFixed(4)}Å
        </text>

        {/* Kα₂ Doublet Marker */}
        <circle cx={xKa2} cy={baseY - 26} r="1.6" fill="#a5b4fc" />
        <text
          x={labelFlip ? xKa1 - 6 : xKa2 + 6}
          y="25"
          textAnchor={labelFlip ? 'end' : 'start'}
          fill="#94a3b8"
          fontSize="7"
          fontFamily="monospace"
        >
          Kα₂ {activeAnode.ka2.toFixed(4)}Å
        </text>
      </svg>
    </div>
  );
};

/**
 * Analytical Pseudo-Voigt Mini SVG Diffractogram Preview for Certified Reference Samples.
 */
const PresetDiffractogramPreview: React.FC<{ peaksStr: string; isActive?: boolean }> = ({ peaksStr }) => {
  const uid = useId().replace(/:/g, '');
  const { parsedPeaks, profilePath, fillPath, maxPeak } = useMemo(() => {
    const peaks = peaksStr
      .split(',')
      .map((part) => {
        const [posStr, intStr] = part.trim().split(':');
        const twoTheta = parseFloat(posStr);
        const intensity = intStr ? parseFloat(intStr) : 50;
        return { twoTheta, intensity };
      })
      .filter((p) => !isNaN(p.twoTheta));

    const samples = 88;
    const minT = 15;
    const maxT = 90;
    const baseY = 22.5;
    const pts: string[] = [];

    for (let i = 0; i <= samples; i++) {
      const t = minT + (i / samples) * (maxT - minT);
      const x = 3 + (i / samples) * 114;
      let val = 0.8;
      for (const p of peaks) {
        const d = t - p.twoTheta;
        // Analytical Pseudo-Voigt (50% Lorentzian + 50% Gaussian)
        const lor = 1 / (1 + (d * d) / 1.15);
        const gau = Math.exp(-(d * d) / 1.65);
        val += (p.intensity / 100) * 18.5 * (0.55 * lor + 0.45 * gau);
      }
      const y = Math.max(2.5, baseY - Math.min(19.5, val));
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }

    const linePath = pts.join(' ');
    const areaPath = `${linePath} L 117 ${baseY} L 3 ${baseY} Z`;
    const strongest = peaks.reduce(
      (best, cur) => (cur.intensity > best.intensity ? cur : best),
      peaks[0] || { twoTheta: 28.4, intensity: 100 }
    );

    return { parsedPeaks: peaks, profilePath: linePath, fillPath: areaPath, maxPeak: strongest };
  }, [peaksStr]);

  const maxPeakX = Math.max(4, Math.min(116, ((maxPeak.twoTheta - 15) / 75) * 114 + 3));

  return (
    <svg
      viewBox="0 0 120 28"
      className="w-[104px] h-7 shrink-0 rounded-md bg-slate-950 border border-slate-800/90 overflow-hidden"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`pvoigt-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Subtle Vertical 2θ Grid */}
      {[30, 60, 90].map((gx) => (
        <line key={gx} x1={gx} y1="1" x2={gx} y2="22.5" stroke="#1e293b" strokeWidth="0.55" strokeDasharray="1.5 1.5" />
      ))}

      {/* Baseline */}
      <line x1="2" y1="22.5" x2="118" y2="22.5" stroke="#334155" strokeWidth="0.75" />

      {/* Analytical Pseudo-Voigt Profile */}
      <path d={fillPath} fill={`url(#pvoigt-${uid})`} />
      <path d={profilePath} fill="none" stroke="#22d3ee" strokeWidth="1.15" strokeLinejoin="round" />

      {/* Bragg Reflection Ticks Below Baseline */}
      {parsedPeaks.map((p, i) => {
        const x = Math.max(4, Math.min(116, ((p.twoTheta - 15) / 75) * 114 + 3));
        const isPrimary = p.twoTheta === maxPeak.twoTheta;
        return (
          <line
            key={i}
            x1={x}
            y1="24"
            x2={x}
            y2={isPrimary ? '27.2' : '26.4'}
            stroke={isPrimary ? '#818cf8' : '#64748b'}
            strokeWidth={isPrimary ? '1.3' : '0.85'}
          />
        );
      })}

      {/* Primary Peak Apex Marker */}
      <circle cx={maxPeakX} cy="3.6" r="1.25" fill="#818cf8" />
    </svg>
  );
};


export interface TopAppBarProps {
  theme: ThemeType;
  setTheme: (theme: ThemeType) => void;
  activeModule: Module;
  setActiveModule?: (module: any) => void;
  modules: { id: Module; label: string; group?: string; icon?: any; description?: string }[];
  getModuleIcon: (mod: Module, isActive?: boolean) => React.ReactNode;
  isNavigatorOpen: boolean;
  setIsNavigatorOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  isSidebarPinned: boolean;
  setIsSidebarPinned: (pinned: boolean | ((prev: boolean) => boolean)) => void;
  isExplained: boolean;
  setIsExplained: (explained: boolean) => void;
  currentClockTime?: string;
  isOnline: boolean;
  firestoreSyncType: 'idle' | 'syncing' | 'success' | 'error';
  firestoreSyncProgress: number;
  firestoreSyncStatus: string;
  isSyncingWithFirestore: boolean;
  syncedItemsCount: number;
  totalSyncItems: number;
  syncStats: {
    totalAnalyses: number;
    pendingAnalyses: number;
    syncedAnalyses: number;
    totalMaterials: number;
    pendingMaterials: number;
    syncedMaterials: number;
  };
  lastSyncTime: string | null;
  formatLastSyncTimestamp: (t: string | null) => string;
  syncIndexedDBWithFirestore: (force?: boolean) => void;
  refreshOfflineAnalyses: () => void;
  pythonReady: boolean;
  setShowPythonStatus: (show: boolean) => void;
  setShowOfflineHub: (show: boolean) => void;
  skipIntros: boolean;
  setSkipIntros: (skip: boolean) => void;
  setShowShortcutsModal: (show: boolean) => void;
  playSynthTone: (tone: any) => void;
  isRTL: boolean;
  t: (key: string, defaultVal?: any) => any;
  sampleId?: string;
  onOpenActivityLedger?: () => void;
  wavelength?: number;
  setWavelength?: (w: number) => void;
  onCalculate?: () => void;
  onBatchCalculate?: () => void;
  onClearAll?: () => void;
  onExportPdf?: () => void;
  onLoadPreset?: (preset: SamplePreset) => void;
  showQuickRibbon?: boolean;
  onToggleQuickRibbon?: () => void;
  user?: any;
  userProfile?: {
    name?: string;
    email?: string;
    organization?: string;
    researchRole?: string;
    photoURL?: string;
  } | null;
  onSignOut?: () => void;
  onSignIn?: () => void;
  onOpenWelcome?: () => void;
}

const TopAppBarComponent: React.FC<TopAppBarProps> = ({
  theme,
  setTheme,
  activeModule,
  setActiveModule,
  modules,
  getModuleIcon,
  setIsNavigatorOpen,
  isSidebarPinned,
  setIsSidebarPinned,
  setIsExplained,
  currentClockTime,
  isOnline,
  firestoreSyncType,
  firestoreSyncProgress,
  firestoreSyncStatus,
  isSyncingWithFirestore,
  syncStats,
  lastSyncTime,
  formatLastSyncTimestamp,
  syncIndexedDBWithFirestore,
  refreshOfflineAnalyses,
  pythonReady,
  setShowPythonStatus,
  setShowOfflineHub,
  skipIntros,
  setSkipIntros,
  setShowShortcutsModal,
  playSynthTone,
  isRTL,
  t,
  sampleId,
  onOpenActivityLedger,
  wavelength = 1.5406,
  setWavelength,
  onExportPdf,
  onLoadPreset,
  showQuickRibbon = false,
  onToggleQuickRibbon,
  user,
  userProfile,
  onSignOut,
  onSignIn,
  onOpenWelcome
}) => {
  const {
    contrastBoost = 'standard',
    setContrastBoost,
    followSystemTheme = false,
    setFollowSystemTheme,
  } = useSettings();
  const activeContrastAudit = useMemo(
    () => getThemeContrastAudit(theme, contrastBoost),
    [theme, contrastBoost]
  );
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [showSystemMenu, setShowSystemMenu] = useState(false);
  const [showSyncTooltip, setShowSyncTooltip] = useState(false);
  const [showSampleDropdown, setShowSampleDropdown] = useState(false);
  const [showBeamlinePopover, setShowBeamlinePopover] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [activeToast, setActiveToast] = useState<ToastAlert | null>(null);
  const [customLambdaInput, setCustomLambdaInput] = useState<string>(wavelength.toFixed(4));

  useEffect(() => {
    setCustomLambdaInput(wavelength.toFixed(4));
  }, [wavelength]);

  const [localClockTime, setLocalClockTime] = useState<string>(() => {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  });

  useEffect(() => {
    if (!showSystemMenu && !showBeamlinePopover) return;
    const timer = setInterval(() => {
      setLocalClockTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }));
    }, 1000);
    return () => clearInterval(timer);
  }, [showSystemMenu, showBeamlinePopover]);

  const themeMenuRef = useRef<HTMLDivElement>(null);
  const systemMenuRef = useRef<HTMLDivElement>(null);
  const sampleMenuRef = useRef<HTMLDivElement>(null);
  const beamlineMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const prevSyncTypeRef = useRef<string>(firestoreSyncType);
  const prevOnlineRef = useRef<boolean>(isOnline);
  const toastTimerRef = useRef<any>(null);

  // Derive active anode specification from current wavelength
  const activeAnode = useMemo<AnodeSourceSpec>(() => {
    const matched = ANODE_SOURCES.find((a) => Math.abs(a.ka1 - wavelength) < 0.0025);
    if (matched) return matched;
    const energyKeV = wavelength > 0 ? 12.3984193 / wavelength : 8.0478;
    return {
      id: 'custom-synchrotron',
      element: 'λ',
      atomicNumber: 0,
      label: 'Custom Beam',
      ka1: wavelength,
      ka2: wavelength * 1.0024,
      kb: wavelength * 0.9037,
      energyKeV,
      absorptionEdgeKeV: energyKeV * 1.11,
      color: 'text-amber-500 dark:text-amber-400',
      strokeHex: '#f59e0b',
      notes: 'Tunable monochromatic synchrotron / custom wavelength'
    };
  }, [wavelength]);

  // Derive active researcher / logged-in user profile info
  const [userInfo, setUserInfo] = useState(() => {
    let name = user?.displayName || userProfile?.name || '';
    let email = user?.email || userProfile?.email || '';
    let photo = user?.photoURL || userProfile?.photoURL || null;

    try {
      const regStr = localStorage.getItem('xrd_user_registration');
      if (regStr) {
        const reg = JSON.parse(regStr);
        if (!name && reg.name) name = reg.name;
        if (!email && reg.email) email = reg.email;
      }
    } catch {}

    try {
      const profStr = localStorage.getItem('lab_director_profile_payload');
      if (profStr) {
        const prof = JSON.parse(profStr);
        if (!name && (prof.firstName || prof.lastName)) {
          name = `${prof.firstName || ''} ${prof.lastName || ''}`.trim();
        }
      }
    } catch {}

    if (!name && email) {
      name = email.split('@')[0];
    }
    if (!name) name = 'Ali Zerehsaz';
    if (!email) email = 'alizerehsaz2001@gmail.com';

    const parts = name.trim().split(/\s+/);
    let initials = 'AZ';
    if (parts.length >= 2) {
      initials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    } else if (parts[0]?.length >= 2) {
      initials = parts[0].slice(0, 2).toUpperCase();
    } else if (parts[0]?.length === 1) {
      initials = parts[0][0].toUpperCase();
    }

    return { name, email, photo, initials };
  });

  useEffect(() => {
    let name = user?.displayName || userProfile?.name || '';
    let email = user?.email || userProfile?.email || '';
    let photo = user?.photoURL || userProfile?.photoURL || null;

    try {
      const regStr = localStorage.getItem('xrd_user_registration');
      if (regStr) {
        const reg = JSON.parse(regStr);
        if (!name && reg.name) name = reg.name;
        if (!email && reg.email) email = reg.email;
      }
    } catch {}

    try {
      const profStr = localStorage.getItem('lab_director_profile_payload');
      if (profStr) {
        const prof = JSON.parse(profStr);
        if (!name && (prof.firstName || prof.lastName)) {
          name = `${prof.firstName || ''} ${prof.lastName || ''}`.trim();
        }
      }
    } catch {}

    if (!name && email) {
      name = email.split('@')[0];
    }
    if (!name) name = 'Ali Zerehsaz';
    if (!email) email = 'alizerehsaz2001@gmail.com';

    const parts = name.trim().split(/\s+/);
    let initials = 'AZ';
    if (parts.length >= 2) {
      initials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    } else if (parts[0]?.length >= 2) {
      initials = parts[0].slice(0, 2).toUpperCase();
    } else if (parts[0]?.length === 1) {
      initials = parts[0][0].toUpperCase();
    }

    setUserInfo({ name, email, photo, initials });
  }, [user, userProfile]);

  const showToast = (toast: Omit<ToastAlert, 'id' | 'timestamp'>) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    const newToast: ToastAlert = {
      ...toast,
      id: Math.random().toString(36).substring(2, 9),
      timestamp: Date.now()
    };
    setActiveToast(newToast);

    const duration = toast.type === 'error' ? 6000 : 3800;
    toastTimerRef.current = setTimeout(() => {
      setActiveToast(null);
    }, duration);
  };

  const dismissToast = () => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setActiveToast(null);
  };

  // Detect sync state transitions
  useEffect(() => {
    const prevSyncType = prevSyncTypeRef.current;
    prevSyncTypeRef.current = firestoreSyncType;

    if (prevSyncType === 'syncing' && firestoreSyncType === 'success') {
      showToast({
        type: 'success',
        title: t('Database Synced', 'Database Synced'),
        message: firestoreSyncStatus || t('All offline IndexedDB records successfully mirrored to Firestore.', 'All offline IndexedDB records successfully mirrored to Firestore.')
      });
      playSynthTone('chime');
    } else if (firestoreSyncType === 'error' && prevSyncType !== 'error') {
      showToast({
        type: 'error',
        title: t('Sync Alert', 'Sync Alert'),
        message: firestoreSyncStatus || t('Could not complete remote database sync. Local records preserved in IndexedDB.', 'Could not complete remote database sync. Local records preserved in IndexedDB.'),
        actionLabel: isOnline ? t('Retry', 'Retry') : undefined,
        onAction: isOnline ? () => syncIndexedDBWithFirestore(true) : undefined
      });
      playSynthTone('error');
    }
  }, [firestoreSyncType, firestoreSyncStatus, isOnline, syncIndexedDBWithFirestore, playSynthTone, t]);

  // Detect online / offline network state changes
  useEffect(() => {
    const prevOnline = prevOnlineRef.current;
    prevOnlineRef.current = isOnline;

    if (prevOnline === true && isOnline === false) {
      showToast({
        type: 'info',
        title: t('Offline Mode Active', 'Offline Mode Active'),
        message: t('Operating in local mode. All XRD calculations persist in IndexedDB.', 'Operating in local mode. All XRD calculations persist in IndexedDB.')
      });
    } else if (prevOnline === false && isOnline === true) {
      showToast({
        type: 'success',
        title: t('Connection Restored', 'Connection Restored'),
        message: t('Network online. Ready to synchronize local cache with cloud database.', 'Network online. Ready to synchronize local cache with cloud database.'),
        actionLabel: t('Sync Now', 'Sync Now'),
        onAction: () => syncIndexedDBWithFirestore(true)
      });
      playSynthTone('chime');
    }
  }, [isOnline, syncIndexedDBWithFirestore, playSynthTone, t]);

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setShowThemeMenu(false);
      }
      if (systemMenuRef.current && !systemMenuRef.current.contains(e.target as Node)) {
        setShowSystemMenu(false);
      }
      if (sampleMenuRef.current && !sampleMenuRef.current.contains(e.target as Node)) {
        setShowSampleDropdown(false);
      }
      if (beamlineMenuRef.current && !beamlineMenuRef.current.contains(e.target as Node)) {
        setShowBeamlinePopover(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeModuleObj = modules.find((m) => m.id === activeModule);
  const currentThemeObj = THEME_OPTIONS.find((th) => th.id === theme) || THEME_OPTIONS[0];

  const handleSelectPreset = (preset: SamplePreset) => {
    setShowSampleDropdown(false);
    if (onLoadPreset) {
      onLoadPreset(preset);
      showToast({
        type: 'success',
        title: t('Sample Loaded', 'Sample Loaded'),
        message: `${preset.name} (${preset.chemicalFormula}) loaded into ${preset.targetModule}.`
      });
    }
  };

  const handleSelectAnode = (anode: AnodeSourceSpec) => {
    if (setWavelength) {
      setWavelength(Number(anode.ka1.toFixed(4)));
      playSynthTone('switch');
      showToast({
        type: 'info',
        title: `${anode.label} Source Calibrated`,
        message: `Incident X-ray wavelength set to λ = ${anode.ka1.toFixed(4)} Å (E = ${anode.energyKeV.toFixed(2)} keV).`
      });
    }
    setShowBeamlinePopover(false);
  };

  const handleApplyCustomLambda = (e: React.FormEvent) => {
    e.preventDefault();
    if (!setWavelength) return;
    const parsed = parseFloat(customLambdaInput);
    if (!isNaN(parsed) && parsed >= 0.1 && parsed <= 4.0) {
      setWavelength(Number(parsed.toFixed(5)));
      playSynthTone('switch');
      const eKeV = 12.3984193 / parsed;
      showToast({
        type: 'info',
        title: 'Custom Beam Calibrated',
        message: `Incident wavelength set to λ = ${parsed.toFixed(4)} Å (E = ${eKeV.toFixed(2)} keV).`
      });
      setShowBeamlinePopover(false);
    }
  };

  const totalSyncedRecords = syncStats.syncedAnalyses + syncStats.syncedMaterials;
  const totalPendingRecords = syncStats.pendingAnalyses + syncStats.pendingMaterials;
  const isCyber = theme === 'cyberpunk';
  const isDark = isCyber || isDarkTheme(theme);

  return (
    <>
      {/* 1. Mobile Top Navigation Bar (Compact 48px single-tier instrument chrome) */}
      <div
        id="mobile-top-bar"
        className={`relative md:hidden h-12 border-b px-2.5 flex items-center justify-between gap-2 z-30 shrink-0 select-none transition-colors duration-150 ${
          isCyber
            ? 'bg-black/95 border-cyber-accent/35 text-cyber-accent'
            : 'bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-slate-200/90 dark:border-slate-800/90 text-slate-900 dark:text-slate-100'
        }`}
      >
        {/* Subtle Bottom 2θ Vernier Hairline */}
        <GoniometerVernierRule
          wavelength={wavelength}
          strokeHex={activeAnode.strokeHex}
          isDark={isDark}
          isCyber={isCyber}
        />

        {/* Brand & Active Module Switcher */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              setIsNavigatorOpen(true);
              playSynthTone('switch');
            }}
            className="flex items-center gap-1.5 cursor-pointer shrink-0 group focus:outline-none"
            aria-label="Open tool navigator"
          >
            <CrystallographicBrandEmblem size="sm" theme={theme} />
            <span className="font-bold text-sm tracking-tight leading-none hidden xs:inline whitespace-nowrap">
              XRD<span className={isCyber ? 'text-cyber-pink' : 'text-indigo-600 dark:text-indigo-400'}>Pro</span>
            </span>
          </button>

          <span className="text-slate-300 dark:text-slate-700 font-mono text-xs select-none">/</span>

          <button
            type="button"
            onClick={() => {
              setIsNavigatorOpen(true);
              playSynthTone('switch');
            }}
            className="h-8 flex items-center gap-1.5 px-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-xs font-semibold truncate max-w-[155px] cursor-pointer"
          >
            <span className="truncate">{activeModuleObj?.label || activeModule}</span>
            <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
          </button>
        </div>

        {/* Mobile Right Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Mobile Wavelength Readout */}
          <span className="hidden sm:inline-flex items-center h-7 gap-1 px-2 rounded-md bg-slate-50 dark:bg-slate-900 text-[10.5px] font-mono tabular-nums text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-800 whitespace-nowrap">
            <span className={`font-bold ${activeAnode.color}`}>{activeAnode.element}</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span>{wavelength.toFixed(4)} Å</span>
          </span>

          {onOpenWelcome && (
            <button
              type="button"
              onClick={() => {
                onOpenWelcome();
                playSynthTone('switch');
              }}
              className="h-8 w-8 flex items-center justify-center rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors cursor-pointer"
              title={t('Welcome Page & Tour', 'Welcome Page & Tour')}
            >
              <Compass className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsNavigatorOpen(true);
              playSynthTone('switch');
            }}
            className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Search Tools"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              const nextTheme: ThemeId = isDarkTheme(theme) ? 'light' : 'dark';
              setTheme(nextTheme);
              playSynthTone('switch');
            }}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={isDarkTheme(theme) ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          >
            {isDarkTheme(theme) ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            id="mobile-user-avatar-btn"
            onClick={() => {
              if (setActiveModule) {
                setActiveModule('profile');
                playSynthTone('switch');
              }
            }}
            className="relative p-0.5 rounded-lg cursor-pointer transition-transform active:scale-95 shrink-0"
            title={`${userInfo.name} (${userInfo.email})`}
          >
            {userInfo.photo ? (
              <img
                src={userInfo.photo}
                alt={userInfo.name}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-md object-cover ring-1 ring-slate-300 dark:ring-slate-700"
              />
            ) : (
              <div className="w-7 h-7 rounded-md bg-slate-900 dark:bg-indigo-600 text-white font-bold text-[10.5px] flex items-center justify-center ring-1 ring-indigo-500/35">
                {userInfo.initials}
              </div>
            )}
          </button>
        </div>
      </div>

      {/* 2. Desktop Scientific Instrument Top Bar (Calibrated 56px single-tier optical header) */}
      <header
        id="desktop-top-app-bar"
        className={`relative hidden md:flex items-center justify-between px-3.5 lg:px-4 h-14 border-b z-20 font-sans transition-colors duration-150 shrink-0 select-none ${
          isCyber
            ? 'bg-black/95 border-cyber-accent/35 text-cyber-accent'
            : 'bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-slate-200/90 dark:border-slate-800/90 text-slate-900 dark:text-slate-100'
        }`}
      >
        {/* Calibrated 2θ Goniometer Vernier Rule along Bottom Edge */}
        <GoniometerVernierRule
          wavelength={wavelength}
          strokeHex={activeAnode.strokeHex}
          isDark={isDark}
          isCyber={isCyber}
        />

        {/* Top Sync Progress Hairline */}
        <AnimatePresence>
          {(isSyncingWithFirestore || firestoreSyncType !== 'idle') && (
            <motion.div
              initial={{ opacity: 0, scaleY: 0 }}
              animate={{ opacity: 1, scaleY: 1 }}
              exit={{ opacity: 0, scaleY: 0 }}
              className="absolute top-0 left-0 right-0 h-[2px] z-50 overflow-hidden bg-slate-200/40 dark:bg-slate-800/50 pointer-events-none"
            >
              <motion.div
                className={`h-full transition-all duration-300 ${
                  firestoreSyncType === 'error'
                    ? 'bg-amber-500'
                    : firestoreSyncType === 'success'
                    ? 'bg-emerald-500'
                    : 'bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400'
                }`}
                style={{ width: `${firestoreSyncProgress}%` }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ZONE 1 (LEFT): Brand Emblem, Sidebar Toggle, Active Module Controller & Showcase */}
        <div className="flex items-center gap-1.5 shrink-0 min-w-0">
          {!isSidebarPinned && (
            <button
              type="button"
              id="topbar-brand-button"
              onClick={() => {
                if (onOpenWelcome) {
                  onOpenWelcome();
                } else {
                  setIsNavigatorOpen(true);
                }
                playSynthTone('switch');
              }}
              className="flex items-center gap-2 cursor-pointer group shrink-0 py-1 px-1.5 -ml-1 rounded-lg hover:bg-slate-100/80 dark:hover:bg-slate-900 transition-colors focus:outline-none"
              title={t('Return to Welcome Page & Showcase', 'Return to Welcome Page & Showcase')}
            >
              <CrystallographicBrandEmblem size="md" theme={theme} />
              <div className="flex flex-col text-left">
                <span className={`font-bold text-[13.5px] tracking-tight leading-none whitespace-nowrap ${isCyber ? 'text-cyber-accent' : 'text-slate-900 dark:text-white'}`}>
                  XRD-Calc<span className={isCyber ? 'text-cyber-pink' : 'text-indigo-600 dark:text-indigo-400'}>Pro</span>
                </span>
                <span className="text-[9.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400 leading-none mt-1 whitespace-nowrap">
                  2θ · d · (hkl)
                </span>
              </div>
            </button>
          )}

          {!isSidebarPinned && (
            <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0" aria-hidden="true" />
          )}

          {/* Sidebar Pin/Collapse Toggle Button */}
          <button
            type="button"
            id="topbar-sidebar-toggle-btn"
            onClick={() => {
              setIsSidebarPinned(!isSidebarPinned);
              playSynthTone('switch');
            }}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer shrink-0"
            title={isSidebarPinned ? t('Collapse Sidebar to Mini Rail', 'Collapse Sidebar to Mini Rail') : t('Expand Full Sidebar', 'Expand Full Sidebar')}
          >
            {isSidebarPinned ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>

          {/* Active Module Selector */}
          <button
            type="button"
            id="topbar-module-trigger-btn"
            onClick={() => {
              setIsNavigatorOpen(true);
              playSynthTone('switch');
            }}
            className={`h-8 px-2.5 rounded-lg border flex items-center gap-2 transition-colors duration-150 cursor-pointer group shrink-0 whitespace-nowrap ${
              isCyber
                ? 'bg-black border-cyber-accent/50 hover:border-cyber-accent text-cyber-accent'
                : 'bg-slate-50/90 dark:bg-slate-900/90 hover:bg-slate-100/90 dark:hover:bg-slate-800/90 border-slate-200/90 dark:border-slate-800 hover:border-indigo-500/40 text-slate-900 dark:text-slate-100'
            }`}
            title={t('Click to browse all 30+ scientific tools (Ctrl+K)', 'Click to browse all tools (Ctrl+K)')}
          >
            <div className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 flex items-center justify-center">
              {getModuleIcon(activeModule, true)}
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              {activeModuleObj?.group && (
                <>
                  <span className="hidden xl:inline text-[10.5px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {activeModuleObj.group}
                  </span>
                  <span className="hidden xl:inline text-slate-300 dark:text-slate-700 text-[10px]">·</span>
                </>
              )}
              <span className="text-xs font-semibold tracking-tight truncate max-w-[140px] lg:max-w-[185px] whitespace-nowrap">
                {activeModuleObj?.label || activeModule}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-colors shrink-0" />
          </button>

          {/* Welcome Page Showcase Trigger */}
          {onOpenWelcome && (
            <button
              type="button"
              id="topbar-welcome-page-btn"
              onClick={() => {
                onOpenWelcome();
                playSynthTone('switch');
              }}
              className="hidden sm:flex items-center justify-center h-8 gap-1.5 px-2.5 rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 hover:border-amber-500/45 hover:bg-amber-500/5 text-slate-700 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-300 font-semibold text-xs transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              title={t('Return to Welcome Page & Showcase', 'Return to Welcome Page & Showcase')}
            >
              <Compass className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="hidden 2xl:inline">{t('Showcase', 'Showcase')}</span>
            </button>
          )}
        </div>

        {/* ZONE 2 (CENTER): Live Physics Bragg Beamline Optics HUD + Command Search */}
        <div className="hidden lg:flex items-center justify-center gap-2 flex-1 max-w-xl mx-2.5 min-w-0">
          {/* Interactive X-Ray Beamline Source & Live Bragg Optics Trigger */}
          <div className="relative shrink-0" ref={beamlineMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowBeamlinePopover((prev) => !prev);
                playSynthTone('switch');
              }}
              className={`h-8 flex items-center gap-2 pl-1.5 pr-2.5 rounded-lg border transition-colors duration-150 cursor-pointer group whitespace-nowrap shrink-0 ${
                showBeamlinePopover
                  ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                  : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 hover:border-cyan-500/50 text-slate-800 dark:text-slate-100'
              }`}
              title={t('Interactive X-Ray Anode Source & Bragg Optics (Click to calibrate λ)', 'Interactive X-Ray Anode Source & Bragg Optics')}
            >
              <LiveBraggOpticsMiniature wavelength={wavelength} strokeHex={activeAnode.strokeHex} />

              <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                <span className={`font-bold ${activeAnode.color}`}>{activeAnode.label}</span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {wavelength.toFixed(4)}
                </span>
                <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">Å</span>
              </div>
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-150 shrink-0 ${showBeamlinePopover ? 'rotate-180 text-cyan-500' : ''}`} />
            </button>

            {/* X-Ray Beamline Optics & Dynamic Emission Spectrum Popover */}
            <AnimatePresence>
              {showBeamlinePopover && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className={`absolute left-0 mt-2 w-[372px] rounded-xl border p-3.5 shadow-2xl z-50 ${
                    isCyber
                      ? 'bg-black/95 border-cyber-accent text-cyber-accent'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {/* Popover Header */}
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>X-Ray Source & Bragg Optics</span>
                        {sampleId && (
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 font-normal truncate">
                            · {sampleId}
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        E = {activeAnode.energyKeV.toFixed(3)} keV · k₀ = {((2 * Math.PI) / Math.max(0.05, wavelength)).toFixed(3)} Å⁻¹
                      </div>
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
                      Monochromatic
                    </span>
                  </div>

                  {/* Dynamic Scaled Emission Spectrum SVG */}
                  <DynamicBeamlineSpectrumSVG activeAnode={activeAnode} wavelength={wavelength} />

                  {/* Standard Anode Target Selector Grid */}
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center justify-between">
                    <span>Standard Anode Targets</span>
                    <span>1-Click Calibration</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ANODE_SOURCES.map((anode) => {
                      const isSelected = Math.abs(anode.ka1 - wavelength) < 0.0015;
                      return (
                        <button
                          key={anode.id}
                          type="button"
                          onClick={() => handleSelectAnode(anode)}
                          className={`p-2 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-1.5 ${
                            isSelected
                              ? 'border-cyan-500 bg-cyan-500/10 text-slate-900 dark:text-white'
                              : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold flex items-center gap-1.5">
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: anode.strokeHex }}
                                aria-hidden="true"
                              />
                              <span className="truncate">{anode.label}</span>
                              {anode.atomicNumber > 0 && (
                                <span className="text-[9.5px] font-mono text-slate-400">Z={anode.atomicNumber}</span>
                              )}
                            </div>
                            <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                              {anode.ka1.toFixed(4)} Å · {anode.energyKeV.toFixed(1)} keV
                            </div>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Synchrotron / Monochromator Wavelength Entry */}
                  {setWavelength && (
                    <form
                      onSubmit={handleApplyCustomLambda}
                      className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2"
                    >
                      <label
                        htmlFor="topbar-custom-lambda-input"
                        className="text-[10.5px] font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap"
                      >
                        Custom λ (Å)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="topbar-custom-lambda-input"
                          type="number"
                          step="0.0001"
                          min="0.1"
                          max="4.0"
                          value={customLambdaInput}
                          onChange={(e) => setCustomLambdaInput(e.target.value)}
                          className="w-24 h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                        />
                        <button
                          type="submit"
                          className="h-7 px-2.5 rounded-md bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Apply
                        </button>
                      </div>
                    </form>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Command Palette / Tool Search Bar */}
          <button
            type="button"
            id="topbar-quick-search-btn"
            onClick={() => {
              setIsNavigatorOpen(true);
              playSynthTone('switch');
            }}
            className={`h-8 flex-1 max-w-[260px] flex items-center justify-between px-2.5 rounded-lg border text-xs transition-colors cursor-pointer min-w-0 ${
              isCyber
                ? 'border-cyber-accent/40 bg-black/60 text-slate-400 hover:text-cyber-accent hover:border-cyber-accent'
                : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 text-slate-500 dark:text-slate-400 hover:border-indigo-500/45 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
            title="Search suite tools, equations, or methods (Press / or Ctrl+K)"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="text-xs truncate whitespace-nowrap">
                {t('Search 30+ tools, formulas...', 'Search 30+ tools, formulas...')}
              </span>
            </div>
            <kbd className="hidden xl:inline-flex items-center gap-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 ml-2 shrink-0 leading-none">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* ZONE 3 (RIGHT): Reference Samples, Theory Guide, Workspace Stage, Sync, System, Locale, Theme & Researcher */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* 1. Certified Reference Samples Dropdown with Analytical Pseudo-Voigt Previews */}
          <div className="relative" ref={sampleMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowSampleDropdown((prev) => !prev);
                playSynthTone('switch');
              }}
              aria-label="Load reference sample dataset"
              className={`h-8 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                showSampleDropdown
                  ? 'bg-amber-500/12 border-amber-500 text-amber-700 dark:text-amber-300'
                  : 'bg-slate-50/90 dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
              title={t('Load pre-configured standard diffraction datasets', 'Load pre-configured standard diffraction datasets')}
            >
              <FlaskConical className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="hidden md:inline">{t('Load Sample', 'Load Sample')}</span>
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-150 shrink-0 ${showSampleDropdown ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {showSampleDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className={`absolute right-0 mt-2 w-[360px] rounded-xl border shadow-2xl p-2.5 z-50 ${
                    isCyber
                      ? 'bg-black/95 border-cyber-accent text-cyber-accent'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 mb-1.5 flex items-center justify-between">
                    <span>{t('Certified Reference Materials', 'Certified Reference Materials')}</span>
                    <span className="text-cyan-600 dark:text-cyan-400">I(2θ) Profile</span>
                  </div>

                  <div className="space-y-1">
                    {SAMPLE_PRESETS.map((p) => (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => handleSelectPreset(p)}
                        className="w-full text-left p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors flex items-center justify-between gap-2.5 cursor-pointer group border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 truncate">
                              {p.name}
                            </span>
                            <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 font-semibold shrink-0">
                              {p.chemicalFormula}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {p.crystalSystem} · {p.badge}
                          </div>
                        </div>
                        <PresetDiffractogramPreview peaksStr={p.peaks} />
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 2. Guide & Theory Trigger */}
          {activeModule !== 'profile' && activeModule !== 'learn' && activeModule !== 'settings' && (
            <button
              type="button"
              id="topbar-guide-trigger-btn"
              onClick={() => {
                setIsExplained(false);
                playSynthTone('switch');
              }}
              aria-label="Open theory and formula guide"
              className="h-8 px-2.5 rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-300 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              title={t('Open theoretical principles and formulas for this module', 'Open theoretical principles and formulas')}
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="hidden md:inline">{t('Guide', 'Guide')}</span>
            </button>
          )}

          {/* Subtle Instrument Group Divider */}
          <div className="hidden xl:block h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0" aria-hidden="true" />

          {/* 3. Display Mode Switcher (Full-Screen vs Half-Screen Mode) */}
          <div className="hidden xl:flex items-center">
            <DisplayModeSwitcher compact={true} />
          </div>

          {/* 4. Quick Modules Strip Toggle Button */}
          {onToggleQuickRibbon && (
            <button
              type="button"
              onClick={onToggleQuickRibbon}
              aria-label="Toggle quick modules ribbon"
              className={`hidden xl:flex h-8 w-8 rounded-lg border items-center justify-center cursor-pointer transition-colors shrink-0 ${
                showQuickRibbon
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50/90 dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
              title={showQuickRibbon ? t('Hide Quick Modules Strip', 'Hide Quick Modules Strip') : t('Show Quick Modules Strip', 'Show Quick Modules Strip')}
            >
              <Layers className="w-4 h-4" />
            </button>
          )}

          {/* Subtle Instrument Group Divider */}
          <div className="hidden sm:block h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0" aria-hidden="true" />

          {/* 5. Cloud & Offline Database Sync Status */}
          <div className="relative hidden sm:block" id="indexeddb-sync-container">
            <button
              type="button"
              id="indexeddb-sync-button"
              onClick={() => {
                syncIndexedDBWithFirestore(true);
                playSynthTone('switch');
              }}
              aria-label="Database synchronization status"
              onMouseEnter={() => setShowSyncTooltip(true)}
              onMouseLeave={() => setShowSyncTooltip(false)}
              className={`h-8 px-2 rounded-lg border flex items-center gap-1.5 cursor-pointer transition-colors relative shrink-0 whitespace-nowrap ${
                firestoreSyncType === 'syncing'
                  ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                  : !isOnline
                  ? 'border-amber-500/45 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                  : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
              title="Database Sync & Storage Pipeline"
            >
              {firestoreSyncType === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 text-indigo-500 animate-spin shrink-0" />
              ) : !isOnline ? (
                <WifiOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              ) : (
                <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <span className="hidden 2xl:inline text-[10.5px] font-mono tabular-nums font-semibold">
                {totalSyncedRecords}
              </span>
            </button>

            {/* Storage Architecture Popover */}
            <AnimatePresence>
              {showSyncTooltip && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className={`absolute right-0 mt-2 w-76 p-3 rounded-xl border shadow-2xl z-50 ${
                    isCyber
                      ? 'bg-black/95 border-cyber-accent text-cyber-accent'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider font-mono text-slate-700 dark:text-slate-200">
                      {t('Storage Pipeline', 'Storage Pipeline')}
                    </span>
                    <span className={`text-[10px] font-mono font-semibold ${isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      {firestoreSyncType === 'syncing' ? 'Syncing…' : isOnline ? 'Cloud Synced' : 'Local Cache'}
                    </span>
                  </div>

                  {/* Clean Dual-Store Dataflow Vector Diagram */}
                  <div className="rounded-lg bg-slate-950 border border-slate-800/95 p-2 mb-2.5">
                    <svg viewBox="0 0 244 42" className="w-full h-[42px]" aria-hidden="true">
                      {/* IndexedDB Cylinder Node */}
                      <rect x="6" y="6" width="80" height="30" rx="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
                      <text x="46" y="19" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontWeight="bold" fontFamily="monospace">
                        IndexedDB
                      </text>
                      <text x="46" y="29" textAnchor="middle" fill="#7dd3fc" fontSize="6.8" fontFamily="monospace">
                        {syncStats.totalAnalyses} Runs · {syncStats.totalMaterials} Mats
                      </text>

                      {/* Bidirectional Replication Stream */}
                      <line
                        x1="88"
                        y1="21"
                        x2="156"
                        y2="21"
                        stroke={isOnline ? '#10b981' : '#f59e0b'}
                        strokeWidth="1.25"
                        strokeDasharray={isOnline ? 'none' : '3 2'}
                      />
                      <polygon points="156,21 150.5,18.2 150.5,23.8" fill={isOnline ? '#10b981' : '#f59e0b'} />
                      <polygon points="88,21 93.5,18.2 93.5,23.8" fill={isOnline ? '#38bdf8' : '#64748b'} />
                      <text x="122" y="14" textAnchor="middle" fill={isOnline ? '#34d399' : '#fbbf24'} fontSize="6.8" fontFamily="monospace">
                        {firestoreSyncType === 'syncing' ? `${firestoreSyncProgress}%` : isOnline ? 'Mirror' : 'Queued'}
                      </text>

                      {/* Firestore Cloud Node */}
                      <rect x="158" y="6" width="80" height="30" rx="5" fill="#0f172a" stroke={isOnline ? '#10b981' : '#475569'} strokeWidth="1" />
                      <text x="198" y="19" textAnchor="middle" fill={isOnline ? '#e2e8f0' : '#94a3b8'} fontSize="8" fontWeight="bold" fontFamily="monospace">
                        Firestore
                      </text>
                      <text x="198" y="29" textAnchor="middle" fill={isOnline ? '#6ee7b7' : '#64748b'} fontSize="6.8" fontFamily="monospace">
                        {totalSyncedRecords} Mirrored
                      </text>
                    </svg>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Mirrored Records</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                        {totalSyncedRecords}
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Pending Queue</span>
                      <span className="font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400 text-sm">
                        {totalPendingRecords}
                      </span>
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums flex items-center justify-between">
                    <span>Last Mirror</span>
                    <span>{lastSyncTime ? formatLastSyncTimestamp(lastSyncTime) : 'Ready'}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 6. System & Engine Tools Popover */}
          <div className="relative" ref={systemMenuRef}>
            <button
              type="button"
              id="topbar-system-menu-btn"
              onClick={() => {
                setShowSystemMenu(!showSystemMenu);
                playSynthTone('switch');
              }}
              className={`h-8 w-8 flex items-center justify-center rounded-lg border transition-colors cursor-pointer relative shrink-0 ${
                showSystemMenu
                  ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                  : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
              title={t('System tools & runtime options', 'System tools & runtime options')}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            <AnimatePresence>
              {showSystemMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className={`absolute right-0 mt-2 w-68 rounded-xl border p-3 space-y-2.5 shadow-2xl z-50 ${
                    isCyber
                      ? 'bg-black/95 border-cyber-accent text-cyber-accent'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1.5 flex items-center justify-between">
                    <span>{t('Workbench Tools', 'Workbench Tools')}</span>
                    <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">{currentClockTime || localClockTime}</span>
                  </div>

                  {/* Python Engine */}
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${pythonReady ? 'bg-emerald-500' : 'bg-amber-500'}`}
                        aria-hidden="true"
                      />
                      <span className="font-semibold">{t('Python SciPy Runtime', 'Python SciPy Runtime')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPythonStatus(true);
                        setShowSystemMenu(false);
                        playSynthTone('switch');
                      }}
                      className="px-2 py-1 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold hover:bg-indigo-500/20 text-[10.5px] transition-colors cursor-pointer"
                    >
                      {pythonReady ? t('Inspect', 'Inspect') : t('Init', 'Init')}
                    </button>
                  </div>

                  {/* Offline Database Hub */}
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`}
                        aria-hidden="true"
                      />
                      <span className="font-semibold">{t('IndexedDB Storage Hub', 'IndexedDB Storage Hub')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowOfflineHub(true);
                        refreshOfflineAnalyses();
                        setShowSystemMenu(false);
                        playSynthTone('switch');
                      }}
                      className="px-2 py-1 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold hover:bg-indigo-500/20 text-[10.5px] transition-colors cursor-pointer"
                    >
                      {isOnline ? t('Sync Hub', 'Sync Hub') : t('Offline Hub', 'Offline Hub')}
                    </button>
                  </div>

                  {/* Activity Ledger */}
                  {onOpenActivityLedger && (
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <Activity className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="font-semibold">{t('Activity Ledger', 'Activity Ledger')}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenActivityLedger();
                          setShowSystemMenu(false);
                          playSynthTone('switch');
                        }}
                        className="px-2 py-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold hover:bg-emerald-500/20 text-[10.5px] transition-colors cursor-pointer"
                      >
                        {t('Open', 'Open')}
                      </button>
                    </div>
                  )}

                  {/* Consolidated PDF Export */}
                  {onExportPdf && (
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <FileDown className="w-3.5 h-3.5 text-cyan-500" />
                        <span className="font-semibold">{t('Lab Report PDF', 'Lab Report PDF')}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onExportPdf();
                          setShowSystemMenu(false);
                        }}
                        className="px-2 py-1 rounded-md bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 font-semibold hover:bg-cyan-500/20 text-[10.5px] transition-colors cursor-pointer"
                      >
                        {t('Export', 'Export')}
                      </button>
                    </div>
                  )}

                  {/* Auto-Skip Intros */}
                  {activeModule !== 'profile' && activeModule !== 'learn' && activeModule !== 'settings' && (
                    <div className="flex items-center justify-between gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="font-semibold">{t('Skip Module Intros', 'Skip Module Intros')}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextVal = !skipIntros;
                          setSkipIntros(nextVal);
                          localStorage.setItem('xrd_skip_intros', nextVal.toString());
                          playSynthTone('switch');
                        }}
                        className={`px-2 py-1 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                          skipIntros
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {skipIntros ? t('Enabled', 'Enabled') : t('Disabled', 'Disabled')}
                      </button>
                    </div>
                  )}

                  {/* Hotkeys */}
                  <div className="flex items-center justify-between gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-semibold">{t('Keyboard Shortcuts', 'Keyboard Shortcuts')}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowShortcutsModal(true);
                        setShowSystemMenu(false);
                        playSynthTone('switch');
                      }}
                      className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-mono font-semibold text-[10.5px] transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Terminal className="w-3 h-3" />
                      <span>⌘/</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 7. Language Selector */}
          <LanguageSelector compact={true} />

          {/* 8. Visual Theme & Contrast Calibration Popover */}
          <div className="relative" ref={themeMenuRef}>
            <button
              type="button"
              id="topbar-theme-selector-btn"
              onClick={() => {
                setShowThemeMenu(!showThemeMenu);
                playSynthTone('switch');
              }}
              className={`h-8 px-2 rounded-lg border transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
                showThemeMenu
                  ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
              title={t('Visual Theme & WCAG Contrast Calibration', 'Visual Theme & WCAG Contrast Calibration')}
            >
              {isDarkTheme(theme) ? (
                <Moon className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Sun className="w-3.5 h-3.5 shrink-0" />
              )}
              <svg viewBox="0 0 18 10" className="w-[18px] h-2.5 rounded-[2.5px] overflow-hidden ring-1 ring-slate-400/45 shrink-0" aria-hidden="true">
                <rect x="0" y="0" width="6" height="10" fill={currentThemeObj.swatchHex[0]} />
                <rect x="6" y="0" width="6" height="10" fill={currentThemeObj.swatchHex[1]} />
                <rect x="12" y="0" width="6" height="10" fill={currentThemeObj.swatchHex[2]} />
              </svg>
              {contrastBoost !== 'standard' && (
                <Contrast className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
            </button>

            <AnimatePresence>
              {showThemeMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl z-50 overflow-hidden"
                >
                  {/* Popover Header + Quick Polarity Switch */}
                  <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>{t('Theme & Contrast', 'Theme & Contrast')}</span>
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        {getThemeSpec(theme).label} · {activeContrastAudit.primaryRatio.toFixed(1)}:1 WCAG {activeContrastAudit.primaryGrade}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTheme(isDarkTheme(theme) ? 'light' : 'dark');
                        playSynthTone('switch');
                      }}
                      className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px] font-mono font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                      title="Quick flip between Light and Dark"
                    >
                      {isDarkTheme(theme) ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                      <span>{isDarkTheme(theme) ? 'Light' : 'Dark'}</span>
                    </button>
                  </div>

                  {/* Grouped Light & Dark Themes */}
                  <div className="p-2 max-h-72 overflow-y-auto custom-scrollbar space-y-2.5">
                    {(['light', 'dark'] as const).map((groupPolarity) => {
                      const items = THEME_REGISTRY.filter((item) => item.polarity === groupPolarity);
                      return (
                        <div key={groupPolarity}>
                          <div className="px-2 py-1 text-[9.5px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center justify-between">
                            <span>
                              {groupPolarity === 'light' ? 'Light & Publication' : 'Dark & Laboratory'}
                            </span>
                            <span className="tabular-nums">{items.length}</span>
                          </div>
                          <div className="space-y-0.5">
                            {items.map((spec) => {
                              const isSelected = theme === spec.id;
                              const audit = getThemeContrastAudit(spec.id, contrastBoost);
                              return (
                                <button
                                  key={spec.id}
                                  type="button"
                                  onClick={() => {
                                    setTheme(spec.id);
                                    setShowThemeMenu(false);
                                    playSynthTone('switch');
                                  }}
                                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-indigo-600 text-white'
                                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <svg viewBox="0 0 18 12" className="w-4.5 h-3 rounded-[2px] overflow-hidden border border-slate-400/40 shrink-0">
                                      <rect x="0" y="0" width="6" height="12" fill={spec.swatchHex[0]} />
                                      <rect x="6" y="0" width="6" height="12" fill={spec.swatchHex[1]} />
                                      <rect x="12" y="0" width="6" height="12" fill={spec.swatchHex[2]} />
                                    </svg>
                                    <span className="font-semibold truncate">{spec.label}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums text-[10px]">
                                    <span className={isSelected ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'}>
                                      {audit.primaryRatio.toFixed(1)}:1 {audit.primaryGrade}
                                    </span>
                                    {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Quick Contrast Boost & OS Sync Footer */}
                  <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        <Contrast className="w-3 h-3" />
                        Contrast Boost
                      </span>
                      <div className="inline-flex rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                        {(['standard', 'enhanced', 'maximum'] as ContrastLevel[]).map((lvl) => {
                          const active = contrastBoost === lvl;
                          const label = lvl === 'standard' ? 'Std' : lvl === 'enhanced' ? 'AAA+' : 'Max';
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => {
                                setContrastBoost?.(lvl);
                                playSynthTone('tick');
                              }}
                              className={`px-2 py-0.5 rounded-sm text-[10px] font-mono font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'bg-indigo-600 text-white'
                                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        <Monitor className="w-3 h-3" />
                        Follow OS Light/Dark
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setFollowSystemTheme?.(!followSystemTheme);
                          playSynthTone('switch');
                        }}
                        className={`px-2 py-0.5 rounded-sm border font-semibold transition-colors cursor-pointer ${
                          followSystemTheme
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {followSystemTheme ? 'Synced' : 'Manual'}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 9. Researcher Profile Button & Popover */}
          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              id="topbar-user-avatar-btn"
              onClick={() => {
                setShowUserMenu(!showUserMenu);
                playSynthTone('switch');
              }}
              className={`h-8 flex items-center gap-1.5 pl-1 pr-2 rounded-lg border transition-colors cursor-pointer group select-none shrink-0 whitespace-nowrap ${
                showUserMenu
                  ? 'border-indigo-500 bg-indigo-500/10'
                  : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
              title={`Researcher: ${userInfo.name} (${userInfo.email})`}
            >
              <div className="relative shrink-0">
                {userInfo.photo ? (
                  <img
                    src={userInfo.photo}
                    alt={userInfo.name}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-md object-cover ring-1 ring-slate-300 dark:ring-slate-700"
                  />
                ) : (
                  <div
                    className={`w-6 h-6 rounded-md flex items-center justify-center font-bold text-[10px] tracking-tight ${
                      isCyber
                        ? 'bg-cyan-400 text-black'
                        : 'bg-slate-900 dark:bg-indigo-600 text-white ring-1 ring-inset ring-white/10'
                    }`}
                  >
                    {userInfo.initials}
                  </div>
                )}
              </div>

              <span className="hidden xl:inline text-xs font-semibold text-slate-800 dark:text-slate-100 truncate max-w-[84px]">
                {userInfo.name.split(' ')[0]}
              </span>
              {user && (
                <ShieldCheck className="hidden xl:block w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-label="Verified account" />
              )}

              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-150 shrink-0 ${showUserMenu ? 'rotate-180 text-indigo-500' : ''}`} />
            </button>

            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className={`absolute right-0 mt-2 w-72 p-3 rounded-xl border shadow-2xl z-50 ${
                    isCyber
                      ? 'bg-black/95 border-cyber-accent text-cyber-accent'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-3 pb-3 mb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="relative shrink-0">
                      {userInfo.photo ? (
                        <img
                          src={userInfo.photo}
                          alt={userInfo.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-lg object-cover ring-1 ring-slate-300 dark:ring-slate-700"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white font-bold text-sm flex items-center justify-center ring-1 ring-inset ring-white/10">
                          {userInfo.initials}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {userInfo.name}
                      </div>
                      <div className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {userInfo.email}
                      </div>
                      <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                        {user ? 'Cloud Account Signed In' : 'Laboratory Workspace'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 mb-2">
                    {onOpenWelcome && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenWelcome();
                          playSynthTone('switch');
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-amber-500/10 text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Compass className="w-3.5 h-3.5 text-amber-500" />
                          <span>{t('Welcome Page & Tour', 'Welcome Page & Tour')}</span>
                        </div>
                        <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400">Home</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (setActiveModule) {
                          setActiveModule('profile');
                          setShowUserMenu(false);
                          playSynthTone('switch');
                        }
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-indigo-500" />
                        <span>{t('Researcher Profile & Lab ID', 'Researcher Profile & Lab ID')}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">View</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (setActiveModule) {
                          setActiveModule('settings');
                          setShowUserMenu(false);
                          playSynthTone('switch');
                        }
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <Settings2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>{t('App Settings & Precision', 'App Settings & Precision')}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">Config</span>
                    </button>

                    {onOpenActivityLedger && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenActivityLedger();
                          setShowUserMenu(false);
                          playSynthTone('switch');
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Activity className="w-3.5 h-3.5 text-emerald-500" />
                          <span>{t('Activity Ledger', 'Activity Ledger')}</span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">Logs</span>
                      </button>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    {user || onSignOut ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          if (onSignOut) {
                            onSignOut();
                          }
                          playSynthTone('switch');
                        }}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/18 text-rose-600 dark:text-rose-400 transition-colors border border-rose-500/20 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{t('Sign Out / Switch User', 'Sign Out / Switch User')}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          if (onSignIn) {
                            onSignIn();
                          }
                          playSynthTone('switch');
                        }}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>{t('Sign In with Google', 'Sign In with Google')}</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Non-Intrusive Theme-Aware Floating Toast Notification */}
      <AnimatePresence>
        {activeToast && (
          <motion.div
            key={activeToast.id}
            initial={{ opacity: 0, y: -14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ type: 'spring', damping: 26, stiffness: 360 }}
            className={`fixed top-16 z-50 max-w-sm w-[calc(100%-2rem)] sm:w-auto sm:min-w-[320px] shadow-xl rounded-xl p-3 border backdrop-blur-xl transition-colors select-none ${
              isRTL ? 'left-4 sm:left-8' : 'right-4 sm:right-8'
            } ${
              isCyber
                ? activeToast.type === 'error'
                  ? 'bg-black/95 border-pink-500 text-pink-400'
                  : 'bg-black/95 border-cyber-accent text-cyber-accent'
                : activeToast.type === 'error'
                ? 'bg-rose-50/95 dark:bg-rose-950/95 border-rose-200 dark:border-rose-500/40 text-rose-900 dark:text-rose-100'
                : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <div className="shrink-0 mt-0.5">
                {activeToast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : activeToast.type === 'error' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                ) : (
                  <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                )}
              </div>
              <div className="flex-1 min-w-0 pr-1">
                <h4 className="text-xs font-bold leading-tight">{activeToast.title}</h4>
                <p className="text-[11px] opacity-80 mt-0.5 leading-snug">{activeToast.message}</p>
              </div>
              {activeToast.actionLabel && activeToast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    activeToast.onAction?.();
                    dismissToast();
                  }}
                  className="px-2 py-1 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 text-[10.5px] font-mono font-semibold shrink-0 cursor-pointer"
                >
                  {activeToast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={dismissToast}
                className="p-1 rounded-lg opacity-60 hover:opacity-100 transition-opacity text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shrink-0 cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export const TopAppBar = React.memo(TopAppBarComponent);
export default TopAppBar;
