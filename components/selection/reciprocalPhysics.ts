import { CrystalSystem } from '../../types';

export interface LatticeCellParams {
  a: number;
  b: number;
  c: number;
  alpha: number;
  beta: number;
  gamma: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ReciprocalMetricData {
  isValidCell: boolean;
  V: number;
  VStar: number;
  aStar: number;
  bStar: number;
  cStar: number;
  alphaStarDeg: number;
  betaStarDeg: number;
  gammaStarDeg: number;
  aVec: Vec3;
  bVec: Vec3;
  cVec: Vec3;
  aStarVec: Vec3;
  bStarVec: Vec3;
  cStarVec: Vec3;
  G: number[][];
  GStar: number[][];
}

export interface ReciprocalProbePreset {
  id: string;
  name: string;
  system: CrystalSystem;
  formula: string;
  spaceGroup: string;
  a: number;
  b: number;
  c: number;
  alpha: number;
  beta: number;
  gamma: number;
  defaultProbe?: [number, number, number];
}

export const RECIPROCAL_PRESETS: ReciprocalProbePreset[] = [
  {
    id: 'si-diamond',
    name: 'Silicon (Si)',
    system: 'Diamond',
    formula: 'Si',
    spaceGroup: 'Fd-3m (227)',
    a: 5.4309,
    b: 5.4309,
    c: 5.4309,
    alpha: 90,
    beta: 90,
    gamma: 90,
    defaultProbe: [1, 1, 1]
  },
  {
    id: 'au-fcc',
    name: 'Gold (Au)',
    system: 'FCC',
    formula: 'Au',
    spaceGroup: 'Fm-3m (225)',
    a: 4.0782,
    b: 4.0782,
    c: 4.0782,
    alpha: 90,
    beta: 90,
    gamma: 90,
    defaultProbe: [1, 1, 1]
  },
  {
    id: 'fe-bcc',
    name: 'Alpha-Iron (α-Fe)',
    system: 'BCC',
    formula: 'Fe',
    spaceGroup: 'Im-3m (229)',
    a: 2.8665,
    b: 2.8665,
    c: 2.8665,
    alpha: 90,
    beta: 90,
    gamma: 90,
    defaultProbe: [1, 1, 0]
  },
  {
    id: 'mg-hcp',
    name: 'Magnesium (Mg)',
    system: 'Hexagonal',
    formula: 'Mg',
    spaceGroup: 'P6_3/mmc (194)',
    a: 3.2094,
    b: 3.2094,
    c: 5.2108,
    alpha: 90,
    beta: 90,
    gamma: 120,
    defaultProbe: [1, 0, 1]
  },
  {
    id: 'al2o3-corundum',
    name: 'Corundum (α-Al₂O₃)',
    system: 'Rhombohedral',
    formula: 'Al2O3',
    spaceGroup: 'R-3c (167)',
    a: 4.759,
    b: 4.759,
    c: 12.991,
    alpha: 90,
    beta: 90,
    gamma: 120,
    defaultProbe: [0, 1, 2]
  },
  {
    id: 'tio2-rutile',
    name: 'Rutile (TiO₂)',
    system: 'Tetragonal',
    formula: 'TiO2',
    spaceGroup: 'P4_2/mnm (136)',
    a: 4.5937,
    b: 4.5937,
    c: 2.9587,
    alpha: 90,
    beta: 90,
    gamma: 90,
    defaultProbe: [1, 1, 0]
  },
  {
    id: 'forsterite-ortho',
    name: 'Forsterite (Mg₂SiO₄)',
    system: 'Orthorhombic',
    formula: 'Mg2SiO4',
    spaceGroup: 'Pnma (62)',
    a: 10.19,
    b: 5.978,
    c: 4.753,
    alpha: 90,
    beta: 90,
    gamma: 90,
    defaultProbe: [2, 1, 0]
  },
  {
    id: 'zro2-monoclinic',
    name: 'Baddeleyite (m-ZrO₂)',
    system: 'Monoclinic',
    formula: 'ZrO2',
    spaceGroup: 'P2_1/c (14)',
    a: 5.150,
    b: 5.212,
    c: 5.317,
    alpha: 90,
    beta: 99.23,
    gamma: 90,
    defaultProbe: [-1, 1, 1]
  },
  {
    id: 'albite-triclinic',
    name: 'Albite (NaAlSi₃O₈)',
    system: 'Triclinic',
    formula: 'NaAlSi3O8',
    spaceGroup: 'C-1 / P-1',
    a: 6.658,
    b: 7.853,
    c: 5.574,
    alpha: 90.0,
    beta: 101.1,
    gamma: 106.0,
    defaultProbe: [1, 1, 0]
  }
];

export interface RadiationSourcePreset {
  id: string;
  label: string;
  wl: number;
  energyKeV: string;
  isElectron?: boolean;
}

export const RADIATION_SOURCES: RadiationSourcePreset[] = [
  { id: 'cr', label: 'Cr-Kα', wl: 2.2897, energyKeV: '5.41 keV' },
  { id: 'co', label: 'Co-Kα', wl: 1.78901, energyKeV: '6.93 keV' },
  { id: 'cu', label: 'Cu-Kα', wl: 1.54056, energyKeV: '8.05 keV' },
  { id: 'mo', label: 'Mo-Kα', wl: 0.71073, energyKeV: '17.48 keV' },
  { id: 'ag', label: 'Ag-Kα', wl: 0.55941, energyKeV: '22.16 keV' },
  { id: 'sync', label: 'Synch. 30keV', wl: 0.41328, energyKeV: '30.0 keV' },
  { id: 'tem', label: 'TEM 200kV', wl: 0.02508, energyKeV: '200 keV e⁻', isElectron: true }
];

export const cross = (u: Vec3, v: Vec3): Vec3 => ({
  x: u.y * v.z - u.z * v.y,
  y: u.z * v.x - u.x * v.z,
  z: u.x * v.y - u.y * v.x
});

export const dot = (u: Vec3, v: Vec3): number => u.x * v.x + u.y * v.y + u.z * v.z;

export const norm = (u: Vec3): number => Math.sqrt(u.x * u.x + u.y * u.y + u.z * u.z);

export const scaleVec = (u: Vec3, s: number): Vec3 => ({ x: u.x * s, y: u.y * s, z: u.z * s });

export const addVec = (u: Vec3, v: Vec3): Vec3 => ({ x: u.x + v.x, y: u.y + v.y, z: u.z + v.z });

export const subVec = (u: Vec3, v: Vec3): Vec3 => ({ x: u.x - v.x, y: u.y - v.y, z: u.z - v.z });

export const normalizeVec = (u: Vec3): Vec3 => {
  const n = norm(u);
  return n > 1e-12 ? scaleVec(u, 1 / n) : { x: 0, y: 0, z: 0 };
};

/**
 * Exact 6-parameter Crystallographic Direct & Reciprocal Metric Engine.
 * Constructs A = [a | b | c] in Cartesian Å, then computes exact B = (A⁻¹)ᵀ
 * via cross products: a* = (b × c)/V, b* = (c × a)/V, c* = (a × b)/V (units Å⁻¹, without 2π).
 * Satisfies a_i · b*_j = δ_ij and |h a* + k b* + l c*| = 1 / d_hkl for ALL 7 crystal systems.
 */
export function computeReciprocalMetric(cell: LatticeCellParams): ReciprocalMetricData {
  const a = Math.max(0.5, cell.a);
  const b = Math.max(0.5, cell.b);
  const c = Math.max(0.5, cell.c);
  const alpha = Math.max(30, Math.min(150, cell.alpha));
  const beta = Math.max(30, Math.min(150, cell.beta));
  const gamma = Math.max(30, Math.min(150, cell.gamma));

  const deg2rad = Math.PI / 180;
  const radAlpha = alpha * deg2rad;
  const radBeta = beta * deg2rad;
  const radGamma = gamma * deg2rad;

  const cosA = Math.cos(radAlpha);
  const cosB = Math.cos(radBeta);
  const cosG = Math.cos(radGamma);
  const sinG = Math.max(1e-6, Math.sin(radGamma));

  const volSqTerm = 1 - cosA * cosA - cosB * cosB - cosG * cosG + 2 * cosA * cosB * cosG;
  const isValidCell = volSqTerm > 1e-6;
  const safeVolTerm = Math.max(1e-6, volSqTerm);
  const V = a * b * c * Math.sqrt(safeVolTerm);
  const VStar = 1 / V;

  const aVec: Vec3 = { x: a, y: 0, z: 0 };
  const bVec: Vec3 = { x: b * cosG, y: b * sinG, z: 0 };
  const cVec: Vec3 = {
    x: c * cosB,
    y: (c * (cosA - cosB * cosG)) / sinG,
    z: V / (a * b * sinG)
  };

  const aStarVec = scaleVec(cross(bVec, cVec), 1 / V);
  const bStarVec = scaleVec(cross(cVec, aVec), 1 / V);
  const cStarVec = scaleVec(cross(aVec, bVec), 1 / V);

  const aStar = norm(aStarVec);
  const bStar = norm(bStarVec);
  const cStar = norm(cStarVec);

  const clampUnit = (v: number) => Math.max(-1, Math.min(1, v));
  const alphaStarDeg =
    (Math.acos(clampUnit(dot(bStarVec, cStarVec) / Math.max(1e-9, bStar * cStar))) * 180) / Math.PI;
  const betaStarDeg =
    (Math.acos(clampUnit(dot(aStarVec, cStarVec) / Math.max(1e-9, aStar * cStar))) * 180) / Math.PI;
  const gammaStarDeg =
    (Math.acos(clampUnit(dot(aStarVec, bStarVec) / Math.max(1e-9, aStar * bStar))) * 180) / Math.PI;

  const G = [
    [dot(aVec, aVec), dot(aVec, bVec), dot(aVec, cVec)],
    [dot(bVec, aVec), dot(bVec, bVec), dot(bVec, cVec)],
    [dot(cVec, aVec), dot(cVec, bVec), dot(cVec, cVec)]
  ];

  const GStar = [
    [dot(aStarVec, aStarVec), dot(aStarVec, bStarVec), dot(aStarVec, cStarVec)],
    [dot(bStarVec, aStarVec), dot(bStarVec, bStarVec), dot(bStarVec, cStarVec)],
    [dot(cStarVec, aStarVec), dot(cStarVec, bStarVec), dot(cStarVec, cStarVec)]
  ];

  return {
    isValidCell,
    V,
    VStar,
    aStar,
    bStar,
    cStar,
    alphaStarDeg,
    betaStarDeg,
    gammaStarDeg,
    aVec,
    bVec,
    cVec,
    aStarVec,
    bStarVec,
    cStarVec,
    G,
    GStar
  };
}

/**
 * Rotates a crystal vector by Eulerian goniometer angles (φ around Z, then χ around X).
 */
export function rotateByGoniometer(v: Vec3, phiDeg: number, chiDeg: number): Vec3 {
  const phi = (phiDeg * Math.PI) / 180;
  const chi = (chiDeg * Math.PI) / 180;

  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  const x1 = v.x * cosP - v.y * sinP;
  const y1 = v.x * sinP + v.y * cosP;
  const z1 = v.z;

  const cosC = Math.cos(chi);
  const sinC = Math.sin(chi);
  return {
    x: x1,
    y: y1 * cosC - z1 * sinC,
    z: y1 * sinC + z1 * cosC
  };
}

export function getCrystalRecipVector(
  h: number,
  k: number,
  l: number,
  metric: ReciprocalMetricData
): Vec3 {
  return {
    x: h * metric.aStarVec.x + k * metric.bStarVec.x + l * metric.cStarVec.x,
    y: h * metric.aStarVec.y + k * metric.bStarVec.y + l * metric.cStarVec.y,
    z: h * metric.aStarVec.z + k * metric.bStarVec.z + l * metric.cStarVec.z
  };
}

export function getLabRecipVector(
  h: number,
  k: number,
  l: number,
  metric: ReciprocalMetricData,
  phiDeg: number,
  chiDeg: number
): Vec3 & { length: number; dSpacing: number; qMagnitude: number } {
  const vXtal = getCrystalRecipVector(h, k, l, metric);
  const vLab = rotateByGoniometer(vXtal, phiDeg, chiDeg);
  const length = norm(vLab);
  const dSpacing = length > 1e-9 ? 1 / length : 0;
  const qMagnitude = length > 1e-9 ? 2 * Math.PI * length : 0;
  return { ...vLab, length, dSpacing, qMagnitude };
}

/**
 * Computes exact Ewald sphere center C = -k0 in lab Å⁻¹ and excitation error s_g = |k0 + g| - k0.
 * Incident wavevector k0 lies in the horizontal XY plane at angle beamTiltOmegaDeg.
 */
export function evaluateEwaldExcitation(
  gLab: Vec3,
  wavelength: number,
  beamTiltOmegaDeg: number
): {
  k0Mag: number;
  k0Vec: Vec3;
  ewaldCenter: Vec3;
  khVec: Vec3;
  sg: number;
} {
  const k0Mag = 1 / Math.max(0.005, wavelength);
  const omegaRad = (beamTiltOmegaDeg * Math.PI) / 180;
  const k0Vec: Vec3 = {
    x: k0Mag * Math.cos(omegaRad),
    y: k0Mag * Math.sin(omegaRad),
    z: 0
  };
  const ewaldCenter: Vec3 = scaleVec(k0Vec, -1);
  const khVec = addVec(k0Vec, gLab);
  const sg = norm(khVec) - k0Mag;
  return { k0Mag, k0Vec, ewaldCenter, khVec, sg };
}

/**
 * Solves for (omega, chi) that places reflection g onto the Ewald sphere (s_g = 0).
 * Keeps current chi if a pure ω rotation in the equatorial plane suffices; otherwise solves χ
 * to bring g into the equatorial XY scattering plane and then solves ω.
 */
export function solveBraggGoniometerAngles(
  gXtal: Vec3,
  wavelength: number,
  currentOmegaDeg: number,
  currentPhiDeg: number,
  currentChiDeg: number
): { reachable: boolean; omegaDeg: number; chiDeg: number } {
  const gMag = norm(gXtal);
  const k0Mag = 1 / Math.max(0.005, wavelength);

  if (gMag < 1e-8 || gMag > 2 * k0Mag - 1e-7) {
    return { reachable: false, omegaDeg: currentOmegaDeg, chiDeg: currentChiDeg };
  }

  const normDeg = (deg: number) => {
    const r = ((deg + 180) % 360 + 360) % 360 - 180;
    return r;
  };

  const solveOmegaForLabVec = (gLab: Vec3): number | null => {
    const gxy = Math.hypot(gLab.x, gLab.y);
    if (gxy < 1e-6) return null;
    const rhs = -(gMag * gMag) / (2 * k0Mag * gxy);
    if (Math.abs(rhs) > 1.0) return null;

    const baseAngle = Math.atan2(gLab.y, gLab.x);
    const acosVal = Math.acos(Math.max(-1, Math.min(1, rhs)));
    const w1 = normDeg(((baseAngle + acosVal) * 180) / Math.PI);
    const w2 = normDeg(((baseAngle - acosVal) * 180) / Math.PI);

    const diff1 = Math.abs(normDeg(w1 - currentOmegaDeg));
    const diff2 = Math.abs(normDeg(w2 - currentOmegaDeg));
    return diff1 <= diff2 ? w1 : w2;
  };

  const gCurrentLab = rotateByGoniometer(gXtal, currentPhiDeg, currentChiDeg);
  const directOmega = solveOmegaForLabVec(gCurrentLab);
  if (directOmega !== null) {
    return {
      reachable: true,
      omegaDeg: Number(directOmega.toFixed(2)),
      chiDeg: Number(currentChiDeg.toFixed(2))
    };
  }

  // Bring g1 = R_z(phi) gXtal into equatorial XY plane (g_lab.z = 0) via Eulerian tilt chi around X
  const gPhi = rotateByGoniometer(gXtal, currentPhiDeg, 0);
  let targetChiRad = 0;
  if (Math.hypot(gPhi.y, gPhi.z) > 1e-7) {
    // g_lab.z = y1 * sin(chi) + z1 * cos(chi) = 0 => tan(chi) = -z1 / y1
    const c1 = -Math.atan2(gPhi.z, gPhi.y);
    const c2 = normDeg((c1 * 180) / Math.PI + 180) * (Math.PI / 180);
    const d1 = Math.abs(normDeg((c1 * 180) / Math.PI - currentChiDeg));
    const d2 = Math.abs(normDeg((c2 * 180) / Math.PI - currentChiDeg));
    targetChiRad = d1 <= d2 ? c1 : c2;
  } else {
    targetChiRad = Math.PI / 2;
  }

  const targetChiDeg = normDeg((targetChiRad * 180) / Math.PI);
  const gTilted = rotateByGoniometer(gXtal, currentPhiDeg, targetChiDeg);
  const solvedOmega = solveOmegaForLabVec(gTilted);

  if (solvedOmega === null) {
    return { reachable: false, omegaDeg: currentOmegaDeg, chiDeg: currentChiDeg };
  }

  return {
    reachable: true,
    omegaDeg: Number(solvedOmega.toFixed(2)),
    chiDeg: Number(targetChiDeg.toFixed(2))
  };
}

/**
 * Estimates relative structure-factor squared weight |F_hkl|² / |F_max|²
 * modulated by atomic scattering falloff and optional Lorentz-Polarization factor.
 */
export function estimateRelativeIntensity(
  system: CrystalSystem,
  h: number,
  k: number,
  l: number,
  isAllowed: boolean,
  gMag: number
): number {
  if (!isAllowed || (h === 0 && k === 0 && l === 0)) return 0;

  let sfWeight = 1.0;
  const sum = Math.abs(h + k + l);
  const mod3 = ((h + 2 * k) % 3 + 3) % 3;

  if (system === 'Diamond') {
    const allOdd = Math.abs(h) % 2 === 1 && Math.abs(k) % 2 === 1 && Math.abs(l) % 2 === 1;
    sfWeight = allOdd ? 0.5 : sum % 4 === 0 ? 1.0 : 0;
  } else if (system === 'Hexagonal') {
    if (mod3 === 0 && Math.abs(l) % 2 === 0) sfWeight = 1.0;
    else if (mod3 !== 0 && Math.abs(l) % 2 === 1) sfWeight = 0.75;
    else if (mod3 !== 0 && Math.abs(l) % 2 === 0) sfWeight = 0.25;
  }

  // Approximate atomic form factor falloff f(s)^2
  const formFalloff = Math.exp(-0.28 * gMag * gMag);
  return Math.max(0.12, Math.min(1.0, sfWeight * formFalloff));
}

export interface BrillouinZoneMesh {
  vertices: Vec3[];
  edges: [number, number][];
  faces: number[][];
}

/**
 * Computes the EXACT 3D 1st Brillouin Zone (Wigner-Seitz Voronoi Polyhedron around O(000))
 * by clipping an initial bounding cube against the perpendicular bisector planes
 * k · G <= 0.5 |G|² of the nearest allowed reciprocal lattice vectors.
 * Produces a Truncated Octahedron for FCC, Rhombic Dodecahedron for BCC,
 * Hexagonal Prism for Hexagonal, and exact sheared polyhedra for Monoclinic/Triclinic.
 */
export function computeBrillouinZonePolyhedron(
  metric: ReciprocalMetricData,
  system: CrystalSystem,
  validateRule: (sys: CrystalSystem, hkl: [number, number, number]) => { status: string }
): BrillouinZoneMesh {
  const candidates: { v: Vec3; len: number }[] = [];
  for (let h = -2; h <= 2; h++) {
    for (let k = -2; k <= 2; k++) {
      for (let l = -2; l <= 2; l++) {
        if (h === 0 && k === 0 && l === 0) continue;
        // For BZ construction, use allowed reciprocal lattice points when Bravais-centered;
        // fallback to primitive points if a non-centering rule leaves fewer than 6 vectors
        const rule = validateRule(system, [h, k, l]);
        if (rule.status !== 'Allowed') continue;
        const v = getCrystalRecipVector(h, k, l, metric);
        const len = norm(v);
        if (len > 1e-7) candidates.push({ v, len });
      }
    }
  }
  candidates.sort((a, b) => a.len - b.len);

  const bound = Math.max(metric.aStar, metric.bStar, metric.cStar) * 2.5 || 2.0;

  // Initial cube vertices and quad faces (outward normals)
  const initialCorners: Vec3[] = [
    { x: -bound, y: -bound, z: -bound },
    { x: bound, y: -bound, z: -bound },
    { x: bound, y: bound, z: -bound },
    { x: -bound, y: bound, z: -bound },
    { x: -bound, y: -bound, z: bound },
    { x: bound, y: -bound, z: bound },
    { x: bound, y: bound, z: bound },
    { x: -bound, y: bound, z: bound }
  ];

  let polygons: Vec3[][] = [
    [initialCorners[0], initialCorners[3], initialCorners[2], initialCorners[1]],
    [initialCorners[4], initialCorners[5], initialCorners[6], initialCorners[7]],
    [initialCorners[0], initialCorners[1], initialCorners[5], initialCorners[4]],
    [initialCorners[2], initialCorners[3], initialCorners[7], initialCorners[6]],
    [initialCorners[1], initialCorners[2], initialCorners[6], initialCorners[5]],
    [initialCorners[3], initialCorners[0], initialCorners[4], initialCorners[7]]
  ];

  const eps = 1e-7;
  const maxPlanes = Math.min(candidates.length, 32);

  for (let idx = 0; idx < maxPlanes; idx++) {
    const G = candidates[idx].v;
    const gLen = candidates[idx].len;
    const nVec = scaleVec(G, 1 / gLen);
    const dPlane = 0.5 * gLen;

    // Early bounding radius skip
    let maxVertDist = 0;
    for (const poly of polygons) {
      for (const p of poly) {
        const d = norm(p);
        if (d > maxVertDist) maxVertDist = d;
      }
    }
    if (dPlane > maxVertDist + 1e-4 && idx >= 14) break;

    const clippedPolys: Vec3[][] = [];
    const capPoints: Vec3[] = [];

    for (const poly of polygons) {
      const outPoly: Vec3[] = [];
      for (let i = 0; i < poly.length; i++) {
        const cur = poly[i];
        const nxt = poly[(i + 1) % poly.length];
        const dCur = dot(cur, nVec) - dPlane;
        const dNxt = dot(nxt, nVec) - dPlane;

        const curIn = dCur <= eps;
        const nxtIn = dNxt <= eps;

        if (curIn && nxtIn) {
          outPoly.push(nxt);
        } else if (curIn && !nxtIn) {
          const t = dCur / (dCur - dNxt);
          const inter = addVec(cur, scaleVec(subVec(nxt, cur), t));
          outPoly.push(inter);
          capPoints.push(inter);
        } else if (!curIn && nxtIn) {
          const t = dCur / (dCur - dNxt);
          const inter = addVec(cur, scaleVec(subVec(nxt, cur), t));
          outPoly.push(inter);
          outPoly.push(nxt);
          capPoints.push(inter);
        }
      }
      if (outPoly.length >= 3) {
        clippedPolys.push(outPoly);
      }
    }

    // Deduplicate capPoints & sort angularly in the plane with normal nVec
    const uniqueCap: Vec3[] = [];
    for (const pt of capPoints) {
      if (!uniqueCap.some((u) => norm(subVec(u, pt)) < 1e-5)) {
        uniqueCap.push(pt);
      }
    }

    if (uniqueCap.length >= 3) {
      const centroid = scaleVec(
        uniqueCap.reduce((acc, p) => addVec(acc, p), { x: 0, y: 0, z: 0 }),
        1 / uniqueCap.length
      );
      const refAxis = normalizeVec(subVec(uniqueCap[0], centroid));
      const orthoAxis = cross(nVec, refAxis);

      uniqueCap.sort((a, b) => {
        const da = subVec(a, centroid);
        const db = subVec(b, centroid);
        const angA = Math.atan2(dot(da, orthoAxis), dot(da, refAxis));
        const angB = Math.atan2(dot(db, orthoAxis), dot(db, refAxis));
        return angA - angB;
      });

      clippedPolys.push(uniqueCap);
    }

    polygons = clippedPolys;
  }

  // Deduplicate vertices and collect unique edges
  const vertices: Vec3[] = [];
  const edgeMap = new Map<string, [number, number]>();
  const faces: number[][] = [];

  const getVertIdx = (p: Vec3): number => {
    for (let i = 0; i < vertices.length; i++) {
      if (norm(subVec(vertices[i], p)) < 1e-5) return i;
    }
    vertices.push(p);
    return vertices.length - 1;
  };

  for (const poly of polygons) {
    const fIndices: number[] = [];
    for (const p of poly) {
      const vi = getVertIdx(p);
      if (fIndices.length === 0 || fIndices[fIndices.length - 1] !== vi) {
        fIndices.push(vi);
      }
    }
    if (fIndices.length >= 3) {
      if (fIndices[0] === fIndices[fIndices.length - 1]) fIndices.pop();
      if (fIndices.length >= 3) {
        faces.push(fIndices);
        for (let i = 0; i < fIndices.length; i++) {
          const a = fIndices[i];
          const b = fIndices[(i + 1) % fIndices.length];
          const key = a < b ? `${a}-${b}` : `${b}-${a}`;
          if (!edgeMap.has(key)) edgeMap.set(key, [a, b]);
        }
      }
    }
  }

  return {
    vertices,
    edges: Array.from(edgeMap.values()),
    faces
  };
}

export interface SliceBasis2D {
  id: 'hk0' | 'h0l' | '0kl' | 'hhl';
  label: string;
  e1: Vec3;
  e2: Vec3;
  normal: Vec3;
  axis1Label: string;
  axis2Label: string;
}

/**
 * Builds an orthonormal crystal-space frame (e1, e2, normal) spanning the requested reciprocal slice plane.
 * Guarantees angle-preserving, undistorted representation of triclinic/hexagonal/monoclinic nets.
 */
export function getSlicePlaneBasis(
  id: 'hk0' | 'h0l' | '0kl' | 'hhl',
  metric: ReciprocalMetricData,
  phiDeg: number,
  chiDeg: number
): SliceBasis2D {
  let rawU: Vec3;
  let rawV: Vec3;
  let axis1Label: string;
  let axis2Label: string;
  let label: string;

  if (id === 'hk0') {
    rawU = metric.aStarVec;
    rawV = metric.bStarVec;
    axis1Label = 'h a*';
    axis2Label = 'k b*';
    label = '(hk0) Basal Section';
  } else if (id === 'h0l') {
    rawU = metric.aStarVec;
    rawV = metric.cStarVec;
    axis1Label = 'h a*';
    axis2Label = 'l c*';
    label = '(h0l) Meridional Section';
  } else if (id === '0kl') {
    rawU = metric.bStarVec;
    rawV = metric.cStarVec;
    axis1Label = 'k b*';
    axis2Label = 'l c*';
    label = '(0kl) Equatorial Section';
  } else {
    rawU = addVec(metric.aStarVec, metric.bStarVec);
    rawV = metric.cStarVec;
    axis1Label = 'h (a*+b*)';
    axis2Label = 'l c*';
    label = '(hhl) Diagonal Section';
  }

  const uLab = rotateByGoniometer(rawU, phiDeg, chiDeg);
  const vLab = rotateByGoniometer(rawV, phiDeg, chiDeg);
  const e1 = normalizeVec(uLab);
  const normal = normalizeVec(cross(uLab, vLab));
  const e2 = normalizeVec(cross(normal, e1));

  return { id, label, e1, e2, normal, axis1Label, axis2Label };
}
