import type { CrystalSystem } from '../../types';

export interface SystemDetailEntry {
  title: string;
  pearson: string;
  rule: string;
  origin: string;
  formula: string;
  examples: string;
}

export interface SymmetryDetailEntry {
  group: string;
  laueClass: string;
  bravais: string;
  operations: number;
  rotation: string[];
  reflection: string;
  inversion: boolean;
  identity: string;
  description: string;
}

export interface SpaceGroupDetailEntry {
  symbol: string;
  number: number;
  centering: string;
  extinctions: {
    centeringCondition: string;
    glidePlanes: string;
    screwAxes: string;
    generalRule: string;
  };
  wyckoffPositions: {
    site: string;
    mult: number;
    symmetry: string;
    coords: string;
  }[];
}

export interface CharacterTableEntry {
  pointGroup: string;
  classes: string[];
  irreps: {
    name: string;
    characters: number[];
    activity: 'IR' | 'Raman' | 'IR & Raman' | 'Inactive';
    basis: string;
  }[];
}

export interface ReciprocalDetailEntry {
  aStar: string;
  bStar: string;
  cStar: string;
  bzPoints: { name: string; coord: string; desc: string }[];
  dFormula: string;
}

export interface SystemGroupOption {
  value: CrystalSystem;
  label: string;
  pearson: string;
}

export interface SystemGroup {
  label: string;
  options: SystemGroupOption[];
}

export const SYSTEM_GROUPS: SystemGroup[] = [
  {
    label: 'Cubic',
    options: [
      { value: 'SC', label: 'Simple Cubic', pearson: 'cP' },
      { value: 'BCC', label: 'Body-Centered Cubic', pearson: 'cI' },
      { value: 'FCC', label: 'Face-Centered Cubic', pearson: 'cF' },
      { value: 'Diamond', label: 'Diamond Cubic (Fd-3m)', pearson: 'cF8' },
    ],
  },
  {
    label: 'Hexagonal & Trigonal',
    options: [
      { value: 'Hexagonal', label: 'Hexagonal HCP (P6₃/mmc)', pearson: 'hP2' },
      { value: 'Rhombohedral', label: 'Rhombohedral Obverse', pearson: 'hR' },
    ],
  },
  {
    label: 'Tetragonal',
    options: [
      { value: 'Tetragonal', label: 'Primitive Tetragonal', pearson: 'tP' },
      { value: 'Tetragonal_I', label: 'Body-Centered Tetragonal', pearson: 'tI' },
    ],
  },
  {
    label: 'Orthorhombic',
    options: [
      { value: 'Orthorhombic', label: 'Primitive Orthorhombic', pearson: 'oP' },
      { value: 'Orthorhombic_I', label: 'Body-Centered Orthorhombic', pearson: 'oI' },
      { value: 'Orthorhombic_F', label: 'Face-Centered Orthorhombic', pearson: 'oF' },
      { value: 'Orthorhombic_C', label: 'Base-Centered Orthorhombic', pearson: 'oC' },
    ],
  },
  {
    label: 'Monoclinic & Triclinic',
    options: [
      { value: 'Monoclinic', label: 'Primitive Monoclinic', pearson: 'mP' },
      { value: 'Monoclinic_C', label: 'Base-Centered Monoclinic', pearson: 'mC' },
      { value: 'Triclinic', label: 'Primitive Triclinic', pearson: 'aP' },
    ],
  },
];

export const SYSTEM_DETAILS: Record<CrystalSystem, SystemDetailEntry> = {
  SC: {
    title: 'Cubic Primitive (cP)',
    pearson: 'cP',
    rule: 'All non-zero (h k l) allowed.',
    origin: 'One lattice point per primitive cubic cell at (0,0,0); no integral centering cancellation.',
    formula: 'F(hkl) = f',
    examples: 'α-Polonium (Po), CsCl (ordered B2), SrTiO₃ Perovskite',
  },
  Cubic: {
    title: 'Cubic Primitive (cP)',
    pearson: 'cP',
    rule: 'All non-zero (h k l) allowed.',
    origin: 'General primitive cubic cell with one lattice point at (0,0,0).',
    formula: 'F(hkl) = f',
    examples: 'α-Polonium (Po), Perovskite (ABO₃)',
  },
  BCC: {
    title: 'Body-Centered Cubic (cI)',
    pearson: 'cI',
    rule: 'h + k + l = 2n (even sum).',
    origin: 'Lattice points at (0,0,0) and (½,½,½). Odd sums give phase π and exact destructive cancellation.',
    formula: 'F(hkl) = f[1 + exp(πi(h+k+l))]',
    examples: 'α-Fe, Cr, W, Mo, β-Ti',
  },
  FCC: {
    title: 'Face-Centered Cubic (cF)',
    pearson: 'cF',
    rule: 'h, k, l unmixed (all even or all odd).',
    origin: 'Lattice points at (0,0,0), (½,½,0), (½,0,½), (0,½,½). Mixed parity cancels pairwise to zero.',
    formula: 'F(hkl) = f[1 + e^{πi(h+k)} + e^{πi(h+l)} + e^{πi(k+l)}]',
    examples: 'Al, Cu, Au, Ag, Ni, γ-Fe, UO₂',
  },
  Diamond: {
    title: 'Diamond Cubic (Fd-3m)',
    pearson: 'cF8',
    rule: 'Unmixed parity; if all even, h + k + l = 4n.',
    origin: 'Two-atom basis at (0,0,0) and (¼,¼,¼) on FCC introduces diamond d-glide extinguishing (200), (222), (420).',
    formula: 'F(hkl) = F_{FCC} · [1 + exp(πi(h+k+l)/2)]',
    examples: 'Si, Ge, Diamond (C), α-Sn (grey)',
  },
  Hexagonal: {
    title: 'Hexagonal Close Packed (hP / HCP)',
    pearson: 'hP2',
    rule: 'Forbidden when l is odd AND (h + 2k) = 3n.',
    origin: 'Two-atom HCP basis at (0,0,0) and (⅔,⅓,½) in P6₃/mmc introduces 6₃ screw and c-glide absences such as (001) and (111).',
    formula: 'F(hkl) = f[1 + exp(2πi((2h+k)/3 + l/2))]',
    examples: 'Mg, α-Ti, Zn, α-Zr, Co (HCP)',
  },
  Rhombohedral: {
    title: 'Rhombohedral Obverse (hR)',
    pearson: 'hR',
    rule: '−h + k + l = 3n (obverse R-centering).',
    origin: 'R-centering translations at (0,0,0), (⅔,⅓,⅓), (⅓,⅔,⅔) in hexagonal axes extinguish reflections unless −h + k + l = 3n.',
    formula: 'F(hkl) = f[1 + e^{2πi(2h+k+l)/3} + e^{2πi(h+2k+2l)/3}]',
    examples: 'Corundum (α-Al₂O₃), Hematite (α-Fe₂O₃), Calcite (CaCO₃), Bi',
  },
  Tetragonal: {
    title: 'Tetragonal Primitive (tP)',
    pearson: 'tP',
    rule: 'All (h k l) allowed by Bravais centering.',
    origin: 'Primitive cell (a = b ≠ c) has no integral absences; space groups such as P4₂/mnm add zonal/serial absences.',
    formula: 'F(hkl) = f',
    examples: 'Rutile (TiO₂), Cassiterite (SnO₂), t-ZrO₂',
  },
  Tetragonal_I: {
    title: 'Tetragonal Body-Centered (tI)',
    pearson: 'tI',
    rule: 'h + k + l = 2n (even sum).',
    origin: 'Translation (½,½,½) produces identical integral absences to BCC while splitting d-spacings along c*.',
    formula: 'F(hkl) = f[1 + exp(πi(h+k+l))]',
    examples: 'Anatase (TiO₂), β-Sn, Indium, Martensite (α′-Fe)',
  },
  Orthorhombic: {
    title: 'Orthorhombic Primitive (oP)',
    pearson: 'oP',
    rule: 'All (h k l) allowed by Bravais centering.',
    origin: 'Primitive cell (a ≠ b ≠ c) has no centering absences; space groups such as Pnma add glide/screw rules.',
    formula: 'F(hkl) = f',
    examples: 'Olivine (Mg₂SiO₄), Aragonite (CaCO₃), Cementite (Fe₃C)',
  },
  Orthorhombic_I: {
    title: 'Orthorhombic Body-Centered (oI)',
    pearson: 'oI',
    rule: 'h + k + l = 2n (even sum).',
    origin: 'Body-centering translation (½,½,½) extinguishes all odd h + k + l reflections.',
    formula: 'F(hkl) = f[1 + exp(πi(h+k+l))]',
    examples: 'Immm oxides, γ-Sn, U₃Si₂-type intermetallics',
  },
  Orthorhombic_F: {
    title: 'Orthorhombic Face-Centered (oF)',
    pearson: 'oF',
    rule: 'h, k, l unmixed (all even or all odd).',
    origin: 'All-face translations at (½,½,0), (½,0,½), (0,½,½) cancel mixed-parity indices.',
    formula: 'F(hkl) = f[1 + e^{πi(h+k)} + e^{πi(h+l)} + e^{πi(k+l)}]',
    examples: 'α-Sulfur (Fddd), Orthorhombic TiSi₂, γ-Pu',
  },
  Orthorhombic_C: {
    title: 'Orthorhombic Base-Centered (oC)',
    pearson: 'oC',
    rule: 'h + k = 2n (even sum).',
    origin: 'C-face centering at (0,0,0) and (½,½,0) extinguishes odd h + k regardless of l.',
    formula: 'F(hkl) = f[1 + exp(πi(h+k))]',
    examples: 'α-Uranium (Cmcm), α-Ga (Cmce), CrB',
  },
  Monoclinic: {
    title: 'Monoclinic Primitive (mP)',
    pearson: 'mP',
    rule: 'All (h k l) allowed by P-centering (P2₁/c adds h0l: l=2n, 0k0: k=2n).',
    origin: 'Oblique β ≠ 90° couples h and l in 1/d², splitting (hkl) from (−hkl) reflections.',
    formula: 'F(hkl) = f',
    examples: 'Baddeleyite (m-ZrO₂, P2₁/c), α-Pu (P2₁/m), Monazite',
  },
  Monoclinic_C: {
    title: 'Monoclinic Base-Centered (mC)',
    pearson: 'mC',
    rule: 'h + k = 2n (C2/c further requires h0l: l=2n).',
    origin: 'C-centering translation (½,½,0) cancels every reflection with odd h + k.',
    formula: 'F(hkl) = f[1 + exp(πi(h+k))]',
    examples: 'Gypsum (C2/c), β-Ga₂O₃ (C2/m), Diopside, Tenorite (CuO)',
  },
  Triclinic: {
    title: 'Triclinic Primitive (aP)',
    pearson: 'aP',
    rule: 'All non-zero (h k l) allowed (no absences).',
    origin: 'Lowest symmetry Bravais lattice (a≠b≠c, α≠β≠γ≠90°) lacks centering, glides, and screws.',
    formula: 'F(hkl) = f',
    examples: 'Plagioclase Feldspar, Kyanite (Al₂SiO₅), Wollastonite',
  },
};

export const SYMMETRY_DETAILS: Record<CrystalSystem, SymmetryDetailEntry> = {
  SC: {
    group: 'm-3m (Oh)',
    laueClass: 'm-3m',
    bravais: 'Primitive (P)',
    operations: 48,
    rotation: ['3 × 4-fold (axes)', '4 × 3-fold (diagonals)', '6 × 2-fold (⟨110⟩)'],
    reflection: '9 mirror planes',
    inversion: true,
    identity: '1',
    description: 'Full octahedral holohedry with highest crystallographic point symmetry.',
  },
  Cubic: {
    group: 'm-3m (Oh)',
    laueClass: 'm-3m',
    bravais: 'Primitive (P)',
    operations: 48,
    rotation: ['3 × 4-fold (axes)', '4 × 3-fold (diagonals)', '6 × 2-fold (⟨110⟩)'],
    reflection: '9 mirror planes',
    inversion: true,
    identity: '1',
    description: 'Full octahedral cubic point symmetry.',
  },
  BCC: {
    group: 'm-3m (Oh)',
    laueClass: 'm-3m',
    bravais: 'Body-Centered (I)',
    operations: 48,
    rotation: ['3 × 4-fold', '4 × 3-fold', '6 × 2-fold'],
    reflection: '9 mirror planes',
    inversion: true,
    identity: '1',
    description: 'Shares m-3m Laue symmetry with SC; I-centering introduces h+k+l = 2n.',
  },
  FCC: {
    group: 'm-3m (Oh)',
    laueClass: 'm-3m',
    bravais: 'Face-Centered (F)',
    operations: 48,
    rotation: ['3 × 4-fold', '4 × 3-fold', '6 × 2-fold'],
    reflection: '9 mirror planes',
    inversion: true,
    identity: '1',
    description: 'Shares m-3m Laue symmetry with SC; F-centering enforces unmixed parity.',
  },
  Diamond: {
    group: 'm-3m (Oh)',
    laueClass: 'm-3m',
    bravais: 'Face-Centered (F)',
    operations: 48,
    rotation: ['3 × 4-fold (4₁ screw)', '4 × 3-fold', '6 × 2-fold'],
    reflection: '9 symmetry planes (incl. d-glides)',
    inversion: true,
    identity: '1',
    description: 'Space group Fd-3m (#227) combines FCC centering with non-symmorphic diamond d-glides.',
  },
  Hexagonal: {
    group: '6/mmm (D6h)',
    laueClass: '6/mmm',
    bravais: 'Primitive (P)',
    operations: 24,
    rotation: ['1 × 6-fold (c-axis)', '6 × 2-fold (basal)'],
    reflection: '7 symmetry planes',
    inversion: true,
    identity: '1',
    description: 'Hexagonal holohedry with a unique 6-fold principal axis along c.',
  },
  Rhombohedral: {
    group: '-3m (D3d)',
    laueClass: '-3m',
    bravais: 'Rhombohedral (R)',
    operations: 12,
    rotation: ['1 × 3-fold rotoinversion (c-axis)', '3 × 2-fold (basal)'],
    reflection: '3 diagonal mirror/glide planes',
    inversion: true,
    identity: '1',
    description: 'Trigonal holohedry (-3m1 obverse setting) — strictly 12 Laue operations preserving −h+k+l = 3n.',
  },
  Tetragonal: {
    group: '4/mmm (D4h)',
    laueClass: '4/mmm',
    bravais: 'Primitive (P)',
    operations: 16,
    rotation: ['1 × 4-fold (c-axis)', '4 × 2-fold (basal)'],
    reflection: '5 symmetry planes',
    inversion: true,
    identity: '1',
    description: 'Cubic symmetry broken along c (a = b ≠ c), retaining a single 4-fold axis.',
  },
  Tetragonal_I: {
    group: '4/mmm (D4h)',
    laueClass: '4/mmm',
    bravais: 'Body-Centered (I)',
    operations: 16,
    rotation: ['1 × 4-fold (c-axis)', '4 × 2-fold'],
    reflection: '5 symmetry planes',
    inversion: true,
    identity: '1',
    description: 'Body-centered tetragonal lattice combining 4/mmm point symmetry with h+k+l = 2n.',
  },
  Orthorhombic: {
    group: 'mmm (D2h)',
    laueClass: 'mmm',
    bravais: 'Primitive (P)',
    operations: 8,
    rotation: ['3 × 2-fold (orthogonal axes)'],
    reflection: '3 orthogonal mirror planes',
    inversion: true,
    identity: '1',
    description: 'Three mutually perpendicular 2-fold axes with unequal cell edges a ≠ b ≠ c.',
  },
  Orthorhombic_I: {
    group: 'mmm (D2h)',
    laueClass: 'mmm',
    bravais: 'Body-Centered (I)',
    operations: 8,
    rotation: ['3 × 2-fold (orthogonal axes)'],
    reflection: '3 orthogonal mirror planes',
    inversion: true,
    identity: '1',
    description: 'Body-centered orthorhombic lattice enforcing h+k+l = 2n.',
  },
  Orthorhombic_F: {
    group: 'mmm (D2h)',
    laueClass: 'mmm',
    bravais: 'Face-Centered (F)',
    operations: 8,
    rotation: ['3 × 2-fold (orthogonal axes)'],
    reflection: '3 orthogonal mirror planes',
    inversion: true,
    identity: '1',
    description: 'All-face-centered orthorhombic lattice enforcing unmixed h, k, l parity.',
  },
  Orthorhombic_C: {
    group: 'mmm (D2h)',
    laueClass: 'mmm',
    bravais: 'Base-Centered (C)',
    operations: 8,
    rotation: ['3 × 2-fold (orthogonal axes)'],
    reflection: '3 orthogonal mirror planes',
    inversion: true,
    identity: '1',
    description: 'C-face-centered orthorhombic lattice enforcing h+k = 2n.',
  },
  Monoclinic: {
    group: '2/m (C2h)',
    laueClass: '2/m',
    bravais: 'Primitive (P)',
    operations: 4,
    rotation: ['1 × 2-fold (unique b-axis)'],
    reflection: '1 mirror plane (⊥ b)',
    inversion: true,
    identity: '1',
    description: 'Unique 2-fold b-axis with oblique β ≠ 90° splitting (hkl) and (−hkl).',
  },
  Monoclinic_C: {
    group: '2/m (C2h)',
    laueClass: '2/m',
    bravais: 'Base-Centered (C)',
    operations: 4,
    rotation: ['1 × 2-fold (unique b-axis)'],
    reflection: '1 mirror/glide plane (⊥ b)',
    inversion: true,
    identity: '1',
    description: 'Base-centered monoclinic lattice enforcing h+k = 2n with unique β ≠ 90°.',
  },
  Triclinic: {
    group: '-1 (Ci)',
    laueClass: '-1',
    bravais: 'Primitive (P)',
    operations: 2,
    rotation: ['Identity only'],
    reflection: 'None',
    inversion: true,
    identity: '1',
    description: 'Lowest-symmetry centrosymmetric Laue class containing only identity and inversion.',
  },
};

export const SPACEGROUP_DETAILS: Record<CrystalSystem, SpaceGroupDetailEntry> = {
  SC: {
    symbol: 'Pm-3m',
    number: 221,
    centering: 'Primitive (P)',
    extinctions: {
      centeringCondition: 'None (P lattice)',
      glidePlanes: 'None',
      screwAxes: 'None',
      generalRule: 'All (h k l) allowed',
    },
    wyckoffPositions: [
      { site: '1a', mult: 1, symmetry: 'm-3m', coords: '(0, 0, 0)' },
      { site: '1b', mult: 1, symmetry: 'm-3m', coords: '(½, ½, ½)' },
      { site: '3c', mult: 3, symmetry: '4/mmm', coords: '(0, ½, ½)' },
      { site: '6e', mult: 6, symmetry: '4mm', coords: '(x, 0, 0)' },
    ],
  },
  Cubic: {
    symbol: 'Pm-3m',
    number: 221,
    centering: 'Primitive (P)',
    extinctions: {
      centeringCondition: 'None (P lattice)',
      glidePlanes: 'None',
      screwAxes: 'None',
      generalRule: 'All (h k l) allowed',
    },
    wyckoffPositions: [{ site: '1a', mult: 1, symmetry: 'm-3m', coords: '(0, 0, 0)' }],
  },
  BCC: {
    symbol: 'Im-3m',
    number: 229,
    centering: 'Body-Centered (I)',
    extinctions: {
      centeringCondition: 'h + k + l = 2n',
      glidePlanes: 'None',
      screwAxes: 'None',
      generalRule: 'Sum of Miller indices must be even',
    },
    wyckoffPositions: [
      { site: '2a', mult: 2, symmetry: 'm-3m', coords: '(0, 0, 0), (½, ½, ½)' },
      { site: '6b', mult: 6, symmetry: '4/mmm', coords: '(0, ½, ½)' },
      { site: '12d', mult: 12, symmetry: '-42m', coords: '(0, ¼, ½)' },
    ],
  },
  FCC: {
    symbol: 'Fm-3m',
    number: 225,
    centering: 'Face-Centered (F)',
    extinctions: {
      centeringCondition: 'h, k, l unmixed',
      glidePlanes: 'None',
      screwAxes: 'None',
      generalRule: 'All even or all odd allowed; mixed parity forbidden',
    },
    wyckoffPositions: [
      { site: '4a', mult: 4, symmetry: 'm-3m', coords: '(0, 0, 0)' },
      { site: '4b', mult: 4, symmetry: 'm-3m', coords: '(½, ½, ½)' },
      { site: '8c', mult: 8, symmetry: '-43m', coords: '(¼, ¼, ¼)' },
      { site: '24e', mult: 24, symmetry: '4mm', coords: '(x, 0, 0)' },
    ],
  },
  Diamond: {
    symbol: 'Fd-3m',
    number: 227,
    centering: 'Face-Centered + Diamond Glide (Fd)',
    extinctions: {
      centeringCondition: 'h, k, l unmixed',
      glidePlanes: 'd-glide ⊥ ⟨100⟩: 0kl requires k,l=2n & k+l=4n',
      screwAxes: '4₁ screw || ⟨100⟩: h00 requires h=4n',
      generalRule: 'Unmixed parity; if all even, h+k+l = 4n',
    },
    wyckoffPositions: [
      { site: '8a', mult: 8, symmetry: '-43m', coords: '(0, 0, 0), (¼, ¼, ¼)' },
      { site: '8b', mult: 8, symmetry: '-43m', coords: '(½, ½, ½)' },
      { site: '16c', mult: 16, symmetry: '.3m', coords: '(⅛, ⅛, ⅛)' },
      { site: '48f', mult: 48, symmetry: '2.mm', coords: '(x, 0, 0)' },
    ],
  },
  Hexagonal: {
    symbol: 'P6₃/mmc',
    number: 194,
    centering: 'Primitive Hexagonal (P)',
    extinctions: {
      centeringCondition: 'None (P lattice)',
      glidePlanes: 'c-glide: (h h −2h l) requires l = 2n',
      screwAxes: '6₃ screw || c: (0 0 0 l) requires l = 2n',
      generalRule: 'HCP basis forbids l odd when h+2k = 3n',
    },
    wyckoffPositions: [
      { site: '2a', mult: 2, symmetry: '-3m', coords: '(0, 0, 0), (0, 0, ½)' },
      { site: '2c', mult: 2, symmetry: '-6m2', coords: '(⅓, ⅔, ¼)' },
      { site: '2d', mult: 2, symmetry: '-6m2', coords: '(⅔, ⅓, ¼)' },
      { site: '4f', mult: 4, symmetry: '3m.', coords: '(⅓, ⅔, z)' },
    ],
  },
  Rhombohedral: {
    symbol: 'R-3c',
    number: 167,
    centering: 'Rhombohedral Obverse (R)',
    extinctions: {
      centeringCondition: '−h + k + l = 3n (obverse hexagonal setting)',
      glidePlanes: 'c-glide: (h −h 0 l) requires l = 2n (in R-3c)',
      screwAxes: '000l: l = 6n (combined R + c-glide in R-3c)',
      generalRule: 'Bravais R-centering enforces −h + k + l = 3n',
    },
    wyckoffPositions: [
      { site: '6a', mult: 6, symmetry: '32', coords: '(0, 0, ¼)' },
      { site: '6b', mult: 6, symmetry: '-3', coords: '(0, 0, 0)' },
      { site: '12c', mult: 12, symmetry: '3.', coords: '(0, 0, z)' },
    ],
  },
  Tetragonal: {
    symbol: 'P4/mmm',
    number: 123,
    centering: 'Primitive Tetragonal (P)',
    extinctions: {
      centeringCondition: 'None (P lattice)',
      glidePlanes: 'None (see P4₂/mnm in Space Group Lab)',
      screwAxes: 'None',
      generalRule: 'All (h k l) allowed by centering',
    },
    wyckoffPositions: [
      { site: '1a', mult: 1, symmetry: '4/mmm', coords: '(0, 0, 0)' },
      { site: '1b', mult: 1, symmetry: '4/mmm', coords: '(0, 0, ½)' },
      { site: '2f', mult: 2, symmetry: '2/m..', coords: '(0, ½, 0)' },
    ],
  },
  Tetragonal_I: {
    symbol: 'I4/mmm',
    number: 139,
    centering: 'Body-Centered Tetragonal (I)',
    extinctions: {
      centeringCondition: 'h + k + l = 2n',
      glidePlanes: 'None (see I4₁/amd in Space Group Lab)',
      screwAxes: 'None',
      generalRule: 'Sum h + k + l must be even',
    },
    wyckoffPositions: [
      { site: '2a', mult: 2, symmetry: '4/mmm', coords: '(0, 0, 0)' },
      { site: '2b', mult: 2, symmetry: '4/mmm', coords: '(0, 0, ½)' },
      { site: '4d', mult: 4, symmetry: '-4m2', coords: '(0, ½, ¼)' },
    ],
  },
  Orthorhombic: {
    symbol: 'Pmmm',
    number: 47,
    centering: 'Primitive Orthorhombic (P)',
    extinctions: {
      centeringCondition: 'None (P lattice)',
      glidePlanes: 'None (see Pnma in Space Group Lab)',
      screwAxes: 'None',
      generalRule: 'All (h k l) allowed by centering',
    },
    wyckoffPositions: [
      { site: '1a', mult: 1, symmetry: 'mmm', coords: '(0, 0, 0)' },
      { site: '1b', mult: 1, symmetry: 'mmm', coords: '(½, 0, 0)' },
      { site: '1c', mult: 1, symmetry: 'mmm', coords: '(0, ½, 0)' },
    ],
  },
  Orthorhombic_I: {
    symbol: 'Immm',
    number: 71,
    centering: 'Body-Centered Orthorhombic (I)',
    extinctions: {
      centeringCondition: 'h + k + l = 2n',
      glidePlanes: 'None',
      screwAxes: 'None',
      generalRule: 'Sum h + k + l must be even',
    },
    wyckoffPositions: [
      { site: '2a', mult: 2, symmetry: 'mmm', coords: '(0, 0, 0)' },
      { site: '2b', mult: 2, symmetry: 'mmm', coords: '(0, ½, ½)' },
    ],
  },
  Orthorhombic_F: {
    symbol: 'Fmmm',
    number: 69,
    centering: 'Face-Centered Orthorhombic (F)',
    extinctions: {
      centeringCondition: 'h, k, l unmixed',
      glidePlanes: 'None',
      screwAxes: 'None',
      generalRule: 'All even or all odd required',
    },
    wyckoffPositions: [
      { site: '4a', mult: 4, symmetry: 'mmm', coords: '(0, 0, 0)' },
      { site: '4b', mult: 4, symmetry: 'mmm', coords: '(½, 0, 0)' },
    ],
  },
  Orthorhombic_C: {
    symbol: 'Cmmm',
    number: 65,
    centering: 'Base-Centered Orthorhombic (C)',
    extinctions: {
      centeringCondition: 'h + k = 2n',
      glidePlanes: 'None (see Cmcm in Space Group Lab)',
      screwAxes: 'None',
      generalRule: 'h + k must be even',
    },
    wyckoffPositions: [
      { site: '2a', mult: 2, symmetry: 'mmm', coords: '(0, 0, 0)' },
      { site: '2b', mult: 2, symmetry: 'mmm', coords: '(½, 0, 0)' },
    ],
  },
  Monoclinic: {
    symbol: 'P2₁/c',
    number: 14,
    centering: 'Primitive Monoclinic (P)',
    extinctions: {
      centeringCondition: 'None (P lattice)',
      glidePlanes: 'c-glide ⊥ b: (h 0 l) l = 2n',
      screwAxes: '2₁ screw || b: (0 k 0) k = 2n',
      generalRule: 'P-centering unrestricted; P2₁/c adds glide/screw rules',
    },
    wyckoffPositions: [
      { site: '2a', mult: 2, symmetry: '-1', coords: '(0, 0, 0)' },
      { site: '4e', mult: 4, symmetry: '1', coords: '(x, y, z)' },
    ],
  },
  Monoclinic_C: {
    symbol: 'C2/c',
    number: 15,
    centering: 'Base-Centered Monoclinic (C)',
    extinctions: {
      centeringCondition: 'h + k = 2n',
      glidePlanes: 'c-glide ⊥ b: (h 0 l) h, l = 2n',
      screwAxes: '0k0: k=2n (implied by C-centering)',
      generalRule: 'C-centering requires h + k = 2n',
    },
    wyckoffPositions: [
      { site: '4a', mult: 4, symmetry: '-1', coords: '(0, 0, 0)' },
      { site: '4e', mult: 4, symmetry: '2', coords: '(0, y, ¼)' },
      { site: '8f', mult: 8, symmetry: '1', coords: '(x, y, z)' },
    ],
  },
  Triclinic: {
    symbol: 'P-1',
    number: 2,
    centering: 'Primitive Triclinic (P)',
    extinctions: {
      centeringCondition: 'None (P lattice)',
      glidePlanes: 'None',
      screwAxes: 'None',
      generalRule: 'All (h k l) allowed (centrosymmetric)',
    },
    wyckoffPositions: [
      { site: '1a', mult: 1, symmetry: '-1', coords: '(0, 0, 0)' },
      { site: '1b', mult: 1, symmetry: '-1', coords: '(½, 0, 0)' },
    ],
  },
};

export const CHARACTER_TABLES: Record<string, CharacterTableEntry> = {
  'm-3m (Oh)': {
    pointGroup: 'Oh (m-3m)',
    classes: ['E', '8C₃', '6C₂', '6C₄', '3C₂′', 'i', '6S₄', '8S₆', '3σh', '6σd'],
    irreps: [
      { name: 'A1g', characters: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], activity: 'Raman', basis: 'x²+y²+z²' },
      { name: 'A2g', characters: [1, 1, -1, -1, 1, 1, -1, 1, 1, -1], activity: 'Inactive', basis: '—' },
      { name: 'Eg', characters: [2, -1, 0, 0, 2, 2, 0, -1, 2, 0], activity: 'Raman', basis: '(2z²−x²−y², x²−y²)' },
      { name: 'T1g', characters: [3, 0, -1, 1, -1, 3, 1, 0, -1, -1], activity: 'Inactive', basis: '(Rx, Ry, Rz)' },
      { name: 'T2g', characters: [3, 0, 1, -1, -1, 3, -1, 0, -1, 1], activity: 'Raman', basis: '(xy, xz, yz)' },
      { name: 'T1u', characters: [3, 0, -1, 1, -1, -3, -1, 0, 1, 1], activity: 'IR', basis: '(x, y, z)' },
    ],
  },
  '6/mmm (D6h)': {
    pointGroup: 'D6h (6/mmm)',
    classes: ['E', '2C₆', '2C₃', 'C₂', '3C₂′', '3C₂″', 'i', '2S₃', '2S₆', 'σh', '3σv', '3σd'],
    irreps: [
      { name: 'A1g', characters: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], activity: 'Raman', basis: 'x²+y², z²' },
      { name: 'E1g', characters: [2, 1, -1, -2, 0, 0, 2, 1, -1, -2, 0, 0], activity: 'Raman', basis: '(xz, yz)' },
      { name: 'E2g', characters: [2, -1, -1, 2, 0, 0, 2, -1, -1, 2, 0, 0], activity: 'Raman', basis: '(x²−y², xy)' },
      { name: 'A2u', characters: [1, 1, 1, 1, -1, -1, -1, -1, -1, -1, 1, 1], activity: 'IR', basis: 'z' },
      { name: 'E1u', characters: [2, 1, -1, -2, 0, 0, -2, -1, 1, 2, 0, 0], activity: 'IR', basis: '(x, y)' },
    ],
  },
  '-3m (D3d)': {
    pointGroup: 'D3d (-3m)',
    classes: ['E', '2C₃', '3C₂', 'i', '2S₆', '3σd'],
    irreps: [
      { name: 'A1g', characters: [1, 1, 1, 1, 1, 1], activity: 'Raman', basis: 'x²+y², z²' },
      { name: 'A2g', characters: [1, 1, -1, 1, 1, -1], activity: 'Inactive', basis: 'Rz' },
      { name: 'Eg', characters: [2, -1, 0, 2, -1, 0], activity: 'Raman', basis: '(x²−y², xy), (xz, yz)' },
      { name: 'A1u', characters: [1, 1, 1, -1, -1, -1], activity: 'Inactive', basis: '—' },
      { name: 'A2u', characters: [1, 1, -1, -1, -1, 1], activity: 'IR', basis: 'z' },
      { name: 'Eu', characters: [2, -1, 0, -2, 1, 0], activity: 'IR', basis: '(x, y)' },
    ],
  },
  '4/mmm (D4h)': {
    pointGroup: 'D4h (4/mmm)',
    classes: ['E', '2C₄', 'C₂', '2C₂′', '2C₂″', 'i', '2S₄', 'σh', '2σv', '2σd'],
    irreps: [
      { name: 'A1g', characters: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], activity: 'Raman', basis: 'x²+y², z²' },
      { name: 'B1g', characters: [1, -1, 1, 1, -1, 1, -1, 1, 1, -1], activity: 'Raman', basis: 'x²−y²' },
      { name: 'B2g', characters: [1, -1, 1, -1, 1, 1, -1, 1, -1, 1], activity: 'Raman', basis: 'xy' },
      { name: 'Eg', characters: [2, 0, -2, 0, 0, 2, 0, -2, 0, 0], activity: 'Raman', basis: '(xz, yz)' },
      { name: 'A2u', characters: [1, 1, 1, -1, -1, -1, -1, -1, 1, 1], activity: 'IR', basis: 'z' },
      { name: 'Eu', characters: [2, 0, -2, 0, 0, -2, 0, 2, 0, 0], activity: 'IR', basis: '(x, y)' },
    ],
  },
  'mmm (D2h)': {
    pointGroup: 'D2h (mmm)',
    classes: ['E', 'C₂(z)', 'C₂(y)', 'C₂(x)', 'i', 'σ(xy)', 'σ(xz)', 'σ(yz)'],
    irreps: [
      { name: 'Ag', characters: [1, 1, 1, 1, 1, 1, 1, 1], activity: 'Raman', basis: 'x², y², z²' },
      { name: 'B1g', characters: [1, 1, -1, -1, 1, 1, -1, -1], activity: 'Raman', basis: 'xy' },
      { name: 'B2g', characters: [1, -1, 1, -1, 1, -1, 1, -1], activity: 'Raman', basis: 'xz' },
      { name: 'B3g', characters: [1, -1, -1, 1, 1, -1, -1, 1], activity: 'Raman', basis: 'yz' },
      { name: 'B1u', characters: [1, 1, -1, -1, -1, -1, 1, 1], activity: 'IR', basis: 'z' },
      { name: 'B2u', characters: [1, -1, 1, -1, -1, 1, -1, 1], activity: 'IR', basis: 'y' },
      { name: 'B3u', characters: [1, -1, -1, 1, -1, 1, 1, -1], activity: 'IR', basis: 'x' },
    ],
  },
  '2/m (C2h)': {
    pointGroup: 'C2h (2/m)',
    classes: ['E', 'C₂', 'i', 'σh'],
    irreps: [
      { name: 'Ag', characters: [1, 1, 1, 1], activity: 'Raman', basis: 'x², y², z², xz' },
      { name: 'Bg', characters: [1, -1, 1, -1], activity: 'Raman', basis: 'xy, yz' },
      { name: 'Au', characters: [1, 1, -1, -1], activity: 'IR', basis: 'y' },
      { name: 'Bu', characters: [1, -1, -1, 1], activity: 'IR', basis: 'x, z' },
    ],
  },
  '-1 (Ci)': {
    pointGroup: 'Ci (-1)',
    classes: ['E', 'i'],
    irreps: [
      { name: 'Ag', characters: [1, 1], activity: 'Raman', basis: 'x², y², z², xy, xz, yz' },
      { name: 'Au', characters: [1, -1], activity: 'IR', basis: 'x, y, z' },
    ],
  },
};

export const RECIPROCAL_DETAILS: Record<CrystalSystem, ReciprocalDetailEntry> = {
  SC: {
    aStar: '2π/a',
    bStar: '2π/a',
    cStar: '2π/a',
    dFormula: 'd = a / √(h² + k² + l²)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'BZ center' },
      { name: 'X', coord: '(0, ½, 0)', desc: 'Square face center' },
      { name: 'M', coord: '(½, ½, 0)', desc: 'Edge center' },
      { name: 'R', coord: '(½, ½, ½)', desc: 'Corner vertex' },
    ],
  },
  Cubic: {
    aStar: '2π/a',
    bStar: '2π/a',
    cStar: '2π/a',
    dFormula: 'd = a / √(h² + k² + l²)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'BZ center' },
      { name: 'X', coord: '(0, ½, 0)', desc: 'Square face center' },
      { name: 'R', coord: '(½, ½, ½)', desc: 'Corner vertex' },
    ],
  },
  BCC: {
    aStar: '2π/a',
    bStar: '2π/a',
    cStar: '2π/a',
    dFormula: 'd = a / √(h² + k² + l²)  (h+k+l = 2n)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'BZ center' },
      { name: 'H', coord: '(0, 1, 0)', desc: 'Rhombic dodecahedron vertex' },
      { name: 'N', coord: '(½, ½, 0)', desc: 'Rhombic face center' },
      { name: 'P', coord: '(½, ½, ½)', desc: '3-fold vertex' },
    ],
  },
  FCC: {
    aStar: '2π/a',
    bStar: '2π/a',
    cStar: '2π/a',
    dFormula: 'd = a / √(h² + k² + l²)  (unmixed)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'BZ center' },
      { name: 'X', coord: '(1, 0, 0)', desc: 'Square face center' },
      { name: 'L', coord: '(½, ½, ½)', desc: 'Hexagonal face center' },
      { name: 'W', coord: '(1, ½, 0)', desc: 'Truncated octahedron vertex' },
      { name: 'K', coord: '(¾, ¾, 0)', desc: 'Hexagonal edge midpoint' },
    ],
  },
  Diamond: {
    aStar: '2π/a',
    bStar: '2π/a',
    cStar: '2π/a',
    dFormula: 'd = a / √(h² + k² + l²)  (Fd-3m)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'X', coord: '(1, 0, 0)', desc: 'Conduction-band valley axis' },
      { name: 'L', coord: '(½, ½, ½)', desc: 'Hexagonal zone face' },
      { name: 'W', coord: '(1, ½, 0)', desc: 'Zone corner' },
    ],
  },
  Hexagonal: {
    aStar: '4π/(a√3)',
    bStar: '4π/(a√3)',
    cStar: '2π/c',
    dFormula: '1/d² = (4/3)(h² + hk + k²)/a² + l²/c²',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Hexagonal prism center' },
      { name: 'A', coord: '(0, 0, ½)', desc: 'Basal face center' },
      { name: 'K', coord: '(⅔, ⅓, 0)', desc: 'Prism corner' },
      { name: 'M', coord: '(½, 0, 0)', desc: 'Side face center' },
    ],
  },
  Rhombohedral: {
    aStar: '4π/(a√3)',
    bStar: '4π/(a√3)',
    cStar: '2π/c',
    dFormula: '1/d² = (4/3)(h² + hk + k²)/a² + l²/c²  (−h+k+l = 3n)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'Z', coord: '(0, 0, 3/2)', desc: '3-fold zone boundary' },
      { name: 'L', coord: '(½, 0, ½)', desc: 'Face center' },
      { name: 'F', coord: '(1, 0, −1)', desc: 'Side boundary' },
    ],
  },
  Tetragonal: {
    aStar: '2π/a',
    bStar: '2π/a',
    cStar: '2π/c',
    dFormula: '1/d² = (h² + k²)/a² + l²/c²',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'Z', coord: '(0, 0, ½)', desc: 'c* boundary' },
      { name: 'X', coord: '(½, 0, 0)', desc: 'a* face center' },
      { name: 'M', coord: '(½, ½, 0)', desc: 'Basal corner' },
    ],
  },
  Tetragonal_I: {
    aStar: '2π/a',
    bStar: '2π/a',
    cStar: '2π/c',
    dFormula: '1/d² = (h² + k²)/a² + l²/c²  (h+k+l = 2n)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'Z', coord: '(0, 0, ½)', desc: 'c* boundary' },
      { name: 'X', coord: '(½, 0, 0)', desc: 'Side face center' },
      { name: 'P', coord: '(¼, ¼, ¼)', desc: 'Zone vertex' },
    ],
  },
  Orthorhombic: {
    aStar: '2π/a',
    bStar: '2π/b',
    cStar: '2π/c',
    dFormula: '1/d² = h²/a² + k²/b² + l²/c²',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'X', coord: '(½, 0, 0)', desc: 'a* face' },
      { name: 'Y', coord: '(0, ½, 0)', desc: 'b* face' },
      { name: 'Z', coord: '(0, 0, ½)', desc: 'c* face' },
    ],
  },
  Orthorhombic_I: {
    aStar: '2π/a',
    bStar: '2π/b',
    cStar: '2π/c',
    dFormula: '1/d² = h²/a² + k²/b² + l²/c²  (h+k+l = 2n)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'X', coord: '(½, 0, 0)', desc: 'a* boundary' },
      { name: 'W', coord: '(¼, ¼, ¼)', desc: 'Corner vertex' },
    ],
  },
  Orthorhombic_F: {
    aStar: '2π/a',
    bStar: '2π/b',
    cStar: '2π/c',
    dFormula: '1/d² = h²/a² + k²/b² + l²/c²  (unmixed)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'X', coord: '(½, 0, 0)', desc: 'a* boundary' },
      { name: 'L', coord: '(½, ½, ½)', desc: 'Truncated face' },
    ],
  },
  Orthorhombic_C: {
    aStar: '2π/a',
    bStar: '2π/b',
    cStar: '2π/c',
    dFormula: '1/d² = h²/a² + k²/b² + l²/c²  (h+k = 2n)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'S', coord: '(½, ½, 0)', desc: 'Base-centered boundary' },
    ],
  },
  Monoclinic: {
    aStar: '2π/(a·sinβ)',
    bStar: '2π/b',
    cStar: '2π/(c·sinβ)',
    dFormula: '1/d² = (1/sin²β)[h²/a² + k²sin²β/b² + l²/c² − 2hl·cosβ/(ac)]',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'Y', coord: '(0, ½, 0)', desc: 'Unique b* boundary' },
      { name: 'Z', coord: '(0, 0, ½)', desc: 'c* boundary' },
      { name: 'B', coord: '(½, 0, 0)', desc: 'a* boundary' },
    ],
  },
  Monoclinic_C: {
    aStar: '2π/(a·sinβ)',
    bStar: '2π/b',
    cStar: '2π/(c·sinβ)',
    dFormula: '1/d² = (1/sin²β)[h²/a² + k²sin²β/b² + l²/c² − 2hl·cosβ/(ac)]  (h+k = 2n)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'Y', coord: '(½, ½, 0)', desc: 'Base boundary' },
      { name: 'A', coord: '(0, 0, ½)', desc: 'c* boundary' },
    ],
  },
  Triclinic: {
    aStar: '2π(bc·sinα)/V',
    bStar: '2π(ac·sinβ)/V',
    cStar: '2π(ab·sinγ)/V',
    dFormula: '1/d² = hᵀ G* h  (exact metric tensor)',
    bzPoints: [
      { name: 'Γ', coord: '(0, 0, 0)', desc: 'Zone center' },
      { name: 'X', coord: '(½, 0, 0)', desc: 'a* boundary' },
      { name: 'Y', coord: '(0, ½, 0)', desc: 'b* boundary' },
      { name: 'Z', coord: '(0, 0, ½)', desc: 'c* boundary' },
    ],
  },
};
