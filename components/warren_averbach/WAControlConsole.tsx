import React, { useState, useMemo } from 'react';
import { Sliders, Waves, Table2, Calculator, RotateCcw, Play, ChevronDown, ChevronUp } from 'lucide-react';
import { computeFourierFromBraggProfile, computeUngarContrastFactor } from '../../utils/physics';

export type WAInputMode = 'fourier_coeffs' | 'direct_peaks' | 'profile_dft';

export interface WASpecimenPreset {
  id: string;
  label: string;
  formula: string;
  system: string;
  hklPair: string;
  hklTuple: [number, number, number];
  d1: number;
  d2: number;
  d3?: number;
  d4?: number;
  burgersNm: number;
  youngsGPa: number;
  c11: number;
  c12: number;
  c44: number;
  contrastC: number;
  densityGcm3: number;
  note: string;
  data: string;
}

export interface WAControlConsoleProps {
  presets: WASpecimenPreset[];
  activePresetId: string;
  onSelectPreset: (preset: WASpecimenPreset) => void;
  onReset: () => void;

  inputMode: WAInputMode;
  onChangeInputMode: (mode: WAInputMode) => void;

  // Reflection orders (d in Angstroms)
  d1: number;
  setD1: (v: number) => void;
  d2: number;
  setD2: (v: number) => void;
  d3: number;
  setD3: (v: number) => void;
  d4: number;
  setD4: (v: number) => void;
  useOrder3: boolean;
  setUseOrder3: (v: boolean) => void;
  useOrder4: boolean;
  setUseOrder4: (v: boolean) => void;

  // Fourier table CSV
  inputData: string;
  setInputData: (v: string) => void;

  // Direct peaks mode
  wavelength: number;
  setWavelength: (v: number) => void;
  instFwhm: number;
  setInstFwhm: (v: number) => void;
  peak1Pos: number;
  setPeak1Pos: (v: number) => void;
  peak1Fwhm: number;
  setPeak1Fwhm: (v: number) => void;
  peak1Eta: number;
  setPeak1Eta: (v: number) => void;
  peak2Pos: number;
  setPeak2Pos: (v: number) => void;
  peak2Fwhm: number;
  setPeak2Fwhm: (v: number) => void;
  peak2Eta: number;
  setPeak2Eta: (v: number) => void;
  usePeak3: boolean;
  setUsePeak3: (v: boolean) => void;
  peak3Pos: number;
  setPeak3Pos: (v: number) => void;
  peak3Fwhm: number;
  setPeak3Fwhm: (v: number) => void;
  peak3Eta: number;
  setPeak3Eta: (v: number) => void;
  hookSimStrength: number;
  setHookSimStrength: (v: number) => void;

  // DFT Apply
  onApplyDFT: (res: { dataString: string; d1: number; d2: number; hasInstStandard: boolean }) => void;

  // Physics & Numerical Solver
  useWeightedWLS: boolean;
  setUseWeightedWLS: (v: boolean) => void;
  hookMode: 'none' | 'linear_tangent' | 'polynomial' | 'spline_regularization';
  setHookMode: (v: 'none' | 'linear_tangent' | 'polynomial' | 'spline_regularization') => void;
  hookMinL: number | undefined;
  setHookMinL: (v: number | undefined) => void;
  hookMaxL: number | undefined;
  setHookMaxL: (v: number | undefined) => void;
  instCorrection: string;
  setInstCorrection: (v: string) => void;
  instFactor: number;
  setInstFactor: (v: number) => void;
  bgModel: string;
  setBgModel: (v: string) => void;
  bgOffset: number;
  setBgOffset: (v: number) => void;
  shapeFactor: number;
  setShapeFactor: (v: number) => void;
  strainModel: string;
  setStrainModel: (v: string) => void;

  // Dislocation / Elastic Constants
  burgersNm: number;
  setBurgersNm: (v: number) => void;
  youngsGPa: number;
  setYoungsGPa: (v: number) => void;
  contrastC: number;
  setContrastC: (v: number) => void;
  densityGcm3: number;
  setDensityGcm3: (v: number) => void;
  activeHklTuple: [number, number, number];
  elasticConstants: { c11: number; c12: number; c44: number };
}

const generateDemoBraggScan = (center2Theta: number, fwhm: number, eta: number, bg: number): string => {
  const lines: string[] = ['# 2theta(deg), Intensity(cts)'];
  const span = Math.max(1.8, fwhm * 6);
  const steps = 60;
  const gamma = fwhm / 2;
  const sigma = fwhm / (2 * Math.sqrt(2 * Math.LN2));
  for (let i = 0; i <= steps; i++) {
    const x = center2Theta - span + (2 * span * i) / steps;
    const dx = x - center2Theta;
    const lor = 1 / (1 + (dx / gamma) * (dx / gamma));
    const gau = Math.exp(-0.5 * (dx / sigma) * (dx / sigma));
    const intensity = bg + 1000 * (eta * lor + (1 - eta) * gau);
    lines.push(`${x.toFixed(3)}, ${intensity.toFixed(1)}`);
  }
  return lines.join('\n');
};

export const WAControlConsole: React.FC<WAControlConsoleProps> = (props) => {
  const [openSection, setOpenSection] = useState<'input' | 'solver' | 'dislocation'>('input');
  const [showUngarCalc, setShowUngarCalc] = useState(false);

  // Raw DFT scan state
  const [dftScan1, setDftScan1] = useState(() => generateDemoBraggScan(38.18, 0.36, 0.52, 42));
  const [dftScan2, setDftScan2] = useState(() => generateDemoBraggScan(81.72, 0.68, 0.42, 36));
  const [dftInstScan, setDftInstScan] = useState(() => generateDemoBraggScan(38.18, 0.075, 0.35, 18));
  const [dftStatus, setDftStatus] = useState<string | null>(null);

  // Ungar contrast calculator state
  const [ungarH, setUngarH] = useState(props.activeHklTuple[0]);
  const [ungarK, setUngarK] = useState(props.activeHklTuple[1]);
  const [ungarL, setUngarL] = useState(props.activeHklTuple[2]);
  const [c11, setC11] = useState(props.elasticConstants.c11);
  const [c12, setC12] = useState(props.elasticConstants.c12);
  const [c44, setC44] = useState(props.elasticConstants.c44);
  const [edgeFrac, setEdgeFrac] = useState(0.5);

  const ungarResult = useMemo(
    () =>
      computeUngarContrastFactor({
        h: ungarH,
        k: ungarK,
        l: ungarL,
        c11GPa: c11,
        c12GPa: c12,
        c44GPa: c44,
        edgeFraction: edgeFrac
      }),
    [ungarH, ungarK, ungarL, c11, c12, c44, edgeFrac]
  );

  const handleRunDFT = () => {
    const res = computeFourierFromBraggProfile({
      order1Profile: dftScan1,
      order2Profile: dftScan2,
      instProfile: dftInstScan.trim() ? dftInstScan : undefined,
      wavelength: props.wavelength,
      maxL_nm: 25
    });
    props.onApplyDFT({
      dataString: res.dataString,
      d1: res.d1,
      d2: res.d2,
      hasInstStandard: Boolean(dftInstScan.trim())
    });
    setDftStatus(
      `Extracted d₁=${res.d1.toFixed(4)} Å (2θ=${res.twoTheta1.toFixed(2)}°), d₂=${res.d2.toFixed(4)} Å (s₂/s₁=${(res.s2 / Math.max(1e-6, res.s1)).toFixed(3)})${
        res.warnings.length > 0 ? ` · ${res.warnings[0]}` : ''
      }`
    );
  };

  const harmonicRatio = props.d2 > 0 ? props.d1 / props.d2 : 0;

  return (
    <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
      {/* 1. Specimen Presets */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Reference Specimens
          </span>
          <button
            type="button"
            onClick={props.onReset}
            className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 flex items-center gap-1 cursor-pointer transition-colors"
            title="Reset all parameters to Gold (Au) default"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {props.presets.map((p) => {
            const active = props.activePresetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  props.onSelectPreset(p);
                  setUngarH(p.hklTuple[0]);
                  setUngarK(p.hklTuple[1]);
                  setUngarL(p.hklTuple[2]);
                  setC11(p.c11);
                  setC12(p.c12);
                  setC44(p.c44);
                }}
                className={`text-left px-2.5 py-2 rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-50 dark:bg-cyan-950/35 border-cyan-500/70 text-slate-900 dark:text-white'
                    : 'bg-slate-50/70 dark:bg-[#0E1424] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold truncate">{p.label}</div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {p.system} · {p.hklPair}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Input Mode & Harmonic Data */}
      <div>
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'input' ? 'solver' : 'input')}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900/50 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Table2 className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>Harmonic Input & Orders</span>
          </span>
          {openSection === 'input' ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </button>

        {openSection === 'input' && (
          <div className="px-4 pb-4 space-y-3">
            {/* 3-mode segmented switcher */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-[#070B14] rounded-md border border-slate-200 dark:border-slate-800">
              {[
                { id: 'fourier_coeffs' as WAInputMode, label: 'Fourier A(L)' },
                { id: 'direct_peaks' as WAInputMode, label: 'Bragg Peaks' },
                { id: 'profile_dft' as WAInputMode, label: 'Raw DFT' }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => props.onChangeInputMode(m.id)}
                  className={`px-2 py-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    props.inputMode === m.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* MODE A: Fourier Coefficients */}
            {props.inputMode === 'fourier_coeffs' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      d₁ (Å) · Order 1
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={props.d1}
                      onChange={(e) => props.setD1(Math.max(0.1, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      d₂ (Å) · s₂/s₁={harmonicRatio.toFixed(2)}
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={props.d2}
                      onChange={(e) => props.setD2(Math.max(0.1, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Optional 3rd & 4th harmonics */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mb-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={props.useOrder3}
                        onChange={(e) => props.setUseOrder3(e.target.checked)}
                        className="accent-cyan-500"
                      />
                      <span>d₃ (Å) · Order 3</span>
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      disabled={!props.useOrder3}
                      value={props.d3}
                      onChange={(e) => props.setD3(Math.max(0.1, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100 disabled:opacity-45"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mb-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={props.useOrder4}
                        onChange={(e) => props.setUseOrder4(e.target.checked)}
                        className="accent-cyan-500"
                      />
                      <span>d₄ (Å) · Order 4</span>
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      disabled={!props.useOrder4}
                      value={props.d4}
                      onChange={(e) => props.setD4(Math.max(0.1, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100 disabled:opacity-45"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    <span>Harmonic Table (L [nm], A₁, A₂, …)</span>
                    <span className="font-mono">CSV / Tab</span>
                  </div>
                  <textarea
                    rows={7}
                    value={props.inputData}
                    onChange={(e) => props.setInputData(e.target.value)}
                    spellCheck={false}
                    className="w-full px-2.5 py-2 text-[11px] font-mono tabular-nums leading-relaxed rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
            )}

            {/* MODE B: Direct Bragg Peaks -> Exact Voigt Fourier Synthesis */}
            {props.inputMode === 'direct_peaks' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Wavelength λ (Å)
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={props.wavelength}
                      onChange={(e) => props.setWavelength(Math.max(0.1, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Inst. FWHM (°)
                    </label>
                    <input
                      type="number"
                      step="0.005"
                      value={props.instFwhm}
                      onChange={(e) => props.setInstFwhm(Math.max(0.01, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Order 1 */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400">
                    Order 1 Reflection (hkl)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">2θ₁ (°)</label>
                      <input
                        type="number"
                        step="0.05"
                        value={props.peak1Pos}
                        onChange={(e) => props.setPeak1Pos(Number(e.target.value))}
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">FWHM₁ (°)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={props.peak1Fwhm}
                        onChange={(e) => props.setPeak1Fwhm(Math.max(0.05, Number(e.target.value)))}
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">η₁ (Lorentz)</label>
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        max="1"
                        value={props.peak1Eta}
                        onChange={(e) => props.setPeak1Eta(Math.max(0, Math.min(1, Number(e.target.value))))}
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Order 2 */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    Order 2 Reflection (2h 2k 2l)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">2θ₂ (°)</label>
                      <input
                        type="number"
                        step="0.05"
                        value={props.peak2Pos}
                        onChange={(e) => props.setPeak2Pos(Number(e.target.value))}
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">FWHM₂ (°)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={props.peak2Fwhm}
                        onChange={(e) => props.setPeak2Fwhm(Math.max(0.05, Number(e.target.value)))}
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">η₂ (Lorentz)</label>
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        max="1"
                        value={props.peak2Eta}
                        onChange={(e) => props.setPeak2Eta(Math.max(0, Math.min(1, Number(e.target.value))))}
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Optional Order 3 */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <label className="flex items-center gap-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={props.usePeak3}
                      onChange={(e) => props.setUsePeak3(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>Include Order 3 (3h 3k 3l)</span>
                  </label>
                  {props.usePeak3 && (
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="number"
                        step="0.05"
                        value={props.peak3Pos}
                        onChange={(e) => props.setPeak3Pos(Number(e.target.value))}
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={props.peak3Fwhm}
                        onChange={(e) => props.setPeak3Fwhm(Math.max(0.05, Number(e.target.value)))}
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                      />
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        max="1"
                        value={props.peak3Eta}
                        onChange={(e) => props.setPeak3Eta(Math.max(0, Math.min(1, Number(e.target.value))))}
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  )}
                </div>

                {/* Hook-effect simulator slider */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-slate-500 dark:text-slate-400">Simulated Hook Truncation</span>
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {(props.hookSimStrength * 100).toFixed(0)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.14}
                    step={0.01}
                    value={props.hookSimStrength}
                    onChange={(e) => props.setHookSimStrength(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  />
                </div>
              </div>
            )}

            {/* MODE C: Raw XRD Scan -> Exact Filon DFT + Complex Stokes Deconvolution */}
            {props.inputMode === 'profile_dft' && (
              <div className="space-y-2.5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Paste raw <code className="font-mono">2θ, Intensity</code> scans. The solver runs exact piecewise-linear Filon oscillatory DFT in <code className="font-mono">s = 2sinθ/λ</code> and complex Stokes division against the instrumental standard.
                </p>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Order 1 Scan (2θ, I)
                  </label>
                  <textarea
                    rows={3}
                    value={dftScan1}
                    onChange={(e) => setDftScan1(e.target.value)}
                    spellCheck={false}
                    className="w-full px-2 py-1.5 text-[11px] font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Order 2 Scan (2θ, I)
                  </label>
                  <textarea
                    rows={3}
                    value={dftScan2}
                    onChange={(e) => setDftScan2(e.target.value)}
                    spellCheck={false}
                    className="w-full px-2 py-1.5 text-[11px] font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Instrumental Standard (LaB₆ / Si, optional)
                  </label>
                  <textarea
                    rows={2}
                    value={dftInstScan}
                    onChange={(e) => setDftInstScan(e.target.value)}
                    spellCheck={false}
                    className="w-full px-2 py-1.5 text-[11px] font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleRunDFT}
                  className="w-full py-2 px-3 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Compute Filon DFT & Complex Stokes</span>
                </button>
                {dftStatus && (
                  <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded px-2.5 py-1.5">
                    {dftStatus}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Numerical Solver, Hook Effect & Stokes Corrections */}
      <div>
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'solver' ? 'input' : 'solver')}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900/50 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Sliders className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Deconvolution & Hook Correction</span>
          </span>
          {openSection === 'solver' ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </button>

        {openSection === 'solver' && (
          <div className="px-4 pb-4 space-y-3">
            {/* WLS vs OLS toggle */}
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                ln A vs s² Regression Weighting
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#070B14] rounded-md border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => props.setUseWeightedWLS(true)}
                  className={`py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                    props.useWeightedWLS
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  WLS (w = A²)
                </button>
                <button
                  type="button"
                  onClick={() => props.setUseWeightedWLS(false)}
                  className={`py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                    !props.useWeightedWLS
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Ordinary OLS
                </button>
              </div>
            </div>

            {/* Hook effect mode */}
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                Hook-Effect Correction
              </label>
              <select
                value={props.hookMode}
                onChange={(e) => props.setHookMode(e.target.value as any)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
              >
                <option value="linear_tangent">Linear Tangent Extrapolation</option>
                <option value="polynomial">Monotonic Envelope</option>
                <option value="spline_regularization">Spline Regularization</option>
                <option value="none">None (Raw Fourier)</option>
              </select>
            </div>

            {/* Hook fit window */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Tangent L_min (nm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="Auto"
                  value={props.hookMinL ?? ''}
                  onChange={(e) => props.setHookMinL(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Tangent L_max (nm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="Auto"
                  value={props.hookMaxL ?? ''}
                  onChange={(e) => props.setHookMaxL(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Instrumental & Background */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Instrumental Model
                </label>
                <select
                  value={props.instCorrection}
                  onChange={(e) => props.setInstCorrection(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                >
                  <option value="Stokes">Stokes Voigt</option>
                  <option value="Voigt">Voigt Reciprocal</option>
                  <option value="None">None (Pre-deconv.)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Inst. Factor β*
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  max="0.05"
                  disabled={props.instCorrection === 'None'}
                  value={props.instFactor}
                  onChange={(e) => props.setInstFactor(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100 disabled:opacity-45"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Background Model
                </label>
                <select
                  value={props.bgModel}
                  onChange={(e) => props.setBgModel(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                >
                  <option value="Linear">Linear</option>
                  <option value="Spline">Decay Spline</option>
                  <option value="None">None</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Domain Geometry K
                </label>
                <select
                  value={props.shapeFactor}
                  onChange={(e) => props.setShapeFactor(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                >
                  <option value={1.0}>1.00 (Column ⟨D⟩_A)</option>
                  <option value={1.5}>1.50 (Sphere 3/2)</option>
                  <option value={1.333}>1.33 (Cube 4/3)</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Dislocation Physics & Ungar Contrast Calculator */}
      <div>
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'dislocation' ? 'input' : 'dislocation')}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900/50 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Waves className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Wilkens & Elastic Constants</span>
          </span>
          {openSection === 'dislocation' ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </button>

        {openSection === 'dislocation' && (
          <div className="px-4 pb-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Burgers Vector b (nm)
                </label>
                <input
                  type="number"
                  step="0.005"
                  value={props.burgersNm}
                  onChange={(e) => props.setBurgersNm(Math.max(0.05, Number(e.target.value)))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Contrast Factor C̄_hkl
                </label>
                <input
                  type="number"
                  step="0.005"
                  value={props.contrastC}
                  onChange={(e) => props.setContrastC(Math.max(0.04, Math.min(0.65, Number(e.target.value))))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Young's Modulus E (GPa)
                </label>
                <input
                  type="number"
                  step="1"
                  value={props.youngsGPa}
                  onChange={(e) => props.setYoungsGPa(Math.max(10, Number(e.target.value)))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Density ρ_mat (g/cm³)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={props.densityGcm3}
                  onChange={(e) => props.setDensityGcm3(Math.max(0.5, Number(e.target.value)))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Inline Ungar Contrast Factor Calculator */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowUngarCalc(!showUngarCalc)}
                className="text-xs font-medium text-cyan-700 dark:text-cyan-400 hover:underline flex items-center gap-1.5 cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>{showUngarCalc ? 'Hide Ungár C̄_hkl Calculator' : 'Compute C̄_hkl from Elastic Tensor (Ungár)'}</span>
              </button>

              {showUngarCalc && (
                <div className="mt-2.5 p-2.5 rounded-md bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[10px] text-slate-500">h</label>
                      <input type="number" value={ungarH} onChange={(e) => setUngarH(Number(e.target.value))} className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F19]" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">k</label>
                      <input type="number" value={ungarK} onChange={(e) => setUngarK(Number(e.target.value))} className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F19]" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">l</label>
                      <input type="number" value={ungarL} onChange={(e) => setUngarL(Number(e.target.value))} className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F19]" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[10px] text-slate-500">C₁₁ (GPa)</label>
                      <input type="number" value={c11} onChange={(e) => setC11(Number(e.target.value))} className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F19]" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">C₁₂ (GPa)</label>
                      <input type="number" value={c12} onChange={(e) => setC12(Number(e.target.value))} className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F19]" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">C₄₄ (GPa)</label>
                      <input type="number" value={c44} onChange={(e) => setC44(Number(e.target.value))} className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F19]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-500 mb-0.5">
                      <span>Screw (0%) ↔ Edge (100%)</span>
                      <span className="font-mono tabular-nums">{Math.round(edgeFrac * 100)}% edge</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={edgeFrac}
                      onChange={(e) => setEdgeFrac(Number(e.target.value))}
                      className="w-full h-1.5 accent-cyan-500 cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800 text-[11px] font-mono tabular-nums">
                    <span className="text-slate-600 dark:text-slate-300">
                      A_i={ungarResult.anisotropyAi.toFixed(2)} · H²={ungarResult.H2.toFixed(3)} · <strong>C̄={ungarResult.C_hkl.toFixed(3)}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => props.setContrastC(Number(ungarResult.C_hkl.toFixed(3)))}
                      className="px-2 py-0.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-sans font-semibold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
