import React, { useState, useEffect, useRef, useMemo, useId } from 'react';
import { useCustomMaterialApply } from './CustomMaterialContext';
import { useSettings, convertLength, convertToAngstrom } from './SettingsContext';
import { isDarkTheme } from '../utils/themeSystem';
import {
  parseIBAdvancedInput,
  calculateIBAdvanced,
  calculateIntegralBreadth,
  synthesizeIBPeakProfile,
  computeDeKeijserVoigtFractions,
  computeLangfordVoigtBreadth,
  computeErfcx,
  IB_PHI_CAUCHY,
  IB_PHI_GAUSS,
  IBSeparationMethodKey,
  IBDecouplingMethodKey,
  XRAY_WAVELENGTHS
} from '../utils/physics';
import { IBAdvancedResult, IBRegressionMethodKey } from '../types';
import { ScientificMathControl } from './ScientificMathControl';
import { PythonCodeExporter } from './PythonCodeExporter';
import { MathFormula } from './common/MathFormula';
import Markdown from 'react-markdown';
import 'katex/dist/katex.min.css';
import { IBCadSchematic } from './integral_breadth/IBCadSchematic';
import {
  IBWorkstationEmblem,
  IBHeaderVoigtStrip,
  KpiIBDomainPolydispersityBar,
  KpiIBVoigtStrainGauge,
  KpiIBStressEnergyMeter,
  KpiIBDislocationField,
  KpiIBFitQualityDial,
  IBModelMatrixCompareStrip,
  IBContinuumTensorGraphic,
} from './integral_breadth/IBStudioGraphics';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Scatter,
  Legend,
  Area,
  BarChart,
  Bar,
  Cell,
  ReferenceLine
} from 'recharts';
import { 
  RefreshCw, 
  Trash2, 
  Settings2, 
  TrendingUp, 
  ChevronDown, 
  Zap, 
  Download, 
  Database, 
  Activity, 
  Layers, 
  CheckCircle, 
  FlaskConical, 
  Loader2, 
  Box,
  Sparkles,
  Copy,
  Cpu,
  BarChart2,
  Sliders,
  Check,
  Eye,
  EyeOff,
  BookOpen,
  GitCompare,
  Atom,
  FileSpreadsheet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { IBAdvancedPeakDataManager } from './integral_breadth/IBAdvancedPeakDataManager';

const MATERIAL_PRESETS = [
  { 
    label: 'Silicon (Si) NIST 640', 
    data: "28.44, 147.4, 1200, 1 1 1\n47.30, 146.3, 1100, 2 2 0\n56.12, 139.0, 1000, 3 1 1\n69.13, 134.4, 900, 4 0 0\n76.38, 132.8, 850, 3 3 1",
    desc: 'SRM 640f Reference (Dv ≈ 142 nm, ε ≈ 0.015%)',
    youngsModulus: 130,
    density: 2.33,
    burgersVectorNm: 0.384
  },
  { 
    label: 'Cerium Oxide (CeO2)', 
    data: "28.55, 442.2, 1200, 1 1 1\n33.08, 423.2, 1100, 2 0 0\n47.48, 442.4, 1000, 2 2 0\n56.33, 459.3, 950, 3 1 1\n59.08, 447.7, 900, 2 2 2",
    desc: 'Nanocrystalline Ceria (Dv ≈ 38.5 nm, ε ≈ 0.140%)',
    youngsModulus: 220,
    density: 7.22,
    burgersVectorNm: 0.383
  },
  { 
    label: 'Titanium Dioxide (Anatase)', 
    data: "25.28, 597.0, 1150, 1 0 1\n37.80, 592.6, 1020, 0 0 4\n48.05, 626.8, 980, 2 0 0\n53.89, 622.7, 920, 1 0 5\n55.06, 609.5, 890, 2 1 1\n62.69, 621.8, 840, 2 0 4",
    desc: 'Tetragonal Anatase (Dv ≈ 24.2 nm, ε ≈ 0.185%)',
    youngsModulus: 178,
    density: 3.89,
    burgersVectorNm: 0.378
  },
  { 
    label: 'Zinc Oxide (ZnO)', 
    data: "31.77, 387.1, 1200, 1 0 0\n34.42, 380.3, 1150, 0 0 2\n36.25, 420.5, 1250, 1 0 1\n47.54, 392.9, 1050, 1 0 2\n56.60, 400.7, 980, 1 1 0\n62.86, 405.2, 930, 1 0 3",
    desc: 'Wurtzite Nanorods (Dv ≈ 46.5 nm, ε ≈ 0.115%)',
    youngsModulus: 140,
    density: 5.61,
    burgersVectorNm: 0.325
  },
  { 
    label: 'Aluminum (Al)', 
    data: "38.47, 244.2, 1100, 1 1 1\n44.72, 245.8, 1050, 2 0 0\n65.10, 279.6, 1000, 2 2 0\n78.23, 301.2, 950, 3 1 1",
    desc: 'Annealed FCC Powder (Dv ≈ 78.0 nm, ε ≈ 0.065%)',
    youngsModulus: 70,
    density: 2.70,
    burgersVectorNm: 0.286
  },
  { 
    label: 'Iron (Fe) Nanopowder', 
    data: "44.67, 829.1, 900, 1 1 0\n65.02, 970.9, 850, 2 0 0\n82.33, 1113.9, 800, 2 1 1",
    desc: 'Ball-Milled BCC Fe (Dv ≈ 16.8 nm, ε ≈ 0.320%)',
    youngsModulus: 211,
    density: 7.87,
    burgersVectorNm: 0.248
  },
  { 
    label: 'Stainless Steel 316L', 
    data: "43.60, 451.9, 1000, 1 1 1\n50.80, 474.2, 950, 2 0 0\n74.70, 588.2, 850, 2 2 0\n90.70, 690.0, 800, 3 1 1\n95.90, 698.8, 750, 2 2 2",
    desc: 'Cold-Rolled Austenitic SS (Dv ≈ 54.0 nm, ε ≈ 0.245%)',
    youngsModulus: 193,
    density: 7.98,
    burgersVectorNm: 0.254
  }
];

const K_FACTORS = [
  { label: 'Integral Breadth', value: 1.0, desc: 'Exact factor when using Integral Breadth (Recommended)', icon: '∫' },
  { label: 'Standard Average', value: 0.9, desc: 'General approximation for unknown morphologies', icon: '⚡' },
  { label: 'Spherical', value: 0.94, desc: 'Optimized for isotropic spherical particles', icon: '⚪' },
  { label: 'Cubic {100}', value: 0.943, desc: 'Exact factor for cubic crystallites with {100} facets', icon: '⬜' },
  { label: 'Cubic {111}', value: 0.84, desc: 'Calculated for cubic shapes with {111} orientation', icon: '🧊' },
  { label: 'Octahedral', value: 0.94, desc: 'Common for spinel/diamond structured materials', icon: '◇' },
  { label: 'Platelets/Disks', value: 0.89, desc: 'Low aspect ratio plate-like grains', icon: '▤' },
  { label: 'Nanowires/Rods', value: 1.1, desc: 'Calculated for high-anisotropy 1D structures', icon: '┃' },
  { label: 'Custom', value: 0, desc: 'User-defined dimensionless shape factor', icon: '✎' }
];

export interface IntegralBreadthAdvancedModuleProps {
  initialViewMode?: 'fit' | 'voigtProfile' | 'modelMatrix';
}

export const IntegralBreadthAdvancedModule: React.FC<IntegralBreadthAdvancedModuleProps> = ({
  initialViewMode = 'fit'
}) => {
  const uid = useId().replace(/:/g, '');
  const { lengthUnit = 'Å', theme } = useSettings();
  const dark = isDarkTheme(theme);
  const chartGridColor = dark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const chartTickColor = dark ? '#94a3b8' : '#475569';
  const chartLabelColor = dark ? '#cbd5e1' : '#334155';
  const chartTooltipStyle: React.CSSProperties = {
    backgroundColor: dark ? '#060A13' : '#FFFFFF',
    borderColor: dark ? 'rgba(236,72,153,0.4)' : '#CBD5E1',
    color: dark ? '#F8FAFC' : '#0F172A',
    borderRadius: '10px',
    fontSize: '11px',
    fontFamily: 'monospace',
  };
  const [wavelength, setWavelength] = useState<number>(1.5406);
  const [constantK, setConstantK] = useState<number>(1.0);
  const [instBetaIB, setInstBetaIB] = useState<number>(0.05);
  const [instrumentalMode, setInstrumentalMode] = useState<'constant' | 'caglioti'>('constant');
  const [cagliotiU, setCagliotiU] = useState<number>(0.005);
  const [cagliotiV, setCagliotiV] = useState<number>(-0.002);
  const [cagliotiW, setCagliotiW] = useState<number>(0.015);
  
  // Size-strain deconvolution, separation & regression estimator state
  const [decouplingMethod, setDecouplingMethod] = useState<IBDecouplingMethodKey>('voigt_exact');
  const [separationMethod, setSeparationMethod] = useState<IBSeparationMethodKey>('udm');
  const [regressionMethod, setRegressionMethod] = useState<IBRegressionMethodKey>('wls_jacobian');
  const [youngsModulusGPa, setYoungsModulusGPa] = useState<number>(130);
  const [materialDensityGcm3, setMaterialDensityGcm3] = useState<number>(2.33);

  // Outlier exclusion indices
  const [excludedIndices, setExcludedIndices] = useState<number[]>([]);

  // Visualizer tab (includes merged Single-Line Voigt & Shape Factor φ Inspector from IntegralBreadthModule)
  const [activeChartTab, setActiveChartTab] = useState<
    'fit' | 'voigtProfile' | 'residuals' | 'apparentSizes' | 'elasticState' | 'modelMatrix' | 'advisor'
  >(initialViewMode);

  // Single-Line Voigt & Shape Factor φ Inspector state + Instrumental Profile Shape φ_inst
  const [selectedVoigtPeakIdx, setSelectedVoigtPeakIdx] = useState<number>(0);
  const [voigtShapePhi, setVoigtShapePhi] = useState<number>(0.76);
  const [instVoigtPhi, setInstVoigtPhi] = useState<number>(0.8226);

  // IB Adv Config section filter & calibration parameters
  const [configSection, setConfigSection] = useState<'all' | 'source' | 'optics' | 'models' | 'continuum'>('all');
  const [burgersVectorNm, setBurgersVectorNm] = useState<number>(0.384);
  const [transferNotice, setTransferNotice] = useState<string | null>(null);

  useEffect(() => {
    setActiveChartTab(initialViewMode);
  }, [initialViewMode]);

  // Input Data
  const [inputData, setInputData] = useState<string>(MATERIAL_PRESETS[0].data);
  const [result, setResult] = useState<IBAdvancedResult | null>(null);
  
  const [selectedMaterial, setSelectedMaterial] = useState<string>(MATERIAL_PRESETS[0].label);

  useCustomMaterialApply(['integral', 'integral_adv'], (mat) => {
    setWavelength(mat.wavelength || 1.5406);
    setSelectedMaterial(`${mat.name} (${mat.formula})`);
    setYoungsModulusGPa(mat.youngsModulusGPa || 150);
    setMaterialDensityGcm3(mat.density || 4.5);
    setExcludedIndices([]);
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
  const [isMaterialMenuOpen, setIsMaterialMenuOpen] = useState(false);
  const [selectedKType, setSelectedKType] = useState<string>('Integral Breadth');
  const [isKTypeMenuOpen, setIsKTypeMenuOpen] = useState(false);

  // AI smart load
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isThinking, setIsThinking] = useState<boolean>(false);
  const [copiedNotification, setCopiedNotification] = useState<boolean>(false);
  const [copiedSummaryNotification, setCopiedSummaryNotification] = useState<boolean>(false);

  // AI Advisor State
  const [isAdvisorLoading, setIsAdvisorLoading] = useState<boolean>(false);
  const [advisorReport, setAdvisorReport] = useState<string | null>(null);
  const [advisorError, setAdvisorError] = useState<string | null>(null);

  const matMenuRef = useRef<HTMLDivElement>(null);
  const kMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (matMenuRef.current && !matMenuRef.current.contains(event.target as Node)) {
        setIsMaterialMenuOpen(false);
      }
      if (kMenuRef.current && !kMenuRef.current.contains(event.target as Node)) {
        setIsKTypeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleReset = () => {
    setWavelength(1.5406);
    setConstantK(1.0);
    setSelectedKType('Integral Breadth');
    setInstBetaIB(0.05);
    setInputData(MATERIAL_PRESETS[0].data);
    setSelectedMaterial(MATERIAL_PRESETS[0].label);
    setInstrumentalMode('constant');
    setCagliotiU(0.005);
    setCagliotiV(-0.002);
    setCagliotiW(0.015);
    setDecouplingMethod('voigt_exact');
    setSeparationMethod('udm');
    setRegressionMethod('wls_jacobian');
    setVoigtShapePhi(0.76);
    setInstVoigtPhi(0.8226);
    setYoungsModulusGPa(130);
    setMaterialDensityGcm3(2.33);
    setBurgersVectorNm(0.384);
    setExcludedIndices([]);
    setAdvisorReport(null);
  };

  const handleClear = () => {
    setInputData("");
    setExcludedIndices([]);
    setAdvisorReport(null);
  };

  const toggleExcludePeak = (index: number) => {
    setExcludedIndices(prev => 
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };

  const resetExclusions = () => {
    setExcludedIndices([]);
  };

  // Auto-prune reflections with high studentized residual |t_i| > 1.8
  const handleAutoPruneOutliers = () => {
    if (!result?.pointsExtended || result.pointsExtended.length < 3) return;
    const nextExcluded: number[] = [];
    result.pointsExtended.forEach((pt, idx) => {
      if (pt.isExcluded || Math.abs(pt.studentizedResidual || 0) > 1.8) {
        nextExcluded.push(idx);
      }
    });
    if (result.pointsExtended.length - nextExcluded.length >= 2) {
      setExcludedIndices(nextExcluded);
      setTransferNotice(`Auto-pruned ${nextExcluded.length} outlier reflection(s) (|t_i| > 1.8)`);
      setTimeout(() => setTransferNotice(null), 3500);
    }
  };

  // Import active reflections from Scherrer Studio or Williamson-Hall session
  const handleImportFromScherrerOrWH = () => {
    try {
      const raw = localStorage.getItem('xrd_wh_transfer_payload') || localStorage.getItem('xrd_scherrer_current');
      if (!raw) {
        setTransferNotice('No active Scherrer or W-H dataset found in session.');
        setTimeout(() => setTransferNotice(null), 3500);
        return;
      }
      const parsed = JSON.parse(raw);
      const phiConvert = Math.max(0.64, Math.min(0.94, voigtShapePhi));
      let convertedLines: string[] = [];

      if (Array.isArray(parsed.results) && parsed.results.length > 0) {
        convertedLines = parsed.results
          .filter((r: any) => !r.excluded && r.twoTheta > 0 && r.fwhmObs > 0)
          .map((r: any) => {
            const iMax = r.intensity && r.intensity > 0 ? Math.round(r.intensity * 10) : 1000;
            const betaDeg = Number(r.fwhmObs) / phiConvert;
            const area = betaDeg * iMax;
            const hklStr = Array.isArray(r.hkl) && r.hkl.length === 3 ? `, ${r.hkl.join(' ')}` : '';
            return `${Number(r.twoTheta).toFixed(2)}, ${area.toFixed(1)}, ${iMax}${hklStr}`;
          });
      } else if (typeof parsed.inputData === 'string' && parsed.inputData.trim()) {
        const lines = parsed.inputData.split('\n').map((l: string) => l.trim()).filter(Boolean);
        convertedLines = lines
          .filter((l: string) => !l.startsWith('!') && !l.startsWith('#'))
          .map((l: string) => {
            const nums = l.split(/[\s,]+/).map(Number).filter((n: number) => !isNaN(n));
            if (nums.length < 2) return '';
            const tt = nums[0];
            const fwhm = nums[1];
            const iMax = nums.length >= 6 ? Math.round((nums[2] || 100) * 10) : 1000;
            const betaDeg = fwhm / phiConvert;
            const area = betaDeg * iMax;
            const hklPart =
              nums.length >= 6
                ? `, ${nums[3]} ${nums[4]} ${nums[5]}`
                : nums.length === 5
                ? `, ${nums[2]} ${nums[3]} ${nums[4]}`
                : '';
            return `${tt.toFixed(2)}, ${area.toFixed(1)}, ${iMax}${hklPart}`;
          })
          .filter(Boolean);
      }

      if (convertedLines.length >= 2) {
        setInputData(convertedLines.join('\n'));
        if (parsed.wavelength) setWavelength(Number(parsed.wavelength));
        if (parsed.materialDensity) setMaterialDensityGcm3(Number(parsed.materialDensity));
        if (parsed.burgersVectorNm) setBurgersVectorNm(Number(parsed.burgersVectorNm));
        setSelectedMaterial(parsed.selectedMaterial ? `${parsed.selectedMaterial} (Synced)` : 'Synced Dataset');
        setExcludedIndices([]);
        setTransferNotice(`Synced ${convertedLines.length} peaks via Voigt φ = ${phiConvert.toFixed(2)}`);
        setTimeout(() => setTransferNotice(null), 4000);
      } else {
        setTransferNotice('Requires at least 2 valid reflections to import.');
        setTimeout(() => setTransferNotice(null), 3500);
      }
    } catch {
      setTransferNotice('Unable to parse session dataset.');
      setTimeout(() => setTransferNotice(null), 3500);
    }
  };

  const [isSimulationRunning, setIsSimulationRunning] = useState(false);
  const [simulationStep, setSimulationStep] = useState(0);

  // Core Calculation Function
  const runCalculation = (currentExclusions: number[] = excludedIndices) => {
    const peaks = parseIBAdvancedInput(inputData);
    if (peaks.length < 2) {
      setResult(null);
      return;
    }
    const computed = calculateIBAdvanced(
      wavelength,
      constantK,
      instBetaIB,
      peaks,
      instrumentalMode,
      { U: cagliotiU, V: cagliotiV, W: cagliotiW },
      decouplingMethod,
      youngsModulusGPa > 0 ? youngsModulusGPa : undefined,
      separationMethod,
      materialDensityGcm3 > 0 ? materialDensityGcm3 : 2.33,
      currentExclusions,
      burgersVectorNm > 0 ? burgersVectorNm : 0.286,
      voigtShapePhi,
      instVoigtPhi,
      regressionMethod
    );
    setResult(computed);
  };

  const handleCalculateWithSimulation = () => {
    if (isSimulationRunning) return;
    
    setIsSimulationRunning(true);
    setSimulationStep(1);
    
    setTimeout(() => setSimulationStep(2), 250);
    setTimeout(() => setSimulationStep(3), 500);
    setTimeout(() => setSimulationStep(4), 750);
    setTimeout(() => setSimulationStep(5), 1000);
    
    setTimeout(() => {
      setIsSimulationRunning(false);
      runCalculation();
    }, 1250);
  };

  // Initial and reactive calculation
  useEffect(() => {
    runCalculation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    wavelength,
    constantK,
    instBetaIB,
    instVoigtPhi,
    voigtShapePhi,
    instrumentalMode,
    cagliotiU,
    cagliotiV,
    cagliotiW,
    decouplingMethod,
    youngsModulusGPa,
    separationMethod,
    regressionMethod,
    materialDensityGcm3,
    burgersVectorNm,
    excludedIndices,
    inputData
  ]);

  const handleSmartLoad = async () => {
    if (!searchQuery.trim()) return;
    setIsThinking(true);
    try {
      const res = await fetch('/api/gemini/generate-ib-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery, wavelength })
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data) && data.data.length > 0) {
        // Ensure synthesized reflections obey a physically consistent positive size intercept & microstrain slope
        const sortedPeaks = [...data.data].sort((a: any, b: any) => Number(a.twoTheta) - Number(b.twoTheta));
        const firstP = sortedPeaks[0];
        const firstBetaDeg = firstP.area && firstP.iMax ? Number(firstP.area) / Number(firstP.iMax) : 0.35;
        const targetDvNm = Math.max(12, Math.min(180, (constantK * (wavelength / 10)) / (Math.max(0.08, firstBetaDeg - instBetaIB) * (Math.PI / 180) * Math.cos((Number(firstP.twoTheta) / 2) * (Math.PI / 180)))));
        const targetStrain = 0.0012; // 0.12% baseline microstrain

        const formattedData = sortedPeaks.map((p: any, idx: number) => {
          const tt = Number(p.twoTheta);
          const thetaRad = (tt / 2) * (Math.PI / 180);
          const iMax = p.iMax && Number(p.iMax) > 0 ? Math.round(Number(p.iMax)) : Math.max(600, 1200 - idx * 80);
          const betaSampleRad = (constantK * (wavelength / 10)) / (targetDvNm * Math.max(0.1, Math.cos(thetaRad))) + 4 * targetStrain * Math.tan(thetaRad);
          const betaObsDeg = betaSampleRad * (180 / Math.PI) + instBetaIB;
          const areaCalibrated = betaObsDeg * iMax;
          const hklStr = p.hkl && Array.isArray(p.hkl) ? `, ${p.hkl.join(' ')}` : '';
          return `${tt.toFixed(2)}, ${areaCalibrated.toFixed(1)}, ${iMax}${hklStr}`;
        }).join('\n');
        setInputData(formattedData);
        setSelectedMaterial(`Synthesized: ${searchQuery}`);
        setExcludedIndices([]);
        setAdvisorReport(null);
      }
    } catch (error: any) {
      console.error("Error generating advanced IB data:", error);
    } finally {
      setIsThinking(false);
    }
  };

  // Generate peer-reviewed AI advisor report
  const handleGenerateAdvisorReport = async () => {
    if (!result) return;
    setIsAdvisorLoading(true);
    setAdvisorError(null);
    setActiveChartTab('advisor');

    try {
      const payload = {
        materialName: selectedMaterial,
        wavelength,
        decouplingMethod,
        separationMethod,
        results: {
          crystalliteSizeNm: result.sizeInterceptNm,
          microstrainPercent: result.strainPercent,
          rSquared: result.regression.rSquared,
          adjustedRSquared: result.regression.adjustedRSquared,
          slope: result.regression.slope,
          intercept: result.regression.intercept,
          stressMPa: result.stressMPa,
          energyDensityKjM3: result.energyDensityKjM3,
          dislocationDensity10_14: result.dislocationDensity10_14,
          specificSurfaceAreaM2g: result.specificSurfaceAreaM2g
        },
        advancedResult: result
      };

      const res = await fetch('/api/gemini/ib-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const json = await res.json();
      if (json.success && json.report) {
        setAdvisorReport(json.report);
      } else {
        setAdvisorError(json.error || 'Failed to synthesize crystallographic report.');
      }
    } catch (err: any) {
      setAdvisorError(err.message || 'Network error communicating with AI Advisor.');
    } finally {
      setIsAdvisorLoading(false);
    }
  };

  const handleDownloadCSV = () => {
    if (!result) return;
    const header = "Reflection_2Theta_deg,HKL,d_spacing_A,beta_Obs_deg,beta_Inst_deg,beta_Sample_deg,X_Coord,Y_Coord,Y_Fit,Residual,Single_Peak_Size_nm,DislocationDensity_10_14_m2,SpecificSurfaceArea_m2_g,IsExcluded\n";
    const rows = (result.pointsExtended || []).map((p) => {
      const fitY = result.regression.slope * p.x + result.regression.intercept;
      const hklStr = p.hkl ? `"${p.hkl.join(' ')}"` : '""';
      return `${p.twoTheta.toFixed(4)},${hklStr},${p.dSpacing?.toFixed(4) || ''},${p.betaObsDeg.toFixed(4)},${p.betaInstDeg.toFixed(4)},${p.betaSampleDeg.toFixed(4)},${p.x.toFixed(6)},${p.y.toFixed(6)},${fitY.toFixed(6)},${(p.residual !== undefined ? p.residual : p.y - fitY).toFixed(6)},${p.singlePeakSizeNm.toFixed(2)},${p.dislocationDensity10_14?.toFixed(3) || ''},${p.specificSurfaceAreaM2g?.toFixed(2) || ''},${p.isExcluded ? 'TRUE' : 'FALSE'}`;
    }).join("\n");
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ib_advanced_${separationMethod}_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyPublicationSummary = () => {
    if (!result) return;
    const sizeErrStr = result.sizeErrorNm ? ` ± ${result.sizeErrorNm.toFixed(2)}` : '';
    const strainErrStr = result.strainErrorPercent ? ` ± ${result.strainErrorPercent.toFixed(4)}` : '';
    const stressErrStr = result.stressErrorMPa ? ` ± ${result.stressErrorMPa.toFixed(2)}` : '';
    const energyErrStr = result.energyErrorKjM3 ? ` ± ${result.energyErrorKjM3.toFixed(3)}` : '';
    const summary = `Crystallite Size and Lattice Microstrain Analysis (Integral Breadth Method)
================================================================================
Material / Sample: ${selectedMaterial}
Radiation Wavelength: ${wavelength} Å (Shape Factor K = ${constantK})
Instrumental Mode: ${instrumentalMode === 'constant' ? `Constant β_inst = ${instBetaIB}°` : `Caglioti Curve (U=${cagliotiU}, V=${cagliotiV}, W=${cagliotiW})`}
Decoupling Mode: ${decouplingMethod.toUpperCase()} (Sample φ = ${voigtShapePhi.toFixed(3)}, Inst φ_i = ${instVoigtPhi.toFixed(3)})
Separation Model: ${separationMethod.toUpperCase()}
--------------------------------------------------------------------------------
Volume-Weighted Size (D_v): ${result.sizeInterceptNm > 0 ? `${result.sizeInterceptNm.toFixed(2)}${sizeErrStr} nm` : 'Bulk Limit (>1000 nm)'}
Area-Weighted Size (D_a): ${result.areaWeightedSizeNm ? `${result.areaWeightedSizeNm.toFixed(2)} nm` : 'N/A'} (Dv/Da = ${result.polydispersityRatioDvDa?.toFixed(3) || '1.56'})
Spherical Equivalent ⟨D_sph⟩: ${result.meanSphericalDiameterNm ? `${result.meanSphericalDiameterNm.toFixed(2)} nm` : 'N/A'} | Krill-Birringer Median D_0: ${result.logNormalMedianD0Nm ? `${result.logNormalMedianD0Nm.toFixed(2)} nm` : 'N/A'} (σ_g = ${result.logNormalSigmaG?.toFixed(3) || '1.35'})
Apparent Microstrain (ε): ${(result.strainPercent / 100 * 1000).toFixed(3)} × 10⁻³ (${result.strainPercent.toFixed(4)}${strainErrStr} %)
Stokes-Wilson RMS Strain ⟨ε²⟩½: ${result.rmsStrainPercent !== undefined ? `${result.rmsStrainPercent.toFixed(4)} %` : 'N/A'}
Young's Modulus (E_0): ${youngsModulusGPa} GPa (Anisotropic E_hkl applied in USDM/UDEDM)
Lattice Stress (σ): ${result.stressMPa !== undefined ? `${result.stressMPa.toFixed(2)}${stressErrStr} MPa` : 'N/A'}
Strain Energy Density (u): ${result.energyDensityKjM3 !== undefined ? `${result.energyDensityKjM3.toFixed(3)}${energyErrStr} kJ/m³` : 'N/A'}
Dislocation Density (Williamson-Smallman ρ_WS): ${result.dislocationDensity10_14 !== undefined ? `${result.dislocationDensity10_14.toFixed(3)} × 10¹⁴ m⁻²` : 'N/A'} (b = ${burgersVectorNm} nm) | Geometric δ=1/D²: ${result.williamsonDollarDislocation10_14 !== undefined ? `${result.williamsonDollarDislocation10_14.toFixed(3)} × 10¹⁴ m⁻²` : 'N/A'}
Specific Surface Area (SSA): ${result.specificSurfaceAreaM2g !== undefined ? `${result.specificSurfaceAreaM2g.toFixed(2)} m²/g` : 'N/A'} (Density = ${materialDensityGcm3} g/cm³)
--------------------------------------------------------------------------------
Goodness of Fit & Regression Statistics:
  R² = ${result.regression.rSquared.toFixed(5)}
  Adjusted R² = ${result.regression.adjustedRSquared?.toFixed(5) || 'N/A'}
  F-Statistic = ${result.regression.fStatistic?.toFixed(2) || 'N/A'} (t_0.975 = ${result.regression.tCritical95?.toFixed(3) || 'N/A'})
  Pearson r = ${result.regression.pearsonR?.toFixed(5) || 'N/A'}
  RMSE = ${result.regression.rmse?.toExponential(3) || 'N/A'}
  Durbin-Watson = ${result.regression.durbinWatson?.toFixed(3) || 'N/A'}
  Excluded Reflections: ${excludedIndices.length > 0 ? excludedIndices.map(i => `#${i + 1}`).join(', ') : 'None'}
================================================================================`;
    navigator.clipboard.writeText(summary);
    setCopiedSummaryNotification(true);
    setTimeout(() => setCopiedSummaryNotification(false), 2200);
  };

  const handleCopyJSON = () => {
    if (!result) return;
    navigator.clipboard.writeText(JSON.stringify(result, null, 2));
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2000);
  };

  // Prepare chart data with exact Student-t 95% confidence band and inclusion/exclusion status
  const chartData = useMemo(() => {
    if (!result) return [];
    const fallbackBound = (result.regression.rmse || 0) * (result.regression.tCritical95 || 2.0);

    return (result.pointsExtended || []).map((pe, idx) => {
      const fitY = pe.fitY !== undefined ? pe.fitY : result.regression.slope * pe.x + result.regression.intercept;
      const ciHalf = pe.ci95HalfWidth !== undefined && pe.ci95HalfWidth > 0 ? pe.ci95HalfWidth : fallbackBound;
      return {
        originalIndex: idx,
        x: pe.x,
        y: pe.y,
        fit: fitY,
        fitRange: [Math.max(0, fitY - ciHalf), fitY + ciHalf],
        residual: pe.residual !== undefined ? pe.residual : pe.y - fitY,
        studentizedResidual: pe.studentizedResidual || 0,
        regressionWeight: pe.regressionWeight ?? 1,
        eHklGPa: pe.eHklGPa,
        contrastFactorC: pe.contrastFactorC,
        twoTheta: pe.twoTheta,
        betaSample: pe.betaSampleDeg,
        singleSize: pe.singlePeakSizeNm || 0,
        isExcluded: pe.isExcluded || false,
        hklStr: pe.hkl ? `(${pe.hkl.join(' ')})` : ''
      };
    }).sort((a, b) => a.x - b.x);
  }, [result]);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const d = payload[0].payload;
      
      let xLabel = 'X (4sinθ)';
      let yLabel = 'Y (βcosθ)';
      if (separationMethod === 'hw') {
        xLabel = 'X (β/(tanθ·sinθ))';
        yLabel = 'Y (β/tanθ)²';
      } else if (separationMethod === 'ssp') {
        xLabel = 'X (d²·βcosθ)';
        yLabel = 'Y (d·βcosθ)²';
      } else if (separationMethod === 'udedm') {
        xLabel = 'X (4sinθ·√(2/E))';
        yLabel = 'Y (βcosθ)';
      } else if (separationMethod === 'usdm') {
        xLabel = 'X (4sinθ/E_hkl [GPa⁻¹])';
        yLabel = 'Y (βcosθ)';
      } else if (separationMethod === 'mwh') {
        xLabel = 'X (4sinθ·√(C_hkl/C₀))';
        yLabel = 'Y (βcosθ)';
      } else if (separationMethod === 'gwh') {
        xLabel = 'X (4sinθ)²';
        yLabel = 'Y (βcosθ)²';
      }

      return (
        <div
          className={`p-3.5 rounded-xl border text-xs font-mono tabular-nums shadow-lg ${
            dark
              ? 'bg-[#060A13] text-slate-100 border-pink-500/35'
              : 'bg-white text-slate-900 border-slate-200'
          }`}
        >
          <p
            className={`font-bold mb-2.5 pb-2 border-b flex justify-between items-center gap-4 ${
              dark ? 'text-pink-400 border-slate-800' : 'text-pink-700 border-slate-200'
            }`}
          >
            <span>Reflection {d.twoTheta?.toFixed(2)}° 2θ {d.hklStr}</span>
            {d.isExcluded && (
              <span className={`text-[10px] font-bold ${dark ? 'text-rose-400' : 'text-rose-600'}`}>
                Excluded
              </span>
            )}
          </p>
          <div className="space-y-1.5 text-[11px]">
            <p className="flex justify-between gap-6">
              <span className={dark ? 'text-slate-400' : 'text-slate-500'}>β_sample</span>
              <span className={dark ? 'text-pink-300 font-bold' : 'text-pink-700 font-bold'}>{d.betaSample?.toFixed(4)}°</span>
            </p>
            <p className="flex justify-between gap-6">
              <span className={dark ? 'text-slate-400' : 'text-slate-500'}>{xLabel}</span>
              <span className={dark ? 'text-cyan-300 font-bold' : 'text-sky-700 font-bold'}>{d.x?.toExponential(3)}</span>
            </p>
            <p className="flex justify-between gap-6">
              <span className={dark ? 'text-slate-400' : 'text-slate-500'}>{yLabel}</span>
              <span className={dark ? 'text-cyan-300 font-bold' : 'text-sky-700 font-bold'}>{d.y?.toExponential(3)}</span>
            </p>
            <p className="flex justify-between gap-6">
              <span className={dark ? 'text-slate-400' : 'text-slate-500'}>Apparent Size</span>
              <span className={dark ? 'text-emerald-300 font-bold' : 'text-emerald-700 font-bold'}>
                {d.singleSize > 0 ? `${d.singleSize.toFixed(1)} nm` : 'Bulk'}
              </span>
            </p>
            {(regressionMethod === 'wls_jacobian' || regressionMethod === 'robust_huber') && !d.isExcluded && (
              <p className="flex justify-between gap-6">
                <span className={dark ? 'text-slate-400' : 'text-slate-500'}>Solver Weight (w_i)</span>
                <span className={dark ? 'text-purple-300 font-bold' : 'text-purple-700 font-bold'}>
                  {Number(d.regressionWeight ?? 1).toFixed(3)}×
                </span>
              </p>
            )}
            <p className={`flex justify-between gap-6 border-t pt-1.5 mt-1.5 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
              <span className={dark ? 'text-slate-400' : 'text-slate-500'}>Residual (ΔY)</span>
              <span className={`font-bold ${d.residual > 0 ? (dark ? 'text-amber-400' : 'text-amber-700') : (dark ? 'text-emerald-400' : 'text-emerald-700')}`}>
                {d.residual > 0 ? '+' : ''}{d.residual?.toExponential(2)}
              </span>
            </p>
          </div>
          <p className={`text-[10px] mt-2 text-center ${dark ? 'text-slate-500' : 'text-slate-500'}`}>
            Click point to toggle outlier exclusion
          </p>
        </div>
      );
    }
    return null;
  };

  const getMethodFormula = () => {
    switch (separationMethod) {
      case 'hw':
        return "\\left(\\frac{\\beta}{\\tan\\theta}\\right)^2 = \\frac{K\\lambda}{D} \\left(\\frac{\\beta}{\\tan\\theta \\sin\\theta}\\right) + 16\\varepsilon^2";
      case 'ssp':
        return "\\left(d_{hkl} \\beta \\cos\\theta\\right)^2 = \\frac{K\\lambda}{D} \\left(d_{hkl}^2 \\beta \\cos\\theta\\right) + (2\\varepsilon\\lambda)^2";
      case 'udedm':
        return "\\beta \\cos\\theta = \\frac{K\\lambda}{D} + 4 \\sin\\theta \\sqrt{\\frac{2u}{E_{hkl}}}";
      case 'usdm':
        return "\\beta \\cos\\theta = \\frac{K\\lambda}{D} + \\frac{4\\sigma}{E_{hkl}} \\sin\\theta";
      case 'mwh':
        return "\\beta \\cos\\theta = \\frac{K\\lambda}{D} + 4\\varepsilon \\sin\\theta \\sqrt{\\frac{\\bar{C}_{hkl}}{\\bar{C}_0}}";
      case 'gwh':
        return "\\left(\\beta \\cos\\theta\\right)^2 = \\left(\\frac{K\\lambda}{D}\\right)^2 + \\varepsilon^2\\left(4\\sin\\theta\\right)^2";
      case 'udm':
      default:
        return "\\beta \\cos\\theta = \\frac{K\\lambda}{D} + 4 \\varepsilon \\sin\\theta";
    }
  };

  const getDecouplingFormula = () => {
    switch (decouplingMethod) {
      case 'voigt_exact':
        return "\\beta_{C,s} = \\beta_{C,o} - \\beta_{C,i}, \\quad \\beta_{G,s} = \\sqrt{\\beta_{G,o}^2 - \\beta_{G,i}^2}, \\quad \\beta_s = \\frac{\\beta_{G,s}}{\\operatorname{erfcx}(k_s)}";
      case 'linear':
        return "\\beta_{\\text{sample}} = \\beta_{\\text{obs}} - \\beta_{\\text{inst}} \\quad \\text{(Lorentzian/Cauchy)}";
      case 'squared':
        return "\\beta_{\\text{sample}} = \\sqrt{\\beta_{\\text{obs}}^2 - \\beta_{\\text{inst}}^2} \\quad \\text{(Gaussian)}";
      case 'hw_voigt':
        return "\\beta_{\\text{sample}} = \\beta_{\\text{obs}} \\left[1 - \\left(\\frac{\\beta_{\\text{inst}}}{\\beta_{\\text{obs}}}\\right)^2\\right] \\quad \\text{(Halder-Wagner Parabolic Voigt)}";
      case 'none':
      default:
        return "\\beta_{\\text{sample}} = \\beta_{\\text{obs}} \\quad \\text{(Raw Instrumental Bypass)}";
    }
  };

  // Build python script for custom script exporter
  const generateCustomPythonScript = (): string => {
    return `#!/usr/bin/env python3
# ==============================================================================
# Integral Breadth (IB) Advanced Analysis - ${separationMethod.toUpperCase()} Model
# Decoupling Mode: ${decouplingMethod.toUpperCase()} | Wavelength: ${wavelength} A
# ==============================================================================

import numpy as np
import matplotlib.pyplot as plt
from scipy import stats
from scipy.special import erfcx

wavelength = ${wavelength}  # Angstrom
K = ${constantK}
inst_beta = ${instBetaIB}  # degrees
phi_obs_default = ${voigtShapePhi.toFixed(4)}
phi_inst = ${instVoigtPhi.toFixed(4)}
youngs_modulus_GPa = ${youngsModulusGPa}
density_g_cm3 = ${materialDensityGcm3}

# Active reflections: [2theta (deg), beta_obs (deg), E_hkl (GPa), C_hkl, phi_obs]
raw_data = np.array([
${(result?.pointsExtended || []).filter(p => !p.isExcluded).map(p => `    [${p.twoTheta.toFixed(4)}, ${p.betaObsDeg.toFixed(6)}, ${(p.eHklGPa || youngsModulusGPa).toFixed(3)}, ${(p.contrastFactorC || 0.2081).toFixed(4)}, ${(p.shapeFactorPhi ?? voigtShapePhi).toFixed(4)}]`).join(',\n')}
])

two_theta = raw_data[:, 0]
beta_obs_deg = raw_data[:, 1]
e_hkl_GPa = raw_data[:, 2]
c_hkl = raw_data[:, 3]
phi_obs = raw_data[:, 4]

# Instrumental deconvolution
beta_obs_rad = np.radians(beta_obs_deg)
beta_inst_rad = np.radians(inst_beta)

${decouplingMethod === 'voigt_exact'
  ? `# Exact Langford (1978) / de Keijser (1982) component-by-component Voigt deconvolution
PHI_C = 2.0 / np.pi
PHI_G = 2.0 * np.sqrt(np.log(2.0) / np.pi)
def voigt_fractions(phi):
    p = np.clip(phi, PHI_C, PHI_G)
    fc = np.clip(2.0207 - 0.4803 * p - 1.7756 * p**2, 0.0, 1.0)
    fg = np.clip(0.6420 + 1.4187 * np.sqrt(np.maximum(0.0, p - PHI_C)) - 2.2043 * p + 1.8706 * p**2, 0.0, 1.0)
    k = fc / (np.sqrt(np.pi) * np.maximum(1e-9, fg))
    bv = np.where(fg > 1e-6, fg / erfcx(k), fc)
    return fc / bv, fg / bv

fc_o, fg_o = voigt_fractions(phi_obs)
fc_i, fg_i = voigt_fractions(phi_inst)
beta_c_s = np.maximum(0.0, beta_obs_rad * fc_o - beta_inst_rad * fc_i)
beta_g_s = np.sqrt(np.maximum(0.0, (beta_obs_rad * fg_o)**2 - (beta_inst_rad * fg_i)**2))
k_s = beta_c_s / (np.sqrt(np.pi) * np.maximum(1e-12, beta_g_s))
beta_sample_rad = np.where(beta_g_s > 1e-9, beta_g_s / erfcx(k_s), beta_c_s)`
  : decouplingMethod === 'squared'
  ? 'beta_sample_rad = np.sqrt(np.maximum(0.0, beta_obs_rad**2 - beta_inst_rad**2))'
  : decouplingMethod === 'hw_voigt'
  ? '# True Halder-Wagner (1966) parabolic Voigt subtraction: beta_s = beta_obs * (1 - (beta_inst/beta_obs)^2)\nbeta_sample_rad = beta_obs_rad * np.maximum(1e-6, 1.0 - (beta_inst_rad / beta_obs_rad)**2)'
  : decouplingMethod === 'none'
  ? 'beta_sample_rad = beta_obs_rad'
  : 'beta_sample_rad = np.maximum(0.0, beta_obs_rad - beta_inst_rad)'}

theta_rad = np.radians(two_theta / 2.0)
cos_t = np.cos(theta_rad)
sin_t = np.sin(theta_rad)
tan_t = np.tan(theta_rad)

# Coordinate transformation for ${separationMethod.toUpperCase()}
${separationMethod === 'hw'
  ? 'x = beta_sample_rad / (tan_t * sin_t)\ny = (beta_sample_rad / tan_t)**2'
  : separationMethod === 'ssp'
  ? 'd_spacing = wavelength / (2.0 * sin_t)\nx = (d_spacing**2) * beta_sample_rad * cos_t\ny = (d_spacing * beta_sample_rad * cos_t)**2'
  : separationMethod === 'udedm'
  ? 'E_hkl_Pa = e_hkl_GPa * 1e9\nx = 4.0 * sin_t * np.sqrt(2.0 / E_hkl_Pa)\ny = beta_sample_rad * cos_t'
  : separationMethod === 'usdm'
  ? 'x = 4.0 * sin_t / e_hkl_GPa  # GPa^-1 (matches Williamson-Hall USDM)\ny = beta_sample_rad * cos_t'
  : separationMethod === 'mwh'
  ? 'C0_ref = 0.285 * (1.0 - 1.35 * 0.2)  # 0.20805 isotropic powder average\nx = 4.0 * sin_t * np.sqrt(c_hkl / C0_ref)\ny = beta_sample_rad * cos_t'
  : separationMethod === 'gwh'
  ? 'x = (4.0 * sin_t)**2\ny = (beta_sample_rad * cos_t)**2'
  : 'x = 4.0 * sin_t\ny = beta_sample_rad * cos_t'}

# Regression Estimator: ${regressionMethod.toUpperCase()}
${regressionMethod === 'exact_voigt_nls'
  ? `from scipy.optimize import least_squares
def exact_voigt_beta(params):
    a_rad, eps = params
    bc = a_rad / np.maximum(1e-6, cos_t)
    bg = 4.0 * eps * tan_t
    k = bc / (np.sqrt(np.pi) * np.maximum(1e-12, bg))
    return np.where(bg > 1e-10, bg / erfcx(k), bc)

nls = least_squares(lambda p: exact_voigt_beta(p) - beta_sample_rad, [np.mean(beta_sample_rad * cos_t) * 0.5, 0.001], bounds=([1e-8, 0.0], [1.0, 0.2]))
a_opt, strain = nls.x
D_nm = (K * wavelength) / a_opt / 10.0
D_err_nm = 0.0
beta_pred = exact_voigt_beta(nls.x)
r_squared = 1.0 - np.sum((beta_sample_rad - beta_pred)**2) / np.sum((beta_sample_rad - np.mean(beta_sample_rad))**2)
res = stats.linregress(x, y)
slope, intercept = res.slope, res.intercept`
  : `res = stats.linregress(x, y)
slope, intercept, r_val, p_val, se_slope = res.slope, res.intercept, res.rvalue, res.pvalue, res.stderr
se_intercept = res.intercept_stderr
r_squared = r_val**2

# Derive Physical Parameters & Propagated Uncertainties
${separationMethod === 'hw'
  ? 'D_nm = (K * wavelength) / slope / 10.0 if slope > 0 else 0\nD_err_nm = D_nm * (se_slope / slope) if slope > 0 else 0\nstrain = np.sqrt(max(0.0, intercept)) / 4.0'
  : separationMethod === 'ssp'
  ? '# Exact SSP relation: 2*d*sin(theta) = lambda => Intercept = (2*epsilon*lambda)^2\nD_nm = (K * wavelength) / slope / 10.0 if slope > 0 else 0\nD_err_nm = D_nm * (se_slope / slope) if slope > 0 else 0\nstrain = np.sqrt(max(0.0, intercept)) / (2.0 * wavelength)'
  : separationMethod === 'udedm'
  ? 'D_nm = (K * wavelength) / intercept / 10.0 if intercept > 0 else 0\nD_err_nm = D_nm * (se_intercept / intercept) if intercept > 0 else 0\nu_density_J_m3 = max(0.0, slope)**2\nstrain = np.sqrt((2.0 * u_density_J_m3) / (youngs_modulus_GPa * 1e9))'
  : separationMethod === 'usdm'
  ? 'D_nm = (K * wavelength) / intercept / 10.0 if intercept > 0 else 0\nD_err_nm = D_nm * (se_intercept / intercept) if intercept > 0 else 0\nstress_MPa = max(0.0, slope) * 1000.0\nstrain = max(0.0, slope) / youngs_modulus_GPa'
  : separationMethod === 'gwh'
  ? 'D_nm = (K * wavelength) / np.sqrt(intercept) / 10.0 if intercept > 0 else 0\nD_err_nm = 0.5 * D_nm * (se_intercept / intercept) if intercept > 0 else 0\nstrain = np.sqrt(max(0.0, slope))'
  : 'D_nm = (K * wavelength) / intercept / 10.0 if intercept > 0 else 0\nD_err_nm = D_nm * (se_intercept / intercept) if intercept > 0 else 0\nstrain = max(0.0, slope)'}`}

print("==================================================")
print(f"Integral Breadth ${separationMethod.toUpperCase()} (${regressionMethod.toUpperCase()})")
print(f"R-squared: {r_squared:.5f}")
print(f"Volume-Weighted Crystallite Size (D_v): {D_nm:.2f} +/- {D_err_nm:.2f} nm (D_sph = {4/3*D_nm:.2f} nm)")
print(f"Lattice Microstrain (epsilon): {strain * 1000:.3f} x 10^-3 ({strain * 100:.4f} %) | RMS = {strain * np.sqrt(2/np.pi) * 1000:.3f} x 10^-3")
print("==================================================")

# Plot with 95% Student-t Confidence Band
plt.figure(figsize=(7, 5), dpi=120)
plt.scatter(x, y, color='crimson', label='Reflections (IB)', zorder=3)
x_fit = np.linspace(np.min(x), np.max(x), 100)
y_fit = slope * x_fit + intercept
plt.plot(x_fit, y_fit, 'b--', label=f'Fit (R^2={r_squared:.4f})')
plt.title('Integral Breadth Advanced Analysis (${separationMethod.toUpperCase()})')
plt.grid(True, linestyle=':', alpha=0.6)
plt.legend()
plt.tight_layout()
plt.show()
`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-500">
      {/* Executive Integral Breadth Metrology Workstation Header */}
      <div
        className={`lg:col-span-12 rounded-xl border p-4 flex flex-col gap-4 ${
          dark ? 'bg-[#0B0F19] border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <IBWorkstationEmblem dark={dark} />
            <div className="min-w-0">
              <h2
                className={`text-sm sm:text-base font-bold tracking-tight ${
                  dark ? 'text-slate-100' : 'text-slate-900'
                }`}
              >
                Integral Breadth (Voigt &amp; W–H) Deconvolution Studio
              </h2>
              <div
                className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums mt-0.5 ${
                  dark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                <span>β = Area / I_max</span>
                <span aria-hidden="true">·</span>
                <span>7-Model Multi-Reflection &amp; Exact Faddeeva–Voigt</span>
                {result && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        result.regression.rSquared >= 0.95
                          ? dark
                            ? 'text-emerald-400'
                            : 'text-emerald-700'
                          : result.regression.rSquared >= 0.85
                          ? dark
                            ? 'text-purple-300'
                            : 'text-purple-700'
                          : dark
                          ? 'text-amber-400'
                          : 'text-amber-700'
                      }`}
                      title={`Adjusted R² = ${result.regression.adjustedRSquared?.toFixed(5) ?? 'N/A'} | RMSE = ${result.regression.rmse?.toExponential(3) ?? 'N/A'}`}
                    >
                      R² = {result.regression.rSquared.toFixed(4)}
                      {result.regression.adjustedRSquared !== undefined
                        ? ` (Adj ${result.regression.adjustedRSquared.toFixed(4)})`
                        : ''}
                    </span>
                  </>
                )}
              </div>
              <p className={`text-xs mt-1 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                Simultaneous UDM, USDM, UDEDM, SSP, Halder–Wagner, Ungár mWH, and Gaussian–WH separation with Langford–Voigt deconvolution.
              </p>
            </div>
          </div>

          <IBHeaderVoigtStrip
            result={result}
            voigtShapePhi={voigtShapePhi}
            wavelength={wavelength}
            separationMethod={separationMethod}
          />
        </div>

        {/* 3-Mode Quick Workspace Switcher */}
        <div
          className={`grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t ${
            dark ? 'border-slate-800/80' : 'border-slate-200/80'
          }`}
        >
          {[
            {
              id: 'fit',
              title: 'Multi-Reflection IB Regression',
              sub: 'UDM · USDM · UDEDM · SSP · H-W · mWH · GWH',
              meta: `${separationMethod.toUpperCase()}${result ? ` · R² ${result.regression.rSquared.toFixed(3)}` : ''}`,
              activeTabs: ['fit', 'residuals', 'apparentSizes', 'elasticState', 'advisor']
            },
            {
              id: 'voigtProfile',
              title: 'Single-Line Voigt & Shape φ',
              sub: 'Exact H(k,u) · Langford φ · β_C / β_G',
              meta: `φ = ${voigtShapePhi.toFixed(2)}`,
              activeTabs: ['voigtProfile']
            },
            {
              id: 'modelMatrix',
              title: '7-Model Comparative Matrix',
              sub: 'Side-by-Side D_v, ε, σ, R², RMSE',
              meta: 'Exact LM + 7 Models',
              activeTabs: ['modelMatrix']
            }
          ].map(mode => {
            const isSelected = mode.activeTabs.includes(activeChartTab);
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setActiveChartTab(mode.id as any)}
                className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? dark
                      ? 'bg-pink-500/15 border-pink-500/50 text-slate-100'
                      : 'bg-pink-50 border-pink-400 text-slate-900'
                    : dark
                    ? 'bg-[#070B14] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="text-xs font-semibold truncate whitespace-nowrap">
                    {mode.title}
                  </span>
                  <span
                    className={`text-[10px] font-mono tabular-nums font-semibold shrink-0 whitespace-nowrap ${
                      isSelected
                        ? dark
                          ? 'text-pink-300'
                          : 'text-pink-700'
                        : dark
                        ? 'text-slate-500'
                        : 'text-slate-500'
                    }`}
                  >
                    {mode.meta}
                  </span>
                </div>
                <span className={`text-[10px] font-mono truncate ${dark ? 'text-slate-500' : 'text-slate-500'}`}>
                  {mode.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive 3-Mode CAD Integral Breadth & Voigt Deconvolution Schematic */}
      <div className="lg:col-span-12">
        <IBCadSchematic
          result={result}
          selectedMaterial={selectedMaterial}
          wavelength={wavelength}
          constantK={constantK}
          instBetaIB={instBetaIB}
          instVoigtPhi={instVoigtPhi}
          instrumentalMode={instrumentalMode}
          cagliotiU={cagliotiU}
          cagliotiV={cagliotiV}
          cagliotiW={cagliotiW}
          decouplingMethod={decouplingMethod}
          separationMethod={separationMethod}
          voigtShapePhi={voigtShapePhi}
          onSelectDecouplingMethod={(m) => setDecouplingMethod(m)}
          onSelectSeparationMethod={(m) => setSeparationMethod(m)}
          onChangeVoigtPhi={(phi) => setVoigtShapePhi(phi)}
        />
      </div>

      {/* Configuration Column — IB Adv Config Scientific Instrumentation Console */}
      <div className="lg:col-span-4 space-y-5">
        <div
          className={`p-5 rounded-xl border relative overflow-hidden ${
            dark
              ? 'bg-[#0B0F19] border-slate-800'
              : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          {/* Console Header */}
          <div className="flex justify-between items-start gap-2.5 mb-4 relative z-10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`p-2 rounded-lg border shrink-0 ${
                  dark
                    ? 'bg-[#070A12] border-pink-500/30 text-pink-400'
                    : 'bg-pink-50 border-pink-200 text-pink-600'
                }`}
              >
                <Settings2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2
                  className={`text-base font-black tracking-wider uppercase truncate ${
                    dark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  IB Adv Config
                </h2>
                <p
                  className={`text-[10px] font-mono mt-0.5 truncate ${
                    dark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Calibration &amp; 7-Model Solver
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleImportFromScherrerOrWH}
                className={`text-[9px] font-mono font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  dark
                    ? 'text-cyan-300 hover:text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/30'
                    : 'text-cyan-700 hover:text-cyan-800 bg-cyan-50 hover:bg-cyan-100 border-cyan-200'
                }`}
                title="Import active peak list from Scherrer Studio or Williamson-Hall using β_IB = FWHM / φ"
              >
                Sync Peaks
              </button>
              <button
                type="button"
                onClick={handleReset}
                className={`text-[9px] font-mono font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  dark
                    ? 'text-slate-300 hover:text-pink-300 bg-white/5 hover:bg-pink-500/10 border-white/10 hover:border-pink-500/30'
                    : 'text-slate-600 hover:text-pink-700 bg-slate-50 hover:bg-pink-50 border-slate-200 hover:border-pink-200'
                }`}
                title="Reset all settings to default"
              >
                <RefreshCw className="w-3 h-3" /> Reset
              </button>
            </div>
          </div>

          {/* Transfer / Auto-Prune Status Banner */}
          {transferNotice && (
            <div
              className={`mb-4 px-3 py-2 rounded-lg border text-[10px] font-mono flex items-center justify-between relative z-10 ${
                dark
                  ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                  : 'bg-cyan-50 border-cyan-200 text-cyan-800'
              }`}
            >
              <span className="truncate">{transferNotice}</span>
              <button
                type="button"
                onClick={() => setTransferNotice(null)}
                className={`ml-2 cursor-pointer ${
                  dark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                ×
              </button>
            </div>
          )}

          {/* Live Calibration Diagnostics Strip */}
          {(() => {
            const pts = result?.pointsExtended || [];
            const activePts = pts.filter(p => !p.isExcluded);
            const meanRatio =
              activePts.length > 0
                ? activePts.reduce((acc, p) => acc + p.betaObsDeg / Math.max(1e-4, p.betaInstDeg), 0) / activePts.length
                : 0;
            const bestModel = (result?.modelComparisons || []).find(m => m.isBestFit);
            const highResOutliers = activePts.filter(p => Math.abs(p.studentizedResidual || 0) > 1.8).length;
            const activeR2 = result?.regression.rSquared ?? 0;

            return (
              <div
                className={`mb-4 p-3 rounded-xl border grid grid-cols-2 gap-2.5 font-mono tabular-nums relative z-10 ${
                  dark
                    ? 'bg-[#070D18] border-slate-800/90'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <span className={`text-[8px] uppercase block ${dark ? 'text-slate-500' : 'text-slate-500'}`}>
                    Active Peaks
                  </span>
                  <span className={`text-xs font-bold ${dark ? 'text-white' : 'text-slate-900'}`}>
                    {activePts.length} / {pts.length}
                  </span>
                  <span className={`text-[8px] block truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {excludedIndices.length > 0 ? `${excludedIndices.length} excluded` : 'All included'}
                  </span>
                </div>
                <div>
                  <span className={`text-[8px] uppercase block ${dark ? 'text-slate-500' : 'text-slate-500'}`}>
                    β_obs / β_inst
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      meanRatio >= 2.0
                        ? dark ? 'text-emerald-400' : 'text-emerald-600'
                        : dark ? 'text-amber-400' : 'text-amber-600'
                    }`}
                  >
                    {meanRatio > 0 ? `${meanRatio.toFixed(1)}×` : '—'}
                  </span>
                  <span
                    className={`text-[8px] block truncate ${
                      meanRatio >= 2.0
                        ? dark ? 'text-emerald-400/90' : 'text-emerald-600'
                        : dark ? 'text-amber-400/90' : 'text-amber-600'
                    }`}
                  >
                    {meanRatio >= 2.0 ? 'Nominal Signal' : 'Near Inst Floor'}
                  </span>
                </div>
                <div className={`pt-2 border-t ${dark ? 'border-white/5' : 'border-slate-200'}`}>
                  <span className={`text-[8px] uppercase block font-bold ${dark ? 'text-purple-400' : 'text-purple-600'}`}>
                    Active Fit R²
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      activeR2 >= 0.95
                        ? dark ? 'text-emerald-400' : 'text-emerald-600'
                        : activeR2 >= 0.85
                        ? dark ? 'text-purple-300' : 'text-purple-600'
                        : dark ? 'text-amber-400' : 'text-amber-600'
                    }`}
                  >
                    {result ? activeR2.toFixed(4) : '—'}
                  </span>
                  <span className={`text-[8px] block truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {result?.regression.adjustedRSquared !== undefined
                      ? `Adj R² = ${result.regression.adjustedRSquared.toFixed(4)}`
                      : highResOutliers > 0
                      ? `${highResOutliers} outlier(s)`
                      : 'Ready'}
                  </span>
                </div>
                <div className={`pt-2 border-t ${dark ? 'border-white/5' : 'border-slate-200'}`}>
                  <span className={`text-[8px] uppercase block ${dark ? 'text-slate-500' : 'text-slate-500'}`}>
                    Best Model Fit
                  </span>
                  <span className={`text-xs font-bold ${dark ? 'text-pink-300' : 'text-pink-600'}`}>
                    {bestModel ? bestModel.modelName : separationMethod.toUpperCase()}
                  </span>
                  <span className={`text-[8px] block truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {bestModel ? `R² = ${bestModel.rSquared.toFixed(4)}` : highResOutliers > 0 ? `${highResOutliers} outlier(s)` : 'Ready'}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* 4-Stage Configuration Section Filter Bar */}
          <div
            className={`mb-5 grid grid-cols-5 gap-1 p-1 rounded-xl border relative z-10 ${
              dark
                ? 'bg-[#070D18] border-slate-800/90'
                : 'bg-slate-100 border-slate-200'
            }`}
          >
            {[
              { id: 'all', label: 'All' },
              { id: 'source', label: '1. Source' },
              { id: 'optics', label: '2. Optics' },
              { id: 'models', label: '3. Solver' },
              { id: 'continuum', label: '4. Elastic' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setConfigSection(tab.id as any)}
                className={`py-1.5 px-1 rounded-lg text-[9px] font-mono font-bold uppercase tracking-tight transition-colors cursor-pointer whitespace-nowrap truncate border ${
                  configSection === tab.id
                    ? dark
                      ? 'bg-pink-500/20 text-pink-300 border-pink-500/40'
                      : 'bg-white text-pink-700 border-pink-200 shadow-xs'
                    : dark
                      ? 'border-transparent text-slate-400 hover:text-slate-200'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="space-y-4 relative z-10">
            {/* STAGE 1: Reference Standard Preset & X-Ray Source */}
            {(configSection === 'all' || configSection === 'source') && (
              <div
                className={`p-4 rounded-xl border space-y-4 ${
                  dark
                    ? 'bg-[#070D18] border-slate-800/90'
                    : 'bg-slate-50/70 border-slate-200'
                }`}
              >
                <div
                  className={`flex items-center justify-between border-b pb-2.5 ${
                    dark ? 'border-white/5' : 'border-slate-200'
                  }`}
                >
                  <span
                    className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-2 ${
                      dark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    <Database className={`w-3.5 h-3.5 ${dark ? 'text-pink-400' : 'text-pink-600'}`} />
                    01. Reference Standard &amp; X-Ray Source
                  </span>
                  <span className={`text-[9px] font-mono tabular-nums ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {(12.3984 / Math.max(0.1, wavelength)).toFixed(2)} keV
                  </span>
                </div>

                {/* Calibrated Reference Material Selector */}
                <div ref={matMenuRef} className="relative">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className={`text-[10px] font-bold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Calibrated Reference Material
                    </label>
                    <span
                      className={`text-[9px] font-mono tabular-nums ${
                        dark ? 'text-emerald-400' : 'text-emerald-600'
                      }`}
                    >
                      E={youngsModulusGPa} GPa · ρ={materialDensityGcm3} g/cm³
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMaterialMenuOpen(!isMaterialMenuOpen)}
                    className={`w-full px-3.5 py-2.5 border rounded-xl flex items-center justify-between text-left transition-colors cursor-pointer ${
                      dark
                        ? 'bg-[#0A101C] hover:bg-[#0D1525] border-slate-700/80'
                        : 'bg-white hover:bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate ${dark ? 'text-white' : 'text-slate-900'}`}>
                        {selectedMaterial}
                      </div>
                      <div className={`text-[9px] font-mono truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {MATERIAL_PRESETS.find(m => m.label === selectedMaterial)?.desc || 'Custom reflection dataset'}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        dark ? 'text-slate-400' : 'text-slate-500'
                      } ${isMaterialMenuOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  <AnimatePresence>
                    {isMaterialMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        className={`absolute top-full mt-1.5 left-0 right-0 border rounded-xl shadow-2xl overflow-hidden z-50 py-1 max-h-64 overflow-y-auto custom-scrollbar ${
                          dark
                            ? 'bg-[#070D18] border-slate-700'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        {MATERIAL_PRESETS.map(preset => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setSelectedMaterial(preset.label);
                              setInputData(preset.data);
                              if (preset.youngsModulus) setYoungsModulusGPa(preset.youngsModulus);
                              if (preset.density) setMaterialDensityGcm3(preset.density);
                              if ((preset as any).burgersVectorNm) setBurgersVectorNm((preset as any).burgersVectorNm);
                              setExcludedIndices([]);
                              setAdvisorReport(null);
                              setIsMaterialMenuOpen(false);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                              selectedMaterial === preset.label
                                ? dark ? 'bg-pink-500/15' : 'bg-pink-50'
                                : dark ? 'hover:bg-pink-500/10' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className={`text-xs font-bold truncate ${dark ? 'text-white' : 'text-slate-900'}`}>
                                {preset.label}
                              </div>
                              <div className={`text-[9px] font-mono truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                                {preset.desc}
                              </div>
                            </div>
                            <span
                              className={`text-[9px] font-mono shrink-0 tabular-nums ${
                                dark ? 'text-pink-300' : 'text-pink-600'
                              }`}
                            >
                              {preset.youngsModulus} GPa
                            </span>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Phase Profile Synthesis Input */}
                <div>
                  <label className={`block text-[10px] font-bold mb-1.5 ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                    Synthesize Phase Profile by Formula or Mineral Name
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="e.g. CeO2 Fluorite, BaTiO3, Fe3O4 Spinel"
                      className={`flex-1 px-3 py-2 border rounded-xl outline-none text-xs font-mono ${
                        dark
                          ? 'bg-[#0A101C] text-white border-slate-700/80 focus:border-pink-500/60 placeholder:text-slate-600'
                          : 'bg-white text-slate-900 border-slate-200 focus:border-pink-400 placeholder:text-slate-400'
                      }`}
                      onKeyDown={(e) => e.key === 'Enter' && handleSmartLoad()}
                    />
                    <button
                      type="button"
                      onClick={handleSmartLoad}
                      disabled={isThinking || !searchQuery.trim()}
                      className={`px-3.5 py-2 disabled:opacity-40 font-mono text-xs font-bold rounded-lg border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                        dark
                          ? 'bg-pink-500/15 hover:bg-pink-500/25 text-pink-300 border-pink-500/30'
                          : 'bg-pink-50 hover:bg-pink-100 text-pink-700 border-pink-200'
                      }`}
                    >
                      {isThinking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cpu className="w-3.5 h-3.5" />}
                      <span>Synthesize</span>
                    </button>
                  </div>
                </div>

                {/* Source Wavelength & Anode Selector */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className={`text-[10px] font-bold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Source Wavelength ({lengthUnit})
                    </label>
                    <span
                      className={`text-[10px] font-mono font-bold tabular-nums ${
                        dark ? 'text-pink-400' : 'text-pink-600'
                      }`}
                    >
                      λ = {wavelength.toFixed(4)} Å
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="number"
                        step="0.0001"
                        value={String(wavelength) === 'NaN' ? '' : convertLength(wavelength, lengthUnit)}
                        onChange={(e) => setWavelength(convertToAngstrom(Number(e.target.value), lengthUnit))}
                        className={`w-full px-3.5 py-2 border rounded-xl outline-none font-mono tabular-nums text-xs font-bold ${
                          dark
                            ? 'bg-[#0A101C] text-pink-300 border-slate-700/80 focus:border-pink-500/60'
                            : 'bg-white text-pink-700 border-slate-200 focus:border-pink-400'
                        }`}
                      />
                      <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono ${dark ? 'text-slate-500' : 'text-slate-400'}`}>
                        {lengthUnit}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {Object.entries(XRAY_WAVELENGTHS).slice(0, 5).map(([name, val]) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setWavelength(val)}
                        className={`py-1.5 px-1 rounded-lg border text-[9px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          Math.abs(wavelength - val) < 1e-4
                            ? dark
                              ? 'bg-pink-500/20 border-pink-500/50 text-pink-300'
                              : 'bg-pink-50 border-pink-300 text-pink-700'
                            : dark
                              ? 'bg-[#0A101C] border-slate-800 text-slate-400 hover:text-slate-200'
                              : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {name.replace(' Kα', '').replace(' (avg)', '')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Stokes-Wilson Shape Constant K */}
                <div ref={kMenuRef} className="relative">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className={`text-[10px] font-bold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Stokes-Wilson Shape Constant (K_β)
                    </label>
                    <span
                      className={`text-[10px] font-mono font-bold tabular-nums ${
                        dark ? 'text-pink-400' : 'text-pink-600'
                      }`}
                    >
                      K = {constantK.toFixed(3)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsKTypeMenuOpen(!isKTypeMenuOpen)}
                      className={`flex-1 px-3.5 py-2 border rounded-xl flex items-center justify-between text-xs font-mono cursor-pointer transition-colors ${
                        dark
                          ? 'bg-[#0A101C] text-pink-300 border-slate-700/80 hover:border-pink-500/40'
                          : 'bg-white text-pink-700 border-slate-200 hover:border-pink-300'
                      }`}
                    >
                      <span className="truncate">{selectedKType}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          dark ? 'text-slate-400' : 'text-slate-500'
                        } ${isKTypeMenuOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    <input
                      type="number"
                      step="0.01"
                      value={String(constantK) === 'NaN' ? '' : constantK}
                      onChange={(e) => {
                        setConstantK(parseFloat(e.target.value) || 1.0);
                        setSelectedKType('Custom');
                      }}
                      className={`w-20 px-2.5 py-2 border rounded-xl font-mono tabular-nums text-xs font-bold text-center outline-none ${
                        dark
                          ? 'bg-[#0A101C] text-pink-300 border-slate-700/80'
                          : 'bg-white text-pink-700 border-slate-200'
                      }`}
                    />
                  </div>
                  <AnimatePresence>
                    {isKTypeMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        className={`absolute top-full mt-1.5 left-0 right-0 border rounded-xl shadow-2xl overflow-hidden z-50 py-1 max-h-56 overflow-y-auto custom-scrollbar ${
                          dark
                            ? 'bg-[#070D18] border-slate-700'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        {K_FACTORS.map((k) => (
                          <button
                            key={k.label}
                            type="button"
                            onClick={() => {
                              if (k.value > 0) setConstantK(k.value);
                              setSelectedKType(k.label);
                              setIsKTypeMenuOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 flex items-center justify-between transition-colors cursor-pointer ${
                              selectedKType === k.label
                                ? dark ? 'bg-pink-500/15' : 'bg-pink-50'
                                : dark ? 'hover:bg-pink-500/10' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div className={`text-xs font-bold truncate ${dark ? 'text-white' : 'text-slate-900'}`}>
                                {k.label} {k.value !== 0 && `(${k.value})`}
                              </div>
                              <div className={`text-[9px] font-mono truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                                {k.desc}
                              </div>
                            </div>
                            <span className={`text-xs font-mono shrink-0 ${dark ? 'text-pink-300' : 'text-pink-600'}`}>
                              {k.icon}
                            </span>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* STAGE 2: Instrumental Resolution Function & Live Caglioti Curve */}
            {(configSection === 'all' || configSection === 'optics') && (
              <div
                className={`p-4 rounded-xl border space-y-3.5 ${
                  dark
                    ? 'bg-[#070D18] border-slate-800/90'
                    : 'bg-slate-50/70 border-slate-200'
                }`}
              >
                <div
                  className={`flex items-center justify-between border-b pb-2.5 ${
                    dark ? 'border-white/5' : 'border-slate-200'
                  }`}
                >
                  <span
                    className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-2 ${
                      dark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    <Activity className={`w-3.5 h-3.5 ${dark ? 'text-amber-400' : 'text-amber-600'}`} />
                    02. Instrumental Resolution β_inst(2θ)
                  </span>
                  <span
                    className={`text-[9px] font-mono tabular-nums ${
                      dark ? 'text-amber-300' : 'text-amber-700'
                    }`}
                  >
                    {instrumentalMode === 'constant' ? `β_inst = ${instBetaIB.toFixed(3)}°` : 'Caglioti(U,V,W)'}
                  </span>
                </div>

                {/* Mode Switcher */}
                <div
                  className={`grid grid-cols-2 gap-1.5 p-1 rounded-xl border ${
                    dark
                      ? 'bg-[#0A101C] border-slate-800'
                      : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setInstrumentalMode('constant')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap border ${
                      instrumentalMode === 'constant'
                        ? dark
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-white text-amber-700 border-amber-300 shadow-xs'
                        : dark
                          ? 'border-transparent text-slate-400 hover:text-slate-200'
                          : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Constant β_inst
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstrumentalMode('caglioti')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap border ${
                      instrumentalMode === 'caglioti'
                        ? dark
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-white text-amber-700 border-amber-300 shadow-xs'
                        : dark
                          ? 'border-transparent text-slate-400 hover:text-slate-200'
                          : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Caglioti Polynomial
                  </button>
                </div>

                {instrumentalMode === 'constant' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className={dark ? 'text-slate-400' : 'text-slate-600'}>
                        Constant Instrumental Breadth
                      </span>
                      <span className={`font-bold tabular-nums ${dark ? 'text-amber-300' : 'text-amber-700'}`}>
                        {instBetaIB.toFixed(3)}° 2θ
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="0.25"
                      step="0.005"
                      value={instBetaIB}
                      onChange={(e) => setInstBetaIB(parseFloat(e.target.value) || 0)}
                      className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-amber-500 ${
                        dark ? 'bg-slate-800' : 'bg-slate-200'
                      }`}
                    />
                    <div className="grid grid-cols-5 gap-1.5">
                      {[
                        { label: '0° Raw', val: 0 },
                        { label: '0.02° Synch', val: 0.02 },
                        { label: '0.05° LaB6', val: 0.05 },
                        { label: '0.08° Lab', val: 0.08 },
                        { label: '0.12° Slit', val: 0.12 }
                      ].map(p => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setInstBetaIB(p.val)}
                          className={`py-1 px-1 rounded-lg border text-[8.5px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                            Math.abs(instBetaIB - p.val) < 1e-4
                              ? dark
                                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                                : 'bg-amber-50 border-amber-300 text-amber-700'
                              : dark
                                ? 'bg-[#0A101C] border-slate-800 text-slate-400 hover:text-slate-200'
                                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div
                    className={`space-y-2.5 p-3 rounded-xl border ${
                      dark
                        ? 'bg-[#0A101C] border-slate-800'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className={`flex items-center justify-between text-[9px] font-mono ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                      <span>β_inst²(θ) = U·tan²θ + V·tanθ + W</span>
                    </div>
                    {/* 4 Calibrated Diffractometer Optics Presets */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { name: 'NIST Si 640f', u: 0.0048, v: -0.0018, w: 0.0125 },
                        { name: 'LaB₆ SRM 660c', u: 0.0022, v: -0.0009, w: 0.0064 },
                        { name: 'Synchrotron HR', u: 0.0002, v: -0.0001, w: 0.0004 },
                        { name: 'Micro-XRD Optics', u: 0.0140, v: -0.0050, w: 0.0320 }
                      ].map(opt => {
                        const isMatch =
                          Math.abs(cagliotiU - opt.u) < 1e-4 &&
                          Math.abs(cagliotiV - opt.v) < 1e-4 &&
                          Math.abs(cagliotiW - opt.w) < 1e-4;
                        return (
                          <button
                            key={opt.name}
                            type="button"
                            onClick={() => {
                              setCagliotiU(opt.u);
                              setCagliotiV(opt.v);
                              setCagliotiW(opt.w);
                            }}
                            className={`py-1 px-2 rounded-lg border text-[9px] font-mono font-bold text-left transition-colors cursor-pointer truncate ${
                              isMatch
                                ? dark
                                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                                  : 'bg-amber-50 border-amber-300 text-amber-700'
                                : dark
                                  ? 'bg-[#070D18] border-slate-800 text-slate-400 hover:text-slate-200'
                                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {opt.name}
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                      <div>
                        <span className={`text-[8.5px] block mb-1 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                          U (tan²θ)
                        </span>
                        <input
                          type="number"
                          step="0.0005"
                          value={String(cagliotiU) === 'NaN' ? '' : cagliotiU}
                          onChange={(e) => setCagliotiU(parseFloat(e.target.value) || 0)}
                          className={`w-full px-2 py-1.5 text-xs border rounded-lg text-center outline-none ${
                            dark
                              ? 'bg-[#070D18] text-amber-300 border-slate-700/80'
                              : 'bg-slate-50 text-amber-700 border-slate-200'
                          }`}
                        />
                      </div>
                      <div>
                        <span className={`text-[8.5px] block mb-1 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                          V (tanθ)
                        </span>
                        <input
                          type="number"
                          step="0.0005"
                          value={String(cagliotiV) === 'NaN' ? '' : cagliotiV}
                          onChange={(e) => setCagliotiV(parseFloat(e.target.value) || 0)}
                          className={`w-full px-2 py-1.5 text-xs border rounded-lg text-center outline-none ${
                            dark
                              ? 'bg-[#070D18] text-amber-300 border-slate-700/80'
                              : 'bg-slate-50 text-amber-700 border-slate-200'
                          }`}
                        />
                      </div>
                      <div>
                        <span className={`text-[8.5px] block mb-1 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                          W (const)
                        </span>
                        <input
                          type="number"
                          step="0.0005"
                          value={String(cagliotiW) === 'NaN' ? '' : cagliotiW}
                          onChange={(e) => setCagliotiW(parseFloat(e.target.value) || 0)}
                          className={`w-full px-2 py-1.5 text-xs border rounded-lg text-center outline-none ${
                            dark
                              ? 'bg-[#070D18] text-amber-300 border-slate-700/80'
                              : 'bg-slate-50 text-amber-700 border-slate-200'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Instrumental Voigt Shape Factor phi_inst Control */}
                <div
                  className={`p-3 rounded-xl border space-y-2 font-mono tabular-nums ${
                    dark
                      ? 'bg-[#0A101C] border-slate-800'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between text-[9px]">
                    <span className={`font-sans font-bold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Instrumental Voigt Shape (φ_inst)
                    </span>
                    <span className={`font-bold ${dark ? 'text-amber-300' : 'text-amber-700'}`}>
                      φ_i = {instVoigtPhi.toFixed(3)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.64}
                    max={0.939}
                    step={0.005}
                    value={instVoigtPhi}
                    onChange={(e) => setInstVoigtPhi(parseFloat(e.target.value) || 0.8226)}
                    className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-amber-500 ${
                      dark ? 'bg-slate-800' : 'bg-slate-200'
                    }`}
                  />
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { label: 'Capil. 0.72', val: 0.72 },
                      { label: 'B-B 0.82', val: 0.8226 },
                      { label: 'Synch 0.90', val: 0.90 },
                      { label: 'Neutr 0.93', val: 0.93 }
                    ].map(opt => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setInstVoigtPhi(opt.val)}
                        className={`py-1 px-1 rounded border text-[8px] font-bold transition-colors cursor-pointer truncate ${
                          Math.abs(instVoigtPhi - opt.val) < 0.015
                            ? dark
                              ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                              : 'bg-amber-50 border-amber-300 text-amber-700'
                            : dark
                              ? 'bg-[#070D18] border-slate-800 text-slate-400 hover:text-slate-200'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live SVG Instrumental Resolution vs Sample Breadth Optical Scope */}
                {(() => {
                  const pts = result?.pointsExtended || [];
                  const maxBeta = Math.max(
                    0.35,
                    ...pts.map(p => p.betaObsDeg),
                    instrumentalMode === 'constant' ? instBetaIB * 1.6 : 0.25
                  );
                  const w = 320;
                  const h = 80;
                  const padL = 30;
                  const padR = 10;
                  const padT = 10;
                  const padB = 18;
                  const pw = w - padL - padR;
                  const ph = h - padT - padB;
                  const xOf = (tt: number) => padL + ((tt - 15) / 95) * pw;
                  const yOf = (b: number) => padT + ph - (Math.min(maxBeta, Math.max(0, b)) / maxBeta) * ph;

                  const instCurvePts: string[] = [];
                  for (let tt = 15; tt <= 110; tt += 5) {
                    const rad = (tt / 2) * (Math.PI / 180);
                    const t = Math.tan(rad);
                    const bInst =
                      instrumentalMode === 'constant'
                        ? instBetaIB
                        : Math.sqrt(Math.max(0, cagliotiU * t * t + cagliotiV * t + cagliotiW));
                    instCurvePts.push(`${xOf(tt).toFixed(1)},${yOf(bInst).toFixed(1)}`);
                  }
                  const instAreaPath = `M ${xOf(15).toFixed(1)} ${(padT + ph).toFixed(1)} L ${instCurvePts.join(' L ')} L ${xOf(110).toFixed(1)} ${(padT + ph).toFixed(1)} Z`;

                  return (
                    <div className="bg-[#060A13] rounded-xl border border-slate-800 p-2.5">
                      <div className="flex items-center justify-between text-[8.5px] font-mono text-slate-400 mb-1 px-0.5">
                        <span>Resolution Curve vs Reflections (15°–110° 2θ)</span>
                        <span className="text-amber-300">-- β_inst(2θ)</span>
                      </div>
                      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[78px] overflow-visible">
                        <defs>
                          <linearGradient id={`ibInstFloor-${uid}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
                          </linearGradient>
                        </defs>
                        {/* Horizontal reference gridlines */}
                        {[0.25, 0.5, 0.75].map(frac => (
                          <line
                            key={frac}
                            x1={padL}
                            y1={padT + ph * frac}
                            x2={padL + pw}
                            y2={padT + ph * frac}
                            stroke="rgba(148,163,184,0.12)"
                            strokeDasharray="2 3"
                          />
                        ))}
                        <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="rgba(148,163,184,0.28)" />
                        <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="rgba(148,163,184,0.28)" />
                        <text x={padL - 4} y={padT + 5} textAnchor="end" className="fill-slate-400 font-mono text-[7px]">
                          {maxBeta.toFixed(2)}°
                        </text>
                        <text x={padL - 4} y={padT + ph} textAnchor="end" className="fill-slate-500 font-mono text-[7px]">
                          0°
                        </text>
                        {/* Instrumental resolution shaded floor & curve */}
                        <path d={instAreaPath} fill={`url(#ibInstFloor-${uid})`} />
                        <polyline
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth="1.5"
                          strokeDasharray="3 2"
                          points={instCurvePts.join(' ')}
                        />
                        {/* Observed & Sample points */}
                        {pts.map((p, idx) => {
                          if (p.twoTheta < 15 || p.twoTheta > 110) return null;
                          const cx = xOf(p.twoTheta);
                          const cyObs = yOf(p.betaObsDeg);
                          const cySamp = yOf(p.betaSampleDeg);
                          return (
                            <g key={idx} opacity={p.isExcluded ? 0.3 : 1}>
                              <line x1={cx} y1={cyObs} x2={cx} y2={cySamp} stroke="rgba(34,211,238,0.45)" strokeWidth="1" />
                              <circle cx={cx} cy={cyObs} r="2.7" fill="#f472b6" />
                              <rect x={cx - 2} y={cySamp - 2} width="4" height="4" rx="0.8" fill="#22d3ee" />
                            </g>
                          );
                        })}
                        <text x={padL} y={h - 3} className="fill-slate-400 font-mono text-[7px]">15°</text>
                        <text x={padL + pw / 2} y={h - 3} textAnchor="middle" className="fill-slate-400 font-mono text-[7px]">60° 2θ</text>
                        <text x={padL + pw} y={h - 3} textAnchor="end" className="fill-slate-400 font-mono text-[7px]">110°</text>
                      </svg>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* STAGE 3: Deconvolution Law & 7-Model Separation Solver with Live Telemetry */}
            {(configSection === 'all' || configSection === 'models') && (
              <div
                className={`p-4 rounded-xl border space-y-5 ${
                  dark
                    ? 'bg-[#070D18] border-slate-800/90'
                    : 'bg-slate-50/70 border-slate-200'
                }`}
              >
                <div
                  className={`flex items-center justify-between border-b pb-2.5 ${
                    dark ? 'border-white/5' : 'border-slate-200'
                  }`}
                >
                  <span
                    className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-2 ${
                      dark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    <Layers className={`w-3.5 h-3.5 ${dark ? 'text-pink-400' : 'text-pink-600'}`} />
                    03. Deconvolution &amp; 7-Model Solver
                  </span>
                  <div className="flex items-center gap-2">
                    {result?.pointsExtended && result.pointsExtended.some(p => Math.abs(p.studentizedResidual || 0) > 1.8 && !p.isExcluded) && (
                      <button
                        type="button"
                        onClick={handleAutoPruneOutliers}
                        className={`px-2 py-0.5 rounded border text-[8.5px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          dark
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                            : 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                        }`}
                      >
                        Prune Outliers
                      </button>
                    )}
                    <span className={`text-[8.5px] font-mono tabular-nums ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {decouplingMethod.toUpperCase()} · {separationMethod.toUpperCase()}
                    </span>
                  </div>
                </div>

                {/* =====================================================================
                    1. INSTRUMENTAL BROADENING SUBTRACTION LAW
                   ===================================================================== */}
                {(() => {
                  const activePts = (result?.pointsExtended || []).filter(p => !p.isExcluded && p.betaObsDeg > 0);
                  const instFrac = computeDeKeijserVoigtFractions(instVoigtPhi);

                  const computeLawPreview = (lawId: IBDecouplingMethodKey) => {
                    if (activePts.length === 0) return { meanSampleDeg: 0, retentionPct: 100 };
                    let sumSample = 0;
                    let sumPct = 0;
                    for (const p of activePts) {
                      const bObs = p.betaObsDeg;
                      const bInst = Math.min(bObs * 0.98, p.betaInstDeg);
                      let bS = bObs;
                      if (lawId === 'voigt_exact') {
                        const obsFrac = computeDeKeijserVoigtFractions(p.shapeFactorPhi ?? voigtShapePhi);
                        const bCs = Math.max(0, bObs * obsFrac.fCauchy - bInst * instFrac.fCauchy);
                        const bGs = Math.sqrt(Math.max(0, Math.pow(bObs * obsFrac.fGauss, 2) - Math.pow(bInst * instFrac.fGauss, 2)));
                        bS = Math.max(1e-5, computeLangfordVoigtBreadth(bCs, bGs));
                      } else if (lawId === 'linear') {
                        bS = Math.max(1e-5, bObs - bInst);
                      } else if (lawId === 'squared') {
                        bS = Math.sqrt(Math.max(1e-10, bObs * bObs - bInst * bInst));
                      } else if (lawId === 'hw_voigt') {
                        const r = bInst / bObs;
                        bS = bObs * Math.max(1e-5, 1 - r * r);
                      }
                      sumSample += bS;
                      sumPct += (bS / bObs) * 100;
                    }
                    return {
                      meanSampleDeg: sumSample / activePts.length,
                      retentionPct: Math.min(100, Math.max(0, sumPct / activePts.length))
                    };
                  };

                  const recommendedLaw: IBDecouplingMethodKey =
                    voigtShapePhi < 0.67 ? 'linear' : voigtShapePhi > 0.90 ? 'squared' : 'voigt_exact';

                  const subtractionLaws: Array<{
                    id: IBDecouplingMethodKey;
                    code: string;
                    label: string;
                    profileTag: string;
                    eq: string;
                    regimeDesc: string;
                  }> = [
                    {
                      id: 'voigt_exact',
                      code: 'VOIGT-EXACT',
                      label: 'Exact Langford–Voigt',
                      profileTag: '0.67 ≤ φ ≤ 0.90',
                      eq: 'β_s = β_G,s / erfcx(k_s)',
                      regimeDesc: 'Exact component deconvolution: β_C,s = β_C,o − β_C,i (linear) and β_G,s = √(β_G,o² − β_G,i²) (quadratic), recombined via Langford Faddeeva Voigt.'
                    },
                    {
                      id: 'hw_voigt',
                      code: 'VOIGT-HW',
                      label: 'Halder-Wagner Voigt',
                      profileTag: 'Parabolic Approx.',
                      eq: 'β_s = β_obs · [1 − (β_inst / β_obs)²]',
                      regimeDesc: 'Parabolic Voigt approximation coupling Cauchy size and Gaussian strain without component inversion.'
                    },
                    {
                      id: 'linear',
                      code: 'CAUCHY',
                      label: 'Linear (Lorentzian)',
                      profileTag: 'φ → 0.637',
                      eq: 'β_s = β_obs − β_inst',
                      regimeDesc: 'Exact deconvolution when both instrumental and sample profiles are pure Cauchy/Lorentzian (size-dominated).'
                    },
                    {
                      id: 'squared',
                      code: 'GAUSS',
                      label: 'Quadratic (Gaussian)',
                      profileTag: 'φ → 0.939',
                      eq: 'β_s = √(β_obs² − β_inst²)',
                      regimeDesc: 'Exact deconvolution when both profiles follow pure Gaussian statistics (microstrain & slit optics).'
                    },
                    {
                      id: 'none',
                      code: 'RAW',
                      label: 'Uncorrected Bypass',
                      profileTag: 'β_inst = 0°',
                      eq: 'β_s = β_obs',
                      regimeDesc: 'Bypasses instrumental subtraction for ultra-broad nanocrystalline peaks (β_obs ≫ 10·β_inst).'
                    }
                  ];

                  const activeLawObj = subtractionLaws.find(l => l.id === decouplingMethod) || subtractionLaws[0];

                  return (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <label
                            className={`block text-[10px] font-black uppercase tracking-wider ${
                              dark ? 'text-slate-200' : 'text-slate-800'
                            }`}
                          >
                            1. Instrumental Broadening Subtraction Law
                          </label>
                          <span className={`text-[9px] font-mono ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                            Deconvolves diffractometer optics β_inst(2θ) from observed Area/I_max
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDecouplingMethod(recommendedLaw)}
                          className={`px-2 py-1 rounded-lg border text-[8.5px] font-mono font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                            decouplingMethod === recommendedLaw
                              ? dark
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                : 'bg-emerald-50 border-emerald-300 text-emerald-700'
                              : dark
                                ? 'bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/30 text-cyan-300'
                                : 'bg-cyan-50 hover:bg-cyan-100 border-cyan-200 text-cyan-700'
                          }`}
                          title={`Select optimal subtraction law for current Voigt shape factor φ = ${voigtShapePhi.toFixed(2)}`}
                        >
                          {decouplingMethod === recommendedLaw ? `Matched φ=${voigtShapePhi.toFixed(2)}` : `Auto-Match φ=${voigtShapePhi.toFixed(2)}`}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {subtractionLaws.map(law => {
                          const isSelected = decouplingMethod === law.id;
                          const isRec = recommendedLaw === law.id;
                          const preview = computeLawPreview(law.id);
                          const instPct = Math.max(0, 100 - preview.retentionPct);

                          return (
                            <button
                              key={law.id}
                              type="button"
                              onClick={() => setDecouplingMethod(law.id)}
                              className={`p-3 rounded-xl text-left transition-all border cursor-pointer flex flex-col justify-between font-mono tabular-nums ${
                                isSelected
                                  ? dark
                                    ? 'bg-pink-500/15 border-pink-500/60 text-white'
                                    : 'bg-pink-50/90 border-pink-400 text-slate-900'
                                  : dark
                                    ? 'bg-[#0A101C] border-slate-800/90 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                              }`}
                            >
                              <div>
                                {/* Card Top Row: Code + Profile Tag (unboxed metadata) */}
                                <div className="flex items-center justify-between gap-1.5 mb-1">
                                  <span
                                    className={`text-[9px] font-bold tracking-wider ${
                                      isSelected
                                        ? dark ? 'text-pink-300' : 'text-pink-700'
                                        : dark ? 'text-slate-400' : 'text-slate-500'
                                    }`}
                                  >
                                    {law.code}
                                    {isRec && (
                                      <span className={`ml-1.5 ${dark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                        · OPT φ
                                      </span>
                                    )}
                                  </span>
                                  <span className={`text-[8px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                                    {law.profileTag}
                                  </span>
                                </div>

                                {/* Title + Explicit Formula */}
                                <div
                                  className={`text-[10.5px] font-sans font-bold leading-tight mt-0.5 ${
                                    dark ? 'text-white' : 'text-slate-900'
                                  }`}
                                >
                                  {law.label}
                                </div>
                                <div
                                  className={`text-[9px] font-mono mt-1.5 px-2 py-1 rounded border ${
                                    isSelected
                                      ? dark
                                        ? 'bg-black/40 border-pink-500/30 text-pink-300'
                                        : 'bg-white border-pink-200 text-pink-700'
                                      : dark
                                        ? 'bg-black/40 border-white/5 text-slate-300'
                                        : 'bg-slate-50 border-slate-200 text-slate-700'
                                  }`}
                                >
                                  {law.eq}
                                </div>
                              </div>

                              {/* Live Sample vs Instrumental Broadening Split Bar */}
                              <div className={`mt-2.5 pt-2 border-t ${dark ? 'border-white/5' : 'border-slate-200/80'}`}>
                                <div className="flex items-center justify-between text-[8px] mb-1">
                                  <span className={`font-bold ${dark ? 'text-cyan-300' : 'text-cyan-700'}`}>
                                    ⟨β_s⟩ = {preview.meanSampleDeg > 0 ? `${preview.meanSampleDeg.toFixed(3)}°` : '—'}
                                  </span>
                                  <span className={dark ? 'text-slate-400' : 'text-slate-500'}>
                                    {preview.retentionPct.toFixed(0)}% / {instPct.toFixed(0)}%
                                  </span>
                                </div>
                                <div className={`w-full h-1.5 rounded-full overflow-hidden flex ${dark ? 'bg-slate-900' : 'bg-slate-200'}`}>
                                  <div
                                    className="h-full bg-cyan-500 transition-all duration-300"
                                    style={{ width: `${preview.retentionPct}%` }}
                                    title={`Sample broadening fraction: ${preview.retentionPct.toFixed(1)}%`}
                                  />
                                  <div
                                    className="h-full bg-amber-400/90 transition-all duration-300"
                                    style={{ width: `${instPct}%` }}
                                    title={`Subtracted instrumental fraction: ${instPct.toFixed(1)}%`}
                                  />
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Active Subtraction Law Diagnostic Note */}
                      <div
                        className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-[9px] font-mono ${
                          dark
                            ? 'bg-[#0A101C] border-slate-800/80 text-slate-400'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <span className="leading-relaxed">
                          <strong className={dark ? 'text-pink-300' : 'text-pink-700'}>{activeLawObj.code}:</strong> {activeLawObj.regimeDesc}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* =====================================================================
                    2. MULTI-REFLECTION SEPARATION FORMALISM (7-MODEL SOLVER)
                   ===================================================================== */}
                {(() => {
                  const bestFitItem = (result?.modelComparisons || []).find(m => m.isBestFit);
                  const bestMethodKey: IBSeparationMethodKey | null = bestFitItem
                    ? bestFitItem.modelName === 'Halder-Wagner'
                      ? 'hw'
                      : bestFitItem.modelName === 'Gaussian-WH'
                      ? 'gwh'
                      : (bestFitItem.modelName.toLowerCase() as IBSeparationMethodKey)
                    : null;

                  const formalisms: Array<{
                    id: IBSeparationMethodKey;
                    matchKey: string;
                    code: string;
                    title: string;
                    domainTag: string;
                    yAxis: string;
                    xAxis: string;
                    slopeMeaning: string;
                    interceptMeaning: string;
                    sizeFrom: 'INTERCEPT' | 'SLOPE';
                  }> = [
                    {
                      id: 'udm',
                      matchKey: 'UDM',
                      code: 'UDM',
                      title: 'Uniform Deformation',
                      domainTag: 'Cauchy–Cauchy',
                      yAxis: 'β_s · cosθ',
                      xAxis: '4 · sinθ',
                      slopeMeaning: 'Slope m = ε (Microstrain)',
                      interceptMeaning: 'Intercept c = Kλ / D_v',
                      sizeFrom: 'INTERCEPT'
                    },
                    {
                      id: 'usdm',
                      matchKey: 'USDM',
                      code: 'USDM',
                      title: 'Uniform Stress (Hooke)',
                      domainTag: 'Anisotropic E_hkl',
                      yAxis: 'β_s · cosθ',
                      xAxis: '4 · sinθ / E_hkl',
                      slopeMeaning: 'Slope m = σ (Uniform Stress)',
                      interceptMeaning: 'Intercept c = Kλ / D_v',
                      sizeFrom: 'INTERCEPT'
                    },
                    {
                      id: 'udedm',
                      matchKey: 'UDEDM',
                      code: 'UDEDM',
                      title: 'Energy Density (u)',
                      domainTag: 'Elastic Energy u',
                      yAxis: 'β_s · cosθ',
                      xAxis: '4 · sinθ · √(2/E_hkl)',
                      slopeMeaning: 'Slope m = √u (Energy Density)',
                      interceptMeaning: 'Intercept c = Kλ / D_v',
                      sizeFrom: 'INTERCEPT'
                    },
                    {
                      id: 'ssp',
                      matchKey: 'SSP',
                      code: 'SSP',
                      title: 'Size-Strain Plot',
                      domainTag: 'd-Weighted Voigt',
                      yAxis: '(d_hkl · β_s · cosθ)²',
                      xAxis: 'd_hkl² · β_s · cosθ',
                      slopeMeaning: 'Slope m = Kλ / D_v (Size)',
                      interceptMeaning: 'Intercept c = (2·ε·λ)²',
                      sizeFrom: 'SLOPE'
                    },
                    {
                      id: 'hw',
                      matchKey: 'Halder-Wagner',
                      code: 'H-W',
                      title: 'Halder-Wagner Voigt',
                      domainTag: 'Parabolic Voigt',
                      yAxis: '(β_s / tanθ)²',
                      xAxis: 'β_s / (tanθ · sinθ)',
                      slopeMeaning: 'Slope m = Kλ / D_v (Size)',
                      interceptMeaning: 'Intercept c = 16 · ε²',
                      sizeFrom: 'SLOPE'
                    },
                    {
                      id: 'mwh',
                      matchKey: 'mWH',
                      code: 'mWH',
                      title: 'Modified W-H (Ungár)',
                      domainTag: 'Dislocation C_hkl',
                      yAxis: 'β_s · cosθ',
                      xAxis: '4 · sinθ · √(C_hkl/C₀)',
                      slopeMeaning: 'Slope m = ε_disloc (Anisotropic)',
                      interceptMeaning: 'Intercept c = Kλ / D_v',
                      sizeFrom: 'INTERCEPT'
                    },
                    {
                      id: 'gwh',
                      matchKey: 'Gaussian-WH',
                      code: 'GWH',
                      title: 'Gaussian–WH (Quad)',
                      domainTag: 'Gauss–Gauss Limit',
                      yAxis: '(β_s · cosθ)²',
                      xAxis: '(4 · sinθ)²',
                      slopeMeaning: 'Slope m = ε² (Quadratic Strain)',
                      interceptMeaning: 'Intercept c = (Kλ / D_v)²',
                      sizeFrom: 'INTERCEPT'
                    }
                  ];

                  const activeFormalism = formalisms.find(f => f.id === separationMethod) || formalisms[0];

                  return (
                    <div className={`space-y-2.5 pt-2 border-t ${dark ? 'border-white/5' : 'border-slate-200'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <label
                            className={`block text-[10px] font-black uppercase tracking-wider ${
                              dark ? 'text-slate-200' : 'text-slate-800'
                            }`}
                          >
                            2. Multi-Reflection Separation Formalism
                          </label>
                          <span className={`text-[9px] font-mono ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                            Simultaneous 7-model KKT-NNLS regression with live D_v, ε, and R² ranking
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {bestMethodKey && (
                            <button
                              type="button"
                              onClick={() => setSeparationMethod(bestMethodKey)}
                              className={`px-2 py-1 rounded-lg border text-[8.5px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
                                dark
                                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
                                  : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-700'
                              }`}
                              title="Select formalism with highest statistical goodness-of-fit R²"
                            >
                              ★ Best ({bestFitItem?.modelName})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setActiveChartTab('modelMatrix')}
                            className={`px-2 py-1 rounded-lg border text-[8.5px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              dark
                                ? 'bg-white/5 hover:bg-pink-500/15 border-white/10 hover:border-pink-500/30 text-pink-300'
                                : 'bg-white hover:bg-pink-50 border-slate-200 hover:border-pink-300 text-pink-700'
                            }`}
                          >
                            Matrix →
                          </button>
                        </div>
                      </div>

                      {/* 7 Formalism Cards Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {formalisms.map(f => {
                          const comp = (result?.modelComparisons || []).find(
                            c => c.modelName.toUpperCase() === f.matchKey.toUpperCase()
                          );
                          const isSelected = separationMethod === f.id;
                          const r2Val = comp ? comp.rSquared : 0;
                          const r2Pct = Math.min(100, Math.max(0, r2Val * 100));

                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setSeparationMethod(f.id)}
                              className={`p-3 rounded-xl text-left transition-all border cursor-pointer flex flex-col justify-between font-mono tabular-nums ${
                                isSelected
                                  ? dark
                                    ? 'bg-pink-500/15 border-pink-500/60 text-white'
                                    : 'bg-pink-50/90 border-pink-400 text-slate-900'
                                  : dark
                                    ? 'bg-[#0A101C] border-slate-800/90 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                              }`}
                            >
                              <div>
                                {/* Header Row: Code + Domain + R² (unboxed metadata) */}
                                <div className="flex items-center justify-between gap-1 mb-1">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                      className={`text-[9px] font-bold tracking-wider ${
                                        isSelected
                                          ? dark ? 'text-pink-300' : 'text-pink-700'
                                          : dark ? 'text-slate-300' : 'text-slate-700'
                                      }`}
                                    >
                                      {f.code}
                                    </span>
                                    <span className={`text-[8px] truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                                      · {f.domainTag}
                                    </span>
                                  </div>
                                  {comp && (
                                    <span
                                      className={`text-[8.5px] font-bold shrink-0 ${
                                        comp.isBestFit
                                          ? dark ? 'text-emerald-400' : 'text-emerald-600'
                                          : dark ? 'text-slate-400' : 'text-slate-500'
                                      }`}
                                    >
                                      {comp.isBestFit ? '★ ' : ''}R²={comp.rSquared.toFixed(3)}
                                    </span>
                                  )}
                                </div>

                                {/* Model Title & Linear Coordinates */}
                                <div
                                  className={`text-[10.5px] font-sans font-bold leading-tight mt-0.5 ${
                                    dark ? 'text-white' : 'text-slate-900'
                                  }`}
                                >
                                  {f.title}
                                </div>
                                <div
                                  className={`text-[8px] mt-1 px-1.5 py-0.5 rounded border truncate ${
                                    dark
                                      ? 'bg-black/40 border-white/5 text-slate-400'
                                      : 'bg-slate-50 border-slate-200 text-slate-600'
                                  }`}
                                >
                                  Y: {f.yAxis} · X: {f.xAxis}
                                </div>
                              </div>

                              {/* Live Extracted D_v & Strain + R² Bar */}
                              <div className={`mt-2.5 pt-2 border-t space-y-1.5 ${dark ? 'border-white/5' : 'border-slate-200/80'}`}>
                                <div className="flex items-center justify-between text-[8.5px]">
                                  <span className={`font-bold ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                                    Dv = {comp && comp.sizeNm > 0 ? `${comp.sizeNm < 100 ? comp.sizeNm.toFixed(1) : comp.sizeNm.toFixed(0)} nm` : '—'}
                                  </span>
                                  <span className={`font-bold ${dark ? 'text-cyan-300' : 'text-cyan-700'}`}>
                                    ε = {comp ? `${(comp.strainPercent / 100 * 1000).toFixed(2)}×10⁻³` : '—'}
                                  </span>
                                </div>
                                <div className={`w-full h-1 rounded-full overflow-hidden ${dark ? 'bg-slate-900' : 'bg-slate-200'}`}>
                                  <div
                                    className={`h-full transition-all duration-300 ${
                                      comp?.isBestFit ? 'bg-emerald-500' : isSelected ? 'bg-pink-500' : dark ? 'bg-slate-600' : 'bg-slate-400'
                                    }`}
                                    style={{ width: `${r2Pct}%` }}
                                  />
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Active Formalism Linear Operator Mapping Inspector */}
                      <div
                        className={`p-3 rounded-xl border space-y-2 font-mono tabular-nums ${
                          dark
                            ? 'bg-[#0A101C] border-slate-800/90'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div
                          className={`flex items-center justify-between text-[9px] border-b pb-1.5 ${
                            dark ? 'border-white/5' : 'border-slate-200'
                          }`}
                        >
                          <span className={`font-bold uppercase ${dark ? 'text-white' : 'text-slate-900'}`}>
                            Active Mapping:{' '}
                            <span className={dark ? 'text-pink-300' : 'text-pink-600'}>{activeFormalism.title}</span>
                          </span>
                          <span
                            className={`text-[8.5px] font-bold ${
                              activeFormalism.sizeFrom === 'SLOPE'
                                ? dark ? 'text-cyan-400' : 'text-cyan-700'
                                : dark ? 'text-emerald-400' : 'text-emerald-700'
                            }`}
                          >
                            D_v from {activeFormalism.sizeFrom}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-[8.5px]">
                          <div
                            className={`p-2 rounded-lg border ${
                              dark ? 'bg-black/40 border-white/5' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <span className="text-slate-500 block uppercase text-[7.5px]">Slope (m)</span>
                            <span className={`font-bold block truncate mt-0.5 ${dark ? 'text-cyan-300' : 'text-cyan-700'}`}>
                              {activeFormalism.slopeMeaning}
                            </span>
                            <span className={`block mt-0.5 truncate ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                              {result ? result.regression.slope.toExponential(2) : '—'}
                            </span>
                          </div>
                          <div
                            className={`p-2 rounded-lg border ${
                              dark ? 'bg-black/40 border-white/5' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <span className="text-slate-500 block uppercase text-[7.5px]">Intercept (c)</span>
                            <span className={`font-bold block truncate mt-0.5 ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                              {activeFormalism.interceptMeaning}
                            </span>
                            <span className={`block mt-0.5 truncate ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                              {result ? result.regression.intercept.toExponential(2) : '—'}
                            </span>
                          </div>
                          <div
                            className={`p-2 rounded-lg border ${
                              dark ? 'bg-black/40 border-purple-500/25' : 'bg-purple-50/70 border-purple-200'
                            }`}
                          >
                            <span className={`block uppercase text-[7.5px] font-bold ${dark ? 'text-purple-400' : 'text-purple-700'}`}>
                              Fit R²
                            </span>
                            <span className={`font-bold block truncate mt-0.5 ${dark ? 'text-white' : 'text-slate-900'}`}>
                              {result ? result.regression.rSquared.toFixed(4) : '—'}
                            </span>
                            <span className={`block mt-0.5 truncate ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                              Adj {result?.regression.adjustedRSquared !== undefined ? result.regression.adjustedRSquared.toFixed(3) : '—'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* =====================================================================
                          3. REGRESSION ESTIMATOR & EXACT VOIGT NONLINEAR SOLVER
                         ===================================================================== */}
                      {(() => {
                        const estimators: Array<{
                          id: IBRegressionMethodKey;
                          code: string;
                          label: string;
                          tag: string;
                          desc: string;
                        }> = [
                          {
                            id: 'exact_voigt_nls',
                            code: 'VOIGT-NLS',
                            label: 'Exact Faddeeva–Voigt LM',
                            tag: 'ZERO-BIAS',
                            desc: 'Direct nonlinear Levenberg–Marquardt fit of β_s = β_G / erfcx(k) in breadth space. Eliminates Cauchy (UDM) and parabolic (HW/SSP) linearization bias.'
                          },
                          {
                            id: 'wls_jacobian',
                            code: 'WLS-JAC',
                            label: 'Jacobian Inverse-Var WLS',
                            tag: 'BLUE',
                            desc: 'Propagates σ_β through |∂Y/∂β| so low-angle peaks cannot hijack HW, SSP, or GWH squared transforms.'
                          },
                          {
                            id: 'robust_huber',
                            code: 'HUBER-IRLS',
                            label: 'Robust Huber IRLS',
                            tag: 'OUTLIER-SAFE',
                            desc: 'Iteratively downweights anisotropic or noisy reflections via MAD scale without hard-deleting peaks.'
                          },
                          {
                            id: 'ols',
                            code: 'OLS-KKT',
                            label: 'Centered Ordinary LS',
                            tag: 'TEXTBOOK',
                            desc: 'Equal-weight centered linear regression with non-negative KKT boundary projection.'
                          }
                        ];

                        const activeEst = estimators.find(e => e.id === regressionMethod) || estimators[1];
                        const voigtBm = result?.exactVoigtBenchmark;
                        const udmComp = (result?.modelComparisons || []).find(m => m.modelName === 'UDM');
                        const hwComp = (result?.modelComparisons || []).find(m => m.modelName === 'Halder-Wagner');

                        return (
                          <div className={`space-y-2.5 pt-3 border-t font-mono tabular-nums ${dark ? 'border-white/5' : 'border-slate-200'}`}>
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <label
                                  className={`block text-[10px] font-sans font-black uppercase tracking-wider ${
                                    dark ? 'text-slate-200' : 'text-slate-800'
                                  }`}
                                >
                                  3. Regression Estimator &amp; Weighting
                                </label>
                                <span className={`text-[9px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                                  Controls how reflection variance and Voigt curvature are solved
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setRegressionMethod('exact_voigt_nls')}
                                className={`px-2 py-1 rounded-lg border text-[8.5px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                                  regressionMethod === 'exact_voigt_nls'
                                    ? dark
                                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                      : 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                    : dark
                                      ? 'bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/30 text-cyan-300'
                                      : 'bg-cyan-50 hover:bg-cyan-100 border-cyan-200 text-cyan-700'
                                }`}
                                title="Switch to direct Exact Langford–Faddeeva Voigt Nonlinear Least Squares"
                              >
                                {regressionMethod === 'exact_voigt_nls' ? 'Exact Voigt Active' : 'Use Exact Voigt'}
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                              {estimators.map(est => {
                                const isSel = regressionMethod === est.id;
                                return (
                                  <button
                                    key={est.id}
                                    type="button"
                                    onClick={() => setRegressionMethod(est.id)}
                                    className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                                      isSel
                                        ? dark
                                          ? 'bg-pink-500/15 border-pink-500/60 text-white'
                                          : 'bg-pink-50/90 border-pink-400 text-slate-900'
                                        : dark
                                          ? 'bg-[#0A101C] border-slate-800/90 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                                          : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1 mb-1">
                                      <span
                                        className={`text-[8.5px] font-bold tracking-wider ${
                                          isSel
                                            ? dark ? 'text-pink-300' : 'text-pink-700'
                                            : dark ? 'text-slate-300' : 'text-slate-700'
                                        }`}
                                      >
                                        {est.code}
                                      </span>
                                      <span
                                        className={`text-[7.5px] font-bold ${
                                          est.id === 'exact_voigt_nls'
                                            ? dark ? 'text-emerald-400' : 'text-emerald-600'
                                            : dark ? 'text-slate-500' : 'text-slate-500'
                                        }`}
                                      >
                                        {est.tag}
                                      </span>
                                    </div>
                                    <div
                                      className={`text-[10px] font-sans font-bold leading-tight ${
                                        dark ? 'text-white' : 'text-slate-900'
                                      }`}
                                    >
                                      {est.label}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>

                            {/* Active Estimator Explanation + Live Exact Voigt Parity & Convention Breakdown */}
                            <div
                              className={`p-3 rounded-xl border space-y-2.5 text-[8.5px] ${
                                dark
                                  ? 'bg-[#0A101C] border-slate-800/90'
                                  : 'bg-white border-slate-200'
                              }`}
                            >
                              <p className={`leading-relaxed ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                                <strong className={dark ? 'text-pink-300' : 'text-pink-700'}>{activeEst.code}:</strong> {activeEst.desc}
                              </p>

                              {voigtBm && result && (
                                <div className={`grid grid-cols-2 gap-2 pt-2 border-t ${dark ? 'border-white/5' : 'border-slate-200'}`}>
                                  <div
                                    className={`p-2 rounded-lg border ${
                                      dark
                                        ? 'bg-black/40 border-emerald-500/25'
                                        : 'bg-emerald-50/70 border-emerald-200'
                                    }`}
                                  >
                                    <span className={`text-[7.5px] uppercase font-bold block ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                                      Exact Voigt NLS Truth
                                    </span>
                                    <div className={`text-[10px] font-bold mt-0.5 ${dark ? 'text-white' : 'text-slate-900'}`}>
                                      Dv = {voigtBm.sizeNm.toFixed(1)} nm · ε = {(voigtBm.strainPercent * 10).toFixed(2)}×10⁻³
                                    </div>
                                    <div className={`text-[7.5px] mt-0.5 ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                                      R²(β) = {voigtBm.rSquaredBeta.toFixed(4)} · LM {voigtBm.iterations} it
                                    </div>
                                  </div>
                                  <div
                                    className={`p-2 rounded-lg border ${
                                      dark
                                        ? 'bg-black/40 border-cyan-500/25'
                                        : 'bg-cyan-50/70 border-cyan-200'
                                    }`}
                                  >
                                    <span className={`text-[7.5px] uppercase font-bold block ${dark ? 'text-cyan-400' : 'text-cyan-700'}`}>
                                      Size &amp; Strain Conventions
                                    </span>
                                    <div className={`text-[9.5px] font-bold mt-0.5 ${dark ? 'text-white' : 'text-slate-900'}`}>
                                      D_sph = {result.meanSphericalDiameterNm?.toFixed(1)} nm (4/3·Dv)
                                    </div>
                                    <div className={`text-[7.5px] mt-0.5 ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                                      RMS={((result.rmsStrainPercent || 0) * 10).toFixed(2)} · 2ε={((result.halderWagnerStrain2EpsPercent || 0) * 10).toFixed(2)}×10⁻³
                                    </div>
                                  </div>
                                </div>
                              )}

                              {udmComp && hwComp && voigtBm && (
                                <div className={`pt-2 border-t text-[8px] space-y-1 ${dark ? 'border-white/5 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
                                  <div className={`flex items-center justify-between font-bold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                                    <span>Physics Parity (Cauchy vs Voigt vs Parabolic)</span>
                                    {result?.regression.weightedEffectiveN !== undefined && (
                                      <span className={dark ? 'text-purple-300' : 'text-purple-700'}>
                                        N_eff={result.regression.weightedEffectiveN.toFixed(1)}
                                        {result.regression.downweightedOutlierCount ? ` · ${result.regression.downweightedOutlierCount} Huber↓` : ''}
                                      </span>
                                    )}
                                  </div>
                                  <div className="grid grid-cols-3 gap-1.5 text-[7.5px]">
                                    <div
                                      className={`px-1.5 py-1 rounded border ${
                                        dark ? 'bg-black/30 border-white/5' : 'bg-slate-50 border-slate-200'
                                      }`}
                                    >
                                      <span className="text-slate-500 block">UDM (Cauchy)</span>
                                      <span className={`block ${dark ? 'text-slate-200' : 'text-slate-800'}`}>
                                        {udmComp.sizeNm.toFixed(1)} nm / {(udmComp.strainPercent * 10).toFixed(2)}
                                      </span>
                                      <span className={`block ${dark ? 'text-purple-300/90' : 'text-purple-700'}`}>
                                        R²={udmComp.rSquared.toFixed(4)}
                                      </span>
                                    </div>
                                    <div
                                      className={`px-1.5 py-1 rounded border ${
                                        dark ? 'bg-black/30 border-emerald-500/25' : 'bg-emerald-50/70 border-emerald-200'
                                      }`}
                                    >
                                      <span className={`block ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>Exact Voigt</span>
                                      <span className={`font-bold block ${dark ? 'text-white' : 'text-slate-900'}`}>
                                        {voigtBm.sizeNm.toFixed(1)} nm / {(voigtBm.strainPercent * 10).toFixed(2)}
                                      </span>
                                      <span className={`block ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                                        R²={voigtBm.rSquaredBeta.toFixed(4)}
                                      </span>
                                    </div>
                                    <div
                                      className={`px-1.5 py-1 rounded border ${
                                        dark ? 'bg-black/30 border-white/5' : 'bg-slate-50 border-slate-200'
                                      }`}
                                    >
                                      <span className="text-slate-500 block">H–W (Parabolic)</span>
                                      <span className={`block ${dark ? 'text-slate-200' : 'text-slate-800'}`}>
                                        {hwComp.sizeNm.toFixed(1)} nm / {(hwComp.strainPercent * 10).toFixed(2)}
                                      </span>
                                      <span className={`block ${dark ? 'text-purple-300/90' : 'text-purple-700'}`}>
                                        R²={hwComp.rSquared.toFixed(4)}
                                      </span>
                                    </div>
                                  </div>
                                  <p className={`text-[7.5px] leading-snug pt-0.5 ${dark ? 'text-slate-500' : 'text-slate-500'}`}>
                                    Note: Linear UDM assumes Cauchy–Cauchy additivity (underestimates ε on Voigt peaks), Halder–Wagner approximates β²≈β_Cβ+β_G², and Exact Voigt NLS solves β_s=β_G/erfcx(k) directly without linearization bias.
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* STAGE 4: Continuum Elasticity, Density & Dislocation Physics */}
            {(configSection === 'all' || configSection === 'continuum') && (
              <div
                className={`p-4 rounded-xl border space-y-3.5 font-mono tabular-nums ${
                  dark
                    ? 'bg-[#070D18] border-slate-800/90'
                    : 'bg-slate-50/70 border-slate-200'
                }`}
              >
                <div
                  className={`flex items-center justify-between border-b pb-2.5 font-sans ${
                    dark ? 'border-white/5' : 'border-slate-200'
                  }`}
                >
                  <span
                    className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-2 ${
                      dark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    <Cpu className={`w-3.5 h-3.5 ${dark ? 'text-cyan-400' : 'text-cyan-600'}`} />
                    04. Continuum &amp; Dislocation Constants
                  </span>
                  <span className={`text-[9px] font-mono ${dark ? 'text-cyan-300' : 'text-cyan-700'}`}>
                    Anisotropic E_hkl
                  </span>
                </div>

                {/* Young's Modulus E_0 */}
                <div
                  className={`rounded-xl border p-3 space-y-2 ${
                    dark ? 'bg-[#0A101C] border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex justify-between items-center text-[10px]">
                    <span className={`font-sans font-bold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Young&apos;s Modulus (E₀)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        max="1000"
                        value={String(youngsModulusGPa) === 'NaN' ? '' : youngsModulusGPa}
                        onChange={(e) => setYoungsModulusGPa(parseFloat(e.target.value) || 130)}
                        className={`w-16 px-2 py-0.5 border rounded text-right text-xs font-bold outline-none ${
                          dark
                            ? 'bg-[#070D18] text-pink-300 border-slate-700'
                            : 'bg-slate-50 text-pink-700 border-slate-200'
                        }`}
                      />
                      <span className={`text-[9px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>GPa</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="500"
                    step="1"
                    value={String(youngsModulusGPa) === 'NaN' ? 130 : youngsModulusGPa}
                    onChange={(e) => setYoungsModulusGPa(parseInt(e.target.value, 10) || 130)}
                    className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-pink-500 ${
                      dark ? 'bg-slate-800' : 'bg-slate-200'
                    }`}
                  />
                  <div className="grid grid-cols-5 gap-1">
                    {[
                      { name: 'Al', val: 70 },
                      { name: 'Si', val: 130 },
                      { name: 'ZnO', val: 140 },
                      { name: 'Fe', val: 211 },
                      { name: 'CeO₂', val: 220 }
                    ].map(preset => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => setYoungsModulusGPa(preset.val)}
                        className={`py-1 rounded border text-[8.5px] font-bold transition-colors cursor-pointer ${
                          youngsModulusGPa === preset.val
                            ? dark
                              ? 'bg-pink-500/20 border-pink-500/50 text-pink-300'
                              : 'bg-pink-50 border-pink-300 text-pink-700'
                            : dark
                              ? 'bg-[#070D18] border-slate-800 text-slate-400 hover:text-slate-200'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {preset.name} ({preset.val})
                      </button>
                    ))}
                  </div>
                </div>

                {/* Material Density & Burgers Vector b */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div
                    className={`rounded-xl border p-3 space-y-1.5 ${
                      dark ? 'bg-[#0A101C] border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex justify-between items-center text-[9px]">
                      <span className={`font-sans font-bold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Density (ρ)
                      </span>
                      <span className={`font-bold ${dark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                        {materialDensityGcm3.toFixed(2)} g/cm³
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1.0"
                      max="19.5"
                      step="0.05"
                      value={String(materialDensityGcm3) === 'NaN' ? 2.33 : materialDensityGcm3}
                      onChange={(e) => setMaterialDensityGcm3(parseFloat(e.target.value) || 2.33)}
                      className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-emerald-500 ${
                        dark ? 'bg-slate-800' : 'bg-slate-200'
                      }`}
                    />
                    <div className="text-[8px] text-slate-500 truncate">
                      SSA = {result?.specificSurfaceAreaM2g ? `${result.specificSurfaceAreaM2g.toFixed(1)} m²/g` : '6000/(ρ·D)'}
                    </div>
                  </div>

                  <div
                    className={`rounded-xl border p-3 space-y-1.5 ${
                      dark ? 'bg-[#0A101C] border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex justify-between items-center text-[9px]">
                      <span className={`font-sans font-bold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Burgers (b)
                      </span>
                      <span className={`font-bold ${dark ? 'text-amber-300' : 'text-amber-700'}`}>
                        {burgersVectorNm.toFixed(3)} nm
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.18"
                      max="0.55"
                      step="0.002"
                      value={burgersVectorNm}
                      onChange={(e) => setBurgersVectorNm(parseFloat(e.target.value) || 0.25)}
                      className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-amber-500 ${
                        dark ? 'bg-slate-800' : 'bg-slate-200'
                      }`}
                    />
                    <div className="flex gap-1">
                      {[
                        { label: 'Fe', b: 0.248 },
                        { label: 'Cu', b: 0.256 },
                        { label: 'Si', b: 0.384 }
                      ].map(item => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => setBurgersVectorNm(item.b)}
                          className={`flex-1 py-0.5 rounded border text-[8px] font-bold transition-colors cursor-pointer ${
                            Math.abs(burgersVectorNm - item.b) < 0.003
                              ? dark
                                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                                : 'bg-amber-50 border-amber-300 text-amber-700'
                              : dark
                                ? 'bg-[#070D18] border-slate-800 text-slate-400 hover:text-slate-200'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Refined Reflections Data Manager for IB Advanced */}
            <IBAdvancedPeakDataManager
              inputData={inputData}
              onInputChange={(newData) => {
                setInputData(newData);
                setSelectedMaterial('Custom Data');
              }}
              wavelength={wavelength}
              constantK={constantK}
              instBetaIB={instBetaIB}
              instrumentalMode={instrumentalMode}
              cagliotiParams={{ U: cagliotiU, V: cagliotiV, W: cagliotiW }}
              decouplingMethod={decouplingMethod}
              materialDensityGcm3={materialDensityGcm3}
              youngsModulusGPa={youngsModulusGPa}
              excludedIndices={excludedIndices}
              onToggleExcludePeak={toggleExcludePeak}
              onResetExclusions={resetExclusions}
              selectedMaterial={selectedMaterial}
              materialPresets={MATERIAL_PRESETS}
              onSelectPreset={(preset) => {
                setSelectedMaterial(preset.label);
                setInputData(preset.data);
                if (preset.youngsModulus) setYoungsModulusGPa(preset.youngsModulus);
                if (preset.density) setMaterialDensityGcm3(preset.density);
                setExcludedIndices([]);
                setAdvisorReport(null);
              }}
              result={result}
            />

            {/* Primary Execution Button */}
            {!isSimulationRunning ? (
              <button
                type="button"
                onClick={handleCalculateWithSimulation}
                disabled={parseIBAdvancedInput(inputData).length < 2}
                className={`w-full py-3.5 px-4 font-bold uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-2.5 text-xs ${
                  parseIBAdvancedInput(inputData).length >= 2
                    ? 'bg-pink-600 hover:bg-pink-500 text-white cursor-pointer shadow-sm'
                    : dark
                      ? 'bg-[#070D18] text-slate-600 cursor-not-allowed border border-slate-800'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                }`}
              >
                <TrendingUp className="w-4 h-4" />
                <span>Run {separationMethod.toUpperCase()} Regression &amp; Voigt Solver</span>
              </button>
            ) : (
              <div
                className={`p-4 rounded-xl border ${
                  dark
                    ? 'bg-[#070D18] border-pink-500/30'
                    : 'bg-pink-50/60 border-pink-200'
                }`}
              >
                <h4
                  className={`text-[10px] font-black uppercase tracking-wider mb-3 flex items-center gap-2 ${
                    dark ? 'text-slate-200' : 'text-slate-800'
                  }`}
                >
                  <Loader2 className={`w-4 h-4 animate-spin ${dark ? 'text-pink-400' : 'text-pink-600'}`} /> Running Regression Pipeline
                </h4>
                <div className="space-y-2 w-full flex flex-col">
                  {[
                    { step: 1, label: 'Parsing Profile Breadths & HKL Planes', icon: Database },
                    { step: 2, label: 'Calibrating Instrumental Broadening Curve', icon: FlaskConical },
                    { step: 3, label: `Decoupling Broadening (${decouplingMethod.toUpperCase()})`, icon: Activity },
                    { step: 4, label: `Executing ${separationMethod.toUpperCase()} Regression`, icon: Layers },
                    { step: 5, label: 'Deriving Microstructural Elastic & Defect Tensors', icon: CheckCircle }
                  ].map((s) => {
                    const Icon = s.icon;
                    const isActive = simulationStep === s.step;
                    const isDone = simulationStep > s.step;
                    return (
                      <div key={s.step} className={`flex items-center gap-2.5 w-full transition-opacity ${isActive ? 'opacity-100' : isDone ? 'opacity-65' : 'opacity-30'}`}>
                        <div
                          className={`p-1.5 rounded-lg border shrink-0 ${
                            isActive
                              ? dark ? 'bg-pink-500/20 border-pink-500/50 text-pink-400' : 'bg-pink-100 border-pink-300 text-pink-700'
                              : isDone
                              ? dark ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400' : 'bg-emerald-100 border-emerald-300 text-emerald-700'
                              : dark ? 'bg-slate-800 border-white/5 text-slate-500' : 'bg-white border-slate-200 text-slate-400'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                        </div>
                        <span
                          className={`text-[9px] font-mono font-bold uppercase ${
                            isActive
                              ? dark ? 'text-pink-300' : 'text-pink-700'
                              : isDone
                              ? dark ? 'text-emerald-300' : 'text-emerald-700'
                              : 'text-slate-500'
                          }`}
                        >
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

      {/* Results Column */}
      <div className="lg:col-span-8 space-y-6">
        {result && (
          <ScientificMathControl
            title={`Size-Strain Separation (${separationMethod.toUpperCase()} Model)`}
            formula={getMethodFormula()}
            description={`${
              separationMethod === 'udm'
                ? 'Uniform Deformation Model (UDM, Cauchy–Cauchy additive limit)'
                : separationMethod === 'usdm'
                ? 'Uniform Stress Deformation Model (USDM) with cubic anisotropic E_hkl'
                : separationMethod === 'hw'
                ? 'Halder-Wagner (HW) parabolic Voigt size–strain separation'
                : separationMethod === 'ssp'
                ? 'Size-Strain Plot (SSP) d-weighted parabolic Voigt separation'
                : separationMethod === 'mwh'
                ? 'Modified Williamson-Hall (Ungár) with dislocation contrast factors C_hkl'
                : separationMethod === 'gwh'
                ? 'Gaussian–Gaussian Quadratic Williamson-Hall (GWH) variance convolution limit'
                : 'Uniform Deformation Energy Density Model (UDEDM)'
            } separating lattice microstrain and volume-weighted crystallite size.`}
            variables={[
              { symbol: 'K', name: 'Scherrer Shape Factor', value: constantK, unit: '' },
              { symbol: 'λ', name: 'X-Ray Wavelength', value: wavelength, unit: 'Å' },
              { symbol: 'm', name: 'Regression Slope', value: result.regression.slope, unit: '' },
              { symbol: 'c', name: 'Regression Intercept', value: result.regression.intercept, unit: '' },
              { symbol: 'E', name: "Young's Modulus", value: youngsModulusGPa, unit: 'GPa' },
              { symbol: 'R²', name: 'Goodness of Fit', value: result.regression.rSquared, unit: '' }
            ]}
            result={result.sizeInterceptNm}
            resultUnit="nm"
            resultName="Volume-Weighted Crystallite Size (D_V)"
          />
        )}

        {/* 5-Card Executive KPI Strip with Live Physics Micro-Visualizations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* KPI 1: Volume-Weighted Crystallite Size */}
          <div
            className={`p-4 rounded-xl border flex flex-col justify-between font-mono tabular-nums ${
              dark ? 'bg-[#0B0F19] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-1.5 mb-2">
                <span className={`text-[10px] font-sans font-semibold ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                  Volume Size (D_v)
                </span>
                {result?.fitRegime && result.fitRegime !== 'standard_ols' && (
                  <span
                    className={`text-[9px] font-semibold ${
                      result.fitRegime === 'exact_voigt_nls'
                        ? dark
                          ? 'text-emerald-300'
                          : 'text-emerald-700'
                        : dark
                        ? 'text-amber-300'
                        : 'text-amber-700'
                    }`}
                    title={
                      result.fitRegime === 'exact_voigt_nls'
                        ? 'Direct Langford–Faddeeva Exact Voigt Nonlinear Least Squares in breadth space'
                        : result.fitRegime === 'voigt_regularized'
                        ? 'Unconstrained OLS intercept ≤ 0 regularized via Halder-Wagner Parabolic Voigt coupling'
                        : 'Non-Negative Least Squares zero-strain boundary'
                    }
                  >
                    {result.fitRegime === 'exact_voigt_nls'
                      ? 'Voigt-LM'
                      : result.fitRegime === 'voigt_regularized'
                      ? 'Voigt-Reg'
                      : 'NNLS ε=0'}
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-1.5 mb-2">
                <span className={`text-2xl font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {result && result.sizeInterceptNm > 0
                    ? result.sizeInterceptNm < 100
                      ? result.sizeInterceptNm.toFixed(2)
                      : result.sizeInterceptNm.toFixed(1)
                    : '—'}
                </span>
                <span className={`text-xs font-semibold ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>nm</span>
                {result?.sizeErrorNm && result.sizeErrorNm > 0 ? (
                  <span className="text-[10px] text-slate-500">±{result.sizeErrorNm.toFixed(1)}</span>
                ) : null}
              </div>
              <KpiIBDomainPolydispersityBar
                dVolNm={result?.sizeInterceptNm ?? 0}
                dAreaNm={result?.areaWeightedSizeNm}
                dSphNm={result?.meanSphericalDiameterNm}
                dark={dark}
              />
            </div>
            <div
              className={`mt-2.5 pt-2 border-t text-[9px] flex items-center justify-between gap-1 ${
                dark ? 'border-slate-800/80 text-slate-400' : 'border-slate-200/80 text-slate-600'
              }`}
            >
              <span title="Langford-Voigt Area-Weighted Column Length Da">
                D_a {result?.areaWeightedSizeNm ? result.areaWeightedSizeNm.toFixed(1) : '—'} nm
              </span>
              <span
                className={dark ? 'text-emerald-400/90' : 'text-emerald-700'}
                title="Stokes-Wilson Spherical Grain Diameter D_sph = (4/3) Dv and Log-Normal Polydispersity σ_g"
              >
                σ_g {result?.logNormalSigmaG ? result.logNormalSigmaG.toFixed(2) : '—'}
              </span>
            </div>
          </div>

          {/* KPI 2: Lattice Microstrain */}
          <div
            className={`p-4 rounded-xl border flex flex-col justify-between font-mono tabular-nums ${
              dark ? 'bg-[#0B0F19] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-1.5 mb-2">
                <span className={`text-[10px] font-sans font-semibold ${dark ? 'text-cyan-400' : 'text-sky-700'}`}>
                  Microstrain (ε)
                </span>
                <span className="text-[9px] text-slate-500">Stokes–Wilson</span>
              </div>
              <div className="flex items-baseline gap-1.5 mb-2">
                <span className={`text-2xl font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {result ? ((result.strainPercent / 100) * 1000).toFixed(2) : '—'}
                </span>
                <span className={`text-[10px] font-semibold ${dark ? 'text-cyan-400' : 'text-sky-700'}`}>×10⁻³</span>
              </div>
              <KpiIBVoigtStrainGauge
                strainPercent={result?.strainPercent ?? 0}
                rmsStrainPercent={result?.rmsStrainPercent}
                dark={dark}
              />
            </div>
            <div
              className={`mt-2.5 pt-2 border-t text-[9px] truncate ${
                dark ? 'border-slate-800/80 text-slate-400' : 'border-slate-200/80 text-slate-600'
              }`}
              title="ε = β_S / (4 tanθ) upper-bound strain; RMS = √(2/π)·ε; 2ε = Halder-Wagner factor-of-2 convention"
            >
              {result
                ? `RMS ${((result.rmsStrainPercent || 0) * 10).toFixed(2)} · 2ε ${((result.halderWagnerStrain2EpsPercent || 0) * 10).toFixed(2)}×10⁻³`
                : '—'}
            </div>
          </div>

          {/* KPI 3: Lattice Stress & Elastic Energy */}
          <div
            className={`p-4 rounded-xl border flex flex-col justify-between font-mono tabular-nums ${
              dark ? 'bg-[#0B0F19] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-1.5 mb-2">
                <span className={`text-[10px] font-sans font-semibold ${dark ? 'text-pink-400' : 'text-pink-700'}`}>
                  Lattice Stress (σ)
                </span>
                <span className="text-[9px] text-slate-500">Hooke E_hkl</span>
              </div>
              <div className="flex items-baseline gap-1.5 mb-2">
                <span className={`text-2xl font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {result && result.stressMPa !== undefined ? result.stressMPa.toFixed(1) : '—'}
                </span>
                <span className={`text-[10px] font-semibold ${dark ? 'text-pink-400' : 'text-pink-700'}`}>MPa</span>
              </div>
              <KpiIBStressEnergyMeter
                stressMPa={result?.stressMPa}
                energyKjM3={result?.energyDensityKjM3}
                youngsModulusGPa={youngsModulusGPa}
                dark={dark}
              />
            </div>
            <div
              className={`mt-2.5 pt-2 border-t text-[9px] truncate ${
                dark ? 'border-slate-800/80 text-slate-400' : 'border-slate-200/80 text-slate-600'
              }`}
            >
              {result?.stressErrorMPa ? `±${result.stressErrorMPa.toFixed(1)} MPa · ` : ''}u = {result?.energyDensityKjM3?.toFixed(2) || '—'} kJ/m³
            </div>
          </div>

          {/* KPI 4: Dislocation Density & SSA */}
          <div
            className={`p-4 rounded-xl border flex flex-col justify-between font-mono tabular-nums ${
              dark ? 'bg-[#0B0F19] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-1.5 mb-2">
                <span className={`text-[10px] font-sans font-semibold ${dark ? 'text-amber-400' : 'text-amber-700'}`}>
                  Dislocation (ρ_WS)
                </span>
                <span className="text-[9px] text-slate-500">b={burgersVectorNm}nm</span>
              </div>
              <div className="flex items-baseline gap-1.5 mb-2">
                <span className={`text-2xl font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {result?.dislocationDensity10_14 !== undefined && result.dislocationDensity10_14 > 0
                    ? result.dislocationDensity10_14.toFixed(2)
                    : result?.williamsonDollarDislocation10_14 !== undefined
                    ? result.williamsonDollarDislocation10_14.toFixed(2)
                    : '—'}
                </span>
                <span className={`text-[10px] font-semibold ${dark ? 'text-amber-400' : 'text-amber-700'}`}>×10¹⁴ m⁻²</span>
              </div>
              <KpiIBDislocationField
                dislocation10_14={result?.dislocationDensity10_14 ?? result?.williamsonDollarDislocation10_14 ?? 0}
                dark={dark}
              />
            </div>
            <div
              className={`mt-2.5 pt-2 border-t text-[9px] flex items-center justify-between gap-1 ${
                dark ? 'border-slate-800/80 text-slate-400' : 'border-slate-200/80 text-slate-600'
              }`}
            >
              <span>1/D² {result?.williamsonDollarDislocation10_14?.toFixed(2) || '—'}</span>
              <span>SSA {result?.specificSurfaceAreaM2g !== undefined ? `${result.specificSurfaceAreaM2g.toFixed(1)}` : '—'}</span>
            </div>
          </div>

          {/* KPI 5: Fit Quality R² */}
          <div
            className={`p-4 rounded-xl border flex flex-col justify-between font-mono tabular-nums ${
              dark ? 'bg-[#0B0F19] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-1.5 mb-2">
                <span className={`text-[10px] font-sans font-semibold ${dark ? 'text-purple-400' : 'text-purple-700'}`}>
                  Fit Quality (R²)
                </span>
                {result && (
                  <span
                    className={`text-[9px] font-semibold ${
                      result.regression.rSquared >= 0.95
                        ? dark
                          ? 'text-emerald-400'
                          : 'text-emerald-700'
                        : result.regression.rSquared >= 0.85
                        ? dark
                          ? 'text-purple-300'
                          : 'text-purple-700'
                        : dark
                        ? 'text-amber-400'
                        : 'text-amber-700'
                    }`}
                  >
                    {result.regression.rSquared >= 0.95 ? 'Excellent' : result.regression.rSquared >= 0.85 ? 'Nominal' : 'Moderate'}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <div>
                  <span className={`text-2xl font-bold block leading-none ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                    {result ? result.regression.rSquared.toFixed(4) : '—'}
                  </span>
                  {result && (
                    <span className={`text-[10px] ${dark ? 'text-purple-300/90' : 'text-purple-700'}`}>
                      {(result.regression.rSquared * 100).toFixed(1)}% variance
                    </span>
                  )}
                </div>
                <KpiIBFitQualityDial rSquared={result?.regression.rSquared ?? 0} dark={dark} />
              </div>
            </div>
            <div
              className={`mt-2.5 pt-2 border-t text-[9px] flex items-center justify-between gap-1 ${
                dark ? 'border-slate-800/80 text-slate-400' : 'border-slate-200/80 text-slate-600'
              }`}
            >
              <span>Adj {result?.regression.adjustedRSquared !== undefined ? result.regression.adjustedRSquared.toFixed(3) : '—'}</span>
              <span>r {result?.regression.pearsonR !== undefined ? result.regression.pearsonR.toFixed(3) : '—'} · F {result?.regression.fStatistic ? result.regression.fStatistic.toFixed(1) : '—'}</span>
            </div>
          </div>
        </div>

        {/* 7-Tab Diagnostic Visualizer Workstation */}
        <div
          className={`rounded-xl border p-5 flex flex-col overflow-hidden ${
            dark ? 'bg-[#0B0F19] border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div
            className={`flex flex-wrap justify-between items-center gap-3 mb-5 pb-3.5 border-b ${
              dark ? 'border-slate-800' : 'border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Integral breadth diagnostic views">
              {[
                { id: 'fit', label: `${separationMethod.toUpperCase()} Regression`, icon: TrendingUp },
                { id: 'voigtProfile', label: 'Voigt & Shape φ', icon: Layers },
                { id: 'residuals', label: 'Residuals', icon: Activity },
                { id: 'apparentSizes', label: 'Peak Sizes', icon: BarChart2 },
                { id: 'elasticState', label: 'Tensors', icon: Cpu },
                { id: 'modelMatrix', label: 'Model Matrix', icon: GitCompare },
                { id: 'advisor', label: 'AI Advisor', icon: BookOpen }
              ].map(tab => {
                const Icon = tab.icon;
                const isActive = activeChartTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveChartTab(tab.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                      isActive
                        ? dark
                          ? 'bg-pink-500/20 text-pink-200 border-pink-500/45'
                          : 'bg-pink-50 text-pink-800 border-pink-400'
                        : dark
                        ? 'bg-[#070B14] text-slate-400 hover:text-slate-200 border-slate-800'
                        : 'bg-slate-50 text-slate-600 hover:text-slate-900 border-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyPublicationSummary}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  dark
                    ? 'bg-[#070B14] hover:bg-emerald-500/10 text-slate-300 hover:text-emerald-300 border-slate-800 hover:border-emerald-500/35'
                    : 'bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border-slate-200 hover:border-emerald-300'
                }`}
                title="Copy Publication-ready summary"
              >
                {copiedSummaryNotification ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
                <span>{copiedSummaryNotification ? 'Copied' : 'Summary'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCSV}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  dark
                    ? 'bg-[#070B14] hover:bg-pink-500/10 text-slate-300 hover:text-pink-300 border-slate-800 hover:border-pink-500/35'
                    : 'bg-slate-50 hover:bg-pink-50 text-slate-700 hover:text-pink-800 border-slate-200 hover:border-pink-300'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={handleCopyJSON}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  dark
                    ? 'bg-[#070B14] hover:bg-purple-500/10 text-slate-300 hover:text-purple-300 border-slate-800 hover:border-purple-500/35'
                    : 'bg-slate-50 hover:bg-purple-50 text-slate-700 hover:text-purple-800 border-slate-200 hover:border-purple-300'
                }`}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedNotification ? 'Copied' : 'JSON'}</span>
              </button>
            </div>
          </div>

          {/* Tab 1: Regression Chart */}
          {activeChartTab === 'fit' && (
            <div className="flex flex-col h-[410px]">
              <div
                className={`flex flex-wrap justify-between items-center gap-2 mb-2.5 px-1 text-[11px] font-mono tabular-nums ${
                  dark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                <span className="flex items-center gap-2 flex-wrap">
                  <span>
                    Model <strong className={dark ? 'text-pink-400' : 'text-pink-700'}>{separationMethod.toUpperCase()}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Deconv <strong className={dark ? 'text-amber-400' : 'text-amber-700'}>{decouplingMethod.toUpperCase()}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Solver <strong className={dark ? 'text-emerald-400' : 'text-emerald-700'}>{regressionMethod.toUpperCase()}</strong>
                  </span>
                </span>
                {result && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={dark ? 'text-cyan-300' : 'text-sky-700'}>
                      {regressionMethod === 'exact_voigt_nls'
                        ? 'Exact Voigt LM: β_s = β_G / erfcx(k)'
                        : `y = ${result.regression.slope.toExponential(3)}x + ${result.regression.intercept.toExponential(3)}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        result.regression.rSquared >= 0.95
                          ? dark
                            ? 'text-emerald-400'
                            : 'text-emerald-700'
                          : result.regression.rSquared >= 0.85
                          ? dark
                            ? 'text-purple-300'
                            : 'text-purple-700'
                          : dark
                          ? 'text-amber-400'
                          : 'text-amber-700'
                      }`}
                    >
                      R² = {result.regression.rSquared.toFixed(5)}
                      {result.regression.adjustedRSquared !== undefined ? ` (Adj ${result.regression.adjustedRSquared.toFixed(4)})` : ''}
                    </span>
                  </div>
                )}
              </div>
              <div
                className={`flex-1 w-full min-h-0 rounded-xl p-4 border relative ${
                  dark ? 'bg-[#070B14] border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                {result && (
                  <div
                    className={`hidden sm:block absolute top-3 right-5 z-10 pointer-events-none rounded-lg border px-3 py-2 font-mono tabular-nums text-[10px] ${
                      dark
                        ? 'bg-[#060A13]/95 border-slate-700/90 text-slate-300'
                        : 'bg-white/95 border-slate-200 text-slate-700 shadow-xs'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between gap-4 border-b pb-1 mb-1 ${
                        dark ? 'border-slate-800' : 'border-slate-200'
                      }`}
                    >
                      <span className={dark ? 'text-purple-300 font-semibold' : 'text-purple-700 font-semibold'}>Regression R²</span>
                      <span
                        className={`font-bold text-xs ${
                          result.regression.rSquared >= 0.95
                            ? dark
                              ? 'text-emerald-400'
                              : 'text-emerald-700'
                            : result.regression.rSquared >= 0.85
                            ? dark
                              ? 'text-purple-300'
                              : 'text-purple-700'
                            : dark
                            ? 'text-amber-400'
                            : 'text-amber-700'
                        }`}
                      >
                        {result.regression.rSquared.toFixed(5)}
                      </span>
                    </div>
                    <div className="space-y-0.5 text-[9.5px]">
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-500">Adj R²</span>
                        <span>{result.regression.adjustedRSquared !== undefined ? result.regression.adjustedRSquared.toFixed(5) : '—'}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-500">Pearson r</span>
                        <span>{result.regression.pearsonR !== undefined ? result.regression.pearsonR.toFixed(4) : '—'}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-500">RMSE</span>
                        <span className={dark ? 'text-cyan-300' : 'text-sky-700'}>
                          {result.regression.rmse !== undefined ? result.regression.rmse.toExponential(2) : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 10, right: 30, left: 20, bottom: 40 }}>
                    <defs>
                      <linearGradient id={`ibConfGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ec4899" stopOpacity={dark ? 0.22 : 0.16} />
                        <stop offset="100%" stopColor="#ec4899" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                    <XAxis
                      dataKey="x"
                      type="number"
                      domain={['auto', 'auto']}
                      label={{
                        value:
                          separationMethod === 'hw'
                            ? 'X = β/(tanθ·sinθ)'
                            : separationMethod === 'ssp'
                            ? 'X = d²·βcosθ'
                            : separationMethod === 'udedm'
                            ? 'X = 4sinθ·√(2/E)'
                            : separationMethod === 'usdm'
                            ? 'X = 4sinθ / E_hkl (GPa⁻¹)'
                            : separationMethod === 'mwh'
                            ? 'X = 4sinθ·√(C_hkl/C₀)'
                            : separationMethod === 'gwh'
                            ? 'X = (4 sinθ)²'
                            : 'X = 4 sin(θ)',
                        position: 'bottom',
                        offset: 20,
                        fill: chartLabelColor,
                        fontSize: 10,
                        fontWeight: 700,
                        fontFamily: 'monospace'
                      }}
                      tick={{ fontSize: 10, fill: chartTickColor, fontFamily: 'monospace' }}
                      tickFormatter={(val) => val.toExponential(1)}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      label={{
                        value:
                          separationMethod === 'hw'
                            ? 'Y = (β/tanθ)²'
                            : separationMethod === 'ssp'
                            ? 'Y = (d·βcosθ)²'
                            : separationMethod === 'gwh'
                            ? 'Y = (β_sample cosθ)²'
                            : 'Y = β_sample cos(θ)',
                        angle: -90,
                        position: 'insideLeft',
                        offset: -10,
                        fill: chartLabelColor,
                        fontSize: 10,
                        fontWeight: 700,
                        fontFamily: 'monospace'
                      }}
                      tick={{ fontSize: 10, fill: chartTickColor, fontFamily: 'monospace' }}
                      tickFormatter={(val) => val.toExponential(1)}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      verticalAlign="top"
                      height={36}
                      iconType="circle"
                      wrapperStyle={{ fontSize: '10px', color: chartLabelColor, fontWeight: 600 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="fitRange"
                      stroke="none"
                      fill={`url(#ibConfGrad-${uid})`}
                      name="95% Confidence Band"
                    />
                    <Scatter
                      name="Active Reflections"
                      data={chartData.filter(d => !d.isExcluded)}
                      dataKey="y"
                      fill="#ec4899"
                      shape="circle"
                      r={5.5}
                      onClick={(e: any) => e && e.originalIndex !== undefined && toggleExcludePeak(e.originalIndex)}
                      cursor="pointer"
                    />
                    {chartData.some(d => d.isExcluded) && (
                      <Scatter
                        name="Excluded Outliers"
                        data={chartData.filter(d => d.isExcluded)}
                        dataKey="y"
                        fill="#64748b"
                        shape="cross"
                        r={6}
                        onClick={(e: any) => e && e.originalIndex !== undefined && toggleExcludePeak(e.originalIndex)}
                        cursor="pointer"
                      />
                    )}
                    <Line
                      type="monotone"
                      dataKey="fit"
                      stroke="#fb7185"
                      strokeWidth={2}
                      dot={false}
                      name="Fitted Regression Line"
                      activeDot={false}
                      strokeDasharray="5 5"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Tab 1B: Single-Line Exact Faddeeva-Voigt & Equivalent Integral Breadth Rectangle Visualizer */}
          {activeChartTab === 'voigtProfile' && (() => {
            const pts = result?.pointsExtended || [];
            const safeIdx = Math.min(Math.max(0, selectedVoigtPeakIdx), Math.max(0, pts.length - 1));
            const activePt = pts[safeIdx];
            const center2T = activePt ? activePt.twoTheta : 28.44;
            const betaObsDeg = activePt ? activePt.betaObsDeg : 0.25;
            const iMaxVal = 1000;
            const areaVal = betaObsDeg * iMaxVal;
            const effectivePhi = activePt?.shapeFactorPhi ?? voigtShapePhi;
            const fwhmSynthesized = betaObsDeg * voigtShapePhi;

            const singleLineRes = calculateIntegralBreadth(
              wavelength,
              constantK,
              {
                twoTheta: center2T,
                fwhm: fwhmSynthesized,
                area: areaVal,
                iMax: iMaxVal,
                hkl: activePt?.hkl
              },
              instrumentalMode,
              instBetaIB,
              { U: cagliotiU, V: cagliotiV, W: cagliotiW },
              'voigt_exact',
              materialDensityGcm3,
              instVoigtPhi,
              burgersVectorNm
            );

            const profileSim = synthesizeIBPeakProfile(
              center2T,
              fwhmSynthesized,
              areaVal,
              iMaxVal,
              180
            );

            const voigtKVal = singleLineRes?.voigtParamK ?? profileSim.voigtK;
            const erfcxVal = voigtKVal < 50 ? computeErfcx(voigtKVal) : 0;

            return (
              <div className="space-y-4">
                {/* Top Controls: Reflection Selector + Langford Shape Factor φ Slider */}
                <div
                  className={`grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 rounded-xl border font-mono tabular-nums ${
                    dark ? 'bg-[#070B14] border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="md:col-span-5 flex flex-col justify-between">
                    <span className={`text-[10px] font-sans font-semibold mb-1.5 ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Inspect Bragg Reflection (β_obs = Area / I_max)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {pts.map((pt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedVoigtPeakIdx(idx)}
                          className={`px-2.5 py-1 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                            safeIdx === idx
                              ? dark
                                ? 'bg-pink-500/20 border-pink-500/50 text-pink-200'
                                : 'bg-pink-50 border-pink-400 text-pink-800'
                              : dark
                              ? 'bg-[#0B0F19] border-slate-800 text-slate-400 hover:text-slate-200'
                              : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {pt.hkl ? `(${pt.hkl.join('')})` : `#${idx + 1}`} @ {pt.twoTheta.toFixed(1)}°
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-7 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[10px] gap-2">
                      <span className={`font-sans font-semibold ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Langford Voigt Shape Factor φ = FWHM / β_IB
                      </span>
                      <span className={dark ? 'text-pink-300 font-bold' : 'text-pink-700 font-bold'}>
                        φ = {voigtShapePhi.toFixed(4)} · k = {voigtKVal < 50 ? voigtKVal.toFixed(3) : '∞'} · η = {(singleLineRes?.pseudoVoigtEta ?? 0.5).toFixed(3)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={IB_PHI_CAUCHY}
                      max={IB_PHI_GAUSS}
                      step={0.002}
                      value={voigtShapePhi}
                      onChange={e => setVoigtShapePhi(parseFloat(e.target.value))}
                      className="w-full accent-pink-500 cursor-pointer my-1.5"
                    />
                    <div className="flex justify-between text-[9px] text-slate-500">
                      <span>Cauchy 2/π = 0.6366</span>
                      <span>erfcx(k) = {erfcxVal.toFixed(4)} · Sample φ_s = {(singleLineRes?.sampleShapeFactorPhi ?? effectivePhi).toFixed(4)}</span>
                      <span>Gauss 2√(ln2/π) = 0.9394</span>
                    </div>
                  </div>
                </div>

                {/* Single-Line Exact Faddeeva-Voigt KPI Strip */}
                {singleLineRes && (() => {
                  const meanVoigt =
                    profileSim.dataPoints.reduce((s, p) => s + (p.exactVoigtIntensity ?? p.intensity), 0) /
                    Math.max(1, profileSim.dataPoints.length);
                  const ssTotProf = profileSim.dataPoints.reduce(
                    (s, p) => s + Math.pow((p.exactVoigtIntensity ?? p.intensity) - meanVoigt, 2),
                    0
                  );
                  const ssResProf = profileSim.dataPoints.reduce(
                    (s, p) => s + Math.pow((p.exactVoigtIntensity ?? p.intensity) - p.intensity, 2),
                    0
                  );
                  const profileR2 = ssTotProf > 1e-12 ? Math.max(0, Math.min(1, 1 - ssResProf / ssTotProf)) : 1;

                  const subCard = dark
                    ? 'bg-[#070B14] border-slate-800'
                    : 'bg-slate-50 border-slate-200';

                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 font-mono tabular-nums">
                      <div className={`p-3 rounded-xl border ${subCard}`}>
                        <span className="text-[9px] font-sans text-slate-500 block">Integral Breadth β_IB</span>
                        <span className={`text-sm font-bold ${dark ? 'text-pink-300' : 'text-pink-700'}`}>
                          {(singleLineRes.betaObsDeg ?? singleLineRes.integralBreadthDeg).toFixed(4)}°
                        </span>
                        <span className="text-[9px] text-slate-500 block">Sample β_s {(singleLineRes.betaSampleDeg ?? 0).toFixed(4)}°</span>
                      </div>
                      <div className={`p-3 rounded-xl border ${subCard}`}>
                        <span className="text-[9px] font-sans text-slate-500 block">Exact Voigt Size D_V</span>
                        <span className={`text-sm font-bold ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                          {(singleLineRes.lorentzianSizeNm ?? singleLineRes.volumeWeightedSizeDvNm ?? singleLineRes.calcSizeNm).toFixed(2)} nm
                        </span>
                        <span className="text-[9px] text-slate-500 block">
                          f_C {((singleLineRes.cauchyFractionBcOverB ?? 0.5) * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className={`p-3 rounded-xl border ${subCard}`}>
                        <span className="text-[9px] font-sans text-slate-500 block">Exact Voigt Strain ε_G</span>
                        <span className={`text-sm font-bold ${dark ? 'text-cyan-300' : 'text-sky-700'}`}>
                          {((singleLineRes.upperBoundStrain ?? singleLineRes.apparentRmsStrain ?? 0) * 100).toFixed(4)}%
                        </span>
                        <span className="text-[9px] text-slate-500 block">
                          f_G {((singleLineRes.gaussFractionBgOverB ?? 0.5) * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className={`p-3 rounded-xl border ${subCard}`}>
                        <span className="text-[9px] font-sans text-slate-500 block">Area Verification</span>
                        <span className={`text-sm font-bold ${dark ? 'text-amber-300' : 'text-amber-700'}`}>
                          {singleLineRes.calcSizeNm.toFixed(2)} nm
                        </span>
                        <span className="text-[9px] text-slate-500 block">
                          {singleLineRes.coherencePlanesN ?? 0} planes · ∫H {((profileSim.numericalVoigtArea / Math.max(1e-6, areaVal)) * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className={`p-3 rounded-xl border col-span-2 sm:col-span-1 ${subCard}`}>
                        <span className={`text-[9px] font-sans font-semibold block ${dark ? 'text-purple-400' : 'text-purple-700'}`}>
                          Fit Quality (R²)
                        </span>
                        <span className={`text-sm font-bold ${dark ? 'text-purple-300' : 'text-purple-700'}`}>
                          {result ? result.regression.rSquared.toFixed(4) : profileR2.toFixed(4)}
                        </span>
                        <span className="text-[9px] text-slate-500 block truncate">
                          pV R² = {profileR2.toFixed(4)}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Mathematical Reference Plate */}
                <div
                  className={`px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                    dark
                      ? 'bg-[#070B14] border-slate-800 text-slate-300'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <MathFormula tex="\beta_V = \frac{\beta_G}{\operatorname{erfcx}(k)}, \quad k = \frac{\beta_C}{\sqrt{\pi}\,\beta_G}, \quad \phi_{\mathrm{Voigt}}(k) = \frac{2}{\sqrt{\pi}}\,u_{1/2}(k)\,\operatorname{erfcx}(k)" />
                  <span className="text-[10px] font-mono text-slate-500">
                    Exact quadrature inversion vs. de Keijser (1982)
                  </span>
                </div>

                {/* Synthesized Exact Faddeeva-Voigt + Pseudo-Voigt Peak Profile + Equivalent IB Rectangle */}
                <div
                  className={`h-[260px] w-full rounded-xl p-4 border ${
                    dark ? 'bg-[#070B14] border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={profileSim.dataPoints} margin={{ top: 10, right: 25, left: 10, bottom: 25 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                      <XAxis
                        dataKey="twoTheta"
                        type="number"
                        domain={['dataMin', 'dataMax']}
                        tickFormatter={v => `${Number(v).toFixed(2)}°`}
                        tick={{ fontSize: 10, fill: chartTickColor, fontFamily: 'monospace' }}
                        label={{ value: 'Diffraction Angle 2θ (°)', position: 'bottom', offset: 10, fill: chartLabelColor, fontSize: 10, fontFamily: 'monospace' }}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: chartTickColor, fontFamily: 'monospace' }}
                        label={{ value: 'Intensity (counts)', angle: -90, position: 'insideLeft', fill: chartLabelColor, fontSize: 10, fontFamily: 'monospace' }}
                      />
                      <Tooltip
                        contentStyle={chartTooltipStyle}
                        labelFormatter={v => `2θ = ${Number(v).toFixed(3)}°`}
                      />
                      <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace', color: chartLabelColor }} />
                      <Area
                        type="stepAfter"
                        dataKey="ibBoxIntensity"
                        name="Stokes–Wilson Box (I_max · β_IB)"
                        stroke="#0284c7"
                        strokeDasharray="4 3"
                        fill="rgba(56, 189, 248, 0.12)"
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="exactVoigtIntensity"
                        name="Exact Faddeeva–Voigt H(k, u)"
                        stroke="#ec4899"
                        strokeWidth={2.4}
                        fill="rgba(236, 72, 153, 0.16)"
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="intensity"
                        name="Pseudo-Voigt pV(η)"
                        stroke="#a855f7"
                        strokeWidth={1.3}
                        strokeDasharray="4 2"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="cauchyIntensity"
                        name="Lorentz (Size)"
                        stroke="#10b981"
                        strokeWidth={1.2}
                        strokeDasharray="3 3"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="gaussianIntensity"
                        name="Gauss (Strain)"
                        stroke="#f59e0b"
                        strokeWidth={1.2}
                        strokeDasharray="2 2"
                        dot={false}
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            );
          })()}

          {/* Tab 2: Residuals */}
          {activeChartTab === 'residuals' && (
            <div className="flex flex-col h-[400px]">
              <div
                className={`mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums ${
                  dark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                <span>Fit Residuals (Observed Y − Fitted Y) across diffraction angle 2θ</span>
                {result && (
                  <span className={dark ? 'text-purple-300 font-semibold' : 'text-purple-700 font-semibold'}>
                    R² {result.regression.rSquared.toFixed(5)} · Adj {result.regression.adjustedRSquared?.toFixed(4) ?? '—'} · RMSE {result.regression.rmse?.toExponential(2) ?? '—'} · DW {result.regression.durbinWatson?.toFixed(2) ?? '—'}
                  </span>
                )}
              </div>
              <div
                className={`flex-1 w-full rounded-xl p-4 border ${
                  dark ? 'bg-[#070B14] border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                    <XAxis
                      dataKey="twoTheta"
                      type="number"
                      domain={['auto', 'auto']}
                      label={{ value: 'Diffraction Angle 2θ (°)', position: 'bottom', offset: 20, fill: chartLabelColor, fontSize: 10, fontWeight: 700, fontFamily: 'monospace' }}
                      tick={{ fontSize: 10, fill: chartTickColor, fontFamily: 'monospace' }}
                    />
                    <YAxis
                      label={{ value: 'Residual (ΔY)', angle: -90, position: 'insideLeft', offset: -10, fill: chartLabelColor, fontSize: 10, fontWeight: 700, fontFamily: 'monospace' }}
                      tick={{ fontSize: 10, fill: chartTickColor, fontFamily: 'monospace' }}
                      tickFormatter={(val) => val.toExponential(1)}
                    />
                    <Tooltip contentStyle={chartTooltipStyle} formatter={(v: any) => Number(v).toExponential(3)} labelFormatter={(l) => `2θ = ${Number(l).toFixed(2)}°`} />
                    <ReferenceLine y={0} stroke={dark ? '#64748b' : '#94a3b8'} strokeDasharray="4 3" />
                    <Scatter name="Residuals" dataKey="residual" fill="#0ea5e9" shape="circle" r={6} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Tab 3: Reflection Apparent Sizes */}
          {activeChartTab === 'apparentSizes' && (
            <div className="flex flex-col h-[400px]">
              <div
                className={`mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums ${
                  dark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                <span>Local Apparent Crystallite Size D_hkl vs. Global Separated Volume Size D_v</span>
                {result && result.sizeInterceptNm > 0 && (
                  <span className={dark ? 'text-pink-300 font-semibold' : 'text-pink-700 font-semibold'}>
                    Global D_v = {result.sizeInterceptNm.toFixed(1)} nm
                  </span>
                )}
              </div>
              <div
                className={`flex-1 w-full rounded-xl p-4 border ${
                  dark ? 'bg-[#070B14] border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                    <XAxis
                      dataKey="twoTheta"
                      tickFormatter={(val) => `${val.toFixed(1)}°`}
                      label={{ value: 'Reflection 2θ (°)', position: 'bottom', offset: 20, fill: chartLabelColor, fontSize: 10, fontWeight: 700, fontFamily: 'monospace' }}
                      tick={{ fontSize: 10, fill: chartTickColor, fontFamily: 'monospace' }}
                    />
                    <YAxis
                      label={{ value: 'Apparent Size (nm)', angle: -90, position: 'insideLeft', offset: -10, fill: chartLabelColor, fontSize: 10, fontWeight: 700, fontFamily: 'monospace' }}
                      tick={{ fontSize: 10, fill: chartTickColor, fontFamily: 'monospace' }}
                    />
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(v: any) => [`${Number(v).toFixed(2)} nm`, 'Apparent D_hkl']}
                      labelFormatter={(l) => `2θ = ${Number(l).toFixed(2)}°`}
                    />
                    {result && result.sizeInterceptNm > 0 && result.sizeInterceptNm < 1000 && (
                      <ReferenceLine
                        y={result.sizeInterceptNm}
                        stroke="#ec4899"
                        strokeWidth={1.8}
                        strokeDasharray="5 3"
                        label={{
                          value: `Global D_v ${result.sizeInterceptNm.toFixed(1)} nm`,
                          position: 'insideTopRight',
                          fill: '#ec4899',
                          fontSize: 10,
                          fontFamily: 'monospace',
                        }}
                      />
                    )}
                    <Bar dataKey="singleSize" name="Apparent Size (nm)" fill="#10b981" radius={[4, 4, 0, 0]}>
                      {chartData.map((d, index) => (
                        <Cell key={`cell-${index}`} fill={d.isExcluded ? '#64748b' : index % 2 === 0 ? '#10b981' : '#34d399'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Tab 4: Tensors */}
          {activeChartTab === 'elasticState' && (
            <div className="max-h-[440px] overflow-y-auto custom-scrollbar pr-1">
              <IBContinuumTensorGraphic
                result={result}
                youngsModulusGPa={youngsModulusGPa}
                voigtShapePhi={voigtShapePhi}
                dark={dark}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  className={`p-4 rounded-xl border space-y-2.5 ${
                    dark ? 'bg-[#070B14] border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <h4 className={`text-xs font-semibold flex items-center gap-2 ${dark ? 'text-pink-400' : 'text-pink-700'}`}>
                    <Cpu className="w-4 h-4" /> Continuum Elastic &amp; Defect Tensors
                  </h4>
                  <div className="space-y-1.5 text-[11px] font-mono tabular-nums">
                    {[
                      { label: "Reference Young's Modulus (E₀)", val: `${youngsModulusGPa} GPa (Anisotropic E_hkl)`, tone: dark ? 'text-slate-100' : 'text-slate-900' },
                      {
                        label: 'Apparent Microstrain (ε ± Δε)',
                        val: result ? `${(result.strainPercent / 100).toExponential(3)}${result.strainErrorPercent ? ` ± ${(result.strainErrorPercent / 100).toExponential(2)}` : ''}` : '—',
                        tone: dark ? 'text-cyan-300' : 'text-sky-700',
                      },
                      {
                        label: 'Stokes–Wilson RMS Strain ⟨ε²⟩½',
                        val: result?.rmsStrainPercent ? `${(result.rmsStrainPercent / 100).toExponential(3)} (${result.rmsStrainPercent.toFixed(3)}%)` : '—',
                        tone: dark ? 'text-cyan-400' : 'text-sky-700',
                      },
                      {
                        label: 'Lattice Stress (σ ± Δσ)',
                        val: result?.stressMPa !== undefined ? `${result.stressMPa.toFixed(2)}${result.stressErrorMPa ? ` ± ${result.stressErrorMPa.toFixed(2)}` : ''} MPa` : '—',
                        tone: dark ? 'text-pink-300' : 'text-pink-700',
                      },
                      {
                        label: 'Strain Energy Density (u ± Δu)',
                        val: result?.energyDensityKjM3 !== undefined ? `${result.energyDensityKjM3.toFixed(3)}${result.energyErrorKjM3 ? ` ± ${result.energyErrorKjM3.toFixed(3)}` : ''} kJ/m³` : '—',
                        tone: dark ? 'text-amber-300' : 'text-amber-700',
                      },
                      {
                        label: 'Williamson–Smallman ρ_WS',
                        val: `${result?.dislocationDensity10_14 !== undefined ? result.dislocationDensity10_14.toFixed(3) : '—'} × 10¹⁴ m⁻²`,
                        tone: dark ? 'text-amber-300' : 'text-amber-700',
                      },
                      {
                        label: 'Geometric Dislocation (1/D_V²)',
                        val: `${result?.williamsonDollarDislocation10_14 !== undefined ? result.williamsonDollarDislocation10_14.toFixed(3) : '—'} × 10¹⁴ m⁻²`,
                        tone: dark ? 'text-amber-200' : 'text-amber-700',
                      },
                      {
                        label: 'Krill–Birringer Median D₀',
                        val: result?.logNormalMedianD0Nm ? `${result.logNormalMedianD0Nm.toFixed(2)} nm (σ_g ${result.logNormalSigmaG?.toFixed(3)})` : '—',
                        tone: dark ? 'text-emerald-300' : 'text-emerald-700',
                      },
                      {
                        label: 'Specific Surface Area (SSA)',
                        val: `${result?.specificSurfaceAreaM2g?.toFixed(2) || '—'} m²/g`,
                        tone: dark ? 'text-emerald-300' : 'text-emerald-700',
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className={`flex justify-between gap-2 px-2.5 py-1.5 rounded-lg border ${
                          dark ? 'bg-[#0B0F19] border-slate-800/80' : 'bg-white border-slate-200/80'
                        }`}
                      >
                        <span className={dark ? 'text-slate-400' : 'text-slate-600'}>{row.label}</span>
                        <span className={`font-semibold text-right ${row.tone}`}>{row.val}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  className={`p-4 rounded-xl border space-y-2.5 ${
                    dark ? 'bg-[#070B14] border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <h4 className={`text-xs font-semibold flex items-center gap-2 ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                    <Sliders className="w-4 h-4" /> Regression Statistical Metrics
                  </h4>
                  <div className="space-y-1.5 text-[11px] font-mono tabular-nums">
                    {[
                      { label: 'Coefficient of Determination (R²)', val: result?.regression.rSquared.toFixed(5) || '—', tone: dark ? 'text-purple-300' : 'text-purple-700' },
                      { label: 'Adjusted R²', val: result?.regression.adjustedRSquared?.toFixed(5) || '—', tone: dark ? 'text-purple-300' : 'text-purple-700' },
                      {
                        label: 'Fisher F-Statistic (t_0.975)',
                        val: result?.regression.fStatistic ? `${result.regression.fStatistic.toFixed(2)} (t=${result.regression.tCritical95?.toFixed(3)})` : '—',
                        tone: dark ? 'text-emerald-300' : 'text-emerald-700',
                      },
                      { label: 'Root Mean Square Error (RMSE)', val: result?.regression.rmse?.toExponential(3) || '—', tone: dark ? 'text-cyan-300' : 'text-sky-700' },
                      { label: 'Durbin–Watson Statistic', val: result?.regression.durbinWatson?.toFixed(3) || '—', tone: dark ? 'text-cyan-300' : 'text-sky-700' },
                      {
                        label: 'Slope ± Std Error',
                        val: result ? `${result.regression.slope.toExponential(3)} ± ${result.regression.stdErrorSlope?.toExponential(2) || 0}` : '—',
                        tone: dark ? 'text-slate-200' : 'text-slate-800',
                      },
                      {
                        label: 'Intercept ± Std Error',
                        val: result ? `${result.regression.intercept.toExponential(3)} ± ${result.regression.stdErrorIntercept?.toExponential(2) || 0}` : '—',
                        tone: dark ? 'text-slate-200' : 'text-slate-800',
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className={`flex justify-between gap-2 px-2.5 py-1.5 rounded-lg border ${
                          dark ? 'bg-[#0B0F19] border-slate-800/80' : 'bg-white border-slate-200/80'
                        }`}
                      >
                        <span className={dark ? 'text-slate-400' : 'text-slate-600'}>{row.label}</span>
                        <span className={`font-semibold text-right ${row.tone}`}>{row.val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 5: Model Matrix */}
          {activeChartTab === 'modelMatrix' && (
            <div className="flex flex-col max-h-[460px] overflow-y-auto custom-scrollbar">
              <IBModelMatrixCompareStrip
                comparisons={result?.modelComparisons || []}
                exactVoigt={result?.exactVoigtBenchmark}
                activeMethod={separationMethod}
                isExactVoigtActive={regressionMethod === 'exact_voigt_nls'}
                onSelectMethod={(m) => {
                  setSeparationMethod(m);
                  if (regressionMethod === 'exact_voigt_nls') setRegressionMethod('wls_jacobian');
                }}
                onSelectExactVoigt={() => setRegressionMethod('exact_voigt_nls')}
                dark={dark}
              />

              <div
                className={`mb-2.5 text-[11px] font-mono flex flex-wrap justify-between items-center gap-2 ${
                  dark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                <span>Multi-Model Comparative Matrix (KKT-NNLS with propagated 1σ errors)</span>
                <span className={dark ? 'text-emerald-400 font-semibold' : 'text-emerald-700 font-semibold'}>
                  ★ Highest R² identifies best-fit physical model
                </span>
              </div>
              <div
                className={`overflow-x-auto rounded-xl border ${
                  dark ? 'border-slate-800 bg-[#070B14]' : 'border-slate-200 bg-white'
                }`}
              >
                <table className="w-full text-left border-collapse font-mono tabular-nums text-[11px]">
                  <thead>
                    <tr
                      className={`border-b text-[10px] font-sans font-semibold ${
                        dark
                          ? 'border-slate-800 bg-slate-900/60 text-slate-400'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      <th className="px-3 py-2.5">Model</th>
                      <th className={`px-3 py-2.5 ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>Size D ± ΔD (nm)</th>
                      <th className={`px-3 py-2.5 ${dark ? 'text-cyan-400' : 'text-sky-700'}`}>Strain ± Δε (×10⁻³)</th>
                      <th className={`px-3 py-2.5 ${dark ? 'text-pink-400' : 'text-pink-700'}`}>Stress (MPa)</th>
                      <th className={`px-3 py-2.5 ${dark ? 'text-purple-400' : 'text-purple-700'}`}>R²</th>
                      <th className="px-3 py-2.5">RMSE</th>
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${dark ? 'divide-slate-800/80 text-slate-300' : 'divide-slate-200 text-slate-700'}`}>
                    {result?.exactVoigtBenchmark && (
                      <tr
                        className={`transition-colors ${
                          regressionMethod === 'exact_voigt_nls'
                            ? dark
                              ? 'bg-emerald-500/12'
                              : 'bg-emerald-50'
                            : dark
                            ? 'bg-emerald-500/5 hover:bg-emerald-500/10'
                            : 'bg-emerald-50/40 hover:bg-emerald-50/70'
                        }`}
                      >
                        <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
                          <span className={dark ? 'text-emerald-300' : 'text-emerald-800'}>Exact Faddeeva–Voigt NLS</span>
                          <span className="text-[10px] text-slate-500 font-normal ml-2">
                            · Exact LM{regressionMethod === 'exact_voigt_nls' ? ' · Active' : ''}
                          </span>
                        </td>
                        <td className={`px-3 py-2.5 font-semibold ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                          {result.exactVoigtBenchmark.sizeNm.toFixed(1)}
                          {result.exactVoigtBenchmark.sizeErrorNm > 0 ? ` ± ${result.exactVoigtBenchmark.sizeErrorNm.toFixed(1)}` : ''} nm
                        </td>
                        <td className={`px-3 py-2.5 font-semibold ${dark ? 'text-cyan-300' : 'text-sky-700'}`}>
                          {(result.exactVoigtBenchmark.strainPercent * 10).toFixed(2)}
                          {result.exactVoigtBenchmark.strainErrorPercent > 0 ? ` ± ${(result.exactVoigtBenchmark.strainErrorPercent * 10).toFixed(2)}` : ''}
                        </td>
                        <td className={`px-3 py-2.5 ${dark ? 'text-pink-300' : 'text-pink-700'}`}>
                          {((result.exactVoigtBenchmark.strainPercent / 100) * youngsModulusGPa * 1000).toFixed(1)}
                        </td>
                        <td className={`px-3 py-2.5 font-semibold ${dark ? 'text-purple-300' : 'text-purple-700'}`}>
                          {result.exactVoigtBenchmark.rSquaredBeta.toFixed(4)}
                        </td>
                        <td className="px-3 py-2.5 text-slate-500 text-[10px]">
                          {result.exactVoigtBenchmark.rmseDeg.toFixed(4)}°
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setRegressionMethod('exact_voigt_nls');
                              setActiveChartTab('fit');
                            }}
                            disabled={regressionMethod === 'exact_voigt_nls'}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-colors border whitespace-nowrap ${
                              regressionMethod === 'exact_voigt_nls'
                                ? dark
                                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 cursor-default'
                                  : 'bg-emerald-100 border-emerald-400 text-emerald-800 cursor-default'
                                : dark
                                ? 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-300 cursor-pointer'
                                : 'bg-white hover:bg-emerald-50 border-emerald-300 text-emerald-700 cursor-pointer'
                            }`}
                          >
                            {regressionMethod === 'exact_voigt_nls' ? 'Active' : 'Apply'}
                          </button>
                        </td>
                      </tr>
                    )}
                    {(result?.modelComparisons || []).map((m) => {
                      const mappedKey: IBSeparationMethodKey =
                        m.modelName === 'Halder-Wagner'
                          ? 'hw'
                          : m.modelName === 'Gaussian-WH'
                          ? 'gwh'
                          : (m.modelName.toLowerCase() as IBSeparationMethodKey);
                      const isCurrent = separationMethod === mappedKey && regressionMethod !== 'exact_voigt_nls';
                      return (
                        <tr
                          key={m.modelName}
                          className={`transition-colors ${
                            isCurrent
                              ? dark
                                ? 'bg-pink-500/10'
                                : 'bg-pink-50/80'
                              : dark
                              ? 'hover:bg-slate-800/40'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
                            <span className={isCurrent ? (dark ? 'text-pink-300' : 'text-pink-700') : dark ? 'text-slate-100' : 'text-slate-900'}>
                              {m.label}
                            </span>
                            {m.isBestFit && (
                              <span className={`ml-2 text-[10px] font-semibold ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                                · ★ Best Fit
                              </span>
                            )}
                            {isCurrent && (
                              <span className={`ml-2 text-[10px] font-semibold ${dark ? 'text-pink-400' : 'text-pink-700'}`}>
                                · Active
                              </span>
                            )}
                          </td>
                          <td className={`px-3 py-2.5 font-semibold ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                            {m.sizeNm > 0 ? `${m.sizeNm.toFixed(1)}${m.sizeErrorNm ? ` ± ${m.sizeErrorNm.toFixed(1)}` : ''} nm` : 'Bulk (>1000 nm)'}
                            {m.fitRegime && m.fitRegime !== 'standard_ols' && (
                              <span className={`ml-1.5 text-[9.5px] font-normal ${dark ? 'text-amber-300' : 'text-amber-700'}`}>
                                ({m.fitRegime === 'voigt_regularized' ? 'Voigt-Reg' : 'NNLS'})
                              </span>
                            )}
                          </td>
                          <td className={`px-3 py-2.5 font-semibold ${dark ? 'text-cyan-300' : 'text-sky-700'}`}>
                            {((m.strainPercent / 100) * 1000).toFixed(2)}{m.strainErrorPercent ? ` ± ${((m.strainErrorPercent / 100) * 1000).toFixed(2)}` : ''}
                          </td>
                          <td className={`px-3 py-2.5 ${dark ? 'text-pink-300' : 'text-pink-700'}`}>
                            {m.stressMPa !== undefined ? m.stressMPa.toFixed(1) : '—'}
                          </td>
                          <td className={`px-3 py-2.5 font-semibold ${dark ? 'text-purple-300' : 'text-purple-700'}`}>
                            {m.rSquared.toFixed(4)}
                          </td>
                          <td className="px-3 py-2.5 text-slate-500 text-[10px]">
                            {m.rmse.toExponential(2)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSeparationMethod(mappedKey);
                                if (regressionMethod === 'exact_voigt_nls') setRegressionMethod('wls_jacobian');
                                setActiveChartTab('fit');
                              }}
                              disabled={isCurrent}
                              className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-colors border whitespace-nowrap ${
                                isCurrent
                                  ? dark
                                    ? 'bg-pink-500/20 border-pink-500/40 text-pink-300 cursor-default'
                                    : 'bg-pink-50 border-pink-400 text-pink-800 cursor-default'
                                  : dark
                                  ? 'bg-[#0B0F19] hover:bg-slate-800 border-slate-700 text-slate-300 hover:text-white cursor-pointer'
                                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 hover:text-slate-900 cursor-pointer'
                              }`}
                            >
                              {isCurrent ? 'Active' : 'Apply'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 6: Crystallographic Line-Profile Advisor */}
          {activeChartTab === 'advisor' && (
            <div
              className={`flex flex-col h-[400px] overflow-y-auto custom-scrollbar p-5 rounded-xl border ${
                dark ? 'bg-[#070B14] border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div
                className={`flex justify-between items-center mb-4 pb-3 border-b ${
                  dark ? 'border-slate-800' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Cpu className={`w-4 h-4 ${dark ? 'text-pink-400' : 'text-pink-700'}`} />
                  <span className={`text-xs font-semibold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                    Crystallographic Line-Profile Diagnostic Advisor
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAdvisorReport}
                  disabled={isAdvisorLoading || !result}
                  className={`px-3 py-1.5 rounded-lg border disabled:opacity-50 font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    dark
                      ? 'bg-pink-500/20 hover:bg-pink-500/30 border-pink-500/40 text-pink-200'
                      : 'bg-pink-600 hover:bg-pink-700 border-pink-600 text-white'
                  }`}
                >
                  {isAdvisorLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
                  <span>{advisorReport ? 'Regenerate Analysis' : 'Run Diagnostic Synthesis'}</span>
                </button>
              </div>

              {isAdvisorLoading && (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 py-12">
                  <Loader2 className={`w-8 h-8 animate-spin ${dark ? 'text-pink-400' : 'text-pink-600'}`} />
                  <p className="text-xs text-slate-500 font-mono">
                    Synthesizing crystallite size, lattice microstrain anisotropy, and dislocation physics...
                  </p>
                </div>
              )}

              {advisorError && !isAdvisorLoading && (
                <div
                  className={`p-4 rounded-lg border text-xs font-mono ${
                    dark ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  {advisorError}
                </div>
              )}

              {advisorReport && !isAdvisorLoading && (
                <div
                  className={`text-xs leading-relaxed space-y-3 font-sans prose max-w-none ${
                    dark ? 'prose-invert text-slate-300' : 'text-slate-700'
                  }`}
                >
                  <Markdown>{advisorReport}</Markdown>
                </div>
              )}

              {!advisorReport && !isAdvisorLoading && !advisorError && (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-500">
                  <BookOpen className="w-10 h-10 mb-3 opacity-60" />
                  <p className={`text-xs font-semibold mb-1 ${dark ? 'text-slate-300' : 'text-slate-700'}`}>
                    Crystallographic Advisor Ready
                  </p>
                  <p className="text-xs max-w-md">
                    Run a diagnostic synthesis to evaluate microstrain anisotropy, dislocation density, and Voigt profile deconvolution for {selectedMaterial}.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Python Code Exporter Module */}
        <PythonCodeExporter
          methodName={`Integral Breadth (${separationMethod.toUpperCase()} Model)`}
          parameters={{
            wavelength,
            shapeFactor: constantK,
            fwhmInst: instBetaIB,
            youngsModulus: youngsModulusGPa,
            materialDensity: materialDensityGcm3,
            separationMethod,
            decouplingMethod
          }}
          customScript={generateCustomPythonScript()}
        />

        {/* Peak Deconstruction & Calculated Sizes Table */}
        {result && result.pointsExtended && result.pointsExtended.length > 0 && (
          <div
            className={`rounded-xl border p-5 overflow-hidden ${
              dark ? 'bg-[#0B0F19] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
              <div>
                <h3 className={`text-sm font-bold tracking-tight ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  Peak Deconstruction &amp; Calculated Sizes
                </h3>
                <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                  {decouplingMethod.toUpperCase()} deconvolution · {separationMethod.toUpperCase()} coordinate transformation
                </p>
              </div>

              {excludedIndices.length > 0 && (
                <span className={`text-xs font-mono font-semibold ${dark ? 'text-amber-400' : 'text-amber-700'}`}>
                  {excludedIndices.length} outlier(s) excluded from regression
                </span>
              )}
            </div>

            <div
              className={`overflow-x-auto rounded-lg border ${
                dark ? 'border-slate-800 bg-[#070B14]' : 'border-slate-200 bg-white'
              }`}
            >
              <table className="w-full text-left border-collapse font-mono tabular-nums text-[11px]">
                <thead>
                  <tr
                    className={`border-b text-[10px] font-sans font-semibold ${
                      dark
                        ? 'border-slate-800 bg-slate-900/60 text-slate-400'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    <th className="px-3 py-2.5 text-center">State</th>
                    <th className={`px-3.5 py-2.5 ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>Reflection (2θ)</th>
                    <th className={`px-3 py-2.5 ${dark ? 'text-cyan-400' : 'text-sky-700'}`}>HKL</th>
                    <th className="px-3 py-2.5">d (Å)</th>
                    <th className="px-3 py-2.5">β_Obs (°)</th>
                    <th className="px-3 py-2.5">β_Inst (°)</th>
                    <th className="px-3 py-2.5">β_Sample (°)</th>
                    <th className={`px-3.5 py-2.5 ${dark ? 'text-pink-400' : 'text-pink-700'}`}>Single D (nm)</th>
                    <th className={`px-3 py-2.5 ${dark ? 'text-amber-400' : 'text-amber-700'}`}>ρ_d (×10¹⁴)</th>
                    <th className="px-3 py-2.5 text-right">Residual (ΔY)</th>
                    <th className="px-3 py-2.5 text-center">Toggle</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${dark ? 'divide-slate-800/80 text-slate-300' : 'divide-slate-200 text-slate-700'}`}>
                  {result.pointsExtended.map((p, idx) => {
                    const isEx = p.isExcluded || excludedIndices.includes(idx);
                    return (
                      <tr
                        key={idx}
                        className={`transition-colors ${
                          isEx
                            ? dark
                              ? 'opacity-45 line-through bg-rose-950/15'
                              : 'opacity-50 line-through bg-rose-50/50'
                            : dark
                            ? 'hover:bg-slate-800/40'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-3 py-2.5 text-center font-sans text-[10px] font-semibold">
                          <span
                            className={
                              isEx
                                ? dark
                                  ? 'text-rose-400'
                                  : 'text-rose-600'
                                : dark
                                ? 'text-emerald-400'
                                : 'text-emerald-700'
                            }
                          >
                            {isEx ? 'Excluded' : 'Active'}
                          </span>
                        </td>
                        <td className={`px-3.5 py-2.5 font-semibold ${dark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                          {p.twoTheta.toFixed(3)}°
                        </td>
                        <td className={`px-3 py-2.5 font-semibold ${dark ? 'text-cyan-300' : 'text-sky-700'}`}>
                          {p.hkl ? `(${p.hkl.join(' ')})` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">
                          {p.dSpacing ? p.dSpacing.toFixed(3) : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">
                          {p.betaObsDeg.toFixed(4)}°
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">
                          {p.betaInstDeg.toFixed(4)}°
                        </td>
                        <td className={`px-3 py-2.5 font-semibold ${dark ? 'text-slate-200' : 'text-slate-900'}`}>
                          {p.betaSampleDeg > 0 ? `${p.betaSampleDeg.toFixed(4)}°` : '0.0000°'}
                        </td>
                        <td className={`px-3.5 py-2.5 font-semibold ${dark ? 'text-pink-400' : 'text-pink-700'}`}>
                          {p.singlePeakSizeNm > 0 ? (
                            `${p.singlePeakSizeNm.toFixed(2)} nm`
                          ) : (
                            <span className={dark ? 'text-amber-400 text-[10px]' : 'text-amber-700 text-[10px]'}>
                              Bulk (&gt;1000 nm)
                            </span>
                          )}
                        </td>
                        <td className={`px-3 py-2.5 ${dark ? 'text-amber-300' : 'text-amber-700'}`}>
                          {p.dislocationDensity10_14 !== undefined ? p.dislocationDensity10_14.toFixed(2) : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right text-[10px]">
                          {p.residual !== undefined ? (
                            <span
                              className={
                                p.residual > 0
                                  ? dark
                                    ? 'text-amber-400'
                                    : 'text-amber-700'
                                  : dark
                                  ? 'text-emerald-400'
                                  : 'text-emerald-700'
                              }
                            >
                              {p.residual > 0 ? '+' : ''}
                              {p.residual.toExponential(2)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => toggleExcludePeak(idx)}
                            className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                              isEx
                                ? dark
                                  ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300'
                                : dark
                                ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/30'
                                : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-300'
                            }`}
                            title={isEx ? 'Include reflection in fit' : 'Exclude reflection as outlier'}
                          >
                            {isEx ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
