# Text Architecture

Phase 5 adds the Text division on top of the existing monorepo without creating
a new package. The text engine stays the single processing home; the registry
declares contracts; the web app renders and executes them.

## Layers

| Layer           | Location                                 | Responsibility                                                                        |
| --------------- | ---------------------------------------- | ------------------------------------------------------------------------------------- |
| Pure processing | `packages/text-engine/*`                 | Unicode-aware algorithms with no DOM, network or filesystem access                    |
| Contracts       | `packages/tool-registry/text-tools/*`    | Zod input/output schemas, fields, examples, platform declarations, execution adapters |
| Runtime         | `packages/tool-runtime`                  | Validation, timeout, cancellation, output validation, metrics                         |
| Web             | `apps/web`                               | Tool pages, UI configuration, result renderers, worker execution                      |
| Agent/API       | `apps/mcp-server`, `apps/api`, SDKs, CLI | Generated from the same registry entry; no second implementation                      |

## Text engine modules

| Module            | Contents                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `index.ts`        | Encoding detection/conversion, line endings, safe JSON/XML, CSV parsing/stringifying, chunking, re-exports                                 |
| `unicode.ts`      | Grapheme/word/sentence segmentation, code-point helpers, UTF-8 bytes, grapheme-aware reversal                                              |
| `analysis.ts`     | Counts, reading/speaking time, keyword frequency, readability formulas, full analysis report                                               |
| `case.ts`         | Upper/lower/title/sentence, identifier tokenization, camel/Pascal/snake/kebab/constant/dot, toggle, capitalize, alternate                  |
| `cleaning.ts`     | Whitespace, empty lines, duplicate lines, line breaks, HTML stripping, punctuation/numbers/specials, emoji, accents, Unicode normalization |
| `manipulation.ts` | Literal find/replace, line sorting and shuffling, numbering, prefix/suffix, repetition, splitting, joining, reversal                       |
| `extraction.ts`   | Emails, URLs, phone candidates, numbers, hashtags, mentions, between delimiters, unique words                                              |
| `comparison.ts`   | Bounded LCS diffs (lines/words/characters), Levenshtein, Jaccard, token overlap, cosine similarity, diff reports                           |
| `encoding.ts`     | UTF-8 binary, hexadecimal, code points, International Morse, validation and round trips                                                    |
| `markdown.ts`     | Safe Markdown → HTML, HTML → Markdown, Markdown statistics                                                                                 |
| `formatting.ts`   | URL slugs, deterministic Lorem Ipsum                                                                                                       |
| `speech.ts`       | SSML speech plan, utterance chunking, duration estimate                                                                                    |
| `regex.ts`        | ReDoS heuristic screening, bounded match and replace                                                                                       |
| `random.ts`       | Seeded PRNG for reproducible examples                                                                                                      |

`index.ts` re-exports every module so `@utilora/text-engine` remains the single
public entry point. There is no second text package.

## Registry contracts

`packages/tool-registry/text-tools/` follows the established image/PDF factory
pattern:

- `shared.ts` defines the injected `define` signature, the 250,000-character
  text schema, the shared `{ result }` output and `makeTool`/`makeSimple`
  helpers.
- `analysis-formatting.ts` (groups A–B), `cleaning-manipulation.ts` (C–D),
  `extraction-comparison.ts` (E), `encoding-writing.ts` (F–G) each export a
  `create…Tools(define)` function.
- `index.ts` composes them. Every tool spreads into the canonical `registry`
  array in `packages/tool-registry/index.ts`.

Text tools are pure (`sideEffects: "pure"`) and declare the full platform list,
because the engine runs unchanged in browser, Node and Workers. File tools use
the web-first platform list and processing environments.

## Web layer

- `apps/web/lib/text-tool-ui.ts` holds one `ToolUiConfig` per new tool
  (titles, field hints, how-to steps, limitations, privacy, FAQs). It is merged
  into `toolUi` in `apps/web/lib/tool-ui.ts`.
- Tool pages are generic: `apps/web/app/[category]/[slug]/page.tsx` resolves the
  registry tool and UI config and passes a serializable `ClientTool` to
  `ToolWorkbench`.
- `apps/web/components/tool/result-renderers.tsx` provides a safe Markdown
  preview, speech player, similarity metrics, extraction lists, keyword tables
  and generic metric/JSON fallbacks.
- Pure text tools run inside the local Web Worker when available; file tools
  run inline with real progress and cancellation.

## Boundaries

- No network access in any text or file engine function.
- No DOM in engines; browser-only behavior (speech playback, downloads) lives
  in web components.
- No user text, extracted addresses, filenames or document content is logged
  or sent to analytics.
- Heavy libraries are loaded with `import()` inside execution, never at
  registry module top level.
