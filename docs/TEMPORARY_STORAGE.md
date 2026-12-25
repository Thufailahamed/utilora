# Temporary Storage and Cleanup

Utilora treats temporary processing files as sensitive, owner-scoped, expiring resources. Files are never persisted unnecessarily and never exposed through public URLs.

## Adapters

`@utilora/file-core` defines `TempStorageAdapter` (`put`, `get`, `delete`, `list`, `cleanup`, `stats`, `clearOwner`) and provides:

1. **Memory store** (`createMemoryTempStore`) — used by the web workbench (`apps/web/lib/processing-files.ts`) and tests. Options: `maxTotalBytes` (web: 192 MB), `maxEntryBytes` (16 MB), `maxEntries` (400), `defaultTtlMs` (30 minutes), injectable clock. `put` enforces quotas; `get`/`delete` require matching `ownerId`; `cleanup` removes expired entries; `list` returns metadata without bytes; `stats` reports count/bytes/limits; `clearOwner` deletes all entries for an owner. `startCleanupTimer` runs periodic cleanup (60s in the web workbench), with an unref'd timer in Node.
2. **Browser store** (`createBrowserTempStore` in `@utilora/file-core/browser`) — metadata in IndexedDB (`utilora.temp-files`), bytes in Origin Private File System (`utilora-temp/<id>.bin`) when OPFS is available, otherwise bytes fall back to IndexedDB. Same ownership, TTL, quota and cleanup semantics. Available for future persistence flows; the Phase 2 workbench intentionally uses in-memory storage for fastest cleanup and no disk retention unless a future feature explicitly opts in.
3. **Node store** (`createNodeTempStore` in `@utilora/file-core/node`) — creates a unique per-store directory (`os.tmpdir()/utilora-temp-<prefix>/<uuid>`) with mode `0700`; each file is written with mode `0600`; cleanup deletes expired files; `dispose()` removes the directory. `readAllowedFile`/`streamAllowedFile` enforce allowed-directory boundaries with `realpath` and `O_NOFOLLOW` for user-provided files.
4. **Cloudflare R2 (remote)** — authorized uploads/outputs are stored under `files/<accountId>/<fileId>` or `jobs/<accountId>/<jobId>/…`, with D1 metadata (`temporary_files`) storing owner, MIME, format, size, R2 key, creation/expiry (30 min files, 60 min jobs). A scheduled cron cleans expired rows and R2 objects. No bucket is configured in the repository; API returns `STORAGE_NOT_CONFIGURED` when `FILES` is absent.

## Ownership and temporary identifiers

IDs are random UUID/token-prefixed values (`tmp_…`, `owner_…`, API UUIDs). The browser workbench generates a random local owner id stored in `localStorage` under `utilora.temporary.owner` (not a fingerprint, not sent anywhere) so another browser profile/session cannot read another owner's entries even if an ID leaks. API files/jobs are scoped to the authenticated API key's `account_id`; cross-account reads return 404. Tool-to-tool transfers are additionally owner-scoped in `@utilora/tool-transfer`.

## Lifecycle and cleanup

- **Browser memory:** 30-minute TTL, cleaned every 60s and on access; reset/navigation preserves the JS module store across client-side tool-to-tool navigation but clears on full page reload; Settings → Local storage → Temporary processing files shows counts/bytes and clears them with confirmation.
- **Object URLs:** preview components create blob URLs in `useEffect` and revoke on cleanup; download manager revokes object URLs after triggering the download; export manager `releaseAll()` revokes leftovers. Preview object URLs never appear in URLs or storage.
- **Cancelled/failed executions:** no output file is written for incomplete tools; web file store API supports cleanup of intermediate workflow files (`cleanupExecutionFiles`), and workflows delete intermediate outputs not referenced by final outputs.
- **Node temp:** TTL + explicit `dispose`; tests verify ownership isolation and traversal rejection.
- **Remote:** TTLs stored in D1; cron deletes expired file and job result objects; DELETE `/api/v1/files/:id` removes R2 object + D1 row; job cancellation marks state cancelled (result objects expire by TTL).

## Retention documentation

| Environment                                 | Storage                       | Default TTL | Max file            | Manual clear                                  |
| ------------------------------------------- | ----------------------------- | ----------- | ------------------- | --------------------------------------------- |
| Browser workbench                           | In-memory map (JS)            | 30 min      | 16 MB (legacy 1 MB) | Settings → Clear temporary files; page reload |
| Browser persisted store (available adapter) | OPFS + IndexedDB metadata     | 30 min      | 16 MB               | Adapter clearOwner/cleanup                    |
| Node CLI/MCP local temp                     | OS temp dir, owner-only perms | 30 min      | 16 MB               | `dispose()` / cleanup                         |
| API uploads & outputs (R2)                  | R2 + D1 `temporary_files`     | 30 min      | 16 MB               | DELETE endpoint / cron cleanup                |
| Remote job results (R2)                     | R2 + D1 `processing_jobs`     | 60 min      | schema limits       | Cron cleanup / expiry 410                     |

Never persist sensitive files unnecessarily; saving an input into the local workspace file library requires an explicit user action and consent copy.
