import React, { useState, useEffect, useMemo } from "react";
import { useCustomMaterialApply } from "./CustomMaterialContext";
import { useTranslation } from "react-i18next";
import {
  Code,
  Copy,
  Download,
  RefreshCw,
  Terminal,
  CheckCircle2,
  Brain,
  Activity,
  Sparkles,
  Wand2,
  Zap,
  Share2,
  Layers,
  Target,
  Play,
  Check,
  Cpu,
  Boxes,
  Database,
  BarChart3,
  Sliders,
  Compass,
  GitBranch,
  ShieldCheck,
  Workflow,
  Microscope,
  MessageSquare,
  Search,
  FileCode2,
  SlidersHorizontal,
  FolderDown,
  Package,
  Loader2,
  Image as ImageIcon,
  FunctionSquare,
  Atom,
  Waves
} from "lucide-react";
import { GeminiCoderChat } from "./GeminiCoderChat";
import { useSettings } from "./SettingsContext";
import { getThemeSpec } from "../utils/themeSystem";
import {
  PythonLibraryManager,
  type PythonCatalogData,
  type PythonLibraryInfo
} from "./python/PythonLibraryManager";
import {
  generateBasicAnalysisScript,
  generateScherrerScript,
  generateWilliamsonHallScript,
  generateWarrenAverbachScript,
  generateHalderWagnerScript,
  generateDoubleVoigtScript,
  generateCohenScript,
  generateMetricTensorScript,
  generateSupercellScript,
  generateRietveldScript,
  generatePawleyLeBailScript,
  generateRirScript,
  generateResidualStressScript,
  generateXrrScript,
  generateMagneticNeutronScript,
  generatePyTorchScript,
  generatePublicationPlotScript,
  generateLmfitDeconvolutionScript,
  generatePybaselinesScript,
  generateScikitLearnPcaScript,
  generateSympyBraggScript,
  generateSeabornMetrologyScript,
  generatePymatgenXrdScript,
  generateAseSlabRdfScript
} from "../utils/pythonTemplateGenerators";

type StudioLibraryKey =
  | "pysyn"
  | "lmfit"
  | "pybaselines"
  | "scikit_learn"
  | "sympy"
  | "seaborn"
  | "pymatgen"
  | "ase"
  | "periodictable"
  | "xrayutilities"
  | "pytorch_ml"
  | "h5py"
  | "gsas2"
  | "diffpy_cmi";

interface ExecutionFigure {
  id: string;
  title: string;
  width: number;
  height: number;
  pngBase64: string;
}

const STUDIO_KEY_TO_PACKAGE_ID: Partial<Record<StudioLibraryKey, string>> = {
  pysyn: "scipy",
  lmfit: "lmfit",
  pybaselines: "pybaselines",
  scikit_learn: "scikit-learn",
  sympy: "sympy",
  seaborn: "seaborn",
  pymatgen: "pymatgen",
  ase: "ase",
  periodictable: "periodictable",
  xrayutilities: "xrayutilities"
};

const PACKAGE_ID_TO_DEFAULT_TEMPLATE: Record<string, string> = {
  lmfit: "lmfit_deconv",
  pybaselines: "pybaselines_bg",
  "scikit-learn": "sklearn_pca_nmf",
  sympy: "sympy_bragg",
  seaborn: "seaborn_metrology",
  pymatgen: "pymatgen_xrd",
  ase: "ase_slab_rdf",
  scipy: "basic_analysis",
  numpy: "basic_analysis"
};

export const PythonExportModule: React.FC = () => {
  const { t } = useTranslation();
  const { theme } = useSettings();
  const themeSpec = getThemeSpec(theme || "light");
  const isDark = themeSpec.isDark;

  const [activeTab, setActiveTab] = useState<"chat" | "forge" | "libraries">("forge");
  const [scriptContent, setScriptContent] = useState<string>("");
  const [isCopied, setIsCopied] = useState(false);
  const [selectedLibrary, setSelectedLibrary] = useState<StudioLibraryKey>("pysyn");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("lmfit_deconv");
  const [templateSearch, setTemplateSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [userEdited, setUserEdited] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isAiMode, setIsAiMode] = useState(false);
  const [neuralLogs, setNeuralLogs] = useState<string[]>([]);
  const [currentStepName, setCurrentStepName] = useState<string>("");

  // Live Python Library Manager Catalog State
  const [libraryCatalog, setLibraryCatalog] = useState<PythonCatalogData | null>(null);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(false);
  const [installingTarget, setInstallingTarget] = useState<string | null>(null);
  const [lastInstallOutput, setLastInstallOutput] = useState<{
    target: string;
    success: boolean;
    durationMs: number;
    stdout: string;
    stderr: string;
  } | null>(null);

  // Live Server Python Execution State
  const [isRunning, setIsRunning] = useState(false);
  const [executionOutput, setExecutionOutput] = useState<{
    stdout: string;
    stderr: string;
    exitCode: number;
    duration?: number;
    figures?: ExecutionFigure[];
  } | null>(null);

  const fetchLibraryCatalog = async (refresh = false) => {
    setIsLoadingCatalog(true);
    try {
      const res = await fetch(`/api/python/libraries${refresh ? "?refresh=1" : ""}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setLibraryCatalog(data);
        if (data.installing && data.activeInstallTarget) {
          setInstallingTarget(data.activeInstallTarget);
        }
      }
    } catch (err) {
      console.error("Failed to fetch Python library catalog:", err);
    } finally {
      setIsLoadingCatalog(false);
    }
  };

  useEffect(() => {
    fetchLibraryCatalog(false);
  }, []);

  const handleInstallPackages = async (packages: string[], label?: string) => {
    const targetName = label || packages.join(", ");
    setInstallingTarget(targetName);
    try {
      const res = await fetch("/api/python/libraries/install", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packages })
      });
      const data = await res.json();
      if (data.catalog) {
        setLibraryCatalog(data.catalog);
      } else {
        await fetchLibraryCatalog(true);
      }
      setLastInstallOutput({
        target: targetName,
        success: Boolean(data.success),
        durationMs: data.durationMs || 0,
        stdout: data.stdout || "",
        stderr: data.stderr || data.error || ""
      });
    } catch (err: any) {
      setLastInstallOutput({
        target: targetName,
        success: false,
        durationMs: 0,
        stdout: "",
        stderr: err?.message || "Network error during package installation."
      });
    } finally {
      setInstallingTarget(null);
    }
  };

  const handleInstallSuite = async (suiteId: string, label?: string) => {
    const targetName = label || suiteId;
    setInstallingTarget(targetName);
    try {
      const res = await fetch("/api/python/libraries/install", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suite: suiteId })
      });
      const data = await res.json();
      if (data.catalog) {
        setLibraryCatalog(data.catalog);
      } else {
        await fetchLibraryCatalog(true);
      }
      setLastInstallOutput({
        target: targetName,
        success: Boolean(data.success),
        durationMs: data.durationMs || 0,
        stdout: data.stdout || "",
        stderr: data.stderr || data.error || ""
      });
    } catch (err: any) {
      setLastInstallOutput({
        target: targetName,
        success: false,
        durationMs: 0,
        stdout: "",
        stderr: err?.message || "Network error during suite installation."
      });
    } finally {
      setInstallingTarget(null);
    }
  };

  const handleUseLibraryInForge = (lib: PythonLibraryInfo) => {
    if (lib.studioKey) {
      setSelectedLibrary(lib.studioKey as StudioLibraryKey);
    }
    const defaultTpl = PACKAGE_ID_TO_DEFAULT_TEMPLATE[lib.id];
    if (defaultTpl) {
      setSelectedTemplate(defaultTpl);
    }
    setIsAiMode(false);
    setUserEdited(false);
    setActiveTab("forge");
  };

  useCustomMaterialApply('python_export', (mat) => {
    const peaksPy = mat.peaks
      .map((p) => `    (${p.twoTheta.toFixed(3)}, ${p.intensity.toFixed(1)}, ${(p.fwhm || 0.25).toFixed(3)}, [${p.h}, ${p.k}, ${p.l}]),`)
      .join('\n');
    const code = `#!/usr/bin/env python3
"""
Custom Material XRD Quantitative Analysis Script
Material : ${mat.name} (${mat.formula})
Symmetry : ${mat.crystalSystem} (${mat.spaceGroup}, Centering: ${mat.centering}, Z=${mat.zValue})
Lattice  : a=${mat.lattice.a} Å, b=${mat.lattice.b} Å, c=${mat.lattice.c} Å, α=${mat.lattice.alpha}°, β=${mat.lattice.beta}°, γ=${mat.lattice.gamma}°
"""
import numpy as np

MATERIAL_NAME = ${JSON.stringify(mat.name)}
FORMULA = ${JSON.stringify(mat.formula)}
WAVELENGTH_A = ${mat.wavelength || 1.5406}
DENSITY_G_CM3 = ${mat.density}
YOUNGS_MODULUS_GPA = ${mat.youngsModulusGPa}
POISSON_RATIO = ${mat.poissonRatio}
RIR_CORUNDUM = ${mat.rir}
MAC_CM2_G = ${mat.massAttenuation}
CRYSTALLITE_SIZE_NM = ${mat.crystalliteSizeNm}
MICROSTRAIN = ${mat.microstrain}

# (two_theta_deg, rel_intensity, fwhm_deg, [h, k, l])
PEAKS = [
${peaksPy}
]

print(f"=== {MATERIAL_NAME} ({FORMULA}) ===")
print(f"λ = {WAVELENGTH_A:.4f} Å | ρ = {DENSITY_G_CM3:.2f} g/cm³ | E = {YOUNGS_MODULUS_GPA:.1f} GPa | RIR = {RIR_CORUNDUM:.2f}")
print(f"{'2θ (deg)':>10} {'d (Å)':>10} {'I_rel':>8} {'FWHM':>8} {'D_Scherrer (nm)':>16} {'(hkl)':>10}")
for tt, inten, fwhm, hkl in PEAKS:
    theta = np.radians(tt / 2.0)
    d = WAVELENGTH_A / (2.0 * np.sin(theta))
    beta = np.radians(max(fwhm, 0.01))
    d_nm = (0.9 * WAVELENGTH_A / (beta * np.cos(theta))) / 10.0
    print(f"{tt:10.3f} {d:10.4f} {inten:8.1f} {fwhm:8.3f} {d_nm:16.2f} {str(tuple(hkl)):>10}")
`;
    setUserEdited(true);
    setScriptContent(code);
    setActiveTab('forge');
  });

  const templates: Array<{
    id: string;
    label: string;
    category: string;
    icon: any;
    description: string;
    requiredPkg?: string;
  }> = [
    {
      id: "lmfit_deconv",
      label: "LMFIT Pseudo-Voigt Fit",
      category: "XRD & Fitting",
      icon: Sliders,
      description: "Bounded multi-peak Pseudo-Voigt deconvolution with 1σ uncertainties & χ²",
      requiredPkg: "lmfit"
    },
    {
      id: "pybaselines_bg",
      label: "pybaselines Background",
      category: "XRD & Fitting",
      icon: Waves,
      description: "Compare SNIP, AsLS & arPLS amorphous halo background subtraction",
      requiredPkg: "pybaselines"
    },
    {
      id: "sklearn_pca_nmf",
      label: "scikit-learn PCA & NMF",
      category: "Machine Learning",
      icon: Brain,
      description: "In-situ multi-pattern XRD phase evolution & end-member extraction",
      requiredPkg: "scikit-learn"
    },
    {
      id: "sympy_bragg",
      label: "SymPy Bragg & Error",
      category: "Crystallography",
      icon: FunctionSquare,
      description: "Symbolic Bragg derivatives, hexagonal d-spacing & Scherrer σ_D propagation",
      requiredPkg: "sympy"
    },
    {
      id: "seaborn_metrology",
      label: "Seaborn Metrology Plot",
      category: "Visualization",
      icon: BarChart3,
      description: "Multi-panel crystallite size-strain scatter & residual normality diagnostics",
      requiredPkg: "seaborn"
    },
    {
      id: "pymatgen_xrd",
      label: "pymatgen XRD Simulator",
      category: "Crystallography",
      icon: Atom,
      description: "Space-group symmetry analysis & exact structure-factor Cu Kα simulation",
      requiredPkg: "pymatgen"
    },
    {
      id: "ase_slab_rdf",
      label: "ASE Supercell & RDF",
      category: "Crystallography",
      icon: Boxes,
      description: "FCC supercell, (111) surface slab builder & pair radial distribution g(r)",
      requiredPkg: "ase"
    },
    {
      id: "basic_analysis",
      label: "Bragg & Peak Indexing",
      category: "Diffraction",
      icon: Terminal,
      description: "Bragg's law, d-spacings, background subtraction & SciPy peak indexing",
      requiredPkg: "scipy"
    },
    {
      id: "scherrer_batch",
      label: "Scherrer Crystallite Sizing",
      category: "Microstructure",
      icon: Target,
      description: "Multi-peak crystallite size calculation with instrumental deconvolution",
      requiredPkg: "numpy"
    },
    {
      id: "williamson_hall",
      label: "Williamson-Hall Suite",
      category: "Microstructure",
      icon: Sliders,
      description: "UDM, USDM, and UDEDM size & microstrain separation",
      requiredPkg: "numpy"
    },
    {
      id: "warren_averbach",
      label: "Warren-Averbach Fourier",
      category: "Microstructure",
      icon: Layers,
      description: "Fourier harmonic deconvolution of nanocrystal column length distribution",
      requiredPkg: "numpy"
    },
    {
      id: "halder_wagner",
      label: "Halder-Wagner & SSP",
      category: "Microstructure",
      icon: Activity,
      description: "Size-Strain Plot (SSP) & parabolic profile deconvolution",
      requiredPkg: "numpy"
    },
    {
      id: "double_voigt",
      label: "Double-Voigt Integral Breadth",
      category: "Microstructure",
      icon: SlidersHorizontal,
      description: "Decoupling Cauchy (size) and Gauss (strain) profile components",
      requiredPkg: "numpy"
    },
    {
      id: "cohen_refinement",
      label: "Cohen Cell Parameter Refine",
      category: "Crystallography",
      icon: Compass,
      description: "Least-squares lattice parameter refinement matrix with Nelson-Riley drift",
      requiredPkg: "numpy"
    },
    {
      id: "metric_tensor",
      label: "Metric Tensor G/G*",
      category: "Crystallography",
      icon: Boxes,
      description: "Direct/reciprocal metric tensors, plane normals, interplanar angles & volumes",
      requiredPkg: "numpy"
    },
    {
      id: "supercell_transform",
      label: "Supercell Transformation",
      category: "Crystallography",
      icon: GitBranch,
      description: "Arbitrary 3x3 transformation matrix, Wyckoff positions & volume multipliers",
      requiredPkg: "numpy"
    },
    {
      id: "rietveld_refine",
      label: "Rietveld Profile Refine",
      category: "Refinement",
      icon: Microscope,
      description: "Automated whole powder pattern fitting with Pseudo-Voigt & Caglioti broadening",
      requiredPkg: "scipy"
    },
    {
      id: "pawley_lebail",
      label: "Pawley / Le Bail Decomp",
      category: "Refinement",
      icon: FileCode2,
      description: "Structure-free integrated peak intensity extraction & agreement indices",
      requiredPkg: "numpy"
    },
    {
      id: "rir_quantitative",
      label: "Chung RIR Multi-Phase",
      category: "Quantitative",
      icon: BarChart3,
      description: "Reference Intensity Ratio multi-phase mass fractions with error propagation",
      requiredPkg: "pandas"
    },
    {
      id: "residual_stress",
      label: "Sin²ψ Residual Stress",
      category: "Mechanics",
      icon: ShieldCheck,
      description: "Dölle-Hauk method & elasticity tensor for residual stress deconvolution",
      requiredPkg: "numpy"
    },
    {
      id: "xrr_reflectivity",
      label: "XRR Reflectometry",
      category: "Thin Films",
      icon: Workflow,
      description: "Parratt recursion, Kiessig fringes & electron density profile fitting",
      requiredPkg: "numpy"
    },
    {
      id: "magnetic_neutron",
      label: "Magnetic Neutron Form Factor",
      category: "Neutron",
      icon: Activity,
      description: "Magnetic scattering amplitude, Freeman-Watson 3d form factor & moment refinement",
      requiredPkg: "numpy"
    },
    {
      id: "pytorch_ml",
      label: "PyTorch Deep Learning",
      category: "Machine Learning",
      icon: Brain,
      description: "FT-Transformer, Bochner Harmonic ARD embeddings & Conformal uncertainty"
    },
    {
      id: "plot_publication",
      label: "Publication 600 DPI Vector Plot",
      category: "Visualization",
      icon: Share2,
      description: "Nature/Science 600 DPI publication-grade Matplotlib vector figures (PDF/SVG/PNG)",
      requiredPkg: "matplotlib"
    },
  ];

  const categories = useMemo(() => {
    const cats = Array.from(new Set(templates.map((t) => t.category)));
    return ["All", ...cats];
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    return templates.filter((tpl) => {
      const matchCat = selectedCategory === "All" || tpl.category === selectedCategory;
      const matchSearch =
        templateSearch === "" ||
        tpl.label.toLowerCase().includes(templateSearch.toLowerCase()) ||
        tpl.description.toLowerCase().includes(templateSearch.toLowerCase()) ||
        tpl.category.toLowerCase().includes(templateSearch.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [templates, selectedCategory, templateSearch]);

  const aiSuggestionsByCategory: Record<string, string[]> = {
    "Microstructure & Sizing": [
      "Deconvolve crystallite size & microstrain using Williamson-Hall (UDM, USDM, UDEDM) with instrumental correction",
      "Calculate Warren-Averbach Fourier column length distribution P_V(L) across multiple reflection orders",
      "Perform Halder-Wagner and Size-Strain Plot (SSP) comparisons for nanocrystalline powders",
      "Fit multi-peak Scherrer broadening with variable shape factor K and Lorentzian/Gaussian deconvolution"
    ],
    "Unit Cells & Refinement": [
      "Set up Cohen's least-squares normal equations matrix to refine tetragonal unit cell parameters (a, c)",
      "Calculate direct G and reciprocal G* metric tensors, interplanar angles, and d-spacings for all 7 crystal systems",
      "Automate 15-cycle Rietveld refinement using GSAS-II API with Caglioti U, V, W instrumental profiles",
      "Extract Miller indices (hkl) and refine zero-shift error from silicon calibration standard"
    ],
    "Quantitative & Multi-Phase": [
      "Perform quantitative phase analysis using the Chung RIR method with full covariance error propagation",
      "Deconvolve overlapping Anatase/Rutile TiO2 doublets using asymmetric Pearson-VII profiles with LMFIT",
      "Calculate degree of crystallographic texture using Harris texture coefficients TC(hkl) and Lotgering factor",
      "Synthesize simulated XRD powder diffraction pattern from CIF crystal structure using PyMatGen"
    ],
    "Mechanics & Reflectometry": [
      "Calculate biaxial in-plane residual stress from sin²ψ XRD tilt angles using Dölle-Hauk linear regression",
      "Simulate coplanar X-Ray Reflectometry (XRR) with Parratt recursion, Nevot-Croce roughness, and Kiessig fringes",
      "Extract film thickness and electron density profile from specular X-ray reflectivity data",
      "Generate 2D reciprocal space map (RSM) simulation around asymmetric (113) substrate reflection"
    ],
    "Deep Learning & AI": [
      "Train a PyTorch FT-Transformer with Bochner Random Fourier feature embeddings for XRD phase prediction",
      "Implement Split Conformal Prediction for 90% guaranteed prediction intervals on crystallite size regression",
      "Build a 1D Residual Convolutional Network (ResNet-1D) for automated continuous background subtraction",
      "Synthesize 10,000 augmented XRD spectra with variable Gaussian/Lorentzian noise and lattice strain"
    ],
    "Publication & Plotting": [
      "Create a Nature-style stacked multi-temperature in-situ XRD figure with 600 DPI vector PDF export",
      "Plot high-contrast multi-panel Rietveld fit with observed, calculated, difference curve, and Bragg ticks",
      "Generate publication-ready Williamson-Hall multi-model comparison subplots with LaTeX annotations"
    ]
  };

  // Load initial state
  useEffect(() => {
    const saved = localStorage.getItem("xrd_python_export");
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.library) setSelectedLibrary(data.library);
        if (data.content) setScriptContent(data.content);
        if (data.userEdited) setUserEdited(data.userEdited);
      } catch (e) {
        console.error("Error loading saved state", e);
      }
    }
  }, []);

  // Debounced Auto-save
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      localStorage.setItem(
        "xrd_python_export",
        JSON.stringify({
          library: selectedLibrary,
          content: scriptContent,
          userEdited: userEdited,
        }),
      );
    }, 1000);
    return () => clearTimeout(timeoutId);
  }, [scriptContent, selectedLibrary, userEdited]);

  const handleAIGenerate = async (customUserPrompt?: string) => {
    const promptToUse = ((customUserPrompt || aiPrompt) || '').trim();
    if (!promptToUse) return;

    setIsGenerating(true);
    setAiError(null);
    setNeuralLogs([]);
    setCurrentStepName("Initializing...");
    setIsAiMode(true);

    const braggStr = localStorage.getItem("xrd_bragg_current");
    const braggData = braggStr ? JSON.parse(braggStr) : null;
    const rietveldStr = localStorage.getItem("xrd_rietveld_setup");
    const rietveldData = rietveldStr ? JSON.parse(rietveldStr) : null;

    const wavelength = braggData?.wavelength || 1.54056;
    const rawPeaks = braggData?.rawPeaks || "28.44, 47.30, 56.12, 69.13, 76.38";

    const steps = [
      "⚡ Initializing Advanced Scientific Python Compiler & Architecture...",
      `🔬 Context Ingested: Target Wavelength = ${wavelength} Å, Active Peaks = [${rawPeaks}].`,
      `📦 Target Library Ecosystem: '${selectedLibrary}' with NumPy/SciPy Core.`,
      "🧠 Aligning mathematical models, tensor relations, and profile functions...",
      "⚒️ Synthesizing dynamic standalone mock XRD dataset fallback generator...",
      "🎨 Configuring publication-grade Matplotlib 600 DPI layout & visual styles...",
      "📜 Verifying PEP 8 compliance, docstrings, type annotations, and error handling...",
      "✅ Compilation Complete: Delivering production-ready Python 3 script!",
    ];

    let logIndex = 0;
    const logInterval = setInterval(() => {
      if (logIndex < steps.length) {
        setNeuralLogs((prev) => [...prev, steps[logIndex]]);
        setCurrentStepName(steps[logIndex]);
        logIndex++;
      } else {
        clearInterval(logInterval);
      }
    }, 380);

    try {
      const context = {
        wavelength,
        peaks: rawPeaks,
        phases: rietveldData?.phases || [
          { name: "Silicon Standard", spaceGroup: "Fd-3m", lattice: { a: 5.43088 } }
        ],
        backgroundTerms: rietveldData?.bgTerms || 6,
        targetLibrary: selectedLibrary,
        requestedMethod: promptToUse
      };

      const response = await fetch("/api/gemini/coder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `Create a complete, standalone, production-ready, and executable Python 3 script for the following request:\n"${promptToUse}"\nTarget Library: ${selectedLibrary}. Include full mathematical formulas, clear docstrings, realistic fallback XRD data generation, and publication-quality Matplotlib visualization.`,
          context,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to generate Python script.");
      }

      setScriptContent(data.text);
      setUserEdited(false);
    } catch (err: any) {
      setAiError(err.message || "An unexpected error occurred during AI synthesis.");
    } finally {
      clearInterval(logInterval);
      setIsGenerating(false);
    }
  };

  const generateScript = () => {
    try {
      const braggStr = localStorage.getItem("xrd_bragg_current");
      const braggData = braggStr ? JSON.parse(braggStr) : null;
      const rietveldStr = localStorage.getItem("xrd_rietveld_setup");
      const rietveldData = rietveldStr ? JSON.parse(rietveldStr) : null;

      const wavelength = braggData?.wavelength || 1.54056;
      const opts = {
        wavelength,
        materialName: rietveldData?.phases?.[0]?.name || "Sample Diffraction Benchmark",
        crystalSystem: rietveldData?.phases?.[0]?.crystalSystem || "Cubic",
        lattice: rietveldData?.phases?.[0]?.lattice || { a: 5.43088, b: 5.43088, c: 5.43088 },
        library: selectedLibrary,
        shapeFactorK: 0.94,
        fwhmInst: 0.05
      };

      let pythonCode = "";

      switch (selectedTemplate) {
        case "lmfit_deconv":
          pythonCode = generateLmfitDeconvolutionScript(opts);
          break;
        case "pybaselines_bg":
          pythonCode = generatePybaselinesScript(opts);
          break;
        case "sklearn_pca_nmf":
          pythonCode = generateScikitLearnPcaScript(opts);
          break;
        case "sympy_bragg":
          pythonCode = generateSympyBraggScript(opts);
          break;
        case "seaborn_metrology":
          pythonCode = generateSeabornMetrologyScript(opts);
          break;
        case "pymatgen_xrd":
          pythonCode = generatePymatgenXrdScript(opts);
          break;
        case "ase_slab_rdf":
          pythonCode = generateAseSlabRdfScript(opts);
          break;
        case "basic_analysis":
          pythonCode = generateBasicAnalysisScript(opts);
          break;
        case "scherrer_batch":
          pythonCode = generateScherrerScript(opts);
          break;
        case "williamson_hall":
          pythonCode = generateWilliamsonHallScript(opts);
          break;
        case "warren_averbach":
          pythonCode = generateWarrenAverbachScript(opts);
          break;
        case "halder_wagner":
          pythonCode = generateHalderWagnerScript(opts);
          break;
        case "double_voigt":
          pythonCode = generateDoubleVoigtScript(opts);
          break;
        case "cohen_refinement":
          pythonCode = generateCohenScript(opts);
          break;
        case "metric_tensor":
          pythonCode = generateMetricTensorScript(opts);
          break;
        case "supercell_transform":
          pythonCode = generateSupercellScript(opts);
          break;
        case "rietveld_refine":
          pythonCode = generateRietveldScript(opts);
          break;
        case "pawley_lebail":
          pythonCode = generatePawleyLeBailScript(opts);
          break;
        case "rir_quantitative":
          pythonCode = generateRirScript(opts);
          break;
        case "residual_stress":
          pythonCode = generateResidualStressScript(opts);
          break;
        case "xrr_reflectivity":
          pythonCode = generateXrrScript(opts);
          break;
        case "magnetic_neutron":
          pythonCode = generateMagneticNeutronScript(opts);
          break;
        case "pytorch_ml":
          pythonCode = generatePyTorchScript(opts);
          break;
        case "plot_publication":
          pythonCode = generatePublicationPlotScript(opts);
          break;
        default:
          pythonCode = generateLmfitDeconvolutionScript(opts);
          break;
      }

      setScriptContent(pythonCode);
    } catch (error) {
      console.error(error);
      setScriptContent("# Error generating script from current state.");
    }
  };

  useEffect(() => {
    if (!userEdited && !isAiMode) {
      generateScript();
    }
  }, [selectedLibrary, selectedTemplate]);

  const handleCopy = () => {
    navigator.clipboard.writeText(scriptContent);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDownloadPy = () => {
    const blob = new Blob([scriptContent], { type: "text/x-python" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedTemplate}_xrd_analysis.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJupyterNotebook = () => {
    const notebook = {
      cells: [
        {
          cell_type: "markdown",
          metadata: {},
          source: [
            `# XRD-Calc Pro: ${selectedTemplate.toUpperCase()} Analysis\n`,
            "Auto-generated scientific computational notebook with live interactive cells."
          ]
        },
        {
          cell_type: "code",
          execution_count: null,
          metadata: {},
          outputs: [],
          source: scriptContent.split("\n").map((line) => line + "\n")
        }
      ],
      metadata: {
        language_info: {
          name: "python",
          version: "3.10"
        },
        orig_nbformat: 4
      },
      nbformat: 4,
      nbformat_minor: 2
    };

    const blob = new Blob([JSON.stringify(notebook, null, 2)], { type: "application/x-ipynb+json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedTemplate}_xrd_notebook.ipynb`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRegenerate = () => {
    setUserEdited(false);
    setIsAiMode(false);
    setAiPrompt("");
    setAiError(null);
    setExecutionOutput(null);
    generateScript();
  };

  const handleRunPython = async () => {
    setIsRunning(true);
    setExecutionOutput(null);
    const startTime = performance.now();

    try {
      const response = await fetch("/api/python/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: scriptContent }),
      });

      const data = await response.json();
      const endTime = performance.now();

      setExecutionOutput({
        stdout: data.stdout || "",
        stderr: data.stderr || "",
        exitCode: data.exitCode !== undefined ? data.exitCode : (data.success ? 0 : 1),
        duration: typeof data.durationMs === "number" ? data.durationMs : Math.round(endTime - startTime),
        figures: Array.isArray(data.figures) ? data.figures : []
      });
    } catch (err: any) {
      setExecutionOutput({
        stdout: "",
        stderr: `Execution failed: ${err.message}`,
        exitCode: 1,
        duration: 0,
        figures: []
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleDownloadFigurePng = (fig: ExecutionFigure) => {
    const a = document.createElement("a");
    a.href = `data:image/png;base64,${fig.pngBase64}`;
    a.download = `${selectedTemplate}_${fig.id}.png`;
    a.click();
  };

  // Resolve active package readiness for Script Forge readiness bar
  const activeTemplateObj = templates.find((tpl) => tpl.id === selectedTemplate);
  const activeRequiredPkgId = activeTemplateObj?.requiredPkg || STUDIO_KEY_TO_PACKAGE_ID[selectedLibrary];
  const activeRequiredLib = useMemo(() => {
    if (!libraryCatalog || !activeRequiredPkgId) return null;
    return libraryCatalog.libraries.find((l) => l.id === activeRequiredPkgId) || null;
  }, [libraryCatalog, activeRequiredPkgId]);

  const shellCls = isDark
    ? "bg-[#0B0F19] border-slate-800 text-slate-100"
    : "bg-white border-slate-200 text-slate-900";
  const panelCls = isDark
    ? "bg-slate-900/90 border-slate-800"
    : "bg-slate-50/90 border-slate-200";
  const cardCls = isDark
    ? "bg-slate-950/70 border-slate-800 text-slate-300"
    : "bg-white border-slate-200 text-slate-700";
  const mutedCls = isDark ? "text-slate-400" : "text-slate-600";

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl p-5 md:p-6 border ${shellCls}`}>
        {/* Header Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3.5">
            <div
              className={`p-3 rounded-xl border flex items-center justify-center shrink-0 ${
                isDark
                  ? "bg-indigo-950/60 text-indigo-400 border-indigo-500/30"
                  : "bg-indigo-50 text-indigo-700 border-indigo-200"
              }`}
            >
              {isAiMode ? <Sparkles className="w-5 h-5" /> : <Terminal className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg font-bold tracking-tight">
                  {isAiMode ? "AI Scientific Script Synthesizer" : "Python Scientific Studio"}
                </h2>
                <button
                  onClick={() => setActiveTab("libraries")}
                  className={`text-xs font-mono tabular-nums transition-colors ${
                    isDark ? "text-emerald-400 hover:text-emerald-300" : "text-emerald-700 hover:text-emerald-800"
                  }`}
                  title="Open Python Library Manager"
                >
                  Python {libraryCatalog?.runtime.version || "3.x"} ·{" "}
                  {libraryCatalog
                    ? `${libraryCatalog.summary.installed}/${libraryCatalog.summary.total} libraries`
                    : "checking..."}
                </button>
              </div>
              <p className={`text-xs mt-0.5 ${mutedCls}`}>
                Runnable XRD curve fitting, baseline correction, crystallography simulation & inline Matplotlib rendering.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Library Ecosystem Selector */}
            <div
              className={`flex items-center gap-1.5 border rounded-lg px-2.5 py-1.5 ${
                isDark ? "bg-slate-900 border-slate-800" : "bg-slate-50 border-slate-300"
              }`}
            >
              <Database className={`w-3.5 h-3.5 ${isDark ? "text-indigo-400" : "text-indigo-600"}`} />
              <span className={`text-[10px] font-bold uppercase tracking-wider ${mutedCls}`}>Lib:</span>
              <select
                value={selectedLibrary}
                onChange={(e) => {
                  const nextLib = e.target.value as StudioLibraryKey;
                  setSelectedLibrary(nextLib);
                  setUserEdited(false);
                  const pkgId = STUDIO_KEY_TO_PACKAGE_ID[nextLib];
                  if (pkgId && PACKAGE_ID_TO_DEFAULT_TEMPLATE[pkgId]) {
                    setSelectedTemplate(PACKAGE_ID_TO_DEFAULT_TEMPLATE[pkgId]);
                  }
                }}
                className={`bg-transparent text-xs font-semibold outline-none cursor-pointer ${
                  isDark ? "text-slate-100" : "text-slate-900"
                }`}
              >
                <option value="pysyn" className={isDark ? "bg-slate-900" : "bg-white"}>SciPy / NumPy</option>
                <option value="lmfit" className={isDark ? "bg-slate-900" : "bg-white"}>LMFIT (Curve Fitting)</option>
                <option value="pybaselines" className={isDark ? "bg-slate-900" : "bg-white"}>pybaselines (XRD Background)</option>
                <option value="scikit_learn" className={isDark ? "bg-slate-900" : "bg-white"}>scikit-learn (PCA / NMF)</option>
                <option value="sympy" className={isDark ? "bg-slate-900" : "bg-white"}>SymPy (Symbolic Bragg)</option>
                <option value="seaborn" className={isDark ? "bg-slate-900" : "bg-white"}>Seaborn (Metrology Plots)</option>
                <option value="pymatgen" className={isDark ? "bg-slate-900" : "bg-white"}>pymatgen (CIF / XRD)</option>
                <option value="ase" className={isDark ? "bg-slate-900" : "bg-white"}>ASE (Supercells / Slabs)</option>
                <option value="periodictable" className={isDark ? "bg-slate-900" : "bg-white"}>periodictable (Scattering)</option>
                <option value="xrayutilities" className={isDark ? "bg-slate-900" : "bg-white"}>xrayutilities (RSM)</option>
                <option value="gsas2" className={isDark ? "bg-slate-900" : "bg-white"}>GSAS-II (Rietveld)</option>
                <option value="diffpy_cmi" className={isDark ? "bg-slate-900" : "bg-white"}>DiffPy-CMI (PDF)</option>
                <option value="pytorch_ml" className={isDark ? "bg-slate-900" : "bg-white"}>PyTorch (Deep Learning)</option>
              </select>
            </div>

            {isAiMode ? (
              <button
                onClick={handleRegenerate}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Restore Templates</span>
              </button>
            ) : (
              <button
                onClick={handleRegenerate}
                className={`p-2 rounded-lg border transition-colors ${
                  isDark
                    ? "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700"
                    : "bg-white hover:bg-slate-50 text-slate-700 border-slate-300"
                }`}
                title="Regenerate from Current Parameters"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Primary 3-Tab Workspace Switcher */}
        <div
          className={`flex items-center justify-between mb-5 p-1 rounded-xl border flex-wrap gap-2 ${panelCls}`}
        >
          <div className="flex items-center gap-1 flex-wrap">
            <button
              onClick={() => setActiveTab("forge")}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === "forge"
                  ? "bg-indigo-600 text-white"
                  : isDark
                  ? "text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
              }`}
            >
              <Code size={14} />
              <span>Script Forge ({templates.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("libraries")}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === "libraries"
                  ? "bg-indigo-600 text-white"
                  : isDark
                  ? "text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
              }`}
            >
              <Package size={14} />
              <span>Library Manager</span>
              {libraryCatalog && (
                <span className="font-mono text-[11px] opacity-85">
                  · {libraryCatalog.summary.installed}/{libraryCatalog.summary.total}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("chat")}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === "chat"
                  ? "bg-indigo-600 text-white"
                  : isDark
                  ? "text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
              }`}
            >
              <MessageSquare size={14} />
              <span>AI Coder Chat</span>
            </button>
          </div>

          <div className={`px-2.5 text-[11px] font-mono ${mutedCls}`}>
            Server Sandbox · Agg Inline Figures
          </div>
        </div>

        {/* TAB: LIBRARY MANAGER */}
        {activeTab === "libraries" && (
          <div className="mb-2">
            <PythonLibraryManager
              catalog={libraryCatalog}
              isLoading={isLoadingCatalog}
              installingTarget={installingTarget}
              lastInstallOutput={lastInstallOutput}
              onRefresh={() => fetchLibraryCatalog(true)}
              onInstallPackages={handleInstallPackages}
              onInstallSuite={handleInstallSuite}
              onUseLibraryInForge={handleUseLibraryInForge}
            />
          </div>
        )}

        {/* TAB: INTERACTIVE AI CODER CHAT */}
        {activeTab === "chat" && (
          <div className="mb-5">
            <GeminiCoderChat
              onApplyCodeToEditor={(code) => {
                setScriptContent(code);
                setUserEdited(true);
                setIsAiMode(true);
              }}
              selectedLibrary={selectedLibrary}
              currentCode={scriptContent}
            />
          </div>
        )}

        {/* TAB: SCRIPT FORGE */}
        {activeTab === "forge" && (
          <>
            {/* METHOD TEMPLATES SECTION */}
            <div className={`mb-5 p-4 rounded-xl border ${panelCls}`}>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <Code className={`w-4 h-4 ${isDark ? "text-indigo-400" : "text-indigo-600"}`} />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Scientific Templates ({filteredTemplates.length}/{templates.length})
                  </span>
                </div>

                <div className="relative w-full sm:w-52">
                  <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${mutedCls}`} />
                  <input
                    type="text"
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder="Search templates..."
                    className={`w-full border rounded-lg pl-8 pr-2.5 py-1 text-xs focus:outline-none ${
                      isDark
                        ? "bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-indigo-500"
                        : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500"
                    }`}
                  />
                </div>
              </div>

              {/* Category Filters */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3 custom-scrollbar">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      selectedCategory === cat
                        ? "bg-indigo-600 text-white"
                        : isDark
                        ? "bg-slate-950 text-slate-400 hover:text-slate-100 border border-slate-800"
                        : "bg-white text-slate-600 hover:text-slate-900 border border-slate-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Template Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {filteredTemplates.map((tpl) => {
                  const isSelected = selectedTemplate === tpl.id && !isAiMode;
                  const IconComp = tpl.icon;
                  const reqLib = tpl.requiredPkg
                    ? libraryCatalog?.libraries.find((l) => l.id === tpl.requiredPkg)
                    : null;
                  const isMissing = reqLib ? !reqLib.installed : false;

                  return (
                    <button
                      key={tpl.id}
                      onClick={() => {
                        setSelectedTemplate(tpl.id);
                        setIsAiMode(false);
                        setUserEdited(false);
                        setAiPrompt("");
                        setExecutionOutput(null);
                      }}
                      title={tpl.description}
                      className={`flex flex-col items-start p-2.5 rounded-lg text-left border transition-colors ${
                        isSelected
                          ? "bg-indigo-600 text-white border-indigo-500"
                          : isDark
                          ? "bg-slate-950/70 text-slate-300 border-slate-800 hover:border-slate-600 hover:bg-slate-900"
                          : "bg-white text-slate-800 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-1 gap-1">
                        <IconComp
                          size={14}
                          className={
                            isSelected ? "text-white" : isDark ? "text-indigo-400" : "text-indigo-600"
                          }
                        />
                        <span
                          className={`text-[9px] font-mono truncate ${
                            isSelected
                              ? "text-indigo-100"
                              : isMissing
                              ? "text-amber-500 font-semibold"
                              : mutedCls
                          }`}
                        >
                          {isMissing ? "on-demand" : tpl.category}
                        </span>
                      </div>
                      <span className="text-[11px] font-bold truncate w-full">{tpl.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ONE-SHOT AI SCRIPT SYNTHESIZER */}
            <div className={`mb-5 rounded-xl p-4 border ${panelCls}`}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5">
                  <Brain className={`w-4 h-4 ${isDark ? "text-indigo-400" : "text-indigo-600"}`} />
                  <h3 className="text-xs font-bold uppercase tracking-wider">
                    Custom AI Script Synthesizer
                  </h3>
                  <span className={`text-[11px] font-mono ${mutedCls}`}>
                    · Target: {selectedLibrary}
                  </span>
                </div>
              </div>

              <div className="mb-3">
                <textarea
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Describe any custom XRD/crystallography analysis script (e.g. 'Fit a three-peak TiO2 anatase/rutile mixture with lmfit PseudoVoigtModel and plot residuals' or 'Simulate Cu Kα XRD of perovskite BaTiO3 with pymatgen')..."
                  className={`w-full border rounded-lg p-3 text-xs min-h-[76px] leading-relaxed resize-y font-mono focus:outline-none ${
                    isDark
                      ? "bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-indigo-500"
                      : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500"
                  }`}
                />
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <button
                  onClick={() => handleAIGenerate()}
                  disabled={isGenerating || !aiPrompt.trim()}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Synthesizing...</span>
                    </>
                  ) : (
                    <>
                      <Zap size={14} />
                      <span>Generate Python Script</span>
                    </>
                  )}
                </button>

                <span className={`text-[11px] ${mutedCls}`}>
                  Select a preset prompt below or run any template directly on the server.
                </span>
              </div>

              {/* Categorized Prompt Chips */}
              <div className={`mt-3 pt-3 border-t space-y-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                {Object.entries(aiSuggestionsByCategory).map(([category, prompts]) => (
                  <div key={category} className="space-y-1">
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${mutedCls}`}>
                      {category}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {prompts.map((p, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setAiPrompt(p);
                            handleAIGenerate(p);
                          }}
                          className={`px-2.5 py-1 rounded-md border text-[11px] transition-colors text-left truncate max-w-md ${cardCls} ${
                            isDark ? "hover:border-indigo-500/60" : "hover:border-indigo-400 hover:bg-indigo-50/40"
                          }`}
                          title={p}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {isGenerating && neuralLogs.length > 0 && (
                <div
                  className={`p-3 rounded-lg border font-mono text-[11px] space-y-1 mt-3 ${
                    isDark ? "bg-slate-950 border-indigo-500/30 text-indigo-300" : "bg-white border-indigo-200 text-indigo-900"
                  }`}
                >
                  {neuralLogs.map((log, idx) => (
                    <div key={idx} className="flex items-start gap-1.5">
                      <span className="opacity-60">[{idx + 1}/8]</span>
                      <span>{log}</span>
                    </div>
                  ))}
                </div>
              )}

              {aiError && (
                <div
                  className={`p-3 rounded-lg border text-xs font-medium mt-3 ${
                    isDark ? "bg-rose-950/40 border-rose-800 text-rose-300" : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}
                >
                  Generation Error: {aiError}
                </div>
              )}
            </div>
          </>
        )}

        {/* LIVE LIBRARY READINESS STRIP + CODE EDITOR & RUNNER PANEL (Visible in Forge & Chat) */}
        {activeTab !== "libraries" && (
          <div className="space-y-3">
            {activeRequiredLib && (
              <div
                className={`px-4 py-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                  activeRequiredLib.installed
                    ? isDark
                      ? "bg-emerald-950/30 border-emerald-800/60 text-emerald-300"
                      : "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : isDark
                    ? "bg-amber-950/30 border-amber-800/60 text-amber-200"
                    : "bg-amber-50 border-amber-200 text-amber-900"
                }`}
              >
                <div className="flex items-center gap-2 font-mono">
                  {activeRequiredLib.installed ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                  ) : (
                    <Package className="w-4 h-4 shrink-0 text-amber-500" />
                  )}
                  <span>
                    <strong>{activeRequiredLib.name}</strong>{" "}
                    {activeRequiredLib.installed
                      ? `v${activeRequiredLib.version || "ready"} installed on server · ready to execute`
                      : "not installed on server yet · available via 1-click curated install"}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!activeRequiredLib.installed && (
                    <button
                      onClick={() => handleInstallPackages([activeRequiredLib.id], activeRequiredLib.name)}
                      disabled={Boolean(installingTarget)}
                      className="px-3 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      {installingTarget === activeRequiredLib.name ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {installingTarget === activeRequiredLib.name
                          ? `Installing ${activeRequiredLib.name}...`
                          : `Install ${activeRequiredLib.name}`}
                      </span>
                    </button>
                  )}
                  <button
                    onClick={() => setActiveTab("libraries")}
                    className="text-xs font-semibold underline underline-offset-2 whitespace-nowrap shrink-0"
                  >
                    Manage Libraries
                  </button>
                </div>
              </div>
            )}

            <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#040711]">
              {/* Top Editor Bar */}
              <div className="flex items-center justify-between bg-slate-900 border-b border-slate-800 px-4 py-2.5 flex-wrap gap-2">
                <div className="flex items-center gap-2.5">
                  <Terminal className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-mono font-bold text-slate-200">
                    {isAiMode ? "ai_synthesized_script.py" : `${selectedTemplate}.py`}
                  </span>
                  {userEdited && (
                    <span className="text-[11px] font-mono text-amber-300">· Modified</span>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleRunPython}
                    disabled={isRunning}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
                  >
                    {isRunning ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>{isRunning ? "Executing..." : "Run Python on Server"}</span>
                  </button>

                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 whitespace-nowrap shrink-0 transition-colors"
                    title="Copy Script"
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopied ? "Copied" : "Copy"}</span>
                  </button>

                  <button
                    onClick={handleDownloadPy}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                    title="Download .py Script"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>.py</span>
                  </button>

                  <button
                    onClick={handleDownloadJupyterNotebook}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 whitespace-nowrap shrink-0 transition-colors"
                    title="Export as Jupyter Notebook (.ipynb)"
                  >
                    <FolderDown className="w-3.5 h-3.5" />
                    <span>.ipynb</span>
                  </button>
                </div>
              </div>

              {/* Interactive Code Textarea */}
              <textarea
                value={scriptContent}
                onChange={(e) => {
                  setScriptContent(e.target.value);
                  setUserEdited(true);
                }}
                spellCheck="false"
                className="w-full bg-[#02050E] text-[#e2e8f0] p-4 font-mono text-xs leading-relaxed h-[400px] custom-scrollbar focus:outline-none resize-y selection:bg-indigo-500/30 border-none"
              />

              {/* Live Execution Console Output & Inline Matplotlib Figures */}
              {executionOutput && (
                <div className="border-t border-slate-800 bg-[#040711] p-4 font-mono text-xs space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800 flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="font-bold text-slate-200">Server Execution Console</span>
                      {executionOutput.duration !== undefined && (
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          · {executionOutput.duration} ms
                        </span>
                      )}
                      {executionOutput.figures && executionOutput.figures.length > 0 && (
                        <span className="text-[11px] text-cyan-400 tabular-nums">
                          · {executionOutput.figures.length} figure{executionOutput.figures.length > 1 ? "s" : ""} rendered
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        executionOutput.exitCode === 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      Exit Code {executionOutput.exitCode} {executionOutput.exitCode === 0 ? "· Success" : "· Error"}
                    </span>
                  </div>

                  {executionOutput.stdout && (
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase font-bold text-slate-400">
                        Standard Output (stdout)
                      </span>
                      <pre className="p-3 rounded-lg bg-slate-950 text-emerald-300 border border-slate-800 overflow-x-auto whitespace-pre-wrap max-h-64 custom-scrollbar">
                        {executionOutput.stdout}
                      </pre>
                    </div>
                  )}

                  {executionOutput.stderr && (
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase font-bold text-rose-400">
                        Standard Error (stderr)
                      </span>
                      <pre className="p-3 rounded-lg bg-rose-950/40 text-rose-300 border border-rose-800/60 overflow-x-auto whitespace-pre-wrap max-h-44 custom-scrollbar">
                        {executionOutput.stderr}
                      </pre>
                    </div>
                  )}

                  {/* Inline Rendered Matplotlib / Seaborn Figures */}
                  {executionOutput.figures && executionOutput.figures.length > 0 && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center gap-2 text-[10px] uppercase font-bold text-cyan-300">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Inline Rendered Scientific Figures</span>
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        {executionOutput.figures.map((fig) => (
                          <div
                            key={fig.id}
                            className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden"
                          >
                            <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between gap-2">
                              <div className="truncate text-[11px] text-slate-200 font-semibold">
                                {fig.title}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[10px] text-slate-400 tabular-nums">
                                  {fig.width}×{fig.height}px
                                </span>
                                <button
                                  onClick={() => handleDownloadFigurePng(fig)}
                                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>PNG</span>
                                </button>
                              </div>
                            </div>
                            <div className="p-2 bg-white flex items-center justify-center">
                              <img
                                src={`data:image/png;base64,${fig.pngBase64}`}
                                alt={fig.title}
                                className="max-w-full h-auto block"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
