/**
 * Shared helpers for the Phase 5 text tool definitions.
 *
 * Text tools are pure: same input, same output, no network or filesystem
 * access. Browser-only behaviour (speech playback, clipboard) lives in the web
 * adapter, never in the registry.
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

export type TextDefineFn = <
  const Id extends string,
  I extends z.ZodType,
  O extends z.ZodType,
>(tool: {
  id: Id;
  name: string;
  slug: string;
  category: "text";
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

export const MAX_TEXT_CHARS = 250_000;
export const textSchema = z.string().max(MAX_TEXT_CHARS);
export const outText = z.object({ result: z.string() });

export function field(
  key: string,
  label: string,
  kind: Field["kind"] = "text",
  options?: readonly string[],
): Field {
  return { key, label, kind, ...(options ? { options } : {}) };
}

export const TEXT_FIELD = field("text", "Text");

export type ToolConfig<Opt extends z.ZodRawShape, O extends z.ZodType> = {
  id: string;
  name: string;
  slug: string;
  description: string;
  topics: string[];
  options?: Opt;
  output: O;
  example?: Record<string, unknown>;
  fields?: Field[];
  run: (input: { text: string } & z.output<z.ZodObject<Opt>>) => z.output<O>;
};

export function makeTool(define: TextDefineFn) {
  return function tool<
    const Id extends string,
    Opt extends z.ZodRawShape = Record<string, never>,
    O extends z.ZodType = typeof outText,
  >(config: ToolConfig<Opt, O> & { id: Id }) {
    const input = z.object({
      text: textSchema,
      ...(config.options ?? ({} as Opt)),
    });
    return define({
      id: config.id,
      name: config.name,
      slug: config.slug,
      category: "text" as const,
      description: config.description,
      topics: config.topics,
      input,
      output: config.output,
      example: {
        text: "Hello world",
        ...(config.example ?? {}),
      } as z.input<typeof input>,
      fields: config.fields ?? [TEXT_FIELD],
      execute: (values) =>
        config.run(values as { text: string } & z.output<z.ZodObject<Opt>>),
    });
  };
}

export type SimpleConfig<Opt extends z.ZodRawShape> = Omit<
  ToolConfig<Opt, typeof outText>,
  "output" | "run"
> & {
  run: (input: { text: string } & z.output<z.ZodObject<Opt>>) => string;
};

export function makeSimple(define: TextDefineFn) {
  const tool = makeTool(define);
  return function simple<
    const Id extends string,
    Opt extends z.ZodRawShape = Record<string, never>,
  >(config: SimpleConfig<Opt> & { id: Id }) {
    return tool({
      ...config,
      output: outText,
      run: (input) => ({ result: config.run(input) }),
    });
  };
}
