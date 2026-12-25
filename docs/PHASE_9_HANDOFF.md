# Phase 9 Handoff

## Complete in Phase 8

- 120 developer capabilities across 13 functional tools.
- Nine developer group tools plus the preserved existing developer tools.
- Developer workspace and searchable `/developer` toolbox.
- 120 marketing metadata entries and the Phase 8 catalog/matrix/checklist.
- Chrome, Firefox and WebKit journeys; registry, API and MCP count updates.

## Next priorities

1. **Connected developer workflows.** The workflow engine exists, but the requested chains (JSON validate → format → TypeScript, CSV → JSON → schema, API response → JSONPath, text → Base64 → SHA-256, OpenAPI → cURL, CSS → code, SQL schema → diagram) still need typed workflow definitions and a website runner.
2. **Editor depth.** Add a rich editor (Monaco/CodeMirror) only after measuring bundle cost, plus inline error squiggles and per-language completions.
3. **Full XSD and TOML validation.** Current implementations are documented bounded subsets. Adopt a maintained, licence-reviewed parser before claiming full conformance.
4. **Live network testing.** Add a network-tagged browser smoke test for DNS/HTTP/WebSocket; keep deterministic fixtures in CI.
5. **SSRF hardening.** If network tools are ever proposed for server execution, add DNS resolution checks, rebinding protection, egress allowlists and redirect validation first.
6. **Deployment and devices.** Real staging deployment, production Cache API checks, physical iOS/Android and a manual screen-reader audit remain unverified.

## Gotchas

- Use `PATH="/tmp/utilora-tools/node_modules/.bin:$PATH"`.
- Rebuild the web app before Playwright; it runs against the production build.
- After catalog changes run `node --experimental-strip-types scripts/generate-developer-docs.mjs`, `scripts/generate-example-outputs.mjs` (+ Prettier), `scripts/generate-tool-catalog.mjs` and `scripts/generate-page-inventory.mjs`.
- Registry counts: 670 total, 583 API, 673 local MCP, 586 remote MCP.
- The network group is local-only by design.
