import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  Copy,
  Check,
  Activity,
  Layers,
  BarChart3,
  BookOpen,
  Code2
} from 'lucide-react';
import { useCustomMaterialApply } from './CustomMaterialContext';
import { FormattedFormula } from './CustomMaterialVisuals';
import { MathFormula } from './common/MathFormula';
import {
  parseIBAdvancedInput,
  calculateIBAdvanced,
  computeLangfordVoigtBreadth,
  IBSeparationMethodKey,
  IBDecouplingMethodKey
} from '../utils/physics';
import { IBAdvancedInput, IBAdvancedResult, IBRegressionMethodKey } from '../types';
import {
  IBRegressionPlotGraphic,
  IBResidualsBarGraphic,
  IBVoigtRectangleInspector,
  IBModelBenchmarkMatrixGraphic,
  IBReflectionsMatrixTable
} from './integral_breadth/IBPrecisionGraphics';
import {
  IBControlConsole,
  IBSpecimenPreset
} from './integral_breadth/IBControlConsole';

const SPECIMEN_PRESETS: IBSpecimenPreset[] = [
  {
    id: 'si_nist',
    label: 'Silicon NIST 640f',
    formula: 'Si',
    system: 'Diamond Cubic',
    desc: 'SRM 640f Reference (Dv ≈ 142 nm, ε ≈ 0.015%)',
    youngsModulus: 130,
    density: 2.33,
    burgersVectorNm: 0.384,
    data: `28.44, 147.4, 1200, 1 1 1
47.30, 146.3, 1100, 2 2 0
56.12, 139.0, 1000, 3 1 1
69.13, 134.4, 900, 4 0 0
76.38, 132.8, 850, 3 3 1`
  },
  {
    id: 'ceo2_nano',
    label: 'Cerium Oxide',
    formula: 'CeO2',
    system: 'Fluorite',
    desc: 'Nanocrystalline Ceria (Dv ≈ 38.5 nm, ε ≈ 0.140%)',
    youngsModulus: 220,
    density: 7.22,
    burgersVectorNm: 0.383,
    data: `28.55, 442.2, 1200, 1 1 1
33.08, 423.2, 1100, 2 0 0
47.48, 442.4, 1000, 2 2 0
56.33, 459.3, 950, 3 1 1
59.08, 447.7, 900, 2 2 2`
  },
  {
    id: 'tio2_anatase',
    label: 'Anatase Titania',
    formula: 'TiO2',
    system: 'Tetragonal',
    desc: 'Nanocrystalline Anatase (Dv ≈ 24.2 nm, ε ≈ 0.185%)',
    youngsModulus: 178,
    density: 3.89,
    burgersVectorNm: 0.378,
    data: `25.28, 597.0, 1150, 1 0 1
37.80, 592.6, 1020, 0 0 4
48.05, 626.8, 980, 2 0 0
53.89, 622.7, 920, 1 0 5
55.06, 609.5, 890, 2 1 1
62.69, 621.8, 840, 2 0 4`
  },
  {
    id: 'zno_wurtzite',
    label: 'Zinc Oxide',
    formula: 'ZnO',
    system: 'Wurtzite',
    desc: 'Wurtzite Nanorods (Dv ≈ 46.5 nm, ε ≈ 0.115%)',
    youngsModulus: 140,
    density: 5.61,
    burgersVectorNm: 0.325,
    data: `31.77, 387.1, 1200, 1 0 0
34.42, 380.3, 1150, 0 0 2
36.25, 420.5, 1250, 1 0 1
47.54, 392.9, 1050, 1 0 2
56.60, 400.7, 980, 1 1 0
62.86, 405.2, 930, 1 0 3`
  },
  {
    id: 'fe_milled',
    label: 'α-Iron Nanopowder',
    formula: 'Fe',
    system: 'BCC',
    desc: 'Ball-Milled BCC Fe (Dv ≈ 16.8 nm, ε ≈ 0.320%)',
    youngsModulus: 211,
    density: 7.87,
    burgersVectorNm: 0.248,
    data: `44.67, 829.1, 900, 1 1 0
65.02, 970.9, 850, 2 0 0
82.33, 1113.9, 800, 2 1 1`
  },
  {
    id: 'ss316l',
    label: 'Stainless Steel 316L',
    formula: 'FeCrNi',
    system: 'FCC Austenite',
    desc: 'Cold-Rolled 316L (Dv ≈ 54.0 nm, ε ≈ 0.245%)',
    youngsModulus: 193,
    density: 7.98,
    burgersVectorNm: 0.254,
    data: `43.60, 451.9, 1000, 1 1 1
50.80, 474.2, 950, 2 0 0
74.70, 588.2, 850, 2 2 0
90.70, 690.0, 800, 3 1 1
95.90, 698.8, 750, 2 2 2`
  }
];

export interface IntegralBreadthAdvancedModuleProps {
  initialViewMode?: 'fit' | 'voigtProfile' | 'modelMatrix';
}

type WorkspaceTab = 'fit' | 'voigtProfile' | 'modelMatrix' | 'theory';

export const IntegralBreadthAdvancedModule: React.FC<IntegralBreadthAdvancedModuleProps> = ({
  initialViewMode = 'fit'
}) => {
  const defaultPreset = SPECIMEN_PRESETS[1]; // CeO2 gives rich size + strain separation on first load

  const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);
  const [specimenLabel, setSpecimenLabel] = useState<string>(defaultPreset.label);
  const [specimenFormula, setSpecimenFormula] = useState<string>(defaultPreset.formula);
  const [inputData, setInputData] = useState<string>(defaultPreset.data);
  const [excludedIndices, setExcludedIndices] = useState<number[]>([]);

  // X-ray & instrumental parameters
  const [wavelength, setWavelength] = useState<number>(1.5406);
  const [constantK, setConstantK] = useState<number>(1.0);
  const [instBetaIB, setInstBetaIB] = useState<number>(0.05);
  const [instrumentalMode, setInstrumentalMode] = useState<'constant' | 'caglioti'>('constant');
  const [cagliotiU, setCagliotiU] = useState<number>(0.005);
  const [cagliotiV, setCagliotiV] = useState<number>(-0.002);
  const [cagliotiW, setCagliotiW] = useState<number>(0.015);

  // Separation, decoupling & estimator controls
  const [separationMethod, setSeparationMethod] = useState<IBSeparationMethodKey>('udm');
  const [decouplingMethod, setDecouplingMethod] = useState<IBDecouplingMethodKey>('voigt_exact');
  const [regressionMethod, setRegressionMethod] = useState<IBRegressionMethodKey>('wls_jacobian');
  const [voigtShapePhi, setVoigtShapePhi] = useState<number>(0.76);
  const [instVoigtPhi, setInstVoigtPhi] = useState<number>(0.8226);

  // Elastic & dislocation constants
  const [youngsModulusGPa, setYoungsModulusGPa] = useState<number>(defaultPreset.youngsModulus);
  const [materialDensityGcm3, setMaterialDensityGcm3] = useState<number>(defaultPreset.density);
  const [burgersVectorNm, setBurgersVectorNm] = useState<number>(defaultPreset.burgersVectorNm);

  // UI view state
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialViewMode);
  const [selectedPeakIdx, setSelectedPeakIdx] = useState<number>(0);
  const [copiedPython, setCopiedPython] = useState<boolean>(false);

  useEffect(() => {
    setActiveTab(initialViewMode);
  }, [initialViewMode]);

  const handleSelectPreset = (p: IBSpecimenPreset) => {
    setActivePresetId(p.id);
    setSpecimenLabel(p.label);
    setSpecimenFormula(p.formula);
    setInputData(p.data);
    setYoungsModulusGPa(p.youngsModulus);
    setMaterialDensityGcm3(p.density);
    setBurgersVectorNm(p.burgersVectorNm);
    setExcludedIndices([]);
    setSelectedPeakIdx(0);
  };

  const handleReset = () => {
    handleSelectPreset(SPECIMEN_PRESETS[1]);
    setWavelength(1.5406);
    setConstantK(1.0);
    setInstBetaIB(0.05);
    setInstrumentalMode('constant');
    setSeparationMethod('udm');
    setDecouplingMethod('voigt_exact');
    setRegressionMethod('wls_jacobian');
    setVoigtShapePhi(0.76);
    setInstVoigtPhi(0.8226);
  };

  // Custom Material Studio integration
  useCustomMaterialApply(['integral', 'integral_adv'], (mat) => {
    setActivePresetId('custom_material');
    setWavelength(mat.wavelength || 1.5406);
    setSpecimenLabel(mat.name);
    setSpecimenFormula(mat.formula);
    setYoungsModulusGPa(mat.youngsModulusGPa || 150);
    setMaterialDensityGcm3(mat.density || 4.5);
    setBurgersVectorNm(Number(Math.max(0.18, (mat.lattice.a / 10) * 0.707).toFixed(3)));
    setExcludedIndices([]);
    setSelectedPeakIdx(0);
    if (mat.peaks.length > 0) {
      const formatted = mat.peaks
        .map((p) => {
          const height = Math.max(100, Math.round(p.intensity * 12));
          const fwhm = Math.max(0.08, p.fwhm || 0.28);
          const area = Number((height * fwhm * 1.18).toFixed(1));
          return `${p.twoTheta.toFixed(2)}, ${area}, ${height}, ${p.h} ${p.k} ${p.l}`;
        })
        .join('\n');
      setInputData(formatted);
    }
  });

  // Generate exact synthetic Voigt peaks for given (D_V, ε)
  const handleGenerateSyntheticPeaks = (targetDvNm: number, targetStrainPct: number) => {
    const wlNm = wavelength / 10;
    const eps = Math.max(0, targetStrainPct) / 100;
    const angles: { tt: number; hkl: string; iMax: number }[] = [
      { tt: 28.5, hkl: '1 1 1', iMax: 1200 },
      { tt: 33.1, hkl: '2 0 0', iMax: 1080 },
      { tt: 47.5, hkl: '2 2 0', iMax: 980 },
      { tt: 56.3, hkl: '3 1 1', iMax: 920 },
      { tt: 69.2, hkl: '4 0 0', iMax: 840 }
    ];
    const lines = angles.map((a) => {
      const th = ((a.tt / 2) * Math.PI) / 180;
      const betaLRad = (constantK * wlNm) / (Math.max(2, targetDvNm) * Math.cos(th));
      const betaGRad = 4 * eps * Math.tan(th);
      const betaSampleRad = computeLangfordVoigtBreadth(betaLRad, betaGRad);
      const betaObsDeg = betaSampleRad * (180 / Math.PI) + instBetaIB;
      const area = Number((a.iMax * betaObsDeg).toFixed(1));
      return `${a.tt.toFixed(2)}, ${area}, ${a.iMax}, ${a.hkl}`;
    });
    setActivePresetId('synthetic');
    setSpecimenLabel(`Synthetic Voigt (D=${targetDvNm} nm)`);
    setSpecimenFormula('Model');
    setExcludedIndices([]);
    setInputData(lines.join('\n'));
  };

  // Parse peaks & compute Integral Breadth synchronously
  const parsedPeaks: IBAdvancedInput[] = useMemo(() => parseIBAdvancedInput(inputData), [inputData]);

  const result: IBAdvancedResult | null = useMemo(() => {
    return calculateIBAdvanced(
      wavelength,
      constantK,
      instBetaIB,
      parsedPeaks,
      instrumentalMode,
      { U: cagliotiU, V: cagliotiV, W: cagliotiW },
      decouplingMethod,
      youngsModulusGPa,
      separationMethod,
      materialDensityGcm3,
      excludedIndices,
      burgersVectorNm,
      voigtShapePhi,
      instVoigtPhi,
      regressionMethod
    );
  }, [
    wavelength,
    constantK,
    instBetaIB,
    parsedPeaks,
    instrumentalMode,
    cagliotiU,
    cagliotiV,
    cagliotiW,
    decouplingMethod,
    youngsModulusGPa,
    separationMethod,
    materialDensityGcm3,
    excludedIndices,
    burgersVectorNm,
    voigtShapePhi,
    instVoigtPhi,
    regressionMethod
  ]);

  // Keep selectedPeakIdx valid
  useEffect(() => {
    if (selectedPeakIdx >= parsedPeaks.length && parsedPeaks.length > 0) {
      setSelectedPeakIdx(0);
    }
  }, [parsedPeaks.length, selectedPeakIdx]);

  const serializePeaks = (pks: IBAdvancedInput[]) =>
    pks
      .map((p) => {
        const hklPart = p.hkl ? `, ${p.hkl[0]} ${p.hkl[1]} ${p.hkl[2]}` : '';
        return `${p.twoTheta.toFixed(2)}, ${p.area.toFixed(1)}, ${p.iMax.toFixed(0)}${hklPart}`;
      })
      .join('\n');

  const handleToggleExclude = (idx: number) => {
    setExcludedIndices((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
  };

  const handleUpdatePeak = (idx: number, updated: IBAdvancedInput) => {
    const next = parsedPeaks.map((p, i) => (i === idx ? updated : p));
    setInputData(serializePeaks(next));
  };

  const handleAddPeak = (pk: IBAdvancedInput) => {
    const next = [...parsedPeaks, pk].sort((a, b) => a.twoTheta - b.twoTheta);
    setInputData(serializePeaks(next));
  };

  const handleDeletePeak = (idx: number) => {
    if (parsedPeaks.length <= 2) return;
    const next = parsedPeaks.filter((_, i) => i !== idx);
    setExcludedIndices((prev) => prev.filter((i) => i !== idx).map((i) => (i > idx ? i - 1 : i)));
    setInputData(serializePeaks(next));
  };

  // CSV Export
  const handleExportCSV = () => {
    if (!result?.pointsExtended) return;
    const header = 'twoTheta_deg,hkl,d_A,beta_obs_deg,beta_inst_deg,beta_sample_deg,beta_L_deg,beta_G_deg,single_peak_D_nm,x,y,fit_y,residual\n';
    const rows = result.pointsExtended
      .map((p) =>
        [
          p.twoTheta.toFixed(3),
          p.hkl ? p.hkl.join(' ') : '',
          (p.dSpacing ?? 0).toFixed(4),
          p.betaObsDeg.toFixed(5),
          p.betaInstDeg.toFixed(5),
          p.betaSampleDeg.toFixed(5),
          (p.cauchyBetaL_deg ?? 0).toFixed(5),
          (p.gaussianBetaG_deg ?? 0).toFixed(5),
          p.singlePeakSizeNm.toFixed(2),
          p.x.toExponential(5),
          p.y.toExponential(5),
          (p.fitY ?? 0).toExponential(5),
          (p.residual ?? 0).toExponential(5)
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `integral_breadth_${specimenFormula.toLowerCase().replace(/[^a-z0-9]/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Reproducible Python script
  const pythonScript = useMemo(() => {
    const rows = parsedPeaks
      .map((p) => `    [${p.twoTheta.toFixed(2)}, ${p.area.toFixed(1)}, ${p.iMax.toFixed(1)}]`)
      .join(',\n');
    return `import numpy as np

# Integral Breadth (Voigt + Williamson-Hall) Analysis
# Specimen: ${specimenLabel} (${specimenFormula}) | Model: ${separationMethod.toUpperCase()}
wavelength_nm = ${(wavelength / 10).toFixed(5)}
K_shape = ${constantK.toFixed(3)}
beta_inst_deg = ${instBetaIB.toFixed(4)}

# Columns: [2theta_deg, Area_cts_deg, I_max_cts]
peaks = np.array([
${rows}
])

two_theta = peaks[:, 0]
beta_obs_deg = peaks[:, 1] / peaks[:, 2]
theta_rad = np.deg2rad(two_theta / 2.0)

# Halder-Wagner parabolic instrumental deconvolution
beta_s_deg = np.maximum(1e-4, beta_obs_deg - (beta_inst_deg**2) / np.maximum(1e-4, beta_obs_deg))
beta_s_rad = np.deg2rad(beta_s_deg)

# UDM Linear Regression: beta_s * cos(theta) = K*lambda/D_V + 4*eps*sin(theta)
x = 4.0 * np.sin(theta_rad)
y = beta_s_rad * np.cos(theta_rad)
slope, intercept = np.polyfit(x, y, 1)

D_V_nm = (K_shape * wavelength_nm) / max(1e-6, intercept)
strain_pct = max(0.0, slope) * 100.0
r2 = 1.0 - np.sum((y - (intercept + slope * x))**2) / np.sum((y - np.mean(y))**2)

print(f"D_V = {D_V_nm:.2f} nm | Microstrain = {strain_pct:.3f}% | R^2 = {r2:.4f}")`;
  }, [parsedPeaks, specimenLabel, specimenFormula, separationMethod, wavelength, constantK, instBetaIB]);

  const handleCopyPython = () => {
    navigator.clipboard.writeText(pythonScript).catch(() => {});
    setCopiedPython(true);
    setTimeout(() => setCopiedPython(false), 1800);
  };

  const activePeakCount = parsedPeaks.length - excludedIndices.length;

  return (
    <div className="space-y-4">
      {/* 1. Top Instrument Calibration Bar */}
      <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          <span className="font-semibold text-slate-900 dark:text-white tracking-tight">
            {specimenLabel}
          </span>
          <span className="font-mono text-cyan-700 dark:text-cyan-400">
            <FormattedFormula formula={specimenFormula} />
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span className="font-mono text-slate-600 dark:text-slate-300">
            λ = {wavelength.toFixed(4)} Å
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span className="font-mono text-slate-500 dark:text-slate-400">
            {separationMethod.toUpperCase()} · {regressionMethod.replace('_', ' ')} · {activePeakCount} peaks
          </span>
          {result && (
            <>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                ● R² = {result.regression.rSquared.toFixed(4)}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-cyan-500/60 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleCopyPython}
            className="px-3 py-1.5 rounded-md bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            {copiedPython ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedPython ? 'Copied Python' : 'Copy Python'}</span>
          </button>
        </div>
      </div>

      {/* 2. 5-Column Quantitative Metrology Strip */}
      <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Metric 1: Volume-Weighted Size */}
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Volume-Weighted D_V
          </div>
          <div className="mt-1 flex items-baseline">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
              {result ? result.sizeInterceptNm.toFixed(1) : '—'}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1.5">nm</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {result?.sizeErrorNm ? `±${result.sizeErrorNm.toFixed(1)} · ` : ''}
            D_A {(result?.areaWeightedSizeNm ?? 0).toFixed(1)} nm
          </div>
        </div>

        {/* Metric 2: Microstrain */}
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Lattice Microstrain ε
          </div>
          <div className="mt-1 flex items-baseline">
            <span className="text-2xl font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-300">
              {result ? result.strainPercent.toFixed(3) : '—'}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1.5">%</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            RMS {(result?.rmsStrainPercent ?? 0).toFixed(3)}% · η {(result?.stokesWilsonApparentStrainEtaPercent ?? 0).toFixed(2)}%
          </div>
        </div>

        {/* Metric 3: Voigt Profile Character */}
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Voigt Shape φ (FWHM/β)
          </div>
          <div className="mt-1 flex items-baseline">
            <span className="text-2xl font-mono font-semibold tabular-nums text-cyan-700 dark:text-cyan-300">
              {voigtShapePhi.toFixed(3)}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1.5">
              f_L {((result?.meanCauchyFraction ?? 0.5) * 100).toFixed(0)}%
            </span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Voigt k={(result?.meanVoigtParamK ?? 0).toFixed(2)} · PDI {(result?.polydispersityRatioDvDa ?? 1).toFixed(2)}
          </div>
        </div>

        {/* Metric 4: Elastic Stress & Dislocation Density */}
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Stress σ / Dislocations ρ
          </div>
          <div className="mt-1 flex items-baseline">
            <span className="text-2xl font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
              {result?.stressMPa !== undefined ? result.stressMPa.toFixed(0) : '—'}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1.5">MPa</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            ρ={(result?.dislocationDensity10_14 ?? 0).toFixed(2)}×10¹⁴ · u={(result?.energyDensityKjM3 ?? 0).toFixed(1)} kJ/m³
          </div>
        </div>

        {/* Metric 5: Fit Quality & Exact Voigt NLS Benchmark */}
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Goodness of Fit R²
          </div>
          <div className="mt-1 flex items-baseline">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
              {result ? result.regression.rSquared.toFixed(4) : '—'}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1.5">
              adj {(result?.regression.adjustedRSquared ?? 0).toFixed(3)}
            </span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Voigt NLS: {(result?.exactVoigtBenchmark?.sizeNm ?? 0).toFixed(1)} nm · SSA {(result?.specificSurfaceAreaM2g ?? 0).toFixed(1)} m²/g
          </div>
        </div>
      </div>

      {/* 3. Asymmetric Split Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Control Column */}
        <div className="lg:col-span-4">
          <IBControlConsole
            presets={SPECIMEN_PRESETS}
            activePresetId={activePresetId}
            onSelectPreset={handleSelectPreset}
            onReset={handleReset}
            wavelength={wavelength}
            setWavelength={setWavelength}
            inputData={inputData}
            setInputData={setInputData}
            onGenerateSyntheticPeaks={handleGenerateSyntheticPeaks}
            separationMethod={separationMethod}
            setSeparationMethod={setSeparationMethod}
            regressionMethod={regressionMethod}
            setRegressionMethod={setRegressionMethod}
            decouplingMethod={decouplingMethod}
            setDecouplingMethod={setDecouplingMethod}
            instrumentalMode={instrumentalMode}
            setInstrumentalMode={setInstrumentalMode}
            instBetaIB={instBetaIB}
            setInstBetaIB={setInstBetaIB}
            cagliotiU={cagliotiU}
            setCagliotiU={setCagliotiU}
            cagliotiV={cagliotiV}
            setCagliotiV={setCagliotiV}
            cagliotiW={cagliotiW}
            setCagliotiW={setCagliotiW}
            constantK={constantK}
            setConstantK={setConstantK}
            voigtShapePhi={voigtShapePhi}
            setVoigtShapePhi={setVoigtShapePhi}
            instVoigtPhi={instVoigtPhi}
            setInstVoigtPhi={setInstVoigtPhi}
            youngsModulusGPa={youngsModulusGPa}
            setYoungsModulusGPa={setYoungsModulusGPa}
            materialDensityGcm3={materialDensityGcm3}
            setMaterialDensityGcm3={setMaterialDensityGcm3}
            burgersVectorNm={burgersVectorNm}
            setBurgersVectorNm={setBurgersVectorNm}
          />
        </div>

        {/* Right Primary Visual Analysis Stage */}
        <div className="lg:col-span-8 space-y-4">
          {/* Segmented View Bar */}
          <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'fit' as WorkspaceTab, label: 'Separation & Regression', icon: Activity },
                { id: 'voigtProfile' as WorkspaceTab, label: 'Voigt & Area Rectangle', icon: Layers },
                { id: 'modelMatrix' as WorkspaceTab, label: '7-Model Matrix & Peaks', icon: BarChart3 },
                { id: 'theory' as WorkspaceTab, label: 'Math & Python', icon: BookOpen }
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 dark:bg-cyan-500/20 text-white dark:text-cyan-200 border border-slate-900 dark:border-cyan-500/50'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick model switcher pills-free select for rapid plot comparison */}
            <div className="flex items-center gap-1.5 pr-1">
              <span className="text-[11px] text-slate-500 hidden sm:inline">Model:</span>
              <select
                value={separationMethod}
                onChange={(e) => setSeparationMethod(e.target.value as IBSeparationMethodKey)}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-xs font-mono text-slate-800 dark:text-slate-200 cursor-pointer"
                aria-label="Quick separation model selector"
              >
                <option value="udm">UDM</option>
                <option value="usdm">USDM</option>
                <option value="udedm">UDEDM</option>
                <option value="ssp">SSP</option>
                <option value="hw">Halder–Wagner</option>
                <option value="mwh">mWH (Ungár)</option>
                <option value="gwh">Gaussian W–H</option>
              </select>
            </div>
          </div>

          {!result ? (
            <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center text-xs text-slate-500">
              Enter at least 2 valid reflections (<code className="font-mono">2θ, Area, I_max</code>) to compute Integral Breadth separation.
            </div>
          ) : (
            <>
              {/* TAB 1: Separation Regression & Residuals */}
              {activeTab === 'fit' && (
                <div className="space-y-4">
                  <IBRegressionPlotGraphic
                    result={result}
                    separationMethod={separationMethod}
                    selectedPeakIdx={selectedPeakIdx}
                    onSelectPeak={setSelectedPeakIdx}
                    onToggleExclude={handleToggleExclude}
                  />
                  <IBResidualsBarGraphic
                    result={result}
                    selectedPeakIdx={selectedPeakIdx}
                    onSelectPeak={setSelectedPeakIdx}
                  />
                  <IBReflectionsMatrixTable
                    parsedPeaks={parsedPeaks}
                    result={result}
                    excludedIndices={excludedIndices}
                    selectedPeakIdx={selectedPeakIdx}
                    onSelectPeak={setSelectedPeakIdx}
                    onToggleExclude={handleToggleExclude}
                    onRestoreAllExcluded={() => setExcludedIndices([])}
                    onUpdatePeak={handleUpdatePeak}
                    onAddPeak={handleAddPeak}
                    onDeletePeak={handleDeletePeak}
                  />
                </div>
              )}

              {/* TAB 2: Voigt & Area-Rectangle Geometry Inspector */}
              {activeTab === 'voigtProfile' && (
                <div className="space-y-4">
                  <IBVoigtRectangleInspector
                    result={result}
                    selectedPeakIdx={selectedPeakIdx}
                    onSelectPeak={setSelectedPeakIdx}
                    voigtShapePhi={voigtShapePhi}
                    onChangeVoigtShapePhi={setVoigtShapePhi}
                    instVoigtPhi={instVoigtPhi}
                  />
                  <IBReflectionsMatrixTable
                    parsedPeaks={parsedPeaks}
                    result={result}
                    excludedIndices={excludedIndices}
                    selectedPeakIdx={selectedPeakIdx}
                    onSelectPeak={setSelectedPeakIdx}
                    onToggleExclude={handleToggleExclude}
                    onRestoreAllExcluded={() => setExcludedIndices([])}
                    onUpdatePeak={handleUpdatePeak}
                    onAddPeak={handleAddPeak}
                    onDeletePeak={handleDeletePeak}
                  />
                </div>
              )}

              {/* TAB 3: 7-Model Benchmark Matrix & Peak Table */}
              {activeTab === 'modelMatrix' && (
                <div className="space-y-4">
                  <IBModelBenchmarkMatrixGraphic
                    result={result}
                    activeSeparationMethod={separationMethod}
                    onSelectModel={(m) => {
                      setSeparationMethod(m);
                      setActiveTab('fit');
                    }}
                  />
                  <IBRegressionPlotGraphic
                    result={result}
                    separationMethod={separationMethod}
                    selectedPeakIdx={selectedPeakIdx}
                    onSelectPeak={setSelectedPeakIdx}
                    onToggleExclude={handleToggleExclude}
                  />
                </div>
              )}

              {/* TAB 4: Exact Mathematical Basis & Python */}
              {activeTab === 'theory' && (
                <div className="space-y-4">
                  <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Integral Breadth & Exact Faddeeva–Voigt Formulation
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Exact integral area definition, Langford–de Keijser single-line Voigt splitting, and multi-reflection size–strain separation.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          1. Integral Breadth & Shape Factor φ
                        </div>
                        <div className="p-3 rounded bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                          <MathFormula
                            tex={String.raw`\beta = \frac{\int I(2\theta)\,d(2\theta)}{I_{\max}},\quad \phi = \frac{\text{FWHM}}{\beta} \in \left[\frac{2}{\pi},\; 2\sqrt{\frac{\ln 2}{\pi}}\right]`}
                            display
                          />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          The integral breadth <span className="font-mono">β</span> is the width of an equal-area rectangle of height <span className="font-mono">I_max</span>. Pure Lorentzian gives <span className="font-mono">φ = 0.6366</span>; pure Gaussian gives <span className="font-mono">φ = 0.9394</span>.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          2. Exact Voigt Instrumental Deconvolution
                        </div>
                        <div className="p-3 rounded bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                          <MathFormula
                            tex={String.raw`\beta_L^s = \beta_L^{\text{obs}} - \beta_L^{\text{inst}},\quad (\beta_G^s)^2 = (\beta_G^{\text{obs}})^2 - (\beta_G^{\text{inst}})^2`}
                            display
                          />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          Lorentzian breadths subtract linearly and Gaussian breadths subtract in quadrature, then recombine via Langford's exact Voigt identity <span className="font-mono">β_V = β_G / [exp(k²)erfc(k)]</span>.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          3. Halder–Wagner & Size–Strain Plot (SSP)
                        </div>
                        <div className="p-3 rounded bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                          <MathFormula
                            tex={String.raw`\left(\frac{\beta^*}{s^*}\right)^2 = \frac{1}{D_V}\left(\frac{\beta^*}{(s^*)^2}\right) + \left(2\varepsilon\right)^2,\quad \beta^* = \frac{\beta\cos\theta}{\lambda}`}
                            display
                          />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          Weights low- and mid-angle reflections more accurately than linear UDM by modeling size broadening as Lorentzian and microstrain as Gaussian.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          4. Anisotropic Stress & Energy Density
                        </div>
                        <div className="p-3 rounded bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                          <MathFormula
                            tex={String.raw`\beta_s\cos\theta = \frac{K\lambda}{D_V} + \frac{4\sigma\sin\theta}{E_{hkl}} = \frac{K\lambda}{D_V} + 4\sin\theta\sqrt{\frac{2u}{E_{hkl}}}`}
                            display
                          />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          Incorporates crystallographic directional Young's modulus <span className="font-mono">E_hkl</span> to separate uniform stress <span className="font-mono">σ</span> (USDM) and elastic energy density <span className="font-mono">u</span> (UDEDM).
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Synchronized Python Export */}
                  <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between bg-[#0A101D]">
                      <span className="text-xs font-semibold text-slate-100 flex items-center gap-2">
                        <Code2 className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Reproducible NumPy Script</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyPython}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        {copiedPython ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedPython ? 'Copied' : 'Copy Code'}</span>
                      </button>
                    </div>
                    <pre className="p-4 text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed max-h-[320px]">
                      {pythonScript}
                    </pre>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default IntegralBreadthAdvancedModule;
