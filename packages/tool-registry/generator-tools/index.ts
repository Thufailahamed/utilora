/** Phase 9 generator group tools, backed by the shared generator engine. */
import { GENERATOR_GROUPS } from "@utilora/text-engine/generator";
import { categoryGeneratorTool, type GeneratorDefineFn } from "./shared.ts";

export function createGeneratorTools({
  define,
}: {
  define: GeneratorDefineFn;
}) {
  return GENERATOR_GROUPS.map((group) => categoryGeneratorTool(define, group));
}
