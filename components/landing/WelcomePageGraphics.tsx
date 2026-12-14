import React, { useState, useEffect, useRef, useMemo } from 'react';

export interface WelcomePeak {
  twoTheta: number;
  hkl: string;
  intensity: number;
  fwhm: number;
}

export type CrystalHabitType = 'Si' | 'TiO2' | 'BaTiO3' | 'NaCl' | 'ZnO';

type Vec3 = [number, number, number];

interface PolyhedronSpec {
  vertices: Vec3[];
  faces: number[][];
  internalNodes: { pos: Vec3; color: string; r: number }[];
  planeQuad: Vec3[];
  habitLabel: string;
  symmetryOrder: 4 | 6;
}

const CRYSTAL_POLYHEDRA: Record<CrystalHabitType, PolyhedronSpec> = {
  // Diamond Cubic Si (Fd-3m): Sharp Octahedral {111} Habit
  Si: {
    habitLabel: '{111} Octahedron · Fd-3m',
    symmetryOrder: 4,
    vertices: [
      [0, -1.28, 0],
      [1.12, 0, 0],
      [0, 0, 1.12],
      [-1.12, 0, 0],
      [0, 0, -1.12],
      [0, 1.28, 0],
    ],
    faces: [
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 4],
      [0, 4, 1],
      [5, 2, 1],
      [5, 3, 2],
      [5, 4, 3],
      [5, 1, 4],
    ],
    internalNodes: [
      { pos: [0, 0, 0], color: '#67e8f9', r: 3.4 },
      { pos: [0.36, 0.36, 0.36], color: '#38bdf8', r: 2.3 },
      { pos: [-0.36, -0.36, 0.36], color: '#38bdf8', r: 2.3 },
      { pos: [-0.36, 0.36, -0.36], color: '#38bdf8', r: 2.3 },
      { pos: [0.36, -0.36, -0.36], color: '#38bdf8', r: 2.3 },
    ],
    planeQuad: [
      [0.62, -0.35, 0.2],
      [-0.2, -0.35, 0.62],
      [-0.62, 0.35, -0.2],
      [0.2, 0.35, -0.62],
    ],
  },
  // Tetragonal TiO2 Anatase (I41/amd): Elongated Tetragonal Dipyramid
  TiO2: {
    habitLabel: '{101} Tetragonal Dipyramid · I4₁/amd',
    symmetryOrder: 4,
    vertices: [
      [0, -1.48, 0],
      [0.78, -0.18, 0.78],
      [-0.78, -0.18, 0.78],
      [-0.78, -0.18, -0.78],
      [0.78, -0.18, -0.78],
      [0.78, 0.18, 0.78],
      [-0.78, 0.18, 0.78],
      [-0.78, 0.18, -0.78],
      [0.78, 0.18, -0.78],
      [0, 1.48, 0],
    ],
    faces: [
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 4],
      [0, 4, 1],
      [1, 5, 6, 2],
      [2, 6, 7, 3],
      [3, 7, 8, 4],
      [4, 8, 5, 1],
      [9, 6, 5],
      [9, 7, 6],
      [9, 8, 7],
      [9, 5, 8],
    ],
    internalNodes: [
      { pos: [0, -0.58, 0], color: '#60a5fa', r: 3.0 },
      { pos: [0, 0.58, 0], color: '#60a5fa', r: 3.0 },
      { pos: [0.32, 0, 0.32], color: '#93c5fd', r: 2.1 },
      { pos: [-0.32, 0, -0.32], color: '#93c5fd', r: 2.1 },
    ],
    planeQuad: [
      [0.62, -0.42, 0.62],
      [-0.62, -0.42, 0.62],
      [-0.62, 0.42, -0.62],
      [0.62, 0.42, -0.62],
    ],
  },
  // Tetragonal Perovskite BaTiO3 (P4mm): Faceted Prism + TiO6 Core
  BaTiO3: {
    habitLabel: '{100} Perovskite Prism · P4mm',
    symmetryOrder: 4,
    vertices: [
      [-0.82, -0.96, -0.82],
      [0.82, -0.96, -0.82],
      [0.82, -0.96, 0.82],
      [-0.82, -0.96, 0.82],
      [-0.82, 0.96, -0.82],
      [0.82, 0.96, -0.82],
      [0.82, 0.96, 0.82],
      [-0.82, 0.96, 0.82],
    ],
    faces: [
      [0, 1, 2, 3],
      [7, 6, 5, 4],
      [0, 4, 5, 1],
      [1, 5, 6, 2],
      [2, 6, 7, 3],
      [3, 7, 4, 0],
    ],
    internalNodes: [
      { pos: [0, -0.09, 0], color: '#fbbf24', r: 3.8 }, // Displaced Ti4+
      { pos: [0, -0.58, 0], color: '#38bdf8', r: 2.1 },
      { pos: [0, 0.58, 0], color: '#38bdf8', r: 2.1 },
      { pos: [0.56, 0, 0], color: '#38bdf8', r: 2.1 },
      { pos: [-0.56, 0, 0], color: '#38bdf8', r: 2.1 },
      { pos: [0, 0, 0.56], color: '#38bdf8', r: 2.1 },
      { pos: [0, 0, -0.56], color: '#38bdf8', r: 2.1 },
    ],
    planeQuad: [
      [-0.8, -0.5, 0.8],
      [0.8, -0.5, -0.8],
      [0.8, 0.5, -0.8],
      [-0.8, 0.5, 0.8],
    ],
  },
  // Halite Rock Salt NaCl (Fm-3m): Chamfered Cubic Cleavage Crystal
  NaCl: {
    habitLabel: '{100} Cubic Cleavage · Fm-3m',
    symmetryOrder: 4,
    vertices: [
      [-0.86, -0.86, -0.86],
      [0.86, -0.86, -0.86],
      [0.86, -0.86, 0.86],
      [-0.86, -0.86, 0.86],
      [-0.86, 0.86, -0.86],
      [0.86, 0.86, -0.86],
      [0.86, 0.86, 0.86],
      [-0.86, 0.86, 0.86],
    ],
    faces: [
      [0, 1, 2, 3],
      [7, 6, 5, 4],
      [0, 4, 5, 1],
      [1, 5, 6, 2],
      [2, 6, 7, 3],
      [3, 7, 4, 0],
    ],
    internalNodes: [
      { pos: [0, 0, 0], color: '#34d399', r: 3.3 },
      { pos: [0.68, 0, 0], color: '#6ee7b7', r: 2.2 },
      { pos: [-0.68, 0, 0], color: '#6ee7b7', r: 2.2 },
      { pos: [0, 0.68, 0], color: '#6ee7b7', r: 2.2 },
      { pos: [0, -0.68, 0], color: '#6ee7b7', r: 2.2 },
      { pos: [0, 0, 0.68], color: '#6ee7b7', r: 2.2 },
      { pos: [0, 0, -0.68], color: '#6ee7b7', r: 2.2 },
    ],
    planeQuad: [
      [-0.84, 0, -0.84],
      [0.84, 0, -0.84],
      [0.84, 0, 0.84],
      [-0.84, 0, 0.84],
    ],
  },
  // Hexagonal Wurtzite ZnO (P63mc): Hexagonal Prism with Pyramidal Cap
  ZnO: {
    habitLabel: '{101̄0} Hexagonal Prism · P6₃mc',
    symmetryOrder: 6,
    vertices: (() => {
      const pts: Vec3[] = [[0, -1.42, 0]];
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        pts.push([0.86 * Math.cos(a), -0.68, 0.86 * Math.sin(a)]);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        pts.push([0.86 * Math.cos(a), 0.78, 0.86 * Math.sin(a)]);
      }
      return pts;
    })(),
    faces: [
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 4],
      [0, 4, 5],
      [0, 5, 6],
      [0, 6, 1],
      [1, 7, 8, 2],
      [2, 8, 9, 3],
      [3, 9, 10, 4],
      [4, 10, 11, 5],
      [5, 11, 12, 6],
      [6, 12, 7, 1],
      [12, 11, 10, 9, 8, 7],
    ],
    internalNodes: [
      { pos: [0, -0.22, 0], color: '#a78bfa', r: 3.1 },
      { pos: [0, 0.34, 0], color: '#c4b5fd', r: 2.4 },
      { pos: [0.38, 0.08, 0.22], color: '#38bdf8', r: 2.0 },
      { pos: [-0.38, 0.08, 0.22], color: '#38bdf8', r: 2.0 },
      { pos: [0, 0.08, -0.44], color: '#38bdf8', r: 2.0 },
    ],
    planeQuad: [
      [0.78, 0.08, 0],
      [0.39, 0.08, 0.68],
      [-0.78, 0.08, 0],
      [-0.39, 0.08, -0.68],
    ],
  },
};

function rotateVec3(v: Vec3, rx: number, ry: number): Vec3 {
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = v[0] * cosY + v[2] * sinY;
  const z1 = -v[0] * sinY + v[2] * cosY;

  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y2 = v[1] * cosX - z1 * sinX;
  const z2 = v[1] * sinX + z1 * cosX;

  return [x1, y2, z2];
}

function projectVec3(v: Vec3, cx: number, cy: number, scale: number): { x: number; y: number; z: number } {
  const perspective = 4.6 / (4.6 - v[2] * 0.55);
  return {
    x: cx + v[0] * scale * perspective,
    y: cy + v[1] * scale * perspective,
    z: v[2],
  };
}

/**
 * Full-Viewport Subtle Bravais Hexagonal Crystal Lattice & Faceted Prism Backdrop
 */
export const CrystallineLatticeBackdrop: React.FC = () => (
  <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
    <svg className="w-full h-full opacity-[0.14]" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern
          id="bravaisHexLattice"
          width="96"
          height="110.85"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M48 0 L96 27.71 L96 83.14 L48 110.85 L0 83.14 L0 27.71 Z"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="0.55"
            strokeOpacity="0.45"
          />
          <path
            d="M48 0 L48 110.85 M0 27.71 L96 83.14 M96 27.71 L0 83.14"
            fill="none"
            stroke="#1e293b"
            strokeWidth="0.45"
            strokeDasharray="2 4"
          />
          <circle cx="48" cy="55.42" r="1.15" fill="#7dd3fc" fillOpacity="0.55" />
          <circle cx="48" cy="0" r="0.9" fill="#38bdf8" fillOpacity="0.4" />
          <circle cx="96" cy="27.71" r="0.9" fill="#38bdf8" fillOpacity="0.4" />
          <circle cx="0" cy="27.71" r="0.9" fill="#38bdf8" fillOpacity="0.4" />
        </pattern>
        <linearGradient id="crystalCausticVeil" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.06" />
          <stop offset="38%" stopColor="#0f172a" stopOpacity="0" />
          <stop offset="72%" stopColor="#22d3ee" stopOpacity="0.045" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bravaisHexLattice)" />
      <rect width="100%" height="100%" fill="url(#crystalCausticVeil)" />
      {/* Subtle oblique crystal cleavage hairline planes */}
      <line x1="0%" y1="18%" x2="45%" y2="0%" stroke="#7dd3fc" strokeWidth="0.6" strokeOpacity="0.22" />
      <line x1="65%" y1="0%" x2="100%" y2="34%" stroke="#67e8f9" strokeWidth="0.6" strokeOpacity="0.2" />
      <line x1="0%" y1="78%" x2="32%" y2="100%" stroke="#38bdf8" strokeWidth="0.5" strokeOpacity="0.18" />
    </svg>
  </div>
);

/**
 * Faceted Optical Quartz/Diamond Brand Emblem
 */
export const CrystallineBrandEmblem: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => {
  const boxCls = size === 'sm' ? 'w-9 h-9' : 'w-10 h-10';
  const svgCls = size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';
  return (
    <div
      className={`relative ${boxCls} crystal-cut-corner-sm bg-gradient-to-br from-[#0e1b30] via-[#08101f] to-[#050811] border border-cyan-400/35 flex items-center justify-center shrink-0 group-hover:border-cyan-300/80 transition-colors shadow-[inset_0_1px_0_rgba(224,242,254,0.28)]`}
    >
      <svg viewBox="0 0 40 40" className={`${svgCls} overflow-visible`}>
        <defs>
          <linearGradient id="brandFacetTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id="brandFacetSide" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0.22" />
          </linearGradient>
        </defs>
        {/* Outer Hexagonal Crystal Silhouette */}
        <polygon points="20,2.5 34.5,11 34.5,29 20,37.5 5.5,29 5.5,11" fill="url(#brandFacetSide)" stroke="#38bdf8" strokeWidth="1.25" />
        {/* Upper Illuminated Facet Crown */}
        <polygon points="20,2.5 34.5,11 20,19.5 5.5,11" fill="url(#brandFacetTop)" stroke="#bae6fd" strokeWidth="0.9" />
        {/* Lower Right Refraction Facet */}
        <polygon points="20,19.5 34.5,11 34.5,29 20,37.5" fill="#06b6d4" fillOpacity="0.12" stroke="#22d3ee" strokeWidth="0.7" />
        {/* Internal Bragg Cleavage Diamond */}
        <polygon points="20,9.5 28.5,19.5 20,30.5 11.5,19.5" fill="none" stroke="#e0f2fe" strokeWidth="0.8" strokeOpacity="0.7" />
        {/* Lattice Core & Vertices */}
        <circle cx="20" cy="19.5" r="2.8" fill="#e0f2fe" stroke="#22d3ee" strokeWidth="1.2" />
        <circle cx="20" cy="2.5" r="1.4" fill="#bae6fd" />
        <circle cx="34.5" cy="11" r="1.3" fill="#67e8f9" />
        <circle cx="5.5" cy="11" r="1.3" fill="#67e8f9" />
        <circle cx="20" cy="37.5" r="1.3" fill="#38bdf8" />
      </svg>
    </div>
  );
};

/**
 * Geometric Quartz Facet Section Divider
 */
export const CrystalFacetDivider: React.FC<{ label?: string }> = ({ label }) => (
  <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-4 my-1" aria-hidden="true">
    <div className="flex-1 crystal-refraction-line" />
    <div className="flex items-center gap-2 shrink-0">
      <svg viewBox="0 0 24 14" className="w-6 h-3.5 overflow-visible">
        <polygon
          points="12,1 22,7 12,13 2,7"
          fill="rgba(56,189,248,0.14)"
          stroke="rgba(186,230,253,0.65)"
          strokeWidth="1"
        />
        <polygon
          points="12,3.5 17,7 12,10.5 7,7"
          fill="rgba(224,242,254,0.45)"
        />
      </svg>
      {label && (
        <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-200/70">
          {label}
        </span>
      )}
    </div>
    <div className="flex-1 crystal-refraction-line" />
  </div>
);

/**
 * Miniature Faceted Crystal Habit Icon for Benchmark & Quick-Launch Cards
 */
export const CrystalHabitBadgeIcon: React.FC<{
  habit: 'octahedron' | 'prism' | 'hexagonal' | 'cubic' | 'amorphous' | 'multilayer';
  accentColor?: string;
  className?: string;
}> = ({ habit, accentColor = '#38bdf8', className = 'w-6 h-6' }) => {
  if (habit === 'octahedron') {
    return (
      <svg viewBox="0 0 28 28" className={className}>
        <polygon points="14,2 25,14 14,26 3,14" fill={accentColor} fillOpacity="0.14" stroke={accentColor} strokeWidth="1.2" />
        <polygon points="14,2 25,14 14,16.5 3,14" fill="#e0f2fe" fillOpacity="0.18" />
        <line x1="14" y1="2" x2="14" y2="26" stroke={accentColor} strokeWidth="0.9" strokeOpacity="0.75" />
        <line x1="3" y1="14" x2="25" y2="14" stroke="#e0f2fe" strokeWidth="0.9" strokeOpacity="0.65" />
      </svg>
    );
  }
  if (habit === 'hexagonal') {
    return (
      <svg viewBox="0 0 28 28" className={className}>
        <polygon points="14,2 23,7 23,21 14,26 5,21 5,7" fill={accentColor} fillOpacity="0.14" stroke={accentColor} strokeWidth="1.2" />
        <polygon points="14,2 23,7 14,12 5,7" fill="#e0f2fe" fillOpacity="0.2" stroke="#bae6fd" strokeWidth="0.8" />
        <line x1="14" y1="12" x2="14" y2="26" stroke={accentColor} strokeWidth="1" />
      </svg>
    );
  }
  if (habit === 'prism') {
    return (
      <svg viewBox="0 0 28 28" className={className}>
        <polygon points="14,2 22,9 22,19 14,26 6,19 6,9" fill={accentColor} fillOpacity="0.15" stroke={accentColor} strokeWidth="1.2" />
        <polyline points="6,9 14,12 22,9" fill="none" stroke="#e0f2fe" strokeWidth="0.9" />
        <line x1="14" y1="2" x2="14" y2="26" stroke={accentColor} strokeWidth="0.85" strokeDasharray="2 1.5" />
      </svg>
    );
  }
  if (habit === 'amorphous') {
    return (
      <svg viewBox="0 0 28 28" className={className}>
        <circle cx="14" cy="14" r="10" fill="none" stroke={accentColor} strokeWidth="1" strokeDasharray="3 2" strokeOpacity="0.7" />
        <circle cx="14" cy="14" r="5.5" fill={accentColor} fillOpacity="0.14" stroke="#e0f2fe" strokeWidth="1" />
        <circle cx="14" cy="14" r="2" fill={accentColor} />
        <circle cx="20" cy="10" r="1.4" fill="#e0f2fe" />
        <circle cx="9" cy="18" r="1.4" fill="#e0f2fe" />
      </svg>
    );
  }
  if (habit === 'multilayer') {
    return (
      <svg viewBox="0 0 28 28" className={className}>
        <polygon points="14,4 25,9 14,14 3,9" fill={accentColor} fillOpacity="0.22" stroke={accentColor} strokeWidth="1.1" />
        <polygon points="14,10 25,15 14,20 3,15" fill="#e0f2fe" fillOpacity="0.12" stroke="#bae6fd" strokeWidth="1" />
        <polygon points="14,16 25,21 14,26 3,21" fill={accentColor} fillOpacity="0.1" stroke={accentColor} strokeWidth="0.9" strokeOpacity="0.6" />
      </svg>
    );
  }
  // cubic
  return (
    <svg viewBox="0 0 28 28" className={className}>
      <polygon points="14,3 24,8.5 24,19.5 14,25 4,19.5 4,8.5" fill={accentColor} fillOpacity="0.14" stroke={accentColor} strokeWidth="1.2" />
      <polygon points="14,3 24,8.5 14,14 4,8.5" fill="#e0f2fe" fillOpacity="0.2" />
      <polyline points="4,8.5 14,14 24,8.5" fill="none" stroke="#bae6fd" strokeWidth="0.9" />
      <line x1="14" y1="14" x2="14" y2="25" stroke={accentColor} strokeWidth="1" />
    </svg>
  );
};

/**
 * Interactive 3D-Projected Faceted Crystal Polyhedron Viewer
 * Synchronizes crystal habit, internal Miller (hkl) cleavage plane, and Bragg X-ray beam with active material & 2θ
 */
export const InteractiveCrystalPolyhedronViewer: React.FC<{
  habit: CrystalHabitType;
  accentColor: string;
  twoTheta: number;
  activeHkl: string;
  spaceGroup: string;
  isScanning?: boolean;
}> = ({ habit, accentColor, twoTheta, activeHkl, spaceGroup, isScanning = true }) => {
  const [rot, setRot] = useState<{ x: number; y: number }>({ x: 0.36, y: 0.55 });
  const [isDragging, setIsDragging] = useState(false);
  const lastPtr = useRef<{ x: number; y: number } | null>(null);

  // Smooth gentle crystalline rotation when not dragging
  useEffect(() => {
    if (isDragging || !isScanning) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;
      setRot((prev) => ({
        x: prev.x,
        y: prev.y + dt * 0.00048,
      }));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isDragging, isScanning]);

  const spec = CRYSTAL_POLYHEDRA[habit] || CRYSTAL_POLYHEDRA.Si;
  const cx = 115;
  const cy = 84;
  const scale = 42;

  const { sortedFaces, projectedPlane, projectedNodes } = useMemo(() => {
    const transformedVerts = spec.vertices.map((v) => rotateVec3(v, rot.x, rot.y));
    const projectedVerts = transformedVerts.map((v) => projectVec3(v, cx, cy, scale));

    // Light vector from upper-left front
    const lx = -0.45;
    const ly = -0.65;
    const lz = 0.62;

    const faces = spec.faces.map((indices, idx) => {
      const pts3 = indices.map((i) => transformedVerts[i]);
      const pts2 = indices.map((i) => projectedVerts[i]);
      const avgZ = pts3.reduce((s, p) => s + p[2], 0) / pts3.length;

      // Face normal via cross product
      const ax = pts3[1][0] - pts3[0][0];
      const ay = pts3[1][1] - pts3[0][1];
      const az = pts3[1][2] - pts3[0][2];
      const bx = pts3[2][0] - pts3[0][0];
      const by = pts3[2][1] - pts3[0][1];
      const bz = pts3[2][2] - pts3[0][2];
      let nx = ay * bz - az * by;
      let ny = az * bx - ax * bz;
      let nz = ax * by - ay * bx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const dot = Math.abs(nx * lx + ny * ly + nz * lz);
      const specular = Math.pow(dot, 2.2);
      const isFront = nz > -0.15;

      return {
        idx,
        avgZ,
        dot,
        specular,
        isFront,
        pointsAttr: pts2.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      };
    });

    faces.sort((a, b) => a.avgZ - b.avgZ);

    const pPlane = spec.planeQuad
      .map((v) => projectVec3(rotateVec3(v, rot.x, rot.y), cx, cy, scale))
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');

    const pNodes = spec.internalNodes
      .map((n) => {
        const rv = rotateVec3(n.pos, rot.x, rot.y);
        const pv = projectVec3(rv, cx, cy, scale);
        return { ...n, x: pv.x, y: pv.y, z: pv.z };
      })
      .sort((a, b) => a.z - b.z);

    return { sortedFaces: faces, projectedPlane: pPlane, projectedNodes: pNodes };
  }, [spec, rot.x, rot.y]);

  // Incident & diffracted X-ray ray geometry matching live 2θ
  const halfAngleRad = ((Math.min(82, Math.max(14, twoTheta)) / 2) * Math.PI) / 180;
  const beamLen = 96;
  const srcX = cx - beamLen * Math.cos(halfAngleRad);
  const srcY = cy - beamLen * Math.sin(halfAngleRad);
  const detX = cx + beamLen * Math.cos(halfAngleRad);
  const detY = cy - beamLen * Math.sin(halfAngleRad);

  return (
    <div
      className="relative crystal-facet-card rounded-sm p-2.5 overflow-hidden select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        setIsDragging(true);
        lastPtr.current = { x: e.clientX, y: e.clientY };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!isDragging || !lastPtr.current) return;
        const dx = e.clientX - lastPtr.current.x;
        const dy = e.clientY - lastPtr.current.y;
        lastPtr.current = { x: e.clientX, y: e.clientY };
        setRot((prev) => ({
          x: Math.max(-1.2, Math.min(1.2, prev.x + dy * 0.012)),
          y: prev.y + dx * 0.014,
        }));
      }}
      onPointerUp={(e) => {
        setIsDragging(false);
        lastPtr.current = null;
        try {
          (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        } catch {}
      }}
    >
      <div className="relative z-10 flex items-center justify-between text-[9.5px] font-mono mb-1 px-0.5">
        <span className="uppercase font-bold text-sky-200 tracking-wider">3D Crystal Habit &amp; Miller Plane</span>
        <span className="text-cyan-300/90 tabular-nums">{activeHkl} · Drag to Orbit</span>
      </div>

      <svg viewBox="0 0 230 166" className="relative z-10 w-full h-36 overflow-visible">
        <defs>
          <radialGradient id={`crystalAura_${habit}`} cx="50%" cy="50%" r="52%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.22" />
            <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`beamIn_${habit}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id={`beamOut_${habit}`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.95" />
            <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        {/* Optical Chamber Backing */}
        <rect x="2" y="2" width="226" height="162" rx="2" fill="#040812" stroke="rgba(125,211,252,0.16)" strokeWidth="1" />
        {/* Faceted corner registration brackets */}
        <path d="M 8 14 L 8 8 L 14 8 M 216 8 L 222 8 L 222 14 M 8 152 L 8 158 L 14 158 M 216 158 L 222 158 L 222 152" fill="none" stroke="rgba(186,230,253,0.4)" strokeWidth="1" />

        {/* Soft crystalline optical halo */}
        <circle cx={cx} cy={cy} r="62" fill={`url(#crystalAura_${habit})`} />

        {/* Subtle goniometer azimuth circle */}
        <circle cx={cx} cy={cy} r="58" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="0.8" strokeDasharray="2 3" />

        {/* Incident & Diffracted X-Ray Beams */}
        <line x1={srcX} y1={srcY} x2={cx} y2={cy} stroke={`url(#beamIn_${habit})`} strokeWidth="1.9" strokeLinecap="round" />
        <line x1={cx} y1={cy} x2={detX} y2={detY} stroke={`url(#beamOut_${habit})`} strokeWidth="1.9" strokeLinecap="round" />
        <text x={Math.max(18, srcX + 4)} y={Math.max(16, srcY - 5)} fill="#67e8f9" fontSize="7.2" fontFamily="JetBrains Mono, monospace">
          k₀
        </text>
        <text x={Math.min(212, detX - 10)} y={Math.max(16, detY - 5)} fill="#e0f2fe" fontSize="7.2" fontFamily="JetBrains Mono, monospace">
          2θ={twoTheta.toFixed(1)}°
        </text>

        {/* Back crystal faces */}
        {sortedFaces
          .filter((f) => f.avgZ <= 0)
          .map((face) => (
            <polygon
              key={`back-${face.idx}`}
              points={face.pointsAttr}
              fill={accentColor}
              fillOpacity={0.05 + face.dot * 0.06}
              stroke="#38bdf8"
              strokeOpacity="0.24"
              strokeWidth="0.7"
              strokeDasharray="2 2"
            />
          ))}

        {/* Active Miller (hkl) Cleavage Plane Slice inside Crystal */}
        <polygon
          points={projectedPlane}
          fill="#22d3ee"
          fillOpacity="0.22"
          stroke="#e0f2fe"
          strokeWidth="1.05"
          strokeOpacity="0.85"
        />

        {/* Internal Atomic Lattice Nodes */}
        {projectedNodes.map((n, i) => (
          <g key={i}>
            {i > 0 && (
              <line
                x1={projectedNodes[0].x}
                y1={projectedNodes[0].y}
                x2={n.x}
                y2={n.y}
                stroke="#bae6fd"
                strokeOpacity="0.28"
                strokeWidth="0.7"
              />
            )}
            <circle cx={n.x} cy={n.y} r={n.r} fill={n.color} fillOpacity="0.92" stroke="#040812" strokeWidth="0.6" />
          </g>
        ))}

        {/* Front specular translucent crystal facets */}
        {sortedFaces
          .filter((f) => f.avgZ > 0)
          .map((face) => (
            <polygon
              key={`front-${face.idx}`}
              points={face.pointsAttr}
              fill={face.specular > 0.42 ? '#e0f2fe' : accentColor}
              fillOpacity={0.11 + face.specular * 0.24}
              stroke={face.specular > 0.35 ? '#e0f2fe' : '#7dd3fc'}
              strokeOpacity={0.55 + face.specular * 0.42}
              strokeWidth={face.specular > 0.45 ? '1.35' : '1.0'}
              strokeLinejoin="round"
            />
          ))}

        {/* Central Bragg reflection flash point */}
        <circle cx={cx} cy={cy} r="3.2" fill="#ffffff" fillOpacity="0.95" />
        <circle cx={cx} cy={cy} r="7.5" fill="none" stroke="#67e8f9" strokeWidth="0.8" strokeOpacity="0.65" />

        {/* Bottom Habit Caption inside Frame */}
        <text x="10" y="155" fill="#94a3b8" fontSize="7.2" fontFamily="JetBrains Mono, monospace">
          {spec.habitLabel}
        </text>
        <text x="220" y="155" textAnchor="end" fill="#67e8f9" fontSize="7.2" fontFamily="JetBrains Mono, monospace">
          {spaceGroup}
        </text>
      </svg>
    </div>
  );
};

/**
 * 2D Debye-Scherrer + Single-Crystal Laue Diffraction Plate
 */
export const LaueCrystalDiffractionPlate: React.FC<{
  peaks: WelcomePeak[];
  hoveredPeak: WelcomePeak | null;
  onHoverPeak: (peak: WelcomePeak | null) => void;
  formula: string;
  accentColor?: string;
  symmetryOrder?: 4 | 6;
}> = ({ peaks, hoveredPeak, onHoverPeak, formula, accentColor = '#22d3ee', symmetryOrder = 4 }) => {
  const cx = 115;
  const cy = 83;
  const maxR = 68;

  return (
    <div className="relative crystal-facet-card rounded-sm p-2.5 overflow-hidden select-none">
      <div className="relative z-10 flex items-center justify-between text-[9.5px] font-mono mb-1 px-0.5">
        <span className="uppercase font-bold text-sky-200 tracking-wider">Laue &amp; Debye-Scherrer Plate</span>
        <span className="text-slate-400 truncate max-w-[115px]">{formula}</span>
      </div>

      <svg viewBox="0 0 230 166" className="relative z-10 w-full h-36 overflow-visible">
        <defs>
          <radialGradient id="lauePlateGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.22" />
            <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect x="2" y="2" width="226" height="162" rx="2" fill="#040812" stroke="rgba(125,211,252,0.16)" strokeWidth="1" />

        {/* Octagonal Crystal Aperture Frame */}
        <polygon
          points="86,10 144,10 188,54 188,112 144,156 86,156 42,112 42,54"
          fill="url(#lauePlateGlow)"
          stroke="rgba(125,211,252,0.22)"
          strokeWidth="0.9"
        />

        {/* Symmetry Zone Axes */}
        {Array.from({ length: symmetryOrder }).map((_, idx) => {
          const angle = (idx * Math.PI) / symmetryOrder;
          const dx = Math.cos(angle) * (maxR + 4);
          const dy = Math.sin(angle) * (maxR + 4);
          return (
            <line
              key={idx}
              x1={cx - dx}
              y1={cy - dy}
              x2={cx + dx}
              y2={cy + dy}
              stroke="rgba(148,163,184,0.15)"
              strokeWidth="0.7"
              strokeDasharray="2 3"
            />
          );
        })}

        {/* Concentric Debye-Scherrer Rings + Symmetric Single-Crystal Laue Spots */}
        {peaks.map((pk, idx) => {
          const r = 13 + ((Math.min(88, Math.max(12, pk.twoTheta)) - 12) / 76) * (maxR - 13);
          const isHovered = hoveredPeak?.hkl === pk.hkl;
          const opacity = Math.max(0.28, pk.intensity / 100);
          const spotCount = symmetryOrder * 2;
          const phaseOffset = (idx % 2) * (Math.PI / spotCount);

          return (
            <g
              key={idx}
              className="cursor-pointer"
              onMouseEnter={() => onHoverPeak(pk)}
              onMouseLeave={() => onHoverPeak(null)}
            >
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={isHovered ? '#e0f2fe' : pk.intensity === 100 ? accentColor : '#38bdf8'}
                strokeWidth={isHovered ? 2.1 : pk.intensity === 100 ? 1.55 : 0.95}
                strokeOpacity={isHovered ? 0.98 : opacity * 0.72}
              />

              {/* Reciprocal Laue Reflection Spots along the Ring */}
              {Array.from({ length: spotCount }).map((__, sIdx) => {
                const a = phaseOffset + (sIdx * 2 * Math.PI) / spotCount;
                const sx = cx + r * Math.cos(a);
                const sy = cy + r * Math.sin(a);
                const spotR = isHovered ? 2.4 : pk.intensity === 100 ? 2.0 : 1.3;
                return (
                  <circle
                    key={sIdx}
                    cx={sx}
                    cy={sy}
                    r={spotR}
                    fill={isHovered ? '#ffffff' : '#bae6fd'}
                    fillOpacity={isHovered ? 1 : Math.max(0.42, opacity)}
                  />
                );
              })}

              {isHovered && (
                <text
                  x={cx + r + 5}
                  y={cy - 3}
                  fill="#e0f2fe"
                  fontSize="7.6"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="bold"
                >
                  {pk.hkl}
                </text>
              )}
            </g>
          );
        })}

        {/* Beamstop Stem & Direct Beam Core */}
        <line x1={cx} y1="164" x2={cx} y2={cy + 5} stroke="#334155" strokeWidth="1.8" />
        <circle cx={cx} cy={cy} r="5.5" fill="#060c18" stroke="#7dd3fc" strokeWidth="1" strokeOpacity="0.65" />
        <circle cx={cx} cy={cy} r="1.9" fill="#e0f2fe" />

        <text x="10" y="155" fill="#94a3b8" fontSize="7.2" fontFamily="JetBrains Mono, monospace">
          χ (0°–360°)
        </text>
        <text x="220" y="155" textAnchor="end" fill="#67e8f9" fontSize="7.2" fontFamily="JetBrains Mono, monospace">
          {symmetryOrder}-Fold Laue
        </text>
      </svg>
    </div>
  );
};

/**
 * Dynamic Real-Space Coherent Crystallite Habit Visualizer (for Scherrer Broadening Demo)
 * Responds live to crystallite size D (nm) and shape habit factor K (0.89 / 0.94 / 1.00)
 */
export const RealSpaceCrystalliteHabitSVG: React.FC<{
  sizeNm: number;
  shapeFactorK: number;
}> = ({ sizeNm, shapeFactorK }) => {
  const norm = Math.max(0.28, Math.min(1, sizeNm / 90));
  const r = 10 + norm * 20;
  const cx = 36;
  const cy = 36;
  const planeCount = Math.max(3, Math.min(9, Math.round(sizeNm / 10) + 2));

  const isOctahedron = shapeFactorK >= 0.98;
  const isCubic = shapeFactorK >= 0.92 && shapeFactorK < 0.98;

  return (
    <svg viewBox="0 0 72 72" className="w-16 h-16 shrink-0 select-none">
      <defs>
        <radialGradient id="crystalliteHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#040812" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="1" y="1" width="70" height="70" rx="2" fill="#040812" stroke="rgba(125,211,252,0.22)" strokeWidth="1" />
      <circle cx={cx} cy={cy} r={r + 8} fill="url(#crystalliteHalo)" />

      {/* Internal Coherent Bragg Lattice Planes */}
      {Array.from({ length: planeCount }).map((_, idx) => {
        const t = planeCount === 1 ? 0 : idx / (planeCount - 1) - 0.5;
        const y = cy + t * r * 1.3;
        const span = Math.max(4, Math.sqrt(Math.max(0, r * r - Math.pow(t * r * 1.3, 2))) * 0.9);
        return (
          <line
            key={idx}
            x1={cx - span}
            y1={y}
            x2={cx + span}
            y2={y}
            stroke="#67e8f9"
            strokeWidth="0.85"
            strokeOpacity="0.55"
            strokeDasharray="2 1.5"
          />
        );
      })}

      {/* Faceted Crystal Habit Outline */}
      {isOctahedron ? (
        <g>
          <polygon
            points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
            fill="rgba(34,211,238,0.16)"
            stroke="#bae6fd"
            strokeWidth="1.25"
          />
          <polygon
            points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r * 0.16} ${cx - r},${cy}`}
            fill="rgba(224,242,254,0.16)"
          />
          <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} stroke="#38bdf8" strokeWidth="0.85" />
        </g>
      ) : isCubic ? (
        <g>
          <polygon
            points={`${cx},${cy - r} ${cx + r * 0.88},${cy - r * 0.48} ${cx + r * 0.88},${cy + r * 0.5} ${cx},${cy + r} ${cx - r * 0.88},${cy + r * 0.5} ${cx - r * 0.88},${cy - r * 0.48}`}
            fill="rgba(34,211,238,0.16)"
            stroke="#bae6fd"
            strokeWidth="1.25"
          />
          <polygon
            points={`${cx},${cy - r} ${cx + r * 0.88},${cy - r * 0.48} ${cx},${cy + r * 0.04} ${cx - r * 0.88},${cy - r * 0.48}`}
            fill="rgba(224,242,254,0.18)"
          />
          <line x1={cx} y1={cy + r * 0.04} x2={cx} y2={cy + r} stroke="#38bdf8" strokeWidth="0.9" />
        </g>
      ) : (
        /* Truncated Octahedron / Quasi-Spherical Habit (K=0.89) */
        <g>
          <polygon
            points={`${cx - r * 0.42},${cy - r * 0.92} ${cx + r * 0.42},${cy - r * 0.92} ${cx + r * 0.92},${cy - r * 0.42} ${cx + r * 0.92},${cy + r * 0.42} ${cx + r * 0.42},${cy + r * 0.92} ${cx - r * 0.42},${cy + r * 0.92} ${cx - r * 0.92},${cy + r * 0.42} ${cx - r * 0.92},${cy - r * 0.42}`}
            fill="rgba(34,211,238,0.16)"
            stroke="#bae6fd"
            strokeWidth="1.25"
          />
          <polygon
            points={`${cx - r * 0.42},${cy - r * 0.92} ${cx + r * 0.42},${cy - r * 0.92} ${cx + r * 0.45},${cy - r * 0.15} ${cx - r * 0.45},${cy - r * 0.15}`}
            fill="rgba(224,242,254,0.16)"
          />
        </g>
      )}
    </svg>
  );
};

/**
 * Legacy-compatible export: 2D Debye-Scherrer Area Detector Ring Graphic
 */
export const DebyeScherrerDetectorGraphic: React.FC<{
  peaks: WelcomePeak[];
  hoveredPeak: WelcomePeak | null;
  onHoverPeak: (peak: WelcomePeak | null) => void;
  formula: string;
}> = (props) => <LaueCrystalDiffractionPlate {...props} />;

/**
 * Live Bragg-Brentano Goniometer & 3D Crystal Lattice Schematic
 */
export const GoniometerLatticeSchematic: React.FC<{
  system: string;
  twoTheta: number;
  hkl: string;
}> = ({ system, twoTheta, hkl }) => {
  const halfAngleRad = ((Math.min(70, Math.max(14, twoTheta)) / 2) * Math.PI) / 180;
  const cx = 115;
  const cy = 96;
  const armLen = 68;

  const srcX = cx - armLen * Math.cos(halfAngleRad);
  const srcY = cy - armLen * Math.sin(halfAngleRad);
  const detX = cx + armLen * Math.cos(halfAngleRad);
  const detY = cy - armLen * Math.sin(halfAngleRad);

  const isTetragonal = system.toLowerCase().includes('tetragonal');

  return (
    <div className="relative crystal-facet-card rounded-sm p-2.5 overflow-hidden">
      <div className="flex items-center justify-between text-[9px] font-mono text-slate-400 mb-1 px-1">
        <span className="uppercase font-bold text-sky-200">θ/2θ Goniometer Geometry</span>
        <span className="text-cyan-300 font-bold">2θ = {twoTheta.toFixed(2)}° {hkl}</span>
      </div>

      <svg viewBox="0 0 230 164" className="w-full h-36 select-none overflow-visible">
        <rect x="4" y="4" width="222" height="156" rx="2" fill="#040812" stroke="rgba(125,211,252,0.16)" strokeWidth="1" />
        <path
          d={`M ${cx - armLen} ${cy} A ${armLen} ${armLen} 0 0 1 ${cx + armLen} ${cy}`}
          fill="none"
          stroke="#1e293b"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />

        {/* Faceted Crystal Sample Slab & Planes */}
        <g>
          <polygon
            points={`${cx - 32},${cy} ${cx + 32},${cy} ${cx + 26},${cy + 28} ${cx - 26},${cy + 28}`}
            fill="rgba(56,189,248,0.1)"
            stroke="rgba(186,230,253,0.45)"
            strokeWidth="0.9"
          />
          {[0, 8, 16].map((dy, i) => (
            <g key={i}>
              <line
                x1={cx - 24}
                y1={cy + 7 + dy}
                x2={cx + 24}
                y2={cy + 7 + dy}
                stroke="#38bdf8"
                strokeWidth="0.8"
                strokeDasharray="2 2"
                strokeOpacity={0.75 - i * 0.2}
              />
              {[-18, -9, 0, 9, 18].map((dx, j) => (
                <circle
                  key={j}
                  cx={cx + dx}
                  cy={cy + 7 + dy}
                  r="1.7"
                  fill={i === 0 ? '#e0f2fe' : '#38bdf8'}
                  fillOpacity={0.9 - i * 0.25}
                />
              ))}
            </g>
          ))}
        </g>

        <line x1={srcX} y1={srcY} x2={cx} y2={cy} stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" />
        <rect x={srcX - 8} y={srcY - 6} width="16" height="10" rx="1.5" fill="#083344" stroke="#67e8f9" strokeWidth="1" />
        <text x={srcX} y={srcY - 9} textAnchor="middle" className="fill-cyan-200 font-mono text-[7px] font-bold">
          Cu Kα
        </text>

        <line x1={cx} y1={cy} x2={detX} y2={detY} stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
        <rect x={detX - 8} y={detY - 6} width="16" height="10" rx="1.5" fill="#0f172a" stroke="#bae6fd" strokeWidth="1" />
        <text x={detX} y={detY - 9} textAnchor="middle" className="fill-sky-200 font-mono text-[7px] font-bold">
          DET (2θ)
        </text>

        <line x1={cx} y1={cy - 48} x2={cx} y2={cy} stroke="#334155" strokeWidth="0.9" strokeDasharray="2 2" />

        <g transform="translate(178, 108)">
          <polygon
            points={
              isTetragonal
                ? '18,2 32,8 32,36 18,42 4,36 4,8'
                : '18,6 32,13 32,31 18,38 4,31 4,13'
            }
            fill="#38bdf8"
            fillOpacity="0.16"
            stroke="#bae6fd"
            strokeWidth="1.1"
          />
          <polyline
            points={isTetragonal ? '4,8 18,14 32,8' : '4,13 18,20 32,13'}
            stroke="#e0f2fe"
            strokeWidth="1"
            fill="none"
          />
          <line
            x1="18"
            y1={isTetragonal ? '14' : '20'}
            x2="18"
            y2={isTetragonal ? '42' : '38'}
            stroke="#22d3ee"
            strokeWidth="1"
          />
          <circle cx="18" cy={isTetragonal ? '24' : '22'} r="2.2" fill="#e0f2fe" />
        </g>
      </svg>
    </div>
  );
};

/**
 * Live Multi-Peak Diffraction Spectrum SVG for ExperimentQuickLaunchpad
 */
export const ExperimentPresetSpectrumGraphic: React.FC<{
  peaks: WelcomePeak[];
  formula: string;
  crystalSystem: string;
  accentColor?: string;
}> = ({ peaks, formula, crystalSystem, accentColor = '#22d3ee' }) => {
  const width = 420;
  const height = 104;
  const padX = 20;
  const padY = 18;
  const min2T = 14;
  const max2T = 84;

  const getX = (t: number) => padX + ((t - min2T) / (max2T - min2T)) * (width - padX * 2);
  const getY = (int: number) => height - padY - (int / 106) * (height - padY * 2);

  const pts: string[] = [];
  for (let t = min2T; t <= max2T; t += 0.45) {
    let yVal = 2.5;
    peaks.forEach((p) => {
      const d = t - p.twoTheta;
      const w = Math.max(0.55, p.fwhm * 2.1);
      const g = Math.exp(-Math.LN2 * Math.pow(d / w, 2));
      const l = 1 / (1 + Math.pow(d / w, 2));
      yVal += p.intensity * (0.62 * g + 0.38 * l);
    });
    const clamped = Math.min(102, yVal);
    pts.push(`${pts.length === 0 ? 'M' : 'L'} ${getX(t).toFixed(1)} ${getY(clamped).toFixed(1)}`);
  }
  const pathStr = pts.join(' ');
  const gradId = `presetSpecFill_${formula.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div className="bg-[#040812] border border-sky-400/15 rounded-sm p-3 space-y-1.5 shadow-[inset_0_1px_0_rgba(224,242,254,0.08)]">
      <div className="flex items-center justify-between text-[10px] font-mono">
        <span className="text-sky-200 font-bold uppercase tracking-wider">{formula} Simulated Profile</span>
        <span className="text-slate-400">{crystalSystem} · Cu Kα₁</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-28 overflow-visible select-none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.4" />
            <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#040812" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[20, 35, 50, 65, 80].map((deg) => (
          <g key={deg}>
            <line
              x1={getX(deg)}
              y1={12}
              x2={getX(deg)}
              y2={height - padY}
              stroke="#1e293b"
              strokeWidth="0.8"
              strokeDasharray="2 3"
            />
            <text
              x={getX(deg)}
              y={height - 3}
              textAnchor="middle"
              className="fill-slate-500 font-mono text-[8px]"
            >
              {deg}°
            </text>
          </g>
        ))}

        <path
          d={`${pathStr} L ${getX(max2T)} ${getY(0)} L ${getX(min2T)} ${getY(0)} Z`}
          fill={`url(#${gradId})`}
        />
        <path d={pathStr} fill="none" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" />

        {peaks.map((pk, idx) => {
          const px = getX(pk.twoTheta);
          const py = getY(pk.intensity);
          return (
            <g key={idx}>
              <line
                x1={px}
                y1={py}
                x2={px}
                y2={height - padY}
                stroke={accentColor}
                strokeWidth="0.8"
                strokeOpacity="0.35"
                strokeDasharray="2 2"
              />
              <polygon
                points={`${px},${py - 3.6} ${px + 3.2},${py} ${px},${py + 3.6} ${px - 3.2},${py}`}
                fill="#e0f2fe"
                stroke={accentColor}
                strokeWidth="0.9"
              />
              <text
                x={px}
                y={Math.max(9, py - 6.5)}
                textAnchor="middle"
                className="fill-sky-100 font-mono text-[8px] font-bold"
              >
                ({pk.hkl})
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/**
 * Custom Vector Pipeline Header Graphic for WorkflowsSection
 */
export const WorkflowPipelineDiagramSVG: React.FC<{
  workflowId: string;
}> = ({ workflowId }) => {
  if (workflowId === 'powder_analysis') {
    return (
      <svg viewBox="0 0 240 44" className="w-full h-11 bg-[#040812] rounded-sm border border-sky-400/20 p-1.5 mb-4 select-none">
        <path d="M 10 34 L 22 34 L 26 12 L 30 34 L 44 34 L 48 20 L 52 34 L 66 34" fill="none" stroke="#bae6fd" strokeWidth="1.6" />
        <line x1="78" y1="22" x2="96" y2="22" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 2" />
        <path d="M 108 34 Q 124 8 140 34" fill="#22d3ee" fillOpacity="0.18" stroke="#22d3ee" strokeWidth="1.6" />
        <line x1="152" y1="22" x2="170" y2="22" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 2" />
        <line x1="182" y1="32" x2="226" y2="12" stroke="#34d399" strokeWidth="1.8" />
        <circle cx="190" cy="28" r="2" fill="#34d399" />
        <circle cx="205" cy="21" r="2" fill="#34d399" />
        <circle cx="220" cy="15" r="2" fill="#34d399" />
      </svg>
    );
  }
  if (workflowId === 'crystal_modeling') {
    return (
      <svg viewBox="0 0 240 44" className="w-full h-11 bg-[#040812] rounded-sm border border-cyan-400/20 p-1.5 mb-4 select-none">
        <polygon points="28,6 44,14 44,30 28,38 12,30 12,14" fill="#22d3ee" fillOpacity="0.18" stroke="#bae6fd" strokeWidth="1.3" />
        <line x1="28" y1="22" x2="28" y2="38" stroke="#22d3ee" strokeWidth="1.1" />
        <line x1="60" y1="22" x2="80" y2="22" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 2" />
        <line x1="94" y1="16" x2="138" y2="16" stroke="#7dd3fc" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="94" y1="28" x2="138" y2="28" stroke="#7dd3fc" strokeWidth="1.2" strokeDasharray="3 2" />
        <path d="M 98 6 L 116 16 L 134 6" fill="none" stroke="#22d3ee" strokeWidth="1.5" />
        <line x1="152" y1="22" x2="172" y2="22" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 2" />
        <circle cx="204" cy="22" r="14" fill="none" stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="2 2" />
        <circle cx="204" cy="22" r="2.5" fill="#e0f2fe" />
        <circle cx="212" cy="15" r="2" fill="#67e8f9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 44" className="w-full h-11 bg-[#040812] rounded-sm border border-emerald-400/20 p-1.5 mb-4 select-none">
      <path d="M 10 12 Q 18 32 26 16 T 42 22 T 58 28 T 74 34" fill="none" stroke="#34d399" strokeWidth="1.6" />
      <line x1="86" y1="22" x2="104" y2="22" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 2" />
      <line x1="114" y1="32" x2="154" y2="14" stroke="#22d3ee" strokeWidth="1.6" />
      <circle cx="122" cy="28" r="2" fill="#22d3ee" />
      <circle cx="136" cy="22" r="2" fill="#22d3ee" />
      <circle cx="148" cy="17" r="2" fill="#22d3ee" />
      <line x1="166" y1="22" x2="184" y2="22" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 2" />
      <circle cx="196" cy="14" r="2.5" fill="#bae6fd" />
      <circle cx="196" cy="30" r="2.5" fill="#bae6fd" />
      <circle cx="222" cy="22" r="3" fill="#34d399" />
      <line x1="198" y1="14" x2="220" y2="22" stroke="#7dd3fc" strokeWidth="1.1" />
      <line x1="198" y1="30" x2="220" y2="22" stroke="#7dd3fc" strokeWidth="1.1" />
    </svg>
  );
};
