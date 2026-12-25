// API and MCP retrieval. Not for client bundles: it loads the full catalog.
import { z } from "../zod-setup.ts";
import catalog from "./catalog.json" with { type: "json" };
import { searchGradients, type Gradient } from "./index.ts";

const all = catalog as unknown as Gradient[];

export const gradientSearch = z
  .object({
    q: z.string().max(200).optional(),
    color: z
      .string()
      .regex(/^#?[0-9a-fA-F]{6}$/)
      .optional(),
    category: z.string().max(40).optional(),
    type: z.enum(["linear", "radial", "conic", "layered", "raster"]).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    offset: z.coerce.number().int().min(0).max(10000).default(0),
  })
  .strict();

const without = (g: Gradient, ...keys: (keyof Gradient)[]) =>
  Object.fromEntries(
    Object.entries(g).filter(([k]) => !keys.includes(k as keyof Gradient)),
  ) as Partial<Gradient>;

export function findGradients(
  input: z.input<typeof gradientSearch> | z.output<typeof gradientSearch>,
) {
  const { color, limit, offset, ...query } = gradientSearch.parse(input);
  const found = searchGradients(all, {
    ...query,
    colors: color ? [color] : undefined,
  });
  return {
    total: found.length,
    offset,
    items: found
      .slice(offset, offset + limit)
      .map((g) => without(g, "grid", "css")),
  };
}

export function getGradient(id: string) {
  const found = all.find((g) => g.id === id);
  return found && without(found, "grid");
}
