/**
 * Phase 6 calculator tools. Every published calculator comes from the
 * canonical `@utilora/calculator-engine` catalog, so the website, MCP, API,
 * SDK and CLI all share one contract and one formula implementation.
 */
import { CALCULATORS } from "@utilora/calculator-engine/catalog";
import {
  calculatorFields,
  calculatorInputSchema,
  calculatorOutputSchema,
  inputAsCalculatorInput,
  type CalculatorDefineFn,
} from "./shared.ts";

export function createCalculatorTools({
  define,
}: {
  define: CalculatorDefineFn;
}) {
  return CALCULATORS.map((spec) => {
    const input = calculatorInputSchema(spec);
    const output = calculatorOutputSchema(spec);
    return define({
      id: spec.id,
      name: spec.name,
      slug: spec.slug,
      category:
        spec.division === "finance"
          ? ("finance" as const)
          : spec.division === "daily"
            ? ("daily" as const)
            : ("calculators" as const),
      description: spec.description,
      topics: [spec.topic],
      input,
      output,
      example: input.parse(spec.example) as never,
      fields: calculatorFields(spec),
      timeoutMs: 10_000,
      processing: {
        engine: "calculator-engine",
        workerCompatible: true,
        localOnly: true,
        complexity: "light",
      },
      execute: (raw) => output.parse(spec.compute(inputAsCalculatorInput(raw))),
    });
  });
}
