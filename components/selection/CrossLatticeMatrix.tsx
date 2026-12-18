import React from 'react';
import type { CrystalSystem, SelectionRuleResult } from '../../types';
import { validateSelectionRule } from '../../utils/physics';
import {
  computeExactDSpacing,
  computeStructureFactor,
  computeTwoThetaDeg,
  type GeneralLatticeParams,
} from './selectionRulesPhysics';

interface CrossLatticeMatrixProps {
  results: SelectionRuleResult[];
  activeSystem: CrystalSystem;
  latticeParams: GeneralLatticeParams;
  wavelength: number;
  onSelectProbeHkl: (h: number, k: number, l: number) => void;
}

const COMPARE_SYSTEMS: {
  sys: CrystalSystem;
  label: string;
  pearson: string;
  rule: string;
}[] = [
  { sys: 'SC', label: 'Simple Cubic', pearson: 'cP', rule: 'All allowed' },
  { sys: 'BCC', label: 'BCC / I-cent.', pearson: 'cI / tI / oI', rule: 'h+k+l = 2n' },
  { sys: 'FCC', label: 'FCC / F-cent.', pearson: 'cF / oF', rule: 'Unmixed' },
  { sys: 'Diamond', label: 'Diamond', pearson: 'Fd-3m', rule: 'Unmixed, 4n' },
  { sys: 'Hexagonal', label: 'HCP', pearson: 'P6₃/mmc', rule: '¬(l odd ∧ h+2k=3n)' },
  { sys: 'Rhombohedral', label: 'Rhomb (R)', pearson: 'hR centering', rule: '−h+k+l = 3n' },
  { sys: 'Orthorhombic_C', label: 'C-centered', pearson: 'oC / mC', rule: 'h+k = 2n' },
];

export const CrossLatticeMatrix: React.FC<CrossLatticeMatrixProps> = ({
  results,
  activeSystem,
  latticeParams,
  wavelength,
  onSelectProbeHkl,
}) => {
  return (
    <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Cross-Lattice Extinction Comparison
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Exact geometric |F|/f across Bravais centerings. d and 2θ are computed for the active {activeSystem} cell (λ = {wavelength.toFixed(4)} Å).
          </p>
        </div>
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
          {results.length} reflections
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] text-[11px] font-mono text-slate-600 dark:text-slate-400">
              <th className="px-3 py-2.5 font-semibold whitespace-nowrap">(h k l)</th>
              <th className="px-2.5 py-2.5 font-semibold text-right whitespace-nowrap" title="Valid ratio key for cubic systems only">
                N = h²+k²+l²
              </th>
              <th className="px-2.5 py-2.5 font-semibold text-right whitespace-nowrap">d (Å)</th>
              <th className="px-2.5 py-2.5 font-semibold text-right whitespace-nowrap">2θ (°)</th>
              {COMPARE_SYSTEMS.map((col) => {
                const isActive =
                  col.sys === activeSystem ||
                  (col.sys === 'BCC' && (activeSystem === 'Tetragonal_I' || activeSystem === 'Orthorhombic_I')) ||
                  (col.sys === 'FCC' && activeSystem === 'Orthorhombic_F') ||
                  (col.sys === 'Orthorhombic_C' && activeSystem === 'Monoclinic_C');
                return (
                  <th
                    key={col.sys}
                    className={`px-2.5 py-2.5 text-center whitespace-nowrap ${
                      isActive
                        ? 'text-sky-700 dark:text-sky-300 bg-sky-500/10'
                        : ''
                    }`}
                  >
                    <div className="font-semibold">{col.label}</div>
                    <div className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
                      {col.rule}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs font-mono tabular-nums">
            {results.map((res, idx) => {
              const [h, k, l] = res.hkl;
              const nCubic = h * h + k * k + l * l;
              const dVal = computeExactDSpacing(h, k, l, latticeParams);
              const twoTheta = computeTwoThetaDeg(dVal, wavelength);

              return (
                <tr
                  key={`${h}_${k}_${l}_${idx}`}
                  onClick={() => onSelectProbeHkl(h, k, l)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    ({h} {k} {l})
                  </td>
                  <td className="px-2.5 py-2 text-right text-slate-500 dark:text-slate-400">
                    {nCubic}
                  </td>
                  <td className="px-2.5 py-2 text-right text-slate-700 dark:text-slate-300">
                    {dVal > 0 ? dVal.toFixed(3) : '—'}
                  </td>
                  <td className="px-2.5 py-2 text-right text-sky-700 dark:text-sky-300">
                    {twoTheta !== null ? twoTheta.toFixed(2) : '—'}
                  </td>
                  {COMPARE_SYSTEMS.map((col) => {
                    const check = validateSelectionRule(col.sys, res.hkl);
                    const sf = computeStructureFactor(col.sys, h, k, l);
                    const allowed = check.status === 'Allowed';
                    const isActive =
                      col.sys === activeSystem ||
                      (col.sys === 'BCC' && (activeSystem === 'Tetragonal_I' || activeSystem === 'Orthorhombic_I')) ||
                      (col.sys === 'FCC' && activeSystem === 'Orthorhombic_F') ||
                      (col.sys === 'Orthorhombic_C' && activeSystem === 'Monoclinic_C');
                    return (
                      <td
                        key={col.sys}
                        className={`px-2.5 py-2 text-center whitespace-nowrap ${
                          isActive ? 'bg-sky-500/5' : ''
                        }`}
                        title={check.reason}
                      >
                        {allowed ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            {sf.symbolic}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span>
          Note: h²+k²+l² is a spacing key for cubic lattices only. Rhombohedral column shows R-centering (−h+k+l = 3n); R-3c additionally extinguishes h0l (l odd) and 00l (l ≠ 6n).
        </span>
        <span>Click any row to probe in 3D &amp; Argand views.</span>
      </div>
    </div>
  );
};
