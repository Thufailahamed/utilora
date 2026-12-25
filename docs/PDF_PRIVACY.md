# PDF Privacy (Phase 3)

## Processing locations

| Surface                                 | Location                                         | Upload?                                                  | Retention                                                                                                                          |
| --------------------------------------- | ------------------------------------------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Website PDF tools (all 47)              | User's browser (in-memory bytes, local calendar) | No                                                       | Execution lifecycle; temporary file refs in memory expire after 30 min or on Reset/leave; object URLs revoked; no account required |
| Local MCP server                        | Local Node process                               | No                                                       | Process memory only                                                                                                                |
| CLI (`utilora pdf …`)                   | Local Node process                               | No                                                       | Files written only to user-specified output paths with overwrite protection                                                        |
| SDK (local tool execution)              | Local Node/browser                               | No                                                       | In-memory                                                                                                                          |
| REST API / remote MCP (authorized)      | Utilora Cloudflare Workers/D1/R2 when configured | Only when explicitly called with API key and file scopes | 30-min temporary files, 60-min job results, owner-scoped, automatic cleanup; `STORAGE_NOT_CONFIGURED` when R2 absent               |
| Office → PDF / paid conversion services | Not implemented                                  | n/a                                                      | n/a                                                                                                                                |

Every PDF tool page displays local-processing privacy copy (`pdfPrivacy` in `pdf-tool-ui.ts`) matching actual behavior. HTML/SVG tools never fetch remote resources.

## Data not collected

- No PDF bytes, text, filenames, passwords, signatures, form values, metadata values, OCR text or document previews are logged, sent to analytics, or stored in workspace saves.
- `double-check`: PDF tools do not include raw inputs in `processing` notes; admin `/processing` shows aggregate counts/flag states only.
- Runtime observer metrics are payload-free (counts/durations/status only).

## Local-only state

- Favorites/recents use existing localStorage helpers (device-only, clearable in Settings). PDF homepage recent/favorite chips read those lists and are filtered to PDF tools; no fake history.
- Temporary tool results and transfers stay in browser memory temp stores with TTL; Settings → Temporary files lets users clear them with confirmation.
- Signatures: draw pad/typed/upload data exist only in React component state while the page is open; never written to storage or uploaded. No signature capture persistence.
- Redaction: all pages rendered and rebuilt in browser/node memory; original and output bytes exist only for the execution/download.
- Passwords: protect/unlock values are React state; inputs use password type; never persisted/logged/transferred. Result saving strips binary and does not save input passwords.
- OCR: Tesseract worker/WASM/model assets are same-origin `/ocr/`; language model loaded lazily; images/text never leave browser; no remote AI service.

## Network behavior

- Browser PDF tools make no network requests for document content. Same-origin static assets fetched lazily: PDF.js worker/CMaps/fonts (`/pdfjs/`), Tesseract worker/WASM/model (`/ocr/`), JS chunks. CSP `connect-src` allows only self + configured API origin (and ad origins only if ads configured+consented); `img-src` self/data/blob (+ ad origins only when configured).
- `standardFontDataUrl`/`cMapUrl` point to same-origin assets.
- No external AI services, telemetry endpoints, URL-to-PDF fetchers or conversion APIs are called.

## Remote honesty

- Tools requiring Canvas/OCR/Office are not advertised as remote API/MCP tools in Workers (platforms restricted). For API-listed PDF tools, remote execution happens only via an authorized API/MCP call, and jobs use private expiring R2 storage when configured. Local processing failure never triggers automatic upload.
- Office-to-PDF is unpublished until an isolated conversion service, explicit user consent/upload flow, private R2 and legal review exist.

## User controls

- Cancel long-running operations (page rendering/OCR between pages/compression loops check abort signals).
- Reset clears selected files/inputs; temporary file store expiry (30 min) and Settings clear button remove temp refs.
- No mandatory registration for processing/downloading standard PDF tools.
