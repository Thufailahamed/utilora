# Processing Privacy

Privacy is a core Utilora differentiator. We communicate processing location accurately and do not display blanket "all files stay on your device" claims for every feature.

## Actual processing locations

| Surface                                     | Processing location                                   | Upload behavior                                                                                                                                                |
| ------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Website reference tools (26 registry tools) | **Local browser** (main thread or local Web Worker)   | No upload. Input files are read into browser memory; temporary outputs stay in browser memory (`webFiles`) and are owner-scoped/expiring.                      |
| Local MCP (`apps/mcp-server` stdio)         | **Local Node.js** on the user's machine               | No network for execution; only configured allowed-directory file reads if explicit local adapter is used; structured `fileId` requires configured local store. |
| CLI (`packages/cli`)                        | **Local Node.js**                                     | Input read from local stdin/file argument; no automatic upload (`--remote` is explicit and authenticated).                                                     |
| REST API direct execute/jobs                | **Utilora Cloudflare infrastructure**                 | Explicit authenticated API call with scopes; structured `fileId` uploads require authorized `POST /api/v1/files` (R2 configured).                              |
| Remote MCP (`apps/mcp-server/remote.ts`)    | Delegates to Utilora API (**Utilora infrastructure**) | Explicit remote MCP setup with bearer key; server forwards to authenticated REST API; no direct tool adapter bypass.                                           |
| SDKs/CLI remote flag                        | **Utilora infrastructure**                            | Explicit remote mode only.                                                                                                                                     |
| SDKs local?                                 | SDK is REST client; CLI/MCP are local execution.      | N/A                                                                                                                                                            |
| Future isolated compute/external AI         | Not configured                                        | Would require explicit consent, provider disclosure and user authorization before upload; not implemented in Phase 2.                                          |

Per-tool `privacy` strings in `apps/web/lib/tool-ui.ts` and tool docs state local processing for reference tools. Tool pages show "Processed in a local Web Worker" or "Processed in your browser" based on actual execution path. API/MCP docs state server-side processing and auth requirements.

## Data minimization & storage

- **Browser:** file bytes and outputs are held in memory (`webFiles`) with 30-minute TTL, 16 MB/file (legacy 1 MB) and 192 MB total quota. No server upload; no localStorage/IndexedDB persistence of processing bytes by default. Saved workspace results store metadata/output only on explicit Save; binary outputs remain temporary until expiry/download (workbench strips raw binary arrays from saved metadata and informs the user). Settings → Local storage shows temporary counts/bytes and clears them with confirmation. Capability detection uses feature checks only and does not fingerprint or persist identifiers beyond a random local owner id.
- **Cache/object URLs:** preview blob URLs revoked on cleanup; download URLs revoked after triggering; no object URL or file ID is put into shareable page URLs except the local `?transfer=` reference id, which is owner-scoped and expires; bytes are never encoded into URLs.
- **Transfers:** local owner-scoped in-memory transfers (30 min TTL), confirmation required before applying; deleted on dismiss or settings clear.
- **Node temp storage:** owner-only permissions (`0700` dir, `0600` files), 30-min TTL cleanup, `dispose()` removal; `readAllowedFile` restricts to allowed directory.
- **API/R2:** uploaded files and outputs live in owner-scoped R2 keys (`files/<account>/<id>`, `jobs/<account>/<job>/...`) with 30/60-min TTLs, D1 metadata rows and cron cleanup; no bucket URLs/public access; `GET` requires owner key; DELETE removes objects; job inputs are not stored in D1; no request payloads in analytics/audit (audit logs only record operation + file id).
- **Cancellations/failures:** no output written for cancelled/failed runtime executions; workflow intermediate temp files are cleaned after completion; cancelled/failed batch items don't persist outputs; request bodies not logged.

## Advertising and analytics compatibility

- Ads remain **disabled by default**; no publisher/slot IDs configured. Consent defaults to unset and is required before any ad script/placement could resolve. When enabled in future, CSP additions only add ad origins; `frame-src`/`img-src`/`media-src` include local blob for previews. Ads are independent of tool execution, progress, downloads and cancellation; they cannot block processing or be mistaken for controls. Reserved ad slot dimensions avoid layout shift.
- No analytics events include file contents, filenames, inputs, outputs, API keys or checksums. Runtime metrics are in-memory and payload-free; admin processing monitoring shows aggregate counts only.
- API keys never logged or placed in URLs; playground keeps keys in memory only.

## Retention summary

Temporary browser files/transfers: 30 min/in-memory until reload or manual clear. Node temp: 30 min + dispose. API uploaded files: 30 min. Remote job results: 60 min. Workspace saved metadata/favorites/recents: local browser storage until user clears. Remote job/execution metadata: D1 records (execution metadata no outputs; job rows/error codes) retained until cleanup; audit log entries for upload operations. No production analytics/revenue/uptime data exists.

## User-facing commitments & gaps

- Tool pages explain local vs remote processing and link privacy/security docs; uploading for API processing is explicit via authorized API calls, never triggered by browser failure (router blocks with `REMOTE_CONSENT_REQUIRED` / `PRIVACY_LOCAL_ONLY`).
- Legal privacy policy/cookies drafts still require counsel review before production; support contact verification, retention schedule approval, GDPR/CCPA data-subject workflows and production advertising consent management are not completed in Phase 2. No claim of verified regulatory compliance is made.
