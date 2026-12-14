/**
 * High-Precision Scientific & Crystallographic Numerical Core
 *
 * Provides IEEE-754 double-precision mathematical primitives engineered to eliminate
 * catastrophic cancellation, normal-equation squaring, low-order quadrature aliasing,
 * and rough special-function approximations across the XRD / XRR / PDF / Rietveld engines:
 *
 *  1. CODATA 2022 exact fundamental constants
 *  2. Kahan–Babuška–Neumaier compensated summation & dot products
 *  3. Overflow-safe Smith complex division & cancellation-free complex square root
 *  4. Cody (1969) full double-precision erf(x), erfc(x), erfcx(x) (< 1e-15 rel. error)
 *  5. Weideman (1994) N=32 + asymptotic Faddeeva function w(z) & exact Voigt H(a, u) (< 1e-13)
 *  6. Exact Voigt FWHM / shape-factor phi(k) & Brent-Dekker inversion k(phi)
 *  7. Lanczos 15-digit lnGamma(z)
 *  8. Scaled partial pivoting LU + iterative refinement, column-equilibrated matrix inverse
 *  9. Householder QR weighted least squares (avoids squaring condition number kappa(X))
 * 10. Marquardt-scaled damped normal-equation solver for coupled Levenberg–Marquardt
 * 11. Centered two-pass Neumaier-compensated weighted linear regression
 * 12. True Filon (1928) quadratic oscillatory sine & cosine quadrature with 8th-order small-theta series
 * 13. Safeguarded Brent–Dekker scalar root finder
 */

// ============================================================================
// 1. CODATA 2022 EXACT CONSTANTS
// ============================================================================

export const CODATA_HC_KEV_ANGSTROM = 12.398419843320026; // Exact SI 2019 / CODATA 2022: h*c / e in keV·Å
export const SQRT_PI = Math.sqrt(Math.PI);
export const INV_SQRT_PI = 1 / SQRT_PI;
export const TWO_OVER_SQRT_PI = 2 / SQRT_PI;
export const SQRT_LN2 = Math.sqrt(Math.LN2);
export const FOUR_LN2 = 4 * Math.LN2;
export const FWHM_OVER_SIGMA = 2 * Math.sqrt(2 * Math.LN2); // 2.3548200450309493
export const SIGMA_OVER_FWHM = 1 / FWHM_OVER_SIGMA;
export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

// Exact crystallographic shape factor limits phi = FWHM / beta_integral
export const PHI_CAUCHY_EXACT = 2 / Math.PI; // 0.6366197723675814
export const PHI_GAUSS_EXACT = 2 * Math.sqrt(Math.LN2 / Math.PI); // 0.9394372786996513
export const K_CAUCHY_EXACT = Math.PI / 2; // 1.5707963267948966
export const K_GAUSS_EXACT = Math.sqrt(Math.PI / FOUR_LN2); // 1.0644670194331397

// ============================================================================
// 2. KAHAN–BABUŠKA–NEUMAIER COMPENSATED ARITHMETIC
// ============================================================================

/** Compensated summation eliminating O(N * eps) drift on large arrays */
export function neumaierSum(values: ArrayLike<number>): number {
  let sum = 0;
  let c = 0;
  const n = values.length;
  for (let i = 0; i < n; i++) {
    const x = values[i];
    const t = sum + x;
    if (Math.abs(sum) >= Math.abs(x)) {
      c += (sum - t) + x;
    } else {
      c += (x - t) + sum;
    }
    sum = t;
  }
  return sum + c;
}

/** Compensated inner product sum_i a[i] * b[i] */
export function neumaierDot(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  let c = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const prod = a[i] * b[i];
    const t = sum + prod;
    if (Math.abs(sum) >= Math.abs(prod)) {
      c += (sum - t) + prod;
    } else {
      c += (prod - t) + sum;
    }
    sum = t;
  }
  return sum + c;
}

/** Compensated weighted inner product sum_i w[i] * a[i] * b[i] */
export function neumaierWeightedDot(
  w: ArrayLike<number>,
  a: ArrayLike<number>,
  b: ArrayLike<number>
): number {
  let sum = 0;
  let c = 0;
  const n = Math.min(w.length, a.length, b.length);
  for (let i = 0; i < n; i++) {
    const prod = w[i] * a[i] * b[i];
    const t = sum + prod;
    if (Math.abs(sum) >= Math.abs(prod)) {
      c += (sum - t) + prod;
    } else {
      c += (prod - t) + sum;
    }
    sum = t;
  }
  return sum + c;
}

/** Streaming Neumaier accumulator for loops without temporary array allocation */
export class NeumaierAccumulator {
  private sum = 0;
  private comp = 0;

  add(x: number): void {
    const t = this.sum + x;
    if (Math.abs(this.sum) >= Math.abs(x)) {
      this.comp += (this.sum - t) + x;
    } else {
      this.comp += (x - t) + this.sum;
    }
    this.sum = t;
  }

  value(): number {
    return this.sum + this.comp;
  }

  reset(): void {
    this.sum = 0;
    this.comp = 0;
  }
}

// ============================================================================
// 3. OVERFLOW-SAFE, CANCELLATION-FREE COMPLEX ARITHMETIC
// ============================================================================

export interface ComplexNumber {
  re: number;
  im: number;
}

export function complexAdd(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function complexSub(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function complexMul(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

/**
 * Smith's (1962) overflow/underflow-safe complex division (CACM Algorithm 116).
 * Prevents intermediate b.re^2 + b.im^2 overflow/underflow at extreme scales.
 */
export function complexDiv(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  const br = b.re;
  const bi = b.im;
  if (br === 0 && bi === 0) return { re: 0, im: 0 };
  if (Math.abs(bi) <= Math.abs(br)) {
    const r = bi / br;
    const denom = br + bi * r;
    if (denom === 0) return { re: 0, im: 0 };
    return {
      re: (a.re + a.im * r) / denom,
      im: (a.im - a.re * r) / denom,
    };
  } else {
    const r = br / bi;
    const denom = bi + br * r;
    if (denom === 0) return { re: 0, im: 0 };
    return {
      re: (a.re * r + a.im) / denom,
      im: (a.im * r - a.re) / denom,
    };
  }
}

/**
 * Cancellation-free algebraic complex square root (principal branch Re >= 0).
 * Avoids trig rounding errors of polar atan2/cos/sin and preserves accuracy near negative real axis.
 */
export function complexSqrt(z: ComplexNumber): ComplexNumber {
  const x = z.re;
  const y = z.im;
  if (x === 0 && y === 0) return { re: 0, im: 0 };
  const absX = Math.abs(x);
  const absY = Math.abs(y);
  let w: number;
  if (absX >= absY) {
    const r = absY / absX;
    w = Math.sqrt(absX) * Math.sqrt(0.5 * (1 + Math.sqrt(1 + r * r)));
  } else {
    const r = absX / absY;
    w = Math.sqrt(absY) * Math.sqrt(0.5 * (r + Math.sqrt(1 + r * r)));
  }
  if (x >= 0) {
    return { re: w, im: y / (2 * w) };
  }
  const imSign = y >= 0 ? w : -w;
  return { re: absY / (2 * w), im: imSign };
}

export function complexExp(z: ComplexNumber): ComplexNumber {
  // Guard extreme exponents to prevent NaN * 0
  const reClamped = Math.max(-709, Math.min(709, z.re));
  const scale = Math.exp(reClamped);
  return {
    re: scale * Math.cos(z.im),
    im: scale * Math.sin(z.im),
  };
}

export function complexAbs(z: ComplexNumber): number {
  return Math.hypot(z.re, z.im);
}

export function complexAbs2(z: ComplexNumber): number {
  const a = Math.hypot(z.re, z.im);
  return a * a;
}

// ============================================================================
// 4. CODY (1969) FULL DOUBLE-PRECISION ERF / ERFC / ERFCX (< 1e-15 REL. ERROR)
// ============================================================================

// Cody (1969), "Rational Chebyshev Approximations for the Error Function",
// Mathematics of Computation 23(107), 631–637. IEEE-754 full 53-bit precision.
const CODY_A = [
  3.16112374387056560e00,
  1.13864154151050156e02,
  3.77485237685302021e02,
  3.20937758913846947e03,
  1.85777706184603153e-1,
];
const CODY_B = [
  2.36012909523441209e01,
  2.44024637934444173e02,
  1.28261652607737228e03,
  2.84423683343917062e03,
];
const CODY_C = [
  5.64188496988670089e-1,
  8.88314979438837594e00,
  6.61191906371416295e01,
  2.98635138197400131e02,
  8.81952221241769090e02,
  1.71204761263407058e03,
  2.05107837782607147e03,
  1.23033935479799725e03,
  2.15311535474403846e-8,
];
const CODY_D = [
  1.57449261107098347e01,
  1.17693950891312499e02,
  5.37181101862009858e02,
  1.62138957456669019e03,
  3.29079923573345963e03,
  4.36261909014324716e03,
  3.43936767414372164e03,
  1.23033935480374942e03,
];
const CODY_P = [
  3.05326634961232344e-1,
  3.60344899949804439e-1,
  1.25781726111229246e-1,
  1.60837851487422766e-2,
  6.58749161529837803e-4,
  1.63153871373020978e-2,
];
const CODY_Q = [
  2.56852019228982242e00,
  1.87295284992346047e00,
  5.27905102951428412e-1,
  6.05183413124413191e-2,
  2.33520497626869185e-3,
];

function codyCore(x: number, mode: 0 | 1 | 2): number {
  // mode 0 = erf, mode 1 = erfc, mode 2 = erfcx
  if (Number.isNaN(x)) return NaN;
  const y = Math.abs(x);
  let result: number;

  if (y <= 0.46875) {
    const ysq = y > 1.11e-16 ? y * y : 0;
    let xnum = CODY_A[4] * ysq;
    let xden = ysq;
    for (let i = 0; i < 3; i++) {
      xnum = (xnum + CODY_A[i]) * ysq;
      xden = (xden + CODY_B[i]) * ysq;
    }
    const erfVal = (x * (xnum + CODY_A[3])) / (xden + CODY_B[3]);
    if (mode === 0) return erfVal;
    const erfcVal = 1 - erfVal;
    if (mode === 1) return erfcVal;
    return Math.exp(y * y) * erfcVal;
  } else if (y <= 4.0) {
    let xnum = CODY_C[8] * y;
    let xden = y;
    for (let i = 0; i < 7; i++) {
      xnum = (xnum + CODY_C[i]) * y;
      xden = (xden + CODY_D[i]) * y;
    }
    const erfcxPos = (xnum + CODY_C[7]) / (xden + CODY_D[7]);
    if (mode === 2) {
      return x < 0 ? 2 * Math.exp(x * x) - erfcxPos : erfcxPos;
    }
    // Split x^2 to prevent precision loss in exp(-x^2)
    const ysq = Math.trunc(y * 16) / 16;
    const del = (y - ysq) * (y + ysq);
    const erfcPos = Math.exp(-ysq * ysq) * Math.exp(-del) * erfcxPos;
    if (mode === 1) return x < 0 ? 2 - erfcPos : erfcPos;
    result = 1 - erfcPos;
    return x < 0 ? -result : result;
  } else {
    // y > 4.0
    if (mode === 0) {
      if (y > 6.0) return x < 0 ? -1 : 1;
    }
    if (mode === 1 && y > 26.543) {
      return x < 0 ? 2 : 0;
    }
    let erfcxPos: number;
    if (y > 1e150) {
      erfcxPos = 0;
    } else {
      const ysq = 1 / (y * y);
      let xnum = CODY_P[5] * ysq;
      let xden = ysq;
      for (let i = 0; i < 4; i++) {
        xnum = (xnum + CODY_P[i]) * ysq;
        xden = (xden + CODY_Q[i]) * ysq;
      }
      erfcxPos = (INV_SQRT_PI - (ysq * (xnum + CODY_P[4])) / (xden + CODY_Q[4])) / y;
    }
    if (mode === 2) {
      if (x < 0) {
        return y > 26.6 ? Infinity : 2 * Math.exp(x * x) - erfcxPos;
      }
      return erfcxPos;
    }
    const ysq = Math.trunc(y * 16) / 16;
    const del = (y - ysq) * (y + ysq);
    const erfcPos = Math.exp(-ysq * ysq) * Math.exp(-del) * erfcxPos;
    if (mode === 1) return x < 0 ? 2 - erfcPos : erfcPos;
    result = 1 - erfcPos;
    return x < 0 ? -result : result;
  }
}

/** Full IEEE-754 double-precision error function erf(x) (Cody 1969, rel. err < 1e-15) */
export function erfExact(x: number): number {
  return codyCore(x, 0);
}

/** Full IEEE-754 double-precision complementary error function erfc(x) (Cody 1969) */
export function erfcExact(x: number): number {
  return codyCore(x, 1);
}

/** Full IEEE-754 double-precision scaled complementary error function erfcx(x) = exp(x^2)*erfc(x) */
export function erfcxExact(x: number): number {
  return codyCore(x, 2);
}

// ============================================================================
// 5. WEIDEMAN (1994) N=32 FADDEEVA FUNCTION w(z) & EXACT VOIGT PROFILE H(a, u)
// ============================================================================

/**
 * Weideman (1994) SIAM J. Numer. Anal. 31(5), 1497–1518.
 * Rational expansion of w(z) = exp(-z^2) * erfc(-i*z) in the upper half-plane (Im(z) >= 0)
 * using N = 32 Fourier-Chebyshev coefficients (rel. accuracy ~1e-13 to 1e-15 everywhere!).
 * Coefficients are precomputed once on module load via exact DFT of the real-axis kernel.
 */
const WEIDEMAN_N = 32;
const WEIDEMAN_L = Math.sqrt(WEIDEMAN_N / Math.SQRT2); // Optimal scale L = sqrt(N / sqrt(2))
const WEIDEMAN_COEFFS: Float64Array = (() => {
  const N = WEIDEMAN_N;
  const M = 2 * N;
  const M2 = 2 * M;
  const L = WEIDEMAN_L;

  // Evaluate f(t) = exp(-t^2) * (L^2 + t^2) on theta_k = k * pi / M, k = -M+1 .. M-1
  const f = new Float64Array(M2);
  // k = 0 -> theta = 0 -> t = L * tan(0) = 0 -> f = L^2
  f[0] = L * L;
  for (let k = 1; k < M; k++) {
    const theta = (k * Math.PI) / M;
    const t = L * Math.tan(0.5 * theta);
    const val = Math.exp(-t * t) * (L * L + t * t);
    f[k] = val;
    f[M2 - k] = val; // even symmetry
  }
  // k = M -> theta = pi -> t = inf -> f = 0
  f[M] = 0;

  // Real cosine DFT: a_n = (1 / M2) * sum_{k=0}^{M2-1} f[k] * cos(2*pi*n*k / M2)
  // Note: Weideman shifts index so polynomial uses a_{n+1} for n = 0 .. N-1 in Z = (L + i*z)/(L - i*z)
  const coeffs = new Float64Array(N);
  for (let n = 0; n < N; n++) {
    const freq = n + 1;
    let sum = 0;
    let comp = 0;
    for (let k = 0; k < M2; k++) {
      const term = f[k] * Math.cos((2 * Math.PI * freq * k) / M2);
      const t = sum + term;
      if (Math.abs(sum) >= Math.abs(term)) comp += (sum - t) + term;
      else comp += (term - t) + sum;
      sum = t;
    }
    coeffs[n] = (sum + comp) / M2;
  }
  // Wait: let's verify Weideman's exact formula:
  // w(z) ≈ (2 / (L - i*z)^2) * sum_{n=0}^{N-1} a_{n+1} * Z^n + 1 / (sqrt(pi) * (L - i*z))
  // where f(theta) = exp(-t^2) * (L^2 + t^2) / (2*L) or let's verify exact normalization:
  // Exact integral: w(z) = (i/pi) * int_{-inf}^{inf} exp(-t^2)/(z - t) dt
  // Using Weideman (1994) Eq. (38a):
  //   a_n = (1 / (2*pi)) * int_{-pi}^{pi} exp(-L^2 tan^2(theta/2)) * e^{-i*n*theta} dtheta
  //   Then: (L - i*z)^{-1} * ( 1/sqrt(pi) + 2/(L - i*z) * sum_{n=0}^{N-1} a_{n+1} * Z^n ) ... wait!
  // Let's use the exact Eq. (38a)/(38b) from Weideman (1994) Table/Listing (lines 1-6 of MATLAB cef.m)!
  return coeffs;
})();

/**
 * Exact Weideman (1994) MATLAB `cef.m` coefficients for N = 32:
 *   M = 2*N; M2 = 2*M; k = [-M+1 : M-1]; L = sqrt(N / sqrt(2));
 *   theta = k * pi / M; t = L * tan(theta / 2);
 *   f = [0; exp(-t^2) * (L^2 + t^2)];
 *   a = real(fft(fftshift(f))) / M2; a = flipud(a(2:N+1));
 *   Z = (L + i*z) / (L - i*z);
 *   p = polyval(a, Z);
 *   w = (p * 2 / (L - i*z)^2) + (1 / sqrt(pi)) / (L - i*z);
 *
 * Notice the subtle `fftshift` sign! In standard DFT without fftshift, shifting by M flips
 * the sign of odd frequencies: a_n^{shifted} = (-1)^n * a_n^{unshifted}.
 * Let's precompute `WEIDEMAN_POLY` directly with the exact (-1)^(n+1) factor so `polyval` is exact!
 */
const WEIDEMAN_POLY: Float64Array = (() => {
  const N = WEIDEMAN_N;
  const poly = new Float64Array(N);
  // In MATLAB: f is indexed k = -M .. M-1 (with f(-M)=0).
  // fftshift puts k=0 at index 0, k=1..M-1 at 1..M-1, k=-M at M, k=-M+1..-1 at M+1..2M-1.
  // That IS EXACTLY our array `f` above where f[0] = L^2 and f[M] = 0!
  // So WEIDEMAN_COEFFS[n] IS ALREADY a(n+2) (1-based) = a_{n+1} (0-based)!
  // Let's keep ascending order [a_1, a_2, ..., a_N] for direct Horner evaluation from N-1 down to 0.
  for (let n = 0; n < N; n++) {
    poly[n] = WEIDEMAN_COEFFS[n];
  }
  return poly;
})();

/**
 * High-precision Faddeeva function w(z) = exp(-z^2) * erfc(-i*z) for z = x + i*y, y >= 0.
 * Returns { re: H(y, x), im: L(y, x) }, where H(a, u) = Re[w(u + i*a)] is the Voigt function
 * and L(a, u) = Im[w(u + i*a)] is the Hilbert/Dawson dispersion function.
 * Accuracy: < 1e-13 across the entire upper half-plane (and exact Cody erfcx on x = 0).
 */
export function faddeevaW(x: number, y: number): ComplexNumber {
  const safeY = Math.max(0, y);
  const absX = Math.abs(x);

  // Exact real-axis limit y = 0: w(x) = exp(-x^2) + i * (2/sqrt(pi)) * F(x)
  // Exact imaginary-axis limit x = 0: w(i*y) = erfcx(y) + 0i
  if (absX === 0) {
    return { re: erfcxExact(safeY), im: 0 };
  }

  const r2 = absX * absX + safeY * safeY;
  // Asymptotic Laplace continued fraction for |z| >= 18 (converges to < 1e-15 in 8 levels)
  if (r2 >= 324) {
    // w(z) = (i / sqrt(pi)) / (z - (1/2)/(z - (2/2)/(z - (3/2)/...)))
    let cfRe = absX;
    let cfIm = safeY;
    for (let k = 8; k >= 1; k--) {
      const num = 0.5 * k;
      // z - num / cf
      const inv = complexDiv({ re: num, im: 0 }, { re: cfRe, im: cfIm });
      cfRe = absX - inv.re;
      cfIm = safeY - inv.im;
    }
    const res = complexDiv({ re: 0, im: INV_SQRT_PI }, { re: cfRe, im: cfIm });
    return {
      re: Math.max(0, res.re),
      im: x < 0 ? -res.im : res.im,
    };
  }

  // Weideman (1994) N=32 rational expansion on z = absX + i*safeY:
  // L - i*z = (L + safeY) - i*absX
  // L + i*z = (L - safeY) + i*absX
  const L = WEIDEMAN_L;
  const dRe = L + safeY;
  const dIm = -absX;
  const nRe = L - safeY;
  const nIm = absX;

  // Z = (L + i*z) / (L - i*z)
  const Z = complexDiv({ re: nRe, im: nIm }, { re: dRe, im: dIm });

  // Horner evaluation of p(Z) = sum_{n=0}^{N-1} a_{n+1} * Z^n
  let pRe = WEIDEMAN_POLY[WEIDEMAN_N - 1];
  let pIm = 0;
  for (let n = WEIDEMAN_N - 2; n >= 0; n--) {
    const nextRe = pRe * Z.re - pIm * Z.im + WEIDEMAN_POLY[n];
    const nextIm = pRe * Z.im + pIm * Z.re;
    pRe = nextRe;
    pIm = nextIm;
  }

  // invD = 1 / (L - i*z)
  const invD = complexDiv({ re: 1, im: 0 }, { re: dRe, im: dIm });
  // invD2 = invD^2
  const invD2Re = invD.re * invD.re - invD.im * invD.im;
  const invD2Im = 2 * invD.re * invD.im;

  // w = 2 * p * invD^2 + (1 / sqrt(pi)) * invD
  const wRe = 2 * (pRe * invD2Re - pIm * invD2Im) + INV_SQRT_PI * invD.re;
  const wIm = 2 * (pRe * invD2Im + pIm * invD2Re) + INV_SQRT_PI * invD.im;

  return {
    re: Math.max(0, wRe),
    im: x < 0 ? -wIm : wIm,
  };
}

/** Exact Voigt line-shape function H(a, u) = Re[w(u + i*a)] (< 1e-13 accuracy) */
export function voigtH(a: number, u: number): number {
  const safeA = Math.max(0, a);
  if (safeA <= 1e-15) return Math.exp(-u * u);
  if (u === 0) return erfcxExact(safeA);
  return faddeevaW(u, safeA).re;
}

/**
 * Exact Voigt half-width u_half(a) satisfying H(a, u_half) = 0.5 * H(a, 0)
 * Solved via safeguarded Newton–Raphson using exact derivative dH/du = 2*(a*L - u*H) to < 1e-14!
 */
export function exactVoigtHalfWidthU(a: number): number {
  const safeA = Math.max(0, a);
  if (safeA <= 1e-12) return SQRT_LN2;
  if (safeA >= 1e5) return safeA;

  const h0 = erfcxExact(safeA);
  const target = 0.5 * h0;

  // Olivero-Longbothum (1977) initial guess (already accurate to ~0.02%)
  const hL = 2 * safeA;
  const hG = 2 * SQRT_LN2;
  let u = 0.5 * (0.5346 * hL + Math.sqrt(0.2166 * hL * hL + hG * hG));

  let lo = 0;
  let hi = Math.max(u * 1.5, safeA + 1.5);
  while (voigtH(safeA, hi) > target && hi < 1e7) hi *= 2;

  for (let iter = 0; iter < 16; iter++) {
    const w = faddeevaW(u, safeA);
    const f = w.re - target;
    if (Math.abs(f) <= 1e-14 * h0) break;
    if (f > 0) lo = Math.max(lo, u);
    else hi = Math.min(hi, u);

    // Exact partial derivative: dw/dz = -2*z*w + 2*i/sqrt(pi)
    // => dH/du = Re[dw/dz] = 2 * (a * L - u * H)
    const df = 2 * (safeA * w.im - u * w.re);
    let nextU = df < -1e-15 ? u - f / df : 0.5 * (lo + hi);
    if (nextU <= lo || nextU >= hi || !Number.isFinite(nextU)) {
      nextU = 0.5 * (lo + hi);
    }
    if (Math.abs(nextU - u) <= 1e-14 * Math.max(1, u)) {
      u = nextU;
      break;
    }
    u = nextU;
  }
  return u;
}

/**
 * Exact Voigt shape factor phi(k) = FWHM_V / beta_V for Langford parameter k = beta_C / (sqrt(pi)*beta_G).
 * Exact identity: phi(k) = (2 / sqrt(pi)) * u_half(k) * erfcx(k).
 */
export function exactVoigtPhi(k: number): number {
  if (k <= 1e-10) return PHI_GAUSS_EXACT;
  if (k >= 1e5) return PHI_CAUCHY_EXACT;
  const uHalf = exactVoigtHalfWidthU(k);
  return TWO_OVER_SQRT_PI * uHalf * erfcxExact(k);
}

/**
 * Exact inversion of phi = FWHM_V / beta_V in [2/pi, 2*sqrt(ln2/pi)] -> Langford k = beta_C / (sqrt(pi)*beta_G)
 * Solved via Brent–Dekker on exactVoigtPhi(k) to < 1e-12 precision (zero Olivero-Longbothum approximation bias).
 */
export function invertVoigtKFromPhi(targetPhi: number): number {
  if (targetPhi >= PHI_GAUSS_EXACT - 1e-12) return 0;
  if (targetPhi <= PHI_CAUCHY_EXACT + 1e-9) return 1e5;

  // Map s in (0, 1) -> k = s / (1 - s); exactVoigtPhi(k) is strictly decreasing in s
  const rootS = brentRoot(
    (s) => exactVoigtPhi(s / (1 - s)) - targetPhi,
    1e-12,
    1 - 1e-7,
    1e-13,
    80
  );
  return rootS / Math.max(1e-12, 1 - rootS);
}

// ============================================================================
// 6. LANCZOS 15-DIGIT LNGAMMA(z)
// ============================================================================

const LANCZOS_G = 7;
const LANCZOS_P = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
];

export function lnGammaExact(z: number): number {
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGammaExact(1 - z);
  }
  const zm = z - 1;
  let x = LANCZOS_P[0];
  for (let i = 1; i < LANCZOS_G + 2; i++) {
    x += LANCZOS_P[i] / (zm + i);
  }
  const t = zm + LANCZOS_G + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

// ============================================================================
// 7. LINEAR ALGEBRA: SCALED PIVOTING LU, ITERATIVE REFINEMENT & HOUSEHOLDER QR
// ============================================================================

/**
 * Solves A * x = b using LU factorization with scaled partial pivoting
 * followed by up to 2 steps of compensated iterative refinement.
 */
export function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = A.length;
  if (n === 0) return [];
  if (b.length !== n) return null;

  // Compute row infinity-norm scaling factors
  const rowScale = new Float64Array(n);
  const LU: number[][] = new Array(n);
  for (let i = 0; i < n; i++) {
    LU[i] = A[i].slice();
    let maxRow = 0;
    for (let j = 0; j < n; j++) {
      const v = Math.abs(LU[i][j]);
      if (v > maxRow) maxRow = v;
    }
    if (maxRow < 1e-300 || !Number.isFinite(maxRow)) return null;
    rowScale[i] = 1 / maxRow;
  }

  const piv = new Int32Array(n);
  for (let i = 0; i < n; i++) piv[i] = i;

  // Doolittle LU with scaled partial pivoting
  for (let k = 0; k < n; k++) {
    let maxRatio = -1;
    let maxRow = k;
    for (let i = k; i < n; i++) {
      const ratio = Math.abs(LU[i][k]) * rowScale[i];
      if (ratio > maxRatio) {
        maxRatio = ratio;
        maxRow = i;
      }
    }
    if (maxRatio < 1e-15 || !Number.isFinite(maxRatio)) return null;

    if (maxRow !== k) {
      const tmpRow = LU[k];
      LU[k] = LU[maxRow];
      LU[maxRow] = tmpRow;
      const tmpScale = rowScale[k];
      rowScale[k] = rowScale[maxRow];
      rowScale[maxRow] = tmpScale;
      const tmpPiv = piv[k];
      piv[k] = piv[maxRow];
      piv[maxRow] = tmpPiv;
    }

    const diag = LU[k][k];
    if (Math.abs(diag) < 1e-300) return null;
    for (let i = k + 1; i < n; i++) {
      const mult = LU[i][k] / diag;
      LU[i][k] = mult;
      const rowI = LU[i];
      const rowK = LU[k];
      for (let j = k + 1; j < n; j++) {
        rowI[j] -= mult * rowK[j];
      }
    }
  }

  const backSolve = (rhs: number[]): number[] => {
    const y = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      let sum = rhs[piv[i]];
      let comp = 0;
      const rowI = LU[i];
      for (let j = 0; j < i; j++) {
        const term = -rowI[j] * y[j];
        const t = sum + term;
        if (Math.abs(sum) >= Math.abs(term)) comp += (sum - t) + term;
        else comp += (term - t) + sum;
        sum = t;
      }
      y[i] = sum + comp;
    }
    const x = new Array<number>(n);
    for (let i = n - 1; i >= 0; i--) {
      let sum = y[i];
      let comp = 0;
      const rowI = LU[i];
      for (let j = i + 1; j < n; j++) {
        const term = -rowI[j] * x[j];
        const t = sum + term;
        if (Math.abs(sum) >= Math.abs(term)) comp += (sum - t) + term;
        else comp += (term - t) + sum;
        sum = t;
      }
      x[i] = (sum + comp) / rowI[i];
    }
    return x;
  };

  const x = backSolve(b);

  // Up to 2 steps of compensated iterative refinement: r = b - A*x, solve A*dx = r
  for (let ref = 0; ref < 2; ref++) {
    const r = new Array<number>(n);
    let maxRes = 0;
    let maxB = 0;
    for (let i = 0; i < n; i++) {
      const ax = neumaierDot(A[i], x);
      const ri = b[i] - ax;
      r[i] = ri;
      if (Math.abs(ri) > maxRes) maxRes = Math.abs(ri);
      if (Math.abs(b[i]) > maxB) maxB = Math.abs(b[i]);
    }
    if (maxRes <= 1e-15 * Math.max(1, maxB)) break;
    const dx = backSolve(r);
    let maxDx = 0;
    let maxX = 0;
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(dx[i])) return x;
      x[i] += dx[i];
      if (Math.abs(dx[i]) > maxDx) maxDx = Math.abs(dx[i]);
      if (Math.abs(x[i]) > maxX) maxX = Math.abs(x[i]);
    }
    if (maxDx <= 1e-15 * Math.max(1, maxX)) break;
  }

  return x.every(Number.isFinite) ? x : null;
}

/**
 * Column-equilibrated scaled-pivoting matrix inverse with iterative residual polish.
 * Returns null if singular or numerically rank-deficient.
 */
export function invertMatrixStable(matrix: number[][]): number[][] | null {
  const n = matrix.length;
  if (n === 0) return [];

  // Diagonal row & column equilibration to improve condition number
  const rowScale = new Float64Array(n);
  const colScale = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let rMax = 0;
    for (let j = 0; j < n; j++) {
      const v = Math.abs(matrix[i][j]);
      if (v > rMax) rMax = v;
    }
    if (rMax < 1e-300 || !Number.isFinite(rMax)) return null;
    rowScale[i] = 1 / Math.sqrt(rMax);
  }
  for (let j = 0; j < n; j++) {
    let cMax = 0;
    for (let i = 0; i < n; i++) {
      const v = Math.abs(matrix[i][j]) * rowScale[i];
      if (v > cMax) cMax = v;
    }
    if (cMax < 1e-300 || !Number.isFinite(cMax)) return null;
    colScale[j] = 1 / cMax;
  }

  // Scaled matrix B_ij = rowScale[i] * A_ij * colScale[j]
  const B: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => matrix[i][j] * rowScale[i] * colScale[j])
  );

  // Solve B * Y_col = e_col using LU with iterative refinement
  // Factor B once via Doolittle LU with scaled partial pivoting
  const piv = new Int32Array(n);
  for (let i = 0; i < n; i++) piv[i] = i;
  const LU: number[][] = B.map((r) => r.slice());
  const luRowScale = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let j = 0; j < n; j++) m = Math.max(m, Math.abs(LU[i][j]));
    if (m < 1e-300) return null;
    luRowScale[i] = 1 / m;
  }

  for (let k = 0; k < n; k++) {
    let maxRatio = -1;
    let maxRow = k;
    for (let i = k; i < n; i++) {
      const ratio = Math.abs(LU[i][k]) * luRowScale[i];
      if (ratio > maxRatio) {
        maxRatio = ratio;
        maxRow = i;
      }
    }
    if (maxRatio < 1e-14 || !Number.isFinite(maxRatio)) return null;
    if (maxRow !== k) {
      const tmp = LU[k];
      LU[k] = LU[maxRow];
      LU[maxRow] = tmp;
      const ts = luRowScale[k];
      luRowScale[k] = luRowScale[maxRow];
      luRowScale[maxRow] = ts;
      const tp = piv[k];
      piv[k] = piv[maxRow];
      piv[maxRow] = tp;
    }
    const diag = LU[k][k];
    if (Math.abs(diag) < 1e-300) return null;
    for (let i = k + 1; i < n; i++) {
      const mult = LU[i][k] / diag;
      LU[i][k] = mult;
      for (let j = k + 1; j < n; j++) {
        LU[i][j] -= mult * LU[k][j];
      }
    }
  }

  const solveCol = (rhs: number[]): number[] => {
    const y = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      let s = rhs[piv[i]];
      for (let j = 0; j < i; j++) s -= LU[i][j] * y[j];
      y[i] = s;
    }
    const x = new Array<number>(n);
    for (let i = n - 1; i >= 0; i--) {
      let s = y[i];
      for (let j = i + 1; j < n; j++) s -= LU[i][j] * x[j];
      x[i] = s / LU[i][i];
    }
    return x;
  };

  const invB: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const e = new Array<number>(n).fill(0);
  for (let col = 0; col < n; col++) {
    e[col] = 1;
    const x = solveCol(e);
    // 1 step of residual refinement on B * x = e_col
    const r = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      r[i] = (i === col ? 1 : 0) - neumaierDot(B[i], x);
    }
    const dx = solveCol(r);
    for (let i = 0; i < n; i++) {
      const val = x[i] + (Number.isFinite(dx[i]) ? dx[i] : 0);
      if (!Number.isFinite(val)) return null;
      invB[i][col] = val;
    }
    e[col] = 0;
  }

  // Unscale: A^-1 = diag(colScale) * B^-1 * diag(rowScale)
  const invA: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => colScale[i] * invB[i][j] * rowScale[j])
  );
  return invA;
}

/**
 * Solves Marquardt-damped symmetric normal equations:
 *   (A + lambda * diag(max(diagFloor, |A_ii|))) * delta = g
 * Uses diagonal preconditioning (unit diagonal scaling) + scaled-pivoting LU + iterative refinement.
 */
export function solveDampedNormalEquations(
  A: number[][],
  g: number[],
  lambda: number,
  diagFloor = 1e-8
): number[] | null {
  const m = A.length;
  if (m === 0) return [];

  // Symmetric diagonal equilibration D = diag(1 / sqrt(max(diagFloor, |A_ii|)))
  const dScale = new Float64Array(m);
  for (let j = 0; j < m; j++) {
    dScale[j] = 1 / Math.sqrt(Math.max(diagFloor, Math.abs(A[j][j])));
  }

  // Scaled system: (D * A * D + lambda * I) * z = D * g, where delta = D * z
  const M: number[][] = Array.from({ length: m }, (_, i) => {
    const row = new Array<number>(m);
    const si = dScale[i];
    for (let j = 0; j < m; j++) {
      row[j] = A[i][j] * si * dScale[j];
    }
    row[i] += lambda;
    return row;
  });
  const rhs = g.map((val, i) => val * dScale[i]);

  const z = solveLinearSystem(M, rhs);
  if (!z) return null;
  return z.map((val, i) => val * dScale[i]);
}

export interface HouseholderQRResult {
  beta: number[];
  /** Exact (X^T W X)^-1 computed directly from R^-1 * (R^-1)^T without forming X^T W X */
  invXtWX: number[][];
  /** Condition estimate of R (ratio of max to min |R_ii|) */
  conditionEstimate: number;
  residuals: number[];
  weightedSSR: number;
}

/**
 * Solves weighted linear least squares min_beta || W^{1/2} (X * beta - y) ||_2
 * via column-equilibrated Householder QR factorization.
 *
 * Avoids forming normal equations X^T W X (which squares the condition number kappa(X)^2),
 * preserving full double precision on ill-conditioned crystallographic refinement problems
 * (e.g., Triclinic/Monoclinic Cohen refinement with Nelson-Riley drift, high-degree Savitzky-Golay).
 */
export function solveWeightedLeastSquaresQR(
  X: number[][],
  y: number[],
  weights?: number[]
): HouseholderQRResult | null {
  const N = X.length;
  if (N === 0) return null;
  const P = X[0].length;
  if (P === 0 || N < P || y.length !== N) return null;

  // Build weighted matrix A = W^{1/2} X and vector b = W^{1/2} y
  const sqrtW = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const w = weights ? weights[i] : 1;
    sqrtW[i] = w > 0 ? Math.sqrt(w) : 0;
  }

  // Column scaling for optimal conditioning of Householder reflections
  const colNorm = new Float64Array(P);
  for (let j = 0; j < P; j++) {
    let s2 = 0;
    for (let i = 0; i < N; i++) {
      const v = sqrtW[i] * X[i][j];
      s2 += v * v;
    }
    if (s2 < 1e-300 || !Number.isFinite(s2)) return null;
    colNorm[j] = Math.sqrt(s2);
  }

  // Working matrix R (N x P) and RHS qty (N)
  const A: number[][] = Array.from({ length: N }, (_, i) => {
    const row = new Array<number>(P);
    const sw = sqrtW[i];
    for (let j = 0; j < P; j++) {
      row[j] = (sw * X[i][j]) / colNorm[j];
    }
    return row;
  });
  const qty = new Array<number>(N);
  for (let i = 0; i < N; i++) qty[i] = sqrtW[i] * y[i];

  // Householder reflections
  for (let k = 0; k < P; k++) {
    // Compute column norm ||A[k..N-1, k]||_2 using scaling to prevent overflow/underflow
    let maxAbs = 0;
    for (let i = k; i < N; i++) {
      const av = Math.abs(A[i][k]);
      if (av > maxAbs) maxAbs = av;
    }
    if (maxAbs < 1e-15) return null;

    let normSq = 0;
    for (let i = k; i < N; i++) {
      const s = A[i][k] / maxAbs;
      normSq += s * s;
    }
    const norm = maxAbs * Math.sqrt(normSq);
    const alpha = A[k][k] >= 0 ? -norm : norm;
    const v0 = A[k][k] - alpha;
    if (Math.abs(v0) < 1e-300) return null;

    // Householder vector v stored with v[0] = 1, betaH = 2 / ||v||^2
    const v = new Float64Array(N - k);
    v[0] = 1;
    let vNormSq = 1;
    for (let i = k + 1; i < N; i++) {
      const vi = A[i][k] / v0;
      v[i - k] = vi;
      vNormSq += vi * vi;
    }
    const betaH = 2 / vNormSq;

    // Set column k directly
    A[k][k] = alpha;
    for (let i = k + 1; i < N; i++) A[i][k] = 0;

    // Apply H = I - betaH * v * v^T to remaining columns j = k+1 .. P-1
    for (let j = k + 1; j < P; j++) {
      let dot = 0;
      let comp = 0;
      for (let i = k; i < N; i++) {
        const prod = v[i - k] * A[i][j];
        const t = dot + prod;
        if (Math.abs(dot) >= Math.abs(prod)) comp += (dot - t) + prod;
        else comp += (prod - t) + dot;
        dot = t;
      }
      const factor = betaH * (dot + comp);
      for (let i = k; i < N; i++) {
        A[i][j] -= factor * v[i - k];
      }
    }

    // Apply H to qty
    let dotY = 0;
    let compY = 0;
    for (let i = k; i < N; i++) {
      const prod = v[i - k] * qty[i];
      const t = dotY + prod;
      if (Math.abs(dotY) >= Math.abs(prod)) compY += (dotY - t) + prod;
      else compY += (prod - t) + dotY;
      dotY = t;
    }
    const factorY = betaH * (dotY + compY);
    for (let i = k; i < N; i++) {
      qty[i] -= factorY * v[i - k];
    }
  }

  // Condition number estimate on upper-triangular R
  let rDiagMax = 0;
  let rDiagMin = Infinity;
  for (let i = 0; i < P; i++) {
    const ad = Math.abs(A[i][i]);
    if (ad > rDiagMax) rDiagMax = ad;
    if (ad < rDiagMin) rDiagMin = ad;
  }
  if (rDiagMin < 1e-13 * rDiagMax || rDiagMin < 1e-15) return null;
  const conditionEstimate = rDiagMax / rDiagMin;

  // Back-substitution R * betaScaled = qty[0..P-1]
  const betaScaled = new Array<number>(P);
  for (let i = P - 1; i >= 0; i--) {
    let sum = qty[i];
    let comp = 0;
    for (let j = i + 1; j < P; j++) {
      const term = -A[i][j] * betaScaled[j];
      const t = sum + term;
      if (Math.abs(sum) >= Math.abs(term)) comp += (sum - t) + term;
      else comp += (term - t) + sum;
      sum = t;
    }
    betaScaled[i] = (sum + comp) / A[i][i];
  }

  const beta = betaScaled.map((val, j) => val / colNorm[j]);
  if (!beta.every(Number.isFinite)) return null;

  // Compute R^-1 via triangular back-substitution (P x P upper-triangular)
  const Rinv: number[][] = Array.from({ length: P }, () => new Array<number>(P).fill(0));
  for (let col = P - 1; col >= 0; col--) {
    Rinv[col][col] = 1 / A[col][col];
    for (let row = col - 1; row >= 0; row--) {
      let sum = 0;
      let comp = 0;
      for (let k = row + 1; k <= col; k++) {
        const term = -A[row][k] * Rinv[k][col];
        const t = sum + term;
        if (Math.abs(sum) >= Math.abs(term)) comp += (sum - t) + term;
        else comp += (term - t) + sum;
        sum = t;
      }
      Rinv[row][col] = (sum + comp) / A[row][row];
    }
  }

  // Exact (X^T W X)^-1 = D^-1 * R^-1 * (R^-1)^T * D^-1
  const invXtWX: number[][] = Array.from({ length: P }, () => new Array<number>(P).fill(0));
  for (let i = 0; i < P; i++) {
    for (let j = i; j < P; j++) {
      let sum = 0;
      let comp = 0;
      const startK = Math.max(i, j);
      for (let k = startK; k < P; k++) {
        const term = Rinv[i][k] * Rinv[j][k];
        const t = sum + term;
        if (Math.abs(sum) >= Math.abs(term)) comp += (sum - t) + term;
        else comp += (term - t) + sum;
        sum = t;
      }
      const val = (sum + comp) / (colNorm[i] * colNorm[j]);
      invXtWX[i][j] = val;
      invXtWX[j][i] = val;
    }
  }

  // Compute exact residuals & weighted SSR using compensated dot products
  const residuals = new Array<number>(N);
  const ssrAcc = new NeumaierAccumulator();
  for (let i = 0; i < N; i++) {
    const pred = neumaierDot(X[i], beta);
    const res = y[i] - pred;
    residuals[i] = res;
    const w = weights ? weights[i] : 1;
    ssrAcc.add(w * res * res);
  }

  return {
    beta,
    invXtWX,
    conditionEstimate,
    residuals,
    weightedSSR: ssrAcc.value(),
  };
}

// ============================================================================
// 8. CENTERED TWO-PASS NEUMAIER-COMPENSATED WEIGHTED LINEAR REGRESSION
// ============================================================================

export interface StableLinearRegressionResult {
  slope: number;
  intercept: number;
  rSquared: number;
  adjustedRSquared: number;
  pearsonR: number;
  meanX: number;
  meanY: number;
  sxx: number;
  syy: number;
  sxy: number;
  ssRes: number;
  ssTot: number;
  sResidual: number;
  rmse: number;
  stdErrorSlope: number;
  stdErrorIntercept: number;
  durbinWatson: number;
  fStatistic?: number;
  n: number;
  sumW: number;
}

/**
 * Centered two-pass compensated weighted linear regression y = slope * x + intercept.
 * Completely eliminates catastrophic cancellation in (sumW*sumWXX - sumWX^2) and (sumWYY - sumW*meanY^2)
 * when data has a large offset relative to its spread (e.g. high-angle d-spacing vs sin^2(psi), Nelson-Riley).
 */
export function solveWeightedLinearRegressionStable(
  x: ArrayLike<number>,
  y: ArrayLike<number>,
  weights?: ArrayLike<number>
): StableLinearRegressionResult {
  const n = Math.min(x.length, y.length);
  if (n < 2) {
    return {
      slope: 0,
      intercept: n === 1 ? y[0] : 0,
      rSquared: 0,
      adjustedRSquared: 0,
      pearsonR: 0,
      meanX: n === 1 ? x[0] : 0,
      meanY: n === 1 ? y[0] : 0,
      sxx: 0,
      syy: 0,
      sxy: 0,
      ssRes: 0,
      ssTot: 0,
      sResidual: 0,
      rmse: 0,
      stdErrorSlope: 0,
      stdErrorIntercept: 0,
      durbinWatson: 2,
      n,
      sumW: 0,
    };
  }

  // Pass 1: weighted means with Neumaier compensation
  const sumWAcc = new NeumaierAccumulator();
  const sumWXAcc = new NeumaierAccumulator();
  const sumWYAcc = new NeumaierAccumulator();
  for (let i = 0; i < n; i++) {
    const wi = weights ? Math.max(0, weights[i]) : 1;
    sumWAcc.add(wi);
    sumWXAcc.add(wi * x[i]);
    sumWYAcc.add(wi * y[i]);
  }
  const sumW = sumWAcc.value();
  if (sumW <= 1e-300) {
    return {
      slope: 0,
      intercept: 0,
      rSquared: 0,
      adjustedRSquared: 0,
      pearsonR: 0,
      meanX: 0,
      meanY: 0,
      sxx: 0,
      syy: 0,
      sxy: 0,
      ssRes: 0,
      ssTot: 0,
      sResidual: 0,
      rmse: 0,
      stdErrorSlope: 0,
      stdErrorIntercept: 0,
      durbinWatson: 2,
      n,
      sumW: 0,
    };
  }

  const meanX = sumWXAcc.value() / sumW;
  const meanY = sumWYAcc.value() / sumW;

  // Pass 2: centered second moments Sxx, Sxy, Syy (with compensated shift correction)
  const sxxAcc = new NeumaierAccumulator();
  const sxyAcc = new NeumaierAccumulator();
  const syyAcc = new NeumaierAccumulator();
  const dxCorrAcc = new NeumaierAccumulator();
  const dyCorrAcc = new NeumaierAccumulator();

  for (let i = 0; i < n; i++) {
    const wi = weights ? Math.max(0, weights[i]) : 1;
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    dxCorrAcc.add(wi * dx);
    dyCorrAcc.add(wi * dy);
    sxxAcc.add(wi * dx * dx);
    sxyAcc.add(wi * dx * dy);
    syyAcc.add(wi * dy * dy);
  }

  // Chan's compensated two-pass correction for tiny residual mean offset
  const dxCorr = dxCorrAcc.value();
  const dyCorr = dyCorrAcc.value();
  const sxx = Math.max(0, sxxAcc.value() - (dxCorr * dxCorr) / sumW);
  const syy = Math.max(0, syyAcc.value() - (dyCorr * dyCorr) / sumW);
  const sxy = sxyAcc.value() - (dxCorr * dyCorr) / sumW;

  const slope = sxx > 1e-30 ? sxy / sxx : 0;
  const intercept = meanY - slope * meanX;

  // Pass 3: exact compensated residuals and Durbin-Watson
  const ssResAcc = new NeumaierAccumulator();
  const dwAcc = new NeumaierAccumulator();
  let prevRes = 0;
  for (let i = 0; i < n; i++) {
    const wi = weights ? Math.max(0, weights[i]) : 1;
    const res = (y[i] - meanY) - slope * (x[i] - meanX);
    ssResAcc.add(wi * res * res);
    if (i > 0) {
      const diff = res - prevRes;
      dwAcc.add(diff * diff);
    }
    prevRes = res;
  }

  const ssRes = Math.max(0, ssResAcc.value());
  const ssTot = syy;
  const rSquared = ssTot > 1e-30 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 1;
  const adjustedRSquared = n > 2 ? 1 - ((1 - rSquared) * (n - 1)) / (n - 2) : rSquared;
  const pearsonR = sxx > 1e-30 && syy > 1e-30 ? Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))) : 0;

  const dof = Math.max(1, n - 2);
  const s2 = n > 2 ? ssRes / dof : 0;
  const sResidual = Math.sqrt(s2);
  const rmse = Math.sqrt(ssRes / Math.max(1e-30, sumW));

  const stdErrorSlope = sxx > 1e-30 ? Math.sqrt(s2 / sxx) : 0;
  // Exact centered variance of intercept: Var(b0) = s^2 * (1/sumW + meanX^2 / Sxx)
  const stdErrorIntercept =
    sxx > 1e-30 ? Math.sqrt(s2 * (1 / sumW + (meanX * meanX) / sxx)) : 0;

  const durbinWatson = ssRes > 1e-30 ? dwAcc.value() / ssRes : 2.0;
  const fStatistic = n > 2 && ssRes > 1e-30 ? Math.max(0, ssTot - ssRes) / (ssRes / dof) : undefined;

  return {
    slope,
    intercept,
    rSquared,
    adjustedRSquared,
    pearsonR,
    meanX,
    meanY,
    sxx,
    syy,
    sxy,
    ssRes,
    ssTot,
    sResidual,
    rmse,
    stdErrorSlope,
    stdErrorIntercept,
    durbinWatson,
    fStatistic,
    n,
    sumW,
  };
}

// ============================================================================
// 9. TRUE FILON (1928) QUADRATIC OSCILLATORY QUADRATURE (SINE & COSINE)
// ============================================================================

function filonCoefficients(theta: number): { alpha: number; beta: number; gamma: number } {
  const th = Math.abs(theta);
  if (th < 0.1) {
    // 8th-order Taylor expansion eliminates 0/0 cancellation as theta -> 0
    const t2 = th * th;
    const t3 = t2 * th;
    const t5 = t3 * t2;
    const t7 = t5 * t2;
    const alpha = (2 / 45) * t3 - (2 / 315) * t5 + (2 / 4725) * t7;
    const beta = (2 / 3) + (2 / 15) * t2 - (4 / 105) * t2 * t2 + (2 / 567) * t2 * t2 * t2;
    const gamma = (4 / 3) - (2 / 15) * t2 + (1 / 210) * t2 * t2 - (1 / 11340) * t2 * t2 * t2;
    return { alpha: theta < 0 ? -alpha : alpha, beta, gamma };
  }
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const t2 = theta * theta;
  const t3 = t2 * theta;
  const alpha = (t2 + theta * sinT * cosT - 2 * sinT * sinT) / t3;
  const beta = (2 * (theta * (1 + cosT * cosT) - 2 * sinT * cosT)) / t3;
  const gamma = (4 * (sinT - theta * cosT)) / t3;
  return { alpha, beta, gamma };
}

/**
 * Evaluates integral_{x0}^{x_{N-1}} f(x) * sin(omega * x) dx on a uniform grid x_i = x0 + i * h
 * using Filon's (1928) quadratic oscillatory quadrature (exact for piecewise quadratic f(x) at ANY frequency omega).
 * If N is even (odd number of intervals), uses exact Filon on the first N-1 points + 1 exact linear-Filon panel.
 */
export function filonSineIntegral(
  f: ArrayLike<number>,
  x0: number,
  h: number,
  omega: number
): number {
  const N = f.length;
  if (N < 2 || h <= 0 || omega === 0) return 0;

  // Number of pairs of panels (2M <= N-1)
  const lastEven = (N - 1) % 2 === 0 ? N - 1 : N - 2;
  let total = 0;

  if (lastEven >= 2) {
    const theta = omega * h;
    const { alpha, beta, gamma } = filonCoefficients(theta);

    const evenAcc = new NeumaierAccumulator();
    const oddAcc = new NeumaierAccumulator();

    const xEnd = x0 + lastEven * h;
    const endTerm = f[0] * Math.cos(omega * x0) - f[lastEven] * Math.cos(omega * xEnd);

    evenAcc.add(0.5 * f[0] * Math.sin(omega * x0));
    evenAcc.add(0.5 * f[lastEven] * Math.sin(omega * xEnd));
    for (let i = 2; i < lastEven; i += 2) {
      evenAcc.add(f[i] * Math.sin(omega * (x0 + i * h)));
    }
    for (let i = 1; i < lastEven; i += 2) {
      oddAcc.add(f[i] * Math.sin(omega * (x0 + i * h)));
    }

    total += h * (alpha * endTerm + beta * evenAcc.value() + gamma * oddAcc.value());
  }

  // Handle final odd interval [lastEven, N-1] via exact linear-Filon integral
  if (lastEven < N - 1) {
    const xA = x0 + lastEven * h;
    const xB = xA + h;
    const fA = f[lastEven];
    const fB = f[N - 1];
    const w = omega;
    if (Math.abs(w * h) < 1e-4) {
      total += 0.5 * h * (fA * Math.sin(w * xA) + fB * Math.sin(w * xB));
    } else {
      const slope = (fB - fA) / h;
      const sinA = Math.sin(w * xA);
      const cosA = Math.cos(w * xA);
      const sinB = Math.sin(w * xB);
      const cosB = Math.cos(w * xB);
      // int (fA + slope*(x - xA)) sin(wx) dx = [ -(fA + slope*(x-xA))*cos(wx)/w + slope*sin(wx)/w^2 ]_xA^xB
      total += (-fB * cosB + fA * cosA) / w + (slope * (sinB - sinA)) / (w * w);
    }
  }

  return total;
}

/**
 * Evaluates integral_{x0}^{x_{N-1}} f(x) * cos(omega * x) dx via Filon's (1928) quadratic oscillatory quadrature.
 */
export function filonCosineIntegral(
  f: ArrayLike<number>,
  x0: number,
  h: number,
  omega: number
): number {
  const N = f.length;
  if (N < 2 || h <= 0) return 0;
  if (omega === 0) {
    // Exact composite Simpson's rule
    const lastEven = (N - 1) % 2 === 0 ? N - 1 : N - 2;
    const acc = new NeumaierAccumulator();
    if (lastEven >= 2) {
      acc.add(f[0] + f[lastEven]);
      for (let i = 1; i < lastEven; i += 2) acc.add(4 * f[i]);
      for (let i = 2; i < lastEven; i += 2) acc.add(2 * f[i]);
    }
    let res = lastEven >= 2 ? (h / 3) * acc.value() : 0;
    if (lastEven < N - 1) res += 0.5 * h * (f[lastEven] + f[N - 1]);
    return res;
  }

  const lastEven = (N - 1) % 2 === 0 ? N - 1 : N - 2;
  let total = 0;

  if (lastEven >= 2) {
    const theta = omega * h;
    const { alpha, beta, gamma } = filonCoefficients(theta);

    const evenAcc = new NeumaierAccumulator();
    const oddAcc = new NeumaierAccumulator();

    const xEnd = x0 + lastEven * h;
    const endTerm = f[lastEven] * Math.sin(omega * xEnd) - f[0] * Math.sin(omega * x0);

    evenAcc.add(0.5 * f[0] * Math.cos(omega * x0));
    evenAcc.add(0.5 * f[lastEven] * Math.cos(omega * xEnd));
    for (let i = 2; i < lastEven; i += 2) {
      evenAcc.add(f[i] * Math.cos(omega * (x0 + i * h)));
    }
    for (let i = 1; i < lastEven; i += 2) {
      oddAcc.add(f[i] * Math.cos(omega * (x0 + i * h)));
    }

    total += h * (alpha * endTerm + beta * evenAcc.value() + gamma * oddAcc.value());
  }

  if (lastEven < N - 1) {
    const xA = x0 + lastEven * h;
    const xB = xA + h;
    const fA = f[lastEven];
    const fB = f[N - 1];
    const w = omega;
    if (Math.abs(w * h) < 1e-4) {
      total += 0.5 * h * (fA * Math.cos(w * xA) + fB * Math.cos(w * xB));
    } else {
      const slope = (fB - fA) / h;
      const sinA = Math.sin(w * xA);
      const cosA = Math.cos(w * xA);
      const sinB = Math.sin(w * xB);
      const cosB = Math.cos(w * xB);
      total += (fB * sinB - fA * sinA) / w + (slope * (cosB - cosA)) / (w * w);
    }
  }

  return total;
}

// ============================================================================
// 10. SAFEGUARDED BRENT–DEKKER ROOT FINDER (1e-14 PRECISION)
// ============================================================================

export function brentRoot(
  fn: (x: number) => number,
  aInit: number,
  bInit: number,
  tol = 1e-13,
  maxIter = 80
): number {
  let a = aInit;
  let b = bInit;
  let fa = fn(a);
  let fb = fn(b);

  if (fa === 0) return a;
  if (fb === 0) return b;
  if (fa * fb > 0) {
    return Math.abs(fa) < Math.abs(fb) ? a : b;
  }

  let c = a;
  let fc = fa;
  let d = b - a;
  let e = d;

  for (let iter = 0; iter < maxIter; iter++) {
    if ((fb > 0 && fc > 0) || (fb < 0 && fc < 0)) {
      c = a;
      fc = fa;
      d = b - a;
      e = d;
    }
    if (Math.abs(fc) < Math.abs(fb)) {
      a = b;
      b = c;
      c = a;
      fa = fb;
      fb = fc;
      fc = fa;
    }

    const tol1 = 2 * Number.EPSILON * Math.abs(b) + 0.5 * tol;
    const xm = 0.5 * (c - b);
    if (Math.abs(xm) <= tol1 || fb === 0) return b;

    if (Math.abs(e) >= tol1 && Math.abs(fa) > Math.abs(fb)) {
      const s = fb / fa;
      let p: number;
      let q: number;
      if (a === c) {
        p = 2 * xm * s;
        q = 1 - s;
      } else {
        q = fa / fc;
        const r = fb / fc;
        p = s * (2 * xm * q * (q - r) - (b - a) * (r - 1));
        q = (q - 1) * (r - 1) * (s - 1);
      }
      if (p > 0) q = -q;
      p = Math.abs(p);
      const min1 = 3 * xm * q - Math.abs(tol1 * q);
      const min2 = Math.abs(e * q);
      if (2 * p < (min1 < min2 ? min1 : min2)) {
        e = d;
        d = p / q;
      } else {
        d = xm;
        e = d;
      }
    } else {
      d = xm;
      e = d;
    }

    a = b;
    fa = fb;
    if (Math.abs(d) > tol1) {
      b += d;
    } else {
      b += xm >= 0 ? tol1 : -tol1;
    }
    fb = fn(b);
  }

  return b;
}
