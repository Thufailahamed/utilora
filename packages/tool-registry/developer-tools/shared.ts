/** Shared schemas and helpers for Phase 8 developer tools. */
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
  DEVELOPER_GROUPS,
  developerCapabilitiesForTool,
  getDeveloperCapability,
  type DeveloperField,
  type DeveloperGroup,
} from "@utilora/text-engine/developer";

export type DeveloperDefineFn = <
  const Id extends string,
  I extends z.ZodType,
  O extends z.ZodType,
>(tool: {
  id: Id;
  name: string;
  slug: string;
  category: "developer";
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

const treeNodeSchema: z.ZodType<unknown> = z.lazy(() =>
  z.object({
    key: z.string(),
    type: z.enum(["object", "array", "string", "number", "boolean", "null"]),
    value: z.string().optional(),
    children: z.array(treeNodeSchema).max(100_000).optional(),
  }),
);

export const developerOutputSchema = z.object({
  output: z.string().max(2_000_000),
  format: z.string().max(80),
  details: z
    .record(
      z.string().max(80),
      z.union([
        z.string().max(2000),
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
      columns: z.array(z.string()).max(50),
      rows: z
        .array(z.array(z.union([z.string(), z.number()])).max(50))
        .max(5000),
    })
    .optional(),
  tree: z.array(treeNodeSchema).max(100_000).optional(),
  preview: z
    .object({
      kind: z.enum(["css", "html", "json", "svg", "text", "table"]),
      value: z.string().max(2_000_000),
    })
    .optional(),
  warnings: z.array(z.string().max(1000)).max(30),
  assumptions: z.array(z.string().max(1000)).max(30),
});

function fieldSchema(field: DeveloperField): z.ZodType {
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
    case "file":
      return z.array(z.number().int().min(0).max(255)).max(4_000_000);
    default:
      return z.string().max(500_000);
  }
}

export function developerInputSchema(group: DeveloperGroup) {
  const capabilities = developerCapabilitiesForTool(group.toolId);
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

export function developerFields(group: DeveloperGroup): Field[] {
  const capabilities = developerCapabilitiesForTool(group.toolId);
  const byKey = new Map<string, DeveloperField>();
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
        field.kind === "file"
          ? ("file" as const)
          : field.kind === "number"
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

export const NETWORK_PLATFORMS: Platform[] = ["web", "local-mcp", "cli", "sdk"];
export const LOCAL_ENVIRONMENTS: Environment[] = ["browser", "node"];

export function categoryDeveloperTool(
  define: DeveloperDefineFn,
  group: DeveloperGroup,
) {
  const capabilities = developerCapabilitiesForTool(group.toolId);
  const first = capabilities[0];
  if (!first)
    throw new Error(
      `Developer group ${group.id} has no runnable capabilities.`,
    );
  const input = developerInputSchema(group);
  const example = input.parse({
    capability: first.id,
    ...first.example,
  }) as never;
  const networkGroup = group.id === "F";
  return define({
    id: group.toolId,
    name: `${group.shortName} developer tools`,
    slug: group.slug,
    category: "developer" as const,
    description: group.description,
    topics: [group.topic],
    input,
    output: developerOutputSchema,
    example,
    fields: developerFields(group),
    timeoutMs: networkGroup ? 30_000 : 15_000,
    ...(networkGroup
      ? { platforms: NETWORK_PLATFORMS, environments: LOCAL_ENVIRONMENTS }
      : {}),
    execute: async (raw, ctx) => {
      const parsed = input.parse(raw) as Record<string, unknown>;
      const capabilityId = String(parsed.capability);
      const capability = getDeveloperCapability(capabilityId);
      if (capability.toolId !== group.toolId)
        throw new Error(`${capabilityId} is not part of ${group.toolId}.`);
      const values = { ...capability.example, ...parsed } as Record<
        string,
        string | number | boolean | undefined
      >;
      delete values.capability;
      ctx.progress(0.1);
      const output = await capability.handler(values);
      ctx.progress(1);
      return developerOutputSchema.parse(output);
    },
    processing: {
      engine: "text-engine (developer modules)",
      workerCompatible: true,
      localOnly: !networkGroup,
      complexity: "light",
      ...(networkGroup
        ? {
            notes: [
              "Network capabilities are local-only: they run in the user's browser, local MCP server or CLI, never on the remote API Worker.",
              "HTTP destinations are restricted to http(s)/data URLs, credentials and local/private literals are blocked, redirects are not followed, and requests time out.",
            ],
          }
        : {}),
    },
  });
}

export function developerGroupById(id: string): DeveloperGroup {
  const group = DEVELOPER_GROUPS.find((item) => item.id === id);
  if (!group) throw new Error(`Unknown developer group ${id}.`);
  return group;
}
