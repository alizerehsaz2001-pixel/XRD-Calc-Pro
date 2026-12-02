import React from 'react';

/**
 * Format a finite numeric value with exact fixed decimals and true typographic minus sign.
 */
export function formatFixed(
  val: number | string | null | undefined,
  decimals = 2,
  fallback = '—'
): string {
  if (val === null || val === undefined || val === '') return fallback;
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  const formatted = Math.abs(num).toFixed(decimals);
  return num < 0 ? `−${formatted}` : formatted;
}

/**
 * Format integers with thousands separators and true minus sign.
 */
export function formatInt(
  val: number | string | null | undefined,
  fallback = '—'
): string {
  if (val === null || val === undefined || val === '') return fallback;
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  const rounded = Math.round(Math.abs(num)).toLocaleString('en-US');
  return num < 0 ? `−${rounded}` : rounded;
}

/**
 * Compute triclinic unit-cell volume (in A^3) from lattice parameters a, b, c (A) and alpha, beta, gamma (deg).
 */
export function computeUnitCellVolume(lp?: {
  a?: number | string;
  b?: number | string;
  c?: number | string;
  alpha?: number | string;
  beta?: number | string;
  gamma?: number | string;
}): number | null {
  if (!lp) return null;
  const a = Number(lp.a);
  const b = Number(lp.b);
  const c = Number(lp.c);
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a <= 0 || b <= 0 || c <= 0) {
    return null;
  }
  const alpha = ((Number(lp.alpha) || 90) * Math.PI) / 180;
  const beta = ((Number(lp.beta) || 90) * Math.PI) / 180;
  const gamma = ((Number(lp.gamma) || 90) * Math.PI) / 180;
  const ca = Math.cos(alpha);
  const cb = Math.cos(beta);
  const cg = Math.cos(gamma);
  const disc = 1 - ca * ca - cb * cb - cg * cg + 2 * ca * cb * cg;
  if (disc <= 0) return null;
  return a * b * c * Math.sqrt(disc);
}

/**
 * Render a chemical formula with proper typographic subscripts for stoichiometric counts.
 * Example: "Fe2O3" -> Fe₂O₃, "Ca10(PO4)6(OH)2" -> Ca₁₀(PO₄)₆(OH)₂
 */
export const ChemicalFormula: React.FC<{
  formula?: string | null;
  className?: string;
}> = ({ formula, className = '' }) => {
  if (!formula) return <span className={className}>—</span>;

  // Tokenize formula into element/symbol chunks and trailing numeric stoichiometry
  // Keep hydration multipliers like "·2H2O" or leading coefficients intact as normal text
  const tokens: React.ReactNode[] = [];
  const regex = /([A-Za-z)\]}])(\d+(?:\.\d+)?)|([^A-Za-z)\]}]+|[A-Za-z)\]}]+)/g;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(formula)) !== null) {
    if (match[1] && match[2]) {
      tokens.push(
        <React.Fragment key={keyIdx++}>
          {match[1]}
          <sub className="text-[0.72em] leading-none align-baseline relative -bottom-[0.2em] font-semibold">
            {match[2]}
          </sub>
        </React.Fragment>
      );
    } else {
      tokens.push(<React.Fragment key={keyIdx++}>{match[0]}</React.Fragment>);
    }
  }

  return <span className={className}>{tokens}</span>;
};

/**
 * Convert plain ASCII formula digits into Unicode subscripts for SVG <text> or title tooltips.
 */
const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

export function toUnicodeFormula(formula?: string | null): string {
  if (!formula) return '';
  return formula.replace(/([A-Za-z)\]}])(\d+)/g, (_m, prefix, digits: string) => {
    const sub = digits
      .split('')
      .map((ch) => SUBSCRIPT_MAP[ch] ?? ch)
      .join('');
    return `${prefix}${sub}`;
  });
}
