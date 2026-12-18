import React, { useMemo, useState } from 'react';
import {
  Vec3,
  cross,
  dot,
  evaluateEwaldExcitation,
  norm,
  normalizeVec
} from './reciprocalPhysics';

export interface EwaldResonantNode {
  h: number;
  k: number;
  l: number;
  dSpacing: number;
  qMag: number;
  sg: number;
  twoTheta: number;
  gx: number;
  gy: number;
  gz: number;
  intensityWeight: number;
  lpFactor: number;
}

export interface ReciprocalDetectorViewProps {
  ewaldResonantNodes: EwaldResonantNode[];
  wavelength: number;
  beamTiltOmega: number;
  cameraLength: number;
  setCameraLength: React.Dispatch<React.SetStateAction<number>>;
  manualProbe: [number, number, number];
  setManualProbe: React.Dispatch<React.SetStateAction<[number, number, number]>>;
  onToggleHKLNode: (h: number, k: number, l: number) => void;
}

export const ReciprocalDetectorView: React.FC<ReciprocalDetectorViewProps> = ({
  ewaldResonantNodes,
  wavelength,
  beamTiltOmega,
  cameraLength,
  setCameraLength,
  manualProbe,
  setManualProbe,
  onToggleHKLNode
}) => {
  const [hoveredSpot, setHoveredSpot] = useState<{
    node: EwaldResonantNode;
    xMm: number;
    yMm: number;
  } | null>(null);

  // Physical flat-panel detector half-width in mm (±110 mm ≈ 220x220 mm laboratory area detector)
  const detectorHalfMm = 110;
  const svgHalfPx = 155;
  const mmToPx = svgHalfPx / detectorHalfMm;

  // Detector coordinate axes orthonormal to incident beam k0
  const detectorFrame = useMemo(() => {
    const { k0Vec } = evaluateEwaldExcitation({ x: 0, y: 0, z: 0 }, wavelength, beamTiltOmega);
    const bHat = normalizeVec(k0Vec);
    const vHat: Vec3 = { x: 0, y: 0, z: 1 };
    const uHat = normalizeVec(cross(vHat, bHat));
    return { bHat, uHat, vHat, k0Vec };
  }, [wavelength, beamTiltOmega]);

  // Project each Ewald-active diffracted wavevector k_h = k0 + g onto flat detector plane at distance L (mm)
  const { forwardSpots, backReflectionCount } = useMemo(() => {
    const fwd: {
      node: EwaldResonantNode;
      xMm: number;
      yMm: number;
      px: number;
      py: number;
      rSpot: number;
      inBounds: boolean;
    }[] = [];
    let backCount = 0;

    for (const node of ewaldResonantNodes) {
      const kh: Vec3 = {
        x: detectorFrame.k0Vec.x + node.gx,
        y: detectorFrame.k0Vec.y + node.gy,
        z: detectorFrame.k0Vec.z + node.gz
      };
      const kPar = dot(kh, detectorFrame.bHat);
      if (kPar <= 1e-6) {
        backCount++;
        continue;
      }
      const kU = dot(kh, detectorFrame.uHat);
      const kV = dot(kh, detectorFrame.vHat);

      // Exact gnomonic / flat-panel projection: R = L * tan(2θ)
      const xMm = cameraLength * (kU / kPar);
      const yMm = cameraLength * (kV / kPar);
      const px = xMm * mmToPx;
      const py = -yMm * mmToPx;
      const inBounds = Math.abs(xMm) <= detectorHalfMm && Math.abs(yMm) <= detectorHalfMm;

      const rSpot = 2.8 + Math.min(4.8, node.intensityWeight * 4.2);
      fwd.push({ node, xMm, yMm, px, py, rSpot, inBounds });
    }

    return { forwardSpots: fwd, backReflectionCount: backCount };
  }, [ewaldResonantNodes, detectorFrame, cameraLength, mmToPx]);

  // Exact flat-panel Debye-Scherrer 2θ rings: R_mm = L * tan(2θ)
  const debyeRings = [10, 20, 30, 45, 60];

  return (
    <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
      <div className="lg:col-span-8 flex flex-col items-center">
        <svg
          viewBox="-220 -175 440 350"
          className="w-full h-[410px] bg-[#04070e] rounded-lg border border-slate-800/90 select-none"
        >
          <defs>
            <clipPath id="detector-panel-clip">
              <rect x={-svgHalfPx} y={-svgHalfPx} width={svgHalfPx * 2} height={svgHalfPx * 2} rx={4} />
            </clipPath>
          </defs>

          {/* Flat-Panel Active Sensor Border (220 mm × 220 mm) */}
          <rect
            x={-svgHalfPx}
            y={-svgHalfPx}
            width={svgHalfPx * 2}
            height={svgHalfPx * 2}
            rx={4}
            fill="#03060d"
            stroke="#1e293b"
            strokeWidth={1.2}
          />

          <g clipPath="url(#detector-panel-clip)">
            {/* Calibration Debye-Scherrer Cones: R = L * tan(2θ) */}
            {debyeRings.map((twoTh) => {
              const rad = (twoTh * Math.PI) / 180;
              const rMm = cameraLength * Math.tan(rad);
              const rPx = rMm * mmToPx;
              if (rPx < 8 || rPx > svgHalfPx * 1.45) return null;
              const dRing = wavelength / (2 * Math.sin(rad / 2));
              return (
                <g key={`det-ring-${twoTh}`}>
                  <circle
                    cx={0}
                    cy={0}
                    r={rPx}
                    fill="none"
                    stroke="rgba(56, 189, 248, 0.16)"
                    strokeWidth={0.9}
                    strokeDasharray="2 3"
                  />
                  {rPx < svgHalfPx - 8 && (
                    <text
                      x={4}
                      y={-rPx + 8}
                      fill="#64748b"
                      fontSize="7"
                      fontFamily="monospace"
                    >
                      2θ={twoTh}° ({dRing.toFixed(2)}Å)
                    </text>
                  )}
                </g>
              );
            })}

            {/* Detector Crosshair */}
            <line x1={-svgHalfPx} y1={0} x2={svgHalfPx} y2={0} stroke="#1e293b" strokeWidth={0.8} />
            <line x1={0} y1={-svgHalfPx} x2={0} y2={svgHalfPx} stroke="#1e293b" strokeWidth={0.8} />

            {/* Central Beam Stop Shadow */}
            <rect x={-2.5} y={0} width={5} height={svgHalfPx} fill="rgba(15, 23, 42, 0.75)" />
            <circle cx={0} cy={0} r={8.5} fill="#0f172a" stroke="#475569" strokeWidth={1.4} />
            <circle cx={0} cy={0} r={2.2} fill="#22d3ee" />

            {/* Projected Forward-Scattered Bragg Spots */}
            {forwardSpots.map((sp) => {
              const { node, px, py, rSpot, inBounds, xMm, yMm } = sp;
              if (!inBounds) return null;
              const isManual =
                manualProbe[0] === node.h &&
                manualProbe[1] === node.k &&
                manualProbe[2] === node.l;
              return (
                <g
                  key={`det-sp-${node.h}-${node.k}-${node.l}`}
                  onMouseEnter={() => setHoveredSpot({ node, xMm, yMm })}
                  onMouseLeave={() => setHoveredSpot(null)}
                  onClick={() => {
                    setManualProbe([node.h, node.k, node.l]);
                    onToggleHKLNode(node.h, node.k, node.l);
                  }}
                  className="cursor-pointer"
                >
                  <circle
                    cx={px}
                    cy={py}
                    r={rSpot * 2.1}
                    fill={isManual ? 'rgba(34, 211, 238, 0.25)' : 'rgba(251, 191, 36, 0.22)'}
                  />
                  <circle
                    cx={px}
                    cy={py}
                    r={rSpot}
                    fill="#fef08a"
                    stroke={isManual ? '#22d3ee' : '#f59e0b'}
                    strokeWidth={isManual ? 1.8 : 1.1}
                  />
                  <text
                    x={px}
                    y={py - rSpot - 4}
                    textAnchor="middle"
                    fill="#fde047"
                    fontSize="8"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    ({node.h}{node.k}{node.l})
                  </text>
                </g>
              );
            })}
          </g>

          {/* Scale Bar Calibration */}
          <text x={-svgHalfPx} y={-svgHalfPx - 6} fill="#64748b" fontSize="7.5" fontFamily="monospace">
            220 × 220 mm Flat Panel · L = {cameraLength} mm · R = L·tan(2θ)
          </text>
        </svg>
      </div>

      {/* Right Side Detector Controls & Spot Readout */}
      <div className="lg:col-span-4 space-y-3 text-xs font-mono">
        <div className="p-3.5 rounded-lg bg-[#0B1221] border border-slate-800 space-y-3">
          <div className="text-amber-300 font-bold uppercase text-[10.5px]">
            Area Detector &amp; Camera Length
          </div>

          <div className="space-y-1">
            <div className="flex justify-between tabular-nums">
              <span className="text-slate-400">Camera Length (L)</span>
              <span className="text-white font-bold">{cameraLength} mm</span>
            </div>
            <input
              type="range"
              min={40}
              max={300}
              step={5}
              value={cameraLength}
              onChange={(e) => setCameraLength(parseFloat(e.target.value))}
              className="w-full accent-amber-400 h-1.5 bg-slate-900 rounded cursor-pointer"
            />
            <div className="flex justify-between text-[9px] text-slate-500 tabular-nums">
              <span>Max 2θ edge: {((Math.atan(detectorHalfMm / cameraLength) * 180) / Math.PI).toFixed(1)}°</span>
              <span>Back-scattered: {backReflectionCount}</span>
            </div>
          </div>

          {hoveredSpot && (
            <div className="p-2.5 rounded bg-[#070B14] border border-cyan-500/30 text-[10px] tabular-nums space-y-1">
              <div className="flex justify-between text-cyan-300 font-bold">
                <span>Spot ({hoveredSpot.node.h} {hoveredSpot.node.k} {hoveredSpot.node.l})</span>
                <span>2θ = {hoveredSpot.node.twoTheta.toFixed(2)}°</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>X={hoveredSpot.xMm.toFixed(1)} mm</span>
                <span>Y={hoveredSpot.yMm.toFixed(1)} mm</span>
                <span>R={norm({ x: hoveredSpot.xMm, y: hoveredSpot.yMm, z: 0 }).toFixed(1)} mm</span>
              </div>
            </div>
          )}

          <div className="space-y-1 max-h-48 overflow-y-auto pr-1 pt-2 border-t border-slate-800">
            <span className="text-[9px] text-slate-500 uppercase block">
              Transmission Spots ({forwardSpots.filter((f) => f.inBounds).length} on sensor):
            </span>
            {ewaldResonantNodes.length === 0 ? (
              <p className="text-[10px] text-slate-500 font-sans py-1">
                No Bragg spots currently intersect the Ewald sphere. Use &quot;Align to Bragg&quot; or adjust ω/χ/ϕ.
              </p>
            ) : (
              ewaldResonantNodes.slice(0, 10).map((rn) => (
                <button
                  key={`rn-btn-${rn.h}-${rn.k}-${rn.l}`}
                  type="button"
                  onClick={() => setManualProbe([rn.h, rn.k, rn.l])}
                  className="w-full flex items-center justify-between px-2 py-1 rounded bg-[#070B14] hover:bg-slate-800 border border-slate-800/80 text-[10px] tabular-nums cursor-pointer"
                >
                  <span className="text-amber-300 font-bold">
                    ({rn.h} {rn.k} {rn.l})
                  </span>
                  <span className="text-slate-300">d={rn.dSpacing.toFixed(3)}Å</span>
                  <span className="text-cyan-300">2θ={rn.twoTheta.toFixed(1)}°</span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
