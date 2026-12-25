# Text Analysis

Analysis is implemented once in `packages/text-engine/analysis.ts` and exposed
through the counters, reading/speaking time, keyword frequency, readability and
statistics tools.

## Counts

Words, graphemes, code points, code units, non-whitespace graphemes, sentences,
paragraphs, lines, unique words (case-insensitive), UTF-8 bytes and the detected
line ending. Paragraphs are separated by blank lines. A trailing newline counts
as a final empty line.

## Time estimates

- Reading: `words / wordsPerMinute`, default 200 wpm (configurable 50–600).
- Speaking: `words / wordsPerMinute`, default 130 wpm (configurable 50–400).

Both return minutes, rounded seconds and a human label. They assume continuous
delivery and exclude pauses, code, tables and slide changes.

## Keyword frequency

Words are segmented, lowercased (optional case sensitivity), filtered by a
minimum length and a built-in English stop-word list, then ranked by count with
ties broken alphabetically. `frequency` is the share of counted words (0–1).
No stemming or lemmatization is applied, so `run` and `running` are distinct.
Users can supply extra stop words through the engine API.

## Readability

Five validated English formulas are computed when the text is suitable:

| Formula                     | Definition                                                     |
| --------------------------- | -------------------------------------------------------------- |
| Flesch Reading Ease         | 206.835 − 1.015 × (words/sentences) − 84.6 × (syllables/words) |
| Flesch-Kincaid Grade        | 0.39 × (words/sentences) + 11.8 × (syllables/words) − 15.59    |
| Gunning Fog                 | 0.4 × ((words/sentences) + 100 × (complex words/words))        |
| Automated Readability Index | 4.71 × (letters/words) + 0.5 × (words/sentences) − 21.43       |
| Coleman-Liau                | 0.0588 × L − 0.296 × S − 15.8 (L, S per 100 words)             |

Syllables use a documented English heuristic (vowel groups, silent-e/ed
trimming, minimum one), not a pronunciation dictionary. Complex words have
three or more estimated syllables.

**Applicability:** formulas are reported only when there are at least three
words, one sentence and at least 60% Latin letters. Otherwise the tool returns
`applicable: false` with a reason and accurate counts, rather than a
misleading score. Scores are estimates, not objective judgments of writing
quality.
