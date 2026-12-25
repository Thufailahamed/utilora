# Generator Template System

`packages/text-engine/generator/templates.ts` defines reusable, declarative templates for the future Utilora Templates and Studio phases.

A template has:

| Field            | Meaning                                            |
| ---------------- | -------------------------------------------------- |
| `id`             | Stable identifier; never changed after publication |
| `name`           | Human label                                        |
| `category`       | document, visual, data, education or everyday      |
| `capability`     | The capability that renders it                     |
| `description`    | What the template is for                           |
| `defaults`       | Default settings merged into the workspace         |
| `editableFields` | Field keys a user may change                       |
| `previewKind`    | html, svg, text or table                           |
| `formats`        | Genuinely supported exports                        |
| `license`        | Licence id, name and note                          |

Thirteen templates ship in Phase 9: three variants each for invoices, quotations and receipts, two certificates, one business card, three visual templates (branded QR, editorial palette, hero mesh), one mock API fixture, one classroom worksheet, one printable Sudoku and one decision wheel.

Rendering stays in the capability handler, so a template cannot drift from the tool that produces it. The registry is exported from the engine and is ready for a future template browser without introducing a second execution path.

Licensing: original Utilora templates use `LicenseRef-Utilora-Original` and may be adapted for personal or commercial documents without attribution. They are not legal, tax or accounting advice.
