
export type AppSection =
  | 'bragg'
  | 'unit_cells'
  | 'fwhm'
  | 'selection'
  | 'compare'
  | 'scherrer'
  | 'wh'
  | 'williamson'
  | 'monshi_scherrer'
  | 'double_voigt'
  | 'integral'
  | 'integral_adv'
  | 'integral_breadth'
  | 'wa'
  | 'warren'
  | 'method_of_moments'
  | 'moments'
  | 'preferred_orientation'
  | 'cohen'
  | 'metric_tensor'
  | 'supercell_transform'
  | 'pawley_lebail'
  | 'rietveld'
  | 'pdf_analysis'
  | 'rir'
  | 'neutron'
  | 'magnetic'
  | 'dl'
  | 'image_analysis'
  | 'image_gen'
  | 'xrd_nano'
  | 'python_export'
  | 'learn'
  | 'profile'
  | 'settings'
  | 'database'
  | 'periodic_table'
  | 'residual_stress'
  | 'xrr'
  | 'symmetry'
  | string;

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface StandardWavelength {
  label: string;
  value: number;
  type: 'X-Ray' | 'Neutron';
}

export interface BraggResult {
  twoTheta: number;
  dSpacing: number;
  qVector: number;
  sinThetaOverLambda: number;
  hkl?: string;
  intensity?: number;
  validationError?: string;
}

export interface BraggState {
  wavelength: number;
  peaks: number[];
  results: BraggResult[];
}

export interface BraggHistoryItem {
  id: string;
  timestamp: string;
  sampleId?: string;
  materialName?: string;
  wavelength: number;
  rawPeaks: string;
  rawHKL: string;
  results: BraggResult[];
}

export interface AIResponse {
  material: string;
  peaks: number[];
  hkls?: string[];
  wavelength?: number;
  description?: string;
  latticeParams?: {
    a: number;
    b?: number;
    c?: number;
    alpha?: number;
    beta?: number;
    gamma?: number;
  };
  spaceGroup?: string;
  density?: number;
  sources?: GroundingSource[];
}

export type CrystalSystem = 'SC' | 'BCC' | 'FCC' | 'Diamond' | 'Cubic' | 'Tetragonal' | 'Tetragonal_I' | 'Orthorhombic' | 'Orthorhombic_I' | 'Orthorhombic_F' | 'Orthorhombic_C' | 'Hexagonal' | 'Rhombohedral' | 'Monoclinic' | 'Monoclinic_C' | 'Triclinic';

export interface HKLPlaneSuggestion {
  twoTheta: number;
  dSpacing: number;
  hkl: string;
  h: number;
  k: number;
  l: number;
  confidence?: number;
  explanation?: string;
  isValidForSymmetry?: boolean;
}

export interface SuggestHKLsResponse {
  success: boolean;
  hklString: string;
  suggestions: HKLPlaneSuggestion[];
  estimatedLatticeConstant?: string;
  crystalSystemUsed: string;
  analysisSummary: string;
  modelUsed?: string;
  error?: string;
}

export interface SelectionRuleResult {
  hkl: [number, number, number];
  status: 'Allowed' | 'Forbidden';
  reason: string;
}

export interface ScherrerInput {
  twoTheta: number;
  fwhmObs: number;
  intensity?: number;
  hkl?: [number, number, number];
  excluded?: boolean;
}

export interface ScherrerResult {
  twoTheta: number;
  fwhmObs: number;
  betaCorrected: number; // degrees
  sizeNm: number;
  intensity?: number;
  hkl?: [number, number, number];
  excluded?: boolean;
  dSpacing?: number; // Angstroms
  qVector?: number; // Angstrom^-1
  dislocationDensityM2?: number; // lines/m^2 (delta = 1/D^2)
  dislocationDensity10_14?: number; // 10^14 m^-2
  dislocationDensityWilliamsonSmallman?: number; // 10^14 m^-2 with Burgers vector & microstrain
  specificSurfaceAreaM2g?: number; // m^2 / g
  coherencePlanesN?: number; // N = D / d_hkl
  coherenceVolumeNm3?: number; // nm^3
  microstrainDeKeijser?: number; // microstrain extracted via Voigt method
  lorentzianSizeNm?: number;
  gaussianStrainRms?: number;
  apparentStrainPercent?: number;
  integralBreadthObs?: number;
  effectiveK?: number;
  kAlpha2BroadeningDeg?: number;
  modelComparison?: {
    gaussian: number;
    lorentzian: number;
    pseudoVoigt: number;
    deKeijser: number;
    halderWagner: number;
  };
  error?: string;
}

export interface FWHMResult {
  fwhm: number;
  integralBreadth: number;
  shapeFactor: number; // FWHM / IB
  area: number;
  maxIntensity: number;
  betaStrainDeg?: number;
  microstrain?: number;
  effFwhmWithStrain?: number;
  snr?: number;
  peakToBackground?: number;
}

export interface MonshiScherrerPoint {
  x: number; // ln(1 / cos(theta))
  y: number; // ln(beta_sample_rad)
  twoTheta: number;
  hkl?: [number, number, number];
  excluded?: boolean;
}

export interface MonshiScherrerMethodBenchmark {
  methodId: 'monshi_free' | 'monshi_fixed' | 'mean_scherrer' | 'linear_scherrer' | 'williamson_hall';
  name: string;
  formula: string;
  sizeNm: number;
  uncertaintyNm: number;
  rSquared?: number;
  strain?: number;
  notes: string;
}

export interface MonshiScherrerResult {
  sizeNm: number;
  sizeUncertaintyNm?: number;
  constrainedSizeNm?: number; // Fixed slope m = 1.0 Monshi size (geometric mean)
  constrainedIntercept?: number;
  meanSinglePeakSizeNm?: number;
  stdDevSinglePeakSizeNm?: number;
  linearScherrerSizeNm?: number;
  whSizeNm?: number;
  whStrain?: number;
  dislocationDensityM2?: number; // rho = 1 / D^2 in m^-2
  slope: number;
  slopeStdErr?: number;
  intercept: number;
  interceptStdErr?: number;
  rSquared: number;
  pearsonR?: number;
  rmse?: number;
  slopeInterpretation: string;
  regressionWeighting?: 'OLS' | 'WLS-CosTheta' | 'Huber-Robust';
  points: MonshiScherrerPoint[];
  pointsExtended: {
    index?: number;
    twoTheta: number;
    dSpacingAngstrom?: number;
    qVectorInvAngstrom?: number;
    fwhmObs: number;
    fwhmInst: number;
    instFractionPct?: number;
    betaCorrectedDeg: number;
    betaCorrectedRad: number;
    x: number;
    y: number;
    yFitted?: number;
    yConstrained?: number;
    residual?: number;
    standardizedResidual?: number;
    isOutlier?: boolean;
    weight?: number;
    singlePeakSizeNm: number;
    dislocationDensityHkl?: number;
    hkl?: [number, number, number];
    excluded?: boolean;
  }[];
  methodBenchmarks?: MonshiScherrerMethodBenchmark[];
  estimatedStrain?: number;
  zeroShiftApplied?: number;
  broadeningModelUsed?: string;
}

export type MomentRegressionMode = 'OLS' | 'WLS-LowSigma' | 'Huber-Robust';

export interface MomentDataPoint {
  sigmaDeg: number;       // Integration range limit sigma = Delta(2theta)/2 in degrees
  sigmaRad: number;       // Integration range limit sigma in radians
  varianceDeg2: number;   // Variance W(sigma) in deg^2
  varianceRad2: number;   // Variance W(sigma) in rad^2
  thirdMomentRad3?: number;  // 3rd central moment mu_3(sigma) in rad^3
  fourthMomentRad4?: number; // 4th moment mu_4(sigma) in rad^4
  skewness?: number;      // Skewness gamma_1 = mu_3 / W^(3/2)
  kurtosis?: number;      // Kurtosis K = mu_4 / W^2
  excessKurtosis?: number;// Excess kurtosis gamma_2 = K - 3
  qNmInv?: number;        // Reciprocal-space range q = (cos(theta0) / lambda_nm) * sigma_rad [nm^-1]
  v2NmInv2?: number;      // Restricted 2nd moment v2(q) in reciprocal space [nm^-2]
  v4OverQ2?: number;      // Restricted 4th moment ratio v4(q) / q^2 [nm^-2]
  excluded?: boolean;     // Manually excluded from regression
  outOfWindow?: boolean;  // Excluded by [minSigmaFitDeg, maxSigmaFitDeg] window
  weight?: number;        // Effective regression weight used by solver
}

export interface MethodOfMomentsResult {
  twoTheta0: number;          // Centroid 2-Theta (deg)
  theta0Rad: number;          // Centroid Theta (rad)
  wavelength: number;         // X-ray wavelength (Angstrom)
  slopeK1: number;            // Linear term K1 = dW / d_sigma (rad)
  slopeK1StdErr?: number;     // 1-sigma standard error of K1 (rad)
  quadraticK2: number;        // Quadratic term K2 = d^2 W / d_sigma^2
  quadraticK2StdErr?: number; // 1-sigma standard error of K2
  interceptW0: number;        // Constant variance term W0 (rad^2)
  interceptW0StdErr?: number; // 1-sigma standard error of W0 (rad^2)
  sizeNm: number;             // Volume-weighted crystallite size D_V = K*lambda / (pi^2 * K1 * cos(theta0)) in nm
  sizeUncertaintyNm?: number; // Propagated 1-sigma uncertainty of D_V in nm
  rmsStrain: number;          // RMS microstrain <e^2>^0.5 = sqrt(K2) / (2 * tan(theta0))
  rmsStrainUncertainty?: number; // Propagated 1-sigma uncertainty of RMS microstrain
  meanKurtosis: number;       // Average kurtosis ratio mu_4 / W^2
  meanSkewness?: number;      // Average skewness
  rSquared: number;           // Regression R^2 for W(sigma) = W0 + K1*sigma + K2*sigma^2
  adjustedRSquared?: number;  // Degrees-of-freedom adjusted R^2
  rmseDeg2?: number;          // Root-mean-square residual error in deg^2
  activeCount?: number;       // Number of range cuts used in fit
  regressionModeUsed?: MomentRegressionMode;
  minSigmaFitDeg?: number;
  maxSigmaFitDeg?: number;
  areaWeightedSizeNm?: number;// Area-weighted column length <L>_A (~ D_V / 2 for Cauchy)
  dislocationDensity?: number;// Dislocation density rho = (2*sqrt(3)*rmsStrain) / (D_V * b) in m^-2
  burgersVectorNm?: number;   // Burgers vector (default 0.25 nm)
  gromaAreaSizeNm?: number;   // Groma-Borbély asymptotic area-weighted size <L>_A [nm]
  gromaDislocationFactor?: number; // Groma logarithmic tail factor Lambda*<rho> [nm^-2]
  cubicCoeffK3?: number;      // Cubic background-error probe coefficient K3 [rad^-1]
  backgroundBiasStatus?: 'clean' | 'over-subtracted' | 'under-subtracted';
  backgroundBiasNote?: string;
  qualityScore?: number;      // Legacy compatibility index
  points: MomentDataPoint[];  // Range-variance data points
  fittedPoints: {
    sigmaDeg: number;
    sigmaRad: number;
    fittedWDeg2: number;
    fittedWRad2: number;
    linearComponentDeg2: number;
    quadraticComponentDeg2: number;
    residualDeg2?: number;
    stdResidual?: number;
    isOutlier?: boolean;
    excluded?: boolean;
    outOfWindow?: boolean;
    gromaV2FitNmInv2?: number;
  }[];
  profileInterpretation: string;
  zeroShiftApplied?: number;
  instrumentalModeUsed?: string;
  lpCorrectionApplied?: boolean;
  shapeKApplied?: number;
}

export interface DoubleVoigtPoint {
  index?: number;
  twoTheta: number;
  dSpacingAngstrom?: number;
  fwhmObs?: number;
  fwhmInst?: number;
  etaObs?: number;
  shapeFactorPhi?: number; // FWHM / beta
  betaObsRad?: number;
  betaInstRad?: number;
  s: number;          // 2 * sin(theta) / lambda [nm^-1]
  s2: number;         // s^2 [nm^-2]
  betaStar: number;   // Total sample integral breadth in reciprocal space [nm^-1]
  betaCStar: number;  // Cauchy component in reciprocal space [nm^-1]
  betaGStarSq: number;// (Gaussian component in reciprocal space)^2 [nm^-2]
  betaGStar: number;  // Gaussian component in reciprocal space [nm^-1]
  cauchyFitted?: number;
  cauchyResidual?: number;
  cauchyStdResidual?: number;
  gaussianFitted?: number;
  gaussianResidual?: number;
  gaussianStdResidual?: number;
  isOutlier?: boolean;
  excluded?: boolean;
  singleDvNm: number; // Single peak apparent volume size
  hkl?: [number, number, number];
}

export interface DoubleVoigtResult {
  volumeSizeDvNm: number;     // <D>_V = erfcx(k_S) / beta_{S,G}* [nm]
  volumeSizeUncertaintyNm?: number;
  gaussianSizeDgNm: number;   // D_G = 1 / beta_{S,G}* [nm]
  areaSizeDaNm: number;       // <D>_A = 1 / (2 * beta_{S,C}*) [nm]
  areaSizeUncertaintyNm?: number;
  numberSizeDnNm?: number;    // <D>_N number-weighted crystallite size [nm]
  polydispersityRatio?: number; // <D>_V / <D>_A
  logNormalSigma?: number;    // Log-normal standard deviation sigma_LN
  logNormalMedianNm?: number; // Log-normal median size D_0 [nm]
  voigtParameterK?: number;   // k_S = beta_{S,C}* / (sqrt(pi) * beta_{S,G}*)
  voigtConvexityValid?: boolean; // k_S >= 1/sqrt(2) ensures non-negative analytical p_A(L)
  betaCSStar?: number;        // Cauchy size intercept beta_{S,C}* [nm^-1]
  betaGSStar?: number;        // Gaussian size intercept beta_{S,G}* [nm^-1]
  betaSStar?: number;         // Combined Voigt size integral breadth beta_S* = 1/<D>_V [nm^-1]
  cauchyInterceptClamped?: boolean;
  gaussianInterceptClamped?: boolean;
  cauchyStrainEc: number;     // Stokes-Wilson Cauchy max strain e_C = Slope_C / 2
  gaussianStrainEg: number;   // Stokes-Wilson Gaussian max strain e_G = sqrt(Slope_G) / 2
  gaussianRmsStrain?: number; // Gaussian RMS strain <e_G^2>^(1/2) = sqrt(Slope_G / (2*pi))
  rmsStrain: number;          // Balzar characteristic RMS microstrain <e^2(L=<D>_A/2)>^(1/2)
  dislocationDensityM2?: number; // Williamson-Smallman dislocation density [m^-2]
  burgersVectorNm?: number;
  deconvKernelUsed?: 'deKeijser-1982' | 'Langford-1978' | 'Balzar-1993';
  regressionWeighting?: 'OLS' | 'WLS-LowS' | 'Huber-Robust';
  cauchyFit: {
    slope: number;
    slopeStdErr?: number;
    intercept: number;
    interceptStdErr?: number;
    rSquared: number;
    rmse?: number;
  };
  gaussianFit: {
    slope: number;
    slopeStdErr?: number;
    intercept: number;
    interceptStdErr?: number;
    rSquared: number;
    rmse?: number;
  };
  strainDistributionCurve?: {
    L: number;           // Column length L [nm]
    rmsStrainPct: number;// <e^2(L)>^(1/2) in %
    cauchyContribPct: number;
    gaussianContribPct: number;
  }[];
  points: DoubleVoigtPoint[];
  zeroShiftApplied?: number;
  instrumentalModeUsed?: string;
  lpCorrectionApplied?: boolean;
}

export interface WHPoint {
  x: number; // 4 * sin(theta) or model-dependent X
  y: number; // beta * cos(theta) or model-dependent Y
  twoTheta: number;
  hkl?: [number, number, number];
  isExcluded?: boolean;
  residual?: number;
  apparentSizeNm?: number;
  contrastFactorC?: number;
}

export interface WHModelComparisonItem {
  modelName: 'UDM' | 'USDM' | 'UDEDM' | 'SSP' | 'Halder-Wagner' | 'mWH' | 'Stephens' | 'Monshi-Scherrer';
  label: string;
  sizeNm: number;
  sizeErrorNm?: number;
  strainPercent: number;
  strainErrorPercent?: number;
  stressMPa?: number;
  stressErrorMPa?: number;
  energyDensityKjM3?: number;
  energyDensityErrorKjM3?: number;
  rSquared: number;
  adjustedRSquared?: number;
  rmse?: number;
  durbinWatson?: number;
  slope: number;
  intercept: number;
  description: string;
  isBestFit?: boolean;
}

export interface WHResult {
  strainPercent: number;
  strainErrorPercent?: number;
  sizeInterceptNm: number;
  sizeErrorNm?: number;
  regression: {
    slope: number;
    intercept: number;
    rSquared: number;
    adjustedRSquared?: number;
    pearsonR?: number;
    stdErrorSlope?: number;
    stdErrorIntercept?: number;
    rmse?: number;
    durbinWatson?: number;
    fStatistic?: number;
  };
  stephensParams?: {
    S400: number;
    S220: number;
    etaAnisotropy?: number;
  };
  dislocationDensityM2?: number;
  dislocationDensity10_14?: number;
  wilkensDislocationDensity10_14?: number;
  specificSurfaceAreaM2g?: number;
  points: WHPoint[];
  stressMPa?: number;
  stressErrorMPa?: number;
  energyDensityKjM3?: number;
  energyDensityErrorKjM3?: number;
  pointsExtended?: {
    twoTheta: number;
    fwhmObs: number;
    fwhmInst: number;
    betaCorrectedDeg: number;
    betaCorrectedRad: number;
    x: number;
    y: number;
    singlePeakSizeNm: number;
    dSpacing?: number;
    qVector?: number;
    residual?: number;
    hkl?: [number, number, number];
    isExcluded?: boolean;
    contrastFactorC?: number;
    hSquared?: number;
    eHklGPa?: number;
    studentizedResidual?: number;
    dislocationDensity10_14?: number;
  }[];
  modelComparisons?: WHModelComparisonItem[];
  separationMethodUsed?: string;
  broadeningModelUsed?: string;
}

export interface IntegralBreadthInput {
  twoTheta: number;
  fwhm: number;
  area: number;
  iMax: number;
  hkl?: [number, number, number];
  isExcluded?: boolean;
}

export interface IntegralBreadthResult {
  twoTheta: number;
  integralBreadthDeg: number;
  shapeFactorPhi: number;
  calcSizeNm: number;
  betaObsDeg?: number;
  betaInstDeg?: number;
  betaSampleDeg?: number;
  fwhmObs?: number;
  pseudoVoigtEta?: number;
  voigtParamK?: number; // k = beta_C / (sqrt(pi) * beta_G)
  cauchyFractionBcOverB?: number; // exact beta_C / beta
  gaussFractionBgOverB?: number; // exact beta_G / beta
  deKeijserPolyFc?: number; // classical 1982 polynomial beta_C / beta for comparison
  deKeijserPolyFg?: number; // classical 1982 polynomial beta_G / beta for comparison
  sampleShapeFactorPhi?: number; // deconvolved sample Voigt shape factor phi_f
  sampleVoigtParamK?: number; // deconvolved sample Voigt parameter k_f
  cauchyBetaL_deg?: number;
  gaussianBetaG_deg?: number;
  cauchyBetaL_obsDeg?: number;
  gaussianBetaG_obsDeg?: number;
  volumeWeightedSizeDvNm?: number;
  areaWeightedSizeDaNm?: number;
  apparentRmsStrain?: number;
  upperBoundStrain?: number; // e = beta_G / (4 * tan(theta))
  lorentzianSizeNm?: number;
  gaussianStrainRms?: number;
  dislocationDensityM2?: number;
  dislocationDensity10_14?: number;
  williamsonSmallmanDislocation10_14?: number; // rho_WS = 2*sqrt(3)*e_rms / (D_V * b)
  specificSurfaceAreaM2g?: number;
  coherencePlanesN?: number;
  coherenceVolumeNm3?: number;
  dSpacing?: number;
  qVector?: number;
  reciprocalS_nm?: number; // s = 2*sin(theta)/lambda (nm^-1)
  betaStar_nm?: number; // beta* = beta*cos(theta)/lambda (nm^-1)
  hkl?: [number, number, number];
  hklString?: string;
  profileType?: 'Lorentzian' | 'Gaussian' | 'Pseudo-Voigt' | 'Super-Lorentzian' | 'Super-Gaussian';
  isExcluded?: boolean;
}

export type IBRegressionMethodKey = 'ols' | 'wls_jacobian' | 'robust_huber' | 'exact_voigt_nls';

export interface IBModelComparisonItem {
  modelName: 'UDM' | 'USDM' | 'UDEDM' | 'SSP' | 'Halder-Wagner' | 'mWH' | 'Gaussian-WH';
  label: string;
  sizeNm: number;
  sizeErrorNm?: number;
  strainPercent: number;
  strainErrorPercent?: number;
  stressMPa?: number;
  energyDensityKjM3?: number;
  rSquared: number;
  rawOlsRSquared?: number;
  adjustedRSquared?: number;
  rmse: number;
  fStatistic?: number;
  slope: number;
  intercept: number;
  rawOlsIntercept?: number;
  fitRegime?: 'standard_ols' | 'nnls_zero_strain' | 'voigt_regularized' | 'exact_voigt_nls';
  description: string;
  isBestFit?: boolean;
}

export interface IBExactVoigtBenchmark {
  sizeNm: number;
  sizeErrorNm: number;
  meanSphericalDiameterNm: number;
  strainPercent: number;
  strainErrorPercent: number;
  rmsStrainPercent: number;
  rSquaredBeta: number;
  rmseDeg: number;
  iterations: number;
  converged: boolean;
}

export interface IBAdvancedInput {
  twoTheta: number;
  area: number;
  iMax: number;
  fwhm?: number;
  hkl?: [number, number, number];
}

export interface IBAdvancedResult {
  strainPercent: number;
  strainErrorPercent?: number;
  rmsStrainPercent?: number;
  halderWagnerStrain2EpsPercent?: number; // 2*epsilon convention in some H-W/SSP papers
  stokesWilsonApparentStrainEtaPercent?: number; // eta = 4*epsilon = beta_S / tan(theta)
  sizeInterceptNm: number;
  sizeErrorNm?: number;
  areaWeightedSizeNm?: number;
  meanSphericalDiameterNm?: number;
  logNormalMedianD0Nm?: number;
  polydispersityRatioDvDa?: number;
  logNormalSigmaG?: number;
  meanCauchyFraction?: number;
  meanVoigtParamK?: number;
  fitRegime?: 'standard_ols' | 'nnls_zero_strain' | 'voigt_regularized' | 'exact_voigt_nls';
  regressionMethodUsed?: IBRegressionMethodKey;
  exactVoigtBenchmark?: IBExactVoigtBenchmark;
  regression: {
    slope: number;
    intercept: number;
    rawOlsSlope?: number;
    rawOlsIntercept?: number;
    rSquared: number;
    rawOlsRSquared?: number;
    adjustedRSquared?: number;
    pearsonR?: number;
    stdErrorSlope?: number;
    stdErrorIntercept?: number;
    rmse?: number;
    durbinWatson?: number;
    fStatistic?: number;
    tCritical95?: number;
    meanX?: number;
    sxx?: number;
    weightedEffectiveN?: number;
    downweightedOutlierCount?: number;
  };
  points: { x: number; y: number; twoTheta: number; betaSample: number; residual?: number; isExcluded?: boolean }[];
  stressMPa?: number;
  stressErrorMPa?: number;
  energyDensityKjM3?: number;
  energyErrorKjM3?: number;
  dislocationDensity10_14?: number;
  williamsonDollarDislocation10_14?: number; // 1 / D^2
  specificSurfaceAreaM2g?: number;
  separationMethodUsed?: string;
  decouplingMethodUsed?: string;
  modelComparisons?: IBModelComparisonItem[];
  pointsExtended?: {
    twoTheta: number;
    betaObsDeg: number;
    betaInstDeg: number;
    betaSampleDeg: number;
    fwhmObsDeg?: number;
    shapeFactorPhi?: number;
    sampleShapeFactorPhi?: number;
    voigtParamK?: number;
    cauchyBetaL_deg?: number;
    gaussianBetaG_deg?: number;
    x: number;
    y: number;
    fitY?: number;
    regressionWeight?: number;
    singlePeakSizeNm: number;
    dSpacing?: number;
    qVector?: number;
    reciprocalS_nm?: number;
    betaStar_nm?: number;
    eHklGPa?: number;
    contrastFactorC?: number;
    residual?: number;
    studentizedResidual?: number;
    ci95HalfWidth?: number;
    hkl?: [number, number, number];
    isExcluded?: boolean;
    dislocationDensity10_14?: number;
    specificSurfaceAreaM2g?: number;
    volumeWeightedSizeDvNm?: number;
    areaWeightedSizeDaNm?: number;
    apparentRmsStrain?: number;
  }[];
}

export interface WAInputPoint {
  L_nm: number;
  A1: number;
  A2: number;
  A3?: number;
  A4?: number;
  isExcluded?: boolean;
  B1?: number; // Optional sine harmonic for asymmetry
  B2?: number;
  B3?: number;
  B4?: number;
}

export interface WAHarmonicDeconvolvedPoint {
  L_nm: number;
  harmonicIndexN: number; // n = L / d1
  A_size: number; // Pure size Fourier coefficient A_S(L)
  A_size_raw?: number; // Pre-hook correction size coeff
  A_size_tangent?: number; // Linear tangent extrapolation
  A1_obs: number;
  A1_inst?: number;
  A1_sample: number;
  A1_distortion: number; // A_D(L, s1)
  A2_obs: number;
  A2_inst?: number;
  A2_sample: number;
  A2_distortion: number; // A_D(L, s2)
  A3_obs?: number;
  A3_sample?: number;
  A3_distortion?: number;
  A4_obs?: number;
  A4_sample?: number;
  A4_distortion?: number;
  B1_sine?: number;
  B2_sine?: number;
  phaseAngleRad?: number;
  rmsStrain: number;
  isExcluded?: boolean;
}

export interface WAColumnDistributionPoint {
  L_nm: number;
  A_size: number;
  A_size_tangent?: number; // Linear tangent line to show intercept at L = <D>_A
  Pv_L: number; // P_V(L) = L * d²A_S/dL² (Volume-weighted column length distribution)
  dAs_dL?: number; // First derivative
  A_size_raw?: number; // Pre-hook correction value
  Pn_L?: number; // P_N(L) = d²A_S/dL² (Number-weighted column length distribution)
  logNormal_fit?: number; // Analytical log-normal distribution fit
  cumulative_Pv?: number; // Cumulative volume fraction
}

export interface WAOrderPlotLine {
  L_nm: number;
  points: { s: number; s2: number; d_A: number; lnA: number; fittedLnA?: number; orderIndex: number; label: string }[];
  slope: number;
  intercept: number;
  slopeStdError?: number;
  interceptStdError?: number;
  r2: number;
  rms_strain: number;
  rms_strain_error?: number;
  A_size: number;
}

export interface WAReciprocalOrderInfo {
  order: number;
  d_A: number;
  s_invA: number;       // 1 / d (Å^-1)
  s2_invA2: number;     // 1 / d^2 (Å^-2)
  q_invA: number;       // 2*pi / d (Å^-1)
  harmonicRatio: number; // s_n / s_1 = d_1 / d_n
  twoThetaCuDeg?: number;
}

export interface WAMetrics {
  areaWeightedColumnLengthNm: number; // <D>_A = -1 / (dA_S/dL)|_{L->0}
  areaWeightedErrorNm?: number; // Standard error of <D>_A from Hook-window OLS
  equivalentDomainDiameterNm?: number; // K_shape * <D>_A (true sphere/cube diameter)
  volumeWeightedColumnLengthNm: number; // <D>_V = 2 ∫ A_S(L) dL
  numberWeightedColumnLengthNm?: number; // <D>_N = ∫ L P_N(L) dL / ∫ P_N(L) dL
  polydispersityIndex?: number; // PDI = <D>_V / <D>_A
  crystalliteSizeDistributionModeNm: number; // Peak of P_V(L)
  crystalliteSizeDistributionFWHMNm: number;
  logNormalMedianNm?: number; // D_0 = exp(mu)
  logNormalSigma?: number; // sigma parameter
  initialSlope: number; // dA_S/dL at L=0
  hookRegressionR2?: number; // R^2 of the low-L tangent fit
  rmsStrainAt5nm?: number; // Characteristic RMS microstrain at L = 5 nm
  rmsStrainAtHalfDa?: number; // Characteristic RMS microstrain at L = <D>_A / 2
  dislocationDensityM2: number; // ρ (m^-2)
  dislocationDensity10_14: number; // ρ (10^14 m^-2)
  dislocationDensityError10_14?: number; // Uncertainty in ρ (10^14 m^-2)
  meanDislocationSpacingNm?: number; // L_d = 1 / sqrt(rho) in nm
  taylorFlowStressMPa?: number; // Δσ_T = α M_T G b sqrt(ρ)
  williamsonSmallmanDislocation10_14?: number; // ρ_WS = 2√3 <ε²>^1/2 / (<D>_V * b)
  wilkensCutoffRadiusNm: number; // Re (nm)
  wilkensArrangementParameterM: number; // M = Re * sqrt(rho)
  wilkensDislocationCharacter?: 'edge' | 'screw' | 'mixed';
  wilkensSlope?: number;
  wilkensIntercept?: number;
  wilkensR2?: number;
  contrastFactorC?: number; // Average dislocation contrast factor C_hkl
  apparentStrainEnergyKJm3: number; // W_H
  specificSurfaceAreaM2g?: number; // S_V
  materialDensityGcm3?: number;
  hookEffectDetected: boolean;
  hookEffectExtrapolatedIntercept: number;
  hookEffectParameter?: number;
  hookFitWindowMinNm?: number;
  hookFitWindowMaxNm?: number;
  r2_average: number;
  activeOrdersCount?: number;
  harmonicRatioD1D2?: number; // s2 / s1 = d1 / d2
  harmonicCheckPassed?: boolean;
  diagnosticWarnings?: string[];
  reciprocalOrders?: WAReciprocalOrderInfo[];
  apparentScherrerSizeNm?: number; // Equivalent single-peak apparent size for comparison
  williamsonHallSizeNm?: number; // Equivalent WH size for comparison
  williamsonHallStrain?: number; // Equivalent WH strain for comparison
}

export interface WAResult {
  sizeDistribution: WAColumnDistributionPoint[];
  strainDistribution: { 
    L_nm: number; 
    rms_strain: number; 
    ms_strain?: number; // <ε²>
    wilkens_fit_rms?: number;
    wilkens_fit_ms?: number;
    wilkensLnTerm?: number;
    wilkensFStar?: number; // Exact Wilkens f*(L / R_e)
  }[];
  orderPlots?: WAOrderPlotLine[];
  metrics?: WAMetrics;
  harmonicsTable?: WAHarmonicDeconvolvedPoint[];
  hookDiagnostics?: {
    hookDetected: boolean;
    extrapolatedIntercept: number;
    inflectionL_nm?: number;
    fitWindowMinNm?: number;
    fitWindowMaxNm?: number;
    initialSlope: number;
    apparentSizeDaNm: number;
  };
}

export interface RietveldAtom {
  element: string;
  x: number;
  y: number;
  z: number;
  occupancy: number; 
  bIso: number; 
}

export interface RietveldPhaseInput {
  name: string;
  crystalSystem: CrystalSystem;
  spaceGroup?: string;
  a: number;
  b?: number;
  c?: number;
  alpha?: number;
  beta?: number;
  gamma?: number;
  zValue?: number;
  molarMass?: number;
  scale?: number;
  // Peak parameters
  u?: number;
  v?: number;
  w?: number;
  eta?: number; // Mixing factor for Pseudo-Voigt
  shape?: number; // Shape parameter for Pearson VII
  // Lorentzian broadening (Size/Strain)
  lx?: number; // X parameter (Size - Lorentzian)
  ly?: number; // Y parameter (Strain - Lorentzian)
  // Preferred orientation
  marchDollase?: number;
  prefOrientHKL?: [number, number, number];
  asymmetry?: number; // Finger-Cox-Jephcoat asymmetry
  extinction?: number; // Primary/Secondary extinction
  // Refinement flags
  refineLattice?: boolean;
  refineAtomicPos?: boolean;
  refineOcc?: boolean;
  refineBiso?: boolean;
  refineProfile?: boolean;
  refineAsymmetry?: boolean;
  refinePrefOrient?: boolean;
  refineMicrostrain?: boolean;
  refineCrystalliteSize?: boolean;
  refineExtinction?: boolean;
  refineScale?: boolean;
  refineAnisotropicStrain?: boolean;
  refineSphericalHarmonics?: boolean;
  // Atoms
  atoms?: RietveldAtom[];
}

export interface RietveldSetupInput {
  phases: RietveldPhaseInput[];
  maxObsIntensity: number;
  backgroundModel: 'Chebyshev' | 'Linear_Interpolation' | 'Polynomial' | 'Shifted_Chebyshev';
  bgTerms?: number;
  profileShape: 'Thompson-Cox-Hastings' | 'Pseudo-Voigt' | 'Pearson-VII';
  wavelength?: number;
  zeroShift?: number;
  sampleDisplacement?: number; // Sample displacement (SyCos)
  polarization?: number; // Polarization factor (Lp)
  refineZeroShift?: boolean;
  refineBkg?: boolean;
  refineSampleDisplacement?: boolean;
  twoThetaMin?: number;
  twoThetaMax?: number;
  stepSize?: number;
  geometry?: 'Bragg-Brentano' | 'Debye-Scherrer';
  divergenceSlit?: 'Fixed' | 'Variable';
  refineSurfaceRoughness?: boolean;
}

export interface RietveldSetupResult {
  module: string;
  initial_parameters: {
    phases: {
      name: string;
      scale_guess: number;
      lattice: {
        a: number;
        b: number;
        c: number;
        alpha: number;
        beta: number;
        gamma: number;
        volume: number;
        density?: number;
        spaceGroup?: string;
      };
      peak_parameters?: {
        u: number;
        v: number;
        w: number;
        lx?: number;
        ly?: number;
        mixing_eta?: number;
        shape_factor?: number;
        asymmetry?: number;
      };
      atomic_structure?: RietveldAtom[];
      preferred_orientation?: {
        march_dollase_r: number;
        direction?: [number, number, number];
      };
    }[];
    background_model: string;
    profile_shape: string;
    wavelength: number;
    instrumental_parameters?: {
      zero_shift: number;
      sample_displacement?: number;
      polarization?: number;
      irf_file?: string;
      geometry?: string;
      divergence_slit?: string;
      surface_roughness?: boolean;
    };
  };
  quality_metrics?: {
    r_wp: number;
    r_exp: number;
    gof: number;
    chi_squared: number;
    durbin_watson?: number;
  };
  stats?: {
    totalReflections: number;
    totalParameters: number;
    dataPoints: number;
    degreesOfFreedom: number;
    observationRatio: number; // dataPoints / totalParameters
  };
  refinement_strategy: string[];
  ai_advice?: string;
}

export interface LatticeParameters {
  a: number;
  b: number;
  c: number;
  alpha: number;
  beta: number;
  gamma: number;
}

export interface NeutronAtom {
  id: string;
  element: string;
  label: string;
  b: number; // Scattering length in fm (10^-15 m)
  x: number;
  y: number;
  z: number;
  B_iso: number; // Debye-Waller factor (A^2)
}

export interface NeutronResult {
  hkl: [number, number, number];
  dSpacing: number;
  twoTheta: number;
  F_squared: number;
  intensity: number;
  xrayIntensity?: number;
}

export interface MagneticAtom extends NeutronAtom {
  mx: number; // Magnetic moment x-component (Bohr magnetons)
  my: number;
  mz: number;
  ion?: string; // e.g., 'Mn2+', 'Fe3+'
}

export interface MagneticResult extends NeutronResult {
  nuclearIntensity: number;
  magneticIntensity: number;
  totalIntensity: number;
  label?: string;
  q?: [number, number, number];
}

export interface DLPhaseCandidate {
  phase_name: string;
  confidence_score: number; // 0-100
  mlValidationScore?: number;
  raw_score?: number;
  match_quality?: string;
  card_id: string;
  formula: string;
  elements?: string[];
  matched_peaks?: { refT: number; obsT: number; refI: number; h?: number; k?: number; l?: number; hkl?: string }[];
  fitted_strain_pct?: number;
  fitted_domain_size_broadening?: number;
  // Material Intelligence Metadata
  description?: string;
  crystalSystem?: string;
  spaceGroup?: string;
  density?: number; // g/cm3
  applications?: string[];
  materialType?: string;
  molecularWeight?: number; // g/mol
  hazards?: string[];
  magneticProperties?: string;
  bandGap?: number; // eV
  elasticModulus?: number; // GPa
  opticalProperties?: string;
  // Advanced Physical property details
  thermalConductivity?: number; // W/m·K
  meltingPoint?: number; // °C
  vickersHardness?: number; // GPa
  poissonsRatio?: number;
  electricalResistivity?: number; // microOhm·cm
  dielectricConstant?: number;
  thermalExpansion?: number; // 10^-6/K
  // Custom manual metadata fields
  standardState?: string;
  standardEntropy?: number;
  formationEnergy?: number;
  heatCapacity?: number;
  debyeTemperature?: number;
  energyAboveHull?: number;
  stabilityStatus?: string;
  decompositionTemp?: number;
  formationEnthalpy?: number;
  // Cell structure details
  latticeParams?: {
    a: number;
    b?: number;
    c?: number;
    alpha?: number;
    beta?: number;
    gamma?: number;
  };
  cellVolume?: number; // Å³
  zValue?: number;
  rwp?: number; // Weighted pattern residual %
  rp?: number; // Pattern residual %
  gof?: number; // Goodness of fit (chi-squared)
  weightFraction?: number; // Quantitative weight % in mixture
  rmsAngleShift?: number; // RMS 2theta shift in degrees
  zeroShiftDeg?: number; // Estimated zero-point / specimen displacement shift (deg 2theta)
  dSpacingRmseA?: number; // Reciprocal-space d-spacing RMS error (Angstroms)
  hanawaltFom?: number; // ICDD Hanawalt Top-3 Figure of Merit (0-100)
  cosineSimilarity?: number; // Multi-scale 1D-CNN continuous cosine similarity (%)
  epistemicUncertainty?: number; // Ensemble/MC-dropout confidence dispersion ±sigma (%)
  rirValue?: number; // Calibrated Reference Intensity Ratio (I/Ic)
  nnlsWeightPct?: number; // Whole-pattern NNLS weight fraction (wt%)
  nnlsUncertaintyPct?: number; // NNLS inverse-curvature uncertainty ±sigma (wt%)
  coverageRatio?: number; // Fraction of reference reflections matched (0-1)
  isUserCustom?: boolean; // User-defined custom material flag
  // Bioceramics & Pharma Intelligence
  caPRatio?: number; // Calcium to Phosphorus atomic ratio (e.g., 1.67 HAp)
  bioactivityIndex?: string; // SBF Bioactivity classification
  resorbabilityClass?: string; // In-vivo biodegradation rate
  polymorphType?: string; // Drug API polymorphic form designation
  excipientRole?: string; // Tableting or DPI carrier functionality
}

export interface DLUnexplainedPeak {
  twoTheta: number;
  intensity: number;
  dSpacing: number;
  qVector: number;
}

export interface DLPhaseDiagnostics {
  wavelengthA: number;
  radiationLabel: string;
  inferenceTimeMs: number;
  databaseSize: number;
  filteredDatabaseSize: number;
  autoDetectedMixture: boolean;
  explainedEnergyPct: number;
  unexplainedPeaks: DLUnexplainedPeak[];
  shannonEntropyBits: number;
}

export interface DLPhaseResult {
  module: string;
  candidates: DLPhaseCandidate[];
  diagnostics?: DLPhaseDiagnostics;
}

export interface DLGradCamPoint {
  twoTheta: number;
  obsIntensity: number;
  calcIntensity: number;
  residual: number;
  gradCam: number; // 0..1 normalized 1D Grad-CAM saliency
  derivative: number; // scaled dI/d2theta channel
}

export interface DLPeakAttribution {
  hkl: string;
  refTwoTheta: number;
  obsTwoTheta: number | null;
  deltaTwoTheta: number;
  dSpacingA: number;
  refIntensity: number;
  obsIntensity: number;
  gradCamWeight: number; // 0..1
  occlusionDeltaPct: number; // % confidence drop when masked
  status: 'matched' | 'shifted' | 'preferred_orientation' | 'missing';
}

export interface DLMcDropoutCandidateStat {
  phaseName: string;
  formula: string;
  meanConfidencePct: number;
  stdPct: number;
  ciLowPct: number;
  ciHighPct: number;
}

export interface DLExplainabilityReport {
  candidateName: string;
  formula: string;
  mcPasses: number;
  meanConfidencePct: number;
  confidenceStdPct: number;
  ci95LowPct: number;
  ci95HighPct: number;
  predictiveEntropy: number; // 0..1 normalized Shannon entropy
  decisionMarginPct: number; // separation vs runner-up
  zeroShiftDeg: number;
  displacementMm: number;
  isotropicStrainPct: number;
  profileRwpPct: number;
  textureAnomalyScore: number; // 0..1 March-Dollase intensity ratio dispersion
  unexplainedPeaks: Array<{ twoTheta: number; obsIntensity: number; residual: number }>;
  gradCamCurve: DLGradCamPoint[];
  peakAttributions: DLPeakAttribution[];
  mcCandidates: DLMcDropoutCandidateStat[];
}

export interface DLAiDiagnosticReview {
  verdict:
    | 'confirmed'
    | 'possible_mixture'
    | 'preferred_orientation'
    | 'ambiguous_polymorph'
    | 'low_confidence';
  verdictLabel: string;
  executiveSummary: string;
  confidenceCalibration: string;
  polymorphAndTextureCheck: string;
  peakDiagnostics: string[];
  recommendedNextSteps: string[];
  modelUsed: string;
}

export interface CustomPeak {
  id: string;
  name: string;
  color: string;
  enabled: boolean;
  center: number;
  fwhm: number;
  amplitude: number;
  shape: 'Gaussian' | 'Lorentzian' | 'Pseudo-Voigt' | 'Thompson-Cox-Hastings' | 'Pearson VII' | 'Split-Pseudo-Voigt';
  eta: number; // For Pseudo-Voigt (0-1) or Pearson VII exponent m
  pearsonM?: number; // Explicit Pearson VII exponent m (1.0 to 10.0)
  asymmetry: number;
  phase?: string;
  hkl?: [number, number, number];
  lockedCenter?: boolean;
  lockedFwhm?: boolean;
  lockedAmplitude?: boolean;
  lockedEta?: boolean;
  isDoubletChild?: boolean;
  doubletParentId?: string;
}

export interface CustomPeakMetrics {
  peak: CustomPeak;
  dSpacing: number; // Å
  area: number; // cps·deg
  areaPercent: number; // % of total sum
  integralBreadth: number; // deg
  crystalliteSizeNm: number; // nm (Scherrer)
  microstrainPercent: number; // %
  theta1: number; // deg (half-max left)
  theta2: number; // deg (half-max right)
  maxIntensity: number; // cps
  relIntensityPercent: number; // % of dominant peak
  hwhmLeft?: number;
  hwhmRight?: number;
  phase?: string;
  gaussianSigma?: number;
  lorentzianGamma?: number;
  voigtPhi?: number;
}
