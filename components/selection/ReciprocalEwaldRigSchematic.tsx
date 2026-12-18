import React from 'react';
import { ActiveNodeDiagnostics } from './ReciprocalViewport3D';

export interface ReciprocalEwaldRigSchematicProps {
  wavelength: number;
  beamTiltOmega: number;
  goniometerPhi: number;
  goniometerChi: number;
  excitationTolerance: number;
  cameraLength: number;
  showLimitingSphere: boolean;
  activeNodeDiagnostics: ActiveNodeDiagnostics;
}

/**
 * Exact Diffractometer Scattering-Plane Construction SVG.
 * Uses true law-of-cosines triangle closure C -> O -> G where |CO| = k0 = 1/λ,
 * |OG| = |g*|, and |CG| = k0 + s_g, ensuring exact radial excitation error s_g geometry.
 */
export const ReciprocalEwaldRigSchematic: React.FC<ReciprocalEwaldRigSchematicProps> = ({
  wavelength,
  beamTiltOmega,
  goniometerPhi,
  goniometerChi,
  excitationTolerance,
  cameraLength,
  showLimitingSphere,
  activeNodeDiagnostics
}) => {
  const originX = 186;
  const originY = 112;
  const k0Real = 1 / Math.max(0.005, wavelength);
  const gReal = activeNodeDiagnostics.gVec.length;
  const isTemZoom = gReal > 1e-6 && k0Real / gReal > 3.6;

  // Choose pixels-per-Å⁻¹ scale so both Ewald circle (when X-ray) and g* fit cleanly
  const rEwaldPx = isTemZoom ? 235 : 70;
  const pxPerInvA = isTemZoom ? 44 / Math.max(0.25, gReal) : rEwaldPx / k0Real;
  const effectiveREwald = isTemZoom ? k0Real * pxPerInvA : rEwaldPx;

  const omRad = (beamTiltOmega * Math.PI) / 180;
  // Incident beam k0 points in direction (+cos(w), -sin(w)) in SVG Y-down coordinates
  const kHatX = Math.cos(omRad);
  const kHatY = -Math.sin(omRad);

  const centerX = originX - effectiveREwald * kHatX;
  const centerY = originY - effectiveREwald * kHatY;

  // Triangle closure C -> O -> G: |k0 + g| = k0 + s_g
  let nodeX = originX;
  let nodeY = originY - 36;
  let ewaldSurfX = originX;
  let ewaldSurfY = originY - 36;

  if (gReal > 1e-6) {
    const khMag = Math.max(1e-5, k0Real + activeNodeDiagnostics.s_g);
    const cosPsi = Math.max(
      -1,
      Math.min(1, (khMag * khMag - k0Real * k0Real - gReal * gReal) / (2 * k0Real * gReal))
    );
    const sinPsi = Math.sqrt(Math.max(0, 1 - cosPsi * cosPsi));

    // Place G on upper side of optical axis (CCW in lab frame -> -perp in SVG Y-down)
    const perpX = -kHatY;
    const perpY = kHatX;
    const gLenPx = Math.min(130, gReal * pxPerInvA);
    const dirGx = kHatX * cosPsi - perpX * sinPsi;
    const dirGy = kHatY * cosPsi - perpY * sinPsi;

    nodeX = originX + gLenPx * dirGx;
    nodeY = originY + gLenPx * dirGy;

    // Exact radial projection from C onto Ewald surface along vector C -> G
    const cgX = nodeX - centerX;
    const cgY = nodeY - centerY;
    const cgDist = Math.hypot(cgX, cgY) || 1;
    ewaldSurfX = centerX + effectiveREwald * (cgX / cgDist);
    ewaldSurfY = centerY + effectiveREwald * (cgY / cgDist);
  }

  // Diffracted beam direction toward detector plane at x = 314
  const detX = 314;
  const kRayX = ewaldSurfX - centerX;
  const kRayY = ewaldSurfY - centerY;
  let detHitY = originY;
  if (Math.abs(kRayX) > 1e-4 && kRayX > 0) {
    const tDet = (detX - originX) / kRayX;
    detHitY = originY + tDet * kRayY;
  } else {
    detHitY = kRayY < 0 ? 22 : 194;
  }
  const detHitClampedY = Math.max(22, Math.min(194, detHitY));

  const bandPx = Math.min(14, Math.max(1.5, excitationTolerance * pxPerInvA));

  return (
    <div className="bg-[#04070e] rounded-xl border border-slate-800 p-3 flex flex-col justify-between">
      <div className="flex items-center justify-between text-[9.5px] font-mono text-slate-400 border-b border-slate-800/80 pb-1.5 mb-2">
        <span className="text-cyan-300 font-bold uppercase tracking-wider">
          Scattering-Plane Vector Triangle (k₀ + g* = k_h)
        </span>
        <span className="tabular-nums text-slate-300">
          ({activeNodeDiagnostics.h} {activeNodeDiagnostics.k} {activeNodeDiagnostics.l}) · 2θ ={' '}
          {activeNodeDiagnostics.hasBraggSolution
            ? `${activeNodeDiagnostics.twoThetaDeg.toFixed(2)}°`
            : 'd < λ/2'}
        </span>
      </div>

      <svg viewBox="0 0 340 215" className="w-full h-48 select-none overflow-hidden rounded bg-[#03060d]">
        <defs>
          <marker id="ew-arr-cyan" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
          </marker>
          <marker id="ew-arr-purple" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#c084fc" />
          </marker>
          <marker id="ew-arr-amber" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24" />
          </marker>
        </defs>

        {/* Reference Optical Axis */}
        <line x1={12} y1={originY} x2={detX} y2={originY} stroke="#1e293b" strokeWidth={0.9} strokeDasharray="3 3" />

        {/* Limiting Sphere Circle (2/λ) */}
        {showLimitingSphere && !isTemZoom && (
          <circle
            cx={originX}
            cy={originY}
            r={effectiveREwald * 2}
            fill="none"
            stroke="rgba(244, 63, 94, 0.35)"
            strokeWidth={1}
            strokeDasharray="3 2"
          />
        )}

        {/* Ewald Sphere Circle & Relrod Tolerance Band */}
        <circle
          cx={centerX}
          cy={centerY}
          r={effectiveREwald}
          fill="rgba(34, 211, 238, 0.05)"
          stroke="#22d3ee"
          strokeWidth={1.5}
        />
        <circle
          cx={centerX}
          cy={centerY}
          r={effectiveREwald + bandPx}
          fill="none"
          stroke="rgba(251, 191, 36, 0.25)"
          strokeWidth={0.85}
          strokeDasharray="2 2"
        />
        {effectiveREwald > bandPx + 6 && (
          <circle
            cx={centerX}
            cy={centerY}
            r={effectiveREwald - bandPx}
            fill="none"
            stroke="rgba(251, 191, 36, 0.25)"
            strokeWidth={0.85}
            strokeDasharray="2 2"
          />
        )}

        {/* Closed Scattering Triangle */}
        <polygon
          points={`${centerX},${centerY} ${originX},${originY} ${nodeX},${nodeY}`}
          fill="rgba(192, 132, 252, 0.10)"
        />

        {/* k0 Incident Wavevector */}
        <line
          x1={isTemZoom ? originX - 95 * kHatX : centerX}
          y1={isTemZoom ? originY - 95 * kHatY : centerY}
          x2={originX - 4 * kHatX}
          y2={originY - 4 * kHatY}
          stroke="#22d3ee"
          strokeWidth={2}
          markerEnd="url(#ew-arr-cyan)"
        />
        <text
          x={originX - 48 * kHatX}
          y={originY - 48 * kHatY + 13}
          textAnchor="middle"
          fill="#22d3ee"
          fontSize="8.5"
          fontFamily="monospace"
          fontWeight="bold"
        >
          k₀ ({k0Real.toFixed(2)})
        </text>

        {/* kh Diffracted Wavevector (C -> Ewald Surface) */}
        <line
          x1={isTemZoom ? originX - 95 * kHatX : centerX}
          y1={isTemZoom ? originY - 95 * kHatY : centerY}
          x2={ewaldSurfX}
          y2={ewaldSurfY}
          stroke="#c084fc"
          strokeWidth={1.6}
          markerEnd="url(#ew-arr-purple)"
        />

        {/* g* Reciprocal Lattice Vector (O -> G) */}
        <line
          x1={originX}
          y1={originY}
          x2={nodeX}
          y2={nodeY}
          stroke="#fbbf24"
          strokeWidth={2}
          strokeDasharray="3 1.5"
          markerEnd="url(#ew-arr-amber)"
        />
        <text
          x={(originX + nodeX) / 2 + 8}
          y={(originY + nodeY) / 2 - 4}
          fill="#fcd34d"
          fontSize="8"
          fontFamily="monospace"
          fontWeight="bold"
        >
          g*={gReal.toFixed(3)}
        </text>

        {/* Excitation Error Vector s_g */}
        {Math.hypot(nodeX - ewaldSurfX, nodeY - ewaldSurfY) > 1.5 && (
          <line
            x1={ewaldSurfX}
            y1={ewaldSurfY}
            x2={nodeX}
            y2={nodeY}
            stroke={activeNodeDiagnostics.isEwaldActive ? '#34d399' : '#f43f5e'}
            strokeWidth={2.2}
          />
        )}

        {/* Diffracted Ray Extension to Detector Plane */}
        {kRayX > 0 && (
          <line
            x1={originX}
            y1={originY}
            x2={detX}
            y2={detHitClampedY}
            stroke="rgba(192, 132, 252, 0.45)"
            strokeWidth={1.1}
            strokeDasharray="2.5 2.5"
          />
        )}

        {/* Detector Plane */}
        <line x1={detX} y1={18} x2={detX} y2={196} stroke="#475569" strokeWidth={2.8} strokeLinecap="round" />
        <circle
          cx={detX}
          cy={detHitClampedY}
          r={3.8}
          fill={activeNodeDiagnostics.isEwaldActive ? '#fbbf24' : '#c084fc'}
        />
        <text x={detX - 4} y={13} textAnchor="end" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">
          Detector L={cameraLength}mm
        </text>

        {/* Ewald Center C (if within view) */}
        {!isTemZoom && (
          <>
            <circle cx={centerX} cy={centerY} r={3.6} fill="#22d3ee" stroke="#083344" strokeWidth={1.2} />
            <text x={centerX} y={centerY + 13} textAnchor="middle" fill="#67e8f9" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
              C(-k₀)
            </text>
          </>
        )}

        {isTemZoom && (
          <text x={12} y={18} fill="#67e8f9" fontSize="7.5" fontFamily="monospace">
            TEM High-Energy Zoom (k₀={k0Real.toFixed(1)} Å⁻¹)
          </text>
        )}

        {/* Origin O(000) & Node G(hkl) */}
        <circle cx={originX} cy={originY} r={4.2} fill="#ffffff" stroke="#22d3ee" strokeWidth={1.8} />
        <text x={originX + 7} y={originY + 12} fill="#f8fafc" fontSize="8" fontFamily="monospace" fontWeight="bold">
          O(000)
        </text>

        <circle
          cx={nodeX}
          cy={nodeY}
          r={4.2}
          fill={activeNodeDiagnostics.isEwaldActive ? '#fbbf24' : '#10b981'}
          stroke="#ffffff"
          strokeWidth={1.1}
        />
      </svg>

      <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[9.5px] font-mono tabular-nums">
        <span className={`font-bold ${activeNodeDiagnostics.isEwaldActive ? 'text-emerald-400' : 'text-amber-300'}`}>
          {activeNodeDiagnostics.isEwaldActive
            ? `● Bragg Active (s_g = ${activeNodeDiagnostics.s_g.toFixed(4)} Å⁻¹)`
            : `▲ Off-Ewald (s_g = ${activeNodeDiagnostics.s_g >= 0 ? '+' : ''}${activeNodeDiagnostics.s_g.toFixed(4)} Å⁻¹)`}
        </span>
        <span className="text-slate-400">
          ω={beamTiltOmega.toFixed(1)}° · χ={goniometerChi.toFixed(1)}° · ϕ={goniometerPhi.toFixed(0)}°
        </span>
      </div>
    </div>
  );
};
