import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Database,
  Download,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { CrystalSystem, SelectionRuleResult } from "../types";
import { parseHKLString, validateSelectionRule } from "../utils/physics";
import { useCustomMaterialApply } from "./CustomMaterialContext";
import { StructureFactorPhasorDiagram } from "./StructureFactorPhasorDiagram";
import { DiffractionRingVisualizer } from "./DiffractionRingVisualizer";
import { ReciprocalSpaceProbe3D } from "./ReciprocalSpaceProbe3D";
import { SpaceGroupExtinctionLab } from "./selection/SpaceGroupExtinctionLab";
import { BasisContrastExplorer } from "./selection/BasisContrastExplorer";
import { Symmetry3DVisualizer } from "./selection/Symmetry3DVisualizer";
import { CrossLatticeMatrix } from "./selection/CrossLatticeMatrix";
import {
  CHARACTER_TABLES,
  RECIPROCAL_DETAILS,
  SPACEGROUP_DETAILS,
  SYMMETRY_DETAILS,
  SYSTEM_DETAILS,
  SYSTEM_GROUPS,
} from "./selection/SelectionRulesData";
import {
  computeExactDSpacing,
  computeReflectionMultiplicity,
  computeStructureFactor,
  computeTwoThetaDeg,
  constrainLatticeForSystem,
  DEFAULT_LATTICE_BY_SYSTEM,
  generateEquivalentPlanes,
  getEditableLatticeFields,
  type GeneralLatticeParams,
} from "./selection/selectionRulesPhysics";
import { computeReciprocalMetric } from "./selection/reciprocalPhysics";
import { XRAY_ANODE_LIST } from "./periodic/xrayAnodePhysics";
import {
  buildBravaisDatabaseIndex,
  type IndexedDbBravaisMaterial,
} from "./fundamentals/bravaisPhysics";
import {
  publishXrdSession,
  readLegacyBraggSnapshot,
  readXrdSession,
  subscribeXrdSession,
} from "../utils/xrdSessionSync";

type MainStageTab =
  | "VALIDATION"
  | "SYMMETRY_3D"
  | "PHASOR_ARGAND"
  | "DIFFRACTION_RINGS"
  | "SPACE_GROUP_LAB"
  | "BASIS_CONTRAST"
  | "CROSS_LATTICE";

type SymmetrySubTab = "cell" | "spacegroup" | "character" | "reciprocal";

function mapDbMaterialToCrystalSystem(mat: IndexedDbBravaisMaterial): CrystalSystem {
  const { systemId, centering, spaceGroup } = mat;
  if (spaceGroup.includes("Fd-3m") || spaceGroup.includes("227")) return "Diamond";
  if (systemId === "cubic") {
    if (centering === "F") return "FCC";
    if (centering === "I") return "BCC";
    return "SC";
  }
  if (systemId === "hexagonal") return "Hexagonal";
  if (systemId === "trigonal") return centering === "R" ? "Rhombohedral" : "Hexagonal";
  if (systemId === "tetragonal") return centering === "I" ? "Tetragonal_I" : "Tetragonal";
  if (systemId === "orthorhombic") {
    if (centering === "I") return "Orthorhombic_I";
    if (centering === "F") return "Orthorhombic_F";
    if (centering === "C") return "Orthorhombic_C";
    return "Orthorhombic";
  }
  if (systemId === "monoclinic") return centering === "C" ? "Monoclinic_C" : "Monoclinic";
  return "Triclinic";
}

function extractHklsFromDbPeaks(mat: IndexedDbBravaisMaterial): [number, number, number][] {
  const out: [number, number, number][] = [];
  const seen = new Set<string>();
  for (const pk of mat.peaks) {
    const cleaned = pk.label.replace(/[()[\]]/g, " ").trim();
    let triple: [number, number, number] | null = null;
    const spaced = cleaned.match(/(-?\d+)\s+(-?\d+)\s+(-?\d+)/);
    if (spaced) {
      triple = [parseInt(spaced[1], 10), parseInt(spaced[2], 10), parseInt(spaced[3], 10)];
    } else {
      const compact = cleaned.match(/^(\d)(\d)(\d)$/);
      if (compact) {
        triple = [parseInt(compact[1], 10), parseInt(compact[2], 10), parseInt(compact[3], 10)];
      }
    }
    if (triple && !(triple[0] === 0 && triple[1] === 0 && triple[2] === 0)) {
      const key = triple.join("_");
      if (!seen.has(key)) {
        seen.add(key);
        out.push(triple);
      }
    }
  }
  return out;
}

const DEFAULT_HKLS = "1 0 0, 1 1 0, 1 1 1, 2 0 0, 2 1 0, 2 1 1, 2 2 0, 2 2 2, 3 1 1";

export const SelectionRulesModule: React.FC = () => {
  const initialSession = useMemo(() => readXrdSession(), []);

  const [system, setSystem] = useState<CrystalSystem>(initialSession?.system ?? "FCC");
  const [latticeParams, setLatticeParams] = useState<GeneralLatticeParams>(
    initialSession?.latticeParams ?? DEFAULT_LATTICE_BY_SYSTEM.FCC
  );
  const [wavelength, setWavelength] = useState<number>(
    initialSession?.wavelength ??
      (() => {
        if (typeof window === "undefined") return 1.5406;
        const v = parseFloat(window.localStorage.getItem("xrd_default_wavelength") || "");
        return Number.isFinite(v) && v > 0 ? v : 1.5406;
      })()
  );
  const [hklInput, setHklInput] = useState<string>(initialSession?.hklInput || DEFAULT_HKLS);
  const [maxIndex, setMaxIndex] = useState<number>(3);
  const [filter, setFilter] = useState<"All" | "Allowed" | "Forbidden">("All");
  const [stageTab, setStageTab] = useState<MainStageTab>("VALIDATION");
  const [symSubTab, setSymSubTab] = useState<SymmetrySubTab>("cell");

  // Active probe reflection synced across table, 3D cell, Argand phasor, and Ewald bench
  const [probe, setProbe] = useState<[number, number, number]>(
    initialSession?.probeHkl ?? [1, 1, 1]
  );

  // 3D cell layer flags
  const [layers, setLayers] = useState({
    lattice: true,
    atoms: true,
    bonds: true,
    miller: true,
    axes: true,
    mirrors: false,
    inversion: true,
  });

  // Cross-module sync state
  const [autoSync, setAutoSync] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [loadedLabel, setLoadedLabel] = useState<string | null>(
    initialSession?.materialLabel ?? null
  );
  const suppressBroadcastRef = useRef(false);

  // Live DB phase loader
  const dbPhases = useMemo(() => buildBravaisDatabaseIndex().allPhases, []);
  const [dbQuery, setDbQuery] = useState("");
  const [dbOpen, setDbOpen] = useState(false);
  const dbRef = useRef<HTMLDivElement>(null);

  const filteredDbPhases = useMemo(() => {
    const q = dbQuery.trim().toLowerCase();
    if (!q) return [];
    return dbPhases
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.formula.toLowerCase().includes(q) ||
          m.spaceGroup.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [dbPhases, dbQuery]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (dbRef.current && !dbRef.current.contains(e.target as Node)) {
        setDbOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  // Flash helper for sync status
  const flashSync = (msg: string) => {
    setSyncMessage(msg);
    window.setTimeout(() => {
      setSyncMessage((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  // Subscribe to live Bragg module broadcasts when auto-sync is enabled
  useEffect(() => {
    if (!autoSync) return;
    return subscribeXrdSession((snap) => {
      if (snap.source !== "bragg") return;
      suppressBroadcastRef.current = true;
      setWavelength(snap.wavelength);
      setSystem(snap.system);
      setLatticeParams(snap.latticeParams ?? { ...DEFAULT_LATTICE_BY_SYSTEM[snap.system] });
      if (snap.hklInput) setHklInput(snap.hklInput);
      if (snap.materialLabel) setLoadedLabel(snap.materialLabel);
      flashSync("Synced from Bragg");
      window.setTimeout(() => {
        suppressBroadcastRef.current = false;
      }, 50);
    });
  }, [autoSync]);

  // Custom material library apply hook
  useCustomMaterialApply("selection", (mat) => {
    const mapped: CrystalSystem =
      mat.crystalSystem === "Cubic"
        ? mat.centering === "F"
          ? "FCC"
          : mat.centering === "I"
          ? "BCC"
          : "SC"
        : mat.crystalSystem === "Trigonal"
        ? mat.centering === "R"
          ? "Rhombohedral"
          : "Hexagonal"
        : mat.crystalSystem === "Hexagonal"
        ? "Hexagonal"
        : mat.crystalSystem === "Tetragonal"
        ? mat.centering === "I"
          ? "Tetragonal_I"
          : "Tetragonal"
        : mat.crystalSystem === "Orthorhombic"
        ? mat.centering === "I"
          ? "Orthorhombic_I"
          : mat.centering === "F"
          ? "Orthorhombic_F"
          : mat.centering === "C"
          ? "Orthorhombic_C"
          : "Orthorhombic"
        : mat.crystalSystem === "Monoclinic"
        ? mat.centering === "C"
          ? "Monoclinic_C"
          : "Monoclinic"
        : mat.crystalSystem === "Triclinic"
        ? "Triclinic"
        : "SC";
    setSystem(mapped);
    setLatticeParams({ ...mat.lattice });
    setWavelength(mat.wavelength || 1.5406);
    setLoadedLabel(`${mat.name} (${mat.formula})`);
    if (mat.peaks.length > 0) {
      setHklInput(mat.peaks.map((p) => `${p.h} ${p.k} ${p.l}`).join(", "));
      const first = mat.peaks[0];
      setProbe([first.h, first.k, first.l]);
    }
    flashSync(`Loaded ${mat.name}`);
  });

  // Always keep shared session storage up-to-date on wavelength / lattice / probe when user edits
  useEffect(() => {
    if (suppressBroadcastRef.current) return;
    if (!autoSync) return;
    const t = window.setTimeout(() => {
      publishXrdSession({
        source: "selection",
        wavelength,
        system,
        latticeParams,
        hklInput,
        probeHkl: probe,
        materialLabel: loadedLabel ?? undefined,
      });
    }, 180);
    return () => window.clearTimeout(t);
  }, [autoSync, wavelength, system, latticeParams, hklInput, probe, loadedLabel]);

  const handlePullFromBragg = () => {
    const live = readXrdSession();
    const legacy = readLegacyBraggSnapshot();
    const src = live && live.source === "bragg" ? live : legacy ?? live;
    if (!src) {
      flashSync("No Bragg session saved yet");
      return;
    }
    suppressBroadcastRef.current = true;
    if (src.wavelength) setWavelength(src.wavelength);
    if (src.system) {
      setSystem(src.system);
      setLatticeParams(
        live?.latticeParams && live.system === src.system
          ? live.latticeParams
          : { ...DEFAULT_LATTICE_BY_SYSTEM[src.system] }
      );
    }
    if (src.hklInput) {
      setHklInput(src.hklInput);
      const parsed = parseHKLString(src.hklInput);
      if (parsed.length > 0) setProbe(parsed[0]);
    }
    if (src.materialLabel) setLoadedLabel(src.materialLabel);
    window.setTimeout(() => {
      suppressBroadcastRef.current = false;
    }, 50);
    flashSync("Pulled wavelength, system & HKLs from Bragg");
  };

  const handlePushToBragg = () => {
    publishXrdSession({
      source: "selection",
      wavelength,
      system,
      latticeParams,
      hklInput,
      probeHkl: probe,
      materialLabel: loadedLabel ?? undefined,
    });
    flashSync("Pushed to Bragg module");
  };

  const selectSystemWithDefaults = (nextSys: CrystalSystem) => {
    setSystem(nextSys);
    setLatticeParams({ ...DEFAULT_LATTICE_BY_SYSTEM[nextSys] });
    setLoadedLabel(null);
  };

  const updateLatticeField = (field: keyof GeneralLatticeParams, raw: number) => {
    if (!Number.isFinite(raw)) return;
    setLatticeParams((prev) => constrainLatticeForSystem(system, prev, field, raw));
  };

  const handleLoadDbPhase = (mat: IndexedDbBravaisMaterial) => {
    const mapped = mapDbMaterialToCrystalSystem(mat);
    setSystem(mapped);
    setLatticeParams({
      a: mat.parsedLattice.a,
      b: mat.parsedLattice.b,
      c: mat.parsedLattice.c,
      alpha: mat.parsedLattice.alpha,
      beta: mat.parsedLattice.beta,
      gamma: mat.parsedLattice.gamma,
    });
    const extracted = extractHklsFromDbPeaks(mat);
    if (extracted.length > 0) {
      setHklInput(extracted.slice(0, 16).map((p) => p.join(" ")).join(", "));
      setProbe(extracted[0]);
    }
    setLoadedLabel(`${mat.name} · ${mat.spaceGroup}`);
    setDbQuery("");
    setDbOpen(false);
  };

  const syncActiveProbe = (h: number, k: number, l: number, openPhasor = false) => {
    setProbe([h, k, l]);
    setLayers((prev) => ({ ...prev, miller: true }));
    if (openPhasor) setStageTab("PHASOR_ARGAND");
  };

  const generateHKLs = () => {
    const list: string[] = [];
    for (let h = 0; h <= maxIndex; h++) {
      for (let k = 0; k <= maxIndex; k++) {
        for (let l = 0; l <= maxIndex; l++) {
          if (h === 0 && k === 0 && l === 0) continue;
          list.push(`${h} ${k} ${l}`);
        }
      }
    }
    setHklInput(list.join(", "));
  };

  const addProbeToBuffer = () => {
    const parsed = parseHKLString(hklInput);
    const exists = parsed.some(
      (p) => p[0] === probe[0] && p[1] === probe[1] && p[2] === probe[2]
    );
    if (!exists) {
      setHklInput([...parsed, probe].map((p) => p.join(" ")).join(", "));
    }
  };

  // Validation results & derived stats
  const results: SelectionRuleResult[] = useMemo(() => {
    return parseHKLString(hklInput).map((hkl) => validateSelectionRule(system, hkl));
  }, [system, hklInput]);

  const filteredResults = useMemo(() => {
    if (filter === "All") return results;
    return results.filter((r) => r.status === filter);
  }, [results, filter]);

  const allowedCount = useMemo(
    () => results.filter((r) => r.status === "Allowed").length,
    [results]
  );
  const forbiddenCount = results.length - allowedCount;

  const allowedHkls = useMemo(
    () => results.filter((r) => r.status === "Allowed").map((r) => r.hkl),
    [results]
  );

  // Active probe physics telemetry
  const probeTelemetry = useMemo(() => {
    const [h, k, l] = probe;
    const rule = validateSelectionRule(system, probe);
    const sf = computeStructureFactor(system, h, k, l);
    const mult = computeReflectionMultiplicity(system, h, k, l);
    const d = computeExactDSpacing(h, k, l, latticeParams);
    const twoTheta = computeTwoThetaDeg(d, wavelength);
    const equivalents = generateEquivalentPlanes(h, k, l, system);
    return { rule, sf, mult, d, twoTheta, equivalents };
  }, [system, probe, latticeParams, wavelength]);

  const metric = useMemo(() => computeReciprocalMetric(latticeParams), [latticeParams]);
  const sysInfo = SYSTEM_DETAILS[system];
  const symInfo = SYMMETRY_DETAILS[system];
  const sgInfo = SPACEGROUP_DETAILS[system];
  const recipInfo = RECIPROCAL_DETAILS[system];
  const charTable = CHARACTER_TABLES[symInfo.group] ?? CHARACTER_TABLES["m-3m (Oh)"];
  const editable = getEditableLatticeFields(system);

  const handleExportCsv = () => {
    if (results.length === 0) return;
    const header =
      "Reflection (h k l),Status,|F|/f,|F|^2/f^2,Phase (deg),Multiplicity p,d_hkl (A),2Theta (deg),Reason\n";
    const rows = results
      .map((res) => {
        const [h, k, l] = res.hkl;
        const sf = computeStructureFactor(system, h, k, l);
        const p = computeReflectionMultiplicity(system, h, k, l);
        const dVal = computeExactDSpacing(h, k, l, latticeParams);
        const tt = computeTwoThetaDeg(dVal, wavelength);
        return `"(${h} ${k} ${l})","${res.status}","${sf.symbolic}","${sf.magSq.toFixed(2)}","${sf.phaseDeg.toFixed(1)}","${p}","${dVal.toFixed(4)}","${tt !== null ? tt.toFixed(2) : "Out"}","${res.reason.replace(/"/g, '""')}"`;
      })
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `selection_rules_${system}_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const tabs: { id: MainStageTab; label: string; count?: number }[] = [
    { id: "VALIDATION", label: "Validation Table", count: results.length },
    { id: "SYMMETRY_3D", label: "3D Cell & Symmetry" },
    { id: "PHASOR_ARGAND", label: "Phasor Argand" },
    { id: "DIFFRACTION_RINGS", label: "2D Detector" },
    { id: "SPACE_GROUP_LAB", label: "Space Groups" },
    { id: "BASIS_CONTRAST", label: "Basis Contrast" },
    { id: "CROSS_LATTICE", label: "Cross-Lattice" },
  ];

  return (
    <div className="space-y-5 text-left font-sans">
      {/* Top Calibration & Cross-Module Sync Bar */}
      <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              Selection Rules &amp; Extinction Workbench
            </h2>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              {sysInfo.pearson} · {sgInfo.symbol} (#{sgInfo.number}) · Laue {symInfo.laueClass}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {sysInfo.rule}
            {loadedLabel ? ` · Phase: ${loadedLabel}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* DB Phase Quick Search */}
          <div ref={dbRef} className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={dbQuery}
              onFocus={() => setDbOpen(true)}
              onChange={(e) => {
                setDbQuery(e.target.value);
                setDbOpen(true);
              }}
              placeholder="Load phase (Si, Al₂O₃, Fe…)"
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
            />
            {dbQuery && (
              <button
                type="button"
                onClick={() => setDbQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3 h-3" />
              </button>
            )}
            {dbOpen && filteredDbPhases.length > 0 && (
              <div className="absolute right-0 mt-1.5 w-72 bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-40 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                {filteredDbPhases.map((mat) => (
                  <button
                    key={`${mat.name}_${mat.formula}_${mat.spaceGroup}`}
                    type="button"
                    onClick={() => handleLoadDbPhase(mat)}
                    className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {mat.name}
                      </span>
                      <span className="text-[10px] font-mono text-sky-600 dark:text-sky-400 shrink-0">
                        {mat.spaceGroup}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {mat.formula} · a={mat.parsedLattice.a.toFixed(2)} Å
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handlePullFromBragg}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070B14] text-slate-700 dark:text-slate-200 hover:border-sky-500/60 hover:text-sky-700 dark:hover:text-sky-300 transition-colors whitespace-nowrap"
            title="Import wavelength, crystal system, and HKL indices from Bragg Basics"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            Pull Bragg
          </button>

          <button
            type="button"
            onClick={handlePushToBragg}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070B14] text-slate-700 dark:text-slate-200 hover:border-sky-500/60 hover:text-sky-700 dark:hover:text-sky-300 transition-colors whitespace-nowrap"
            title="Send wavelength, system, lattice, and HKLs to Bragg Basics"
          >
            <ArrowUpFromLine className="w-3.5 h-3.5" />
            Push Bragg
          </button>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] text-slate-600 dark:text-slate-300 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => setAutoSync(e.target.checked)}
              className="accent-sky-600 w-3.5 h-3.5"
            />
            Auto-sync
          </label>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={results.length === 0}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-40 text-white transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {syncMessage && (
        <div className="px-3.5 py-2 text-xs font-mono text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-lg flex items-center gap-2">
          <Database className="w-3.5 h-3.5 shrink-0" />
          <span>{syncMessage}</span>
        </div>
      )}

      {/* Asymmetric Split Console: Left Control Column + Right Main Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT CONTROL CONSOLE */}
        <aside className="lg:col-span-4 space-y-4">
          {/* System & Unit Cell */}
          <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sr-system-select"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Bravais Lattice / Structure
              </label>
              <select
                id="sr-system-select"
                value={system}
                onChange={(e) => selectSystemWithDefaults(e.target.value as CrystalSystem)}
                className="w-full px-3 py-2 text-sm font-medium bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {SYSTEM_GROUPS.map((grp) => (
                  <optgroup key={grp.label} label={grp.label}>
                    {grp.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} ({opt.pearson})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {/* 6-Parameter Constrained Unit Cell Editor */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Unit Cell Parameters
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  V = {metric.V.toFixed(1)} Å³
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "a", label: "a (Å)", step: 0.01 },
                    { key: "b", label: "b (Å)", step: 0.01 },
                    { key: "c", label: "c (Å)", step: 0.01 },
                    { key: "alpha", label: "α (°)", step: 0.1 },
                    { key: "beta", label: "β (°)", step: 0.1 },
                    { key: "gamma", label: "γ (°)", step: 0.1 },
                  ] as const
                ).map(({ key, label, step }) => {
                  const isEditable = editable[key];
                  return (
                    <label key={key} className="block space-y-1">
                      <span className="block text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        {label}
                      </span>
                      <input
                        type="number"
                        step={step}
                        disabled={!isEditable}
                        value={Number(latticeParams[key].toFixed(key === "a" || key === "b" || key === "c" ? 4 : 2))}
                        onChange={(e) => updateLatticeField(key, parseFloat(e.target.value))}
                        className={`w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded border focus:outline-none ${
                          isEditable
                            ? "bg-slate-50 dark:bg-[#070B14] border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:border-sky-500"
                            : "bg-slate-100/70 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-800/70 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                        }`}
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Radiation Anode & Wavelength */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Radiation λ (Kα₁)
                </span>
                <span className="font-mono text-sky-600 dark:text-sky-400 tabular-nums">
                  {wavelength.toFixed(5)} Å
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {XRAY_ANODE_LIST.map((spec) => {
                  const active = Math.abs(spec.wavelengthKa1 - wavelength) < 0.002;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => setWavelength(spec.wavelengthKa1)}
                      className={`py-1 text-[11px] font-mono font-semibold rounded border transition-colors ${
                        active
                          ? "bg-sky-600 text-white border-sky-600"
                          : "bg-slate-50 dark:bg-[#070B14] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-sky-500/50"
                      }`}
                      title={`${spec.label} (${spec.wavelengthKa1.toFixed(5)} Å)`}
                    >
                      {spec.id}
                    </button>
                  );
                })}
              </div>
              <input
                type="number"
                step={0.0001}
                min={0.1}
                max={5}
                value={wavelength}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v) && v > 0.05) setWavelength(v);
                }}
                aria-label="Custom X-ray wavelength in Angstroms"
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Active Probe Reflection Card */}
          <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Probe (h k l)
              </span>
              <span
                className={`text-xs font-mono font-semibold ${
                  probeTelemetry.rule.status === "Allowed"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {probeTelemetry.rule.status}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(["h", "k", "l"] as const).map((idxLabel, i) => (
                <label key={idxLabel} className="block space-y-1">
                  <span className="block text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    {idxLabel}
                  </span>
                  <input
                    type="number"
                    min={-8}
                    max={8}
                    value={probe[i]}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (Number.isNaN(v)) return;
                      const next: [number, number, number] = [...probe];
                      next[i] = Math.max(-8, Math.min(8, v));
                      setProbe(next);
                    }}
                    className="w-full px-2 py-1.5 text-sm font-mono font-semibold text-center tabular-nums bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </label>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-center font-mono tabular-nums">
              <div>
                <div className="text-[10px] text-slate-400">|F|</div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {probeTelemetry.sf.symbolic}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">p</div>
                <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  {probeTelemetry.mult}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">d (Å)</div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {probeTelemetry.d > 0 ? probeTelemetry.d.toFixed(3) : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">2θ (°)</div>
                <div className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                  {probeTelemetry.twoTheta !== null ? probeTelemetry.twoTheta.toFixed(2) : "Out"}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={addProbeToBuffer}
                className="flex-1 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 hover:border-sky-500/60 text-slate-700 dark:text-slate-200 transition-colors"
              >
                Add to list
              </button>
              <button
                type="button"
                onClick={() => setStageTab("PHASOR_ARGAND")}
                className="flex-1 py-1.5 text-xs font-medium rounded border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 transition-colors"
              >
                Open Phasor
              </button>
            </div>
          </div>

          {/* Reflection List / Index Synthesizer */}
          <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Reflection List ({results.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHklInput(DEFAULT_HKLS)}
                  className="text-[11px] text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Defaults
                </button>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() => setHklInput("")}
                  className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-rose-500"
                >
                  Clear
                </button>
              </div>
            </div>

            <textarea
              rows={3}
              value={hklInput}
              onChange={(e) => setHklInput(e.target.value)}
              placeholder="e.g. 1 0 0, 1 1 0, 1 1 1, 2 0 0"
              className="w-full px-2.5 py-2 text-xs font-mono bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 resize-y"
            />

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 shrink-0">
                <span>h,k,l ≤</span>
                <select
                  value={maxIndex}
                  onChange={(e) => setMaxIndex(parseInt(e.target.value, 10))}
                  className="px-2 py-1 text-xs font-mono bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded text-slate-900 dark:text-slate-100"
                >
                  {[2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={generateHKLs}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                Generate Grid
              </button>
            </div>
          </div>

          {/* Concise Physics Rule Reference */}
          <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-xs">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              {sysInfo.title}
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              {sysInfo.origin}
            </p>
            <div className="font-mono text-[11px] text-sky-700 dark:text-sky-300 bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5">
              {sysInfo.formula}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Examples: {sysInfo.examples}
            </div>
          </div>
        </aside>

        {/* RIGHT MAIN ANALYSIS STAGE */}
        <section className="lg:col-span-8 space-y-4 min-w-0">
          {/* Flat Segmented Tab Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl p-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {tabs.map((tab) => {
                const active = stageTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStageTab(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                      active
                        ? "bg-slate-900 dark:bg-sky-600 text-white"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100"
                    }`}
                  >
                    {tab.label}
                    {typeof tab.count === "number" && (
                      <span
                        className={`ml-1.5 font-mono text-[10px] tabular-nums ${
                          active ? "text-slate-300 dark:text-sky-100" : "text-slate-400"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="hidden sm:flex items-center gap-2 pr-2 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              <span className="text-emerald-600 dark:text-emerald-400">
                {allowedCount} allowed
              </span>
              <span>/</span>
              <span className="text-rose-600 dark:text-rose-400">
                {forbiddenCount} extinct
              </span>
            </div>
          </div>

          {/* TAB 1: VALIDATION TABLE */}
          {stageTab === "VALIDATION" && (
            <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Systematic Extinction Evaluation
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Exact complex structure factor, Laue-class multiplicity p ({symInfo.laueClass}), d-spacing, and 2θ at λ = {wavelength.toFixed(4)} Å.
                  </p>
                </div>
                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-[#070B14]">
                  {(["All", "Allowed", "Forbidden"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        filter === f
                          ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {filteredResults.length === 0 ? (
                <div className="py-12 px-4 text-center text-sm text-slate-500 dark:text-slate-400">
                  No reflections match the current filter. Enter Miller indices or click Generate Grid.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-[#070B14] border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-400 z-10">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold whitespace-nowrap">(h k l)</th>
                        <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Status</th>
                        <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">|F| / f</th>
                        <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">φ (°)</th>
                        <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">p</th>
                        <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">d (Å)</th>
                        <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">2θ (°)</th>
                        <th className="px-4 py-2.5 font-semibold">Condition</th>
                        <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                      {filteredResults.map((res, idx) => {
                        const [rh, rk, rl] = res.hkl;
                        const sf = computeStructureFactor(system, rh, rk, rl);
                        const mult = computeReflectionMultiplicity(system, rh, rk, rl);
                        const dVal = computeExactDSpacing(rh, rk, rl, latticeParams);
                        const twoTheta = computeTwoThetaDeg(dVal, wavelength);
                        const isActive =
                          rh === probe[0] && rk === probe[1] && rl === probe[2];

                        return (
                          <tr
                            key={`${rh}_${rk}_${rl}_${idx}`}
                            onClick={() => syncActiveProbe(rh, rk, rl)}
                            className={`cursor-pointer transition-colors ${
                              isActive
                                ? "bg-sky-500/10"
                                : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                            }`}
                          >
                            <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                              ({rh} {rk} {rl})
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 font-mono text-[11px] font-medium ${
                                  res.status === "Allowed"
                                    ? "text-emerald-700 dark:text-emerald-400"
                                    : "text-rose-700 dark:text-rose-400"
                                }`}
                              >
                                {res.status === "Allowed" ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                )}
                                {res.status}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                              <span
                                className={
                                  res.status === "Allowed"
                                    ? "text-slate-900 dark:text-slate-100 font-semibold"
                                    : "text-slate-400 dark:text-slate-600"
                                }
                              >
                                {sf.symbolic}
                              </span>
                              <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                                {sf.magSq.toFixed(0)}f²
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {sf.isExtinct ? "—" : `${sf.phaseDeg.toFixed(0)}°`}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold whitespace-nowrap">
                              {mult}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {dVal > 0 ? dVal.toFixed(3) : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-sky-700 dark:text-sky-300 whitespace-nowrap">
                              {twoTheta !== null ? `${twoTheta.toFixed(2)}°` : "Out"}
                            </td>
                            <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400 max-w-xs leading-snug">
                              {res.reason}
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  syncActiveProbe(rh, rk, rl, true);
                                }}
                                className="px-2 py-1 text-[11px] font-mono rounded border border-sky-500/35 text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 transition-colors"
                              >
                                Phasor →
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: 3D UNIT CELL & SYMMETRY */}
          {stageTab === "SYMMETRY_3D" && (
            <div className="bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Unit Cell Geometry &amp; Point Symmetry
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {symInfo.group} · {symInfo.operations} symmetry operations · {symInfo.bravais}
                  </p>
                </div>
                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-[#070B14]">
                  {(
                    [
                      { id: "cell", label: "3D Cell" },
                      { id: "spacegroup", label: "Space Group" },
                      { id: "character", label: "Character Table" },
                      { id: "reciprocal", label: "Reciprocal" },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSymSubTab(sub.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        symSubTab === sub.id
                          ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              </div>

              {symSubTab === "cell" && (
                <div className="space-y-4">
                  <Symmetry3DVisualizer
                    system={system}
                    latticeParams={latticeParams}
                    currentSymmetry={symInfo}
                    showLatticeOutline={layers.lattice}
                    showBasisAtoms={layers.atoms}
                    showCoordinationBonds={layers.bonds}
                    showMillerPlane={layers.miller}
                    showSymmetryAxes={layers.axes}
                    showMirrorPlanes={layers.mirrors}
                    showInversionCenter={layers.inversion}
                    millerH={probe[0]}
                    millerK={probe[1]}
                    millerL={probe[2]}
                    onToggleLayer={(layer) =>
                      setLayers((prev) => ({ ...prev, [layer]: !prev[layer] }))
                    }
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-700 dark:text-slate-300">
                        Equivalent Planes {`{${probe.join(" ")}}`} (p = {probeTelemetry.mult})
                      </div>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed max-h-24 overflow-y-auto">
                        {probeTelemetry.equivalents.join("  ")}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-700 dark:text-slate-300">
                        Symmetry Elements
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                        <div>Axes: {symInfo.rotation.join(" · ")}</div>
                        <div>Reflections: {symInfo.reflection}</div>
                        <div>Inversion center: {symInfo.inversion ? "Present (centrosymmetric)" : "Absent"}</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {symSubTab === "spacegroup" && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Prototype Space Group
                      </div>
                      <div className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {sgInfo.symbol} (#{sgInfo.number})
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {sgInfo.centering}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Extinction Conditions
                      </div>
                      <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300">
                        Centering: {sgInfo.extinctions.centeringCondition}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Glides: {sgInfo.extinctions.glidePlanes}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Screws: {sgInfo.extinctions.screwAxes}
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    <table className="w-full text-left border-collapse font-mono text-xs">
                      <thead className="bg-slate-50 dark:bg-[#070B14] border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Wyckoff</th>
                          <th className="px-3 py-2">Mult.</th>
                          <th className="px-3 py-2">Site Sym.</th>
                          <th className="px-3 py-2">Representative Coordinates</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {sgInfo.wyckoffPositions.map((wp) => (
                          <tr key={wp.site}>
                            <td className="px-3 py-2 font-semibold text-sky-600 dark:text-sky-400">{wp.site}</td>
                            <td className="px-3 py-2 tabular-nums text-slate-700 dark:text-slate-300">{wp.mult}</td>
                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{wp.symmetry}</td>
                            <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{wp.coords}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {symSubTab === "character" && (
                <div className="space-y-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Point Group Character Table — <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{charTable.pointGroup}</span>
                  </div>
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
                      <thead className="bg-slate-50 dark:bg-[#070B14] border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                        <tr>
                          <th className="px-2.5 py-2">Irrep</th>
                          {charTable.classes.map((c) => (
                            <th key={c} className="px-2 py-2 text-center whitespace-nowrap">
                              {c}
                            </th>
                          ))}
                          <th className="px-2.5 py-2 whitespace-nowrap">Activity</th>
                          <th className="px-2.5 py-2 whitespace-nowrap">Basis</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {charTable.irreps.map((ir) => (
                          <tr key={ir.name}>
                            <td className="px-2.5 py-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {ir.name}
                            </td>
                            {ir.characters.map((ch, idx) => (
                              <td
                                key={idx}
                                className={`px-2 py-2 text-center ${
                                  ch < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-slate-300"
                                }`}
                              >
                                {ch}
                              </td>
                            ))}
                            <td className="px-2.5 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {ir.activity}
                            </td>
                            <td className="px-2.5 py-2 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {ir.basis}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {symSubTab === "reciprocal" && (
                <div className="space-y-4 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 font-mono text-sky-700 dark:text-sky-300">
                    {recipInfo.dFormula}
                  </div>
                  <div className="grid grid-cols-3 gap-3 font-mono tabular-nums">
                    {[
                      { label: "|a*|", sym: recipInfo.aStar, val: metric.aStar },
                      { label: "|b*|", sym: recipInfo.bStar, val: metric.bStar },
                      { label: "|c*|", sym: recipInfo.cStar, val: metric.cStar },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="p-3 rounded-lg bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800"
                      >
                        <div className="text-[10px] text-slate-500">{row.label}</div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {row.val.toFixed(4)} Å⁻¹
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{row.sym}</div>
                      </div>
                    ))}
                  </div>
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 dark:bg-[#070B14] border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Point</th>
                          <th className="px-3 py-2">Fractional Reciprocal Coord</th>
                          <th className="px-3 py-2">Description</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {recipInfo.bzPoints.map((pt) => (
                          <tr key={pt.name}>
                            <td className="px-3 py-2 font-mono font-semibold text-amber-600 dark:text-amber-400">
                              {pt.name}
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300">
                              {pt.coord}
                            </td>
                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                              {pt.desc}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PHASOR ARGAND */}
          {stageTab === "PHASOR_ARGAND" && (
            <StructureFactorPhasorDiagram
              system={system}
              initialH={probe[0]}
              initialK={probe[1]}
              initialL={probe[2]}
              wavelength={wavelength}
              latticeParams={latticeParams}
              onSelectHkl={(h, k, l) => setProbe([h, k, l])}
            />
          )}

          {/* TAB 4: 2D DETECTOR & RINGS */}
          {stageTab === "DIFFRACTION_RINGS" && (
            <DiffractionRingVisualizer
              system={system}
              results={results}
              latticeParameter={latticeParams.a}
              latticeParams={latticeParams}
              wavelength={wavelength}
              onWavelengthChange={setWavelength}
              onSelectHkl={(h, k, l) => syncActiveProbe(h, k, l)}
            />
          )}

          {/* TAB 5: SPACE GROUP LAB */}
          {stageTab === "SPACE_GROUP_LAB" && (
            <SpaceGroupExtinctionLab
              wavelength={wavelength}
              currentAllowedHkls={allowedHkls}
              onSyncToWorkbench={({ system: nextSys, lattice, hklText, probeHkl }) => {
                setSystem(nextSys);
                setLatticeParams(lattice);
                setHklInput(hklText);
                if (probeHkl) setProbe(probeHkl);
                setStageTab("VALIDATION");
              }}
              onSelectProbeHkl={(h, k, l) => syncActiveProbe(h, k, l)}
            />
          )}

          {/* TAB 6: BASIS CONTRAST / SUPERLATTICE */}
          {stageTab === "BASIS_CONTRAST" && (
            <BasisContrastExplorer
              wavelength={wavelength}
              onSelectProbeHkl={(h, k, l) => syncActiveProbe(h, k, l)}
            />
          )}

          {/* TAB 7: CROSS-LATTICE COMPARISON */}
          {stageTab === "CROSS_LATTICE" && (
            <CrossLatticeMatrix
              results={results}
              activeSystem={system}
              latticeParams={latticeParams}
              wavelength={wavelength}
              onSelectProbeHkl={(h, k, l) => syncActiveProbe(h, k, l, true)}
            />
          )}
        </section>
      </div>

      {/* Full-Width 3D Reciprocal Space & Ewald Sphere Optical Workbench */}
      <div id="reciprocal-ewald-bench" className="scroll-mt-6">
        <ReciprocalSpaceProbe3D
          system={system}
          hklInput={hklInput}
          setHklInput={setHklInput}
          maxIndex={maxIndex}
          validateSelectionRule={validateSelectionRule}
          parseHKLString={parseHKLString}
          latticeParams={latticeParams}
          wavelength={wavelength}
          onSystemChange={setSystem}
          onLatticeChange={setLatticeParams}
          onWavelengthChange={setWavelength}
        />
      </div>
    </div>
  );
};
