# Text and File API

The REST API is the existing execution gateway; Phase 5 added no new API
architecture.

## Discovery and execution

- `GET /api/v1/tools` → 161 tools that declare the `api` platform (all Phase 5
  text and file tools included).
- `GET /api/v1/tools/:id` → metadata and input/output schemas.
- `POST /api/v1/tools/:id/execute` → validated execution with the same registry
  contract as the web app.
- Authentication: `Authorization: Bearer <UTILORA_API_KEY>`; API keys carry
  scopes such as `tools:execute`, `files:write`, `files:read`, `jobs:write`,
  `jobs:read`.
- Usage is metered through the existing credit system; quotas are enforced
  atomically.

## SDKs and CLI

TypeScript SDK (`@utilora/sdk-typescript`):

```ts
const client = new UtiloraClient("https://api.utilora.com", apiKey);
const result = await client.execute("remove_duplicate_lines", {
  text: "a\nb\na",
});
// or typed: await client.executeTyped("remove_duplicate_lines", { text });
```

Python SDK: `client.execute("remove_duplicate_lines", { "text": "a\nb\na" })`.

CLI (generic registry interface, works for every tool):

```bash
utilora tools list
utilora tools search "duplicate lines"
utilora tools describe remove_duplicate_lines
utilora tools execute remove_duplicate_lines --input input.json
# or pipe JSON on stdin; add --remote to use the configured API
```

Dedicated `utilora pdf …` and `utilora image …` commands remain unchanged.
Phase 5 did **not** add `utilora text …` or `utilora files …` subcommands, so
those are not documented as working.

## Files

- Inline byte arrays are capped at 4 MB in request bodies.
- Multipart file uploads go through the files endpoint (16.5 MB) and require
  configured R2 storage; without it the API returns an honest
  `STORAGE_NOT_CONFIGURED`.
- Structured `fileId` references are owner-scoped and expire.
- Text tools are pure JSON and need no storage.

## Error handling

Invalid inputs, unsafe archives, malformed encodings and unsupported formats
return structured errors with codes and human-readable messages; a failed tool
never returns a partial success disguised as completed.
