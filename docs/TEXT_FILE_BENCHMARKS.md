# Text and File Benchmarks

No browser benchmark run was performed in this phase. The numbers below are a
single-run Node measurement of the shared engines, recorded so future work has
a baseline. They are **not** browser numbers and are not marketing claims.

**Environment:** Node 24.16.0, macOS (Darwin), warm process, one run per
operation, no warm-up, `performance.now()` timing. Rounding hides sub-millisecond
work.

| Operation                   | Input                         | Time                      |
| --------------------------- | ----------------------------- | ------------------------- |
| `countText`                 | 250,000 chars of English text | 55 ms                     |
| `analyzeText` (full report) | 250,000 chars                 | ~1,040 ms                 |
| `dedupeLines`               | 100,000 lines (5,000 unique)  | 8 ms                      |
| `renderMarkdown`            | 148,000 chars                 | 155 ms                    |
| SHA-256                     | 16 MB binary                  | 50 ms                     |
| Shannon entropy             | 16 MB binary                  | 93 ms                     |
| `createZip`                 | 20 files                      | < 1 ms                    |
| `extractZip`                | 20 entries                    | 4 ms                      |
| GZIP compress               | 16 MB highly repetitive       | < 1 ms (timer resolution) |
| GUNZIP decompress           | 16 MB                         | 46 ms                     |
| `createTar`                 | 20 files                      | < 1 ms                    |
| `extractTar`                | 20 entries                    | 1 ms                      |

`analyzeText` is the heaviest text operation because it runs segmentation,
keyword ranking and all five readability formulas. Browser benchmarks for the
new tool pages should be added with `scripts/browser-benchmarks.mjs` in Phase 6.

Reproduce with the shared engines directly, for example:

```bash
node --experimental-strip-types --input-type=module -e '
import { analyzeText } from "./packages/text-engine/index.ts";
const text = "Utilora processes text locally. ".repeat(3500).slice(0, 250000);
const start = performance.now();
analyzeText(text);
console.log(performance.now() - start, "ms");
'
```
