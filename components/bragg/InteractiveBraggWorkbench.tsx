import React, { useState, useMemo, useEffect } from 'react';
import {
  Zap,
  Compass,
  Sliders,
  Plus,
  Trash2,
  Wand2,
  CheckCircle2,
  AlertTriangle,
  ArrowLeftRight,
  Target,
  Calculator,
  Layers,
  RotateCcw,
  ArrowRight,
  ArrowUpDown,
  ClipboardPaste,
  Copy,
  Check,
  ChevronDown,
  Sparkles,
  Eye,
  EyeOff
} from 'lucide-react';
import { BraggResult } from '../../types';
import { parseSingleHKL, validateHKLAgainstCrystalSystem } from '../../utils/braggCore';
import { playSynthTone } from '../../utils/sound';
import { BraggCadSchematic } from './BraggCadSchematic';

export interface AnodeTargetPreset {
  id: string;
  symbol: string;
  label: string;
  wavelength: number; // Å
  energyKeV: number;
  notes: string;
}

export const ANODE_TARGETS: AnodeTargetPreset[] = [
  { id: 'CuKa1', symbol: 'Cu Kα₁', label: 'Copper Kα₁', wavelength: 1.54056, energyKeV: 8.048, notes: 'Standard laboratory powder XRD' },
  { id: 'CoKa1', symbol: 'Co Kα₁', label: 'Cobalt Kα₁', wavelength: 1.78897, energyKeV: 6.930, notes: 'Eliminates Fe fluorescence in steels/iron oxides' },
  { id: 'MoKa1', symbol: 'Mo Kα₁', label: 'Molybdenum Kα₁', wavelength: 0.70930, energyKeV: 17.479, notes: 'High Q_max for single-crystal & PDF analysis' },
  { id: 'CrKa1', symbol: 'Cr Kα₁', label: 'Chromium Kα₁', wavelength: 2.28970, energyKeV: 5.415, notes: 'High angular dispersion for residual stress' },
  { id: 'CuKaAvg', symbol: 'Cu Kα (avg)', label: 'Copper Kα doublet', wavelength: 1.54184, energyKeV: 8.041, notes: 'Unresolved Kα₁/Kα₂ weighted mean' },
  { id: 'FeKa1', symbol: 'Fe Kα₁', label: 'Iron Kα₁', wavelength: 1.93604, energyKeV: 6.404, notes: 'Preferred for Cr/Mn-rich mineral phases' },
  { id: 'AgKa1', symbol: 'Ag Kα₁', label: 'Silver Kα₁', wavelength: 0.55941, energyKeV: 22.163, notes: 'Deep penetration & pair distribution function' },
  { id: 'Sync30keV', symbol: 'Synch. 30keV', label: 'Synchrotron 30 keV', wavelength: 0.41328, energyKeV: 30.000, notes: 'Ultra-high resolution beamline optics' }
];

const CRYSTAL_SYSTEMS = [
  { id: 'Cubic', label: 'Cubic (General)' },
  { id: 'SC', label: 'Simple Cubic (SC)' },
  { id: 'BCC', label: 'Body-Centered (BCC)' },
  { id: 'FCC', label: 'Face-Centered (FCC)' },
  { id: 'Diamond', label: 'Diamond Cubic' },
  { id: 'Hexagonal', label: 'Hexagonal (HCP)' },
  { id: 'Tetragonal', label: 'Tetragonal' },
  { id: 'Orthorhombic', label: 'Orthorhombic' }
];

export interface QuickReferenceMaterial {
  id: string;
  shortName: string;
  name: string;
  formula: string;
  sampleId: string;
  crystalSystem: string;
  a0: number;
  c0?: number;
  wavelength: number;
  peaks: string;
  hkls: string;
}

export const QUICK_REFERENCE_MATERIALS: QuickReferenceMaterial[] = [
  {
    id: 'si_640f',
    shortName: 'Si (SRM 640f)',
    name: 'Silicon (NIST SRM 640f)',
    formula: 'Fd-3m',
    sampleId: 'NIST-640f-Si',
    crystalSystem: 'Diamond',
    a0: 5.43102,
    wavelength: 1.54056,
    peaks: '28.442:100, 47.302:55, 56.121:30, 69.130:6, 76.376:11, 88.031:12',
    hkls: '111, 220, 311, 400, 331, 422'
  },
  {
    id: 'lab6_660c',
    shortName: 'LaB₆ (SRM 660c)',
    name: 'LaB₆ (NIST SRM 660c)',
    formula: 'Pm-3m',
    sampleId: 'NIST-660c-LaB6',
    crystalSystem: 'SC',
    a0: 4.15683,
    wavelength: 1.54056,
    peaks: '21.355:62, 30.384:100, 37.441:45, 43.506:24, 48.956:52, 53.987:28',
    hkls: '100, 110, 111, 200, 210, 211'
  },
  {
    id: 'ceo2_674b',
    shortName: 'CeO₂ (SRM 674b)',
    name: 'Ceria (NIST SRM 674b)',
    formula: 'Fm-3m',
    sampleId: 'NIST-674b-CeO2',
    crystalSystem: 'FCC',
    a0: 5.41153,
    wavelength: 1.54056,
    peaks: '28.555:100, 33.082:28, 47.479:51, 56.335:40, 59.088:8, 69.414:7',
    hkls: '111, 200, 220, 311, 222, 400'
  },
  {
    id: 'au_fcc',
    shortName: 'Au (FCC)',
    name: 'Gold Nanocrystals',
    formula: 'Fm-3m',
    sampleId: 'Au-FCC-Standard',
    crystalSystem: 'FCC',
    a0: 4.0782,
    wavelength: 1.54056,
    peaks: '38.184:100, 44.392:46, 64.576:25, 77.547:24, 81.721:7',
    hkls: '111, 200, 220, 311, 222'
  },
  {
    id: 'fe_bcc',
    shortName: 'α-Fe (BCC)',
    name: 'α-Iron (Ferrite)',
    formula: 'Im-3m',
    sampleId: 'Alpha-Fe-BCC',
    crystalSystem: 'BCC',
    a0: 2.8665,
    wavelength: 1.54056,
    peaks: '44.673:100, 65.021:19, 82.333:30, 98.945:9, 116.385:12',
    hkls: '110, 200, 211, 220, 310'
  },
  {
    id: 'ti_hcp',
    shortName: 'α-Ti (HCP)',
    name: 'α-Titanium (HCP)',
    formula: 'P6₃/mmc',
    sampleId: 'Alpha-Ti-HCP',
    crystalSystem: 'Hexagonal',
    a0: 2.9508,
    c0: 4.6855,
    wavelength: 1.54056,
    peaks: '35.093:26, 38.421:30, 40.170:100, 53.004:13, 62.949:15, 70.660:16',
    hkls: '100, 002, 101, 102, 110, 103'
  }
];

interface InteractiveBraggWorkbenchProps {
  sampleId: string;
  setSampleId: (val: string) => void;
  materialName?: string | null;
  setMaterialName?: (val: string | null) => void;
  wavelength: number;
  setWavelength: (val: number) => void;
  rawPeaks: string;
  setRawPeaks: (val: string) => void;
  rawHKL: string;
  setRawHKL: (val: string) => void;
  crystalSystem: string;
  setCrystalSystem: (val: string) => void;
  zeroShift: number;
  setZeroShift: (val: number) => void;
  sampleDisplacement: number;
  setSampleDisplacement: (val: number) => void;
  goniometerRadius: number;
  setGoniometerRadius: (val: number) => void;
  results: BraggResult[];
  activePeakIndex: number;
  setActivePeakIndex: (idx: number) => void;
  onSaveSnapshot: () => void;
  onJumpToModule?: (moduleId: string) => void;
}

/**
 * Deterministic cubic/Bravais auto-indexer based on sin²θ / sin²θ₁ ratios
 */
function autoIndexCubicReflections(results: BraggResult[], preferredSystem: string) {
  if (results.length === 0) return null;

  const ALLOWED_N: Record<string, { n: number; hkl: string }[]> = {
    SC: [
      { n: 1, hkl: '100' }, { n: 2, hkl: '110' }, { n: 3, hkl: '111' },
      { n: 4, hkl: '200' }, { n: 5, hkl: '210' }, { n: 6, hkl: '211' },
      { n: 8, hkl: '220' }, { n: 9, hkl: '300' }, { n: 10, hkl: '310' },
      { n: 11, hkl: '311' }, { n: 12, hkl: '222' }, { n: 14, hkl: '321' },
      { n: 16, hkl: '400' }
    ],
    BCC: [
      { n: 2, hkl: '110' }, { n: 4, hkl: '200' }, { n: 6, hkl: '211' },
      { n: 8, hkl: '220' }, { n: 10, hkl: '310' }, { n: 12, hkl: '222' },
      { n: 14, hkl: '321' }, { n: 16, hkl: '400' }, { n: 18, hkl: '411' },
      { n: 20, hkl: '420' }
    ],
    FCC: [
      { n: 3, hkl: '111' }, { n: 4, hkl: '200' }, { n: 8, hkl: '220' },
      { n: 11, hkl: '311' }, { n: 12, hkl: '222' }, { n: 16, hkl: '400' },
      { n: 19, hkl: '331' }, { n: 20, hkl: '420' }, { n: 24, hkl: '422' },
      { n: 27, hkl: '511' }
    ],
    Diamond: [
      { n: 3, hkl: '111' }, { n: 8, hkl: '220' }, { n: 11, hkl: '311' },
      { n: 16, hkl: '400' }, { n: 19, hkl: '331' }, { n: 24, hkl: '422' },
      { n: 27, hkl: '511' }, { n: 32, hkl: '440' }, { n: 35, hkl: '531' }
    ]
  };

  const candidates = ['FCC', 'BCC', 'Diamond', 'SC'];
  let bestFit: {
    system: string;
    hkls: string[];
    aValues: number[];
    meanA: number;
    stdA: number;
    rmsError: number;
  } | null = null;

  const sin2List = results.map((r) => {
    const thetaRad = (r.twoTheta / 2) * (Math.PI / 180);
    return Math.pow(Math.sin(thetaRad), 2);
  });

  if (sin2List[0] <= 1e-6) return null;

  for (const sys of candidates) {
    const table = ALLOWED_N[sys];
    const n1 = table[0].n;
    const baseUnit = sin2List[0] / n1;
    let totalSqErr = 0;
    const assignedHkls: string[] = [];
    const aEstList: number[] = [];

    for (let i = 0; i < results.length; i++) {
      const targetN = sin2List[i] / baseUnit;
      let closest = table[0];
      let minDiff = Math.abs(targetN - closest.n);
      for (const entry of table) {
        const diff = Math.abs(targetN - entry.n);
        if (diff < minDiff) {
          minDiff = diff;
          closest = entry;
        }
      }
      totalSqErr += minDiff * minDiff;
      assignedHkls.push(closest.hkl);
      aEstList.push(results[i].dSpacing * Math.sqrt(closest.n));
    }

    const rms = Math.sqrt(totalSqErr / results.length);
    const meanA = aEstList.reduce((s, v) => s + v, 0) / aEstList.length;
    const stdA = Math.sqrt(
      aEstList.reduce((s, v) => s + Math.pow(v - meanA, 2), 0) / aEstList.length
    );

    const penalty = sys === preferredSystem ? 0.75 : 1.0;
    if (!bestFit || rms * penalty < bestFit.rmsError) {
      bestFit = {
        system: sys,
        hkls: assignedHkls,
        aValues: aEstList,
        meanA,
        stdA,
        rmsError: rms * penalty
      };
    }
  }

  return bestFit;
}

/**
 * Predict forward d-spacing for a given (h, k, l) and crystal system
 */
function computeForwardD(
  crystalSystem: string,
  a: number,
  c: number,
  h: number,
  k: number,
  l: number
): number | null {
  if (a <= 0 || (h === 0 && k === 0 && l === 0)) return null;
  if (crystalSystem === 'Hexagonal') {
    if (c <= 0) return null;
    const invD2 = (4 / 3) * ((h * h + h * k + k * k) / (a * a)) + (l * l) / (c * c);
    return invD2 > 0 ? 1 / Math.sqrt(invD2) : null;
  }
  if (crystalSystem === 'Tetragonal') {
    if (c <= 0) return null;
    const invD2 = (h * h + k * k) / (a * a) + (l * l) / (c * c);
    return invD2 > 0 ? 1 / Math.sqrt(invD2) : null;
  }
  const nSq = h * h + k * k + l * l;
  return nSq > 0 ? a / Math.sqrt(nSq) : null;
}

/**
 * Smooth inline-editable reflection row — avoids jumpy cursor resets while typing decimals
 */
const EditableReflectionRow: React.FC<{
  index: number;
  result: BraggResult;
  isActive: boolean;
  crystalSystem: string;
  canDelete: boolean;
  onSelect: () => void;
  onCommit: (newTwoTheta?: number, newHkl?: string, newIntensity?: number) => void;
  onDelete: () => void;
}> = ({
  index,
  result,
  isActive,
  crystalSystem,
  canDelete,
  onSelect,
  onCommit,
  onDelete
}) => {
  const [ttDraft, setTtDraft] = useState(result.twoTheta.toFixed(3));
  const [hklDraft, setHklDraft] = useState(result.hkl || '');
  const [intDraft, setIntDraft] = useState(String(Math.round(result.intensity ?? 100)));

  useEffect(() => {
    setTtDraft(result.twoTheta.toFixed(3));
  }, [result.twoTheta]);

  useEffect(() => {
    setHklDraft(result.hkl || '');
  }, [result.hkl]);

  useEffect(() => {
    setIntDraft(String(Math.round(result.intensity ?? 100)));
  }, [result.intensity]);

  const parsedHkl = result.hkl ? parseSingleHKL(result.hkl) : null;
  const hklValidation: { valid: boolean; reason?: string } = parsedHkl
    ? validateHKLAgainstCrystalSystem(parsedHkl.h, parsedHkl.k, parsedHkl.l, crystalSystem)
    : { valid: true };
  const nSq = parsedHkl
    ? parsedHkl.h * parsedHkl.h + parsedHkl.k * parsedHkl.k + parsedHkl.l * parsedHkl.l
    : null;

  const commitTwoTheta = () => {
    const val = parseFloat(ttDraft);
    if (!Number.isNaN(val) && val > 0.5 && val < 179.5) {
      if (Math.abs(val - result.twoTheta) > 0.0004) {
        onCommit(val, undefined, undefined);
      } else {
        setTtDraft(result.twoTheta.toFixed(3));
      }
    } else {
      setTtDraft(result.twoTheta.toFixed(3));
    }
  };

  const commitHkl = () => {
    const cleaned = hklDraft.trim();
    if (cleaned !== (result.hkl || '')) {
      onCommit(undefined, cleaned, undefined);
    }
  };

  const commitIntensity = () => {
    const val = parseFloat(intDraft);
    if (!Number.isNaN(val) && val >= 0 && val <= 1000) {
      if (Math.round(val) !== Math.round(result.intensity ?? 100)) {
        onCommit(undefined, undefined, Math.max(1, Math.min(100, Math.round(val))));
      } else {
        setIntDraft(String(Math.round(result.intensity ?? 100)));
      }
    } else {
      setIntDraft(String(Math.round(result.intensity ?? 100)));
    }
  };

  return (
    <tr
      onClick={onSelect}
      className={`cursor-pointer transition-colors group ${
        isActive
          ? 'bg-cyan-500/12 text-slate-100'
          : 'hover:bg-slate-900/70 text-slate-300'
      }`}
    >
      <td className="px-2.5 py-2 text-center font-mono text-[11px]">
        <span
          className={`inline-flex items-center justify-center w-5 h-5 rounded-sm font-bold ${
            isActive
              ? 'bg-cyan-500 text-slate-950'
              : 'text-slate-500 group-hover:text-slate-300'
          }`}
        >
          {index + 1}
        </span>
      </td>

      <td className="px-2.5 py-1.5" onClick={(e) => e.stopPropagation()}>
        <input
          type="text"
          inputMode="decimal"
          aria-label={`Peak ${index + 1} two-theta`}
          value={ttDraft}
          onChange={(e) => setTtDraft(e.target.value)}
          onBlur={commitTwoTheta}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commitTwoTheta();
              (e.target as HTMLInputElement).blur();
            }
          }}
          className="w-24 px-2 py-1 rounded-sm bg-[#070A12] border border-slate-800 hover:border-slate-700 focus:border-cyan-400 text-xs font-mono font-bold text-slate-100 tabular-nums outline-none transition-colors"
        />
      </td>

      <td className="px-2.5 py-2 font-mono font-bold text-cyan-300 tabular-nums">
        {result.dSpacing.toFixed(4)}
      </td>

      <td className="px-2.5 py-2 font-mono text-slate-300 tabular-nums hidden sm:table-cell">
        {result.qVector.toFixed(3)}
      </td>

      <td className="px-2.5 py-1.5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            aria-label={`Peak ${index + 1} Miller index`}
            value={hklDraft}
            placeholder="111"
            onChange={(e) => setHklDraft(e.target.value)}
            onBlur={commitHkl}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitHkl();
                (e.target as HTMLInputElement).blur();
              }
            }}
            className={`w-16 px-2 py-1 rounded-sm bg-[#070A12] border text-xs font-mono font-bold text-center outline-none transition-colors ${
              hklValidation.valid
                ? 'border-slate-800 hover:border-slate-700 focus:border-cyan-400 text-emerald-300'
                : 'border-rose-500/70 text-rose-300'
            }`}
          />
          {nSq !== null && (
            <span className="hidden md:inline text-[10px] font-mono text-slate-500 tabular-nums">
              N={nSq}
            </span>
          )}
        </div>
      </td>

      <td className="px-2.5 py-1.5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            inputMode="numeric"
            aria-label={`Peak ${index + 1} relative intensity`}
            value={intDraft}
            onChange={(e) => setIntDraft(e.target.value)}
            onBlur={commitIntensity}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitIntensity();
                (e.target as HTMLInputElement).blur();
              }
            }}
            className="w-14 px-1.5 py-1 rounded-sm bg-[#070A12] border border-slate-800 hover:border-slate-700 focus:border-cyan-400 text-xs font-mono text-center text-slate-200 tabular-nums outline-none transition-colors"
          />
          <div className="hidden lg:block w-14 h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-150 ${
                isActive ? 'bg-cyan-400' : 'bg-cyan-600/70'
              }`}
              style={{ width: `${Math.max(4, Math.min(100, result.intensity ?? 100))}%` }}
            />
          </div>
        </div>
      </td>

      <td className="px-2.5 py-2">
        {hklValidation.valid ? (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400"
            title={`Allowed in ${crystalSystem}`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Allowed</span>
          </span>
        ) : (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-mono text-rose-400"
            title={hklValidation.reason || 'Forbidden reflection'}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Forbidden</span>
          </span>
        )}
      </td>

      <td className="px-2 py-1.5 text-right" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onDelete}
          disabled={!canDelete}
          title={canDelete ? 'Remove peak' : 'Keep at least one peak'}
          className="p-1 rounded-sm text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </td>
    </tr>
  );
};

export const InteractiveBraggWorkbench: React.FC<InteractiveBraggWorkbenchProps> = ({
  sampleId,
  setSampleId,
  materialName: _materialName,
  setMaterialName,
  wavelength,
  setWavelength,
  rawPeaks,
  setRawPeaks,
  rawHKL,
  setRawHKL,
  crystalSystem,
  setCrystalSystem,
  zeroShift,
  setZeroShift,
  sampleDisplacement,
  setSampleDisplacement,
  goniometerRadius,
  setGoniometerRadius,
  results,
  activePeakIndex,
  setActivePeakIndex,
  onSaveSnapshot,
  onJumpToModule
}) => {
  const [preserveDOnAnodeChange, setPreserveDOnAnodeChange] = useState<boolean>(true);
  const [workbenchTab, setWorkbenchTab] = useState<'table' | 'forward_calc' | 'ray_optics'>('table');
  const [showCadPanel, setShowCadPanel] = useState<boolean>(true);
  const [showRatioLadder, setShowRatioLadder] = useState<boolean>(false);
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);
  const [pasteInput, setPasteInput] = useState<string>('');
  const [copiedCsv, setCopiedCsv] = useState<boolean>(false);
  const [hoveredSpectrumIdx, setHoveredSpectrumIdx] = useState<number | null>(null);

  // Quick inline add peak form
  const [newPeak2Theta, setNewPeak2Theta] = useState<string>('');
  const [newPeakHkl, setNewPeakHkl] = useState<string>('');
  const [newPeakInt, setNewPeakInt] = useState<string>('50');

  // Custom wavelength draft input
  const [wavelengthDraft, setWavelengthDraft] = useState<string>(wavelength.toFixed(5));
  useEffect(() => {
    setWavelengthDraft(wavelength.toFixed(5));
  }, [wavelength]);

  const activePeak = results[activePeakIndex] || results[0] || {
    twoTheta: 28.442,
    dSpacing: 3.1355,
    qVector: 2.0039,
    sinThetaOverLambda: 0.15946,
    hkl: '111',
    intensity: 100
  };

  // Instant Bragg Converter string drafts (always visible at top — zero cursor jumping!)
  const [convTwoTheta, setConvTwoTheta] = useState<string>(activePeak.twoTheta.toFixed(3));
  const [convD, setConvD] = useState<string>(activePeak.dSpacing.toFixed(4));
  const [convQ, setConvQ] = useState<string>(activePeak.qVector.toFixed(4));

  // Forward Unit Cell (a, c) predictor state
  const [calcLatticeA, setCalcLatticeA] = useState<number>(5.431);
  const [calcLatticeC, setCalcLatticeC] = useState<number>(4.685);
  const [calcH, setCalcH] = useState<number>(1);
  const [calcK, setCalcK] = useState<number>(1);
  const [calcL, setCalcL] = useState<number>(1);

  useEffect(() => {
    if (activePeak) {
      setConvTwoTheta(activePeak.twoTheta.toFixed(3));
      setConvD(activePeak.dSpacing.toFixed(4));
      setConvQ(activePeak.qVector.toFixed(4));
      if (activePeak.hkl) {
        const parsed = parseSingleHKL(activePeak.hkl);
        if (parsed) {
          setCalcH(parsed.h);
          setCalcK(parsed.k);
          setCalcL(parsed.l);
        }
      }
    }
  }, [activePeakIndex, activePeak?.twoTheta, activePeak?.dSpacing, activePeak?.qVector, activePeak?.hkl]);

  const energyKeV = wavelength > 0 ? 12.39842 / wavelength : 8.048;
  const ewaldDMin = wavelength / 2;
  const hasCalibrationOffset =
    Math.abs(zeroShift) > 0.0005 || Math.abs(sampleDisplacement) > 0.0005;

  // Instant converter numeric values
  const parsedConv2T = parseFloat(convTwoTheta);
  const parsedConvD = parseFloat(convD);
  const convValid = Number.isFinite(parsedConv2T) && parsedConv2T > 0.5 && parsedConv2T < 179.5;
  const convSinThetaOverLambda =
    Number.isFinite(parsedConvD) && parsedConvD > 0 ? 1 / (2 * parsedConvD) : 0;

  const handleConvTwoThetaChange = (valStr: string) => {
    setConvTwoTheta(valStr);
    const val = parseFloat(valStr);
    if (Number.isFinite(val) && val > 0.5 && val < 179.5) {
      const sinT = Math.sin((val / 2) * (Math.PI / 180));
      if (sinT > 0) {
        const d = wavelength / (2 * sinT);
        const q = (2 * Math.PI) / d;
        setConvD(d.toFixed(4));
        setConvQ(q.toFixed(4));
      }
    }
  };

  const handleConvDChange = (valStr: string) => {
    setConvD(valStr);
    const d = parseFloat(valStr);
    if (Number.isFinite(d) && d > wavelength / 2) {
      const sinT = wavelength / (2 * d);
      if (sinT > 0 && sinT <= 1) {
        const tt = (2 * Math.asin(sinT) * 180) / Math.PI;
        const q = (2 * Math.PI) / d;
        setConvTwoTheta(tt.toFixed(3));
        setConvQ(q.toFixed(4));
      }
    }
  };

  const handleConvQChange = (valStr: string) => {
    setConvQ(valStr);
    const q = parseFloat(valStr);
    if (Number.isFinite(q) && q > 0) {
      const d = (2 * Math.PI) / q;
      const sinT = wavelength / (2 * d);
      if (sinT > 0 && sinT <= 1) {
        const tt = (2 * Math.asin(sinT) * 180) / Math.PI;
        setConvD(d.toFixed(4));
        setConvTwoTheta(tt.toFixed(3));
      }
    }
  };

  // Wavelength switch with optional constant-d preservation
  const handleAnodeSwitch = (newWavelength: number) => {
    if (!Number.isFinite(newWavelength) || newWavelength <= 0.05 || newWavelength > 10) return;
    if (preserveDOnAnodeChange && results.length > 0) {
      const transformedPeaks: string[] = [];
      const transformedHkls: string[] = [];
      for (const r of results) {
        const sinTheta = newWavelength / (2 * r.dSpacing);
        if (sinTheta > 0 && sinTheta < 0.999) {
          const new2Theta = (2 * Math.asin(sinTheta) * 180) / Math.PI;
          const intSuffix = r.intensity !== undefined ? `:${Math.round(r.intensity)}` : '';
          transformedPeaks.push(`${new2Theta.toFixed(3)}${intSuffix}`);
          if (r.hkl) transformedHkls.push(r.hkl);
        }
      }
      if (transformedPeaks.length > 0) {
        setRawPeaks(transformedPeaks.join(', '));
        if (transformedHkls.length > 0) {
          setRawHKL(transformedHkls.join(', '));
        }
      }
    }
    setWavelength(newWavelength);
    playSynthTone('switch');
  };

  const handleLoadQuickStandard = (mat: QuickReferenceMaterial) => {
    setSampleId(mat.sampleId);
    if (setMaterialName) setMaterialName(mat.name);
    setCrystalSystem(mat.crystalSystem);
    setWavelength(mat.wavelength);
    setRawPeaks(mat.peaks);
    setRawHKL(mat.hkls);
    setZeroShift(0);
    setSampleDisplacement(0);
    setCalcLatticeA(mat.a0);
    if (mat.c0) setCalcLatticeC(mat.c0);
    setActivePeakIndex(0);
    playSynthTone('chime');
  };

  // Row mutations
  const handleUpdateRow = (
    idx: number,
    newTwoTheta?: number,
    newHkl?: string,
    newIntensity?: number
  ) => {
    const updatedPeaks = results.map((r, i) => {
      const tt = i === idx && newTwoTheta !== undefined ? newTwoTheta : r.twoTheta;
      const inten = i === idx && newIntensity !== undefined ? newIntensity : (r.intensity ?? 100);
      return `${tt.toFixed(3)}:${Math.round(inten)}`;
    });
    const updatedHkls = results.map((r, i) =>
      i === idx && newHkl !== undefined ? newHkl : r.hkl || ''
    );
    setRawPeaks(updatedPeaks.join(', '));
    setRawHKL(updatedHkls.join(', '));
  };

  const handleAddRow = (twoThetaVal: number, hklVal?: string, intensityVal: number = 50) => {
    if (!Number.isFinite(twoThetaVal) || twoThetaVal <= 0.5 || twoThetaVal >= 179.5) return;
    const clampedInt = Math.max(1, Math.min(100, Math.round(intensityVal || 50)));
    const nextEntry = `${twoThetaVal.toFixed(3)}:${clampedInt}`;
    const existingPeaks = rawPeaks.trim();
    const existingHkls = rawHKL.trim();

    setRawPeaks(existingPeaks ? `${existingPeaks}, ${nextEntry}` : nextEntry);
    const nextHkl = (hklVal || '').trim();
    if (existingHkls || nextHkl) {
      const hklArr = results.map((r) => r.hkl || '');
      hklArr.push(nextHkl);
      setRawHKL(hklArr.join(', '));
    }
    setActivePeakIndex(results.length);
    playSynthTone('tick');
  };

  const handleInlineQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const tt = parseFloat(newPeak2Theta);
    if (!Number.isFinite(tt) || tt <= 0.5 || tt >= 179.5) return;
    const inten = parseFloat(newPeakInt);
    handleAddRow(tt, newPeakHkl.trim(), Number.isFinite(inten) ? inten : 50);
    setNewPeak2Theta('');
    setNewPeakHkl('');
  };

  const handleDeleteRow = (idx: number) => {
    if (results.length <= 1) return;
    const updatedPeaks = results
      .filter((_, i) => i !== idx)
      .map((r) => `${r.twoTheta.toFixed(3)}:${Math.round(r.intensity ?? 100)}`);
    const updatedHkls = results
      .filter((_, i) => i !== idx)
      .map((r) => r.hkl || '');
    setRawPeaks(updatedPeaks.join(', '));
    setRawHKL(updatedHkls.join(', '));
    if (activePeakIndex >= updatedPeaks.length) {
      setActivePeakIndex(Math.max(0, updatedPeaks.length - 1));
    }
    playSynthTone('tick');
  };

  const handleSortByTwoTheta = () => {
    if (results.length < 2) return;
    const sorted = [...results].sort((a, b) => a.twoTheta - b.twoTheta);
    setRawPeaks(sorted.map((r) => `${r.twoTheta.toFixed(3)}:${Math.round(r.intensity ?? 100)}`).join(', '));
    setRawHKL(sorted.map((r) => r.hkl || '').join(', '));
    setActivePeakIndex(0);
    playSynthTone('tick');
  };

  const handleBulkPaste = (mode: 'replace' | 'append') => {
    const tokens = pasteInput
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const parsedEntries: string[] = [];
    for (const token of tokens) {
      const parts = token.split(/[:\s\t]+/).filter(Boolean);
      const tt = parseFloat(parts[0]);
      if (Number.isFinite(tt) && tt > 0.5 && tt < 179.5) {
        const inten = parts[1] ? parseFloat(parts[1]) : 75;
        const safeInt = Number.isFinite(inten) ? Math.max(1, Math.min(100, Math.round(inten))) : 75;
        parsedEntries.push(`${tt.toFixed(3)}:${safeInt}`);
      }
    }

    if (parsedEntries.length === 0) return;
    if (mode === 'replace') {
      setRawPeaks(parsedEntries.join(', '));
      setRawHKL('');
      setActivePeakIndex(0);
    } else {
      setRawPeaks(rawPeaks.trim() ? `${rawPeaks.trim()}, ${parsedEntries.join(', ')}` : parsedEntries.join(', '));
    }
    setPasteInput('');
    setShowPasteBox(false);
    playSynthTone('chime');
  };

  const handleCopyCsv = () => {
    const header = 'Peak,2Theta_deg,d_spacing_A,Q_A-1,hkl,Intensity_pct';
    const rows = results.map(
      (r, i) =>
        `${i + 1},${r.twoTheta.toFixed(4)},${r.dSpacing.toFixed(5)},${r.qVector.toFixed(5)},${r.hkl || ''},${Math.round(r.intensity ?? 100)}`
    );
    navigator.clipboard?.writeText([header, ...rows].join('\n'));
    setCopiedCsv(true);
    setTimeout(() => setCopiedCsv(false), 1800);
  };

  // Auto-indexer
  const autoIndexResult = useMemo(
    () => autoIndexCubicReflections(results, crystalSystem),
    [results, crystalSystem]
  );

  const handleApplyAutoIndex = () => {
    if (!autoIndexResult) return;
    setCrystalSystem(autoIndexResult.system);
    setRawHKL(autoIndexResult.hkls.join(', '));
    setCalcLatticeA(Number(autoIndexResult.meanA.toFixed(4)));
    playSynthTone('chime');
  };

  // Forward unit cell prediction
  const forwardPrediction = useMemo(() => {
    const d = computeForwardD(crystalSystem, calcLatticeA, calcLatticeC, calcH, calcK, calcL);
    if (!d) return null;
    const sinTheta = wavelength / (2 * d);
    const twoTheta =
      sinTheta > 0 && sinTheta <= 1 ? (2 * Math.asin(sinTheta) * 180) / Math.PI : null;
    const validation = validateHKLAgainstCrystalSystem(
      calcH,
      calcK,
      calcL,
      crystalSystem
    );
    return { d, q: (2 * Math.PI) / d, twoTheta, ...validation };
  }, [crystalSystem, calcLatticeA, calcLatticeC, calcH, calcK, calcL, wavelength]);

  // Quick preview table of first 8 allowed reflections for Forward Predictor
  const predictedFamily = useMemo(() => {
    const items: { hkl: string; d: number; twoTheta: number; q: number }[] = [];
    const seen = new Set<string>();
    const maxIdx = crystalSystem === 'Hexagonal' || crystalSystem === 'Tetragonal' ? 3 : 4;
    for (let h = 0; h <= maxIdx; h++) {
      for (let k = 0; k <= h; k++) {
        for (let l = 0; l <= maxIdx; l++) {
          if (h === 0 && k === 0 && l === 0) continue;
          const validation = validateHKLAgainstCrystalSystem(h, k, l, crystalSystem);
          if (!validation.valid) continue;
          const d = computeForwardD(crystalSystem, calcLatticeA, calcLatticeC, h, k, l);
          if (!d) continue;
          const sinT = wavelength / (2 * d);
          if (sinT <= 0.02 || sinT >= 0.99) continue;
          const twoTheta = (2 * Math.asin(sinT) * 180) / Math.PI;
          const key = twoTheta.toFixed(2);
          if (seen.has(key)) continue;
          seen.add(key);
          items.push({ hkl: `${h}${k}${l}`, d, twoTheta, q: (2 * Math.PI) / d });
        }
      }
    }
    return items.sort((a, b) => a.twoTheta - b.twoTheta).slice(0, 8);
  }, [crystalSystem, calcLatticeA, calcLatticeC, wavelength]);

  // Live Mini-Diffractogram Strip Geometry
  const spectrumModel = useMemo(() => {
    if (results.length === 0) {
      return { minX: 10, maxX: 90, curvePath: '', peaks: [] as { x: number; y: number; r: BraggResult; idx: number }[] };
    }
    const minPeak = Math.min(...results.map((r) => r.twoTheta));
    const maxPeak = Math.max(...results.map((r) => r.twoTheta));
    const minX = Math.max(5, Math.floor((minPeak - 8) / 5) * 5);
    const maxX = Math.min(165, Math.ceil((maxPeak + 8) / 5) * 5);
    const span = Math.max(20, maxX - minX);

    const w = 680;
    const padL = 34;
    const padR = 16;
    const plotW = w - padL - padR;
    const baseY = 92;
    const topY = 18;
    const plotH = baseY - topY;
    const maxInt = Math.max(100, ...results.map((r) => r.intensity ?? 100));

    const toX = (tt: number) => padL + ((tt - minX) / span) * plotW;

    // Synthesize smooth Lorentzian/Gaussian pseudo-Voigt envelope
    const samples = 220;
    const sigma = span * 0.008;
    const pts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const tt = minX + (i / samples) * span;
      let ySum = 0;
      for (const r of results) {
        const amp = (r.intensity ?? 100) / maxInt;
        const dx = tt - r.twoTheta;
        const lorentz = 1 / (1 + (dx / sigma) * (dx / sigma));
        const gauss = Math.exp(-0.5 * (dx / (sigma * 0.85)) ** 2);
        ySum += amp * (0.55 * gauss + 0.45 * lorentz);
      }
      const clamped = Math.min(1.05, ySum);
      const px = toX(tt);
      const py = baseY - clamped * plotH;
      pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }

    const peaks = results.map((r, idx) => ({
      x: toX(r.twoTheta),
      y: baseY - ((r.intensity ?? 100) / maxInt) * plotH,
      r,
      idx
    }));

    return { minX, maxX, curvePath: pts.join(' '), peaks };
  }, [results]);

  // Inline quick-add live d preview
  const quickAddPreviewD = useMemo(() => {
    const tt = parseFloat(newPeak2Theta);
    if (!Number.isFinite(tt) || tt <= 0.5 || tt >= 179.5) return null;
    const sinT = Math.sin((tt / 2) * (Math.PI / 180));
    return sinT > 0 ? wavelength / (2 * sinT) : null;
  }, [newPeak2Theta, wavelength]);

  const primaryAnodes = ANODE_TARGETS.slice(0, 4);
  const secondaryAnodes = ANODE_TARGETS.slice(4);
  const matchedSecondaryAnode = secondaryAnodes.find(
    (a) => Math.abs(wavelength - a.wavelength) < 0.0008
  );

  return (
    <div className="rounded-sm bg-[#0B0F19] border border-slate-800 overflow-hidden shadow-lg shadow-black/25">
      {/* 1. CLEAN HEADER: Sample Identity, Crystal System & Actions */}
      <div className="px-4 py-3 bg-[#070A12] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-cyan-400 shrink-0" />
            <h2 className="text-sm font-semibold tracking-tight text-slate-100">
              Bragg Diffraction Workbench
            </h2>
          </div>

          <span className="hidden sm:inline text-slate-700">|</span>

          {/* Inline Editable Sample ID */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="bragg-sample-id" className="text-[11px] font-mono text-slate-400">
              Sample
            </label>
            <input
              id="bragg-sample-id"
              type="text"
              value={sampleId}
              onChange={(e) => setSampleId(e.target.value)}
              placeholder="Sample ID"
              className="w-36 sm:w-44 px-2 py-1 rounded-sm bg-[#0B0F19] border border-slate-800 hover:border-slate-700 focus:border-cyan-400 text-xs font-mono font-semibold text-slate-100 outline-none transition-colors"
            />
          </div>

          {/* Inline Crystal System Selector */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="bragg-crystal-system" className="text-[11px] font-mono text-slate-400">
              Lattice
            </label>
            <select
              id="bragg-crystal-system"
              value={crystalSystem}
              onChange={(e) => {
                setCrystalSystem(e.target.value);
                playSynthTone('switch');
              }}
              className="px-2 py-1 rounded-sm bg-[#0B0F19] border border-slate-800 hover:border-slate-700 focus:border-cyan-400 text-xs font-mono font-semibold text-cyan-300 outline-none cursor-pointer transition-colors"
            >
              {CRYSTAL_SYSTEMS.map((sys) => (
                <option key={sys.id} value={sys.id}>
                  {sys.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onJumpToModule && (
            <div className="hidden xl:flex items-center gap-1 pr-2 border-r border-slate-800">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mr-1">
                Send to
              </span>
              {[
                { id: 'scherrer', label: 'Scherrer' },
                { id: 'wh', label: 'W-H' },
                { id: 'rietveld', label: 'Rietveld' }
              ].map((dest) => (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => onJumpToModule(dest.id)}
                  className="px-2 py-1 rounded-sm bg-[#0B0F19] hover:bg-slate-800 border border-slate-800 hover:border-slate-600 text-[11px] font-mono text-slate-300 hover:text-cyan-300 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>{dest.label}</span>
                  <ArrowRight className="w-2.5 h-2.5" />
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onSaveSnapshot();
              playSynthTone('chime');
            }}
            className="px-3 py-1.5 rounded-sm bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Save Snapshot</span>
          </button>
        </div>
      </div>

      {/* 2. STREAMLINED X-RAY SOURCE & REFERENCE STANDARDS BAR */}
      <div className="px-4 py-3 bg-[#090D16] border-b border-slate-800 space-y-2.5">
        {/* Row 1: X-Ray Wavelength Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mr-1">
              X-Ray Tube
            </span>
            {primaryAnodes.map((anode) => {
              const isSelected = Math.abs(wavelength - anode.wavelength) < 0.0008;
              return (
                <button
                  key={anode.id}
                  type="button"
                  title={`${anode.label} (${anode.wavelength} Å · ${anode.energyKeV} keV) — ${anode.notes}`}
                  onClick={() => handleAnodeSwitch(anode.wavelength)}
                  className={`px-2.5 py-1 rounded-sm text-xs font-mono border cursor-pointer transition-colors tabular-nums ${
                    isSelected
                      ? 'bg-cyan-500/18 text-cyan-200 border-cyan-400/70 font-bold'
                      : 'bg-[#070A12] text-slate-300 border-slate-800 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {anode.symbol}
                </button>
              );
            })}

            {/* Secondary Anodes Dropdown */}
            <select
              aria-label="More X-ray tube targets"
              value={matchedSecondaryAnode ? matchedSecondaryAnode.id : ''}
              onChange={(e) => {
                const chosen = secondaryAnodes.find((a) => a.id === e.target.value);
                if (chosen) handleAnodeSwitch(chosen.wavelength);
              }}
              className={`px-2 py-1 rounded-sm text-xs font-mono border outline-none cursor-pointer transition-colors ${
                matchedSecondaryAnode
                  ? 'bg-cyan-500/18 text-cyan-200 border-cyan-400/70 font-bold'
                  : 'bg-[#070A12] text-slate-400 border-slate-800 hover:border-slate-600'
              }`}
            >
              <option value="">More tubes...</option>
              {secondaryAnodes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.symbol} ({a.wavelength.toFixed(4)} Å)
                </option>
              ))}
            </select>

            {/* Direct Custom λ Input */}
            <div className="flex items-center gap-1 pl-2 ml-1 border-l border-slate-800 font-mono text-xs tabular-nums">
              <span className="text-slate-400">λ =</span>
              <input
                type="text"
                inputMode="decimal"
                aria-label="Custom X-ray wavelength in Angstroms"
                value={wavelengthDraft}
                onChange={(e) => setWavelengthDraft(e.target.value)}
                onBlur={() => {
                  const val = parseFloat(wavelengthDraft);
                  if (Number.isFinite(val) && val > 0.05 && val < 10) {
                    if (Math.abs(val - wavelength) > 0.00001) {
                      handleAnodeSwitch(val);
                    }
                  } else {
                    setWavelengthDraft(wavelength.toFixed(5));
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                }}
                className="w-20 px-1.5 py-0.5 rounded-sm bg-[#070A12] border border-slate-700 focus:border-cyan-400 text-cyan-300 font-bold outline-none"
              />
              <span className="text-slate-400">Å</span>
              <span className="hidden md:inline text-[11px] text-slate-500 ml-1">
                · {energyKeV.toFixed(2)} keV · d_min {ewaldDMin.toFixed(3)} Å
              </span>
            </div>
          </div>

          <label className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-400 hover:text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={preserveDOnAnodeChange}
              onChange={(e) => setPreserveDOnAnodeChange(e.target.checked)}
              className="accent-cyan-400 rounded cursor-pointer"
            />
            <span>Shift 2θ to keep d constant</span>
          </label>
        </div>

        {/* Row 2: 1-Click NIST & Reference Standards */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/70">
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mr-1">
            Load Standard
          </span>
          {QUICK_REFERENCE_MATERIALS.map((mat) => {
            const isActiveMat = sampleId === mat.sampleId;
            return (
              <button
                key={mat.id}
                type="button"
                onClick={() => handleLoadQuickStandard(mat)}
                title={`${mat.name} (${mat.formula}, a = ${mat.a0} Å)`}
                className={`px-2.5 py-1 rounded-sm text-xs font-mono border cursor-pointer transition-colors ${
                  isActiveMat
                    ? 'bg-emerald-500/15 border-emerald-400/70 text-emerald-300 font-bold'
                    : 'bg-[#070A12] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                {mat.shortName}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. ALWAYS-VISIBLE INSTANT BRAGG CONVERTER BAR (2θ ⇄ d ⇄ Q) */}
      <div className="px-4 py-3 bg-[#070A12] border-b border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-xs font-semibold text-slate-200">
              Instant Bragg Calculator
            </span>
            <span className="text-[11px] font-mono text-slate-500 hidden sm:inline">
              Type any value to convert live (λ = 2d·sinθ)
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400 tabular-nums">
            <span>
              θ = <strong className="text-slate-200">{convValid ? (parsedConv2T / 2).toFixed(3) : '—'}°</strong>
            </span>
            <span className="hidden sm:inline">
              sinθ/λ = <strong className="text-emerald-400">{convSinThetaOverLambda > 0 ? convSinThetaOverLambda.toFixed(4) : '—'} Å⁻¹</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end font-mono tabular-nums">
          <div className="sm:col-span-3">
            <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
              Diffraction Angle 2θ (°)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={convTwoTheta}
              onChange={(e) => handleConvTwoThetaChange(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-sm bg-[#0B0F19] border border-slate-700 focus:border-cyan-400 text-sm font-bold text-slate-100 outline-none transition-colors"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
              d-Spacing (Å)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={convD}
              onChange={(e) => handleConvDChange(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-sm bg-[#0B0F19] border border-slate-700 focus:border-cyan-400 text-sm font-bold text-cyan-300 outline-none transition-colors"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
              Scattering Vector Q (Å⁻¹)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={convQ}
              onChange={(e) => handleConvQChange(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-sm bg-[#0B0F19] border border-slate-700 focus:border-cyan-400 text-sm font-bold text-emerald-300 outline-none transition-colors"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="button"
              disabled={!convValid}
              onClick={() => {
                if (convValid) {
                  handleAddRow(parsedConv2T, '', 60);
                }
              }}
              className="w-full py-1.5 px-3 rounded-sm bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 border border-cyan-500/50 text-cyan-300 font-mono text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add to Peak List</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. LIVE VISUAL FEEDBACK STRIP: Interactive Mini-Diffractogram + Toggleable CAD Ray Schematic */}
      <div className="px-4 py-3 bg-[#090D16] border-b border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-semibold text-slate-200">
              Live Diffraction Pattern &amp; Geometry
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              · Focused: ({activePeak.hkl || `#${activePeakIndex + 1}`}) at 2θ = {activePeak.twoTheta.toFixed(2)}° → d = {activePeak.dSpacing.toFixed(4)} Å
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowCadPanel((prev) => !prev)}
            className="px-2.5 py-1 rounded-sm bg-[#070A12] border border-slate-800 hover:border-slate-600 text-[11px] font-mono text-slate-300 hover:text-cyan-300 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {showCadPanel ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            <span>{showCadPanel ? 'Hide Ray & Ewald Diagram' : 'Show Ray & Ewald Diagram'}</span>
          </button>
        </div>

        {/* Interactive Clickable Diffractogram Strip */}
        <div className="rounded-sm bg-[#070A12] border border-slate-800 px-2 pt-2 pb-1">
          <div className="flex items-center justify-between px-2 pb-1 text-[10px] font-mono text-slate-400 tabular-nums">
            <span>Click any peak to focus &amp; inspect</span>
            {hoveredSpectrumIdx !== null && results[hoveredSpectrumIdx] ? (
              <span className="text-cyan-300 font-semibold">
                ({results[hoveredSpectrumIdx].hkl || `#${hoveredSpectrumIdx + 1}`}) · 2θ ={' '}
                {results[hoveredSpectrumIdx].twoTheta.toFixed(3)}° · d ={' '}
                {results[hoveredSpectrumIdx].dSpacing.toFixed(4)} Å · Q ={' '}
                {results[hoveredSpectrumIdx].qVector.toFixed(3)} Å⁻¹
              </span>
            ) : (
              <span>
                Range: {spectrumModel.minX}°–{spectrumModel.maxX}° 2θ · {results.length} peaks
              </span>
            )}
          </div>

          <svg viewBox="0 0 680 112" className="w-full h-24 sm:h-28 select-none">
            <defs>
              <linearGradient id="braggMiniArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal baseline & subtle gridlines */}
            {[28, 60, 92].map((gy) => (
              <line
                key={gy}
                x1="34"
                y1={gy}
                x2="664"
                y2={gy}
                stroke={gy === 92 ? '#334155' : '#1e293b'}
                strokeWidth={gy === 92 ? '1' : '0.6'}
                strokeDasharray={gy === 92 ? undefined : '3 3'}
              />
            ))}

            {/* Axis ticks */}
            {Array.from({ length: 7 }).map((_, i) => {
              const frac = i / 6;
              const x = 34 + frac * 630;
              const val = spectrumModel.minX + frac * (spectrumModel.maxX - spectrumModel.minX);
              return (
                <g key={i}>
                  <line x1={x} y1="92" x2={x} y2="96" stroke="#475569" strokeWidth="1" />
                  <text
                    x={x}
                    y="107"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {val.toFixed(0)}°
                  </text>
                </g>
              );
            })}

            {/* Continuous profile envelope */}
            {spectrumModel.curvePath && (
              <>
                <path
                  d={`${spectrumModel.curvePath} L 664 92 L 34 92 Z`}
                  fill="url(#braggMiniArea)"
                />
                <path
                  d={spectrumModel.curvePath}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.4"
                  strokeOpacity="0.8"
                />
              </>
            )}

            {/* Interactive Peak Stems & Clickable Hit Targets */}
            {spectrumModel.peaks.map(({ x, y, r, idx }) => {
              const isFocused = idx === activePeakIndex;
              const isHovered = idx === hoveredSpectrumIdx;
              return (
                <g
                  key={`mini-pk-${idx}-${r.twoTheta}`}
                  className="cursor-pointer"
                  onClick={() => {
                    setActivePeakIndex(idx);
                    playSynthTone('tick');
                  }}
                  onMouseEnter={() => setHoveredSpectrumIdx(idx)}
                  onMouseLeave={() => setHoveredSpectrumIdx(null)}
                >
                  {/* Generous invisible hit area for effortless clicking */}
                  <rect x={x - 10} y="10" width="20" height="84" fill="transparent" />
                  <line
                    x1={x}
                    y1="92"
                    x2={x}
                    y2={y}
                    stroke={isFocused ? '#22d3ee' : isHovered ? '#34d399' : '#38bdf8'}
                    strokeWidth={isFocused ? '2.4' : isHovered ? '2' : '1.2'}
                    strokeOpacity={isFocused || isHovered ? 1 : 0.7}
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={isFocused ? '4' : isHovered ? '3.4' : '2.4'}
                    fill={isFocused ? '#22d3ee' : isHovered ? '#34d399' : '#0B0F19'}
                    stroke={isFocused ? '#ffffff' : '#38bdf8'}
                    strokeWidth="1.2"
                  />
                  {(isFocused || isHovered || results.length <= 10) && (
                    <text
                      x={x}
                      y={Math.max(12, y - 6)}
                      textAnchor="middle"
                      fill={isFocused ? '#67e8f9' : isHovered ? '#6ee7b7' : '#94a3b8'}
                      fontSize={isFocused ? '8.5' : '7.5'}
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight={isFocused ? '700' : '500'}
                    >
                      {r.hkl ? `(${r.hkl})` : `${r.twoTheta.toFixed(1)}°`}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Toggleable Precision Bragg CAD & Ewald Sphere Schematic */}
        {showCadPanel && (
          <BraggCadSchematic
            wavelength={wavelength}
            activeTwoTheta={activePeak.twoTheta}
            activeDSpacing={activePeak.dSpacing}
            activeQVector={activePeak.qVector}
            activeHkl={activePeak.hkl}
            crystalSystem={crystalSystem}
            reflectionCount={results.length}
          />
        )}
      </div>

      {/* 5. CLEAN 3-MODE TOOL TABS */}
      <div className="px-4 py-2 bg-[#070A12] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'table' as const, label: 'Peak List & Auto-Indexer', icon: Layers },
            { id: 'forward_calc' as const, label: 'Unit Cell Predictor (a, c → 2θ)', icon: Calculator },
            { id: 'ray_optics' as const, label: 'Goniometer Calibration', icon: Sliders }
          ].map((tab) => {
            const Icon = tab.icon;
            const isTabActive = workbenchTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setWorkbenchTab(tab.id);
                  playSynthTone('switch');
                }}
                className={`px-3 py-1.5 rounded-sm text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 border ${
                  isTabActive
                    ? 'bg-cyan-500/15 text-cyan-200 border-cyan-400/60 font-semibold'
                    : 'bg-[#0B0F19] text-slate-400 hover:text-slate-100 border-slate-800 hover:border-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.id === 'ray_optics' && hasCalibrationOffset && (
                  <span className="ml-1 text-[10px] font-mono text-amber-300 tabular-nums">
                    (Active)
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {hasCalibrationOffset && workbenchTab !== 'ray_optics' && (
          <button
            type="button"
            onClick={() => setWorkbenchTab('ray_optics')}
            className="text-[11px] font-mono text-amber-300 hover:text-amber-200 cursor-pointer tabular-nums"
          >
            Calibration active: Δ2θ₀ {zeroShift >= 0 ? '+' : ''}
            {zeroShift.toFixed(3)}° · s {sampleDisplacement >= 0 ? '+' : ''}
            {sampleDisplacement.toFixed(3)} mm
          </button>
        )}
      </div>

      {/* TAB 1: EFFORTLESS PEAK EDITOR, QUICK PASTE & AUTO-INDEXER */}
      {workbenchTab === 'table' && (
        <div className="p-4 space-y-4 bg-[#070A12]">
          {/* Quick Inline Add Peak Bar & Bulk Actions */}
          <div className="p-3 rounded-sm bg-[#0B0F19] border border-slate-800 space-y-3">
            <form
              onSubmit={handleInlineQuickAdd}
              className="flex flex-wrap items-end justify-between gap-2.5"
            >
              <div className="flex flex-wrap items-end gap-2">
                <div>
                  <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-1">
                    Add Peak 2θ (°)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 47.30"
                    value={newPeak2Theta}
                    onChange={(e) => setNewPeak2Theta(e.target.value)}
                    className="w-28 px-2.5 py-1.5 rounded-sm bg-[#070A12] border border-slate-700 focus:border-cyan-400 text-xs font-mono font-bold text-slate-100 tabular-nums outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-1">
                    (hkl) Optional
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 220"
                    value={newPeakHkl}
                    onChange={(e) => setNewPeakHkl(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-sm bg-[#070A12] border border-slate-700 focus:border-cyan-400 text-xs font-mono text-emerald-300 outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-1">
                    Int (%)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newPeakInt}
                    onChange={(e) => setNewPeakInt(e.target.value)}
                    className="w-16 px-2 py-1.5 rounded-sm bg-[#070A12] border border-slate-700 focus:border-cyan-400 text-xs font-mono text-center text-slate-200 tabular-nums outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={quickAddPreviewD === null}
                  className="px-3 py-1.5 rounded-sm bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-mono text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Peak</span>
                </button>

                {quickAddPreviewD !== null && (
                  <span className="text-[11px] font-mono text-cyan-300 pb-1.5 tabular-nums">
                    → d = {quickAddPreviewD.toFixed(4)} Å
                  </span>
                )}
              </div>

              {/* Utility Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowPasteBox((prev) => !prev)}
                  className={`px-2.5 py-1.5 rounded-sm text-xs font-mono border flex items-center gap-1.5 cursor-pointer transition-colors ${
                    showPasteBox
                      ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                      : 'bg-[#070A12] border-slate-800 hover:border-slate-600 text-slate-300'
                  }`}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste List</span>
                </button>

                <button
                  type="button"
                  onClick={handleSortByTwoTheta}
                  title="Sort reflections by ascending 2θ"
                  className="px-2.5 py-1.5 rounded-sm bg-[#070A12] border border-slate-800 hover:border-slate-600 text-xs font-mono text-slate-300 flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>Sort 2θ</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyCsv}
                  className="px-2.5 py-1.5 rounded-sm bg-[#070A12] border border-slate-800 hover:border-slate-600 text-xs font-mono text-slate-300 flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copiedCsv ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy CSV</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Quick Bulk Paste Drawer */}
            {showPasteBox && (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                  <span>
                    Paste 2θ angles separated by commas, spaces, or new lines (optional{' '}
                    <code className="text-cyan-300">2θ:intensity</code>)
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  placeholder="Example: 28.442:100, 47.302:55, 56.121:30 or one angle per line"
                  className="w-full px-3 py-2 rounded-sm bg-[#070A12] border border-slate-700 focus:border-cyan-400 text-xs font-mono text-slate-100 outline-none"
                />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPasteBox(false)}
                    className="px-2.5 py-1 rounded-sm text-xs font-mono text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkPaste('append')}
                    disabled={!pasteInput.trim()}
                    className="px-3 py-1 rounded-sm bg-[#070A12] border border-slate-700 hover:border-cyan-400 text-xs font-mono text-slate-200 disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    Append to Current
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkPaste('replace')}
                    disabled={!pasteInput.trim()}
                    className="px-3 py-1 rounded-sm bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono font-bold disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    Replace Peak List
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Interactive Reflection Table */}
          <div className="overflow-x-auto rounded-sm border border-slate-800 bg-[#0B0F19]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#070A12] border-b border-slate-800 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  <th className="px-2.5 py-2.5 text-center w-10">#</th>
                  <th className="px-2.5 py-2.5">2θ (°)</th>
                  <th className="px-2.5 py-2.5">d-Spacing (Å)</th>
                  <th className="px-2.5 py-2.5 hidden sm:table-cell">Q (Å⁻¹)</th>
                  <th className="px-2.5 py-2.5">Miller (hkl)</th>
                  <th className="px-2.5 py-2.5">Rel. Int (%)</th>
                  <th className="px-2.5 py-2.5">Rule ({crystalSystem})</th>
                  <th className="px-2 py-2.5 w-10 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {results.map((r, idx) => (
                  <EditableReflectionRow
                    key={`bragg-row-${idx}`}
                    index={idx}
                    result={r}
                    isActive={idx === activePeakIndex}
                    crystalSystem={crystalSystem}
                    canDelete={results.length > 1}
                    onSelect={() => {
                      setActivePeakIndex(idx);
                      playSynthTone('tick');
                    }}
                    onCommit={(tt, hkl, inten) => handleUpdateRow(idx, tt, hkl, inten)}
                    onDelete={() => handleDeleteRow(idx)}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Streamlined Cubic Bravais Auto-Indexer Card */}
          {autoIndexResult && (
            <div className="rounded-sm bg-[#0B0F19] border border-slate-800 overflow-hidden">
              <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Wand2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-xs font-semibold text-slate-100">
                      Cubic Bravais Auto-Indexer
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-300">
                    <span>
                      Best match:{' '}
                      <strong className="text-emerald-300">{autoIndexResult.system}</strong>
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      a ={' '}
                      <strong className="text-cyan-300">
                        {autoIndexResult.meanA.toFixed(4)} ± {autoIndexResult.stdA.toFixed(4)} Å
                      </strong>
                    </span>
                    <span className="text-slate-600 hidden sm:inline">·</span>
                    <span className="hidden sm:inline text-slate-400">
                      RMS ΔN = {autoIndexResult.rmsError.toFixed(3)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRatioLadder((prev) => !prev)}
                    className="px-2.5 py-1.5 rounded-sm bg-[#070A12] border border-slate-800 hover:border-slate-600 text-[11px] font-mono text-slate-300 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>Sin²θ Ratios</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        showRatioLadder ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyAutoIndex}
                    className="px-3 py-1.5 rounded-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Target className="w-3.5 h-3.5" />
                    <span>Apply ({autoIndexResult.system})</span>
                  </button>
                </div>
              </div>

              {showRatioLadder && (
                <div className="px-4 py-3 border-t border-slate-800 bg-[#070A12] grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 font-mono tabular-nums">
                  {results.slice(0, 6).map((r, i) => {
                    const s0 = Math.pow(Math.sin((results[0].twoTheta / 2) * (Math.PI / 180)), 2);
                    const si = Math.pow(Math.sin((r.twoTheta / 2) * (Math.PI / 180)), 2);
                    const ratio = s0 > 0 ? si / s0 : 1;
                    return (
                      <div
                        key={`ratio-${i}`}
                        className="p-2 rounded-sm bg-[#0B0F19] border border-slate-800"
                      >
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>Peak {i + 1}</span>
                          <span className="text-emerald-400 font-bold">
                            ({autoIndexResult.hkls[i]})
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-100 mt-1">
                          {ratio.toFixed(3)}×
                        </div>
                        <div className="text-[10px] text-cyan-400 mt-0.5">
                          a = {autoIndexResult.aValues[i].toFixed(4)} Å
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FORWARD UNIT CELL (a, c) + (hkl) PREDICTOR */}
      {workbenchTab === 'forward_calc' && (
        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#070A12]">
          {/* Left: Single (hkl) Predictor & Harmonic Orders */}
          <div className="lg:col-span-5 p-4 rounded-sm bg-[#0B0F19] border border-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-emerald-400" />
                <h4 className="text-xs font-semibold text-slate-100">
                  Predict Reflection from Unit Cell
                </h4>
              </div>
              <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                {crystalSystem}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono tabular-nums">
              <div className={crystalSystem === 'Hexagonal' || crystalSystem === 'Tetragonal' ? 'col-span-1' : 'col-span-2'}>
                <label className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">
                  a (Å)
                </label>
                <input
                  type="number"
                  step="0.005"
                  value={calcLatticeA}
                  onChange={(e) => setCalcLatticeA(parseFloat(e.target.value) || 3.5)}
                  className="w-full px-2.5 py-1.5 rounded-sm bg-[#070A12] border border-slate-700 text-xs font-bold text-slate-100 focus:border-emerald-400 outline-none"
                />
              </div>
              {(crystalSystem === 'Hexagonal' || crystalSystem === 'Tetragonal') && (
                <div className="col-span-1">
                  <label className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">
                    c (Å)
                  </label>
                  <input
                    type="number"
                    step="0.005"
                    value={calcLatticeC}
                    onChange={(e) => setCalcLatticeC(parseFloat(e.target.value) || 4.6)}
                    className="w-full px-2.5 py-1.5 rounded-sm bg-[#070A12] border border-slate-700 text-xs font-bold text-slate-100 focus:border-emerald-400 outline-none"
                  />
                </div>
              )}
              <div>
                <label className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">h</label>
                <input
                  type="number"
                  min="0"
                  max="9"
                  value={calcH}
                  onChange={(e) => setCalcH(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-2 py-1.5 rounded-sm bg-[#070A12] border border-slate-700 text-xs font-bold text-center text-slate-100 focus:border-emerald-400 outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">k</label>
                <input
                  type="number"
                  min="0"
                  max="9"
                  value={calcK}
                  onChange={(e) => setCalcK(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-2 py-1.5 rounded-sm bg-[#070A12] border border-slate-700 text-xs font-bold text-center text-slate-100 focus:border-emerald-400 outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">l</label>
                <input
                  type="number"
                  min="0"
                  max="9"
                  value={calcL}
                  onChange={(e) => setCalcL(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-2 py-1.5 rounded-sm bg-[#070A12] border border-slate-700 text-xs font-bold text-center text-slate-100 focus:border-emerald-400 outline-none"
                />
              </div>
            </div>

            {forwardPrediction && (
              <div className="p-3 rounded-sm bg-[#070A12] border border-slate-800 space-y-2 font-mono text-xs tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">
                    d_({calcH}{calcK}{calcL})
                  </span>
                  <strong className="text-cyan-300">{forwardPrediction.d.toFixed(4)} Å</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Predicted 2θ</span>
                  <strong className="text-emerald-300">
                    {forwardPrediction.twoTheta !== null
                      ? `${forwardPrediction.twoTheta.toFixed(3)}°`
                      : 'Outside Ewald Sphere (2d < λ)'}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Extinction Rule</span>
                  <span
                    className={
                      forwardPrediction.valid
                        ? 'text-emerald-400 font-semibold'
                        : 'text-rose-400 font-semibold'
                    }
                  >
                    {forwardPrediction.valid ? 'Allowed' : forwardPrediction.reason}
                  </span>
                </div>
              </div>
            )}

            {forwardPrediction && forwardPrediction.twoTheta !== null && (
              <button
                type="button"
                onClick={() =>
                  handleAddRow(
                    forwardPrediction.twoTheta!,
                    `${calcH}${calcK}${calcL}`,
                    forwardPrediction.valid ? 75 : 15
                  )
                }
                className="w-full py-2 rounded-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono text-xs font-bold cursor-pointer transition-colors"
              >
                + Add ({calcH}{calcK}{calcL}) at {forwardPrediction.twoTheta.toFixed(2)}°
              </button>
            )}

            {/* Harmonic Reflection Orders (n = 1, 2, 3) for Instant Converter d */}
            <div className="pt-2 border-t border-slate-800">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                Higher-Order Harmonics (for d = {Number.isFinite(parsedConvD) ? parsedConvD.toFixed(4) : '—'} Å)
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono text-center tabular-nums">
                {[1, 2, 3].map((orderN) => {
                  const sinN =
                    Number.isFinite(parsedConvD) && parsedConvD > 0
                      ? (orderN * wavelength) / (2 * parsedConvD)
                      : 2;
                  const angle2T =
                    sinN > 0 && sinN <= 1
                      ? `${((2 * Math.asin(sinN) * 180) / Math.PI).toFixed(2)}°`
                      : 'N/A';
                  return (
                    <div
                      key={orderN}
                      className="p-2 rounded-sm bg-[#070A12] border border-slate-800"
                    >
                      <div className="text-[10px] text-slate-500">n = {orderN}</div>
                      <div className="text-xs font-bold text-slate-200 mt-0.5">{angle2T}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: First 8 Allowed Reflections Table (1-Click Load All) */}
          <div className="lg:col-span-7 p-4 rounded-sm bg-[#0B0F19] border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
              <div>
                <h4 className="text-xs font-semibold text-slate-100">
                  Predicted Allowed Peaks ({crystalSystem}, a = {calcLatticeA.toFixed(3)} Å)
                </h4>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                  Click any peak to append, or replace your entire peak list in one click.
                </p>
              </div>
              {predictedFamily.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRawPeaks(
                      predictedFamily
                        .map((p, i) => `${p.twoTheta.toFixed(3)}:${Math.max(15, 100 - i * 11)}`)
                        .join(', ')
                    );
                    setRawHKL(predictedFamily.map((p) => p.hkl).join(', '));
                    setActivePeakIndex(0);
                    setWorkbenchTab('table');
                    playSynthTone('chime');
                  }}
                  className="px-3 py-1.5 rounded-sm bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono text-xs font-bold cursor-pointer transition-colors"
                >
                  Load All {predictedFamily.length} Peaks
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 px-2">(hkl)</th>
                    <th className="py-2 px-2">2θ (°)</th>
                    <th className="py-2 px-2">d (Å)</th>
                    <th className="py-2 px-2">Q (Å⁻¹)</th>
                    <th className="py-2 px-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {predictedFamily.map((item) => (
                    <tr key={item.hkl} className="hover:bg-slate-900/70 transition-colors">
                      <td className="py-2 px-2 font-bold text-emerald-300">({item.hkl})</td>
                      <td className="py-2 px-2 text-slate-100 font-semibold">
                        {item.twoTheta.toFixed(3)}°
                      </td>
                      <td className="py-2 px-2 text-cyan-300">{item.d.toFixed(4)}</td>
                      <td className="py-2 px-2 text-slate-400">{item.q.toFixed(3)}</td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleAddRow(item.twoTheta, item.hkl, 70)}
                          className="px-2 py-1 rounded-sm bg-[#070A12] border border-slate-700 hover:border-cyan-400 text-[11px] text-cyan-300 cursor-pointer transition-colors"
                        >
                          + Add
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GONIOMETER ALIGNMENT & CALIBRATION */}
      {workbenchTab === 'ray_optics' && (
        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center bg-[#070A12]">
          {/* Left 5 Cols: Sliders */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-100">
                Bragg–Brentano Zero &amp; Height Calibration
              </h4>
              <button
                type="button"
                onClick={() => {
                  setZeroShift(0);
                  setSampleDisplacement(0);
                  setGoniometerRadius(240);
                  playSynthTone('tick');
                }}
                className="text-[11px] font-mono text-slate-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset to 0</span>
              </button>
            </div>

            <div className="space-y-4 bg-[#0B0F19] p-4 rounded-sm border border-slate-800">
              <div>
                <div className="flex justify-between text-xs font-mono mb-1.5 tabular-nums">
                  <span className="text-slate-400">Zero-Point Offset (Δ2θ₀)</span>
                  <strong className="text-cyan-300">
                    {zeroShift >= 0 ? `+${zeroShift.toFixed(3)}` : zeroShift.toFixed(3)}°
                  </strong>
                </div>
                <input
                  type="range"
                  min="-0.5"
                  max="0.5"
                  step="0.005"
                  value={zeroShift}
                  onChange={(e) => setZeroShift(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono mb-1.5 tabular-nums">
                  <span className="text-slate-400">Sample Height Displacement (s)</span>
                  <strong className="text-emerald-300">
                    {sampleDisplacement >= 0
                      ? `+${sampleDisplacement.toFixed(3)}`
                      : sampleDisplacement.toFixed(3)}{' '}
                    mm
                  </strong>
                </div>
                <input
                  type="range"
                  min="-0.4"
                  max="0.4"
                  step="0.005"
                  value={sampleDisplacement}
                  onChange={(e) => setSampleDisplacement(parseFloat(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
                <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                  Induced shift at {activePeak.twoTheta.toFixed(1)}°:{' '}
                  <span className="text-amber-300 font-semibold">
                    {(
                      ((-2 *
                        sampleDisplacement *
                        Math.cos((activePeak.twoTheta / 2) * (Math.PI / 180))) /
                        (goniometerRadius || 240)) *
                      (180 / Math.PI)
                    ).toFixed(4)}
                    °
                  </span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono mb-1.5 tabular-nums">
                  <span className="text-slate-400">Goniometer Radius (R)</span>
                  <strong className="text-cyan-300">{goniometerRadius} mm</strong>
                </div>
                <div className="flex gap-1.5">
                  {[185, 200, 240, 285, 320].map((rVal) => (
                    <button
                      key={rVal}
                      type="button"
                      onClick={() => setGoniometerRadius(rVal)}
                      className={`flex-1 py-1.5 rounded-sm text-xs font-mono font-bold border cursor-pointer transition-colors tabular-nums ${
                        goniometerRadius === rVal
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                          : 'bg-[#070A12] text-slate-300 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      {rVal}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right 7 Cols: Dual-Viewport Wave-Interference & Goniometer Circle SVG */}
          <div className="lg:col-span-7 bg-[#0B0F19] rounded-sm border border-slate-800 p-3 flex flex-col items-center">
            {(() => {
              const thetaDeg = Math.max(8, Math.min(72, activePeak.twoTheta / 2));
              const thetaRad = (thetaDeg * Math.PI) / 180;
              const dPx = 36;
              const cx = 135;
              const cy = 96;
              const rayLen = 105;

              const srcX = cx - rayLen * Math.cos(thetaRad);
              const srcY = cy - rayLen * Math.sin(thetaRad);
              const detX = cx + rayLen * Math.cos(thetaRad);
              const detY = cy - rayLen * Math.sin(thetaRad);

              const cy2 = cy + dPx;
              const pA_X = cx - dPx * Math.sin(thetaRad) * Math.cos(thetaRad);
              const pA_Y = cy + dPx * Math.cos(thetaRad) * Math.cos(thetaRad);
              const pB_X = cx + dPx * Math.sin(thetaRad) * Math.cos(thetaRad);
              const pB_Y = pA_Y;

              const inducedDegShift =
                zeroShift +
                ((-2 * sampleDisplacement * Math.cos(thetaRad)) / (goniometerRadius || 240)) *
                  (180 / Math.PI);
              const phaseMismatchRad = inducedDegShift * 3.5;

              const wave1Pts: string[] = [];
              const wave2Pts: string[] = [];
              const sumWavePts: string[] = [];
              for (let i = 0; i <= 60; i++) {
                const wx = 18 + (i / 60) * 234;
                const phase = (i / 60) * 4 * Math.PI;
                const y1 = 196 - 8 * Math.cos(phase);
                const y2 = 196 - 8 * Math.cos(phase + phaseMismatchRad);
                const ySum = 196 - 8 * (Math.cos(phase) + Math.cos(phase + phaseMismatchRad));
                wave1Pts.push(`${wx.toFixed(1)},${y1.toFixed(1)}`);
                wave2Pts.push(`${wx.toFixed(1)},${y2.toFixed(1)}`);
                sumWavePts.push(`${wx.toFixed(1)},${ySum.toFixed(1)}`);
              }

              const gCx = 415;
              const gCy = 118;
              const gR = 76;
              const gSrcX = gCx - gR * Math.cos(thetaRad);
              const gSrcY = gCy - gR * Math.sin(thetaRad);
              const gDetX = gCx + gR * Math.cos(thetaRad);
              const gDetY = gCy - gR * Math.sin(thetaRad);
              const dispPx = Math.max(-18, Math.min(18, -sampleDisplacement * 35));

              return (
                <svg viewBox="0 0 545 228" className="w-full h-auto select-none">
                  <rect x="6" y="6" width="262" height="216" rx="3" fill="#070A12" stroke="#1e293b" />
                  <text x="16" y="22" fill="#94a3b8" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                    A · BRAGG PATH DIFFERENCE (2d·sinθ = nλ)
                  </text>

                  {[0, 1, 2].map((layer) => {
                    const y = cy + layer * dPx;
                    return (
                      <g key={layer}>
                        <line
                          x1="22"
                          y1={y}
                          x2="248"
                          y2={y}
                          stroke="#334155"
                          strokeWidth="1.2"
                          strokeDasharray="4 3"
                        />
                        {Array.from({ length: 7 }).map((_, aIdx) => (
                          <circle
                            key={aIdx}
                            cx={36 + aIdx * 33}
                            cy={y}
                            r="3.2"
                            fill="#38bdf8"
                            fillOpacity={layer === 0 ? 0.95 : 0.55}
                          />
                        ))}
                      </g>
                    );
                  })}

                  <line x1={srcX} y1={srcY} x2={cx} y2={cy} stroke="#38bdf8" strokeWidth="2" />
                  <line x1={cx} y1={cy} x2={detX} y2={detY} stroke="#22d3ee" strokeWidth="2" />
                  <line x1={srcX} y1={srcY + dPx} x2={cx} y2={cy2} stroke="#38bdf8" strokeWidth="1.4" strokeOpacity="0.7" />
                  <line x1={cx} y1={cy2} x2={detX} y2={detY + dPx} stroke="#22d3ee" strokeWidth="1.4" strokeOpacity="0.7" />

                  <polygon
                    points={`${cx},${cy} ${pA_X},${pA_Y} ${cx},${cy2} ${pB_X},${pB_Y}`}
                    fill="#f59e0b"
                    fillOpacity="0.22"
                    stroke="#f59e0b"
                    strokeWidth="1.2"
                  />

                  <line x1="26" y1={cy} x2="26" y2={cy2} stroke="#f59e0b" strokeWidth="1.5" />
                  <text x="31" y={(cy + cy2) / 2 + 3} fill="#fbbf24" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                    d = {activePeak.dSpacing.toFixed(3)} Å
                  </text>

                  <rect x="14" y="172" width="246" height="42" rx="2" fill="#0B0F19" stroke="#1e293b" />
                  <polyline fill="none" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.55" points={wave1Pts.join(' ')} />
                  <polyline fill="none" stroke="#818cf8" strokeWidth="1" strokeOpacity="0.55" points={wave2Pts.join(' ')} />
                  <polyline fill="none" stroke="#10b981" strokeWidth="1.8" points={sumWavePts.join(' ')} />
                  <text x="20" y="182" fill="#34d399" fontSize="7.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                    E₁+E₂ Superposition (Δφ = {phaseMismatchRad.toFixed(2)} rad)
                  </text>

                  <rect x="276" y="6" width="263" height="216" rx="3" fill="#070A12" stroke="#1e293b" />
                  <text x="286" y="22" fill="#38bdf8" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                    B · BRAGG–BRENTANO θ/2θ CIRCLE
                  </text>

                  <circle
                    cx={gCx}
                    cy={gCy}
                    r={gR}
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="1.4"
                    strokeDasharray="4 3"
                  />

                  <line x1={gCx - 38} y1={gCy} x2={gCx + 38} y2={gCy} stroke="#475569" strokeWidth="2" />
                  {Math.abs(sampleDisplacement) > 0.001 && (
                    <line
                      x1={gCx - 38}
                      y1={gCy + dispPx}
                      x2={gCx + 38}
                      y2={gCy + dispPx}
                      stroke="#10b981"
                      strokeWidth="2.2"
                    />
                  )}

                  <line x1={gSrcX} y1={gSrcY} x2={gCx} y2={gCy + dispPx} stroke="#38bdf8" strokeWidth="2" />
                  <line x1={gCx} y1={gCy + dispPx} x2={gDetX} y2={gDetY} stroke="#22d3ee" strokeWidth="2" />

                  <line x1={gCx} y1={gCy} x2={gCx} y2={gCy - 48} stroke="#f43f5e" strokeWidth="2" />
                  <polygon points={`${gCx},${gCy - 54} ${gCx - 3.5},${gCy - 46} ${gCx + 3.5},${gCy - 46}`} fill="#f43f5e" />
                  <text x={gCx + 6} y={gCy - 42} fill="#fb7185" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                    Q = 4πsinθ/λ
                  </text>

                  <circle cx={gSrcX} cy={gSrcY} r="4.5" fill="#38bdf8" />
                  <text x={gSrcX - 8} y={gSrcY - 8} textAnchor="middle" fill="#38bdf8" fontSize="8" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                    Tube
                  </text>
                  <circle cx={gDetX} cy={gDetY} r="4.5" fill="#22d3ee" />
                  <text x={gDetX + 6} y={gDetY - 8} textAnchor="middle" fill="#22d3ee" fontSize="8" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                    Detector
                  </text>

                  <text x="288" y="198" fill="#cbd5e1" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                    R = {goniometerRadius} mm · ({activePeak.hkl || 'hkl'}) 2θ = {activePeak.twoTheta.toFixed(2)}°
                  </text>
                  <text x="288" y="212" fill="#fbbf24" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                    Total Aberration Δ(2θ) = {inducedDegShift >= 0 ? `+${inducedDegShift.toFixed(4)}` : inducedDegShift.toFixed(4)}°
                  </text>
                </svg>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
