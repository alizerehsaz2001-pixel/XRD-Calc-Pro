import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Play,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import {
  computeUnitCellVolume,
  useCustomMaterials,
} from './CustomMaterialContext';
import {
  FormattedFormula,
  MiniDiffractogramSparkline,
  UnitCellProjectionGraphic,
} from './CustomMaterialVisuals';

interface CustomMaterialSectionBarProps {
  activeModule: string;
}

const NON_ANALYSIS_MODULES = new Set(['settings', 'profile']);
const COMPACT_PREF_KEY = 'xrd_custom_material_card_compact_v1';

export const CustomMaterialSectionBar: React.FC<CustomMaterialSectionBarProps> = ({
  activeModule,
}) => {
  const {
    customMaterials,
    activeCustomMaterial,
    setActiveCustomMaterialId,
    applyToSection,
    openEditor,
    lastAppliedBanner,
  } = useCustomMaterials();

  const [isCompact, setIsCompact] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(COMPACT_PREF_KEY) === '1';
  });
  const [showDominantPlane, setShowDominantPlane] = useState<boolean>(true);

  const toggleCompact = () => {
    setIsCompact((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COMPACT_PREF_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const cellVolume = useMemo(
    () => (activeCustomMaterial ? computeUnitCellVolume(activeCustomMaterial.lattice) : 0),
    [activeCustomMaterial]
  );

  const strongestPeak = useMemo(() => {
    if (!activeCustomMaterial || activeCustomMaterial.peaks.length === 0) return null;
    return [...activeCustomMaterial.peaks].sort((a, b) => b.intensity - a.intensity)[0];
  }, [activeCustomMaterial]);

  const latticeSummary = useMemo(() => {
    if (!activeCustomMaterial) return '—';
    const { a, b, c } = activeCustomMaterial.lattice;
    if (activeCustomMaterial.crystalSystem === 'Cubic') {
      return `a = ${a.toFixed(3)}`;
    }
    if (
      activeCustomMaterial.crystalSystem === 'Tetragonal' ||
      activeCustomMaterial.crystalSystem === 'Hexagonal' ||
      activeCustomMaterial.crystalSystem === 'Trigonal'
    ) {
      return `${a.toFixed(2)} / ${c.toFixed(2)}`;
    }
    return `${a.toFixed(2)}·${b.toFixed(2)}·${c.toFixed(2)}`;
  }, [activeCustomMaterial]);

  if (NON_ANALYSIS_MODULES.has(activeModule)) return null;

  const isRecentlyApplied =
    lastAppliedBanner &&
    lastAppliedBanner.moduleId === activeModule &&
    Date.now() - lastAppliedBanner.ts < 4500;

  // Compact single-row mode when user collapses the graphics card
  if (isCompact) {
    return (
      <div className="mb-5 bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <FlaskConical size={15} className="text-cyan-600 dark:text-cyan-400" />
            <span className="text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
              Custom Material
            </span>
          </div>

          <select
            aria-label="Select user custom material"
            value={activeCustomMaterial?.id ?? ''}
            onChange={(e) => setActiveCustomMaterialId(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-cyan-500 max-w-[260px]"
          >
            {customMaterials.length === 0 && <option value="">No custom materials yet</option>}
            {customMaterials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.formula})
              </option>
            ))}
          </select>

          {activeCustomMaterial && (
            <div className="hidden xl:flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
              <span>{activeCustomMaterial.crystalSystem} ({activeCustomMaterial.centering})</span>
              <span aria-hidden="true">·</span>
              <span>{latticeSummary} Å</span>
              <span aria-hidden="true">·</span>
              <span>ρ = {activeCustomMaterial.density.toFixed(2)} g/cm³</span>
              <span aria-hidden="true">·</span>
              <span>{activeCustomMaterial.peaks.length} peaks</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isRecentlyApplied && (
            <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1 whitespace-nowrap">
              <Check size={13} /> Loaded {lastAppliedBanner.materialName}
            </span>
          )}

          {activeCustomMaterial && (
            <>
              <button
                type="button"
                onClick={() => applyToSection(activeCustomMaterial, activeModule)}
                className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play size={12} /> Apply to Analysis
              </button>
              <button
                type="button"
                onClick={() => openEditor('edit', activeModule, activeCustomMaterial)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-cyan-500 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal size={12} /> Customize
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => openEditor('create', activeModule, null)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus size={13} /> New Material
          </button>

          <button
            type="button"
            onClick={toggleCompact}
            aria-label="Expand custom material graphics card"
            title="Show specimen graphics card"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <ChevronDown size={14} />
          </button>
        </div>
      </div>
    );
  }

  // Empty specimen state
  if (!activeCustomMaterial) {
    return (
      <div className="mb-5 bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FlaskConical size={18} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Custom Material Specimen Library
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Define unit-cell parameters, Bravais centering, and diffraction peaks to inject directly into any analysis module.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openEditor('create', activeModule, null)}
          className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus size={14} /> Create Custom Material
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Custom Material Specimen Graphics Card"
      className="mb-5 bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        {/* ZONE 1: Optical 3D Isometric Unit-Cell Viewport */}
        <div className="lg:col-span-2 bg-[#070B14] relative flex flex-col items-center justify-between p-3 min-h-[132px]">
          <div className="w-full flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span className="truncate">{activeCustomMaterial.spaceGroup}</span>
            <button
              type="button"
              onClick={() => setShowDominantPlane((v) => !v)}
              title="Toggle dominant Bragg reflection plane overlay"
              className={`text-[10px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                showDominantPlane ? 'text-amber-400 hover:text-amber-300' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {strongestPeak ? `(${strongestPeak.h}${strongestPeak.k}${strongestPeak.l})` : 'Cell'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => openEditor('edit', activeModule, activeCustomMaterial)}
            title="Open 3D unit-cell inspector & editor"
            className="my-0.5 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-lg"
          >
            <UnitCellProjectionGraphic
              material={activeCustomMaterial}
              size={92}
              millerPlane={
                showDominantPlane && strongestPeak
                  ? { h: strongestPeak.h, k: strongestPeak.k, l: strongestPeak.l }
                  : null
              }
              className="transition-transform duration-200 group-hover:scale-105"
            />
          </button>

          <div className="w-full flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500">
            <span>{activeCustomMaterial.crystalSystem}</span>
            <span className="text-cyan-400">Bravais {activeCustomMaterial.centering}</span>
          </div>
        </div>

        {/* ZONE 2: Specimen Identity, Switcher & Quantitative Metrology Rail */}
        <div className="lg:col-span-6 p-4 flex flex-col justify-between gap-3.5 min-w-0">
          {/* Top Row: Switcher + Formula + Unboxed Crystallographic Metadata */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400 whitespace-nowrap">
                  Custom Specimen
                </span>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  /
                </span>
                <select
                  aria-label="Select user custom material"
                  value={activeCustomMaterial.id}
                  onChange={(e) => setActiveCustomMaterialId(e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-500 max-w-[240px] cursor-pointer"
                >
                  {customMaterials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>

                <FormattedFormula
                  formula={activeCustomMaterial.formula}
                  className="text-sm font-mono font-bold text-slate-900 dark:text-cyan-300 tracking-tight"
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span>{activeCustomMaterial.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  SG #{activeCustomMaterial.spaceGroupNumber} ({activeCustomMaterial.spaceGroup})
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Z = {activeCustomMaterial.zValue}</span>
                {strongestPeak && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Peak₁ {strongestPeak.twoTheta.toFixed(2)}°
                    </span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={toggleCompact}
              aria-label="Collapse custom material graphics card"
              title="Switch to compact single-line bar"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <ChevronUp size={14} />
            </button>
          </div>

          {/* Bottom Row: Precision Quantitative Metrology Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Lattice (Å)
              </div>
              <div className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white tabular-nums truncate mt-0.5">
                {latticeSummary}
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Cell Volume
              </div>
              <div className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {cellVolume.toFixed(1)}
                <span className="text-[10px] text-slate-400 ml-1 font-normal">Å³</span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Density ρ
              </div>
              <div className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {activeCustomMaterial.density.toFixed(2)}
                <span className="text-[10px] text-slate-400 ml-1 font-normal">g/cm³</span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Young&apos;s E
              </div>
              <div className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {activeCustomMaterial.youngsModulusGPa}
                <span className="text-[10px] text-slate-400 ml-1 font-normal">GPa</span>
              </div>
            </div>

            <div className="min-w-0 col-span-2 sm:col-span-1">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Size / Strain
              </div>
              <div className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {activeCustomMaterial.crystalliteSizeNm}nm
                <span className="text-[10px] text-slate-400 ml-1 font-normal">
                  {(activeCustomMaterial.microstrain * 100).toFixed(2)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ZONE 3: Live Synthetic XRD Diffraction Fingerprint + Action Deck */}
        <div className="lg:col-span-4 p-3.5 flex flex-col justify-between gap-3 bg-slate-50/60 dark:bg-[#0D1320]">
          {/* Optical Diffraction Sparkline Plate */}
          <div className="rounded-lg bg-[#070B14] border border-slate-200 dark:border-slate-800 px-2.5 pt-2 pb-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-0.5 tabular-nums">
              <span>Powder XRD · λ {activeCustomMaterial.wavelength.toFixed(3)} Å</span>
              <span className="text-cyan-400">{activeCustomMaterial.peaks.length} reflections</span>
            </div>
            <MiniDiffractogramSparkline material={activeCustomMaterial} />
          </div>

          {/* Primary & Secondary Action Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1">
              <button
                type="button"
                onClick={() => applyToSection(activeCustomMaterial, activeModule)}
                className="flex-1 px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isRecentlyApplied ? (
                  <>
                    <Check size={13} /> Applied
                  </>
                ) : (
                  <>
                    <Play size={12} /> Apply to Analysis
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => openEditor('edit', activeModule, activeCustomMaterial)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-cyan-500 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal size={12} /> Customize
              </button>

              <button
                type="button"
                onClick={() => openEditor('create', activeModule, null)}
                aria-label="Create new custom material"
                title="Create new custom material"
                className="px-2.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus size={13} /> New
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
