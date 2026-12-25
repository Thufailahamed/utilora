# Developer Test Report

Recorded for Phase 8. Only executed checks are listed as passing.

| Check                                | Result                                        |
| ------------------------------------ | --------------------------------------------- |
| `pnpm test`                          | **974 passed**, 27 files                      |
| Developer capability examples        | **120 / 120 executed**                        |
| Developer registry examples          | **13 / 13 developer tools completed in Node** |
| `validateRegistry()`                 | **670 tools valid**                           |
| Phase 8 Playwright, Chrome desktop   | **5 passed**                                  |
| Phase 8 Playwright, Chrome mobile    | **5 passed**                                  |
| Phase 8 Playwright, Firefox + WebKit | **10 passed** (5 per engine)                  |
| Web production build                 | Success, **2,225 static pages**               |
| `pnpm verify:workers`                | Passed; local D1 API and remote MCP Worker    |
| Developer benchmark                  | **46.31 ms** average full-catalog pass        |

The Phase 8 suite covers the toolbox search/filter, JSON tree output, CSS preview in a sandboxed iframe, IPv4 subnet execution and 320 px overflow. Independent engine checks cover known hash values, encodings, unit/IP conversions, round-trips, invalid inputs and missing context.

Not run or unverified: the all-tool **mobile** layout sweep for the 670-tool build (focused mobile Phase 8 journeys and a 320 px overflow check passed), physical iOS/Android devices, a manual screen-reader audit, real staging deployment, automated live DNS/HTTP/WebSocket tests, full XSD validation and full TOML 1.0 parsing. Network tools are local-only by design.
