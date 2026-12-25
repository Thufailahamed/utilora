# Developer MCP Integration

The nine Phase 8 group tools are canonical registry entries:

`developer_json`, `developer_code`, `developer_encoding`, `developer_crypto`, `developer_web`, `developer_api`, `developer_database`, `developer_debugging`, `developer_devops`.

Each takes a `capability` enum plus the fields for that group. Every category conversion returns the shared developer output: `output`, `format`, `details`, optional `table`/`tree`/`preview`, `warnings` and `assumptions`. Schemas are generated from the registry definitions, so API/MCP contracts cannot drift from the engine.

The existing `json_formatter`, `base64_converter`, `url_converter` and `sha256_checksum` tools remain available and serve seven of the 120 catalog capabilities.

After Phase 8 the registry has **670 tools**:

- REST API: **583** tools.
- Local MCP: **673** entries (670 tools + 3 discovery).
- Remote MCP: **586** entries (583 tools + 3 discovery).

The network group (`developer_api`) is local-only and is intentionally absent from the remote Worker's platform set. Agents should use the local MCP/CLI for HTTP, DNS and WebSocket work. Authentication, scopes, quotas, credits, idempotency and usage accounting are the existing platform mechanisms, not new ones.

Examples:

```json
{
  "name": "developer_json",
  "arguments": {
    "capability": "jsonpath_test",
    "input": "{\"a\":[1,2]}",
    "path": "$.a[1]"
  }
}
```

```json
{
  "name": "developer_debugging",
  "arguments": { "capability": "semver_compare", "a": "1.2.3", "b": "1.2.4" }
}
```
