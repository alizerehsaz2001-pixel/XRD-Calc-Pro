import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  Copy,
  Check,
  AlertTriangle,
  Code2,
  BookOpen,
  Layers,
  Activity,
  BarChart3
} from 'lucide-react';
import { useCustomMaterialApply } from './CustomMaterialContext';
import { FormattedFormula } from './CustomMaterialVisuals';
import { MathFormula } from './common/MathFormula';
import {
  parseWAInput,
  calculateWarrenAverbach,
  synthesizeWAHarmonicsFromPeaks,
  wilkensFunctionF
} from '../utils/physics';
import { WAResult } from '../types';
import {
  WAColumnCrossSectionGraphic,
  WAOrderSeparationChart,
  WASizeDecayHookChart,
  WAColumnDistributionChart,
  WAStrainWilkensChart,
  WABraggFourierBridgeChart
} from './warren_averbach/WAGraphics';
import {
  WAControlConsole,
  WAInputMode,
  WASpecimenPreset
} from './warren_averbach/WAControlConsole';
import { WAHarmonicsTableGraphic } from './warren_averbach/WAHarmonicsTableGraphic';

const SPECIMEN_PRESETS: WASpecimenPreset[] = [
  {
    id: 'au_fcc',
    label: 'Gold Nanocrystals',
    formula: 'Au',
    system: 'FCC',
    hklPair: '(111)/(222)',
    hklTuple: [1, 1, 1],
    d1: 2.3551,
    d2: 1.1776,
    d3: 0.7850,
    d4: 0.5888,
    burgersNm: 0.2884,
    youngsGPa: 78,
    c11: 192,
    c12: 163,
    c44: 42,
    contrastC: 0.205,
    densityGcm3: 19.32,
    note: '4-order FCC (hhh) harmonic series with moderate microstrain',
    data: `# L[nm], A(111), A(222), A(333), A(444)
1, 0.9850, 0.9520, 0.9100, 0.8650
2, 0.9600, 0.8950, 0.8200, 0.7420
3, 0.9320, 0.8350, 0.7300, 0.6280
4, 0.9010, 0.7740, 0.6400, 0.5250
5, 0.8680, 0.7120, 0.5550, 0.4350
6, 0.8320, 0.6500, 0.4750, 0.3550
8, 0.7550, 0.5300, 0.3350, 0.2200
10, 0.6800, 0.4250, 0.2250, 0.1250
12, 0.6050, 0.3300, 0.1450, 0.0650
15, 0.5000, 0.2150, 0.0700, 0.0200
20, 0.3600, 0.0950, 0.0150, 0.0020
25, 0.2400, 0.0350, 0.0020, 0.0005`
  },
  {
    id: 'cu_ecap',
    label: 'Copper ECAP',
    formula: 'Cu',
    system: 'FCC',
    hklPair: '(111)/(222)',
    hklTuple: [1, 1, 1],
    d1: 2.0871,
    d2: 1.0435,
    d3: 0.6957,
    burgersNm: 0.2556,
    youngsGPa: 128,
    c11: 168,
    c12: 121,
    c44: 75,
    contrastC: 0.168,
    densityGcm3: 8.96,
    note: 'Severely plastically deformed Cu with high dislocation density',
    data: `# L[nm], A(111), A(222), A(333)
1, 0.9620, 0.8750, 0.7540
2, 0.9140, 0.7420, 0.5410
3, 0.8580, 0.6180, 0.3760
4, 0.7990, 0.5050, 0.2550
5, 0.7380, 0.4080, 0.1680
6, 0.6760, 0.3240, 0.1090
8, 0.5580, 0.1980, 0.0440
10, 0.4520, 0.1180, 0.0170
12, 0.3600, 0.0680, 0.0065
15, 0.2480, 0.0280, 0.0018
20, 0.1250, 0.0060, 0.0005`
  },
  {
    id: 'fe_milled',
    label: 'α-Iron Ball-Milled',
    formula: 'Fe',
    system: 'BCC',
    hklPair: '(110)/(220)',
    hklTuple: [1, 1, 0],
    d1: 2.0268,
    d2: 1.0134,
    d3: 0.6756,
    burgersNm: 0.2482,
    youngsGPa: 211,
    c11: 231,
    c12: 135,
    c44: 116,
    contrastC: 0.210,
    densityGcm3: 7.87,
    note: 'High-energy ball-milled nanocrystalline BCC Fe with strong microstrain',
    data: `# L[nm], A(110), A(220), A(330)
1, 0.9480, 0.8420, 0.6950
2, 0.8780, 0.6800, 0.4520
3, 0.7980, 0.5320, 0.2850
4, 0.7150, 0.4050, 0.1720
5, 0.6340, 0.3020, 0.1020
6, 0.5560, 0.2220, 0.0580
8, 0.4180, 0.1160, 0.0190
10, 0.3050, 0.0580, 0.0060
12, 0.2180, 0.0280, 0.0020
15, 0.1280, 0.0095, 0.0006`
  },
  {
    id: 'ceo2_nano',
    label: 'Nanoceria',
    formula: 'CeO2',
    system: 'Fluorite',
    hklPair: '(111)/(222)',
    hklTuple: [1, 1, 1],
    d1: 3.1242,
    d2: 1.5621,
    d3: 1.0414,
    burgersNm: 0.3826,
    youngsGPa: 220,
    c11: 403,
    c12: 105,
    c44: 60,
    contrastC: 0.245,
    densityGcm3: 7.22,
    note: 'Low-strain fluorite oxide catalyst showing clean size-dominated decay',
    data: `# L[nm], A(111), A(222), A(333)
1, 0.9540, 0.9380, 0.9140
2, 0.8960, 0.8650, 0.8180
3, 0.8350, 0.7910, 0.7280
4, 0.7740, 0.7190, 0.6420
5, 0.7140, 0.6510, 0.5620
6, 0.6560, 0.5870, 0.4910
8, 0.5480, 0.4710, 0.3690
10, 0.4530, 0.3730, 0.2730
12, 0.3710, 0.2930, 0.2000
15, 0.2700, 0.2010, 0.1230
20, 0.1530, 0.1020, 0.0520
25, 0.0840, 0.0500, 0.0210`
  },
  {
    id: 'al2o3_corundum',
    label: 'α-Alumina',
    formula: 'Al2O3',
    system: 'Trigonal',
    hklPair: '(012)/(024)',
    hklTuple: [0, 1, 2],
    d1: 3.4790,
    d2: 1.7395,
    d3: 1.1597,
    burgersNm: 0.4758,
    youngsGPa: 380,
    c11: 497,
    c12: 163,
    c44: 147,
    contrastC: 0.255,
    densityGcm3: 3.99,
    note: 'High-modulus corundum ceramic with mild Hook-effect truncation at L=1–2 nm',
    data: `# L[nm], A(012), A(024), A(036)
1, 0.9760, 0.9460, 0.9020
2, 0.9490, 0.8980, 0.8220
3, 0.9060, 0.8320, 0.7280
4, 0.8580, 0.7640, 0.6380
5, 0.8080, 0.6970, 0.5530
6, 0.7580, 0.6320, 0.4750
8, 0.6600, 0.5120, 0.3440
10, 0.5680, 0.4090, 0.2440
12, 0.4840, 0.3210, 0.1700
15, 0.3740, 0.2190, 0.0970
20, 0.2340, 0.1110, 0.0360
25, 0.1420, 0.0540, 0.0130`
  },
  {
    id: 'batio3_perov',
    label: 'Barium Titanate',
    formula: 'BaTiO3',
    system: 'Tetragonal',
    hklPair: '(111)/(222)',
    hklTuple: [1, 1, 1],
    d1: 2.3140,
    d2: 1.1570,
    d3: 0.7713,
    burgersNm: 0.4005,
    youngsGPa: 118,
    c11: 275,
    c12: 179,
    c44: 54,
    contrastC: 0.230,
    densityGcm3: 6.02,
    note: 'Ferroelectric perovskite nanopowder with coherent domain strain',
    data: `# L[nm], A(111), A(222), A(333)
1, 0.9780, 0.9310, 0.8650
2, 0.9440, 0.8520, 0.7280
3, 0.9040, 0.7690, 0.6010
4, 0.8600, 0.6880, 0.4880
5, 0.8130, 0.6100, 0.3910
6, 0.7650, 0.5380, 0.3090
8, 0.6680, 0.4100, 0.1880
10, 0.5760, 0.3070, 0.1110
12, 0.4910, 0.2260, 0.0640
15, 0.3780, 0.1390, 0.0270
20, 0.2340, 0.0580, 0.0065
25, 0.1400, 0.0230, 0.0015`
  }
];

type WorkspaceTab = 'separation' | 'distribution' | 'optics' | 'theory';

export const WarrenAverbachModule: React.FC = () => {
  const defaultPreset = SPECIMEN_PRESETS[0];

  // Active specimen & metadata
  const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);
  const [specimenLabel, setSpecimenLabel] = useState<string>(defaultPreset.label);
  const [specimenFormula, setSpecimenFormula] = useState<string>(defaultPreset.formula);
  const [hklPairLabel, setHklPairLabel] = useState<string>(defaultPreset.hklPair);
  const [activeHklTuple, setActiveHklTuple] = useState<[number, number, number]>(defaultPreset.hklTuple);
  const [elasticConstants, setElasticConstants] = useState({
    c11: defaultPreset.c11,
    c12: defaultPreset.c12,
    c44: defaultPreset.c44
  });

  // Input mode & harmonic data
  const [inputMode, setInputMode] = useState<WAInputMode>('fourier_coeffs');
  const [inputData, setInputData] = useState<string>(defaultPreset.data);
  const [excludedLs, setExcludedLs] = useState<number[]>([]);

  // Reflection orders (Å)
  const [d1, setD1] = useState<number>(defaultPreset.d1);
  const [d2, setD2] = useState<number>(defaultPreset.d2);
  const [d3, setD3] = useState<number>(defaultPreset.d3 ?? 0.785);
  const [d4, setD4] = useState<number>(defaultPreset.d4 ?? 0.5888);
  const [useOrder3, setUseOrder3] = useState<boolean>(Boolean(defaultPreset.d3));
  const [useOrder4, setUseOrder4] = useState<boolean>(Boolean(defaultPreset.d4));

  // Direct peaks synthesis state
  const [wavelength, setWavelength] = useState<number>(1.5406);
  const [instFwhm, setInstFwhm] = useState<number>(0.065);
  const [peak1Pos, setPeak1Pos] = useState<number>(38.18);
  const [peak1Fwhm, setPeak1Fwhm] = useState<number>(0.34);
  const [peak1Eta, setPeak1Eta] = useState<number>(0.55);
  const [peak2Pos, setPeak2Pos] = useState<number>(81.72);
  const [peak2Fwhm, setPeak2Fwhm] = useState<number>(0.64);
  const [peak2Eta, setPeak2Eta] = useState<number>(0.42);
  const [usePeak3, setUsePeak3] = useState<boolean>(false);
  const [peak3Pos, setPeak3Pos] = useState<number>(135.42);
  const [peak3Fwhm, setPeak3Fwhm] = useState<number>(1.28);
  const [peak3Eta, setPeak3Eta] = useState<number>(0.36);
  const [hookSimStrength, setHookSimStrength] = useState<number>(0);
  const [directOverrides, setDirectOverrides] = useState<{
    apparentScherrerSizeNm?: number;
    williamsonHallSizeNm?: number;
    williamsonHallStrain?: number;
  } | undefined>(undefined);

  // Solver & correction settings
  const [useWeightedWLS, setUseWeightedWLS] = useState<boolean>(true);
  const [hookMode, setHookMode] = useState<'none' | 'linear_tangent' | 'polynomial' | 'spline_regularization'>('linear_tangent');
  const [hookMinL, setHookMinL] = useState<number | undefined>(undefined);
  const [hookMaxL, setHookMaxL] = useState<number | undefined>(undefined);
  const [instCorrection, setInstCorrection] = useState<string>('Stokes');
  const [instFactor, setInstFactor] = useState<number>(0.004);
  const [bgModel, setBgModel] = useState<string>('Linear');
  const [bgOffset, setBgOffset] = useState<number>(0.015);
  const [shapeFactor, setShapeFactor] = useState<number>(1.0);
  const [strainModel, setStrainModel] = useState<string>('Gaussian');

  // Dislocation & elastic constants
  const [burgersNm, setBurgersNm] = useState<number>(defaultPreset.burgersNm);
  const [youngsGPa, setYoungsGPa] = useState<number>(defaultPreset.youngsGPa);
  const [contrastC, setContrastC] = useState<number>(defaultPreset.contrastC);
  const [densityGcm3, setDensityGcm3] = useState<number>(defaultPreset.densityGcm3);

  // UI stage state
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('separation');
  const [selectedL, setSelectedL] = useState<number>(5.0);
  const [copiedPython, setCopiedPython] = useState<boolean>(false);

  // Load preset cleanly
  const handleSelectPreset = (p: WASpecimenPreset) => {
    setActivePresetId(p.id);
    setSpecimenLabel(p.label);
    setSpecimenFormula(p.formula);
    setHklPairLabel(p.hklPair);
    setActiveHklTuple(p.hklTuple);
    setElasticConstants({ c11: p.c11, c12: p.c12, c44: p.c44 });
    setD1(p.d1);
    setD2(p.d2);
    setD3(p.d3 ?? Number((p.d1 / 3).toFixed(4)));
    setD4(p.d4 ?? Number((p.d1 / 4).toFixed(4)));
    setUseOrder3(Boolean(p.d3));
    setUseOrder4(Boolean(p.d4));
    setBurgersNm(p.burgersNm);
    setYoungsGPa(p.youngsGPa);
    setContrastC(p.contrastC);
    setDensityGcm3(p.densityGcm3);
    setInputMode('fourier_coeffs');
    setInputData(p.data);
    setExcludedLs([]);
    setDirectOverrides(undefined);
    setInstCorrection('Stokes');
    setBgModel('Linear');
  };

  const handleReset = () => {
    handleSelectPreset(SPECIMEN_PRESETS[0]);
    setUseWeightedWLS(true);
    setHookMode('linear_tangent');
    setHookMinL(undefined);
    setHookMaxL(undefined);
    setInstFactor(0.004);
    setBgOffset(0.015);
    setShapeFactor(1.0);
    setStrainModel('Gaussian');
  };

  // Custom Material Studio seamless integration with log-normal + Wilkens realistic Fourier synthesis
  useCustomMaterialApply('wa', (mat) => {
    const p1 = mat.peaks[0];
    const wl = mat.wavelength || 1.5406;
    const baseD1 =
      p1?.dSpacing ||
      (p1 ? wl / (2 * Math.sin(((p1.twoTheta / 2) * Math.PI) / 180)) : mat.lattice.a / Math.sqrt(3));
    const baseD2 = baseD1 / 2;
    const baseD3 = baseD1 / 3;

    setActivePresetId('custom_material');
    setSpecimenLabel(mat.name);
    setSpecimenFormula(mat.formula);
    setHklPairLabel(p1 ? `(${p1.h}${p1.k}${p1.l})/(${p1.h * 2}${p1.k * 2}${p1.l * 2})` : '(hkl)/(2h 2k 2l)');
    if (p1) {
      setActiveHklTuple([p1.h, p1.k, p1.l]);
    }
    setWavelength(wl);
    setD1(Number(baseD1.toFixed(4)));
    setD2(Number(baseD2.toFixed(4)));
    setD3(Number(baseD3.toFixed(4)));
    setUseOrder3(true);
    setUseOrder4(false);
    setYoungsGPa(mat.youngsModulusGPa || 150);
    setDensityGcm3(mat.density || 7.5);
    setBurgersNm(Number(Math.max(0.18, (mat.lattice.a / 10) * 0.707).toFixed(4)));
    setExcludedLs([]);
    setInputMode('fourier_coeffs');
    setInstCorrection('None');
    setBgModel('None');

    // Physically consistent log-normal column-length A_S(L) + Wilkens f*(L/Re) microstrain
    const targetDa = Math.max(4, Math.min(180, mat.crystalliteSizeNm || 22));
    const refEps = Math.max(0.0003, Math.min(0.015, mat.microstrain || 0.0018));
    const sigmaLn = 0.40;
    const muLn = Math.log(targetDa) - 0.5 * sigmaLn * sigmaLn;
    const ReNm = Math.max(25, targetDa * 1.9);
    const fRef = wilkensFunctionF(5.0 / ReNm);
    const LValues = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25];
    const lines = ['# L[nm], A(d1), A(d2), A(d3)'];

    for (const L of LValues) {
      let sumNum = 0;
      let sumDen = 0;
      const step = Math.max(0.25, targetDa / 50);
      const maxD = targetDa * 4.2;
      for (let D = step; D <= maxD; D += step) {
        const pdf =
          (1 / (D * sigmaLn * Math.sqrt(2 * Math.PI))) *
          Math.exp(-Math.pow(Math.log(D) - muLn, 2) / (2 * sigmaLn * sigmaLn));
        sumDen += D * pdf * step;
        if (D > L) sumNum += (D - L) * pdf * step;
      }
      const aSize = sumDen > 0 ? sumNum / sumDen : Math.exp(-L / targetDa);
      const eps2L = refEps * refEps * (wilkensFunctionF(L / ReNm) / Math.max(0.1, fRef));
      const L_A = L * 10;
      const a1 = Math.max(0.0008, aSize * Math.exp((-2 * Math.PI * Math.PI * L_A * L_A * eps2L) / (baseD1 * baseD1)));
      const a2 = Math.max(0.0008, aSize * Math.exp((-2 * Math.PI * Math.PI * L_A * L_A * eps2L) / (baseD2 * baseD2)));
      const a3 = Math.max(0.0008, aSize * Math.exp((-2 * Math.PI * Math.PI * L_A * L_A * eps2L) / (baseD3 * baseD3)));
      lines.push(`${L}, ${a1.toFixed(4)}, ${a2.toFixed(4)}, ${a3.toFixed(4)}`);
    }
    setInputData(lines.join('\n'));
  });

  // Live synthesis when in direct_peaks mode
  useEffect(() => {
    if (inputMode !== 'direct_peaks') return;
    const peakList = [
      { order: 1, twoTheta: peak1Pos, fwhmObs: peak1Fwhm, etaObs: peak1Eta },
      { order: 2, twoTheta: peak2Pos, fwhmObs: peak2Fwhm, etaObs: peak2Eta },
      ...(usePeak3 ? [{ order: 3, twoTheta: peak3Pos, fwhmObs: peak3Fwhm, etaObs: peak3Eta }] : [])
    ];
    const synth = synthesizeWAHarmonicsFromPeaks({
      peaks: peakList,
      fwhmInst: instFwhm,
      wavelength,
      maxL_nm: 25,
      simulateHookStrength: hookSimStrength
    });
    setInputData(synth.dataString);
    setD1(synth.d1);
    setD2(synth.d2);
    if (synth.d3) {
      setD3(synth.d3);
      setUseOrder3(true);
    } else {
      setUseOrder3(false);
    }
    setUseOrder4(false);
    setDirectOverrides({
      apparentScherrerSizeNm: synth.apparentScherrerSizeNm,
      williamsonHallSizeNm: synth.williamsonHallSizeNm,
      williamsonHallStrain: synth.williamsonHallStrain
    });
  }, [
    inputMode,
    wavelength,
    instFwhm,
    peak1Pos,
    peak1Fwhm,
    peak1Eta,
    peak2Pos,
    peak2Fwhm,
    peak2Eta,
    usePeak3,
    peak3Pos,
    peak3Fwhm,
    peak3Eta,
    hookSimStrength
  ]);

  const handleChangeInputMode = (next: WAInputMode) => {
    setInputMode(next);
    if (next === 'direct_peaks') {
      // Avoid double-deconvolution since direct peaks already apply Voigt instrumental deconvolution
      setInstCorrection('None');
      setBgModel('None');
    }
  };

  // Parse points & apply row exclusions
  const parsedPoints = useMemo(() => {
    const raw = parseWAInput(inputData);
    return raw.map((p) => ({
      ...p,
      isExcluded: excludedLs.some((ex) => Math.abs(ex - p.L_nm) < 0.05)
    }));
  }, [inputData, excludedLs]);

  // Synchronous reactive Warren-Averbach + Exact Nonlinear Wilkens calculation
  const result: WAResult = useMemo(() => {
    return calculateWarrenAverbach(
      d1,
      d2,
      parsedPoints,
      shapeFactor,
      strainModel,
      instCorrection,
      bgModel,
      instFactor,
      bgOffset,
      50.0,
      hookMode,
      useOrder3 ? d3 : undefined,
      useOrder4 ? d4 : undefined,
      burgersNm,
      youngsGPa,
      contrastC,
      { minL: hookMinL, maxL: hookMaxL },
      inputMode === 'direct_peaks' ? directOverrides : undefined,
      densityGcm3,
      wavelength,
      useWeightedWLS
    );
  }, [
    d1,
    d2,
    d3,
    d4,
    useOrder3,
    useOrder4,
    parsedPoints,
    shapeFactor,
    strainModel,
    instCorrection,
    bgModel,
    instFactor,
    bgOffset,
    hookMode,
    burgersNm,
    youngsGPa,
    contrastC,
    hookMinL,
    hookMaxL,
    inputMode,
    directOverrides,
    densityGcm3,
    wavelength,
    useWeightedWLS
  ]);

  // Keep selectedL snapped to a valid L in the current dataset
  useEffect(() => {
    if (result.sizeDistribution.length === 0) return;
    const exists = result.sizeDistribution.some((p) => Math.abs(p.L_nm - selectedL) < 0.15);
    if (!exists) {
      const def = result.sizeDistribution.find((p) => p.L_nm >= 4) || result.sizeDistribution[0];
      setSelectedL(def.L_nm);
    }
  }, [result.sizeDistribution, selectedL]);

  const m = result.metrics;

  const toggleExcludeL = (L_nm: number) => {
    setExcludedLs((prev) =>
      prev.some((x) => Math.abs(x - L_nm) < 0.05)
        ? prev.filter((x) => Math.abs(x - L_nm) >= 0.05)
        : [...prev, L_nm]
    );
  };

  const serializeHarmonicPoints = (
    pts: { L_nm: number; A1: number; A2: number; A3?: number; A4?: number }[]
  ) => {
    const sorted = [...pts].sort((a, b) => a.L_nm - b.L_nm);
    const has3 = sorted.some((p) => p.A3 !== undefined);
    const has4 = sorted.some((p) => p.A4 !== undefined);
    const header = has4
      ? '# L[nm], A(d1), A(d2), A(d3), A(d4)'
      : has3
      ? '# L[nm], A(d1), A(d2), A(d3)'
      : '# L[nm], A(d1), A(d2)';
    const lines = sorted.map((p) => {
      const cols = [p.L_nm.toFixed(1), p.A1.toFixed(4), p.A2.toFixed(4)];
      if (has3) cols.push((p.A3 ?? Math.max(0.0005, p.A2 * 0.7)).toFixed(4));
      if (has4) cols.push((p.A4 ?? Math.max(0.0005, (p.A3 ?? p.A2) * 0.7)).toFixed(4));
      return cols.join(', ');
    });
    return [header, ...lines].join('\n');
  };

  const handleUpdateHarmonicPoint = (
    L_nm: number,
    updated: { A1: number; A2: number; A3?: number; A4?: number }
  ) => {
    const next = parsedPoints.map((p) =>
      Math.abs(p.L_nm - L_nm) < 0.05
        ? { ...p, A1: updated.A1, A2: updated.A2, A3: updated.A3 ?? p.A3, A4: updated.A4 ?? p.A4 }
        : p
    );
    setInputMode('fourier_coeffs');
    setInputData(serializeHarmonicPoints(next));
  };

  const handleAddHarmonicPoint = (pt: {
    L_nm: number;
    A1: number;
    A2: number;
    A3?: number;
    A4?: number;
  }) => {
    const filtered = parsedPoints.filter((p) => Math.abs(p.L_nm - pt.L_nm) >= 0.05);
    setInputMode('fourier_coeffs');
    setInputData(serializeHarmonicPoints([...filtered, pt]));
    setSelectedL(pt.L_nm);
  };

  const handleDeleteHarmonicPoint = (L_nm: number) => {
    const next = parsedPoints.filter((p) => Math.abs(p.L_nm - L_nm) >= 0.05);
    if (next.length < 2) return;
    setInputMode('fourier_coeffs');
    setInputData(serializeHarmonicPoints(next));
    setExcludedLs((prev) => prev.filter((x) => Math.abs(x - L_nm) >= 0.05));
  };

  // CSV Export
  const handleExportCSV = () => {
    if (!result.sizeDistribution.length) return;
    const header = 'L_nm,A_size_corrected,A_size_raw,Pv_L,Pn_L,Cumulative_Pv,RMS_Strain,Wilkens_Fit_RMS,Wilkens_fStar\n';
    const rows = result.sizeDistribution
      .map((row, idx) => {
        const st = result.strainDistribution[idx];
        return [
          row.L_nm.toFixed(2),
          row.A_size.toFixed(6),
          (row.A_size_raw ?? row.A_size).toFixed(6),
          row.Pv_L.toFixed(6),
          (row.Pn_L ?? 0).toFixed(6),
          (row.cumulative_Pv ?? 0).toFixed(6),
          (st?.rms_strain ?? 0).toExponential(6),
          (st?.wilkens_fit_rms ?? 0).toExponential(6),
          (st?.wilkensFStar ?? 0).toFixed(6)
        ].join(',');
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `warren_averbach_${specimenFormula.toLowerCase().replace(/[^a-z0-9]/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Reproducible NumPy/SciPy script synchronized with active parameters
  const pythonScript = useMemo(() => {
    const dArr = [d1, d2, ...(useOrder3 ? [d3] : []), ...(useOrder4 ? [d4] : [])];
    const rows = parsedPoints
      .filter((p) => !p.isExcluded)
      .map((p) => {
        const vals = [p.A1, p.A2, ...(useOrder3 && p.A3 ? [p.A3] : []), ...(useOrder4 && p.A4 ? [p.A4] : [])];
        return `    [${p.L_nm.toFixed(1)}, ${vals.map((v) => v.toFixed(4)).join(', ')}]`;
      })
      .join(',\n');

    return `import numpy as np
from scipy.optimize import minimize_scalar

# Warren-Averbach + Nonlinear Krivoglaz-Wilkens Analysis
# Specimen: ${specimenLabel} (${specimenFormula}) | ${hklPairLabel}
d_angstrom = np.array([${dArr.map((d) => d.toFixed(4)).join(', ')}])
s2 = 1.0 / (d_angstrom ** 2)  # A^-2

# Columns: [L_nm, A_1, A_2, ...]
data = np.array([
${rows}
])

L_nm = data[:, 0]
A_mat = data[:, 1:1 + len(d_angstrom)]

# 1. Warren-Averbach Separation: ln A(L, s) = ln A_S(L) - 2*pi^2 * L_A^2 * <e^2> * s^2
A_S, rms_strain = [], []
for i, L in enumerate(L_nm):
    y = np.log(np.clip(A_mat[i], 1e-4, 1.0))
    w = A_mat[i] ** 2 if (${useWeightedWLS ? 'True' : 'False'} and len(s2) >= 3) else np.ones_like(s2)
    coef = np.polyfit(s2, y, 1, w=np.sqrt(w))
    slope, intercept = coef[0], coef[1]
    A_S.append(np.exp(intercept))
    L_A = L * 10.0
    ms = max(0.0, -slope / (2.0 * np.pi**2 * L_A**2))
    rms_strain.append(np.sqrt(ms))

A_S = np.array(A_S)
rms_strain = np.array(rms_strain)

# 2. Exact C^1-Continuous Wilkens f*(eta)
def wilkens_f(eta):
    eta = np.maximum(1e-4, eta)
    return np.where(
        eta <= 1.0,
        -np.log(eta) + (1.75 - np.log(2)) + 0.16467 * eta**2 - 0.04231 * eta**3,
        512.0 / (90.0 * np.pi * eta) - (11.0 / 24.0 + np.log(2.0 * eta) / 4.0) / eta**2
    )

# 3. Profile-Likelihood Joint Fit for Dislocation Density rho & Cutoff Radius R_e*
b_m, C_hkl = ${burgersNm}e-9, ${contrastC}
e2 = rms_strain ** 2

def sse_re(re_nm):
    f = wilkens_f(L_nm / re_nm)
    K = max(0.0, np.dot(e2, f) / np.dot(f, f))
    return np.sum((e2 - K * f) ** 2)

opt = minimize_scalar(sse_re, bounds=(4.0, 240.0), method='bounded')
Re_nm = opt.x
f_opt = wilkens_f(L_nm / Re_nm)
K_opt = np.dot(e2, f_opt) / np.dot(f_opt, f_opt)
rho_m2 = 4.0 * np.pi * K_opt / (C_hkl * b_m**2)
M_wilkens = (Re_nm * 1e-9) * np.sqrt(rho_m2)

print(f"Wilkens R_e* = {Re_nm:.2f} nm | rho = {rho_m2/1e14:.2f} x 10^14 m^-2 | M = {M_wilkens:.2f}")`;
  }, [
    d1,
    d2,
    d3,
    d4,
    useOrder3,
    useOrder4,
    parsedPoints,
    specimenLabel,
    specimenFormula,
    hklPairLabel,
    useWeightedWLS,
    burgersNm,
    contrastC
  ]);

  const handleCopyPython = () => {
    navigator.clipboard.writeText(pythonScript).catch(() => {});
    setCopiedPython(true);
    setTimeout(() => setCopiedPython(false), 1800);
  };

  // Krill-Birringer spherical log-normal consistency check
  const krillSphereDiameter = m
    ? (1.5 * m.areaWeightedColumnLengthNm).toFixed(1)
    : '—';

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
            {hklPairLabel}
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span
            className={`font-mono tabular-nums ${
              m?.harmonicCheckPassed
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {m?.harmonicCheckPassed ? '● Harmonic' : '▲ Non-harmonic'} s₂/s₁={(m?.harmonicRatioD1D2 ?? 0).toFixed(3)}
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span className="font-mono text-slate-500 dark:text-slate-400">
            {useWeightedWLS ? 'WLS (w=A²)' : 'OLS'} · {m?.activeOrdersCount ?? 2} orders · R̄²={(m?.r2_average ?? 0).toFixed(4)}
          </span>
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

      {/* Diagnostic Warning Strip (only rendered when physical warnings exist) */}
      {m?.diagnosticWarnings && m.diagnosticWarnings.length > 0 && (
        <div className="px-4 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300/70 dark:border-amber-800/60 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            {m.diagnosticWarnings.map((w, i) => (
              <p key={i} className="leading-snug">{w}</p>
            ))}
          </div>
        </div>
      )}

      {/* 2. 5-Column Quantitative Metrology Strip */}
      <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Metric 1: Area-Weighted Size */}
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Area-Weighted Size ⟨D⟩_A
          </div>
          <div className="mt-1 flex items-baseline">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
              {(m?.areaWeightedColumnLengthNm ?? 0).toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1.5">nm</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {m?.areaWeightedErrorNm ? `±${m.areaWeightedErrorNm.toFixed(2)} nm · ` : ''}
            Sphere {krillSphereDiameter} nm
          </div>
        </div>

        {/* Metric 2: Volume-Weighted Size */}
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Volume-Weighted ⟨D⟩_V
          </div>
          <div className="mt-1 flex items-baseline">
            <span className="text-2xl font-mono font-semibold tabular-nums text-cyan-700 dark:text-cyan-300">
              {(m?.volumeWeightedColumnLengthNm ?? 0).toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1.5">nm</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            PDI {(m?.polydispersityIndex ?? 1).toFixed(2)} · σ={(m?.logNormalSigma ?? 0).toFixed(2)}
          </div>
        </div>

        {/* Metric 3: RMS Microstrain */}
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            RMS Microstrain (L=5 nm)
          </div>
          <div className="mt-1 flex items-baseline">
            <span className="text-2xl font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-300">
              {((m?.rmsStrainAt5nm ?? 0) * 100).toFixed(3)}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1.5">%</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            At ⟨D⟩_A/2: {((m?.rmsStrainAtHalfDa ?? 0) * 100).toFixed(3)}%
          </div>
        </div>

        {/* Metric 4: Wilkens Dislocation Density */}
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Dislocation Density ρ
          </div>
          <div className="mt-1 flex items-baseline">
            <span className="text-2xl font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
              {(m?.dislocationDensity10_14 ?? 0).toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1.5">×10¹⁴ m⁻²</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            R_e*={(m?.wilkensCutoffRadiusNm ?? 0).toFixed(1)} nm · M={(m?.wilkensArrangementParameterM ?? 0).toFixed(2)}
          </div>
        </div>

        {/* Metric 5: Taylor Flow Stress & Energy */}
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Taylor Flow Stress Δσ_T
          </div>
          <div className="mt-1 flex items-baseline">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
              {(m?.taylorFlowStressMPa ?? 0).toFixed(0)}
            </span>
            <span className="text-xs font-mono text-slate-400 ml-1.5">MPa</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            W_H={(m?.apparentStrainEnergyKJm3 ?? 0).toFixed(1)} kJ/m³ · {(m?.specificSurfaceAreaM2g ?? 0).toFixed(1)} m²/g
          </div>
        </div>
      </div>

      {/* 3. Asymmetric Split Console (Left Parameters | Right Interactive Visual Stage) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Control Column */}
        <div className="lg:col-span-4">
          <WAControlConsole
            presets={SPECIMEN_PRESETS}
            activePresetId={activePresetId}
            onSelectPreset={handleSelectPreset}
            onReset={handleReset}
            inputMode={inputMode}
            onChangeInputMode={handleChangeInputMode}
            d1={d1}
            setD1={setD1}
            d2={d2}
            setD2={setD2}
            d3={d3}
            setD3={setD3}
            d4={d4}
            setD4={setD4}
            useOrder3={useOrder3}
            setUseOrder3={setUseOrder3}
            useOrder4={useOrder4}
            setUseOrder4={setUseOrder4}
            inputData={inputData}
            setInputData={setInputData}
            wavelength={wavelength}
            setWavelength={setWavelength}
            instFwhm={instFwhm}
            setInstFwhm={setInstFwhm}
            peak1Pos={peak1Pos}
            setPeak1Pos={setPeak1Pos}
            peak1Fwhm={peak1Fwhm}
            setPeak1Fwhm={setPeak1Fwhm}
            peak1Eta={peak1Eta}
            setPeak1Eta={setPeak1Eta}
            peak2Pos={peak2Pos}
            setPeak2Pos={setPeak2Pos}
            peak2Fwhm={peak2Fwhm}
            setPeak2Fwhm={setPeak2Fwhm}
            peak2Eta={peak2Eta}
            setPeak2Eta={setPeak2Eta}
            usePeak3={usePeak3}
            setUsePeak3={setUsePeak3}
            peak3Pos={peak3Pos}
            setPeak3Pos={setPeak3Pos}
            peak3Fwhm={peak3Fwhm}
            setPeak3Fwhm={setPeak3Fwhm}
            peak3Eta={peak3Eta}
            setPeak3Eta={setPeak3Eta}
            hookSimStrength={hookSimStrength}
            setHookSimStrength={setHookSimStrength}
            onApplyDFT={(res) => {
              setInputData(res.dataString);
              setD1(res.d1);
              setD2(res.d2);
              setUseOrder3(false);
              setUseOrder4(false);
              setExcludedLs([]);
              if (res.hasInstStandard) {
                setInstCorrection('None');
                setBgModel('None');
              }
            }}
            useWeightedWLS={useWeightedWLS}
            setUseWeightedWLS={setUseWeightedWLS}
            hookMode={hookMode}
            setHookMode={setHookMode}
            hookMinL={hookMinL}
            setHookMinL={setHookMinL}
            hookMaxL={hookMaxL}
            setHookMaxL={setHookMaxL}
            instCorrection={instCorrection}
            setInstCorrection={setInstCorrection}
            instFactor={instFactor}
            setInstFactor={setInstFactor}
            bgModel={bgModel}
            setBgModel={setBgModel}
            bgOffset={bgOffset}
            setBgOffset={setBgOffset}
            shapeFactor={shapeFactor}
            setShapeFactor={setShapeFactor}
            strainModel={strainModel}
            setStrainModel={setStrainModel}
            burgersNm={burgersNm}
            setBurgersNm={setBurgersNm}
            youngsGPa={youngsGPa}
            setYoungsGPa={setYoungsGPa}
            contrastC={contrastC}
            setContrastC={setContrastC}
            densityGcm3={densityGcm3}
            setDensityGcm3={setDensityGcm3}
            activeHklTuple={activeHklTuple}
            elasticConstants={elasticConstants}
          />
        </div>

        {/* Right Primary Visual Analysis Stage */}
        <div className="lg:col-span-8 space-y-4">
          {/* Segmented View Bar */}
          <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg p-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'separation' as WorkspaceTab, label: 'Fourier Separation & Size', icon: Activity },
                { id: 'distribution' as WorkspaceTab, label: 'Distribution & Wilkens', icon: BarChart3 },
                { id: 'optics' as WorkspaceTab, label: 'Harmonic Table & Optics', icon: Layers },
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

            {m && (
              <div className="px-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 hidden sm:block">
                {m.hookEffectDetected
                  ? `▲ Hook A₀*=${m.hookEffectExtrapolatedIntercept.toFixed(3)}`
                  : `● Hook-free A₀*=${m.hookEffectExtrapolatedIntercept.toFixed(3)}`}
              </div>
            )}
          </div>

          {/* TAB 1: Fourier Separation & Column-Length Microscope */}
          {activeTab === 'separation' && (
            <div className="space-y-4">
              <WAColumnCrossSectionGraphic
                result={result}
                selectedL={selectedL}
                onSelectL={setSelectedL}
                hklLabel={hklPairLabel}
              />

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <WAOrderSeparationChart
                  result={result}
                  selectedL={selectedL}
                  onSelectL={setSelectedL}
                />
                <WASizeDecayHookChart
                  result={result}
                  selectedL={selectedL}
                  onSelectL={setSelectedL}
                />
              </div>
            </div>
          )}

          {/* TAB 2: Size Distribution, Wilkens Dislocation Fit & Method Benchmark */}
          {activeTab === 'distribution' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <WAColumnDistributionChart
                  result={result}
                  selectedL={selectedL}
                  onSelectL={setSelectedL}
                />
                <WAStrainWilkensChart
                  result={result}
                  selectedL={selectedL}
                  onSelectL={setSelectedL}
                />
              </div>

              {/* Clean Cross-Method & Dislocation Regime Table */}
              {m && (
                <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Cross-Method Crystallite Size & Dislocation Diagnostics
                    </h3>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Wilkens Arrangement: {m.wilkensArrangementParameterM < 1.0 ? 'Strong Dipole Screening (M < 1)' : m.wilkensArrangementParameterM < 2.2 ? 'Moderately Correlated (1 ≤ M < 2.2)' : 'Weakly Correlated Random Array (M ≥ 2.2)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono text-xs tabular-nums">
                    <div>
                      <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">WA Moments (⟨D⟩_N / ⟨D⟩_A / ⟨D⟩_V)</div>
                      <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                        {(m.numberWeightedColumnLengthNm ?? 0).toFixed(1)} / {m.areaWeightedColumnLengthNm.toFixed(1)} / {m.volumeWeightedColumnLengthNm.toFixed(1)} nm
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Williamson–Hall Eq.</div>
                      <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                        {(m.williamsonHallSizeNm ?? 0).toFixed(1)} nm · {((m.williamsonHallStrain ?? 0) * 100).toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Scherrer Single-Peak</div>
                      <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                        {(m.apparentScherrerSizeNm ?? 0).toFixed(1)} nm
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">ρ_Wilkens vs ρ_W-S</div>
                      <div className="mt-0.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        {m.dislocationDensity10_14.toFixed(2)} vs {(m.williamsonSmallmanDislocation10_14 ?? 0).toFixed(2)} ×10¹⁴
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Upgraded Visual Harmonics Matrix & Bragg <-> Fourier Optical Bridge */}
          {activeTab === 'optics' && (
            <div className="space-y-4">
              <WAHarmonicsTableGraphic
                parsedPoints={parsedPoints}
                result={result}
                selectedL={selectedL}
                onSelectL={setSelectedL}
                onToggleExclude={toggleExcludeL}
                onRestoreAllExcluded={() => setExcludedLs([])}
                onUpdatePoint={handleUpdateHarmonicPoint}
                onAddPoint={handleAddHarmonicPoint}
                onDeletePoint={handleDeleteHarmonicPoint}
                useOrder3={useOrder3}
                useOrder4={useOrder4}
              />

              <WABraggFourierBridgeChart
                result={result}
                selectedL={selectedL}
                onSelectL={setSelectedL}
              />
            </div>
          )}

          {/* TAB 4: Exact Mathematical Basis & Reproducible Python */}
          {activeTab === 'theory' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Warren–Averbach & Krivoglaz–Wilkens Mathematical Formulation
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Exact reciprocal-space Fourier factorization separating finite crystallite size from heterogeneous lattice microstrain and dislocation fields.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      1. Harmonic Order Factorization
                    </div>
                    <div className="p-3 rounded bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                      <MathFormula
                        tex={String.raw`\ln A(L, s) = \ln A_S(L) - 2\pi^2 L^2 \langle \varepsilon_L^2 \rangle s^2,\quad s = \frac{1}{d_{hkl}}`}
                        display
                      />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Regressing <span className="font-mono">ln A</span> vs <span className="font-mono">s²</span> with weights <span className="font-mono">w_k = A_k²</span> isolates size intercept <span className="font-mono">A_S(L)</span> at <span className="font-mono">s² = 0</span> and microstrain variance from the slope.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      2. Bertaut Column-Length Moments
                    </div>
                    <div className="p-3 rounded bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                      <MathFormula
                        tex={String.raw`\langle D \rangle_A = -\left(\left.\frac{dA_S}{dL}\right|_{L\to 0^+}\right)^{-1},\quad \langle D \rangle_V = 2\int_0^\infty A_S(L)\,dL`}
                        display
                      />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      The second derivative <span className="font-mono">P_V(L) = L·d²A_S/dL²</span> recovers the full volume-weighted column-length density; Hook truncation is corrected by linear tangent extrapolation.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      3. Exact Nonlinear Krivoglaz–Wilkens Fit
                    </div>
                    <div className="p-3 rounded bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                      <MathFormula
                        tex={String.raw`\langle \varepsilon_L^2 \rangle = \frac{\rho\,\bar{C}_{hkl}\,b^2}{4\pi}\,f^*\!\left(\frac{L}{R_e^*}\right),\quad M = R_e^*\sqrt{\rho}`}
                        display
                      />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Jointly minimizes residual sum of squares over outer cutoff radius <span className="font-mono">R_e*</span> and exact analytical dislocation density <span className="font-mono">ρ(R_e*)</span> using C¹-continuous Wilkens <span className="font-mono">f*(η)</span>.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      4. Ungár Anisotropic Contrast & Stokes Division
                    </div>
                    <div className="p-3 rounded bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                      <MathFormula
                        tex={String.raw`\bar{C}_{hkl} = \bar{C}_{h00}\left(1 - q H^2\right),\quad F_{\text{spec}}(L) = \frac{F_{\text{obs}}(L)}{F_{\text{inst}}(L)}`}
                        display
                      />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Raw diffraction scans are transformed via exact piecewise-linear Filon oscillatory quadrature and complex Stokes division against an instrumental standard.
                    </p>
                  </div>
                </div>
              </div>

              {/* Synchronized Python Export Box */}
              <div className="bg-[#070B14] border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between bg-[#0A101D]">
                  <span className="text-xs font-semibold text-slate-100 flex items-center gap-2">
                    <Code2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Reproducible NumPy / SciPy Script</span>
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
                <pre className="p-4 text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed max-h-[340px]">
                  {pythonScript}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WarrenAverbachModule;
