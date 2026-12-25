/** Shared schemas and helpers for converter tools. */
import { z } from "../zod-setup.ts";
import type {
  Environment,
  ExecutionContext,
  Field,
  Platform,
  ProcessingHints,
  ToolDefinition,
} from "../index.ts";
import {
  CONVERSION_CAPABILITIES,
  CONVERTER_GROUPS,
  capabilitiesForTool,
  exampleForCapability,
  inferCapabilityForUnits,
  runConversion,
  type ConverterGroup,
} from "@utilora/calculator-engine/conversion";

export type ConverterDefineFn = <
  const Id extends string,
  I extends z.ZodType,
  O extends z.ZodType,
>(tool: {
  id: Id;
  name: string;
  slug: string;
  category: "converters";
  description: string;
  input: I;
  output: O;
  example: z.input<I>;
  fields: Field[];
  execute: (
    input: z.output<I>,
    ctx: ExecutionContext,
  ) => z.output<O> | Promise<z.output<O>>;
  topics?: string[];
  related?: string[];
  platforms?: Platform[];
  environments?: Environment[];
  sideEffects?: "pure" | "read-only";
  timeoutMs?: number;
  maxInputBytes?: number;
  maxOutputBytes?: number;
  processing?: ProcessingHints;
}) => ToolDefinition<I, O> & { id: Id };

export const converterOutputSchema = z.object({
  value: z.union([z.number().finite(), z.string().max(5000)]),
  display: z.string().max(5000),
  unit: z.string().max(120),
  formula: z.string().max(1000),
  steps: z.array(z.string().max(1000)).max(20),
  assumptions: z.array(z.string().max(1000)).max(20),
  warnings: z.array(z.string().max(1000)).max(20),
  alternatives: z
    .array(
      z.object({
        unit: z.string(),
        label: z.string(),
        value: z.number().finite(),
        display: z.string(),
      }),
    )
    .max(20),
  table: z
    .array(
      z.object({
        input: z.number().finite(),
        output: z.number().finite(),
        display: z.string(),
      }),
    )
    .max(20),
});

export const converterContextSchema = z
  .record(
    z.string().max(60),
    z.union([
      z.string().max(2000),
      z.number().finite(),
      z.boolean(),
      z
        .record(z.string().max(60), z.number().finite())
        .refine(
          (value) => Object.keys(value).length <= 50,
          "Too many nested context values.",
        ),
    ]),
  )
  .refine(
    (value) => Object.keys(value).length <= 30,
    "Context has too many keys.",
  )
  .optional();

export function converterInputSchema(toolId: string) {
  const capabilities = capabilitiesForTool(toolId);
  const ids = capabilities.map((item) => item.id) as [string, ...string[]];
  return z.object({
    capability:
      toolId === "unit_converter" ? z.enum(ids).optional() : z.enum(ids),
    value: z.union([z.number().finite(), z.string().max(2000)]),
    from: z.string().min(1).max(80).optional(),
    to: z.string().min(1).max(80).optional(),
    precision: z.number().int().min(0).max(15).default(6),
    significantFigures: z.number().int().min(1).max(15).optional(),
    notation: z.enum(["auto", "decimal", "scientific"]).default("auto"),
    locale: z.string().min(2).max(40).default("en-US"),
    context: converterContextSchema,
  });
}

export function converterFields(toolId: string): Field[] {
  const capabilities = capabilitiesForTool(toolId);
  return [
    {
      key: "capability",
      label: "Conversion",
      kind: "select",
      options: capabilities.map((item) => item.id),
    },
    { key: "value", label: "Value", kind: "text" },
    { key: "from", label: "From unit", kind: "text" },
    { key: "to", label: "To unit", kind: "text" },
    { key: "precision", label: "Decimal places", kind: "number" },
    {
      key: "notation",
      label: "Number notation",
      kind: "select",
      options: ["auto", "decimal", "scientific"],
    },
    { key: "locale", label: "Number locale", kind: "text" },
  ];
}

const TOPIC_BY_GROUP: Record<string, string[]> = {
  A: ["length", "mass", "temperature", "area", "volume", "time"],
  B: ["scientific"],
  C: ["electronics"],
  D: ["engineering"],
  E: ["construction"],
  F: ["digital"],
  G: ["cooking"],
  H: ["international"],
  I: ["chemistry"],
  J: ["design"],
  K: ["aviation"],
  L: ["currency"],
};

export function categoryConverterTool(
  define: ConverterDefineFn,
  group: ConverterGroup,
) {
  const capabilities = capabilitiesForTool(group.toolId);
  const first = capabilities[0];
  if (!first)
    throw new Error(`Converter group ${group.id} has no capabilities.`);
  const input = converterInputSchema(group.toolId);
  const example = input.parse(exampleForCapability(first)) as never;
  return define({
    id: group.toolId,
    name: group.id === "A" ? "Unit converter" : `${group.shortName} converter`,
    slug: group.slug,
    category: "converters" as const,
    description: group.description,
    topics: TOPIC_BY_GROUP[group.id] ?? ["length"],
    input,
    output: converterOutputSchema,
    example,
    fields: converterFields(group.toolId),
    timeoutMs: 15_000,
    execute: async (raw, ctx) => {
      const parsed = input.parse(raw);
      const capability =
        parsed.capability ??
        inferCapabilityForUnits(parsed.from, parsed.to, group.toolId) ??
        capabilities[0]!.id;
      return converterOutputSchema.parse(
        await runConversion({ ...parsed, capability, signal: ctx.signal }),
      );
    },
    processing: {
      engine: "calculator-engine (conversion registry)",
      workerCompatible: true,
      localOnly: group.id !== "L",
      complexity: "light",
      ...(group.id === "L"
        ? {
            notes: [
              "Currency rates are fetched from a public provider at execution time unless explicit rates are supplied. Provider and timestamp are returned; no key is bundled.",
            ],
          }
        : {}),
    },
  });
}

export function allConverterToolIds(): string[] {
  return [
    ...CONVERTER_GROUPS.map((group) => group.toolId),
    "convert_units",
    "convert_multiple_units",
    "batch_convert_units",
    "conversion_table",
    "unit_registry",
  ];
}

export const CONVERSION_CAPABILITY_COUNT = CONVERSION_CAPABILITIES.length;
