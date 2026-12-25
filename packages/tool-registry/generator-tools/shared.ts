/** Shared schemas and helpers for Phase 9 generator tools. */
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
  GENERATOR_GROUPS,
  bytesToBase64,
  generatorCapabilitiesForTool,
  getGeneratorCapability,
  type GeneratorField,
  type GeneratorGroup,
} from "@utilora/text-engine/generator";

export type GeneratorDefineFn = <
  const Id extends string,
  I extends z.ZodType,
  O extends z.ZodType,
>(tool: {
  id: Id;
  name: string;
  slug: string;
  category: "generators";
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

export const generatorOutputSchema = z.object({
  output: z.string().max(2_000_000),
  format: z.string().max(40),
  details: z
    .record(
      z.string().max(80),
      z.union([
        z.string().max(4000),
        z.number().finite(),
        z.boolean(),
        z.null(),
      ]),
    )
    .refine(
      (value) => Object.keys(value).length <= 60,
      "Too many detail keys.",
    ),
  table: z
    .object({
      columns: z.array(z.string().max(200)).max(50),
      rows: z
        .array(z.array(z.union([z.string().max(20_000), z.number()])).max(50))
        .max(5000),
    })
    .optional(),
  preview: z
    .object({
      kind: z.enum(["css", "html", "json", "svg", "text", "table"]),
      value: z.string().max(2_000_000),
    })
    .optional(),
  artifacts: z
    .array(
      z.object({
        name: z.string().max(120),
        mime: z.string().max(80),
        format: z.string().max(20),
        text: z.string().max(2_000_000).optional(),
        base64: z.string().max(8_000_000).optional(),
      }),
    )
    .max(50)
    .optional(),
  warnings: z.array(z.string().max(1000)).max(30),
  assumptions: z.array(z.string().max(1000)).max(30),
});

function fieldSchema(field: GeneratorField): z.ZodType {
  switch (field.kind) {
    case "number": {
      let schema = z.number().finite();
      if (field.min !== undefined) schema = schema.min(field.min);
      if (field.max !== undefined) schema = schema.max(field.max);
      return schema;
    }
    case "boolean":
      return z.boolean();
    case "select": {
      const options = field.options ?? [];
      return options.length > 0
        ? z.enum(options as unknown as [string, ...string[]])
        : z.string().max(200);
    }
    case "color":
      return z.string().max(20);
    case "textarea":
      return z.string().max(500_000);
    default:
      return z.string().max(500_000);
  }
}

export function generatorInputSchema(group: GeneratorGroup) {
  const capabilities = generatorCapabilitiesForTool(group.toolId);
  const ids = capabilities.map((item) => item.id) as [string, ...string[]];
  const byKey = new Map<string, z.ZodType[]>();
  for (const capability of capabilities)
    for (const field of capability.fields) {
      byKey.set(field.key, [
        ...(byKey.get(field.key) ?? []),
        fieldSchema(field),
      ]);
    }
  const shape: Record<string, z.ZodType> = {
    capability: z.enum(ids),
  };
  for (const [key, schemas] of byKey) {
    shape[key] =
      schemas.length === 1
        ? schemas[0]!.optional()
        : z.union(schemas as [z.ZodType, z.ZodType, ...z.ZodType[]]).optional();
  }
  return z.object(shape);
}

export function generatorFields(group: GeneratorGroup): Field[] {
  const capabilities = generatorCapabilitiesForTool(group.toolId);
  const byKey = new Map<string, GeneratorField>();
  for (const capability of capabilities)
    for (const field of capability.fields) {
      const current = byKey.get(field.key);
      if (!current) byKey.set(field.key, field);
      else if (field.kind === "select")
        byKey.set(field.key, {
          ...current,
          options: [
            ...new Set([...(current.options ?? []), ...(field.options ?? [])]),
          ],
        });
    }
  return [
    {
      key: "capability",
      label: "Capability",
      kind: "select",
      options: capabilities.map((item) => item.id),
    },
    ...[...byKey.values()].map((field) => ({
      key: field.key,
      label: field.label,
      kind:
        field.kind === "number"
          ? ("number" as const)
          : field.kind === "select"
            ? ("select" as const)
            : field.kind === "boolean"
              ? ("boolean" as const)
              : ("text" as const),
      ...(field.options ? { options: field.options } : {}),
    })),
  ];
}

export const LOCAL_ENVIRONMENTS: Environment[] = ["browser", "node"];

const TOOL_NAMES: Record<string, string> = {
  A: "QR code and barcode generator",
  B: "Password and random generator",
  C: "Design asset generator",
  D: "Text and naming generator",
  E: "Mock data generator",
  F: "Document generator",
  G: "Education worksheet generator",
  H: "Everyday random generator",
};

export function generatorToolName(group: GeneratorGroup): string {
  return TOOL_NAMES[group.id] ?? `${group.shortName} generator`;
}

export function categoryGeneratorTool(
  define: GeneratorDefineFn,
  group: GeneratorGroup,
) {
  const capabilities = generatorCapabilitiesForTool(group.toolId);
  const first = capabilities[0];
  if (!first)
    throw new Error(
      `Generator group ${group.id} has no runnable capabilities.`,
    );
  const input = generatorInputSchema(group);
  // Never commit generated passwords or tokens as registry example output.
  const exampleCapability =
    capabilities.find(
      (item) =>
        ![
          "password",
          "passphrase",
          "pin",
          "api_token",
          "uuid",
          "ulid",
        ].includes(item.id),
    ) ?? first;
  const example = input.parse({
    capability: exampleCapability.id,
    ...exampleCapability.example,
  }) as never;
  return define({
    id: group.toolId,
    name: generatorToolName(group),
    slug: group.slug,
    category: "generators" as const,
    description: group.description,
    topics: [group.topic],
    input,
    output: generatorOutputSchema,
    example,
    fields: generatorFields(group),
    timeoutMs: group.id === "F" || group.id === "G" ? 30_000 : 20_000,
    maxOutputBytes: group.id === "F" ? 12_000_000 : 6_000_000,
    execute: async (raw, ctx) => {
      const parsed = input.parse(raw) as Record<string, unknown>;
      const capabilityId = String(parsed.capability);
      const capability = getGeneratorCapability(capabilityId);
      if (capability.toolId !== group.toolId)
        throw new Error(`${capabilityId} is not part of ${group.toolId}.`);
      const values = { ...capability.example, ...parsed } as Record<
        string,
        string | number | boolean | undefined
      >;
      delete values.capability;
      ctx.progress(0.1);
      const output = await capability.handler(values);
      ctx.progress(0.7);
      const validated = generatorOutputSchema.parse(output);
      const exportFormat = String(values.export ?? "");
      const htmlArtifact = validated.artifacts?.find(
        (item) => item.format === "html" && item.text,
      );
      if (exportFormat === "pdf" && htmlArtifact?.text) {
        const { addPageNumbers, htmlToPdf } =
          await import("@utilora/pdf-engine");
        const pdf = await htmlToPdf({
          html: htmlArtifact.text,
          size: String(values.pageSize ?? "a4") === "letter" ? "letter" : "a4",
          title:
            `${capability.label} ${String(values.documentNumber ?? "")}`.trim(),
        });
        const numbered =
          values.pageNumbers === true || values.pageNumbers === "true"
            ? await addPageNumbers(pdf.bytes, {})
            : null;
        const pdfBytes = numbered ? numbered.bytes : pdf.bytes;
        validated.artifacts = [
          ...(validated.artifacts ?? []),
          {
            name: `${capability.id}.pdf`,
            mime: "application/pdf",
            format: "pdf",
            base64: bytesToBase64(pdfBytes),
          },
        ];
        validated.details = {
          ...validated.details,
          pdfPages: pdf.pageCount,
          pdfBytes: pdfBytes.length,
        };
        validated.warnings = validated.warnings.filter(
          (warning) => !warning.includes("PDF export is rendered"),
        );
      }
      if (
        group.id === "A" &&
        (values.exportPdf === true || values.exportPdf === "true")
      ) {
        const svgArtifact = validated.artifacts?.find(
          (item) => item.format === "svg" && item.text,
        );
        if (!svgArtifact?.text)
          throw new Error(
            "The generator did not produce an SVG for PDF export.",
          );
        const { imagesToPdf } = await import("@utilora/pdf-engine");
        const pdf = await imagesToPdf(
          [
            {
              name: svgArtifact.name,
              bytes: new TextEncoder().encode(svgArtifact.text),
            },
          ],
          {
            pageSize: "a4",
            margin: 48,
            fit: "contain",
            title: `${capability.label} code`,
          },
        );
        validated.artifacts = [
          ...(validated.artifacts ?? []),
          {
            name: `${capability.id}.pdf`,
            mime: "application/pdf",
            format: "pdf",
            base64: bytesToBase64(pdf.bytes),
          },
        ];
        validated.details = {
          ...validated.details,
          pdfBytes: pdf.resultSize,
        };
      }
      ctx.progress(1);
      return generatorOutputSchema.parse(validated);
    },
    processing: {
      engine: "text-engine (generator modules)",
      workerCompatible: true,
      localOnly: true,
      complexity: group.id === "F" || group.id === "G" ? "medium" : "light",
      notes: [
        "Generator inputs and outputs stay local. No generated secret, document or dataset is attached to analytics or persisted automatically.",
        "Codes, documents and datasets are synthetic artifacts. Retail barcodes do not register product identifiers and document templates are not legal or tax advice.",
      ],
    },
  });
}

export function generatorGroupById(id: string): GeneratorGroup {
  const group = GENERATOR_GROUPS.find((item) => item.id === id);
  if (!group) throw new Error(`Unknown generator group ${id}.`);
  return group;
}
