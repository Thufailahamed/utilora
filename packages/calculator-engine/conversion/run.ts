/** Executes one conversion capability against the shared unit registry. */
import {
  CONVERSION_CAPABILITIES,
  getCapability,
  type ConversionCapability,
} from "./capabilities.ts";
import {
  convertMeasurement,
  toConversionResult,
  type ConversionFormatOptions,
  type ConversionResult,
} from "./core.ts";
import { QUANTITY_BY_ID } from "./units.ts";
import { currencyConversion } from "./currency.ts";
import * as special from "./specials.ts";

export type ConversionRequest = {
  capability: string;
  value: number | string;
  from?: string;
  to?: string;
  precision?: number;
  significantFigures?: number;
  notation?: "auto" | "decimal" | "scientific";
  locale?: string;
  context?: Record<string, unknown>;
  signal?: AbortSignal;
};

type SpecialFunction = (
  input: special.SpecialInput,
) => ConversionResult | Promise<ConversionResult>;

const SPECIAL_CONVERTERS: Record<string, SpecialFunction> = {
  wavelength_frequency: special.wavelengthFrequency,
  photon_energy: special.photonEnergy,
  wave_number: special.waveNumberConversion,
  dbm_power: special.dbmPower,
  material_density: special.materialDensity,
  ingredient_mass: special.ingredientMass,
  oven_temperature: special.ovenTemperature,
  recipe_scale: special.recipeScale,
  number_base: special.numberBase,
  integer_representation: special.integerRepresentation,
  ieee754: special.ieee754,
  timestamp: special.timestamp,
  paper_size: special.paperSize,
  locale_format: special.localeFormat,
  time_zone: special.timeZone,
  gas_volume: special.gasVolume,
  amount_mass: special.amountMass,
  pixel_size: special.pixelSize,
  css_units: special.cssUnits,
  aspect_ratio: special.aspectRatio,
  resolution_reference: special.resolutionReference,
  print_size: special.printSize,
  mach: special.mach,
  coordinate: special.coordinate,
  map_scale: special.mapScale,
  size_chart: special.sizeChart,
  currency: currencyConversion,
  currency_minor: special.currencyMinor,
  currency_format: special.currencyFormat,
};

export const SPECIAL_CONVERTER_IDS: readonly string[] =
  Object.keys(SPECIAL_CONVERTERS).sort();

export function isSpecialConverter(id: string): boolean {
  return id in SPECIAL_CONVERTERS;
}

/** Best published capability for a legacy unit pair with no capability id. */
export function inferCapabilityForUnits(
  from: string | undefined,
  to: string | undefined,
  toolId?: string,
): string | undefined {
  if (!from || !to) return undefined;
  const candidates = toolId
    ? CONVERSION_CAPABILITIES.filter((item) => item.toolId === toolId)
    : CONVERSION_CAPABILITIES;
  for (const capability of candidates) {
    if (!QUANTITY_BY_ID.has(capability.converter)) continue;
    const quantity = QUANTITY_BY_ID.get(capability.converter)!;
    if (
      quantity.units.some((unit) => unit.id === from) &&
      quantity.units.some((unit) => unit.id === to)
    )
      return capability.id;
  }
  return undefined;
}

function parseCompoundValue(value: number | string, quantity: string): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Value must be finite.");
    return value;
  }
  const raw = value.trim();
  if (!raw) throw new Error("Enter a value.");
  if (quantity === "length") {
    const compound =
      /^([+-]?\d+(?:\.\d+)?)\s*(?:ft|foot|feet|')\s*(?:(\d+(?:\.\d+)?)\s*(?:in|inch|inches|")?)?$/i.exec(
        raw,
      );
    if (compound) {
      const feet = Number(compound[1]);
      const inches = Number(compound[2] ?? 0);
      if (inches >= 12)
        throw new Error("Inches in a feet-and-inches value must be below 12.");
      return feet * 0.3048 + inches * 0.0254;
    }
  }
  const numeric = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(numeric))
    throw new Error(`“${value}” is not a number. Use a numeric value.`);
  return numeric;
}

function formatOptions(request: ConversionRequest): ConversionFormatOptions {
  return {
    ...(request.precision === undefined
      ? {}
      : { precision: request.precision }),
    ...(request.significantFigures === undefined
      ? {}
      : { significantFigures: request.significantFigures }),
    ...(request.notation === undefined ? {} : { notation: request.notation }),
    ...(request.locale === undefined ? {} : { locale: request.locale }),
    includeTable: true,
    includeAlternatives: true,
  };
}

function resolveCapability(request: ConversionRequest): ConversionCapability {
  return getCapability(request.capability);
}

export async function runConversion(
  request: ConversionRequest,
): Promise<ConversionResult> {
  const capability = resolveCapability(request);
  const from = request.from ?? capability.from;
  const to = request.to ?? capability.to;
  if (!from || !to)
    throw new Error("Both a source and target unit are required.");
  const format = formatOptions(request);
  const context = request.context ?? {};
  if (QUANTITY_BY_ID.has(capability.converter)) {
    const numeric = parseCompoundValue(request.value, capability.converter);
    return toConversionResult(
      convertMeasurement(numeric, capability.converter, from, to, format),
    );
  }
  const converter = SPECIAL_CONVERTERS[capability.converter];
  if (!converter)
    throw new Error(
      `The conversion function “${capability.converter}” is not implemented.`,
    );
  const result = await converter({
    value: request.value,
    from,
    to,
    context,
    format,
    ...(request.signal ? { signal: request.signal } : {}),
  } as special.SpecialInput);
  return result;
}

/** All converter functions that the Phase 7 catalog references. */
export function referencedConverterIds(): string[] {
  return [
    ...new Set([...QUANTITY_BY_ID.keys(), ...SPECIAL_CONVERTER_IDS]),
  ].sort();
}
