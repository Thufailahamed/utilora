/**
 * Phase 5 file tool collection.
 */
import type { FileDefineFn } from "./helpers.ts";
import { createArchiveTools } from "./archive.ts";
import { createInspectionTools } from "./inspection.ts";
import { createOrganizationTools } from "./organization.ts";
import { createEncodingTools } from "./encoding.ts";
import { createConversionTools } from "./conversion.ts";

export function createFileTools({ define }: { define: FileDefineFn }) {
  // Materialize schema defaults into examples for the web workbench.
  const materialize: FileDefineFn = (tool) =>
    define({ ...tool, example: tool.input.parse(tool.example) as never });
  return [
    ...createArchiveTools(materialize),
    ...createInspectionTools(materialize),
    ...createOrganizationTools(materialize),
    ...createEncodingTools(materialize),
    ...createConversionTools(materialize),
  ] as const;
}
