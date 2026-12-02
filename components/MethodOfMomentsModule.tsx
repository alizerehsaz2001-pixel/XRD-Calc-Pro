import React, { useState, useEffect, useMemo } from 'react';
import { useCustomMaterialApply } from './CustomMaterialContext';
import { playSynthTone } from '../utils/sound';
import { useSettings, convertLength, convertToAngstrom } from './SettingsContext';
import { parseMomentInput, calculateMethodOfMoments, integrateRawPeakMoments, RawPeakMomentsResult } from '../utils/physics';
import { MethodOfMomentsResult, MomentRegressionMode } from '../types';
import { COLOR_VISION_MODES, getThemeSpec, isDarkTheme } from '../utils/themeSystem';
import { ScientificMathControl } from './ScientificMathControl';
import {
  ComposedChart,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Scatter,
  Legend,
  ReferenceLine,
  Area,
  BarChart,
  Bar,
  Cell
} from 'recharts';
import {
  Info,
  TrendingUp,
  Ruler,
  Atom,
  Download,
  Database,
  FlaskConical,
  Activity,
  CheckCircle,
  Copy,
  Sparkles,
  Sliders,
  Zap,
  Check,
  ArrowRight,
  Crosshair,
  Grid,
  AlertTriangle,
  RotateCcw,
  Layers
} from 'lucide-react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { AIAnalysis } from './AIAnalysis';
import { PythonCodeExporter } from './PythonCodeExporter';
import { GuidedWalkthroughWizard, WizardStep } from './common/GuidedWalkthroughWizard';
import { PhysicalMeaningSummary } from './common/PhysicalMeaningSummary';
import { VarianceRangeDatasetMatrix } from './moments/VarianceRangeDatasetMatrix';
import { MomentsCadSchematic } from './moments/MomentsCadSchematic';

const XRAY_WAVELENGTHS = [
  { label: 'Cu Kα1', value: 1.54056 },
  { label: 'Cu Kα (avg)', value: 1.5418 },
  { label: 'Mo Kα1', value: 0.7093 },
  { label: 'Co Kα1', value: 1.78897 },
  { label: 'Fe Kα1', value: 1.93604 },
  { label: 'Cr Kα1', value: 2.2897 },
  { label: 'Ag Kα1', value: 0.55941 }
];

const MOMENT_PRESETS = [
  {
    formula: 'CeO₂',
    name: 'CeO2 Nanocrystals (Pure Size)',
    tag: 'SRM 674b • K₂ ≈ 0',
    wavelength: 1.54056,
    twoTheta0: 28.55,
    data: "0.20, 0.00182, 0.000009\n0.30, 0.00285, 0.000022\n0.40, 0.00392, 0.000041\n0.50, 0.00498, 0.000067\n0.60, 0.00605, 0.000099\n0.70, 0.00714, 0.000139\n0.80, 0.00822, 0.000185\n0.90, 0.00931, 0.000238\n1.00, 0.01041, 0.000299",
    desc: 'Uniform fluorite CeO2 nanopowder exhibiting pure linear variance progression with zero microstrain curvature.'
  },
  {
    formula: 'Ni',
    name: 'Nanocrystalline Ni (Size + Strain)',
    tag: 'SPD FCC • High K₂',
    wavelength: 1.54056,
    twoTheta0: 44.51,
    data: "0.20, 0.00210, 0.000012\n0.35, 0.00395, 0.000038\n0.50, 0.00612, 0.000088\n0.65, 0.00862, 0.000168\n0.80, 0.01145, 0.000288\n0.95, 0.01460, 0.000455\n1.10, 0.01810, 0.000680\n1.25, 0.02192, 0.000970",
    desc: 'Severe plastic deformation nickel sample displaying noticeable quadratic curvature from lattice microstrain.'
  },
  {
    formula: 'TiO₂',
    name: 'Ultrafine Anatase TiO2 (Nanopowder)',
    tag: '14 nm • High K₁',
    wavelength: 1.54056,
    twoTheta0: 25.28,
    data: "0.25, 0.00295, 0.000021\n0.40, 0.00485, 0.000055\n0.55, 0.00682, 0.000108\n0.70, 0.00886, 0.000182\n0.85, 0.01096, 0.000280\n1.00, 0.01314, 0.000405\n1.15, 0.01538, 0.000558",
    desc: 'High surface-area anatase nanocrystals evaluated by progressive integration ranges up to 1.15 degrees.'
  },
  {
    formula: 'Cu–Al',
    name: 'Cold-Worked Cu-Al Alloy (High Strain)',
    tag: 'Dislocation Forest',
    wavelength: 1.54056,
    twoTheta0: 43.30,
    data: "0.30, 0.00340, 0.000030\n0.50, 0.00650, 0.000100\n0.70, 0.01040, 0.000250\n0.90, 0.01510, 0.000510\n1.10, 0.02060, 0.000920\n1.30, 0.02690, 0.001530",
    desc: 'Dense dislocation networks driving dominant quadratic curvature in the variance-range plot.'
  },
  {
    formula: 'WC–Co',
    name: 'Ball-Milled WC-Co (Cermet Hardmetal)',
    tag: 'Milled Cermet',
    wavelength: 1.54056,
    twoTheta0: 35.64,
    data: "0.20, 0.00245, 0.000018\n0.35, 0.00460, 0.000062\n0.50, 0.00715, 0.000145\n0.65, 0.01010, 0.000275\n0.80, 0.01342, 0.000460\n0.95, 0.01710, 0.000710\n1.10, 0.02115, 0.001040",
    desc: 'Heavily milled refractory tungsten carbide exhibiting both nanoscale grain refinement and residual microstress.'
  },
  {
    formula: '316L',
    name: 'Deformed 316L Stainless Steel (Stacking Faults)',
    tag: 'Leptokurtic β₂ > 4',
    wavelength: 1.54056,
    twoTheta0: 50.75,
    data: "0.25, 0.00280, 0.000028\n0.45, 0.00560, 0.000095\n0.65, 0.00890, 0.000220\n0.85, 0.01275, 0.000430\n1.05, 0.01715, 0.000740\n1.25, 0.02210, 0.001160",
    desc: 'Austenitic alloy featuring high 4th moment kurtosis and asymmetric line broadening from planar faults.'
  }
];

const RAW_SCAN_SAMPLE = `# 2Theta [deg], Intensity [counts]
27.50 120
27.60 125
27.70 132
27.80 145
27.90 170
28.00 230
28.10 360
28.20 620
28.30 1150
28.40 2100
28.50 3300
28.55 3520
28.60 3250
28.70 2050
28.80 1120
28.90 590
29.00 340
29.10 215
29.20 160
29.30 140
29.40 128
29.50 122
29.60 118`;

export const MethodOfMomentsModule: React.FC = () => {
  const { lengthUnit = 'Å', theme = 'light', colorVisionMode = 'normal' } = useSettings();
  const dark = isDarkTheme(theme);
  const spec = getThemeSpec(theme);
  const cvdSwatches = useMemo(
    () => (COLOR_VISION_MODES.find(m => m.id === colorVisionMode) || COLOR_VISION_MODES[0]).swatches,
    [colorVisionMode]
  );

  // Theme & CVD-aware chart color palette
  const chartColors = useMemo(() => {
    const isNormal = colorVisionMode === 'normal';
    return {
      obs: isNormal ? (dark ? '#60a5fa' : '#2563eb') : cvdSwatches[0],
      fit: isNormal ? (dark ? '#c084fc' : '#6d28d9') : cvdSwatches[1],
      linear: isNormal ? (dark ? '#38bdf8' : '#0284c7') : cvdSwatches[2],
      strain: isNormal ? (dark ? '#f59e0b' : '#b45309') : cvdSwatches[1],
      emerald: isNormal ? (dark ? '#34d399' : '#047857') : cvdSwatches[0],
      danger: dark ? '#f87171' : '#dc2626',
      muted: dark ? '#64748b' : '#94a3b8',
      grid: dark ? '#1e293b' : '#e2e8f0',
      axis: dark ? '#94a3b8' : '#475569',
      tooltipBg: spec.tokens.surface,
      tooltipBorder: spec.tokens.border,
      tooltipText: spec.tokens.textPrimary
    };
  }, [colorVisionMode, cvdSwatches, dark, spec]);

  const [wavelength, setWavelength] = useState<number>(1.54056);
  const [twoTheta0, setTwoTheta0] = useState<number>(28.55);
  const [instrumentalMode, setInstrumentalMode] = useState<'constant' | 'caglioti'>('constant');
  const [cagliotiU, setCagliotiU] = useState<number>(0.005);
  const [cagliotiV, setCagliotiV] = useState<number>(-0.002);
  const [cagliotiW, setCagliotiW] = useState<number>(0.015);
  const [instFwhm, setInstFwhm] = useState<number>(0.05);
  const [zeroShiftDeg, setZeroShiftDeg] = useState<number>(0.0);
  const [applyLPFactor, setApplyLPFactor] = useState<boolean>(false);
  const [monochromatorAngle, setMonochromatorAngle] = useState<number>(26.4);
  const [kAlpha2Correction, setKAlpha2Correction] = useState<boolean>(false);
  const [shapeK, setShapeK] = useState<number>(1.0);
  const [burgersVectorNm, setBurgersVectorNm] = useState<number>(0.25);
  const [expSubTab, setExpSubTab] = useState<'wavelength' | 'instrument' | 'corrections'>('wavelength');

  // Solver weighting & sigma-range fitting window controls
  const [regressionMode, setRegressionMode] = useState<MomentRegressionMode>('OLS');
  const [minSigmaFitDeg, setMinSigmaFitDeg] = useState<number>(0.0);
  const [maxSigmaFitDeg, setMaxSigmaFitDeg] = useState<number>(2.0);
  const [subtractW0InLangford, setSubtractW0InLangford] = useState<boolean>(true);

  // Input modes
  const [inputMode, setInputMode] = useState<'table' | 'rawProfile' | 'synthetic'>('table');
  const [inputData, setInputData] = useState<string>(MOMENT_PRESETS[0].data);
  const [selectedPresetName, setSelectedPresetName] = useState<string>(MOMENT_PRESETS[0].name);
  const [rawScanText, setRawScanText] = useState<string>(RAW_SCAN_SAMPLE);
  const [activeResultTab, setActiveResultTab] = useState<
    'variancePlot' | 'reducedPlot' | 'gromaPlot' | 'momentsKurtosis' | 'rawInspector' | 'tableDetails'
  >('variancePlot');

  // Interactive slider for window inspection
  const [inspectSigma, setInspectSigma] = useState<number>(0.65);

  // Synthetic peak parameters
  const [synthCentroid, setSynthCentroid] = useState<number>(38.2);
  const [synthFwhm, setSynthFwhm] = useState<number>(0.35);
  const [synthMixingEta, setSynthMixingEta] = useState<number>(0.5);
  const [synthMicrostrain, setSynthMicrostrain] = useState<number>(0.002);

  useCustomMaterialApply('method_of_moments', (mat) => {
    const wl = mat.wavelength || 1.54056;
    const strongest = [...mat.peaks].sort((a, b) => b.intensity - a.intensity)[0] || mat.peaks[0];
    const tt0 = strongest?.twoTheta || 32.5;
    const fwhm0 = Math.max(0.1, strongest?.fwhm || 0.32);
    const D = Math.max(5, mat.crystalliteSizeNm || 28);
    const eps = Math.max(0.0002, mat.microstrain || 0.0015);
    setWavelength(wl);
    setTwoTheta0(Number(tt0.toFixed(2)));
    setSelectedPresetName(`${mat.name} (${mat.formula})`);
    setSynthCentroid(Number(tt0.toFixed(2)));
    setSynthFwhm(Number(fwhm0.toFixed(3)));
    setSynthMicrostrain(eps);
    const thetaRad = ((tt0 / 2) * Math.PI) / 180;
    const DEG_TO_RAD = Math.PI / 180;
    const RAD_TO_DEG = 180 / Math.PI;
    const k1Rad = (shapeK * wl) / (Math.PI * Math.PI * (D * 10) * Math.cos(thetaRad));
    const k2Rad = 4 * eps * eps * Math.pow(Math.tan(thetaRad), 2);
    const sigmas = [0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 1.1, 1.25];
    const rows = sigmas.map(s => {
      const sRad = s * DEG_TO_RAD;
      const wRad2 = 0.00001 + k1Rad * sRad + k2Rad * sRad * sRad;
      const wDeg2 = wRad2 * RAD_TO_DEG * RAD_TO_DEG;
      const m4 = 3.4 * wRad2 * wRad2;
      return `${s.toFixed(2)}, ${wDeg2.toFixed(6)}, ${m4.toExponential(4)}`;
    });
    setMinSigmaFitDeg(0);
    setMaxSigmaFitDeg(2.0);
    setInputData(rows.join('\n'));
  });

  const [result, setResult] = useState<MethodOfMomentsResult | null>(() => {
    try {
      const saved = localStorage.getItem('xrd_moment_analysis_current');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [rawIntegrationResult, setRawIntegrationResult] = useState<RawPeakMomentsResult | null>(null);
  const [copiedNotification, setCopiedNotification] = useState(false);

  // Memoized KaTeX formula
  const wilsonFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        'W(\\sigma) = W_0 + \\frac{K\\lambda \\cdot \\sigma}{\\pi^2 D_V \\cos\\theta_0} + 4 \\langle\\varepsilon^2\\rangle \\tan^2\\theta_0 \\cdot \\sigma^2',
        { throwOnError: false, displayMode: true }
      ),
    []
  );

  // Calculate raw integration when in raw profile mode
  useEffect(() => {
    if (inputMode === 'rawProfile') {
      const res = integrateRawPeakMoments(rawScanText, twoTheta0 > 0 ? twoTheta0 : undefined, 9);
      setRawIntegrationResult(res);
      if (res && res.twoThetaCentroid > 0) {
        setTwoTheta0(parseFloat(res.twoThetaCentroid.toFixed(2)));
      }
    }
  }, [rawScanText, inputMode, twoTheta0]);

  // Recalculate Method of Moments instantaneously whenever inputs change
  useEffect(() => {
    const parsedMoments = parseMomentInput(inputData);
    if (parsedMoments.length >= 3) {
      const computed = calculateMethodOfMoments(
        wavelength,
        twoTheta0,
        parsedMoments,
        instrumentalMode,
        { U: cagliotiU, V: cagliotiV, W: cagliotiW },
        instFwhm,
        {
          zeroShiftDeg,
          applyLPFactor,
          monochromatorAngleDeg: monochromatorAngle,
          kAlpha2Correction,
          shapeK,
          burgersVectorNm,
          regressionMode,
          minSigmaFitDeg: minSigmaFitDeg > 0 ? minSigmaFitDeg : undefined,
          maxSigmaFitDeg: maxSigmaFitDeg < 2.0 ? maxSigmaFitDeg : undefined
        }
      );
      setResult(computed);
      if (computed) {
        localStorage.setItem('xrd_moment_analysis_current', JSON.stringify(computed));
      }
    } else {
      setResult(null);
    }
  }, [
    wavelength,
    twoTheta0,
    inputData,
    instrumentalMode,
    cagliotiU,
    cagliotiV,
    cagliotiW,
    instFwhm,
    zeroShiftDeg,
    applyLPFactor,
    monochromatorAngle,
    kAlpha2Correction,
    shapeK,
    burgersVectorNm,
    regressionMode,
    minSigmaFitDeg,
    maxSigmaFitDeg
  ]);

  const handleApplyPreset = (preset: typeof MOMENT_PRESETS[0]) => {
    setWavelength(preset.wavelength);
    setTwoTheta0(preset.twoTheta0);
    setInputData(preset.data);
    setSelectedPresetName(preset.name);
    setMinSigmaFitDeg(0);
    setMaxSigmaFitDeg(2.0);
    setInputMode('table');
    playSynthTone('tick');
  };

  const handleTransferRawMoments = () => {
    if (!rawIntegrationResult) return;
    let text = '# Sigma_deg, Variance_deg2, mu3_rad3, mu4_rad4\n';
    rawIntegrationResult.momentPoints.forEach(p => {
      text += `${p.sigmaDeg.toFixed(3)}, ${p.varianceDeg2.toFixed(6)}, ${p.thirdMomentRad3?.toExponential(4) || '0.0'}, ${p.fourthMomentRad4?.toExponential(4) || '0.0'}\n`;
    });
    setMinSigmaFitDeg(0);
    setMaxSigmaFitDeg(2.0);
    setInputData(text);
    setInputMode('table');
    playSynthTone('chime');
  };

  const handleCopyLaTeX = () => {
    if (!result) return;
    const latex = `\\begin{align*}
\\text{Wilson--Langford Variance Parabola: } W(\\sigma) &= W_0 + K_1 \\sigma + K_2 \\sigma^2 \\quad (\\text{${result.regressionModeUsed || 'OLS'}}) \\\\
K_1 &= (${result.slopeK1.toExponential(4)} \\pm ${(result.slopeK1StdErr || 0).toExponential(2)}) \\text{ rad} \\implies D_V = ${result.sizeNm.toFixed(2)} \\pm ${(result.sizeUncertaintyNm || 0).toFixed(2)} \\text{ nm} \\\\
K_2 &= ${result.quadraticK2.toExponential(4)} \\pm ${(result.quadraticK2StdErr || 0).toExponential(2)} \\implies \\langle\\varepsilon^2\\rangle^{1/2} = ${(result.rmsStrain * 100).toFixed(4)} \\pm ${((result.rmsStrainUncertainty || 0) * 100).toFixed(4)}\\% \\\\
\\text{Dislocation Density } \\rho &= ${result.dislocationDensity ? result.dislocationDensity.toExponential(3) : 'N/A'} \\text{ m}^{-2} \\quad (b = ${burgersVectorNm.toFixed(2)} \\text{ nm}) \\\\
\\text{Groma--Borb\\'ely } \\langle L \\rangle_A &= ${result.gromaAreaSizeNm ? result.gromaAreaSizeNm.toFixed(2) : 'N/A'} \\text{ nm}, \\quad R^2_{\\text{adj}} = ${(result.adjustedRSquared ?? result.rSquared).toFixed(5)}
\\end{align*}`;
    navigator.clipboard.writeText(latex);
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2500);
  };

  const handleDownloadCSV = () => {
    if (!result) return;
    let csv =
      'Sigma_deg,Sigma_rad,q_nm_inv,Variance_deg2,Variance_rad2,v2_nm_inv2,Fitted_W_deg2,Residual_deg2,Std_Residual_z,Linear_Size_deg2,Quadratic_Strain_deg2,Kurtosis,Excess_Kurtosis,Skewness,Out_Of_Window,Excluded\n';
    result.points.forEach((p, idx) => {
      const f = result.fittedPoints[idx];
      csv += `${p.sigmaDeg},${p.sigmaRad.toFixed(6)},${p.qNmInv?.toFixed(5) ?? ''},${p.varianceDeg2.toFixed(6)},${p.varianceRad2.toFixed(8)},${p.v2NmInv2?.toExponential(5) ?? ''},${f?.fittedWDeg2.toFixed(6) || ''},${f?.residualDeg2?.toFixed(6) || ''},${f?.stdResidual?.toFixed(3) || ''},${f?.linearComponentDeg2.toFixed(6) || ''},${f?.quadraticComponentDeg2.toFixed(6) || ''},${p.kurtosis ? p.kurtosis.toFixed(4) : ''},${p.excessKurtosis ? p.excessKurtosis.toFixed(4) : ''},${p.skewness ? p.skewness.toFixed(4) : ''},${p.outOfWindow ? 'YES' : 'NO'},${p.excluded ? 'YES' : 'NO'}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Method_of_Moments_Analysis_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Generate synthetic profile moments
  const syntheticMomentsData = useMemo(() => {
    const x0 = synthCentroid;
    const fwhm = synthFwhm;
    const eta = synthMixingEta;
    const strain = synthMicrostrain;
    const step = 0.005;
    const maxSpan = 1.6;
    const numPoints = Math.floor((2 * maxSpan) / step);

    const grid: { x: number; intensity: number }[] = [];
    const sigmaG = Math.max(0.01, fwhm / (2 * Math.sqrt(2 * Math.log(2))));
    const gammaL = Math.max(0.01, fwhm / 2);

    for (let i = 0; i <= numPoints; i++) {
      const x = x0 - maxSpan + i * step;
      const dx = x - x0;
      const g = Math.exp(-(dx * dx) / (2 * sigmaG * sigmaG)) / (sigmaG * Math.sqrt(2 * Math.PI));
      const l = (1 / Math.PI) * (gammaL / (dx * dx + gammaL * gammaL));
      const pv = eta * l + (1 - eta) * g;
      grid.push({ x, intensity: pv });
    }

    const sigmaList = [0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 1.05, 1.15, 1.25];
    const DEG_TO_RAD = Math.PI / 180;

    return sigmaList.map(sig => {
      let m0 = 0;
      let m2 = 0;
      let m4 = 0;

      for (const pt of grid) {
        if (Math.abs(pt.x - x0) <= sig) {
          const dxRad = (pt.x - x0) * DEG_TO_RAD;
          m0 += pt.intensity * step;
          m2 += dxRad * dxRad * pt.intensity * step;
          m4 += Math.pow(dxRad, 4) * pt.intensity * step;
        }
      }

      const strainVarianceAddition =
        4 * (strain * strain) * Math.pow(Math.tan((x0 / 2) * DEG_TO_RAD), 2) * (sig * DEG_TO_RAD) * (sig * DEG_TO_RAD);
      const wRad2 = m0 > 0 ? m2 / m0 + strainVarianceAddition : 0;
      const mu4Rad4 = m0 > 0 ? m4 / m0 + 3 * strainVarianceAddition * strainVarianceAddition : 0;
      const wDeg2 = wRad2 * (180 / Math.PI) * (180 / Math.PI);
      const kurtosis = wRad2 > 0 ? mu4Rad4 / (wRad2 * wRad2) : 3.0;

      return {
        sigmaDeg: sig,
        sigmaRad: sig * DEG_TO_RAD,
        varianceDeg2: wDeg2,
        varianceRad2: wRad2,
        fourthMomentRad4: mu4Rad4,
        kurtosis
      };
    });
  }, [synthCentroid, synthFwhm, synthMixingEta, synthMicrostrain]);

  // Synthetic peak profile curve
  const syntheticProfileCurve = useMemo(() => {
    const x0 = synthCentroid;
    const fwhm = Math.max(0.05, synthFwhm);
    const eta = synthMixingEta;
    const step = fwhm / 25;
    const span = Math.max(0.8, fwhm * 3.5);
    const points: { twoTheta: number; profile: number; gaussian: number; lorentzian: number }[] = [];
    const sigmaG = fwhm / (2 * Math.sqrt(2 * Math.log(2)));
    const gammaL = fwhm / 2;

    for (let x = x0 - span; x <= x0 + span + 0.0001; x += step) {
      const dx = x - x0;
      const g = Math.exp(-(dx * dx) / (2 * sigmaG * sigmaG));
      const l = 1 / (1 + (dx * dx) / (gammaL * gammaL));
      const pv = eta * l + (1 - eta) * g;
      points.push({
        twoTheta: parseFloat(x.toFixed(3)),
        profile: parseFloat((pv * 100).toFixed(1)),
        gaussian: parseFloat(((1 - eta) * g * 100).toFixed(1)),
        lorentzian: parseFloat((eta * l * 100).toFixed(1))
      });
    }
    return points;
  }, [synthCentroid, synthFwhm, synthMixingEta]);

  // Dynamic window inspection profile curve
  const inspectorProfileCurve = useMemo(() => {
    const x0 = twoTheta0 || 28.55;
    const span = 1.6;
    const step = 0.02;
    const fwhm = 0.35;
    const sigmaG = fwhm / (2 * Math.sqrt(2 * Math.log(2)));
    const gammaL = fwhm / 2;
    const eta = result && result.meanKurtosis > 3.5 ? 0.72 : 0.45;

    const pts: {
      twoTheta: number;
      totalIntensity: number;
      windowIntensity: number | null;
      varianceIntegrand: number;
    }[] = [];
    let totalArea = 0;
    let windowArea = 0;

    for (let x = x0 - span; x <= x0 + span + 0.001; x += step) {
      const dx = x - x0;
      const g = Math.exp(-(dx * dx) / (2 * sigmaG * sigmaG));
      const l = 1 / (1 + (dx * dx) / (gammaL * gammaL));
      const val = parseFloat(((eta * l + (1 - eta) * g) * 100).toFixed(2));
      const x2I = parseFloat(Math.min(100, ((dx * dx) / (gammaL * gammaL)) * val * 0.75).toFixed(2));
      totalArea += val * step;

      const inWindow = Math.abs(dx) <= inspectSigma + 1e-4;
      if (inWindow) {
        windowArea += val * step;
      }

      pts.push({
        twoTheta: parseFloat(x.toFixed(3)),
        totalIntensity: val,
        windowIntensity: inWindow ? val : null,
        varianceIntegrand: x2I
      });
    }

    const capturedPct = totalArea > 0 ? (windowArea / totalArea) * 100 : 100;
    return { pts, capturedPct: Math.min(100, Math.max(0, capturedPct)) };
  }, [twoTheta0, inspectSigma, result]);

  const handleLoadSyntheticToInput = () => {
    let text = '# Synthetic Moment Profile\n';
    syntheticMomentsData.forEach(p => {
      text += `${p.sigmaDeg.toFixed(2)}, ${p.varianceDeg2.toFixed(6)}, ${p.fourthMomentRad4?.toExponential(4)}\n`;
    });
    setTwoTheta0(synthCentroid);
    setMinSigmaFitDeg(0);
    setMaxSigmaFitDeg(2.0);
    setInputData(text);
    setSelectedPresetName('Synthetic Profile');
    setInputMode('table');
    playSynthTone('chime');
  };

  // Chart data: Variance Parabola & Residuals
  const chartVarianceData = useMemo(() => {
    if (!result) return [];
    return result.points.map((p, idx) => {
      const f = result.fittedPoints[idx];
      const inactive = Boolean(p.excluded || p.outOfWindow);
      return {
        sigmaDeg: p.sigmaDeg,
        varianceActive: inactive ? null : p.varianceDeg2,
        varianceExcluded: inactive ? p.varianceDeg2 : null,
        fittedWDeg2: f?.fittedWDeg2,
        linearComponentDeg2: f?.linearComponentDeg2,
        quadraticComponentDeg2: f?.quadraticComponentDeg2,
        residualDeg2: f?.residualDeg2 ?? 0,
        residualE4: Number(((f?.residualDeg2 ?? 0) * 1e4).toFixed(3)),
        stdResidual: f?.stdResidual ?? 0,
        isOutlier: Boolean(f?.isOutlier),
        inactive
      };
    });
  }, [result]);

  // Chart data: Langford Reduced Variance
  const chartReducedData = useMemo(() => {
    if (!result) return [];
    const RAD_TO_DEG2 = (180 / Math.PI) * (180 / Math.PI);
    const w0Deg2 = subtractW0InLangford ? result.interceptW0 * RAD_TO_DEG2 : 0;
    const k1Deg = result.slopeK1 * (180 / Math.PI);
    return result.points.map((p, idx) => {
      const f = result.fittedPoints[idx];
      const inactive = Boolean(p.excluded || p.outOfWindow);
      const obs = (p.varianceDeg2 - w0Deg2) / p.sigmaDeg;
      const fitVal = f ? (f.fittedWDeg2 - w0Deg2) / p.sigmaDeg : 0;
      return {
        sigmaDeg: p.sigmaDeg,
        wOverSigmaActive: inactive ? null : obs,
        wOverSigmaExcluded: inactive ? obs : null,
        wOverSigmaFit: fitVal,
        k1BaselineDeg: k1Deg
      };
    });
  }, [result, subtractW0InLangford]);

  // Chart data: Groma-Borbély Reciprocal-Space Restricted Moments
  const chartGromaData = useMemo(() => {
    if (!result) return [];
    return result.points.map((p, idx) => {
      const f = result.fittedPoints[idx];
      const inactive = Boolean(p.excluded || p.outOfWindow);
      return {
        qNmInv: Number((p.qNmInv ?? 0).toFixed(4)),
        v2ObsActive: inactive ? null : p.v2NmInv2,
        v2ObsExcluded: inactive ? p.v2NmInv2 : null,
        v2Fit: f?.gromaV2FitNmInv2,
        v4OverQ2: p.v4OverQ2
      };
    });
  }, [result]);

  // Chart data: Kurtosis & Higher Moments
  const chartKurtosisData = useMemo(() => {
    if (!result) return [];
    return result.points.map(p => ({
      sigmaDeg: p.sigmaDeg,
      kurtosis: p.kurtosis ?? 3.0,
      excessKurtosis: p.excessKurtosis ?? 0.0,
      skewness: p.skewness ?? 0.0
    }));
  }, [result]);

  // Sigma bounds of current dataset for fit-window sliders
  const dataSigmaBounds = useMemo(() => {
    if (!result || result.points.length === 0) return { min: 0.1, max: 1.5 };
    const sigs = result.points.map(p => p.sigmaDeg);
    return {
      min: Math.min(...sigs),
      max: Math.max(...sigs)
    };
  }, [result]);

  const momentsWalkthroughSteps: WizardStep[] = [
    {
      title: 'Progressive Integration Range (σ = Δ2θ/2)',
      subtitle: 'Truncation Limits Around Peak Centroid 2θ₀',
      explanation:
        'Calculates the profile variance W(σ) = μ₂ of a single diffraction line as a function of the symmetric integration cutoff σ = |2θ − 2θ₀|. Broad Cauchy tails carry crucial information regarding crystallite size and lattice microstrain.',
      tip: 'Use the σ-window controls to exclude noisy outer wings or core-truncation distortion.'
    },
    {
      title: 'Wilson–Langford Variance–Range Parabola',
      subtitle: 'W(σ) = W₀ + K₁·σ + K₂·σ²',
      explanation:
        'The linear slope K₁ is governed by crystallite size broadening: K₁ = Kλ / (π² · D_V · cosθ₀). The quadratic curvature K₂ captures microstrain: K₂ = 4 · ⟨ε²⟩ · tan²θ₀.',
      tip: 'Switch between OLS, 1/σ WLS, and Huber IRLS to test parameter stability and covariance standard errors.'
    },
    {
      title: 'Langford Linearization & Groma–Borbély v₂(q)',
      subtitle: '[W(σ) − W₀]/σ = K₁ + K₂σ  &  Reciprocal-Space Restricted Moments',
      explanation:
        'Langford linearization turns the parabola into a straight line (intercept = K₁, slope = K₂), while Groma–Borbély v₂(q) transforms variance into reciprocal space q to probe logarithmic dislocation tails.',
      tip: 'A horizontal Langford plot confirms a strain-free sample; cubic drift K₃σ³ flags background subtraction bias.'
    },
    {
      title: '4th Moment Kurtosis & Tail Decay',
      subtitle: 'Leptokurtic (β₂ > 3) vs. Gaussian (β₂ = 3)',
      explanation:
        'Evaluates Pearson kurtosis β₂ = μ₄ / W² to quantify tail heaviness. Cauchy/size-broadened peaks are leptokurtic (β₂ > 3.5), while random Gaussian microstrain approaches β₂ = 3.0.',
      tip: 'High kurtosis (> 4) points to small coherent domains or stacking faults.'
    }
  ];

  // Shared theme classes
  const surfaceCard = dark ? 'bg-slate-950/90 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-800';
  const surfaceHeader = dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200';
  const surfaceInset = dark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200';
  const inputField = dark
    ? 'bg-slate-950 text-slate-100 border-slate-700 focus:border-indigo-400'
    : 'bg-white text-slate-900 border-slate-300 focus:border-indigo-600';
  const tabActive = dark
    ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50'
    : 'bg-indigo-50 text-indigo-800 border-indigo-300';
  const tabIdle = dark
    ? 'border-transparent text-slate-400 hover:text-slate-100'
    : 'border-transparent text-slate-600 hover:text-slate-900';

  const windowActive = minSigmaFitDeg > dataSigmaBounds.min + 1e-4 || maxSigmaFitDeg < dataSigmaBounds.max - 1e-4;

  return (
    <div className="space-y-5 max-w-[1600px] mx-auto pb-16 px-2 sm:px-4">
      {/* 1. Guided Walkthrough Wizard */}
      <GuidedWalkthroughWizard
        moduleName="Method of Moments & Variance-Range Parabolic Workstation"
        description="Single-peak Wilson–Langford variance progression W(σ) = W₀ + K₁σ + K₂σ² with covariance uncertainty propagation, Langford linearization, and Groma–Borbély reciprocal-space restricted moments."
        steps={momentsWalkthroughSteps}
        presetNames={MOMENT_PRESETS.map(p => p.name)}
        onLoadBenchmarkPreset={idx => {
          const p = MOMENT_PRESETS[idx];
          if (p) handleApplyPreset(p);
        }}
      />

      {/* 2. Metrology Header, Reference Presets & 5-KPI Readout Strip */}
      <div className={`border rounded-md overflow-hidden ${surfaceCard}`}>
        <div className={`px-4 py-3.5 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${surfaceHeader}`}>
          <div className="space-y-1">
            <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
              <span className={`font-bold uppercase tracking-wider ${dark ? 'text-indigo-300' : 'text-indigo-700'}`}>
                Wilson–Langford &amp; Groma–Borbély Engine
              </span>
              <span className="opacity-40">|</span>
              <span>2θ₀ = {twoTheta0.toFixed(2)}°</span>
              <span className="opacity-40">|</span>
              <span>λ = {convertLength(wavelength, lengthUnit).toFixed(4)} {lengthUnit}</span>
              <span className="opacity-40">|</span>
              <span>Solver: {regressionMode}</span>
            </div>
            <h1 className={`text-xl sm:text-2xl font-bold tracking-tight ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
              Method of Moments &amp; Variance–Range Parabola
            </h1>
            <p className={`text-xs max-w-3xl ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
              Single-peak deconvolution of 2nd central moment variance <span className="font-mono font-semibold">W(σ)</span>, 4th moment kurtosis <span className="font-mono font-semibold">β₂ = μ₄/W²</span>, and reciprocal-space restricted moments <span className="font-mono font-semibold">v₂(q)</span> across progressive truncation cutoffs <span className="font-mono font-semibold">±σ</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLaTeX}
              disabled={!result}
              className={`px-3 py-1.5 border rounded text-xs font-mono font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer ${
                dark
                  ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                  : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
              }`}
            >
              {copiedNotification ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedNotification ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCSV}
              disabled={!result}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-mono font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Benchmark Presets Strip */}
        <div className={`px-4 py-2.5 border-b flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className={`flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider shrink-0 ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Reference Datasets:</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 w-full">
            {MOMENT_PRESETS.map(p => {
              const isSelected = selectedPresetName === p.name;
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => handleApplyPreset(p)}
                  title={p.desc}
                  className={`px-2.5 py-1.5 rounded border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? dark
                        ? 'bg-indigo-500/20 border-indigo-400 text-slate-100'
                        : 'bg-indigo-50 border-indigo-500 text-slate-900'
                      : dark
                        ? 'bg-slate-900/60 border-slate-800 hover:border-slate-600 text-slate-300'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-xs font-mono font-bold ${dark ? 'text-indigo-300' : 'text-indigo-700'}`}>{p.formula}</span>
                    <span className="text-[10px] font-mono opacity-65 tabular-nums">{p.twoTheta0}°</span>
                  </div>
                  <span className="text-[10px] font-mono opacity-75 truncate block mt-0.5">{p.tag}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 5-KPI Executive Metrology Strip (with ±1σ Uncertainties) */}
        {result && (
          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x font-mono tabular-nums ${dark ? 'divide-slate-800 bg-slate-900/50' : 'divide-slate-200 bg-slate-50/70'}`}>
            {/* KPI 1: Volume Domain Size D_V ± ΔD_V */}
            <div className="p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider">
                <span className="flex items-center gap-1 font-bold" style={{ color: chartColors.linear }}>
                  <Ruler className="w-3.5 h-3.5" /> Volume Size D_V
                </span>
                <span className="opacity-65">Slope K₁</span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className={`text-2xl font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {convertLength(result.sizeNm * 10, lengthUnit).toFixed(1)}
                </span>
                {result.sizeUncertaintyNm !== undefined && result.sizeUncertaintyNm > 0 && (
                  <span className="text-xs opacity-70">
                    ±{convertLength(result.sizeUncertaintyNm * 10, lengthUnit).toFixed(1)}
                  </span>
                )}
                <span className="text-xs font-bold" style={{ color: chartColors.linear }}>{lengthUnit}</span>
              </div>
              <div className={`flex items-center justify-between text-[10px] pt-1 border-t ${dark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
                <span>⟨L⟩_A: <strong>{result.areaWeightedSizeNm?.toFixed(1)} nm</strong></span>
                <span>K₁: <strong>{result.slopeK1.toExponential(2)}</strong></span>
              </div>
            </div>

            {/* KPI 2: RMS Microstrain ± Δε */}
            <div className="p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider">
                <span className="flex items-center gap-1 font-bold" style={{ color: chartColors.strain }}>
                  <TrendingUp className="w-3.5 h-3.5" /> RMS Strain ⟨ε²⟩¹/²
                </span>
                <span className="opacity-65">Curvature K₂</span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className={`text-2xl font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {(result.rmsStrain * 1000).toFixed(3)}
                </span>
                {result.rmsStrainUncertainty !== undefined && result.rmsStrainUncertainty > 0 && (
                  <span className="text-xs opacity-70">±{(result.rmsStrainUncertainty * 1000).toFixed(3)}</span>
                )}
                <span className="text-xs font-bold" style={{ color: chartColors.strain }}>×10⁻³</span>
              </div>
              <div className={`flex items-center justify-between text-[10px] pt-1 border-t ${dark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
                <span>Strain: <strong>{(result.rmsStrain * 100).toFixed(3)}%</strong></span>
                <span>K₂: <strong>{result.quadraticK2.toExponential(2)}</strong></span>
              </div>
            </div>

            {/* KPI 3: Dislocation Density & Groma Cross-Check */}
            <div className="p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider">
                <span className="flex items-center gap-1 font-bold" style={{ color: chartColors.fit }}>
                  <Grid className="w-3.5 h-3.5" /> Dislocations ρ
                </span>
                <span className="opacity-65">b = {burgersVectorNm.toFixed(2)} nm</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className={`text-2xl font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {result.dislocationDensity ? result.dislocationDensity.toExponential(2) : '0.00e+0'}
                </span>
                <span className="text-xs font-bold" style={{ color: chartColors.fit }}>m⁻²</span>
              </div>
              <div className={`flex items-center justify-between text-[10px] pt-1 border-t ${dark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
                <span>Groma ⟨L⟩_A: <strong>{result.gromaAreaSizeNm ? `${result.gromaAreaSizeNm.toFixed(1)} nm` : '—'}</strong></span>
                <span>cm⁻²: <strong>{result.dislocationDensity ? (result.dislocationDensity * 1e-4).toExponential(1) : '0'}</strong></span>
              </div>
            </div>

            {/* KPI 4: 4th Moment Kurtosis & Background Probe */}
            <div className="p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider">
                <span className="flex items-center gap-1 font-bold" style={{ color: chartColors.emerald }}>
                  <Activity className="w-3.5 h-3.5" /> Kurtosis β₂
                </span>
                <span className="opacity-65">Gauss = 3.0</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className={`text-2xl font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {result.meanKurtosis.toFixed(2)}
                </span>
                <span className="text-xs font-bold" style={{ color: chartColors.emerald }}>
                  (γ₂ = {(result.meanKurtosis - 3).toFixed(2)})
                </span>
              </div>
              <div className={`flex items-center justify-between text-[10px] pt-1 border-t ${dark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
                <span>{result.meanKurtosis > 3.5 ? 'Leptokurtic (Cauchy)' : 'Mesokurtic (Gauss)'}</span>
                <strong style={{ color: result.backgroundBiasStatus === 'clean' ? chartColors.emerald : chartColors.strain }}>
                  Bg: {result.backgroundBiasStatus === 'clean' ? 'Clean' : 'Drift'}
                </strong>
              </div>
            </div>

            {/* KPI 5: Parabola Fit Diagnostics (R², Adj-R², RMSE) */}
            <div className="p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider">
                <span className="flex items-center gap-1 font-bold" style={{ color: chartColors.obs }}>
                  <CheckCircle className="w-3.5 h-3.5" /> Parabola Fit
                </span>
                <span className="opacity-65">{result.activeCount ?? result.points.length}/{result.points.length} cuts</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className={`text-2xl font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {(result.adjustedRSquared ?? result.rSquared).toFixed(5)}
                </span>
                <span className="text-[11px] font-bold opacity-70">R²_adj</span>
              </div>
              <div className={`flex items-center justify-between text-[10px] pt-1 border-t ${dark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
                <span>RMSE: <strong>{result.rmseDeg2 !== undefined ? result.rmseDeg2.toExponential(1) : '—'}</strong></span>
                <span>W₀: <strong>{result.interceptW0.toExponential(1)}</strong></span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Interactive 3-Mode Method of Moments Metrology Schematic */}
      <MomentsCadSchematic
        result={result}
        twoTheta0={twoTheta0}
        wavelength={wavelength}
        shapeK={shapeK}
        inspectSigma={inspectSigma}
        onInspectSigmaChange={setInspectSigma}
      />

      {/* 4. Physical Meaning Verdict Banner */}
      {result && (
        <PhysicalMeaningSummary
          title="Method of Moments Physical Microstructure Verdict"
          tone={result.backgroundBiasStatus !== 'clean' || result.rmsStrain > 0.003 ? 'warning' : 'success'}
          statement={`Volume-weighted crystallite size D_V = ${convertLength(result.sizeNm * 10, lengthUnit).toFixed(1)} ± ${convertLength((result.sizeUncertaintyNm || 0) * 10, lengthUnit).toFixed(1)} ${lengthUnit} (area-weighted ⟨L⟩_A ≈ ${convertLength((result.areaWeightedSizeNm || 0) * 10, lengthUnit).toFixed(1)} ${lengthUnit}) with RMS microstrain ⟨ε²⟩¹/² = ${(result.rmsStrain * 100).toFixed(3)}%.`}
          contextNote={`K₁ = ${result.slopeK1.toExponential(3)} rad, K₂ = ${result.quadraticK2.toExponential(3)}, R²_adj = ${(result.adjustedRSquared ?? result.rSquared).toFixed(5)} (${regressionMode}). ${result.backgroundBiasNote || ''}`}
          metrics={[
            { label: 'D_V Volume Size', value: convertLength(result.sizeNm * 10, lengthUnit).toFixed(1), unit: lengthUnit },
            { label: 'Groma ⟨L⟩_A', value: result.gromaAreaSizeNm ? convertLength(result.gromaAreaSizeNm * 10, lengthUnit).toFixed(1) : '—', unit: lengthUnit },
            { label: 'RMS Microstrain', value: (result.rmsStrain * 100).toFixed(3), unit: '%' },
            { label: 'Dislocation Density', value: result.dislocationDensity ? result.dislocationDensity.toExponential(2) : '0.0', unit: 'm⁻²' }
          ]}
        />
      )}

      {/* 5. Main Side-by-Side Workstation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (4 cols): Experimental Physics, Solver Controls & Data Source */}
        <div className="lg:col-span-4 space-y-4">
          {/* Card A: Experimental Geometry & Physics Parameters */}
          <div className={`border rounded-md overflow-hidden ${surfaceCard}`}>
            <div className={`px-4 py-3 border-b flex items-center justify-between ${surfaceHeader}`}>
              <div className="flex items-center gap-2">
                <Atom className={`w-4 h-4 ${dark ? 'text-indigo-400' : 'text-indigo-600'}`} />
                <h3 className={`text-xs font-mono font-bold uppercase tracking-wider ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  Experimental Physics &amp; Corrections
                </h3>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Sub-tab Navigation */}
              <div className={`grid grid-cols-3 p-1 rounded border gap-1 ${surfaceInset}`}>
                <button
                  type="button"
                  onClick={() => setExpSubTab('wavelength')}
                  className={`py-1.5 px-2 rounded text-[11px] font-mono font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer border ${
                    expSubTab === 'wavelength' ? tabActive : tabIdle
                  }`}
                >
                  <Sliders className="w-3 h-3" />
                  <span>Radiation</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpSubTab('instrument')}
                  className={`py-1.5 px-2 rounded text-[11px] font-mono font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer border ${
                    expSubTab === 'instrument' ? tabActive : tabIdle
                  }`}
                >
                  <Activity className="w-3 h-3" />
                  <span>Instrument</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpSubTab('corrections')}
                  className={`py-1.5 px-2 rounded text-[11px] font-mono font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer border ${
                    expSubTab === 'corrections' ? tabActive : tabIdle
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  <span>Defects</span>
                </button>
              </div>

              {/* Sub-tab 1: Radiation & Peak Centroid */}
              {expSubTab === 'wavelength' && (
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-[11px] font-mono font-semibold mb-1.5 opacity-80">
                      X-Ray Wavelength (λ) [{lengthUnit}]
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={convertLength(wavelength, lengthUnit)}
                        onChange={e => setWavelength(convertToAngstrom(parseFloat(e.target.value), lengthUnit))}
                        className={`w-full px-2.5 py-1.5 border rounded text-xs font-mono outline-none cursor-pointer ${inputField}`}
                      >
                        {XRAY_WAVELENGTHS.map(w => (
                          <option key={w.label} value={convertLength(w.value, lengthUnit)}>
                            {w.label} ({convertLength(w.value, lengthUnit).toFixed(4)})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.0001"
                        value={convertLength(wavelength, lengthUnit)}
                        onChange={e => setWavelength(convertToAngstrom(parseFloat(e.target.value) || 1.54056, lengthUnit))}
                        className={`w-full px-2.5 py-1.5 border rounded text-xs font-mono tabular-nums outline-none ${inputField}`}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="text-[11px] font-mono font-semibold opacity-80">
                        Peak Centroid (2θ₀) [deg]
                      </label>
                      <span className={`text-[11px] font-mono font-semibold tabular-nums ${dark ? 'text-cyan-300' : 'text-sky-700'}`}>
                        θ₀ = {(twoTheta0 / 2).toFixed(2)}°
                      </span>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      value={twoTheta0}
                      onChange={e => setTwoTheta0(parseFloat(e.target.value) || 28.55)}
                      className={`w-full px-2.5 py-1.5 border rounded text-xs font-mono tabular-nums outline-none ${inputField}`}
                    />
                  </div>

                  <div className={`p-3 rounded border space-y-2 ${surfaceInset}`}>
                    <div className="flex justify-between items-center text-xs font-mono">
                      <span className="opacity-80">Shape Habit Factor (K):</span>
                      <span className={`font-bold tabular-nums ${dark ? 'text-indigo-300' : 'text-indigo-700'}`}>
                        K = {shapeK.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.80"
                      max="1.20"
                      step="0.01"
                      value={shapeK}
                      onChange={e => setShapeK(parseFloat(e.target.value))}
                      className="w-full accent-indigo-600 cursor-pointer h-1.5"
                    />
                    <div className="flex justify-between text-[9px] opacity-65 font-mono">
                      <span>0.89 (Sphere)</span>
                      <span>1.00 (Cubic/Wilson)</span>
                      <span>1.07 (Octahedral)</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Sub-tab 2: Instrumental Variance Subtraction */}
              {expSubTab === 'instrument' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInstrumentalMode('constant')}
                      className={`py-1.5 px-2.5 rounded text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                        instrumentalMode === 'constant' ? tabActive : `${surfaceInset} opacity-75 hover:opacity-100`
                      }`}
                    >
                      Constant FWHM
                    </button>
                    <button
                      type="button"
                      onClick={() => setInstrumentalMode('caglioti')}
                      className={`py-1.5 px-2.5 rounded text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                        instrumentalMode === 'caglioti' ? tabActive : `${surfaceInset} opacity-75 hover:opacity-100`
                      }`}
                    >
                      Caglioti (U,V,W)
                    </button>
                  </div>

                  {instrumentalMode === 'constant' ? (
                    <div>
                      <label className="block text-[11px] font-mono font-semibold mb-1.5 opacity-80">
                        Instrumental Standard FWHM [deg 2θ]
                      </label>
                      <input
                        type="number"
                        step="0.005"
                        value={instFwhm}
                        onChange={e => setInstFwhm(parseFloat(e.target.value) || 0.05)}
                        className={`w-full px-2.5 py-1.5 border rounded text-xs font-mono tabular-nums outline-none ${inputField}`}
                      />
                      <span className="text-[10px] font-mono opacity-65 block mt-1">
                        Subtracts additive Gaussian variance W_inst = β_inst² / (8 ln 2)
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 font-mono">
                      <div>
                        <span className="block text-[10px] opacity-70 mb-1">U (tan²θ)</span>
                        <input
                          type="number"
                          step="0.001"
                          value={cagliotiU}
                          onChange={e => setCagliotiU(parseFloat(e.target.value) || 0)}
                          className={`w-full px-2 py-1.5 border rounded text-xs tabular-nums outline-none ${inputField}`}
                        />
                      </div>
                      <div>
                        <span className="block text-[10px] opacity-70 mb-1">V (tanθ)</span>
                        <input
                          type="number"
                          step="0.001"
                          value={cagliotiV}
                          onChange={e => setCagliotiV(parseFloat(e.target.value) || 0)}
                          className={`w-full px-2 py-1.5 border rounded text-xs tabular-nums outline-none ${inputField}`}
                        />
                      </div>
                      <div>
                        <span className="block text-[10px] opacity-70 mb-1">W (const)</span>
                        <input
                          type="number"
                          step="0.001"
                          value={cagliotiW}
                          onChange={e => setCagliotiW(parseFloat(e.target.value) || 0)}
                          className={`w-full px-2 py-1.5 border rounded text-xs tabular-nums outline-none ${inputField}`}
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-mono font-semibold mb-1 opacity-80">
                      Goniometer Zero-Shift Δ(2θ₀) [deg]
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={zeroShiftDeg}
                      onChange={e => setZeroShiftDeg(parseFloat(e.target.value) || 0)}
                      className={`w-full px-2.5 py-1.5 border rounded text-xs font-mono tabular-nums outline-none ${inputField}`}
                    />
                  </div>
                </div>
              )}

              {/* Sub-tab 3: Microstructure & Physical Corrections */}
              {expSubTab === 'corrections' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-mono font-semibold mb-1 opacity-80">
                      Burgers Vector Magnitude (b) [nm]
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={burgersVectorNm}
                      onChange={e => setBurgersVectorNm(parseFloat(e.target.value) || 0.25)}
                      className={`w-full px-2.5 py-1.5 border rounded text-xs font-mono tabular-nums outline-none ${inputField}`}
                    />
                    <span className="text-[10px] font-mono opacity-65 block mt-1">
                      Governs Dislocation Density ρ = 2√3 ⟨ε²⟩¹/² / (D_V · b)
                    </span>
                  </div>

                  <div className={`p-2.5 rounded border flex items-center justify-between ${surfaceInset}`}>
                    <div>
                      <span className="text-xs font-mono font-semibold block">Lorentz–Polarization (L–P)</span>
                      <span className="text-[10px] opacity-65">Angular scattering intensity correction</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setApplyLPFactor(!applyLPFactor)}
                      aria-label="Toggle Lorentz-Polarization correction"
                      className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer ${
                        applyLPFactor ? 'bg-indigo-600' : dark ? 'bg-slate-700' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                          applyLPFactor ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {applyLPFactor && (
                    <div>
                      <label className="block text-[10px] font-mono opacity-75 mb-1">
                        Monochromator 2θ_M [deg] (Graphite = 26.4°)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={monochromatorAngle}
                        onChange={e => setMonochromatorAngle(parseFloat(e.target.value) || 26.4)}
                        className={`w-full px-2.5 py-1 border rounded text-xs font-mono tabular-nums outline-none ${inputField}`}
                      />
                    </div>
                  )}

                  <div className={`p-2.5 rounded border flex items-center justify-between ${surfaceInset}`}>
                    <div>
                      <span className="text-xs font-mono font-semibold block">Kα₂ Doublet Stripping</span>
                      <span className="text-[10px] opacity-65">Rachinger variance subtraction</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setKAlpha2Correction(!kAlpha2Correction)}
                      aria-label="Toggle K-alpha2 doublet stripping"
                      className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer ${
                        kAlpha2Correction ? 'bg-indigo-600' : dark ? 'bg-slate-700' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                          kAlpha2Correction ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}

              {/* Governing Wilson Equation Box */}
              <div className={`pt-2 border-t space-y-1.5 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div className="flex items-center justify-between text-[10px] font-mono opacity-75">
                  <span className="uppercase font-bold flex items-center gap-1">
                    <Info className="w-3 h-3" /> Governing Parabola Law
                  </span>
                  <span>Additive Moments</span>
                </div>
                <div
                  className={`py-2 px-2 border rounded text-xs overflow-x-auto text-center ${surfaceInset}`}
                  dangerouslySetInnerHTML={{ __html: wilsonFormulaHtml }}
                />
              </div>
            </div>
          </div>

          {/* Card B: Regression Solver & Fit-Range Window */}
          <div className={`border rounded-md overflow-hidden ${surfaceCard}`}>
            <div className={`px-4 py-3 border-b flex items-center justify-between ${surfaceHeader}`}>
              <span className={`text-xs font-mono font-bold uppercase tracking-wider ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                Solver Weighting &amp; σ Fit Window
              </span>
              {windowActive && (
                <button
                  type="button"
                  onClick={() => {
                    setMinSigmaFitDeg(0);
                    setMaxSigmaFitDeg(2.0);
                    playSynthTone('tick');
                  }}
                  className={`text-[10px] font-mono font-semibold flex items-center gap-1 cursor-pointer ${dark ? 'text-indigo-300 hover:text-indigo-200' : 'text-indigo-700 hover:text-indigo-900'}`}
                >
                  <RotateCcw className="w-3 h-3" /> Reset Window
                </button>
              )}
            </div>

            <div className="p-3.5 space-y-3 text-xs font-mono">
              <div className={`grid grid-cols-3 gap-1 p-1 rounded border ${surfaceInset}`}>
                {(
                  [
                    { id: 'OLS', label: 'OLS' },
                    { id: 'WLS-LowSigma', label: '1/σ WLS' },
                    { id: 'Huber-Robust', label: 'Huber IRLS' }
                  ] as const
                ).map(mode => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setRegressionMode(mode.id);
                      playSynthTone('tick');
                    }}
                    className={`py-1.5 px-2 rounded text-[11px] font-semibold transition-colors cursor-pointer border whitespace-nowrap ${
                      regressionMode === mode.id ? tabActive : tabIdle
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                <div className={`p-2 rounded border space-y-1 ${surfaceInset}`}>
                  <div className="flex justify-between text-[10px]">
                    <span className="opacity-70">σ_min Cutoff</span>
                    <span className="font-bold">{minSigmaFitDeg.toFixed(2)}°</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max={Math.max(0.4, dataSigmaBounds.max - 0.25)}
                    step="0.05"
                    value={minSigmaFitDeg}
                    onChange={e => setMinSigmaFitDeg(parseFloat(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer h-1.5"
                  />
                </div>
                <div className={`p-2 rounded border space-y-1 ${surfaceInset}`}>
                  <div className="flex justify-between text-[10px]">
                    <span className="opacity-70">σ_max Cutoff</span>
                    <span className="font-bold">{maxSigmaFitDeg >= 2.0 ? 'All' : `${maxSigmaFitDeg.toFixed(2)}°`}</span>
                  </div>
                  <input
                    type="range"
                    min={Math.min(1.6, Math.max(0.45, minSigmaFitDeg + 0.25))}
                    max="2.0"
                    step="0.05"
                    value={maxSigmaFitDeg}
                    onChange={e => setMaxSigmaFitDeg(parseFloat(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer h-1.5"
                  />
                </div>
              </div>

              {result && result.backgroundBiasStatus && result.backgroundBiasStatus !== 'clean' && (
                <div
                  className={`p-2.5 rounded border text-[11px] flex items-start gap-2 ${
                    dark
                      ? 'bg-amber-950/30 border-amber-500/40 text-amber-200'
                      : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="font-sans leading-relaxed">{result.backgroundBiasNote}</span>
                </div>
              )}
            </div>
          </div>

          {/* Card C: Input Mode Switcher & Raw/Synthetic Generators */}
          <div className={`border rounded-md overflow-hidden ${surfaceCard}`}>
            <div className={`px-4 py-3 border-b flex items-center justify-between ${surfaceHeader}`}>
              <span className={`text-xs font-mono font-bold uppercase tracking-wider ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                Moment Data Source
              </span>
              <span className="text-[10px] font-mono opacity-65">Live Sync</span>
            </div>

            <div className="p-3 space-y-3">
              <div className={`grid grid-cols-3 gap-1 p-1 rounded border ${surfaceInset}`}>
                <button
                  type="button"
                  onClick={() => setInputMode('table')}
                  className={`py-1.5 px-2 rounded text-[11px] font-mono font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer border ${
                    inputMode === 'table' ? tabActive : tabIdle
                  }`}
                >
                  <Database className="w-3 h-3" />
                  <span>Matrix</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('rawProfile')}
                  className={`py-1.5 px-2 rounded text-[11px] font-mono font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer border ${
                    inputMode === 'rawProfile' ? tabActive : tabIdle
                  }`}
                >
                  <Activity className="w-3 h-3" />
                  <span>Raw Scan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('synthetic')}
                  className={`py-1.5 px-2 rounded text-[11px] font-mono font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer border ${
                    inputMode === 'synthetic' ? tabActive : tabIdle
                  }`}
                >
                  <Sliders className="w-3 h-3" />
                  <span>Simulator</span>
                </button>
              </div>

              {inputMode === 'table' && (
                <div className={`p-3 border rounded space-y-2 text-xs font-mono ${surfaceInset}`}>
                  <div className="flex items-center justify-between">
                    <span className="opacity-70">Active Dataset:</span>
                    <span className={`font-bold truncate max-w-[180px] ${dark ? 'text-indigo-300' : 'text-indigo-700'}`}>
                      {selectedPresetName}
                    </span>
                  </div>
                  <p className="text-[11px] opacity-75 font-sans leading-relaxed">
                    Edit cutoff points <span className="font-mono font-semibold">σ</span> and variances <span className="font-mono font-semibold">W(σ)</span> directly in the Spreadsheet Matrix below, or switch to Raw Scan / Simulator.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveResultTab('tableDetails')}
                    className={`w-full py-1.5 border rounded text-xs font-mono font-semibold transition-colors cursor-pointer ${tabActive}`}
                  >
                    Focus Dataset Matrix
                  </button>
                </div>
              )}

              {inputMode === 'rawProfile' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] opacity-75 font-mono block mb-1">
                      Paste Raw 2θ [deg] vs Intensity [counts] Scan:
                    </label>
                    <textarea
                      rows={6}
                      value={rawScanText}
                      onChange={e => setRawScanText(e.target.value)}
                      className={`w-full p-2.5 font-mono text-xs border rounded outline-none ${inputField}`}
                    />
                  </div>

                  {rawIntegrationResult && (
                    <div className={`p-3 rounded border space-y-1.5 text-xs font-mono tabular-nums ${surfaceInset}`}>
                      <div className={`text-[10px] font-bold uppercase tracking-wider ${dark ? 'text-indigo-300' : 'text-indigo-700'}`}>
                        Numerical Peak Integration
                      </div>
                      <div className="flex justify-between">
                        <span className="opacity-70">1st Moment Centroid 2θ₀:</span>
                        <span className="font-bold">{rawIntegrationResult.twoThetaCentroid.toFixed(3)}°</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="opacity-70">FWHM / Integral Breadth β_I:</span>
                        <span className="font-bold">
                          {rawIntegrationResult.fwhm.toFixed(3)}° / {rawIntegrationResult.integralBreadthDeg.toFixed(3)}°
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="opacity-70">Shape Factor φ = FWHM/β_I:</span>
                        <span className="font-bold">{rawIntegrationResult.shapeFactorPhi.toFixed(3)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="opacity-70">Lorentzian Fraction η:</span>
                        <span className="font-bold">{(rawIntegrationResult.lorentzianFractionEta * 100).toFixed(1)}%</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleTransferRawMoments}
                        className="w-full mt-1 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-mono font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Load {rawIntegrationResult.momentPoints.length} Integrated Moments</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {inputMode === 'synthetic' && (
                <div className="space-y-3 font-mono text-xs">
                  <div className={`h-28 w-full p-2 rounded border ${surfaceInset}`}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={syntheticProfileCurve} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="2 2" stroke={chartColors.grid} />
                        <XAxis dataKey="twoTheta" stroke={chartColors.axis} tick={{ fontSize: 9 }} />
                        <YAxis stroke={chartColors.axis} tick={{ fontSize: 9 }} domain={[0, 'auto']} />
                        <ReferenceLine x={synthCentroid} stroke={chartColors.strain} strokeDasharray="3 3" />
                        <Line type="monotone" dataKey="profile" stroke={chartColors.emerald} strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="gaussian" stroke={chartColors.linear} strokeDasharray="3 3" strokeWidth={1} dot={false} />
                        <Line type="monotone" dataKey="lorentzian" stroke={chartColors.fit} strokeDasharray="3 3" strokeWidth={1} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-2 tabular-nums">
                    <div>
                      <div className="flex justify-between text-[11px] mb-0.5">
                        <span className="opacity-75">Centroid 2θ₀:</span>
                        <span className="font-bold">{synthCentroid.toFixed(2)}°</span>
                      </div>
                      <input
                        type="range"
                        min="20"
                        max="80"
                        step="0.1"
                        value={synthCentroid}
                        onChange={e => setSynthCentroid(parseFloat(e.target.value))}
                        className="w-full accent-indigo-600 cursor-pointer h-1.5"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] mb-0.5">
                        <span className="opacity-75">Peak FWHM (Size):</span>
                        <span className="font-bold">{synthFwhm.toFixed(2)}°</span>
                      </div>
                      <input
                        type="range"
                        min="0.1"
                        max="1.2"
                        step="0.01"
                        value={synthFwhm}
                        onChange={e => setSynthFwhm(parseFloat(e.target.value))}
                        className="w-full accent-indigo-600 cursor-pointer h-1.5"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] mb-0.5">
                        <span className="opacity-75">Lorentzian Mixing η:</span>
                        <span className="font-bold">{synthMixingEta.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={synthMixingEta}
                        onChange={e => setSynthMixingEta(parseFloat(e.target.value))}
                        className="w-full accent-indigo-600 cursor-pointer h-1.5"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] mb-0.5">
                        <span className="opacity-75">Synthetic Microstrain:</span>
                        <span className="font-bold">{(synthMicrostrain * 100).toFixed(3)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="0.01"
                        step="0.0005"
                        value={synthMicrostrain}
                        onChange={e => setSynthMicrostrain(parseFloat(e.target.value))}
                        className="w-full accent-indigo-600 cursor-pointer h-1.5"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleLoadSyntheticToInput}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-mono font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Apply Synthetic Moments</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (8 cols): Interactive Plots, Groma-Borbély, Window Inspector & Matrix */}
        <div className="lg:col-span-8 space-y-4">
          {/* Visualization Tab Bar */}
          <div className={`p-1.5 rounded-md border flex flex-wrap gap-1 ${surfaceCard}`}>
            {(
              [
                { id: 'variancePlot', label: 'Variance Parabola W(σ)', icon: TrendingUp },
                { id: 'reducedPlot', label: 'Langford Linear (W/σ)', icon: Sliders },
                { id: 'gromaPlot', label: 'Groma–Borbély v₂(q)', icon: Layers },
                { id: 'momentsKurtosis', label: 'Kurtosis β₂', icon: Activity },
                { id: 'rawInspector', label: 'Window Inspector (±σ)', icon: Crosshair },
                { id: 'tableDetails', label: `Dataset Matrix (${result?.points.length || 0})`, icon: Database }
              ] as const
            ).map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveResultTab(tab.id)}
                  className={`px-3 py-1.5 rounded text-xs font-mono font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border ${
                    activeResultTab === tab.id ? tabActive : tabIdle
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: Variance Parabola W(sigma) + Synchronized Residuals Strip */}
          {activeResultTab === 'variancePlot' && result && (
            <div className={`p-4 rounded-md border space-y-4 ${surfaceCard}`}>
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div>
                  <h4 className={`text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2 ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                    <TrendingUp className="w-4 h-4" style={{ color: chartColors.fit }} />
                    <span>Wilson Variance–Range Parabola: W(σ) = W₀ + K₁σ + K₂σ²</span>
                  </h4>
                  <p className="text-[11px] opacity-75 font-mono tabular-nums mt-0.5">
                    D_V = {result.sizeNm.toFixed(2)} ± {(result.sizeUncertaintyNm || 0).toFixed(2)} nm | ⟨ε²⟩¹/² = {(result.rmsStrain * 100).toFixed(3)}% | RMSE = {(result.rmseDeg2 || 0).toExponential(2)} deg²
                  </p>
                </div>
              </div>

              <div className={`h-80 w-full p-2 rounded border ${surfaceInset}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartVarianceData} margin={{ top: 10, right: 24, left: 10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      dataKey="sigmaDeg"
                      stroke={chartColors.axis}
                      tick={{ fontSize: 11, fontFamily: 'monospace', fill: chartColors.axis }}
                      label={{
                        value: 'Integration Cutoff Range σ = |2θ − 2θ₀| (deg)',
                        position: 'insideBottom',
                        offset: -10,
                        fill: chartColors.axis,
                        fontSize: 11
                      }}
                    />
                    <YAxis
                      stroke={chartColors.axis}
                      tick={{ fontSize: 11, fontFamily: 'monospace', fill: chartColors.axis }}
                      label={{
                        value: 'Profile Variance W(σ) (deg²)',
                        angle: -90,
                        position: 'insideLeft',
                        fill: chartColors.axis,
                        fontSize: 11
                      }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderColor: chartColors.tooltipBorder,
                        color: chartColors.tooltipText,
                        borderRadius: '6px',
                        fontFamily: 'monospace',
                        fontSize: '11px'
                      }}
                    />
                    <Legend verticalAlign="top" wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
                    <Scatter name="Active Observed W(σ)" dataKey="varianceActive" fill={chartColors.obs} />
                    <Scatter name="Excluded / Out-of-Window" dataKey="varianceExcluded" fill={chartColors.muted} />
                    <Line type="monotone" name="Quadratic Fit W(σ)" dataKey="fittedWDeg2" stroke={chartColors.fit} strokeWidth={2.4} dot={false} />
                    <Line type="monotone" name="Linear Size (W₀ + K₁σ)" dataKey="linearComponentDeg2" stroke={chartColors.linear} strokeDasharray="5 5" strokeWidth={1.8} dot={false} />
                    <Line type="monotone" name="Quadratic Strain (K₂σ²)" dataKey="quadraticComponentDeg2" stroke={chartColors.strain} strokeDasharray="3 3" strokeWidth={1.8} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {/* Synchronized Residuals Bar Chart */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="font-semibold opacity-80">Parabola Fit Residuals ΔW = W_obs − W_fit [×10⁻⁴ deg²]</span>
                  <span className="opacity-65 tabular-nums">Outliers flagged at |z| &gt; 2.2σ</span>
                </div>
                <div className={`h-32 w-full p-2 rounded border ${surfaceInset}`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartVarianceData} margin={{ top: 4, right: 24, left: 10, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="2 2" stroke={chartColors.grid} />
                      <XAxis dataKey="sigmaDeg" stroke={chartColors.axis} tick={{ fontSize: 10, fontFamily: 'monospace', fill: chartColors.axis }} />
                      <YAxis stroke={chartColors.axis} tick={{ fontSize: 10, fontFamily: 'monospace', fill: chartColors.axis }} />
                      <ReferenceLine y={0} stroke={chartColors.axis} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartColors.tooltipBg,
                          borderColor: chartColors.tooltipBorder,
                          color: chartColors.tooltipText,
                          borderRadius: '6px',
                          fontFamily: 'monospace',
                          fontSize: '11px'
                        }}
                      />
                      <Bar dataKey="residualE4" name="ΔW (×10⁻⁴ deg²)">
                        {chartVarianceData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={
                              entry.inactive
                                ? chartColors.muted
                                : entry.isOutlier
                                  ? chartColors.danger
                                  : chartColors.obs
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Langford Reduced Variance Linearization */}
          {activeResultTab === 'reducedPlot' && result && (
            <div className={`p-4 rounded-md border space-y-4 ${surfaceCard}`}>
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div>
                  <h4 className={`text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2 ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                    <Sliders className="w-4 h-4" style={{ color: chartColors.linear }} />
                    <span>
                      Langford Reduced Linearization: {subtractW0InLangford ? '[W(σ) − W₀]/σ' : 'W(σ)/σ'} vs. σ
                    </span>
                  </h4>
                  <p className="text-[11px] opacity-75 font-mono mt-0.5">
                    Y-Intercept = K₁ (Size Slope) • Line Slope = K₂ (Strain Curvature) • Horizontal line = Strain-free
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubtractW0InLangford(!subtractW0InLangford)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-mono font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                    subtractW0InLangford ? tabActive : surfaceInset
                  }`}
                >
                  {subtractW0InLangford ? 'Showing (W − W₀)/σ' : 'Showing W/σ'}
                </button>
              </div>

              <div className={`h-80 w-full p-2 rounded border ${surfaceInset}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartReducedData} margin={{ top: 10, right: 24, left: 10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      dataKey="sigmaDeg"
                      stroke={chartColors.axis}
                      tick={{ fontSize: 11, fontFamily: 'monospace', fill: chartColors.axis }}
                      label={{
                        value: 'Integration Range Cutoff σ (deg)',
                        position: 'insideBottom',
                        offset: -10,
                        fill: chartColors.axis,
                        fontSize: 11
                      }}
                    />
                    <YAxis
                      stroke={chartColors.axis}
                      tick={{ fontSize: 11, fontFamily: 'monospace', fill: chartColors.axis }}
                      label={{
                        value: subtractW0InLangford ? '[W(σ) − W₀] / σ (deg)' : 'W(σ) / σ (deg)',
                        angle: -90,
                        position: 'insideLeft',
                        fill: chartColors.axis,
                        fontSize: 11
                      }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderColor: chartColors.tooltipBorder,
                        color: chartColors.tooltipText,
                        borderRadius: '6px',
                        fontFamily: 'monospace',
                        fontSize: '11px'
                      }}
                    />
                    <Legend verticalAlign="top" wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
                    <ReferenceLine
                      y={result.slopeK1 * (180 / Math.PI)}
                      stroke={chartColors.linear}
                      strokeDasharray="4 4"
                      label={{
                        value: `Zero-Strain K₁ = ${(result.slopeK1 * (180 / Math.PI)).toFixed(4)}°`,
                        fill: chartColors.linear,
                        position: 'insideBottomRight',
                        fontSize: 10
                      }}
                    />
                    <Scatter name="Active Observed" dataKey="wOverSigmaActive" fill={chartColors.obs} />
                    <Scatter name="Excluded" dataKey="wOverSigmaExcluded" fill={chartColors.muted} />
                    <Line type="monotone" name="Linearized Fit (K₁ + K₂·σ)" dataKey="wOverSigmaFit" stroke={chartColors.fit} strokeWidth={2.4} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* TAB 3: GROMA–BORBÉLY RECIPROCAL-SPACE RESTRICTED MOMENTS v2(q) & v4(q)/q^2 */}
          {activeResultTab === 'gromaPlot' && result && (
            <div className={`p-4 rounded-md border space-y-4 ${surfaceCard}`}>
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div>
                  <h4 className={`text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2 ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                    <Layers className="w-4 h-4" style={{ color: chartColors.emerald }} />
                    <span>Groma–Borbély Reciprocal-Space Restricted Moments: v₂(q) &amp; v₄(q)/q²</span>
                  </h4>
                  <p className="text-[11px] opacity-75 font-mono tabular-nums mt-0.5">
                    q = (cos θ₀ / λ) σ_rad [nm⁻¹] • v₂(q) = q / (π²⟨L⟩_A) + (Λ⟨ρ⟩ / 2π²) ln(q/q₀)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
                <div className={`p-2.5 rounded border ${surfaceInset}`}>
                  <span className="text-[10px] opacity-65 uppercase block">Groma Area Size ⟨L⟩_A</span>
                  <span className="text-base font-bold" style={{ color: chartColors.linear }}>
                    {result.gromaAreaSizeNm ? `${result.gromaAreaSizeNm.toFixed(2)} nm` : '—'}
                  </span>
                </div>
                <div className={`p-2.5 rounded border ${surfaceInset}`}>
                  <span className="text-[10px] opacity-65 uppercase block">Wilson–Langford ⟨L⟩_A</span>
                  <span className="text-base font-bold" style={{ color: chartColors.fit }}>
                    {result.areaWeightedSizeNm ? `${result.areaWeightedSizeNm.toFixed(2)} nm` : '—'}
                  </span>
                </div>
                <div className={`p-2.5 rounded border ${surfaceInset}`}>
                  <span className="text-[10px] opacity-65 uppercase block">Log Dislocation Factor Λ⟨ρ⟩</span>
                  <span className="text-base font-bold" style={{ color: chartColors.emerald }}>
                    {result.gromaDislocationFactor !== undefined ? `${result.gromaDislocationFactor.toExponential(2)} nm⁻²` : '—'}
                  </span>
                </div>
              </div>

              <div className={`h-72 w-full p-2 rounded border ${surfaceInset}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartGromaData} margin={{ top: 10, right: 24, left: 10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      dataKey="qNmInv"
                      stroke={chartColors.axis}
                      tick={{ fontSize: 11, fontFamily: 'monospace', fill: chartColors.axis }}
                      label={{
                        value: 'Reciprocal-Space Range q [nm⁻¹]',
                        position: 'insideBottom',
                        offset: -10,
                        fill: chartColors.axis,
                        fontSize: 11
                      }}
                    />
                    <YAxis
                      stroke={chartColors.axis}
                      tick={{ fontSize: 11, fontFamily: 'monospace', fill: chartColors.axis }}
                      label={{
                        value: 'Restricted 2nd Moment v₂(q) [nm⁻²]',
                        angle: -90,
                        position: 'insideLeft',
                        fill: chartColors.axis,
                        fontSize: 11
                      }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderColor: chartColors.tooltipBorder,
                        color: chartColors.tooltipText,
                        borderRadius: '6px',
                        fontFamily: 'monospace',
                        fontSize: '11px'
                      }}
                    />
                    <Legend verticalAlign="top" wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
                    <Scatter name="Observed v₂(q)" dataKey="v2ObsActive" fill={chartColors.obs} />
                    <Scatter name="Excluded" dataKey="v2ObsExcluded" fill={chartColors.muted} />
                    <Line type="monotone" name="Groma Asymptotic Fit (q + ln q)" dataKey="v2Fit" stroke={chartColors.emerald} strokeWidth={2.3} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {chartGromaData.some(d => d.v4OverQ2 !== undefined) && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono font-semibold opacity-80 block">
                    Restricted 4th Moment Ratio v₄(q) / q² vs. q (Slope = 1 / 3π²⟨L⟩_A, Intercept = Λ⟨ρ⟩ / 4π²)
                  </span>
                  <div className={`h-48 w-full p-2 rounded border ${surfaceInset}`}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartGromaData} margin={{ top: 8, right: 24, left: 10, bottom: 16 }}>
                        <CartesianGrid strokeDasharray="2 2" stroke={chartColors.grid} />
                        <XAxis
                          dataKey="qNmInv"
                          stroke={chartColors.axis}
                          tick={{ fontSize: 10, fontFamily: 'monospace', fill: chartColors.axis }}
                        />
                        <YAxis
                          stroke={chartColors.axis}
                          tick={{ fontSize: 10, fontFamily: 'monospace', fill: chartColors.axis }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            borderColor: chartColors.tooltipBorder,
                            color: chartColors.tooltipText,
                            borderRadius: '6px',
                            fontFamily: 'monospace',
                            fontSize: '11px'
                          }}
                        />
                        <Line type="monotone" name="v₄(q) / q² [nm⁻²]" dataKey="v4OverQ2" stroke={chartColors.strain} strokeWidth={2} dot />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Kurtosis & Higher Moments */}
          {activeResultTab === 'momentsKurtosis' && result && (
            <div className={`p-4 rounded-md border space-y-4 ${surfaceCard}`}>
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div>
                  <h4 className={`text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2 ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                    <Activity className="w-4 h-4" style={{ color: chartColors.emerald }} />
                    <span>Pearson Kurtosis (β₂ = μ₄ / W²) &amp; Excess Kurtosis (γ₂ = β₂ − 3)</span>
                  </h4>
                  <p className="text-[11px] opacity-75 font-mono tabular-nums mt-0.5">
                    Mean β₂ = {result.meanKurtosis.toFixed(2)} | Gaussian Limit = 3.00 (Values &gt; 3.5 indicate heavy Lorentzian tails)
                  </p>
                </div>
              </div>

              <div className={`h-80 w-full p-2 rounded border ${surfaceInset}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartKurtosisData} margin={{ top: 10, right: 24, left: 10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      dataKey="sigmaDeg"
                      stroke={chartColors.axis}
                      tick={{ fontSize: 11, fontFamily: 'monospace', fill: chartColors.axis }}
                      label={{
                        value: 'Integration Range σ (deg)',
                        position: 'insideBottom',
                        offset: -10,
                        fill: chartColors.axis,
                        fontSize: 11
                      }}
                    />
                    <YAxis
                      stroke={chartColors.axis}
                      tick={{ fontSize: 11, fontFamily: 'monospace', fill: chartColors.axis }}
                      label={{
                        value: 'Kurtosis (μ₄ / W²)',
                        angle: -90,
                        position: 'insideLeft',
                        fill: chartColors.axis,
                        fontSize: 11
                      }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderColor: chartColors.tooltipBorder,
                        color: chartColors.tooltipText,
                        borderRadius: '6px',
                        fontFamily: 'monospace',
                        fontSize: '11px'
                      }}
                    />
                    <Legend verticalAlign="top" wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
                    <ReferenceLine
                      y={3}
                      stroke={chartColors.danger}
                      strokeDasharray="4 4"
                      label={{ value: 'Gaussian β₂ = 3.0', fill: chartColors.danger, position: 'insideTopRight', fontSize: 10 }}
                    />
                    <Line type="monotone" name="Kurtosis β₂" dataKey="kurtosis" stroke={chartColors.emerald} strokeWidth={2.4} dot />
                    <Line type="monotone" name="Excess Kurtosis γ₂" dataKey="excessKurtosis" stroke={chartColors.strain} strokeDasharray="3 3" strokeWidth={1.8} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* TAB 5: Dynamic Window Inspector */}
          {activeResultTab === 'rawInspector' && result && (
            <div className={`p-4 rounded-md border space-y-4 ${surfaceCard}`}>
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div>
                  <h4 className={`text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2 ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                    <Crosshair className="w-4 h-4" style={{ color: chartColors.linear }} />
                    <span>Dynamic Integration Window Inspector [2θ₀ − σ, 2θ₀ + σ]</span>
                  </h4>
                  <p className="text-[11px] opacity-75 font-mono mt-0.5">
                    Inspect tail capture, x²·I(x) variance integrand weight, and size/strain ratio as σ widens.
                  </p>
                </div>

                <div className={`flex items-center gap-2 px-3 py-1.5 rounded border font-mono tabular-nums ${surfaceInset}`}>
                  <span className="text-xs opacity-70">Window:</span>
                  <span className="text-xs font-bold" style={{ color: chartColors.linear }}>±{inspectSigma.toFixed(2)}°</span>
                </div>
              </div>

              <div className={`h-64 w-full p-2 rounded border ${surfaceInset}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={inspectorProfileCurve.pts} margin={{ top: 10, right: 15, left: -10, bottom: 5 }}>
                    <defs>
                      <linearGradient id="windowAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartColors.linear} stopOpacity={0.45} />
                        <stop offset="95%" stopColor={chartColors.linear} stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="twoTheta" stroke={chartColors.axis} tick={{ fontSize: 10, fontFamily: 'monospace', fill: chartColors.axis }} />
                    <YAxis stroke={chartColors.axis} tick={{ fontSize: 10, fontFamily: 'monospace', fill: chartColors.axis }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderColor: chartColors.tooltipBorder,
                        color: chartColors.tooltipText,
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontFamily: 'monospace'
                      }}
                    />
                    <ReferenceLine
                      x={twoTheta0}
                      stroke={chartColors.strain}
                      strokeDasharray="3 3"
                      strokeWidth={1.5}
                      label={{ value: '2θ₀', fill: chartColors.strain, fontSize: 10, position: 'top' }}
                    />
                    <ReferenceLine x={parseFloat((twoTheta0 - inspectSigma).toFixed(2))} stroke={chartColors.linear} strokeDasharray="2 2" />
                    <ReferenceLine x={parseFloat((twoTheta0 + inspectSigma).toFixed(2))} stroke={chartColors.linear} strokeDasharray="2 2" />
                    <Area type="monotone" dataKey="windowIntensity" stroke={chartColors.linear} strokeWidth={2} fill="url(#windowAreaGrad)" name="Integrated Window I(2θ)" />
                    <Line type="monotone" dataKey="varianceIntegrand" stroke={chartColors.strain} strokeDasharray="4 2" strokeWidth={1.6} dot={false} name="Variance Integrand x²·I(x)" />
                    <Line type="monotone" dataKey="totalIntensity" stroke={chartColors.muted} strokeDasharray="3 3" strokeWidth={1.4} dot={false} name="Full Peak Profile" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-1.5">
                <input
                  type="range"
                  min="0.10"
                  max="1.50"
                  step="0.05"
                  value={inspectSigma}
                  onChange={e => setInspectSigma(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer h-1.5"
                />
                <div className="flex justify-between text-[10px] font-mono opacity-65">
                  <span>σ = 0.10° (Bragg Core)</span>
                  <span>σ = 0.75° (Intermediate Wing)</span>
                  <span>σ = 1.50° (Asymptotic Tail)</span>
                </div>
              </div>

              <div className={`grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded border text-xs font-mono tabular-nums ${surfaceInset}`}>
                <div>
                  <span className="opacity-65 block text-[10px]">Angular Span</span>
                  <span className="font-bold" style={{ color: chartColors.linear }}>
                    {(twoTheta0 - inspectSigma).toFixed(2)}° → {(twoTheta0 + inspectSigma).toFixed(2)}°
                  </span>
                </div>
                <div>
                  <span className="opacity-65 block text-[10px]">Captured Area M₀</span>
                  <span className="font-bold" style={{ color: chartColors.emerald }}>
                    {inspectorProfileCurve.capturedPct.toFixed(1)}%
                  </span>
                </div>
                <div>
                  <span className="opacity-65 block text-[10px]">Variance W(σ)</span>
                  <span className="font-bold" style={{ color: chartColors.fit }}>
                    {(
                      result.interceptW0 +
                      result.slopeK1 * ((inspectSigma * Math.PI) / 180) +
                      result.quadraticK2 * Math.pow((inspectSigma * Math.PI) / 180, 2)
                    ).toExponential(3)}{' '}
                    rad²
                  </span>
                </div>
                <div>
                  <span className="opacity-65 block text-[10px]">Size / Strain Ratio</span>
                  <span className="font-bold" style={{ color: chartColors.strain }}>
                    {(
                      (result.slopeK1 * ((inspectSigma * Math.PI) / 180)) /
                      Math.max(1e-12, Math.abs(result.quadraticK2) * Math.pow((inspectSigma * Math.PI) / 180, 2))
                    ).toFixed(2)}
                    × (K₁σ / K₂σ²)
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Full Editable Variance-Range Dataset Matrix (always accessible right below active plot) */}
          <VarianceRangeDatasetMatrix
            inputData={inputData}
            onInputDataChange={setInputData}
            result={result}
            twoTheta0={twoTheta0}
            wavelength={wavelength}
            shapeK={shapeK}
          />
        </div>
      </div>

      {/* 6. Scientific Math Control, AI Analysis & Python Exporter */}
      {result && (
        <div className="space-y-5 pt-2">
          <ScientificMathControl
            title="Wilson–Langford Variance–Range Deconvolution"
            formula="W(\\sigma) = W_0 + \\frac{K\\lambda \\cdot \\sigma}{\\pi^2 D_V \\cos\\theta_0} + 4 \\langle\\varepsilon^2\\rangle \\tan^2\\theta_0 \\cdot \\sigma^2"
            description="Separates crystallite domain size and microstrain from a single reflection by evaluating profile variance across progressive integration cutoffs σ. Linear slope yields domain size D_V; quadratic curvature yields RMS microstrain."
            variables={[
              { symbol: 'D_V', name: 'Volume-Weighted Size', value: convertLength(result.sizeNm * 10, lengthUnit), unit: lengthUnit },
              { symbol: '⟨L⟩_A', name: 'Area-Weighted Size', value: convertLength((result.areaWeightedSizeNm || 0) * 10, lengthUnit), unit: lengthUnit },
              { symbol: '⟨ε²⟩', name: 'Mean-Square Strain', value: result.rmsStrain * result.rmsStrain * 10000, unit: '×10⁻⁴' },
              { symbol: 'K_1', name: 'Linear Slope (Size)', value: result.slopeK1, unit: 'rad' },
              { symbol: 'K_2', name: 'Curvature (Strain)', value: result.quadraticK2, unit: '' }
            ]}
            result={convertLength(result.sizeNm * 10, lengthUnit)}
            resultUnit={lengthUnit}
            resultName="D_V (Volume Size)"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <AIAnalysis
              methodName="Method of Moments (Wilson-Langford & Groma-Borbély)"
              resultData={{
                crystalliteSizeNm: result.sizeNm,
                sizeUncertaintyNm: result.sizeUncertaintyNm,
                areaWeightedSizeNm: result.areaWeightedSizeNm,
                gromaAreaSizeNm: result.gromaAreaSizeNm,
                rmsMicrostrainPercent: result.rmsStrain * 100,
                rmsStrainUncertaintyPercent: (result.rmsStrainUncertainty || 0) * 100,
                dislocationDensityM2: result.dislocationDensity,
                slopeK1: result.slopeK1,
                quadraticK2: result.quadraticK2,
                interceptW0: result.interceptW0,
                meanKurtosis: result.meanKurtosis,
                fitRSquared: result.rSquared,
                adjustedRSquared: result.adjustedRSquared,
                rmseDeg2: result.rmseDeg2,
                backgroundBiasStatus: result.backgroundBiasStatus,
                regressionMode: regressionMode,
                twoThetaCentroid: twoTheta0,
                wavelengthAngstrom: wavelength,
                shapeMultiplierK: shapeK,
                burgersVectorNm: burgersVectorNm
              }}
            />
            <PythonCodeExporter
              methodName="Method of Moments (Wilson-Langford & Groma-Borbély)"
              customScript={`import numpy as np
import matplotlib.pyplot as plt
from scipy.optimize import curve_fit

# 1. Experimental Range Cutoff & Variance Data (Active Cuts)
data = np.array([
${result.points
  .filter(p => !p.excluded && !p.outOfWindow)
  .map(p => `    [${p.sigmaDeg}, ${p.varianceDeg2}],`)
  .join('\n')}
])

sigma_deg, W_deg2 = data[:, 0], data[:, 1]
sigma_rad = np.radians(sigma_deg)
W_rad2 = W_deg2 * (np.pi / 180.0)**2

# 2. Wilson-Langford Variance-Range Model: W(sigma) = W0 + K1*sigma + K2*sigma^2
def wilson_variance_model(sig, W0, K1, K2):
    return W0 + K1 * sig + K2 * (sig**2)

sigma_weights = np.sqrt(sigma_deg) if "${regressionMode}" == "WLS-LowSigma" else None
popt, pcov = curve_fit(wilson_variance_model, sigma_rad, W_rad2, sigma=sigma_weights)
perr = np.sqrt(np.diag(pcov))
W0_fit, K1_fit, K2_fit = popt
W0_se, K1_se, K2_se = perr

# Physical Constants & Geometry
wavelength = ${wavelength} * 1e-10  # meters
theta_0 = np.radians(${twoTheta0}) / 2.0
cos_theta, tan_theta = np.cos(theta_0), np.tan(theta_0)
shape_K = ${shapeK}
burgers_vector = ${burgersVectorNm} * 1e-9  # meters

# 3. Deconvolving Microstructural Parameters & 1-Sigma Uncertainties
D_V = (shape_K * wavelength) / (np.pi**2 * K1_fit * cos_theta)
D_V_err = D_V * (K1_se / abs(K1_fit))
L_A = D_V / 2.0
rms_strain = np.sqrt(max(0.0, K2_fit)) / (2.0 * tan_theta)
rms_strain_err = K2_se / (4.0 * tan_theta * np.sqrt(max(1e-18, K2_fit))) if K2_fit > 0 else 0.0
rho = (2.0 * np.sqrt(3.0) * rms_strain) / (D_V * burgers_vector)

# 4. Groma-Borbely Reciprocal-Space Restricted 2nd Moment v2(q)
q_nm = (cos_theta / (wavelength * 1e9)) * sigma_rad
v2_nm2 = ((cos_theta / (wavelength * 1e9))**2) * W_rad2

print("=" * 64)
print("METHOD OF MOMENTS (WILSON-LANGFORD) XRD ANALYSIS")
print("=" * 64)
print(f"Volume-Weighted Size (D_V):   {D_V * 1e9:.2f} +/- {D_V_err * 1e9:.2f} nm")
print(f"Area-Weighted Size (<L>_A):   {L_A * 1e9:.2f} nm")
print(f"RMS Microstrain (<e^2>^0.5):  {rms_strain * 100:.4f} +/- {rms_strain_err * 100:.4f} %")
print(f"Dislocation Density (rho):    {rho:.3e} m^-2")
print("=" * 64)

# 5. Publication-Ready 2-Panel Plot (Parabola + Langford Linearization)
sig_fine = np.linspace(sigma_rad.min(), sigma_rad.max(), 200)
W_fit_fine = wilson_variance_model(sig_fine, W0_fit, K1_fit, K2_fit)
W_lin_fine = W0_fit + K1_fit * sig_fine

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 4.5), dpi=300)
ax1.plot(sigma_deg, W_deg2, 'o', color='#2563eb', label='Observed $W(\\\\sigma)$')
ax1.plot(np.degrees(sig_fine), W_fit_fine * (180/np.pi)**2, '-', color='#6d28d9', lw=2, label='Quadratic Fit')
ax1.plot(np.degrees(sig_fine), W_lin_fine * (180/np.pi)**2, '--', color='#0284c7', label='Size Tangent ($K_1\\\\sigma$)')
ax1.set_xlabel('Cutoff $\\\\sigma$ [deg]')
ax1.set_ylabel('Variance $W(\\\\sigma)$ [deg$^2$]')
ax1.legend(); ax1.grid(True, ls=':', alpha=0.6)

ax2.plot(sigma_deg, (W_deg2 - W0_fit*(180/np.pi)**2) / sigma_deg, 's', color='#047857', label='Observed $(W-W_0)/\\\\sigma$')
ax2.plot(np.degrees(sig_fine), (K1_fit*sig_fine + K2_fit*sig_fine**2)*(180/np.pi)**2 / np.degrees(sig_fine), '-', color='#6d28d9', lw=2)
ax2.set_xlabel('Cutoff $\\\\sigma$ [deg]')
ax2.set_ylabel('$(W - W_0)/\\\\sigma$ [deg]')
ax2.legend(); ax2.grid(True, ls=':', alpha=0.6)
plt.tight_layout(); plt.show()
`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
