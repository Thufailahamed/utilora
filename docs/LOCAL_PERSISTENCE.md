# Local Persistence

Daily utilities are local-first. Personal data is stored in the browser and never uploaded by default.

## Storage

| Data                                                                                                | Where                      | Why                                                      |
| --------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------- |
| Workspace lists, calendar events, matrix entries, dashboard lists, timer preferences, focus history | `localStorage`             | Simple, synchronous, survives reloads, easy to delete.   |
| Existing saved results, files and workspace collections                                             | IndexedDB (`workspace-db`) | Larger payloads already handled by the shared workspace. |

Keys use the `utilora.daily.` prefix (`utilora.daily.<toolId>` for data, `utilora.daily.setting.<key>` for preferences).

## Envelope format

```json
{
  "app": "utilora-daily",
  "version": 1,
  "toolId": "todo_list",
  "savedAt": "2026-12-23T10:00:00.000Z",
  "items": [
    { "id": "…", "title": "…", "done": false, "createdAt": 1766484000000 }
  ]
}
```

## Safety rules

- **Validation:** imported files must be objects with an item array; keys are limited to strings, finite numbers, booleans and null; strings are capped; forbidden keys (`__proto__`, `constructor`, `prototype`) are dropped.
- **Versioning:** a file from a newer schema is rejected with a readable message instead of being half-read.
- **Migration:** a legacy bare array is migrated to version 1 rather than discarded.
- **Recovery:** corrupted values are read as far as possible and the user is told; nothing is silently overwritten.
- **Merge:** imports merge by item id, keeping existing items, or replace when the user explicitly chooses.
- **Undo/redo:** 50 states per collection.
- **Deletion:** "Clear all" requires confirmation and removes the key. The dashboard deletes only its own keys.
- **Quota failures:** a failed write never breaks the in-memory session.

## Limits

- 200 rows are parsed per text input; collections cap at 500 items in the envelope helpers.
- Import files are capped at 2 MB.
- `localStorage` is per browser and per device: no sync, and clearing site data removes everything. Users are told to export a JSON backup first.

## Export formats

JSON (full envelope), CSV (formula-neutralized), TXT, ICS (calendar events), SVG/PNG (charts/clocks where offered) and print/PDF through the shared PDF engine.
