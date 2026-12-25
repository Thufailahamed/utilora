/** Benchmark every Phase 8 developer capability example in Node. */
import { performance } from "node:perf_hooks";
import {
  DEVELOPER_CAPABILITIES,
  runDeveloperCapability,
} from "../packages/text-engine/developer/index.ts";

const runs = 10;
const results = [];
for (const capability of DEVELOPER_CAPABILITIES) {
  await runDeveloperCapability(capability.id, capability.example);
  const start = performance.now();
  for (let index = 0; index < runs; index++)
    await runDeveloperCapability(capability.id, capability.example);
  results.push({
    id: capability.id,
    label: capability.label,
    ms: (performance.now() - start) / runs,
  });
}
results.sort((a, b) => b.ms - a.ms);
const total = results.reduce((sum, item) => sum + item.ms, 0);
console.log(`# Developer Benchmarks\n`);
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
