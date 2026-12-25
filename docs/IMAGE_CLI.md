# Image CLI Commands

**Package:** `packages/cli/index.ts` (`@utilora/cli`) \
The CLI runs tools locally in Node (`@utilora/tool-runtime` + `@utilora/image-engine`); no network or upload is used.

## 1. Commands

```bash
utilora image resize <input> --width <px> [--height <px>] [--fit stretch|contain|cover] [--format auto|png|jpeg|webp] [--quality 1-100] [-o out] [--force]
utilora image compress <input> [--quality 1-100] [--format auto|jpeg|png|webp|avif] [--max-width px] [--max-height px] [-o out] [--force]
utilora image convert <input> --format <png|jpg|jpeg|webp|avif|bmp|gif> [--quality 1-100] [--background #hex] [-o out] [--force]
utilora image crop <input> --width <px> --height <px> [--x 0] [--y 0] [--format auto|png|jpeg|webp] [-o out] [--force]
utilora image rotate <input> --degrees 90|180|270 [-o out] [--force]
utilora image flip <input> [--direction horizontal|vertical] [-o out] [--force]
utilora image remove-metadata <input> [-o out] [--force]
utilora image palette <input> [--count 2-12]        # prints JSON palette + CSS to stdout
utilora image batch-resize <directory> --width <px> [--height px] [--fit ...] [--format ...] [-o resized-images.zip] [--force]
```

For all file-writing commands: if `-o/--output` is omitted, a default name is derived next to the input; an existing output is **not overwritten** unless `--force` is passed (exit code 1 with JSON error `OUTPUT_EXISTS`). Successful file commands print a JSON summary (output path, format, dimensions, sizes, measured warnings/fields). `palette` prints JSON with hex/RGB/CSS.

`batch-resize` scans the directory (non-recursive), accepts up to 20 supported images, resizes sequentially, reports per-file failures and writes a ZIP; empty directories fail with `NO_INPUT_FILES`. It uses the published `bulk_image_resizer` tool.

## 2. Behavior details

- Inputs are read locally from paths; the CLI is a trusted local operator surface. Tool inputs receive bytes directly; output files are written by the CLI, with `--force` protection.
- All 80 image tools are reachable through generic execution (`utilora tools execute <id> ...` / local MCP) even when only the common workflows have dedicated subcommands.
- AVIF encoding in Node uses Skia via `@napi-rs/canvas`; progressive JPEG/PNG OxiPNG WASM load lazily when relevant.
- Local assets resolve from `apps/web/public/ocr` (`UTILORA_OCR_ASSETS`), `apps/web/public/heic` (`UTILORA_HEIC_ASSETS`) and `apps/web/public/image-models` (`UTILORA_IMAGE_MODELS`); OCR/HEIC/neural tools execute locally through the CLI/Node tool runtime as well as the website.

## 3. Tests

`tests/phase4-cli.test.ts` runs the real CLI as a subprocess in a temp directory: resize, compress, convert to WebP, crop, rotate, flip, metadata strip, overwrite refusal + `--force`, palette, batch-resize ZIP entries and empty-directory error. First test timeout is raised to 30 s to tolerate parallel test-suite CPU load; standalone runtime is a few seconds because each command boots Node and loads native canvas.
