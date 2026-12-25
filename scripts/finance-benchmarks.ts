/** Benchmark every Phase 10 Finance calculator example in Node. */
import { performance } from "node:perf_hooks";
import {
  FINANCE_CAPABILITIES,
  FINANCE_GROUPS,
} from "../packages/calculator-engine/finance/catalog.ts";

const runs = 25;
const results: { id: string; label: string; group: string; ms: number }[] = [];
for (const capability of FINANCE_CAPABILITIES) {
  const spec = FINANCE_GROUPS.flatMap((group) => group.specs).find(
    (item) => item.id === capability.specId,
  );
  if (!spec) throw new Error(`Missing spec for ${capability.id}`);
  spec.compute(spec.example);
  const start = performance.now();
  for (let index = 0; index < runs; index++) spec.compute(spec.example);
  results.push({
    id: capability.id,
    label: capability.label,
    group: capability.group,
    ms: (performance.now() - start) / runs,
  });
}
results.sort((a, b) => b.ms - a.ms);
const total = results.reduce((sum, item) => sum + item.ms, 0);
const byGroup = FINANCE_GROUPS.map((group) => ({
  group,
  ms: results
    .filter((item) => item.group === group.id)
    .reduce((sum, item) => sum + item.ms, 0),
}));
console.log("# Finance Benchmarks\n");
console.log(
  `Environment: Node ${process.version}, ${process.platform}/${process.arch}, ${runs} runs per calculator after one warm-up.\n`,
);
console.log("| Calculator | Id | Average ms |");
console.log("| --- | --- | ---: |");
for (const item of results.slice(0, 15))
  console.log(`| ${item.label} | \`${item.id}\` | ${item.ms.toFixed(4)} |`);
console.log("\n| Group | Average ms |");
console.log("| --- | ---: |");
for (const item of byGroup)
  console.log(
    `| ${item.group.id}. ${item.group.name} | ${item.ms.toFixed(2)} |`,
  );
console.log(
  `\nTotal across all ${results.length} capabilities: **${total.toFixed(2)} ms average per full Finance pass**.`,
);
