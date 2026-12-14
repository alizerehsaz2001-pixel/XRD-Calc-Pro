/**
 * XRR Advanced Multi-Algorithm Non-Linear Optimization Engine
 *
 * Implements:
 * 1. Global Simulated Annealing with Metropolis-Hastings acceptance & adaptive cooling
 * 2. Coordinate / Simplex Pattern Search (Nelder-Mead reflection, expansion & contraction)
 * 3. Levenberg-Marquardt Damped Gauss-Newton Gradient Refinement on Log10(R)
 * 4. Hybrid Global-to-Local Refinement (Simulated Annealing -> Levenberg-Marquardt polish)
 * 5. Sub-Grid Linear Interpolation of Simulated R(theta) for Smooth Continuous Gradients
 * 6. Finite-Difference Jacobian Sensitivity & Fisher Covariance Parameter Uncertainties
 */

import {
  XRRLayer,
  XRRSimulationConfig,
  calculateReflectivityCurve,
  calculateFitQuality,
  FitQualityResult
} from './xrrPhysics';
import {
  invertMatrixStable,
  NeumaierAccumulator,
  neumaierDot,
  solveDampedNormalEquations,
} from './mathPrecisionCore';

export type OptimizationAlgorithm = 'annealing' | 'nelder-mead' | 'levenberg-marquardt' | 'hybrid';
export type LossFunctionType = 'log-rmse' | 'rwp' | 'compensated-rmse' | 'chi-square';

export interface FittingConstraint {
  layerId: string;
  param: 'thickness' | 'roughness' | 'density';
  min: number;
  max: number;
  locked: boolean;
}

export interface OptimizationOptions {
  algorithm: OptimizationAlgorithm;
  lossFunction: LossFunctionType;
  maxIterations: number;
  tolerance: number;
  learningRate?: number;
  initialTemp?: number;
  coolingRate?: number;
  onProgress?: (iter: number, cost: number, currentLayers: XRRLayer[]) => void;
}

export interface OptimizationResult {
  optimizedLayers: XRRLayer[];
  initialCost: number;
  finalCost: number;
  iterationsRun: number;
  convergenceHistory: { iteration: number; cost: number }[];
  quality: FitQualityResult;
  uncertainties: Record<string, { thicknessError: number; roughnessError: number; densityError: number }>;
}

/**
 * Helper: Linearly interpolates simulated reflectivity R_calc at an arbitrary experimental angle theta
 */
function interpolateRCalc(simCurve: { theta: number; rCalc: number }[], targetTheta: number): number | null {
  const n = simCurve.length;
  if (n === 0) return null;
  if (targetTheta < simCurve[0].theta - 0.05 || targetTheta > simCurve[n - 1].theta + 0.05) {
    return null;
  }
  if (targetTheta <= simCurve[0].theta) return simCurve[0].rCalc;
  if (targetTheta >= simCurve[n - 1].theta) return simCurve[n - 1].rCalc;

  // Binary search for bracketing interval
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (simCurve[mid].theta <= targetTheta) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const p0 = simCurve[lo];
  const p1 = simCurve[hi];
  const span = p1.theta - p0.theta;
  if (span <= 1e-12) return p0.rCalc;
  const t = (targetTheta - p0.theta) / span;

  // Log-linear interpolation preserves exponential reflectivity decay between grid points
  if (p0.rCalc > 0 && p1.rCalc > 0) {
    const log0 = Math.log10(p0.rCalc);
    const log1 = Math.log10(p1.rCalc);
    return Math.pow(10, log0 + t * (log1 - log0));
  }
  return p0.rCalc + t * (p1.rCalc - p0.rCalc);
}

/**
 * Evaluates cost function between calculated reflectivity and experimental data
 * using continuous log-linear sub-grid interpolation.
 */
export function evaluateLoss(
  layers: XRRLayer[],
  config: XRRSimulationConfig,
  expPoints: { theta: number; qz: number; intensity: number }[],
  lossType: LossFunctionType = 'log-rmse'
): number {
  if (expPoints.length === 0) return 9999;

  const simCurve = calculateReflectivityCurve(layers, config);
  if (simCurve.length === 0) return 9999;

  let sumCost = 0;
  let count = 0;
  let sumExpSq = 0;

  for (const exp of expPoints) {
    const rCalc = interpolateRCalc(simCurve, exp.theta);
    if (rCalc !== null && rCalc > 0 && exp.intensity > 0) {
      const rExp = exp.intensity;

      if (lossType === 'log-rmse') {
        const diffLog = Math.log10(rCalc) - Math.log10(rExp);
        sumCost += diffLog * diffLog;
      } else if (lossType === 'rwp') {
        const diff = Math.log10(rCalc) - Math.log10(rExp);
        const weight = 1 / Math.max(0.1, Math.abs(Math.log10(rExp)));
        sumCost += weight * diff * diff;
        sumExpSq += weight * Math.pow(Math.log10(rExp), 2);
      } else if (lossType === 'compensated-rmse') {
        const qz4 = Math.pow(Math.max(0.015, exp.qz), 4);
        const diff = (rCalc - rExp) * qz4 * 1e4;
        sumCost += diff * diff;
      } else if (lossType === 'chi-square') {
        const diffLog = Math.log10(rCalc) - Math.log10(rExp);
        const sigmaLog = 0.04; // ~9% relative photon counting / instrumental uncertainty
        sumCost += (diffLog * diffLog) / (sigmaLog * sigmaLog);
      }

      count++;
    }
  }

  if (count === 0) return 9999;

  if (lossType === 'rwp') {
    return Math.sqrt(sumCost / Math.max(1e-12, sumExpSq)) * 100;
  }

  return Math.sqrt(sumCost / count);
}

interface ActiveParamRef {
  layerIndex: number;
  field: 'thickness' | 'roughness' | 'density';
  min: number;
  max: number;
  stepSize: number;
}

function getActiveParameters(layers: XRRLayer[]): ActiveParamRef[] {
  const params: ActiveParamRef[] = [];
  layers.forEach((layer, idx) => {
    const isSubstrate = layer.thickness === 0;
    if (!isSubstrate && !layer.lockedThickness) {
      params.push({
        layerIndex: idx,
        field: 'thickness',
        min: layer.minThickness ?? 5,
        max: layer.maxThickness ?? 2000,
        stepSize: Math.max(0.25, layer.thickness * 0.008)
      });
    }
    if (!layer.lockedRoughness) {
      params.push({
        layerIndex: idx,
        field: 'roughness',
        min: layer.minRoughness ?? 0.2,
        max: layer.maxRoughness ?? 40,
        stepSize: Math.max(0.08, layer.roughness * 0.02)
      });
    }
    if (!layer.lockedDensity) {
      params.push({
        layerIndex: idx,
        field: 'density',
        min: layer.minDensity ?? 0.1,
        max: layer.maxDensity ?? 24,
        stepSize: Math.max(0.015, layer.density * 0.008)
      });
    }
  });
  return params;
}

function applyParamDelta(layers: XRRLayer[], param: ActiveParamRef, newVal: number): XRRLayer[] {
  // Keep full IEEE-754 double precision during optimization (no premature toFixed staircase artifacts!)
  const clamped = Math.min(param.max, Math.max(param.min, newVal));
  return layers.map((layer, idx) => {
    if (idx !== param.layerIndex) return { ...layer };
    if (param.field === 'thickness') {
      return { ...layer, thickness: clamped };
    }
    if (param.field === 'roughness') {
      return { ...layer, roughness: clamped };
    }
    const oldDens = layer.density || 1;
    const ratio = clamped / oldDens;
    return {
      ...layer,
      density: clamped,
      delta: Math.max(0, layer.delta * ratio),
      beta: Math.max(0, layer.beta * ratio)
    };
  });
}

/** Evaluates weighted residual vector r_i corresponding to the active loss function */
function evaluateResidualVector(
  layers: XRRLayer[],
  config: XRRSimulationConfig,
  expPoints: { theta: number; qz: number; intensity: number }[],
  lossType: LossFunctionType
): { residuals: Float64Array; cost: number } {
  const simCurve = calculateReflectivityCurve(layers, config);
  if (simCurve.length === 0 || expPoints.length === 0) {
    return { residuals: new Float64Array(0), cost: 9999 };
  }

  const resList: number[] = [];
  const sumSqAcc = new NeumaierAccumulator();
  const sumExpSqAcc = new NeumaierAccumulator();

  for (let i = 0; i < expPoints.length; i++) {
    const exp = expPoints[i];
    const rCalc = interpolateRCalc(simCurve, exp.theta);
    if (rCalc !== null && rCalc > 0 && exp.intensity > 0) {
      const rExp = exp.intensity;
      let ri = 0;
      if (lossType === 'log-rmse') {
        ri = Math.log10(rCalc) - Math.log10(rExp);
      } else if (lossType === 'rwp') {
        const logExp = Math.log10(rExp);
        const w = 1 / Math.max(0.1, Math.abs(logExp));
        const sw = Math.sqrt(w);
        ri = sw * (Math.log10(rCalc) - logExp);
        sumExpSqAcc.add(w * logExp * logExp);
      } else if (lossType === 'compensated-rmse') {
        const qz4 = Math.pow(Math.max(0.015, exp.qz), 4);
        ri = (rCalc - rExp) * qz4 * 1e4;
      } else {
        // chi-square
        ri = (Math.log10(rCalc) - Math.log10(rExp)) / 0.04;
      }
      resList.push(ri);
      sumSqAcc.add(ri * ri);
    }
  }

  const n = resList.length;
  if (n === 0) return { residuals: new Float64Array(0), cost: 9999 };

  const sumSq = sumSqAcc.value();
  const cost =
    lossType === 'rwp'
      ? Math.sqrt(sumSq / Math.max(1e-12, sumExpSqAcc.value())) * 100
      : Math.sqrt(sumSq / n);

  return { residuals: Float64Array.from(resList), cost };
}

/**
 * Performs one full coupled residual-vector Levenberg-Marquardt step across all unlocked parameters:
 *   (J^T J + lambda * diag(max(1e-8, |H_jj|))) * delta = -J^T r
 * Captures cross-parameter correlations (e.g., thickness-density-roughness coupling) with
 * central-difference O(h^2) Jacobian and equilibrated linear solve.
 */
function performLevenbergMarquardtStep(
  currentLayers: XRRLayer[],
  currentCost: number,
  config: XRRSimulationConfig,
  expPoints: { theta: number; qz: number; intensity: number }[],
  lossFunction: LossFunctionType,
  dampingLambda: number
): { layers: XRRLayer[]; cost: number; newLambda: number; accepted: boolean } {
  const activeParams = getActiveParameters(currentLayers);
  const m = activeParams.length;
  if (m === 0) {
    return { layers: currentLayers, cost: currentCost, newLambda: dampingLambda, accepted: false };
  }

  const baseEval = evaluateResidualVector(currentLayers, config, expPoints, lossFunction);
  const n = baseEval.residuals.length;
  if (n === 0) {
    return { layers: currentLayers, cost: currentCost, newLambda: dampingLambda, accepted: false };
  }

  // Central-difference residual Jacobian J (m x n) with bound-aware step span
  const J: Float64Array[] = Array.from({ length: m }, () => new Float64Array(n));
  for (let j = 0; j < m; j++) {
    const p = activeParams[j];
    const baseVal = currentLayers[p.layerIndex][p.field];
    const h = p.stepSize;
    const upVal = Math.min(p.max, baseVal + h);
    const dnVal = Math.max(p.min, baseVal - h);
    const span = upVal - dnVal;
    if (span <= 1e-12) continue;

    const plusRes = evaluateResidualVector(
      applyParamDelta(currentLayers, p, upVal),
      config,
      expPoints,
      lossFunction
    ).residuals;
    const minusRes = evaluateResidualVector(
      applyParamDelta(currentLayers, p, dnVal),
      config,
      expPoints,
      lossFunction
    ).residuals;

    const len = Math.min(n, plusRes.length, minusRes.length);
    const invSpan = 1 / span;
    const col = J[j];
    for (let i = 0; i < len; i++) {
      col[i] = (plusRes[i] - minusRes[i]) * invSpan;
    }
  }

  // Build coupled normal matrix H = J^T J and steepest-descent RHS g = -J^T r
  const H: number[][] = Array.from({ length: m }, () => new Array<number>(m).fill(0));
  const g: number[] = new Array<number>(m).fill(0);
  for (let j = 0; j < m; j++) {
    g[j] = -neumaierDot(J[j], baseEval.residuals);
    for (let k = j; k < m; k++) {
      const hjk = neumaierDot(J[j], J[k]);
      H[j][k] = hjk;
      H[k][j] = hjk;
    }
  }

  // Try coupled Marquardt step with inner damping adjustment
  let lambda = dampingLambda;
  for (let trial = 0; trial < 5; trial++) {
    const stepVec = solveDampedNormalEquations(H, g, lambda, 1e-8);
    if (!stepVec) {
      lambda = Math.min(1e4, lambda * 5.0);
      continue;
    }

    let candidate = currentLayers.map(l => ({ ...l }));
    for (let k = 0; k < m; k++) {
      const p = activeParams[k];
      const baseVal = candidate[p.layerIndex][p.field];
      const maxAllowedStep = p.stepSize * 12;
      const boundedStep = Math.max(-maxAllowedStep, Math.min(maxAllowedStep, stepVec[k]));
      candidate = applyParamDelta(candidate, p, baseVal + boundedStep);
    }

    const candidateCost = evaluateLoss(candidate, config, expPoints, lossFunction);
    if (candidateCost < currentCost) {
      return {
        layers: candidate,
        cost: candidateCost,
        newLambda: Math.max(1e-5, lambda * 0.4),
        accepted: true
      };
    }
    lambda = Math.min(1e4, lambda * 3.5);
  }

  return {
    layers: currentLayers,
    cost: currentCost,
    newLambda: lambda,
    accepted: false
  };
}

/**
 * Runs Advanced Non-Linear Multi-Algorithm Optimization on Multilayer Stack
 */
export async function runAdvancedOptimization(
  initialLayers: XRRLayer[],
  config: XRRSimulationConfig,
  expPoints: { theta: number; qz: number; intensity: number }[],
  options: OptimizationOptions
): Promise<OptimizationResult> {
  const {
    algorithm = 'hybrid',
    lossFunction = 'log-rmse',
    maxIterations = 150,
    tolerance = 1e-4,
    initialTemp = 1.0,
    coolingRate = 0.95
  } = options;

  let currentLayers = initialLayers.map(l => ({ ...l }));
  const initialCost = evaluateLoss(currentLayers, config, expPoints, lossFunction);
  let bestCost = initialCost;
  let bestLayers = currentLayers.map(l => ({ ...l }));

  const convergenceHistory: { iteration: number; cost: number }[] = [
    { iteration: 0, cost: Number(initialCost.toFixed(4)) }
  ];

  let temp = initialTemp;
  let lmLambda = 0.05;
  let simplexScale = 1.0;
  let iterationsRun = 0;
  const activeParams = getActiveParameters(initialLayers);

  for (let iter = 1; iter <= maxIterations; iter++) {
    iterationsRun = iter;
    const useLMPhase =
      algorithm === 'levenberg-marquardt' ||
      (algorithm === 'hybrid' && iter > Math.floor(maxIterations * 0.65));

    if (useLMPhase && activeParams.length > 0) {
      const lmStep = performLevenbergMarquardtStep(
        bestLayers,
        bestCost,
        config,
        expPoints,
        lossFunction,
        lmLambda
      );
      lmLambda = lmStep.newLambda;
      if (lmStep.accepted) {
        currentLayers = lmStep.layers;
        bestLayers = lmStep.layers.map(l => ({ ...l }));
        bestCost = lmStep.cost;
      }
    } else if (algorithm === 'nelder-mead' && activeParams.length > 0) {
      // Directional coordinate reflection / expansion / contraction cycle
      const pIdx = (iter - 1) % activeParams.length;
      const p = activeParams[pIdx];
      const baseVal = bestLayers[p.layerIndex][p.field];
      const delta = p.stepSize * 3.5 * simplexScale;

      const reflectPlus = applyParamDelta(bestLayers, p, baseVal + delta);
      const costPlus = evaluateLoss(reflectPlus, config, expPoints, lossFunction);

      if (costPlus < bestCost) {
        // Try expansion (1.8x)
        const expandPlus = applyParamDelta(bestLayers, p, baseVal + 1.8 * delta);
        const costExpand = evaluateLoss(expandPlus, config, expPoints, lossFunction);
        if (costExpand < costPlus) {
          bestLayers = expandPlus;
          bestCost = costExpand;
        } else {
          bestLayers = reflectPlus;
          bestCost = costPlus;
        }
        currentLayers = bestLayers.map(l => ({ ...l }));
      } else {
        const reflectMinus = applyParamDelta(bestLayers, p, baseVal - delta);
        const costMinus = evaluateLoss(reflectMinus, config, expPoints, lossFunction);
        if (costMinus < bestCost) {
          bestLayers = reflectMinus;
          bestCost = costMinus;
          currentLayers = bestLayers.map(l => ({ ...l }));
        } else {
          // Contraction
          simplexScale = Math.max(0.08, simplexScale * 0.88);
        }
      }
    } else {
      // Global Simulated Annealing perturbation respecting parameter locks and bounds
      const candidateLayers = currentLayers.map(layer => {
        const isSubstrate = layer.thickness === 0;

        let newThick = layer.thickness;
        if (!isSubstrate && !layer.lockedThickness) {
          const scale = Math.max(0.5, layer.thickness * 0.065 * (temp + 0.06));
          const delta = (Math.random() - 0.5) * 2 * scale;
          const minT = layer.minThickness ?? 5;
          const maxT = layer.maxThickness ?? 1500;
          newThick = Math.min(maxT, Math.max(minT, layer.thickness + delta));
        }

        let newRough = layer.roughness;
        if (!layer.lockedRoughness) {
          const scale = Math.max(0.12, layer.roughness * 0.085 * (temp + 0.06));
          const delta = (Math.random() - 0.5) * 2 * scale;
          const minR = layer.minRoughness ?? 0.2;
          const maxR = layer.maxRoughness ?? 40;
          newRough = Math.min(maxR, Math.max(minR, layer.roughness + delta));
        }

        let newDens = layer.density;
        if (!layer.lockedDensity) {
          const scale = Math.max(0.03, layer.density * 0.05 * (temp + 0.06));
          const delta = (Math.random() - 0.5) * 2 * scale;
          const minD = layer.minDensity ?? 0.1;
          const maxD = layer.maxDensity ?? 24;
          newDens = Math.min(maxD, Math.max(minD, layer.density + delta));
        }

        const ratio = newDens / (layer.density || 1);
        return {
          ...layer,
          thickness: newThick,
          roughness: newRough,
          density: newDens,
          delta: Math.max(0, layer.delta * ratio),
          beta: Math.max(0, layer.beta * ratio)
        };
      });

      const candidateCost = evaluateLoss(candidateLayers, config, expPoints, lossFunction);
      const deltaCost = candidateCost - bestCost;

      let accept = false;
      if (deltaCost < 0) {
        accept = true;
      } else {
        const p = Math.exp(-deltaCost / Math.max(0.0005, temp * 0.08));
        if (Math.random() < p) {
          accept = true;
        }
      }

      if (accept) {
        currentLayers = candidateLayers;
        if (candidateCost < bestCost) {
          bestCost = candidateCost;
          bestLayers = candidateLayers.map(l => ({ ...l }));
        }
      }

      temp *= coolingRate;
    }

    convergenceHistory.push({ iteration: iter, cost: Number(bestCost.toFixed(4)) });

    if (options.onProgress && iter % 10 === 0) {
      options.onProgress(iter, bestCost, bestLayers);
    }

    if (bestCost < tolerance) {
      break;
    }
  }

  // Calculate final goodness of fit using sorted binary-search alignment
  const finalCurve = calculateReflectivityCurve(bestLayers, config);
  const sortedExp = [...expPoints].sort((a, b) => a.theta - b.theta);
  const alignedPoints = finalCurve.map(pt => {
    let matchedIntensity: number | undefined;
    if (sortedExp.length > 0) {
      let lo = 0;
      let hi = sortedExp.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (sortedExp[mid].theta <= pt.theta) lo = mid;
        else hi = mid;
      }
      const dLo = Math.abs(sortedExp[lo].theta - pt.theta);
      const dHi = Math.abs(sortedExp[hi].theta - pt.theta);
      const bestIdx = dLo <= dHi ? lo : hi;
      if (Math.min(dLo, dHi) < config.angleStep * 0.85) {
        matchedIntensity = sortedExp[bestIdx].intensity;
      }
    }
    return {
      ...pt,
      rExp: matchedIntensity
    };
  });

  const quality = calculateFitQuality(alignedPoints);
  const residualSigma = Math.max(0.008, quality.logRmse || 0.02);

  // Full correlated Fisher covariance uncertainties: C = sigma^2 * (J^T J)^-1 via central-difference Jacobian
  const uncertainties: OptimizationResult['uncertainties'] = {};
  for (const layer of bestLayers) {
    uncertainties[layer.id] = { thicknessError: 0, roughnessError: 0, densityError: 0 };
  }

  const finalActiveParams = getActiveParameters(bestLayers);
  const mActive = finalActiveParams.length;
  const nCurve = finalCurve.length;

  if (mActive > 0 && nCurve > 0) {
    const Jcov: Float64Array[] = Array.from({ length: mActive }, () => new Float64Array(nCurve));
    for (let j = 0; j < mActive; j++) {
      const p = finalActiveParams[j];
      const baseVal = bestLayers[p.layerIndex][p.field];
      const step =
        p.field === 'thickness'
          ? Math.max(0.15, baseVal * 0.004)
          : p.field === 'roughness'
            ? Math.max(0.04, baseVal * 0.008)
            : Math.max(0.008, baseVal * 0.004);
      const upVal = Math.min(p.max, baseVal + step);
      const dnVal = Math.max(p.min, baseVal - step);
      const span = upVal - dnVal;
      if (span <= 1e-12) continue;

      const upCurve = calculateReflectivityCurve(applyParamDelta(bestLayers, p, upVal), config);
      const dnCurve = calculateReflectivityCurve(applyParamDelta(bestLayers, p, dnVal), config);
      const col = Jcov[j];
      const invSpan = 1 / span;
      for (let i = 0; i < nCurve; i++) {
        const rUp = upCurve[i]?.rCalc ?? 0;
        const rDn = dnCurve[i]?.rCalc ?? 0;
        if (rUp > 1e-12 && rDn > 1e-12) {
          col[i] = (Math.log10(rUp) - Math.log10(rDn)) * invSpan;
        }
      }
    }

    const Hcov: number[][] = Array.from({ length: mActive }, () => new Array<number>(mActive).fill(0));
    for (let j = 0; j < mActive; j++) {
      for (let k = j; k < mActive; k++) {
        const val = neumaierDot(Jcov[j], Jcov[k]);
        Hcov[j][k] = val;
        Hcov[k][j] = val;
      }
    }
    const invHcov = invertMatrixStable(Hcov);

    for (let j = 0; j < mActive; j++) {
      const p = finalActiveParams[j];
      const layer = bestLayers[p.layerIndex];
      const baseVal = layer[p.field];
      const diagInv =
        invHcov && Number.isFinite(invHcov[j][j]) && invHcov[j][j] > 0
          ? invHcov[j][j]
          : Hcov[j][j] > 1e-12
            ? 1 / Hcov[j][j]
            : 0;
      const rawErr = diagInv > 0 ? residualSigma * Math.sqrt(diagInv) : baseVal * 0.02;
      const clampedErr = Math.min(baseVal * 0.25, Math.max(1e-4, rawErr));

      if (p.field === 'thickness') {
        uncertainties[layer.id].thicknessError = Number(clampedErr.toFixed(2));
      } else if (p.field === 'roughness') {
        uncertainties[layer.id].roughnessError = Number(clampedErr.toFixed(2));
      } else {
        uncertainties[layer.id].densityError = Number(clampedErr.toFixed(3));
      }
    }
  }

  // Round displayed final layer parameters cleanly only at return boundary
  const polishedLayers = bestLayers.map(layer => ({
    ...layer,
    thickness: layer.thickness === 0 ? 0 : Number(layer.thickness.toFixed(3)),
    roughness: Number(layer.roughness.toFixed(3)),
    density: Number(layer.density.toFixed(4)),
    delta: Math.max(0, Number(layer.delta.toFixed(4))),
    beta: Math.max(0, Number(layer.beta.toFixed(5)))
  }));

  return {
    optimizedLayers: polishedLayers,
    initialCost: Number(initialCost.toFixed(4)),
    finalCost: Number(bestCost.toFixed(4)),
    iterationsRun,
    convergenceHistory,
    quality,
    uncertainties
  };
}
