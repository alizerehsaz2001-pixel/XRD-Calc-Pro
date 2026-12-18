import React, { useMemo, useState } from 'react';
import { CrystalSystem } from '../../types';
import {
  ReciprocalMetricData,
  dot,
  estimateRelativeIntensity,
  evaluateEwaldExcitation,
  getLabRecipVector,
  getSlicePlaneBasis,
  norm,
  scaleVec,
  subVec
} from './reciprocalPhysics';

export interface ReciprocalSlice2DProps {
  system: CrystalSystem;
  metricTensor: ReciprocalMetricData;
  sliceOrientation: 'hk0' | 'h0l' | '0kl' | 'hhl';
  maxIndex: number;
  parsedHKLs: [number, number, number][];
  manualProbe: [number, number, number];
  setManualProbe: React.Dispatch<React.SetStateAction<[number, number, number]>>;
  onToggleHKLNode: (h: number, k: number, l: number) => void;
  validateSelectionRule: (sys: CrystalSystem, hkl: [number, number, number]) => { status: string; reason: string };
  wavelength: number;
  beamTiltOmega: number;
  goniometerPhi: number;
  goniometerChi: number;
  excitationTolerance: number;
  showEwaldSphere: boolean;
  showLimitingSphere: boolean;
  showBrillouinZone: boolean;
  filterAllowedOnly: boolean;
}

export const ReciprocalSlice2D: React.FC<ReciprocalSlice2DProps> = ({
  system,
  metricTensor,
  sliceOrientation,
  maxIndex,
  parsedHKLs,
  manualProbe,
  setManualProbe,
  onToggleHKLNode,
  validateSelectionRule,
  wavelength,
  beamTiltOmega,
  goniometerPhi,
  goniometerChi,
  excitationTolerance,
  showEwaldSphere,
  showLimitingSphere,
  showBrillouinZone,
  filterAllowedOnly
}) => {
  const [hoveredSpot, setHoveredSpot] = useState<{
    h: number;
    k: number;
    l: number;
    dSpacing: number;
    sg: number;
    status: string;
  } | null>(null);

  const sliceBasis = useMemo(
    () => getSlicePlaneBasis(sliceOrientation, metricTensor, goniometerPhi, goniometerChi),
    [sliceOrientation, metricTensor, goniometerPhi, goniometerChi]
  );

  // Max reciprocal distance in this section so the entire grid fits cleanly inside ±150px SVG viewport
  const maxG = useMemo(() => {
    const corners: [number, number, number][] = [
      [maxIndex, maxIndex, 0],
      [maxIndex, -maxIndex, 0],
      [maxIndex, 0, maxIndex],
      [0, maxIndex, maxIndex]
    ];
    let peak = Math.max(metricTensor.aStar, metricTensor.bStar, metricTensor.cStar) * (maxIndex + 0.5);
    for (const [h, k, l] of corners) {
      const gv = getLabRecipVector(h, k, l, metricTensor, goniometerPhi, goniometerChi);
      if (gv.length > peak) peak = gv.length;
    }
    return Math.max(0.4, peak * 1.12);
  }, [maxIndex, metricTensor, goniometerPhi, goniometerChi]);

  const sFactor = 152 / maxG;

  // Compute true slice lattice grid lines + reciprocal spots
  const { spots, gridSegments, bzPolygon } = useMemo(() => {
    const spotList: {
      h: number;
      k: number;
      l: number;
      u: number;
      v: number;
      dSpacing: number;
      status: string;
      isSelected: boolean;
      isEwaldActive: boolean;
      sg: number;
      relIntensity: number;
    }[] = [];

    const gridMap = new Map<string, { u: number; v: number }>();

    const mapIndices = (i: number, j: number): [number, number, number] => {
      if (sliceOrientation === 'hk0') return [i, j, 0];
      if (sliceOrientation === 'h0l') return [i, 0, j];
      if (sliceOrientation === '0kl') return [0, i, j];
      return [i, i, j];
    };

    for (let i = -maxIndex; i <= maxIndex; i++) {
      for (let j = -maxIndex; j <= maxIndex; j++) {
        const [h, k, l] = mapIndices(i, j);
        const gVec = getLabRecipVector(h, k, l, metricTensor, goniometerPhi, goniometerChi);
        const u = dot(gVec, sliceBasis.e1);
        const v = dot(gVec, sliceBasis.e2);
        gridMap.set(`${i},${j}`, { u, v });

        const isOrigin = h === 0 && k === 0 && l === 0;
        const rule = isOrigin
          ? { status: 'Origin', reason: '' }
          : validateSelectionRule(system, [h, k, l]);

        if (filterAllowedOnly && rule.status !== 'Allowed' && !isOrigin) continue;

        const { sg } = evaluateEwaldExcitation(gVec, wavelength, beamTiltOmega);
        const isEwaldActive = showEwaldSphere && Math.abs(sg) <= excitationTolerance;
        const isSelected = parsedHKLs.some((p) => p[0] === h && p[1] === k && p[2] === l);
        const relIntensity = estimateRelativeIntensity(
          system,
          h,
          k,
          l,
          rule.status === 'Allowed',
          gVec.length
        );

        spotList.push({
          h,
          k,
          l,
          u,
          v,
          dSpacing: gVec.dSpacing,
          status: rule.status,
          isSelected,
          isEwaldActive,
          sg,
          relIntensity
        });
      }
    }

    const segments: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (let i = -maxIndex; i <= maxIndex; i++) {
      for (let j = -maxIndex; j <= maxIndex; j++) {
        const cur = gridMap.get(`${i},${j}`);
        if (!cur) continue;
        const right = gridMap.get(`${i + 1},${j}`);
        const up = gridMap.get(`${i},${j + 1}`);
        if (right) {
          segments.push({
            x1: cur.u * sFactor,
            y1: -cur.v * sFactor,
            x2: right.u * sFactor,
            y2: -right.v * sFactor
          });
        }
        if (up) {
          segments.push({
            x1: cur.u * sFactor,
            y1: -cur.v * sFactor,
            x2: up.u * sFactor,
            y2: -up.v * sFactor
          });
        }
      }
    }

    // Exact 2D Wigner-Seitz 1st Brillouin Zone Polygon in this slice plane
    let poly: { x: number; y: number }[] = [
      { x: -maxG, y: -maxG },
      { x: maxG, y: -maxG },
      { x: maxG, y: maxG },
      { x: -maxG, y: maxG }
    ];

    const halfPlaneVecs: { ux: number; uy: number; len: number }[] = [];
    for (let i = -2; i <= 2; i++) {
      for (let j = -2; j <= 2; j++) {
        if (i === 0 && j === 0) continue;
        const [h, k, l] = mapIndices(i, j);
        if (validateSelectionRule(system, [h, k, l]).status !== 'Allowed') continue;
        const gv = getLabRecipVector(h, k, l, metricTensor, goniometerPhi, goniometerChi);
        const ux = dot(gv, sliceBasis.e1);
        const uy = dot(gv, sliceBasis.e2);
        const len = Math.hypot(ux, uy);
        if (len > 1e-7) halfPlaneVecs.push({ ux, uy, len });
      }
    }
    halfPlaneVecs.sort((a, b) => a.len - b.len);

    for (const hp of halfPlaneVecs.slice(0, 16)) {
      const nx = hp.ux / hp.len;
      const ny = hp.uy / hp.len;
      const dPlane = 0.5 * hp.len;
      const nextPoly: { x: number; y: number }[] = [];
      for (let p = 0; p < poly.length; p++) {
        const cur = poly[p];
        const nxt = poly[(p + 1) % poly.length];
        const dCur = cur.x * nx + cur.y * ny - dPlane;
        const dNxt = nxt.x * nx + nxt.y * ny - dPlane;
        if (dCur <= 1e-7 && dNxt <= 1e-7) {
          nextPoly.push(nxt);
        } else if (dCur <= 1e-7 && dNxt > 1e-7) {
          const t = dCur / (dCur - dNxt);
          nextPoly.push({ x: cur.x + (nxt.x - cur.x) * t, y: cur.y + (nxt.y - cur.y) * t });
        } else if (dCur > 1e-7 && dNxt <= 1e-7) {
          const t = dCur / (dCur - dNxt);
          nextPoly.push({ x: cur.x + (nxt.x - cur.x) * t, y: cur.y + (nxt.y - cur.y) * t });
          nextPoly.push(nxt);
        }
      }
      poly = nextPoly;
      if (poly.length < 3) break;
    }

    return {
      spots: spotList,
      gridSegments: segments,
      bzPolygon: poly.map((pt) => `${(pt.x * sFactor).toFixed(2)},${(-pt.y * sFactor).toFixed(2)}`).join(' ')
    };
  }, [
    sliceOrientation,
    maxIndex,
    metricTensor,
    goniometerPhi,
    goniometerChi,
    sliceBasis,
    filterAllowedOnly,
    wavelength,
    beamTiltOmega,
    showEwaldSphere,
    excitationTolerance,
    parsedHKLs,
    system,
    validateSelectionRule,
    sFactor,
    maxG
  ]);

  // Exact 3D Ewald Sphere intersection with the 2D Slice Plane
  const ewaldIntersection = useMemo(() => {
    const { k0Mag, ewaldCenter } = evaluateEwaldExcitation(
      { x: 0, y: 0, z: 0 },
      wavelength,
      beamTiltOmega
    );
    const dPerp = dot(ewaldCenter, sliceBasis.normal);
    const rSq = k0Mag * k0Mag - dPerp * dPerp;
    if (rSq <= 0) {
      return { intersects: false, uC: 0, vC: 0, rSlice: 0, dPerp, k0Mag };
    }
    const rSlice = Math.sqrt(rSq);
    const inPlaneCenter = subVec(ewaldCenter, scaleVec(sliceBasis.normal, dPerp));
    const uC = dot(inPlaneCenter, sliceBasis.e1);
    const vC = dot(inPlaneCenter, sliceBasis.e2);
    return { intersects: true, uC, vC, rSlice, dPerp, k0Mag };
  }, [wavelength, beamTiltOmega, sliceBasis]);

  const resonantInSlice = spots.filter((s) => s.isEwaldActive && s.status === 'Allowed');

  return (
    <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
      <div className="lg:col-span-8 flex flex-col items-center">
        <svg
          viewBox="-220 -175 440 350"
          className="w-full h-[410px] bg-[#04070e] rounded-lg border border-slate-800/90 select-none"
        >
          {/* Constant d-spacing resolution rings */}
          {[4.0, 2.5, 1.5, 1.0].map((dVal) => {
            const gMag = 1 / dVal;
            const rPx = gMag * sFactor;
            if (rPx < 14 || rPx > 172) return null;
            return (
              <g key={`d-ring-${dVal}`}>
                <circle
                  cx={0}
                  cy={0}
                  r={rPx}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.14)"
                  strokeWidth={0.9}
                  strokeDasharray="3 3"
                />
                <text
                  x={4}
                  y={-rPx + 8}
                  fill="#64748b"
                  fontSize="7.5"
                  fontFamily="monospace"
                >
                  d={dVal.toFixed(1)}Å
                </text>
              </g>
            );
          })}

          {/* Limiting Sphere Circle (2/λ) */}
          {showLimitingSphere && (() => {
            const rLimPx = ewaldIntersection.k0Mag * 2 * sFactor;
            if (rLimPx > 450) return null;
            return (
              <circle
                cx={0}
                cy={0}
                r={rLimPx}
                fill="none"
                stroke="rgba(244, 63, 94, 0.35)"
                strokeWidth={1.1}
                strokeDasharray="4 3"
              />
            );
          })()}

          {/* Exact Sheared/Orthogonal Reciprocal Lattice Mesh */}
          {gridSegments.map((seg, idx) => (
            <line
              key={`seg-${idx}`}
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              stroke="rgba(148, 163, 184, 0.14)"
              strokeWidth={0.85}
            />
          ))}

          {/* Principal Axes */}
          <line x1={-205} y1={0} x2={205} y2={0} stroke="#1e293b" strokeWidth={0.9} />
          <line x1={0} y1={-165} x2={0} y2={165} stroke="#1e293b" strokeWidth={0.9} />

          {/* Exact 2D Wigner-Seitz 1st Brillouin Zone Polygon */}
          {showBrillouinZone && bzPolygon && (
            <polygon
              points={bzPolygon}
              fill="rgba(56, 189, 248, 0.08)"
              stroke="rgba(56, 189, 248, 0.6)"
              strokeWidth={1.2}
              strokeDasharray="3 2"
            />
          )}

          {/* Exact 3D Ewald Sphere Intersection Circle in this Slice */}
          {showEwaldSphere && ewaldIntersection.intersects && (() => {
            const cxE = ewaldIntersection.uC * sFactor;
            const cyE = -ewaldIntersection.vC * sFactor;
            const rE = ewaldIntersection.rSlice * sFactor;
            const bandPx = Math.min(14, Math.max(1.5, excitationTolerance * sFactor));
            return (
              <g>
                <circle
                  cx={cxE}
                  cy={cyE}
                  r={rE + bandPx}
                  fill="none"
                  stroke="rgba(251, 191, 36, 0.22)"
                  strokeWidth={0.85}
                  strokeDasharray="2 2"
                />
                {rE > bandPx && (
                  <circle
                    cx={cxE}
                    cy={cyE}
                    r={rE - bandPx}
                    fill="none"
                    stroke="rgba(251, 191, 36, 0.22)"
                    strokeWidth={0.85}
                    strokeDasharray="2 2"
                  />
                )}
                <circle
                  cx={cxE}
                  cy={cyE}
                  r={rE}
                  fill="rgba(34, 211, 238, 0.04)"
                  stroke="#22d3ee"
                  strokeWidth={1.6}
                />
                {norm({ x: cxE, y: cyE, z: 0 }) < 400 && (
                  <line
                    x1={cxE}
                    y1={cyE}
                    x2={0}
                    y2={0}
                    stroke="#22d3ee"
                    strokeWidth={1.1}
                    strokeDasharray="3 2"
                    strokeOpacity={0.7}
                  />
                )}
              </g>
            );
          })()}

          {/* Reciprocal Lattice Spots */}
          {spots.map((sp) => {
            const px = sp.u * sFactor;
            const py = -sp.v * sFactor;
            const isOrigin = sp.h === 0 && sp.k === 0 && sp.l === 0;
            const isManual =
              manualProbe[0] === sp.h &&
              manualProbe[1] === sp.k &&
              manualProbe[2] === sp.l;

            const rBase = isOrigin
              ? 4.6
              : sp.status === 'Allowed'
              ? (isManual || sp.isSelected ? 5.6 : 3.6 + 1.5 * Math.sqrt(sp.relIntensity))
              : 3.6;

            return (
              <g
                key={`sl-${sp.h}-${sp.k}-${sp.l}`}
                onMouseEnter={() =>
                  setHoveredSpot({
                    h: sp.h,
                    k: sp.k,
                    l: sp.l,
                    dSpacing: sp.dSpacing,
                    sg: sp.sg,
                    status: sp.status
                  })
                }
                onMouseLeave={() => setHoveredSpot(null)}
                onClick={() => {
                  if (!isOrigin) {
                    setManualProbe([sp.h, sp.k, sp.l]);
                    onToggleHKLNode(sp.h, sp.k, sp.l);
                  }
                }}
                className="cursor-pointer"
              >
                {sp.isEwaldActive && sp.status === 'Allowed' && (
                  <circle
                    cx={px}
                    cy={py}
                    r={rBase + 4.5}
                    fill="rgba(251, 191, 36, 0.25)"
                    stroke="#fbbf24"
                    strokeWidth={1.2}
                  />
                )}
                {isOrigin ? (
                  <circle cx={px} cy={py} r={4.6} fill="#ffffff" stroke="#22d3ee" strokeWidth={2} />
                ) : sp.status === 'Allowed' ? (
                  <circle
                    cx={px}
                    cy={py}
                    r={rBase}
                    fill={sp.isEwaldActive ? '#fbbf24' : sp.isSelected ? '#10b981' : '#34d399'}
                    stroke={isManual ? '#ffffff' : '#064e3b'}
                    strokeWidth={isManual ? 1.5 : 0.8}
                  />
                ) : (
                  <polygon
                    points={`${px},${py - 3.6} ${px + 3.6},${py} ${px},${py + 3.6} ${px - 3.6},${py}`}
                    fill="#7f1d1d"
                    stroke="#f87171"
                    strokeWidth={0.75}
                    opacity={0.75}
                  />
                )}

                {(isManual || sp.isSelected || sp.isEwaldActive || isOrigin) && (
                  <text
                    x={px}
                    y={py - rBase - 4}
                    textAnchor="middle"
                    fill={sp.isEwaldActive ? '#fde047' : '#e2e8f0'}
                    fontSize="8"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    {isOrigin ? '(000)' : `${sp.h}${sp.k}${sp.l}`}
                  </text>
                )}
              </g>
            );
          })}

          {/* Axis Labels */}
          <text x={208} y={10} textAnchor="end" fill="#64748b" fontSize="8" fontFamily="monospace">
            +{sliceBasis.axis1Label}
          </text>
          <text x={6} y={-158} textAnchor="start" fill="#64748b" fontSize="8" fontFamily="monospace">
            +{sliceBasis.axis2Label}
          </text>
        </svg>
      </div>

      {/* Right Side Telemetry & Slice Diagnostics */}
      <div className="lg:col-span-4 space-y-3 text-xs font-mono">
        <div className="p-3.5 rounded-lg bg-[#0B1221] border border-slate-800 space-y-2.5">
          <div className="text-cyan-300 font-bold uppercase text-[10.5px]">
            {sliceBasis.label}
          </div>
          <p className="text-[11px] text-slate-400 font-sans leading-relaxed">
            True angle-preserving reciprocal slice showing the exact planar intersection circle of the 3D Ewald sphere, 1st Brillouin Zone cross-section, and constant-resolution d-rings.
          </p>

          <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-2.5 text-[10.5px] tabular-nums">
            <div>
              <span className="text-slate-500 block text-[9px] uppercase">Slice Circle Radius</span>
              <strong className="text-cyan-300">
                {ewaldIntersection.intersects ? `${ewaldIntersection.rSlice.toFixed(3)} Å⁻¹` : 'No Cut'}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[9px] uppercase">Plane Offset d⊥</span>
              <strong className="text-slate-200">{ewaldIntersection.dPerp.toFixed(3)} Å⁻¹</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[9px] uppercase">Visible Nodes</span>
              <strong className="text-white">{spots.length}</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[9px] uppercase">Ewald Resonant</span>
              <strong className="text-amber-300">{resonantInSlice.length}</strong>
            </div>
          </div>

          {hoveredSpot && (
            <div className="pt-2 border-t border-slate-800 text-[10px] tabular-nums space-y-0.5">
              <div className="flex justify-between">
                <span className="text-cyan-300 font-bold">
                  Spot ({hoveredSpot.h} {hoveredSpot.k} {hoveredSpot.l})
                </span>
                <span
                  className={hoveredSpot.status === 'Allowed' ? 'text-emerald-400' : 'text-rose-400'}
                >
                  {hoveredSpot.status}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>d = {hoveredSpot.dSpacing > 0 ? `${hoveredSpot.dSpacing.toFixed(4)} Å` : '—'}</span>
                <span>s_g = {hoveredSpot.sg >= 0 ? `+${hoveredSpot.sg.toFixed(4)}` : hoveredSpot.sg.toFixed(4)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
