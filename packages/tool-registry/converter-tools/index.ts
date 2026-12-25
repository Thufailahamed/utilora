/** Phase 7 converter tools, all backed by the shared conversion engine. */
import { z } from "../zod-setup.ts";
import {
  CONVERTER_GROUPS,
  batchConvert,
  conversionTable,
  convertMultiple,
  parseConversionQuery,
  runConversion,
  unitRegistry,
} from "@utilora/calculator-engine/conversion";
import {
  categoryConverterTool,
  converterContextSchema,
  converterOutputSchema,
  type ConverterDefineFn,
} from "./shared.ts";

const precision = z.number().int().min(0).max(15).default(6);
const locale = z.string().min(2).max(40).default("en-US");
const notation = z.enum(["auto", "decimal", "scientific"]).default("auto");

const batchOutput = z.object({
  rows: z
    .array(
      z.object({
        input: z.number().finite(),
        output: z.number().finite(),
        display: z.string(),
      }),
    )
    .max(500),
  count: z.number().int().nonnegative().max(500),
  csv: z.string().max(200_000),
  failed: z
    .array(
      z.object({
        row: z.number().int().positive(),
        value: z.string(),
        error: z.string(),
      }),
    )
    .max(500),
});

const tableOutput = z.object({
  rows: z
    .array(
      z.object({
        input: z.number().finite(),
        output: z.number().finite(),
        display: z.string(),
      }),
    )
    .max(500),
  count: z.number().int().nonnegative().max(500),
  csv: z.string().max(200_000),
});

const registryOutput = z.object({
  mode: z.enum(["list", "define", "factor"]),
  quantity: z.string().optional(),
  unit: z.string().optional(),
  units: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        symbol: z.string(),
        system: z.string(),
      }),
    )
    .optional(),
  definition: z
    .object({
      id: z.string(),
      quantity: z.string(),
      label: z.string(),
      symbol: z.string(),
      factor: z.string(),
      offset: z.string().nullable(),
      system: z.string(),
      aliases: z.array(z.string()),
      approximate: z.boolean(),
      note: z.string().optional(),
    })
    .optional(),
  factor: z.string().optional(),
});

export function createConverterTools({
  define,
}: {
  define: ConverterDefineFn;
}) {
  const categoryTools = CONVERTER_GROUPS.map((group) =>
    categoryConverterTool(define, group),
  );

  return [
    ...categoryTools,
    define({
      id: "convert_units",
      name: "Universal conversion",
      slug: "convert",
      category: "converters" as const,
      description:
        "Convert units from a plain-language expression such as “100 cm to inches” or “3 cups of flour to grams”.",
      topics: ["universal"],
      input: z.object({
        query: z.string().min(1).max(500),
        precision,
        notation,
        locale,
      }),
      output: converterOutputSchema,
      example: {
        query: "100 cm to inches",
        precision: 6,
        notation: "auto",
        locale: "en-US",
      },
      fields: [
        { key: "query", label: "Conversion", kind: "text" },
        { key: "precision", label: "Decimal places", kind: "number" },
        {
          key: "notation",
          label: "Number notation",
          kind: "select",
          options: ["auto", "decimal", "scientific"],
        },
        { key: "locale", label: "Number locale", kind: "text" },
      ],
      execute: async (input, ctx) => {
        const request = parseConversionQuery(input.query);
        return converterOutputSchema.parse(
          await runConversion({
            ...request,
            precision: input.precision,
            notation: input.notation,
            locale: input.locale,
            signal: ctx.signal,
          }),
        );
      },
    }),
    define({
      id: "convert_multiple_units",
      name: "Multi-unit converter",
      slug: "multiple",
      category: "converters" as const,
      description: "Convert one value into several compatible units at once.",
      topics: ["universal"],
      input: z.object({
        value: z.number().finite(),
        from: z.string().min(1).max(80),
        targets: z.string().min(1).max(500),
        precision,
        locale,
      }),
      output: converterOutputSchema,
      example: {
        value: 1,
        from: "km",
        targets: "m,mi,ft",
        precision: 6,
        locale: "en-US",
      },
      fields: [
        { key: "value", label: "Value", kind: "number" },
        { key: "from", label: "From unit", kind: "text" },
        {
          key: "targets",
          label: "Target units (comma-separated)",
          kind: "text",
        },
        { key: "precision", label: "Decimal places", kind: "number" },
        { key: "locale", label: "Number locale", kind: "text" },
      ],
      execute: async (input) =>
        converterOutputSchema.parse(
          convertMultiple(
            input.value,
            input.from,
            input.targets
              .split(/[,;]+/)
              .map((item) => item.trim())
              .filter(Boolean),
            { precision: input.precision, locale: input.locale },
          ),
        ),
    }),
    define({
      id: "batch_convert_units",
      name: "Batch unit converter",
      slug: "batch",
      category: "converters" as const,
      description:
        "Convert a list of values with one capability and export the results as CSV.",
      topics: ["universal"],
      input: z.object({
        capability: z.string().min(1).max(80),
        values: z.string().min(1).max(20_000),
        from: z.string().max(80).optional(),
        to: z.string().max(80).optional(),
        context: converterContextSchema,
        precision,
      }),
      output: batchOutput,
      example: {
        capability: "a_length",
        values: "1\n2\n5\n10",
        from: "km",
        to: "mi",
        precision: 6,
      },
      fields: [
        { key: "capability", label: "Conversion capability", kind: "text" },
        {
          key: "values",
          label: "Values (one per line or comma-separated)",
          kind: "text",
        },
        { key: "from", label: "From unit", kind: "text" },
        { key: "to", label: "To unit", kind: "text" },
        { key: "precision", label: "Decimal places", kind: "number" },
      ],
      execute: async (input) =>
        batchConvert({
          capability: input.capability,
          values: input.values,
          ...(input.from ? { from: input.from } : {}),
          ...(input.to ? { to: input.to } : {}),
          ...(input.context ? { context: input.context } : {}),
          format: { precision: input.precision },
        }),
    }),
    define({
      id: "conversion_table",
      name: "Conversion table generator",
      slug: "table",
      category: "converters" as const,
      description:
        "Generate a conversion table for a numeric range and export it as CSV.",
      topics: ["universal"],
      input: z.object({
        capability: z.string().min(1).max(80),
        start: z.number().finite(),
        end: z.number().finite(),
        step: z.number().finite(),
        from: z.string().max(80).optional(),
        to: z.string().max(80).optional(),
        context: converterContextSchema,
        precision,
      }),
      output: tableOutput,
      example: {
        capability: "a_temperature",
        start: 0,
        end: 100,
        step: 20,
        from: "C",
        to: "F",
        precision: 3,
      },
      fields: [
        { key: "capability", label: "Conversion capability", kind: "text" },
        { key: "start", label: "Start", kind: "number" },
        { key: "end", label: "End", kind: "number" },
        { key: "step", label: "Step", kind: "number" },
        { key: "from", label: "From unit", kind: "text" },
        { key: "to", label: "To unit", kind: "text" },
        { key: "precision", label: "Decimal places", kind: "number" },
      ],
      execute: async (input) =>
        conversionTable({
          capability: input.capability,
          start: input.start,
          end: input.end,
          step: input.step,
          ...(input.from ? { from: input.from } : {}),
          ...(input.to ? { to: input.to } : {}),
          ...(input.context ? { context: input.context } : {}),
          format: { precision: input.precision },
        }),
    }),
    define({
      id: "unit_registry",
      name: "Unit registry explorer",
      slug: "registry",
      category: "converters" as const,
      description:
        "List supported units, read a unit definition or look up a conversion factor.",
      topics: ["universal"],
      input: z.object({
        mode: z.enum(["list", "define", "factor"]),
        quantity: z.string().max(80).optional(),
        unit: z.string().max(80).optional(),
      }),
      output: registryOutput,
      example: { mode: "define", quantity: "length", unit: "mi" },
      fields: [
        {
          key: "mode",
          label: "Mode",
          kind: "select",
          options: ["list", "define", "factor"],
        },
        { key: "quantity", label: "Quantity", kind: "text" },
        { key: "unit", label: "Unit", kind: "text" },
      ],
      execute: (input) => unitRegistry(input),
    }),
  ] as const;
}
