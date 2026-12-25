/** Special conversion functions that are not a single linear unit change. */
import {
  formatConverted,
  convertMeasurement,
  type ConversionFormatOptions,
  type ConversionResult,
} from "./core.ts";
import { getUnit } from "./units.ts";

export type SpecialInput = {
  value: number | string;
  from: string;
  to: string;
  context: Record<string, unknown>;
  format: ConversionFormatOptions;
};

const SPEED_OF_LIGHT = 299792458;
const PLANCK = 6.62607015e-34;

export function numberValue(value: number | string): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Value must be finite.");
    return value;
  }
  const parsed = Number(value.trim());
  if (!value.trim() || !Number.isFinite(parsed))
    throw new Error(`“${value}” is not a finite number.`);
  return parsed;
}

function contextNumber(
  context: Record<string, unknown>,
  key: string,
  fallback?: number,
): number {
  const raw = context[key];
  if (raw === undefined || raw === "") {
    if (fallback === undefined)
      throw new Error(`${key} is required for this conversion.`);
    return fallback;
  }
  const value = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(value))
    throw new Error(`${key} must be a finite number.`);
  return value;
}

function contextString(
  context: Record<string, unknown>,
  key: string,
  fallback?: string,
): string {
  const raw = context[key];
  if (typeof raw !== "string" || !raw.trim()) {
    if (fallback === undefined)
      throw new Error(`${key} is required for this conversion.`);
    return fallback;
  }
  return raw.trim();
}

export function makeResult(input: {
  value: number | string;
  display?: string;
  unit: string;
  formula: string;
  steps: string[];
  assumptions?: string[];
  warnings?: string[];
  alternatives?: ConversionResult["alternatives"];
  table?: ConversionResult["table"];
}): ConversionResult {
  return {
    value: input.value,
    display: input.display ?? String(input.value),
    unit: input.unit,
    formula: input.formula,
    steps: input.steps,
    assumptions: input.assumptions ?? [],
    warnings: input.warnings ?? [],
    alternatives: input.alternatives ?? [],
    table: input.table ?? [],
  };
}

function within(
  quantity: string,
  value: number,
  from: string,
  to: string,
  format: ConversionFormatOptions,
): ConversionResult {
  return convertMeasurement(value, quantity, from, to, format);
}

function unitSymbol(quantity: string, unit: string): string {
  try {
    return getUnit(quantity, unit).symbol;
  } catch {
    return unit;
  }
}

function resolveCompositeUnit(
  unit: string,
  quantities: string[],
): { quantity: string; symbol: string } {
  for (const quantity of quantities) {
    try {
      const found = getUnit(quantity, unit);
      return { quantity, symbol: found.symbol };
    } catch {
      // Try the next quantity.
    }
  }
  throw new Error(`Unknown unit “${unit}” for this conversion.`);
}

const LENGTH_OR_FREQUENCY = ["length", "frequency"];

export function wavelengthFrequency(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const speed = contextNumber(
    input.context,
    "propagationSpeed",
    SPEED_OF_LIGHT,
  );
  if (!(speed > 0))
    throw new Error("Propagation speed must be greater than zero.");
  const source = resolveCompositeUnit(input.from, LENGTH_OR_FREQUENCY);
  const target = resolveCompositeUnit(input.to, LENGTH_OR_FREQUENCY);
  if (source.quantity === target.quantity)
    return within(source.quantity, value, input.from, input.to, input.format);
  let result: number;
  if (source.quantity === "length") {
    const meters = convertMeasurement(value, "length", input.from, "m").value;
    if (!(meters > 0)) throw new Error("Wavelength must be greater than zero.");
    result = speed / meters;
  } else {
    const hertz = convertMeasurement(
      value,
      "frequency",
      input.from,
      "Hz",
    ).value;
    if (!(hertz > 0)) throw new Error("Frequency must be greater than zero.");
    result = speed / hertz;
  }
  const display =
    source.quantity === "length"
      ? convertMeasurement(result, "frequency", "Hz", input.to, input.format)
          .display
      : convertMeasurement(result, "length", "m", input.to, input.format)
          .display;
  const resultValue =
    source.quantity === "length"
      ? convertMeasurement(result, "frequency", "Hz", input.to).value
      : convertMeasurement(result, "length", "m", input.to).value;
  return makeResult({
    value: resultValue,
    display,
    unit: input.to,
    formula:
      source.quantity === "length"
        ? "frequency = propagation speed ÷ wavelength"
        : "wavelength = propagation speed ÷ frequency",
    steps: [
      `Use propagation speed ${speed} m/s.`,
      source.quantity === "length"
        ? `Convert ${value} ${source.symbol} to meters, then divide ${speed} by the wavelength.`
        : `Convert ${value} ${source.symbol} to hertz, then divide ${speed} by the frequency.`,
      `Convert the result to ${target.symbol}.`,
    ],
    assumptions: [
      `Propagation speed is ${speed} m/s. The default is the speed of light in vacuum.`,
      "For sound or a signal in another medium, enter that medium's propagation speed.",
    ],
  });
}

export function photonEnergy(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const meters = convertMeasurement(value, "length", input.from, "m").value;
  if (!(meters > 0)) throw new Error("Wavelength must be greater than zero.");
  const joules = (PLANCK * SPEED_OF_LIGHT) / meters;
  if (input.to === "kJ/mol") {
    const perMole = (joules * 6.02214076e23) / 1000;
    return makeResult({
      value: perMole,
      display: `${formatConverted(perMole, input.format)} kJ/mol`,
      unit: "kJ/mol",
      formula: "E = hc/λ; molar energy = E × NA",
      steps: [
        `Convert ${value} ${unitSymbol("length", input.from)} to ${meters} m.`,
        `E = (${PLANCK} × ${SPEED_OF_LIGHT}) ÷ ${meters} = ${joules} J per photon.`,
        `Multiply by Avogadro's number and divide by 1000: ${perMole} kJ/mol.`,
      ],
      assumptions: [
        "Uses the Planck constant h = 6.62607015 × 10⁻³⁴ J·s and c = 299792458 m/s.",
      ],
    });
  }
  const converted = convertMeasurement(
    joules,
    "energy",
    "J",
    input.to,
    input.format,
  );
  return makeResult({
    value: converted.value,
    display: converted.display,
    unit: input.to,
    formula: "E = hc ÷ λ",
    steps: [
      `Convert ${value} ${unitSymbol("length", input.from)} to ${meters} m.`,
      `E = (6.62607015 × 10⁻³⁴ × 299792458) ÷ ${meters} = ${joules} J.`,
      `Convert ${joules} J to ${unitSymbol("energy", input.to)}: ${converted.display}.`,
    ],
    assumptions: [
      "Photon energy is computed for a vacuum wavelength using h and c exactly as defined.",
    ],
  });
}

export function waveNumberConversion(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const sourceIsLength = (() => {
    try {
      getUnit("length", input.from);
      return true;
    } catch {
      return false;
    }
  })();
  if (sourceIsLength) {
    const meters = convertMeasurement(value, "length", input.from, "m").value;
    if (!(meters > 0)) throw new Error("Wavelength must be greater than zero.");
    const inverseMeters = 1 / meters;
    const converted = convertMeasurement(
      inverseMeters,
      "wave_number",
      "1/m",
      input.to,
      input.format,
    );
    return makeResult({
      value: converted.value,
      display: converted.display,
      unit: input.to,
      formula: "wave number = 1 ÷ wavelength",
      steps: [
        `Convert ${value} ${unitSymbol("length", input.from)} to ${meters} m.`,
        `1 ÷ ${meters} = ${inverseMeters} m⁻¹.`,
        `Convert to ${unitSymbol("wave_number", input.to)}.`,
      ],
    });
  }
  const inverseMeters = convertMeasurement(
    value,
    "wave_number",
    input.from,
    "1/m",
  ).value;
  if (!(inverseMeters > 0))
    throw new Error("Wave number must be greater than zero.");
  const meters = 1 / inverseMeters;
  const converted = convertMeasurement(
    meters,
    "length",
    "m",
    input.to,
    input.format,
  );
  return makeResult({
    value: converted.value,
    display: converted.display,
    unit: input.to,
    formula: "wavelength = 1 ÷ wave number",
    steps: [
      `Convert ${value} ${unitSymbol("wave_number", input.from)} to ${inverseMeters} m⁻¹.`,
      `λ = 1 ÷ ${inverseMeters} = ${meters} m.`,
      `Convert to ${unitSymbol("length", input.to)}.`,
    ],
  });
}

export function dbmPower(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const sourceIsDbm = input.from.toLowerCase() === "dbm";
  const targetIsDbm = input.to.toLowerCase() === "dbm";
  if (sourceIsDbm === targetIsDbm)
    return within(
      "power",
      value,
      input.from === "dBm" ? "W" : input.from,
      input.to === "dBm" ? "W" : input.to,
      input.format,
    );
  if (sourceIsDbm) {
    const milliwatts = 10 ** (value / 10);
    const watts = milliwatts / 1000;
    const converted = convertMeasurement(
      watts,
      "power",
      "W",
      input.to,
      input.format,
    );
    return makeResult({
      value: converted.value,
      display: converted.display,
      unit: input.to,
      formula: "P(mW) = 10^(dBm ÷ 10); P(W) = P(mW) ÷ 1000",
      steps: [
        `P(mW) = 10^(${value} ÷ 10) = ${milliwatts} mW.`,
        `P(W) = ${watts} W.`,
        `Convert to ${unitSymbol("power", input.to)}.`,
      ],
      assumptions: [
        "dBm is an absolute power ratio referenced to 1 milliwatt.",
      ],
    });
  }
  const watts = convertMeasurement(value, "power", input.from, "W").value;
  if (!(watts > 0)) throw new Error("Power must be greater than zero for dBm.");
  const dbm = 10 * Math.log10(watts * 1000);
  return makeResult({
    value: dbm,
    display: `${formatConverted(dbm, input.format)} dBm`,
    unit: "dBm",
    formula: "dBm = 10 × log10(P(mW))",
    steps: [
      `Convert ${value} ${unitSymbol("power", input.from)} to ${watts} W.`,
      `P(mW) = ${watts * 1000} mW.`,
      `dBm = 10 × log10(${watts * 1000}) = ${dbm}.`,
    ],
    assumptions: ["dBm is an absolute power ratio referenced to 1 milliwatt."],
  });
}

export function materialDensity(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const density = contextNumber(input.context, "density");
  if (!(density > 0)) throw new Error("Density must be greater than zero.");
  const sourceIsVolume = (() => {
    try {
      getUnit("volume", input.from);
      return true;
    } catch {
      return false;
    }
  })();
  if (sourceIsVolume) {
    const cubicMeters = convertMeasurement(
      value,
      "volume",
      input.from,
      "m3",
    ).value;
    const kilograms = cubicMeters * density;
    const converted = convertMeasurement(
      kilograms,
      "mass",
      "kg",
      input.to,
      input.format,
    );
    return makeResult({
      value: converted.value,
      display: converted.display,
      unit: input.to,
      formula: "mass = volume × density",
      steps: [
        `Convert ${value} ${unitSymbol("volume", input.from)} to ${cubicMeters} m³.`,
        `mass = ${cubicMeters} m³ × ${density} kg/m³ = ${kilograms} kg.`,
        `Convert to ${unitSymbol("mass", input.to)}.`,
      ],
      assumptions: [`Uses the supplied density ${density} kg/m³.`],
    });
  }
  const kilograms = convertMeasurement(value, "mass", input.from, "kg").value;
  const cubicMeters = kilograms / density;
  const converted = convertMeasurement(
    cubicMeters,
    "volume",
    "m3",
    input.to,
    input.format,
  );
  return makeResult({
    value: converted.value,
    display: converted.display,
    unit: input.to,
    formula: "volume = mass ÷ density",
    steps: [
      `Convert ${value} ${unitSymbol("mass", input.from)} to ${kilograms} kg.`,
      `volume = ${kilograms} kg ÷ ${density} kg/m³ = ${cubicMeters} m³.`,
      `Convert to ${unitSymbol("volume", input.to)}.`,
    ],
    assumptions: [`Uses the supplied density ${density} kg/m³.`],
  });
}

export const INGREDIENT_DENSITIES: Record<
  string,
  { gramsPerMl: number; note?: string }
> = {
  water: { gramsPerMl: 1 },
  flour: {
    gramsPerMl: 0.53,
    note: "Sifted all-purpose flour is about 0.53 g/mL; packing changes it.",
  },
  sugar: { gramsPerMl: 0.845 },
  butter: { gramsPerMl: 0.911 },
  milk: { gramsPerMl: 1.03 },
  honey: { gramsPerMl: 1.42 },
  rice: { gramsPerMl: 0.85 },
  salt: { gramsPerMl: 1.217 },
  cocoa: { gramsPerMl: 0.52 },
  oats: { gramsPerMl: 0.41 },
};

export function ingredientMass(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const ingredient = contextString(
    input.context,
    "ingredient",
    "water",
  ).toLowerCase();
  const density = INGREDIENT_DENSITIES[ingredient];
  if (!density)
    throw new Error(
      `Unknown ingredient. Choose one of: ${Object.keys(INGREDIENT_DENSITIES).join(", ")}.`,
    );
  const sourceIsVolume = (() => {
    try {
      getUnit("volume", input.from);
      return true;
    } catch {
      return false;
    }
  })();
  if (sourceIsVolume) {
    const milliliters = convertMeasurement(
      value,
      "volume",
      input.from,
      "mL",
    ).value;
    const grams = milliliters * density.gramsPerMl;
    const converted = convertMeasurement(
      grams,
      "mass",
      "g",
      input.to,
      input.format,
    );
    return makeResult({
      value: converted.value,
      display: converted.display,
      unit: input.to,
      formula: "grams = milliliters × ingredient density",
      steps: [
        `Convert ${value} ${unitSymbol("volume", input.from)} to ${milliliters} mL.`,
        `${milliliters} mL × ${density.gramsPerMl} g/mL = ${grams} g.`,
        `Convert to ${unitSymbol("mass", input.to)}.`,
      ],
      assumptions: [
        `Assumes ${ingredient} at ${density.gramsPerMl} g/mL.`,
        ...(density.note ? [density.note] : []),
      ],
      warnings: [
        "Ingredient densities vary with brand, moisture, grind and packing. Treat the result as an estimate.",
      ],
    });
  }
  const grams = convertMeasurement(value, "mass", input.from, "g").value;
  const milliliters = grams / density.gramsPerMl;
  const converted = convertMeasurement(
    milliliters,
    "volume",
    "mL",
    input.to,
    input.format,
  );
  return makeResult({
    value: converted.value,
    display: converted.display,
    unit: input.to,
    formula: "milliliters = grams ÷ ingredient density",
    steps: [
      `Convert ${value} ${unitSymbol("mass", input.from)} to ${grams} g.`,
      `${grams} g ÷ ${density.gramsPerMl} g/mL = ${milliliters} mL.`,
      `Convert to ${unitSymbol("volume", input.to)}.`,
    ],
    assumptions: [
      `Assumes ${ingredient} at ${density.gramsPerMl} g/mL.`,
      ...(density.note ? [density.note] : []),
    ],
    warnings: [
      "Ingredient densities vary with brand, moisture, grind and packing. Treat the result as an estimate.",
    ],
  });
}

const GAS_MARKS: readonly [number, number][] = [
  [0.25, 110],
  [0.5, 130],
  [1, 140],
  [2, 150],
  [3, 170],
  [4, 180],
  [5, 190],
  [6, 200],
  [7, 220],
  [8, 230],
  [9, 240],
];

export function ovenTemperature(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  let celsius: number;
  if (input.from.toLowerCase() === "gas") {
    const found = GAS_MARKS.find(([mark]) => Math.abs(mark - value) < 1e-9);
    if (!found) throw new Error("Gas mark must be one of ¼, ½, 1–9.");
    celsius = found[1];
  } else {
    celsius = convertMeasurement(value, "temperature", input.from, "C").value;
  }
  if (input.to.toLowerCase() === "gas") {
    const nearest = GAS_MARKS.reduce((best, current) =>
      Math.abs(current[1] - celsius) < Math.abs(best[1] - celsius)
        ? current
        : best,
    );
    return makeResult({
      value: nearest[0],
      display: `Gas mark ${nearest[0]} (${nearest[1]} °C, nearest)`,
      unit: "gas mark",
      formula: "nearest gas mark from the conventional oven chart",
      steps: [
        `${value} ${input.from} = ${celsius} °C.`,
        `The nearest conventional gas mark is ${nearest[0]} at ${nearest[1]} °C.`,
      ],
      warnings: [
        "Oven thermostats vary. Gas marks are labels, not exact temperatures; use an oven thermometer for baking.",
      ],
    });
  }
  const converted = convertMeasurement(
    celsius,
    "temperature",
    "C",
    input.to,
    input.format,
  );
  return makeResult({
    value: converted.value,
    display: converted.display,
    unit: input.to,
    formula: "convert to Celsius, then to the requested scale",
    steps: [`${value} ${input.from} = ${celsius} °C.`, converted.display],
    warnings: [
      "Oven thermostats vary; fan, conventional and gas ovens often need different settings.",
    ],
  });
}

export function recipeScale(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const original = contextNumber(input.context, "originalServings");
  const target = contextNumber(input.context, "targetServings");
  if (!(original > 0) || !(target > 0))
    throw new Error("Serving counts must be greater than zero.");
  const factor = target / original;
  const scaled = value * factor;
  return makeResult({
    value: scaled,
    display: `${formatConverted(scaled, input.format)} (×${formatConverted(factor, input.format)})`,
    unit: "recipe quantity",
    formula:
      "scaled quantity = original quantity × target servings ÷ original servings",
    steps: [
      `Scale factor = ${target} ÷ ${original} = ${factor}.`,
      `${value} × ${factor} = ${scaled}.`,
    ],
    assumptions: [
      "Scales every ingredient linearly. Cooking time, pan size, seasoning and leavening may need separate adjustment.",
    ],
  });
}

export function numberBase(input: SpecialInput): ConversionResult {
  const raw = String(input.value)
    .trim()
    .replace(/^0[bxo]/i, "");
  const fromBase =
    input.context.fromBase === undefined
      ? baseFromId(input.from)
      : contextNumber(input.context, "fromBase");
  const toBase =
    input.context.toBase === undefined
      ? baseFromId(input.to)
      : contextNumber(input.context, "toBase");
  if (!Number.isInteger(fromBase) || fromBase < 2 || fromBase > 36)
    throw new Error("Source base must be an integer from 2 to 36.");
  if (!Number.isInteger(toBase) || toBase < 2 || toBase > 36)
    throw new Error("Target base must be an integer from 2 to 36.");
  const negative = raw.startsWith("-");
  const digits = negative ? raw.slice(1) : raw;
  if (!digits) throw new Error("Enter a number to convert.");
  const [wholeRaw, fractionRaw] = digits.split(".");
  let whole = 0n;
  const baseBig = BigInt(fromBase);
  for (const character of (wholeRaw ?? "0").toLowerCase()) {
    const digit = parseInt(character, 36);
    if (!Number.isInteger(digit) || digit >= fromBase)
      throw new Error(`“${character}” is not a valid base-${fromBase} digit.`);
    whole = whole * baseBig + BigInt(digit);
  }
  const outputWhole = whole.toString(toBase).toUpperCase();
  let outputFraction = "";
  if (fractionRaw) {
    let fraction = 0;
    for (const [index, character] of [...fractionRaw.toLowerCase()].entries()) {
      const digit = parseInt(character, 36);
      if (!Number.isInteger(digit) || digit >= fromBase)
        throw new Error(
          `“${character}” is not a valid base-${fromBase} digit.`,
        );
      fraction += digit / fromBase ** (index + 1);
    }
    for (let index = 0; index < 16 && fraction > 0; index++) {
      fraction *= toBase;
      const digit = Math.floor(fraction + 1e-12);
      outputFraction += digit.toString(36).toUpperCase();
      fraction -= digit;
    }
  }
  const output = `${negative ? "-" : ""}${outputWhole}${outputFraction ? `.${outputFraction}` : ""}`;
  return makeResult({
    value: output,
    display: output,
    unit: `base ${toBase}`,
    formula: "repeated division / positional expansion between bases",
    steps: [
      `Parse ${raw} as base ${fromBase}.`,
      `Represent the same value in base ${toBase}: ${output}.`,
    ],
    warnings: fractionRaw
      ? [
          "Fractional bases may not terminate; up to 16 target digits are shown.",
        ]
      : [],
  });
}

function baseFromId(id: string): number {
  const map: Record<string, number> = {
    binary: 2,
    bin: 2,
    octal: 8,
    oct: 8,
    decimal: 10,
    dec: 10,
    hex: 16,
    hexadecimal: 16,
    base32: 32,
    base36: 36,
  };
  const base = map[id.toLowerCase()];
  if (base === undefined)
    throw new Error(
      `Unknown number base “${id}”. Use binary, octal, decimal, hexadecimal, base32 or base36.`,
    );
  return base;
}

const INTEGER_FORMATS: Record<string, { bits: number; signed: boolean }> = {
  uint8: { bits: 8, signed: false },
  int8: { bits: 8, signed: true },
  uint16: { bits: 16, signed: false },
  int16: { bits: 16, signed: true },
  uint32: { bits: 32, signed: false },
  int32: { bits: 32, signed: true },
  uint64: { bits: 64, signed: false },
  int64: { bits: 64, signed: true },
  hex: { bits: 32, signed: false },
  binary: { bits: 32, signed: false },
  octal: { bits: 32, signed: false },
  decimal: { bits: 32, signed: true },
};

export function integerRepresentation(input: SpecialInput): ConversionResult {
  const contextBits =
    input.context.bits === undefined
      ? undefined
      : contextNumber(input.context, "bits");
  const source = INTEGER_FORMATS[input.from.toLowerCase()] ?? {
    bits: contextBits ?? 32,
    signed: input.from.toLowerCase().startsWith("int"),
  };
  const target = INTEGER_FORMATS[input.to.toLowerCase()] ?? {
    bits: contextBits ?? source.bits,
    signed: input.to.toLowerCase().startsWith("int"),
  };
  const raw = String(input.value).trim();
  let asBig: bigint;
  if (input.from.toLowerCase() === "hex")
    asBig = BigInt(`0x${raw.replace(/^0x/i, "")}`);
  else if (input.from.toLowerCase() === "binary")
    asBig = BigInt(`0b${raw.replace(/^0b/i, "")}`);
  else if (input.from.toLowerCase() === "octal")
    asBig = BigInt(`0o${raw.replace(/^0o/i, "")}`);
  else asBig = BigInt(raw);
  const sourceMod = 1n << BigInt(source.bits);
  const masked = ((asBig % sourceMod) + sourceMod) % sourceMod;
  const targetMod = 1n << BigInt(target.bits);
  const targetMasked = ((asBig % targetMod) + targetMod) % targetMod;
  const targetValue =
    target.signed && targetMasked >= targetMod / 2n
      ? targetMasked - targetMod
      : targetMasked;
  let output: string;
  switch (input.to.toLowerCase()) {
    case "hex":
      output = `0x${targetMasked
        .toString(16)
        .toUpperCase()
        .padStart(Math.ceil(target.bits / 4), "0")}`;
      break;
    case "binary":
      output = `0b${targetMasked.toString(2).padStart(target.bits, "0")}`;
      break;
    case "octal":
      output = `0o${targetMasked.toString(8)}`;
      break;
    default:
      output = targetValue.toString();
  }
  return makeResult({
    value: output,
    display: output,
    unit: input.to,
    formula: `value = wrapped two's-complement interpretation in ${target.bits} bits`,
    steps: [
      `Read ${raw} as ${input.from}.`,
      `Unsigned bit pattern: ${masked} (${source.bits} bits).`,
      `Reinterpret as ${input.to}: ${output}.`,
    ],
    assumptions: [
      "Signed integers use two's-complement. Values that do not fit the target width are wrapped, and the wrap is reported.",
    ],
    warnings:
      asBig !== targetValue
        ? [
            "The value does not fit the target representation exactly; it was wrapped.",
          ]
        : [],
  });
}

export function ieee754(input: SpecialInput): ConversionResult {
  const from = input.from.toLowerCase();
  const to = input.to.toLowerCase();
  if (from === "hex" || from === "binary") {
    const raw = String(input.value)
      .trim()
      .replace(/^0x/i, "")
      .replace(/^0b/i, "")
      .replace(/[_\s]/g, "");
    const hex = from === "hex" ? raw : BigInt(`0b${raw}`).toString(16);
    if (to === "float32") {
      if (hex.length > 8)
        throw new Error("float32 needs at most 8 hexadecimal digits.");
      const buffer = new ArrayBuffer(4);
      new DataView(buffer).setUint32(
        0,
        Number.parseInt(hex.padStart(8, "0"), 16),
      );
      const value = new DataView(buffer).getFloat32(0);
      return makeResult({
        value,
        display: String(value),
        unit: "float32",
        formula: "IEEE 754 binary32 bit pattern → value",
        steps: [
          `Bit pattern 0x${hex.padStart(8, "0")}.`,
          `Sign, exponent and fraction decode to ${value}.`,
        ],
      });
    }
    if (hex.length > 16)
      throw new Error("float64 needs at most 16 hexadecimal digits.");
    const buffer = new ArrayBuffer(8);
    new DataView(buffer).setBigUint64(0, BigInt(`0x${hex.padStart(16, "0")}`));
    const value = new DataView(buffer).getFloat64(0);
    return makeResult({
      value,
      display: String(value),
      unit: "float64",
      formula: "IEEE 754 binary64 bit pattern → value",
      steps: [
        `Bit pattern 0x${hex.padStart(16, "0")}.`,
        `Sign, exponent and fraction decode to ${value}.`,
      ],
    });
  }
  const value = numberValue(input.value);
  const bits = from === "float32" ? 32 : 64;
  const buffer = new ArrayBuffer(bits / 8);
  const view = new DataView(buffer);
  if (bits === 32) view.setFloat32(0, value);
  else view.setFloat64(0, value);
  const unsigned =
    bits === 32 ? BigInt(view.getUint32(0)) : view.getBigUint64(0);
  const hex = unsigned
    .toString(16)
    .toUpperCase()
    .padStart(bits / 4, "0");
  const binary = unsigned.toString(2).padStart(bits, "0");
  const output =
    to === "binary" ? `0b${binary}` : to === "hex" ? `0x${hex}` : String(value);
  return makeResult({
    value: output,
    display: output,
    unit: input.to,
    formula: `IEEE 754 binary${bits} encoding`,
    steps: [
      `Encode ${value} as IEEE 754 binary${bits}.`,
      `Bit pattern: 0x${hex}.`,
      `Sign ${binary[0]}, exponent ${binary.slice(1, bits === 32 ? 9 : 12)}, fraction ${binary.slice(bits === 32 ? 9 : 12)}.`,
    ],
    warnings:
      bits === 32 && !Number.isFinite(Math.fround(value))
        ? ["The value is outside the finite float32 range."]
        : [],
  });
}

export function timestamp(input: SpecialInput): ConversionResult {
  const raw = input.value;
  const timeZone = contextString(input.context, "timeZone", "UTC");
  let date: Date;
  if (input.from === "unix") {
    const seconds = numberValue(raw);
    date = new Date(seconds * 1000);
  } else if (input.from === "unix_ms") {
    date = new Date(numberValue(raw));
  } else {
    const value = String(raw).trim();
    date = new Date(value);
  }
  if (Number.isNaN(date.getTime()))
    throw new Error("Enter a valid date, timestamp or ISO 8601 value.");
  const iso = date.toISOString();
  const unix = date.getTime() / 1000;
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone,
    dateStyle: "full",
    timeStyle: "long",
  }).format(date);
  let output: string | number;
  switch (input.to) {
    case "unix":
      output = unix;
      break;
    case "unix_ms":
      output = date.getTime();
      break;
    case "iso":
      output = iso;
      break;
    case "date":
      output = iso.slice(0, 10);
      break;
    case "time":
      output = iso.slice(11, 19);
      break;
    case "rfc2822":
      output = date.toUTCString();
      break;
    default:
      output = formatted;
  }
  return makeResult({
    value: output,
    display: `${output}${typeof output === "number" ? ` (${formatted})` : ""}`,
    unit: input.to,
    formula: "instant = parsed date; output = requested representation",
    steps: [
      `Parse “${String(raw)}” as ${input.from}.`,
      `UTC instant: ${iso}.`,
      `Display in ${timeZone}: ${formatted}.`,
    ],
    assumptions: [
      "Unix timestamps are seconds since 1970-01-01T00:00:00Z unless unix_ms is selected.",
      `The display time zone is ${timeZone}.`,
    ],
  });
}

const PAPER_SIZES: Record<string, [number, number]> = {
  A0: [841, 1189],
  A1: [594, 841],
  A2: [420, 594],
  A3: [297, 420],
  A4: [210, 297],
  A5: [148, 210],
  A6: [105, 148],
  A7: [74, 105],
  A8: [52, 74],
  A9: [37, 52],
  A10: [26, 37],
  B0: [1000, 1414],
  B1: [707, 1000],
  B2: [500, 707],
  B3: [353, 500],
  B4: [250, 353],
  B5: [176, 250],
  C0: [917, 1297],
  C1: [648, 917],
  C2: [458, 648],
  C3: [324, 458],
  C4: [229, 324],
  C5: [162, 229],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
  Tabloid: [279.4, 431.8],
  Executive: [184.15, 266.7],
};

export function paperSize(input: SpecialInput): ConversionResult {
  const source = PAPER_SIZES[input.from];
  const target = PAPER_SIZES[input.to];
  if (!source && !target)
    return within(
      "length",
      numberValue(input.value),
      input.from,
      input.to,
      input.format,
    );
  const dimensions = source ?? target!;
  const [width, height] = dimensions;
  if (target && source) {
    const ratio = Math.min(target[0] / source[0], target[1] / source[1]);
    return makeResult({
      value: `${target[0]} × ${target[1]} mm`,
      display: `${input.from} is ${width} × ${height} mm; ${input.to} is ${target[0]} × ${target[1]} mm (${(ratio * 100).toFixed(1)}% linear fit)`,
      unit: "mm",
      formula: "paper dimensions are nominal ISO or North American sizes",
      steps: [
        `${input.from}: ${width} × ${height} mm.`,
        `${input.to}: ${target[0]} × ${target[1]} mm.`,
        `Linear scale to fit: ${(ratio * 100).toFixed(1)}%.`,
      ],
      assumptions: [
        "ISO A/B/C sizes are nominal millimeters. North American sizes are exact inch sizes converted to millimeters.",
      ],
    });
  }
  const physical = target ? "mm" : input.to;
  const convertedWidth = convertMeasurement(
    width,
    "length",
    "mm",
    target ? "mm" : input.to,
    input.format,
  ).value;
  const convertedHeight = convertMeasurement(
    height,
    "length",
    "mm",
    target ? "mm" : input.to,
    input.format,
  ).value;
  return makeResult({
    value: `${convertedWidth} × ${convertedHeight}`,
    display: `${input.from} = ${formatConverted(convertedWidth, input.format)} × ${formatConverted(convertedHeight, input.format)} ${physical}`,
    unit: physical,
    formula: "paper dimensions are nominal",
    steps: [
      `${input.from} is ${width} × ${height} mm.`,
      `Convert both dimensions to ${physical}.`,
    ],
  });
}

export function localeFormat(input: SpecialInput): ConversionResult {
  const locale = contextString(input.context, "locale", "en-US");
  if (
    input.from === "iso" ||
    input.to === "us" ||
    input.to === "eu" ||
    input.to === "uk" ||
    input.to === "iso"
  ) {
    const date = new Date(String(input.value));
    if (Number.isNaN(date.getTime())) throw new Error("Enter a valid date.");
    const options: Record<string, Intl.DateTimeFormatOptions> = {
      iso: { year: "numeric", month: "2-digit", day: "2-digit" },
      us: { year: "numeric", month: "2-digit", day: "2-digit" },
      eu: { year: "numeric", month: "2-digit", day: "2-digit" },
      uk: { year: "numeric", month: "2-digit", day: "2-digit" },
    };
    const formatLocale =
      input.to === "us"
        ? "en-US"
        : input.to === "uk"
          ? "en-GB"
          : input.to === "eu"
            ? "de-DE"
            : "sv-SE";
    const formatted = new Intl.DateTimeFormat(
      formatLocale,
      options[input.to] ?? options.iso,
    ).format(date);
    return makeResult({
      value: formatted,
      display: formatted,
      unit: input.to,
      formula: "format the same calendar date for a regional convention",
      steps: [
        `Parse ${String(input.value)} as a date.`,
        `Format for ${input.to} (${formatLocale}): ${formatted}.`,
      ],
      warnings: [
        "Date order is ambiguous in everyday text; this converter uses the selected regional convention explicitly.",
      ],
    });
  }
  const value = numberValue(input.value);
  const formatted = new Intl.NumberFormat(input.to, {
    maximumSignificantDigits: 12,
  }).format(value);
  return makeResult({
    value: formatted,
    display: `${formatted} (${input.to})`,
    unit: input.to,
    formula: "Intl.NumberFormat(target locale)",
    steps: [
      `Read the numeric value ${value}.`,
      `Format with ${input.to}: ${formatted}.`,
    ],
    assumptions: [
      `The ambient locale hint is ${locale}; the target locale is ${input.to}.`,
    ],
  });
}

export function timeZone(input: SpecialInput): ConversionResult {
  const fromZone = input.from;
  const toZone = input.to;
  const raw = String(input.value).trim();
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const naive = new Date(`${raw}${raw.includes("T") ? "" : "T00:00:00"}`);
  if (Number.isNaN(naive.getTime()))
    throw new Error("Enter a valid ISO date and time.");
  let instant = naive;
  if (!hasZone) instant = zonedToUtc(raw, fromZone);
  const output = formatInZone(instant, toZone);
  return makeResult({
    value: output,
    display: output,
    unit: toZone,
    formula: "same instant, different UTC offset",
    steps: [
      `Interpret “${raw}” in ${fromZone}.`,
      `UTC instant: ${instant.toISOString()}.`,
      `Format in ${toZone}: ${output}.`,
    ],
    assumptions: [
      "IANA time-zone rules, including daylight-saving transitions, come from the runtime's Intl database.",
    ],
  });
}

function zoneOffsetMs(date: Date, timeZoneId: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZoneId,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(map.hour),
    Number(map.minute),
    Number(map.second),
  );
  return asUtc - date.getTime();
}

function zonedToUtc(value: string, timeZoneId: string): Date {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(value);
  if (!match) throw new Error("Enter an ISO date and time.");
  const utcGuess = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4] ?? 0),
    Number(match[5] ?? 0),
    Number(match[6] ?? 0),
  );
  let date = new Date(utcGuess);
  for (let index = 0; index < 3; index++) {
    const offset = zoneOffsetMs(date, timeZoneId);
    date = new Date(utcGuess - offset);
  }
  return date;
}

function formatInZone(date: Date, timeZoneId: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timeZoneId,
    dateStyle: "medium",
    timeStyle: "long",
  }).format(date);
}

export function gasVolume(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const temperature = contextNumber(input.context, "temperature", 273.15);
  const pressure = contextNumber(input.context, "pressure", 101325);
  if (!(temperature > 0))
    throw new Error("Temperature must be above absolute zero.");
  if (!(pressure > 0)) throw new Error("Pressure must be greater than zero.");
  const molarVolume = (8.31446261815324 * temperature) / pressure;
  const isMoles = input.from === "mol" || input.to === "mol";
  if (isMoles) {
    const volume = value * molarVolume;
    return makeResult({
      value: volume,
      display: `${formatConverted(volume, input.format)} m³ at ${temperature} K and ${pressure} Pa`,
      unit: "m3",
      formula: "V = nRT ÷ P",
      steps: [
        `Molar volume = RT/P = ${molarVolume} m³/mol.`,
        `${value} mol × ${molarVolume} = ${volume} m³.`,
      ],
      assumptions: [
        "Ideal-gas behavior. Real gases deviate near condensation.",
      ],
    });
  }
  const cubicMeters = convertMeasurement(
    value,
    "volume",
    input.from,
    "m3",
  ).value;
  const moles = cubicMeters / molarVolume;
  return makeResult({
    value: moles,
    display: `${formatConverted(moles, input.format)} mol`,
    unit: "mol",
    formula: "n = PV ÷ RT",
    steps: [
      `Molar volume = RT/P = ${molarVolume} m³/mol.`,
      `${cubicMeters} m³ ÷ ${molarVolume} = ${moles} mol.`,
    ],
    assumptions: [
      "Ideal-gas behavior at the supplied temperature and pressure.",
    ],
  });
}

export function amountMass(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const molarMass = contextNumber(input.context, "molarMass");
  if (!(molarMass > 0))
    throw new Error("Molar mass must be greater than zero.");
  const sourceIsMass = (() => {
    try {
      getUnit("mass", input.from);
      return true;
    } catch {
      return false;
    }
  })();
  if (sourceIsMass) {
    const grams = convertMeasurement(value, "mass", input.from, "g").value;
    const moles = grams / molarMass;
    const converted = convertMeasurement(
      moles,
      "amount_of_substance",
      "mol",
      input.to,
      input.format,
    );
    return makeResult({
      value: converted.value,
      display: converted.display,
      unit: input.to,
      formula: "moles = mass ÷ molar mass",
      steps: [
        `${value} ${unitSymbol("mass", input.from)} = ${grams} g.`,
        `${grams} g ÷ ${molarMass} g/mol = ${moles} mol.`,
        `Convert to ${input.to}.`,
      ],
      assumptions: [`Molar mass is ${molarMass} g/mol.`],
    });
  }
  const moles = convertMeasurement(
    value,
    "amount_of_substance",
    input.from,
    "mol",
  ).value;
  const grams = moles * molarMass;
  const converted = convertMeasurement(
    grams,
    "mass",
    "g",
    input.to,
    input.format,
  );
  return makeResult({
    value: converted.value,
    display: converted.display,
    unit: input.to,
    formula: "mass = moles × molar mass",
    steps: [
      `${value} ${input.from} = ${moles} mol.`,
      `${moles} mol × ${molarMass} g/mol = ${grams} g.`,
      `Convert to ${input.to}.`,
    ],
    assumptions: [`Molar mass is ${molarMass} g/mol.`],
  });
}

export function pixelSize(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const ppi = contextNumber(input.context, "ppi", 96);
  if (!(ppi > 0)) throw new Error("PPI must be greater than zero.");
  if (
    input.from === "dpi" ||
    input.to === "ppcm" ||
    input.from === "ppcm" ||
    input.to === "dpi"
  ) {
    const dotsPerCm = input.from === "dpi" ? value / 2.54 : value;
    const dotsPerInch = input.from === "dpi" ? value : value * 2.54;
    const output = input.to === "dpi" ? dotsPerInch : dotsPerCm;
    return makeResult({
      value: output,
      display: `${formatConverted(output, input.format)} ${input.to}`,
      unit: input.to,
      formula: "1 inch = 2.54 cm",
      steps: [
        `${value} ${input.from} = ${dotsPerInch} dpi = ${dotsPerCm} dots/cm.`,
        `Output: ${output} ${input.to}.`,
      ],
      assumptions: [`PPI for physical size conversions is ${ppi}.`],
    });
  }
  const sourceIsPx = input.from === "px";
  const targetIsPx = input.to === "px";
  if (sourceIsPx && targetIsPx)
    return within("length", value, "mm", "mm", input.format);
  if (sourceIsPx) {
    const inches = value / ppi;
    const converted = convertMeasurement(
      inches,
      "length",
      "in",
      input.to,
      input.format,
    );
    return makeResult({
      value: converted.value,
      display: converted.display,
      unit: input.to,
      formula: "physical size = pixels ÷ PPI",
      steps: [
        `${value} px ÷ ${ppi} px/in = ${inches} in.`,
        `Convert to ${input.to}.`,
      ],
      assumptions: [`Resolution is ${ppi} PPI.`],
    });
  }
  if (targetIsPx) {
    const inches = convertMeasurement(value, "length", input.from, "in").value;
    const pixels = inches * ppi;
    return makeResult({
      value: pixels,
      display: `${formatConverted(pixels, input.format)} px`,
      unit: "px",
      formula: "pixels = physical size × PPI",
      steps: [
        `${value} ${input.from} = ${inches} in.`,
        `${inches} in × ${ppi} px/in = ${pixels} px.`,
      ],
      assumptions: [`Resolution is ${ppi} PPI.`],
    });
  }
  return within("length", value, input.from, input.to, input.format);
}

export function cssUnits(input: SpecialInput): ConversionResult {
  const value = numberValue(input.value);
  const root = contextNumber(input.context, "rootFontSize", 16);
  const viewport = contextNumber(input.context, "viewportWidth", 1440);
  const toPx: Record<string, number> = {
    px: 1,
    rem: root,
    em: root,
    pt: 96 / 72,
    in: 96,
    cm: 96 / 2.54,
    mm: 96 / 25.4,
    vw: viewport / 100,
    vh: 0,
  };
  const from = toPx[input.from];
  const to = toPx[input.to];
  if (from === undefined || to === undefined)
    throw new Error("Supported CSS units: px, rem, em, pt, in, cm, mm, vw.");
  const pixels = value * from;
  const output = pixels / to;
  return makeResult({
    value: output,
    display: `${formatConverted(output, input.format)} ${input.to}`,
    unit: input.to,
    formula: "value in px = value × unit factor; target = px ÷ target factor",
    steps: [
      `${value} ${input.from} = ${pixels} px at a ${root}px root font and ${viewport}px viewport.`,
      `${pixels} px ÷ ${to} = ${output} ${input.to}.`,
    ],
    assumptions: [
      `Root font size is ${root}px and viewport width is ${viewport}px. em uses the root size here.`,
    ],
    warnings:
      input.from === "vh" || input.to === "vh"
        ? ["Viewport height was not supplied, so vh cannot be converted."]
        : [],
  });
}

export function aspectRatio(input: SpecialInput): ConversionResult {
  const parse = (value: number | string) => {
    const raw = String(value).trim();
    const match = /^(\d+(?:\.\d+)?)\s*[:x×/]\s*(\d+(?:\.\d+)?)$/.exec(raw);
    if (!match) throw new Error("Enter an aspect ratio such as 16:9.");
    const width = Number(match[1]);
    const height = Number(match[2]);
    if (!(width > 0) || !(height > 0))
      throw new Error("Aspect-ratio sides must be greater than zero.");
    return { width, height };
  };
  const source = parse(input.value);
  const target = parse(input.to);
  const sourceDecimal = source.width / source.height;
  const targetDecimal = target.width / target.height;
  const scaledWidth = target.height * sourceDecimal;
  return makeResult({
    value: `${target.width}:${target.height}`,
    display: `${input.value} = ${sourceDecimal.toFixed(4)}; ${input.to} = ${targetDecimal.toFixed(4)}`,
    unit: "ratio",
    formula: "aspect ratio = width ÷ height",
    steps: [
      `${input.value} → ${sourceDecimal.toFixed(6)}.`,
      `${input.to} → ${targetDecimal.toFixed(6)}.`,
      `For target height ${target.height}, the matching width is ${scaledWidth.toFixed(3)}.`,
    ],
    assumptions: [
      "Aspect ratios are dimensionless. The comparison does not resize an image.",
    ],
  });
}

const RESOLUTIONS: Record<string, [number, number]> = {
  "480p": [854, 480],
  "720p": [1280, 720],
  "1080p": [1920, 1080],
  "1440p": [2560, 1440],
  "4K UHD": [3840, 2160],
  "8K UHD": [7680, 4320],
  VGA: [640, 480],
  SVGA: [800, 600],
  XGA: [1024, 768],
  QXGA: [2048, 1536],
  "Retina 5K": [5120, 2880],
};

export function resolutionReference(input: SpecialInput): ConversionResult {
  const source = RESOLUTIONS[input.from];
  const target = RESOLUTIONS[input.to];
  if (!source || !target)
    throw new Error("Choose a named resolution reference.");
  const megapixels = (target[0] * target[1]) / 1e6;
  return makeResult({
    value: `${target[0]} × ${target[1]}`,
    display: `${input.to}: ${target[0]} × ${target[1]} (${megapixels.toFixed(2)} MP, ${(target[0] / target[1]).toFixed(4)}:1)`,
    unit: "pixels",
    formula: "resolution reference table",
    steps: [
      `${input.from}: ${source[0]} × ${source[1]}.`,
      `${input.to}: ${target[0]} × ${target[1]}.`,
      `Pixel count: ${target[0] * target[1]} (${megapixels.toFixed(2)} MP).`,
    ],
    assumptions: [
      "Common marketing names are conventions; actual panel resolutions can vary.",
    ],
  });
}

export function printSize(input: SpecialInput): ConversionResult {
  const dpi = contextNumber(input.context, "dpi", 300);
  if (!(dpi > 0)) throw new Error("DPI must be greater than zero.");
  const dimensions = PAPER_SIZES[input.from];
  if (dimensions) {
    const widthIn = convertMeasurement(
      dimensions[0],
      "length",
      "mm",
      "in",
    ).value;
    const heightIn = convertMeasurement(
      dimensions[1],
      "length",
      "mm",
      "in",
    ).value;
    if (input.to === "px") {
      return makeResult({
        value: `${Math.round(widthIn * dpi)} × ${Math.round(heightIn * dpi)}`,
        display: `${Math.round(widthIn * dpi)} × ${Math.round(heightIn * dpi)} px at ${dpi} DPI`,
        unit: "px",
        formula: "pixels = inches × DPI",
        steps: [
          `${input.from}: ${dimensions[0]} × ${dimensions[1]} mm.`,
          `Inches: ${widthIn.toFixed(3)} × ${heightIn.toFixed(3)}.`,
          `At ${dpi} DPI: ${Math.round(widthIn * dpi)} × ${Math.round(heightIn * dpi)} px.`,
        ],
      });
    }
    const convertedWidth = convertMeasurement(
      dimensions[0],
      "length",
      "mm",
      input.to,
      input.format,
    ).value;
    const convertedHeight = convertMeasurement(
      dimensions[1],
      "length",
      "mm",
      input.to,
      input.format,
    ).value;
    return makeResult({
      value: `${convertedWidth} × ${convertedHeight}`,
      display: `${formatConverted(convertedWidth, input.format)} × ${formatConverted(convertedHeight, input.format)} ${input.to}`,
      unit: input.to,
      formula: "paper dimensions",
      steps: [
        `${input.from} = ${dimensions[0]} × ${dimensions[1]} mm.`,
        `Convert both dimensions to ${input.to}.`,
      ],
    });
  }
  const pixels = numberValue(input.value);
  const inches = pixels / dpi;
  return makeResult({
    value: inches,
    display: `${inches.toFixed(3)} in (${(inches * 2.54).toFixed(3)} cm) at ${dpi} DPI`,
    unit: "in",
    formula: "physical size = pixels ÷ DPI",
    steps: [`${pixels} px ÷ ${dpi} DPI = ${inches.toFixed(3)} in.`],
    assumptions: [`Output resolution is ${dpi} DPI.`],
  });
}

export function mach(input: SpecialInput): ConversionResult {
  const speedOfSound = contextNumber(input.context, "speedOfSound", 343);
  if (!(speedOfSound > 0))
    throw new Error("Speed of sound must be greater than zero.");
  const sourceIsMach = input.from.toLowerCase().startsWith("mach");
  if (sourceIsMach) {
    const machValue =
      typeof input.value === "number"
        ? input.value
        : Number(String(input.value).replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(machValue)) throw new Error("Enter a Mach number.");
    const metersPerSecond = machValue * speedOfSound;
    const converted = convertMeasurement(
      metersPerSecond,
      "speed",
      "m/s",
      input.to,
      input.format,
    );
    return makeResult({
      value: converted.value,
      display: converted.display,
      unit: input.to,
      formula: "speed = Mach × speed of sound",
      steps: [
        `Mach ${machValue} × ${speedOfSound} m/s = ${metersPerSecond} m/s.`,
        `Convert to ${input.to}.`,
      ],
      assumptions: [
        `Speed of sound is ${speedOfSound} m/s. It varies with temperature and altitude.`,
      ],
    });
  }
  const metersPerSecond = convertMeasurement(
    numberValue(input.value),
    "speed",
    input.from,
    "m/s",
  ).value;
  const machValue = metersPerSecond / speedOfSound;
  return makeResult({
    value: machValue,
    display: `Mach ${formatConverted(machValue, input.format)}`,
    unit: "Mach",
    formula: "Mach = speed ÷ speed of sound",
    steps: [
      `${input.value} ${input.from} = ${metersPerSecond} m/s.`,
      `${metersPerSecond} ÷ ${speedOfSound} = Mach ${machValue}.`,
    ],
    assumptions: [`Speed of sound is ${speedOfSound} m/s.`],
  });
}

function decimalDegrees(input: string): number {
  const raw = input.trim();
  const numeric = Number(raw);
  if (Number.isFinite(numeric)) return numeric;
  const match =
    /^([+-]?\d+(?:\.\d+)?)[°\s]+(\d+(?:\.\d+)?)?['′\s]*(\d+(?:\.\d+)?)?["″\s]*([NSEW])?$/i.exec(
      raw,
    );
  if (!match) throw new Error(`Cannot read “${raw}” as a coordinate.`);
  const degrees = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  const hemisphere = match[4]?.toUpperCase();
  let value = Math.abs(degrees) + minutes / 60 + seconds / 3600;
  if (degrees < 0 || hemisphere === "S" || hemisphere === "W") value = -value;
  return value;
}

function toDms(value: number): string {
  const hemisphere = value < 0 ? "S/W" : "N/E";
  const absolute = Math.abs(value);
  const degrees = Math.floor(absolute);
  const minutesFloat = (absolute - degrees) * 60;
  const minutes = Math.floor(minutesFloat);
  const seconds = (minutesFloat - minutes) * 60;
  return (
    String(degrees) +
    "\u00b0 " +
    String(minutes) +
    "\u2032 " +
    seconds.toFixed(3) +
    "\u2033 " +
    hemisphere
  );
}

export function coordinate(input: SpecialInput): ConversionResult {
  const raw = String(input.value);
  const parts = raw
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean);
  const values = parts.length
    ? parts.map(decimalDegrees)
    : [decimalDegrees(raw)];
  if (values.some((value) => Math.abs(value) > 180))
    throw new Error("Coordinate values must be between −180 and 180 degrees.");
  const formatted = values.map((value, index) => {
    if (input.to === "decimal") return String(value);
    const label = values.length === 2 ? (index === 0 ? "lat " : "lon ") : "";
    return `${label}${toDms(value)}`;
  });
  const output = formatted.join(", ");
  return makeResult({
    value: output,
    display: output,
    unit: input.to,
    formula: "decimal degrees = degrees + minutes/60 + seconds/3600",
    steps: [
      `Read ${raw} as ${input.from}.`,
      `Convert to ${input.to}: ${output}.`,
    ],
    assumptions: [
      "A pair is interpreted as latitude, longitude. Hemisphere letters determine the sign.",
    ],
    warnings:
      values.length === 1
        ? [
            "A single value has no latitude/longitude context; N/E and S/W are shown together.",
          ]
        : [],
  });
}

export function mapScale(input: SpecialInput): ConversionResult {
  const scale = contextNumber(input.context, "mapScale", 50000);
  if (!(scale > 0)) throw new Error("Map scale must be greater than zero.");
  const value = numberValue(input.value);
  const sourceIsMap = (() => {
    try {
      getUnit("length", input.from);
      return true;
    } catch {
      return false;
    }
  })();
  if (sourceIsMap) {
    const mapMeters = convertMeasurement(
      value,
      "length",
      input.from,
      "m",
    ).value;
    const realMeters = mapMeters * scale;
    const converted = convertMeasurement(
      realMeters,
      "length",
      "m",
      input.to,
      input.format,
    );
    return makeResult({
      value: converted.value,
      display: converted.display,
      unit: input.to,
      formula: "real distance = map distance × scale denominator",
      steps: [
        `Map distance ${value} ${input.from} = ${mapMeters} m on paper.`,
        `× ${scale} = ${realMeters} m in the field.`,
        `Convert to ${input.to}.`,
      ],
      assumptions: [`Scale is 1:${scale}.`],
    });
  }
  const realMeters = convertMeasurement(value, "length", input.from, "m").value;
  const mapMeters = realMeters / scale;
  const converted = convertMeasurement(
    mapMeters,
    "length",
    "m",
    input.to,
    input.format,
  );
  return makeResult({
    value: converted.value,
    display: converted.display,
    unit: input.to,
    formula: "map distance = real distance ÷ scale denominator",
    steps: [
      `Real distance ${value} ${input.from} = ${realMeters} m.`,
      `÷ ${scale} = ${mapMeters} m on the map.`,
      `Convert to ${input.to}.`,
    ],
    assumptions: [`Scale is 1:${scale}.`],
  });
}

export function sizeChart(input: SpecialInput): ConversionResult {
  const chart = contextString(input.context, "chart", "shoe");
  const tables: Record<string, Record<string, number>> = {
    shoe: { "US men": 10, "US women": 11.5, UK: 9.5, EU: 43, CM: 27 },
    clothing: { "US women": 8, "US men": 6, UK: 12, EU: 38, Letter: 0 },
    ring: { US: 8, UK: 0, EU: 18, Diameter: 18.1 },
  };
  const table = tables[chart];
  if (!table)
    throw new Error("Unknown size chart. Use shoe, clothing or ring.");
  if (input.from === "Letter")
    return makeResult({
      value: "M",
      display: "Letter M (approximate)",
      unit: "Letter",
      formula: "letter sizes are ranges, not exact measurements",
      steps: ["Letter clothing sizes cover a range of measurements."],
      warnings: ["Clothing letter sizes vary by brand; check the brand chart."],
    });
  const source = table[input.from];
  const target = table[input.to];
  if (source === undefined || target === undefined)
    throw new Error(
      `Unknown ${chart} size system “${input.from}” or “${input.to}”.`,
    );
  const value = numberValue(input.value);
  const delta = value - source;
  const output = target + delta * (chart === "shoe" ? 1 : 1);
  return makeResult({
    value: output,
    display: `${formatConverted(output, input.format)} ${input.to} (approximate)`,
    unit: input.to,
    formula: "regional size charts are approximate reference mappings",
    steps: [
      `${input.from} ${value} corresponds to the reference row.`,
      `Approximate ${input.to}: ${output}.`,
    ],
    warnings: [
      "Shoe, clothing and ring sizes differ by brand and fit. Use this as a starting point, not a guarantee.",
    ],
    assumptions: [
      `Chart: ${chart}. Sizes are approximate mappings between regional conventions.`,
    ],
  });
}

export function currencyMinor(input: SpecialInput): ConversionResult {
  const exponents: Record<string, number> = {
    USD: 2,
    EUR: 2,
    GBP: 2,
    JPY: 0,
    KRW: 0,
    BHD: 3,
    KWD: 3,
    OMR: 3,
    TND: 3,
    CLP: 0,
    ISK: 0,
    VND: 0,
  };
  const from = input.from.toUpperCase();
  const to = input.to.toUpperCase();
  const fromExponent = exponents[from] ?? 2;
  const toExponent = exponents[to] ?? 2;
  const value = numberValue(input.value);
  const fromMinor = value * 10 ** fromExponent;
  return makeResult({
    value: fromMinor,
    display: `${formatConverted(value, input.format)} ${from} = ${formatConverted(fromMinor, input.format)} minor units; 1 ${to} = ${10 ** toExponent} minor units`,
    unit: `${to} minor units`,
    formula: "minor units = major amount × 10^exponent",
    steps: [
      `${from} has exponent ${fromExponent}; ${value} × 10^${fromExponent} = ${fromMinor}.`,
      `${to} has exponent ${toExponent} (${10 ** toExponent} minor units per major unit).`,
    ],
    assumptions: [
      "ISO 4217 exponents are listed for common currencies; a default of 2 is used for unlisted codes. No exchange rate is applied.",
    ],
  });
}

export function currencyFormat(input: SpecialInput): ConversionResult {
  const locale = contextString(input.context, "locale", "en-US");
  const value = numberValue(input.value);
  const formatted = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: input.to.toUpperCase(),
  }).format(value);
  return makeResult({
    value: formatted,
    display: formatted,
    unit: input.to.toUpperCase(),
    formula: "Intl.NumberFormat(locale, { style: 'currency', currency })",
    steps: [
      `Amount: ${value} ${input.from.toUpperCase()}.`,
      `Formatted for ${locale}: ${formatted}.`,
    ],
    assumptions: [
      "Formatting does not convert purchasing power or exchange rates; it only changes presentation.",
    ],
  });
}
