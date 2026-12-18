import React, { useState } from 'react';
import { Sliders, Table2, Layers, RotateCcw, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { IBRegressionMethodKey } from '../../types';
import {
  IBDecouplingMethodKey,
  IBSeparationMethodKey,
  IB_PHI_CAUCHY,
  IB_PHI_GAUSS,
  computeLangfordVoigtBreadth
} from '../../utils/physics';

export interface IBSpecimenPreset {
  id: string;
  label: string;
  formula: string;
  system: string;
  desc: string;
  youngsModulus: number;
  density: number;
  burgersVectorNm: number;
  data: string;
}

export interface IBControlConsoleProps {
  presets: IBSpecimenPreset[];
  activePresetId: string;
  onSelectPreset: (preset: IBSpecimenPreset) => void;
  onReset: () => void;

  // Source & Peak CSV
  wavelength: number;
  setWavelength: (v: number) => void;
  inputData: string;
  setInputData: (v: string) => void;
  onGenerateSyntheticPeaks: (targetDvNm: number, targetStrainPct: number) => void;

  // Separation, Regression & Instrumental Deconvolution
  separationMethod: IBSeparationMethodKey;
  setSeparationMethod: (v: IBSeparationMethodKey) => void;
  regressionMethod: IBRegressionMethodKey;
  setRegressionMethod: (v: IBRegressionMethodKey) => void;
  decouplingMethod: IBDecouplingMethodKey;
  setDecouplingMethod: (v: IBDecouplingMethodKey) => void;
  instrumentalMode: 'constant' | 'caglioti';
  setInstrumentalMode: (v: 'constant' | 'caglioti') => void;
  instBetaIB: number;
  setInstBetaIB: (v: number) => void;
  cagliotiU: number;
  setCagliotiU: (v: number) => void;
  cagliotiV: number;
  setCagliotiV: (v: number) => void;
  cagliotiW: number;
  setCagliotiW: (v: number) => void;
  constantK: number;
  setConstantK: (v: number) => void;
  voigtShapePhi: number;
  setVoigtShapePhi: (v: number) => void;
  instVoigtPhi: number;
  setInstVoigtPhi: (v: number) => void;

  // Material continuum constants
  youngsModulusGPa: number;
  setYoungsModulusGPa: (v: number) => void;
  materialDensityGcm3: number;
  setMaterialDensityGcm3: (v: number) => void;
  burgersVectorNm: number;
  setBurgersVectorNm: (v: number) => void;
}

const ANODE_OPTIONS = [
  { label: 'Cu Kα₁', wl: 1.5406 },
  { label: 'Mo Kα₁', wl: 0.7093 },
  { label: 'Co Kα₁', wl: 1.7890 },
  { label: 'Fe Kα₁', wl: 1.9360 }
];

export const IBControlConsole: React.FC<IBControlConsoleProps> = (props) => {
  const [openSection, setOpenSection] = useState<'data' | 'model' | 'elastic'>('data');
  const [showSynthBox, setShowSynthBox] = useState(false);
  const [synthSize, setSynthSize] = useState(32);
  const [synthStrain, setSynthStrain] = useState(0.18);

  return (
    <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
      {/* 1. Reference Specimens */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Reference Standards
          </span>
          <button
            type="button"
            onClick={props.onReset}
            className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 flex items-center gap-1 cursor-pointer transition-colors"
            title="Reset parameters to Silicon NIST 640f default"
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
                onClick={() => props.onSelectPreset(p)}
                className={`text-left px-2.5 py-2 rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-50 dark:bg-cyan-950/35 border-cyan-500/70 text-slate-900 dark:text-white'
                    : 'bg-slate-50/70 dark:bg-[#0E1424] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold truncate">{p.label}</div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {p.formula} · {p.system}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Reflection Data & Wavelength */}
      <div>
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'data' ? 'model' : 'data')}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900/50 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Table2 className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>Peak Inputs & X-Ray Source</span>
          </span>
          {openSection === 'data' ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </button>

        {openSection === 'data' && (
          <div className="px-4 pb-4 space-y-3">
            {/* Wavelength quick select + numeric input */}
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                <span>Wavelength λ (Å)</span>
                <div className="flex items-center gap-1">
                  {ANODE_OPTIONS.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      onClick={() => props.setWavelength(a.wl)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono cursor-pointer transition-colors ${
                        Math.abs(props.wavelength - a.wl) < 0.002
                          ? 'bg-cyan-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {a.label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                step="0.0001"
                value={props.wavelength}
                onChange={(e) => props.setWavelength(Math.max(0.1, Number(e.target.value)))}
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
              />
            </div>

            {/* Peak CSV box */}
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                <span>2θ (°), Area, I_max, h k l</span>
                <button
                  type="button"
                  onClick={() => setShowSynthBox(!showSynthBox)}
                  className="text-cyan-700 dark:text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Synthesize</span>
                </button>
              </div>

              {showSynthBox && (
                <div className="mb-2 p-2.5 rounded-md bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Target D_V (nm)</label>
                      <input
                        type="number"
                        step="1"
                        min="3"
                        max="300"
                        value={synthSize}
                        onChange={(e) => setSynthSize(Number(e.target.value))}
                        className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F19]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Target ε (%)</label>
                      <input
                        type="number"
                        step="0.02"
                        min="0"
                        max="1.5"
                        value={synthStrain}
                        onChange={(e) => setSynthStrain(Number(e.target.value))}
                        className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F19]"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      props.onGenerateSyntheticPeaks(synthSize, synthStrain);
                      setShowSynthBox(false);
                    }}
                    className="w-full py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium cursor-pointer"
                  >
                    Generate Exact Voigt Peaks
                  </button>
                </div>
              )}

              <textarea
                rows={6}
                value={props.inputData}
                onChange={(e) => props.setInputData(e.target.value)}
                spellCheck={false}
                className="w-full px-2.5 py-2 text-[11px] font-mono tabular-nums leading-relaxed rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* 3. Separation Model, Regression & Instrumental Deconvolution */}
      <div>
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'model' ? 'data' : 'model')}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900/50 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Sliders className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Separation & Voigt Optics</span>
          </span>
          {openSection === 'model' ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </button>

        {openSection === 'model' && (
          <div className="px-4 pb-4 space-y-3">
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                Size–Strain Separation Model
              </label>
              <select
                value={props.separationMethod}
                onChange={(e) => props.setSeparationMethod(e.target.value as IBSeparationMethodKey)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
              >
                <option value="udm">UDM — Uniform Deformation</option>
                <option value="usdm">USDM — Uniform Stress (E_hkl)</option>
                <option value="udedm">UDEDM — Uniform Energy Density</option>
                <option value="ssp">SSP — Size–Strain Plot</option>
                <option value="hw">Halder–Wagner Parabolic</option>
                <option value="mwh">Modified W–H (Ungár mWH)</option>
                <option value="gwh">Gaussian Quadrature W–H</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Regression Estimator
                </label>
                <select
                  value={props.regressionMethod}
                  onChange={(e) => props.setRegressionMethod(e.target.value as IBRegressionMethodKey)}
                  className="w-full px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                >
                  <option value="wls_jacobian">WLS Jacobian</option>
                  <option value="exact_voigt_nls">Exact Voigt NLS</option>
                  <option value="robust_huber">Huber Robust</option>
                  <option value="ols">Ordinary OLS</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Inst. Deconvolution
                </label>
                <select
                  value={props.decouplingMethod}
                  onChange={(e) => props.setDecouplingMethod(e.target.value as IBDecouplingMethodKey)}
                  className="w-full px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                >
                  <option value="voigt_exact">Exact Voigt (Faddeeva)</option>
                  <option value="hw_voigt">Halder–Wagner Parabolic</option>
                  <option value="squared">Gaussian Quadrature</option>
                  <option value="linear">Cauchy Linear</option>
                  <option value="none">None (Raw β_obs)</option>
                </select>
              </div>
            </div>

            {/* Instrumental broadening: Constant vs Caglioti */}
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                <span>Instrumental Broadening</span>
                <div className="flex gap-1">
                  {(['constant', 'caglioti'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => props.setInstrumentalMode(mode)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono cursor-pointer ${
                        props.instrumentalMode === mode
                          ? 'bg-slate-900 dark:bg-cyan-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {mode === 'constant' ? 'Const' : 'Caglioti'}
                    </button>
                  ))}
                </div>
              </div>

              {props.instrumentalMode === 'constant' ? (
                <input
                  type="number"
                  step="0.005"
                  min="0"
                  value={props.instBetaIB}
                  onChange={(e) => props.setInstBetaIB(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100"
                />
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <label className="block text-[10px] text-slate-500">U</label>
                    <input type="number" step="0.001" value={props.cagliotiU} onChange={(e) => props.setCagliotiU(Number(e.target.value))} className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14]" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">V</label>
                    <input type="number" step="0.001" value={props.cagliotiV} onChange={(e) => props.setCagliotiV(Number(e.target.value))} className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14]" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">W</label>
                    <input type="number" step="0.001" value={props.cagliotiW} onChange={(e) => props.setCagliotiW(Number(e.target.value))} className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14]" />
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Shape K</label>
                <input
                  type="number"
                  step="0.01"
                  value={props.constantK}
                  onChange={(e) => props.setConstantK(Math.max(0.5, Number(e.target.value)))}
                  className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14]"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Sample φ</label>
                <input
                  type="number"
                  step="0.01"
                  min={Number(IB_PHI_CAUCHY.toFixed(3))}
                  max={Number(IB_PHI_GAUSS.toFixed(3))}
                  value={props.voigtShapePhi}
                  onChange={(e) => props.setVoigtShapePhi(Number(e.target.value))}
                  className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14]"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Inst. φ_i</label>
                <input
                  type="number"
                  step="0.01"
                  min={Number(IB_PHI_CAUCHY.toFixed(3))}
                  max={Number(IB_PHI_GAUSS.toFixed(3))}
                  value={props.instVoigtPhi}
                  onChange={(e) => props.setInstVoigtPhi(Number(e.target.value))}
                  className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14]"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Elastic & Dislocation Continuum Constants */}
      <div>
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'elastic' ? 'data' : 'elastic')}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900/50 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Elastic & Continuum Constants</span>
          </span>
          {openSection === 'elastic' ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </button>

        {openSection === 'elastic' && (
          <div className="px-4 pb-4 grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] text-slate-500 mb-0.5">Young's E (GPa)</label>
              <input
                type="number"
                step="1"
                value={props.youngsModulusGPa}
                onChange={(e) => props.setYoungsModulusGPa(Math.max(10, Number(e.target.value)))}
                className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-0.5">Density (g/cm³)</label>
              <input
                type="number"
                step="0.05"
                value={props.materialDensityGcm3}
                onChange={(e) => props.setMaterialDensityGcm3(Math.max(0.5, Number(e.target.value)))}
                className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 mb-0.5">Burgers b (nm)</label>
              <input
                type="number"
                step="0.005"
                value={props.burgersVectorNm}
                onChange={(e) => props.setBurgersVectorNm(Math.max(0.05, Number(e.target.value)))}
                className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Re-export helper for synthetic generation
export { computeLangfordVoigtBreadth };
