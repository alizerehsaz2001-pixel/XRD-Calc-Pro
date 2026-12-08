import React, { useState, useMemo } from "react";
import {
  RefreshCw,
  Download,
  CheckCircle2,
  AlertTriangle,
  Play,
  Terminal,
  Search,
  Package,
  Layers,
  Cpu,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  Loader2,
  XCircle
} from "lucide-react";
import { useSettings } from "../SettingsContext";
import { getThemeSpec } from "../../utils/themeSystem";

export interface PythonLibraryInfo {
  id: string;
  name: string;
  pipName: string;
  importName: string;
  distName: string;
  category:
    | "Core Scientific"
    | "XRD & Curve Fitting"
    | "Crystallography"
    | "Machine Learning"
    | "Visualization & Symbolic";
  tier: "core" | "lightweight" | "crystallography";
  role: string;
  studioKey?: string;
  installed: boolean;
  version: string | null;
  probeMs: number;
}

export interface PythonSuiteInfo {
  id: string;
  label: string;
  description: string;
  packages: string[];
}

export interface PythonCatalogData {
  runtime: {
    version: string;
    platform: string;
    executable: string;
  };
  summary: {
    total: number;
    installed: number;
    coreReady: number;
    coreTotal: number;
    lightweightReady: number;
    lightweightTotal: number;
    crystallographyReady: number;
    crystallographyTotal: number;
    probeDurationMs: number;
  };
  installing: boolean;
  activeInstallTarget: string | null;
  suites: PythonSuiteInfo[];
  libraries: PythonLibraryInfo[];
  installLogs: string[];
  checkedAt: string;
}

export interface PythonBenchmarkItem {
  id: string;
  name: string;
  status: "pass" | "fail" | "skipped";
  importMs: number;
  testMs: number;
  metric: string;
  detail: string;
}

export interface PythonBenchmarkReport {
  totalDurationMs: number;
  passedCount: number;
  testedCount: number;
  results: PythonBenchmarkItem[];
}

interface PythonLibraryManagerProps {
  catalog: PythonCatalogData | null;
  isLoading: boolean;
  installingTarget: string | null;
  lastInstallOutput: {
    target: string;
    success: boolean;
    durationMs: number;
    stdout: string;
    stderr: string;
  } | null;
  onRefresh: () => void;
  onInstallPackages: (packages: string[], label?: string) => Promise<void>;
  onInstallSuite: (suiteId: string, label?: string) => Promise<void>;
  onUseLibraryInForge: (lib: PythonLibraryInfo) => void;
}

const CATEGORIES = [
  "All",
  "Core Scientific",
  "XRD & Curve Fitting",
  "Crystallography",
  "Machine Learning",
  "Visualization & Symbolic"
] as const;

export const PythonLibraryManager: React.FC<PythonLibraryManagerProps> = ({
  catalog,
  isLoading,
  installingTarget,
  lastInstallOutput,
  onRefresh,
  onInstallPackages,
  onInstallSuite,
  onUseLibraryInForge
}) => {
  const { theme } = useSettings();
  const themeSpec = getThemeSpec(theme || "light");
  const isDark = themeSpec.isDark;

  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isBenchmarking, setIsBenchmarking] = useState<boolean>(false);
  const [benchmarkReport, setBenchmarkReport] = useState<PythonBenchmarkReport | null>(null);
  const [benchmarkError, setBenchmarkError] = useState<string | null>(null);
  const [showLogDrawer, setShowLogDrawer] = useState<boolean>(false);

  const benchmarkById = useMemo(() => {
    const map = new Map<string, PythonBenchmarkItem>();
    if (benchmarkReport) {
      for (const item of benchmarkReport.results) {
        map.set(item.id, item);
      }
    }
    return map;
  }, [benchmarkReport]);

  const filteredLibraries = useMemo(() => {
    if (!catalog) return [];
    const q = searchQuery.trim().toLowerCase();
    return catalog.libraries.filter((lib) => {
      const catOk = categoryFilter === "All" || lib.category === categoryFilter;
      const searchOk =
        !q ||
        lib.name.toLowerCase().includes(q) ||
        lib.id.toLowerCase().includes(q) ||
        lib.role.toLowerCase().includes(q) ||
        lib.category.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [catalog, categoryFilter, searchQuery]);

  const handleRunBenchmark = async () => {
    setIsBenchmarking(true);
    setBenchmarkError(null);
    try {
      const res = await fetch("/api/python/libraries/benchmark", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Benchmark failed to execute.");
      }
      setBenchmarkReport({
        totalDurationMs: data.totalDurationMs,
        passedCount: data.passedCount,
        testedCount: data.testedCount,
        results: data.results || []
      });
    } catch (err: any) {
      setBenchmarkError(err?.message || "Failed to execute Python self-test.");
    } finally {
      setIsBenchmarking(false);
    }
  };

  const surfaceCls = isDark
    ? "bg-slate-900/90 border-slate-800 text-slate-100"
    : "bg-white border-slate-200 text-slate-900";
  const subSurfaceCls = isDark
    ? "bg-slate-950/70 border-slate-800"
    : "bg-slate-50 border-slate-200";
  const mutedTextCls = isDark ? "text-slate-400" : "text-slate-600";
  const subtleTextCls = isDark ? "text-slate-500" : "text-slate-500";
  const dividerCls = isDark ? "border-slate-800" : "border-slate-200";

  const summary = catalog?.summary;
  const lightweightMissing = summary ? summary.lightweightTotal - summary.lightweightReady : 0;
  const crystMissing = summary ? summary.crystallographyTotal - summary.crystallographyReady : 0;

  return (
    <div className="space-y-4">
      {/* Runtime & Suite Action Bar */}
      <div className={`border rounded-xl p-4 ${surfaceCls}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Cpu className={`w-4 h-4 shrink-0 ${isDark ? "text-indigo-400" : "text-indigo-700"}`} />
              <span className="text-xs font-bold uppercase tracking-wider">
                Server Python Runtime
              </span>
              <span className={`text-xs font-mono tabular-nums ${mutedTextCls}`}>
                Python {catalog?.runtime.version || "3.x"} · {catalog?.runtime.platform || "linux"} ·{" "}
                {summary ? `${summary.installed}/${summary.total} libraries ready` : "Probing..."}
                {summary ? ` · ${summary.probeDurationMs} ms` : ""}
              </span>
            </div>
            <p className={`text-xs ${mutedTextCls}`}>
              Verified scientific suite pre-installed on the server with curated 1-click crystallography packages and numerical self-test diagnostics.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              onClick={onRefresh}
              disabled={isLoading || Boolean(installingTarget)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isDark
                  ? "bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                  : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>

            <button
              onClick={handleRunBenchmark}
              disabled={isBenchmarking || Boolean(installingTarget)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isDark
                  ? "bg-emerald-950/60 border-emerald-700/60 text-emerald-300 hover:bg-emerald-900/60 disabled:opacity-50"
                  : "bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
              }`}
            >
              {isBenchmarking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{isBenchmarking ? "Running Self-Test..." : "Run Self-Test"}</span>
            </button>

            {lightweightMissing > 0 && (
              <button
                onClick={() => onInstallSuite("lightweight_scientific", "Lightweight Scientific Suite")}
                disabled={Boolean(installingTarget)}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                {installingTarget === "Lightweight Scientific Suite" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Install Lightweight Suite ({lightweightMissing})</span>
              </button>
            )}

            <button
              onClick={() => {
                setShowLogDrawer(true);
                onInstallSuite("crystallography_suite", "Crystallography Suite");
              }}
              disabled={Boolean(installingTarget) || crystMissing === 0}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                crystMissing === 0
                  ? isDark
                    ? "bg-slate-900 border-slate-800 text-slate-500 cursor-default"
                    : "bg-slate-100 border-slate-200 text-slate-500 cursor-default"
                  : "bg-indigo-600 hover:bg-indigo-500 border-indigo-600 text-white disabled:opacity-50"
              }`}
            >
              {installingTarget === "Crystallography Suite" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : crystMissing === 0 ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Layers className="w-3.5 h-3.5" />
              )}
              <span>
                {crystMissing === 0
                  ? "Crystallography Suite Ready"
                  : `Install Crystallography Suite (${crystMissing})`}
              </span>
            </button>
          </div>
        </div>

        {/* Active Install Progress Notice */}
        {installingTarget && (
          <div
            className={`mt-3 pt-3 border-t ${dividerCls} flex items-center justify-between gap-3 text-xs font-mono`}
          >
            <div className="flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500 shrink-0" />
              <span>
                Installing <strong>{installingTarget}</strong> via curated allowlisted pip subprocess...
              </span>
            </div>
            <span className={subtleTextCls}>Other installs locked until completion</span>
          </div>
        )}
      </div>

      {/* Precision KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`border rounded-xl p-3.5 ${surfaceCls}`}>
          <div className={`text-[10px] font-bold uppercase tracking-wider ${subtleTextCls}`}>
            Installed Stack
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold font-mono tabular-nums">
              {summary ? `${summary.installed} / ${summary.total}` : "—"}
            </span>
            <span className={`text-[11px] font-mono ${mutedTextCls}`}>
              Core {summary ? `${summary.coreReady}/${summary.coreTotal}` : "—"}
            </span>
          </div>
        </div>

        <div className={`border rounded-xl p-3.5 ${surfaceCls}`}>
          <div className={`text-[10px] font-bold uppercase tracking-wider ${subtleTextCls}`}>
            Lightweight Scientific Tier
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              className={`text-xl font-bold font-mono tabular-nums ${
                summary && summary.lightweightReady === summary.lightweightTotal
                  ? isDark
                    ? "text-emerald-400"
                    : "text-emerald-700"
                  : ""
              }`}
            >
              {summary ? `${summary.lightweightReady} / ${summary.lightweightTotal}` : "—"}
            </span>
            <span className={`text-[11px] font-mono ${mutedTextCls}`}>Default Verified</span>
          </div>
        </div>

        <div className={`border rounded-xl p-3.5 ${surfaceCls}`}>
          <div className={`text-[10px] font-bold uppercase tracking-wider ${subtleTextCls}`}>
            Crystallography Suite
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold font-mono tabular-nums">
              {summary ? `${summary.crystallographyReady} / ${summary.crystallographyTotal}` : "—"}
            </span>
            <span className={`text-[11px] font-mono ${mutedTextCls}`}>1-Click On-Demand</span>
          </div>
        </div>

        <div className={`border rounded-xl p-3.5 ${surfaceCls}`}>
          <div className={`text-[10px] font-bold uppercase tracking-wider ${subtleTextCls}`}>
            Numerical Self-Test
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              className={`text-xl font-bold font-mono tabular-nums ${
                benchmarkReport
                  ? benchmarkReport.passedCount === benchmarkReport.testedCount
                    ? isDark
                      ? "text-emerald-400"
                      : "text-emerald-700"
                    : "text-amber-500"
                  : mutedTextCls
              }`}
            >
              {benchmarkReport
                ? `${benchmarkReport.passedCount} / ${benchmarkReport.testedCount} Pass`
                : "Not Run"}
            </span>
            <span className={`text-[11px] font-mono tabular-nums ${mutedTextCls}`}>
              {benchmarkReport ? `${benchmarkReport.totalDurationMs} ms` : "Click Self-Test"}
            </span>
          </div>
        </div>
      </div>

      {benchmarkError && (
        <div
          className={`border rounded-xl px-4 py-3 text-xs flex items-center gap-2 ${
            isDark
              ? "bg-rose-950/40 border-rose-800 text-rose-300"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{benchmarkError}</span>
        </div>
      )}

      {/* Filter Toolbar & Tabular Package Catalog */}
      <div className={`border rounded-xl overflow-hidden ${surfaceCls}`}>
        <div
          className={`px-4 py-3 border-b ${dividerCls} flex flex-col md:flex-row md:items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 custom-scrollbar">
            {CATEGORIES.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? "bg-indigo-600 text-white"
                      : isDark
                      ? "text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-56 shrink-0">
            <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${subtleTextCls}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter libraries..."
              className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none ${
                isDark
                  ? "bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-indigo-500"
                  : "bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500"
              }`}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr
                className={`border-b ${dividerCls} text-[10px] font-bold uppercase tracking-wider ${subtleTextCls} ${
                  isDark ? "bg-slate-950/60" : "bg-slate-50"
                }`}
              >
                <th className="py-2.5 px-4">Library & Scientific Role</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Category · Tier</th>
                <th className="py-2.5 px-3 whitespace-nowrap text-right">Version</th>
                <th className="py-2.5 px-3 whitespace-nowrap text-right">Timing</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Self-Test Diagnostics</th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">Action</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-200"}`}>
              {filteredLibraries.map((lib) => {
                const bench = benchmarkById.get(lib.id);
                const isThisInstalling = installingTarget === lib.name || installingTarget === lib.id;
                const tierLabel =
                  lib.tier === "core"
                    ? "Core"
                    : lib.tier === "lightweight"
                    ? "Default Suite"
                    : "On-Demand";

                return (
                  <tr
                    key={lib.id}
                    className={`text-xs transition-colors ${
                      isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50/90"
                    }`}
                  >
                    <td className="py-3 px-4 align-top">
                      <div className="flex items-center gap-2">
                        <Package
                          className={`w-3.5 h-3.5 shrink-0 ${
                            lib.installed
                              ? isDark
                                ? "text-emerald-400"
                                : "text-emerald-600"
                              : subtleTextCls
                          }`}
                        />
                        <span className="font-bold">{lib.name}</span>
                        <span className={`font-mono text-[11px] ${subtleTextCls}`}>{lib.pipName}</span>
                      </div>
                      <p className={`text-[11px] mt-0.5 leading-snug ${mutedTextCls}`}>{lib.role}</p>
                    </td>

                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      <div className="font-medium">{lib.category}</div>
                      <div className={`text-[11px] font-mono ${subtleTextCls}`}>{tierLabel}</div>
                    </td>

                    <td className="py-3 px-3 align-top text-right whitespace-nowrap font-mono tabular-nums">
                      {lib.installed ? (
                        <span className={isDark ? "text-emerald-400 font-semibold" : "text-emerald-700 font-semibold"}>
                          {lib.version ? `v${lib.version}` : "Installed"}
                        </span>
                      ) : (
                        <span className={subtleTextCls}>—</span>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top text-right whitespace-nowrap font-mono tabular-nums">
                      {bench && bench.status !== "skipped" ? (
                        <div>
                          <div>{bench.importMs.toFixed(1)} ms</div>
                          <div className={`text-[10px] ${subtleTextCls}`}>
                            test {bench.testMs.toFixed(1)} ms
                          </div>
                        </div>
                      ) : lib.installed ? (
                        <span className={mutedTextCls}>{lib.probeMs.toFixed(1)} ms</span>
                      ) : (
                        <span className={subtleTextCls}>—</span>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top">
                      {bench ? (
                        bench.status === "pass" ? (
                          <div className="space-y-0.5">
                            <div
                              className={`font-mono text-[11px] font-semibold flex items-center gap-1 ${
                                isDark ? "text-emerald-400" : "text-emerald-700"
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{bench.metric}</span>
                            </div>
                            <div className={`text-[10px] ${mutedTextCls}`}>{bench.detail}</div>
                          </div>
                        ) : bench.status === "fail" ? (
                          <div className="space-y-0.5">
                            <div className="font-mono text-[11px] font-semibold text-rose-500 flex items-center gap-1">
                              <XCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>Failed</span>
                            </div>
                            <div className={`text-[10px] ${mutedTextCls}`}>{bench.detail}</div>
                          </div>
                        ) : (
                          <span className={`text-[11px] font-mono ${subtleTextCls}`}>Not installed</span>
                        )
                      ) : (
                        <span className={`text-[11px] font-mono ${subtleTextCls}`}>
                          {lib.installed ? "Ready · run self-test" : "Available for 1-click install"}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      {lib.installed ? (
                        lib.studioKey ? (
                          <button
                            onClick={() => onUseLibraryInForge(lib)}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                              isDark
                                ? "bg-slate-950 border-slate-700 text-indigo-300 hover:bg-indigo-950/60 hover:border-indigo-500/50"
                                : "bg-white border-slate-300 text-indigo-700 hover:bg-indigo-50 hover:border-indigo-300"
                            }`}
                          >
                            <span>Open in Forge</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <span
                            className={`text-[11px] font-mono ${
                              isDark ? "text-emerald-400" : "text-emerald-700"
                            }`}
                          >
                            Verified
                          </span>
                        )
                      ) : (
                        <button
                          onClick={() => {
                            setShowLogDrawer(true);
                            onInstallPackages([lib.id], lib.name);
                          }}
                          disabled={Boolean(installingTarget)}
                          className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                        >
                          {isThisInstalling ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Download className="w-3 h-3" />
                          )}
                          <span>{isThisInstalling ? "Installing..." : `Install ${lib.name}`}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredLibraries.length === 0 && (
                <tr>
                  <td colSpan={6} className={`py-8 text-center text-xs ${mutedTextCls}`}>
                    {isLoading
                      ? "Probing server Python environment..."
                      : "No libraries match the current filter."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Expandable Diagnostics & Pip Install Output Drawer */}
      <div className={`border rounded-xl overflow-hidden ${surfaceCls}`}>
        <button
          onClick={() => setShowLogDrawer((v) => !v)}
          className={`w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold transition-colors ${
            isDark ? "hover:bg-slate-800/50" : "hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center gap-2 font-mono">
            <Terminal className="w-3.5 h-3.5 text-indigo-500" />
            <span>Pip Installer & Runtime Activity Log</span>
            {lastInstallOutput && (
              <span
                className={`text-[11px] ${
                  lastInstallOutput.success
                    ? isDark
                      ? "text-emerald-400"
                      : "text-emerald-700"
                    : "text-rose-500"
                }`}
              >
                · Last: {lastInstallOutput.target} ({lastInstallOutput.success ? "OK" : "Error"} ·{" "}
                {(lastInstallOutput.durationMs / 1000).toFixed(1)}s)
              </span>
            )}
          </div>
          {showLogDrawer ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showLogDrawer && (
          <div className={`border-t ${dividerCls} p-4 space-y-3 ${subSurfaceCls}`}>
            {lastInstallOutput && (
              <div className="space-y-2">
                <div className="text-[11px] font-mono font-semibold">
                  Last Installation Output — {lastInstallOutput.target}
                </div>
                {lastInstallOutput.stdout && (
                  <pre
                    className={`p-3 rounded-lg border text-[11px] font-mono overflow-x-auto whitespace-pre-wrap max-h-52 custom-scrollbar ${
                      isDark
                        ? "bg-slate-950 border-slate-800 text-emerald-300"
                        : "bg-white border-slate-200 text-slate-800"
                    }`}
                  >
                    {lastInstallOutput.stdout}
                  </pre>
                )}
                {lastInstallOutput.stderr && (
                  <pre
                    className={`p-3 rounded-lg border text-[11px] font-mono overflow-x-auto whitespace-pre-wrap max-h-40 custom-scrollbar ${
                      isDark
                        ? "bg-rose-950/30 border-rose-800 text-rose-300"
                        : "bg-rose-50 border-rose-200 text-rose-800"
                    }`}
                  >
                    {lastInstallOutput.stderr}
                  </pre>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <div className={`text-[10px] font-bold uppercase tracking-wider ${subtleTextCls}`}>
                Server Environment Log
              </div>
              <pre
                className={`p-3 rounded-lg border text-[11px] font-mono overflow-x-auto whitespace-pre-wrap max-h-40 custom-scrollbar ${
                  isDark
                    ? "bg-slate-950 border-slate-800 text-slate-300"
                    : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                {catalog?.installLogs && catalog.installLogs.length > 0
                  ? catalog.installLogs.join("\n")
                  : "Python environment ready."}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
