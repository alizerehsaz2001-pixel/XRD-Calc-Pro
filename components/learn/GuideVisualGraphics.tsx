import React from 'react';

export type DisciplineGraphicKey =
  | 'physics'
  | 'chemistry'
  | 'materials'
  | 'nano'
  | 'metallurgy'
  | 'geology'
  | 'pharma'
  | 'enviro'
  | 'semicon';

/**
 * High-precision domain-authentic crystallographic schematics for all 9 scientific disciplines.
 * Rendered inside the Discipline Atlas cards and expanded reference views.
 */
export const DisciplineSchematicSVG: React.FC<{
  type: DisciplineGraphicKey;
  accentColor: string;
  active?: boolean;
}> = ({ type, accentColor, active = false }) => {
  const uid = `disc-${type}`;

  return (
    <div
      className={`w-full h-28 rounded-xl border p-2 flex items-center justify-center relative overflow-hidden transition-colors duration-200 ${
        active
          ? 'bg-[#040914] border-cyan-400/45 shadow-[inset_0_0_24px_rgba(34,211,238,0.08)]'
          : 'bg-[#050912] border-slate-800/90 group-hover:border-slate-700'
      }`}
    >
      {/* Subtle crystalline dot-lattice background */}
      <div
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(rgba(148,163,184,0.35) 0.75px, transparent 0.75px)',
          backgroundSize: '12px 12px',
        }}
      />
      {/* Top specular facet glint */}
      <div
        className="absolute inset-x-4 top-0 h-px pointer-events-none opacity-60"
        style={{
          background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
        }}
      />

      {type === 'physics' && (
        <svg className="w-full h-full relative z-10" viewBox="0 0 180 84" fill="none">
          <defs>
            <linearGradient id={`${uid}-cube`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id={`${uid}-spec`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
            </linearGradient>
          </defs>
          {/* Isometric FCC / Diamond Cubic Cell */}
          <polygon points="44,10 72,22 72,54 44,68 16,54 16,22" fill={`url(#${uid}-cube)`} stroke="#60a5fa" strokeWidth="1.2" />
          <polyline points="16,22 44,34 72,22" stroke="#93c5fd" strokeWidth="1" opacity="0.85" />
          <line x1="44" y1="34" x2="44" y2="68" stroke="#93c5fd" strokeWidth="1" opacity="0.85" />
          {/* Internal (111) cleavage plane */}
          <polygon points="16,22 72,22 44,68" fill="#38bdf8" fillOpacity="0.14" stroke="#38bdf8" strokeWidth="0.9" strokeDasharray="2 2" />
          {/* Lattice nodes */}
          {[
            [44, 10],
            [72, 22],
            [72, 54],
            [44, 68],
            [16, 54],
            [16, 22],
            [44, 34],
          ].map(([x, y], i) => (
            <polygon
              key={i}
              points={`${x},${y - 3} ${x + 3},${y} ${x},${y + 3} ${x - 3},${y}`}
              fill={i === 6 ? '#facc15' : '#93c5fd'}
            />
          ))}
          <circle cx="44" cy="39" r="3" fill="#facc15" />

          {/* Reciprocal Bragg Spectrum */}
          <line x1="88" y1="68" x2="172" y2="68" stroke="#334155" strokeWidth="1" />
          <path
            d="M 88,68 L 102,68 L 107,16 L 112,68 L 128,68 L 133,34 L 138,68 L 152,68 L 157,46 L 162,68 L 172,68 Z"
            fill={`url(#${uid}-spec)`}
          />
          <path
            d="M 88,68 L 102,68 L 107,16 L 112,68 L 128,68 L 133,34 L 138,68 L 152,68 L 157,46 L 162,68 L 172,68"
            stroke="#38bdf8"
            strokeWidth="1.6"
          />
          <polygon points="107,12 110,16 107,20 104,16" fill="#facc15" />
          <text x="95" y="12" fill="#e2e8f0" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
            (111)
          </text>
          <text x="124" y="29" fill="#94a3b8" fontSize="7" fontFamily="monospace">
            (220)
          </text>
          <text x="88" y="79" fill="#60a5fa" fontSize="7" fontFamily="monospace">
            Fd-3m · a=5.43Å
          </text>
        </svg>
      )}

      {type === 'chemistry' && (
        <svg className="w-full h-full relative z-10" viewBox="0 0 180 84" fill="none">
          <defs>
            <linearGradient id={`${uid}-oct`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.06" />
            </linearGradient>
          </defs>
          {/* Faceted TiO6 Octahedron */}
          <polygon points="40,10 66,38 40,68 14,38" fill={`url(#${uid}-oct)`} stroke="#10b981" strokeWidth="1.3" />
          <polygon points="40,10 54,44 40,68 26,44" fill="#34d399" fillOpacity="0.12" stroke="#34d399" strokeWidth="0.9" />
          <line x1="14" y1="38" x2="66" y2="38" stroke="#6ee7b7" strokeWidth="0.9" strokeDasharray="2 2" />
          <circle cx="40" cy="40" r="4.5" fill="#facc15" stroke="#0f172a" strokeWidth="1" />
          {[
            [40, 10],
            [40, 68],
            [14, 38],
            [66, 38],
            [26, 44],
            [54, 44],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2.8" fill="#fb7185" stroke="#0f172a" strokeWidth="0.8" />
          ))}
          {/* Anatase vs Rutile Split Peaks */}
          <line x1="82" y1="68" x2="172" y2="68" stroke="#334155" strokeWidth="1" />
          <path d="M 84,68 L 98,68 L 103,24 L 108,68 L 170,68" stroke="#10b981" strokeWidth="1.7" fill="#10b981" fillOpacity="0.16" />
          <path d="M 84,68 L 126,68 L 132,32 L 138,68 L 170,68" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="3 1.5" fill="#f59e0b" fillOpacity="0.1" />
          <text x="84" y="16" fill="#34d399" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
            Anatase (101)
          </text>
          <text x="115" y="27" fill="#fbbf24" fontSize="7" fontFamily="monospace">
            Rutile (110)
          </text>
          <text x="84" y="79" fill="#94a3b8" fontSize="7" fontFamily="monospace">
            25.3° vs 27.4° 2θ
          </text>
        </svg>
      )}

      {type === 'materials' && (
        <svg className="w-full h-full relative z-10" viewBox="0 0 180 84" fill="none">
          <defs>
            <linearGradient id={`${uid}-fit`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#c084fc" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Baseline + Residual Axis */}
          <line x1="12" y1="52" x2="168" y2="52" stroke="#334155" strokeWidth="0.9" />
          <line x1="12" y1="70" x2="168" y2="70" stroke="#1e293b" strokeWidth="0.8" strokeDasharray="2 2" />
          {/* Filled Calc Curve */}
          <path
            d="M 12,52 L 34,52 L 41,14 L 48,52 L 78,52 L 85,22 L 92,52 L 122,52 L 129,28 L 136,52 L 168,52 Z"
            fill={`url(#${uid}-fit)`}
          />
          <path
            d="M 12,52 L 34,52 L 41,14 L 48,52 L 78,52 L 85,22 L 92,52 L 122,52 L 129,28 L 136,52 L 168,52"
            stroke="#c084fc"
            strokeWidth="1.7"
          />
          {/* Observed data nodes */}
          {[
            [41, 14],
            [85, 22],
            [129, 28],
          ].map(([cx, cy], i) => (
            <polygon key={i} points={`${cx},${cy - 3} ${cx + 3},${cy} ${cx},${cy + 3} ${cx - 3},${cy}`} fill="#facc15" />
          ))}
          {/* Bragg ticks */}
          {[41, 85, 129].map((x, i) => (
            <line key={i} x1={x} y1="55" x2={x} y2="60" stroke="#38bdf8" strokeWidth="1.5" />
          ))}
          {/* Residual difference trace */}
          <path
            d="M 12,70 L 38,70 L 41,66 L 44,74 L 47,70 L 82,70 L 85,67 L 88,73 L 91,70 L 126,70 L 129,68 L 132,72 L 168,70"
            stroke="#fb7185"
            strokeWidth="1.15"
          />
          <text x="12" y="13" fill="#e9d5ff" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
            Rietveld R_wp 1.84%
          </text>
          <text x="122" y="13" fill="#38bdf8" fontSize="7" fontFamily="monospace">
            QPA wt%
          </text>
        </svg>
      )}

      {type === 'nano' && (
        <svg className="w-full h-full relative z-10" viewBox="0 0 180 84" fill="none">
          <defs>
            <linearGradient id={`${uid}-broad`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {/* Faceted Wulff Nanocrystal icon on left */}
          <polygon points="34,16 50,24 54,44 42,58 24,56 16,38 22,22" fill="#14b8a6" fillOpacity="0.18" stroke="#2dd4bf" strokeWidth="1.2" />
          <polyline points="22,22 36,34 50,24" stroke="#5eead4" strokeWidth="0.9" opacity="0.8" />
          <line x1="36" y1="34" x2="42" y2="58" stroke="#5eead4" strokeWidth="0.9" opacity="0.8" />
          <text x="14" y="74" fill="#2dd4bf" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
            D = 18 nm
          </text>

          {/* Sharp Bulk Peak (dashed) vs Broadened Nanocrystal Peak */}
          <line x1="68" y1="68" x2="170" y2="68" stroke="#334155" strokeWidth="1" />
          <path
            d="M 72,68 C 92,68 100,66 110,54 C 116,44 118,26 122,26 C 126,26 128,44 134,54 C 144,66 152,68 168,68 Z"
            fill={`url(#${uid}-broad)`}
          />
          <path
            d="M 72,68 C 92,68 100,66 110,54 C 116,44 118,26 122,26 C 126,26 128,44 134,54 C 144,66 152,68 168,68"
            stroke="#2dd4bf"
            strokeWidth="2"
          />
          <path d="M 106,68 L 118,68 L 122,12 L 126,68 L 138,68" stroke="#94a3b8" strokeWidth="1.1" strokeDasharray="2.5 2" />
          {/* FWHM double arrow */}
          <line x1="108" y1="47" x2="136" y2="47" stroke="#facc15" strokeWidth="1.6" />
          <circle cx="108" cy="47" r="2" fill="#facc15" />
          <circle cx="136" cy="47" r="2" fill="#facc15" />
          <text x="139" y="49" fill="#facc15" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
            β½
          </text>
          <text x="74" y="14" fill="#94a3b8" fontSize="7" fontFamily="monospace">
            Bulk vs Nano
          </text>
        </svg>
      )}

      {type === 'metallurgy' && (
        <svg className="w-full h-full relative z-10" viewBox="0 0 180 84" fill="none">
          {/* Axes */}
          <line x1="26" y1="66" x2="164" y2="66" stroke="#475569" strokeWidth="1.1" />
          <line x1="26" y1="14" x2="26" y2="66" stroke="#475569" strokeWidth="1.1" />
          {/* Confidence ribbon */}
          <polygon points="34,58 154,24 154,14 34,48" fill="#f59e0b" fillOpacity="0.14" />
          {/* sin²ψ linear regression line */}
          <line x1="34" y1="53" x2="154" y2="19" stroke="#f59e0b" strokeWidth="2" />
          {/* Measured psi points with error ticks */}
          {[
            [42, 51],
            [68, 43],
            [94, 36],
            [120, 29],
            [146, 21],
          ].map(([cx, cy], i) => (
            <g key={i}>
              <line x1={cx} y1={cy - 5} x2={cx} y2={cy + 5} stroke="#fde68a" strokeWidth="0.9" opacity="0.7" />
              <polygon points={`${cx},${cy - 3.2} ${cx + 3.2},${cy} ${cx},${cy + 3.2} ${cx - 3.2},${cy}`} fill="#facc15" />
            </g>
          ))}
          <text x="32" y="16" fill="#fbbf24" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
            d_ψ vs sin²ψ
          </text>
          <text x="86" y="61" fill="#fde68a" fontSize="7.5" fontFamily="monospace">
            σ_φ = +420 MPa
          </text>
          <text x="150" y="76" fill="#94a3b8" fontSize="7" fontFamily="monospace">
            sin²ψ
          </text>
        </svg>
      )}

      {type === 'geology' && (
        <svg className="w-full h-full relative z-10" viewBox="0 0 180 84" fill="none">
          {/* Phyllosilicate Clay Basal Layers + Interlayer Water */}
          <rect x="14" y="18" width="58" height="7" rx="1.5" fill="#eab308" fillOpacity="0.3" stroke="#facc15" strokeWidth="1.1" />
          <rect x="14" y="48" width="58" height="7" rx="1.5" fill="#eab308" fillOpacity="0.3" stroke="#facc15" strokeWidth="1.1" />
          {/* Interlayer cations / H2O */}
          {[26, 43, 60].map((cx, i) => (
            <circle key={i} cx={cx} cy="36.5" r="2.8" fill="#38bdf8" fillOpacity="0.85" />
          ))}
          <line x1="43" y1="25" x2="43" y2="48" stroke="#38bdf8" strokeWidth="1.1" strokeDasharray="2 2" />
          <text x="14" y="72" fill="#facc15" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
            d(001)=14.2Å
          </text>

          {/* Polymineralic Quartz + Calcite Reflections */}
          <line x1="86" y1="68" x2="170" y2="68" stroke="#334155" strokeWidth="1" />
          <path
            d="M 88,68 L 104,68 L 110,14 L 116,68 L 130,68 L 136,24 L 142,68 L 154,68 L 158,42 L 162,68 L 170,68"
            stroke="#eab308"
            strokeWidth="1.7"
            fill="#eab308"
            fillOpacity="0.14"
          />
          <polygon points="110,11 113,15 110,19 107,15" fill="#facc15" />
          <text x="95" y="11" fill="#fde047" fontSize="7" fontFamily="monospace">
            Qtz
          </text>
          <text x="131" y="21" fill="#cbd5e1" fontSize="7" fontFamily="monospace">
            Cal
          </text>
        </svg>
      )}

      {type === 'pharma' && (
        <svg className="w-full h-full relative z-10" viewBox="0 0 180 84" fill="none">
          <defs>
            <linearGradient id={`${uid}-halo`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#f472b6" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#ec4899" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line x1="12" y1="68" x2="168" y2="68" stroke="#334155" strokeWidth="1" />
          {/* Amorphous halo */}
          <path
            d="M 14,68 Q 90,34 166,68 Z"
            fill={`url(#${uid}-halo)`}
            stroke="#94a3b8"
            strokeWidth="1.1"
            strokeDasharray="3 2"
          />
          {/* Sharp Form I Crystalline API peaks riding over halo */}
          <path
            d="M 14,68 L 36,64 L 41,28 L 46,61 L 64,56 L 69,14 L 74,54 L 96,52 L 101,20 L 106,53 L 128,58 L 133,32 L 138,62 L 166,68"
            stroke="#f472b6"
            strokeWidth="1.8"
          />
          {[
            [41, 28],
            [69, 14],
            [101, 20],
          ].map(([cx, cy], i) => (
            <polygon key={i} points={`${cx},${cy - 2.8} ${cx + 2.8},${cy} ${cx},${cy + 2.8} ${cx - 2.8},${cy}`} fill="#fbcfe8" />
          ))}
          <text x="14" y="14" fill="#f472b6" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
            API Form I · 96.4%
          </text>
          <text x="108" y="79" fill="#94a3b8" fontSize="7" fontFamily="monospace">
            Amorphous Halo
          </text>
        </svg>
      )}

      {type === 'enviro' && (
        <svg className="w-full h-full relative z-10" viewBox="0 0 180 84" fill="none">
          {/* Silver Membrane Filter Debye-Scherrer Rings */}
          <circle cx="44" cy="42" r="27" fill="#22c55e" fillOpacity="0.06" stroke="#22c55e" strokeWidth="1.1" strokeDasharray="3 2" />
          <circle cx="44" cy="42" r="18" stroke="#4ade80" strokeWidth="1.5" />
          <circle cx="44" cy="42" r="9" stroke="#86efac" strokeWidth="1.1" />
          <circle cx="44" cy="42" r="2.5" fill="#facc15" />
          {/* Crosshair */}
          <line x1="14" y1="42" x2="74" y2="42" stroke="#22c55e" strokeWidth="0.6" opacity="0.45" />
          <line x1="44" y1="12" x2="44" y2="72" stroke="#22c55e" strokeWidth="0.6" opacity="0.45" />

          {/* Trace Respirable Quartz 26.64° Peak */}
          <line x1="86" y1="68" x2="170" y2="68" stroke="#334155" strokeWidth="1" />
          <path
            d="M 88,68 L 106,68 L 111,44 L 116,68 L 132,68 L 138,16 L 144,68 L 170,68"
            stroke="#4ade80"
            strokeWidth="1.8"
            fill="#22c55e"
            fillOpacity="0.16"
          />
          <polygon points="138,13 141,16 138,19 135,16" fill="#facc15" />
          <text x="86" y="14" fill="#4ade80" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
            NIOSH 7500
          </text>
          <text x="90" y="79" fill="#94a3b8" fontSize="7" fontFamily="monospace">
            α-SiO₂ 26.64°
          </text>
        </svg>
      )}

      {type === 'semicon' && (
        <svg className="w-full h-full relative z-10" viewBox="0 0 180 84" fill="none">
          <defs>
            <linearGradient id={`${uid}-xrr`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Epitaxial Thin-Film Wafer Stack */}
          <rect x="12" y="24" width="38" height="10" fill="#38bdf8" fillOpacity="0.32" stroke="#38bdf8" strokeWidth="1" />
          <rect x="12" y="34" width="38" height="12" fill="#818cf8" fillOpacity="0.24" stroke="#818cf8" strokeWidth="1" />
          <rect x="12" y="46" width="38" height="18" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
          <text x="15" y="31" fill="#e0f2fe" fontSize="6" fontFamily="monospace">
            Epi Film
          </text>
          <text x="15" y="57" fill="#94a3b8" fontSize="6" fontFamily="monospace">
            Si(001)
          </text>

          {/* XRR Kiessig Interference Fringes */}
          <path
            d="M 62,18 L 76,18 C 82,18 85,30 91,32 C 97,25 101,38 107,40 C 113,34 117,46 123,48 C 129,42 133,54 139,56 C 145,50 149,60 155,61 C 161,57 165,64 172,66 L 172,72 L 62,72 Z"
            fill={`url(#${uid}-xrr)`}
          />
          <path
            d="M 62,18 L 76,18 C 82,18 85,30 91,32 C 97,25 101,38 107,40 C 113,34 117,46 123,48 C 129,42 133,54 139,56 C 145,50 149,60 155,61 C 161,57 165,64 172,66"
            stroke="#38bdf8"
            strokeWidth="1.8"
          />
          <text x="86" y="15" fill="#38bdf8" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
            Δq_z = 2π/t
          </text>
          <text x="108" y="79" fill="#94a3b8" fontSize="7" fontFamily="monospace">
            HRXRD / XRR
          </text>
        </svg>
      )}
    </div>
  );
};

/**
 * Stage 1 of the Theory Guide Physics Bench: Monochromatic X-Ray Beam & Collimator Slit.
 */
export const IncidentXRayWaveSVG: React.FC<{
  wavelength: number;
  anodeLabel: string;
  energyKeV: number;
  note: string;
}> = ({ wavelength, anodeLabel, energyKeV, note }) => {
  const freq = 2.8 / wavelength;
  const buildWave = (yCenter: number, amp: number, phaseShift = 0) => {
    let d = `M 38,${yCenter}`;
    for (let x = 38; x <= 212; x += 2.5) {
      const y = yCenter + amp * Math.sin(((x - 38) * freq * Math.PI) / 18 + phaseShift);
      d += ` L ${x.toFixed(1)},${y.toFixed(1)}`;
    }
    return d;
  };

  return (
    <svg className="w-full h-28 my-1" viewBox="0 0 228 84" fill="none">
      <defs>
        <linearGradient id="beam-glow" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
          <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {/* Subtle X-Ray Beam Envelope */}
      <rect x="38" y="16" width="176" height="44" rx="4" fill="url(#beam-glow)" />

      {/* X-Ray Tube Anode Target & Collimator Slit */}
      <polygon points="6,24 22,18 22,58 6,52" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.2" />
      <text x="14" y="40" textAnchor="middle" fill="#7dd3fc" fontSize="6.5" fontFamily="monospace" fontWeight="bold">
        {anodeLabel.split(' ')[0]}
      </text>
      {/* Soller Collimator Slit */}
      <rect x="28" y="12" width="4.5" height="16" rx="1" fill="#334155" stroke="#64748b" strokeWidth="0.8" />
      <rect x="28" y="48" width="4.5" height="16" rx="1" fill="#334155" stroke="#64748b" strokeWidth="0.8" />

      {/* Optical Axis */}
      <line x1="34" y1="38" x2="216" y2="38" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />

      {/* Kα2 Secondary Component */}
      <path
        d={buildWave(38, 9, 0.85)}
        stroke="#818cf8"
        strokeWidth="1.15"
        strokeDasharray="3 2.5"
        opacity="0.65"
        fill="none"
      />
      {/* Kα1 Primary Coherent Wave */}
      <path d={buildWave(38, 15, 0)} stroke="#22d3ee" strokeWidth="2.1" fill="none" />

      {/* Wavelength Caliper Bracket */}
      <line x1="88" y1="13" x2="124" y2="13" stroke="#facc15" strokeWidth="1" />
      <line x1="88" y1="10" x2="88" y2="16" stroke="#facc15" strokeWidth="1" />
      <line x1="124" y1="10" x2="124" y2="16" stroke="#facc15" strokeWidth="1" />
      <text x="106" y="10" textAnchor="middle" fill="#facc15" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
        λ={wavelength.toFixed(3)}Å
      </text>

      {/* Bottom Scale & Note */}
      <line x1="8" y1="68" x2="218" y2="68" stroke="#1e293b" strokeWidth="1" />
      <text x="10" y="79" fill="#94a3b8" fontSize="8" fontFamily="monospace">
        {note}
      </text>
      <text x="218" y="79" textAnchor="end" fill="#38bdf8" fontSize="8" fontFamily="monospace">
        {energyKeV.toFixed(2)} keV
      </text>
    </svg>
  );
};

/**
 * Stage 2 of the Theory Guide Physics Bench: Faceted Crystal Slab & Live θ Bragg Reflection.
 */
export const BraggCrystalSlabSVG: React.FC<{
  thetaDeg: number;
  dSpacing: number;
  hkl: string;
}> = ({ thetaDeg, dSpacing, hkl }) => {
  const clampedTheta = Math.max(10, Math.min(48, thetaDeg));
  const rad = (clampedTheta * Math.PI) / 180;
  const cx = 78;
  const cy = 54;
  const rayLen = 62;
  const dx = rayLen * Math.cos(rad);
  const dy = rayLen * Math.sin(rad);

  const inX = cx - dx;
  const inY = cy - dy;
  const outX = cx + dx;
  const outY = cy - dy;

  // Path difference perpendiculars from upper plane center (cx, 32)
  const planeGap = 22;
  const pX = planeGap * Math.sin(rad) * Math.cos(rad);
  const pY = planeGap * Math.sin(rad) * Math.sin(rad);

  return (
    <svg className="w-40 h-28 shrink-0" viewBox="0 0 156 96" fill="none">
      <defs>
        <linearGradient id="slab-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.4" />
        </linearGradient>
      </defs>

      {/* Translucent Faceted Crystal Block */}
      <polygon points="12,30 144,30 150,86 6,86" fill="url(#slab-grad)" stroke="#334155" strokeWidth="1" />

      {/* Parallel (hkl) Atomic Cleavage Planes */}
      {[32, 54, 76].map((y, rowIdx) => (
        <g key={rowIdx}>
          <line
            x1="14"
            y1={y}
            x2="142"
            y2={y}
            stroke={rowIdx < 2 ? '#38bdf8' : '#334155'}
            strokeWidth={rowIdx < 2 ? '1.1' : '0.9'}
            strokeDasharray="3 3"
            opacity={rowIdx < 2 ? 0.65 : 0.4}
          />
          {[24, 51, 78, 105, 132].map((x, colIdx) => {
            const isCenter = rowIdx === 1 && colIdx === 2;
            const isTopCenter = rowIdx === 0 && colIdx === 2;
            return (
              <polygon
                key={colIdx}
                points={
                  isCenter
                    ? `${x},${y - 4.5} ${x + 4.5},${y} ${x},${y + 4.5} ${x - 4.5},${y}`
                    : `${x},${y - 2.8} ${x + 2.8},${y} ${x},${y + 2.8} ${x - 2.8},${y}`
                }
                fill={isCenter ? '#facc15' : isTopCenter ? '#22d3ee' : '#38bdf8'}
                opacity={isCenter || isTopCenter ? 1 : 0.72}
              />
            );
          })}
        </g>
      ))}

      {/* Upper Plane Ray (Reference Wavefront) */}
      <line x1={inX} y1={inY - planeGap} x2={cx} y2={32} stroke="#22d3ee" strokeWidth="1.2" opacity="0.55" />
      <line x1={cx} y1={32} x2={outX} y2={outY - planeGap} stroke="#facc15" strokeWidth="1.2" opacity="0.55" />

      {/* Primary Lower Plane Incident & Diffracted Rays */}
      <line x1={inX} y1={inY} x2={cx} y2={cy} stroke="#22d3ee" strokeWidth="2.1" />
      <line x1={cx} y1={cy} x2={outX} y2={outY} stroke="#facc15" strokeWidth="2.1" />

      {/* Highlighted Optical Path Difference 2d sinθ */}
      <polygon
        points={`${cx},32 ${(cx - pX).toFixed(1)},${(cy - pY).toFixed(1)} ${cx},${cy} ${(cx + pX).toFixed(1)},${(cy - pY).toFixed(1)}`}
        fill="#facc15"
        fillOpacity="0.28"
        stroke="#facc15"
        strokeWidth="1"
      />

      {/* Interplanar d-spacing bracket on left */}
      <line x1="12" y1="32" x2="12" y2="54" stroke="#facc15" strokeWidth="1" />
      <text x="15" y="45" fill="#fde047" fontSize="7" fontFamily="monospace" fontWeight="bold">
        d
      </text>

      {/* Live Angle & (hkl) Readout */}
      <text x="10" y="13" fill="#22d3ee" fontSize="8" fontFamily="monospace" fontWeight="bold">
        θ={thetaDeg.toFixed(2)}°
      </text>
      <text x="148" y="13" textAnchor="end" fill="#facc15" fontSize="7.5" fontFamily="monospace">
        ({hkl}) {dSpacing.toFixed(2)}Å
      </text>
    </svg>
  );
};

/**
 * Stage 3 of the Theory Guide Physics Bench: Precision Live Pseudo-Voigt Diffractogram.
 */
export const LiveDiffractogramSVG: React.FC<{
  profilePath: string;
  accentColor: string;
  reflections: { hkl: string; twoTheta: number; intensity: number }[];
  selectedPeakIdx: number;
  onSelectPeak: (idx: number) => void;
}> = ({ profilePath, accentColor, reflections, selectedPeakIdx, onSelectPeak }) => {
  const areaPath = profilePath ? `${profilePath} L 340,92 L 24,92 Z` : '';

  return (
    <div className="relative my-1.5 bg-[#040812] border border-slate-800/90 rounded-xl p-2.5 overflow-hidden">
      <div
        className="absolute inset-x-6 top-0 h-px pointer-events-none opacity-60"
        style={{ background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)` }}
      />
      <svg className="w-full h-32 overflow-visible" viewBox="0 0 354 116" fill="none">
        <defs>
          <linearGradient id="diff-prism-area" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.34" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Precision Coordinate Grid */}
        {[16, 42, 67].map((y) => (
          <line key={y} x1="24" y1={y} x2="342" y2={y} stroke="#1e293b" strokeWidth="0.9" strokeDasharray="2 3" />
        ))}
        {[25, 40, 55, 70, 85].map((deg) => {
          const x = 24 + ((deg - 10) / 85) * 316;
          return <line key={deg} x1={x} y1="12" x2={x} y2="92" stroke="#1e293b" strokeWidth="0.7" strokeDasharray="2 3" />;
        })}
        <line x1="24" y1="92" x2="342" y2="92" stroke="#475569" strokeWidth="1.1" />
        <line x1="24" y1="12" x2="24" y2="92" stroke="#475569" strokeWidth="1" />

        {/* Gradient Prism Area Fill */}
        {areaPath && <path d={areaPath} fill="url(#diff-prism-area)" />}

        {/* Continuous Pseudo-Voigt Profile Curve */}
        <path d={profilePath} stroke={accentColor} strokeWidth="1.9" fill="none" />

        {/* Bragg Tick Bar Track */}
        {reflections.map((pk, idx) => {
          const x = 24 + ((pk.twoTheta - 10) / 85) * 316;
          if (x < 24 || x > 342) return null;
          const isSelected = idx === selectedPeakIdx;
          return (
            <line
              key={`tick-${idx}`}
              x1={x}
              y1="95"
              x2={x}
              y2="100"
              stroke={isSelected ? '#facc15' : accentColor}
              strokeWidth={isSelected ? '2' : '1.2'}
              opacity={isSelected ? 1 : 0.7}
            />
          );
        })}

        {/* Interactive Diamond-Cut Peak Markers & Labels */}
        {reflections.map((pk, idx) => {
          const x = 24 + ((pk.twoTheta - 10) / 85) * 316;
          const y = 92 - (pk.intensity / 110) * 76;
          const isSelected = idx === selectedPeakIdx;
          if (x < 24 || x > 342) return null;
          const r = isSelected ? 4.8 : 3.2;
          return (
            <g key={`${pk.hkl}-${idx}`} onClick={() => onSelectPeak(idx)} className="cursor-pointer group">
              <line
                x1={x}
                y1="92"
                x2={x}
                y2={y}
                stroke={isSelected ? '#facc15' : 'transparent'}
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              {isSelected && (
                <polygon
                  points={`${x},${y - 8} ${x + 8},${y} ${x},${y + 8} ${x - 8},${y}`}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="0.9"
                  opacity="0.55"
                />
              )}
              <polygon
                points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`}
                fill={isSelected ? '#facc15' : '#38bdf8'}
                stroke="#040812"
                strokeWidth="0.9"
              />
              <text
                x={x}
                y={Math.max(10, y - 8)}
                textAnchor="middle"
                fill={isSelected ? '#facc15' : '#cbd5e1'}
                fontSize="8"
                fontFamily="monospace"
                fontWeight={isSelected ? 'bold' : 'normal'}
              >
                ({pk.hkl})
              </text>
            </g>
          );
        })}

        {/* X-Axis Tick Labels */}
        {[10, 25, 40, 55, 70, 85, 95].map((deg) => {
          const x = 24 + ((deg - 10) / 85) * 316;
          return (
            <text key={deg} x={x} y="111" textAnchor="middle" fill="#64748b" fontSize="8" fontFamily="monospace">
              {deg}°
            </text>
          );
        })}
      </svg>
    </div>
  );
};

/**
 * Dual-theme Crystalline Radial Convergence Gauge for LearnModule & SOP Audit.
 */
export const SopConvergenceRingSVG: React.FC<{
  score: number;
  size?: number;
}> = ({ score, size = 72 }) => {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 28;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - clamped / 100);
  const strokeColor = clamped === 100 ? '#10b981' : clamped >= 60 ? '#6366f1' : '#f59e0b';

  return (
    <svg width={size} height={size} viewBox="0 0 72 72" fill="none" className="shrink-0">
      {/* Faceted Hexagonal Inner Reticle */}
      <polygon
        points="36,12 56.8,24 56.8,48 36,60 15.2,48 15.2,24"
        className="stroke-slate-200 dark:stroke-slate-800"
        strokeWidth="1"
        fill="none"
      />
      {/* Track Circle */}
      <circle
        cx="36"
        cy="36"
        r={r}
        className="stroke-slate-200 dark:stroke-slate-800"
        strokeWidth="4.5"
        fill="none"
      />
      {/* Active Progress Arc */}
      <circle
        cx="36"
        cy="36"
        r={r}
        stroke={strokeColor}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform="rotate(-90 36 36)"
        className="transition-all duration-300"
        fill="none"
      />
      {/* Cardinal Diamond Ticks */}
      {[0, 90, 180, 270].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const x = 36 + 33 * Math.cos(rad);
        const y = 36 + 33 * Math.sin(rad);
        return <circle key={deg} cx={x} cy={y} r="1.2" fill={strokeColor} opacity="0.65" />;
      })}
      <text
        x="36"
        y="39"
        textAnchor="middle"
        className="fill-slate-900 dark:fill-white font-mono font-bold"
        fontSize="13"
      >
        {clamped}%
      </text>
    </svg>
  );
};

/**
 * Upgraded 1D Profile Shift Overlay SVG for SopDisplacementSection.
 */
export const SpecimenDisplacementProfileSVG: React.FC<{
  dispDeltaDeg: number;
}> = ({ dispDeltaDeg }) => {
  const pxPerDeg = 220;
  const clampedShiftPx = Math.max(-75, Math.min(75, dispDeltaDeg * pxPerDeg));
  const centerTrue = 116;
  const centerShifted = 116 + clampedShiftPx;
  const sigmaPx = 11.5;

  const makePoints = (cx: number) =>
    Array.from({ length: 101 }, (_, i) => {
      const x = 12 + (i / 100) * 208;
      const y = 80 * Math.exp(-Math.pow(x - cx, 2) / (2 * sigmaPx * sigmaPx));
      return `${x.toFixed(1)},${(98 - y).toFixed(1)}`;
    }).join(' ');

  const truePts = makePoints(centerTrue);
  const shiftedPts = makePoints(centerShifted);

  return (
    <div className="h-48 w-full bg-[#040812] rounded-xl border border-slate-800 p-2 relative overflow-hidden">
      <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent pointer-events-none" />
      <svg className="w-full h-full" viewBox="0 0 232 116" preserveAspectRatio="none">
        <defs>
          <linearGradient id="disp-true-fill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="disp-obs-fill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Precision Coordinate Grid */}
        {[24, 48, 72].map((y) => (
          <line key={y} x1="12" y1={y} x2="220" y2={y} stroke="rgba(148,163,184,0.12)" strokeWidth="0.7" strokeDasharray="2 3" />
        ))}
        {[56, 116, 176].map((x) => (
          <line key={x} x1={x} y1="12" x2={x} y2="98" stroke="rgba(148,163,184,0.1)" strokeWidth="0.7" strokeDasharray="2 3" />
        ))}
        <line x1="12" y1="98" x2="220" y2="98" stroke="rgba(148,163,184,0.35)" strokeWidth="1" />

        {/* True Profile Area + Stroke */}
        <polygon points={`12,98 ${truePts} 220,98`} fill="url(#disp-true-fill)" />
        <line x1={centerTrue} y1="14" x2={centerTrue} y2="98" stroke="#10b981" strokeWidth="1" strokeDasharray="3,3" opacity="0.7" />
        <polyline fill="none" stroke="#10b981" strokeWidth="2.1" points={truePts} />
        <polygon points={`${centerTrue},14 ${centerTrue + 3.2},18 ${centerTrue},22 ${centerTrue - 3.2},18`} fill="#10b981" />

        {/* Shifted Profile Area + Stroke + Displacement Vector */}
        {Math.abs(dispDeltaDeg) > 1e-4 && (
          <>
            <polygon points={`12,98 ${shiftedPts} 220,98`} fill="url(#disp-obs-fill)" />
            <line x1={centerShifted} y1="14" x2={centerShifted} y2="98" stroke="#f43f5e" strokeWidth="1" strokeDasharray="3,3" opacity="0.7" />
            <polyline fill="none" stroke="#f43f5e" strokeWidth="2.1" points={shiftedPts} />
            <polygon points={`${centerShifted},14 ${centerShifted + 3.2},18 ${centerShifted},22 ${centerShifted - 3.2},18`} fill="#f43f5e" />
            {/* Shift Callout Vector */}
            <line x1={centerTrue} y1="34" x2={centerShifted} y2="34" stroke="#38bdf8" strokeWidth="1.8" />
            <circle cx={centerShifted} cy="34" r="2.6" fill="#38bdf8" />
          </>
        )}

        <text x="16" y="110" fontSize="6.5" fontFamily="monospace" fill="#64748b">
          -0.45°
        </text>
        <text x="116" y="110" fontSize="6.5" fontFamily="monospace" fill="#94a3b8" textAnchor="middle">
          2θ₀ Reference
        </text>
        <text x="216" y="110" fontSize="6.5" fontFamily="monospace" fill="#64748b" textAnchor="end">
          +0.45°
        </text>
      </svg>
    </div>
  );
};

/**
 * Upgraded Bragg-Brentano Goniometer Ray Optics & Interactive cosθ Shift Curve SVG.
 */
export const SpecimenDisplacementOpticsSVG: React.FC<{
  dispHeight: number;
  gonioRadius: number;
  dispThetaTrue: number;
  dispDeltaDeg: number;
  hoverCurveTheta: number | null;
  setHoverCurveTheta: (val: number | null) => void;
}> = ({
  dispHeight,
  gonioRadius,
  dispThetaTrue,
  dispDeltaDeg,
  hoverCurveTheta,
  setHoverCurveTheta,
}) => {
  const yShiftPx = dispHeight * 45;
  const surfY = 56 - yShiftPx;
  const xHit = 56 - yShiftPx / 0.55;
  const yAtDetX = surfY + 0.55 * (96 - xHit);

  const pts: string[] = [];
  for (let t = 10; t <= 120; t += 5) {
    const rad = ((t / 2) * Math.PI) / 180;
    const shift = ((2 * dispHeight * Math.cos(rad)) / gonioRadius) * (180 / Math.PI);
    const px = 118 + ((t - 10) / 110) * 96;
    const py = 58 - Math.max(-32, Math.min(32, shift * 160));
    pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
  }
  const selX = 118 + ((dispThetaTrue - 10) / 110) * 96;
  const selY = 58 - Math.max(-32, Math.min(32, dispDeltaDeg * 160));

  return (
    <div className="h-48 w-full bg-[#040812] rounded-xl border border-slate-800 p-2 relative overflow-hidden">
      <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/50 to-transparent pointer-events-none" />
      <svg
        className="w-full h-full cursor-crosshair"
        viewBox="0 0 228 116"
        onMouseLeave={() => setHoverCurveTheta(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const xSvg = ((e.clientX - rect.left) / rect.width) * 228;
          if (xSvg >= 118 && xSvg <= 214) {
            setHoverCurveTheta(10 + ((xSvg - 118) / 96) * 110);
          } else {
            setHoverCurveTheta(null);
          }
        }}
      >
        <defs>
          <linearGradient id="cos-curve-area" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Left Panel: Bragg-Brentano Focusing Circle */}
        <path d="M 10,88 A 50,50 0 0,1 102,88" fill="none" stroke="rgba(56,189,248,0.28)" strokeWidth="1.1" strokeDasharray="3,3" />
        <text x="56" y="14" fontSize="6" fontFamily="monospace" fill="#64748b" textAnchor="middle">
          ROWLAND CIRCLE (R={gonioRadius}mm)
        </text>

        {/* X-Ray Tube & Detector Blocks */}
        <rect x="10" y="73" width="11" height="8" rx="1.5" fill="#1e1b4b" stroke="#818cf8" strokeWidth="1.1" />
        <text x="15.5" y="92" fontSize="6" fontFamily="monospace" fill="#94a3b8" textAnchor="middle">
          SRC
        </text>
        <rect x="91" y="73" width="11" height="8" rx="1.5" fill="#083344" stroke="#22d3ee" strokeWidth="1.1" />
        <text x="96.5" y="92" fontSize="6" fontFamily="monospace" fill="#94a3b8" textAnchor="middle">
          DET
        </text>

        {/* Ideal Flush Sample Stage */}
        <rect x="35" y="56" width="42" height="5" rx="1" fill="#10b981" fillOpacity="0.16" stroke="#10b981" strokeWidth="1" />
        <line x1="16" y1="77" x2="56" y2="56" stroke="#10b981" strokeWidth="0.9" strokeDasharray="2,2" opacity="0.65" />
        <line x1="56" y1="56" x2="96" y2="77" stroke="#10b981" strokeWidth="0.9" strokeDasharray="2,2" opacity="0.65" />

        {/* Displaced Specimen Stage & Deflected Beam */}
        <rect x="35" y={surfY} width="42" height="4.5" rx="1" fill="#f43f5e" fillOpacity="0.28" stroke="#f43f5e" strokeWidth="1.3" />
        <line x1="16" y1="77" x2={xHit} y2={surfY} stroke="#f43f5e" strokeWidth="1.15" opacity="0.92" />
        <line x1={xHit} y1={surfY} x2="96" y2={yAtDetX} stroke="#f43f5e" strokeWidth="1.25" />
        <polygon points={`${xHit},${surfY - 2.6} ${xHit + 2.6},${surfY} ${xHit},${surfY + 2.6} ${xHit - 2.6},${surfY}`} fill="#facc15" />
        <circle cx="96" cy={yAtDetX} r="2.4" fill="#f43f5e" />

        {/* Center Divider */}
        <line x1="110" y1="10" x2="110" y2="104" stroke="rgba(148,163,184,0.18)" strokeWidth="0.9" />

        {/* Right Panel: Δ2θ vs 2θ cosθ Curve */}
        <text x="166" y="14" fontSize="6.5" fontFamily="monospace" fill="#94a3b8" textAnchor="middle">
          SHIFT Δ2θ vs 2θ
        </text>
        <line x1="118" y1="58" x2="214" y2="58" stroke="rgba(148,163,184,0.35)" strokeWidth="0.8" strokeDasharray="2,2" />
        <line x1="118" y1="22" x2="118" y2="94" stroke="rgba(148,163,184,0.35)" strokeWidth="0.8" />

        {/* Area Fill between Zero Line & cosθ curve */}
        <polygon points={`118,58 ${pts.join(' ')} 214,58`} fill="url(#cos-curve-area)" />
        <polyline fill="none" stroke="#38bdf8" strokeWidth="1.9" points={pts.join(' ')} />

        {/* Selected Peak Diamond Node */}
        <polygon
          points={`${selX},${selY - 3.6} ${selX + 3.6},${selY} ${selX},${selY + 3.6} ${selX - 3.6},${selY}`}
          fill="#f43f5e"
          stroke="#ffffff"
          strokeWidth="0.7"
        />

        {/* Interactive Hover Cursor */}
        {hoverCurveTheta !== null &&
          (() => {
            const hRad = ((hoverCurveTheta / 2) * Math.PI) / 180;
            const hShift = ((2 * dispHeight * Math.cos(hRad)) / gonioRadius) * (180 / Math.PI);
            const hx = 118 + ((hoverCurveTheta - 10) / 110) * 96;
            const hy = 58 - Math.max(-32, Math.min(32, hShift * 160));
            return (
              <>
                <line x1={hx} y1="22" x2={hx} y2="94" stroke="#cbd5e1" strokeWidth="0.6" strokeDasharray="2,2" />
                <circle cx={hx} cy={hy} r="2.4" fill="#fbbf24" />
                <text x="166" y="108" fontSize="6.5" fontFamily="monospace" fill="#fbbf24" textAnchor="middle">
                  2θ={hoverCurveTheta.toFixed(1)}° → Δ={hShift >= 0 ? '+' : ''}
                  {hShift.toFixed(4)}°
                </text>
              </>
            );
          })()}

        {hoverCurveTheta === null && (
          <text x="166" y="108" fontSize="6" fontFamily="monospace" fill="#64748b" textAnchor="middle">
            10° ─── 2θ (Hover to Probe) ─── 120°
          </text>
        )}
      </svg>
    </div>
  );
};

/**
 * Live Grain Morphology & Preferred Orientation Schematic for March-Dollase Texture (r).
 */
export const MarchDollaseMorphologySVG: React.FC<{ r: number }> = ({ r }) => {
  const mode = r < 0.92 ? 'platy' : r > 1.08 ? 'acicular' : 'isotropic';
  const tiltFactor = mode === 'platy' ? Math.max(0.06, (r - 0.35) / 0.65) : mode === 'acicular' ? Math.max(0.06, (2.0 - r) / 0.95) : 1;

  const grains = [
    { x: 46, y: 38, baseAngle: -28 },
    { x: 92, y: 32, baseAngle: 35 },
    { x: 140, y: 36, baseAngle: -16 },
    { x: 186, y: 34, baseAngle: 42 },
    { x: 64, y: 66, baseAngle: 22 },
    { x: 116, y: 64, baseAngle: -38 },
    { x: 168, y: 66, baseAngle: 18 },
  ];

  return (
    <div className="bg-[#040812] rounded-xl border border-slate-800 p-2.5 relative overflow-hidden">
      <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent pointer-events-none" />
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1.5">
        <span className="uppercase tracking-wider">Crystallite Packing Schematic</span>
        <span className="text-cyan-400 font-bold">
          {mode === 'platy' ? '(00l) Basal Stacking' : mode === 'acicular' ? '(hk0) Fiber Alignment' : 'Random Polycrystal'}
        </span>
      </div>
      <svg viewBox="0 0 232 94" className="w-full h-24" fill="none">
        {/* Sample holder tray */}
        <path d="M 14,22 L 14,84 L 218,84 L 218,22" stroke="#334155" strokeWidth="1.2" />
        <line x1="14" y1="84" x2="218" y2="84" stroke="#475569" strokeWidth="1.5" />
        {/* Scattering vector Q normal arrow */}
        <line x1="116" y1="20" x2="116" y2="5" stroke="#fbbf24" strokeWidth="1.2" />
        <polygon points="116,3 113,8 119,8" fill="#fbbf24" />
        <text x="123" y="12" fontSize="7" fontFamily="monospace" fill="#fbbf24" fontWeight="bold">
          Q ⊥ Surface (α=0°)
        </text>

        {/* Grains dynamically aligned by r */}
        {grains.map((g, i) => {
          const angle =
            mode === 'platy'
              ? g.baseAngle * tiltFactor * 0.45
              : mode === 'acicular'
              ? 90 + g.baseAngle * tiltFactor * 0.4
              : g.baseAngle * 1.4;
          const w = mode === 'platy' ? 28 : mode === 'acicular' ? 24 : 15;
          const h = mode === 'platy' ? 6 : mode === 'acicular' ? 5.5 : 11;
          const stroke = mode === 'platy' ? '#34d399' : mode === 'acicular' ? '#38bdf8' : '#a78bfa';
          const fill = mode === 'platy' ? 'rgba(16,185,129,0.22)' : mode === 'acicular' ? 'rgba(56,189,248,0.22)' : 'rgba(167,139,250,0.2)';
          return (
            <g key={i} transform={`translate(${g.x} ${g.y}) rotate(${angle.toFixed(1)})`}>
              <rect
                x={-w / 2}
                y={-h / 2}
                width={w}
                height={h}
                rx="1.5"
                fill={fill}
                stroke={stroke}
                strokeWidth="1.15"
              />
              {/* Internal crystal plane line */}
              <line x1={-w / 2 + 3} y1={0} x2={w / 2 - 3} y2={0} stroke={stroke} strokeWidth="0.65" opacity="0.7" />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/**
 * Multi-Phase Crystalline Donut Ring for Hill-Howard Quantitative Phase Analysis (QPA).
 */
export const QpaCompositionRingSVG: React.FC<{
  phases: { name: string; wtPct: number; rho: number }[];
}> = ({ phases }) => {
  const colors = ['#f59e0b', '#06b6d4', '#818cf8'];
  const r = 34;
  const cx = 48;
  const cy = 48;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-4">
      <svg width="96" height="96" viewBox="0 0 96 96" className="shrink-0">
        <polygon
          points="48,18 74,33 74,63 48,78 22,63 22,33"
          className="stroke-slate-200 dark:stroke-slate-800"
          strokeWidth="1"
          fill="none"
        />
        <circle cx={cx} cy={cy} r={r} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="9" fill="none" />
        {phases.map((p, idx) => {
          const frac = Math.max(0, p.wtPct) / 100;
          const segLen = frac * circ;
          const dashOffset = -offset;
          offset += segLen;
          return (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={colors[idx % colors.length]}
              strokeWidth="9"
              strokeDasharray={`${Math.max(0, segLen - 1.5)} ${circ}`}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${cx} ${cy})`}
              className="transition-all duration-200"
            />
          );
        })}
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          className="fill-slate-900 dark:fill-white font-mono font-bold"
          fontSize="11"
        >
          100%
        </text>
        <text
          x={cx}
          y={cy + 10}
          textAnchor="middle"
          className="fill-slate-500 font-mono"
          fontSize="7.5"
        >
          wt% QPA
        </text>
      </svg>

      <div className="flex-1 space-y-1.5 font-mono text-xs min-w-0">
        {phases.map((p, idx) => (
          <div key={idx} className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rotate-45 shrink-0"
                style={{ backgroundColor: colors[idx % colors.length] }}
              />
              <span className="truncate text-slate-700 dark:text-slate-200 font-semibold">{p.name}</span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
              <span className="text-slate-400 text-[10px]">{p.rho.toFixed(2)} g/cm³</span>
              <span className="font-bold text-slate-900 dark:text-white w-12 text-right">
                {p.wtPct.toFixed(1)}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Live Scherrer Instrumental IRF Deconvolution Profile Visual (β_obs vs β_inst vs β_sample).
 */
export const ScherrerDeconvolutionSVG: React.FC<{
  obsFwhm: number;
  instFwhm: number;
  sampleFwhm: number;
  isInstLimited: boolean;
}> = ({ obsFwhm, instFwhm, sampleFwhm, isInstLimited }) => {
  const maxSpan = Math.max(0.8, obsFwhm * 2.4);
  const makeCurve = (fwhm: number, peakH: number) => {
    const sig = Math.max(0.015, fwhm / 2.3548);
    return Array.from({ length: 85 }, (_, i) => {
      const dx = ((i - 42) / 42) * maxSpan;
      const y = peakH * Math.exp(-0.5 * (dx / sig) * (dx / sig));
      const x = 16 + (i / 84) * 308;
      return `${x.toFixed(1)},${(82 - y).toFixed(1)}`;
    }).join(' ');
  };

  const obsPts = makeCurve(obsFwhm, 64);
  const instPts = makeCurve(instFwhm, 44);
  const sampPts = !isInstLimited && sampleFwhm > 0.005 ? makeCurve(sampleFwhm, 56) : '';

  return (
    <svg viewBox="0 0 340 96" className="w-full h-24 bg-[#040812] rounded-xl border border-slate-800">
      <defs>
        <linearGradient id="sch-obs-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sch-samp-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[28, 55].map((y) => (
        <line key={y} x1="16" y1={y} x2="324" y2={y} stroke="#1e293b" strokeWidth="0.7" strokeDasharray="2 3" />
      ))}
      <line x1="16" y1="82" x2="324" y2="82" stroke="#475569" strokeWidth="1" />
      <line x1="170" y1="12" x2="170" y2="82" stroke="#334155" strokeWidth="0.8" strokeDasharray="2 2" />

      {/* Observed peak */}
      <polygon points={`16,82 ${obsPts} 324,82`} fill="url(#sch-obs-grad)" />
      <polyline points={obsPts} fill="none" stroke="#a78bfa" strokeWidth="1.8" />

      {/* Deconvolved physical sample broadening */}
      {sampPts && (
        <>
          <polygon points={`16,82 ${sampPts} 324,82`} fill="url(#sch-samp-grad)" />
          <polyline points={sampPts} fill="none" stroke="#22d3ee" strokeWidth="1.8" />
        </>
      )}

      {/* LaB6 IRF floor */}
      <polyline points={instPts} fill="none" stroke="#fbbf24" strokeWidth="1.25" strokeDasharray="3 2" />

      <text x="20" y="15" fontSize="7.5" fontFamily="monospace" fill="#c4b5fd">
        β_obs {obsFwhm.toFixed(3)}°
      </text>
      <text x="170" y="15" textAnchor="middle" fontSize="7.5" fontFamily="monospace" fill="#22d3ee" fontWeight="bold">
        {isInstLimited ? 'IRF-LIMITED' : `β_sample ${sampleFwhm.toFixed(3)}°`}
      </text>
      <text x="320" y="15" textAnchor="end" fontSize="7.5" fontFamily="monospace" fill="#fbbf24">
        IRF {instFwhm.toFixed(3)}°
      </text>
    </svg>
  );
};

/**
 * Dual-theme Crystalline Radial Gauge for Polymer Crystallinity Index (X_c).
 */
export const CrystallinityIndexRingSVG: React.FC<{ ciPct: number }> = ({ ciPct }) => {
  const clamped = Math.max(0, Math.min(100, ciPct));
  const r = 27;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - clamped / 100);

  return (
    <svg width="74" height="74" viewBox="0 0 74 74" className="shrink-0">
      <circle cx="37" cy="37" r={r} className="stroke-indigo-200 dark:stroke-indigo-950" strokeWidth="6" fill="none" />
      <circle
        cx="37"
        cy="37"
        r={r}
        stroke="#06b6d4"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={dashOffset}
        transform="rotate(-90 37 37)"
        className="transition-all duration-200"
        fill="none"
      />
      <text
        x="37"
        y="36"
        textAnchor="middle"
        className="fill-slate-900 dark:fill-white font-mono font-bold"
        fontSize="12"
      >
        {clamped.toFixed(0)}%
      </text>
      <text x="37" y="47" textAnchor="middle" className="fill-slate-500 font-mono" fontSize="7.5">
        X_c
      </text>
    </svg>
  );
};

/**
 * 5-Stage Laboratory XRD Architecture Pipeline Schematic for System Manual.
 */
export const XrdWorkflowPipelineSVG: React.FC = () => {
  const nodes = [
    { num: '01', title: 'ASCII / CIF', sub: 'XYE Ingestion', color: '#10b981' },
    { num: '02', title: 'IRF & Zero', sub: 'LaB₆ / cosθ', color: '#38bdf8' },
    { num: '03', title: 'Profile Fit', sub: 'Voigt / W-H', color: '#818cf8' },
    { num: '04', title: 'Rietveld', sub: 'QPA & Orbits', color: '#f59e0b' },
    { num: '05', title: 'Metrology', sub: 'SOP Export', color: '#22d3ee' },
  ];

  return (
    <div className="bg-[#050914] rounded-2xl border border-slate-800 p-4 relative overflow-hidden">
      <div className="crystal-refraction-line absolute inset-x-0 top-0 pointer-events-none opacity-70" />
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-400">
          End-to-End Crystallographic Metrology Pipeline
        </span>
        <span className="text-[10px] font-mono text-slate-500">5 Coupled Analytical Stages</span>
      </div>
      <svg viewBox="0 0 680 78" className="w-full h-auto" fill="none">
        {/* Connecting optical rail */}
        <line x1="64" y1="36" x2="616" y2="36" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="4 3" />
        {nodes.map((n, idx) => {
          const x = 14 + idx * 134;
          const cx = x + 58;
          return (
            <g key={n.num}>
              {idx < nodes.length - 1 && (
                <polygon points={`${x + 124},33 ${x + 130},36 ${x + 124},39`} fill="#475569" />
              )}
              <rect
                x={x}
                y="12"
                width="116"
                height="52"
                rx="8"
                fill="#091022"
                stroke={n.color}
                strokeOpacity="0.45"
                strokeWidth="1.1"
              />
              <polygon points={`${x + 14},23 ${x + 18},27 ${x + 14},31 ${x + 10},27`} fill={n.color} />
              <text x={x + 24} y="30" fill={n.color} fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                {n.num} · {n.title}
              </text>
              <text x={cx} y="49" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
                {n.sub}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/**
 * Compact Visual Waveform Signature for Diagnostic Helpdesk Failure Modes.
 */
export const DiagnosticArtifactSignatureSVG: React.FC<{ category: string }> = ({ category }) => {
  const key = category.toLowerCase();
  const isStrain = key.includes('strain') || key.includes('williamson') || key.includes('broad');
  const isShift = key.includes('shift') || key.includes('align') || key.includes('instrument') || key.includes('optics');
  const isRietveld = key.includes('rietveld') || key.includes('converg') || key.includes('fit');

  return (
    <svg viewBox="0 0 88 44" className="w-20 h-10 shrink-0 rounded-lg bg-[#050914] border border-slate-800 p-1" fill="none">
      <line x1="6" y1="36" x2="82" y2="36" stroke="#334155" strokeWidth="0.9" />
      {isStrain ? (
        <>
          {/* Negative / scattered W-H slope */}
          <line x1="12" y1="14" x2="76" y2="31" stroke="#fb7185" strokeWidth="1.6" strokeDasharray="3 2" />
          {[
            [18, 16],
            [36, 20],
            [54, 26],
            [70, 29],
          ].map(([x, y], i) => (
            <polygon key={i} points={`${x},${y - 2.6} ${x + 2.6},${y} ${x},${y + 2.6} ${x - 2.6},${y}`} fill="#fbbf24" />
          ))}
        </>
      ) : isShift ? (
        <>
          {/* Shifted doublet peak */}
          <path d="M 8,36 L 26,36 L 34,10 L 42,36 L 80,36" stroke="#10b981" strokeWidth="1.4" opacity="0.65" />
          <path d="M 8,36 L 38,36 L 46,10 L 54,36 L 80,36" stroke="#f43f5e" strokeWidth="1.6" />
          <line x1="34" y1="16" x2="46" y2="16" stroke="#38bdf8" strokeWidth="1.3" />
        </>
      ) : isRietveld ? (
        <>
          {/* Oscillating residual wave */}
          <path d="M 8,24 L 22,24 L 28,10 L 34,24 L 54,24 L 60,14 L 66,24 L 80,24" stroke="#38bdf8" strokeWidth="1.3" />
          <path d="M 8,34 Q 24,34 28,28 T 36,38 T 60,29 T 80,34" stroke="#fb7185" strokeWidth="1.4" />
        </>
      ) : (
        <>
          {/* Preferred orientation intensity mismatch */}
          <path d="M 8,36 L 20,36 L 26,8 L 32,36 L 52,36 L 58,28 L 64,36 L 80,36" stroke="#fbbf24" strokeWidth="1.5" />
          <path d="M 8,36 L 20,36 L 26,22 L 32,36 L 52,36 L 58,14 L 64,36 L 80,36" stroke="#22d3ee" strokeWidth="1.2" strokeDasharray="2 2" />
        </>
      )}
    </svg>
  );
};

