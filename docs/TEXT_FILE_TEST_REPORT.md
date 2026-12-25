# Phase 5 Test Report

Recorded on 2026-12-22 in this repository. Only verified results are listed.

## Passing

| Check                                           | Command                                                            | Result                        |
| ----------------------------------------------- | ------------------------------------------------------------------ | ----------------------------- |
| Typecheck (all packages + apps)                 | `PATH="/tmp/utilora-tools/node_modules/.bin:$PATH" pnpm typecheck` | 25/25 turbo tasks passed      |
| Lint                                            | `pnpm lint`                                                        | Clean (0 errors)              |
| Formatting                                      | `pnpm format:check`                                                | All files match Prettier      |
| Unit/integration tests                          | `pnpm test`                                                        | **516 passed**, 25 files      |
| Web production build                            | `pnpm --filter @utilora/web build`                                 | Success, **919 static pages** |
| Phase 5 E2E (Chrome desktop + mobile emulation) | `pnpm exec playwright test e2e/phase5.spec.ts`                     | **13 passed, 1 skipped**      |
| Registry validation                             | `validateRegistry()` in tests                                      | 247 tools valid               |

New Phase 5 test files:

- `tests/phase5-text-engine.test.ts` (33 tests): Unicode counting, multilingual
  segmentation, readability applicability, case conversion, cleaning,
  manipulation, extraction, comparison, encoding round trips, Markdown safety,
  slugs/Lorem/speech plans.
- `tests/phase5-text-tools.test.ts` (19 tests): text catalog counts, per-tool
  execution, Unicode through the registry, regex rejection, extraction,
  encoding round trips, Markdown XSS/URL blocking, speech plan, input limit.
- `tests/phase5-file-tools.test.ts` (20 tests): 40 file tools, ZIP/GZIP/TAR/
  TAR.GZ round trips, traversal rejection, detection, known checksum vectors,
  checksum verification, binary compare, duplicates, entropy, rename plans and
  collisions, filename cleaning, extension warning, split/join byte identity,
  Base64/hex round trips, binary viewer, hex editor bounds, CSV/TSV, CSV/XLSX
  round trip, leading zeros and formulas, TXT/DOCX round trip, malformed OOXML
  rejection.

Updated expectations: registry counts in `core.test.ts`,
`phase1-domain.test.ts`, `website-first.test.ts` (routes, audits, SEO),
`apps/api/api.test.ts`, `apps/mcp-server/mcp.test.ts` and `remote.test.ts`.
Long-running image tests received explicit timeouts because synchronous neural
inference can exceed the 5-second default under a loaded host.

## Not run / unverified

| Item                                           | Reason                                                                                   |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Firefox/WebKit compatibility for Phase 5 tools | Compat config covers Phase 2 + Phase 4 specs only                                        |
| Physical Android/iOS devices                   | No device access in this environment                                                     |
| Admin and API production builds after Phase 5  | Not rebuilt in this phase; typecheck covers their sources                                |
| Mobile export (iOS/Android bundle)             | Shared packages changed; export should be run before release                             |
| Python SDK tests                               | Not run in this phase                                                                    |
| Browser benchmarks                             | `scripts/browser-benchmarks.mjs` not run; Node numbers only in `TEXT_FILE_BENCHMARKS.md` |
| Manual screen-reader audit                     | Requires VoiceOver/NVDA walkthrough                                                      |
| External Excel/Word validation                 | No independent office parser available locally; round trips use Utilora's own readers    |
| 7Z extraction                                  | No decoder; tool not published                                                           |
| Real R2/D1/Worker remote execution             | Requires staging deployment and explicit approval                                        |

## Counts after Phase 5

- Registry tools: 247 (144 before).
- Text category: 71 (70 Phase 5 catalog tools + the existing encoding converter).
- Files category: 40.
- Local MCP tools: 250. Remote MCP tools: 164. API tools: 161.
- Web static pages: 919.
