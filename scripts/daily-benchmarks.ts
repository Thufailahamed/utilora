/**
 * Daily engine benchmark: every capability, 25 runs after a warm-up.
 * Usage: node --experimental-strip-types scripts/daily-benchmarks.ts
 */
import { DAILY_GROUPS } from "../packages/calculator-engine/daily/catalog.ts";

const RUNS = 25;

const results: { group: string; name: string; ms: number }[] = [];

for (const group of DAILY_GROUPS) {
  for (const spec of group.specs) {
    // Warm-up (JIT, caches).
    for (let index = 0; index < 3; index += 1) spec.compute(spec.example);
    const started = performance.now();
    for (let index = 0; index < RUNS; index += 1) spec.compute(spec.example);
    const ms = (performance.now() - started) / RUNS;
    results.push({
      group: `${group.id}. ${group.shortName}`,
      name: spec.name,
      ms,
    });
  }
}

const byGroup = new Map<string, number>();
for (const result of results)
  byGroup.set(result.group, (byGroup.get(result.group) ?? 0) + result.ms);

console.log("Daily benchmark (average ms per run, 25 runs)");
console.log("Group".padEnd(28), "ms".padStart(9));
for (const [group, ms] of byGroup)
  console.log(group.padEnd(28), ms.toFixed(2).padStart(9));
const total = results.reduce((sum, result) => sum + result.ms, 0);
console.log("".padEnd(28, "-"), "-".repeat(9));
console.log("Full Daily engine pass".padEnd(28), total.toFixed(2).padStart(9));
console.log(
  "\n99 Daily specs; the 100th capability reuses the automotive Fuel Cost Calculator.",
);
const slowest = [...results].sort((a, b) => b.ms - a.ms).slice(0, 5);
console.log("\nSlowest:");
for (const entry of slowest)
  console.log(`  ${entry.name}: ${entry.ms.toFixed(4)} ms`);
