# Generator Architecture

Phase 9 adds a generator platform without creating a second design system or a parallel tool registry.

- **Engine:** `@utilora/text-engine/generator` contains the canonical 100-capability catalog, eight group definitions, shared result types, template metadata and domain modules for codes, colour, graphics, naming, mock data, documents, education and everyday generation.
- **Registry bridge:** `packages/tool-registry/generator-tools/` turns the eight groups into canonical tools (`generator_codes` … `generator_everyday`) with Zod input/output schemas. The existing `qr_generator` and `uuid_generator` tools remain available and cover two catalog capabilities.
- **Web:** `GeneratorWorkspace` renders live SVG and sandboxed HTML previews, dynamic fields, artifact downloads, saved settings, batch imports, print and PDF export. `/generators` gains a searchable 100-capability toolbox with group filters, favourites, recents and featured creative tools.
- **Templates:** `templates.ts` defines stable template metadata (id, category, capability, defaults, editable fields, preview kind, formats and licence) for documents and visuals. Rendering stays in the capability handler.
- **Workflows:** `GENERATOR_WORKFLOWS` in `@utilora/workflow-engine` chains generator and developer tools with typed bindings, budgets and permission allow-lists. The website runner executes them in the browser.
- **Runtime:** every group tool executes through `@utilora/tool-runtime`, so the REST API, local/remote MCP, SDKs and CLI share the same contracts, authentication, quotas and credits.

All eight generator groups are pure, local-first tools and declare the normal registry platform set (web, API, remote/local MCP, SDK, CLI) with browser, Node and Worker environments. Document PDF export is rendered by the shared PDF engine when `export=pdf` is selected; the engine itself returns printable HTML.

There are **100 capabilities** backed by **10 functional generator tools**: eight group tools plus `qr_generator` and `uuid_generator`. Capabilities are modes; aliases and reversed directions are not counted as separate tools.
