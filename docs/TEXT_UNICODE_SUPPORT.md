# Text Unicode Support

Unicode correctness is a core requirement. Utilora never treats JavaScript
`string.length` as "characters".

## Counting conventions

| Measure     | Meaning                   | Example: `a👨‍👩‍👧‍👦e\u0301` |
| ----------- | ------------------------- | --------------------- |
| Graphemes   | User-perceived characters | 3                     |
| Code points | Unicode scalar values     | 10                    |
| Code units  | UTF-16 units (`.length`)  | 14                    |
| UTF-8 bytes | Encoded bytes             | 25                    |

Emoji ZWJ sequences, flags, skin tones, keycaps and combining marks are single
graphemes spanning many code points. `countText` reports graphemes as
`characters` and exposes `codePoints`, `codeUnits` and `bytesUtf8` separately.

## Segmentation

- `segmentGraphemes`, `segmentWords` and `segmentSentences` use
  `Intl.Segmenter` when the runtime provides it.
- Without it, graphemes fall back to code points, words to a Unicode property
  regex, and sentences to punctuation splitting.
- Word segmentation is locale-aware in the engine (`locale` parameter); current
  tool forms use the runtime default locale.

## Normalization

The Unicode normalizer tool exposes NFC, NFD, NFKC and NFKD and reports whether
the text changed. NFC/NFD are canonical; NFKC/NFKD are compatibility forms that
can change meaning (`ﬁ` → `fi`, full-width → ASCII) and are labelled as such.

Accent removal uses NFD + combining-mark removal and is not reversible.
Optional transliteration handles letters that do not decompose (`ß` → `ss`,
`ø` → `o`, `ł` → `l`). Scripts with inherent diacritics (Tamil, Arabic, Hindi)
are not "accent-stripped" into different words: only combining marks that NFD
exposes are removed, and the documentation warns that this changes spelling.

## Locale-sensitive casing

The engine accepts an explicit locale for `toLocaleUpperCase` /
`toLocaleLowerCase` (for Turkish dotted/dotless i). The current forms do not
expose a locale selector; they use the runtime locale.

## Scripts covered by tests

English, Arabic, Tamil, Sinhala, Hindi, Chinese, Japanese, French, German and
Spanish fixtures verify segmentation and counting. Mixed-direction text is
preserved; the browser's bidi algorithm handles display.

## Honest limits

- Readability formulas only apply to Latin-script English-like text.
- Sentence boundaries are language-dependent; abbreviations can split
  sentences.
- There is no morphological, semantic or language-identification analysis.
- RTL-specific layout polish (editor direction controls) is deferred.
