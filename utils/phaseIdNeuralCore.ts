/**
 * Physics-Informed PhaseID Neural Core Engine
 *
 * Implements:
 * 1. Morhac LLS-SNIP Baseline Estimation & Continuous-to-Salient Bragg Peak Extraction
 *    (Savitzky-Golay smoothing + prominence filter + 3-point parabolic sub-step centroiding)
 * 2. Expanded 5°-120° Multi-Channel Spectral Tensor (Linear + Hellinger sqrt(I) + 1st/2nd Derivatives)
 * 3. Deterministic Caglioti & Finger-Cox-Jephcoat 1D-CNN Kernel Bank with Local Self-Attention
 * 4. Physics-Informed Joint (Zero-Shift z0, Isotropic Strain epsilon) Huber-IRLS Alignment Solver
 * 5. Shift-and-Strain-Warped Continuous 1D-CNN Cross-Correlation
 * 6. Greedy 1-to-1 Bipartite Bragg Peak Matching with Adaptive tan(theta) Tolerance
 * 7. Joint NNLS Multi-Phase Profile Verification & Chung RIR Quantitative Weighting
 */

export interface RawSpectralPoint {
  twoTheta: number;
  intensity: number;
  h?: number;
  k?: number;
  l?: number;
  hkl?: string;
}

export interface ExtractedBraggPeak {
  twoTheta: number;
  intensity: number;       // Normalized to [0, 100]
  rawIntensity: number;
  fwhmDeg: number;
  h?: number;
  k?: number;
  l?: number;
}

export interface RefPhasePeak {
  t: number;
  i: number;
  h?: number;
  k?: number;
  l?: number;
}

export interface NeuralKernelConfig {
  kernelSize?: number;
  kernelProfile?: string;
  batchNorm?: boolean;
  multiScale?: boolean;
  pooling?: string;
  cagliotiCorrection?: boolean;
  asymmetryCorrection?: boolean;
  backgroundSubtraction?: boolean;
  shapeExponent?: number;
  attentionMechanism?: boolean;
  activation?: string;
  optimization?: string;
  learningRate?: number;
  dropout?: number;
}

export const SPEC_MIN_2T = 5.0;
export const SPEC_MAX_2T = 120.0;
export const SPEC_STEP = 0.2;
export const SPEC_BINS = Math.round((SPEC_MAX_2T - SPEC_MIN_2T) / SPEC_STEP) + 1; // 576 bins

/**
 * Morhac LLS-SNIP (Log-Log-Sqrt Sensitive Nonlinear Iterative Peak-clipping) background subtraction.
 * Standard crystallographic baseline estimator that preserves narrow Bragg peaks while removing
 * curved amorphous halos and air-scattering backgrounds.
 */
export function subtractSnipBaselineLLS(spectrum: number[], halfWindow = 18): number[] {
  const n = spectrum.length;
  if (n < 8) return [...spectrum];

  // Forward LLS compression: v = ln(ln(sqrt(y + 1) + 1) + 1)
  const v = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const y = Math.max(0, spectrum[i]);
    v[i] = Math.log(Math.log(Math.sqrt(y + 1) + 1) + 1);
  }

  // Decreasing-window SNIP clipping (more stable on broad peaks than increasing-only)
  const w = new Float64Array(v);
  const maxStep = Math.max(4, Math.min(halfWindow, Math.floor(n / 6)));
  for (let p = maxStep; p >= 1; p--) {
    for (let i = p; i < n - p; i++) {
      const avg = 0.5 * (v[i - p] + v[i + p]);
      w[i] = v[i] > avg ? avg : v[i];
    }
    for (let i = p; i < n - p; i++) {
      v[i] = w[i];
    }
  }

  // Inverse LLS transform to recover background, then subtract
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const exp1 = Math.exp(v[i]) - 1;
    const exp2 = Math.exp(Math.max(0, exp1)) - 1;
    const bg = Math.max(0, exp2 * exp2 - 1);
    out[i] = Math.max(0, spectrum[i] - bg);
  }
  return out;
}

/**
 * 5-point quadratic Savitzky-Golay smoothing filter [-3, 12, 17, 12, -3] / 35
 */
function smoothSavitzkyGolay5(arr: number[]): number[] {
  const n = arr.length;
  if (n < 5) return [...arr];
  const out = new Array<number>(n);
  out[0] = arr[0];
  out[1] = 0.25 * arr[0] + 0.5 * arr[1] + 0.25 * arr[2];
  for (let i = 2; i < n - 2; i++) {
    const val = (-3 * arr[i - 2] + 12 * arr[i - 1] + 17 * arr[i] + 12 * arr[i + 1] - 3 * arr[i + 2]) / 35;
    out[i] = Math.max(0, val);
  }
  out[n - 2] = 0.25 * arr[n - 3] + 0.5 * arr[n - 2] + 0.25 * arr[n - 1];
  out[n - 1] = arr[n - 1];
  return out;
}

/**
 * Automatically extracts normalized salient Bragg peaks from EITHER:
 *  - Discrete stick peak lists (<= 45 points): preserves user (hkl) labels and normalizes intensities to [0, 100]
 *  - Continuous experimental XRD scans (> 45 points): runs LLS-SNIP baseline subtraction,
 *    Savitzky-Golay denoising, prominence-gated local maxima detection, and 3-point parabolic centroiding.
 */
export function extractExperimentalPeaks(rawPoints: RawSpectralPoint[]): {
  peaks: ExtractedBraggPeak[];
  isContinuousScan: boolean;
  medianStepDeg: number;
} {
  if (!rawPoints || rawPoints.length === 0) {
    return { peaks: [], isContinuousScan: false, medianStepDeg: 0.2 };
  }

  const clean = rawPoints
    .filter((p) => Number.isFinite(p.twoTheta) && Number.isFinite(p.intensity) && p.twoTheta > 1 && p.twoTheta < 175)
    .sort((a, b) => a.twoTheta - b.twoTheta);

  if (clean.length === 0) {
    return { peaks: [], isContinuousScan: false, medianStepDeg: 0.2 };
  }

  // Measure median angular spacing to reliably distinguish stick lists from continuous diffractograms
  const diffs: number[] = [];
  for (let i = 1; i < clean.length; i++) {
    const d = clean[i].twoTheta - clean[i - 1].twoTheta;
    if (d > 1e-5) diffs.push(d);
  }
  diffs.sort((a, b) => a - b);
  const medianStepDeg = diffs.length > 0 ? diffs[Math.floor(diffs.length / 2)] : 1.0;
  const isContinuousScan = clean.length > 45 && medianStepDeg <= 0.35;

  if (!isContinuousScan) {
    const maxI = Math.max(...clean.map((p) => Math.max(0, p.intensity)), 1e-6);
    const peaks: ExtractedBraggPeak[] = clean
      .filter((p) => p.intensity > 0)
      .map((p) => ({
        twoTheta: p.twoTheta,
        intensity: Number(((p.intensity / maxI) * 100).toFixed(2)),
        rawIntensity: p.intensity,
        fwhmDeg: 0.26,
        h: p.h,
        k: p.k,
        l: p.l,
      }));
    return { peaks, isContinuousScan: false, medianStepDeg };
  }

  // Continuous scan processing: LLS-SNIP baseline removal + Savitzky-Golay smoothing
  const rawY = clean.map((p) => Math.max(0, p.intensity));
  const halfWin = Math.max(10, Math.min(40, Math.round(2.4 / Math.max(0.02, medianStepDeg))));
  const bgSub = subtractSnipBaselineLLS(rawY, halfWin);
  const smoothY = smoothSavitzkyGolay5(bgSub);

  const maxNet = Math.max(...smoothY, 1e-6);
  // Estimate detector noise floor from median absolute 2nd difference on lower 40% of points
  const sortedY = [...smoothY].sort((a, b) => a - b);
  const q40 = sortedY[Math.floor(sortedY.length * 0.4)] ?? 0;
  const noiseDiffs: number[] = [];
  for (let i = 1; i < smoothY.length - 1; i++) {
    if (smoothY[i] <= q40 + maxNet * 0.04) {
      noiseDiffs.push(Math.abs(smoothY[i + 1] - 2 * smoothY[i] + smoothY[i - 1]) / Math.SQRT2);
    }
  }
  noiseDiffs.sort((a, b) => a - b);
  const noiseSigma = noiseDiffs.length > 5 ? noiseDiffs[Math.floor(noiseDiffs.length * 0.5)] * 1.4826 : maxNet * 0.008;
  const minPeakHeight = Math.max(maxNet * 0.022, noiseSigma * 4.0);
  const minProminence = Math.max(maxNet * 0.018, noiseSigma * 3.2);
  const valleyRadius = Math.max(4, Math.min(35, Math.round(1.4 / Math.max(0.02, medianStepDeg))));

  const rawPeaks: ExtractedBraggPeak[] = [];

  for (let i = 2; i < smoothY.length - 2; i++) {
    const curr = smoothY[i];
    if (curr < minPeakHeight) continue;
    if (curr < smoothY[i - 1] || curr <= smoothY[i + 1]) continue;
    if (curr < smoothY[i - 2] || curr < smoothY[i + 2]) continue;

    // Local prominence check against left and right valleys
    let leftMin = curr;
    for (let l = i - 1; l >= Math.max(0, i - valleyRadius); l--) {
      if (smoothY[l] < leftMin) leftMin = smoothY[l];
      else if (smoothY[l] > curr) break;
    }
    let rightMin = curr;
    for (let r = i + 1; r <= Math.min(smoothY.length - 1, i + valleyRadius); r++) {
      if (smoothY[r] < rightMin) rightMin = smoothY[r];
      else if (smoothY[r] > curr) break;
    }
    const prominence = curr - Math.max(leftMin, rightMin);
    if (prominence < minProminence) continue;

    // 3-point parabolic sub-step centroid refinement
    const yL = smoothY[i - 1];
    const yC = smoothY[i];
    const yR = smoothY[i + 1];
    const denom = 2 * (2 * yC - yL - yR);
    const deltaBin = Math.abs(denom) > 1e-9 ? Math.max(-0.5, Math.min(0.5, (yL - yR) / denom)) : 0;
    const localStep = 0.5 * (clean[i + 1].twoTheta - clean[i - 1].twoTheta);
    const centroidTT = clean[i].twoTheta + deltaBin * localStep;

    // Estimate FWHM via half-maximum crossing
    const halfLevel = 0.5 * (curr + Math.min(leftMin, rightMin));
    let lIdx = i;
    while (lIdx > 0 && smoothY[lIdx] > halfLevel) lIdx--;
    let rIdx = i;
    while (rIdx < smoothY.length - 1 && smoothY[rIdx] > halfLevel) rIdx++;
    const fwhmDeg = Math.max(0.08, Math.min(2.5, clean[rIdx].twoTheta - clean[lIdx].twoTheta));

    // Merge split-top noise spikes within 0.14 deg
    const prev = rawPeaks[rawPeaks.length - 1];
    if (prev && Math.abs(prev.twoTheta - centroidTT) < 0.14) {
      if (curr > prev.rawIntensity) {
        rawPeaks[rawPeaks.length - 1] = {
          twoTheta: Number(centroidTT.toFixed(4)),
          intensity: Number(((curr / maxNet) * 100).toFixed(2)),
          rawIntensity: curr,
          fwhmDeg: Number(fwhmDeg.toFixed(3)),
        };
      }
    } else {
      rawPeaks.push({
        twoTheta: Number(centroidTT.toFixed(4)),
        intensity: Number(((curr / maxNet) * 100).toFixed(2)),
        rawIntensity: curr,
        fwhmDeg: Number(fwhmDeg.toFixed(3)),
      });
    }
  }

  // Normalize final peaks to [0, 100] and keep top 60 strongest reflections sorted by 2theta
  const topPeaks = rawPeaks
    .sort((a, b) => b.rawIntensity - a.rawIntensity)
    .slice(0, 60)
    .sort((a, b) => a.twoTheta - b.twoTheta);

  const peakMax = Math.max(...topPeaks.map((p) => p.rawIntensity), 1e-6);
  const normalized = topPeaks.map((p) => ({
    ...p,
    intensity: Number(((p.rawIntensity / peakMax) * 100).toFixed(2)),
  }));

  return { peaks: normalized, isContinuousScan: true, medianStepDeg };
}

/**
 * Projects either a discrete peak list OR a continuous scan onto the standardized
 * 5°-120° (0.2° step, 576 bins) continuous spectral tensor without double-broadening continuous scans.
 */
export function projectToStandardGrid(
  points: RawSpectralPoint[],
  isContinuousScan: boolean,
  sigmaDeg = 0.28,
  applyBackgroundSub = true
): number[] {
  const vec = new Array<number>(SPEC_BINS).fill(0);
  if (!points || points.length === 0) return vec;

  if (!isContinuousScan) {
    // Broaden discrete stick reflections using a pseudo-Voigt profile (55% Gaussian + 45% Lorentzian)
    const maxI = Math.max(...points.map((p) => Math.max(0, p.intensity)), 1e-6);
    const twoSigmaSq = 2 * sigmaDeg * sigmaDeg;
    const gammaSq = (sigmaDeg * 0.85) * (sigmaDeg * 0.85);
    const rangeLimit = sigmaDeg * 5.0;

    for (const p of points) {
      if (p.intensity <= 0) continue;
      const normI = (p.intensity / maxI) * 100;
      const minIdx = Math.max(0, Math.floor((p.twoTheta - rangeLimit - SPEC_MIN_2T) / SPEC_STEP));
      const maxIdx = Math.min(SPEC_BINS - 1, Math.ceil((p.twoTheta + rangeLimit - SPEC_MIN_2T) / SPEC_STEP));
      for (let i = minIdx; i <= maxIdx; i++) {
        const tt = SPEC_MIN_2T + i * SPEC_STEP;
        const d = tt - p.twoTheta;
        const d2 = d * d;
        const g = Math.exp(-d2 / twoSigmaSq);
        const l = gammaSq / (d2 + gammaSq);
        vec[i] += normI * (0.55 * g + 0.45 * l);
      }
    }
  } else {
    // Continuous scan: peak-preserving linear interpolation onto the 5°-120° uniform grid
    const sorted = [...points]
      .filter((p) => Number.isFinite(p.twoTheta) && Number.isFinite(p.intensity))
      .sort((a, b) => a.twoTheta - b.twoTheta);

    let ptr = 0;
    for (let i = 0; i < SPEC_BINS; i++) {
      const tt = SPEC_MIN_2T + i * SPEC_STEP;
      if (tt < sorted[0].twoTheta || tt > sorted[sorted.length - 1].twoTheta) {
        vec[i] = 0;
        continue;
      }
      while (ptr < sorted.length - 2 && sorted[ptr + 1].twoTheta < tt) {
        ptr++;
      }
      const p0 = sorted[ptr];
      const p1 = sorted[Math.min(ptr + 1, sorted.length - 1)];
      const span = p1.twoTheta - p0.twoTheta;
      const val = span > 1e-6
        ? p0.intensity + ((tt - p0.twoTheta) / span) * (p1.intensity - p0.intensity)
        : p0.intensity;
      vec[i] = Math.max(0, val);
    }

    if (applyBackgroundSub) {
      const cleaned = subtractSnipBaselineLLS(vec, 18);
      for (let i = 0; i < SPEC_BINS; i++) vec[i] = cleaned[i];
    }
  }

  // Normalize to [0, 100]
  const maxVal = Math.max(...vec, 1e-6);
  for (let i = 0; i < SPEC_BINS; i++) {
    vec[i] = (vec[i] / maxVal) * 100;
  }
  return vec;
}

/**
 * Deterministic 1D-CNN Convolution Layer with Caglioti & Finger-Cox-Jephcoat Optics.
 * Uses identical preprocessing for both observed and reference spectra (fixes the old random dropout bug).
 */
export function runDeterministic1DCNN(
  rawSpectrum: number[],
  config?: NeuralKernelConfig
): {
  fine: number[];
  wide: number[];
  sqrtFine: number[];
  deriv1: number[];
  curv2: number[];
} {
  const n = rawSpectrum.length;
  const kernelSize = config?.kernelSize || 5;
  const kernelProfile = config?.kernelProfile || 'Pseudo-Voigt';
  const batchNorm = config?.batchNorm ?? true;
  const multiScale = config?.multiScale ?? true;
  const useAttention = Boolean(config?.attentionMechanism);

  // Build linear and Hellinger sqrt-compressed inputs
  let sLin = [...rawSpectrum];
  if (batchNorm) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += sLin[i];
    const mean = sum / n;
    let varSum = 0;
    for (let i = 0; i < n; i++) varSum += (sLin[i] - mean) * (sLin[i] - mean);
    const std = Math.max(Math.sqrt(varSum / n), 1e-5);
    // Symmetric ReLU(BatchNorm) applied identically to both observed and reference!
    sLin = sLin.map((v) => Math.max(0, (v - mean) / std));
  }

  // Overflow-safe spectral self-attention emphasizing informative peak bands
  if (useAttention) {
    const tempScale = 4.0;
    let maxVal = -Infinity;
    for (let i = 0; i < n; i++) {
      const scaled = sLin[i] / tempScale;
      if (scaled > maxVal) maxVal = scaled;
    }
    const exps = new Array<number>(n);
    let sumExp = 0;
    for (let i = 0; i < n; i++) {
      const e = Math.exp(Math.max(-20, sLin[i] / tempScale - maxVal));
      exps[i] = e;
      sumExp += e;
    }
    const boost = Math.min(18, n * 0.035);
    for (let i = 0; i < n; i++) {
      sLin[i] = sLin[i] * (1 + (exps[i] / (sumExp || 1)) * boost);
    }
  }

  // Hellinger sqrt(I) channel boosts medium/weak diagnostic fingerprint peaks
  const sSqrt = rawSpectrum.map((v) => Math.sqrt(Math.max(0, v)));

  const convolve = (vec: number[], kSize: number): number[] => {
    const kSafe = kSize < 3 ? 3 : kSize % 2 === 0 ? kSize + 1 : kSize;
    const half = Math.floor(kSafe / 2);
    const out = new Array<number>(n).fill(0);
    const defaultSigma = Math.max(0.85, half / 2.0);
    const shapeExp = config?.shapeExponent || 2.5;
    const U = 0.006;
    const V = -0.003;
    const W = 0.012;

    for (let i = 0; i < n; i++) {
      const twoTheta = SPEC_MIN_2T + i * SPEC_STEP;
      const thetaRad = ((twoTheta / 2) * Math.PI) / 180;
      let sigma = defaultSigma;
      let gamma = defaultSigma;
      let eta = 0.5;

      if (config?.cagliotiCorrection) {
        const tanT = Math.tan(thetaRad);
        const fwhm = Math.sqrt(Math.max(0.004, U * tanT * tanT + V * tanT + W));
        sigma = Math.max(0.55, fwhm / (2.355 * SPEC_STEP));
        gamma = Math.max(0.55, fwhm / (2.0 * SPEC_STEP));
        eta = Math.max(0.15, Math.min(0.85, 0.42 + 0.08 * tanT));
      }

      const twoSigmaSq = 2 * sigma * sigma;
      const gammaSq = gamma * gamma;
      let convSum = 0;
      let wSum = 0;

      for (let k = -half; k <= half; k++) {
        const idx = i + k;
        if (idx < 0 || idx >= n) continue;
        let dist = k;
        if (config?.asymmetryCorrection && twoTheta < 40 && k < 0) {
          dist = k / (1 + 0.22 * ((40 - twoTheta) / 35));
        }
        const d2 = dist * dist;
        let w = 0;
        if (kernelProfile === 'Lorentzian') {
          w = gammaSq / (d2 + gammaSq);
        } else if (kernelProfile === 'Gaussian') {
          w = Math.exp(-d2 / twoSigmaSq);
        } else if (kernelProfile === 'Pearson-VII') {
          const fwhmPx = 2 * gamma;
          w = Math.pow(1 + (4 * (Math.pow(2, 1 / shapeExp) - 1) * d2) / (fwhmPx * fwhmPx), -shapeExp);
        } else {
          // Pseudo-Voigt / Voigt default
          w = eta * (gammaSq / (d2 + gammaSq)) + (1 - eta) * Math.exp(-d2 / twoSigmaSq);
        }
        convSum += vec[idx] * w;
        wSum += w;
      }
      out[i] = wSum > 0 ? convSum / wSum : 0;
    }
    return out;
  };

  const convFine = convolve(sLin, kernelSize);
  const fine = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    // Residual skip connection preserves sharp Bragg centroid coordinates
    fine[i] = multiScale ? 0.68 * convFine[i] + 0.32 * sLin[i] : convFine[i];
  }

  const wide = multiScale ? convolve(sLin, Math.max(5, Math.round(kernelSize * 2.0))) : fine;
  const sqrtFine = convolve(sSqrt, Math.max(3, kernelSize));

  // Physics-informed 1st derivative (doublet/shoulder separation) & positive 2nd derivative (sharp curvature)
  const deriv1 = new Array<number>(n).fill(0);
  const curv2 = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    deriv1[i] = 0.5 * (fine[i + 1] - fine[i - 1]);
    const d2 = fine[i + 1] - 2 * fine[i] + fine[i - 1];
    curv2[i] = d2 < 0 ? -d2 : 0;
  }

  return { fine, wide, sqrtFine, deriv1, curv2 };
}

/**
 * Shift-and-Strain-Warped Cosine Similarity between two 1D spectral feature maps.
 * Samples obs[t + z0 + strainCoeff * tan(theta)] using linear fractional-bin interpolation
 * so zero-point offsets and isotropic Vegard lattice strain do NOT destroy 1D-CNN correlation!
 */
export function warpedCosineSimilarity(
  obsVec: number[],
  refVec: number[],
  zeroShiftDeg: number,
  strainCoeffDeg: number
): number {
  const n = Math.min(obsVec.length, refVec.length);
  if (n === 0) return 0;

  const hasWarp = Math.abs(zeroShiftDeg) > 0.015 || Math.abs(strainCoeffDeg) > 0.015;
  let dot = 0;
  let normObs = 0;
  let normRef = 0;

  if (!hasWarp) {
    for (let i = 0; i < n; i++) {
      const o = obsVec[i];
      const r = refVec[i];
      dot += o * r;
      normObs += o * o;
      normRef += r * r;
    }
  } else {
    for (let i = 0; i < n; i++) {
      const r = refVec[i];
      const twoTheta = SPEC_MIN_2T + i * SPEC_STEP;
      const tanTheta = Math.tan(((twoTheta / 2) * Math.PI) / 180);
      const shiftBins = (zeroShiftDeg + strainCoeffDeg * tanTheta) / SPEC_STEP;
      const srcIdx = i + shiftBins;
      let o = 0;
      if (srcIdx >= 0 && srcIdx < n - 1) {
        const lo = Math.floor(srcIdx);
        const frac = srcIdx - lo;
        o = obsVec[lo] * (1 - frac) + obsVec[lo + 1] * frac;
      }
      dot += o * r;
      normObs += o * o;
      normRef += r * r;
    }
  }

  if (normObs <= 1e-12 || normRef <= 1e-12) return 0;
  return dot / (Math.sqrt(normObs) * Math.sqrt(normRef));
}

/**
 * Physics-Informed Joint (Zero-Shift z0, Isotropic Strain epsilon) Huber-IRLS Alignment Solver:
 *   Δ2θ(θ) = z₀ + c_strain · tan(θ)
 * Uses intensity-weighted top reference peaks with bounded physical regularization and Huber outlier
 * downweighting so stray impurity peaks in multi-phase patterns never pull the alignment off-target.
 */
export function estimateJointZeroShiftAndStrain(
  obsPeaks: ExtractedBraggPeak[],
  refPeaks: RefPhasePeak[],
  maxSearchWindow = 0.45
): { zeroShiftDeg: number; strainCoeffDeg: number; strainPct: number } {
  if (obsPeaks.length === 0 || refPeaks.length === 0) {
    return { zeroShiftDeg: 0, strainCoeffDeg: 0, strainPct: 0 };
  }

  // Step 1: Consensus initial zero-shift from strongest reference peaks via weighted median-like histogram
  const topRef = [...refPeaks].sort((a, b) => b.i - a.i).slice(0, 8);
  const candidatePairs: Array<{ refT: number; obsT: number; weight: number; tanT: number }> = [];

  for (const rp of topRef) {
    let bestObs: ExtractedBraggPeak | null = null;
    let bestDist = maxSearchWindow;
    for (const op of obsPeaks) {
      const d = Math.abs(op.twoTheta - rp.t);
      if (d <= bestDist) {
        bestDist = d;
        bestObs = op;
      }
    }
    if (bestObs) {
      const tanT = Math.tan(((rp.t / 2) * Math.PI) / 180);
      const proximity = Math.max(0.15, 1 - Math.pow(bestDist / maxSearchWindow, 1.5));
      const w = Math.sqrt(Math.max(4, rp.i)) * Math.sqrt(Math.max(4, bestObs.intensity)) * proximity;
      candidatePairs.push({ refT: rp.t, obsT: bestObs.twoTheta, weight: w, tanT });
    }
  }

  if (candidatePairs.length === 0) {
    return { zeroShiftDeg: 0, strainCoeffDeg: 0, strainPct: 0 };
  }

  // Compute weighted median shift for outlier-proof initial z0
  const shiftsSorted = [...candidatePairs]
    .map((p) => ({ shift: p.obsT - p.refT, w: p.weight }))
    .sort((a, b) => a.shift - b.shift);
  const totalW = shiftsSorted.reduce((s, p) => s + p.w, 0) || 1;
  let cumW = 0;
  let z0 = shiftsSorted[0].shift;
  for (const item of shiftsSorted) {
    cumW += item.w;
    if (cumW >= totalW * 0.5) {
      z0 = item.shift;
      break;
    }
  }
  z0 = Math.max(-0.34, Math.min(0.34, z0));

  if (candidatePairs.length < 3) {
    return { zeroShiftDeg: Number(z0.toFixed(4)), strainCoeffDeg: 0, strainPct: 0 };
  }

  // Step 2: 4-iteration Ridge + Huber IRLS for joint [z0, strainCoeff]
  // Regularize strain stronger than z0 so strain is only activated when multiple angles support a tan(theta) slope
  let cStrain = 0;
  const huberDelta = 0.08;
  const lambdaZ = 0.25;
  const lambdaS = 1.6;

  for (let iter = 0; iter < 4; iter++) {
    let a00 = lambdaZ;
    let a01 = 0;
    let a11 = lambdaS;
    let b0 = 0;
    let b1 = 0;

    for (const pair of candidatePairs) {
      const y = pair.obsT - pair.refT;
      const pred = z0 + cStrain * pair.tanT;
      const resid = Math.abs(y - pred);
      const huberW = resid <= huberDelta ? 1.0 : huberDelta / resid;
      const w = pair.weight * huberW;

      a00 += w;
      a01 += w * pair.tanT;
      a11 += w * pair.tanT * pair.tanT;
      b0 += w * y;
      b1 += w * pair.tanT * y;
    }

    const det = a00 * a11 - a01 * a01;
    if (Math.abs(det) < 1e-9) break;
    z0 = (a11 * b0 - a01 * b1) / det;
    cStrain = (-a01 * b0 + a00 * b1) / det;
  }

  z0 = Math.max(-0.34, Math.min(0.34, z0));
  // Limit strain to ±1.2% (|cStrain| <= ~1.37 deg) so physically impossible lattice warping never matches random phases
  cStrain = Math.max(-0.65, Math.min(0.65, cStrain));
  const strainPct = -cStrain * (Math.PI / 360) * 100;

  return {
    zeroShiftDeg: Number(z0.toFixed(4)),
    strainCoeffDeg: Number(cStrain.toFixed(4)),
    strainPct: Number(strainPct.toFixed(3)),
  };
}

export interface BipartitePeakMatch {
  refT: number;
  obsT: number;
  refI: number;
  obsI: number;
  alignedRefT: number;
  deltaDeg: number;
  h?: number;
  k?: number;
  l?: number;
  obsH?: number;
  obsK?: number;
  obsL?: number;
  hklMatched: boolean;
  obsIndex: number;
  refIndex: number;
}

/**
 * Optimal Greedy 1-to-1 Bipartite Peak Matcher:
 * Prevents multiple reference lines from collapsing onto the same observed peak.
 * Uses angle-adaptive tolerance tol(θ) = baseTol * (1 + 0.16 * tan(θ)) and Hellinger √I weighting.
 */
export function matchPeaksBipartite(
  obsPeaks: ExtractedBraggPeak[],
  refPeaks: RefPhasePeak[],
  zeroShiftDeg: number,
  strainCoeffDeg: number,
  baseTolerance: number
): {
  matches: BipartitePeakMatch[];
  matchedObsIndices: Set<number>;
  matchScore: number;
  maxPossibleScore: number;
  hellingerCorrelation: number;
  precisionAvg: number;
} {
  if (obsPeaks.length === 0 || refPeaks.length === 0) {
    return {
      matches: [],
      matchedObsIndices: new Set(),
      matchScore: 0,
      maxPossibleScore: 1,
      hellingerCorrelation: 0,
      precisionAvg: 0,
    };
  }

  let maxPossibleScore = 0;
  for (const rp of refPeaks) {
    maxPossibleScore += 10 * (Math.log10(Math.max(1, rp.i) + 10) / 2);
  }

  // Build all valid candidate edges (refIdx, obsIdx) within adaptive Bragg tolerance
  interface Edge {
    refIdx: number;
    obsIdx: number;
    alignedRefT: number;
    diff: number;
    tol: number;
    edgeScore: number;
    hklMatched: boolean;
  }

  const edges: Edge[] = [];
  for (let rIdx = 0; rIdx < refPeaks.length; rIdx++) {
    const rp = refPeaks[rIdx];
    const tanT = Math.tan(((rp.t / 2) * Math.PI) / 180);
    const alignedRefT = rp.t + zeroShiftDeg + strainCoeffDeg * tanT;
    const tol = Math.min(0.45, baseTolerance * (1 + 0.15 * Math.min(2.0, tanT)));

    for (let oIdx = 0; oIdx < obsPeaks.length; oIdx++) {
      const op = obsPeaks[oIdx];
      const diff = Math.abs(op.twoTheta - alignedRefT);
      if (diff <= tol) {
        const posScore = Math.exp(-2.2 * Math.pow(diff / tol, 2));
        const sqrtRef = Math.sqrt(Math.max(1, rp.i));
        const sqrtObs = Math.sqrt(Math.max(1, op.intensity));
        const intCompat = Math.min(sqrtRef, sqrtObs) / Math.max(sqrtRef, sqrtObs);
        const hklMatched =
          op.h !== undefined &&
          rp.h !== undefined &&
          op.h === rp.h &&
          op.k === rp.k &&
          op.l === rp.l;

        const priority =
          posScore * (0.68 + 0.32 * intCompat) * (Math.log10(Math.max(1, rp.i) + 10) / 2) * (hklMatched ? 1.25 : 1.0);

        edges.push({
          refIdx: rIdx,
          obsIdx: oIdx,
          alignedRefT,
          diff,
          tol,
          edgeScore: priority,
          hklMatched,
        });
      }
    }
  }

  // Sort edges by descending composite priority (best positional + intensity pairs first)
  edges.sort((a, b) => b.edgeScore - a.edgeScore);

  const usedRef = new Set<number>();
  const usedObs = new Set<number>();
  const matches: BipartitePeakMatch[] = [];
  let matchScore = 0;
  let precisionSum = 0;

  // Pass 1: Strict 1-to-1 optimal assignment
  for (const e of edges) {
    if (usedRef.has(e.refIdx) || usedObs.has(e.obsIdx)) continue;
    usedRef.add(e.refIdx);
    usedObs.add(e.obsIdx);

    const rp = refPeaks[e.refIdx];
    const op = obsPeaks[e.obsIdx];
    const posWeight = Math.exp(-2.0 * Math.pow(e.diff / e.tol, 2));
    const intWeight = Math.log10(Math.max(1, rp.i) + 10) / 2;
    const sqrtRef = Math.sqrt(Math.max(2, rp.i));
    const sqrtObs = Math.sqrt(Math.max(2, op.intensity));
    const intMatch = Math.min(sqrtRef, sqrtObs) / Math.max(sqrtRef, sqrtObs);

    let scoreInc = 10 * posWeight * intWeight * (0.76 + 0.24 * intMatch);
    if (e.hklMatched) scoreInc *= 1.2;

    matchScore += scoreInc;
    precisionSum += Math.max(0, 1 - e.diff / e.tol);

    matches.push({
      refT: rp.t,
      obsT: op.twoTheta,
      refI: rp.i,
      obsI: op.intensity,
      alignedRefT: Number(e.alignedRefT.toFixed(4)),
      deltaDeg: Number((op.twoTheta - e.alignedRefT).toFixed(4)),
      h: rp.h,
      k: rp.k,
      l: rp.l,
      obsH: op.h,
      obsK: op.k,
      obsL: op.l,
      hklMatched: e.hklMatched,
      obsIndex: e.obsIdx,
      refIndex: e.refIdx,
    });
  }

  // Pass 2: Allow genuine doublet overlap (an unresolved broad observed peak covering two ref lines within 0.14°)
  // with a discounted weight so true overlapped reflections aren't lost without enabling false bloat
  for (const e of edges) {
    if (usedRef.has(e.refIdx)) continue;
    if (e.diff > 0.14) continue;
    const op = obsPeaks[e.obsIdx];
    if (op.fwhmDeg < 0.24) continue;

    usedRef.add(e.refIdx);
    const rp = refPeaks[e.refIdx];
    const posWeight = Math.exp(-2.5 * Math.pow(e.diff / e.tol, 2));
    const intWeight = Math.log10(Math.max(1, rp.i) + 10) / 2;
    matchScore += 6.5 * posWeight * intWeight; // discounted overlap credit
    precisionSum += Math.max(0, 1 - e.diff / e.tol);

    matches.push({
      refT: rp.t,
      obsT: op.twoTheta,
      refI: rp.i,
      obsI: op.intensity,
      alignedRefT: Number(e.alignedRefT.toFixed(4)),
      deltaDeg: Number((op.twoTheta - e.alignedRefT).toFixed(4)),
      h: rp.h,
      k: rp.k,
      l: rp.l,
      obsH: op.h,
      obsK: op.k,
      obsL: op.l,
      hklMatched: e.hklMatched,
      obsIndex: e.obsIdx,
      refIndex: e.refIdx,
    });
  }

  // Hellinger √I cosine similarity across matched peaks (preferred-orientation tolerant)
  let hDot = 0;
  let hObsSq = 0;
  let hRefSq = 0;
  for (const m of matches) {
    const so = Math.sqrt(Math.max(0.5, m.obsI));
    const sr = Math.sqrt(Math.max(0.5, m.refI));
    hDot += so * sr;
    hObsSq += so * so;
    hRefSq += sr * sr;
  }
  const hellingerCorrelation =
    hObsSq > 1e-9 && hRefSq > 1e-9 ? hDot / (Math.sqrt(hObsSq) * Math.sqrt(hRefSq)) : 0;

  const precisionAvg = matches.length > 0 ? precisionSum / matches.length : 0;
  matches.sort((a, b) => a.refT - b.refT);

  return {
    matches,
    matchedObsIndices: usedObs,
    matchScore,
    maxPossibleScore: Math.max(1, maxPossibleScore),
    hellingerCorrelation,
    precisionAvg,
  };
}

/**
 * Joint Non-Negative Least Squares (NNLS) Multi-Phase Whole-Pattern Verification & Chung RIR Weighting.
 * Solves min_{w >= 0} ||S_obs - Σ w_i S_i||^2 via projected Gauss-Seidel coordinate descent,
 * computes whole-pattern R_wp, inverse-curvature uncertainties, and Chung RIR wt%.
 */
export function refineMixtureWeightsNNLS(
  obsSpectrum: number[],
  phaseSpectra: number[][],
  phaseRirs: number[],
  maxIterations = 55
): {
  profileWeights: number[];
  rirWeightPcts: number[];
  uncertaintiesPct: number[];
  rwpPct: number;
} {
  const m = phaseSpectra.length;
  const n = obsSpectrum.length;
  if (m === 0 || n === 0) {
    return { profileWeights: [], rirWeightPcts: [], uncertaintiesPct: [], rwpPct: 0 };
  }

  const weights = new Array<number>(m).fill(1 / m);
  const pDotP = new Array<number>(m).fill(1);

  for (let i = 0; i < m; i++) {
    let dot = 0;
    for (let j = 0; j < n; j++) dot += phaseSpectra[i][j] * phaseSpectra[i][j];
    pDotP[i] = Math.max(1e-6, dot + Math.max(1e-4, dot * 2e-4));
  }

  let prevLoss = Infinity;
  for (let iter = 0; iter < maxIterations; iter++) {
    for (let i = 0; i < m; i++) {
      let num = 0;
      for (let j = 0; j < n; j++) {
        let other = 0;
        for (let k = 0; k < m; k++) {
          if (k !== i) other += weights[k] * phaseSpectra[k][j];
        }
        num += phaseSpectra[i][j] * (obsSpectrum[j] - other);
      }
      weights[i] = Math.max(0, num / pDotP[i]);
    }

    let loss = 0;
    for (let j = 0; j < n; j++) {
      let calc = 0;
      for (let i = 0; i < m; i++) calc += weights[i] * phaseSpectra[i][j];
      const diff = obsSpectrum[j] - calc;
      loss += diff * diff;
    }
    if (Math.abs(prevLoss - loss) < 1e-5) break;
    prevLoss = loss;
  }

  let sumWDiffSq = 0;
  let sumWObsSq = 0;
  let rss = 0;
  for (let j = 0; j < n; j++) {
    let calc = 0;
    for (let i = 0; i < m; i++) calc += weights[i] * phaseSpectra[i][j];
    const diff = obsSpectrum[j] - calc;
    rss += diff * diff;
    const w = 1 / Math.max(2, obsSpectrum[j] + 2);
    sumWDiffSq += w * diff * diff;
    sumWObsSq += w * obsSpectrum[j] * obsSpectrum[j];
  }
  const rwpPct = sumWObsSq > 1e-9 ? Number(Math.min(95, Math.sqrt(sumWDiffSq / sumWObsSq) * 100).toFixed(2)) : 0;
  const sigmaSq = rss / Math.max(1, n - m);

  // Chung RIR normalization: wt_i ∝ scale_i / RIR_i
  const rirAdjusted = weights.map((w, i) => w / Math.max(0.25, phaseRirs[i] || 1.0));
  const sumRirAdj = rirAdjusted.reduce((a, b) => a + b, 0);

  const rirWeightPcts = rirAdjusted.map((v) =>
    sumRirAdj > 1e-9 ? Number(((v / sumRirAdj) * 100).toFixed(1)) : 0
  );
  const uncertaintiesPct = weights.map((_, i) => {
    const wStd = Math.sqrt(sigmaSq / pDotP[i]) / Math.max(0.25, phaseRirs[i] || 1.0);
    return sumRirAdj > 1e-9
      ? Number(Math.min(9.5, Math.max(0.2, (wStd / sumRirAdj) * 100)).toFixed(2))
      : 0.5;
  });

  return {
    profileWeights: weights.map((w) => Number(w.toFixed(4))),
    rirWeightPcts,
    uncertaintiesPct,
    rwpPct,
  };
}

/**
 * Smooth non-saturating calibration curve so high-quality matches remain well-separated
 * rather than clamping multiple competing phases identically at 99.9%.
 */
export function calibrateNeuralConfidence(rawComposite0To100: number): number {
  const clamped = Math.max(0, rawComposite0To100);
  if (clamped <= 82) {
    return Number(clamped.toFixed(1));
  }
  // Smooth asymptotic compression above 82% toward 99.6% preserving strict monotonic ranking
  const excess = clamped - 82;
  const compressed = 82 + 17.6 * Math.tanh(excess / 26);
  return Number(Math.min(99.6, compressed).toFixed(1));
}
