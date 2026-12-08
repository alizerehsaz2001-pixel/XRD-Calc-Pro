import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useCustomMaterialApply } from './CustomMaterialContext';
import { ScherrerInput, ScherrerResult } from '../types';
import { parseScherrerInput, calculateScherrer, XRAY_WAVELENGTHS, ScherrerMorphologyKMode } from '../utils/physics';
import { 
  Info, BookOpen, AlertTriangle, ChevronDown, Check, Atom, Binary, ShieldQuestion, 
  Settings, Ruler, FlaskConical, Database, Network, Activity, Zap, Download, 
  BarChart2, X, Copy, CheckCircle2, Sparkles, TrendingUp, Compass, Sliders, Layers, 
  Share2, RefreshCw, FileText, ArrowRightLeft, Table
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSettings, convertLength, convertToAngstrom } from './SettingsContext';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  Cell, CartesianGrid, ReferenceLine, Legend, Area, ComposedChart 
} from 'recharts';
import { MorphologyVisualizer } from './MorphologyVisualizer';
import { ScientificMathControl } from './ScientificMathControl';
import { PythonCodeExporter } from './PythonCodeExporter';
import { SCHERRER_PRESETS, BURGERS_VECTOR_PRESETS } from './scherrer/ScherrerPresets';
import { ScherrerDeconvolutionVisualizer } from './scherrer/ScherrerDeconvolutionVisualizer';
import { ScherrerModelComparison } from './scherrer/ScherrerModelComparison';
import { MonshiScherrerLinearView } from './scherrer/MonshiScherrerLinearView';
import { NanoCrystalliteSimulatorView } from './scherrer/NanoCrystalliteSimulatorView';
import { ScherrerPeakTableEditor } from './scherrer/ScherrerPeakTableEditor';
import { ScherrerAdvisorView } from './scherrer/ScherrerAdvisorView';
import { MeanCrystalliteSizingCard, SizingAverageMethod } from './scherrer/MeanCrystalliteSizingCard';
import { ScherrerCadSchematic } from './scherrer/ScherrerCadSchematic';
import {
  ScherrerWorkstationEmblem,
  ScherrerHeaderBeamlineGraphic,
  KpiDomainScaleBar,
  KpiPlanesStackGlyph,
  KpiMomentBalanceGlyph,
  HabitMicroGlyph,
  VoigtMorphMiniPreview,
  CagliotiCurveMiniPreview,
  MasterScherrerLiveSchematic,
  WilliamsonHallTriageMiniPlot,
} from './scherrer/ScherrerStudioGraphics';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { MathFormula, EquationPlate } from './common/MathFormula';
import { logCalculation, logExport } from '../services/activityLogger';

const K_FACTORS = [
  { label: 'Standard Average', value: 0.9, desc: 'General approximation for unknown or polydisperse morphologies', icon: 'STD' },
  { label: 'Spherical', value: 0.94, desc: 'Optimized for isotropic spherical particles (FWHM-based)', icon: 'SPH' },
  { label: 'Cubic {100}', value: 0.943, desc: 'Exact factor for cubic crystallites with {100} facets', icon: 'C100' },
  { label: 'Cubic {111}', value: 0.84, desc: 'Calculated for cubic shapes with {111} orientation', icon: 'C111' },
  { label: 'Octahedral', value: 0.94, desc: 'Common for spinel/diamond structured materials', icon: 'OCT' },
  { label: 'Tetrahedral', value: 0.73, desc: 'Calculated for triangular/tetrahedral geometries', icon: 'TET' },
  { label: 'Platelets/Disks', value: 0.89, desc: 'Low aspect ratio plate-like grains', icon: 'PLT' },
  { label: 'Nanowires/Rods', value: 1.1, desc: 'Calculated for high-anisotropy 1D structures', icon: 'ROD' },
  { label: 'Integral Breadth', value: 1.0, desc: 'Theoretical value when using Integral Breadth instead of FWHM', icon: 'IB' },
  { label: 'Custom', value: 0, desc: 'User-defined dimensionless shape factor', icon: 'USR' }
];

const CAGLIOTI_PRESETS = [
  { label: '0 (Raw)', u: 0, v: 0, w: 0 },
  { label: 'Lab Diffractometer', u: 0.004, v: -0.002, w: 0.01 },
  { label: 'Synchrotron (High Res)', u: 0.0001, v: -0.00005, w: 0.0002 },
  { label: 'Neutron Diffractometer', u: 0.02, v: -0.01, w: 0.05 },
];

const MATERIAL_DENSITIES = [
  { label: 'Silicon (Si)', density: 2.33, crystal: 'Diamond Cubic' },
  { label: 'TiO₂ Anatase', density: 3.89, crystal: 'Tetragonal' },
  { label: 'TiO₂ Rutile', density: 4.23, crystal: 'Tetragonal' },
  { label: 'Zinc Oxide (ZnO)', density: 5.61, crystal: 'Wurtzite Hex' },
  { label: 'Gold (Au)', density: 19.30, crystal: 'FCC' },
  { label: 'Iron (α-Fe)', density: 7.87, crystal: 'BCC' },
  { label: 'Copper (Cu)', density: 8.96, crystal: 'FCC' },
  { label: 'Alumina (α-Al₂O₃)', density: 3.95, crystal: 'Trigonal' },
  { label: 'Cerium Oxide (CeO₂)', density: 7.22, crystal: 'Fluorite FCC' },
  { label: 'Magnetite (Fe₃O₄)', density: 5.17, crystal: 'Spinel Cubic' },
  { label: 'Custom Density', density: 2.33, crystal: 'User-defined' }
];

export const computeAverageSize = (valid: ScherrerResult[], method: SizingAverageMethod): number => {
  if (valid.length === 0) return 0;
  const count = valid.length;
  const sizes = valid.map(r => r.sizeNm);
  if (method === 'arithmetic') {
    return sizes.reduce((acc, curr) => acc + curr, 0) / count;
  }
  if (method === 'volume') {
    const sumD4 = sizes.reduce((acc, d) => acc + Math.pow(d, 4), 0);
    const sumD3 = sizes.reduce((acc, d) => acc + Math.pow(d, 3), 0);
    return sumD3 > 0 ? sumD4 / sumD3 : sizes.reduce((acc, curr) => acc + curr, 0) / count;
  }
  if (method === 'area') {
    const sumD3 = sizes.reduce((acc, d) => acc + Math.pow(d, 3), 0);
    const sumD2 = sizes.reduce((acc, d) => acc + Math.pow(d, 2), 0);
    return sumD2 > 0 ? sumD3 / sumD2 : sizes.reduce((acc, curr) => acc + curr, 0) / count;
  }
  if (method === 'harmonic') {
    const sumInv = sizes.reduce((acc, d) => acc + (1 / Math.max(0.01, d)), 0);
    return sumInv > 0 ? count / sumInv : sizes.reduce((acc, curr) => acc + curr, 0) / count;
  }
  // Default 'weighted' (Intensity-Weighted)
  let totalWeight = 0;
  let weightedSum = 0;
  valid.forEach(r => {
    const weight = r.intensity && r.intensity > 0 ? r.intensity : 1;
    weightedSum += r.sizeNm * weight;
    totalWeight += weight;
  });
  return totalWeight > 0 ? weightedSum / totalWeight : sizes.reduce((acc, curr) => acc + curr, 0) / count;
};

export interface ScherrerModuleProps {
  initialMode?: 'standard' | 'monshi' | 'nano_sim' | 'models';
}

export const ScherrerModule: React.FC<ScherrerModuleProps> = ({ initialMode = 'standard' }) => {
  const { precision, lengthUnit = 'Å' } = useSettings();
  const [wavelength, setWavelength] = useState<number>(1.5406);
  const [constantK, setConstantK] = useState<number>(0.9);
  const [instFwhm, setInstFwhm] = useState<number>(0.1); // Instrumental broadening
  const [useCaglioti, setUseCaglioti] = useState(false);
  const [caglioti, setCaglioti] = useState({ u: 0.004, v: -0.002, w: 0.01 });
  const [inputData, setInputData] = useState<string>(
    "28.442, 0.125, 100, 1, 1, 1\n47.302, 0.152, 55, 2, 2, 0\n56.123, 0.180, 32, 3, 1, 1\n69.130, 0.210, 18, 4, 0, 0\n76.377, 0.235, 12, 3, 3, 1"
  );
  const [selectedKType, setSelectedKType] = useState<string>('Standard Average');
  const [broadeningModel, setBroadeningModel] = useState<'Gaussian' | 'Lorentzian' | 'Pseudo-Voigt' | 'de Keijser' | 'Halder-Wagner'>('Gaussian');
  const [breadthType, setBreadthType] = useState<'fwhm' | 'integral_breadth'>('fwhm');
  const [pseudoVoigtEta, setPseudoVoigtEta] = useState<number>(0.5);
  const [burgersVectorNm, setBurgersVectorNm] = useState<number>(0.256);
  const [morphologyKMode, setMorphologyKMode] = useState<ScherrerMorphologyKMode>('Isotropic');
  const [kAlpha2Correction, setKAlpha2Correction] = useState<boolean>(false);
  const [zeroShiftDeg, setZeroShiftDeg] = useState<number>(0);
  const [selectedMathPeakIdx, setSelectedMathPeakIdx] = useState<number>(0);
  const [transferredToWH, setTransferredToWH] = useState<boolean>(false);
  const [inputMode, setInputMode] = useState<'table' | 'csv'>('table');
  const [isKTypeMenuOpen, setIsKTypeMenuOpen] = useState(false);
  
  // Material density state for Specific Surface Area (SSA) calculation
  const [selectedMaterial, setSelectedMaterial] = useState<string>('Silicon (Si)');
  const [materialDensity, setMaterialDensity] = useState<number>(2.33);

  // Active visualization tab for right panel charts
  const [chartViewMode, setChartViewMode] = useState<
    'diffractogram' | 'histogram' | 'trend' | 'microstructure' | 'anisotropy' | 'models' | 'monshi' | 'nano_sim' | 'simulator' | 'advisor'
  >(
    initialMode === 'monshi'
      ? 'monshi'
      : initialMode === 'nano_sim'
      ? 'nano_sim'
      : initialMode === 'models'
      ? 'models'
      : 'diffractogram'
  );

  useEffect(() => {
    if (initialMode === 'monshi') setChartViewMode('monshi');
    else if (initialMode === 'nano_sim') setChartViewMode('nano_sim');
    else if (initialMode === 'models') setChartViewMode('models');
  }, [initialMode]);

  // Derivation interactive simulator parameters
  const [simPlaneCount, setSimPlaneCount] = useState<number>(25);
  const [simDSpacing, setSimDSpacing] = useState<number>(3.135); // Si (111) in Å

  useCustomMaterialApply(['scherrer', 'monshi_scherrer', 'xrd_nano'], (mat) => {
    setWavelength(mat.wavelength || 1.5406);
    setSelectedMaterial(`${mat.name} (${mat.formula})`);
    setMaterialDensity(mat.density || 4.0);
    if (mat.peaks.length > 0) {
      const formatted = mat.peaks
        .map((p) => {
          return `${p.twoTheta.toFixed(3)}, ${Math.max(0.06, p.fwhm || 0.25).toFixed(3)}, ${Math.round(p.intensity)}, ${p.h}, ${p.k}, ${p.l}`;
        })
        .join('\n');
      setInputData(formatted);
      if (mat.peaks[0].dSpacing) {
        setSimDSpacing(Number(mat.peaks[0].dSpacing.toFixed(4)));
      }
    }
  });

  const [results, setResults] = useState<ScherrerResult[]>(() => {
    try {
      const saved = localStorage.getItem('xrd_scherrer_current');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.results)) return parsed.results;
      }
    } catch (e) {}
    return [];
  });

  const [averageType, setAverageType] = useState<SizingAverageMethod>(() => {
    try {
      const saved = localStorage.getItem('xrd_scherrer_current');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && ['weighted', 'arithmetic', 'volume', 'area', 'harmonic'].includes(parsed.averageType)) {
          return parsed.averageType as SizingAverageMethod;
        }
      }
    } catch (e) {}
    return 'weighted';
  });

  const [avgSize, setAvgSize] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('xrd_scherrer_current');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.avgSize === 'number') return parsed.avgSize;
      }
    } catch (e) {}
    return 0;
  });

  const isFirstRender = useRef(true);
  const [isSimulationRunning, setIsSimulationRunning] = useState(false);
  const [simulationStep, setSimulationStep] = useState(0);
  const [isDerivationModalOpen, setIsDerivationModalOpen] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Pre-render mathematical formulas using KaTeX
  const formulas = useMemo(() => {
    const render = (tex: string, display: boolean = false) => {
      try {
        return katex.renderToString(tex, { throwOnError: false, displayMode: display });
      } catch (e) {
        return tex;
      }
    };
    return {
      braggLawOrder1: render("2d \\sin\\theta_0 = \\lambda", true),
      finiteSize1: render("2Nd \\sin\\theta_1 = (N + 1)\\lambda", true),
      finiteSize2: render("2Nd \\sin\\theta_2 = (N - 1)\\lambda", true),
      subtraction: render("2Nd(\\sin\\theta_1 - \\sin\\theta_2) = 2\\lambda", true),
      reducedSub: render("Nd(\\sin\\theta_1 - \\sin\\theta_2) = \\lambda", true),
      trigIdentity: render("\\sin\\theta_1 - \\sin\\theta_2 = 2 \\cos\\left(\\frac{\\theta_1 + \\theta_2}{2}\\right) \\sin\\left(\\frac{\\theta_1 - \\theta_2}{2}\\right)", true),
      trigSub: render("\\theta_1 + \\theta_2 = 2\\theta_0 \\quad \\text{and} \\quad \\theta_1 - \\theta_2 = 2\\Delta\\theta", true),
      trigResult: render("\\sin\\theta_1 - \\sin\\theta_2 = 2 \\cos\\theta_0 \\sin(\\Delta\\theta)", true),
      approx: render("\\sin(\\Delta\\theta) \\approx \\Delta\\theta", true),
      combinedtrig: render("\\sin\\theta_1 - \\sin\\theta_2 \\approx 2 \\Delta\\theta \\cos\\theta_0", true),
      finalSubstitution: render("Nd(2 \\Delta\\theta \\cos\\theta_0) = \\lambda", true),
      rearranged: render("(Nd)(2 \\Delta\\theta) \\cos\\theta_0 = \\lambda", true),
      fwhmDefinition: render("\\beta \\approx 2 \\Delta\\theta", true),
      crystalliteThickness: render("D = N \\cdot d", true),
      noShapeFactor: render("D \\cdot \\beta \\cdot \\cos\\theta_0 = \\lambda \\implies D = \\frac{\\lambda}{\\beta \\cos\\theta_0}", true),
      shapeFactorK: render("D = \\frac{K \\cdot \\lambda}{\\beta \\cos\\theta}", true),
      dislocationFormula: render("\\delta = \\frac{1}{D^2} \\quad \\left[\\text{lines/m}^2\\right]", true),
      ssaFormula: render("\\text{SSA} = \\frac{6 \\times 10^3}{\\rho \\cdot D} \\quad \\left[\\text{m}^2/\\text{g}\\right]", true),
      deKeijserFormula: render("D_V = \\frac{K \\lambda}{\\beta_{C,s} \\cos\\theta}, \\quad e = \\frac{\\beta_{G,s}}{4 \\tan\\theta}", true),
      halderWagnerFormula: render("\\frac{\\beta_s}{\\beta_o} = 1 - \\left(\\frac{\\beta_i}{\\beta_o}\\right)^2 \\implies \\beta_s = \\beta_o - \\frac{\\beta_i^2}{\\beta_o}", true)
    };
  }, []);

  const validResults = useMemo(() => results.filter(r => !r.excluded && !r.error && r.sizeNm > 0), [results]);

  const { exactArithmetic, exactWeighted, volumeWeighted, areaWeighted, geometricMean, geometricStdDev } = useMemo(() => {
    if (validResults.length === 0) {
      return { exactArithmetic: 0, exactWeighted: 0, volumeWeighted: 0, areaWeighted: 0, geometricMean: 0, geometricStdDev: 1 };
    }
    
    // 1. Arithmetic Mean
    const sum = validResults.reduce((acc, curr) => acc + curr.sizeNm, 0);
    const arithmetic = sum / validResults.length;
    
    // 2. Intensity-Weighted Mean
    let totalWeight = 0;
    let weightedSum = 0;
    validResults.forEach(r => {
      const weight = r.intensity || 1;
      weightedSum += r.sizeNm * weight;
      totalWeight += weight;
    });
    const weighted = totalWeight > 0 ? (weightedSum / totalWeight) : arithmetic;

    // 3. Volume-Weighted Mean (D_V = sum(D^4) / sum(D^3))
    const sumD4 = validResults.reduce((acc, r) => acc + Math.pow(r.sizeNm, 4), 0);
    const sumD3 = validResults.reduce((acc, r) => acc + Math.pow(r.sizeNm, 3), 0);
    const volumeW = sumD3 > 0 ? sumD4 / sumD3 : arithmetic;

    // 4. Area-Weighted Mean (D_A = sum(D^3) / sum(D^2))
    const sumD2 = validResults.reduce((acc, r) => acc + Math.pow(r.sizeNm, 2), 0);
    const areaW = sumD2 > 0 ? sumD3 / sumD2 : arithmetic;

    // 5. Geometric Mean & Log-Normal Sample Std Dev (Bessel N-1 corrected)
    const logSum = validResults.reduce((acc, r) => acc + Math.log(Math.max(0.1, r.sizeNm)), 0);
    const geomMean = Math.exp(logSum / validResults.length);
    const logVar = validResults.length > 1
      ? validResults.reduce((acc, r) => acc + Math.pow(Math.log(Math.max(0.1, r.sizeNm)) - Math.log(geomMean), 2), 0) / (validResults.length - 1)
      : 0;
    const geomSd = Math.exp(Math.sqrt(logVar));

    return { 
      exactArithmetic: arithmetic, 
      exactWeighted: weighted, 
      volumeWeighted: volumeW, 
      areaWeighted: areaW,
      geometricMean: geomMean,
      geometricStdDev: geomSd
    };
  }, [validResults]);

  const stats = useMemo(() => {
    if (validResults.length === 0) {
      return { 
        count: 0, min: 0, max: 0, stdDev: 0, relDispersion: 0, delta: 0, deltaPct: 0, 
        avgDislocation10_14: 0, avgSSA: 0, avgCoherentPlanes: 0, anisotropyIndex: 1 
      };
    }
    const sizes = validResults.map(r => r.sizeNm);
    const min = Math.min(...sizes);
    const max = Math.max(...sizes);
    const count = validResults.length;
    const currentMean = computeAverageSize(validResults, averageType);
    const variance = count > 1 
      ? validResults.reduce((acc, r) => acc + Math.pow(r.sizeNm - currentMean, 2), 0) / (count - 1) 
      : 0;
    const stdDev = Math.sqrt(variance);
    const relDispersion = currentMean > 0 ? (stdDev / currentMean) * 100 : 0;
    const delta = Math.abs(exactWeighted - exactArithmetic);
    const deltaPct = exactArithmetic > 0 ? (delta / exactArithmetic) * 100 : 0;

    // Average dislocation density (10^14 m^-2)
    const avgDisloc = validResults.reduce((acc, r) => acc + (r.dislocationDensity10_14 || 0), 0) / count;
    // Average Specific Surface Area (m^2/g)
    const avgSsaVal = validResults.reduce((acc, r) => acc + (r.specificSurfaceAreaM2g || 0), 0) / count;
    // Average coherent plane count
    const avgPlanes = validResults.reduce((acc, r) => acc + (r.coherencePlanesN || 0), 0) / count;
    // Anisotropy index
    const anisotropyIdx = min > 0 ? max / min : 1;

    return { 
      count, min, max, stdDev, relDispersion, delta, deltaPct, 
      avgDislocation10_14: avgDisloc, avgSSA: avgSsaVal, avgCoherentPlanes: Math.round(avgPlanes),
      anisotropyIndex: anisotropyIdx
    };
  }, [validResults, averageType, exactWeighted, exactArithmetic]);

  // Williamson-Hall strain triage to verify if Scherrer assumption is physically sound
  const whStrainTriage = useMemo(() => {
    if (validResults.length < 2) return { slope: 0, rSquared: 0 };

    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    validResults.forEach(r => {
      const theta = (r.twoTheta / 2) * (Math.PI / 180);
      const x = 4 * Math.sin(theta);
      const y = r.betaCorrected * (Math.PI / 180) * Math.cos(theta);
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
    });

    const n = validResults.length;
    const denominator = n * sumX2 - sumX * sumX;
    if (denominator === 0) return { slope: 0, rSquared: 0 };
    
    const slope = (n * sumXY - sumX * sumY) / denominator;
    const intercept = (sumY - slope * sumX) / n;

    let ssTot = 0, ssRes = 0;
    const meanY = sumY / n;
    validResults.forEach(r => {
      const theta = (r.twoTheta / 2) * (Math.PI / 180);
      const x = 4 * Math.sin(theta);
      const y = r.betaCorrected * (Math.PI / 180) * Math.cos(theta);
      const f = slope * x + intercept;
      ssTot += Math.pow(y - meanY, 2);
      ssRes += Math.pow(y - f, 2);
    });
    
    const rSquared = ssTot > 0 ? 1 - (ssRes / ssTot) : 0;
    return { slope: Math.max(0, slope), rSquared };
  }, [validResults]);

  // Model comparison summary (averages across all valid peaks)
  const modelComparisonSummary = useMemo(() => {
    if (validResults.length === 0) {
      return { gaussian: 0, lorentzian: 0, pseudoVoigt: 0, deKeijser: 0, halderWagner: 0 };
    }
    const avgFor = (key: 'gaussian' | 'lorentzian' | 'pseudoVoigt' | 'deKeijser' | 'halderWagner') => {
      const vals = validResults.map(r => r.modelComparison ? r.modelComparison[key] : r.sizeNm);
      return vals.reduce((a, b) => a + b, 0) / vals.length;
    };
    return {
      gaussian: avgFor('gaussian'),
      lorentzian: avgFor('lorentzian'),
      pseudoVoigt: avgFor('pseudoVoigt'),
      deKeijser: avgFor('deKeijser'),
      halderWagner: avgFor('halderWagner')
    };
  }, [validResults]);

  // Helper to parse input data into structured peak objects for the interactive editor
  const parsedPeaksList = useMemo(() => {
    return parseScherrerInput(inputData);
  }, [inputData]);

  // Helper to serialize peaks back to inputData string
  const handlePeaksTableChange = (newPeaks: ScherrerInput[]) => {
    const text = newPeaks.map(p => {
      const prefix = p.excluded ? '! ' : '';
      const parts: (string | number)[] = [
        p.twoTheta.toFixed(3),
        p.fwhmObs.toFixed(3),
        p.intensity !== undefined ? p.intensity : 100
      ];
      if (p.hkl && p.hkl.length === 3) {
        parts.push(p.hkl[0], p.hkl[1], p.hkl[2]);
      }
      return prefix + parts.join(', ');
    }).join('\n');
    setInputData(text);
  };

  const handleTogglePeakExclusion = (index: number) => {
    const updated = [...parsedPeaksList];
    if (!updated[index]) return;
    updated[index] = {
      ...updated[index],
      excluded: !updated[index].excluded
    };
    handlePeaksTableChange(updated);
  };

  const handleIncludeAllPeaks = () => {
    const updated = parsedPeaksList.map(p => ({ ...p, excluded: false }));
    handlePeaksTableChange(updated);
  };

  const handleAutoPruneOutliers = () => {
    if (validResults.length < 3 || stats.stdDev <= 0) return;
    const currentMean = computeAverageSize(validResults, averageType);
    const updated = parsedPeaksList.map((p, idx) => {
      const r = results[idx];
      if (!r || r.excluded || r.error || r.sizeNm <= 0) return p;
      const z = Math.abs(r.sizeNm - currentMean) / stats.stdDev;
      if (z > 1.8) {
        return { ...p, excluded: true };
      }
      return p;
    });
    handlePeaksTableChange(updated);
  };

  // Histogram data with Log-Normal fitting curve overlay
  const histogramData = useMemo(() => {
    if (validResults.length === 0) return [];
    
    const sizes = validResults.map(r => r.sizeNm);
    const min = Math.min(...sizes);
    const max = Math.max(...sizes);
    
    const numBins = Math.max(5, Math.min(12, Math.ceil(Math.sqrt(validResults.length))));
    let binWidth = (max - min) / numBins;
    if (binWidth === 0) binWidth = 1; 

    const rangeStart = Math.max(0, min - binWidth * 0.1);

    const bins = Array.from({ length: numBins }, (_, i) => ({
      rangeStart: rangeStart + i * binWidth,
      rangeEnd: rangeStart + (i + 1) * binWidth,
      center: rangeStart + (i + 0.5) * binWidth,
      count: 0
    }));

    validResults.forEach(r => {
      let binIndex = Math.floor((r.sizeNm - rangeStart) / binWidth);
      if (binIndex >= numBins) binIndex = numBins - 1;
      if (binIndex < 0) binIndex = 0;
      if (bins[binIndex]) {
        bins[binIndex].count += 1;
      }
    });

    const mu = Math.log(Math.max(0.1, geometricMean));
    const sigma = Math.max(0.01, Math.log(Math.max(1.01, geometricStdDev)));

    return bins.map(b => {
      const x = b.center;
      // Log-normal PDF
      const pdf = (1 / (x * sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-Math.pow(Math.log(x) - mu, 2) / (2 * sigma * sigma));
      const normalizedPdfCount = pdf * binWidth * validResults.length;

      return {
        name: `${b.rangeStart.toFixed(1)}-${b.rangeEnd.toFixed(1)} nm`,
        center: parseFloat(b.center.toFixed(1)),
        count: b.count,
        fittedPdf: parseFloat(normalizedPdfCount.toFixed(2))
      };
    });
  }, [validResults, geometricMean, geometricStdDev]);

  // Size vs 2θ chart data points including theoretical instrument resolution threshold curve
  const sizeTrendData = useMemo(() => {
    if (validResults.length === 0) return [];
    
    return validResults.map((r, idx) => {
      const thetaRad = (r.twoTheta / 2) * (Math.PI / 180);
      const curInstFwhm = useCaglioti 
        ? Math.sqrt(Math.max(0.000001, caglioti.u * Math.pow(Math.tan(thetaRad), 2) + caglioti.v * Math.tan(thetaRad) + caglioti.w))
        : instFwhm;
      const instLimitNm = (constantK * wavelength) / (curInstFwhm * (Math.PI / 180) * Math.cos(thetaRad)) / 10;
      
      const hklLabel = r.hkl ? `(${r.hkl.join('')})` : `#${idx + 1}`;

      return {
        twoTheta: parseFloat(r.twoTheta.toFixed(2)),
        sizeNm: parseFloat(r.sizeNm.toFixed(2)),
        instLimitNm: parseFloat(instLimitNm.toFixed(1)),
        intensity: r.intensity || 0,
        fwhmObs: parseFloat(r.fwhmObs.toFixed(3)),
        dSpacing: r.dSpacing ? parseFloat(r.dSpacing.toFixed(3)) : 0,
        label: `${hklLabel} @ ${r.twoTheta.toFixed(1)}°`,
        hkl: hklLabel,
        dislocation: r.dislocationDensity10_14 ? parseFloat(r.dislocationDensity10_14.toFixed(2)) : 0,
        ssa: r.specificSurfaceAreaM2g ? parseFloat(r.specificSurfaceAreaM2g.toFixed(1)) : 0,
        planes: r.coherencePlanesN || 0
      };
    }).sort((a, b) => a.twoTheta - b.twoTheta);
  }, [validResults, useCaglioti, caglioti, instFwhm, constantK, wavelength]);

  // Anisotropic Facet Breakdown Data (grouped by hkl)
  const anisotropyData = useMemo(() => {
    return validResults.map((r, idx) => ({
      name: r.hkl ? `(${r.hkl.join('')})` : `Peak #${idx + 1}`,
      size: parseFloat(r.sizeNm.toFixed(2)),
      twoTheta: parseFloat(r.twoTheta.toFixed(2)),
      dSpacing: r.dSpacing ? parseFloat(r.dSpacing.toFixed(3)) : 0,
      planes: r.coherencePlanesN || 0,
      relDiff: avgSize > 0 ? parseFloat((((r.sizeNm - avgSize) / avgSize) * 100).toFixed(1)) : 0
    }));
  }, [validResults, avgSize]);

  // Simulated finite-size interference profile for the derivation modal
  const simDiffractionProfile = useMemo(() => {
    const d = simDSpacing; // in Angstroms
    const N = simPlaneCount;
    const lambda = wavelength;
    const sinTheta0 = lambda / (2 * d);
    if (sinTheta0 >= 1) return { points: [], twoTheta0: 0, expectedFwhm: 0 };
    
    const theta0Deg = Math.asin(sinTheta0) * (180 / Math.PI);
    const twoTheta0 = 2 * theta0Deg;

    const points = [];
    const deltaRange = Math.max(1.5, 40 / N); // angular scan range around 2theta0
    const start2T = Math.max(1, twoTheta0 - deltaRange);
    const end2T = twoTheta0 + deltaRange;
    const steps = 120;
    const stepSize = (end2T - start2T) / steps;

    for (let i = 0; i <= steps; i++) {
      const cur2T = start2T + i * stepSize;
      const theta = (cur2T / 2) * (Math.PI / 180);
      const deltaSin = Math.sin(theta) - sinTheta0;
      const alpha = (Math.PI * d * deltaSin) / lambda;

      let intensity = 0;
      if (Math.abs(alpha) < 1e-6) {
        intensity = 1.0;
      } else {
        const num = Math.sin(N * alpha);
        const den = Math.sin(alpha);
        if (Math.abs(den) < 1e-6) {
          intensity = 1.0;
        } else {
          intensity = Math.pow(num / (N * den), 2);
        }
      }

      points.push({
        twoTheta: parseFloat(cur2T.toFixed(3)),
        intensity: parseFloat((intensity * 100).toFixed(2))
      });
    }

    return { points, twoTheta0, expectedFwhm: parseFloat(((0.9 * lambda) / (N * d * Math.cos(theta0Deg * Math.PI / 180)) * (180 / Math.PI)).toFixed(3)) };
  }, [simPlaneCount, simDSpacing, wavelength]);

  // Ref for clicking outside the shape factor dropdown
  const kMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (kMenuRef.current && !kMenuRef.current.contains(event.target as Node)) {
        setIsKTypeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSave = () => {
    if (results.length === 0) return;
    
    const csvHeader = "2θ [deg],(hkl),d-Spacing [Å],FWHM Obs [deg],FWHM Corr [deg],Intensity,Crystallite Size [nm],Dislocation Density [10^14 m^-2],SSA [m^2/g],Coherent Planes N,Error\n";
    const csvRows = results.map(res => {
      const hklStr = res.hkl ? `"${res.hkl.join(' ')}"` : 'N/A';
      return `${res.twoTheta.toFixed(precision)},${hklStr},${res.dSpacing ? res.dSpacing.toFixed(precision) : 'N/A'},${res.fwhmObs.toFixed(precision)},${res.betaCorrected.toFixed(precision)},${res.intensity !== undefined ? res.intensity.toFixed(1) : 'N/A'},${res.error ? 'N/A' : res.sizeNm.toFixed(precision)},${res.dislocationDensity10_14 ? res.dislocationDensity10_14.toFixed(precision) : 'N/A'},${res.specificSurfaceAreaM2g ? res.specificSurfaceAreaM2g.toFixed(precision) : 'N/A'},${res.coherencePlanesN !== undefined ? res.coherencePlanesN : 'N/A'},"${res.error || ''}"`;
    }).join("\n");
    
    const blob = new Blob([csvHeader + csvRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `scherrer_comprehensive_results_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleTransferToWilliamsonHall = () => {
    const payload = {
      inputData,
      wavelength,
      constantK,
      instFwhm,
      useCaglioti,
      caglioti,
      broadeningModel: broadeningModel === 'Lorentzian' || broadeningModel === 'Pseudo-Voigt' ? broadeningModel : 'Gaussian',
      materialDensity,
      selectedMaterial,
      burgersVectorNm,
      timestamp: Date.now()
    };
    localStorage.setItem('xrd_wh_transfer_payload', JSON.stringify(payload));
    setTransferredToWH(true);
    setTimeout(() => setTransferredToWH(false), 3500);
  };

  const handleCalculate = () => {
    if (isSimulationRunning) return;
    
    setIsSimulationRunning(true);
    setSimulationStep(1);
    
    setTimeout(() => setSimulationStep(2), 100);
    setTimeout(() => setSimulationStep(3), 220);
    setTimeout(() => setSimulationStep(4), 340);
    setTimeout(() => setSimulationStep(5), 460);
    
    setTimeout(() => {
      setIsSimulationRunning(false);
      const peaks = parseScherrerInput(inputData);
      const computed = peaks
        .map(p => {
          const thetaRad = (p.twoTheta / 2) * Math.PI / 180;
          const currentInstFwhm = useCaglioti 
            ? Math.sqrt(Math.max(0.000001, caglioti.u * Math.pow(Math.tan(thetaRad), 2) + caglioti.v * Math.tan(thetaRad) + caglioti.w))
            : instFwhm;
          return calculateScherrer(
            wavelength, 
            constantK, 
            currentInstFwhm, 
            p, 
            broadeningModel, 
            materialDensity,
            pseudoVoigtEta,
            breadthType,
            burgersVectorNm,
            { kAlpha2Correction, zeroShiftDeg, morphologyKMode }
          );
        })
        .filter((r): r is ScherrerResult => r !== null); 
      
      setResults(computed);
      
      const valid = computed.filter(r => !r.error && r.sizeNm > 0);
      const calculatedAvg = computeAverageSize(valid, averageType);
      setAvgSize(calculatedAvg);

      // Record activity telemetry
      logCalculation('Scherrer', 'Scherrer Crystallite Size Calculation', {
        wavelength,
        constantK,
        morphologyKMode,
        kAlpha2Correction,
        zeroShiftDeg,
        instFwhm,
        broadeningModel,
        breadthType,
        pseudoVoigtEta,
        burgersVectorNm,
        peaksCount: peaks.length,
        selectedMaterial
      }, {
        averageSize_nm: calculatedAvg,
        validPeaksCount: valid.length
      });

      localStorage.setItem('xrd_scherrer_current', JSON.stringify({
        wavelength,
        constantK,
        morphologyKMode,
        kAlpha2Correction,
        zeroShiftDeg,
        instFwhm,
        useCaglioti,
        caglioti,
        broadeningModel,
        breadthType,
        pseudoVoigtEta,
        burgersVectorNm,
        results: computed,
        avgSize: calculatedAvg,
        averageType,
        materialDensity,
        selectedMaterial
      }));
    }, 600);
  };

  useEffect(() => {
    const valid = results.filter(r => !r.excluded && !r.error && r.sizeNm > 0);
    setAvgSize(computeAverageSize(valid, averageType));
  }, [results, averageType]);

  // Live reactive computation whenever reflections or instrument parameters change
  useEffect(() => {
    const peaks = parseScherrerInput(inputData);
    const computed = peaks
      .map(p => {
        const thetaRad = (p.twoTheta / 2) * Math.PI / 180;
        const currentInstFwhm = useCaglioti 
          ? Math.sqrt(Math.max(0.000001, caglioti.u * Math.pow(Math.tan(thetaRad), 2) + caglioti.v * Math.tan(thetaRad) + caglioti.w))
          : instFwhm;
        return calculateScherrer(
          wavelength, 
          constantK, 
          currentInstFwhm, 
          p, 
          broadeningModel, 
          materialDensity,
          pseudoVoigtEta,
          breadthType,
          burgersVectorNm,
          { kAlpha2Correction, zeroShiftDeg, morphologyKMode }
        );
      })
      .filter((r): r is ScherrerResult => r !== null);

    setResults(computed);
    const valid = computed.filter(r => !r.excluded && !r.error && r.sizeNm > 0);
    const calculatedAvg = computeAverageSize(valid, averageType);
    setAvgSize(calculatedAvg);
  }, [wavelength, constantK, instFwhm, inputData, useCaglioti, caglioti, broadeningModel, materialDensity, pseudoVoigtEta, breadthType, burgersVectorNm, averageType, kAlpha2Correction, zeroShiftDeg, morphologyKMode]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-500 items-start">
      {/* Top Executive Metrology Header + Mode Switcher */}
      <div className="lg:col-span-12 bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors">
        <div className="p-4 sm:p-5 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="flex items-center gap-3.5 min-w-0">
            <ScherrerWorkstationEmblem className="w-11 h-11" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
                  Scherrer Studio — Coherent Crystallite Metrology Workstation
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span>Classical &amp; Anisotropic Sizing</span>
                <span aria-hidden="true">·</span>
                <span>5-Kernel Deconvolution</span>
                <span aria-hidden="true">·</span>
                <span>Langford–Wilson K(hkl)</span>
                <span aria-hidden="true">·</span>
                <span>Monshi-Scherrer OLS/WLS/Huber</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <ScherrerHeaderBeamlineGraphic
              wavelength={wavelength}
              validResults={validResults}
              avgSize={avgSize}
              broadeningModel={broadeningModel}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsDerivationModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>LaTeX Proof</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>CSV Report</span>
              </button>
              <button
                type="button"
                onClick={handleTransferToWilliamsonHall}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{transferredToWH ? 'Sent to W-H' : 'Send to W-H'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4-Solver Mode Bar + 5-Card Executive KPI Strip */}
        <div className="p-4 sm:p-5 bg-white dark:bg-[#080C15] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
            {[
              {
                id: 'diffractogram',
                title: '01. Classical & Anisotropic Scherrer',
                sub: 'D_hkl = K(hkl)·λ / (β·cosθ)',
                meta: `${avgSize && avgSize > 0 ? avgSize.toFixed(1) + ' nm' : 'Active'}`,
                activeModes: ['diffractogram', 'histogram', 'trend', 'microstructure', 'anisotropy', 'simulator', 'advisor'],
                accent: 'amber'
              },
              {
                id: 'monshi',
                title: '02. Monshi-Scherrer Log Fit',
                sub: 'ln(β) = ln(1/cosθ) + ln(Kλ/D)',
                meta: 'OLS · WLS · Huber',
                activeModes: ['monshi'],
                accent: 'emerald'
              },
              {
                id: 'nano_sim',
                title: '03. Nano-Crystallite Simulator',
                sub: 'Forward Size + Strain + Habit',
                meta: '5-Model Benchmark',
                activeModes: ['nano_sim'],
                accent: 'cyan'
              },
              {
                id: 'models',
                title: '04. Deconvolution Matrix',
                sub: 'Gauss · Cauchy · Voigt · de Keijser',
                meta: '5 Profiles',
                activeModes: ['models'],
                accent: 'indigo'
              }
            ].map(mode => {
              const isSelected = mode.activeModes.includes(chartViewMode);
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setChartViewMode(mode.id as any)}
                  className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between relative overflow-hidden ${
                    isSelected
                      ? mode.accent === 'emerald'
                        ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-400/70 dark:border-emerald-500/50 text-slate-900 dark:text-white'
                        : mode.accent === 'cyan'
                        ? 'bg-cyan-50/70 dark:bg-cyan-500/10 border-cyan-400/70 dark:border-cyan-500/50 text-slate-900 dark:text-white'
                        : mode.accent === 'indigo'
                        ? 'bg-indigo-50/70 dark:bg-indigo-500/10 border-indigo-400/70 dark:border-indigo-500/50 text-slate-900 dark:text-white'
                        : 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-400/70 dark:border-amber-500/50 text-slate-900 dark:text-white'
                      : 'bg-slate-50/60 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {isSelected && (
                    <div
                      className={`absolute top-0 left-0 right-0 h-0.5 ${
                        mode.accent === 'emerald'
                          ? 'bg-emerald-500'
                          : mode.accent === 'cyan'
                          ? 'bg-cyan-500'
                          : mode.accent === 'indigo'
                          ? 'bg-indigo-500'
                          : 'bg-amber-500'
                      }`}
                    />
                  )}
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold truncate">
                      {mode.title}
                    </span>
                    <span
                      className={`text-[11px] font-mono tabular-nums shrink-0 ${
                        isSelected ? 'text-amber-700 dark:text-amber-300 font-semibold' : 'text-slate-500 dark:text-slate-500'
                      }`}
                    >
                      {mode.meta}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">{mode.sub}</span>
                </button>
              );
            })}
          </div>

          {/* 5-Card Executive Scherrer Metrology KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 tabular-nums">
            <div className="bg-slate-50/70 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-3.5 rounded-lg flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-medium">Mean Size ⟨D⟩</span>
                <span className="font-mono text-amber-700 dark:text-amber-400 font-semibold">{validResults.length}/{results.length} pks</span>
              </div>
              <div className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                {avgSize ? avgSize.toFixed(precision) : '—'}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-amber-400">nm</span>
              </div>
              <KpiDomainScaleBar sizeNm={avgSize} />
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                ±{stats.stdDev.toFixed(2)} nm · CV {stats.relDispersion.toFixed(1)}%
              </div>
            </div>

            <div className="bg-slate-50/70 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-3.5 rounded-lg flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-medium">Volume / Area</span>
                <span className="font-mono text-cyan-700 dark:text-cyan-400 font-semibold">D_V / D_A</span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-1.5">
                <div className="font-mono text-xl font-bold text-slate-900 dark:text-white">
                  {volumeWeighted.toFixed(1)} <span className="text-slate-400 text-sm">/</span>{' '}
                  <span className="text-cyan-700 dark:text-cyan-300">{areaWeighted.toFixed(1)}</span>{' '}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">nm</span>
                </div>
                <KpiMomentBalanceGlyph dv={volumeWeighted} da={areaWeighted} dg={geometricMean} />
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                D_g = {geometricMean.toFixed(1)} nm · Aniso {stats.anisotropyIndex.toFixed(2)}:1
              </div>
            </div>

            <div className="bg-slate-50/70 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-3.5 rounded-lg flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-medium">Coherent Stack</span>
                <span className="font-mono text-indigo-700 dark:text-indigo-400 font-semibold">N = D/d</span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-1.5">
                <div className="font-mono text-xl font-bold text-slate-900 dark:text-white">
                  ~{stats.avgCoherentPlanes}{' '}
                  <span className="text-xs font-normal text-slate-500 dark:text-indigo-300">planes</span>
                </div>
                <KpiPlanesStackGlyph planes={stats.avgCoherentPlanes} />
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                Span {stats.min.toFixed(1)}–{stats.max.toFixed(1)} nm
              </div>
            </div>

            <div className="bg-slate-50/70 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-3.5 rounded-lg flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-medium">Dislocation δ</span>
                <span className="font-mono text-purple-700 dark:text-purple-400 font-semibold">1 / D²</span>
              </div>
              <div className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                {stats.avgDislocation10_14.toFixed(2)}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-purple-300">×10¹⁴ m⁻²</span>
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                b = {burgersVectorNm.toFixed(3)} nm · {selectedMaterial.split(' ')[0]}
              </div>
            </div>

            <div className="bg-slate-50/70 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-3.5 rounded-lg flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-medium">Surface Area (SSA)</span>
                <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">ρ={materialDensity}</span>
              </div>
              <div className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                {stats.avgSSA.toFixed(1)}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-emerald-300">m²/g</span>
              </div>
              <div className={`font-mono text-[11px] mt-2 ${Math.abs(whStrainTriage.slope) > 0.0008 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {Math.abs(whStrainTriage.slope) > 0.0008 ? '▲ Strain Detected' : '● Pure Size Regime'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width 3-Mode Interactive CAD Scherrer Crystallite Metrology Schematic */}
      <div className="lg:col-span-12">
        <ScherrerCadSchematic
          results={results}
          validResults={validResults}
          selectedPeakIdx={selectedMathPeakIdx}
          onSelectPeakIdx={setSelectedMathPeakIdx}
          wavelength={wavelength}
          constantK={constantK}
          morphologyKMode={morphologyKMode}
          onSelectMorphologyKMode={setMorphologyKMode}
          broadeningModel={broadeningModel}
          onSelectBroadeningModel={setBroadeningModel}
          breadthType={breadthType}
          instFwhm={instFwhm}
          useCaglioti={useCaglioti}
          caglioti={caglioti}
          kAlpha2Correction={kAlpha2Correction}
          avgSize={avgSize}
          precision={precision}
        />
      </div>

      {/* Left Column: Configuration Controls */}
      <div className="lg:col-span-4 space-y-6">
        <div className="bg-white dark:bg-[#0B0F19] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors">
          <div className="px-5 py-4 bg-slate-50/70 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
            <div className="w-9 h-9 bg-amber-50 dark:bg-amber-500/10 rounded-lg border border-amber-200 dark:border-amber-500/30 flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">
                Instrument &amp; Broadening Parameters
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                X-Ray Optics · Shape Factor K · Reflection Input
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {/* Source Wavelength */}
            <div className="p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Source Wavelength [{lengthUnit}]</span>
                </label>
                <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                  {(12.398 / (wavelength || 1.5406)).toFixed(2)} keV
                </span>
              </div>
              <div className="space-y-3">
                <div className="relative">
                  <input
                    type="number"
                    step="0.0001"
                    value={String(wavelength) === 'NaN' ? '' : convertLength(wavelength, lengthUnit)}
                    onChange={(e) => setWavelength(convertToAngstrom(parseFloat(e.target.value), lengthUnit))}
                    className="w-full pl-3.5 pr-16 py-2.5 bg-slate-50 dark:bg-slate-950/90 text-slate-900 dark:text-amber-400 border border-slate-200 dark:border-slate-700/80 focus:border-amber-500 rounded-lg focus:ring-2 focus:ring-amber-500/20 outline-none font-mono tabular-nums text-sm font-bold transition-all"
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none">
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">λ [{lengthUnit}]</span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {Object.entries(XRAY_WAVELENGTHS).map(([name, val]) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setWavelength(val)}
                      className={`py-1.5 px-1.5 rounded-lg border text-[10px] font-semibold transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer
                        ${Math.abs(wavelength - val) < 0.0001
                          ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500/60 text-amber-900 dark:text-amber-300'
                          : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200'
                        }
                      `}
                    >
                      <span className="truncate w-full text-center">{name.replace(' Kα', '').replace(' (avg)', '')}</span>
                      <span className="opacity-70 text-[9px] font-mono tabular-nums">{convertLength(val, lengthUnit).toFixed(lengthUnit === 'nm' ? 4 : 2)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Shape Factor K Dropdown */}
            <div className="p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Atom className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Shape Factor (K)</span>
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  K = <strong className="text-slate-900 dark:text-amber-300">{Number.isFinite(constantK) ? constantK : '—'}</strong>
                </span>
              </div>
              <div className="space-y-3 relative" ref={kMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsKTypeMenuOpen(!isKTypeMenuOpen)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/90 hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-700/80 hover:border-amber-500/50 rounded-lg outline-none transition-colors flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-amber-700 dark:text-amber-400 shrink-0">
                      {K_FACTORS.find(k => k.label === selectedKType)?.icon || 'USR'}
                    </span>
                    <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {selectedKType}
                    </span>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${isKTypeMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                  {isKTypeMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-12 left-0 right-0 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden z-50 py-1 max-h-72 overflow-y-auto custom-scrollbar"
                    >
                      {K_FACTORS.map((k) => (
                        <button
                          key={k.label}
                          type="button"
                          onClick={() => {
                            setSelectedKType(k.label);
                            if (k.value !== 0) setConstantK(k.value);
                            setIsKTypeMenuOpen(false);
                          }}
                          className={`w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-left
                            ${selectedKType === k.label ? 'bg-amber-50 dark:bg-amber-500/10' : ''}
                          `}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-[11px] font-mono font-bold text-amber-700 dark:text-amber-400 bg-slate-100 dark:bg-slate-950 w-9 h-8 flex items-center justify-center rounded border border-slate-200 dark:border-slate-800 shrink-0">
                              {k.icon}
                            </span>
                            <div className="flex flex-col min-w-0">
                              <span className={`text-xs font-semibold ${selectedKType === k.label ? 'text-amber-800 dark:text-amber-300' : 'text-slate-900 dark:text-slate-200'}`}>
                                {k.label} {k.value !== 0 && `(K = ${k.value})`}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {k.desc}
                              </span>
                            </div>
                          </div>
                          {selectedKType === k.label && <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 ml-2" />}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative w-full sm:w-24">
                    <input
                      type="number"
                      step="0.01"
                      value={String(constantK) === 'NaN' ? '' : constantK}
                      onChange={(e) => {
                        setConstantK(parseFloat(e.target.value));
                        setSelectedKType('Custom');
                      }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950/90 text-slate-900 dark:text-amber-400 border border-slate-200 dark:border-slate-700/80 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none font-mono tabular-nums text-sm font-bold text-center"
                    />
                  </div>
                  <div className="flex-1 flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">
                      {K_FACTORS.find(k => k.label.includes(selectedKType) || k.label === selectedKType)?.desc || 'Dimensionless shape factor.'}
                    </span>
                  </div>
                </div>

                {/* Langford & Wilson (1978) Directional Shape Factor K_hkl */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>Langford–Wilson K(hkl)</span>
                    </span>
                    <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                      {morphologyKMode}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {(['Isotropic', 'Cube', 'Octahedron', 'Tetrahedron', 'HexagonalRod'] as ScherrerMorphologyKMode[]).map(mode => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setMorphologyKMode(mode)}
                        className={`py-2 px-1 rounded-lg border text-[10px] font-medium transition-colors cursor-pointer flex flex-col items-center justify-center gap-1 ${
                          morphologyKMode === mode
                            ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500/60 text-amber-900 dark:text-amber-300 font-semibold'
                            : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                        title={`Langford & Wilson (1978) ${mode} K_hkl tensor`}
                      >
                        <HabitMicroGlyph mode={mode} className="w-4 h-4" />
                        <span className="truncate w-full text-center">{mode === 'HexagonalRod' ? 'Hex Rod' : mode}</span>
                      </button>
                    ))}
                  </div>
                  {morphologyKMode !== 'Isotropic' && (
                    <p className="text-[11px] font-mono text-amber-800 dark:text-amber-300/90 bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-lg border border-amber-200 dark:border-amber-500/25 leading-relaxed">
                      Computing direction-dependent K_hkl per (hkl) reflection (e.g. Cube K₁₀₀=0.890, K₁₁₁=0.855).
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Decoupling & Broadening Kernel Models */}
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Deconvolution Kernel</span>
                </label>
                <span className="text-xs font-mono font-semibold text-amber-700 dark:text-amber-400">
                  {broadeningModel}
                </span>
              </div>

              {/* Broadening Model Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {[
                  { id: 'Gaussian', label: 'Gaussian' },
                  { id: 'Lorentzian', label: 'Lorentzian' },
                  { id: 'Pseudo-Voigt', label: 'Pseudo-Voigt' },
                  { id: 'de Keijser', label: 'de Keijser' },
                  { id: 'Halder-Wagner', label: 'Halder-Wag.' }
                ].map(model => (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => setBroadeningModel(model.id as any)}
                    className={`py-2 px-2 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
                      broadeningModel === model.id
                        ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500/60 text-amber-900 dark:text-amber-300 font-semibold'
                        : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {model.label}
                  </button>
                ))}
              </div>

              {/* Breadth Definition Type: FWHM vs Integral Breadth */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Breadth Definition (β)
                </span>
                <div className="flex p-0.5 bg-slate-200/70 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setBreadthType('fwhm')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      breadthType === 'fwhm'
                        ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    FWHM (2w)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBreadthType('integral_breadth')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      breadthType === 'integral_breadth'
                        ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Integral (β)
                  </button>
                </div>
              </div>

              {/* Pseudo-Voigt η (Eta) profile shape parameter + Live Morph Preview */}
              {(broadeningModel === 'Pseudo-Voigt' || breadthType === 'integral_breadth') && (
                <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="font-sans font-medium text-slate-600 dark:text-slate-400">Voigt Shape (η)</span>
                    <span className="text-amber-700 dark:text-amber-400 font-semibold">{pseudoVoigtEta.toFixed(2)} ({Math.round(pseudoVoigtEta * 100)}% Lorentz)</span>
                  </div>
                  <VoigtMorphMiniPreview eta={pseudoVoigtEta} />
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.02"
                    value={pseudoVoigtEta}
                    onChange={(e) => setPseudoVoigtEta(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  />
                </div>
              )}

              {/* Burgers Vector b for Williamson-Smallman Microstrain Dislocation Coupling */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    Burgers Vector (b for δ_WS)
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">{burgersVectorNm.toFixed(3)} nm</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {BURGERS_VECTOR_PRESETS.slice(0, 4).map(bp => (
                    <button
                      key={bp.label}
                      type="button"
                      onClick={() => setBurgersVectorNm(bp.value)}
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-mono transition-colors cursor-pointer truncate border ${
                        burgersVectorNm === bp.value
                          ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-500/60 font-semibold'
                          : 'bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {bp.label.split(' ')[0]}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <input
                    type="number"
                    step="0.001"
                    value={burgersVectorNm}
                    onChange={(e) => setBurgersVectorNm(parseFloat(e.target.value) || 0.256)}
                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950/90 text-slate-900 dark:text-amber-400 border border-slate-200 dark:border-slate-700/80 rounded-lg outline-none font-mono tabular-nums text-sm font-bold focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-500 pointer-events-none">nm</span>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-400 leading-relaxed">
                {broadeningModel === 'Gaussian' && 'Quadratic subtraction: β²_s = β²_o − β²_i. Best for Gaussian strain/instrument dominance.'}
                {broadeningModel === 'Lorentzian' && 'Linear Cauchy subtraction: β_s = β_o − β_i. Best for Cauchy size-broadened profiles.'}
                {broadeningModel === 'Pseudo-Voigt' && `η-weighted Voigt decoupling: β_s = (1−η)√(β²_o−β²_i) + η(β_o−β_i) with η = ${pseudoVoigtEta.toFixed(2)}.`}
                {broadeningModel === 'de Keijser' && 'Single-line Voigt deconvolution (de Keijser et al. 1982) separating Cauchy size D_v & Gaussian strain e.'}
                {broadeningModel === 'Halder-Wagner' && 'Parabolic Voigt approximation (Halder & Wagner 1966): β_s = β_o − β²_i / β_o.'}
              </div>
            </div>

            {/* Resolution Profile (Instrument Broadening / Caglioti) */}
            <div className="p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Instrument Broadening (β_inst)</span>
                </label>
                <div className="flex p-0.5 bg-slate-200/70 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setUseCaglioti(false)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      !useCaglioti
                        ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Fixed
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseCaglioti(true)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      useCaglioti
                        ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Caglioti
                  </button>
                </div>
              </div>

              {!useCaglioti ? (
                <div className="space-y-3">
                  <div className="relative">
                    <input
                      type="number"
                      step="0.001"
                      value={String(instFwhm) === 'NaN' ? '' : instFwhm}
                      onChange={(e) => setInstFwhm(parseFloat(e.target.value))}
                      className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950/90 text-slate-900 dark:text-amber-400 border border-slate-200 dark:border-slate-700/80 focus:border-amber-500 rounded-lg focus:ring-2 focus:ring-amber-500/20 outline-none font-mono tabular-nums text-sm font-bold"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-500 pointer-events-none">deg (β_inst)</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[0, 0.05, 0.08, 0.12].map(val => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setInstFwhm(val)}
                        className={`py-1.5 rounded-lg border text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                          instFwhm === val
                            ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500/60 text-amber-900 dark:text-amber-300'
                            : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {val === 0 ? '0 (Raw)' : `${val}°`}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <CagliotiCurveMiniPreview
                    caglioti={caglioti}
                    peakAngles={validResults.map(r => r.twoTheta)}
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {CAGLIOTI_PRESETS.map(p => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setCaglioti({ u: p.u, v: p.v, w: p.w })}
                        className={`px-2 py-1.5 rounded-lg border text-[10px] font-semibold text-center leading-tight transition-colors cursor-pointer truncate ${
                          caglioti.u === p.u
                            ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500/60 text-amber-900 dark:text-amber-300'
                            : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {p.label.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400">U (tan²θ)</label>
                      <input
                        type="number" step="0.001" value={String(caglioti.u) === 'NaN' ? '' : caglioti.u}
                        onChange={(e) => setCaglioti({ ...caglioti, u: parseFloat(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950/90 text-slate-900 dark:text-amber-400 border border-slate-200 dark:border-slate-700/80 rounded-lg outline-none font-mono tabular-nums text-xs font-bold focus:border-amber-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400">V (tanθ)</label>
                      <input
                        type="number" step="0.001" value={String(caglioti.v) === 'NaN' ? '' : caglioti.v}
                        onChange={(e) => setCaglioti({ ...caglioti, v: parseFloat(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950/90 text-slate-900 dark:text-amber-400 border border-slate-200 dark:border-slate-700/80 rounded-lg outline-none font-mono tabular-nums text-xs font-bold focus:border-amber-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400">W (const)</label>
                      <input
                        type="number" step="0.001" value={String(caglioti.w) === 'NaN' ? '' : caglioti.w}
                        onChange={(e) => setCaglioti({ ...caglioti, w: parseFloat(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950/90 text-slate-900 dark:text-amber-400 border border-slate-200 dark:border-slate-700/80 rounded-lg outline-none font-mono tabular-nums text-xs font-bold focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* K-Alpha-2 Rachinger Stripping & Zero-Shift Goniometer Calibration */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Kα₂ Rachinger Doublet Stripping
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      Δ(2θ) = (2Δλ/λ)·tan(θ)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setKAlpha2Correction(!kAlpha2Correction)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      kAlpha2Correction
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/50 text-emerald-800 dark:text-emerald-300'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    {kAlpha2Correction ? 'Stripped' : 'Off'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400 shrink-0">
                    Goniometer Zero-Shift (Δ2θ₀)
                  </span>
                  <div className="relative w-28">
                    <input
                      type="number"
                      step="0.005"
                      value={String(zeroShiftDeg) === 'NaN' ? '' : zeroShiftDeg}
                      onChange={(e) => setZeroShiftDeg(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950/90 text-slate-900 dark:text-amber-400 border border-slate-200 dark:border-slate-700/80 rounded-lg font-mono tabular-nums text-xs font-bold outline-none focus:border-amber-500 text-right pr-6"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-500 pointer-events-none">°</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Material Density Preset for SSA Calculation */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Material Density (ρ for SSA)</span>
                </label>
                <span className="text-xs font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">{materialDensity.toFixed(2)} g/cm³</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {MATERIAL_DENSITIES.slice(0, 6).map(mat => (
                  <button
                    key={mat.label}
                    type="button"
                    onClick={() => {
                      setSelectedMaterial(mat.label);
                      setMaterialDensity(mat.density);
                    }}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium text-center transition-colors cursor-pointer truncate ${
                      selectedMaterial === mat.label
                        ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500/60 text-amber-900 dark:text-amber-300 font-semibold'
                        : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {mat.label.split(' ')[0]}
                  </button>
                ))}
              </div>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  value={String(materialDensity) === 'NaN' ? '' : materialDensity}
                  onChange={(e) => {
                    setMaterialDensity(parseFloat(e.target.value) || 2.33);
                    setSelectedMaterial('Custom Density');
                  }}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950/90 text-slate-900 dark:text-amber-400 border border-slate-200 dark:border-slate-700/80 focus:border-amber-500 rounded-lg outline-none font-mono tabular-nums text-sm font-bold focus:ring-2 focus:ring-amber-500/20"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-500 pointer-events-none">g/cm³</span>
              </div>
            </div>

            {/* Peak Data Input & Presets */}
            <div className="p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Diffraction Reflections</span>
                </label>

                {/* Input Mode Toggle: Table vs CSV */}
                <div className="flex p-0.5 bg-slate-200/70 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setInputMode('table')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      inputMode === 'table'
                        ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Table className="w-3.5 h-3.5" />
                    <span>Table</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('csv')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      inputMode === 'csv'
                        ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Raw CSV</span>
                  </button>
                </div>
              </div>

              {/* Presets Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SCHERRER_PRESETS.map(p => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setInputData(p.data);
                      setWavelength(p.wavelength);
                      setConstantK(p.k);
                      setSelectedKType(p.kLabel);
                      setMaterialDensity(p.density);
                      setSelectedMaterial(p.materialLabel);
                      if ((p as any).burgersVectorNm) setBurgersVectorNm((p as any).burgersVectorNm);
                      if ((p as any).broadeningModel) setBroadeningModel((p as any).broadeningModel);
                    }}
                    className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 hover:bg-slate-100/70 dark:hover:bg-slate-900 transition-colors text-left cursor-pointer"
                  >
                    <span className="text-[11px] font-mono font-bold text-amber-700 dark:text-amber-400 bg-white dark:bg-slate-950 w-9 h-9 flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 shrink-0">
                      {p.icon}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-200 truncate">{p.name}</span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{p.desc}</span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Peak Editor or Textarea based on Input Mode */}
              {inputMode === 'table' ? (
                <div className="pt-1">
                  <ScherrerPeakTableEditor
                    peaks={parsedPeaksList}
                    onChange={handlePeaksTableChange}
                    wavelength={wavelength}
                    constantK={constantK}
                    instFwhm={instFwhm}
                    useCaglioti={useCaglioti}
                    caglioti={caglioti}
                    broadeningModel={broadeningModel}
                    materialDensity={materialDensity}
                    pseudoVoigtEta={pseudoVoigtEta}
                    breadthType={breadthType}
                    kAlpha2Correction={kAlpha2Correction}
                    zeroShiftDeg={zeroShiftDeg}
                    morphologyKMode={morphologyKMode}
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span>Format: 2θ, FWHM_obs, Int, h, k, l</span>
                    <span>{parsedPeaksList.length} reflections</span>
                  </div>
                  <textarea
                    value={inputData}
                    onChange={(e) => setInputData(e.target.value)}
                    placeholder="28.44, 0.25, 100, 1, 1, 1&#10;47.30, 0.28, 45, 2, 2, 0"
                    className="w-full h-36 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/90 text-slate-900 dark:text-amber-400 border border-slate-200 dark:border-slate-800 focus:border-amber-500 rounded-lg outline-none font-mono text-xs leading-relaxed resize-none transition-colors custom-scrollbar"
                    spellCheck={false}
                  />
                </div>
              )}

              {/* Execute Analysis Action */}
              {!isSimulationRunning ? (
                <button
                  type="button"
                  onClick={handleCalculate}
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer text-xs"
                >
                  <FlaskConical className="w-4 h-4" />
                  <span>Recompute Scherrer &amp; Microstructure</span>
                </button>
              ) : (
                <div className="bg-slate-50 dark:bg-[#070D18] p-4 rounded-lg border border-amber-400/50 dark:border-amber-500/30 space-y-3">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-amber-500/30 border-t-amber-500 animate-spin" />
                    <span>Computing Scherrer Pipeline</span>
                  </h4>
                  <div className="space-y-2">
                    {[
                      { step: 1, label: 'Evaluating Peak Centroids & (hkl)', icon: Database },
                      { step: 2, label: 'Deconvoluting Instrumental Kernel', icon: Settings },
                      { step: 3, label: 'Executing Scherrer & Voigt Decoupling', icon: Atom },
                      { step: 4, label: 'Computing Dislocation & Surface Density', icon: Zap },
                      { step: 5, label: 'Synthesizing Log-Normal Distribution', icon: Check }
                    ].map((s) => {
                      const Icon = s.icon;
                      const isActive = simulationStep === s.step;
                      const isDone = simulationStep > s.step;
                      return (
                        <div key={s.step} className={`flex items-center gap-2.5 transition-opacity duration-200 ${isActive ? 'opacity-100' : isDone ? 'opacity-60' : 'opacity-25'}`}>
                          <div className={`p-1 rounded border shrink-0 ${isActive ? 'bg-amber-100 dark:bg-amber-500/20 border-amber-400 text-amber-700 dark:text-amber-400' : isDone ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-400 text-emerald-700 dark:text-emerald-400' : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'}`}>
                            <Icon className="w-3 h-3" />
                          </div>
                          <span className={`text-xs font-medium ${isActive ? 'text-slate-900 dark:text-amber-300' : isDone ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500'}`}>
                            {s.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Master Scherrer Law & Physical Schematic Card */}
        <div className="bg-white dark:bg-[#0B0F19] p-5 rounded-xl text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3.5">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Master Scherrer Diffraction Law
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Finite-domain coherence &amp; angular broadening
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsDerivationModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-sky-400 hover:bg-blue-50 dark:hover:bg-sky-950/40 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Derivation Proof</span>
            </button>
          </div>

          <EquationPlate
            tex="D_{hkl} = \frac{K_{hkl}\,\lambda}{\beta_{\mathrm{sample}}\,\cos\theta}"
            label="Scherrer Equation (1918)"
            dimension="[L] · nm"
            eqNumber="(1)"
            emphasis="primary"
          />

          {/* Physics-Driven Live SVG Schematic */}
          <MasterScherrerLiveSchematic
            avgSize={avgSize}
            coherentPlanes={stats.avgCoherentPlanes}
            wavelength={wavelength}
            constantK={constantK}
            instFwhm={instFwhm}
            avgBetaSample={
              validResults.length > 0
                ? validResults.reduce((acc, r) => acc + r.betaCorrected, 0) / validResults.length
                : 0.25
            }
            primaryTwoTheta={validResults[0]?.twoTheta || 28.44}
          />

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="bg-slate-50 dark:bg-slate-950/70 p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Dislocation</span>
                <MathFormula tex="\delta = 1/D^2" className="text-slate-800 dark:text-amber-300" />
              </div>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white text-xs">
                {stats.avgDislocation10_14.toFixed(2)}×10¹⁴
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-950/70 p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Surface Area</span>
                <MathFormula tex="\tfrac{6\times 10^3}{\rho D}" className="text-slate-800 dark:text-sky-300" />
              </div>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white text-xs">
                {stats.avgSSA.toFixed(1)} m²/g
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Results, Multi-View Charts, and Microstructural Databank */}
      <div className="lg:col-span-8 space-y-6">
        
        {results && results.length > 0 && (() => {
          const safeIdx = selectedMathPeakIdx < results.length && !results[selectedMathPeakIdx]?.error
            ? selectedMathPeakIdx
            : Math.max(0, results.findIndex(r => !r.error));
          const activeMathPeak = results[safeIdx] || results[0];
          if (!activeMathPeak || activeMathPeak.error) return null;
          return (
            <div className="space-y-2.5">
              {results.length > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-[#0B0F19] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Atom className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                    <span>Inspect Reflection Equation</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {results.map((r, idx) => {
                      if (r.error) return null;
                      const isSel = idx === safeIdx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedMathPeakIdx(idx)}
                          className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer border ${
                            isSel
                              ? 'bg-slate-900 dark:bg-sky-500/20 border-slate-900 dark:border-sky-500/60 text-white dark:text-sky-200 font-semibold'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                          }`}
                        >
                          {r.hkl ? `(${r.hkl.join('')})` : `#${idx + 1}`} · {r.twoTheta.toFixed(2)}°
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <ScientificMathControl
                title={`Scherrer Equation Verification — ${activeMathPeak.hkl ? `(${activeMathPeak.hkl.join('')})` : `Peak #${safeIdx + 1}`} @ ${activeMathPeak.twoTheta.toFixed(2)}°`}
                formula="D_{hkl} = \frac{K_{hkl} \cdot \lambda}{\beta_{\text{sample}} \cdot \cos(\theta)}"
                description={`Step-by-step crystallographic evaluation using ${morphologyKMode === 'Isotropic' ? 'isotropic' : `Langford-Wilson ${morphologyKMode}`} shape factor and ${broadeningModel} instrumental deconvolution.`}
                variables={[
                  { symbol: 'K_hkl', name: `Shape Factor (${morphologyKMode})`, value: activeMathPeak.effectiveK ?? constantK, unit: '' },
                  { symbol: 'λ', name: 'Wavelength', value: convertLength(wavelength, lengthUnit), unit: lengthUnit },
                  { symbol: 'β_s', name: 'Corrected Sample Broadening', value: (activeMathPeak.betaCorrected * Math.PI / 180), unit: 'rad' },
                  { symbol: 'θ', name: 'Bragg Angle', value: ((activeMathPeak.twoTheta / 2) * Math.PI / 180), unit: 'rad' }
                ]}
                result={activeMathPeak.sizeNm}
                resultUnit="nm"
                resultName="Crystallite Size (D_hkl)"
              />
            </div>
          );
        })()}

        {/* Enhanced Mean Crystallite Sizing Card */}
        <MeanCrystalliteSizingCard
          validResults={validResults}
          allResults={results}
          onTogglePeakExclusion={handleTogglePeakExclusion}
          onAutoPruneOutliers={handleAutoPruneOutliers}
          onIncludeAllPeaks={handleIncludeAllPeaks}
          constantK={constantK}
          wavelength={wavelength}
          precision={precision}
          averageType={averageType}
          onAverageTypeChange={(newMethod) => {
            setAverageType(newMethod);
            const calculated = computeAverageSize(validResults, newMethod);
            setAvgSize(calculated);
          }}
          materialDensity={materialDensity}
          onMaterialDensityChange={(newDensity, newLabel) => {
            setMaterialDensity(newDensity);
            if (newLabel) setSelectedMaterial(newLabel);
          }}
          selectedMaterial={selectedMaterial}
          materialOptions={MATERIAL_DENSITIES}
          whSlope={whStrainTriage.slope}
          instFwhm={instFwhm}
          broadeningModel={broadeningModel}
        />

        {/* Multi-Tab Visualization Panels (Histogram, Trend vs 2θ, Microstructure, Anisotropy) */}
        {results.length > 0 && validResults.length > 0 && (
          <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors">
            {/* View Selector Header */}
            <div className="p-5 bg-slate-50/70 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-500/10 rounded-lg border border-indigo-200 dark:border-indigo-500/30 shrink-0">
                  <BarChart2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">
                    Crystallite Visualizer &amp; Multi-Solver Diagnostics
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    Full XRD Pattern · Monshi-Scherrer · Forward Simulator · Anisotropic Facet Polar
                  </p>
                </div>
              </div>

              {/* Tab Selector Buttons */}
              <div className="flex flex-wrap items-center bg-slate-200/70 dark:bg-slate-950 p-1 rounded-lg border border-slate-200 dark:border-slate-800 gap-1">
                {[
                  { id: 'diffractogram', label: 'Full XRD Pattern', icon: Layers },
                  { id: 'monshi', label: 'Monshi-Scherrer', icon: Activity },
                  { id: 'nano_sim', label: 'Nano Simulator', icon: Atom },
                  { id: 'histogram', label: 'Distribution & PDF', icon: BarChart2 },
                  { id: 'trend', label: 'Size vs 2θ', icon: TrendingUp },
                  { id: 'microstructure', label: 'Dislocation & SSA', icon: Zap },
                  { id: 'anisotropy', label: 'Anisotropic (hkl)', icon: Compass },
                  { id: 'models', label: 'Model Sensitivity', icon: ArrowRightLeft },
                  { id: 'simulator', label: 'Single-Peak Profile', icon: Sliders },
                  { id: 'advisor', label: 'AI Advisor', icon: Sparkles }
                ].map(tab => {
                  const Icon = tab.icon;
                  const isActive = chartViewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setChartViewMode(tab.id as any)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 sm:p-6">

            {/* TAB 0: Full-Pattern Synthesized XRD Diffractogram Graphic */}
            {chartViewMode === 'diffractogram' && (() => {
              const minDeg = Math.max(10, Math.floor(Math.min(...validResults.map(r => r.twoTheta)) - 6));
              const maxDeg = Math.min(120, Math.ceil(Math.max(...validResults.map(r => r.twoTheta)) + 6));
              const maxInt = Math.max(...validResults.map(r => r.intensity || 100), 1);

              // Synthesize continuous full-pattern profile across [minDeg, maxDeg]
              const stepCount = 240;
              const stepDeg = (maxDeg - minDeg) / stepCount;
              const patternPoints = Array.from({ length: stepCount + 1 }, (_, i) => {
                const x = minDeg + i * stepDeg;
                let obsSum = 2.0; // subtle background baseline
                let instSum = 2.0;
                validResults.forEach(pk => {
                  const amp = ((pk.intensity || 100) / maxInt) * 100;
                  const wObs = Math.max(0.08, pk.fwhmObs);
                  const wInst = Math.max(0.04, instFwhm);
                  const dx = x - pk.twoTheta;
                  const hwhmObs = wObs / 2;
                  const hwhmInst = wInst / 2;
                  const pvObs = 0.5 * Math.exp(-Math.LN2 * Math.pow(dx / hwhmObs, 2)) + 0.5 / (1 + Math.pow(dx / hwhmObs, 2));
                  const pvInst = 0.5 * Math.exp(-Math.LN2 * Math.pow(dx / hwhmInst, 2)) + 0.5 / (1 + Math.pow(dx / hwhmInst, 2));
                  obsSum += amp * pvObs;
                  instSum += amp * 0.82 * pvInst;
                });
                return {
                  twoTheta: parseFloat(x.toFixed(2)),
                  observedProfile: parseFloat(Math.min(115, obsSum).toFixed(2)),
                  instrumentalBaseline: parseFloat(Math.min(115, instSum).toFixed(2))
                };
              });

              return (
                <div className="space-y-4 animate-in fade-in duration-300">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    <span>
                      Synthesized Multi-Peak Powder Diffractogram (<strong className="text-amber-700 dark:text-amber-400">λ = {wavelength.toFixed(4)} Å</strong>)
                    </span>
                    <span>
                      Mean Coherent Domain: <strong className="text-emerald-700 dark:text-emerald-400">{avgSize.toFixed(2)} nm</strong> · {validResults.length} Bragg Reflections
                    </span>
                  </div>

                  <div className="h-68 w-full bg-[#060A13] rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={patternPoints} margin={{ top: 18, right: 15, left: -20, bottom: 15 }}>
                        <defs>
                          <linearGradient id="fullXrdObsGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.42} />
                            <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                        <XAxis
                          dataKey="twoTheta"
                          type="number"
                          domain={[minDeg, maxDeg]}
                          tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'monospace' }}
                          unit="°"
                          label={{ value: 'Diffraction Angle 2θ [°]', position: 'insideBottom', offset: -8, fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                        />
                        <YAxis
                          domain={[0, 118]}
                          tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'monospace' }}
                          label={{ value: 'Rel. Intensity [a.u.]', angle: -90, position: 'insideLeft', offset: 15, fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                        />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#090d16', borderColor: '#334155', borderRadius: '10px', fontSize: '11px', fontFamily: 'monospace', color: '#f8fafc' }}
                          formatter={(val: any, name: string) => [
                            `${Number(val).toFixed(1)} a.u.`,
                            name === 'observedProfile' ? 'Broadened Sample Profile I_obs(2θ)' : 'Instrumental Baseline I_inst(2θ)'
                          ]}
                          labelFormatter={(l) => `2θ = ${Number(l).toFixed(2)}°`}
                        />
                        <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                        {validResults.map((pk, idx) => (
                          <ReferenceLine
                            key={idx}
                            x={parseFloat(pk.twoTheta.toFixed(2))}
                            stroke="rgba(99, 102, 241, 0.4)"
                            strokeDasharray="2 2"
                            label={{
                              value: pk.hkl ? `(${pk.hkl.join('')})` : `#${idx + 1}`,
                              position: 'top',
                              fill: '#a5b4fc',
                              fontSize: 9,
                              fontFamily: 'monospace'
                            }}
                          />
                        ))}
                        <Area
                          type="monotone"
                          dataKey="observedProfile"
                          name="observedProfile"
                          stroke="#f59e0b"
                          strokeWidth={2}
                          fill="url(#fullXrdObsGrad)"
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="instrumentalBaseline"
                          name="instrumentalBaseline"
                          stroke="#38bdf8"
                          strokeWidth={1.3}
                          strokeDasharray="3 3"
                          dot={false}
                          isAnimationActive={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Interactive Reflection Probe Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                    {validResults.map((pk, idx) => {
                      const realIdx = results.indexOf(pk);
                      const isActiveProbe = realIdx === selectedMathPeakIdx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedMathPeakIdx(realIdx >= 0 ? realIdx : idx)}
                          className={`text-left rounded-lg p-2.5 font-mono tabular-nums transition-colors cursor-pointer border ${
                            isActiveProbe
                              ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500/60'
                              : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800 hover:border-amber-500/40'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                              {pk.hkl ? `(${pk.hkl.join('')})` : `Peak #${idx + 1}`}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">{pk.twoTheta.toFixed(2)}°</span>
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-amber-400 mt-1">
                            {pk.sizeNm.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">nm</span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                            β_s {pk.betaCorrected.toFixed(3)}° · I={pk.intensity ?? 100}%
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* TAB 1: Size Distribution with Fitted Log-Normal PDF */}
            {chartViewMode === 'histogram' && (
              <div className="space-y-3 animate-in fade-in duration-300">
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                  <span>Log-Normal Median: <strong className="text-indigo-400">{geometricMean.toFixed(1)} nm</strong> (σ_g = {geometricStdDev.toFixed(2)})</span>
                  <span>Spread: <strong className="text-amber-400">±{stats.stdDev.toFixed(1)} nm</strong> ({stats.relDispersion.toFixed(1)}%)</span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={histogramData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis 
                        dataKey="center" 
                        tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }}
                        tickLine={{ stroke: '#334155' }}
                        axisLine={{ stroke: '#334155' }}
                        label={{ value: 'Crystallite Size [nm]', position: 'insideBottom', offset: -10, fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <YAxis 
                        allowDecimals={false}
                        tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }}
                        tickLine={{ stroke: '#334155' }}
                        axisLine={{ stroke: '#334155' }}
                        label={{ value: 'Peak Count / Frequency', angle: -90, position: 'insideLeft', offset: 15, fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <Tooltip 
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload;
                            return (
                              <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-xl text-xs font-mono">
                                <p className="text-slate-400 uppercase font-bold text-[9px] mb-1">Range: {data.name}</p>
                                <p className="text-indigo-400 font-bold">Observed Count: {data.count} Peaks</p>
                                <p className="text-amber-400">Fitted Log-Normal PDF: {data.fittedPdf}</p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 'bold' }} />
                      <Bar name="Observed Peak Count" dataKey="count" fill="rgba(99, 102, 241, 0.85)" radius={[4, 4, 0, 0]} />
                      <Line name="Log-Normal Fit Curve" type="monotone" dataKey="fittedPdf" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3, fill: '#f59e0b' }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* TAB 2: Crystallite Size vs 2θ Bragg Angle */}
            {chartViewMode === 'trend' && (
              <div className="space-y-3 animate-in fade-in duration-300">
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                  <span>Instrumental Decoupling Threshold (<strong className="text-rose-400">dashed red line</strong>)</span>
                  <span>Scherrer Size Points vs 2θ</span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={sizeTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis 
                        dataKey="twoTheta" 
                        tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }}
                        unit="°"
                        label={{ value: 'Diffraction Angle 2θ [°]', position: 'insideBottom', offset: -10, fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <YAxis 
                        tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }}
                        label={{ value: 'Size [nm]', angle: -90, position: 'insideLeft', offset: 15, fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <Tooltip 
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const d = payload[0].payload;
                            return (
                              <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-xl text-xs font-mono space-y-1">
                                <p className="text-white font-bold">{d.label}</p>
                                <p className="text-amber-400 font-bold">Crystallite Size: {d.sizeNm} nm</p>
                                <p className="text-slate-400">Observed FWHM: {d.fwhmObs}°</p>
                                <p className="text-indigo-400">d-Spacing: {d.dSpacing} Å ({d.planes} planes)</p>
                                <p className="text-rose-400">Inst. Limit: {d.instLimitNm} nm</p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 'bold' }} />
                      <Line name="Crystallite Size [nm]" type="monotone" dataKey="sizeNm" stroke="#10b981" strokeWidth={2.5} dot={{ r: 5, fill: '#10b981' }} />
                      <Line name="Inst. Resolution Limit [nm]" type="monotone" dataKey="instLimitNm" stroke="#f43f5e" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* TAB 3: Microstructural Dislocation & Surface Area */}
            {chartViewMode === 'microstructure' && (
              <div className="space-y-3 animate-in fade-in duration-300">
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                  <span>Dislocation Density δ (lines/m²) & Specific Surface Area (m²/g)</span>
                  <span>Density: <strong>{materialDensity} g/cm³</strong></span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={sizeTrendData} margin={{ top: 10, right: 20, left: -20, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis 
                        dataKey="twoTheta" 
                        tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }}
                        unit="°"
                        label={{ value: '2θ [°]', position: 'insideBottom', offset: -10, fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <YAxis 
                        yAxisId="left"
                        tick={{ fill: '#f59e0b', fontSize: 10, fontFamily: 'monospace' }}
                        label={{ value: 'Dislocation δ [10¹⁴ m⁻²]', angle: -90, position: 'insideLeft', offset: 15, fill: '#f59e0b', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <YAxis 
                        yAxisId="right"
                        orientation="right"
                        tick={{ fill: '#06b6d4', fontSize: 10, fontFamily: 'monospace' }}
                        label={{ value: 'SSA [m²/g]', angle: 90, position: 'insideRight', offset: 15, fill: '#06b6d4', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <Tooltip 
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const d = payload[0].payload;
                            return (
                              <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-xl text-xs font-mono space-y-1">
                                <p className="text-white font-bold">{d.label}</p>
                                <p className="text-amber-400 font-bold">Dislocation (δ): {d.dislocation} × 10¹⁴ m⁻²</p>
                                <p className="text-cyan-400 font-bold">Specific Surface Area: {d.ssa} m²/g</p>
                                <p className="text-emerald-400">Coherent Planes: ~{d.planes}</p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 'bold' }} />
                      <Bar yAxisId="left" name="Dislocation δ [10¹⁴ m⁻²]" dataKey="dislocation" fill="rgba(245, 158, 11, 0.8)" radius={[4, 4, 0, 0]} />
                      <Line yAxisId="right" name="Specific Surface Area [m²/g]" type="monotone" dataKey="ssa" stroke="#06b6d4" strokeWidth={2.5} dot={{ r: 4, fill: '#06b6d4' }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* TAB 4: Anisotropic (hkl) Facet Breakdown */}
            {chartViewMode === 'anisotropy' && (
              <div className="space-y-3 animate-in fade-in duration-300">
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                  <span>Crystallite Size by Lattice Direction (D_hkl)</span>
                  <span>Anisotropy Index: <strong className="text-purple-400">{stats.anisotropyIndex.toFixed(2)}</strong></span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={anisotropyData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold' }}
                        label={{ value: 'Lattice Facet / Reflection', position: 'insideBottom', offset: -10, fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <YAxis 
                        tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'monospace' }}
                        label={{ value: 'D_hkl [nm]', angle: -90, position: 'insideLeft', offset: 15, fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <Tooltip 
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const d = payload[0].payload;
                            return (
                              <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-xl text-xs font-mono space-y-1">
                                <p className="text-white font-bold">{d.name} @ {d.twoTheta}°</p>
                                <p className="text-purple-400 font-bold">Directional Size: {d.size} nm</p>
                                <p className="text-slate-400">d-Spacing: {d.dSpacing} Å ({d.planes} planes)</p>
                                <p className={d.relDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                  Deviation from Mean: {d.relDiff > 0 ? `+${d.relDiff}` : d.relDiff}%
                                </p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <ReferenceLine y={avgSize} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: `Mean: ${avgSize.toFixed(1)}nm`, fill: '#f59e0b', fontSize: 10 }} />
                      <Bar dataKey="size" fill="rgba(168, 85, 247, 0.85)" radius={[4, 4, 0, 0]}>
                        {anisotropyData.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={entry.size >= avgSize ? 'rgba(168, 85, 247, 0.9)' : 'rgba(99, 102, 241, 0.9)'} 
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* TAB 5: Cross-Model Sensitivity Comparison */}
            {chartViewMode === 'models' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <ScherrerModelComparison results={results} activeModel={broadeningModel} />
              </motion.div>
            )}

            {/* TAB 6: Monshi-Scherrer Linearization (Full OLS / WLS / Huber Regression Engine) */}
            {chartViewMode === 'monshi' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <MonshiScherrerLinearView
                  results={results}
                  wavelength={wavelength}
                  kFactor={constantK}
                  instFwhm={instFwhm}
                  broadeningModel={broadeningModel}
                  useCaglioti={useCaglioti}
                  caglioti={caglioti}
                  pseudoVoigtEta={pseudoVoigtEta}
                  zeroShiftDeg={zeroShiftDeg}
                  kAlpha2Correction={kAlpha2Correction}
                  onTogglePeakExclusion={handleTogglePeakExclusion}
                  onAutoPruneOutliers={handleAutoPruneOutliers}
                />
              </motion.div>
            )}

            {/* TAB 6B: Nano-Crystallite & Whole-Pattern Forward Simulator (Merged from XRD Nano) */}
            {chartViewMode === 'nano_sim' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <NanoCrystalliteSimulatorView
                  wavelength={wavelength}
                  kFactor={constantK}
                  instFwhm={instFwhm}
                  onApplySimulatedPeaks={(simPeaks, label) => {
                    handlePeaksTableChange(simPeaks);
                    setSelectedMaterial(label);
                    setChartViewMode('diffractogram');
                  }}
                />
              </motion.div>
            )}

            {/* TAB 7: Interactive Peak Deconvolution Visualizer Simulator */}
            {chartViewMode === 'simulator' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <ScherrerDeconvolutionVisualizer 
                  wavelength={wavelength} 
                  kFactor={constantK} 
                  currentInstFwhm={instFwhm}
                  results={results}
                />
              </motion.div>
            )}

            {/* TAB 8: AI Crystallographic Sizing Advisor */}
            {chartViewMode === 'advisor' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <ScherrerAdvisorView
                  materialName={selectedMaterial}
                  wavelength={wavelength}
                  shapeFactorK={constantK}
                  kLabel={selectedKType}
                  broadeningModel={broadeningModel}
                  breadthType={breadthType}
                  meanSizeNm={avgSize}
                  stats={stats}
                  anisotropicFacets={anisotropyData.map(d => ({ hkl: d.name, twoTheta: d.twoTheta, sizeNm: d.size }))}
                  whStrainTriage={whStrainTriage}
                  modelComparisonSummary={modelComparisonSummary}
                  results={results}
                />
              </motion.div>
            )}
            </div>
          </div>
        )}

        {/* Morphology Visualizer & WH Strain Triage Card */}
        {results.length > 0 && validResults.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* Morphological 3D Visualizer */}
            <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col min-h-[340px] overflow-hidden transition-colors">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Atom className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <span>3D Crystallite Morphology</span>
                </h3>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {selectedKType} · K = {constantK}
                </span>
              </div>
              <div className="flex-1 w-full rounded-xl overflow-hidden">
                <MorphologyVisualizer
                  kType={selectedKType}
                  sizeNm={avgSize}
                  constantK={constantK}
                  dSpacing={validResults[0]?.dSpacing || 3.135}
                />
              </div>
            </div>

            {/* Williamson-Hall Strain Triage Assessment with Live Regression Plot */}
            <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors">
              <div className="space-y-3">
                <div className="flex justify-between items-center gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className={`w-4 h-4 ${whStrainTriage.slope > 0.0002 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Williamson–Hall Strain Triage
                    </h3>
                  </div>
                  <span className={`text-xs font-mono font-semibold tabular-nums ${
                    whStrainTriage.slope > 0.0002
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}>
                    {whStrainTriage.slope > 0.0002 ? '▲ Strain Present' : '● Size-Dominated'} · R² = {whStrainTriage.rSquared.toFixed(2)}
                  </span>
                </div>

                {/* Live 4 sin θ vs β cos θ Regression Scatter SVG */}
                <WilliamsonHallTriageMiniPlot
                  validResults={validResults}
                  slope={whStrainTriage.slope}
                  rSquared={whStrainTriage.rSquared}
                />

                {whStrainTriage.slope > 0.0002 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Lattice microstrain detected (<span className="font-mono text-rose-600 dark:text-rose-400 font-semibold">ε ≈ {(whStrainTriage.slope * 100).toPrecision(2)}%</span>). Classical Scherrer may underestimate true domain size because strain broadens high-2θ reflections.
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Microstrain slope is negligible (<span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">ε &lt; 0.02%</span>). The pure finite-size Scherrer assumption holds with high physical validity.
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {whStrainTriage.slope > 0.0002 ? 'Recommended: W-H / Size-Strain Plot' : 'Verified against W-H slope'}
                </span>
                <button
                  type="button"
                  onClick={handleTransferToWilliamsonHall}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-cyan-500/20 dark:hover:bg-cyan-500/30 text-white dark:text-cyan-300 border border-slate-900 dark:border-cyan-500/40 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{transferredToWH ? 'Staged for W-H' : 'Send to Williamson-Hall'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Python Exporter */}
        {results.length > 0 && (
          <PythonCodeExporter 
            methodName="Scherrer Particle Sizing"
            parameters={{
              wavelength: Number(wavelength),
              twoTheta: results.map(r => r.twoTheta),
              beta: results.map(r => r.fwhmObs),
              shapeFactor: Number(constantK)
            }}
          />
        )}

        {/* Detailed Analytical Databank Table */}
        <div className="bg-white dark:bg-[#0B0F19] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col flex-1 min-h-[340px] transition-colors">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30">
                <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">
                  Analytical Databank
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Peak-by-peak resolution &amp; microstructure · click any row to focus optical probe
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {results.some(r => r.error) && (
                <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Boundary Overflow</span>
                </div>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={results.length === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium rounded-lg transition-colors border border-slate-200 dark:border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto overflow-y-auto flex-1 custom-scrollbar">
            {results.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-slate-500 p-8 text-center bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl m-5 border-dashed">
                <Ruler className="w-7 h-7 text-slate-400 dark:text-slate-600 mb-2.5" />
                <p className="text-xs font-medium">Input diffraction peaks on the left to compute Scherrer metrology</p>
              </div>
            ) : (
              <table className="w-full text-left text-slate-700 dark:text-slate-300 border-collapse text-xs">
                <thead className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/90 sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">2θ [deg]</th>
                    <th scope="col" className="px-3 py-3 whitespace-nowrap">(hkl)</th>
                    <th scope="col" className="px-3 py-3 whitespace-nowrap">K_hkl</th>
                    <th scope="col" className="px-3 py-3 whitespace-nowrap">d-Spacing</th>
                    <th scope="col" className="px-3 py-3 whitespace-nowrap">β_obs [°]</th>
                    <th scope="col" className="px-3 py-3 whitespace-nowrap">β_phys [°]</th>
                    <th scope="col" className="px-3 py-3 whitespace-nowrap">δ [10¹⁴ m⁻²]</th>
                    <th scope="col" className="px-3 py-3 whitespace-nowrap">App. ε</th>
                    <th scope="col" className="px-3 py-3 whitespace-nowrap">SSA [m²/g]</th>
                    <th scope="col" className="px-4 py-3 text-right whitespace-nowrap text-amber-700 dark:text-amber-400">Size D [nm]</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono tabular-nums">
                  {(() => {
                    const maxRowSize = Math.max(...results.map(r => r.sizeNm || 0), 1);
                    return results.map((row, index) => {
                      const isSelectedRow = index === selectedMathPeakIdx;
                      const barPct = row.sizeNm > 0 ? Math.max(6, Math.min(100, (row.sizeNm / maxRowSize) * 100)) : 0;
                      return (
                        <tr
                          key={`${row.twoTheta}-${index}`}
                          onClick={() => !row.error && setSelectedMathPeakIdx(index)}
                          className={`transition-colors cursor-pointer ${
                            isSelectedRow
                              ? 'bg-amber-50/80 dark:bg-amber-500/10'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                          }`}
                        >
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">{row.twoTheta.toFixed(precision)}°</td>
                          <td className="px-3 py-3 font-semibold text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
                            {row.hkl ? `(${row.hkl.join('')})` : <span className="text-slate-400">—</span>}
                          </td>
                          <td className="px-3 py-3 text-amber-700 dark:text-amber-300/90 whitespace-nowrap">
                            {(row.effectiveK ?? constantK).toFixed(3)}
                          </td>
                          <td className="px-3 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.dSpacing ? `${row.dSpacing.toFixed(3)} Å` : <span className="text-slate-400">—</span>}
                          </td>
                          <td className="px-3 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">{row.fwhmObs.toFixed(precision)}°</td>
                          <td className="px-3 py-3 text-slate-800 dark:text-slate-200 font-semibold whitespace-nowrap">
                            <div>{row.betaCorrected.toFixed(precision)}°</div>
                            {row.kAlpha2BroadeningDeg !== undefined && row.kAlpha2BroadeningDeg > 0 && (
                              <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-normal">-Kα₂ {row.kAlpha2BroadeningDeg.toFixed(4)}°</div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-amber-800 dark:text-amber-300 whitespace-nowrap">
                            <div>{row.dislocationDensity10_14 ? `${row.dislocationDensity10_14.toFixed(2)}` : '—'}</div>
                            {row.dislocationDensityWilliamsonSmallman && (
                              <div className="text-[10px] text-slate-500 font-normal">WS {row.dislocationDensityWilliamsonSmallman.toFixed(2)}</div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-rose-700 dark:text-rose-300 whitespace-nowrap">
                            {row.apparentStrainPercent !== undefined ? `${row.apparentStrainPercent.toFixed(3)}%` : '—'}
                          </td>
                          <td className="px-3 py-3 text-cyan-700 dark:text-cyan-300 whitespace-nowrap">
                            {row.specificSurfaceAreaM2g ? `${row.specificSurfaceAreaM2g.toFixed(1)}` : <span className="text-slate-400">—</span>}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {row.error ? (
                              <span className="text-rose-700 dark:text-rose-400 text-[11px] font-semibold">
                                ▲ Limit Exceeded
                              </span>
                            ) : (
                              <div className="inline-flex flex-col items-end gap-1 min-w-[78px]">
                                <span className="text-slate-900 dark:text-amber-400 font-bold text-xs">
                                  {row.sizeNm.toFixed(precision)} nm
                                </span>
                                <div className="w-16 h-1 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                                  <div className="h-full bg-amber-500 rounded-full" style={{ width: `${barPct}%` }} />
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Mathematical Derivation Modal with Finite-Lattice Simulator */}
      <AnimatePresence>
        {isDerivationModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[86vh] flex flex-col shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/70 dark:bg-slate-950/60">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-blue-600 dark:text-sky-400">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      Scherrer Equation — Kinematical Derivation &amp; Interference Proof
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Paul Scherrer (1918) finite-lattice boundary derivation with interactive Laue interference simulator
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDerivationModalOpen(false)}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close derivation proof"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Content - Scrollable */}
              <div className="p-6 overflow-y-auto space-y-7 text-slate-700 dark:text-slate-300 text-sm leading-relaxed custom-scrollbar">
                {/* Intro Prose */}
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  The Scherrer relation links the coherent scattering domain thickness (<MathFormula tex="D" />) of sub-micrometer crystallites to the intrinsic angular broadening (<MathFormula tex="\beta" />) of a Bragg diffraction reflection. Below is the first-principles kinematical derivation from destructive interference boundaries.
                </p>

                {/* Interactive Wave Interference Simulator */}
                <div className="bg-slate-50/70 dark:bg-slate-950/80 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                        Interactive Finite-Lattice Laue Interference Simulator
                      </h4>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      <span>
                        <MathFormula tex="D = N d" /> = <strong className="text-slate-900 dark:text-white">{(simPlaneCount * simDSpacing / 10).toFixed(2)} nm</strong>
                      </span>
                      <span className="text-slate-400">({simPlaneCount} planes × {simDSpacing} Å)</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="flex justify-between mb-1 text-slate-600 dark:text-slate-400 font-medium">
                        <span>Coherent Plane Count (<MathFormula tex="N" />)</span>
                        <span className="text-slate-900 dark:text-sky-300 font-mono tabular-nums font-semibold">{simPlaneCount} planes</span>
                      </div>
                      <input
                        type="range"
                        min="5"
                        max="80"
                        value={simPlaneCount}
                        onChange={(e) => setSimPlaneCount(parseInt(e.target.value, 10))}
                        className="w-full accent-blue-600 dark:accent-sky-400 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between mb-1 text-slate-600 dark:text-slate-400 font-medium">
                        <span>Interplanar Spacing (<MathFormula tex="d" />)</span>
                        <span className="text-slate-900 dark:text-emerald-300 font-mono tabular-nums font-semibold">{simDSpacing.toFixed(3)} Å</span>
                      </div>
                      <input
                        type="range"
                        min="1.0"
                        max="5.0"
                        step="0.05"
                        value={simDSpacing}
                        onChange={(e) => setSimDSpacing(parseFloat(e.target.value))}
                        className="w-full accent-emerald-600 dark:accent-emerald-400 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Simulated Profile Chart */}
                  <div className="h-44 w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={simDiffractionProfile.points} margin={{ top: 5, right: 10, left: -25, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                        <XAxis dataKey="twoTheta" tick={{ fill: '#64748b', fontSize: 10 }} unit="°" />
                        <YAxis tick={{ fill: '#64748b', fontSize: 10 }} domain={[0, 105]} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '11px', color: '#fff' }}
                          formatter={(val: any) => [`${val}%`, 'Intensity']}
                          labelFormatter={(l) => `2θ = ${l}°`}
                        />
                        <Area type="monotone" dataKey="intensity" fill="#0284c7" stroke="#0284c7" fillOpacity={0.18} strokeWidth={2} isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 text-center font-mono tabular-nums">
                    Predicted Scherrer FWHM for <MathFormula tex={`N = ${simPlaneCount}`} />:{' '}
                    <strong className="text-slate-900 dark:text-white">β ≈ {simDiffractionProfile.expectedFwhm}°</strong> — reducing coherent planes broadens the Bragg maximum inversely.
                  </p>
                </div>

                {/* Section 1: Physical Setup */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    01. Finite Coherent Domain &amp; Bragg Resonance
                  </h3>
                  <p>
                    Consider a coherent crystalline domain of thickness <MathFormula tex="D" /> consisting of <MathFormula tex="N" /> parallel lattice planes separated by interplanar spacing <MathFormula tex="d" />:
                  </p>
                  <EquationPlate tex="D = N\,d, \qquad 2d\sin\theta_0 = \lambda" label="Domain Thickness & First-Order Bragg Condition" eqNumber="(1)" />
                </div>

                {/* Section 2: Destructive Boundaries */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    02. First Zero-Intensity Interference Boundaries
                  </h3>
                  <p>
                    For an ideal infinite crystal, diffraction collapses to a Dirac delta at <MathFormula tex="\theta_0" />. For a finite stack of <MathFormula tex="N" /> planes, intensity first vanishes at adjacent angles <MathFormula tex="\theta_1" /> and <MathFormula tex="\theta_2" /> where rays scattered by the top and bottom halves of the crystal differ in optical path by one full wavelength <MathFormula tex="\pm\lambda" />:
                  </p>
                  <EquationPlate
                    tex={`\\begin{aligned}
2Nd\\sin\\theta_1 &= (N + 1)\\lambda \\\\[4pt]
2Nd\\sin\\theta_2 &= (N - 1)\\lambda
\\end{aligned}`}
                    label="Upper & Lower Destructive Boundaries"
                    eqNumber="(2)"
                  />
                </div>

                {/* Section 3: Trigonometric Reduction */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    03. Path-Difference Subtraction &amp; Small-Angle Linearization
                  </h3>
                  <p>
                    Subtracting the lower boundary condition from the upper condition eliminates <MathFormula tex="N\lambda" />:
                  </p>
                  <EquationPlate
                    tex="Nd\left(\sin\theta_1 - \sin\theta_2\right) = \lambda"
                    label="Reduced Path-Difference Identity"
                    eqNumber="(3)"
                  />
                  <p>
                    Applying the sum-to-product trigonometric identity with <MathFormula tex="\tfrac{1}{2}(\theta_1 + \theta_2) = \theta_0" /> and half-width <MathFormula tex="\Delta\theta = \tfrac{1}{2}(\theta_1 - \theta_2)" />, then linearizing <MathFormula tex="\sin(\Delta\theta) \approx \Delta\theta" /> for narrow peaks:
                  </p>
                  <EquationPlate
                    tex={`\\begin{aligned}
\\sin\\theta_1 - \\sin\\theta_2 &= 2\\cos\\!\\left(\\frac{\\theta_1 + \\theta_2}{2}\\right)\\sin\\!\\left(\\frac{\\theta_1 - \\theta_2}{2}\\right) \\\\[4pt]
&= 2\\cos\\theta_0\\sin(\\Delta\\theta) \\approx 2\\,\\Delta\\theta\\cos\\theta_0
\\end{aligned}`}
                    label="Trigonometric Linearization"
                    eqNumber="(4)"
                  />
                </div>

                {/* Section 4: Master Equation */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    04. Master Scherrer Equation &amp; Crystallite Shape Factor (<MathFormula tex="K" />)
                  </h3>
                  <p>
                    Substituting <MathFormula tex="D = N\,d" /> and relating the full width at half maximum <MathFormula tex="\beta \approx 2\Delta\theta" /> (in radians) via the dimensionless crystallite morphology constant <MathFormula tex="K" /> (typically <MathFormula tex="0.89\text{--}0.94" /> for FWHM, <MathFormula tex="1.00" /> for integral breadth) yields the governing Scherrer equation:
                  </p>
                  <EquationPlate
                    tex="D_{hkl} = \frac{K_{hkl}\,\lambda}{\beta_{\mathrm{sample}}\,\cos\theta}"
                    label="Master Scherrer Sizing Law"
                    dimension="[L] · nm"
                    eqNumber="(5)"
                    emphasis="result"
                    legend={[
                      { symbol: 'D_hkl', meaning: 'Coherent domain size (nm)' },
                      { symbol: 'K_hkl', meaning: 'Shape factor' },
                      { symbol: 'λ', meaning: 'X-ray wavelength (nm)' },
                      { symbol: 'β_sample', meaning: 'Intrinsic FWHM (rad)' },
                      { symbol: 'θ', meaning: 'Bragg angle (rad)' },
                    ]}
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsDerivationModalOpen(false)}
                  className="px-4 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-xs font-medium text-white rounded-lg transition-colors cursor-pointer"
                >
                  Close Derivation
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
