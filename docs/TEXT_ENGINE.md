# Text Processing Engine

`@utilora/text-engine` is a pure TypeScript, Unicode-aware text toolkit with bounded inputs and safe parsers; it works in browser, Node, Worker, API and MCP.

## Implemented capabilities

- **Encoding:** `detectTextEncoding` (BOM UTF-8/UTF-16LE/BE, UTF-8 validation, Windows-1252 fallback), `decodeText` (fatal + replacement handling), `encodeText` (UTF-8/UTF-16LE/UTF-16BE/Windows-1252 with optional BOM, reversible Windows-1252 map built via TextDecoder), `convertTextEncoding` (returns bytes/document/source+target encoding/invalid sequence flag).
- **Line endings:** `detectLineEndings`, `normalizeLineEndings` (LF/CRLF/CR).
- **Unicode text:** `segmentWords`, `segmentGraphemes`, `segmentSentences` (Intl.Segmenter when available, regex fallback), `countText` (words, characters, code points, graphemes, non-whitespace, paragraphs, lines, sentences, UTF-8 bytes, reading minutes at 200 wpm, line ending).
- **Transformations:** `transformText` with upper/lower/title/sentence cases, line ending normalization, trim lines, remove empty lines, dedupe lines, sort asc/desc, collapse whitespace, trim.
- **Safe JSON:** `parseJsonSafe` with 4 MB default limit and rejection of `__proto__`/`constructor`/`prototype` keys; `sanitizeJsonValue` helper.
- **Safe XML:** `parseXmlSafe` lightweight strict parser rejecting DOCTYPE/ENTITY and unknown entities, handling CDATA/comments/declarations/character references, bounds max bytes (4 MB), depth (64), node count (50,000); throws on mismatched/unclosed tags.
- **CSV/TSV:** `parseCsvRows`/`parseCsv` RFC-style quoting, embedded newlines, escaped quotes, delimiter auto-detect (`,` tab `;` `|`), header mode, row/cell/byte limits, truncation flag, prototype-safe header names and records via `defineProperty`; `stringifyCsv`/`escapeCsvField` with formula neutralization (`= + - @ tab CR` prefixed with `'`) by default.
- **Regex safety:** `validateSafeRegex` heuristic blocks patterns >200 chars, lookarounds, backreferences, nested quantifiers like `(a+)+`, repeated alternations, large quantifier counts and stacked wildcards; `runSafeRegex` caps input (default 50,000 chars) and matches (1,000) and validates flags. JavaScript cannot pre-empt a running regex; for untrusted long inputs run regexes inside a cancellable worker (documented boundary).
- **Chunking:** `chunkText` for bounded chunks.

## Reference tool

`text_encoding_converter` (category text/topics transform) accepts pasted `text` or file `bytes`/`fileId`, source `from` (`auto`/UTF-8/UTF-16LE/UTF-16BE/Windows-1252), target `to`, BOM mode (`auto`/yes/no), outputs converted text preview + temporary converted file (`converted-text-<encoding>.txt`) + source/target encoding + input size + `hadInvalidSequences` warning flag.

## Limitations / deferred

- DOCX/XLSX/PPTX generation boundaries remain deferred; no office libraries installed. Existing JSON/CSV/XML/text exports are supported through result actions/download manager.
- XML parser is intentionally strict/bounded, not a full XSD/namespace validator; large or exotic XML may be rejected safely with clear errors.
- Regex safety is heuristic plus input caps; true timeout isolation is achieved only inside the worker runtime in a future integration.
- Windows-1252 encoding maps unrepresentable characters to `?`; UTF-16 surrogate pair handling preserves JS string code units.

## Phase 5 modules

`@utilora/text-engine` now re-exports focused modules from `index.ts`:

- `unicode.ts` — grapheme/word/sentence segmentation with `Intl.Segmenter` and regex fallbacks, code-point helpers, UTF-8 bytes, grapheme-aware reversal.
- `analysis.ts` — `countText` (graphemes, code points, code units, bytes, words, unique words, sentences, paragraphs, lines), reading/speaking time, keyword frequency with stop words, English readability scores (Flesch, Flesch-Kincaid, Gunning Fog, ARI, Coleman-Liau) with applicability checks, and `analyzeText`.
- `case.ts` — Unicode case conversion, identifier tokenization (separators, camel boundaries, acronyms, digits), camel/Pascal/snake/kebab/constant/dot, title case with small-word rules and acronym preservation, sentence case, toggle, capitalize and alternate case.
- `cleaning.ts` — whitespace collapsing, empty-line and duplicate-line removal, line-break removal, safe HTML tag stripping with entity decoding, punctuation/number/special/emoji removal, accent removal with optional transliteration, Unicode normalization with warnings.
- `manipulation.ts` — literal find/replace with case and whole-word options, line sorting (alphabetical, numeric, natural, length), seeded shuffling, line numbering, prefix/suffix, bounded repetition, splitting, joining and reversal.
- `extraction.ts` — `extractEmails`, `extractUrls`, `extractPhoneNumbers`, `extractNumbers`, `extractHashtags`, `extractMentions`, `extractBetweenDelimiters`, `extractUniqueWords`, `extractByKind`; all return `{matches, count, uniqueCount}` and never verify or fetch anything.
- `comparison.ts` — bounded LCS diffs in line/word/character modes, Levenshtein distance, Jaccard, Dice token overlap, cosine similarity, comparison reports.
- `encoding.ts` — UTF-8 binary and hexadecimal with separators/grouping, Unicode code-point lists, International Morse encode/decode with unknown-sequence reporting.
- `markdown.ts` — escaping-first Markdown → HTML (headings, lists, tables, code, quotes, emphasis, links, images), URL scheme allowlist, remote-image opt-in, HTML → Markdown, Markdown statistics.
- `formatting.ts` / `speech.ts` / `regex.ts` / `random.ts` — slugs, deterministic Lorem Ipsum, SSML speech plans, screened regex replace, seeded PRNG.

All limits and behavior are documented in `TEXT_ARCHITECTURE.md`, `TEXT_UNICODE_SUPPORT.md`, `TEXT_ANALYSIS.md`, `TEXT_COMPARISON.md`, `TEXT_ENCODING.md`, `TEXT_MARKDOWN.md` and `TEXT_SECURITY.md`.
