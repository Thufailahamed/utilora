# Text Comparison

Comparison lives in `packages/text-engine/comparison.ts`; the line-diff tool
reuses the existing `diff` dependency.

## Diff

`diffText(before, after, { mode, ignoreCase, ignoreWhitespace, maxCells })`
supports line, word and character (grapheme) modes.

- Common prefix and suffix are trimmed first.
- The middle is compared with a longest-common-subsequence table.
- The table is capped (default 4,000,000 cells); larger inputs fail with a
  clear message suggesting a coarser mode instead of hanging the page.
- `ignoreCase` / `ignoreWhitespace` affect comparison keys only; the output
  preserves the original token text.
- Adjacent runs are merged into `equal`, `added` and `removed` parts.
- `diffReport` renders a portable `+`/`-`/space report.

The `text_diff` tool uses the `diff` package's line diff and the web renderer
shows added/removed/unchanged lines with a `+`/`−` marker and screen-reader
labels, so differences are not conveyed by color alone.

## Similarity

`compareSimilarity(a, b)` returns:

| Metric                 | Definition                                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| Levenshtein distance   | Minimum grapheme insertions/deletions/substitutions, bounded by the same cell cap (null when skipped) |
| Levenshtein similarity | 1 − distance / longest length                                                                         |
| Jaccard                | Intersection / union of unique word sets                                                              |
| Token overlap          | Dice coefficient: 2 × intersection / (set A + set B)                                                  |
| Cosine                 | Term-frequency vector cosine, clamped to [0, 1] against floating-point drift                          |

Scores are lexical, not semantic. They do not prove plagiarism, authorship or
AI-generated content, and the tool output says so.
