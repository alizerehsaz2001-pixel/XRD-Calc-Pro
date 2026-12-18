import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Plus, RotateCcw, Edit3, Check, X, Trash2 } from 'lucide-react';
import { WAInputPoint, WAResult } from '../../types';

interface WAHarmonicsTableGraphicProps {
  parsedPoints: WAInputPoint[];
  result: WAResult;
  selectedL: number;
  onSelectL: (L: number) => void;
  onToggleExclude: (L: number) => void;
  onRestoreAllExcluded: () => void;
  onUpdatePoint: (L_nm: number, updated: { A1: number; A2: number; A3?: number; A4?: number }) => void;
  onAddPoint: (pt: { L_nm: number; A1: number; A2: number; A3?: number; A4?: number }) => void;
  onDeletePoint: (L_nm: number) => void;
  useOrder3: boolean;
  useOrder4: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const WAHarmonicsTableGraphic: React.FC<WAHarmonicsTableGraphicProps> = ({
  parsedPoints,
  result,
  selectedL,
  onSelectL,
  onToggleExclude,
  onRestoreAllExcluded,
  onUpdatePoint,
  onAddPoint,
  onDeletePoint,
  useOrder3,
  useOrder4
}) => {
  const [editingL, setEditingL] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<{ A1: string; A2: string; A3: string; A4: string }>({
    A1: '',
    A2: '',
    A3: '',
    A4: ''
  });
  const [showAddRow, setShowAddRow] = useState(false);
  const [newRow, setNewRow] = useState({ L: '', A1: '0.5000', A2: '0.2500', A3: '0.1000', A4: '0.0400' });
  const [hoveredL, setHoveredL] = useState<number | null>(null);

  const metrics = result.metrics;
  const hookMin = metrics?.hookFitWindowMinNm ?? 1;
  const hookMax = metrics?.hookFitWindowMaxNm ?? 5;
  const excludedCount = parsedPoints.filter((p) => p.isExcluded).length;
  const activeCount = parsedPoints.length - excludedCount;

  const hasOrder3 = useOrder3 && parsedPoints.some((p) => p.A3 !== undefined);
  const hasOrder4 = useOrder4 && parsedPoints.some((p) => p.A4 !== undefined);

  // Merge input rows with computed harmonic deconvolution + order regression diagnostics
  const rows = useMemo(() => {
    const hMap = new Map<number, NonNullable<WAResult['harmonicsTable']>[number]>();
    (result.harmonicsTable || []).forEach((h) => hMap.set(Number(h.L_nm.toFixed(2)), h));

    const orderMap = new Map<number, NonNullable<WAResult['orderPlots']>[number]>();
    (result.orderPlots || []).forEach((o) => orderMap.set(Number(o.L_nm.toFixed(2)), o));

    const strainMap = new Map<number, WAResult['strainDistribution'][number]>();
    (result.strainDistribution || []).forEach((s) => strainMap.set(Number(s.L_nm.toFixed(2)), s));

    return parsedPoints.map((pt) => {
      const key = Number(pt.L_nm.toFixed(2));
      const h = hMap.get(key);
      const ord = orderMap.get(key);
      const st = strainMap.get(key);
      const inHookWindow = !pt.isExcluded && pt.L_nm >= hookMin - 0.05 && pt.L_nm <= hookMax + 0.05;
      const hookDelta = h && h.A_size_raw !== undefined ? h.A_size - h.A_size_raw : 0;

      return {
        pt,
        h,
        ord,
        st,
        inHookWindow,
        hookDelta
      };
    });
  }, [parsedPoints, result, hookMin, hookMax]);

  const maxStrainPct = useMemo(() => {
    const vals = rows.map((r) => (r.h ? r.h.rmsStrain * 100 : 0));
    return Math.max(0.05, ...vals);
  }, [rows]);

  const activeFocusL = hoveredL ?? selectedL;
  const focusedRow = useMemo(() => {
    if (rows.length === 0) return null;
    return rows.reduce(
      (best, cur) => (Math.abs(cur.pt.L_nm - activeFocusL) < Math.abs(best.pt.L_nm - activeFocusL) ? cur : best),
      rows[0]
    );
  }, [rows, activeFocusL]);

  // Optical overview sparkline coordinates
  const W = 720;
  const H = 82;
  const padL = 36;
  const padR = 16;
  const padT = 10;
  const padB = 18;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxL = Math.max(10, ...parsedPoints.map((p) => p.L_nm));
  const xOf = (L: number) => padL + clamp01(L / maxL) * plotW;
  const yOf = (A: number) => padT + (1 - clamp01(A)) * plotH;

  const activeRows = rows.filter((r) => !r.pt.isExcluded && r.h);

  const buildPath = (getter: (r: (typeof activeRows)[number]) => number | undefined) => {
    const pts = activeRows
      .map((r) => ({ L: r.pt.L_nm, v: getter(r) }))
      .filter((p): p is { L: number; v: number } => p.v !== undefined);
    if (pts.length === 0) return '';
    return `M ${xOf(0).toFixed(1)} ${yOf(1).toFixed(1)} ` + pts.map((p) => `L ${xOf(p.L).toFixed(1)} ${yOf(p.v).toFixed(1)}`).join(' ');
  };

  const startEdit = (pt: WAInputPoint) => {
    setEditingL(pt.L_nm);
    setEditDraft({
      A1: pt.A1.toFixed(4),
      A2: pt.A2.toFixed(4),
      A3: pt.A3 !== undefined ? pt.A3.toFixed(4) : '',
      A4: pt.A4 !== undefined ? pt.A4.toFixed(4) : ''
    });
  };

  const commitEdit = (L_nm: number) => {
    const a1 = clamp01(Number(editDraft.A1));
    const a2 = clamp01(Number(editDraft.A2));
    const a3 = editDraft.A3.trim() ? clamp01(Number(editDraft.A3)) : undefined;
    const a4 = editDraft.A4.trim() ? clamp01(Number(editDraft.A4)) : undefined;
    if (Number.isFinite(a1) && Number.isFinite(a2) && a1 > 0 && a2 > 0) {
      onUpdatePoint(L_nm, { A1: a1, A2: a2, A3: a3, A4: a4 });
    }
    setEditingL(null);
  };

  const handleCreateRow = () => {
    const L = Number(newRow.L);
    const A1 = clamp01(Number(newRow.A1));
    const A2 = clamp01(Number(newRow.A2));
    const A3 = hasOrder3 && newRow.A3.trim() ? clamp01(Number(newRow.A3)) : undefined;
    const A4 = hasOrder4 && newRow.A4.trim() ? clamp01(Number(newRow.A4)) : undefined;
    if (!Number.isFinite(L) || L <= 0 || !Number.isFinite(A1) || !Number.isFinite(A2)) return;
    onAddPoint({ L_nm: L, A1: Math.max(0.0005, A1), A2: Math.max(0.0005, A2), A3, A4 });
    setShowAddRow(false);
    setNewRow((prev) => ({ ...prev, L: '' }));
  };

  return (
    <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
      {/* 1. Header Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-900 dark:text-white tracking-tight">
            Deconvolved Fourier Harmonics Matrix
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {activeCount}/{parsedPoints.length} active L-steps
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] tabular-nums text-amber-700 dark:text-amber-400">
            Hook window {hookMin.toFixed(1)}–{hookMax.toFixed(1)} nm
          </span>
        </div>

        <div className="flex items-center gap-2">
          {excludedCount > 0 && (
            <button
              type="button"
              onClick={onRestoreAllExcluded}
              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-cyan-500/60 flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restore {excludedCount}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const nextL = parsedPoints.length > 0 ? parsedPoints[parsedPoints.length - 1].L_nm + 5 : 5;
              setNewRow((prev) => ({ ...prev, L: String(nextL) }));
              setShowAddRow((v) => !v);
            }}
            className="px-2.5 py-1 rounded bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus className="w-3 h-3" />
            <span>Add L-Step</span>
          </button>
        </div>
      </div>

      {/* 2. Synchronized Optical Envelope Strip (Dark Scientific Plate) */}
      <div className="bg-[#070B14] border-b border-slate-800 px-3 pt-2 pb-1.5">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[78px] block select-none">
          {/* Hook fit window band */}
          <rect
            x={xOf(hookMin)}
            y={padT}
            width={Math.max(4, xOf(hookMax) - xOf(hookMin))}
            height={plotH}
            fill="#F59E0B"
            fillOpacity="0.1"
          />
          <text
            x={xOf(hookMin) + 3}
            y={padT + 9}
            fill="#F59E0B"
            fillOpacity="0.85"
            fontSize="8.5"
            fontFamily="ui-monospace, monospace"
          >
            Hook Fit
          </text>

          {/* Reference hairlines */}
          {[0, 0.5, 1].map((v) => (
            <g key={v}>
              <line
                x1={padL}
                y1={yOf(v)}
                x2={W - padR}
                y2={yOf(v)}
                stroke="#1E293B"
                strokeWidth="0.7"
                strokeDasharray={v === 0 ? undefined : '2 3'}
              />
              <text
                x={padL - 5}
                y={yOf(v) + 3}
                textAnchor="end"
                fill="#64748B"
                fontSize="8.5"
                fontFamily="ui-monospace, monospace"
              >
                {v.toFixed(1)}
              </text>
            </g>
          ))}

          {/* Envelope curves */}
          <path d={buildPath((r) => r.h?.A_size)} fill="none" stroke="#34D399" strokeWidth="1.6" strokeDasharray="4 2" />
          <path d={buildPath((r) => r.h?.A1_sample)} fill="none" stroke="#22D3EE" strokeWidth="1.7" />
          <path d={buildPath((r) => r.h?.A2_sample)} fill="none" stroke="#F59E0B" strokeWidth="1.5" />
          {hasOrder3 && <path d={buildPath((r) => r.h?.A3_sample)} fill="none" stroke="#A78BFA" strokeWidth="1.2" strokeOpacity="0.85" />}

          {/* Clickable L-step markers synced to table rows */}
          {rows.map((r) => {
            const x = xOf(r.pt.L_nm);
            const isSel = Math.abs(r.pt.L_nm - activeFocusL) < 0.15;
            return (
              <g
                key={r.pt.L_nm}
                onClick={() => onSelectL(r.pt.L_nm)}
                onMouseEnter={() => setHoveredL(r.pt.L_nm)}
                onMouseLeave={() => setHoveredL(null)}
                className="cursor-pointer"
              >
                <rect x={x - 6} y={padT} width={12} height={plotH + 14} fill="transparent" />
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + plotH}
                  stroke={isSel ? '#67E8F9' : '#334155'}
                  strokeOpacity={isSel ? 0.75 : 0.25}
                  strokeWidth={isSel ? 1.4 : 0.7}
                />
                {r.h && !r.pt.isExcluded && (
                  <>
                    <circle cx={x} cy={yOf(r.h.A_size)} r={isSel ? 3.2 : 1.8} fill="#34D399" />
                    <circle cx={x} cy={yOf(r.h.A1_sample)} r={isSel ? 3.2 : 1.8} fill="#22D3EE" />
                    <circle cx={x} cy={yOf(r.h.A2_sample)} r={isSel ? 3.0 : 1.6} fill="#F59E0B" />
                  </>
                )}
                {r.pt.isExcluded && (
                  <text x={x} y={padT + plotH / 2 + 3} textAnchor="middle" fill="#EF4444" fontSize="9" fontFamily="ui-monospace, monospace">
                    ×
                  </text>
                )}
                <text
                  x={x}
                  y={H - 4}
                  textAnchor="middle"
                  fill={isSel ? '#67E8F9' : r.pt.isExcluded ? '#475569' : '#64748B'}
                  fontSize="8.5"
                  fontWeight={isSel ? 700 : 400}
                  fontFamily="ui-monospace, monospace"
                >
                  {r.pt.L_nm}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Optional Inline Add-Row Bar */}
      {showAddRow && (
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0A101D] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-end gap-2 text-xs">
          <div className="w-20">
            <label className="block text-[10px] text-slate-500 mb-0.5">L (nm)</label>
            <input
              type="number"
              step="0.5"
              value={newRow.L}
              onChange={(e) => setNewRow({ ...newRow, L: e.target.value })}
              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B14] font-mono text-xs tabular-nums"
            />
          </div>
          <div className="w-24">
            <label className="block text-[10px] text-cyan-600 dark:text-cyan-400 mb-0.5">A₁ (obs)</label>
            <input
              type="number"
              step="0.01"
              value={newRow.A1}
              onChange={(e) => setNewRow({ ...newRow, A1: e.target.value })}
              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B14] font-mono text-xs tabular-nums"
            />
          </div>
          <div className="w-24">
            <label className="block text-[10px] text-amber-600 dark:text-amber-400 mb-0.5">A₂ (obs)</label>
            <input
              type="number"
              step="0.01"
              value={newRow.A2}
              onChange={(e) => setNewRow({ ...newRow, A2: e.target.value })}
              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B14] font-mono text-xs tabular-nums"
            />
          </div>
          {hasOrder3 && (
            <div className="w-24">
              <label className="block text-[10px] text-violet-600 dark:text-violet-400 mb-0.5">A₃ (obs)</label>
              <input
                type="number"
                step="0.01"
                value={newRow.A3}
                onChange={(e) => setNewRow({ ...newRow, A3: e.target.value })}
                className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B14] font-mono text-xs tabular-nums"
              />
            </div>
          )}
          {hasOrder4 && (
            <div className="w-24">
              <label className="block text-[10px] text-slate-500 mb-0.5">A₄ (obs)</label>
              <input
                type="number"
                step="0.01"
                value={newRow.A4}
                onChange={(e) => setNewRow({ ...newRow, A4: e.target.value })}
                className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B14] font-mono text-xs tabular-nums"
              />
            </div>
          )}
          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={handleCreateRow}
              className="px-3 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium cursor-pointer"
            >
              Insert
            </button>
            <button
              type="button"
              onClick={() => setShowAddRow(false)}
              className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* 3. Visual Harmonics Matrix Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A101D] text-[11px] font-sans text-slate-500 dark:text-slate-400">
              <th className="px-3 py-2 font-medium whitespace-nowrap">L (nm) / n</th>
              <th className="px-3 py-2 font-medium whitespace-nowrap text-cyan-700 dark:text-cyan-400">A₁ Sample</th>
              <th className="px-3 py-2 font-medium whitespace-nowrap text-amber-700 dark:text-amber-400">A₂ Sample</th>
              {hasOrder3 && <th className="px-3 py-2 font-medium whitespace-nowrap text-violet-700 dark:text-violet-400">A₃</th>}
              {hasOrder4 && <th className="px-3 py-2 font-medium whitespace-nowrap text-slate-600 dark:text-slate-300">A₄</th>}
              <th className="px-3 py-2 font-medium whitespace-nowrap min-w-[164px]">Size A_S × Strain A_D</th>
              <th className="px-3 py-2 font-medium whitespace-nowrap min-w-[110px]">ε_rms (%)</th>
              {(hasOrder3 || hasOrder4) && <th className="px-3 py-2 font-medium whitespace-nowrap">R²</th>}
              <th className="px-3 py-2 font-medium text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
            {rows.map(({ pt, h, ord, inHookWindow }) => {
              const isSelected = Math.abs(pt.L_nm - selectedL) < 0.15;
              const isEditing = editingL !== null && Math.abs(editingL - pt.L_nm) < 0.05;
              const a1Val = h?.A1_sample ?? pt.A1;
              const a2Val = h?.A2_sample ?? pt.A2;
              const a3Val = h?.A3_sample ?? pt.A3;
              const a4Val = h?.A4_sample ?? pt.A4;
              const asVal = h?.A_size ?? 0;
              const adVal = h?.A1_distortion ?? 1;
              const strainPct = h ? h.rmsStrain * 100 : 0;
              const strainRatio = clamp01(strainPct / maxStrainPct);

              return (
                <tr
                  key={pt.L_nm}
                  onClick={() => !isEditing && onSelectL(pt.L_nm)}
                  onMouseEnter={() => setHoveredL(pt.L_nm)}
                  onMouseLeave={() => setHoveredL(null)}
                  className={`transition-colors ${
                    pt.isExcluded
                      ? 'opacity-40 bg-slate-50/70 dark:bg-slate-900/25'
                      : isSelected
                      ? 'bg-cyan-50/80 dark:bg-cyan-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-900/45 cursor-pointer'
                  }`}
                >
                  {/* Column 1: L & Harmonic index n */}
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div className="flex items-baseline gap-1.5">
                      <span className={`font-semibold ${isSelected ? 'text-cyan-700 dark:text-cyan-300' : 'text-slate-900 dark:text-slate-100'}`}>
                        {pt.L_nm.toFixed(1)}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        n={h?.harmonicIndexN ?? '—'}
                      </span>
                    </div>
                    {inHookWindow && (
                      <div className="text-[9.5px] font-sans font-medium text-amber-600 dark:text-amber-400 leading-none mt-0.5">
                        Hook tangent
                      </div>
                    )}
                  </td>

                  {/* Column 2: Order 1 A1 with micro-meter bar */}
                  <td className="px-3 py-2 whitespace-nowrap">
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.005"
                        value={editDraft.A1}
                        onChange={(e) => setEditDraft({ ...editDraft, A1: e.target.value })}
                        className="w-20 px-1.5 py-0.5 rounded border border-cyan-500 bg-white dark:bg-[#070B14] text-xs font-mono"
                      />
                    ) : (
                      <div className="w-20">
                        <div className="text-cyan-700 dark:text-cyan-300 font-medium">{a1Val.toFixed(4)}</div>
                        <div className="h-1 mt-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-cyan-500 dark:bg-cyan-400" style={{ width: `${clamp01(a1Val) * 100}%` }} />
                        </div>
                      </div>
                    )}
                  </td>

                  {/* Column 3: Order 2 A2 with micro-meter bar */}
                  <td className="px-3 py-2 whitespace-nowrap">
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.005"
                        value={editDraft.A2}
                        onChange={(e) => setEditDraft({ ...editDraft, A2: e.target.value })}
                        className="w-20 px-1.5 py-0.5 rounded border border-amber-500 bg-white dark:bg-[#070B14] text-xs font-mono"
                      />
                    ) : (
                      <div className="w-20">
                        <div className="text-amber-700 dark:text-amber-300 font-medium">{a2Val.toFixed(4)}</div>
                        <div className="h-1 mt-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-amber-500 dark:bg-amber-400" style={{ width: `${clamp01(a2Val) * 100}%` }} />
                        </div>
                      </div>
                    )}
                  </td>

                  {/* Optional Order 3 */}
                  {hasOrder3 && (
                    <td className="px-3 py-2 whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.005"
                          value={editDraft.A3}
                          onChange={(e) => setEditDraft({ ...editDraft, A3: e.target.value })}
                          className="w-18 px-1.5 py-0.5 rounded border border-violet-500 bg-white dark:bg-[#070B14] text-xs font-mono"
                        />
                      ) : a3Val !== undefined ? (
                        <div className="w-16">
                          <div className="text-violet-700 dark:text-violet-300">{a3Val.toFixed(3)}</div>
                          <div className="h-1 mt-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div className="h-full bg-violet-500 dark:bg-violet-400" style={{ width: `${clamp01(a3Val) * 100}%` }} />
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  )}

                  {/* Optional Order 4 */}
                  {hasOrder4 && (
                    <td className="px-3 py-2 whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.005"
                          value={editDraft.A4}
                          onChange={(e) => setEditDraft({ ...editDraft, A4: e.target.value })}
                          className="w-18 px-1.5 py-0.5 rounded border border-slate-500 bg-white dark:bg-[#070B14] text-xs font-mono"
                        />
                      ) : a4Val !== undefined ? (
                        <div className="w-16">
                          <div className="text-slate-600 dark:text-slate-300">{a4Val.toFixed(3)}</div>
                          <div className="h-1 mt-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div className="h-full bg-slate-400" style={{ width: `${clamp01(a4Val) * 100}%` }} />
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  )}

                  {/* Column 5: Dual-Track Factorization Bar (Size A_S vs Distortion A_D) */}
                  <td className="px-3 py-2">
                    {h && !pt.isExcluded ? (
                      <div className="space-y-1 min-w-[148px]">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            A_S {asVal.toFixed(3)}
                          </span>
                          <span className="text-slate-400">×</span>
                          <span className="text-sky-700 dark:text-sky-300">
                            A_D {adVal.toFixed(3)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden" title={`Size coefficient A_S = ${asVal.toFixed(4)}`}>
                            <div className="h-full bg-emerald-500 dark:bg-emerald-400" style={{ width: `${clamp01(asVal) * 100}%` }} />
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden" title={`Distortion coefficient A_D(1) = ${adVal.toFixed(4)}`}>
                            <div className="h-full bg-sky-500 dark:bg-sky-400" style={{ width: `${clamp01(adVal) * 100}%` }} />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-400">Excluded</span>
                    )}
                  </td>

                  {/* Column 6: RMS Microstrain with Heat Gauge */}
                  <td className="px-3 py-2 whitespace-nowrap">
                    {h && !pt.isExcluded ? (
                      <div className="w-24">
                        <div className="text-slate-900 dark:text-slate-100 font-medium">
                          {strainPct.toFixed(3)}%
                        </div>
                        <div className="h-1 mt-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full ${strainRatio > 0.75 ? 'bg-rose-500' : 'bg-amber-500'}`}
                            style={{ width: `${Math.max(4, strainRatio * 100)}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>

                  {/* Optional R^2 Fit Quality */}
                  {(hasOrder3 || hasOrder4) && (
                    <td className="px-3 py-2 whitespace-nowrap">
                      {ord && !pt.isExcluded ? (
                        <span
                          className={
                            ord.r2 >= 0.99
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : ord.r2 >= 0.95
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }
                        >
                          {ord.r2.toFixed(4)}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  )}

                  {/* Actions */}
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {isEditing ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            commitEdit(pt.L_nm);
                          }}
                          className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                          title="Save edits"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingL(null);
                          }}
                          className="p-1 rounded border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEdit(pt);
                          }}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          title="Edit Fourier coefficients inline"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleExclude(pt.L_nm);
                          }}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          title={pt.isExcluded ? 'Include L-step' : 'Exclude outlier L-step'}
                        >
                          {pt.isExcluded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        {parsedPoints.length > 3 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeletePoint(pt.L_nm);
                            }}
                            className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950/50 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            title="Delete L-step row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 4. Focused L-Step Optical Telemetry Footer */}
      {focusedRow && focusedRow.h && (
        <div className="px-4 py-2.5 bg-[#070B14] border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono tabular-nums text-slate-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-cyan-300 font-semibold">
              L = {focusedRow.pt.L_nm.toFixed(1)} nm
            </span>
            <span className="text-slate-700">·</span>
            <span>
              Stokes A_inst(1) = <strong className="text-slate-200">{focusedRow.h.A1_inst.toFixed(4)}</strong>
            </span>
            <span className="text-slate-700">·</span>
            <span>
              A_S raw→corr: <strong className="text-emerald-300">{(focusedRow.h.A_size_raw ?? focusedRow.h.A_size).toFixed(4)} → {focusedRow.h.A_size.toFixed(4)}</strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              ⟨ε²⟩ = <strong className="text-amber-300">{((focusedRow.st?.ms_strain ?? 0) * 1e6).toFixed(2)}×10⁻⁶</strong>
            </span>
            <span className="text-slate-700">·</span>
            <span>
              Wilkens f* = <strong className="text-slate-200">{(focusedRow.st?.wilkensFStar ?? 0).toFixed(3)}</strong>
            </span>
            {focusedRow.ord && (
              <>
                <span className="text-slate-700">·</span>
                <span>
                  Slope = <strong className="text-slate-200">{focusedRow.ord.slope.toFixed(3)} Å²</strong>
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
