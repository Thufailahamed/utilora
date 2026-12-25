# Utilora

Everything you need. All in one place.

Utilora is a universal toolkit for humans, developers and AI agents. It follows a **website-first development strategy**: the public website, backend API, universal tool registry, shared tool engines, MCP servers, developer portal, Agent Hub, SDKs/CLI and administrative dashboard come first. Native iOS and Android development is deferred until explicitly authorized; the existing Expo app under `apps/mobile` is preserved for a future mobile track.

- Current state and verification: [Phase 4 report](docs/PHASE_4_REPORT.md) · [Phase 4 image test report](docs/IMAGE_TEST_REPORT.md) · [Image capability matrix](docs/IMAGE_CAPABILITY_MATRIX.md) · [Phase 3 report](docs/PHASE_3_REPORT.md) · [PDF test report](docs/PDF_TEST_REPORT.md) · [Phase 2 report](docs/PHASE_2_REPORT.md) · [Phase 2 test report](docs/PHASE_2_TEST_REPORT.md) · [Phase 1 report](docs/PHASE_1_REPORT.md) · [Phase 0 report](docs/PHASE_0_REPORT.md)
- Strategy and roadmap: [Roadmap](docs/ROADMAP.md) · [Future mobile development](docs/FUTURE_MOBILE_DEVELOPMENT.md) · [Phase 5 handoff](docs/PHASE_5_HANDOFF.md) · [Phase 4 handoff (historical)](docs/PHASE_4_HANDOFF.md) · [Phase 3 handoff](docs/PHASE_3_HANDOFF.md)
- Image limits completion: [Local AI models](docs/IMAGE_AI_MODELS.md) · [OCR + OSD](docs/IMAGE_OCR.md) · [HEIC codecs](docs/IMAGE_CODECS.md) · [Browser compatibility](docs/IMAGE_BROWSER_COMPATIBILITY.md) · [Workflows](docs/IMAGE_WORKFLOWS.md) · [Model licenses](docs/IMAGE_MODEL_LICENSES.md)
- Architecture: [Web page architecture](docs/WEB_PAGE_ARCHITECTURE.md) · [Information architecture](docs/INFORMATION_ARCHITECTURE.md) · [Design system](docs/DESIGN_SYSTEM.md) · [Tool page templates](docs/TOOL_PAGE_TEMPLATES.md)

## Local development

Use Node 24 and pnpm 10.30.0. From the repository root:

```sh
pnpm install
pnpm test
pnpm typecheck
pnpm lint
pnpm --filter @utilora/web dev
pnpm --filter @utilora/api migrate
pnpm --filter @utilora/api dev
pnpm --filter @utilora/admin dev
```

The website defaults to http://localhost:3000, API to http://localhost:8787, and admin to http://localhost:3001. The preserved mobile app source requires an Expo-compatible device or simulator, but native development is deferred in current phases.

```sh
node packages/cli/index.ts tools list
node packages/cli/index.ts tools execute percentage_calculator --input input.json
node apps/mcp-server/index.ts
```

Remote API execution requires an authorized API key and a migrated D1 database. Local tool execution is guest-first. No live payments, advertisements, cloud deployment, package publication or app-store submission are enabled. Advertising integration is consent-aware and configuration-gated; it stays inactive unless an operator explicitly configures it and a visitor allows ads. See [docs/ADVERTISING.md](docs/ADVERTISING.md).

## Repository map

- `apps/web` — Next.js public website, developer portal, Agent Hub and PWA.
- `apps/admin` — protected administrative dashboard.
- `apps/api` — Hono Cloudflare Worker API with D1 migrations.
- `apps/mcp-server` — local stdio and remote Streamable HTTP MCP servers.
- `apps/mobile` — preserved Expo app foundation (native development deferred).
- `packages/tool-registry` — canonical categories, subcategories, tools, collections and schemas, plus the generated lightweight `catalog.ts` used by browser bundles (`pnpm catalog:generate`).
- `packages/tool-runtime`, `packages/workflow-engine`, `packages/tool-transfer`, `packages/batch-engine`, `packages/processing-router`, `packages/worker-runtime`, `packages/wasm-runtime`, `packages/platform-adapters`, `packages/product-infrastructure`, `packages/design-tokens` — shared execution/processing infrastructure.
- `packages/file-core`, `packages/pdf-engine`, `packages/image-engine`, `packages/text-engine`, `packages/data-engine`, `packages/archive-engine`, `packages/calculator-engine`, `packages/media-engine` — universal file model and reusable processing engines.
- `templates/tools/*.ts`, `scripts/create-tool.mjs` — unpublished tool templates and `pnpm utilora:create-tool` scaffolding.
- `packages/sdk-typescript`, `sdks/python`, `packages/cli` — developer clients (workspace sources, not published packages).
- `docs/` — architecture, phase reports, inventory and strategy documents.
