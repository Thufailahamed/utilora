# Text Encoding

Encodings are representations, **not encryption**. They provide no
confidentiality.

## Binary and hexadecimal

- Binary and hex modes encode UTF-8 bytes.
- Configurable separator and bytes-per-group; hex supports uppercase.
- Decoding accepts separators, `0x` prefixes and mixed case, validates the
  alphabet and requires complete bytes (8-bit groups for binary, even digit
  pairs for hex).
- Invalid UTF-8 is rejected when strict mode is on, or decoded with the
  replacement character when it is off.

## ASCII codes

Despite the familiar name, this mode uses **Unicode code points**, not 7-bit
ASCII. Each code point is written in decimal or hexadecimal; decoding validates
the range and rejects surrogates. Non-ASCII text is fully supported.

## Morse code

International Morse (ITU-R M.1677-1): A–Z, 0–9 and common punctuation
(`. , ? ' ! / ( ) & : ; = + - _ " $ @`).

- Letters are separated by a space, words by `/`.
- Encoding is case-insensitive and produces uppercase text on decode.
- Characters outside the alphabet follow an explicit policy: keep (default),
  skip or mark with `?`.
- Decoding reports the number of unknown sequences; malformed dots/dashes are
  never silently dropped.
- Non-Latin scripts are not transliterated automatically.

## Round trips

Binary, hexadecimal and code-point modes round-trip exactly for valid Unicode
text. Morse round-trips only for characters in the International alphabet and
loses letter case by design.

## Related tools

Base64 and URL encoding already exist as `base64_converter` and
`url_converter` in the Developer division; Phase 5 does not duplicate them.
