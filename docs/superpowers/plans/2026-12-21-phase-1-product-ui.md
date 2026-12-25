# Utilora Phase 1 — Product UI/UX Implementation Plan

> **For agentic workers:** Execute task-by-task, keep steps checkable, and update the status when a task is verified. Use `- [ ]` syntax for tracking.

**Goal:** Deliver a cohesive, navigable, accessible and well-organized Utilora product across the website, native mobile app, developer portal, Agent Hub and administrative dashboard without changing the live visual identity or fabricating tools, usage data or analytics.

**Architecture:** The canonical tool registry remains in `packages/tool-registry`; it is extended with category presentation metadata, task groups and editorial collections. The website uses registry-driven route templates plus focused client components backed by local storage (localStorage + IndexedDB). Developer, agent, workflow, auth and company pages are registry/config-driven. Admin and mobile consume the updated `@utilora/design-tokens`, which mirrors the live neutral ink + lime web theme.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript 5.9, Expo Router / React Native, SQLite, Vitest, Playwright + axe-core.

**Spec:** User-provided Phase 1 brief plus `docs/PHASE_1_UI_UX_AUDIT.md`.

## Global Constraints

- Preserve the live theme: neutral surfaces (`#f7f7f7` / `#181818`), ink controls, lime accent (`#d3fa72`), Geist typography, asterisk logo, rounded shapes and existing category tones.
- Do not add a competing category registry; use `packages/tool-registry/categories.ts`.
- Do not fabricate tools, popularity, user history, analytics, revenue, uptime or auth success.
- Unpublished categories and unfinished/private pages must be `noindex`; they must not appear as functional tools or in primary navigation as if live.
- Do not upload local files automatically; local file storage requires an explicit user action.
- All destructive local actions require confirmation.
- Preserve existing URL paths and tool business logic; add redirects/compatibility where needed.
- No deployment or publication.

## Review Focus

- **Deep-link/query state:** opening `/tools?category=developer&view=list&q=json` or `/search?q=percent` must render the matching filtered state and survive refresh without hydration errors.
- **Unpublished category navigation:** `/pdf`, `/learn`, `/games` etc. must render an informative noindex boundary with no fake cards and working links back to live tools.
- **Local persistence and privacy:** favorites, recents, saved results, collections, files, downloads, workflow history and theme must survive reload; privacy toggles must actually stop recording; destructive deletes ask first.
- **Empty/unavailable states:** workspace sections, agent tools, auth/account, admin pages with no backend must clearly explain status and provide recovery/navigation; never show fake data or dead controls.
- **Accessibility and responsive overflow:** command palette/drawer focus and Escape behavior, 44px touch targets, and no horizontal overflow at 320–1920px and on narrow native screens.

---

### Task 1: Canonical IA, categories, collections and theme tokens

**Files:**

- Modify: `packages/tool-registry/categories.ts`
- Create: `packages/tool-registry/collections.ts`
- Modify: `packages/tool-registry/index.ts`
- Modify: `packages/design-tokens/index.ts`
- Test: `tests/core.test.ts`, `tests/phase1-domain.test.ts`

**Interfaces:**

- Produces: `categories` entries with `group`, `description`, `subcategories`, `taskGroups`, `platforms`, `published`; `categoryGroups`; `editorialCollections`; `getCategory(id)`, `getCollection(slug)`, `getToolsForCollection(slug)`, `getRelatedTools(tool)`, `searchCategories(query)`, `searchTools(query, platform?)`.
- Preserves: all tool IDs, slugs, URLs, Zod contracts and execute functions.

- [ ] Write failing tests for category metadata completeness, 20 product category ids, editorial collections containing only published tool IDs, related-tool fallback, typo search and category search.
- [ ] Extend canonical category registry and add editorial collections; update `validateRegistry()` to validate collection tool IDs and mappings.
- [ ] Update design tokens to the live theme and expose `light`, `dark`, `categoryTones` and compatibility fields.
- [ ] Run registry validation and unit tests.

### Task 2: Web design system, storage and shared primitives

**Files:**

- Modify: `apps/web/app/globals.css`, `apps/web/app/motion.css`
- Create: `apps/web/app/components/ui/*`, `apps/web/lib/local-store.ts`, `apps/web/lib/workspace-db.ts`, `apps/web/lib/catalog.ts`, `apps/web/lib/tool-icons.tsx`, `apps/web/lib/use-local.ts`
- Preserve compatibility re-exports in `apps/web/app/components/catalog.tsx`

**Interfaces:**

- Produces: `Button`, `IconButton`, `Badge`, `EmptyState`, `ErrorState`, `Skeleton`, `Breadcrumbs`, `SectionHeading`, `Dialog`, `ConfirmDialog`, `ToastProvider/useToast`, `AdSlot`, `ToolCard`, `CollectionCard`, `CategoryCard`, `SearchTrigger`.
- Storage APIs: `readList`, `writeList`, `toggleFavorite`, `setFavorite`, `readRecents`, `recordRecent`, `readSettings`, `updateSettings`, `collections`, `projects`, `downloads`, `workflowRuns`, `savedResults`/`localFiles` IndexedDB helpers.

- [ ] Add failing pure-storage tests for settings/collection/project/download reducers or run typecheck/lint and Playwright persistence tests after implementation.
- [ ] Rewrite global CSS around the existing tokens, including responsive, focus, reduced-motion and print-safe utility styles.
- [ ] Implement storage modules and shared UI primitives.
- [ ] Wire toast provider and offline foundation into root layout.

### Task 3: Global navigation, mega menus, command palette, footer and search

**Files:**

- Create: `apps/web/app/components/site-header.tsx`, `command-palette.tsx`, `mobile-drawer.tsx`, `site-footer.tsx`, `search-trigger.tsx`, `account-menu.tsx`
- Modify: `apps/web/app/layout.tsx`, `apps/web/app/components/theme.tsx`
- Create: `apps/web/app/search/page.tsx`, `apps/web/lib/search.ts`, `apps/web/app/components/search-experience.tsx`

- [ ] Implement accessible desktop mega menus (Tools, Calculators, Create, Developers) with category groups, published counts, featured tools and description.
- [ ] Implement mobile drawer with search, expandable groups, popular tools, workspace/favorites/recent, developer and account links.
- [ ] Implement Cmd/Ctrl+K command palette with grouped results, recents/favorites, keyboard navigation, Escape/focus return and search highlighting.
- [ ] Implement URL-backed `/search` results page with category/platform filters, sorting, counts, alternatives and empty state.
- [ ] Update footer with Product, Categories, Developers, Company, Support and Legal groups.

### Task 4: Homepage, tools directory, explore and category templates

**Files:**

- Modify: `apps/web/app/page.tsx`
- Create: `apps/web/app/components/home/*`, `apps/web/app/tools/page.tsx`, `apps/web/app/explore/page.tsx`, `apps/web/app/components/tools-directory.tsx`, `apps/web/app/collections/page.tsx`, `apps/web/app/collections/[slug]/page.tsx`
- Replace: `apps/web/app/[category]/page.tsx`, create `apps/web/app/components/category-page.tsx` and specialized template components

- [ ] Rebuild homepage with compact hero + search, quick-access editorial tools, recent tools when present, category cards with real counts, featured collections, agent/developer section, mobile app section, accurate privacy/trust section, no fake social proof.
- [ ] Build `/tools` with URL-synced search/category/subcategory/platform/offline/favorites filters, grid/list, sorting, recent rail and scalable pagination.
- [ ] Build `/explore` hub with all divisions grouped, live vs in-development clarity and links.
- [ ] Build category pages for all 20 required product routes plus `/image` etc.; live pages get scoped search, subcategory/task sections, complete listing, related categories, explanatory content and ad slots; empty pages are noindex boundaries with no fake cards; specialize PDF/files, image, calculators, developer, studio, games, templates, learning.
- [ ] Add collection pages listing actual tools.

### Task 5: Tool page architecture and 12 polished reference tools

**Files:**

- Modify: `apps/web/app/[category]/[slug]/page.tsx`, `apps/web/app/components/tool.tsx`
- Create: `apps/web/app/components/tool-workbench.tsx`, `apps/web/app/components/tool-fields.tsx`, `apps/web/app/components/tool-result.tsx`, `apps/web/lib/tool-ui.ts`

- [ ] Build shared tool page header (breadcrumbs, icon, name, description, favorite/share, availability), main workbench, supporting info accordions/sections and collapsed developer access.
- [ ] Implement specialized layout templates: calculator, converter, text workspace, code/editor, file/image inspector, generator (QR/UUID/checksum), document/CSV.
- [ ] Implement friendly option labels, field-level validation, example loader, reset, cancel, progress state, copy/download/share/save, download metadata logging and local file save consent.
- [ ] Implement accurate output renderers for percentage, conversion, text stats, diff, JSON, QR, image metadata, hash, UUIDs, Base64 bytes/text, URL, CSV summary.
- [ ] Add how-to, examples, limitations, privacy/processing, FAQ, related tools and developer API/MCP/SDK/CLI snippets from registry metadata.
- [ ] Verify all 12 examples execute, favorites/recents persist, and Phase 0 behavior remains intact.

### Task 6: Workspace, favorites, collections, projects, local files, downloads and settings

**Files:**

- Replace: `apps/web/app/components/workspace.tsx`
- Create: `apps/web/app/workspace/layout.tsx`, `page.tsx`, `[section]/page.tsx`, `apps/web/app/components/workspace/*`
- Create/Modify: `apps/web/app/favorites/page.tsx`, `apps/web/app/recent/page.tsx`, `apps/web/app/settings/page.tsx`, `apps/web/app/components/settings/*`

- [ ] Implement Workspace shell with grouped sidebar and mobile tabs for Overview, Favorites, Recent, Saved calculations, Collections, Saved files, Projects, Workflows, Downloads, Settings.
- [ ] Implement actual local CRUD/search/sort/rename/delete-with-confirmation for each local collection.
- [ ] Implement local file library with explicit save, download, rename and delete; no automatic upload/retention.
- [ ] Implement projects as local containers for notes/pinned tools; explain cloud sync boundary.
- [ ] Implement settings: functional theme, save recents, remember searches, reduce motion, offline cache controls and clear-data actions; hide/disable unavailable notification/account/security/subscription settings with honest explanations.
- [ ] Keep `/favorites` and `/recent` URLs functional.

### Task 7: Workflows

**Files:**

- Create: `apps/web/app/workflows/page.tsx`, `workflows/layout.tsx`, `templates/page.tsx`, `my-workflows/page.tsx`, `new/page.tsx`, `[id]/page.tsx`, `[id]/executions/page.tsx`, `apps/web/app/components/workflows/*`
- Modify: `apps/web/app/components/workflow.tsx`

- [ ] Create workflow shell/navigation and discovery page with the real reference template.
- [ ] Implement local saved workflow instances (choose built-in template, name) and detail pages with real runner.
- [ ] Record only execution metadata (no input payloads) locally; show real execution history per workflow and empty states.
- [ ] Document that the advanced visual editor is deferred.

### Task 8: Developer portal and Agent Hub

**Files:**

- Replace: `apps/web/app/developers/page.tsx`, `apps/web/app/developers/[section]/page.tsx` with `developers/[...slug]/page.tsx`
- Create: `apps/web/lib/developer-content.ts`, `apps/web/app/components/developer-portal.tsx`, `docs-shell.tsx`, `code-block.tsx`, `api-playground.tsx` (rewrite)
- Create: `apps/web/app/agents/page.tsx`, `agents/[...slug]/page.tsx`, `apps/web/app/components/agent-hub.tsx`, `apps/web/lib/agent-content.ts`

- [ ] Build developer shell with grouped sidebar, docs search, TOC, code blocks with copy, prev/next navigation and mobile drawer/collapse.
- [ ] Generate all required developer routes from config + registry metadata: overview, docs, quickstart, tools index/detail, API, API reference (generated from registry + real endpoints), MCP remote/local, SDK TS/Python, CLI, integrations (tested vs unverified), playground, authentication, errors, rate limits, changelog, dashboard, API keys, usage, executions, settings.
- [ ] Rebuild playground with tool select, schema, JSON editor, request preview, real fetch, status/duration, response/error inspection, copy actions, code examples, no secret in URL/logs.
- [ ] Build Agent Hub with overview, searchable tool directory/detail pages (machine name, schemas, request/response, environments, auth, permissions, credits, limits), MCP local/remote, integrations (tested vs unverified), workflows, get started.
- [ ] Verify docs links and generation do not misstate unverified capabilities.

### Task 9: Auth, account, pricing, company, support, legal, status, blog, changelog, roadmap, mobile intro

**Files:**

- Create: `apps/web/app/(auth|account|...)/...` route files and `apps/web/app/components/content/*`, `apps/web/lib/site-content.ts`

- [ ] Create guest-first auth boundary pages (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`) with honest “accounts not configured” state and validated disabled/preview forms where appropriate; never simulate success.
- [ ] Create `/account` + eight account pages explaining guest/local state and future cloud boundary; link functional local settings where applicable.
- [ ] Create `/pricing` with Free, planned Human Premium, Developer and Business foundations; no purchase buttons.
- [ ] Create company/support/legal pages with accurate drafts flagged for review: `/about`, `/contact`, `/help` + `/help/[article]`, `/feedback`, `/faq`, `/privacy`, `/terms`, `/cookies`, `/accessibility`, `/security`, `/status`, `/changelog`, `/blog` + `/blog/[slug]`, `/roadmap`, `/mobile`.
- [ ] Status page shows real configured API health check or transparent unavailable state; no fake uptime.

### Task 10: Administrative dashboard

**Files:**

- Rewrite: `apps/admin/app/layout.tsx`, `page.tsx`, `actions.ts`
- Create: `apps/admin/app/globals.css`, `apps/admin/app/components/*`, `apps/admin/app/[section]/page.tsx`, `apps/admin/app/tools/[id]/page.tsx`, `apps/admin/app/login/page.tsx` (or inline login state)

- [ ] Apply canonical theme/font and responsive authenticated shell with grouped sidebar: Platform, Users, Developer & agents, Monetization, Content, Operations.
- [ ] Implement reusable admin table, search/filter, status pill, detail view, form, confirmation, empty and unavailable boundary components.
- [ ] Build real registry pages (overview, categories, tools, tool detail, publication), feature flags, feedback review and API key metadata/rotation/revocation using real admin API calls; health page probes real endpoints.
- [ ] Create routes for user/role/session/developer/usage/execution/quota/credit/ad/subscription/revenue/content/operations sections, clearly showing “not configured / endpoint not available” instead of fake data. Do not add mutation controls without backend protection.
- [ ] Verify auth guard on every route and CSRF-safe server actions; typecheck/build.

### Task 11: Native mobile application

**Files:**

- Create: `apps/mobile/theme.ts`, `apps/mobile/components/*`, `apps/mobile/data.ts`
- Modify: `apps/mobile/app/_layout.tsx`, `(tabs)/_layout.tsx`, `index.tsx`, `explore.tsx`, `search.tsx`, `workspace.tsx`, `profile.tsx`, `tool/[id].tsx`, `preferences.tsx`, `catalog.tsx`, `app.json`, `package.json` if needed

- [ ] Unify theme with design tokens; custom safe-area headers, native tab bar with geometric (non-emoji) icons, status bar and transitions; set splash/adaptive background to canonical theme.
- [ ] Extend SQLite schema for collections, collection tools and recent searches; add data helpers respecting privacy preferences.
- [ ] Rebuild mobile Home: branded header, search shortcut, quick actions, recents, favorites, editorial popular tools, category shortcuts, collections, offline/workspace shortcuts.
- [ ] Rebuild Explore with grouped categories (live/in development), collections, subcategory filters, recently added/editorial and offline tools using performant lists.
- [ ] Rebuild Search with immediate results, recent searches, suggestions, category filters, clear controls, keyboard handling and highlighting.
- [ ] Rebuild Workspace with Favorites, Recent, Saved results, Collections and clear boundaries; implement local collection create/remove and destructive confirmations.
- [ ] Rebuild Profile/settings: guest status, theme, privacy toggles that persist and affect recording, local storage clearing, offline info, help/about; hide unavailable account/notification features.
- [ ] Rebuild Tool screen: theme, header actions, native select chips, file selection summary, validation, progress/cancel, haptics, results (QR matrix, structured text), copy via selectable/Share, save, reset, favorite, related tools, keyboard avoidance.
- [ ] Run mobile typecheck, Expo export (if environment permits) and update Maestro flow labels if present.

### Task 12: QA, tests, screenshots and documentation

**Files:**

- Modify: `e2e/web.spec.ts`; create `e2e/phase1.spec.ts`, `e2e/admin.spec.ts` if feasible, `e2e/visual.spec.ts`
- Create/Update: all docs listed in the brief, `AGENTS.md`, `docs/screenshots/*`

- [ ] Update E2E for new homepage/nav/tool flows; add tests for command palette, search page, tools URL filters, empty category noindex boundary, workspace sections (collections, saved result, local file, settings), workflows, developer/agent routes, route sweep of all required public pages, no broken internal links, axe on representative pages, responsive overflow at 320/375/390/430/768/1024/1280/1440/1920.
- [ ] Run typecheck, lint, format check, unit tests, registry validation, boundaries, production web build, admin build, Playwright suite, mobile typecheck/export, and admin auth check.
- [ ] Capture Playwright screenshots in light/dark for representative web/admin pages; attempt native simulator screenshots and document limitations if unavailable.
- [ ] Write all required Phase 1 docs, page inventory (MD + JSON), test report, final report, Phase 2 handoff, and update AGENTS.md permanent design-system rules.
- [ ] Re-run the full verification suite after documentation changes and record exact results.
