# Developer Architecture

Phase 8 adds a developer toolkit without creating a second design system or a parallel tool registry.

- **Engine:** `@utilora/text-engine/developer` contains the 120-capability catalog, group definitions, shared result types and domain modules for structured data, code, encoding, crypto, web/CSS, API/network, database, debugging and DevOps.
- **Registry bridge:** `packages/tool-registry/developer-tools/` turns the nine new groups into canonical tools (`developer_json` through `developer_devops`) with Zod input/output schemas. Four existing developer tools (`json_formatter`, `base64_converter`, `url_converter`, `sha256_checksum`) continue to serve seven catalog capabilities.
- **Web:** `DeveloperWorkspace` renders code editors, dynamic fields, output/table/tree/preview tabs, search/replace, preferences, fullscreen, split/stacked layouts and import/export. `/developer` gains a searchable 120-capability toolbox with favorites, recents, shortcuts and API/MCP links.
- **Runtime:** every group tool executes through `@utilora/tool-runtime`, so the REST API, local/remote MCP, SDKs and CLI share the same contracts, authentication, quotas and credits.

The network group is deliberately local-only (`web`, `local-mcp`, `cli`, `sdk`; browser/Node). It is not exposed on the remote API Worker. Pure groups use the normal registry platform set.

There are **120 capabilities** backed by **13 functional tools**: nine group tools and four pre-existing tools. Capabilities are modes; aliases and reversed directions are not counted as separate tools.
