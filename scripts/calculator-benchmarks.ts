/**
 * Single-run Node benchmark of every calculator example.
 *
 * Usage: node --experimental-strip-types scripts/calculator-benchmarks.ts
 *
 * These are Node numbers on the current machine, not browser claims. Each
 * calculator runs its validated example 20 times; the reported time is the
 * average per run.
 */
import { CALCULATORS } from "../packages/calculator-engine/catalog.ts";

const runs = 20;
const rows = CALCULATORS.map((spec) => {
  // Warm up once so lazy JIT effects do not dominate the first run.
  spec.compute(spec.example);
  const start = performance.now();
  for (let index = 0; index < runs; index++) spec.compute(spec.example);
  const ms = (performance.now() - start) / runs;
  return { id: spec.id, name: spec.name, ms: Number(ms.toFixed(4)) };
}).sort((a, b) => b.ms - a.ms);

const total = rows.reduce((sum, row) => sum + row.ms, 0);
console.log(`# Calculator Benchmarks\n`);
console.log(
  `Environment: Node ${process.version}, ${process.platform}/${process.arch}, ${runs} runs per calculator after one warm-up.\n`,
);
console.log("| Calculator | Id | Average ms |");
console.log("| --- | --- | ---: |");
for (const row of rows.slice(0, 20))
  console.log(`| ${row.name} | \`${row.id}\` | ${row.ms.toFixed(4)} |`);
console.log(
  `\nTotal across ${rows.length} calculators: ${total.toFixed(2)} ms average per full catalog pass.`,
);
