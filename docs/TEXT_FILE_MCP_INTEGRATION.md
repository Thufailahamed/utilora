# Text and File MCP Integration

MCP tools are generated from the canonical registry; no separate definitions
were added.

## Exposure

- **Local MCP:** 250 tools listed (247 registry tools plus 3 server extras).
- **Remote MCP:** 164 tools (every registry tool that declares the
  `remote-mcp` platform, including all Phase 5 text and file tools).
- Every Phase 5 tool has a stable ID, description, Zod input/output schema,
  declared platforms and environments, timeout and size limits. Error codes
  come from the runtime (`INVALID_INPUT`, `FILE_UNAVAILABLE`, `TIMEOUT`,
  `CANCELLED`, `INVALID_RESULT`, …).
- Example requests and responses are the registry `example` and the generated
  `exampleOutputs` used by validation.

## File references

Agent-facing file tools accept either inline bytes (small payloads) or a
structured `fileId` reference resolved by the runtime file store. Outputs
prefer `fileId` references when the environment provides a file store, so large
binary payloads do not travel as Base64 through the model context.

## Permissions

- The MCP server exposes only registered tools; there is no unrestricted
  filesystem tool.
- The tools never read arbitrary paths: they receive bytes or owner-scoped file
  references.
- Archive extraction is in-memory and bounded; nothing is written to a
  privileged location.
- No tool executes a binary, macro or shell command.

## Verification

`apps/mcp-server/mcp.test.ts` and `remote.test.ts` pass with the updated counts
(250 local, 164 remote). External MCP OAuth against a deployed server remains
unverified in this environment.
