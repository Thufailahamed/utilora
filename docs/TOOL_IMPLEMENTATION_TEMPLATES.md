# Tool Implementation Templates and Scaffolding

Templates live in `templates/tools/*.ts`; the internal generator is `scripts/create-tool.mjs` (`pnpm utilora:create-tool`). Both are developer productivity tools only: generated tools are **drafts** and are never added to the live registry, sitemap, navigation or MCP discovery automatically.

## Command

```bash
pnpm utilora:create-tool \
  --name "PDF Page Extractor" \
  --category pdf \
  --template file-conversion
```

Options: `--name`, `--category`, `--template`, optional `--id`, `--slug`, `--description`, `--dry-run`, `--force`, `--output-root <dir>` (for tests/sandboxes). The generator validates name length, known category (20 product/internal ids), known template, unique id against `packages/tool-registry/index.ts` and refuses to overwrite existing files without `--force`. `--dry-run` prints the files that would be created.

## Generated files (all unpublished drafts)

- `packages/tool-registry/generated/<id>.ts` — template registry metadata, Zod input/output schemas, placeholder `execute` throwing `NOT_IMPLEMENTED`.
- `apps/web/components/tools/generated/<id>.tsx` — website entry stub reusing `ToolWorkbench` (reuse processing components when implementing real UI).
- `tests/generated/<id>.test.ts` — draft contract test (validates metadata/id/category/slug and execute function presence).
- `docs/tools/<id>.md` — SEO title/description suggestions, implementation checklist, privacy/limits reminders.
- `docs/tools/<id>-registry-snippet.md` — registry integration instructions; integration into `registry[]` is deliberately manual after implementation and validation.

Tests in `tests/phase2-tooling.test.ts` verify all 14 templates dry-run, file creation in a temp output directory, overwrite protection, dry-run no-write, validation failures, existing registry id rejection and that `packages/tool-registry/index.ts` is untouched.

## Template families (14)

| Template          | Intended tools                                                   | Shared engine / contract shown                                                                           | Suggested topics / platforms                             |
| ----------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `calculator`      | Percentage/finance/scientific calculators                        | `@utilora/calculator-engine` restricted parser/Decimal, `createCalculationResult` contract, no eval      | calculators topics; web/api/local-mcp/remote-mcp/cli/sdk |
| `unit-converter`  | Length/mass/temperature/other converters                         | `@utilora/calculator-engine` `convertUnit`, family validation                                            | converters topics                                        |
| `text`            | Counters, transformers, encoders, regex/text utilities           | `@utilora/text-engine` Unicode/line/encoding/safe parsing                                                | text topics                                              |
| `single-file`     | Inspect/transform one file with fileId/bytes input + file output | `@utilora/file-core` validation/storage, `ctx.files` read/write, progress/cancel, `processing.fileInput` | files/pdf/image/etc                                      |
| `multi-file`      | ZIP creator-style multi-file operations                          | `@utilora/batch-engine` limits + `@utilora/archive-engine` safe paths, partial failure UI                | files/compress, organize                                 |
| `file-conversion` | Format converters (image/data/PDF)                               | dynamic engine import, signature detection, original/result sizes                                        | files/image/convert                                      |
| `pdf`             | PDF inspect/extract/rotate/merge etc                             | `@utilora/pdf-engine` (pdf-lib), encryption rejection, page ranges                                       | pdf topics                                               |
| `image`           | Resize/compress/convert/crop/edit                                | `@utilora/image-engine` Canvas/OffscreenCanvas + pure codecs, pixel caps, EXIF                           | image topics                                             |
| `audio`           | Audio metadata/trim/later transcode                              | `@utilora/media-engine` (inspect, WAV trim), FFmpeg.wasm caution, lazy worker adapter requirement        | audio topics                                             |
| `video`           | Video metadata/trim/later transcode                              | media-engine metadata + explicit remote-compute/WebCodecs feasibility boundary                           | video topics                                             |
| `data-processing` | CSV/JSON/TSV/XML conversion/filter/aggregate                     | `@utilora/data-engine` + `@utilora/text-engine` limits/prototype/formula protection                      | files/text/data topics                                   |
| `developer`       | Formatters/validators/hash/encode utilities                      | `@utilora/text-engine` safe parsers/regex safety, Worker-compatible pure contract                        | developer topics                                         |
| `generator`       | QR/UUID/identifier/visual generators                             | `ctx.randomUUID` secure randomness, lazy renderer import, no analytics payloads                          | generators topics                                        |
| `visualization`   | Chart/stat interactive tools                                     | `@utilora/calculator-engine` statistics + `chartData` contract, accessible table alternative             | calculators/studio topics                                |

Each template includes: registry metadata, Zod input/output schemas, shared engine usage guidance, execution adapter placeholder, UI hook, validation guidance, error handling, progress/cancellation notes, result/export expectations, SEO metadata suggestions, MCP/API exposure notes and test stub. Templates intentionally throw `NOT_IMPLEMENTED` until a developer implements the real operation; placeholders must not be published.

## Worked reference implementation

The fastest path is to copy patterns from the 14 Phase 2 reference tools in `packages/tool-registry/index.ts` and their `tool-ui.ts` configs/result renderers:

- PDF: `pdf_inspector`, `pdf_page_extractor`, `pdf_page_rotator`, `pdf_page_previewer`.
- Image: `image_resizer`, `image_compressor`, `image_converter`, `image_cropper`.
- File/archive: `archive_zip_creator`, `archive_zip_inspector`; existing `sha256_checksum` supports `fileId`.
- Data/text: `csv_to_json`, `json_to_csv`, `text_encoding_converter`.
- Media: `media_metadata_inspector`.

See `docs/ADDING_A_TOOL.md` for the complete checklist and verification commands.
