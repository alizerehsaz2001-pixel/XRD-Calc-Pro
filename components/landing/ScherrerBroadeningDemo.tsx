import React, { useState, useMemo } from 'react';
import { Microscope, ArrowRight } from 'lucide-react';
import { AppSection } from '../../types';
import { RealSpaceCrystalliteHabitSVG, CrystalFacetDivider } from './WelcomePageGraphics';

interface ScherrerBroadeningDemoProps {
  onLaunchScherrer: (target: AppSection) => void;
}

export const ScherrerBroadeningDemo: React.FC<ScherrerBroadeningDemoProps> = ({ onLaunchScherrer }) => {
  const [crystalliteSizeNm, setCrystalliteSizeNm] = useState<number>(18);
  const [shapeFactorK, setShapeFactorK] = useState<number>(0.94);
  const [braggAngle2Theta, setBraggAngle2Theta] = useState<number>(28.44);
  const [instFwhmDeg, setInstFwhmDeg] = useState<number>(0.075);

  const wavelengthNm = 0.15406; // Cu Kα1

  const metrics = useMemo(() => {
    const thetaRad = (braggAngle2Theta / 2) * (Math.PI / 180);
    const cosTheta = Math.cos(thetaRad);
    const sinTheta = Math.sin(thetaRad);

    const betaStructRad = (shapeFactorK * wavelengthNm) / (crystalliteSizeNm * Math.max(0.1, cosTheta));
    const betaStructDeg = betaStructRad * (180 / Math.PI);
    const betaObsDeg = Math.sqrt(Math.pow(betaStructDeg, 2) + Math.pow(instFwhmDeg, 2));
    const dSpacingAngstrom = (wavelengthNm * 10) / (2 * Math.max(0.05, sinTheta));
    const unitCellsAcross = Math.round(crystalliteSizeNm / 0.543);

    return {
      betaStructDeg,
      betaObsDeg,
      betaStructMrad: betaStructRad * 1000,
      dSpacingAngstrom,
      unitCellsAcross,
      instFractionPct: (Math.pow(instFwhmDeg, 2) / Math.pow(betaObsDeg, 2)) * 100,
    };
  }, [crystalliteSizeNm, shapeFactorK, braggAngle2Theta, instFwhmDeg]);

  const { obsPath, obsArea, instPath } = useMemo(() => {
    const width = 560;
    const height = 210;
    const steps = 200;
    const windowDeg = 3.2;
    const obsPts: string[] = [];
    const instPts: string[] = [];

    const peakScale = Math.min(1, Math.max(0.28, Math.pow(18 / crystalliteSizeNm, -0.32)));

    for (let i = 0; i <= steps; i++) {
      const dx = (i / steps - 0.5) * windowDeg;

      const gammaObs = Math.max(0.04, metrics.betaObsDeg);
      const gObs = Math.exp(-2.772588 * Math.pow(dx / gammaObs, 2));
      const lObs = 1 / (1 + 4 * Math.pow(dx / gammaObs, 2));
      const yObsVal = peakScale * (0.55 * gObs + 0.45 * lObs);

      const gammaInst = Math.max(0.035, instFwhmDeg);
      const gInst = Math.exp(-2.772588 * Math.pow(dx / gammaInst, 2));
      const yInstVal = 0.92 * gInst;

      const x = (i / steps) * width;
      const yObs = height - 18 - yObsVal * (height - 42);
      const yInst = height - 18 - yInstVal * (height - 42);

      obsPts.push(`${x.toFixed(1)},${yObs.toFixed(1)}`);
      instPts.push(`${x.toFixed(1)},${yInst.toFixed(1)}`);
    }

    const line = `M ${obsPts.join(' L ')}`;
    return {
      obsPath: line,
      obsArea: `${line} L ${width},${height - 18} L 0,${height - 18} Z`,
      instPath: `M ${instPts.join(' L ')}`,
    };
  }, [crystalliteSizeNm, metrics.betaObsDeg, instFwhmDeg]);

  const habitName =
    shapeFactorK >= 0.98
      ? 'Octahedral {111}'
      : shapeFactorK >= 0.92
      ? 'Cubic {100}'
      : 'Truncated Spherical';

  return (
    <section className="py-18 px-4 sm:px-6 lg:px-8 relative z-10">
      <CrystalFacetDivider label="Scherrer Coherent Domain Optics" />

      <div className="max-w-7xl mx-auto mt-12">
        <div className="crystal-surface rounded-sm overflow-hidden">
          <div className="crystal-refraction-line w-full" />

          {/* Top Instrument Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 bg-[#050914]/90 border-b border-sky-400/15">
            <div className="flex items-center gap-2.5">
              <Microscope className="w-4 h-4 text-cyan-300" />
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-sky-100">
                Interactive Scherrer Coherent Domain &amp; Instrumental Deconvolution
              </span>
            </div>
            <div className="text-xs font-mono text-cyan-300 tabular-nums">
              D = Kλ / (β_struct · cosθ) &nbsp;·&nbsp; β_struct = √(β_obs² − β_inst²)
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Column: Controls & Physical Readouts */}
            <div className="lg:col-span-5 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-sky-400/15 flex flex-col justify-between space-y-6">
              <div>
                <h3 className="text-xl font-bold text-white mb-2">
                  Finite Lattice Coherence vs. Reciprocal Broadening
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-6">
                  As coherent domain size <span className="font-mono text-sky-100">D</span> contracts below 100 nm,
                  incomplete destructive interference near the Bragg angle broadens the diffraction profile. Adjust the
                  parameters below to inspect structural vs. Caglioti instrumental breadth.
                </p>

                {/* Sliders */}
                <div className="space-y-4 bg-[#040812]/90 border border-sky-400/15 p-4 rounded-sm">
                  {/* Domain Size D */}
                  <div>
                    <div className="flex justify-between items-center text-xs font-mono mb-1.5">
                      <span className="text-slate-400 uppercase">Coherent Domain Size (D)</span>
                      <span className="text-cyan-300 font-bold tabular-nums">
                        {crystalliteSizeNm} nm ({metrics.unitCellsAcross} unit cells)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={90}
                      step={1}
                      value={crystalliteSizeNm}
                      onChange={(e) => setCrystalliteSizeNm(Number(e.target.value))}
                      aria-label="Coherent Domain Size D in nm"
                      className="w-full accent-cyan-400 h-1.5 bg-slate-800 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                      <span>3 nm (Quantum Dot)</span>
                      <span>35 nm (Nanocrystal)</span>
                      <span>90 nm (Bulk Limit)</span>
                    </div>
                  </div>

                  {/* Bragg Angle 2Theta */}
                  <div>
                    <div className="flex justify-between items-center text-xs font-mono mb-1.5">
                      <span className="text-slate-400 uppercase">Centroid Angle (2θ₀)</span>
                      <span className="text-sky-200 font-bold tabular-nums">
                        {braggAngle2Theta.toFixed(2)}° (d = {metrics.dSpacingAngstrom.toFixed(3)} Å)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={110}
                      step={0.5}
                      value={braggAngle2Theta}
                      onChange={(e) => setBraggAngle2Theta(Number(e.target.value))}
                      aria-label="Centroid Bragg Angle 2-Theta"
                      className="w-full accent-sky-400 h-1.5 bg-slate-800 cursor-pointer"
                    />
                  </div>

                  {/* Shape Factor K & Instrumental FWHM */}
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-sky-400/15">
                    <div>
                      <span className="block text-[10px] font-mono uppercase text-slate-500 mb-1">
                        Crystal Habit Factor K
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { k: 0.89, label: '0.89 Sph' },
                          { k: 0.94, label: '0.94 Cub' },
                          { k: 1.0, label: '1.00 Oct' },
                        ].map((item) => (
                          <button
                            key={item.k}
                            type="button"
                            onClick={() => setShapeFactorK(item.k)}
                            className={`py-1 text-[10px] font-mono font-bold rounded-sm border transition-colors cursor-pointer ${
                              shapeFactorK === item.k
                                ? 'bg-cyan-500/15 text-cyan-200 border-cyan-400/60'
                                : 'bg-[#080d1a] text-slate-400 border-slate-800 hover:text-white'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] font-mono text-slate-500 mb-1">
                        <span>β_inst (SRM)</span>
                        <span className="text-amber-300 tabular-nums">{instFwhmDeg.toFixed(3)}°</span>
                      </div>
                      <input
                        type="range"
                        min={0.03}
                        max={0.22}
                        step={0.005}
                        value={instFwhmDeg}
                        onChange={(e) => setInstFwhmDeg(Number(e.target.value))}
                        aria-label="Instrumental FWHM in degrees"
                        className="w-full accent-amber-400 h-1.5 bg-slate-800 cursor-pointer mt-1.5"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 3-Column Telemetry Strip */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-3 bg-[#040812]/90 border border-sky-400/15 rounded-sm">
                  <div className="text-[10px] font-mono text-slate-500 uppercase">β_struct (Pure)</div>
                  <div className="text-sm font-mono font-bold text-cyan-300 tabular-nums mt-0.5">
                    {metrics.betaStructDeg.toFixed(3)}°
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 tabular-nums">
                    {metrics.betaStructMrad.toFixed(2)} mrad
                  </div>
                </div>
                <div className="p-3 bg-[#040812]/90 border border-sky-400/15 rounded-sm">
                  <div className="text-[10px] font-mono text-slate-500 uppercase">β_obs (Total)</div>
                  <div className="text-sm font-mono font-bold text-sky-50 tabular-nums mt-0.5">
                    {metrics.betaObsDeg.toFixed(3)}°
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 tabular-nums">
                    Inst: {metrics.instFractionPct.toFixed(0)}% var
                  </div>
                </div>
                <div className="p-3 bg-[#040812]/90 border border-sky-400/15 rounded-sm">
                  <div className="text-[10px] font-mono text-slate-500 uppercase">cos(θ) Factor</div>
                  <div className="text-sm font-mono font-bold text-emerald-300 tabular-nums mt-0.5">
                    {Math.cos((braggAngle2Theta * Math.PI) / 360).toFixed(4)}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500">1/cosθ scaling</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onLaunchScherrer('scherrer')}
                  className="flex-1 py-2.5 px-4 crystal-cut-corner-sm bg-gradient-to-r from-cyan-400 to-sky-300 hover:from-cyan-300 hover:to-sky-200 text-slate-950 font-mono font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Open Scherrer Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchScherrer('warren')}
                  className="py-2.5 px-3.5 bg-[#050914] hover:bg-slate-900 text-slate-200 border border-sky-400/20 hover:border-sky-400/45 font-mono font-bold text-xs uppercase tracking-wider rounded-sm transition-colors cursor-pointer"
                >
                  Warren–Averbach
                </button>
              </div>
            </div>

            {/* Right Column: Dual-Curve Profile & Faceted Real-Space Crystallite Habit */}
            <div className="lg:col-span-7 p-6 sm:p-8 bg-[#050914]/70 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-sky-400/15">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                    Reciprocal-Space Line Profile I(Δ2θ)
                  </span>
                  <h4 className="text-sm font-mono font-bold text-sky-100">
                    Observed Nanocrystal Peak vs. NIST SRM Instrumental Resolution
                  </h4>
                </div>
                <div className="flex items-center gap-4 text-[11px] font-mono">
                  <span className="flex items-center gap-1.5 text-cyan-300">
                    <span className="w-3 h-0.5 bg-cyan-400 inline-block" /> β_obs = {metrics.betaObsDeg.toFixed(3)}°
                  </span>
                  <span className="flex items-center gap-1.5 text-amber-300">
                    <span className="w-3 h-0.5 bg-amber-400 inline-block border-b border-dashed" /> β_inst ={' '}
                    {instFwhmDeg.toFixed(3)}°
                  </span>
                </div>
              </div>

              {/* SVG Plot */}
              <div className="relative bg-[#040812] border border-sky-400/18 rounded-sm p-3 shadow-[inset_0_1px_0_rgba(224,242,254,0.08)]">
                <svg className="w-full h-56 overflow-visible" viewBox="0 0 560 210" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="scherrerObsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.38" />
                      <stop offset="60%" stopColor="#38BDF8" stopOpacity="0.1" />
                      <stop offset="100%" stopColor="#040812" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Grid Lines */}
                  <line x1="0" y1="192" x2="560" y2="192" stroke="#1E293B" strokeWidth="1" />
                  <line x1="280" y1="12" x2="280" y2="192" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />

                  {/* Observed Broadened Profile */}
                  <path d={obsArea} fill="url(#scherrerObsFill)" />
                  <path d={obsPath} fill="none" stroke="#67E8F9" strokeWidth="2.1" />

                  {/* Instrumental Resolution Baseline */}
                  <path d={instPath} fill="none" stroke="#F59E0B" strokeWidth="1.4" strokeDasharray="4 3" />

                  {/* Half-Maximum Caliper Indicators */}
                  {(() => {
                    const halfWidthPx = Math.min(250, Math.max(12, (metrics.betaObsDeg / 3.2) * 560 * 0.5));
                    const yHalf = 108;
                    return (
                      <g>
                        <line
                          x1={280 - halfWidthPx}
                          y1={yHalf}
                          x2={280 + halfWidthPx}
                          y2={yHalf}
                          stroke="#BAE6FD"
                          strokeWidth="1.5"
                        />
                        <line
                          x1={280 - halfWidthPx}
                          y1={yHalf - 6}
                          x2={280 - halfWidthPx}
                          y2={yHalf + 6}
                          stroke="#BAE6FD"
                          strokeWidth="1.5"
                        />
                        <line
                          x1={280 + halfWidthPx}
                          y1={yHalf - 6}
                          x2={280 + halfWidthPx}
                          y2={yHalf + 6}
                          stroke="#BAE6FD"
                          strokeWidth="1.5"
                        />
                        <rect
                          x={226}
                          y={yHalf - 22}
                          width={108}
                          height={16}
                          rx={2}
                          fill="#040812"
                          stroke="#38BDF8"
                          strokeWidth="1"
                        />
                        <text
                          x="280"
                          y={yHalf - 11}
                          textAnchor="middle"
                          fill="#E0F2FE"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="bold"
                        >
                          FWHM = {metrics.betaObsDeg.toFixed(3)}°
                        </text>
                      </g>
                    );
                  })()}
                </svg>

                <div className="flex justify-between text-[10px] font-mono text-slate-500 pt-2 border-t border-sky-400/12 tabular-nums">
                  <span>{(braggAngle2Theta - 1.6).toFixed(2)}°</span>
                  <span>{(braggAngle2Theta - 0.8).toFixed(2)}°</span>
                  <span className="text-cyan-300 font-bold">2θ₀ = {braggAngle2Theta.toFixed(2)}°</span>
                  <span>{(braggAngle2Theta + 0.8).toFixed(2)}°</span>
                  <span>{(braggAngle2Theta + 1.6).toFixed(2)}°</span>
                </div>
              </div>

              {/* Bottom Faceted Real-Space Coherent Crystallite Habit Indicator */}
              <div className="mt-4 p-3.5 crystal-facet-card rounded-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="relative z-10 flex items-center gap-3.5">
                  <RealSpaceCrystalliteHabitSVG sizeNm={crystalliteSizeNm} shapeFactorK={shapeFactorK} />
                  <div>
                    <div className="text-xs font-mono font-bold text-sky-100">
                      Real-Space Coherent Crystallite: D = {crystalliteSizeNm} nm · {habitName}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                      N ≈ {metrics.unitCellsAcross} Bragg lattice planes diffracting coherently in phase
                    </div>
                  </div>
                </div>
                <div className="relative z-10 text-right font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                  <div>
                    Regime:{' '}
                    <span className="text-sky-200">
                      {crystalliteSizeNm < 12 ? 'Quantum / Ultra-Fine' : crystalliteSizeNm < 45 ? 'Nanocrystalline' : 'Sub-Micron'}
                    </span>
                  </div>
                  <div className="text-emerald-300 mt-0.5">Scherrer Validity: Optimal (&lt;100 nm)</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
