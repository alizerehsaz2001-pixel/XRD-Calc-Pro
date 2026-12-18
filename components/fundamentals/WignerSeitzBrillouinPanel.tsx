import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Box,
  Compass,
  RotateCcw,
  Play,
  Pause,
  Layers,
  Eye,
  EyeOff,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  ZoomIn,
  ZoomOut,
  Crosshair,
  Orbit,
  Activity,
  Sparkles,
} from 'lucide-react';
import {
  BRAVAIS_DUAL_SPECS,
  computeWignerSeitzMetrics,
  computeReciprocalKMag,
  computeEmptyLatticeBands,
  PolyhedronMesh,
  HighSymmetryKPoint,
  Vec3,
  EmptyLatticeBandData,
} from './wignerSeitzGeometry';

interface WignerSeitzBrillouinPanelProps {
  pearson: string;
  Z: number;
  coordinationNumber: string;
  maxApf: string;
  latticeParams: {
    a: number;
    b: number;
    c: number;
    alpha: number;
    beta: number;
    gamma: number;
  };
  isExpanded: boolean;
  onToggleExpand: () => void;
}

type ViewMode = 'split' | 'ws' | 'bz';
type CameraPresetKey = 'iso' | '100' | '110' | '001' | '111';

const CAMERA_PRESETS: Record<CameraPresetKey, { label: string; rotX: number; rotY: number }> = {
  iso: { label: 'Iso', rotX: 0.44, rotY: -0.62 },
  '100': { label: '[100]', rotX: 0.0, rotY: -Math.PI / 2 },
  '110': { label: '[110]', rotX: 0.0, rotY: -Math.PI / 4 },
  '001': { label: '[001]', rotX: Math.PI / 2 - 0.06, rotY: 0.0 },
  '111': { label: '[111]', rotX: 0.615, rotY: -Math.PI / 4 },
};

function rotatePoint(p: Vec3, rotX: number, rotY: number): Vec3 {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = p[0] * cosY + p[2] * sinY;
  const y1 = p[1];
  const z1 = -p[0] * sinY + p[2] * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const x2 = x1;
  const y2 = y1 * cosX - z1 * sinX;
  const z2 = y1 * sinX + z1 * cosX;

  return [x2, y2, z2];
}

function projectPoint(
  p: Vec3,
  cx: number,
  cy: number,
  scale: number,
  fov = 5.4
): { x: number; y: number; z: number; persp: number } {
  const persp = fov / Math.max(1.2, fov - p[2]);
  return {
    x: cx + p[0] * scale * persp,
    y: cy - p[1] * scale * persp,
    z: p[2],
    persp,
  };
}

function getFaceKindLabel(kind: string): string {
  if (kind === 'hex') return 'Hexagonal Facet';
  if (kind === 'square') return 'Square / Rect Facet';
  if (kind === 'rhomb') return 'Rhombic Facet';
  return 'Zone Boundary Facet';
}

interface HoveredFaceInfo {
  planeFamily: string;
  kindLabel: string;
  vertexCount: number;
  centerDist: number;
}

interface PolyCanvasProps {
  mesh: PolyhedronMesh;
  mode: 'ws' | 'bz';
  rotX: number;
  rotY: number;
  zoom: number;
  onDragDelta: (dx: number, dy: number) => void;
  showFaces: boolean;
  showVectors: boolean;
  showFermiSphere: boolean;
  fermiRadius: number;
  kPoints?: HighSymmetryKPoint[];
  ibzPath?: string[];
  showIbzPath: boolean;
  selectedKPoint: string | null;
  onSelectKPoint?: (symbol: string) => void;
  pathProgress: number;
  accentLabel: string;
  subLabel: string;
  compact?: boolean;
}

const InteractivePolyhedronCanvas: React.FC<PolyCanvasProps> = ({
  mesh,
  mode,
  rotX,
  rotY,
  zoom,
  onDragDelta,
  showFaces,
  showVectors,
  showFermiSphere,
  fermiRadius,
  kPoints = [],
  ibzPath = [],
  showIbzPath,
  selectedKPoint,
  onSelectKPoint,
  pathProgress,
  accentLabel,
  subLabel,
  compact = false,
}) => {
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const [hoveredFaceIdx, setHoveredFaceIdx] = useState<number | null>(null);

  const width = compact ? 370 : 540;
  const height = compact ? 310 : 370;
  const cx = width / 2;
  const cy = height / 2 + 4;
  const baseScale = (compact ? 94 : 118) * zoom;

  const isWs = mode === 'ws';
  const primaryHex = isWs ? '#38bdf8' : '#34d399';
  const secondaryHex = isWs ? '#818cf8' : '#22d3ee';
  const vectorHex = isWs ? '#38bdf8' : '#fbbf24';
  const gradientId = `poly-glow-${mode}-${compact ? 'c' : 'f'}`;
  const facetSpecularId = `poly-spec-${mode}-${compact ? 'c' : 'f'}`;

  const transformedVerts = useMemo(
    () => mesh.vertices.map((v) => rotatePoint(v, rotX, rotY)),
    [mesh.vertices, rotX, rotY]
  );

  const projectedVerts = useMemo(
    () => transformedVerts.map((v) => projectPoint(v, cx, cy, baseScale)),
    [transformedVerts, cx, cy, baseScale]
  );

  const originProj = useMemo(() => projectPoint([0, 0, 0], cx, cy, baseScale), [cx, cy, baseScale]);

  const sortedFaces = useMemo(() => {
    // Key light (upper-left-front) + Rim light (lower-right-front)
    const L1: Vec3 = [-0.46, 0.62, 0.63];
    const L2: Vec3 = [0.55, -0.35, 0.75];

    return mesh.faces
      .map((face, idx) => {
        const pts3 = face.indices.map((i) => transformedVerts[i]);
        const pts2 = face.indices.map((i) => projectedVerts[i]);
        const rawCenter: Vec3 = [
          face.indices.reduce((s, i) => s + mesh.vertices[i][0], 0) / face.indices.length,
          face.indices.reduce((s, i) => s + mesh.vertices[i][1], 0) / face.indices.length,
          face.indices.reduce((s, i) => s + mesh.vertices[i][2], 0) / face.indices.length,
        ];
        const centerDist = Math.hypot(rawCenter[0], rawCenter[1], rawCenter[2]);

        const cx3 = pts3.reduce((s, p) => s + p[0], 0) / pts3.length;
        const cy3 = pts3.reduce((s, p) => s + p[1], 0) / pts3.length;
        const cz3 = pts3.reduce((s, p) => s + p[2], 0) / pts3.length;

        const a = pts3[0];
        const b = pts3[1];
        const c = pts3[2];
        const ux = b[0] - a[0];
        const uy = b[1] - a[1];
        const uz = b[2] - a[2];
        const vx = c[0] - a[0];
        const vy = c[1] - a[1];
        const vz = c[2] - a[2];
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;

        // Ensure normal points outward from origin
        if (nx * cx3 + ny * cy3 + nz * cz3 < 0) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;

        const frontFacing = nz > -0.04;
        const diffuse = Math.max(0, nx * L1[0] + ny * L1[1] + nz * L1[2]);
        const rim = Math.max(0, nx * L2[0] + ny * L2[1] + nz * L2[2]);
        const fresnel = Math.pow(Math.max(0, 1 - Math.abs(nz)), 2.2);
        const shade = Math.min(1, 0.24 + 0.58 * diffuse + 0.18 * rim);

        const centerProj = projectPoint([cx3, cy3, cz3], cx, cy, baseScale);
        // Neighbor lattice point at R = 2 * center (in WS mode) or G-tip extension (in BZ mode)
        const outerProj = projectPoint([cx3 * 1.48, cy3 * 1.48, cz3 * 1.48], cx, cy, baseScale);

        return {
          idx,
          kind: face.kind,
          planeFamily: face.planeFamily || (isWs ? '{hkl}' : '{hkl}'),
          vertexCount: face.indices.length,
          centerDist,
          avgZ: cz3,
          frontFacing,
          shade,
          fresnel,
          centerProj,
          outerProj,
          pointsStr: pts2.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
        };
      })
      .sort((f1, f2) => f1.avgZ - f2.avgZ);
  }, [mesh.faces, mesh.vertices, transformedVerts, projectedVerts, cx, cy, baseScale, isWs]);

  const hoveredFaceInfo: HoveredFaceInfo | null = useMemo(() => {
    if (hoveredFaceIdx === null) return null;
    const found = sortedFaces.find((f) => f.idx === hoveredFaceIdx);
    if (!found) return null;
    return {
      planeFamily: found.planeFamily,
      kindLabel: getFaceKindLabel(found.kind),
      vertexCount: found.vertexCount,
      centerDist: found.centerDist,
    };
  }, [hoveredFaceIdx, sortedFaces]);

  // 3D wireframe sphere (Fermi sphere in BZ mode, Wigner-Seitz equivalent sphere in WS mode)
  const sphereCurves = useMemo(() => {
    if (!showFermiSphere) return [];
    const r = isWs ? 0.68 : fermiRadius;
    const curves: { d: string; opacity: number; isEquator: boolean }[] = [];
    const steps = 36;

    // 3 Latitude rings (-35°, 0°, +35°)
    for (const latDeg of [-38, 0, 38]) {
      const lat = (latDeg * Math.PI) / 180;
      const rr = r * Math.cos(lat);
      const zz = r * Math.sin(lat);
      const pts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const phi = (i / steps) * Math.PI * 2;
        const p3 = rotatePoint([rr * Math.cos(phi), rr * Math.sin(phi), zz], rotX, rotY);
        const p2 = projectPoint(p3, cx, cy, baseScale);
        pts.push(`${i === 0 ? 'M' : 'L'}${p2.x.toFixed(1)},${p2.y.toFixed(1)}`);
      }
      curves.push({
        d: pts.join(' '),
        opacity: latDeg === 0 ? 0.52 : 0.24,
        isEquator: latDeg === 0,
      });
    }

    // 3 Longitude meridians (0°, 60°, 120°)
    for (const lonDeg of [0, 60, 120]) {
      const lon = (lonDeg * Math.PI) / 180;
      const pts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const x = r * Math.sin(theta) * Math.cos(lon);
        const y = r * Math.sin(theta) * Math.sin(lon);
        const z = r * Math.cos(theta);
        const p3 = rotatePoint([x, y, z], rotX, rotY);
        const p2 = projectPoint(p3, cx, cy, baseScale);
        pts.push(`${i === 0 ? 'M' : 'L'}${p2.x.toFixed(1)},${p2.y.toFixed(1)}`);
      }
      curves.push({
        d: pts.join(' '),
        opacity: 0.22,
        isEquator: false,
      });
    }

    return curves;
  }, [showFermiSphere, isWs, fermiRadius, rotX, rotY, cx, cy, baseScale]);

  // Coordinate triad
  const triad = useMemo(() => {
    const axisLen = 1.24;
    const labels = isWs ? ['a₁', 'a₂', 'a₃'] : ['b₁*', 'b₂*', 'b₃*'];
    const colors = ['#f43f5e', '#10b981', '#38bdf8'];
    const dirs: Vec3[] = [
      [axisLen, 0, 0],
      [0, axisLen, 0],
      [0, 0, axisLen],
    ];
    return dirs.map((d, i) => {
      const rp = rotatePoint(d, rotX, rotY);
      const p2 = projectPoint(rp, cx, cy, baseScale);
      return { x: p2.x, y: p2.y, z: p2.z, label: labels[i], color: colors[i] };
    });
  }, [isWs, rotX, rotY, cx, cy, baseScale]);

  // High-symmetry k-points & IBZ path (BZ mode)
  const kpMap = useMemo(() => {
    const m = new Map<string, HighSymmetryKPoint & { proj: { x: number; y: number; z: number } }>();
    if (!isWs) {
      for (const kp of kPoints) {
        const rp = rotatePoint(kp.pos, rotX, rotY);
        const proj = projectPoint(rp, cx, cy, baseScale);
        m.set(kp.symbol, { ...kp, proj });
      }
    }
    return m;
  }, [isWs, kPoints, rotX, rotY, cx, cy, baseScale]);

  // IBZ translucent wedge triangles connecting Γ to consecutive path segments
  const ibzWedgePolys = useMemo(() => {
    if (isWs || !showIbzPath || ibzPath.length < 3) return [];
    const gamma = kpMap.get('Γ');
    if (!gamma) return [];
    const polys: string[] = [];
    for (let i = 0; i < ibzPath.length - 1; i++) {
      const a = kpMap.get(ibzPath[i]);
      const b = kpMap.get(ibzPath[i + 1]);
      if (!a || !b || a.symbol === 'Γ' || b.symbol === 'Γ') continue;
      polys.push(
        `${gamma.proj.x.toFixed(1)},${gamma.proj.y.toFixed(1)} ${a.proj.x.toFixed(1)},${a.proj.y.toFixed(1)} ${b.proj.x.toFixed(1)},${b.proj.y.toFixed(1)}`
      );
    }
    return polys;
  }, [isWs, showIbzPath, ibzPath, kpMap]);

  // Animated probe particle along IBZ path
  const probePos = useMemo(() => {
    if (isWs || !showIbzPath || ibzPath.length < 2) return null;
    const segments = ibzPath.length - 1;
    const scaled = Math.max(0, Math.min(0.9999, pathProgress)) * segments;
    const segIdx = Math.min(segments - 1, Math.floor(scaled));
    const localT = scaled - segIdx;
    const pA = kpMap.get(ibzPath[segIdx]);
    const pB = kpMap.get(ibzPath[segIdx + 1]);
    if (!pA || !pB) return null;
    const interp3: Vec3 = [
      pA.pos[0] + (pB.pos[0] - pA.pos[0]) * localT,
      pA.pos[1] + (pB.pos[1] - pA.pos[1]) * localT,
      pA.pos[2] + (pB.pos[2] - pA.pos[2]) * localT,
    ];
    const rp = rotatePoint(interp3, rotX, rotY);
    const p2 = projectPoint(rp, cx, cy, baseScale);
    return {
      x: p2.x,
      y: p2.y,
      from: pA.symbol,
      to: pB.symbol,
      localT,
    };
  }, [isWs, showIbzPath, ibzPath, pathProgress, kpMap, rotX, rotY, cx, cy, baseScale]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    onDragDelta(dx, dy);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current.active = false;
    try {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if pointer already released
    }
  };

  const frontBisectorFaces = useMemo(
    () => (showVectors ? sortedFaces.filter((f) => f.frontFacing && f.avgZ > 0.05) : []),
    [showVectors, sortedFaces]
  );

  return (
    <div className="relative rounded border border-slate-800/90 bg-[#060A13] overflow-hidden select-none group">
      {/* Subtle crystalline top refraction hairline */}
      <div
        className="h-[1px] w-full"
        style={{
          background: isWs
            ? 'linear-gradient(90deg, transparent, rgba(56,189,248,0.65), rgba(129,140,248,0.4), transparent)'
            : 'linear-gradient(90deg, transparent, rgba(52,211,153,0.7), rgba(251,191,36,0.4), transparent)',
        }}
      />

      {/* Top HUD Bar inside Canvas */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800/80 bg-[#090E1B]/95">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rotate-45 shrink-0 ${
              isWs ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]' : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
            }`}
          />
          <span className="text-[10.5px] font-black uppercase tracking-[0.14em] text-slate-100 truncate">
            {accentLabel}
          </span>
        </div>
        <span className="text-[10px] font-mono tabular-nums text-slate-400 truncate max-w-[54%]">
          {subLabel}
        </span>
      </div>

      {/* Interactive 3D Projected SVG */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block cursor-grab active:cursor-grabbing touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.active = false;
          setHoveredFaceIdx(null);
        }}
      >
        <defs>
          <radialGradient id={gradientId} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor={primaryHex} stopOpacity="0.16" />
            <stop offset="55%" stopColor={secondaryHex} stopOpacity="0.05" />
            <stop offset="100%" stopColor="#060A13" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={facetSpecularId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="50%" stopColor={primaryHex} stopOpacity="0.06" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0.18" />
          </linearGradient>
        </defs>

        {/* Deep crystalline atmosphere & architectural reticle */}
        <rect x="0" y="0" width={width} height={height} fill={`url(#${gradientId})`} />
        <g opacity="0.24" stroke="#1e293b" strokeWidth="0.75" fill="none">
          <circle cx={cx} cy={cy} r={baseScale * 0.62} strokeDasharray="2 4" />
          <circle cx={cx} cy={cy} r={baseScale * 1.08} strokeDasharray="3 5" />
          <line x1={cx - baseScale * 1.32} y1={cy} x2={cx + baseScale * 1.32} y2={cy} />
          <line x1={cx} y1={cy - baseScale * 1.24} x2={cx} y2={cy + baseScale * 1.24} />
        </g>

        {/* Coordinate axes behind origin */}
        {triad.map((ax, i) => (
          <g key={`ax-${i}`} opacity={ax.z < 0 ? 0.36 : 0.78}>
            <line
              x1={originProj.x}
              y1={originProj.y}
              x2={ax.x}
              y2={ax.y}
              stroke={ax.color}
              strokeWidth={ax.z < 0 ? 1 : 1.25}
              strokeDasharray="3 3"
            />
            <text
              x={ax.x + (ax.x >= originProj.x ? 7 : -14)}
              y={ax.y + (ax.y >= originProj.y ? 11 : -5)}
              fill={ax.color}
              fontSize="10"
              fontWeight="700"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {ax.label}
            </text>
          </g>
        ))}

        {/* Back edges (depth cue) */}
        <g stroke={isWs ? '#1e3a5f' : '#0f3d33'} strokeWidth="0.85" strokeDasharray="2.5 3" opacity="0.45">
          {mesh.edges.map(([i, j], idx) => {
            const za = transformedVerts[i][2];
            const zb = transformedVerts[j][2];
            if ((za + zb) / 2 >= 0) return null;
            return (
              <line
                key={`be-${idx}`}
                x1={projectedVerts[i].x}
                y1={projectedVerts[i].y}
                x2={projectedVerts[j].x}
                y2={projectedVerts[j].y}
              />
            );
          })}
        </g>

        {/* Optional Fermi Sphere (BZ) or Wigner-Seitz Inscribed Sphere (WS) */}
        {showFermiSphere && (
          <g pointerEvents="none">
            <circle
              cx={originProj.x}
              cy={originProj.y}
              r={(isWs ? 0.68 : fermiRadius) * baseScale}
              fill={isWs ? 'rgba(56, 189, 248, 0.06)' : 'rgba(244, 114, 182, 0.07)'}
              stroke={isWs ? '#38bdf8' : '#f472b6'}
              strokeWidth="1.15"
              strokeDasharray="4 3"
              opacity="0.72"
            />
            {sphereCurves.map((c, idx) => (
              <path
                key={`sph-${idx}`}
                d={c.d}
                fill="none"
                stroke={isWs ? '#7dd3fc' : '#f472b6'}
                strokeWidth={c.isEquator ? 1.15 : 0.75}
                opacity={c.opacity}
              />
            ))}
          </g>
        )}

        {/* Depth-sorted shaded crystalline faces (interactive hover) */}
        {showFaces &&
          sortedFaces.map((f) => {
            const isHovered = hoveredFaceIdx === f.idx;
            const alpha = f.frontFacing
              ? isHovered
                ? 0.42
                : 0.12 + f.shade * 0.21
              : 0.045;
            const fill = isHovered
              ? isWs
                ? `rgba(125, 211, 252, ${alpha.toFixed(2)})`
                : `rgba(110, 231, 183, ${alpha.toFixed(2)})`
              : isWs
              ? f.kind === 'hex'
                ? `rgba(56, 189, 248, ${alpha.toFixed(2)})`
                : f.kind === 'rhomb'
                ? `rgba(99, 102, 241, ${alpha.toFixed(2)})`
                : `rgba(14, 165, 233, ${alpha.toFixed(2)})`
              : f.kind === 'hex'
              ? `rgba(16, 185, 129, ${alpha.toFixed(2)})`
              : f.kind === 'rhomb'
              ? `rgba(6, 182, 212, ${alpha.toFixed(2)})`
              : `rgba(52, 211, 153, ${alpha.toFixed(2)})`;

            const strokeCol = isHovered
              ? '#fbbf24'
              : f.frontFacing
              ? isWs
                ? `rgba(125, 211, 252, ${(0.35 + f.fresnel * 0.45).toFixed(2)})`
                : `rgba(110, 231, 183, ${(0.35 + f.fresnel * 0.45).toFixed(2)})`
              : 'rgba(51, 65, 85, 0.22)';

            return (
              <g key={`f-${f.idx}`}>
                <polygon
                  points={f.pointsStr}
                  fill={fill}
                  stroke={strokeCol}
                  strokeWidth={isHovered ? 1.7 : f.frontFacing ? 0.9 : 0.45}
                  className={f.frontFacing ? 'cursor-crosshair transition-colors duration-150' : ''}
                  onMouseEnter={() => {
                    if (f.frontFacing) setHoveredFaceIdx(f.idx);
                  }}
                  onMouseLeave={() => {
                    if (hoveredFaceIdx === f.idx) setHoveredFaceIdx(null);
                  }}
                />
                {f.frontFacing && f.shade > 0.62 && (
                  <polygon
                    points={f.pointsStr}
                    fill={`url(#${facetSpecularId})`}
                    opacity={isHovered ? 0.48 : 0.22}
                    pointerEvents="none"
                  />
                )}
              </g>
            );
          })}

        {/* Front crystalline wireframe edges */}
        <g stroke={primaryHex} strokeWidth="1.25" strokeLinecap="round" pointerEvents="none">
          {mesh.edges.map(([i, j], idx) => {
            const za = transformedVerts[i][2];
            const zb = transformedVerts[j][2];
            const midZ = (za + zb) / 2;
            if (midZ < 0 && showFaces) return null;
            return (
              <line
                key={`fe-${idx}`}
                x1={projectedVerts[i].x}
                y1={projectedVerts[i].y}
                x2={projectedVerts[j].x}
                y2={projectedVerts[j].y}
                opacity={midZ >= 0 ? 0.88 : 0.28}
              />
            );
          })}
        </g>

        {/* Faceted 4-point diamond vertices on front corners */}
        <g pointerEvents="none">
          {projectedVerts.map((v, idx) => {
            if (v.z < -0.05) return null;
            const s = 2.3;
            return (
              <polygon
                key={`v-${idx}`}
                points={`${v.x},${v.y - s} ${v.x + s},${v.y} ${v.x},${v.y + s} ${v.x - s},${v.y}`}
                fill={isWs ? '#bae6fd' : '#a7f3d0'}
                opacity={0.78}
              />
            );
          })}
        </g>

        {/* Bragg Bisector Vectors (G/2 in BZ) or Nearest-Neighbor Bisectors (R/2 in WS) */}
        {showVectors && (
          <g pointerEvents="none">
            {frontBisectorFaces.map((f) => {
              const tx = f.centerProj.x;
              const ty = f.centerProj.y;
              const isHov = hoveredFaceIdx === f.idx;
              return (
                <g key={`vec-${f.idx}`}>
                  {/* Vector from Origin to Face Center (G/2 or R/2) */}
                  <line
                    x1={originProj.x}
                    y1={originProj.y}
                    x2={tx}
                    y2={ty}
                    stroke={isHov ? '#fbbf24' : vectorHex}
                    strokeWidth={isHov ? 2.1 : 1.25}
                    opacity={isHov ? 0.95 : 0.65}
                  />
                  {/* Face-center Bragg / Voronoi bisector diamond */}
                  <polygon
                    points={`${tx},${ty - 3.6} ${tx + 3.6},${ty} ${tx},${ty + 3.6} ${tx - 3.6},${ty}`}
                    fill={isHov ? '#fde68a' : vectorHex}
                    stroke="#020617"
                    strokeWidth="0.7"
                  />
                  {/* In WS mode: faint extension to neighbor lattice node */}
                  {isWs && (
                    <>
                      <line
                        x1={tx}
                        y1={ty}
                        x2={f.outerProj.x}
                        y2={f.outerProj.y}
                        stroke="#38bdf8"
                        strokeWidth="0.8"
                        strokeDasharray="2 2.5"
                        opacity="0.38"
                      />
                      <circle
                        cx={f.outerProj.x}
                        cy={f.outerProj.y}
                        r={2.4}
                        fill="#0ea5e9"
                        stroke="#e0f2fe"
                        strokeWidth="0.7"
                        opacity="0.72"
                      />
                    </>
                  )}
                  {/* Plane family label on prominent or hovered face */}
                  {(isHov || f.avgZ > 0.56) && (
                    <text
                      x={tx + 6}
                      y={ty - 5}
                      fill={isHov ? '#fde68a' : '#cbd5e1'}
                      fontSize="9"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                      {f.planeFamily}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Origin Lattice Site (R₀ in WS, Γ in BZ) */}
        <g pointerEvents="none">
          <circle
            cx={originProj.x}
            cy={originProj.y}
            r={isWs ? 5.2 : 4.2}
            fill={isWs ? '#38bdf8' : '#f59e0b'}
            stroke="#f8fafc"
            strokeWidth="1.3"
          />
          <circle
            cx={originProj.x}
            cy={originProj.y}
            r={isWs ? 10 : 8}
            fill="none"
            stroke={isWs ? '#38bdf8' : '#f59e0b'}
            strokeWidth="0.8"
            opacity="0.35"
          />
          {isWs && (
            <text
              x={originProj.x + 11}
              y={originProj.y + 4}
              fill="#e0f2fe"
              fontSize="10"
              fontWeight="800"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              R₀
            </text>
          )}
        </g>

        {/* Irreducible Brillouin Zone (IBZ) Wedge Shading + Path + Clickable k-Points */}
        {!isWs && showIbzPath && (
          <g>
            {/* Translucent IBZ wedge */}
            {ibzWedgePolys.map((poly, idx) => (
              <polygon
                key={`ibz-w-${idx}`}
                points={poly}
                fill="rgba(251, 191, 36, 0.085)"
                stroke="rgba(251, 191, 36, 0.16)"
                strokeWidth="0.5"
                pointerEvents="none"
              />
            ))}

            {/* Glowing Golden IBZ path polyline */}
            {ibzPath.length >= 2 && (
              <>
                <polyline
                  points={ibzPath
                    .map((sym) => kpMap.get(sym))
                    .filter(Boolean)
                    .map((kp) => `${kp!.proj.x.toFixed(1)},${kp!.proj.y.toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="4.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity="0.22"
                  pointerEvents="none"
                />
                <polyline
                  points={ibzPath
                    .map((sym) => kpMap.get(sym))
                    .filter(Boolean)
                    .map((kp) => `${kp!.proj.x.toFixed(1)},${kp!.proj.y.toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              </>
            )}

            {/* Animated k-Probe Particle */}
            {probePos && (
              <g pointerEvents="none">
                <circle
                  cx={probePos.x}
                  cy={probePos.y}
                  r="8"
                  fill="rgba(251, 191, 36, 0.2)"
                  stroke="#fbbf24"
                  strokeWidth="0.9"
                />
                <circle cx={probePos.x} cy={probePos.y} r="3.4" fill="#fef08a" />
              </g>
            )}

            {/* High-Symmetry Diamond k-Point Markers */}
            {Array.from(kpMap.values()).map((kp) => {
              const isSelected = selectedKPoint === kp.symbol;
              const r = isSelected ? 5.6 : 4.0;
              return (
                <g
                  key={`kp-${kp.symbol}`}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectKPoint?.(kp.symbol);
                  }}
                >
                  <polygon
                    points={`${kp.proj.x},${kp.proj.y - r} ${kp.proj.x + r},${kp.proj.y} ${kp.proj.x},${kp.proj.y + r} ${kp.proj.x - r},${kp.proj.y}`}
                    fill={isSelected ? '#fde047' : kp.symbol === 'Γ' ? '#f59e0b' : '#10b981'}
                    stroke="#020617"
                    strokeWidth="1.2"
                  />
                  <rect
                    x={kp.proj.x + 6}
                    y={kp.proj.y - 14}
                    width={kp.symbol.length * 8 + 8}
                    height="15"
                    rx="2"
                    fill="#020617"
                    fillOpacity="0.88"
                    stroke={isSelected ? '#facc15' : '#334155'}
                    strokeWidth="0.85"
                  />
                  <text
                    x={kp.proj.x + 10}
                    y={kp.proj.y - 3.5}
                    fill={isSelected ? '#fde047' : '#f1f5f9'}
                    fontSize="10.5"
                    fontWeight="800"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {kp.symbol}
                  </text>
                </g>
              );
            })}
          </g>
        )}
      </svg>

      {/* Bottom Interactive Inspection & Euler Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-slate-800/80 bg-[#080C17]/95 text-[10px] font-mono tabular-nums text-slate-400">
        {hoveredFaceInfo ? (
          <div className="flex items-center gap-2 text-amber-300">
            <Crosshair className="w-3 h-3 text-amber-400 shrink-0" />
            <span className="font-bold">{hoveredFaceInfo.planeFamily}</span>
            <span className="text-slate-400">· {hoveredFaceInfo.kindLabel}</span>
            <span className="text-slate-500">
              ({isWs ? 'Voronoi R/2 bisector' : 'Bragg k·G = ½|G|²'})
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span>{mesh.faceBreakdown}</span>
            {!isWs && probePos && (
              <span className="text-amber-300/90">
                · k: {probePos.from}→{probePos.to}
              </span>
            )}
          </div>
        )}
        <span className={isWs ? 'text-sky-400' : 'text-emerald-400'}>
          V({mesh.vertexCount})−E({mesh.edgeCount})+F({mesh.faceCount}) ={' '}
          {mesh.vertexCount - mesh.edgeCount + mesh.faceCount}
        </span>
      </div>
    </div>
  );
};

interface BandPlotProps {
  bandData: EmptyLatticeBandData;
  eFermiEv: number;
  valenceElectrons: number;
  pathProgress: number;
  onScrubProgress: (s: number) => void;
  onSelectSymbol: (sym: string, s: number) => void;
}

const EmptyLatticeBandPlot: React.FC<BandPlotProps> = ({
  bandData,
  eFermiEv,
  valenceElectrons,
  pathProgress,
  onScrubProgress,
  onSelectSymbol,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const width = 620;
  const height = 186;
  const padL = 46;
  const padR = 54;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const yMax = Math.max(bandData.maxEnergyEv, eFermiEv * 1.22, 8);
  const xOf = (s: number) => padL + Math.max(0, Math.min(1, s)) * plotW;
  const yOf = (ev: number) => padT + plotH - (Math.min(yMax, Math.max(0, ev)) / yMax) * plotH;

  const bandColors = ['#34d399', '#38bdf8', '#818cf8', '#a78bfa', '#64748b', '#475569'];

  const bandPaths = useMemo(() => {
    if (bandData.samples.length < 2) return [];
    const numBands = Math.min(6, bandData.samples[0].energiesEv.length);
    const paths: string[] = [];
    for (let b = 0; b < numBands; b++) {
      const d = bandData.samples
        .map((samp, idx) => {
          const x = xOf(samp.s);
          const y = yOf(samp.energiesEv[b] ?? 0);
          return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
      paths.push(d);
    }
    return paths;
  }, [bandData, yMax]);

  // Interpolated readout at current pathProgress
  const currentSample = useMemo(() => {
    if (bandData.samples.length === 0) return null;
    let best = bandData.samples[0];
    let bestDiff = Infinity;
    for (const s of bandData.samples) {
      const diff = Math.abs(s.s - pathProgress);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = s;
      }
    }
    return best;
  }, [bandData.samples, pathProgress]);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      if (!svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const svgX = ((clientX - rect.left) / rect.width) * width;
      const s = Math.max(0, Math.min(1, (svgX - padL) / plotW));
      onScrubProgress(s);
    },
    [onScrubProgress, plotW]
  );

  const yTicks = useMemo(() => {
    const step = yMax > 24 ? 8 : yMax > 14 ? 5 : 4;
    const ticks: number[] = [];
    for (let v = 0; v <= yMax; v += step) ticks.push(v);
    return ticks;
  }, [yMax]);

  const fermiY = yOf(eFermiEv);
  const cursorX = xOf(pathProgress);

  return (
    <div className="rounded border border-slate-800/90 bg-[#060A13] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800/80 bg-[#090E1B]/95">
        <div className="flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[10.5px] font-black uppercase tracking-[0.14em] text-slate-100">
            Empty-Lattice Electronic Dispersion E(k) = ħ²|k+G|² / 2m
          </span>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-mono tabular-nums text-slate-400">
          {currentSample && (
            <>
              <span>
                |k| = <strong className="text-amber-300">{currentSample.kMagInvA.toFixed(3)} Å⁻¹</strong>
              </span>
              <span>
                E₀(k) ={' '}
                <strong className="text-emerald-300">
                  {(currentSample.energiesEv[0] ?? 0).toFixed(2)} eV
                </strong>
              </span>
            </>
          )}
          <span className="text-pink-300">
            E_F (Z_v={valenceElectrons}) = <strong>{eFermiEv.toFixed(2)} eV</strong>
          </span>
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block cursor-ew-resize select-none touch-none"
        onPointerDown={(e) => {
          draggingRef.current = true;
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          try {
            (e.currentTarget as Element).releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
      >
        <defs>
          <linearGradient id="band-fermi-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f472b6" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#f472b6" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Filled Occupied Sea below Fermi Level */}
        <rect
          x={padL}
          y={fermiY}
          width={plotW}
          height={Math.max(0, padT + plotH - fermiY)}
          fill="url(#band-fermi-fill)"
        />

        {/* Horizontal Energy Grid */}
        {yTicks.map((val) => {
          const y = yOf(val);
          return (
            <g key={`yt-${val}`}>
              <line
                x1={padL}
                y1={y}
                x2={padL + plotW}
                y2={y}
                stroke="#1e293b"
                strokeWidth="0.75"
                strokeDasharray="2 3"
              />
              <text
                x={padL - 7}
                y={y + 3.5}
                textAnchor="end"
                fill="#64748b"
                fontSize="9.5"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Y-Axis Unit Label */}
        <text
          x={13}
          y={padT + plotH / 2}
          transform={`rotate(-90 13 ${padT + plotH / 2})`}
          textAnchor="middle"
          fill="#64748b"
          fontSize="9"
          fontWeight="700"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          Energy (eV)
        </text>

        {/* High-Symmetry Vertical Lines & Clickable Tick Labels */}
        {bandData.tickPositions.map((tk, idx) => {
          const x = xOf(tk.s);
          return (
            <g key={`tk-${idx}`}>
              <line
                x1={x}
                y1={padT}
                x2={x}
                y2={padT + plotH}
                stroke="#334155"
                strokeWidth={idx === 0 || idx === bandData.tickPositions.length - 1 ? 1.1 : 0.8}
                strokeDasharray={idx === 0 || idx === bandData.tickPositions.length - 1 ? undefined : '2.5 3'}
              />
              <text
                x={x}
                y={height - 9}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="10.5"
                fontWeight="800"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
                className="cursor-pointer hover:fill-amber-300"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSymbol(tk.symbol, tk.s);
                }}
              >
                {tk.symbol}
              </text>
            </g>
          );
        })}

        {/* Plot Frame Border */}
        <rect
          x={padL}
          y={padT}
          width={plotW}
          height={plotH}
          fill="none"
          stroke="#334155"
          strokeWidth="1"
        />

        {/* Folded Empty-Lattice Bands E_n(k) */}
        {bandPaths.map((d, bIdx) => (
          <path
            key={`b-${bIdx}`}
            d={d}
            fill="none"
            stroke={bandColors[bIdx] || '#64748b'}
            strokeWidth={bIdx === 0 ? 2.1 : bIdx < 3 ? 1.35 : 0.95}
            opacity={bIdx === 0 ? 0.96 : bIdx < 3 ? 0.78 : 0.45}
          />
        ))}

        {/* Horizontal Fermi Level E_F */}
        <line
          x1={padL}
          y1={fermiY}
          x2={padL + plotW}
          y2={fermiY}
          stroke="#f472b6"
          strokeWidth="1.4"
          strokeDasharray="5 3"
        />
        <text
          x={padL + plotW + 6}
          y={fermiY + 3.5}
          fill="#f472b6"
          fontSize="9.5"
          fontWeight="800"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          E_F
        </text>

        {/* Live Synchronized k-Probe Cursor */}
        <line
          x1={cursorX}
          y1={padT}
          x2={cursorX}
          y2={padT + plotH}
          stroke="#fbbf24"
          strokeWidth="1.4"
        />
        {currentSample &&
          currentSample.energiesEv.slice(0, 3).map((ev, idx) => {
            if (ev > yMax) return null;
            return (
              <circle
                key={`cur-${idx}`}
                cx={cursorX}
                cy={yOf(ev)}
                r={idx === 0 ? 3.5 : 2.3}
                fill={idx === 0 ? '#fde047' : bandColors[idx]}
                stroke="#020617"
                strokeWidth="0.9"
              />
            );
          })}
      </svg>
    </div>
  );
};

export const WignerSeitzBrillouinPanel: React.FC<WignerSeitzBrillouinPanelProps> = ({
  pearson,
  Z,
  coordinationNumber,
  maxApf,
  latticeParams,
  isExpanded,
  onToggleExpand,
}) => {
  const spec = BRAVAIS_DUAL_SPECS[pearson] || BRAVAIS_DUAL_SPECS.cF;

  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [rotX, setRotX] = useState(CAMERA_PRESETS.iso.rotX);
  const [rotY, setRotY] = useState(CAMERA_PRESETS.iso.rotY);
  const [zoom, setZoom] = useState(1.0);
  const [activePreset, setActivePreset] = useState<CameraPresetKey | null>('iso');

  const [autoRotate, setAutoRotate] = useState(true);
  const [showFaces, setShowFaces] = useState(true);
  const [showVectors, setShowVectors] = useState(true);
  const [showFermiSphere, setShowFermiSphere] = useState(true);
  const [showIbzPath, setShowIbzPath] = useState(true);
  const [valenceElectrons, setValenceElectrons] = useState<number>(1);
  const [selectedKPoint, setSelectedKPoint] = useState<string | null>(spec.kPoints[1]?.symbol || 'Γ');
  const [pathProgress, setPathProgress] = useState(0);

  // Reset selected k-point when lattice changes
  useEffect(() => {
    setSelectedKPoint(spec.kPoints[1]?.symbol || 'Γ');
    setPathProgress(0);
  }, [pearson, spec.kPoints]);

  // Smooth orbit + synchronized k-probe animation when expanded
  useEffect(() => {
    if (!isExpanded || !autoRotate) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setRotY((prev) => prev + dt * 0.34);
      setPathProgress((prev) => (prev + dt * 0.085) % 1);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isExpanded, autoRotate]);

  const handleDragDelta = useCallback((dx: number, dy: number) => {
    setAutoRotate(false);
    setActivePreset(null);
    setRotY((prev) => prev + dx * 0.011);
    setRotX((prev) => Math.max(-1.45, Math.min(1.45, prev + dy * 0.011)));
  }, []);

  const applyCameraPreset = (key: CameraPresetKey) => {
    setAutoRotate(false);
    setActivePreset(key);
    setRotX(CAMERA_PRESETS[key].rotX);
    setRotY(CAMERA_PRESETS[key].rotY);
  };

  const resetView = () => {
    setRotX(CAMERA_PRESETS.iso.rotX);
    setRotY(CAMERA_PRESETS.iso.rotY);
    setZoom(1.0);
    setActivePreset('iso');
    setAutoRotate(true);
  };

  const metrics = useMemo(
    () =>
      computeWignerSeitzMetrics(
        latticeParams.a,
        latticeParams.b,
        latticeParams.c,
        latticeParams.alpha,
        latticeParams.beta,
        latticeParams.gamma,
        Z,
        valenceElectrons
      ),
    [latticeParams, Z, valenceElectrons]
  );

  const bandData = useMemo(
    () => computeEmptyLatticeBands(spec.kPoints, spec.ibzPath, metrics.reciprocalMetric, pearson),
    [spec.kPoints, spec.ibzPath, metrics.reciprocalMetric, pearson]
  );

  const activeKpObj = useMemo(
    () => spec.kPoints.find((k) => k.symbol === selectedKPoint) || spec.kPoints[0],
    [spec.kPoints, selectedKPoint]
  );

  const activeKMag = useMemo(
    () =>
      activeKpObj
        ? computeReciprocalKMag(activeKpObj.fracCoords, metrics.reciprocalMetric)
        : 0,
    [activeKpObj, metrics.reciprocalMetric]
  );

  const activeBraggD = activeKMag > 1e-4 ? Math.PI / activeKMag : null;

  // Estimate nearest BZ face distance from non-Gamma high-symmetry face centers
  const minBzFaceK = useMemo(() => {
    const nonGamma = spec.kPoints
      .filter((k) => k.symbol !== 'Γ')
      .map((k) => computeReciprocalKMag(k.fracCoords, metrics.reciprocalMetric))
      .filter((v) => v > 1e-4);
    return nonGamma.length > 0 ? Math.min(...nonGamma) : metrics.kRefScale * 0.5;
  }, [spec.kPoints, metrics.reciprocalMetric, metrics.kRefScale]);

  const fermiContactsZone = metrics.kFermiInvA >= minBzFaceK * 0.96;

  return (
    <div className="crystal-surface rounded-md border border-slate-800/90 bg-[#070B14] overflow-hidden shadow-lg">
      <div className="crystal-refraction-line" />

      {/* Header Toggle Banner */}
      <button
        type="button"
        onClick={onToggleExpand}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-[#0A101E] hover:bg-[#0D1527] transition-colors text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded border border-emerald-500/35 bg-emerald-500/10 flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-100">
                Wigner–Seitz &amp; 1st Brillouin Zone Workstation
              </h4>
              <span className="px-1.5 py-0.5 rounded-sm bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[9.5px] font-mono font-bold">
                {spec.dualityFormula}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {spec.realSpaceName} <span className="text-slate-600 mx-1">⇄</span> {spec.reciprocalSpaceName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden md:inline-block text-[10px] font-mono tabular-nums text-slate-400">
            V_BZ = {metrics.vBzInvA3.toFixed(2)} Å⁻³ · E_F = {metrics.eFermiEv.toFixed(1)} eV
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm border border-slate-700 bg-slate-900 text-[10px] font-bold uppercase tracking-wider text-slate-200">
            {isExpanded ? (
              <>
                Collapse <ChevronUp className="w-3.5 h-3.5 text-emerald-400" />
              </>
            ) : (
              <>
                Open 3D &amp; E(k) <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
              </>
            )}
          </span>
        </div>
      </button>

      {isExpanded && (
        <div className="p-4 space-y-4 border-t border-slate-800/80">
          {/* Primary Toolbar: Mode + Camera Presets + Overlays + Zoom */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/70">
            {/* View Mode Selector */}
            <div className="inline-flex rounded-sm border border-slate-800 bg-[#050811] p-0.5">
              {(
                [
                  { id: 'split', label: 'Dual Sync', icon: ArrowLeftRight },
                  { id: 'ws', label: 'Wigner–Seitz (r)', icon: Box },
                  { id: 'bz', label: '1st BZ (k)', icon: Compass },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider transition-colors ${
                    viewMode === id
                      ? id === 'ws'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {label}
                </button>
              ))}
            </div>

            {/* Crystallographic Zone-Axis Camera Presets */}
            <div className="inline-flex items-center rounded-sm border border-slate-800 bg-[#050811] p-0.5">
              {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyCameraPreset(key)}
                  className={`px-2 py-1 rounded-sm text-[10px] font-mono font-bold transition-colors ${
                    activePreset === key
                      ? 'bg-slate-800 text-amber-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {CAMERA_PRESETS[key].label}
                </button>
              ))}
            </div>

            {/* Toggles & Zoom Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm border text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  autoRotate
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
                title="Toggle auto-orbit and k-probe animation"
              >
                {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                Orbit
              </button>

              <button
                type="button"
                onClick={() => setShowFaces((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm border text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  showFaces
                    ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers className="w-3 h-3" />
                Facets
              </button>

              <button
                type="button"
                onClick={() => setShowVectors((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm border text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  showVectors
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
                title="Toggle Bragg G/2 normal vectors & real-space R/2 Voronoi bisectors"
              >
                <Crosshair className="w-3 h-3" />
                G/2 Vectors
              </button>

              <button
                type="button"
                onClick={() => setShowFermiSphere((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm border text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  showFermiSphere
                    ? 'border-pink-500/40 bg-pink-500/15 text-pink-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
                title="Overlay free-electron Fermi sphere (BZ) & equivalent sphere (WS)"
              >
                <Orbit className="w-3 h-3" />
                Fermi Sphere
              </button>

              {viewMode !== 'ws' && (
                <button
                  type="button"
                  onClick={() => setShowIbzPath((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm border text-[10px] font-bold uppercase tracking-wider transition-colors ${
                    showIbzPath
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {showIbzPath ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  k-Path
                </button>
              )}

              {/* Zoom − / + / Reset */}
              <div className="inline-flex items-center rounded-sm border border-slate-800 bg-slate-900">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.12).toFixed(2)))}
                  className="p-1 text-slate-400 hover:text-slate-100 border-r border-slate-800"
                  title="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-1.5 text-[10px] font-mono tabular-nums text-slate-400">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.65, +(z + 0.12).toFixed(2)))}
                  className="p-1 text-slate-400 hover:text-slate-100 border-l border-slate-800"
                  title="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={resetView}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-sm border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-100 text-[10px] font-bold uppercase tracking-wider"
                title="Reset camera angle & zoom"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Valence Electron (Z_v) & Hume-Rothery Zone Contact Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 rounded border border-slate-800/80 bg-[#0A101E]/85">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Valence Z_v / Primitive Cell:
              </span>
              <div className="inline-flex rounded-sm border border-slate-800 bg-[#050811] p-0.5">
                {[1, 2, 3, 4].map((zv) => (
                  <button
                    key={zv}
                    type="button"
                    onClick={() => setValenceElectrons(zv)}
                    className={`px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold transition-colors ${
                      valenceElectrons === zv
                        ? 'bg-pink-500/20 text-pink-300 border border-pink-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {zv}e⁻
                  </button>
                ))}
              </div>
              <span className="text-[10.5px] font-mono tabular-nums text-slate-400">
                k_F = <strong className="text-pink-300">{metrics.kFermiInvA.toFixed(3)} Å⁻¹</strong> ·
                r_BZ(min) ≈ <strong className="text-emerald-300">{minBzFaceK.toFixed(3)} Å⁻¹</strong>
              </span>
            </div>

            <div className="flex items-center gap-2 text-[10px] font-mono">
              <Sparkles
                className={`w-3.5 h-3.5 ${
                  fermiContactsZone ? 'text-amber-400' : 'text-emerald-400'
                }`}
              />
              <span className={fermiContactsZone ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
                {fermiContactsZone
                  ? 'Fermi Surface Crosses 1st BZ Boundary (Zone-Neck / 2nd-Zone Spillover)'
                  : 'Fermi Sphere Contained Inside 1st Brillouin Zone'}
              </span>
            </div>
          </div>

          {/* 3D Interactive Polyhedron Viewport(s) */}
          <div className={`grid gap-3 ${viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
            {(viewMode === 'split' || viewMode === 'ws') && (
              <InteractivePolyhedronCanvas
                mesh={spec.realPoly}
                mode="ws"
                rotX={rotX}
                rotY={rotY}
                zoom={zoom}
                onDragDelta={handleDragDelta}
                showFaces={showFaces}
                showVectors={showVectors}
                showFermiSphere={showFermiSphere}
                fermiRadius={metrics.kFermiNormalizedRadius}
                showIbzPath={false}
                selectedKPoint={null}
                pathProgress={pathProgress}
                accentLabel="Wigner–Seitz Primitive Cell (Real Space)"
                subLabel={`V_p = ${metrics.vPrimA3.toFixed(2)} Å³ · r_WS = ${metrics.rWsA.toFixed(2)} Å`}
                compact={viewMode === 'split'}
              />
            )}

            {(viewMode === 'split' || viewMode === 'bz') && (
              <InteractivePolyhedronCanvas
                mesh={spec.bzPoly}
                mode="bz"
                rotX={rotX}
                rotY={rotY}
                zoom={zoom}
                onDragDelta={handleDragDelta}
                showFaces={showFaces}
                showVectors={showVectors}
                showFermiSphere={showFermiSphere}
                fermiRadius={metrics.kFermiNormalizedRadius}
                kPoints={spec.kPoints}
                ibzPath={spec.ibzPath}
                showIbzPath={showIbzPath}
                selectedKPoint={selectedKPoint}
                onSelectKPoint={(sym) => {
                  setSelectedKPoint(sym);
                  const tk = bandData.tickPositions.find((t) => t.symbol === sym);
                  if (tk) {
                    setAutoRotate(false);
                    setPathProgress(tk.s);
                  }
                }}
                pathProgress={pathProgress}
                accentLabel="1st Brillouin Zone (Reciprocal k-Space)"
                subLabel={`V_BZ = ${metrics.vBzInvA3.toFixed(2)} Å⁻³ · ${spec.ibzPath.join('–')}`}
                compact={viewMode === 'split'}
              />
            )}
          </div>

          {/* Live Synchronized Empty-Lattice Electronic Band Structure E(k) */}
          <EmptyLatticeBandPlot
            bandData={bandData}
            eFermiEv={metrics.eFermiEv}
            valenceElectrons={valenceElectrons}
            pathProgress={pathProgress}
            onScrubProgress={(s) => {
              setAutoRotate(false);
              setPathProgress(s);
            }}
            onSelectSymbol={(sym, s) => {
              setAutoRotate(false);
              setSelectedKPoint(sym);
              setPathProgress(s);
            }}
          />

          {/* Reciprocal Duality & Physical Note */}
          <div className="px-3.5 py-2.5 rounded border border-slate-800/80 bg-[#0A101E]/70 flex flex-col md:flex-row md:items-center justify-between gap-2 text-[11px]">
            <p className="text-slate-300 leading-relaxed">
              <strong className="text-emerald-300 font-bold uppercase tracking-wider text-[10px] mr-1.5">
                Reciprocal Duality:
              </strong>
              {spec.dualityNote}
            </p>
            <span className="shrink-0 font-mono text-[10px] text-slate-400">
              Drag 3D to orbit · Hover facet for {'{hkl}'} · Scrub E(k) plot
            </span>
          </div>

          {/* Quantitative Metrology Telemetry Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <div className="p-2.5 rounded border border-slate-800/90 bg-[#090E1B]">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                Primitive Vol V_p
              </div>
              <div className="text-[13px] font-mono tabular-nums font-bold text-sky-300 mt-0.5">
                {metrics.vPrimA3.toFixed(2)} Å³
              </div>
              <div className="text-[9.5px] font-mono tabular-nums text-slate-500">
                V_conv / {Z} ({metrics.vConvA3.toFixed(1)} Å³)
              </div>
            </div>

            <div className="p-2.5 rounded border border-slate-800/90 bg-[#090E1B]">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                1st BZ Vol (2π)³/V_p
              </div>
              <div className="text-[13px] font-mono tabular-nums font-bold text-emerald-300 mt-0.5">
                {metrics.vBzInvA3.toFixed(3)} Å⁻³
              </div>
              <div className="text-[9.5px] font-mono tabular-nums text-slate-500">
                248.05 / V_p
              </div>
            </div>

            <div className="p-2.5 rounded border border-slate-800/90 bg-[#090E1B]">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                Reciprocal Axes
              </div>
              <div className="text-[11px] font-mono tabular-nums font-bold text-cyan-300 mt-0.5">
                {metrics.aStar.toFixed(2)} · {metrics.bStar.toFixed(2)} · {metrics.cStar.toFixed(2)}
              </div>
              <div className="text-[9.5px] font-mono text-slate-500">
                a*, b*, c* (Å⁻¹)
              </div>
            </div>

            <div className="p-2.5 rounded border border-slate-800/90 bg-[#090E1B]">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                Wigner–Seitz r_WS
              </div>
              <div className="text-[13px] font-mono tabular-nums font-bold text-indigo-300 mt-0.5">
                {metrics.rWsA.toFixed(3)} Å
              </div>
              <div className="text-[9.5px] font-mono text-slate-500">
                (3 V_p / 4π)^(1/3)
              </div>
            </div>

            <div className="p-2.5 rounded border border-slate-800/90 bg-[#090E1B]">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                Fermi Level (Z_v={valenceElectrons})
              </div>
              <div className="text-[13px] font-mono tabular-nums font-bold text-pink-300 mt-0.5">
                {metrics.eFermiEv.toFixed(2)} eV
              </div>
              <div className="text-[9.5px] font-mono tabular-nums text-slate-500">
                k_F = {metrics.kFermiInvA.toFixed(3)} Å⁻¹
              </div>
            </div>

            <div className="p-2.5 rounded border border-slate-800/90 bg-[#090E1B]">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                Packing · CN
              </div>
              <div className="text-[13px] font-mono tabular-nums font-bold text-amber-300 mt-0.5">
                {maxApf}
              </div>
              <div className="text-[9.5px] font-mono text-slate-500">
                Coord. CN = {coordinationNumber}
              </div>
            </div>
          </div>

          {/* Interactive High-Symmetry k-Point Inspector (Exact 3D Metric Tensor G*) */}
          <div className="rounded border border-slate-800/90 bg-[#090E1B] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-300">
                High-Symmetry k-Points &amp; Bragg Zone Boundaries (Exact G* Tensor)
              </div>
              <div className="text-[10px] font-mono text-amber-300">
                IBZ Path: {spec.ibzPath.join(' → ')}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {spec.kPoints.map((kp) => {
                const active = activeKpObj?.symbol === kp.symbol;
                return (
                  <button
                    key={kp.symbol}
                    type="button"
                    onClick={() => {
                      setSelectedKPoint(kp.symbol);
                      const tk = bandData.tickPositions.find((t) => t.symbol === kp.symbol);
                      if (tk) {
                        setAutoRotate(false);
                        setPathProgress(tk.s);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-sm border text-[11px] font-mono font-bold transition-colors ${
                      active
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                        : 'border-slate-800 bg-[#050811] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {kp.symbol}{' '}
                    <span className="text-[9.5px] opacity-75 font-normal">{kp.fracLabel}</span>
                  </button>
                );
              })}
            </div>

            {activeKpObj && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2.5 border-t border-slate-800/80 text-[11px]">
                <div>
                  <span className="text-[9.5px] uppercase tracking-wider text-slate-500 font-bold block">
                    Active Wavevector k
                  </span>
                  <span className="font-mono tabular-nums font-bold text-slate-100">
                    {activeKpObj.symbol} {activeKpObj.fracLabel}
                  </span>
                  <span className="block font-mono tabular-nums text-[10.5px] text-emerald-300 mt-0.5">
                    |k| = √(kᵀ G* k) = {activeKMag.toFixed(4)} Å⁻¹
                  </span>
                </div>
                <div>
                  <span className="text-[9.5px] uppercase tracking-wider text-slate-500 font-bold block">
                    Bragg Condition (k · G = ½|G|²)
                  </span>
                  <span className="font-mono tabular-nums text-sky-300 font-semibold">
                    {activeBraggD
                      ? `d = π / |k| = ${activeBraggD.toFixed(3)} Å`
                      : 'Zone Origin (|k| = 0, q = 0)'}
                  </span>
                  <span className="block font-mono tabular-nums text-[10px] text-slate-400 mt-0.5">
                    {activeKMag > 1e-4
                      ? `E_free = ${(3.80998212 * activeKMag * activeKMag).toFixed(2)} eV`
                      : 'Standing-wave reference Γ'}
                  </span>
                </div>
                <div>
                  <span className="text-[9.5px] uppercase tracking-wider text-slate-500 font-bold block">
                    Crystallographic Role
                  </span>
                  <span className="text-slate-300 leading-snug block">{activeKpObj.role}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
