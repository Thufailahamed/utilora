/** Universal conversion helpers: natural language, multi-unit, batch and tables. */
import {
  CONVERSION_CAPABILITIES,
  getCapability,
  type ConversionCapability,
} from "./capabilities.ts";
import {
  convertMeasurement,
  type ConversionFormatOptions,
  type ConversionResult,
} from "./core.ts";
import { exampleForCapability } from "./examples.ts";
import { runConversion, type ConversionRequest } from "./run.ts";
import { QUANTITIES, findUnitByAlias, getQuantity, getUnit } from "./units.ts";

const MAX_BATCH_ROWS = 500;
const MAX_TABLE_ROWS = 500;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[°º]/g, " ")
    .replace(/[²]/g, "2")
    .replace(/[³]/g, "3")
    .replace(/[µμ]/g, "u")
    .replace(/\s+/g, " ")
    .trim();
}

function findUnitInText(
  text: string,
): { quantity: string; unit: string } | null {
  const haystack = ` ${normalize(text)} `;
  let best: { quantity: string; unit: string; length: number } | null = null;
  for (const quantity of QUANTITIES) {
    for (const unit of quantity.units) {
      const names = [unit.id, unit.symbol, unit.label, ...unit.aliases].map(
        normalize,
      );
      for (const name of names) {
        if (!name || name.length < 1) continue;
        const padded = ` ${name} `;
        if (!haystack.includes(padded)) continue;
        if (!best || name.length > best.length)
          best = { quantity: quantity.id, unit: unit.id, length: name.length };
      }
    }
  }
  return best ? { quantity: best.quantity, unit: best.unit } : null;
}

function capabilityForQuantity(quantity: string): ConversionCapability {
  const preferred =
    CONVERSION_CAPABILITIES.find(
      (item) => item.converter === quantity && item.group === "A",
    ) ?? CONVERSION_CAPABILITIES.find((item) => item.converter === quantity);
  if (!preferred)
    throw new Error(`No published capability handles ${quantity}.`);
  return preferred;
}

function numericPrefix(text: string): { value: number | string; rest: string } {
  const compound =
    /^([+-]?\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')\s*(?:(\d+(?:\.\d+)?)\s*(?:in|inch|inches|")?)?\s*(.*)$/i.exec(
      text.trim(),
    );
  if (compound) {
    const feet = compound[1];
    const inches = compound[2];
    return {
      value: `${feet} feet${inches ? ` ${inches} inches` : ""}`,
      rest: compound[3] ?? "",
    };
  }
  const match = /^([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*(.*)$/.exec(
    text.trim(),
  );
  if (!match) return { value: 1, rest: text.trim() };
  return { value: Number(match[1]), rest: match[2] ?? "" };
}

function splitConversion(query: string): [string, string] | null {
  const to = /^(.+?)\s+(?:to|into|as)\s+(.+)$/i.exec(query.trim());
  if (to) return [to[1]!.trim(), to[2]!.trim()];
  const inMatch = /^(.+?)\s+in\s+(.+)$/i.exec(query.trim());
  if (inMatch) return [inMatch[1]!.trim(), inMatch[2]!.trim()];
  return null;
}

/** Deterministic parser for expressions such as “100 cm to inches”. */
export function parseConversionQuery(query: string): ConversionRequest {
  const raw = query.trim();
  if (!raw) throw new Error("Enter a conversion such as 100 cm to inches.");
  if (raw.length > 500)
    throw new Error("Conversion text is too long (maximum 500 characters).");

  const ingredient =
    /^([+-]?\d+(?:\.\d+)?)\s*(cups?|tablespoons?|tbsp|teaspoons?|tsp)\s+(?:of\s+)?([a-z][a-z ]{1,30}?)\s+(?:to|in)\s+(grams?|g|kilograms?|kg|ounces?|oz|milliliters?|ml)\b/i.exec(
      raw,
    );
  if (ingredient) {
    const source = /cup/i.test(ingredient[2]!) ? "cupUS" : "tbspUS";
    const target = /gram|^g$/i.test(ingredient[4]!)
      ? "g"
      : /kg|kilogram/i.test(ingredient[4]!)
        ? "kg"
        : /ounce|oz/i.test(ingredient[4]!)
          ? "oz"
          : "mL";
    return {
      capability: "g_ingredient_volume_to_weight",
      value: Number(ingredient[1]),
      from: source,
      to: target,
      context: { ingredient: ingredient[3]!.trim().toLowerCase() },
    };
  }

  const reverseIngredient =
    /^([+-]?\d+(?:\.\d+)?)\s*(grams?|g)\s+(?:of\s+)?([a-z][a-z ]{1,30}?)\s+(?:to|in)\s+(cups?|tablespoons?|tbsp|teaspoons?|tsp)\b/i.exec(
      raw,
    );
  if (reverseIngredient) {
    const target = /cup/i.test(reverseIngredient[4]!) ? "cupUS" : "tbspUS";
    return {
      capability: "g_ingredient_volume_to_weight",
      value: Number(reverseIngredient[1]),
      from: "g",
      to: target,
      context: { ingredient: reverseIngredient[3]!.trim().toLowerCase() },
    };
  }

  const base =
    /^([0-9a-z]+(?:\.[0-9a-z]+)?)\s+(binary|decimal|octal|hex(?:adecimal)?|base\d+)\s+(?:to|in)\s+(binary|decimal|octal|hex(?:adecimal)?|base\d+)$/i.exec(
      raw,
    );
  if (base) {
    const baseFrom = (name: string) => {
      const value = name.toLowerCase();
      if (value === "binary") return 2;
      if (value === "octal") return 8;
      if (value === "decimal") return 10;
      if (value.startsWith("hex")) return 16;
      const parsed = Number(value.slice(4));
      if (!Number.isInteger(parsed) || parsed < 2 || parsed > 36)
        throw new Error("Custom base must be between 2 and 36.");
      return parsed;
    };
    return {
      capability: "f_universal_number_base",
      value: base[1]!,
      from: "binary",
      to: "decimal",
      context: { fromBase: baseFrom(base[2]!), toBase: baseFrom(base[3]!) },
    };
  }

  const timestamp =
    /^(.+?)\s+(unix|unix_ms|iso|timestamp)\s+(?:to|in)\s+(unix|unix_ms|iso|date|time|rfc2822)$/i.exec(
      raw,
    );
  if (timestamp) {
    return {
      capability: /iso/i.test(timestamp[2]!)
        ? "f_iso_8601"
        : "f_unix_timestamps",
      value: timestamp[1]!.trim(),
      from: timestamp[2]!.toLowerCase(),
      to: timestamp[3]!.toLowerCase(),
    };
  }

  const parts = splitConversion(raw);
  if (!parts) {
    const singleUnit = findUnitInText(raw);
    if (singleUnit)
      throw new Error(
        `Found ${singleUnit.unit}, but a conversion needs a source and target, for example “100 ${singleUnit.unit} to ${getQuantity(singleUnit.quantity).units[0]!.id}”.`,
      );
    throw new Error(
      "Use a form such as “100 cm to inches” or “25 Celsius to Fahrenheit”.",
    );
  }
  const [left, right] = parts;
  const parsed = numericPrefix(left);
  let source = findUnitInText(parsed.rest) ?? findUnitInText(left);
  const target = findUnitInText(right);
  if (
    typeof parsed.value === "string" &&
    /feet/i.test(parsed.value) &&
    source?.quantity === "length"
  )
    source = { quantity: "length", unit: "ft" };
  if (!source || !target)
    throw new Error(
      "I could not identify both units. Try a form such as “100 cm to inches” or “1 acre to square meters”.",
    );
  if (source.quantity !== target.quantity)
    throw new Error(
      `“${source.unit}” is a ${getQuantity(source.quantity).name.toLowerCase()} unit and “${target.unit}” is a ${getQuantity(target.quantity).name.toLowerCase()} unit; they are not compatible.`,
    );
  const capability = capabilityForQuantity(source.quantity);
  return {
    capability: capability.id,
    value: parsed.value,
    from: source.unit,
    to: target.unit,
  };
}

export function convertMultiple(
  value: number,
  from: string,
  targets: string[],
  format: ConversionFormatOptions = {},
): ConversionResult {
  if (!Number.isFinite(value)) throw new Error("Value must be finite.");
  if (targets.length === 0) throw new Error("Choose at least one target unit.");
  if (targets.length > 20) throw new Error("Choose at most 20 target units.");
  const source = findUnitByAlias(from);
  if (!source) throw new Error(`Unknown source unit “${from}”.`);
  const converted = targets.map((target) => {
    const result = convertMeasurement(
      value,
      source.quantity.id,
      source.unit.id,
      target,
      format,
    );
    return {
      unit: target,
      label: getUnit(source.quantity.id, target).label,
      value: result.value,
      display: result.display,
    };
  });
  return {
    value: converted[0]!.value,
    display: converted.map((item) => item.display).join("; "),
    unit: targets.join(", "),
    formula: `${source.unit.symbol} → ${targets.join(", ")}`,
    steps: converted.map(
      (item, index) =>
        `${index + 1}. ${value} ${source.unit.symbol} = ${item.display}`,
    ),
    assumptions: [...source.quantity.assumptions],
    warnings: [],
    alternatives: converted,
    table: [],
  };
}

export type BatchConversionResult = {
  rows: { input: number; output: number; display: string }[];
  count: number;
  csv: string;
  failed: { row: number; value: string; error: string }[];
};

export async function batchConvert(input: {
  capability: string;
  values: string;
  from?: string;
  to?: string;
  context?: Record<string, unknown>;
  format?: ConversionFormatOptions;
}): Promise<BatchConversionResult> {
  const capability = getCapability(input.capability);
  const values = input.values
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (values.length === 0) throw new Error("Enter at least one value.");
  if (values.length > MAX_BATCH_ROWS)
    throw new Error(`Batch conversion is limited to ${MAX_BATCH_ROWS} values.`);
  const rows: BatchConversionResult["rows"] = [];
  const failed: BatchConversionResult["failed"] = [];
  for (const [index, raw] of values.entries()) {
    const numeric = Number(raw);
    if (!Number.isFinite(numeric)) {
      failed.push({
        row: index + 1,
        value: raw,
        error: "Not a finite number.",
      });
      continue;
    }
    try {
      const result = await runConversion({
        capability: capability.id,
        value: numeric,
        ...(input.from ? { from: input.from } : {}),
        ...(input.to ? { to: input.to } : {}),
        ...(input.context ? { context: input.context } : {}),
        ...(input.format ?? {}),
      });
      if (typeof result.value !== "number")
        throw new Error(
          "The selected conversion does not return a numeric value.",
        );
      rows.push({
        input: numeric,
        output: result.value,
        display: result.display,
      });
    } catch (cause) {
      failed.push({
        row: index + 1,
        value: raw,
        error: cause instanceof Error ? cause.message : "Conversion failed.",
      });
    }
  }
  const escape = (value: string) => {
    const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
    return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  const csv = [
    "input,output,display",
    ...rows.map((row) => `${row.input},${row.output},${escape(row.display)}`),
  ].join("\n");
  return { rows, count: rows.length, csv, failed };
}

export type ConversionTableResult = {
  rows: { input: number; output: number; display: string }[];
  count: number;
  csv: string;
};

export async function conversionTable(input: {
  capability: string;
  start: number;
  end: number;
  step: number;
  from?: string;
  to?: string;
  context?: Record<string, unknown>;
  format?: ConversionFormatOptions;
}): Promise<ConversionTableResult> {
  if (
    !Number.isFinite(input.start) ||
    !Number.isFinite(input.end) ||
    !Number.isFinite(input.step)
  )
    throw new Error("Start, end and step must be finite numbers.");
  if (input.step === 0) throw new Error("Step must not be zero.");
  if (Math.sign(input.end - input.start) !== Math.sign(input.step))
    throw new Error("Step must move from start toward end.");
  const count = Math.floor((input.end - input.start) / input.step) + 1;
  if (count < 1 || count > MAX_TABLE_ROWS)
    throw new Error(
      `A conversion table may contain 1 to ${MAX_TABLE_ROWS} rows.`,
    );
  const capability = getCapability(input.capability);
  const rows: ConversionTableResult["rows"] = [];
  for (let index = 0; index < count; index++) {
    const value = input.start + index * input.step;
    const result = await runConversion({
      capability: capability.id,
      value,
      ...(input.from ? { from: input.from } : {}),
      ...(input.to ? { to: input.to } : {}),
      ...(input.context ? { context: input.context } : {}),
      ...(input.format ?? {}),
    });
    if (typeof result.value !== "number")
      throw new Error(
        "The selected conversion does not return numeric values.",
      );
    rows.push({ input: value, output: result.value, display: result.display });
  }
  const csv = [
    "input,output,display",
    ...rows.map(
      (row) =>
        `${row.input},${row.output},"${row.display.replaceAll('"', '""')}"`,
    ),
  ].join("\n");
  return { rows, count: rows.length, csv };
}

export type UnitRegistryResult = {
  mode: "list" | "define" | "factor";
  quantity?: string;
  unit?: string;
  units?: { id: string; label: string; symbol: string; system: string }[];
  definition?: {
    id: string;
    quantity: string;
    label: string;
    symbol: string;
    factor: string;
    offset: string | null;
    system: string;
    aliases: string[];
    approximate: boolean;
    note?: string;
  };
  factor?: string;
};

export function unitRegistry(input: {
  mode: "list" | "define" | "factor";
  quantity?: string;
  unit?: string;
}): UnitRegistryResult {
  if (input.mode === "list") {
    if (input.quantity) {
      const quantity = getQuantity(input.quantity);
      return {
        mode: input.mode,
        quantity: quantity.id,
        units: quantity.units.map((item) => ({
          id: item.id,
          label: item.label,
          symbol: item.symbol,
          system: item.system,
        })),
      };
    }
    return {
      mode: input.mode,
      units: QUANTITIES.flatMap((quantity) =>
        quantity.units.map((item) => ({
          id: item.id,
          label: item.label,
          symbol: item.symbol,
          system: item.system,
        })),
      ),
    };
  }
  if (!input.quantity || !input.unit)
    throw new Error("Choose a quantity and unit.");
  const quantity = getQuantity(input.quantity);
  const unit = getUnit(input.quantity, input.unit);
  const factor = String(unit.factor);
  const offset = unit.offset === undefined ? null : String(unit.offset);
  if (input.mode === "factor")
    return {
      mode: input.mode,
      quantity: quantity.id,
      unit: unit.id,
      factor,
      definition: undefined,
    };
  return {
    mode: input.mode,
    quantity: quantity.id,
    unit: unit.id,
    definition: {
      id: unit.id,
      quantity: quantity.id,
      label: unit.label,
      symbol: unit.symbol,
      factor,
      offset,
      system: unit.system,
      aliases: [...unit.aliases],
      approximate: unit.approximate ?? false,
      ...(unit.note ? { note: unit.note } : {}),
    },
  };
}

export function defaultRequestForCapability(id: string): ConversionRequest {
  const capability = getCapability(id);
  return exampleForCapability(capability);
}
