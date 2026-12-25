/**
 * Shared helpers for the Phase 6 calculator tool definitions.
 *
 * Calculators are pure: same input, same output, no network, filesystem or
 * clock access. The engine owns the formulas; this module only translates the
 * canonical calculator spec into a typed registry contract.
 */
import { z } from "../zod-setup.ts";
import type {
  Environment,
  ExecutionContext,
  Field,
  Platform,
  ProcessingHints,
  ToolDefinition,
} from "../index.ts";
import type {
  CalculatorInput,
  CalculatorSpec,
} from "@utilora/calculator-engine";

export type CalculatorDefineFn = <
  const Id extends string,
  I extends z.ZodType,
  O extends z.ZodType,
>(tool: {
  id: Id;
  name: string;
  slug: string;
  category: "calculators" | "finance" | "daily";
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
  platforms?: Platform[];
  environments?: Environment[];
  sideEffects?: "pure" | "read-only";
  timeoutMs?: number;
  maxInputBytes?: number;
  maxOutputBytes?: number;
  processing?: ProcessingHints;
}) => ToolDefinition<I, O> & { id: Id };

export const MAX_CALCULATOR_TEXT = 20_000;

export function calculatorInputSchema(spec: CalculatorSpec) {
  const shape: Record<string, z.ZodType> = {};
  for (const field of spec.fields) {
    let schema: z.ZodType;
    if (field.kind === "number") {
      let numberSchema = z.number().finite();
      if (field.min !== undefined) numberSchema = numberSchema.min(field.min);
      if (field.max !== undefined) numberSchema = numberSchema.max(field.max);
      schema = numberSchema;
    } else if (field.kind === "select") {
      schema = z.enum(field.options as unknown as [string, ...string[]]);
    } else if (field.kind === "boolean") {
      schema = z.boolean();
    } else {
      schema = z.string().max(MAX_CALCULATOR_TEXT);
    }
    shape[field.key] = schema;
  }
  return z.object(shape);
}

export function calculatorOutputSchema(spec: CalculatorSpec) {
  const shape: Record<string, z.ZodType> = {};
  for (const output of spec.outputs) {
    shape[output.key] =
      output.kind === "number"
        ? z.number().finite()
        : output.kind === "integer"
          ? z.number().int()
          : output.kind === "text"
            ? z.string()
            : output.kind === "boolean"
              ? z.boolean()
              : output.kind === "numbers"
                ? z.array(z.number().finite()).max(10_000)
                : z.array(z.string()).max(10_000);
  }
  return z.object(shape);
}

export function calculatorFields(spec: CalculatorSpec): Field[] {
  return spec.fields.map((field) => ({
    key: field.key,
    label: field.label,
    kind: field.kind,
    ...(field.options ? { options: field.options } : {}),
  }));
}

export function inputAsCalculatorInput(
  input: Record<string, unknown>,
): CalculatorInput {
  return input as CalculatorInput;
}
