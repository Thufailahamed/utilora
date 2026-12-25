/** Shared conversion primitives used by converter tools and the website. */
import { Rational } from "./rational.ts";
import {
  getQuantity,
  getUnit,
  type QuantityDefinition,
  type UnitDefinition,
} from "./units.ts";

export type ConversionFormatOptions = {
  precision?: number;
  significantFigures?: number;
  notation?: "auto" | "decimal" | "scientific";
  locale?: string;
  includeTable?: boolean;
  includeAlternatives?: boolean;
  maxTableRows?: number;
};

export type ConversionRow = {
  input: number;
  output: number;
  display: string;
};

export type ConversionAlternative = {
  unit: string;
  label: string;
  value: number;
  display: string;
};

export type MeasurementConversion = {
  value: number;
  exact: string;
  display: string;
  unit: string;
  unitLabel: string;
  formula: string;
  steps: string[];
  assumptions: string[];
  warnings: string[];
  alternatives: ConversionAlternative[];
  table: ConversionRow[];
};

export type ConversionResult = {
  value: number | string;
  display: string;
  unit: string;
  formula: string;
  steps: string[];
  assumptions: string[];
  warnings: string[];
  alternatives: ConversionAlternative[];
  table: ConversionRow[];
};

function requireFinite(value: number, label = "Value"): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error(`${label} must be a finite number.`);
  return value;
}

function boundedInteger(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
  label: string,
): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`${label} must be a whole number from ${min} to ${max}.`);
  return value;
}

export function formatConverted(
  value: number,
  options: ConversionFormatOptions = {},
): string {
  if (!Number.isFinite(value)) return String(value);
  const locale = options.locale ?? "en-US";
  const significant = boundedInteger(
    options.significantFigures,
    12,
    1,
    15,
    "Significant figures",
  );
  const places = boundedInteger(options.precision, 6, 0, 15, "Precision");
  const notation =
    options.notation === "scientific" ||
    (options.notation === "auto" &&
      value !== 0 &&
      (Math.abs(value) >= 1e15 || Math.abs(value) < 1e-6))
      ? "scientific"
      : "decimal";
  try {
    if (notation === "scientific")
      return new Intl.NumberFormat(locale, {
        notation: "scientific",
        maximumSignificantDigits: significant,
      }).format(value);
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: places,
      maximumSignificantDigits: significant,
      useGrouping: true,
    }).format(value);
  } catch {
    return value.toPrecision(significant);
  }
}

function exactText(value: Rational, places: number): string {
  return value.toDecimal(places);
}

function factorText(unitDefinition: UnitDefinition): string {
  return Rational.from(unitDefinition.factor).toExactString(20);
}

function offsetText(unitDefinition: UnitDefinition): string | null {
  return unitDefinition.offset === undefined
    ? null
    : Rational.from(unitDefinition.offset).toExactString(20);
}

function usesNumericPath(source: UnitDefinition, target: UnitDefinition) {
  return Boolean(
    source.toBase || target.fromBase || source.reciprocal || target.reciprocal,
  );
}

function convertToBaseNumeric(value: number, source: UnitDefinition): number {
  if (source.toBase) return source.toBase(value);
  if (source.reciprocal)
    return 1 / (value * Rational.from(source.factor).toNumber());
  const base = value * Rational.from(source.factor).toNumber();
  return source.offset === undefined
    ? base
    : base + Rational.from(source.offset).toNumber();
}

function convertFromBaseNumeric(value: number, target: UnitDefinition): number {
  if (target.fromBase) return target.fromBase(value);
  if (target.reciprocal)
    return 1 / (value * Rational.from(target.factor).toNumber());
  const shifted =
    target.offset === undefined
      ? value
      : value - Rational.from(target.offset).toNumber();
  return shifted / Rational.from(target.factor).toNumber();
}

function convertToBase(value: Rational, source: UnitDefinition): Rational {
  if (source.toBase || source.reciprocal)
    return Rational.from(convertToBaseNumeric(value.toNumber(), source));
  const base = value.multiply(source.factor);
  return source.offset === undefined ? base : base.add(source.offset);
}

function convertFromBase(value: Rational, target: UnitDefinition): Rational {
  if (target.fromBase || target.reciprocal)
    return Rational.from(convertFromBaseNumeric(value.toNumber(), target));
  const shifted =
    target.offset === undefined ? value : value.subtract(target.offset);
  return shifted.divide(target.factor);
}

function conversionFormula(
  source: UnitDefinition,
  target: UnitDefinition,
): string {
  const sourceOffset = offsetText(source);
  const targetOffset = offsetText(target);
  if (sourceOffset || targetOffset)
    return `${target.symbol} = (${source.symbol} × ${factorText(source)}${sourceOffset ? ` + ${sourceOffset}` : ""}${targetOffset ? ` − ${targetOffset}` : ""}) ÷ ${factorText(target)}`;
  return `${target.symbol} = ${source.symbol} × ${factorText(source)} ÷ ${factorText(target)}`;
}

export function convertMeasurement(
  value: number,
  quantityId: string,
  from: string,
  to: string,
  options: ConversionFormatOptions = {},
): MeasurementConversion {
  requireFinite(value);
  const quantity: QuantityDefinition = getQuantity(quantityId);
  const source = getUnit(quantityId, from);
  const target = getUnit(quantityId, to);
  const input = Rational.from(value);
  const base = convertToBase(input, source);
  if (quantityId === "temperature" && base.compare(0) < 0)
    throw new Error("Temperature is below absolute zero (0 K).");
  const output = convertFromBase(base, target);
  const places = boundedInteger(options.precision, 10, 0, 18, "Precision");
  const exact = exactText(output, places);
  const numeric = output.toNumber();
  if (!Number.isFinite(numeric))
    throw new Error("The converted value is outside the supported range.");
  const display = formatConverted(numeric, options);
  const sourceOffset = offsetText(source);
  const targetOffset = offsetText(target);
  const numericPath = usesNumericPath(source, target);

  const steps = [
    `Start with ${value} ${source.symbol}.`,
    numericPath
      ? `Convert to the shared base representation (${quantity.baseUnit}): ${value} ${source.symbol} → ${exactText(base, 12)} ${quantity.baseUnit}.`
      : sourceOffset
        ? `Convert to the base unit (${quantity.baseUnit}): ${value} × ${factorText(source)} + ${sourceOffset} = ${exactText(base, 12)} ${quantity.baseUnit}.`
        : `Convert to the base unit (${quantity.baseUnit}): ${value} × ${factorText(source)} = ${exactText(base, 12)} ${quantity.baseUnit}.`,
    numericPath
      ? `Convert from the shared base representation: ${exactText(base, 12)} ${quantity.baseUnit} → ${exact} ${target.symbol}.`
      : targetOffset
        ? `Convert from the base unit: (${exactText(base, 12)} − ${targetOffset}) ÷ ${factorText(target)} = ${exact} ${target.symbol}.`
        : `Convert from the base unit: ${exactText(base, 12)} ÷ ${factorText(target)} = ${exact} ${target.symbol}.`,
  ];

  const warnings: string[] = [];
  if (source.approximate)
    warnings.push(`${source.label} uses an approximate factor.`);
  if (numericPath)
    warnings.push(
      "This conversion uses a reciprocal or custom unit function; the displayed value is rounded double precision.",
    );
  if (target.approximate)
    warnings.push(`${target.label} uses an approximate factor.`);
  if (quantityId === "data_storage")
    warnings.push(
      "Decimal (kB) and binary (KiB) prefixes are different: 1 kB = 1000 B, 1 KiB = 1024 B.",
    );
  if (quantityId === "volume")
    warnings.push(
      "US and imperial gallons, pints and fluid ounces are not the same size.",
    );

  const alternatives: ConversionAlternative[] =
    options.includeAlternatives === false
      ? []
      : quantity.units
          .filter((item) => item.id !== target.id)
          .slice(0, 5)
          .map((item) => {
            const converted = convertFromBase(base, item);
            const number = converted.toNumber();
            return {
              unit: item.id,
              label: item.label,
              value: number,
              display: `${formatConverted(number, options)} ${item.symbol}`,
            };
          });

  const tableValues = [1, 2, 5, 10, 50, 100].slice(
    0,
    boundedInteger(options.maxTableRows, 5, 0, 20, "Table rows"),
  );
  const table: ConversionRow[] =
    options.includeTable === false
      ? []
      : tableValues.map((rowValue) => {
          const rowBase = convertToBase(Rational.from(rowValue), source);
          const rowOutput = convertFromBase(rowBase, target).toNumber();
          return {
            input: rowValue,
            output: rowOutput,
            display: `${formatConverted(rowValue, options)} ${source.symbol} = ${formatConverted(rowOutput, options)} ${target.symbol}`,
          };
        });

  return {
    value: numeric,
    exact,
    display: `${display} ${target.symbol}`,
    unit: target.id,
    unitLabel: target.label,
    formula: conversionFormula(source, target),
    steps,
    assumptions: [...quantity.assumptions],
    warnings,
    alternatives,
    table,
  };
}

export function toConversionResult(
  conversion: MeasurementConversion,
): ConversionResult {
  return {
    value: conversion.value,
    display: conversion.display,
    unit: conversion.unit,
    formula: conversion.formula,
    steps: conversion.steps,
    assumptions: conversion.assumptions,
    warnings: conversion.warnings,
    alternatives: conversion.alternatives,
    table: conversion.table,
  };
}
