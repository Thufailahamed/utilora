/** Reusable numerical primitives for calculator groups. Pure functions only. */

export function requireFinite(value: number, label = "Value"): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error(`${label} must be a finite number.`);
  return value;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function radToDeg(radians: number): number {
  return (radians * 180) / Math.PI;
}

export function normalizeAngle(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y) [x, y] = [y, x % y];
  return x;
}

export function gcdMany(values: readonly number[]): number {
  if (values.length === 0) throw new Error("At least one number is required.");
  return values.map(Math.trunc).reduce((a, b) => gcd(a, b));
}

export function lcm(a: number, b: number): number {
  const x = Math.abs(Math.trunc(a));
  const y = Math.abs(Math.trunc(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcd(x, y)) * y;
}

export function lcmMany(values: readonly number[]): number {
  if (values.length === 0) throw new Error("At least one number is required.");
  return values.map(Math.trunc).reduce((a, b) => lcm(a, b));
}

export function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0)
    throw new Error("Factorial needs a whole number ≥ 0.");
  if (n > 170) throw new Error("Factorial is too large (maximum 170).");
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

export function permutations(n: number, r: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n)
    throw new Error("Permutations need whole numbers with 0 ≤ r ≤ n.");
  let result = 1;
  for (let i = 0; i < r; i++) result *= n - i;
  return result;
}

export function combinations(n: number, r: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n)
    throw new Error("Combinations need whole numbers with 0 ≤ r ≤ n.");
  const k = Math.min(r, n - r);
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export function mean(values: readonly number[]): number {
  if (values.length === 0) throw new Error("At least one value is required.");
  return sum(values) / values.length;
}

export function variance(values: readonly number[], sample = false): number {
  if (values.length === 0) throw new Error("At least one value is required.");
  if (sample && values.length < 2)
    throw new Error("A sample variance needs at least two values.");
  const average = mean(values);
  const denominator = values.length - (sample ? 1 : 0);
  return (
    values.reduce((total, value) => total + (value - average) ** 2, 0) /
    denominator
  );
}

export function standardDeviation(
  values: readonly number[],
  sample = false,
): number {
  return Math.sqrt(variance(values, sample));
}

export function median(values: readonly number[]): number {
  if (values.length === 0) throw new Error("At least one value is required.");
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

export function quantile(values: readonly number[], p: number): number {
  if (values.length === 0) throw new Error("At least one value is required.");
  if (!(p >= 0 && p <= 100))
    throw new Error("Percentile must be between 0 and 100.");
  const sorted = [...values].sort((a, b) => a - b);
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const weight = index - lower;
  return sorted[lower]! * (1 - weight) + sorted[upper]! * weight;
}

/** Complementary error function (Abramowitz & Stegun 7.1.26, |error| < 1.5e-7). */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const polynomial =
    t *
    (0.254829592 +
      t *
        (-0.284496736 +
          t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const value = polynomial * Math.exp(-z * z);
  return x >= 0 ? value : 2 - value;
}

export function erf(x: number): number {
  return 1 - erfc(x);
}

export function normalPdf(x: number, meanValue = 0, sd = 1): number {
  if (!(sd > 0))
    throw new Error("Standard deviation must be greater than zero.");
  const z = (x - meanValue) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

export function normalCdf(x: number, meanValue = 0, sd = 1): number {
  if (!(sd > 0))
    throw new Error("Standard deviation must be greater than zero.");
  return 0.5 * erfc(-((x - meanValue) / sd) / Math.SQRT2);
}

/** Inverse standard normal CDF (Acklam's rational approximation, |error| < 1.15e-9). */
export function inverseNormal(p: number): number {
  if (!(p > 0 && p < 1))
    throw new Error("Probability must be between 0 and 1.");
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
    3.754408661907416,
  ];
  const low = 0.02425;
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q +
        c[5]!) /
      ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1)
    );
  }
  if (p > 1 - low) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return (
      -(
        ((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q +
        c[5]!
      ) /
      ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1)
    );
  }
  const q = p - 0.5;
  const r = q * q;
  return (
    ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r +
      a[5]!) *
      q) /
    (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1)
  );
}

/** Lanczos log-gamma for positive arguments. */
export function logGamma(x: number): number {
  if (!(x > 0)) throw new Error("Log-gamma needs a positive argument.");
  const coefficients = [
    676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012,
    9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (x < 0.5)
    return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  const z = x - 1;
  let a = 0.99999999999980993;
  for (let i = 0; i < coefficients.length; i++)
    a += coefficients[i]! / (z + i + 1);
  const t = z + coefficients.length - 0.5;
  return (
    0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a)
  );
}

/** Regularized lower incomplete gamma P(a, x) by series/continued fraction. */
export function regularizedGammaP(a: number, x: number): number {
  if (!(a > 0)) throw new Error("Gamma shape must be positive.");
  if (x < 0) throw new Error("Gamma argument must not be negative.");
  if (x === 0) return 0;
  if (x < a + 1) {
    let term = 1 / a;
    let total = term;
    for (let n = 1; n < 200; n++) {
      term *= x / (a + n);
      total += term;
      if (Math.abs(term) < Math.abs(total) * 1e-15) break;
    }
    return total * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  let b = x + 1 - a;
  let c = 1 / 1e-300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 200; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-15) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}

/** Regularized incomplete beta I_x(a, b) by continued fraction. */
export function regularizedBeta(x: number, a: number, b: number): number {
  if (!(a > 0 && b > 0)) throw new Error("Beta parameters must be positive.");
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(
    logGamma(a + b) -
      logGamma(a) -
      logGamma(b) +
      a * Math.log(x) +
      b * Math.log(1 - x),
  );
  const continued = (maxIterations: number) => {
    let c = 1;
    let d = 1 - ((a + b) * x) / (a + 1);
    if (Math.abs(d) < 1e-300) d = 1e-300;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= maxIterations; m++) {
      const m2 = 2 * m;
      let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < 1e-300) d = 1e-300;
      c = 1 + aa / c;
      if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d;
      h *= d * c;
      aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
      d = 1 + aa * d;
      if (Math.abs(d) < 1e-300) d = 1e-300;
      c = 1 + aa / c;
      if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d;
      const delta = d * c;
      h *= delta;
      if (Math.abs(delta - 1) < 1e-15) break;
    }
    return h;
  };
  return x < (a + 1) / (a + b + 2)
    ? (front * continued(300)) / a
    : 1 - (front * continued(300)) / b;
}

/** Chi-square upper-tail p-value for a statistic with k degrees of freedom. */
export function chiSquarePValue(
  statistic: number,
  degreesOfFreedom: number,
): number {
  if (!(statistic >= 0))
    throw new Error("Chi-square statistic must not be negative.");
  if (!(degreesOfFreedom > 0) || !Number.isInteger(degreesOfFreedom))
    throw new Error("Degrees of freedom must be a positive whole number.");
  return 1 - regularizedGammaP(degreesOfFreedom / 2, statistic / 2);
}

/** Student-t two-sided p-value. */
export function studentTPValue(t: number, degreesOfFreedom: number): number {
  if (!(degreesOfFreedom > 0))
    throw new Error("Degrees of freedom must be positive.");
  const x = degreesOfFreedom / (degreesOfFreedom + t * t);
  return regularizedBeta(x, degreesOfFreedom / 2, 0.5);
}

/** Inverse Student-t CDF by bisection (used for confidence intervals). */
export function inverseStudentT(p: number, degreesOfFreedom: number): number {
  if (!(p > 0 && p < 1))
    throw new Error("Probability must be between 0 and 1.");
  let low = -1000;
  let high = 1000;
  for (let i = 0; i < 200; i++) {
    const middle = (low + high) / 2;
    const cdf = 1 - studentTPValue(middle, degreesOfFreedom) / 2;
    if (cdf < p) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** Polygon area (shoelace) for ordered [x, y] vertices. */
export function polygonArea(
  points: readonly (readonly [number, number])[],
): number {
  if (points.length < 3)
    throw new Error("A polygon needs at least three vertices.");
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i]!;
    const [x2, y2] = points[(i + 1) % points.length]!;
    twice += x1 * y2 - x2 * y1;
  }
  return Math.abs(twice) / 2;
}
