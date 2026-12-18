import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Pause, Play, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import type { CrystalSystem } from '../../types';
import { computeReciprocalMetric, type Vec3 } from './reciprocalPhysics';
import { getBasisAtomsForSystem, type GeneralLatticeParams } from './selectionRulesPhysics';
import type { SymmetryDetailEntry } from './SelectionRulesData';

interface Symmetry3DVisualizerProps {
  system: CrystalSystem;
  latticeParams: GeneralLatticeParams;
  currentSymmetry: SymmetryDetailEntry;
  showLatticeOutline: boolean;
  showMirrorPlanes: boolean;
  showSymmetryAxes: boolean;
  showInversionCenter: boolean;
  showBasisAtoms: boolean;
  showCoordinationBonds: boolean;
  showMillerPlane: boolean;
  millerH: number;
  millerK: number;
  millerL: number;
  onToggleLayer: (
    layer:
      | 'lattice'
      | 'atoms'
      | 'bonds'
      | 'miller'
      | 'axes'
      | 'mirrors'
      | 'inversion'
  ) => void;
}

const CELL_CORNERS: [number, number, number][] = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 1],
];

const CELL_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

function fracToCart(f: [number, number, number], a: Vec3, b: Vec3, c: Vec3, center: Vec3): Vec3 {
  return {
    x: f[0] * a.x + f[1] * b.x + f[2] * c.x - center.x,
    y: f[0] * a.y + f[1] * b.y + f[2] * c.y - center.y,
    z: f[0] * a.z + f[1] * b.z + f[2] * c.z - center.z,
  };
}

/**
 * Exact intersection of the Miller plane h·u + k·v + l·w = d0 with the fractional unit cell [0,1]^3.
 * Picks the canonical intercept d0 inside the cell so negative indices always slice cleanly.
 */
function computeMillerPolygonFractional(h: number, k: number, l: number): {
  points: [number, number, number][];
  d0: number;
} {
  if (h === 0 && k === 0 && l === 0) return { points: [], d0: 1 };

  // Range of h*u + k*v + l*w on [0,1]^3
  let minVal = 0;
  let maxVal = 0;
  for (const [u, v, w] of CELL_CORNERS) {
    const val = h * u + k * v + l * w;
    if (val < minVal) minVal = val;
    if (val > maxVal) maxVal = val;
  }

  // Prefer intercept d0 = 1 when strictly inside (min, max), else midpoint plane (d0 = (min+max)/2 or integer nearest)
  let d0 = 1;
  if (1 <= minVal + 1e-4 || 1 >= maxVal - 1e-4) {
    if (-1 > minVal + 1e-4 && -1 < maxVal - 1e-4) {
      d0 = -1;
    } else {
      d0 = (minVal + maxVal) / 2;
    }
  }

  const hits: [number, number, number][] = [];
  for (const [i, j] of CELL_EDGES) {
    const p1 = CELL_CORNERS[i];
    const p2 = CELL_CORNERS[j];
    const v1 = h * p1[0] + k * p1[1] + l * p1[2] - d0;
    const v2 = h * p2[0] + k * p2[1] + l * p2[2] - d0;
    if (Math.abs(v1) < 1e-6 && Math.abs(v2) < 1e-6) {
      hits.push(p1, p2);
    } else if (Math.abs(v1 - v2) > 1e-6) {
      const t = -v1 / (v2 - v1);
      if (t >= -1e-6 && t <= 1 + 1e-6) {
        const tc = Math.max(0, Math.min(1, t));
        hits.push([
          p1[0] + tc * (p2[0] - p1[0]),
          p1[1] + tc * (p2[1] - p1[1]),
          p1[2] + tc * (p2[2] - p1[2]),
        ]);
      }
    }
  }

  // Deduplicate
  const uniq: [number, number, number][] = [];
  for (const pt of hits) {
    if (
      !uniq.some(
        (q) =>
          Math.abs(q[0] - pt[0]) < 1e-3 &&
          Math.abs(q[1] - pt[1]) < 1e-3 &&
          Math.abs(q[2] - pt[2]) < 1e-3
      )
    ) {
      uniq.push(pt);
    }
  }
  if (uniq.length < 3) return { points: [], d0 };

  // Sort cyclically around centroid in the plane tangent basis
  const cx = uniq.reduce((s, p) => s + p[0], 0) / uniq.length;
  const cy = uniq.reduce((s, p) => s + p[1], 0) / uniq.length;
  const cz = uniq.reduce((s, p) => s + p[2], 0) / uniq.length;

  let ux = -k;
  let uy = h;
  let uz = 0;
  if (Math.abs(ux) < 1e-5 && Math.abs(uy) < 1e-5) {
    ux = 0;
    uy = 1;
    uz = 0;
  }
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;

  let vx = k * uz - l * uy;
  let vy = l * ux - h * uz;
  let vz = h * uy - k * ux;
  const vLen = Math.hypot(vx, vy, vz) || 1;
  vx /= vLen;
  vy /= vLen;
  vz /= vLen;

  uniq.sort((a, b) => {
    const angA = Math.atan2(
      (a[0] - cx) * vx + (a[1] - cy) * vy + (a[2] - cz) * vz,
      (a[0] - cx) * ux + (a[1] - cy) * uy + (a[2] - cz) * uz
    );
    const angB = Math.atan2(
      (b[0] - cx) * vx + (b[1] - cy) * vy + (b[2] - cz) * vz,
      (b[0] - cx) * ux + (b[1] - cy) * uy + (b[2] - cz) * uz
    );
    return angA - angB;
  });

  return { points: uniq, d0 };
}

/** Expand basis atoms to include periodic boundary images on the unit cell faces/corners. */
function expandPeriodicAtoms(system: CrystalSystem): {
  coords: [number, number, number];
  role: 'corner' | 'body' | 'face' | 'tetrahedral' | 'hcp' | 'obverse' | 'base';
  isImage: boolean;
  label: string;
}[] {
  const base = getBasisAtomsForSystem(system);
  const out: {
    coords: [number, number, number];
    role: 'corner' | 'body' | 'face' | 'tetrahedral' | 'hcp' | 'obverse' | 'base';
    isImage: boolean;
    label: string;
  }[] = [];
  const seen = new Set<string>();

  const push = (
    c: [number, number, number],
    role: 'corner' | 'body' | 'face' | 'tetrahedral' | 'hcp' | 'obverse' | 'base',
    isImage: boolean,
    label: string
  ) => {
    const key = `${c[0].toFixed(3)}_${c[1].toFixed(3)}_${c[2].toFixed(3)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ coords: c, role, isImage, label });
  };

  for (const site of base) {
    push(site.coords, site.role, false, site.label);
    const [x, y, z] = site.coords;
    const xs = Math.abs(x) < 1e-4 ? [0, 1] : [x];
    const ys = Math.abs(y) < 1e-4 ? [0, 1] : [y];
    const zs = Math.abs(z) < 1e-4 ? [0, 1] : [z];
    for (const nx of xs) {
      for (const ny of ys) {
        for (const nz of zs) {
          push([nx, ny, nz], site.role, nx !== x || ny !== y || nz !== z, site.label);
        }
      }
    }
  }
  return out;
}

const ROLE_FILL: Record<string, string> = {
  corner: 'url(#cell-sphere-slate)',
  body: 'url(#cell-sphere-amber)',
  face: 'url(#cell-sphere-sky)',
  tetrahedral: 'url(#cell-sphere-emerald)',
  hcp: 'url(#cell-sphere-violet)',
  obverse: 'url(#cell-sphere-amber)',
  base: 'url(#cell-sphere-emerald)',
};

export const Symmetry3DVisualizer: React.FC<Symmetry3DVisualizerProps> = ({
  system,
  latticeParams,
  currentSymmetry,
  showLatticeOutline,
  showMirrorPlanes,
  showSymmetryAxes,
  showInversionCenter,
  showBasisAtoms,
  showCoordinationBonds,
  showMillerPlane,
  millerH,
  millerK,
  millerL,
  onToggleLayer,
}) => {
  const [rot, setRot] = useState({ yaw: 0.68, pitch: 0.42 });
  const [zoom, setZoom] = useState(1.0);
  const [isAutoSpin, setIsAutoSpin] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!isAutoSpin || isDragging) return;
    const id = window.setInterval(() => {
      setRot((prev) => ({ ...prev, yaw: prev.yaw + 0.015 }));
    }, 30);
    return () => window.clearInterval(id);
  }, [isAutoSpin, isDragging]);

  const metric = useMemo(() => computeReciprocalMetric(latticeParams), [latticeParams]);

  // Center of parallelepiped in Cartesian Å
  const cellCenter = useMemo<Vec3>(
    () => ({
      x: 0.5 * (metric.aVec.x + metric.bVec.x + metric.cVec.x),
      y: 0.5 * (metric.aVec.y + metric.bVec.y + metric.cVec.y),
      z: 0.5 * (metric.aVec.z + metric.bVec.z + metric.cVec.z),
    }),
    [metric]
  );

  // Normalize scale so cell always fills the viewport harmoniously regardless of 2.8 Å vs 13 Å
  const baseScale = useMemo(() => {
    let maxR = 1;
    for (const corner of CELL_CORNERS) {
      const p = fracToCart(corner, metric.aVec, metric.bVec, metric.cVec, cellCenter);
      maxR = Math.max(maxR, Math.hypot(p.x, p.y, p.z));
    }
    return (108 / maxR) * zoom;
  }, [metric, cellCenter, zoom]);

  const project = (p: Vec3) => {
    // Map crystallographic (x, y, z with c upward) to screen (x right, z up, y depth)
    const cy = Math.cos(rot.yaw);
    const sy = Math.sin(rot.yaw);
    const cp = Math.cos(rot.pitch);
    const sp = Math.sin(rot.pitch);

    // Rotate around crystallographic Z (yaw)
    const x1 = p.x * cy - p.y * sy;
    const y1 = p.x * sy + p.y * cy;
    const z1 = p.z;

    // Tilt around horizontal X axis (pitch)
    const y2 = y1 * cp - z1 * sp;
    const z2 = y1 * sp + z1 * cp;

    const camDist = 6.5;
    const pNorm = y2 / (Math.max(latticeParams.a, latticeParams.b, latticeParams.c) * 1.4 || 1);
    const persp = camDist / Math.max(2.0, camDist - pNorm);

    return {
      sx: 190 + x1 * baseScale * persp,
      sy: 132 - z2 * baseScale * persp,
      depth: y2,
      persp,
    };
  };

  const expandedAtoms = useMemo(() => expandPeriodicAtoms(system), [system]);
  const millerPoly = useMemo(
    () => (showMillerPlane ? computeMillerPolygonFractional(millerH, millerK, millerL) : { points: [], d0: 1 }),
    [showMillerPlane, millerH, millerK, millerL]
  );

  // Build depth-sorted draw queue
  const drawItems = useMemo(() => {
    const items: { depth: number; node: React.ReactElement }[] = [];
    const { aVec, bVec, cVec, aStarVec, bStarVec, cStarVec } = metric;

    const projCorner = CELL_CORNERS.map((c) => project(fracToCart(c, aVec, bVec, cVec, cellCenter)));

    // 1. Optional primary mirror plane
    if (showMirrorPlanes && currentSymmetry.reflection !== 'None') {
      const mPts = [
        fracToCart([0, 0, 0.5], aVec, bVec, cVec, cellCenter),
        fracToCart([1, 0, 0.5], aVec, bVec, cVec, cellCenter),
        fracToCart([1, 1, 0.5], aVec, bVec, cVec, cellCenter),
        fracToCart([0, 1, 0.5], aVec, bVec, cVec, cellCenter),
      ].map(project);
      items.push({
        depth: mPts.reduce((s, p) => s + p.depth, 0) / 4 - 0.15,
        node: (
          <polygon
            key="mirror-xy"
            points={mPts.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ')}
            fill="rgba(56, 189, 248, 0.08)"
            stroke="rgba(56, 189, 248, 0.35)"
            strokeWidth={0.9}
            strokeDasharray="3 3"
          />
        ),
      });
    }

    // 2. Unit cell edges (exact parallelepiped)
    if (showLatticeOutline) {
      CELL_EDGES.forEach(([i, j], idx) => {
        const p1 = projCorner[i];
        const p2 = projCorner[j];
        const d = (p1.depth + p2.depth) / 2;
        items.push({
          depth: d,
          node: (
            <line
              key={`edge-${idx}`}
              x1={p1.sx}
              y1={p1.sy}
              x2={p2.sx}
              y2={p2.sy}
              stroke={d > 0 ? '#64748b' : '#334155'}
              strokeWidth={d > 0 ? 1.25 : 0.85}
              strokeDasharray={d > 0 ? undefined : '2.5 2.5'}
            />
          ),
        });
      });

      // Hexagonal triple cell helper outline for clear prism cue
      if (system === 'Hexagonal' || system === 'Rhombohedral') {
        const hexTop = [
          [0, 0, 1],
          [1, 0, 1],
          [1, 1, 1],
          [0, 1, 1],
        ] as [number, number, number][];
        const topP = hexTop.map((f) => project(fracToCart(f, aVec, bVec, cVec, cellCenter)));
        items.push({
          depth: topP.reduce((s, p) => s + p.depth, 0) / 4 - 0.05,
          node: (
            <polygon
              key="hex-base-top"
              points={topP.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ')}
              fill="rgba(167, 139, 250, 0.05)"
              stroke="none"
            />
          ),
        });
      }
    }

    // 3. Principal symmetry axis through cell center
    if (showSymmetryAxes && system !== 'Triclinic') {
      const axisDir = system === 'Monoclinic' || system === 'Monoclinic_C' ? bVec : cVec;
      const len = Math.hypot(axisDir.x, axisDir.y, axisDir.z) || 1;
      const u = { x: axisDir.x / len, y: axisDir.y / len, z: axisDir.z / len };
      const half = len * 0.72;
      const p1 = project({ x: -u.x * half, y: -u.y * half, z: -u.z * half });
      const p2 = project({ x: u.x * half, y: u.y * half, z: u.z * half });
      const axisLabel =
        system === 'Hexagonal'
          ? '6₃'
          : system === 'Rhombohedral'
          ? '3̄'
          : system === 'Tetragonal' || system === 'Tetragonal_I' || ['SC', 'BCC', 'FCC', 'Diamond', 'Cubic'].includes(system)
          ? '4'
          : '2';
      items.push({
        depth: (p1.depth + p2.depth) / 2,
        node: (
          <g key="principal-axis">
            <line
              x1={p1.sx}
              y1={p1.sy}
              x2={p2.sx}
              y2={p2.sy}
              stroke="#fbbf24"
              strokeWidth={1.15}
              strokeDasharray="4 3"
              opacity={0.75}
            />
            <text
              x={p2.sx + 6}
              y={p2.sy - 4}
              fill="#fbbf24"
              fontSize={9}
              fontFamily="JetBrains Mono, monospace"
              fontWeight={700}
            >
              C{axisLabel}
            </text>
          </g>
        ),
      });
    }

    // 4. Nearest-neighbor coordination bonds
    if (showCoordinationBonds) {
      if (system === 'BCC' || system === 'Tetragonal_I' || system === 'Orthorhombic_I') {
        const body = project(fracToCart([0.5, 0.5, 0.5], aVec, bVec, cVec, cellCenter));
        projCorner.forEach((corner, i) => {
          items.push({
            depth: (body.depth + corner.depth) / 2 - 0.02,
            node: (
              <line
                key={`ibond-${i}`}
                x1={body.sx}
                y1={body.sy}
                x2={corner.sx}
                y2={corner.sy}
                stroke="rgba(251, 191, 36, 0.45)"
                strokeWidth={0.9}
                strokeDasharray="2 2"
              />
            ),
          });
        });
      } else if (system === 'Diamond') {
        const tetBonds: [[number, number, number], [number, number, number]][] = [
          [[0.25, 0.25, 0.25], [0, 0, 0]],
          [[0.25, 0.25, 0.25], [0.5, 0.5, 0]],
          [[0.25, 0.25, 0.25], [0.5, 0, 0.5]],
          [[0.25, 0.25, 0.25], [0, 0.5, 0.5]],
          [[0.75, 0.75, 0.25], [1, 1, 0]],
          [[0.75, 0.75, 0.25], [0.5, 0.5, 0]],
          [[0.75, 0.75, 0.25], [1, 0.5, 0.5]],
          [[0.75, 0.75, 0.25], [0.5, 1, 0.5]],
          [[0.75, 0.25, 0.75], [1, 0, 1]],
          [[0.75, 0.25, 0.75], [0.5, 0, 0.5]],
          [[0.75, 0.25, 0.75], [1, 0.5, 0.5]],
          [[0.75, 0.25, 0.75], [0.5, 0.5, 1]],
          [[0.25, 0.75, 0.75], [0, 1, 1]],
          [[0.25, 0.75, 0.75], [0, 0.5, 0.5]],
          [[0.25, 0.75, 0.75], [0.5, 1, 0.5]],
          [[0.25, 0.75, 0.75], [0.5, 0.5, 1]],
        ];
        tetBonds.forEach(([u, v], idx) => {
          const p1 = project(fracToCart(u, aVec, bVec, cVec, cellCenter));
          const p2 = project(fracToCart(v, aVec, bVec, cVec, cellCenter));
          items.push({
            depth: (p1.depth + p2.depth) / 2 - 0.02,
            node: (
              <line
                key={`dbond-${idx}`}
                x1={p1.sx}
                y1={p1.sy}
                x2={p2.sx}
                y2={p2.sy}
                stroke="rgba(52, 211, 153, 0.55)"
                strokeWidth={1.1}
              />
            ),
          });
        });
      } else if (system === 'Hexagonal') {
        const hcp = project(fracToCart([2 / 3, 1 / 3, 0.5], aVec, bVec, cVec, cellCenter));
        const nbrs: [number, number, number][] = [
          [0, 0, 0], [1, 0, 0], [1, 1, 0],
          [0, 0, 1], [1, 0, 1], [1, 1, 1],
        ];
        nbrs.forEach((n, idx) => {
          const pn = project(fracToCart(n, aVec, bVec, cVec, cellCenter));
          items.push({
            depth: (hcp.depth + pn.depth) / 2 - 0.02,
            node: (
              <line
                key={`hcpbond-${idx}`}
                x1={hcp.sx}
                y1={hcp.sy}
                x2={pn.sx}
                y2={pn.sy}
                stroke="rgba(167, 139, 250, 0.5)"
                strokeWidth={0.95}
                strokeDasharray="2 2"
              />
            ),
          });
        });
      }
    }

    // 5. Exact Miller (hkl) slice polygon + reciprocal normal vector g*
    if (showMillerPlane && millerPoly.points.length >= 3) {
      const pCart = millerPoly.points.map((f) => fracToCart(f, aVec, bVec, cVec, cellCenter));
      const pProj = pCart.map(project);
      const avgDepth = pProj.reduce((s, p) => s + p.depth, 0) / pProj.length;
      const centroid: Vec3 = {
        x: pCart.reduce((s, v) => s + v.x, 0) / pCart.length,
        y: pCart.reduce((s, v) => s + v.y, 0) / pCart.length,
        z: pCart.reduce((s, v) => s + v.z, 0) / pCart.length,
      };
      const gVec: Vec3 = {
        x: millerH * aStarVec.x + millerK * bStarVec.x + millerL * cStarVec.x,
        y: millerH * aStarVec.y + millerK * bStarVec.y + millerL * cStarVec.y,
        z: millerH * aStarVec.z + millerK * bStarVec.z + millerL * cStarVec.z,
      };
      const gLen = Math.hypot(gVec.x, gVec.y, gVec.z) || 1;
      const normalLen = Math.min(latticeParams.a, latticeParams.b, latticeParams.c) * 0.42;
      const gTip = project({
        x: centroid.x + (gVec.x / gLen) * normalLen,
        y: centroid.y + (gVec.y / gLen) * normalLen,
        z: centroid.z + (gVec.z / gLen) * normalLen,
      });
      const gBase = project(centroid);

      items.push({
        depth: avgDepth + 0.04,
        node: (
          <g key="miller-slice">
            <polygon
              points={pProj.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ')}
              fill="rgba(16, 185, 129, 0.24)"
              stroke="#10b981"
              strokeWidth={1.6}
            />
            {pProj.map((p, i) => (
              <circle
                key={`mv-${i}`}
                cx={p.sx}
                cy={p.sy}
                r={2.2}
                fill="#34d399"
                stroke="#070B14"
                strokeWidth={0.7}
              />
            ))}
            <line
              x1={gBase.sx}
              y1={gBase.sy}
              x2={gTip.sx}
              y2={gTip.sy}
              stroke="#34d399"
              strokeWidth={1.5}
              markerEnd="url(#cell-arrow-head)"
            />
            <text
              x={gTip.sx + 5}
              y={gTip.sy - 3}
              fill="#34d399"
              fontSize={8.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight={700}
            >
              g*
            </text>
          </g>
        ),
      });
    }

    // 6. Crystallographic basis vectors a, b, c from origin (0,0,0)
    if (showLatticeOutline) {
      const origin = project(fracToCart([0, 0, 0], aVec, bVec, cVec, cellCenter));
      const axes: { tip: [number, number, number]; color: string; label: string }[] = [
        { tip: [0.42, 0, 0], color: '#f87171', label: 'a' },
        { tip: [0, 0.42, 0], color: '#4ade80', label: 'b' },
        { tip: [0, 0, 0.42], color: '#60a5fa', label: 'c' },
      ];
      axes.forEach((ax, i) => {
        const tip = project(fracToCart(ax.tip, aVec, bVec, cVec, cellCenter));
        items.push({
          depth: Math.max(origin.depth, tip.depth) + 0.2,
          node: (
            <g key={`basis-${i}`}>
              <line
                x1={origin.sx}
                y1={origin.sy}
                x2={tip.sx}
                y2={tip.sy}
                stroke={ax.color}
                strokeWidth={1.7}
                markerEnd="url(#cell-arrow-head)"
              />
              <text
                x={tip.sx + (tip.sx - origin.sx) * 0.24}
                y={tip.sy + (tip.sy - origin.sy) * 0.24}
                fill={ax.color}
                fontSize={9}
                fontFamily="JetBrains Mono, monospace"
                fontWeight={700}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {ax.label}
              </text>
            </g>
          ),
        });
      });
    }

    // 7. True basis atoms + periodic images
    if (showBasisAtoms) {
      expandedAtoms.forEach((atom, i) => {
        const pt = project(fracToCart(atom.coords, aVec, bVec, cVec, cellCenter));
        const r = atom.role === 'corner' ? 5.2 : 6.0;
        items.push({
          depth: pt.depth + 0.1,
          node: (
            <g key={`atom-${i}`}>
              <circle
                cx={pt.sx}
                cy={pt.sy}
                r={r * pt.persp}
                fill={ROLE_FILL[atom.role] || ROLE_FILL.corner}
                stroke={atom.isImage ? 'rgba(255,255,255,0.45)' : '#f8fafc'}
                strokeWidth={atom.isImage ? 0.6 : 0.9}
                opacity={atom.isImage ? 0.85 : 1}
              >
                <title>{atom.label}</title>
              </circle>
            </g>
          ),
        });
      });
    }

    // 8. Inversion center marker (exact cell center)
    if (showInversionCenter && currentSymmetry.inversion) {
      const ctr = project({ x: 0, y: 0, z: 0 });
      items.push({
        depth: ctr.depth + 0.18,
        node: (
          <g key="inv-center">
            <circle cx={ctr.sx} cy={ctr.sy} r={7.5} fill="rgba(251,191,36,0.16)" stroke="#fbbf24" strokeWidth={0.9} />
            <circle cx={ctr.sx} cy={ctr.sy} r={2.2} fill="#fbbf24" />
          </g>
        ),
      });
    }

    items.sort((a, b) => a.depth - b.depth);
    return items;
  }, [
    metric,
    cellCenter,
    rot,
    baseScale,
    showLatticeOutline,
    showMirrorPlanes,
    showSymmetryAxes,
    showInversionCenter,
    showBasisAtoms,
    showCoordinationBonds,
    showMillerPlane,
    millerH,
    millerK,
    millerL,
    millerPoly,
    expandedAtoms,
    currentSymmetry,
    system,
    latticeParams,
  ]);

  const yawDeg = (((rot.yaw * 180) / Math.PI) % 360 + 360) % 360;
  const pitchDeg = (((rot.pitch * 180) / Math.PI) % 360 + 360) % 360;

  const layerButtons: {
    key: 'lattice' | 'atoms' | 'bonds' | 'miller' | 'axes' | 'mirrors' | 'inversion';
    label: string;
    active: boolean;
  }[] = [
    { key: 'lattice', label: 'Cell', active: showLatticeOutline },
    { key: 'atoms', label: 'Basis', active: showBasisAtoms },
    { key: 'bonds', label: 'Bonds', active: showCoordinationBonds },
    { key: 'miller', label: `(${millerH} ${millerK} ${millerL})`, active: showMillerPlane },
    { key: 'axes', label: 'Axis', active: showSymmetryAxes },
    { key: 'mirrors', label: 'Mirror', active: showMirrorPlanes },
    { key: 'inversion', label: 'Inversion', active: showInversionCenter },
  ];

  return (
    <div className="space-y-3">
      {/* Calibrated Dark Optical Viewport */}
      <div
        className="relative h-[290px] w-full bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden select-none cursor-grab active:cursor-grabbing"
        onMouseDown={(e) => {
          setIsDragging(true);
          lastMouse.current = { x: e.clientX, y: e.clientY };
        }}
        onMouseMove={(e) => {
          if (!isDragging) return;
          const dx = e.clientX - lastMouse.current.x;
          const dy = e.clientY - lastMouse.current.y;
          lastMouse.current = { x: e.clientX, y: e.clientY };
          setRot((prev) => ({
            yaw: prev.yaw + dx * 0.012,
            pitch: Math.max(-1.45, Math.min(1.45, prev.pitch + dy * 0.012)),
          }));
        }}
        onMouseUp={() => setIsDragging(false)}
        onMouseLeave={() => setIsDragging(false)}
      >
        <svg viewBox="0 0 380 264" className="w-full h-full">
          <defs>
            <radialGradient id="cell-sphere-slate" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="48%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#334155" />
            </radialGradient>
            <radialGradient id="cell-sphere-sky" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="48%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0369a1" />
            </radialGradient>
            <radialGradient id="cell-sphere-amber" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="48%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#78350f" />
            </radialGradient>
            <radialGradient id="cell-sphere-emerald" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#d1fae5" />
              <stop offset="48%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#065f46" />
            </radialGradient>
            <radialGradient id="cell-sphere-violet" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#ede9fe" />
              <stop offset="48%" stopColor="#a78bfa" />
              <stop offset="100%" stopColor="#4c1d95" />
            </radialGradient>
            <marker
              id="cell-arrow-head"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="4.5"
              markerHeight="4.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="context-stroke" />
            </marker>
          </defs>

          {/* Subtle optical crosshair */}
          <g stroke="rgba(148,163,184,0.12)" strokeWidth={0.6}>
            <line x1={12} y1={132} x2={368} y2={132} />
            <line x1={190} y1={12} x2={190} y2={252} />
          </g>

          {drawItems.map((it) => it.node)}
        </svg>

        {/* Top-left numeric readout */}
        <div className="absolute top-3 left-3 pointer-events-none font-mono text-[10px] leading-tight text-slate-300 space-y-0.5 tabular-nums">
          <div className="text-slate-100 font-semibold">{system} · {currentSymmetry.group}</div>
          <div className="text-slate-400">
            V = {metric.V.toFixed(1)} Å³ · Z_basis = {getBasisAtomsForSystem(system).length}
          </div>
          <div className="text-slate-500">
            yaw {yawDeg.toFixed(0)}° · pitch {pitchDeg.toFixed(0)}°
          </div>
        </div>

        {/* Top-right view controls */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
          {[
            { label: '[100]', yaw: Math.PI / 2, pitch: 0 },
            { label: '[010]', yaw: 0, pitch: 0 },
            { label: '[001]', yaw: 0, pitch: Math.PI / 2 - 0.01 },
            { label: 'Iso', yaw: 0.68, pitch: 0.42 },
          ].map((v) => (
            <button
              key={v.label}
              type="button"
              onClick={() => setRot({ yaw: v.yaw, pitch: v.pitch })}
              className="px-1.5 py-1 text-[10px] font-mono text-slate-300 bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 rounded transition-colors"
            >
              {v.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setIsAutoSpin((s) => !s)}
            className="p-1 text-slate-300 bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 rounded transition-colors"
            title={isAutoSpin ? 'Pause rotation' : 'Auto-rotate'}
          >
            {isAutoSpin ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))}
            className="p-1 text-slate-300 bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 rounded transition-colors"
            title="Zoom in"
          >
            <ZoomIn className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, z - 0.15))}
            className="p-1 text-slate-300 bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 rounded transition-colors"
            title="Zoom out"
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setRot({ yaw: 0.68, pitch: 0.42 });
              setZoom(1.0);
            }}
            className="p-1 text-slate-300 bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 rounded transition-colors"
            title="Reset view"
          >
            <RotateCw className="w-3 h-3" />
          </button>
        </div>

        {/* Bottom-left metric readout */}
        <div className="absolute bottom-2.5 left-3 pointer-events-none font-mono text-[10px] text-slate-400 tabular-nums">
          a={latticeParams.a.toFixed(2)} b={latticeParams.b.toFixed(2)} c={latticeParams.c.toFixed(2)} Å ·
          α={latticeParams.alpha.toFixed(0)}° β={latticeParams.beta.toFixed(1)}° γ={latticeParams.gamma.toFixed(0)}°
        </div>
      </div>

      {/* Flat Layer Toggles */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
          <Eye className="w-3 h-3" />
          Layers
        </span>
        {layerButtons.map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={() => onToggleLayer(btn.key)}
            className={`px-2.5 py-1 text-xs font-mono rounded border transition-colors ${
              btn.active
                ? 'bg-sky-600/15 border-sky-500/50 text-sky-700 dark:text-sky-300'
                : 'bg-transparent border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
};
