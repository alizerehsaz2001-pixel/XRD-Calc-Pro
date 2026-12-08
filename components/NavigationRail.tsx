import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PanelLeftOpen,
  Search
} from 'lucide-react';
import { playSynthTone } from '../utils/sound';
import { CrystallographicBrandEmblem } from './TopAppBar';
import { getModuleScientificMeta, VerticalGoniometerScale } from './LeftSidebarGraphics';
import { MathFormula } from './common/MathFormula';
import { getModuleMath } from './common/moduleMathCatalog';

interface NavigationRailProps {
  activeModule: string;
  setActiveModule: (mod: any) => void;
  modules: { id: string; label: string; group?: string }[];
  getModuleIcon: (mod: string, isActive?: boolean) => React.ReactNode;
  theme: string;
  onExpandSidebar: () => void;
  onOpenNavigator: () => void;
  onOpenWelcome?: () => void;
  onOpenWhyXrd?: () => void;
}

const NavigationRailComponent: React.FC<NavigationRailProps> = ({
  activeModule,
  setActiveModule,
  getModuleIcon,
  theme,
  onExpandSidebar,
  onOpenNavigator,
  onOpenWelcome,
  onOpenWhyXrd
}) => {
  const { t } = useTranslation();
  const isCyber = theme === 'cyberpunk';

  // Curated list of prominent modules to display in the mini-rail
  const railModules = useMemo<{ id: string; label: string; group: string }[]>(
    () => [
      { id: 'xrd_curve_builder', label: t('Build Your XRD Curves', 'Build Your XRD Curves'), group: 'Fundamentals' },
      { id: 'bragg', label: t('Bragg Basics', 'Bragg Basics'), group: 'Fundamentals' },
      { id: 'unit_cells', label: t('14 Bravais Lattices', '14 Bravais Lattices'), group: 'Fundamentals' },
      { id: 'fwhm', label: t('FWHM Analysis', 'FWHM Analysis'), group: 'Fundamentals' },
      { id: 'scherrer', label: t('Scherrer Size', 'Scherrer Size'), group: 'Size & Strain' },
      { id: 'wh', label: t('Williamson-Hall', 'Williamson-Hall'), group: 'Size & Strain' },
      { id: 'integral_adv', label: t('IB Advanced (SSP)', 'IB Advanced (SSP)'), group: 'Size & Strain' },
      { id: 'rir', label: t('RIR Analysis', 'RIR Analysis'), group: 'Refinement' },
      { id: 'pawley_lebail', label: t('Pawley & Le Bail', 'Pawley & Le Bail'), group: 'Refinement' },
      { id: 'rietveld', label: t('Rietveld Fit', 'Rietveld Fit'), group: 'Refinement' },
      { id: 'pdf_analysis', label: t('Pair Dist. G(r)', 'Pair Dist. G(r)'), group: 'Refinement' },
      { id: 'cohen', label: t('Cohen Matrix', 'Cohen Matrix'), group: 'Refinement' },
      { id: 'dl', label: t('PhaseID Net', 'PhaseID Net'), group: 'AI Tools' },
      { id: 'periodic_table', label: t('Periodic Table', 'Periodic Table'), group: 'Registry' },
      { id: 'database', label: t('Materials', 'Materials'), group: 'Registry' },
      { id: 'settings', label: t('Settings', 'Settings'), group: 'Config' }
    ],
    [t]
  );

  const activeIndex = railModules.findIndex((m) => m.id === activeModule);
  const activeRatio =
    activeIndex >= 0 && railModules.length > 1 ? activeIndex / (railModules.length - 1) : 0.15;
  const activeMeta = getModuleScientificMeta(activeModule);

  return (
    <nav
      className={`hidden md:flex flex-col items-center justify-between w-[62px] border-r z-20 shrink-0 select-none transition-colors duration-150 relative ${
        isCyber
          ? 'bg-black/95 border-cyber-accent/35 text-cyber-accent'
          : 'bg-white/95 dark:bg-slate-950/95 border-slate-200/90 dark:border-slate-800/90'
      }`}
      aria-label="Compact Navigation Rail"
    >
      {/* Calibrated Vertical 2θ Goniometer Vernier Scale along right edge */}
      <VerticalGoniometerScale
        activeRatio={activeRatio}
        accentHex={activeMeta.accentHex}
        isCyber={isCyber}
      />

      {/* Top Header Junction (Exact 56px height aligned with TopAppBar) */}
      <div
        className={`h-14 w-full flex items-center justify-center border-b shrink-0 z-10 ${
          isCyber ? 'border-cyber-accent/35 bg-black' : 'border-slate-200/90 dark:border-slate-800/90'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onExpandSidebar();
            playSynthTone('switch');
          }}
          className="group cursor-pointer transition-transform active:scale-95 relative focus:outline-none"
          title={t('Expand Full Instrument Sidebar', 'Expand Full Instrument Sidebar')}
          aria-label="Expand Full Instrument Sidebar"
        >
          <CrystallographicBrandEmblem size="lg" theme={theme} />
        </button>
      </div>

      {/* Portal & Search Quick Actions */}
      <div className="flex flex-col items-center gap-1.5 w-full pt-2.5 pb-2 px-2 border-b border-slate-200/80 dark:border-slate-800/80 z-10 shrink-0">
        {/* Why XRD? Disciplines Button */}
        {onOpenWhyXrd && (
          <button
            type="button"
            onClick={() => {
              onOpenWhyXrd();
              playSynthTone('switch');
            }}
            className="w-10 h-8 rounded-lg flex items-center justify-center text-amber-600 dark:text-amber-400 bg-amber-500/[0.06] hover:bg-amber-500/15 transition-colors cursor-pointer relative group border border-amber-500/25"
            title={t('Why XRD? 8+ Scientific Disciplines', 'Why XRD? 8+ Scientific Disciplines')}
          >
            <svg viewBox="0 0 18 18" fill="none" className="w-4 h-4" aria-hidden="true">
              <circle cx="9" cy="9" r="2" fill="currentColor" />
              <ellipse cx="9" cy="9" rx="7" ry="2.8" transform="rotate(30 9 9)" stroke="currentColor" strokeWidth="1.2" />
              <ellipse cx="9" cy="9" rx="7" ry="2.8" transform="rotate(-30 9 9)" stroke="currentColor" strokeWidth="1.2" />
            </svg>
            <div className="absolute left-full ml-2.5 px-3 py-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-xl whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none shadow-xl z-50 border border-slate-200 dark:border-slate-700 text-left">
              <div className="text-[9px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400 font-bold">
                Discipline Atlas
              </div>
              <div className="text-xs font-semibold mt-0.5">
                {t('Why XRD? Disciplines', 'Why XRD? Disciplines')}
              </div>
            </div>
          </button>
        )}

        {/* Welcome Page & 3D Lab Tour Button */}
        {onOpenWelcome && (
          <button
            type="button"
            onClick={() => {
              onOpenWelcome();
              playSynthTone('switch');
            }}
            className="w-10 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 bg-slate-50/90 dark:bg-slate-900/90 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer relative group border border-slate-200/90 dark:border-slate-800 hover:border-indigo-500/35"
            title={t('3D Interactive Welcome Showcase', '3D Interactive Welcome Showcase')}
          >
            <svg viewBox="0 0 18 18" fill="none" className="w-4 h-4" aria-hidden="true">
              <polygon
                points="9,1.5 15.5,5.2 15.5,12.8 9,16.5 2.5,12.8 2.5,5.2"
                fill="currentColor"
                fillOpacity="0.08"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              <polyline points="2.5,5.2 9,9 15.5,5.2" stroke="currentColor" strokeWidth="1.1" />
              <line x1="9" y1="9" x2="9" y2="16.5" stroke="currentColor" strokeWidth="1.1" />
            </svg>
            <div className="absolute left-full ml-2.5 px-3 py-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-xl whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none shadow-xl z-50 border border-slate-200 dark:border-slate-700 text-left">
              <div className="text-[9px] font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-bold">
                3D Lab Showcase
              </div>
              <div className="text-xs font-semibold mt-0.5">
                {t('Welcome & Lab Tour', 'Welcome & Lab Tour')}
              </div>
            </div>
          </button>
        )}

        {/* Quick Search Icon Button */}
        <button
          type="button"
          onClick={() => {
            onOpenNavigator();
            playSynthTone('switch');
          }}
          className="w-10 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 bg-slate-50/90 dark:bg-slate-900/90 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer relative group border border-slate-200/90 dark:border-slate-800"
          title={t('Search All 30+ Tools (Ctrl+K)', 'Search All Tools (Ctrl+K)')}
        >
          <Search className="w-3.5 h-3.5" />
          <div className="absolute left-full ml-2.5 px-3 py-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-xl whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none shadow-xl z-50 border border-slate-200 dark:border-slate-700 text-left">
            <div className="text-[9px] font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400 font-bold">
              Command Palette · ⌘K
            </div>
            <div className="text-xs font-semibold mt-0.5">
              {t('Search All 33 Modules', 'Search All 33 Modules')}
            </div>
          </div>
        </button>
      </div>

      {/* Center: Scrollable Scientific Icon Rail */}
      <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col items-center gap-1.5 py-2 w-full px-2 z-10">
        {railModules.map((item, index) => {
          const isActive = activeModule === item.id;
          const meta = getModuleScientificMeta(item.id);
          const prevGroup = index > 0 ? railModules[index - 1].group : item.group;
          const showGroupDivider = index > 0 && prevGroup !== item.group;

          return (
            <React.Fragment key={item.id}>
              {showGroupDivider && (
                <div className="w-7 flex items-center justify-center gap-1 my-1 shrink-0" aria-hidden="true">
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>
              )}
              <div className="relative group flex items-center justify-center w-full">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule(item.id);
                    playSynthTone('xrd_scan');
                  }}
                  className={`w-10 h-10 rounded-lg flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer relative border ${
                    isActive
                      ? isCyber
                        ? 'bg-cyber-accent/18 text-cyber-accent border-cyber-accent'
                        : 'bg-indigo-600 text-white border-indigo-500'
                      : 'text-slate-500 dark:text-slate-400 border-transparent hover:border-slate-200 dark:hover:border-slate-700/80 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-100/90 dark:hover:bg-slate-900'
                  }`}
                >
                  {getModuleIcon(item.id, isActive)}
                  <span
                    className={`text-[7.5px] font-mono font-semibold tracking-tight leading-none mt-0.5 tabular-nums ${
                      isActive
                        ? isCyber
                          ? 'text-cyber-accent'
                          : 'text-indigo-100'
                        : 'text-slate-500 dark:text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-300'
                    }`}
                  >
                    {meta.symbol}
                  </span>
                  {isActive && (
                    <span
                      className={`absolute -left-2 w-[3px] h-6 rounded-r-full ${
                        isCyber ? 'bg-cyber-accent' : 'bg-indigo-600 dark:bg-indigo-400'
                      }`}
                    />
                  )}
                </button>

                {/* Theme-Aware Scientific Hover Flyout Card */}
                <div className="absolute left-full ml-2.5 px-3 py-2.5 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-xl shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none z-50 flex flex-col whitespace-nowrap min-w-[208px] border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between gap-3 mb-1 text-[10px]">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-1.5 h-1.5 rounded-[2px] shrink-0"
                        style={{ backgroundColor: meta.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {item.group}
                      </span>
                    </div>
                    <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                      {meta.categoryCode}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {item.label}
                  </span>
                  <div className="mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-indigo-600 dark:text-cyan-300">
                    <MathFormula tex={getModuleMath(item.id).compactTex} />
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* Bottom: Sidebar Expand / Pin Button */}
      <div className="flex flex-col items-center gap-1.5 py-2.5 border-t border-slate-200/90 dark:border-slate-800/90 w-full px-2 z-10 shrink-0">
        <button
          type="button"
          onClick={() => {
            onExpandSidebar();
            playSynthTone('switch');
          }}
          className="w-10 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-white bg-slate-50/90 dark:bg-slate-900/90 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer relative group border border-slate-200/90 dark:border-slate-800"
          title={t('Expand Full Instrument Sidebar', 'Expand Full Instrument Sidebar')}
          aria-label="Pin Full Sidebar"
        >
          <PanelLeftOpen className="w-4 h-4" />
          <span className="absolute left-full ml-2.5 px-2.5 py-1.5 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-[11px] font-semibold rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none shadow-xl z-50 border border-slate-200 dark:border-slate-700">
            {t('Pin Full Sidebar', 'Pin Full Sidebar')}
          </span>
        </button>
      </div>
    </nav>
  );
};

export const NavigationRail = React.memo(NavigationRailComponent);
export default NavigationRail;
