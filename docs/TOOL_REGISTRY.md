# Tool Registry

The canonical registry lives in `packages/tool-registry`:

- `categories.ts` — 20 product categories across 6 public groups plus 5 internal surfaces; rich descriptions, summary, subcategories, optional taskGroups, presentation template and publication state. `validateRegistry()` enforces 20 product categories.
- `index.ts` — tool definitions (`id`, name, slug, category, description, Zod input/output, example, fields, topics, platforms, environments, limits, `processing` hints, metadata), runtime execution logic, aliases, search and derived helpers. Currently 26 published tools (12 foundation + 14 Phase 2 processing reference tools); heavy engines are dynamically imported inside `execute`.
- `collections.ts` — 8 editorial collections validated against published tool IDs.
- `examples.ts` — validated example outputs.
- `fixtures.ts` — tiny real PNG/JPEG/PDF/ZIP/WAV example byte fixtures used by file-tool examples.
- `generated/` — output directory for unpublished draft scaffolds from `pnpm utilora:create-tool` (not imported by the live registry until implemented and validated).

API highlights: `getTool`, `getToolByRoute`, `getCategory`, `getCollection`, `getToolsForCollection`, `getRelatedTools`, `getToolsForCollection`, `searchTools` (aliases, multi-word, typo), `searchCategories`, `metadata`, `validateRegistry`.

Validation guarantees: unique IDs/routes, category published, every `topics[]` value exists on the category, valid example input/output conform to Zod schemas, metadata/JSON Schema generation succeeds, collections are unique/non-empty and reference real tools. UI/tool copy and platform-specific renderers live outside the registry so the registry stays platform-independent (enforced by ESLint + `scripts/check-boundaries.mjs`).
