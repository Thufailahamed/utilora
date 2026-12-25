/** Exact rational arithmetic for unit factors. Pure bigint, no dependencies. */

export type RatioInput =
  | string
  | number
  | bigint
  | {
      numerator: bigint | string | number;
      denominator: bigint | string | number;
    };

function pow10(exponent: number): bigint {
  if (!Number.isInteger(exponent) || exponent < 0 || exponent > 1000)
    throw new Error("Power of ten is out of range.");
  return 10n ** BigInt(exponent);
}

function abs(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = abs(a);
  let y = abs(b);
  while (y) [x, y] = [y, x % y];
  return x;
}

export class Rational {
  readonly numerator: bigint;
  readonly denominator: bigint;

  constructor(numerator: bigint, denominator: bigint) {
    if (denominator === 0n) throw new Error("A ratio denominator cannot be 0.");
    const sign = denominator < 0n ? -1n : 1n;
    const divisor = gcd(numerator, denominator) || 1n;
    this.numerator = (sign * numerator) / divisor;
    this.denominator = abs(denominator) / divisor;
  }

  static from(value: RatioInput): Rational {
    if (value instanceof Rational) return value;
    if (typeof value === "bigint") return new Rational(value, 1n);
    if (typeof value === "object") {
      return new Rational(
        Rational.from(value.numerator).numerator,
        Rational.from(value.denominator).numerator,
      );
    }
    const raw = String(value).trim();
    if (!raw) throw new Error("A ratio cannot be empty.");
    const fraction = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(raw);
    if (fraction)
      return new Rational(BigInt(fraction[1]!), BigInt(fraction[2]!));
    const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(raw);
    if (!match || (!match[2] && !match[3]))
      throw new Error(`“${raw}” is not a finite number.`);
    const sign = match[1] === "-" ? -1n : 1n;
    const integer = match[2] || "0";
    const decimal = match[3] ?? "";
    const exponent = Number(match[4] ?? 0);
    if (!Number.isInteger(exponent) || Math.abs(exponent) > 1000)
      throw new Error("The exponent is out of range.");
    let numerator = BigInt(`${integer}${decimal}` || "0");
    let denominator = 1n;
    const scale = decimal.length - exponent;
    if (scale > 0) denominator = pow10(scale);
    else if (scale < 0) numerator *= pow10(-scale);
    return new Rational(sign * numerator, denominator);
  }

  add(other: RatioInput): Rational {
    const value = Rational.from(other);
    return new Rational(
      this.numerator * value.denominator + value.numerator * this.denominator,
      this.denominator * value.denominator,
    );
  }

  subtract(other: RatioInput): Rational {
    const value = Rational.from(other);
    return new Rational(
      this.numerator * value.denominator - value.numerator * this.denominator,
      this.denominator * value.denominator,
    );
  }

  multiply(other: RatioInput): Rational {
    const value = Rational.from(other);
    return new Rational(
      this.numerator * value.numerator,
      this.denominator * value.denominator,
    );
  }

  divide(other: RatioInput): Rational {
    const value = Rational.from(other);
    if (value.numerator === 0n) throw new Error("Division by zero.");
    return new Rational(
      this.numerator * value.denominator,
      this.denominator * value.numerator,
    );
  }

  negate(): Rational {
    return new Rational(-this.numerator, this.denominator);
  }

  compare(other: RatioInput): number {
    const value = Rational.from(other);
    const left = this.numerator * value.denominator;
    const right = value.numerator * this.denominator;
    return left === right ? 0 : left < right ? -1 : 1;
  }

  isZero(): boolean {
    return this.numerator === 0n;
  }

  toNumber(): number {
    return Number(this.numerator) / Number(this.denominator);
  }

  /** Decimal string rounded half-even to the requested places. */
  toDecimal(places = 12): string {
    if (!Number.isInteger(places) || places < 0 || places > 100)
      throw new Error("Decimal places must be between 0 and 100.");
    const negative = this.numerator < 0n;
    const scale = pow10(places);
    const scaled = abs(this.numerator) * scale;
    const quotient = scaled / this.denominator;
    const remainder = scaled % this.denominator;
    const twice = remainder * 2n;
    const rounded =
      twice > this.denominator ||
      (twice === this.denominator && quotient % 2n !== 0n)
        ? quotient + 1n
        : quotient;
    const digits = rounded.toString().padStart(places + 1, "0");
    const whole = places === 0 ? digits : digits.slice(0, -places);
    const fraction = places === 0 ? "" : digits.slice(-places);
    const trimmed = fraction.replace(/0+$/, "");
    return `${negative && rounded !== 0n ? "-" : ""}${whole}${trimmed ? `.${trimmed}` : ""}`;
  }

  /** Compact exact fraction, or the decimal form when the denominator is 10^n. */
  toExactString(maxPlaces = 20): string {
    const decimal = this.toDecimal(maxPlaces);
    return Rational.from(decimal).compare(this) === 0
      ? decimal
      : `${this.numerator}/${this.denominator}`;
  }
}
