# Developer Capability Matrix

Generated from the canonical Phase 8 catalog.

| Group | Name                             | Capabilities | Distinct tools used |
| ----- | -------------------------------- | -----------: | ------------------: |
| A     | JSON and structured data         |           15 |                   2 |
| B     | Code formatting and minification |           15 |                   1 |
| C     | Encoding and decoding            |           15 |                   3 |
| D     | Cryptography and security        |           15 |                   2 |
| E     | Web development and CSS          |           15 |                   1 |
| F     | API and networking               |           15 |                   1 |
| G     | Database and data engineering    |           10 |                   1 |
| H     | Programming and debugging        |           10 |                   1 |
| I     | DevOps and configuration         |           10 |                   1 |

## Execution environments

| Tool family                         | Environments                                                                |
| ----------------------------------- | --------------------------------------------------------------------------- |
| 8 pure developer groups             | browser, Node, Worker; web, API, remote/local MCP, SDK, CLI                 |
| API/network group (`developer_api`) | browser and Node only; web, local MCP, CLI, SDK. Not the remote API Worker. |
| Existing developer tools            | browser, Node, Worker through their published platform sets                 |

## Honest boundaries

- Browser HTTP requests are subject to CORS; a failed browser request does not prove a server is down.
- XML schema validation is a bounded XSD element-name check, not full XSD type/cardinality validation.
- TOML validation covers a documented common subset.
- Clothing, shoe and ring sizes are approximate regional mappings.
- JWT decoding is not signature verification.
- Live WebSocket and DNS modes depend on network availability; deterministic examples use offline/fixture modes.
