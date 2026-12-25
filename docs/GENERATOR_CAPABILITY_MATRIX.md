# Generator Capability Matrix

Generated from the canonical Phase 9 catalog. Execution environments come from the registry bridge.

| Group | Name                                     | Capabilities | Group tool            | Topic     |
| ----- | ---------------------------------------- | -----------: | --------------------- | --------- |
| A     | QR codes and barcodes                    |           15 | `generator_codes`     | codes     |
| B     | Passwords, identifiers and randomisation |           10 | `generator_random`    | random    |
| C     | Design and visual assets                 |           15 | `generator_design`    | design    |
| D     | Text and naming                          |           10 | `generator_text`      | naming    |
| E     | Developer and mock data                  |           15 | `generator_data`      | mock-data |
| F     | Business and documents                   |           15 | `generator_documents` | documents |
| G     | Education and productivity               |           10 | `generator_education` | education |
| H     | Everyday and creative                    |           10 | `generator_everyday`  | everyday  |

## Export formats

| Format | Capabilities |
| ------ | -----------: |
| CSS    |            8 |
| CSV    |           18 |
| HTML   |           29 |
| ICS    |            1 |
| JSON   |           52 |
| PDF    |           26 |
| PNG    |           14 |
| SQL    |            2 |
| SVG    |           34 |
| TXT    |           71 |
| VCF    |            1 |
| XML    |            1 |
| ZIP    |            1 |

## Execution environments

| Tool family            | Environments                                                    |
| ---------------------- | --------------------------------------------------------------- |
| All 8 generator groups | browser, Node, Worker; web, API, remote/local MCP, SDK, CLI     |
| Document PDF export    | Rendered by the shared PDF engine when `export=pdf` is selected |

## Honest boundaries

- Retail barcode patterns are not registered GS1 product identifiers.
- Business, brand and domain names are not checked for availability or trademarks.
- Synthetic people, addresses and phone-style values are fictional; emails use reserved domains.
- Document templates are not legal, tax or accounting advice.
- Crossword/Sudoku difficulty is bounded by the documented generation rules, not a human-expert rating.
