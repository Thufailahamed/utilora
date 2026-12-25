# Document Conversion

## TXT → DOCX

Input: plain text plus font family, font size (pt), line spacing, margin
(inches), page size (letter/A4), orientation, title and author.

- Each line becomes a paragraph; empty lines become empty paragraphs.
- Font and size are applied per run; spacing is set per paragraph.
- Page size, orientation and margins are written in the section properties
  (twips).
- The package contains `[Content_Types].xml`, `_rels/.rels`,
  `word/document.xml` and `docProps/core.xml`.
- Output is a valid ZIP/OOXML document, validated by round-tripping through the
  DOCX reader in tests.

Not created: styles gallery, images, headers/footers, page numbers, tables,
hyperlinks, tracked changes.

## DOCX → TXT

Input: a DOCX up to 16 MB.

- The ZIP container is inspected with archive limits (entries, sizes, ratio).
- `word/document.xml` is required; its absence is a clear error.
- The XML is parsed with the strict, bounded parser (no DOCTYPE/ENTITY, depth
  and node caps).
- Paragraphs contribute their `w:t` text, tabs (`w:tab`) and line breaks
  (`w:br`, `w:cr`); tables are rendered row by row with tab-separated cells.
- Headings can be prefixed with `#` when the option is enabled.
- Macro parts are detected and reported, never executed.
- Output reports paragraph and table counts and character count.

Not preserved: formatting, images, headers/footers, footnotes, comments,
hyperlinks targets, charts, text boxes (may be missed), styles.

## Boundaries

- Password-protected and legacy `.doc` files are rejected with an explanation;
  no password cracking is attempted.
- External relationships are never resolved or fetched.
- Malformed or bomb-like archives fail safely.
