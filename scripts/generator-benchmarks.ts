/** Benchmark every Phase 9 generator capability example in Node. */
import { performance } from "node:perf_hooks";
import {
  GENERATOR_CAPABILITIES,
  runGeneratorCapability,
} from "../packages/text-engine/generator/index.ts";

const runs = 10;
const results: { id: string; label: string; ms: number }[] = [];
for (const capability of GENERATOR_CAPABILITIES) {
  await runGeneratorCapability(capability.id, capability.example);
  const start = performance.now();
  for (let index = 0; index < runs; index++)
    await runGeneratorCapability(capability.id, capability.example);
  results.push({
    id: capability.id,
    label: capability.label,
    ms: (performance.now() - start) / runs,
  });
}
results.sort((a, b) => b.ms - a.ms);
const total = results.reduce((sum, item) => sum + item.ms, 0);
console.log("# Generator Benchmarks\n");
console.log(
  `Environment: Node ${process.version}, ${process.platform}/${process.arch}, ${runs} runs per capability after one warm-up.\n`,
);
console.log("| Capability | Id | Average ms |");
console.log("| --- | --- | ---: |");
for (const item of results.slice(0, 15))
  console.log(`| ${item.label} | \`${item.id}\` | ${item.ms.toFixed(4)} |`);
console.log(
  `\nTotal across all ${results.length} capabilities: **${total.toFixed(2)} ms average per full catalog pass**.`,
);
