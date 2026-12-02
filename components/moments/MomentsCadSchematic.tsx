import React, { useState, useMemo } from 'react';
import { MethodOfMomentsResult } from '../../types';
import { TrendingUp, Activity, Crosshair, AlertTriangle, CheckCircle2 } from 'lucide-react';
import katex from 'katex';
import { useSettings, convertLength } from '../SettingsContext';
import { COLOR_VISION_MODES, getThemeSpec, isDarkTheme } from '../../utils/themeSystem';

interface MomentsCadSchematicProps {
  result: MethodOfMomentsResult | null;
  twoTheta0: number;
  wavelength: number;
  shapeK: number;
  inspectSigma: number;
  onInspectSigmaChange: (sigma: number) => void;
}

export const MomentsCadSchematic: React.FC<MomentsCadSchematicProps> = ({
  result,
  twoTheta0,
  wavelength,
  shapeK,
  inspectSigma,
  onInspectSigmaChange
}) => {
  const { theme = 'light', colorVisionMode = 'normal', lengthUnit = 'Å' } = useSettings();
  const dark = isDarkTheme(theme);
  const spec = getThemeSpec(theme);
  const cvdSwatches = useMemo(
    () => (COLOR_VISION_MODES.find(m => m.id === colorVisionMode) || COLOR_VISION_MODES[0]).swatches,
    [colorVisionMode]
  );

  // Theme-aware scientific palette (CVD-safe)
  const palette = useMemo(() => {
    const isNormal = colorVisionMode === 'normal';
    const primary = isNormal ? (dark ? '#38bdf8' : '#0284c7') : cvdSwatches[0];
    const secondary = isNormal ? (dark ? '#f59e0b' : '#b45309') : cvdSwatches[1];
    const tertiary = isNormal ? (dark ? '#a78bfa' : '#4f46e5') : cvdSwatches[2];
    const emerald = isNormal ? (dark ? '#34d399' : '#047857') : cvdSwatches[0];
    const warn = dark ? '#fbbf24' : '#b45309';
    const danger = dark ? '#f87171' : '#b91c1c';
    const plotBg = dark ? '#080c16' : spec.tokens.surfaceAlt;
    const gridStroke = dark ? '#1e293b' : '#cbd5e1';
    const axisStroke = dark ? '#475569' : '#64748b';
    const ink = spec.tokens.textPrimary;
    const inkMuted = spec.tokens.textMuted;
    return { primary, secondary, tertiary, emerald, warn, danger, plotBg, gridStroke, axisStroke, ink, inkMuted };
  }, [colorVisionMode, cvdSwatches, dark, spec]);

  const [activeMode, setActiveMode] = useState<'truncation' | 'parabola' | 'kurtosis'>('truncation');
  const [hoverDxDeg, setHoverDxDeg] = useState<number | null>(null);

  // Pre-rendered KaTeX equations
  const eqVarianceDef = useMemo(
    () =>
      katex.renderToString(
        'W(\\sigma) = \\mu_2(\\sigma) = \\frac{\\int_{-\\sigma}^{+\\sigma} (2\\theta - 2\\theta_0)^2 \\, I(2\\theta)\\, d(2\\theta)}{\\int_{-\\sigma}^{+\\sigma} I(2\\theta)\\, d(2\\theta)}',
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const eqWilsonParabola = useMemo(
    () =>
      katex.renderToString(
        'W(\\sigma) = W_0 + \\underbrace{\\left(\\frac{K\\lambda}{\\pi^2 D_V \\cos\\theta_0}\\right)}_{K_1 \\text{ (Size)}} \\sigma + \\underbrace{\\left(4\\langle\\varepsilon^2\\rangle \\tan^2\\theta_0\\right)}_{K_2 \\text{ (Strain)}} \\sigma^2',
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const eqLangfordLinear = useMemo(
    () =>
      katex.renderToString(
        '\\frac{W(\\sigma) - W_0}{\\sigma} = K_1 + K_2 \\cdot \\sigma \\qquad | \\qquad v_2(q) = \\frac{1}{\\pi^2 \\langle L \\rangle_A} q + \\frac{\\Lambda \\langle \\rho \\rangle}{2\\pi^2} \\ln\\!\\left(\\frac{q}{q_0}\\right)',
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const eqKurtosisDef = useMemo(
    () =>
      katex.renderToString(
        '\\beta_2(\\sigma) = \\frac{\\mu_4(\\sigma)}{[W(\\sigma)]^2}, \\quad \\gamma_2 = \\beta_2 - 3',
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  // Compute live variance breakdown at current inspectSigma
  const liveWindowMetrics = useMemo(() => {
    const sigRad = (inspectSigma * Math.PI) / 180;
    const RAD_TO_DEG2 = (180 / Math.PI) * (180 / Math.PI);
    const k1 = result?.slopeK1 ?? 0.0005;
    const k2 = result?.quadraticK2 ?? 0.0015;
    const w0 = result?.interceptW0 ?? 0.00001;

    const linearPartRad2 = Math.max(0, k1 * sigRad);
    const quadPartRad2 = Math.max(0, k2 * sigRad * sigRad);
    const totalWRad2 = Math.max(1e-9, w0 + k1 * sigRad + k2 * sigRad * sigRad);

    const denom = linearPartRad2 + quadPartRad2 + 1e-12;
    const sizeFractionPct = Math.min(100, Math.max(0, (linearPartRad2 / denom) * 100));
    const strainFractionPct = 100 - sizeFractionPct;

    const gammaDeg = 0.18;
    const capturedAreaPct = (Math.atan(inspectSigma / gammaDeg) / (Math.PI / 2)) * 100;

    const theta0Rad = ((twoTheta0 / 2) * Math.PI) / 180;
    const qNmInv = (Math.cos(theta0Rad) / (wavelength * 0.1)) * sigRad;

    return {
      sigRad,
      qNmInv,
      wDeg2: totalWRad2 * RAD_TO_DEG2,
      linearDeg2: linearPartRad2 * RAD_TO_DEG2,
      quadDeg2: quadPartRad2 * RAD_TO_DEG2,
      sizeFractionPct,
      strainFractionPct,
      capturedAreaPct
    };
  }, [inspectSigma, result, twoTheta0, wavelength]);

  // Generate SVG path for the diffraction profile and truncated window
  const profileSvgData = useMemo(() => {
    const width = 540;
    const height = 200;
    const padX = 42;
    const padY = 26;
    const plotW = width - 2 * padX;
    const plotH = height - 2 * padY;
    const maxSpan = 1.5;

    const xToPx = (dx: number) => padX + ((dx + maxSpan) / (2 * maxSpan)) * plotW;
    const yToPx = (normI: number) => padY + plotH - normI * (plotH - 12);

    const fullPts: string[] = [];
    const windowPts: string[] = [];
    const integrandPts: string[] = [];

    const gamma = 0.22;
    const sigmaG = 0.18;
    const eta = result && result.meanKurtosis > 3.4 ? 0.72 : 0.45;

    const evalProfile = (dx: number) => {
      const g = Math.exp(-(dx * dx) / (2 * sigmaG * sigmaG));
      const l = 1 / (1 + (dx * dx) / (gamma * gamma));
      const intensity = eta * l + (1 - eta) * g;
      const x2I = Math.min(0.95, ((dx * dx) / (gamma * gamma)) * intensity * 0.85);
      return { intensity, x2I };
    };

    const nSteps = 140;
    let firstWindowPx: number | null = null;
    let lastWindowPx: number | null = null;

    for (let i = 0; i <= nSteps; i++) {
      const dx = -maxSpan + (i / nSteps) * (2 * maxSpan);
      const { intensity, x2I } = evalProfile(dx);
      const px = xToPx(dx);
      const py = yToPx(intensity);
      const pyIntegrand = yToPx(x2I);

      fullPts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      integrandPts.push(`${px.toFixed(1)},${pyIntegrand.toFixed(1)}`);

      if (Math.abs(dx) <= inspectSigma + 1e-4) {
        if (firstWindowPx === null) firstWindowPx = px;
        lastWindowPx = px;
        windowPts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      }
    }

    const basePy = yToPx(0);
    const areaPolygon =
      windowPts.length > 1 && firstWindowPx !== null && lastWindowPx !== null
        ? `${firstWindowPx.toFixed(1)},${basePy.toFixed(1)} ${windowPts.join(' ')} ${lastWindowPx.toFixed(1)},${basePy.toFixed(1)}`
        : '';

    const probe =
      hoverDxDeg !== null
        ? {
            dx: hoverDxDeg,
            px: xToPx(hoverDxDeg),
            ...evalProfile(hoverDxDeg),
            pyI: yToPx(evalProfile(hoverDxDeg).intensity),
            pyX2I: yToPx(evalProfile(hoverDxDeg).x2I),
            inWindow: Math.abs(hoverDxDeg) <= inspectSigma + 1e-4
          }
        : null;

    return {
      width,
      height,
      padX,
      plotW,
      maxSpan,
      basePy,
      centerPx: xToPx(0),
      leftCutPx: xToPx(-inspectSigma),
      rightCutPx: xToPx(inspectSigma),
      fullPolyline: fullPts.join(' '),
      integrandPolyline: integrandPts.join(' '),
      areaPolygon,
      probe
    };
  }, [inspectSigma, result, hoverDxDeg]);

  // Live data-driven SVG coordinates for Mode 2 (Actual Parabola + Actual Langford Linearization)
  const liveParabolaGeometry = useMemo(() => {
    const W = 420;
    const H = 175;
    const padL = 46;
    const padR = 18;
    const padT = 18;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    if (!result || result.points.length < 3) return null;

    const maxSig = Math.max(...result.points.map(p => p.sigmaDeg), 0.5) * 1.05;
    const maxW = Math.max(
      ...result.points.map(p => p.varianceDeg2),
      ...result.fittedPoints.map(f => f.fittedWDeg2),
      1e-4
    ) * 1.1;

    const xPx = (s: number) => padL + (s / maxSig) * plotW;
    const yPx = (w: number) => padT + plotH - Math.max(0, Math.min(1, w / maxW)) * plotH;

    const RAD_TO_DEG2 = (180 / Math.PI) * (180 / Math.PI);
    const DEG_TO_RAD = Math.PI / 180;
    const fitCurve: string[] = [];
    const linCurve: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const sDeg = (i / 40) * maxSig;
      const sRad = sDeg * DEG_TO_RAD;
      const wFit = (result.interceptW0 + result.slopeK1 * sRad + result.quadraticK2 * sRad * sRad) * RAD_TO_DEG2;
      const wLin = (result.interceptW0 + result.slopeK1 * sRad) * RAD_TO_DEG2;
      fitCurve.push(`${xPx(sDeg).toFixed(1)},${yPx(wFit).toFixed(1)}`);
      linCurve.push(`${xPx(sDeg).toFixed(1)},${yPx(wLin).toFixed(1)}`);
    }

    const pts = result.points.map((p, idx) => ({
      x: xPx(p.sigmaDeg),
      y: yPx(p.varianceDeg2),
      excluded: Boolean(p.excluded || p.outOfWindow),
      sigmaDeg: p.sigmaDeg,
      wDeg2: p.varianceDeg2,
      isOutlier: Boolean(result.fittedPoints[idx]?.isOutlier)
    }));

    // Langford plot: [W(sigma) - W0] / sigma vs sigma
    const w0Deg2 = result.interceptW0 * RAD_TO_DEG2;
    const langObs = result.points.map(p => ({
      sigmaDeg: p.sigmaDeg,
      val: (p.varianceDeg2 - w0Deg2) / Math.max(1e-4, p.sigmaDeg),
      excluded: Boolean(p.excluded || p.outOfWindow)
    }));
    const langFitVals = result.points.map(p => {
      const sRad = p.sigmaRad;
      return ((result.slopeK1 * sRad + result.quadraticK2 * sRad * sRad) * RAD_TO_DEG2) / Math.max(1e-4, p.sigmaDeg);
    });
    const k1Deg = result.slopeK1 * (180 / Math.PI);
    const k2Factor = result.quadraticK2;
    const allLangVals = [...langObs.map(o => o.val), ...langFitVals, k1Deg];
    const minL = Math.min(0, ...allLangVals) * 0.95;
    const maxL = Math.max(...allLangVals, 1e-4) * 1.15;
    const yLang = (v: number) => padT + plotH - ((v - minL) / Math.max(1e-6, maxL - minL)) * plotH;

    const langLineStart = { x: xPx(0), y: yLang(k1Deg) };
    const langLineEnd = { x: xPx(maxSig), y: yLang(k1Deg + k2Factor * maxSig) };
    const zeroStrainY = yLang(k1Deg);

    return {
      W, H, padL, padR, padT, padB, maxSig, maxW,
      fitPolyline: fitCurve.join(' '),
      linPolyline: linCurve.join(' '),
      pts,
      w0Px: yPx(w0Deg2),
      langPts: langObs.map(o => ({ x: xPx(o.sigmaDeg), y: yLang(o.val), excluded: o.excluded })),
      langLineStart,
      langLineEnd,
      zeroStrainY
    };
  }, [result]);

  const cardSurface = dark ? 'bg-slate-950/90 border-slate-800' : 'bg-white border-slate-200';
  const subSurface = dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200';
  const eqBoxClass = dark
    ? 'bg-slate-950 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';

  return (
    <div className={`border rounded-md overflow-hidden ${cardSurface}`}>
      {/* Header & 3-Mode Selector */}
      <div className={`px-4 py-3 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${subSurface}`}>
        <div>
          <h3 className={`text-xs font-mono font-bold uppercase tracking-wider ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
            Wilson–Langford &amp; Groma–Borbély Metrology Reference
          </h3>
          <p className={`text-[11px] font-mono ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
            Single-peak size–strain decoupling across symmetric cutoff window σ = |2θ − 2θ₀| (K = {shapeK.toFixed(2)})
          </p>
        </div>

        <div className={`flex flex-wrap items-center gap-1 p-1 rounded border ${dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
          <button
            type="button"
            onClick={() => setActiveMode('truncation')}
            className={`px-3 py-1.5 rounded text-[11px] font-mono font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border ${
              activeMode === 'truncation'
                ? dark
                  ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50'
                  : 'bg-indigo-50 text-indigo-800 border-indigo-300'
                : dark
                  ? 'border-transparent text-slate-400 hover:text-slate-200'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Truncation Window (±σ)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('parabola')}
            className={`px-3 py-1.5 rounded text-[11px] font-mono font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border ${
              activeMode === 'parabola'
                ? dark
                  ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50'
                  : 'bg-indigo-50 text-indigo-800 border-indigo-300'
                : dark
                  ? 'border-transparent text-slate-400 hover:text-slate-200'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Parabola vs. Langford</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('kurtosis')}
            className={`px-3 py-1.5 rounded text-[11px] font-mono font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border ${
              activeMode === 'kurtosis'
                ? dark
                  ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50'
                  : 'bg-indigo-50 text-indigo-800 border-indigo-300'
                : dark
                  ? 'border-transparent text-slate-400 hover:text-slate-200'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Moment Hierarchy (μ₀–μ₄)</span>
          </button>
        </div>
      </div>

      {/* MODE 1: PROGRESSIVE TRUNCATION INTERACTIVE SCHEMATIC */}
      {activeMode === 'truncation' && (
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left: Interactive SVG with Hover Probe */}
            <div className={`lg:col-span-7 border rounded p-3 flex flex-col justify-between ${subSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className={`text-[11px] font-mono font-bold uppercase tracking-wider ${dark ? 'text-slate-200' : 'text-slate-800'}`}>
                  Symmetric Truncation Limits [2θ₀ − σ, 2θ₀ + σ]
                </span>
                <div className="flex items-center gap-3 text-[10px] font-mono">
                  <span className="flex items-center gap-1.5" style={{ color: palette.primary }}>
                    <span className="w-2.5 h-2.5 inline-block border" style={{ borderColor: palette.primary, backgroundColor: `${palette.primary}33` }} />
                    Peak I(2θ)
                  </span>
                  <span className="flex items-center gap-1.5" style={{ color: palette.secondary }}>
                    <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: palette.secondary }} />
                    Integrand x²·I(x)
                  </span>
                </div>
              </div>

              <svg
                viewBox={`0 0 ${profileSvgData.width} ${profileSvgData.height}`}
                className="w-full h-48 rounded border cursor-crosshair select-none"
                style={{ backgroundColor: palette.plotBg, borderColor: palette.gridStroke }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * profileSvgData.width;
                  const frac = (relX - profileSvgData.padX) / profileSvgData.plotW;
                  const dx = Math.max(-profileSvgData.maxSpan, Math.min(profileSvgData.maxSpan, -profileSvgData.maxSpan + frac * 2 * profileSvgData.maxSpan));
                  setHoverDxDeg(dx);
                }}
                onMouseLeave={() => setHoverDxDeg(null)}
              >
                {[0.25, 0.5, 0.75].map((frac, i) => (
                  <line
                    key={i}
                    x1={profileSvgData.padX}
                    y1={26 + frac * (profileSvgData.height - 52)}
                    x2={profileSvgData.width - profileSvgData.padX}
                    y2={26 + frac * (profileSvgData.height - 52)}
                    stroke={palette.gridStroke}
                    strokeDasharray="2 2"
                    strokeWidth="1"
                  />
                ))}

                {profileSvgData.areaPolygon && (
                  <polygon
                    points={profileSvgData.areaPolygon}
                    fill={palette.primary}
                    fillOpacity={dark ? 0.2 : 0.16}
                  />
                )}

                <polyline
                  fill="none"
                  stroke={palette.axisStroke}
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                  points={profileSvgData.fullPolyline}
                />

                <polyline
                  fill="none"
                  stroke={palette.secondary}
                  strokeWidth="1.8"
                  strokeDasharray="4 2"
                  points={profileSvgData.integrandPolyline}
                />

                {/* Centroid 2Theta0 */}
                <line
                  x1={profileSvgData.centerPx}
                  y1={16}
                  x2={profileSvgData.centerPx}
                  y2={profileSvgData.basePy}
                  stroke={palette.tertiary}
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <text
                  x={profileSvgData.centerPx}
                  y={13}
                  textAnchor="middle"
                  fill={palette.tertiary}
                  fontSize="9.5"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  2θ₀ = {twoTheta0.toFixed(2)}°
                </text>

                {/* Cutoff boundaries */}
                <line
                  x1={profileSvgData.leftCutPx}
                  y1={22}
                  x2={profileSvgData.leftCutPx}
                  y2={profileSvgData.basePy}
                  stroke={palette.primary}
                  strokeWidth="1.8"
                />
                <line
                  x1={profileSvgData.rightCutPx}
                  y1={22}
                  x2={profileSvgData.rightCutPx}
                  y2={profileSvgData.basePy}
                  stroke={palette.primary}
                  strokeWidth="1.8"
                />
                <line
                  x1={profileSvgData.leftCutPx}
                  y1={profileSvgData.basePy - 14}
                  x2={profileSvgData.rightCutPx}
                  y2={profileSvgData.basePy - 14}
                  stroke={palette.primary}
                  strokeWidth="1.2"
                />
                <text
                  x={profileSvgData.centerPx}
                  y={profileSvgData.basePy - 18}
                  textAnchor="middle"
                  fill={palette.primary}
                  fontSize="9.5"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  2σ = ±{inspectSigma.toFixed(2)}° ({liveWindowMetrics.capturedAreaPct.toFixed(1)}% Area)
                </text>

                {/* Hover Crosshair Probe */}
                {profileSvgData.probe && (
                  <g>
                    <line
                      x1={profileSvgData.probe.px}
                      y1={22}
                      x2={profileSvgData.probe.px}
                      y2={profileSvgData.basePy}
                      stroke={palette.ink}
                      strokeOpacity="0.45"
                      strokeDasharray="2 2"
                    />
                    <circle cx={profileSvgData.probe.px} cy={profileSvgData.probe.pyI} r="3.5" fill={palette.primary} />
                    <circle cx={profileSvgData.probe.px} cy={profileSvgData.probe.pyX2I} r="3.5" fill={palette.secondary} />
                    <text
                      x={profileSvgData.probe.px > profileSvgData.width - 145 ? profileSvgData.probe.px - 8 : profileSvgData.probe.px + 8}
                      y={34}
                      textAnchor={profileSvgData.probe.px > profileSvgData.width - 145 ? 'end' : 'start'}
                      fill={palette.ink}
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      Δ2θ={profileSvgData.probe.dx >= 0 ? '+' : ''}{profileSvgData.probe.dx.toFixed(2)}° | I={profileSvgData.probe.intensity.toFixed(2)}
                    </text>
                  </g>
                )}

                <line
                  x1={35}
                  y1={profileSvgData.basePy}
                  x2={profileSvgData.width - 35}
                  y2={profileSvgData.basePy}
                  stroke={palette.axisStroke}
                  strokeWidth="1"
                />
                <text x={profileSvgData.leftCutPx} y={profileSvgData.height - 7} textAnchor="middle" fill={palette.primary} fontSize="9" fontFamily="monospace">
                  −σ ({(-inspectSigma).toFixed(2)}°)
                </text>
                <text x={profileSvgData.rightCutPx} y={profileSvgData.height - 7} textAnchor="middle" fill={palette.primary} fontSize="9" fontFamily="monospace">
                  +σ (+{inspectSigma.toFixed(2)}°)
                </text>
              </svg>

              {/* Range Cutoff Slider */}
              <div className={`mt-3 pt-2.5 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                  <span className={dark ? 'text-slate-400' : 'text-slate-600'}>Cutoff σ:</span>
                  <span className="font-bold" style={{ color: palette.primary }}>±{inspectSigma.toFixed(2)}°</span>
                  <span className={dark ? 'text-slate-500' : 'text-slate-500'}>
                    ({liveWindowMetrics.sigRad.toFixed(4)} rad | q = {liveWindowMetrics.qNmInv.toFixed(3)} nm⁻¹)
                  </span>
                </div>
                <input
                  type="range"
                  min="0.15"
                  max="1.40"
                  step="0.05"
                  value={inspectSigma}
                  onChange={(e) => onInspectSigmaChange(parseFloat(e.target.value))}
                  aria-label="Inspect truncation range sigma"
                  className="w-full sm:max-w-[220px] accent-indigo-600 cursor-pointer h-1.5"
                />
              </div>
            </div>

            {/* Right: Governing Equations & Variance Partition */}
            <div className={`lg:col-span-5 border rounded p-3 flex flex-col justify-between space-y-3 ${subSurface}`}>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className={`font-bold uppercase tracking-wider ${dark ? 'text-slate-200' : 'text-slate-800'}`}>
                    2nd Central Moment &amp; Parabola Law
                  </span>
                  <span className={dark ? 'text-slate-400' : 'text-slate-500'}>Zero-Mean at 2θ₀</span>
                </div>
                <div
                  className={`py-2 px-3 border rounded text-xs overflow-x-auto text-center ${eqBoxClass}`}
                  dangerouslySetInnerHTML={{ __html: eqVarianceDef }}
                />
                <div
                  className={`py-2 px-3 border rounded text-xs overflow-x-auto text-center ${eqBoxClass}`}
                  dangerouslySetInnerHTML={{ __html: eqWilsonParabola }}
                />
              </div>

              {/* Live Variance Partition Meter */}
              <div className={`border rounded p-3 space-y-2 font-mono text-xs tabular-nums ${cardSurface}`}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className={`uppercase font-bold ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Variance Partition at σ = {inspectSigma.toFixed(2)}°
                  </span>
                  <span className={`font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                    W(σ) = {liveWindowMetrics.wDeg2.toFixed(5)} deg²
                  </span>
                </div>

                <div className={`w-full h-2.5 rounded overflow-hidden flex border ${dark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-300'}`}>
                  <div
                    style={{ width: `${liveWindowMetrics.sizeFractionPct}%`, backgroundColor: palette.primary }}
                    className="h-full transition-all duration-200"
                    title="Linear Size Broadening Contribution (K1·σ)"
                  />
                  <div
                    style={{ width: `${liveWindowMetrics.strainFractionPct}%`, backgroundColor: palette.secondary }}
                    className="h-full transition-all duration-200"
                    title="Quadratic Strain Broadening Contribution (K2·σ²)"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div className={`p-2 rounded border ${subSurface}`}>
                    <span className="block text-[10px] font-semibold" style={{ color: palette.primary }}>
                      Linear Size (K₁·σ)
                    </span>
                    <span className={`font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                      {liveWindowMetrics.linearDeg2.toFixed(5)} deg² ({liveWindowMetrics.sizeFractionPct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className={`p-2 rounded border ${subSurface}`}>
                    <span className="block text-[10px] font-semibold" style={{ color: palette.secondary }}>
                      Quadratic Strain (K₂·σ²)
                    </span>
                    <span className={`font-bold ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                      {liveWindowMetrics.quadDeg2.toFixed(5)} deg² ({liveWindowMetrics.strainFractionPct.toFixed(1)}%)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: LIVE DATA-DRIVEN PARABOLA VS LANGFORD LINEARIZATION */}
      {activeMode === 'parabola' && (
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Live Wilson Variance-Range Parabola */}
            <div className={`border rounded p-3.5 space-y-3 ${subSurface}`}>
              <div className={`flex items-center justify-between border-b pb-2 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div>
                  <span className={`text-xs font-mono font-bold uppercase tracking-wider block ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                    A. Wilson Variance–Range Parabola (Live Fit)
                  </span>
                  <span className={`text-[11px] font-mono ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                    W(σ) = W₀ + K₁σ + K₂σ² • Active cuts: {result?.activeCount ?? 0}
                  </span>
                </div>
              </div>

              <svg
                viewBox="0 0 420 175"
                className="w-full h-44 rounded border"
                style={{ backgroundColor: palette.plotBg, borderColor: palette.gridStroke }}
              >
                <line x1="46" y1="145" x2="402" y2="145" stroke={palette.axisStroke} strokeWidth="1.2" />
                <line x1="46" y1="18" x2="46" y2="145" stroke={palette.axisStroke} strokeWidth="1.2" />

                {liveParabolaGeometry ? (
                  <>
                    <polyline
                      fill="none"
                      stroke={palette.primary}
                      strokeWidth="1.7"
                      strokeDasharray="5 4"
                      points={liveParabolaGeometry.linPolyline}
                    />
                    <polyline
                      fill="none"
                      stroke={palette.tertiary}
                      strokeWidth="2.3"
                      points={liveParabolaGeometry.fitPolyline}
                    />
                    {liveParabolaGeometry.pts.map((pt, i) => (
                      <circle
                        key={i}
                        cx={pt.x}
                        cy={pt.y}
                        r={pt.excluded ? 2.5 : 3.6}
                        fill={pt.excluded ? palette.axisStroke : pt.isOutlier ? palette.danger : palette.secondary}
                        fillOpacity={pt.excluded ? 0.4 : 0.95}
                      />
                    ))}
                    <circle cx={46} cy={liveParabolaGeometry.w0Px} r="3.5" fill={palette.emerald} />
                    <text x="54" y="30" fill={palette.tertiary} fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                      Solid: Total Fit W(σ)
                    </text>
                    <text x="54" y="43" fill={palette.primary} fontSize="9" fontFamily="monospace">
                      Dashed: Linear Size (W₀ + K₁σ)
                    </text>
                  </>
                ) : (
                  <text x="210" y="90" textAnchor="middle" fill={palette.inkMuted} fontSize="10" fontFamily="monospace">
                    Requires ≥ 3 active range cuts
                  </text>
                )}

                <text x="224" y="166" textAnchor="middle" fill={palette.inkMuted} fontSize="9.5" fontFamily="monospace">
                  Truncation Cutoff σ [deg] →
                </text>
                <text x="15" y="82" textAnchor="middle" fill={palette.inkMuted} fontSize="9.5" fontFamily="monospace" transform="rotate(-90, 15, 82)">
                  W(σ) [deg²]
                </text>
              </svg>

              <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                <div className={`p-2 rounded border ${cardSurface}`}>
                  <span className={`text-[9px] uppercase block ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Slope K₁ ± SE</span>
                  <span className="font-bold" style={{ color: palette.primary }}>
                    {result ? result.slopeK1.toExponential(2) : '—'}
                  </span>
                </div>
                <div className={`p-2 rounded border ${cardSurface}`}>
                  <span className={`text-[9px] uppercase block ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Curvature K₂</span>
                  <span className="font-bold" style={{ color: palette.secondary }}>
                    {result ? result.quadraticK2.toExponential(2) : '—'}
                  </span>
                </div>
                <div className={`p-2 rounded border ${cardSurface}`}>
                  <span className={`text-[9px] uppercase block ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Intercept W₀</span>
                  <span className="font-bold" style={{ color: palette.emerald }}>
                    {result ? result.interceptW0.toExponential(2) : '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Live Langford Linearized Plot */}
            <div className={`border rounded p-3.5 space-y-3 ${subSurface}`}>
              <div className={`flex items-center justify-between border-b pb-2 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <div>
                  <span className={`text-xs font-mono font-bold uppercase tracking-wider block ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                    B. Langford Reduced Linearization (Live Fit)
                  </span>
                  <span className={`text-[11px] font-mono ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                    [W(σ) − W₀]/σ = K₁ + K₂·σ • Horizontal = Strain-Free
                  </span>
                </div>
              </div>

              <svg
                viewBox="0 0 420 175"
                className="w-full h-44 rounded border"
                style={{ backgroundColor: palette.plotBg, borderColor: palette.gridStroke }}
              >
                <line x1="46" y1="145" x2="402" y2="145" stroke={palette.axisStroke} strokeWidth="1.2" />
                <line x1="46" y1="18" x2="46" y2="145" stroke={palette.axisStroke} strokeWidth="1.2" />

                {liveParabolaGeometry ? (
                  <>
                    <line
                      x1="46"
                      y1={liveParabolaGeometry.zeroStrainY}
                      x2="400"
                      y2={liveParabolaGeometry.zeroStrainY}
                      stroke={palette.primary}
                      strokeWidth="1.4"
                      strokeDasharray="4 4"
                    />
                    <line
                      x1={liveParabolaGeometry.langLineStart.x}
                      y1={liveParabolaGeometry.langLineStart.y}
                      x2={liveParabolaGeometry.langLineEnd.x}
                      y2={liveParabolaGeometry.langLineEnd.y}
                      stroke={palette.emerald}
                      strokeWidth="2.3"
                    />
                    {liveParabolaGeometry.langPts.map((pt, i) => (
                      <circle
                        key={i}
                        cx={pt.x}
                        cy={pt.y}
                        r={pt.excluded ? 2.5 : 3.6}
                        fill={pt.excluded ? palette.axisStroke : palette.tertiary}
                        fillOpacity={pt.excluded ? 0.4 : 0.95}
                      />
                    ))}
                    <circle cx={liveParabolaGeometry.langLineStart.x} cy={liveParabolaGeometry.langLineStart.y} r="3.8" fill={palette.primary} />
                    <text x="54" y="30" fill={palette.emerald} fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                      Slope = K₂ (Strain Curvature)
                    </text>
                    <text x="54" y="43" fill={palette.primary} fontSize="9" fontFamily="monospace">
                      Y-Intercept = K₁ ∝ 1 / D_V
                    </text>
                  </>
                ) : (
                  <text x="210" y="90" textAnchor="middle" fill={palette.inkMuted} fontSize="10" fontFamily="monospace">
                    Requires ≥ 3 active range cuts
                  </text>
                )}

                <text x="224" y="166" textAnchor="middle" fill={palette.inkMuted} fontSize="9.5" fontFamily="monospace">
                  Truncation Cutoff σ [deg] →
                </text>
                <text x="15" y="82" textAnchor="middle" fill={palette.inkMuted} fontSize="9.5" fontFamily="monospace" transform="rotate(-90, 15, 82)">
                  (W − W₀)/σ
                </text>
              </svg>

              <div
                className={`py-2 px-3 border rounded text-[11px] overflow-x-auto text-center ${eqBoxClass}`}
                dangerouslySetInnerHTML={{ __html: eqLangfordLinear }}
              />
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: 4TH MOMENT KURTOSIS & COMPLETE MOMENT HIERARCHY */}
      {activeMode === 'kurtosis' && (
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className={`lg:col-span-5 border rounded p-3.5 space-y-3 ${subSurface}`}>
              <div className={`flex items-center justify-between border-b pb-2 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <span className={`text-xs font-mono font-bold uppercase tracking-wider ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  Tail Kurtosis &amp; Background Probe
                </span>
                <span className="text-[10px] font-mono" style={{ color: palette.emerald }}>
                  Pearson β₂
                </span>
              </div>

              <div
                className={`py-2 px-3 border rounded text-xs overflow-x-auto text-center ${eqBoxClass}`}
                dangerouslySetInnerHTML={{ __html: eqKurtosisDef }}
              />

              <div className="space-y-2 text-xs">
                <div className={`p-2.5 border rounded ${cardSurface}`}>
                  <div className="flex items-center justify-between font-mono font-bold mb-0.5" style={{ color: palette.primary }}>
                    <span>Mesokurtic (Gaussian Core)</span>
                    <span>β₂ ≈ 3.00</span>
                  </div>
                  <p className={`text-[11px] ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Rapid <span className="font-mono">exp(−x²)</span> tail decay characteristic of random dislocation strain fields and instrumental resolution.
                  </p>
                </div>

                <div className={`p-2.5 border rounded ${cardSurface}`}>
                  <div className="flex items-center justify-between font-mono font-bold mb-0.5" style={{ color: palette.secondary }}>
                    <span>Leptokurtic (Cauchy Tails)</span>
                    <span>β₂ &gt; 3.50</span>
                  </div>
                  <p className={`text-[11px] ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Heavy asymptotic <span className="font-mono">x⁻²</span> wings governed by finite crystallite domains <span className="font-mono">D_V</span> and stacking faults.
                  </p>
                </div>

                {result && (
                  <div className={`p-2.5 border rounded ${cardSurface}`}>
                    <div className="flex items-center justify-between font-mono text-[11px] font-bold mb-1">
                      <span className="flex items-center gap-1.5" style={{ color: result.backgroundBiasStatus === 'clean' ? palette.emerald : palette.warn }}>
                        {result.backgroundBiasStatus === 'clean' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        Cubic Background Probe (K₃σ³)
                      </span>
                      <span className="uppercase">{result.backgroundBiasStatus || 'clean'}</span>
                    </div>
                    <p className={`text-[11px] leading-relaxed ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {result.backgroundBiasNote}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className={`lg:col-span-7 border rounded p-3.5 flex flex-col justify-between space-y-3 ${subSurface}`}>
              <div className={`flex items-center justify-between border-b pb-2 ${dark ? 'border-slate-800' : 'border-slate-200'}`}>
                <span className={`text-xs font-mono font-bold uppercase tracking-wider ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
                  Complete Central Moments Hierarchy
                </span>
                <span className="text-[11px] font-mono font-bold tabular-nums" style={{ color: palette.emerald }}>
                  Mean β₂ = {result ? result.meanKurtosis.toFixed(2) : '3.00'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className={`border-b ${dark ? 'border-slate-800 text-slate-400 bg-slate-950/60' : 'border-slate-200 text-slate-600 bg-white'}`}>
                      <th className="p-2">Order</th>
                      <th className="p-2">Definition</th>
                      <th className="p-2">Crystallographic Meaning</th>
                      <th className="p-2 text-right">Live Readout</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${dark ? 'divide-slate-800 text-slate-300' : 'divide-slate-200 text-slate-700'}`}>
                    <tr>
                      <td className="p-2 font-bold">0th (M₀)</td>
                      <td className="p-2" style={{ color: palette.tertiary }}>∫ I(2θ) d(2θ)</td>
                      <td className="p-2 font-sans text-[11px]">Integrated peak intensity (phase fraction)</td>
                      <td className="p-2 text-right tabular-nums">Normalized (1.0)</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-bold">1st (M₁)</td>
                      <td className="p-2" style={{ color: palette.primary }}>2θ₀ = ∫ 2θ·I / M₀</td>
                      <td className="p-2 font-sans text-[11px]">Center of gravity (d-spacing &amp; macrostrain)</td>
                      <td className="p-2 text-right tabular-nums font-bold" style={{ color: palette.primary }}>
                        {twoTheta0.toFixed(3)}°
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2 font-bold">2nd (μ₂)</td>
                      <td className="p-2" style={{ color: palette.tertiary }}>W(σ) = W₀ + K₁σ + K₂σ²</td>
                      <td className="p-2 font-sans text-[11px]">Volume size D_V (K₁) &amp; microstrain (K₂)</td>
                      <td className="p-2 text-right tabular-nums font-bold" style={{ color: palette.tertiary }}>
                        {result ? `${convertLength(result.sizeNm * 10, lengthUnit).toFixed(1)} ${lengthUnit}` : '—'}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2 font-bold">3rd (μ₃)</td>
                      <td className="p-2" style={{ color: palette.secondary }}>γ₁ = μ₃ / W³ᐟ²</td>
                      <td className="p-2 font-sans text-[11px]">Skewness (twin faults &amp; concentration gradients)</td>
                      <td className="p-2 text-right tabular-nums font-bold" style={{ color: palette.secondary }}>
                        {result?.meanSkewness !== undefined ? result.meanSkewness.toFixed(3) : '0.000'}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2 font-bold">4th (μ₄)</td>
                      <td className="p-2" style={{ color: palette.emerald }}>β₂ = μ₄ / W²</td>
                      <td className="p-2 font-sans text-[11px]">Tail decay: Cauchy (&gt;3.5) vs Gaussian (3.0)</td>
                      <td className="p-2 text-right tabular-nums font-bold" style={{ color: palette.emerald }}>
                        {result ? `${result.meanKurtosis.toFixed(2)} (${result.meanKurtosis > 3.5 ? 'Leptokurtic' : 'Gaussian'})` : '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
