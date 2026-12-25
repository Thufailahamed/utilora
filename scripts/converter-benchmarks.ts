/**
 * Benchmark every published conversion capability example in Node.
 * Usage: node --experimental-strip-types scripts/converter-benchmarks.ts
 */
import { performance } from "node:perf_hooks";
import {
  CONVERSION_CAPABILITIES,
  exampleForCapability,
  runConversion,
} from "../packages/calculator-engine/conversion/index.ts";

const runs = 20;
const results = [];
for (const capability of CONVERSION_CAPABILITIES) {
  const request = exampleForCapability(capability);
  await runConversion(request);
  const start = performance.now();
  for (let index = 0; index < runs; index++) await runConversion(request);
  results.push({
    id: capability.id,
    label: capability.label,
    ms: (performance.now() - start) / runs,
  });
}
results.sort((a, b) => b.ms - a.ms);
const total = results.reduce((sum, item) => sum + item.ms, 0);
console.log(`# Converter Benchmarks\n`);
console.log(
  `Environment: Node ${process.version}, ${process.platform}/${process.arch}, ${runs} runs per capability after one warm-up.\n`,
);
console.log("| Capability | Id | Average ms |");
console.log("| --- | --- | ---: |");
for (const item of results.slice(0, 20))
  console.log(`| ${item.label} | \`${item.id}\` | ${item.ms.toFixed(4)} |`);
console.log(
  `\nTotal across all ${results.length} capabilities: **${total.toFixed(2)} ms average per full catalog pass**.`,
);
