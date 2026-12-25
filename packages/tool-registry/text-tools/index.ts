/**
 * Phase 5 text tool collection (70 tools including the existing word counter
 * and text difference analyzer).
 */
import type { TextDefineFn } from "./shared.ts";
import { createAnalysisFormattingTools } from "./analysis-formatting.ts";
import { createCleaningManipulationTools } from "./cleaning-manipulation.ts";
import { createExtractionComparisonTools } from "./extraction-comparison.ts";
import { createEncodingWritingTools } from "./encoding-writing.ts";

export function createTextTools({ define }: { define: TextDefineFn }) {
  // Materialize schema defaults into examples so the web workbench always has a
  // concrete value for every select field (it validates raw form values).
  const materialize: TextDefineFn = (tool) =>
    define({ ...tool, example: tool.input.parse(tool.example) as never });
  return [
    ...createAnalysisFormattingTools(materialize),
    ...createCleaningManipulationTools(materialize),
    ...createExtractionComparisonTools(materialize),
    ...createEncodingWritingTools(materialize),
  ] as const;
}
