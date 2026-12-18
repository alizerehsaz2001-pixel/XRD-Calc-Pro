import React, { useMemo, useRef, useState } from 'react';
import { UserCustomMaterial } from './CustomMaterialContext';

/**
 * Renders chemical formulas with clean typographic subscripts (e.g., La0.8Sr0.2MnO3 -> La₀.₈Sr₀.₂MnO₃).
 */
export const FormattedFormula: React.FC<{ formula: string; className?: string }> = ({
  formula,
  className = '',
}) => {
  const parts = useMemo(() => {
    const tokens: Array<{ text: string; isSub: boolean }> = [];
    const regex = /([A-Za-z()[\]]+)|([0-9]+(?:\.[0-9]+)?)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(formula)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ text: formula.slice(lastIndex, match.index), isSub: false });
      }
      if (match[1]) {
        tokens.push({ text: match[1], isSub: false });
      } else if (match[2]) {
        tokens.push({ text: match[2], isSub: true });
      }
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < formula.length) {
      tokens.push({ text: formula.slice(lastIndex), isSub: false });
    }
    return tokens;
  }, [formula]);

  return (
    <span className={className}>
      {parts.map((tok, i) =>
        tok.isSub ? (
          <sub key={i} className="text-[0.74em] leading-none align-baseline relative top-[0.22em]">
            {tok.text}
          </sub>
        ) : (
          <span key={i}>{tok.text}</span>
        )
      )}
    </span>
  );
};

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Computes exact Cartesian basis vectors a, b, c from general triclinic unit cell parameters.
 */
function computeCrystalBasis(lattice: UserCustomMaterial['lattice']): {
  va: Vec3;
  vb: Vec3;
  vc: Vec3;
} {
  const a = Math.max(0.5, lattice.a || 4);
  const b = Math.max(0.5, lattice.b || 4);
  const c = Math.max(0.5, lattice.c || 4);
  const ar = ((lattice.alpha || 90) * Math.PI) / 180;
  const br = ((lattice.beta || 90) * Math.PI) / 180;
  const gr = ((lattice.gamma || 90) * Math.PI) / 180;

  const ca = Math.cos(ar);
  const cb = Math.cos(br);
  const cg = Math.cos(gr);
  const sg = Math.max(1e-4, Math.sin(gr));

  const va: Vec3 = { x: a, y: 0, z: 0 };
  const vb: Vec3 = { x: b * cg, y: b * sg, z: 0 };
  const cx = c * cb;
  const cy = (c * (ca - cb * cg)) / sg;
  const cz = Math.sqrt(Math.max(1e-4, c * c - cx * cx - cy * cy));
  const vc: Vec3 = { x: cx, y: cy, z: cz };

  return { va, vb, vc };
}

function fracToCart(u: number, v: number, w: number, va: Vec3, vb: Vec3, vc: Vec3): Vec3 {
  return {
    x: u * va.x + v * vb.x + w * vc.x,
    y: u * va.y + v * vb.y + w * vc.y,
    z: u * va.z + v * vb.z + w * vc.z,
  };
}

/**
 * Computes exact convex polygon intersection of Miller plane (h*u + k*v + l*w = dPlane)
 * with the unit cube [0,1]^3 in fractional coordinates.
 */
function computeMillerPlanePolygon(h: number, k: number, l: number): Array<[number, number, number]> {
  if (h === 0 && k === 0 && l === 0) return [];
  // Choose a representative plane slice passing cleanly inside [0,1]^3
  const dPlane =
    (h > 0 ? 1 : 0) + (k > 0 ? 1 : 0) + (l > 0 ? 1 : 0) === 0
      ? -1
      : h === 0 || k === 0 || l === 0
      ? Math.max(Math.abs(h), Math.abs(k), Math.abs(l)) === 1
        ? 0.5
        : 1
      : 1;

  const edges: Array<[[number, number, number], [number, number, number]]> = [
    [[0, 0, 0], [1, 0, 0]],
    [[0, 1, 0], [1, 1, 0]],
    [[0, 0, 1], [1, 0, 1]],
    [[0, 1, 1], [1, 1, 1]],
    [[0, 0, 0], [0, 1, 0]],
    [[1, 0, 0], [1, 1, 0]],
    [[0, 0, 1], [0, 1, 1]],
    [[1, 0, 1], [1, 1, 1]],
    [[0, 0, 0], [0, 0, 1]],
    [[1, 0, 0], [1, 0, 1]],
    [[0, 1, 0], [0, 1, 1]],
    [[1, 1, 0], [1, 1, 1]],
  ];

  const pts: Array<[number, number, number]> = [];
  for (const [p0, p1] of edges) {
    const f0 = h * p0[0] + k * p0[1] + l * p0[2] - dPlane;
    const f1 = h * p1[0] + k * p1[1] + l * p1[2] - dPlane;
    if (Math.abs(f0) < 1e-6 && Math.abs(f1) < 1e-6) {
      pts.push(p0, p1);
    } else if (Math.abs(f0) < 1e-6) {
      pts.push(p0);
    } else if (Math.abs(f1) < 1e-6) {
      pts.push(p1);
    } else if (f0 * f1 < 0) {
      const t = f0 / (f0 - f1);
      pts.push([
        p0[0] + t * (p1[0] - p0[0]),
        p0[1] + t * (p1[1] - p0[1]),
        p0[2] + t * (p1[2] - p0[2]),
      ]);
    }
  }

  // Deduplicate vertices
  const unique: Array<[number, number, number]> = [];
  for (const pt of pts) {
    if (
      !unique.some(
        (u) =>
          Math.abs(u[0] - pt[0]) < 1e-4 &&
          Math.abs(u[1] - pt[1]) < 1e-4 &&
          Math.abs(u[2] - pt[2]) < 1e-4
      )
    ) {
      unique.push(pt);
    }
  }
  if (unique.length < 3) return [];

  // Sort cyclically in the plane
  const cx = unique.reduce((s, p) => s + p[0], 0) / unique.length;
  const cy = unique.reduce((s, p) => s + p[1], 0) / unique.length;
  const cz = unique.reduce((s, p) => s + p[2], 0) / unique.length;

  const nLen = Math.hypot(h, k, l) || 1;
  const nx = h / nLen;
  const ny = k / nLen;
  const nz = l / nLen;

  // Orthonormal tangent basis (uAxis, vAxis) perpendicular to plane normal
  const ref: Vec3 = Math.abs(nx) < 0.8 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const ux0 = ref.y * nz - ref.z * ny;
  const uy0 = ref.z * nx - ref.x * nz;
  const uz0 = ref.x * ny - ref.y * nx;
  const uLen = Math.hypot(ux0, uy0, uz0) || 1;
  const uAxis = { x: ux0 / uLen, y: uy0 / uLen, z: uz0 / uLen };
  const vAxis = {
    x: ny * uAxis.z - nz * uAxis.y,
    y: nz * uAxis.x - nx * uAxis.z,
    z: nx * uAxis.y - ny * uAxis.x,
  };

  unique.sort((a, b) => {
    const da = { x: a[0] - cx, y: a[1] - cy, z: a[2] - cz };
    const db = { x: b[0] - cx, y: b[1] - cy, z: b[2] - cz };
    const angA = Math.atan2(
      da.x * vAxis.x + da.y * vAxis.y + da.z * vAxis.z,
      da.x * uAxis.x + da.y * uAxis.y + da.z * uAxis.z
    );
    const angB = Math.atan2(
      db.x * vAxis.x + db.y * vAxis.y + db.z * vAxis.z,
      db.x * uAxis.x + db.y * uAxis.y + db.z * uAxis.z
    );
    return angA - angB;
  });

  return unique;
}

export interface UnitCellProjectionGraphicProps {
  material: UserCustomMaterial;
  size?: number;
  interactive?: boolean;
  yawDeg?: number;
  pitchDeg?: number;
  onRotateChange?: (yaw: number, pitch: number) => void;
  millerPlane?: { h: number; k: number; l: number } | null;
  showAxes?: boolean;
  className?: string;
}

/**
 * Exact 3D orthographic crystallographic unit-cell renderer (supports all 7 crystal systems,
 * all 5 Bravais centerings P/I/F/C/R, Amorphous SRO cluster mode, Miller plane slicing, and pointer drag rotation).
 */
export const UnitCellProjectionGraphic: React.FC<UnitCellProjectionGraphicProps> = ({
  material,
  size = 96,
  interactive = false,
  yawDeg: controlledYaw,
  pitchDeg: controlledPitch,
  onRotateChange,
  millerPlane = null,
  showAxes = true,
  className = '',
}) => {
  const [internalRot, setInternalRot] = useState({ yaw: 34, pitch: 22 });
  const dragRef = useRef<{ active: boolean; x: number; y: number; yaw: number; pitch: number }>({
    active: false,
    x: 0,
    y: 0,
    yaw: 34,
    pitch: 22,
  });

  const yaw = controlledYaw ?? internalRot.yaw;
  const pitch = controlledPitch ?? internalRot.pitch;
  const uid = useMemo(
    () => `uc_${material.id.replace(/[^a-zA-Z0-9]/g, '')}_${Math.round(size)}`,
    [material.id, size]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { active: true, x: e.clientX, y: e.clientY, yaw, pitch };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive || !dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    const nextYaw = dragRef.current.yaw + dx * 0.65;
    const nextPitch = Math.max(-75, Math.min(75, dragRef.current.pitch + dy * 0.55));
    if (onRotateChange) {
      onRotateChange(nextYaw, nextPitch);
    } else {
      setInternalRot({ yaw: nextYaw, pitch: nextPitch });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  const scene = useMemo(() => {
    const viewBox = 120;
    const cx = viewBox / 2;
    const cy = viewBox / 2 + 2;

    if (material.crystalSystem === 'Amorphous') {
      const rings = [18, 32, 44];
      const nodes = Array.from({ length: 14 }, (_, idx) => {
        const ang = idx * 2.39996 + (yaw * Math.PI) / 180;
        const rad = 12 + ((idx * 17) % 30);
        return {
          x: cx + Math.cos(ang) * rad,
          y: cy + Math.sin(ang) * rad * 0.85,
          r: idx % 3 === 0 ? 3.8 : 2.6,
          role: idx % 3 === 0 ? 'center' : 'corner',
        };
      });
      return { isAmorphous: true as const, rings, nodes, viewBox, cx, cy };
    }

    const { va, vb, vc } = computeCrystalBasis(material.lattice);
    const center = fracToCart(0.5, 0.5, 0.5, va, vb, vc);

    const cornersFrac: Array<[number, number, number]> = [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ];

    const cornersCart = cornersFrac.map(([u, v, w]) => {
      const p = fracToCart(u, v, w, va, vb, vc);
      return { x: p.x - center.x, y: p.y - center.y, z: p.z - center.z };
    });

    const maxRadius = Math.max(
      1e-3,
      ...cornersCart.map((p) => Math.hypot(p.x, p.y, p.z))
    );
    const scale = 42 / maxRadius;

    const yr = (yaw * Math.PI) / 180;
    const pr = (pitch * Math.PI) / 180;
    const cyaw = Math.cos(yr);
    const syaw = Math.sin(yr);
    const cpitch = Math.cos(pr);
    const spitch = Math.sin(pr);

    // Project crystallographic coordinates (z is up, x-y horizontal plane)
    const project = (p: Vec3) => {
      const x1 = p.x * cyaw - p.y * syaw;
      const y1 = p.x * syaw + p.y * cyaw;
      const z1 = p.z;

      const sx = cx + x1 * scale;
      const sy = cy - (z1 * cpitch - y1 * spitch) * scale;
      const depth = y1 * cpitch + z1 * spitch;
      return { sx, sy, depth };
    };

    const projectFrac = (u: number, v: number, w: number) => {
      const p = fracToCart(u, v, w, va, vb, vc);
      return project({ x: p.x - center.x, y: p.y - center.y, z: p.z - center.z });
    };

    const projCorners = cornersCart.map(project);

    const edgeIndices: Array<[number, number]> = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 4],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ];

    // Identify the deepest (rear-most) vertex so edges incident to it render dashed
    let backVertexIdx = 0;
    let minDepth = Infinity;
    projCorners.forEach((pc, idx) => {
      if (pc.depth < minDepth) {
        minDepth = pc.depth;
        backVertexIdx = idx;
      }
    });

    const edges = edgeIndices.map(([i, j]) => ({
      x1: projCorners[i].sx,
      y1: projCorners[i].sy,
      x2: projCorners[j].sx,
      y2: projCorners[j].sy,
      isBack: i === backVertexIdx || j === backVertexIdx,
      avgDepth: (projCorners[i].depth + projCorners[j].depth) / 2,
    }));

    // Translucent crystal faces sorted back-to-front
    const faceDefs: Array<[number, number, number, number]> = [
      [0, 1, 2, 3],
      [4, 5, 6, 7],
      [0, 1, 5, 4],
      [2, 3, 7, 6],
      [1, 2, 6, 5],
      [0, 3, 7, 4],
    ];
    const faces = faceDefs
      .map((idxs) => ({
        points: idxs.map((i) => `${projCorners[i].sx.toFixed(1)},${projCorners[i].sy.toFixed(1)}`).join(' '),
        depth: idxs.reduce((s, i) => s + projCorners[i].depth, 0) / 4,
      }))
      .sort((a, b) => a.depth - b.depth);

    // Lattice site atoms according to Bravais centering
    const sites: Array<{ u: number; v: number; w: number; role: 'corner' | 'body' | 'face' }> =
      cornersFrac.map(([u, v, w]) => ({ u, v, w, role: 'corner' }));

    if (material.centering === 'I') {
      sites.push({ u: 0.5, v: 0.5, w: 0.5, role: 'body' });
    } else if (material.centering === 'F') {
      sites.push(
        { u: 0.5, v: 0.5, w: 0, role: 'face' },
        { u: 0.5, v: 0.5, w: 1, role: 'face' },
        { u: 0.5, v: 0, w: 0.5, role: 'face' },
        { u: 0.5, v: 1, w: 0.5, role: 'face' },
        { u: 0, v: 0.5, w: 0.5, role: 'face' },
        { u: 1, v: 0.5, w: 0.5, role: 'face' }
      );
    } else if (material.centering === 'C') {
      sites.push(
        { u: 0.5, v: 0.5, w: 0, role: 'face' },
        { u: 0.5, v: 0.5, w: 1, role: 'face' }
      );
    } else if (material.centering === 'R') {
      sites.push(
        { u: 2 / 3, v: 1 / 3, w: 1 / 3, role: 'body' },
        { u: 1 / 3, v: 2 / 3, w: 2 / 3, role: 'body' }
      );
    }

    const projectedSites = sites
      .map((s) => {
        const prj = projectFrac(s.u, s.v, s.w);
        return { ...s, ...prj };
      })
      .sort((a, b) => a.depth - b.depth);

    // Axis vectors from origin (0,0,0)
    const origin = projCorners[0];
    const axes = [
      { label: 'a', to: projCorners[1], color: '#f43f5e' },
      { label: 'b', to: projCorners[3], color: '#10b981' },
      { label: 'c', to: projCorners[4], color: '#06b6d4' },
    ];

    // Optional Miller (hkl) Bragg plane polygon
    let planePolyPoints: string | null = null;
    if (millerPlane && (millerPlane.h !== 0 || millerPlane.k !== 0 || millerPlane.l !== 0)) {
      const polyFrac = computeMillerPlanePolygon(millerPlane.h, millerPlane.k, millerPlane.l);
      if (polyFrac.length >= 3) {
        planePolyPoints = polyFrac
          .map(([u, v, w]) => {
            const pt = projectFrac(u, v, w);
            return `${pt.sx.toFixed(1)},${pt.sy.toFixed(1)}`;
          })
          .join(' ');
      }
    }

    return {
      isAmorphous: false as const,
      viewBox,
      edges,
      faces,
      projectedSites,
      origin,
      axes,
      planePolyPoints,
    };
  }, [material.crystalSystem, material.centering, material.lattice, yaw, pitch, millerPlane]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${scene.viewBox} ${scene.viewBox}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`select-none ${interactive ? 'cursor-grab active:cursor-grabbing touch-none' : ''} ${className}`}
      role="img"
      aria-label={`${material.crystalSystem} (${material.centering}) unit cell projection for ${material.name}`}
    >
      <defs>
        <radialGradient id={`${uid}_corner`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="45%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#0e7490" />
        </radialGradient>
        <radialGradient id={`${uid}_body`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </radialGradient>
        <radialGradient id={`${uid}_face`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#d1fae5" />
          <stop offset="45%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </radialGradient>
        <pattern id={`${uid}_grid`} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M 12 0 L 0 0 0 12" fill="none" stroke="rgba(148,163,184,0.09)" strokeWidth="0.6" />
        </pattern>
      </defs>

      {/* Precision calibration grid plate */}
      <rect x="0" y="0" width={scene.viewBox} height={scene.viewBox} fill={`url(#${uid}_grid)`} />

      {scene.isAmorphous ? (
        <g>
          {scene.rings.map((r, i) => (
            <circle
              key={i}
              cx={scene.cx}
              cy={scene.cy}
              r={r}
              fill="none"
              stroke={i === 0 ? 'rgba(6,182,212,0.45)' : 'rgba(148,163,184,0.22)'}
              strokeWidth={i === 0 ? '1.1' : '0.8'}
              strokeDasharray={i === 0 ? undefined : '2.5 2.5'}
            />
          ))}
          {scene.nodes.map((n, i) => (
            <circle
              key={i}
              cx={n.x}
              cy={n.y}
              r={n.r}
              fill={n.role === 'center' ? `url(#${uid}_body)` : `url(#${uid}_corner)`}
            />
          ))}
        </g>
      ) : (
        <g>
          {/* Subtle facet volume shading */}
          {scene.faces.slice(0, 3).map((f, idx) => (
            <polygon
              key={`f_${idx}`}
              points={f.points}
              fill="rgba(6, 182, 212, 0.05)"
              stroke="none"
            />
          ))}

          {/* Back edges (dashed) */}
          {scene.edges
            .filter((e) => e.isBack)
            .map((e, idx) => (
              <line
                key={`be_${idx}`}
                x1={e.x1}
                y1={e.y1}
                x2={e.x2}
                y2={e.y2}
                stroke="rgba(148, 163, 184, 0.35)"
                strokeWidth="0.95"
                strokeDasharray="2.4 2.4"
              />
            ))}

          {/* Optional Miller (hkl) Bragg plane slice */}
          {scene.planePolyPoints && (
            <polygon
              points={scene.planePolyPoints}
              fill="rgba(245, 158, 11, 0.24)"
              stroke="#f59e0b"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
          )}

          {/* Front crystal lattice edges */}
          {scene.edges
            .filter((e) => !e.isBack)
            .map((e, idx) => (
              <line
                key={`fe_${idx}`}
                x1={e.x1}
                y1={e.y1}
                x2={e.x2}
                y2={e.y2}
                stroke="rgba(56, 189, 248, 0.72)"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
            ))}

          {/* Crystallographic axis vectors from origin */}
          {showAxes &&
            scene.axes.map((ax) => {
              const dx = ax.to.sx - scene.origin.sx;
              const dy = ax.to.sy - scene.origin.sy;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;
              const tipX = scene.origin.sx + dx * 0.44;
              const tipY = scene.origin.sy + dy * 0.44;
              const lblX = scene.origin.sx + dx * 0.56 + uy * 3;
              const lblY = scene.origin.sy + dy * 0.56 - ux * 3 + 2.5;
              return (
                <g key={ax.label}>
                  <line
                    x1={scene.origin.sx}
                    y1={scene.origin.sy}
                    x2={tipX}
                    y2={tipY}
                    stroke={ax.color}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <text
                    x={lblX}
                    y={lblY}
                    fontSize="8.5"
                    fontFamily="monospace"
                    fontWeight="700"
                    fill={ax.color}
                    textAnchor="middle"
                  >
                    {ax.label}
                  </text>
                </g>
              );
            })}

          {/* Depth-sorted Bravais lattice nodes */}
          {scene.projectedSites.map((s, idx) => {
            const radius =
              s.role === 'body' ? 4.4 : s.role === 'face' ? 3.8 : 3.2;
            const fillId =
              s.role === 'body'
                ? `${uid}_body`
                : s.role === 'face'
                ? `${uid}_face`
                : `${uid}_corner`;
            return (
              <circle
                key={`site_${idx}`}
                cx={s.sx}
                cy={s.sy}
                r={radius}
                fill={`url(#${fillId})`}
                stroke="rgba(7, 10, 18, 0.75)"
                strokeWidth="0.65"
              />
            );
          })}
        </g>
      )}
    </svg>
  );
};

/**
 * Generates continuous Pseudo-Voigt powder diffraction intensity curve over [min2Theta, max2Theta].
 */
function buildPseudoVoigtProfile(
  peaks: UserCustomMaterial['peaks'],
  etaMix: number,
  min2Theta: number,
  max2Theta: number,
  numSamples: number
): Array<{ twoTheta: number; intensity: number }> {
  const eta = Math.max(0, Math.min(1, etaMix || 0.45));
  const step = (max2Theta - min2Theta) / (numSamples - 1);
  const raw = new Array<number>(numSamples).fill(0);

  for (let pIdx = 0; pIdx < peaks.length; pIdx++) {
    const pk = peaks[pIdx];
    const fwhm = Math.max(0.22, Math.min(6.0, pk.fwhm || 0.35));
    // Slight visual minimum width so sharp peaks remain crisp in SVG sparklines
    const visualFwhm = Math.max(0.75, fwhm * 1.45);
    const gamma = visualFwhm / 2;
    const sigma = visualFwhm / 2.35482;
    const span = visualFwhm * 5;
    const iStart = Math.max(0, Math.floor((pk.twoTheta - span - min2Theta) / step));
    const iEnd = Math.min(numSamples - 1, Math.ceil((pk.twoTheta + span - min2Theta) / step));
    for (let i = iStart; i <= iEnd; i++) {
      const ang = min2Theta + i * step;
      const d = ang - pk.twoTheta;
      const g = Math.exp(-0.5 * (d / sigma) ** 2);
      const l = 1 / (1 + (d / gamma) ** 2);
      raw[i] += pk.intensity * ((1 - eta) * g + eta * l);
    }
  }

  const maxVal = Math.max(1, ...raw);
  return raw.map((val, i) => ({
    twoTheta: min2Theta + i * step,
    intensity: (val / maxVal) * 100,
  }));
}

/**
 * Compact continuous Pseudo-Voigt powder XRD micro-profile for the Custom Material specimen card.
 */
export const MiniDiffractogramSparkline: React.FC<{
  material: UserCustomMaterial;
  className?: string;
}> = ({ material, className = '' }) => {
  const uid = useMemo(() => `xrd_mini_${material.id.replace(/[^a-zA-Z0-9]/g, '')}`, [material.id]);

  const { linePath, areaPath, ticks, labeledPeaks, minT, maxT } = useMemo(() => {
    const minTVal = 12;
    const maxTVal = 96;
    const w = 220;
    const h = 58;
    const padL = 6;
    const padR = 6;
    const padT = 13;
    const baseY = 46;
    const plotW = w - padL - padR;
    const plotH = baseY - padT;

    const profile = buildPseudoVoigtProfile(material.peaks, material.etaMix, minTVal, maxTVal, 150);
    const toX = (tt: number) => padL + ((Math.max(minTVal, Math.min(maxTVal, tt)) - minTVal) / (maxTVal - minTVal)) * plotW;
    const toY = (inten: number) => baseY - (inten / 100) * plotH;

    const linePts = profile.map((pt, i) => `${i === 0 ? 'M' : 'L'}${toX(pt.twoTheta).toFixed(1)},${toY(pt.intensity).toFixed(1)}`).join(' ');
    const areaPts = `${linePts} L${toX(maxTVal).toFixed(1)},${baseY} L${toX(minTVal).toFixed(1)},${baseY} Z`;

    const tickMarks = material.peaks
      .filter((pk) => pk.twoTheta >= minTVal && pk.twoTheta <= maxTVal)
      .map((pk) => ({
        x: toX(pk.twoTheta),
        yTop: toY(pk.intensity),
        label: `(${pk.h}${pk.k}${pk.l})`,
        intensity: pk.intensity,
      }));

    // De-collide top 3 strongest reflection labels
    const topByInt = [...tickMarks].sort((a, b) => b.intensity - a.intensity);
    const chosen: typeof tickMarks = [];
    for (const cand of topByInt) {
      if (chosen.length >= 3) break;
      if (!chosen.some((c) => Math.abs(c.x - cand.x) < 28)) {
        chosen.push(cand);
      }
    }

    return {
      linePath: linePts,
      areaPath: areaPts,
      ticks: tickMarks,
      labeledPeaks: chosen,
      minT: minTVal,
      maxT: maxTVal,
    };
  }, [material.peaks, material.etaMix]);

  return (
    <svg
      viewBox="0 0 220 58"
      className={`w-full h-14 block ${className}`}
      role="img"
      aria-label={`Synthetic powder XRD profile for ${material.name}`}
    >
      <defs>
        <linearGradient id={`${uid}_fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Subtle angular reference ticks */}
      {[20, 40, 60, 80].map((deg) => {
        const x = 6 + ((deg - minT) / (maxT - minT)) * 208;
        return (
          <g key={deg}>
            <line x1={x} y1="6" x2={x} y2="46" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
            <text x={x} y="56" fontSize="6.8" fontFamily="monospace" fill="#64748b" textAnchor="middle">
              {deg}°
            </text>
          </g>
        );
      })}

      {/* Baseline */}
      <line x1="6" y1="46" x2="214" y2="46" stroke="rgba(148,163,184,0.3)" strokeWidth="0.8" />

      {/* Continuous Pseudo-Voigt envelope */}
      <path d={areaPath} fill={`url(#${uid}_fill)`} />
      <path d={linePath} fill="none" stroke="#22d3ee" strokeWidth="1.45" strokeLinejoin="round" />

      {/* Bragg tick marks below baseline */}
      {ticks.map((tk, i) => (
        <line key={i} x1={tk.x} y1="47.5" x2={tk.x} y2="50.5" stroke="#f59e0b" strokeWidth="1.1" />
      ))}

      {/* De-collided top-3 (hkl) labels */}
      {labeledPeaks.map((pk, i) => (
        <text
          key={i}
          x={Math.max(18, Math.min(202, pk.x))}
          y={Math.max(8, pk.yTop - 3)}
          fontSize="6.8"
          fontFamily="monospace"
          fontWeight="600"
          fill="#cbd5e1"
          textAnchor="middle"
        >
          {pk.label}
        </text>
      ))}
    </svg>
  );
};

/**
 * Interactive full-size continuous Pseudo-Voigt + Bragg stick powder diffractogram
 * with crosshair coordinate HUD for the Custom Material Studio modal.
 */
export const InteractiveDiffractogramViewport: React.FC<{
  material: UserCustomMaterial;
  selectedPeakIdx?: number | null;
  onSelectPeak?: (idx: number) => void;
}> = ({ material, selectedPeakIdx = null, onSelectPeak }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [cursorAngle, setCursorAngle] = useState<number | null>(null);

  const minT = 10;
  const maxT = 120;
  const w = 560;
  const h = 156;
  const padL = 34;
  const padR = 14;
  const padT = 18;
  const baseY = 128;
  const plotW = w - padL - padR;
  const plotH = baseY - padT;

  const toX = (tt: number) => padL + ((Math.max(minT, Math.min(maxT, tt)) - minT) / (maxT - minT)) * plotW;
  const toY = (inten: number) => baseY - (Math.max(0, Math.min(100, inten)) / 100) * plotH;

  const { linePath, areaPath, labeledPeaks } = useMemo(() => {
    const profile = buildPseudoVoigtProfile(material.peaks, material.etaMix, minT, maxT, 280);
    const lPts = profile
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${toX(pt.twoTheta).toFixed(1)},${toY(pt.intensity).toFixed(1)}`)
      .join(' ');
    const aPts = `${lPts} L${toX(maxT).toFixed(1)},${baseY} L${toX(minT).toFixed(1)},${baseY} Z`;

    const sorted = material.peaks
      .map((pk, idx) => ({ pk, idx, x: toX(pk.twoTheta), y: toY(pk.intensity) }))
      .sort((a, b) => b.pk.intensity - a.pk.intensity);

    const chosen: typeof sorted = [];
    for (const item of sorted) {
      if (chosen.length >= 6) break;
      if (!chosen.some((c) => Math.abs(c.x - item.x) < 34)) {
        chosen.push(item);
      }
    }
    return { linePath: lPts, areaPath: aPts, labeledPeaks: chosen };
  }, [material.peaks, material.etaMix]);

  const activeIdx = hoverIdx ?? selectedPeakIdx;
  const activePeak = activeIdx !== null && material.peaks[activeIdx] ? material.peaks[activeIdx] : null;
  const activeD = activePeak
    ? activePeak.dSpacing ??
      material.wavelength / (2 * Math.sin(((activePeak.twoTheta / 2) * Math.PI) / 180))
    : cursorAngle !== null
    ? material.wavelength / (2 * Math.sin(((cursorAngle / 2) * Math.PI) / 180))
    : null;
  const activeQ = activeD && activeD > 0 ? (2 * Math.PI) / activeD : null;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * w;
    if (svgX < padL || svgX > w - padR) {
      setCursorAngle(null);
      setHoverIdx(null);
      return;
    }
    const ang = minT + ((svgX - padL) / plotW) * (maxT - minT);
    setCursorAngle(ang);

    // Snap to nearest peak within 2.0 degrees
    let bestIdx: number | null = null;
    let bestDist = 2.0;
    material.peaks.forEach((pk, idx) => {
      const dist = Math.abs(pk.twoTheta - ang);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    setHoverIdx(bestIdx);
  };

  return (
    <div className="rounded-xl bg-[#070B14] border border-slate-800 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
        <div className="flex items-center gap-2 text-slate-300">
          <span className="font-semibold text-white">Pseudo-Voigt Powder Pattern</span>
          <span className="text-slate-500">·</span>
          <span className="text-cyan-400">λ = {material.wavelength.toFixed(4)} Å</span>
          <span className="text-slate-500">·</span>
          <span className="text-slate-400">η = {material.etaMix.toFixed(2)}</span>
        </div>

        <div className="text-slate-300 flex items-center gap-2.5">
          {activePeak ? (
            <>
              <span className="text-amber-400 font-bold">
                ({activePeak.h} {activePeak.k} {activePeak.l})
              </span>
              <span>2θ = {activePeak.twoTheta.toFixed(2)}°</span>
              <span>d = {activeD?.toFixed(4)} Å</span>
              <span>Q = {activeQ?.toFixed(3)} Å⁻¹</span>
              <span>I = {activePeak.intensity.toFixed(1)}%</span>
            </>
          ) : cursorAngle !== null && activeD !== null ? (
            <>
              <span>2θ = {cursorAngle.toFixed(2)}°</span>
              <span>d = {activeD.toFixed(4)} Å</span>
              <span>Q = {activeQ?.toFixed(3)} Å⁻¹</span>
            </>
          ) : (
            <span className="text-slate-500">Hover trace to probe (hkl), d-spacing &amp; Q</span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-40 cursor-crosshair select-none block"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          setCursorAngle(null);
          setHoverIdx(null);
        }}
        onClick={() => {
          if (hoverIdx !== null && onSelectPeak) onSelectPeak(hoverIdx);
        }}
      >
        <defs>
          <linearGradient id="xrd_modal_grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal intensity guide lines */}
        {[25, 50, 75, 100].map((lvl) => {
          const y = toY(lvl);
          return (
            <g key={lvl}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(148,163,184,0.12)" strokeWidth="0.7" />
              <text x={padL - 5} y={y + 3} fontSize="8" fontFamily="monospace" fill="#64748b" textAnchor="end">
                {lvl}
              </text>
            </g>
          );
        })}

        {/* Vertical 2theta grid */}
        {[20, 40, 60, 80, 100, 120].map((deg) => {
          const x = toX(deg);
          return (
            <g key={deg}>
              <line x1={x} y1={padT} x2={x} y2={baseY} stroke="rgba(148,163,184,0.12)" strokeWidth="0.7" />
              <text x={x} y={h - 6} fontSize="8.5" fontFamily="monospace" fill="#94a3b8" textAnchor="middle">
                {deg}°
              </text>
            </g>
          );
        })}

        {/* Baseline */}
        <line x1={padL} y1={baseY} x2={w - padR} y2={baseY} stroke="#334155" strokeWidth="1" />

        {/* Continuous Pseudo-Voigt trace */}
        <path d={areaPath} fill="url(#xrd_modal_grad)" />
        <path d={linePath} fill="none" stroke="#22d3ee" strokeWidth="1.7" strokeLinejoin="round" />

        {/* Bragg stick overlays & ticks */}
        {material.peaks.map((pk, idx) => {
          const x = toX(pk.twoTheta);
          const yTop = toY(pk.intensity);
          const isHot = idx === activeIdx;
          return (
            <g key={idx}>
              <line
                x1={x}
                y1={baseY}
                x2={x}
                y2={yTop}
                stroke={isHot ? '#f59e0b' : 'rgba(245,158,11,0.38)'}
                strokeWidth={isHot ? '2.2' : '1.1'}
                strokeDasharray={isHot ? undefined : '2 2'}
              />
              <line
                x1={x}
                y1={baseY + 2}
                x2={x}
                y2={baseY + 7}
                stroke={isHot ? '#f59e0b' : '#06b6d4'}
                strokeWidth={isHot ? '2' : '1.2'}
              />
            </g>
          );
        })}

        {/* De-collided peak indices */}
        {labeledPeaks.map(({ pk, idx, x, y }) => (
          <text
            key={idx}
            x={x}
            y={Math.max(11, y - 5)}
            fontSize="8"
            fontFamily="monospace"
            fontWeight={idx === activeIdx ? '700' : '500'}
            fill={idx === activeIdx ? '#fbbf24' : '#cbd5e1'}
            textAnchor="middle"
          >
            ({pk.h}{pk.k}{pk.l})
          </text>
        ))}

        {/* Interactive crosshair line */}
        {cursorAngle !== null && (
          <line
            x1={toX(cursorAngle)}
            y1={padT}
            x2={toX(cursorAngle)}
            y2={baseY}
            stroke="rgba(248,250,252,0.35)"
            strokeWidth="0.9"
            strokeDasharray="3 3"
          />
        )}
      </svg>
    </div>
  );
};
