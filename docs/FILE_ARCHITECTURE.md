# File Architecture

The Files division reuses existing engines instead of creating a parallel
processing stack. No new package was added in Phase 5.

## Layers

| Layer           | Location                                           | Responsibility                                                                                             |
| --------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| File foundation | `packages/file-core`                               | Universal file references, content detection, validation policies, safe names, checksums, binary utilities |
| Archive engine  | `packages/archive-engine`                          | ZIP create/inspect/extract, GZIP, TAR/TAR.GZ                                                               |
| Data engine     | `packages/data-engine`                             | CSV/JSON/TSV parsing and tabular helpers (via text-engine)                                                 |
| Text engine     | `packages/text-engine`                             | CSV quoting, strict XML parsing for OOXML, CSV escaping                                                    |
| Contracts       | `packages/tool-registry/file-tools/*`              | Zod schemas, fields, examples, file input/output adapters                                                  |
| Runtime         | `packages/tool-runtime`                            | Validation, timeouts, cancellation, structured file references                                             |
| Web/agents      | `apps/web`, `apps/api`, `apps/mcp-server`, SDK/CLI | Same registry entries, no duplicate logic                                                                  |

## Why no `file-engine` package

The Phase 5 brief suggested a new `file-engine`. The repository already has
`file-core` (foundation), `archive-engine` (archives) and `data-engine` (tabular
data). Creating another package would duplicate ownership and require a new
workspace dependency for no functional gain. Phase 5 therefore extended the
existing engines:

- `file-core/checksums.ts` and `file-core/binary.ts` are new modules.
- `archive-engine/tar.ts` adds USTAR support.
- CRC32 moved to `file-core` (the archive engine re-exports it for
  compatibility).

## Registry layout

`packages/tool-registry/file-tools/` mirrors the text collection:

- `helpers.ts` — injected `define` signature, file source/output schemas,
  byte readers, output emission, safe names, MIME mapping.
- `archive.ts` — ZIP extraction, GZIP, TAR, TAR.GZ.
- `inspection.ts` — file info/type/extension, checksums, binary compare,
  duplicates, entropy.
- `organization.ts` — rename planning, list/size reports, split/join.
- `encoding.ts` — Base64, hex, binary viewer, hex editor.
- `conversion.ts` — CSV/TSV/XLSX and TXT/DOCX.
- `index.ts` — composes and materializes schema defaults into examples.

## File references

Inputs accept inline `bytes` (up to 16 MB local / 4 MB inline byte array) or a
structured `fileId` resolved by `ctx.files.readFile`. Outputs use
`ctx.files.writeFile` and emit a `fileId` when the runtime prefers references;
otherwise they return bounded byte arrays. Binary content is never converted to
Base64 just to cross a tool boundary.

## Platform exposure

File tools declare web, API, remote MCP, local MCP, CLI and SDK where the pure
JS engines are compatible, with `browser`, `node` and `worker` environments.
No tool requires Canvas, native binaries or paid infrastructure.
