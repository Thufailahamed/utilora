# Generator Engine

`packages/text-engine/generator/` is the shared implementation. It is platform-neutral and does not import React or the registry.

| Module              | Responsibility                                                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`          | Capability, field, input, output, table, preview, artifact and template contracts                                                                   |
| `core.ts`           | Bounded input readers, escaping, CSV formula protection, seeded and secure randomness, Base64, a stored-deflate PNG encoder and a stored ZIP writer |
| `codes.ts`          | QR payload builders, QR SVG/PNG rendering, Code 128/39, EAN-13 and UPC-A encoders                                                                   |
| `colors.ts`         | Colour parsing, HSL conversion, contrast, palette schemes, gradients and swatch SVG                                                                 |
| `graphics.ts`       | Procedural waves, blobs, patterns, abstract backgrounds, avatars, monograms and icons                                                               |
| `naming.ts`         | Curated word lists and lorem, username, business, brand, project, domain and character names                                                        |
| `mockdata.ts`       | Schema DSL, synthetic values, JSON/CSV/XML/SQL/HTML serialisation, API envelopes and DDL                                                            |
| `documents.ts`      | Line items, money and totals, print HTML, commercial documents, letters, agendas, minutes, proposals, certificates and cards                        |
| `education.ts`      | Worksheets, word search, crossword, Sudoku, flashcards, timetables, study plans, calendars and habit grids                                          |
| `everyday.ts`       | Name picks, teams, brackets, dice, coins, weighted choices, seating and wheel SVG                                                                   |
| `templates.ts`      | Declarative template registry with defaults, editable fields, formats and licensing                                                                 |
| `capabilities/*.ts` | One file per group declaring fields, examples, assumptions and handlers                                                                             |
| `catalog.ts`        | The canonical 100-entry catalog, group definitions and run helpers                                                                                  |

Every capability example executes in Node. Specialised libraries are imported lazily inside execution (`qrcode` for codes); nothing heavy sits at module top level. PNG and ZIP writing are implemented with plain byte arithmetic so the engine works in browsers, Node and Workers without native dependencies.
