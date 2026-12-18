import React, { useState, useEffect, useMemo } from 'react';
import { CrystalSystem } from '../types';
import {
  Play,
  Pause,
  Compass,
  Check,
  FileSpreadsheet,
  Zap,
  Target,
  Grid,
  Crosshair,
  ChevronDown,
  ChevronUp,
  Eye
} from 'lucide-react';
import {
  RADIATION_SOURCES,
  RECIPROCAL_PRESETS,
  ReciprocalProbePreset,
  computeBrillouinZonePolyhedron,
  computeReciprocalMetric,
  estimateRelativeIntensity,
  evaluateEwaldExcitation,
  getCrystalRecipVector,
  getLabRecipVector,
  norm,
  normalizeVec,
  solveBraggGoniometerAngles
} from './selection/reciprocalPhysics';
import { ActiveNodeDiagnostics, ReciprocalViewport3D } from './selection/ReciprocalViewport3D';
import { ReciprocalSlice2D } from './selection/ReciprocalSlice2D';
import { EwaldResonantNode, ReciprocalDetectorView } from './selection/ReciprocalDetectorView';
import { ReciprocalEwaldRigSchematic } from './selection/ReciprocalEwaldRigSchematic';

export { RECIPROCAL_PRESETS };
export type { ReciprocalProbePreset };

export interface ReciprocalSpaceProbe3DProps {
  system: CrystalSystem;
  hklInput: string;
  setHklInput: (val: string) => void;
  maxIndex?: number;
  validateSelectionRule: (
    sys: CrystalSystem,
    hkl: [number, number, number]
  ) => { status: string; reason: string };
  parseHKLString: (str: string) => [number, number, number][];
  /** Optional parent sync props so lattice parameters, wavelength, and system stay unified */
  latticeParams?: {
    a: number;
    b: number;
    c: number;
    alpha: number;
    beta: number;
    gamma: number;
  };
  wavelength?: number;
  onSystemChange?: (sys: CrystalSystem) => void;
  onLatticeChange?: (next: {
    a: number;
    b: number;
    c: number;
    alpha: number;
    beta: number;
    gamma: number;
  }) => void;
  onWavelengthChange?: (wl: number) => void;
}

export const ReciprocalSpaceProbe3D: React.FC<ReciprocalSpaceProbe3DProps> = ({
  system,
  hklInput,
  setHklInput,
  maxIndex = 3,
  validateSelectionRule,
  parseHKLString,
  latticeParams,
  wavelength: parentWavelength,
  onSystemChange,
  onLatticeChange,
  onWavelengthChange
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('si-diamond');
  const [cellA, setCellA] = useState<number>(latticeParams?.a ?? 5.4309);
  const [cellB, setCellB] = useState<number>(latticeParams?.b ?? 5.4309);
  const [cellC, setCellC] = useState<number>(latticeParams?.c ?? 5.4309);
  const [cellAlpha, setCellAlpha] = useState<number>(latticeParams?.alpha ?? 90);
  const [cellBeta, setCellBeta] = useState<number>(latticeParams?.beta ?? 90);
  const [cellGamma, setCellGamma] = useState<number>(latticeParams?.gamma ?? 90);
  const [showMetricEditor, setShowMetricEditor] = useState<boolean>(false);

  // Sync external lattice parameter updates (e.g. from XRD database loader or sidebar)
  useEffect(() => {
    if (!latticeParams) return;
    setCellA(latticeParams.a);
    setCellB(latticeParams.b);
    setCellC(latticeParams.c);
    setCellAlpha(latticeParams.alpha);
    setCellBeta(latticeParams.beta);
    setCellGamma(latticeParams.gamma);
  }, [
    latticeParams?.a,
    latticeParams?.b,
    latticeParams?.c,
    latticeParams?.alpha,
    latticeParams?.beta,
    latticeParams?.gamma
  ]);

  const [wavelength, setWavelengthState] = useState<number>(parentWavelength ?? 1.54056);
  useEffect(() => {
    if (typeof parentWavelength === 'number' && parentWavelength > 0.005) {
      setWavelengthState(parentWavelength);
    }
  }, [parentWavelength]);

  const updateWavelength = (wl: number) => {
    setWavelengthState(wl);
    onWavelengthChange?.(wl);
  };

  // Camera & Viewport State
  const [recipRotation, setRecipRotation] = useState({ x: 22, y: -38 });
  const [recipZoom, setRecipZoom] = useState<number>(1.15);
  const [recipPan, setRecipPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isOrbiting, setIsOrbiting] = useState<boolean>(false);

  // Probe & Inspection
  const [hoveredNode, setHoveredNode] = useState<[number, number, number] | null>(null);
  const [manualProbe, setManualProbe] = useState<[number, number, number]>([1, 1, 1]);

  // Optical Layers & Modes
  const [activeViewTab, setActiveViewTab] = useState<'3d_lattice' | '2d_slice' | 'detector_laue'>('3d_lattice');
  const [sliceOrientation, setSliceOrientation] = useState<'hk0' | 'h0l' | '0kl' | 'hhl'>('hk0');
  const [projectionMode, setProjectionMode] = useState<'perspective' | 'ortho'>('perspective');
  const [showEwaldSphere, setShowEwaldSphere] = useState<boolean>(true);
  const [showLimitingSphere, setShowLimitingSphere] = useState<boolean>(false);
  const [showBrillouinZone, setShowBrillouinZone] = useState<boolean>(true);
  const [showRecipVectors, setShowRecipVectors] = useState<boolean>(true);
  const [showRelrodGlow, setShowRelrodGlow] = useState<boolean>(true);
  const [filterAllowedOnly, setFilterAllowedOnly] = useState<boolean>(false);
  const [laueZoneFilter, setLaueZoneFilter] = useState<'ALL' | 'ZOLZ' | 'FOLZ' | 'SOLZ'>('ALL');
  const [zoneAxis, setZoneAxis] = useState<[number, number, number]>([0, 0, 1]);

  // 3-Axis Eulerian Goniometer & Detector State
  const [beamTiltOmega, setBeamTiltOmega] = useState<number>(14.2);
  const [goniometerChi, setGoniometerChi] = useState<number>(0);
  const [goniometerPhi, setGoniometerPhi] = useState<number>(0);
  const [excitationTolerance, setExcitationTolerance] = useState<number>(0.055);
  const [cameraLength, setCameraLength] = useState<number>(120);

  // Smooth auto-orbit loop
  useEffect(() => {
    if (!isOrbiting) return;
    let animId: number;
    const step = () => {
      setRecipRotation((prev) => ({ ...prev, y: (prev.y + 0.35) % 360 }));
      animId = requestAnimationFrame(step);
    };
    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [isOrbiting]);

  const parsedHKLs = useMemo(() => parseHKLString(hklInput), [hklInput, parseHKLString]);

  const toggleHKLNode = (h: number, k: number, l: number) => {
    const exists = parsedHKLs.some((p) => p[0] === h && p[1] === k && p[2] === l);
    const next = exists
      ? parsedHKLs.filter((p) => !(p[0] === h && p[1] === k && p[2] === l))
      : [...parsedHKLs, [h, k, l] as [number, number, number]];
    setHklInput(next.map((p) => `${p[0]} ${p[1]} ${p[2]}`).join(', '));
  };

  const applyCellUpdate = (
    next: { a: number; b: number; c: number; alpha: number; beta: number; gamma: number }
  ) => {
    setCellA(next.a);
    setCellB(next.b);
    setCellC(next.c);
    setCellAlpha(next.alpha);
    setCellBeta(next.beta);
    setCellGamma(next.gamma);
    onLatticeChange?.(next);
  };

  const handleSelectPreset = (preset: ReciprocalProbePreset) => {
    setSelectedPresetId(preset.id);
    applyCellUpdate({
      a: preset.a,
      b: preset.b,
      c: preset.c,
      alpha: preset.alpha,
      beta: preset.beta,
      gamma: preset.gamma
    });
    if (onSystemChange) {
      onSystemChange(preset.system);
    }
    if (preset.defaultProbe) {
      setManualProbe(preset.defaultProbe);
    }
  };

  // Exact Reciprocal Metric Tensor & Basis Vectors
  const metricTensor = useMemo(
    () =>
      computeReciprocalMetric({
        a: cellA,
        b: cellB,
        c: cellC,
        alpha: cellAlpha,
        beta: cellBeta,
        gamma: cellGamma
      }),
    [cellA, cellB, cellC, cellAlpha, cellBeta, cellGamma]
  );

  // Exact 3D Wigner-Seitz 1st Brillouin Zone Voronoi Polyhedron
  const brillouinZone = useMemo(
    () => computeBrillouinZonePolyhedron(metricTensor, system, validateSelectionRule),
    [metricTensor, system, validateSelectionRule]
  );

  // All Ewald-Resonant Allowed Reflections
  const ewaldResonantNodes = useMemo<EwaldResonantNode[]>(() => {
    const list: EwaldResonantNode[] = [];
    for (let h = -maxIndex; h <= maxIndex; h++) {
      for (let k = -maxIndex; k <= maxIndex; k++) {
        for (let l = -maxIndex; l <= maxIndex; l++) {
          if (h === 0 && k === 0 && l === 0) continue;
          const rule = validateSelectionRule(system, [h, k, l]);
          if (rule.status !== 'Allowed') continue;

          const gVec = getLabRecipVector(h, k, l, metricTensor, goniometerPhi, goniometerChi);
          const { sg } = evaluateEwaldExcitation(gVec, wavelength, beamTiltOmega);

          if (Math.abs(sg) <= excitationTolerance) {
            const sinTh = gVec.dSpacing > 0 ? wavelength / (2 * gVec.dSpacing) : 2;
            const hasBragg = sinTh >= 0 && sinTh <= 1.0;
            const thRad = hasBragg ? Math.asin(sinTh) : 0;
            const twoTheta = hasBragg ? (thRad * 360) / Math.PI : 0;
            const lpFactor =
              hasBragg && thRad > 1e-4
                ? (1 + Math.cos(2 * thRad) ** 2) / (Math.sin(thRad) ** 2 * Math.cos(thRad))
                : 0;
            const normSg = sg / Math.max(0.005, excitationTolerance);
            const relStruct = estimateRelativeIntensity(system, h, k, l, true, gVec.length);
            const intensityWeight = Math.min(
              1.0,
              Math.exp(-2.2 * normSg * normSg) * relStruct * (0.65 + 0.35 * Math.min(1, lpFactor / 18))
            );

            list.push({
              h,
              k,
              l,
              dSpacing: gVec.dSpacing,
              qMag: gVec.qMagnitude,
              sg,
              twoTheta,
              gx: gVec.x,
              gy: gVec.y,
              gz: gVec.z,
              intensityWeight,
              lpFactor
            });
          }
        }
      }
    }
    return list.sort((a, b) => Math.abs(a.sg) - Math.abs(b.sg));
  }, [
    maxIndex,
    validateSelectionRule,
    system,
    metricTensor,
    goniometerPhi,
    goniometerChi,
    wavelength,
    beamTiltOmega,
    excitationTolerance
  ]);

  // Diagnostics for active hovered or manual target node
  const activeNodeDiagnostics = useMemo<ActiveNodeDiagnostics>(() => {
    const [h, k, l] = hoveredNode || manualProbe;
    const gVec = getLabRecipVector(h, k, l, metricTensor, goniometerPhi, goniometerChi);
    const rule = validateSelectionRule(system, [h, k, l]);
    const isAllowed = rule.status === 'Allowed';

    const sinTheta = gVec.dSpacing > 0 ? wavelength / (2 * gVec.dSpacing) : 2;
    const hasBraggSolution = sinTheta >= 0 && sinTheta <= 1.0;
    const thetaRad = hasBraggSolution ? Math.asin(sinTheta) : 0;
    const thetaDeg = (thetaRad * 180) / Math.PI;
    const twoThetaDeg = thetaDeg * 2;
    const lpFactor =
      hasBraggSolution && thetaRad > 1e-4
        ? (1 + Math.cos(2 * thetaRad) ** 2) / (Math.sin(thetaRad) ** 2 * Math.cos(thetaRad))
        : 0;

    const { k0Mag, sg } = evaluateEwaldExcitation(gVec, wavelength, beamTiltOmega);
    const isEwaldActive = Math.abs(sg) <= excitationTolerance;
    const isWithinLimitingSphere = gVec.length > 0 && gVec.length <= 2 * k0Mag;
    const relIntensity = estimateRelativeIntensity(system, h, k, l, isAllowed, gVec.length);

    return {
      h,
      k,
      l,
      gVec,
      rule,
      isAllowed,
      hasBraggSolution,
      thetaDeg,
      twoThetaDeg,
      lpFactor,
      s_g: sg,
      isEwaldActive,
      isWithinLimitingSphere,
      relIntensity
    };
  }, [
    hoveredNode,
    manualProbe,
    metricTensor,
    goniometerPhi,
    goniometerChi,
    validateSelectionRule,
    system,
    wavelength,
    beamTiltOmega,
    excitationTolerance
  ]);

  // Exact 2-axis Bragg Alignment Solver (ω and, when out-of-plane, χ)
  const handleSnapToBraggCondition = () => {
    const [h, k, l] = manualProbe;
    if (h === 0 && k === 0 && l === 0) return;
    const gXtal = getCrystalRecipVector(h, k, l, metricTensor);
    const solved = solveBraggGoniometerAngles(
      gXtal,
      wavelength,
      beamTiltOmega,
      goniometerPhi,
      goniometerChi
    );
    if (solved.reachable) {
      setBeamTiltOmega(solved.omegaDeg);
      setGoniometerChi(solved.chiDeg);
    }
  };

  // Orient 3D Camera down an exact Zone Axis [u v w] using metric-aware cartesian transform
  const orientCameraToZoneAxis = (uvw: [number, number, number]) => {
    setZoneAxis(uvw);
    // Compute direct crystal vector R = u*a + v*b + w*c (world direction from camera to origin)
    const dir = normalizeVec({
      x:
        uvw[0] * metricTensor.aVec.x +
        uvw[1] * metricTensor.bVec.x +
        uvw[2] * metricTensor.cVec.x,
      y:
        uvw[0] * metricTensor.aVec.y +
        uvw[1] * metricTensor.bVec.y +
        uvw[2] * metricTensor.cVec.y,
      z:
        uvw[0] * metricTensor.aVec.z +
        uvw[1] * metricTensor.bVec.z +
        uvw[2] * metricTensor.cVec.z
    });
    if (norm(dir) < 1e-6) return;
    const yawDeg = (-Math.atan2(dir.x, dir.z) * 180) / Math.PI;
    const pitchDeg = (Math.asin(Math.max(-1, Math.min(1, dir.y))) * 180) / Math.PI;
    setRecipRotation({ x: pitchDeg, y: yawDeg });
    setIsOrbiting(false);
  };

  // Export CSV matrix
  const handleExportCSV = () => {
    let csv = '# 3D RECIPROCAL SPACE & EWALD SPHERE PROBE MATRIX\n';
    csv += `# System: ${system} · Cell: a=${cellA} b=${cellB} c=${cellC} alpha=${cellAlpha} beta=${cellBeta} gamma=${cellGamma}\n`;
    csv += `# Wavelength: ${wavelength} A (k0 = ${(1 / wavelength).toFixed(4)} A^-1)\n`;
    csv += `# Goniometer: omega=${beamTiltOmega} deg, chi=${goniometerChi} deg, phi=${goniometerPhi} deg\n\n`;
    csv += 'h,k,l,d_A,Q_invA,gx_lab,gy_lab,gz_lab,TwoTheta_deg,Status,sg_invA,Ewald_Active\n';

    for (let h = -maxIndex; h <= maxIndex; h++) {
      for (let k = -maxIndex; k <= maxIndex; k++) {
        for (let l = -maxIndex; l <= maxIndex; l++) {
          if (h === 0 && k === 0 && l === 0) continue;
          const gVec = getLabRecipVector(h, k, l, metricTensor, goniometerPhi, goniometerChi);
          const rule = validateSelectionRule(system, [h, k, l]);
          const sinTh = gVec.dSpacing > 0 ? wavelength / (2 * gVec.dSpacing) : 2;
          const twoTh = sinTh <= 1 ? (Math.asin(sinTh) * (360 / Math.PI)).toFixed(3) : 'N/A';
          const { sg } = evaluateEwaldExcitation(gVec, wavelength, beamTiltOmega);
          const isRes = Math.abs(sg) <= excitationTolerance && rule.status === 'Allowed' ? 'ACTIVE' : 'OFF';
          csv += `${h},${k},${l},${gVec.dSpacing.toFixed(4)},${gVec.qMagnitude.toFixed(4)},${gVec.x.toFixed(4)},${gVec.y.toFixed(4)},${gVec.z.toFixed(4)},${twoTh},${rule.status},${sg.toFixed(5)},${isRes}\n`;
        }
      }
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Reciprocal_Ewald_${system}_max${maxIndex}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const isTargetBuffered = parsedHKLs.some(
    (p) => p[0] === manualProbe[0] && p[1] === manualProbe[1] && p[2] === manualProbe[2]
  );

  const selectedPreset = RECIPROCAL_PRESETS.find((p) => p.id === selectedPresetId);
  const presetSystemMismatch =
    selectedPreset && selectedPreset.system !== system && !onSystemChange;

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F19] shadow-sm overflow-hidden">
      {/* 1. Top Calibration Ribbon */}
      <header className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#070B14] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Compass className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              3D Reciprocal Space &amp; Ewald Sphere Probe
            </h3>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span className="text-xs font-mono font-semibold text-cyan-700 dark:text-cyan-300">
              {system}
            </span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
              V = {metricTensor.V.toFixed(2)} Å³ · V* = {metricTensor.VStar.toFixed(5)} Å⁻³ · k₀ ={' '}
              {(1 / wavelength).toFixed(3)} Å⁻¹
            </span>
          </div>
          {!metricTensor.isValidCell && (
            <p className="text-[11px] font-mono text-rose-600 dark:text-rose-400">
              ✖ Degenerate cell angles: α + β + γ violates triclinic volume positivity constraint.
            </p>
          )}
          {presetSystemMismatch && (
            <p className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
              ▲ Cell metric uses {selectedPreset.name} dimensions, while extinction rules use active {system} symmetry.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-200/70 dark:bg-[#0B1221] p-0.5 rounded-lg border border-slate-300 dark:border-slate-800 text-[11px] font-mono font-semibold">
            {(
              [
                { id: '3d_lattice', label: '3D Ewald Stage' },
                { id: '2d_slice', label: '2D Net Slice' },
                { id: 'detector_laue', label: 'Area Detector' }
              ] as const
            ).map((vt) => (
              <button
                key={vt.id}
                type="button"
                onClick={() => setActiveViewTab(vt.id)}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeViewTab === vt.id
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {vt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsOrbiting(!isOrbiting)}
            className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11px] flex items-center gap-1.5 transition-colors font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              isOrbiting
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300'
                : 'bg-white dark:bg-[#0B1221] border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {isOrbiting ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isOrbiting ? 'Orbiting' : 'Auto-Orbit'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="px-2.5 py-1.5 bg-white dark:bg-[#0B1221] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-800 rounded-lg text-[11px] font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>CSV</span>
          </button>
        </div>
      </header>

      {/* 2. Reference Crystals & Collapsible Metric Tensor Strip */}
      <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-[#090D16] space-y-2">
        <div className="flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold font-mono text-slate-500 uppercase tracking-wider whitespace-nowrap pr-1">
              Crystal Reference:
            </span>
            {RECIPROCAL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`px-2.5 py-1 rounded-md text-[10.5px] font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer shrink-0 border ${
                  selectedPresetId === preset.id
                    ? 'bg-cyan-600 text-white border-cyan-500'
                    : 'bg-white dark:bg-[#0B1221] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                {preset.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowMetricEditor(!showMetricEditor)}
            className={`px-2.5 py-1 rounded-md border text-[10.5px] font-mono font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              showMetricEditor
                ? 'bg-cyan-600/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300'
                : 'bg-white dark:bg-[#0B1221] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Grid className="w-3 h-3" />
            <span>Metric Tensor G*</span>
            {showMetricEditor ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {showMetricEditor && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-3 text-[10.5px] font-mono">
            <div className="lg:col-span-7 grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[
                { label: 'a (Å)', val: cellA, key: 'a' as const, step: 0.05, min: 1.5, max: 25 },
                { label: 'b (Å)', val: cellB, key: 'b' as const, step: 0.05, min: 1.5, max: 25 },
                { label: 'c (Å)', val: cellC, key: 'c' as const, step: 0.05, min: 1.5, max: 25 },
                { label: 'α (°)', val: cellAlpha, key: 'alpha' as const, step: 0.5, min: 45, max: 135 },
                { label: 'β (°)', val: cellBeta, key: 'beta' as const, step: 0.5, min: 45, max: 135 },
                { label: 'γ (°)', val: cellGamma, key: 'gamma' as const, step: 0.5, min: 45, max: 135 }
              ].map((inp) => (
                <div
                  key={inp.label}
                  className="bg-white dark:bg-[#070B14] p-1.5 rounded-md border border-slate-200 dark:border-slate-800"
                >
                  <label className="text-[9px] text-slate-500 uppercase block mb-0.5">{inp.label}</label>
                  <input
                    type="number"
                    step={inp.step}
                    min={inp.min}
                    max={inp.max}
                    value={Number(inp.val.toFixed(4))}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!isNaN(v)) {
                        applyCellUpdate({
                          a: inp.key === 'a' ? v : cellA,
                          b: inp.key === 'b' ? v : cellB,
                          c: inp.key === 'c' ? v : cellC,
                          alpha: inp.key === 'alpha' ? v : cellAlpha,
                          beta: inp.key === 'beta' ? v : cellBeta,
                          gamma: inp.key === 'gamma' ? v : cellGamma
                        });
                      }
                    }}
                    className="w-full bg-transparent text-slate-900 dark:text-white font-bold text-xs tabular-nums focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-[#070B14] p-2 rounded-md border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <div>
                <span className="text-[9px] text-slate-500 uppercase block">Reciprocal Basis (Å⁻¹)</span>
                <span className="text-cyan-700 dark:text-cyan-300 font-bold">
                  a*={metricTensor.aStar.toFixed(4)} · b*={metricTensor.bStar.toFixed(4)} · c*=
                  {metricTensor.cStar.toFixed(4)}
                </span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 uppercase block">Reciprocal Angles</span>
                <span className="text-slate-700 dark:text-slate-300 font-bold">
                  α*={metricTensor.alphaStarDeg.toFixed(1)}° · β*={metricTensor.betaStarDeg.toFixed(1)}° · γ*=
                  {metricTensor.gammaStarDeg.toFixed(1)}°
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Asymmetric Split Instrument Console: Left Controls (360px) + Right Viewport Stage */}
      <div className="p-4 lg:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT CONTROL CONSOLE (4 cols on xl) */}
        <aside className="xl:col-span-4 space-y-3.5">
          {/* A. Radiation Source & Wavelength */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#070B14] space-y-2.5">
            <div className="flex items-center justify-between text-[10.5px] font-mono font-bold uppercase text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                Radiation Source
              </span>
              <span className="text-cyan-700 dark:text-cyan-300 tabular-nums">
                λ = {wavelength.toFixed(4)} Å
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {RADIATION_SOURCES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => updateWavelength(preset.wl)}
                  title={`${preset.label} (${preset.wl} Å · ${preset.energyKeV})`}
                  className={`px-1.5 py-1 text-[9.5px] font-mono font-semibold rounded border transition-colors cursor-pointer truncate ${
                    Math.abs(wavelength - preset.wl) < 0.002
                      ? 'bg-cyan-600 text-white border-cyan-500'
                      : 'bg-white dark:bg-[#0B1221] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10.5px] font-mono tabular-nums">
                <span className="text-slate-500">Wavelength λ</span>
                <span className="font-bold text-cyan-700 dark:text-cyan-300">
                  {wavelength.toFixed(4)} Å · k₀={(1 / wavelength).toFixed(2)} Å⁻¹
                </span>
              </div>
              <input
                type="range"
                min="0.20"
                max="2.50"
                step="0.01"
                value={Math.max(0.2, Math.min(2.5, wavelength))}
                onChange={(e) => updateWavelength(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-600"
              />
            </div>
          </div>

          {/* B. 3-Axis Eulerian Goniometer Controls (ω, χ, ϕ) & Tolerance */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#070B14] space-y-2.5 text-[10.5px] font-mono">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
              <span className="font-bold uppercase text-slate-700 dark:text-slate-200">
                Eulerian Goniometer
              </span>
              <button
                type="button"
                onClick={handleSnapToBraggCondition}
                disabled={!activeNodeDiagnostics.isWithinLimitingSphere}
                className={`px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors ${
                  activeNodeDiagnostics.isWithinLimitingSphere
                    ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-700 dark:text-amber-300 cursor-pointer'
                    : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
                }`}
                title="Solve (ω, χ) so target (hkl) satisfies exact Bragg condition s_g = 0"
              >
                <Crosshair className="w-3 h-3" />
                Align ({manualProbe[0]} {manualProbe[1]} {manualProbe[2]})
              </button>
            </div>

            {/* Incident Beam Tilt Omega */}
            <div className="space-y-1 tabular-nums">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Beam Angle (ω)</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-amber-600 dark:text-amber-300">
                    {beamTiltOmega.toFixed(1)}°
                  </span>
                  {beamTiltOmega !== 0 && (
                    <button
                      type="button"
                      onClick={() => setBeamTiltOmega(0)}
                      className="px-1.5 py-0.2 text-[9px] text-slate-500 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded cursor-pointer"
                    >
                      0°
                    </button>
                  )}
                </div>
              </div>
              <input
                type="range"
                min="-90"
                max="90"
                step="0.5"
                value={beamTiltOmega}
                onChange={(e) => setBeamTiltOmega(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded appearance-none cursor-pointer accent-amber-500"
              />
            </div>

            {/* Cradle Tilt Chi */}
            <div className="space-y-1 tabular-nums">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Cradle Tilt (χ)</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-cyan-700 dark:text-cyan-300">
                    {goniometerChi.toFixed(1)}°
                  </span>
                  {goniometerChi !== 0 && (
                    <button
                      type="button"
                      onClick={() => setGoniometerChi(0)}
                      className="px-1.5 py-0.2 text-[9px] text-slate-500 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded cursor-pointer"
                    >
                      0°
                    </button>
                  )}
                </div>
              </div>
              <input
                type="range"
                min="-90"
                max="90"
                step="0.5"
                value={goniometerChi}
                onChange={(e) => setGoniometerChi(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded appearance-none cursor-pointer accent-cyan-600"
              />
            </div>

            {/* Azimuthal Rotation Phi */}
            <div className="space-y-1 tabular-nums">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Crystal Azimuth (ϕ)</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-purple-600 dark:text-purple-300">
                    {goniometerPhi.toFixed(0)}°
                  </span>
                  {goniometerPhi !== 0 && (
                    <button
                      type="button"
                      onClick={() => setGoniometerPhi(0)}
                      className="px-1.5 py-0.2 text-[9px] text-slate-500 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded cursor-pointer"
                    >
                      0°
                    </button>
                  )}
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="360"
                step="1"
                value={goniometerPhi}
                onChange={(e) => setGoniometerPhi(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded appearance-none cursor-pointer accent-purple-500"
              />
            </div>

            {/* Excitation Window Tolerance */}
            <div className="space-y-1 pt-1.5 border-t border-slate-200 dark:border-slate-800 tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">Relrod Window (±Δs_g)</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  ±{excitationTolerance.toFixed(3)} Å⁻¹
                </span>
              </div>
              <input
                type="range"
                min="0.010"
                max="0.150"
                step="0.005"
                value={excitationTolerance}
                onChange={(e) => setExcitationTolerance(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded appearance-none cursor-pointer accent-emerald-500"
              />
            </div>
          </div>

          {/* C. Optical Layers & Zone Plane Filter */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#070B14] space-y-2.5 text-[10.5px] font-mono">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
              <span className="font-bold uppercase text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                Optical &amp; Zone Layers
              </span>
              <div className="flex rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1221] p-0.5 text-[9.5px]">
                <button
                  type="button"
                  onClick={() => setProjectionMode('perspective')}
                  className={`px-2 py-0.5 rounded font-bold uppercase cursor-pointer ${
                    projectionMode === 'perspective'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Persp
                </button>
                <button
                  type="button"
                  onClick={() => setProjectionMode('ortho')}
                  className={`px-2 py-0.5 rounded font-bold uppercase cursor-pointer ${
                    projectionMode === 'ortho'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Ortho
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { label: 'Ewald Sphere', val: showEwaldSphere, set: setShowEwaldSphere },
                  { label: '1st BZ Polyhedron', val: showBrillouinZone, set: setShowBrillouinZone },
                  { label: 'Limiting (2/λ)', val: showLimitingSphere, set: setShowLimitingSphere },
                  { label: 'Wavevectors', val: showRecipVectors, set: setShowRecipVectors },
                  { label: 'Relrod Spikes', val: showRelrodGlow, set: setShowRelrodGlow },
                  { label: 'Allowed Only', val: filterAllowedOnly, set: setFilterAllowedOnly }
                ] as const
              ).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => item.set(!item.val)}
                  className={`px-2 py-1 rounded border text-[9.5px] font-semibold text-left flex items-center justify-between transition-colors cursor-pointer ${
                    item.val
                      ? 'bg-cyan-600/15 border-cyan-500/40 text-cyan-800 dark:text-cyan-200'
                      : 'bg-white dark:bg-[#0B1221] border-slate-200 dark:border-slate-800 text-slate-500'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  <span>{item.val ? 'ON' : 'OFF'}</span>
                </button>
              ))}
            </div>

            <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex justify-between text-[9.5px] text-slate-500">
                <span>
                  Laue Zone Filter (Axis [{zoneAxis.join('')}])
                </span>
                <span className="text-cyan-700 dark:text-cyan-300 font-bold">{laueZoneFilter}</span>
              </div>
              <div className="grid grid-cols-4 gap-1 bg-white dark:bg-[#0B1221] p-0.5 rounded border border-slate-200 dark:border-slate-800">
                {(['ALL', 'ZOLZ', 'FOLZ', 'SOLZ'] as const).map((zone) => (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setLaueZoneFilter(zone)}
                    className={`py-1 text-[9.5px] font-bold uppercase rounded transition-colors cursor-pointer ${
                      laueZoneFilter === zone
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {zone}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* D. Target Miller Index (h k l) Vector Probe */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#070B14] space-y-2.5 text-[10.5px] font-mono">
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                Target Plane (h k l)
              </span>
              <span className="text-slate-500 tabular-nums">
                |g*|={activeNodeDiagnostics.gVec.length.toFixed(3)} · LP=
                {activeNodeDiagnostics.lpFactor > 0 ? activeNodeDiagnostics.lpFactor.toFixed(2) : '—'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { label: 'h', idx: 0, color: 'text-rose-600 dark:text-rose-400' },
                  { label: 'k', idx: 1, color: 'text-emerald-600 dark:text-emerald-400' },
                  { label: 'l', idx: 2, color: 'text-sky-600 dark:text-sky-400' }
                ] as const
              ).map((ax) => (
                <div
                  key={ax.label}
                  className="bg-white dark:bg-[#0B1221] p-1.5 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                >
                  <span className="text-slate-400 font-bold pl-0.5">{ax.label}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const next: [number, number, number] = [...manualProbe] as [
                          number,
                          number,
                          number
                        ];
                        next[ax.idx] = Math.max(-maxIndex, next[ax.idx] - 1);
                        setManualProbe(next);
                      }}
                      className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className={`font-bold w-5 text-center tabular-nums ${ax.color}`}>
                      {manualProbe[ax.idx]}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next: [number, number, number] = [...manualProbe] as [
                          number,
                          number,
                          number
                        ];
                        next[ax.idx] = Math.min(maxIndex, next[ax.idx] + 1);
                        setManualProbe(next);
                      }}
                      className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (manualProbe[0] === 0 && manualProbe[1] === 0 && manualProbe[2] === 0) return;
                toggleHKLNode(manualProbe[0], manualProbe[1], manualProbe[2]);
              }}
              className={`w-full py-2 px-3 rounded-lg border font-bold uppercase tracking-wider text-[10px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                isTargetBuffered
                  ? 'bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/35 text-rose-600 dark:text-rose-300'
                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {isTargetBuffered
                ? `Remove (${manualProbe[0]} ${manualProbe[1]} ${manualProbe[2]}) from HKL Buffer`
                : `Add (${manualProbe[0]} ${manualProbe[1]} ${manualProbe[2]}) to HKL Buffer`}
            </button>
          </div>
        </aside>

        {/* RIGHT OPTICAL VIEWPORT STAGE + VECTOR RIG + RESONANT REFLECTIONS (8 cols on xl) */}
        <div className="xl:col-span-8 space-y-4">
          {/* Zone Axis / Slice Orientation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-[#070B14] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-[10.5px] font-mono">
            {activeViewTab === '3d_lattice' ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-slate-500 font-bold uppercase mr-1">Zone Axis:</span>
                {(
                  [
                    { label: '[100]', uvw: [1, 0, 0] },
                    { label: '[010]', uvw: [0, 1, 0] },
                    { label: '[001]', uvw: [0, 0, 1] },
                    { label: '[110]', uvw: [1, 1, 0] },
                    { label: '[111]', uvw: [1, 1, 1] }
                  ] as { label: string; uvw: [number, number, number] }[]
                ).map((za) => (
                  <button
                    key={za.label}
                    type="button"
                    onClick={() => orientCameraToZoneAxis(za.uvw)}
                    className={`px-2.5 py-1 rounded border font-bold uppercase transition-colors cursor-pointer ${
                      zoneAxis[0] === za.uvw[0] &&
                      zoneAxis[1] === za.uvw[1] &&
                      zoneAxis[2] === za.uvw[2]
                        ? 'bg-cyan-600 text-white border-cyan-500'
                        : 'bg-white dark:bg-[#0B1221] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-cyan-500/40'
                    }`}
                  >
                    {za.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setRecipRotation({ x: 22, y: -38 });
                    setIsOrbiting(false);
                  }}
                  className="px-2.5 py-1 rounded border bg-white dark:bg-[#0B1221] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-cyan-500/40 font-bold uppercase cursor-pointer"
                >
                  Isometric
                </button>
              </div>
            ) : activeViewTab === '2d_slice' ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-slate-500 font-bold uppercase mr-1">Section Plane:</span>
                {(
                  [
                    { id: 'hk0', label: '(hk0) Basal' },
                    { id: 'h0l', label: '(h0l) Meridional' },
                    { id: '0kl', label: '(0kl) Equatorial' },
                    { id: 'hhl', label: '(hhl) Diagonal' }
                  ] as const
                ).map((sl) => (
                  <button
                    key={sl.id}
                    type="button"
                    onClick={() => setSliceOrientation(sl.id)}
                    className={`px-2.5 py-1 rounded border font-bold transition-colors cursor-pointer ${
                      sliceOrientation === sl.id
                        ? 'bg-cyan-600 text-white border-cyan-500'
                        : 'bg-white dark:bg-[#0B1221] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sl.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-semibold">
                <span>Flat-Panel Gnomonic Area Detector (L = {cameraLength} mm)</span>
                <span className="text-slate-400">·</span>
                <span className="text-amber-600 dark:text-amber-300 font-bold tabular-nums">
                  {ewaldResonantNodes.length} Active Bragg Reflections
                </span>
              </div>
            )}

            <div className="text-slate-500 tabular-nums ml-auto">
              Limiting 2/λ = <strong className="text-rose-500 dark:text-rose-400">{(2 / wavelength).toFixed(3)} Å⁻¹</strong>
            </div>
          </div>

          {/* Primary Optical Viewport */}
          {activeViewTab === '3d_lattice' && (
            <ReciprocalViewport3D
              system={system}
              metricTensor={metricTensor}
              brillouinZone={brillouinZone}
              maxIndex={maxIndex}
              parsedHKLs={parsedHKLs}
              hoveredNode={hoveredNode}
              setHoveredNode={setHoveredNode}
              manualProbe={manualProbe}
              setManualProbe={setManualProbe}
              onToggleHKLNode={toggleHKLNode}
              validateSelectionRule={validateSelectionRule}
              wavelength={wavelength}
              beamTiltOmega={beamTiltOmega}
              goniometerPhi={goniometerPhi}
              goniometerChi={goniometerChi}
              excitationTolerance={excitationTolerance}
              projectionMode={projectionMode}
              showEwaldSphere={showEwaldSphere}
              showLimitingSphere={showLimitingSphere}
              showBrillouinZone={showBrillouinZone}
              showRecipVectors={showRecipVectors}
              showRelrodGlow={showRelrodGlow}
              filterAllowedOnly={filterAllowedOnly}
              laueZoneFilter={laueZoneFilter}
              zoneAxis={zoneAxis}
              recipRotation={recipRotation}
              setRecipRotation={setRecipRotation}
              recipZoom={recipZoom}
              setRecipZoom={setRecipZoom}
              recipPan={recipPan}
              setRecipPan={setRecipPan}
              isOrbiting={isOrbiting}
              setIsOrbiting={setIsOrbiting}
              activeNodeDiagnostics={activeNodeDiagnostics}
              ewaldResonantCount={ewaldResonantNodes.length}
            />
          )}

          {activeViewTab === '2d_slice' && (
            <ReciprocalSlice2D
              system={system}
              metricTensor={metricTensor}
              sliceOrientation={sliceOrientation}
              maxIndex={maxIndex}
              parsedHKLs={parsedHKLs}
              manualProbe={manualProbe}
              setManualProbe={setManualProbe}
              onToggleHKLNode={toggleHKLNode}
              validateSelectionRule={validateSelectionRule}
              wavelength={wavelength}
              beamTiltOmega={beamTiltOmega}
              goniometerPhi={goniometerPhi}
              goniometerChi={goniometerChi}
              excitationTolerance={excitationTolerance}
              showEwaldSphere={showEwaldSphere}
              showLimitingSphere={showLimitingSphere}
              showBrillouinZone={showBrillouinZone}
              filterAllowedOnly={filterAllowedOnly}
            />
          )}

          {activeViewTab === 'detector_laue' && (
            <ReciprocalDetectorView
              ewaldResonantNodes={ewaldResonantNodes}
              wavelength={wavelength}
              beamTiltOmega={beamTiltOmega}
              cameraLength={cameraLength}
              setCameraLength={setCameraLength}
              manualProbe={manualProbe}
              setManualProbe={setManualProbe}
              onToggleHKLNode={toggleHKLNode}
            />
          )}

          {/* Bottom Split: Exact Ewald Scattering Triangle SVG + Resonant Reflections Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-6">
              <ReciprocalEwaldRigSchematic
                wavelength={wavelength}
                beamTiltOmega={beamTiltOmega}
                goniometerPhi={goniometerPhi}
                goniometerChi={goniometerChi}
                excitationTolerance={excitationTolerance}
                cameraLength={cameraLength}
                showLimitingSphere={showLimitingSphere}
                activeNodeDiagnostics={activeNodeDiagnostics}
              />
            </div>

            <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070B14] p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5 mb-2 text-[10px] font-mono">
                <span className="font-bold uppercase text-amber-600 dark:text-amber-300">
                  Ewald-Excited Reflections ({ewaldResonantNodes.length})
                </span>
                <span className="text-slate-500 tabular-nums">|s_g| ≤ {excitationTolerance.toFixed(3)} Å⁻¹</span>
              </div>

              {ewaldResonantNodes.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-center py-6 px-4">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    No allowed reflections currently lie on the Ewald sphere shell. Click{' '}
                    <strong className="text-amber-600 dark:text-amber-300">Align</strong> in the goniometer panel or sweep ω / χ / ϕ.
                  </p>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto max-h-[205px] pr-1">
                  <table className="w-full text-[10px] font-mono tabular-nums">
                    <thead>
                      <tr className="text-left text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <th className="py-1 font-semibold">(h k l)</th>
                        <th className="py-1 font-semibold">d (Å)</th>
                        <th className="py-1 font-semibold">2θ</th>
                        <th className="py-1 font-semibold text-right">s_g (Å⁻¹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                      {ewaldResonantNodes.slice(0, 24).map((rn) => {
                        const isCurr =
                          manualProbe[0] === rn.h &&
                          manualProbe[1] === rn.k &&
                          manualProbe[2] === rn.l;
                        return (
                          <tr
                            key={`res-row-${rn.h}-${rn.k}-${rn.l}`}
                            onClick={() => setManualProbe([rn.h, rn.k, rn.l])}
                            className={`cursor-pointer transition-colors ${
                              isCurr
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200 font-bold'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <td className="py-1.5 text-amber-600 dark:text-amber-300 font-bold">
                              ({rn.h} {rn.k} {rn.l})
                            </td>
                            <td className="py-1.5">{rn.dSpacing.toFixed(4)}</td>
                            <td className="py-1.5 text-cyan-700 dark:text-cyan-300">{rn.twoTheta.toFixed(2)}°</td>
                            <td className="py-1.5 text-right">
                              {rn.sg >= 0 ? `+${rn.sg.toFixed(4)}` : rn.sg.toFixed(4)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
