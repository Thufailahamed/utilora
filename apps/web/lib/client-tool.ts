import type { Field, ProcessingHints } from "@utilora/tool-registry";

/**
 * Serializable tool subset passed from the server page to client workbench.
 * Keeping the full registry out of the client initial bundle avoids shipping
 * Zod schemas, fixtures and every tool executor up front.
 */
export type ClientTool = {
  id: string;
  name: string;
  slug: string;
  category: string;
  fields: Field[];
  example: Record<string, unknown>;
  processing?: ProcessingHints;
  timeoutMs: number;
  version: string;
};
