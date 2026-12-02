import React, { useMemo, useState } from 'react';
import { Activity, Copy, Check, DownloadCloud, ArrowUpDown, Target } from 'lucide-react';
import { useSettings } from '../SettingsContext';
import { COLOR_VISION_MODES, getThemeSpec } from '../../utils/themeSystem';
import { formatFixed } from './formatters';

export interface ShiftedPeak {
  twoTheta: number;
  intensity: number;
  dSpacing: number;
}

interface RegistryDiffractogramPanelProps {
  materialName: string;
  formula?: string;
  peaks: ShiftedPeak[];
  wavelength: number;
  onWavelengthChange: (lambda: number) => void;
  fwhm: number;
  onFwhmChange: (fwhm: number) => void;
  selectedPeakIdx: number | null;
  onSelectPeakIdx: (idx: number | null) => void;
  onExportCIF: () => void;
  onExportCSV: () => void;
  highlightTargets?: number[]; // Optional 2theta query targets from Hanawalt search
}

type IntensityScale = 'linear' | 'sqrt' | 'log';
type SpanPreset = 'full' | 'low' | 'mid' | 'auto';

const ANODE_OPTIONS = [
  { label: 'Cu Kα₁', lambda: 1.54059 },
  { label: 'Mo Kα₁', lambda: 0.71073 },
  { label: 'Co Kα₁', lambda: 1.78896 },
  { label: 'Fe Kα₁', lambda: 1.93604 },
  { label: 'Cr Kα₁', lambda: 2.2897 },
];

export const RegistryDiffractogramPanel: React.FC<RegistryDiffractogramPanelProps> = ({
  materialName,
  formula,
  peaks,
  wavelength,
  onWavelengthChange,
  fwhm,
  onFwhmChange,
  selectedPeakIdx,
  onSelectPeakIdx,
  onExportCIF,
  onExportCSV,
  highlightTargets = [],
}) => {
  const { theme, colorVisionMode } = useSettings();
  const spec = getThemeSpec(theme);
  const dark = spec.isDark;

  const [intensityScale, setIntensityScale] = useState<IntensityScale>('linear');
  const [spanPreset, setSpanPreset] = useState<SpanPreset>('full');
  const [hoveredTwoTheta, setHoveredTwoTheta] = useState<number | null>(null);
  const [tableSort, setTableSort] = useState<'angle' | 'intensity'>('angle');
  const [copiedPeaks, setCopiedPeaks] = useState(false);

  const activeAnodeLabel = useMemo(() => {
    const match = ANODE_OPTIONS.find((a) => Math.abs(a.lambda - wavelength) < 0.005);
    return match ? match.label : `λ ${wavelength.toFixed(4)} Å`;
  }, [wavelength]);

  // Calibrated CVD-safe trace colors
  const palette = useMemo(() => {
    const cvd = COLOR_VISION_MODES.find((m) => m.id === colorVisionMode);
    if (colorVisionMode !== 'normal' && cvd) {
      return {
        primary: cvd.swatches[0],
        highlight: cvd.swatches[1],
        secondary: cvd.swatches[2],
      };
    }
    return {
      primary: spec.tokens.chartObs,
      highlight: spec.tokens.chartCalc,
      secondary: spec.tokens.chartResid,
    };
  }, [colorVisionMode, spec]);

  // Compute 2-theta plot window and major/minor ticks
  const { min2T, max2T, xTicks, minorTicks } = useMemo(() => {
    let minVal = 10;
    let maxVal = 90;
    if (spanPreset === 'low') {
      minVal = 10;
      maxVal = 60;
    } else if (spanPreset === 'mid') {
      minVal = 20;
      maxVal = 80;
    } else if (spanPreset === 'auto' && peaks.length > 0) {
      const angles = peaks.map((p) => p.twoTheta);
      const lo = Math.min(...angles);
      const hi = Math.max(...angles);
      minVal = Math.max(5, Math.floor((lo - 5) / 5) * 5);
      maxVal = Math.min(120, Math.ceil((hi + 5) / 5) * 5);
      if (maxVal - minVal < 15) {
        minVal = Math.max(5, minVal - 5);
        maxVal = Math.min(120, maxVal + 5);
      }
    }
    const span = maxVal - minVal;
    const majorStep = span <= 30 ? 5 : 10;
    const minorStep = majorStep === 5 ? 1 : 2;
    const majors: number[] = [];
    const minors: number[] = [];
    for (let deg = Math.ceil(minVal / majorStep) * majorStep; deg <= maxVal; deg += majorStep) {
      majors.push(deg);
    }
    for (let deg = Math.ceil(minVal / minorStep) * minorStep; deg <= maxVal; deg += minorStep) {
      if (deg % majorStep !== 0) minors.push(deg);
    }
    return { min2T: minVal, max2T: maxVal, xTicks: majors, minorTicks: minors };
  }, [spanPreset, peaks]);

  // Intensity transform
  const transformIntensity = (val: number): number => {
    const clamped = Math.min(100, Math.max(0, val));
    if (intensityScale === 'sqrt') return (Math.sqrt(clamped) / 10) * 100;
    if (intensityScale === 'log') return (Math.log10(1 + clamped * 0.99) / Math.log10(100)) * 100;
    return clamped;
  };

  // Evaluate continuous pseudo-Voigt intensity at any 2-theta
  const evaluateProfileAt = (twoTheta: number): number => {
    const sigma = Math.max(0.04, fwhm / 2.35482);
    const gamma = Math.max(0.04, fwhm / 2);
    const eta = 0.35;
    let intensity = 0;
    for (const p of peaks) {
      const diff = twoTheta - p.twoTheta;
      if (Math.abs(diff) < Math.max(4.5, fwhm * 6)) {
        const g = Math.exp(-(diff * diff) / (2 * sigma * sigma));
        const l = 1 / (1 + (diff / gamma) * (diff / gamma));
        intensity += p.intensity * ((1 - eta) * g + eta * l);
      }
    }
    const baseline = 1.2 * Math.exp(-twoTheta / 40);
    return Math.min(100, intensity + baseline);
  };

  // Calibrated plot geometry with clean left gutter for Y-axis numbers
  const W = 680;
  const H = 262;
  const padLeft = 42;
  const padRight = 14;
  const padTop = 36;
  const plotBottom = 202;
  const plotW = W - padLeft - padRight;
  const plotH = plotBottom - padTop;

  const toX = (deg: number) => padLeft + ((deg - min2T) / Math.max(1, max2T - min2T)) * plotW;
  const toY = (scaledPct: number) => plotBottom - (scaledPct / 100) * plotH;

  // Precompute continuous pseudo-Voigt profile paths + collision-free peak callout positions
  const { areaPath, linePath, positionedLabels } = useMemo(() => {
    const steps = 380;
    let area = `M ${padLeft},${plotBottom} `;
    let line = '';
    const span = Math.max(1, max2T - min2T);

    for (let i = 0; i <= steps; i++) {
      const twoTheta = min2T + (i / steps) * span;
      const rawInt = evaluateProfileAt(twoTheta);
      const scaled = transformIntensity(rawInt);
      const x = padLeft + (i / steps) * plotW;
      const y = toY(scaled);
      area += `L ${x.toFixed(1)},${y.toFixed(1)} `;
      line += (i === 0 ? 'M ' : 'L ') + `${x.toFixed(1)},${y.toFixed(1)} `;
    }
    area += `L ${padLeft + plotW},${plotBottom} Z`;

    // Pick top 5 visible reflections and lay out non-overlapping callout boxes
    const candidates = peaks
      .map((p, idx) => ({ ...p, idx }))
      .filter((p) => p.twoTheta >= min2T && p.twoTheta <= max2T)
      .sort((a, b) => b.intensity - a.intensity)
      .slice(0, 5)
      .sort((a, b) => a.twoTheta - b.twoTheta);

    const boxW = 68;
    const boxH = 16;
    const placed: Array<{
      pk: ShiftedPeak & { idx: number };
      apexX: number;
      apexY: number;
      boxX: number;
      boxY: number;
    }> = [];

    for (const pk of candidates) {
      const apexX = toX(pk.twoTheta);
      const apexY = toY(transformIntensity(pk.intensity));
      let boxX = Math.max(padLeft + boxW / 2 + 2, Math.min(W - padRight - boxW / 2 - 2, apexX));
      let boxY = Math.max(6, apexY - 24);

      // Push horizontally or vertically if overlapping any previously placed label
      for (const prev of placed) {
        const dx = Math.abs(boxX - prev.boxX);
        const dy = Math.abs(boxY - prev.boxY);
        if (dx < boxW + 4 && dy < boxH + 3) {
          // Try shifting vertically first (up or down within top ceiling), else shift X right
          if (prev.boxY - (boxH + 4) >= 4) {
            boxY = prev.boxY - (boxH + 4);
          } else if (boxX + (boxW + 6 - dx) <= W - padRight - boxW / 2 - 2) {
            boxX = Math.min(W - padRight - boxW / 2 - 2, prev.boxX + boxW + 5);
          } else {
            boxY = Math.min(plotBottom - 34, prev.boxY + boxH + 4);
          }
        }
      }

      placed.push({ pk, apexX, apexY, boxX, boxY });
    }

    return { areaPath: area, linePath: line, positionedLabels: placed };
  }, [peaks, fwhm, min2T, max2T, intensityScale]);

  // Sorted Bragg reflection table rows with optional nearest Hanawalt offset
  const sortedPeakRows = useMemo(() => {
    const mapped = peaks.map((p, origIdx) => {
      let minDelta: number | null = null;
      if (highlightTargets.length > 0) {
        for (const t of highlightTargets) {
          const delta = Math.abs(p.twoTheta - t);
          if (minDelta === null || delta < minDelta) minDelta = delta;
        }
      }
      const sinTheta = Math.sin((p.twoTheta / 2) * (Math.PI / 180));
      return {
        ...p,
        origIdx,
        q: p.dSpacing > 0 ? (2 * Math.PI) / p.dSpacing : 0,
        sinThetaOverLambda: wavelength > 0 ? sinTheta / wavelength : 0,
        minDelta,
      };
    });
    if (tableSort === 'intensity') {
      return mapped.sort((a, b) => b.intensity - a.intensity);
    }
    return mapped.sort((a, b) => a.twoTheta - b.twoTheta);
  }, [peaks, tableSort, highlightTargets, wavelength]);

  const selectedPeakDetail = useMemo(() => {
    if (selectedPeakIdx === null) return null;
    return sortedPeakRows.find((r) => r.origIdx === selectedPeakIdx) || null;
  }, [selectedPeakIdx, sortedPeakRows]);

  // Live hover Bragg physics + nearest-reflection snap
  const hoverMetrics = useMemo(() => {
    if (hoveredTwoTheta === null) return null;
    const sinTheta = Math.sin((hoveredTwoTheta / 2) * (Math.PI / 180));
    if (sinTheta <= 1e-6) return null;
    const d = wavelength / (2 * sinTheta);
    const q = (2 * Math.PI) / d;
    const rawIntensity = evaluateProfileAt(hoveredTwoTheta);
    const scaledIntensity = transformIntensity(rawIntensity);

    // Snap to nearest peak within 0.75 deg
    let snappedPeak: (ShiftedPeak & { idx: number }) | null = null;
    let bestDist = 0.75;
    peaks.forEach((p, idx) => {
      const dist = Math.abs(p.twoTheta - hoveredTwoTheta);
      if (dist < bestDist) {
        bestDist = dist;
        snappedPeak = { ...p, idx };
      }
    });

    return {
      twoTheta: hoveredTwoTheta,
      d,
      q,
      rawIntensity,
      scaledIntensity,
      snappedPeak,
    };
  }, [hoveredTwoTheta, wavelength, peaks, fwhm, intensityScale]);

  const handleCopyPeaks = () => {
    const header = `# ${materialName}${formula ? ` (${formula})` : ''} | lambda=${wavelength.toFixed(5)} A\n2Theta_deg\td_spacing_A\tQ_Ainv\tRel_Intensity_pct`;
    const body = sortedPeakRows
      .map((r) => `${r.twoTheta.toFixed(3)}\t${r.dSpacing.toFixed(4)}\t${r.q.toFixed(4)}\t${r.intensity.toFixed(1)}`)
      .join('\n');
    navigator.clipboard.writeText(`${header}\n${body}`);
    setCopiedPeaks(true);
    setTimeout(() => setCopiedPeaks(false), 1800);
  };

  const hoverX = hoveredTwoTheta !== null ? toX(hoveredTwoTheta) : null;
  const hoverY = hoverMetrics !== null ? toY(hoverMetrics.scaledIntensity) : null;
  const yGridFracs = [0.25, 0.5, 0.75, 1.0];

  const surfaceCls = dark
    ? 'bg-slate-900/70 border-slate-800 text-slate-100'
    : 'bg-slate-50/90 border-slate-200 text-slate-900';
  const controlBg = dark
    ? 'bg-slate-950 border-slate-800 text-slate-200'
    : 'bg-white border-slate-300 text-slate-800';
  const mutedText = dark ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="space-y-3.5">
      {/* Instrument Parameters Bar */}
      <div className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-2 gap-3 ${surfaceCls}`}>
        <div className="space-y-1">
          <label className={`text-[10px] font-mono font-semibold uppercase tracking-wider ${mutedText}`}>
            Radiation Anode (λ)
          </label>
          <select
            value={wavelength}
            onChange={(e) => onWavelengthChange(parseFloat(e.target.value))}
            className={`w-full px-2.5 py-1.5 border text-xs font-mono font-semibold outline-none rounded-lg cursor-pointer ${controlBg}`}
          >
            {ANODE_OPTIONS.map((a) => (
              <option key={a.label} value={a.lambda}>
                {a.label} (λ = {a.lambda.toFixed(4)} Å)
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between items-baseline">
            <label className={`text-[10px] font-mono font-semibold uppercase tracking-wider ${mutedText}`}>
              Profile FWHM (pV)
            </label>
            <div className="font-mono tabular-nums">
              <span className="text-sm font-bold" style={{ color: palette.primary }}>
                {fwhm.toFixed(2)}
              </span>
              <span className={`text-[10px] ml-0.5 ${mutedText}`}>° 2θ</span>
            </div>
          </div>
          <input
            type="range"
            min={0.1}
            max={1.0}
            step={0.05}
            value={Number.isFinite(fwhm) ? fwhm : 0.35}
            onChange={(e) => onFwhmChange(parseFloat(e.target.value))}
            className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-indigo-600 dark:accent-cyan-400 mt-1.5 bg-slate-300 dark:bg-slate-800"
          />
        </div>
      </div>

      {/* Plot Scale & Window Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className={`inline-flex rounded-lg border p-0.5 ${controlBg}`}>
            {(['linear', 'sqrt', 'log'] as IntensityScale[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setIntensityScale(mode)}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  intensityScale === mode
                    ? dark
                      ? 'bg-indigo-500/25 text-indigo-200'
                      : 'bg-indigo-600 text-white'
                    : `${mutedText} hover:text-slate-900 dark:hover:text-slate-100`
                }`}
              >
                {mode === 'sqrt' ? '√I' : mode}
              </button>
            ))}
          </div>

          <div className={`inline-flex rounded-lg border p-0.5 ${controlBg}`}>
            {(
              [
                { id: 'full', lbl: '10–90°' },
                { id: 'low', lbl: '10–60°' },
                { id: 'mid', lbl: '20–80°' },
                { id: 'auto', lbl: 'Auto' },
              ] as const
            ).map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSpanPreset(sp.id)}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  spanPreset === sp.id
                    ? dark
                      ? 'bg-cyan-500/20 text-cyan-200'
                      : 'bg-slate-900 text-white'
                    : `${mutedText} hover:text-slate-900 dark:hover:text-slate-100`
                }`}
              >
                {sp.lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="text-[10px] font-mono tabular-nums">
          {hoverMetrics ? (
            <span className={dark ? 'text-slate-200 font-semibold' : 'text-slate-800 font-semibold'}>
              2θ {hoverMetrics.twoTheta.toFixed(2)}° · d {hoverMetrics.d.toFixed(4)} Å · Q{' '}
              {hoverMetrics.q.toFixed(3)} Å⁻¹ · I {hoverMetrics.rawIntensity.toFixed(1)}%
            </span>
          ) : (
            <span className={mutedText}>Hover pattern for 2θ · d · Q · I readout</span>
          )}
        </div>
      </div>

      {/* High-Resolution Theme-Calibrated SVG Diffractogram */}
      <div
        className="relative w-full rounded-xl border overflow-hidden select-none cursor-crosshair"
        style={{
          backgroundColor: spec.tokens.canvas,
          borderColor: spec.tokens.border,
        }}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const svgX = ((e.clientX - rect.left) / rect.width) * W;
          const relPlot = Math.max(0, Math.min(1, (svgX - padLeft) / plotW));
          setHoveredTwoTheta(min2T + relPlot * (max2T - min2T));
        }}
        onMouseLeave={() => setHoveredTwoTheta(null)}
        onClick={() => {
          if (hoverMetrics?.snappedPeak) {
            const idx = hoverMetrics.snappedPeak.idx;
            onSelectPeakIdx(selectedPeakIdx === idx ? null : idx);
          }
        }}
      >
        <svg className="w-full h-64 block" viewBox={`0 0 ${W} ${H}`}>
          <defs>
            <linearGradient id="regDiffAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={palette.primary} stopOpacity={dark ? 0.28 : 0.16} />
              <stop offset="100%" stopColor={palette.primary} stopOpacity={0.01} />
            </linearGradient>
            <clipPath id="regDiffPlotClip">
              <rect x={padLeft} y={padTop - 2} width={plotW} height={plotH + 4} />
            </clipPath>
          </defs>

          {/* Left Y-Axis Gutter & Rotated Unit Label */}
          <rect x="0" y="0" width={padLeft} height={plotBottom} fill={spec.tokens.surface} fillOpacity="0.55" />
          <line x1={padLeft} y1={padTop} x2={padLeft} y2={plotBottom} stroke={spec.tokens.border} strokeWidth="1" />
          <text
            x="10"
            y={padTop + plotH / 2}
            textAnchor="middle"
            fill={spec.tokens.textMuted}
            fontSize="8.5"
            fontFamily="ui-monospace, monospace"
            fontWeight="600"
            transform={`rotate(-90 10 ${padTop + plotH / 2})`}
          >
            {intensityScale === 'linear' ? 'I / I₀ (%)' : intensityScale === 'sqrt' ? '√(I / I₀)' : 'log₁₀ I'}
          </text>

          {/* Horizontal Gridlines + Clean Gutter Y-Axis Numerals */}
          {yGridFracs.map((frac, idx) => {
            const y = toY(frac * 100);
            const labelVal =
              intensityScale === 'linear'
                ? `${Math.round(frac * 100)}`
                : intensityScale === 'sqrt'
                ? `${Math.round(frac * frac * 100)}`
                : `${Math.round(Math.pow(100, frac) - 1)}`;
            return (
              <g key={`hgrid-${idx}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={W - padRight}
                  y2={y}
                  stroke={spec.tokens.border}
                  strokeOpacity={dark ? 0.38 : 0.5}
                  strokeWidth="0.75"
                  strokeDasharray="3,3"
                />
                <line x1={padLeft - 3} y1={y} x2={padLeft} y2={y} stroke={spec.tokens.border} strokeWidth="1" />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill={spec.tokens.textMuted}
                  fontSize="8.5"
                  fontFamily="ui-monospace, monospace"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}
          <text
            x={padLeft - 6}
            y={plotBottom + 3}
            textAnchor="end"
            fill={spec.tokens.textMuted}
            fontSize="8.5"
            fontFamily="ui-monospace, monospace"
          >
            0
          </text>

          {/* Vertical Major Gridlines */}
          {xTicks.map((deg) => {
            const x = toX(deg);
            return (
              <line
                key={`vgrid-${deg}`}
                x1={x}
                y1={padTop}
                x2={x}
                y2={plotBottom}
                stroke={spec.tokens.border}
                strokeOpacity={dark ? 0.3 : 0.42}
                strokeWidth="0.75"
                strokeDasharray="3,3"
              />
            );
          })}

          {/* Optional Hanawalt Search Target Guides */}
          {highlightTargets.map((target2T, idx) => {
            if (target2T < min2T || target2T > max2T) return null;
            const tx = toX(target2T);
            return (
              <g key={`htarget-${idx}`}>
                <line
                  x1={tx}
                  y1={padTop}
                  x2={tx}
                  y2={plotBottom}
                  stroke={palette.highlight}
                  strokeWidth="1.4"
                  strokeDasharray="4,2"
                  strokeOpacity="0.88"
                />
                <polygon
                  points={`${tx - 4},${padTop} ${tx + 4},${padTop} ${tx},${padTop + 6}`}
                  fill={palette.highlight}
                />
              </g>
            );
          })}

          {/* Clipped Diffractogram Area & Profile Trace */}
          <g clipPath="url(#regDiffPlotClip)">
            <path d={areaPath} fill="url(#regDiffAreaGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke={palette.primary}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>

          {/* Collision-Free Top 5 Peak Callouts with Hairline Leaders */}
          {positionedLabels.map(({ pk, apexX, apexY, boxX, boxY }) => {
            const isSel = selectedPeakIdx === pk.idx;
            return (
              <g
                key={`lbl-${pk.idx}`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPeakIdx(isSel ? null : pk.idx);
                }}
              >
                <line
                  x1={apexX}
                  y1={apexY - 3}
                  x2={boxX}
                  y2={boxY + 16}
                  stroke={isSel ? palette.highlight : spec.tokens.border}
                  strokeWidth={isSel ? '1.2' : '0.85'}
                  strokeDasharray={isSel ? undefined : '2,2'}
                />
                <circle
                  cx={apexX}
                  cy={apexY}
                  r={isSel ? '4' : '2.8'}
                  fill={isSel ? palette.highlight : palette.primary}
                />
                <rect
                  x={boxX - 34}
                  y={boxY}
                  width="68"
                  height="16"
                  rx="3"
                  fill={spec.tokens.surface}
                  stroke={isSel ? palette.highlight : spec.tokens.border}
                  strokeWidth={isSel ? '1.3' : '0.9'}
                />
                <text
                  x={boxX}
                  y={boxY + 11}
                  textAnchor="middle"
                  fill={isSel ? palette.highlight : spec.tokens.textPrimary}
                  fontSize="8.3"
                  fontFamily="ui-monospace, monospace"
                  fontWeight="700"
                >
                  {pk.twoTheta.toFixed(1)}°·{pk.dSpacing.toFixed(2)}Å
                </text>
              </g>
            );
          })}

          {/* Bragg Reflection Tick Strip (Height-Encoded by Relative Intensity) */}
          <rect x="0" y={plotBottom} width={W} height="28" fill={spec.tokens.surfaceAlt} />
          <line x1="0" y1={plotBottom} x2={W} y2={plotBottom} stroke={spec.tokens.border} strokeWidth="1" />
          <text
            x={padLeft - 6}
            y={plotBottom + 17}
            textAnchor="end"
            fill={spec.tokens.textMuted}
            fontSize="8"
            fontFamily="ui-monospace, monospace"
            fontWeight="700"
          >
            hkl
          </text>
          {peaks.map((p, idx) => {
            const x = toX(p.twoTheta);
            if (x < padLeft || x > W - padRight) return null;
            const isSel = selectedPeakIdx === idx;
            const isSnapped = hoverMetrics?.snappedPeak?.idx === idx;
            const tickH = Math.max(5, Math.round((Math.min(100, p.intensity) / 100) * 20));
            return (
              <g
                key={`tick-${idx}`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPeakIdx(selectedPeakIdx === idx ? null : idx);
                }}
              >
                <line
                  x1={x}
                  y1={plotBottom + 24 - tickH}
                  x2={x}
                  y2={plotBottom + 24}
                  stroke={isSel || isSnapped ? palette.highlight : p.intensity >= 45 ? palette.primary : palette.secondary}
                  strokeWidth={isSel ? '2.6' : isSnapped ? '2.2' : '1.5'}
                />
                {isSel && (
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={plotBottom}
                    stroke={palette.highlight}
                    strokeWidth="1.2"
                    strokeDasharray="3,2"
                  />
                )}
              </g>
            );
          })}

          {/* Hover Crosshair, Trace Marker & Snapped Peak Floating HUD */}
          {hoverX !== null && hoverY !== null && hoverMetrics && (
            <g className="pointer-events-none">
              <line
                x1={hoverX}
                y1={padTop}
                x2={hoverX}
                y2={plotBottom + 28}
                stroke={spec.tokens.accent}
                strokeWidth="1"
                strokeDasharray="2,2"
              />
              <circle
                cx={hoverX}
                cy={hoverY}
                r="3.5"
                fill={spec.tokens.surface}
                stroke={hoverMetrics.snappedPeak ? palette.highlight : palette.primary}
                strokeWidth="2"
              />
              {/* Compact Floating Readout Card */}
              {(() => {
                const hudW = 148;
                const hudH = hoverMetrics.snappedPeak ? 44 : 30;
                const hudX = hoverX + 10 + hudW > W - padRight ? hoverX - hudW - 10 : hoverX + 10;
                const hudY = padTop + 4;
                return (
                  <g>
                    <rect
                      x={hudX}
                      y={hudY}
                      width={hudW}
                      height={hudH}
                      rx="5"
                      fill={spec.tokens.surface}
                      fillOpacity="0.94"
                      stroke={hoverMetrics.snappedPeak ? palette.highlight : spec.tokens.border}
                      strokeWidth="1"
                    />
                    <text
                      x={hudX + 7}
                      y={hudY + 13}
                      fill={spec.tokens.textPrimary}
                      fontSize="8.8"
                      fontFamily="ui-monospace, monospace"
                      fontWeight="700"
                    >
                      2θ {hoverMetrics.twoTheta.toFixed(2)}° · I {hoverMetrics.rawIntensity.toFixed(1)}%
                    </text>
                    <text
                      x={hudX + 7}
                      y={hudY + 24}
                      fill={spec.tokens.textMuted}
                      fontSize="8.2"
                      fontFamily="ui-monospace, monospace"
                    >
                      d {hoverMetrics.d.toFixed(4)} Å · Q {hoverMetrics.q.toFixed(2)} Å⁻¹
                    </text>
                    {hoverMetrics.snappedPeak && (
                      <text
                        x={hudX + 7}
                        y={hudY + 37}
                        fill={palette.highlight}
                        fontSize="8.2"
                        fontFamily="ui-monospace, monospace"
                        fontWeight="700"
                      >
                        Peak {hoverMetrics.snappedPeak.twoTheta.toFixed(2)}° ({hoverMetrics.snappedPeak.intensity.toFixed(0)}%)
                      </text>
                    )}
                  </g>
                );
              })()}
            </g>
          )}

          {/* Bottom 2-Theta Scale Bar with Minor & Major Ticks */}
          <rect x="0" y={plotBottom + 28} width={W} height="32" fill={spec.tokens.surface} />
          <line
            x1="0"
            y1={plotBottom + 28}
            x2={W}
            y2={plotBottom + 28}
            stroke={spec.tokens.border}
            strokeWidth="1"
          />
          {minorTicks.map((deg) => {
            const x = toX(deg);
            return (
              <line
                key={`min-${deg}`}
                x1={x}
                y1={plotBottom + 28}
                x2={x}
                y2={plotBottom + 32}
                stroke={spec.tokens.border}
                strokeWidth="0.8"
              />
            );
          })}
          {xTicks.map((deg, idx) => {
            const x = toX(deg);
            const anchor =
              idx === 0 && x < padLeft + 16 ? 'start' : idx === xTicks.length - 1 && x > W - padRight - 16 ? 'end' : 'middle';
            return (
              <g key={`ax-${deg}`}>
                <line
                  x1={x}
                  y1={plotBottom + 28}
                  x2={x}
                  y2={plotBottom + 34}
                  stroke={spec.tokens.textSecondary}
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={plotBottom + 48}
                  textAnchor={anchor}
                  fill={spec.tokens.textSecondary}
                  fontSize="9.5"
                  fontFamily="ui-monospace, monospace"
                  fontWeight="600"
                >
                  {deg}°{idx === Math.floor(xTicks.length / 2) ? ' 2θ' : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Reflection Diagnostic Strip */}
      {selectedPeakDetail && (
        <div
          className={`p-3 rounded-xl border grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono tabular-nums ${
            dark
              ? 'bg-amber-950/20 border-amber-500/40 text-amber-100'
              : 'bg-amber-50/70 border-amber-300 text-amber-950'
          }`}
        >
          <div>
            <span className={`block text-[9px] uppercase font-semibold ${mutedText}`}>Bragg 2θ</span>
            <span className="text-sm font-bold">{selectedPeakDetail.twoTheta.toFixed(3)}</span>
            <span className={`text-[10px] ml-0.5 ${mutedText}`}>°</span>
          </div>
          <div>
            <span className={`block text-[9px] uppercase font-semibold ${mutedText}`}>d-Spacing</span>
            <span className="text-sm font-bold" style={{ color: palette.primary }}>
              {selectedPeakDetail.dSpacing.toFixed(4)}
            </span>
            <span className={`text-[10px] ml-0.5 ${mutedText}`}>Å</span>
          </div>
          <div>
            <span className={`block text-[9px] uppercase font-semibold ${mutedText}`}>Q = 2π/d</span>
            <span className="text-sm font-bold">{selectedPeakDetail.q.toFixed(3)}</span>
            <span className={`text-[10px] ml-0.5 ${mutedText}`}>Å⁻¹</span>
          </div>
          <div>
            <span className={`block text-[9px] uppercase font-semibold ${mutedText}`}>sin θ / λ</span>
            <span className="text-sm font-bold">{selectedPeakDetail.sinThetaOverLambda.toFixed(4)}</span>
            <span className={`text-[10px] ml-0.5 ${mutedText}`}>Å⁻¹</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className={`block text-[9px] uppercase font-semibold ${mutedText}`}>Rel. I/I₀</span>
              <span className="text-sm font-bold">{selectedPeakDetail.intensity.toFixed(1)}</span>
              <span className={`text-[10px] ml-0.5 ${mutedText}`}>%</span>
            </div>
            <button
              type="button"
              onClick={() => onSelectPeakIdx(null)}
              className={`px-2 py-1 rounded border text-[10px] font-semibold cursor-pointer ${controlBg}`}
              title={`Locked under ${activeAnodeLabel}`}
            >
              Unlock
            </button>
          </div>
        </div>
      )}

      {/* Synchronized Bragg Reflections Table */}
      <div className="space-y-1.5 font-mono">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-3.5 h-3.5" style={{ color: palette.primary }} />
            <span className={`text-[11px] uppercase tracking-wider font-bold ${dark ? 'text-slate-200' : 'text-slate-800'}`}>
              Bragg Reflections
            </span>
            <span className={`text-[11px] tabular-nums ${mutedText}`}>
              · {peaks.length} lines · {activeAnodeLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTableSort((s) => (s === 'angle' ? 'intensity' : 'angle'))}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${controlBg}`}
              title="Toggle table sort order"
            >
              <ArrowUpDown className="w-3 h-3" />
              <span>{tableSort === 'angle' ? '2θ ↑' : 'I/I₀ ↓'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyPeaks}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${controlBg}`}
              title="Copy Bragg peaks as TSV"
            >
              {copiedPeaks ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              <span>{copiedPeaks ? 'Copied' : 'Copy TSV'}</span>
            </button>

            <button
              type="button"
              onClick={onExportCSV}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${controlBg}`}
              title="Export Bragg table as CSV"
            >
              <DownloadCloud className="w-3 h-3" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={onExportCIF}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${controlBg}`}
              title="Export standard CIF file"
            >
              <DownloadCloud className="w-3 h-3" />
              <span>CIF</span>
            </button>
          </div>
        </div>

        <div
          className={`max-h-52 overflow-y-auto border rounded-xl text-[11px] font-mono tabular-nums custom-scrollbar ${
            dark ? 'border-slate-800 bg-slate-950/70' : 'border-slate-200 bg-white'
          }`}
        >
          <table className="w-full text-left border-collapse">
            <thead>
              <tr
                className={`border-b sticky top-0 z-10 ${
                  dark
                    ? 'border-slate-800 bg-slate-900 text-slate-400'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <th className="py-2 px-2.5 text-[10px] uppercase font-bold w-8">#</th>
                <th className="py-2 px-2.5 text-[10px] uppercase font-bold">2θ (°)</th>
                <th className="py-2 px-2.5 text-right text-[10px] uppercase font-bold">d (Å)</th>
                <th className="py-2 px-2.5 text-right text-[10px] uppercase font-bold hidden sm:table-cell">
                  Q (Å⁻¹)
                </th>
                {highlightTargets.length > 0 && (
                  <th className="py-2 px-2.5 text-right text-[10px] uppercase font-bold">
                    <span className="inline-flex items-center gap-0.5">
                      <Target className="w-2.5 h-2.5" /> Δ2θ
                    </span>
                  </th>
                )}
                <th className="py-2 px-2.5 text-right text-[10px] uppercase font-bold">I/I₀ (%)</th>
              </tr>
            </thead>
            <tbody className={dark ? 'divide-y divide-slate-800/70' : 'divide-y divide-slate-100'}>
              {sortedPeakRows.map((p, rowIdx) => {
                const isSel = selectedPeakIdx === p.origIdx;
                const isMatched = p.minDelta !== null && p.minDelta <= 0.45;
                return (
                  <tr
                    key={`${p.origIdx}-${rowIdx}`}
                    onClick={() => onSelectPeakIdx(isSel ? null : p.origIdx)}
                    className={`cursor-pointer transition-colors ${
                      isSel
                        ? dark
                          ? 'bg-amber-500/15 text-amber-200 font-bold'
                          : 'bg-amber-50 text-amber-900 font-bold'
                        : dark
                        ? 'hover:bg-slate-900 text-slate-200'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <td className={`py-1.5 px-2.5 ${mutedText}`}>{String(rowIdx + 1).padStart(2, '0')}</td>
                    <td className="py-1.5 px-2.5 font-semibold">{formatFixed(p.twoTheta, 3)}°</td>
                    <td className="py-1.5 px-2.5 text-right font-semibold" style={{ color: palette.primary }}>
                      {formatFixed(p.dSpacing, 4)}
                    </td>
                    <td className={`py-1.5 px-2.5 text-right hidden sm:table-cell ${mutedText}`}>
                      {formatFixed(p.q, 3)}
                    </td>
                    {highlightTargets.length > 0 && (
                      <td
                        className={`py-1.5 px-2.5 text-right font-semibold ${
                          isMatched
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : mutedText
                        }`}
                      >
                        {p.minDelta !== null ? `±${p.minDelta.toFixed(2)}°` : '—'}
                      </td>
                    )}
                    <td className="py-1.5 px-2.5 text-right font-semibold">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <div className={`w-14 h-1.5 rounded-full overflow-hidden hidden sm:block ${dark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, p.intensity)}%`,
                              backgroundColor: isSel ? palette.highlight : palette.primary,
                            }}
                          />
                        </div>
                        <span className="w-11 text-right">{p.intensity.toFixed(1)}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {sortedPeakRows.length === 0 && (
                <tr>
                  <td colSpan={highlightTargets.length > 0 ? 6 : 5} className={`py-5 text-center ${mutedText}`}>
                    All Bragg planes extinguished at λ = {wavelength.toFixed(4)} Å
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
