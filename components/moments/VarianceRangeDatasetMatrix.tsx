import React, { useState, useMemo, useCallback } from 'react';
import {
  Database,
  Plus,
  Trash2,
  Check,
  AlertTriangle,
  Sparkles,
  Wand2,
  Eye,
  EyeOff,
  Copy,
  ArrowUpDown,
  Download,
  FileText,
  Sliders,
  Play,
  Table,
  LayoutGrid
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MethodOfMomentsResult } from '../../types';
import { playSynthTone } from '../../utils/sound';
import { useSettings } from '../SettingsContext';
import { isDarkTheme } from '../../utils/themeSystem';

export interface VarianceMatrixRow {
  id: string;
  sigmaDeg: number;
  varianceDeg2: number;
  mu3Rad3?: number;
  mu4Rad4?: number;
  excluded?: boolean;
}

export interface VarianceRangeDatasetMatrixProps {
  inputData: string;
  onInputDataChange: (data: string) => void;
  result?: MethodOfMomentsResult | null;
  twoTheta0: number;
  wavelength: number;
  shapeK?: number;
  onTriggerCalculate?: () => void;
  isReadOnly?: boolean;
  className?: string;
}

export const VARIANCE_REFERENCE_PRESETS = [
  {
    name: 'CeO₂ Nanocrystals (NIST SRM 674b)',
    tag: 'Pure Size Broadening',
    twoTheta0: 28.55,
    wavelength: 1.54056,
    expectedSizeNm: 18.5,
    expectedStrain: 0.0004,
    data: "0.20, 0.00182, 0.000009\n0.30, 0.00285, 0.000022\n0.40, 0.00392, 0.000041\n0.50, 0.00498, 0.000067\n0.60, 0.00605, 0.000099\n0.70, 0.00714, 0.000139\n0.80, 0.00822, 0.000185\n0.90, 0.00931, 0.000238\n1.00, 0.01041, 0.000299",
    desc: 'NIST fluorite ceria nanopowder with linear variance slope and negligible quadratic strain curvature.'
  },
  {
    name: 'Severe Plastic Deformed Ni',
    tag: 'Size + Dislocation Strain',
    twoTheta0: 44.51,
    wavelength: 1.54056,
    expectedSizeNm: 42.0,
    expectedStrain: 0.0028,
    data: "0.20, 0.00210, 0.000012\n0.35, 0.00395, 0.000038\n0.50, 0.00612, 0.000088\n0.65, 0.00862, 0.000168\n0.80, 0.01145, 0.000288\n0.95, 0.01460, 0.000455\n1.10, 0.01810, 0.000680\n1.25, 0.02192, 0.000970",
    desc: 'Dense dislocation forest driving high quadratic curvature in the variance-range plot.'
  },
  {
    name: 'Ultrafine Anatase TiO₂',
    tag: 'High Surface Area',
    twoTheta0: 25.28,
    wavelength: 1.54056,
    expectedSizeNm: 14.2,
    expectedStrain: 0.0008,
    data: "0.25, 0.00295, 0.000021\n0.40, 0.00485, 0.000055\n0.55, 0.00682, 0.000108\n0.70, 0.00886, 0.000182\n0.85, 0.01096, 0.000280\n1.00, 0.01314, 0.000405\n1.15, 0.01538, 0.000558",
    desc: 'Catalytic anatase titania with progressive range truncations up to 1.15 degrees.'
  },
  {
    name: 'Cold-Worked Cu-Al Alloy',
    tag: 'Microstrain Dominant',
    twoTheta0: 43.30,
    wavelength: 1.54056,
    expectedSizeNm: 68.0,
    expectedStrain: 0.0045,
    data: "0.30, 0.00340, 0.000030\n0.50, 0.00650, 0.000100\n0.70, 0.01040, 0.000250\n0.90, 0.01510, 0.000510\n1.10, 0.02060, 0.000920\n1.30, 0.02690, 0.001530",
    desc: 'Heavily deformed face-centered cubic alloy dominated by strain broadening.'
  },
  {
    name: 'Ball-Milled WC-Co Cermet',
    tag: 'Refractory Hardmetal',
    twoTheta0: 35.64,
    wavelength: 1.54056,
    expectedSizeNm: 22.4,
    expectedStrain: 0.0016,
    data: "0.20, 0.00245, 0.000018\n0.35, 0.00460, 0.000062\n0.50, 0.00715, 0.000145\n0.65, 0.01010, 0.000275\n0.80, 0.01342, 0.000460\n0.95, 0.01710, 0.000710\n1.10, 0.02115, 0.001040",
    desc: 'Nano-milled tungsten carbide cermet showing simultaneous size refinement and residual stress.'
  },
  {
    name: 'Deformed 316L Stainless Steel',
    tag: 'Planar Faults',
    twoTheta0: 50.75,
    wavelength: 1.54056,
    expectedSizeNm: 35.0,
    expectedStrain: 0.0022,
    data: "0.25, 0.00280, 0.000028\n0.45, 0.00560, 0.000095\n0.65, 0.00890, 0.000220\n0.85, 0.01275, 0.000430\n1.05, 0.01715, 0.000740\n1.25, 0.02210, 0.001160",
    desc: 'High kurtosis and asymmetric line broadening originating from stacking fault planar defects.'
  }
];

export const VarianceRangeDatasetMatrix: React.FC<VarianceRangeDatasetMatrixProps> = ({
  inputData,
  onInputDataChange,
  result,
  twoTheta0,
  wavelength,
  shapeK = 1.0,
  onTriggerCalculate,
  isReadOnly = false,
  className = ''
}) => {
  const { theme = 'light' } = useSettings();
  const dark = isDarkTheme(theme);

  const [viewMode, setViewMode] = useState<'table' | 'cards' | 'text'>('table');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedPresetIndex, setSelectedPresetIndex] = useState<number | null>(null);
  const [showSynthesizer, setShowSynthesizer] = useState<boolean>(false);

  // Synthesizer controls
  const [targetSizeNm, setTargetSizeNm] = useState<number>(25);
  const [targetMicrostrain, setTargetMicrostrain] = useState<number>(0.002);
  const [targetNoiseLevel, setTargetNoiseLevel] = useState<number>(1.0);
  const [targetNumRanges, setTargetNumRanges] = useState<number>(8);
  const [targetBgBiasPct, setTargetBgBiasPct] = useState<number>(0);

  // Parse input string into matrix rows
  const matrixRows = useMemo<VarianceMatrixRow[]>(() => {
    if (!inputData) return [];
    const lines = inputData.split('\n');
    const rows: VarianceMatrixRow[] = [];

    lines.forEach((line, idx) => {
      const raw = line.trim();
      if (!raw) return;
      const isHeader = (raw.startsWith('#') || raw.startsWith('//')) && !raw.match(/^[#!]\s*\d/);
      if (isHeader) return;

      const isExcluded = raw.startsWith('!') || raw.startsWith('#') || raw.startsWith('//');
      const clean = raw.replace(/^[!#/\s]+/, '');
      const parts = clean.split(/[\s,;\t]+/).map(p => parseFloat(p)).filter(p => !isNaN(p));

      if (parts.length >= 2) {
        const sigmaDeg = parts[0];
        const varianceDeg2 = parts[1];
        let mu3Rad3: number | undefined = undefined;
        let mu4Rad4: number | undefined = undefined;

        if (parts.length === 3) {
          mu4Rad4 = parts[2];
        } else if (parts.length >= 4) {
          mu3Rad3 = parts[2];
          mu4Rad4 = parts[3];
        }

        rows.push({
          id: `row-${idx}-${sigmaDeg}`,
          sigmaDeg,
          varianceDeg2,
          mu3Rad3,
          mu4Rad4,
          excluded: isExcluded
        });
      }
    });

    return rows;
  }, [inputData]);

  // Serialize matrix rows back to text
  const serializeRows = useCallback(
    (rows: VarianceMatrixRow[]) => {
      const text = rows
        .map(r => {
          const prefix = r.excluded ? '# ' : '';
          if (r.mu3Rad3 !== undefined && r.mu4Rad4 !== undefined) {
            return `${prefix}${r.sigmaDeg.toFixed(3)}, ${r.varianceDeg2.toFixed(6)}, ${r.mu3Rad3.toExponential(4)}, ${r.mu4Rad4.toExponential(4)}`;
          }
          if (r.mu4Rad4 !== undefined) {
            return `${prefix}${r.sigmaDeg.toFixed(3)}, ${r.varianceDeg2.toFixed(6)}, ${r.mu4Rad4.toExponential(4)}`;
          }
          return `${prefix}${r.sigmaDeg.toFixed(3)}, ${r.varianceDeg2.toFixed(6)}`;
        })
        .join('\n');
      onInputDataChange(text);
    },
    [onInputDataChange]
  );

  const handleUpdateRow = (id: string, updates: Partial<VarianceMatrixRow>) => {
    const updated = matrixRows.map(r => (r.id === id ? { ...r, ...updates } : r));
    serializeRows(updated);
  };

  const handleToggleExclude = (id: string) => {
    playSynthTone('tick');
    const updated = matrixRows.map(r => (r.id === id ? { ...r, excluded: !r.excluded } : r));
    serializeRows(updated);
  };

  const handleDeleteRow = (id: string) => {
    playSynthTone('tick');
    const updated = matrixRows.filter(r => r.id !== id);
    serializeRows(updated);
  };

  const handleAddRow = () => {
    playSynthTone('tick');
    const lastRow = matrixRows[matrixRows.length - 1];
    const newSigma = lastRow ? parseFloat((lastRow.sigmaDeg + 0.15).toFixed(2)) : 0.2;
    const newVar = lastRow ? parseFloat((lastRow.varianceDeg2 * 1.3).toFixed(6)) : 0.002;
    const newRow: VarianceMatrixRow = {
      id: `row-${Date.now()}`,
      sigmaDeg: newSigma,
      varianceDeg2: newVar,
      excluded: false
    };
    serializeRows([...matrixRows, newRow]);
  };

  const handleSortBySigma = () => {
    playSynthTone('tick');
    const sorted = [...matrixRows].sort((a, b) => a.sigmaDeg - b.sigmaDeg);
    serializeRows(sorted);
  };

  const handlePruneOutliers = () => {
    if (!result || result.points.length < 4) return;
    playSynthTone('success');
    const updated = matrixRows.map((r, idx) => {
      const f = result.fittedPoints[idx];
      if (f?.isOutlier) {
        return { ...r, excluded: true };
      }
      return r;
    });
    serializeRows(updated);
  };

  const handleLoadPreset = (preset: typeof VARIANCE_REFERENCE_PRESETS[0], idx: number) => {
    playSynthTone('success');
    setSelectedPresetIndex(idx);
    onInputDataChange(preset.data);
  };

  // Generate synthetic variance parabola dataset (with optional cubic background drift)
  const handleGenerateSynthetic = () => {
    playSynthTone('success');
    const DEG_TO_RAD = Math.PI / 180;
    const RAD_TO_DEG = 180 / Math.PI;
    const theta0Rad = (twoTheta0 / 2) * DEG_TO_RAD;
    const cosTheta0 = Math.cos(theta0Rad);
    const tanTheta0 = Math.tan(theta0Rad);

    const dVAng = targetSizeNm * 10;
    const k1Rad = (shapeK * wavelength) / (Math.PI * Math.PI * dVAng * cosTheta0);
    const k2Rad = 4 * (targetMicrostrain * targetMicrostrain) * (tanTheta0 * tanTheta0);
    const w0Rad = 0.00001;
    const maxSigDeg = 1.1;

    const rows: VarianceMatrixRow[] = [];
    const step = maxSigDeg / targetNumRanges;

    for (let i = 1; i <= targetNumRanges; i++) {
      const sigDeg = parseFloat((i * step).toFixed(2));
      const sigRad = sigDeg * DEG_TO_RAD;
      const noise = (Math.random() - 0.5) * 2 * (targetNoiseLevel / 100);
      const baseW = w0Rad + k1Rad * sigRad + k2Rad * sigRad * sigRad;
      // Optional cubic background error term proportional to (sigma / sigma_max)^3
      const cubicDrift = (targetBgBiasPct / 100) * baseW * Math.pow(sigDeg / maxSigDeg, 2);
      const wRad2 = Math.max(1e-8, (baseW + cubicDrift) * (1 + noise));
      const wDeg2 = wRad2 * RAD_TO_DEG * RAD_TO_DEG;
      const kurtosisFactor = targetMicrostrain < 0.0015 ? 3.8 : 3.2;
      const mu4Rad4 = kurtosisFactor * wRad2 * wRad2;

      rows.push({
        id: `synth-${i}`,
        sigmaDeg: sigDeg,
        varianceDeg2: parseFloat(wDeg2.toFixed(6)),
        mu4Rad4: parseFloat(mu4Rad4.toExponential(4)),
        excluded: false
      });
    }

    serializeRows(rows);
    setShowSynthesizer(false);
  };

  // Monotonicity verification
  const monotonicityCheck = useMemo(() => {
    const active = matrixRows.filter(r => !r.excluded);
    if (active.length < 2) return { isMonotonic: true, violations: 0 };
    let violations = 0;
    for (let i = 1; i < active.length; i++) {
      if (active[i].varianceDeg2 <= active[i - 1].varianceDeg2) {
        violations++;
      }
    }
    return { isMonotonic: violations === 0, violations };
  }, [matrixRows]);

  const outlierCount = useMemo(
    () => (result ? result.fittedPoints.filter(f => f.isOutlier).length : 0),
    [result]
  );

  // Clipboard copy helpers
  const handleCopy = (format: 'csv' | 'latex' | 'python' | 'tsv') => {
    let output = '';
    const active = matrixRows.filter(r => !r.excluded);

    if (format === 'csv') {
      output =
        'Range_Sigma_deg,Variance_W_deg2,Mu3_rad3,Mu4_rad4\n' +
        active.map(r => `${r.sigmaDeg},${r.varianceDeg2},${r.mu3Rad3 ?? ''},${r.mu4Rad4 ?? ''}`).join('\n');
    } else if (format === 'tsv') {
      output =
        'Range_Sigma_deg\tVariance_W_deg2\tMu3_rad3\tMu4_rad4\n' +
        active.map(r => `${r.sigmaDeg}\t${r.varianceDeg2}\t${r.mu3Rad3 ?? ''}\t${r.mu4Rad4 ?? ''}`).join('\n');
    } else if (format === 'latex') {
      output =
        '\\begin{tabular}{cccc}\n\\toprule\n$\\sigma$ (deg) & $W(\\sigma)$ (deg$^2$) & $\\mu_3$ (rad$^3$) & $\\mu_4$ (rad$^4$) \\\\\n\\midrule\n' +
        active
          .map(
            r =>
              `${r.sigmaDeg.toFixed(2)} & ${r.varianceDeg2.toFixed(6)} & ${r.mu3Rad3 ? r.mu3Rad3.toExponential(2) : '-'} & ${r.mu4Rad4 ? r.mu4Rad4.toExponential(2) : '-'} \\\\`
          )
          .join('\n') +
        '\n\\bottomrule\n\\end{tabular}';
    } else if (format === 'python') {
      const sigmas = active.map(r => r.sigmaDeg).join(', ');
      const vars = active.map(r => r.varianceDeg2).join(', ');
      output = `import numpy as np\n\nsigma_deg = np.array([${sigmas}])\nvariance_deg2 = np.array([${vars}])\n\n# Convert to radians\nsigma_rad = np.radians(sigma_deg)\nvariance_rad2 = variance_deg2 * (np.pi / 180)**2\n`;
    }

    navigator.clipboard.writeText(output);
    setCopiedKey(format);
    playSynthTone('success');
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleDownloadCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Range_Sigma_deg,Variance_W_deg2,Mu3_rad3,Mu4_rad4,Excluded\n' +
      matrixRows
        .map(r => `${r.sigmaDeg},${r.varianceDeg2},${r.mu3Rad3 ?? ''},${r.mu4Rad4 ?? ''},${r.excluded ? 'YES' : 'NO'}`)
        .join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Variance_Range_Matrix_${twoTheta0.toFixed(1)}deg.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    playSynthTone('success');
  };

  const activePointsCount = result?.activeCount ?? matrixRows.filter(r => !r.excluded).length;

  const panelClass = dark
    ? 'bg-slate-950/90 border-slate-800 text-slate-200'
    : 'bg-white border-slate-200 text-slate-800';
  const headerClass = dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200';
  const cellBoxClass = dark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200';
  const inputClass = dark
    ? 'bg-slate-950 border-slate-700 text-slate-100 focus:border-indigo-400'
    : 'bg-white border-slate-300 text-slate-900 focus:border-indigo-600';
  const btnGhost = dark
    ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
    : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700';

  return (
    <div className={`rounded-md border overflow-hidden font-sans ${panelClass} ${className}`}>
      {/* Header Bar */}
      <div className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 ${headerClass}`}>
        <div className="flex items-center gap-2.5">
          <Database className={`w-4 h-4 ${dark ? 'text-indigo-400' : 'text-indigo-600'}`} />
          <div>
            <h3 className={`text-xs font-mono font-bold uppercase tracking-wider ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
              Variance–Range Dataset Matrix
            </h3>
            <p className={`text-[11px] font-mono ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
              Progressive peak truncation limits σ = Δ(2θ)/2 &amp; 2nd/4th central moments
            </p>
          </div>
        </div>

        {/* View Mode Switcher & Synthesizer */}
        <div className="flex flex-wrap items-center gap-2">
          <div className={`flex items-center gap-1 p-1 rounded border text-xs font-mono ${dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
            <button
              type="button"
              onClick={() => {
                setViewMode('table');
                playSynthTone('tick');
              }}
              className={`px-2.5 py-1 rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                viewMode === 'table'
                  ? dark
                    ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50 font-bold'
                    : 'bg-indigo-50 text-indigo-800 border-indigo-300 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('cards');
                playSynthTone('tick');
              }}
              className={`px-2.5 py-1 rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                viewMode === 'cards'
                  ? dark
                    ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50 font-bold'
                    : 'bg-indigo-50 text-indigo-800 border-indigo-300 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('text');
                playSynthTone('tick');
              }}
              className={`px-2.5 py-1 rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                viewMode === 'text'
                  ? dark
                    ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50 font-bold'
                    : 'bg-indigo-50 text-indigo-800 border-indigo-300 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Raw CSV</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSynthesizer(!showSynthesizer)}
            className={`px-3 py-1.5 rounded text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              showSynthesizer
                ? dark
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-indigo-600 border-indigo-700 text-white'
                : dark
                  ? 'bg-indigo-500/15 hover:bg-indigo-500/25 border-indigo-500/40 text-indigo-200'
                  : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-300 text-indigo-800'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Synthesizer</span>
          </button>
        </div>
      </div>

      {/* Live Regression & Monotonicity Diagnostics HUD */}
      <div className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 p-3 border-b font-mono text-xs tabular-nums ${headerClass}`}>
        <div className={`p-2 rounded border ${panelClass}`}>
          <span className={`text-[9px] uppercase block ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Fit Cuts</span>
          <div className="font-bold">
            <span className={dark ? 'text-indigo-300' : 'text-indigo-700'}>{activePointsCount}</span>
            <span className="opacity-50"> / {matrixRows.length}</span>
          </div>
        </div>

        <div className={`p-2 rounded border ${panelClass}`}>
          <span className={`text-[9px] uppercase block ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Adj. R²</span>
          <div className={`font-bold ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>
            {result ? (result.adjustedRSquared ?? result.rSquared).toFixed(5) : '—'}
          </div>
        </div>

        <div className={`p-2 rounded border ${panelClass}`}>
          <span className={`text-[9px] uppercase block ${dark ? 'text-slate-400' : 'text-slate-500'}`}>RMSE (deg²)</span>
          <div className={`font-bold ${dark ? 'text-cyan-300' : 'text-sky-700'}`}>
            {result?.rmseDeg2 !== undefined ? result.rmseDeg2.toExponential(2) : '—'}
          </div>
        </div>

        <div className={`p-2 rounded border ${panelClass}`}>
          <span className={`text-[9px] uppercase block ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Volume Size D_V</span>
          <div className={`font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
            {result && result.sizeNm > 0 ? `${result.sizeNm.toFixed(1)} nm` : '—'}
          </div>
        </div>

        <div className={`p-2 rounded border ${panelClass}`}>
          <span className={`text-[9px] uppercase block ${dark ? 'text-slate-400' : 'text-slate-500'}`}>RMS Microstrain</span>
          <div className={`font-bold ${dark ? 'text-amber-300' : 'text-amber-700'}`}>
            {result ? `${(result.rmsStrain * 100).toFixed(3)}%` : '—'}
          </div>
        </div>

        <div className={`p-2 rounded border ${panelClass}`}>
          <span className={`text-[9px] uppercase block ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Monotonicity</span>
          <div>
            {monotonicityCheck.isMonotonic ? (
              <span className={`font-bold flex items-center gap-1 text-[11px] ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                <Check className="w-3 h-3" /> Strictly Incr.
              </span>
            ) : (
              <span className={`font-bold flex items-center gap-1 text-[11px] ${dark ? 'text-rose-400' : 'text-rose-700'}`}>
                <AlertTriangle className="w-3 h-3" /> {monotonicityCheck.violations} Drops
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Parabola Synthesizer Drawer */}
      <AnimatePresence>
        {showSynthesizer && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className={`overflow-hidden border-b p-4 space-y-3 ${dark ? 'bg-slate-900/90 border-slate-800' : 'bg-indigo-50/60 border-indigo-200'}`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 font-mono ${dark ? 'text-indigo-300' : 'text-indigo-800'}`}>
                <Wand2 className="w-4 h-4" />
                Forward Variance–Range Parabola Synthesizer
              </span>
              <button
                type="button"
                onClick={() => setShowSynthesizer(false)}
                className={`text-xs font-mono cursor-pointer ${dark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs font-mono tabular-nums">
              <div className={`p-2.5 rounded border space-y-1 ${panelClass}`}>
                <div className="flex justify-between">
                  <span className="opacity-70">Size D_V:</span>
                  <span className="font-bold">{targetSizeNm} nm</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="150"
                  step="1"
                  value={targetSizeNm}
                  onChange={(e) => setTargetSizeNm(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className={`p-2.5 rounded border space-y-1 ${panelClass}`}>
                <div className="flex justify-between">
                  <span className="opacity-70">Strain ε:</span>
                  <span className="font-bold">{(targetMicrostrain * 100).toFixed(3)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.01"
                  step="0.0002"
                  value={targetMicrostrain}
                  onChange={(e) => setTargetMicrostrain(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className={`p-2.5 rounded border space-y-1 ${panelClass}`}>
                <div className="flex justify-between">
                  <span className="opacity-70">Noise:</span>
                  <span className="font-bold">{targetNoiseLevel}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="5"
                  step="0.5"
                  value={targetNoiseLevel}
                  onChange={(e) => setTargetNoiseLevel(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className={`p-2.5 rounded border space-y-1 ${panelClass}`}>
                <div className="flex justify-between">
                  <span className="opacity-70">Bg Drift:</span>
                  <span className="font-bold">{targetBgBiasPct > 0 ? `+${targetBgBiasPct}%` : `${targetBgBiasPct}%`}</span>
                </div>
                <input
                  type="range"
                  min="-15"
                  max="15"
                  step="1"
                  value={targetBgBiasPct}
                  onChange={(e) => setTargetBgBiasPct(parseInt(e.target.value, 10))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className={`p-2.5 rounded border space-y-1 ${panelClass}`}>
                <div className="flex justify-between">
                  <span className="opacity-70">Cuts (N):</span>
                  <span className="font-bold">{targetNumRanges}</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="15"
                  step="1"
                  value={targetNumRanges}
                  onChange={(e) => setTargetNumRanges(parseInt(e.target.value, 10))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleGenerateSynthetic}
                  className="w-full py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Synthesize</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="p-4 space-y-4">
        {/* Toolbar */}
        {viewMode !== 'text' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleAddRow}
                disabled={isReadOnly}
                className={`px-3 py-1.5 rounded font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border ${
                  dark
                    ? 'bg-indigo-500/20 hover:bg-indigo-500/30 border-indigo-500/40 text-indigo-200'
                    : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-300 text-indigo-800'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Cut</span>
              </button>

              <button
                type="button"
                onClick={handleSortBySigma}
                className={`px-2.5 py-1.5 rounded flex items-center gap-1 transition-colors cursor-pointer border ${btnGhost}`}
                title="Sort rows by range cutoff sigma ascending"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Sort σ</span>
              </button>

              {result && outlierCount > 0 && (
                <button
                  type="button"
                  onClick={handlePruneOutliers}
                  className={`px-2.5 py-1.5 rounded flex items-center gap-1 transition-colors cursor-pointer border font-semibold ${
                    dark
                      ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-300'
                      : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800'
                  }`}
                  title="Exclude range cuts with |z-score| > 2.2"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Prune {outlierCount} Outlier{outlierCount > 1 ? 's' : ''}</span>
                </button>
              )}
            </div>

            <div className={`flex items-center gap-2 text-[11px] tabular-nums ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
              <span>2θ₀ = <strong>{twoTheta0.toFixed(2)}°</strong></span>
              <span className="opacity-40">|</span>
              <span>λ = <strong>{wavelength} Å</strong></span>
            </div>
          </div>
        )}

        {/* VIEW 1: SPREADSHEET GRID */}
        {viewMode === 'table' && (
          <div className={`overflow-x-auto rounded border ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className={`border-b ${dark ? 'border-slate-800 text-slate-400 bg-slate-900/90' : 'border-slate-200 text-slate-600 bg-slate-50'}`}>
                  <th className="p-2.5 w-10 text-center">Use</th>
                  <th className="p-2.5">Cutoff σ (°)</th>
                  <th className="p-2.5">Variance W (deg²)</th>
                  <th className="p-2.5">W/σ (deg)</th>
                  <th className="p-2.5">q (nm⁻¹)</th>
                  <th className="p-2.5">μ₄ (rad⁴)</th>
                  <th className="p-2.5">β₂</th>
                  <th className="p-2.5">Fitted W</th>
                  <th className="p-2.5">z-Resid</th>
                  <th className="p-2.5 w-10 text-center">Del</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${dark ? 'divide-slate-800/80 text-slate-200' : 'divide-slate-200 text-slate-800'}`}>
                {matrixRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center opacity-60">
                      No variance points in matrix. Click &quot;Add Cut&quot; or select a material benchmark below.
                    </td>
                  </tr>
                ) : (
                  matrixRows.map((row, idx) => {
                    const p = result?.points[idx];
                    const f = result?.fittedPoints[idx];
                    const reducedW = row.sigmaDeg > 0 ? row.varianceDeg2 / row.sigmaDeg : 0;
                    const DEG_TO_RAD = Math.PI / 180;
                    const wRad2 = row.varianceDeg2 * DEG_TO_RAD * DEG_TO_RAD;
                    const kurtosis = row.mu4Rad4 && wRad2 > 0 ? row.mu4Rad4 / (wRad2 * wRad2) : 3.0;
                    const isOutOfWin = Boolean(f?.outOfWindow);
                    const isInactive = Boolean(row.excluded || isOutOfWin);

                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          isInactive
                            ? dark
                              ? 'bg-slate-900/40 opacity-50'
                              : 'bg-slate-100/70 opacity-55'
                            : f?.isOutlier
                              ? dark
                                ? 'bg-amber-950/20'
                                : 'bg-amber-50/70'
                              : dark
                                ? 'hover:bg-slate-900/50'
                                : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleExclude(row.id)}
                            className={`p-1 rounded border transition-colors cursor-pointer ${
                              row.excluded
                                ? dark
                                  ? 'bg-rose-950/60 border-rose-500/40 text-rose-400'
                                  : 'bg-rose-50 border-rose-300 text-rose-700'
                                : dark
                                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400'
                                  : 'bg-emerald-50 border-emerald-300 text-emerald-700'
                            }`}
                            title={row.excluded ? 'Include in regression fit' : 'Exclude from regression fit'}
                          >
                            {row.excluded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </td>

                        <td className="p-2">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              value={row.sigmaDeg}
                              onChange={(e) => handleUpdateRow(row.id, { sigmaDeg: parseFloat(e.target.value) || 0 })}
                              disabled={isReadOnly}
                              className={`w-20 px-2 py-1 border rounded font-bold outline-none ${inputClass}`}
                            />
                            {isOutOfWin && (
                              <span className={`text-[9px] font-bold uppercase ${dark ? 'text-amber-400' : 'text-amber-700'}`} title="Outside active σ fit window">
                                WIN
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="p-2">
                          <input
                            type="number"
                            step="0.0001"
                            min="0"
                            value={row.varianceDeg2}
                            onChange={(e) => handleUpdateRow(row.id, { varianceDeg2: parseFloat(e.target.value) || 0 })}
                            disabled={isReadOnly}
                            className={`w-24 px-2 py-1 border rounded font-bold outline-none ${inputClass}`}
                          />
                        </td>

                        <td className={`p-2 font-medium ${dark ? 'text-sky-300' : 'text-sky-700'}`}>
                          {reducedW.toFixed(5)}
                        </td>

                        <td className={`p-2 ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {p?.qNmInv !== undefined ? p.qNmInv.toFixed(3) : '—'}
                        </td>

                        <td className="p-2">
                          <input
                            type="number"
                            step="0.000001"
                            value={row.mu4Rad4 !== undefined ? row.mu4Rad4 : ''}
                            placeholder="Opt"
                            onChange={(e) =>
                              handleUpdateRow(row.id, { mu4Rad4: e.target.value ? parseFloat(e.target.value) : undefined })
                            }
                            disabled={isReadOnly}
                            className={`w-24 px-2 py-1 border rounded text-[11px] outline-none ${inputClass}`}
                          />
                        </td>

                        <td className="p-2">
                          <span
                            className={`font-bold ${
                              kurtosis > 3.5
                                ? dark
                                  ? 'text-amber-300'
                                  : 'text-amber-700'
                                : dark
                                  ? 'text-slate-400'
                                  : 'text-slate-600'
                            }`}
                          >
                            {kurtosis.toFixed(2)}
                          </span>
                        </td>

                        <td className={`p-2 font-medium ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                          {f ? f.fittedWDeg2.toFixed(6) : '—'}
                        </td>

                        <td className="p-2">
                          {f && f.stdResidual !== undefined ? (
                            <span
                              className={`font-bold ${
                                f.isOutlier
                                  ? dark
                                    ? 'text-rose-400'
                                    : 'text-rose-700'
                                  : Math.abs(f.stdResidual) < 1.2
                                    ? dark
                                      ? 'text-emerald-400'
                                      : 'text-emerald-700'
                                    : dark
                                      ? 'text-amber-300'
                                      : 'text-amber-700'
                              }`}
                              title={`Residual ΔW = ${f.residualDeg2?.toExponential(2)} deg²`}
                            >
                              {f.stdResidual >= 0 ? '+' : ''}
                              {f.stdResidual.toFixed(2)}σ
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>

                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(row.id)}
                            disabled={isReadOnly || matrixRows.length <= 3}
                            className="p-1 opacity-60 hover:opacity-100 hover:text-rose-500 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                            title="Delete row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 2: SUMMARY CARDS */}
        {viewMode === 'cards' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
            {matrixRows.map((row, idx) => {
              const p = result?.points[idx];
              const f = result?.fittedPoints[idx];
              const isInactive = Boolean(row.excluded || f?.outOfWindow);
              return (
                <div
                  key={row.id}
                  className={`p-3 rounded border space-y-2 ${cellBoxClass} ${isInactive ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">
                      σ = {row.sigmaDeg.toFixed(2)}° <span className="opacity-60 text-[10px]">(q = {p?.qNmInv?.toFixed(3) ?? '—'} nm⁻¹)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleExclude(row.id)}
                      className={`text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${btnGhost}`}
                    >
                      {row.excluded ? 'Excluded' : f?.outOfWindow ? 'Out of Win' : 'Active'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div>
                      <span className="block text-[9px] opacity-60">W(σ) obs</span>
                      <span className="font-bold">{row.varianceDeg2.toFixed(5)} deg²</span>
                    </div>
                    <div>
                      <span className="block text-[9px] opacity-60">W(σ) fit</span>
                      <span className="font-bold">{f ? f.fittedWDeg2.toFixed(5) : '—'} deg²</span>
                    </div>
                    <div>
                      <span className="block text-[9px] opacity-60">v₂(q)</span>
                      <span>{p?.v2NmInv2 !== undefined ? p.v2NmInv2.toExponential(2) : '—'}</span>
                    </div>
                    <div>
                      <span className="block text-[9px] opacity-60">z-Residual</span>
                      <span className={f?.isOutlier ? 'text-rose-500 font-bold' : ''}>
                        {f?.stdResidual !== undefined ? `${f.stdResidual >= 0 ? '+' : ''}${f.stdResidual.toFixed(2)}σ` : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* VIEW 3: RAW TEXT EDITOR */}
        {viewMode === 'text' && (
          <div className="space-y-2.5">
            <div className={`flex flex-wrap justify-between items-center text-xs font-mono ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
              <span>Format: <code>Range_σ [deg], Variance_W [deg²], μ₃ [rad³] (opt), μ₄ [rad⁴] (opt)</code></span>
              <span>Prefix <code>#</code> or <code>!</code> to exclude</span>
            </div>
            <textarea
              rows={9}
              value={inputData}
              onChange={(e) => onInputDataChange(e.target.value)}
              placeholder="0.20, 0.00182, 0.000009"
              spellCheck={false}
              className={`w-full p-3.5 font-mono text-xs border rounded outline-none leading-relaxed ${inputClass}`}
            />
          </div>
        )}

        {/* Preset Material Benchmark Library */}
        <div className={`pt-3 border-t space-y-2.5 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 font-mono ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
              <Sparkles className="w-3.5 h-3.5" />
              NIST &amp; Nanomaterial Benchmark Library
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {VARIANCE_REFERENCE_PRESETS.map((preset, pIdx) => {
              const isSelected = selectedPresetIndex === pIdx;
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => handleLoadPreset(preset, pIdx)}
                  className={`p-2.5 rounded border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? dark
                        ? 'bg-indigo-500/15 border-indigo-400 text-slate-100'
                        : 'bg-indigo-50 border-indigo-500 text-slate-900'
                      : dark
                        ? 'bg-slate-900/60 border-slate-800 hover:border-slate-600 text-slate-200'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="text-xs font-bold truncate">{preset.name}</span>
                    <span className={`text-[10px] font-mono shrink-0 ${dark ? 'text-indigo-300' : 'text-indigo-700'}`}>
                      {preset.tag}
                    </span>
                  </div>
                  <p className={`text-[10px] line-clamp-2 leading-relaxed ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {preset.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Export Footer */}
        <div className={`pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs font-mono ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="opacity-60 text-[10px] uppercase font-bold mr-1">Export:</span>
            {(['csv', 'tsv', 'latex', 'python'] as const).map(fmt => (
              <button
                key={fmt}
                type="button"
                onClick={() => handleCopy(fmt)}
                className={`px-2.5 py-1 rounded border transition-colors flex items-center gap-1 cursor-pointer ${btnGhost}`}
              >
                {copiedKey === fmt ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 opacity-60" />}
                <span>{fmt === 'python' ? 'NumPy' : fmt.toUpperCase()}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={handleDownloadCSV}
              className={`px-2.5 py-1 rounded border transition-colors flex items-center gap-1 cursor-pointer font-semibold ${
                dark
                  ? 'bg-indigo-500/20 hover:bg-indigo-500/30 border-indigo-500/40 text-indigo-200'
                  : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-300 text-indigo-800'
              }`}
            >
              <Download className="w-3 h-3" />
              <span>Download CSV</span>
            </button>
          </div>

          {onTriggerCalculate && (
            <button
              type="button"
              onClick={onTriggerCalculate}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Run Regression</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
