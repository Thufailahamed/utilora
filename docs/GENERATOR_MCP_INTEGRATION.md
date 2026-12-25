# Generator MCP Integration

The eight Phase 9 group tools are canonical registry entries:

`generator_codes`, `generator_random`, `generator_design`, `generator_text`, `generator_data`, `generator_documents`, `generator_education`, `generator_everyday`.

Each takes a `capability` enum plus the fields for that group. Every capability returns the shared generator output: `output`, `format`, `details`, optional `table`/`preview`/`artifacts`, `warnings` and `assumptions`. Artifacts carry a safe name, MIME type, format and either text or base64 content. Schemas are generated from the registry definitions, so API/MCP contracts cannot drift from the engine.

The existing `qr_generator` and `uuid_generator` tools remain available and cover two of the 100 catalog capabilities.

After Phase 9 the registry has **678 tools**:

- REST API: **591** tools.
- Local MCP: **681** entries (678 tools + 3 discovery).
- Remote MCP: **594** entries (591 tools + 3 discovery).

All eight groups are exposed on the remote API Worker because they are pure JavaScript. The network-flavoured Phase 8 `developer_api` group remains local-only. Generator documents, datasets and secrets are returned only to the caller; they are never logged or persisted automatically. Authentication, scopes, quotas, credits, idempotency and usage accounting are the existing platform mechanisms.

Examples:

```json
{
  "name": "generator_codes",
  "arguments": {
    "capability": "qr_wifi",
    "ssid": "Guest",
    "password": "change-me",
    "encryption": "WPA"
  }
}
```

```json
{
  "name": "generator_random",
  "arguments": { "capability": "password", "length": 24, "count": 5 }
}
```

```json
{
  "name": "generator_documents",
  "arguments": {
    "capability": "invoice",
    "export": "pdf",
    "documentNumber": "INV-1"
  }
}
```

SDK and CLI clients are generated from the same registry, so no separate generator client is needed.
