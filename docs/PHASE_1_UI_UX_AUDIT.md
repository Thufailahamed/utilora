# Utilora Phase 1 — UI/UX Product Audit

**Date:** 2026-12-21  
**Scope:** Website (`apps/web`), native app (`apps/mobile`), developer portal, Agent Hub, administrative dashboard (`apps/admin`), canonical registry and shared UI foundations.  
**Baseline verification:** workspace tests pass (7 files, 43 tests), ESLint passes, and all 12 workspace type checks pass when Turborepo is launched with the working pnpm 10.30.0 binary on `PATH`. The user-level `pnpm` shim is broken in this environment.

## 1. Canonical visual identity found in the repository

The live website is the current source of truth for the visual identity:

| Token / element | Live implementation                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Font            | Bundled Geist variable (`apps/web/app/fonts/geist-latin.woff2`)                                                                                     |
| Brand mark      | Rotated asterisk + lowercase `utilora` wordmark; large `Letters` footer signature                                                                   |
| Light palette   | `--bg #f7f7f7`, `--surface #fff`, `--text #121212`, `--muted #626260`, `--line #e5e5e5`, `--soft #eaeaea`, `--accent #d3fa72`, control `#1d1d1d`    |
| Dark palette    | `--bg #181818`, `--surface #252525`, `--text #f4f4f0`, `--muted #b1b1ae`, `--line #41413f`, `--soft #333332`, `--accent #d3fa72`, control `#f3f3f0` |
| Shape language  | Rounded 11–22px controls/cards, restrained borders, subtle shadows, pill chips                                                                      |
| Category colour | Seven existing category tones rendered through dimensional `.tool-icon` tiles                                                                       |
| Tone            | Calm, editorial, practical; short headings, generous whitespace, small mono labels                                                                  |

### Inconsistencies discovered

- `packages/design-tokens` and `docs/DESIGN_SYSTEM.md` still describe an older indigo/violet/cyan palette and Inter/Plus Jakarta Sans. The live web theme uses neutral/lime and Geist.
- The mobile app uses the older indigo palette, lacks brand styling, and does not share the live theme.
- The admin app uses unstyled system fonts and inline styles.
- `apps/web/app/page.tsx` and the old category homepage differ from the current live theme implementation and must remain aligned with it.

**Decision:** the live web theme (neutral surfaces, ink controls, lime accent, Geist, rounded shapes) is canonical. `@utilora/design-tokens` will be updated to mirror it; mobile and admin will consume the same values. No new colour palette or logo is introduced.

## 2. Route and page audit (before Phase 1 changes)

### Existing website routes

| Route                                                                                   | State before Phase 1                                                                  |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `/`                                                                                     | Theme-preserving landing page with hero, categories, stories and developer link       |
| `/tools`                                                                                | Dynamic `[category]` catch-all rendering catalog search and filters                   |
| `/image`, `/text`, `/calculators`, `/converters`, `/developer`, `/generators`, `/files` | Dynamic category catch-all with generic catalog                                       |
| 12 tool routes                                                                          | Dynamic `[category]/[slug]` with one generic form/result layout                       |
| `/favorites`, `/recent`                                                                 | Dynamic catch-all with catalog filters                                                |
| `/agents`                                                                               | Placeholder list of all tools and input schemas; no Agent Hub                         |
| `/developers`                                                                           | Basic landing with chips and collapsible schemas                                      |
| `/developers/:section` (9 sections)                                                     | Generic text + schema/playground; missing most required sections and nested pages     |
| `/workflows`                                                                            | Single embedded reference workflow runner                                             |
| `/about`, `/privacy`, `/terms`, `/help`, `/pricing`, `/workspace`                       | All handled by one dynamic `[category]` catch-all; workspace only lists saved results |

### Missing website routes

- Category routes: `/pdf`, `/video`, `/audio`, `/studio`, `/finance`, `/learn`, `/games`, `/quizzes`, `/templates`, `/explore`, `/career`, `/daily`, `/wellness`.
- Discovery: `/search`, collection detail pages.
- Workspace sections: overview, saved calculations, collections, saved files, projects, workflows, downloads, settings.
- Developer portal: `/developers/quickstart`, `/developers/tools/[tool-id]`, `/developers/api-reference`, `/developers/mcp/remote`, `/developers/mcp/local`, `/developers/sdk/typescript`, `/developers/sdk/python`, `/developers/integrations`, `/developers/authentication`, `/developers/errors`, `/developers/rate-limits`, `/developers/changelog`, `/developers/executions`, `/developers/settings`.
- Agent Hub: `/agents/tools`, `/agents/tools/[tool-id]`, `/agents/mcp`, `/agents/integrations`, `/agents/workflows`, `/agents/local`, `/agents/remote`, `/agents/get-started`.
- Workflows: `/workflows/templates`, `/workflows/my-workflows`, `/workflows/new`, `/workflows/[id]`, `/workflows/[id]/executions`.
- Authentication/account: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/account` and eight account subsections.
- Settings: `/settings`.
- Company/support/legal: `/contact`, `/feedback`, `/faq`, `/help/[article]`, `/cookies`, `/accessibility`, `/security`, `/status`, `/changelog`, `/blog`, `/blog/[slug]`, `/roadmap`, `/mobile`.

### Duplicate or conflicting handling

- One `[category]` page owns category pages, catalog pages, static informational pages and the workspace, mixing unrelated layouts and metadata.
- `/agents` is used both as a category identifier in the registry and as a placeholder product page.
- `explore` is a category identifier in the registry and should also be the product discovery hub; an explicit `/explore` route will own that experience.

## 3. Navigation audit

- Desktop header has logo, four links, a small categories dropdown, theme toggle and workspace button. It has no universal search, no mega menus, no Agent Hub entry, and no account/settings access.
- No mobile website drawer exists; the header merely wraps into two rows.
- There are no breadcrumbs on category pages, no previous/next tool navigation, and no related-tool consistency (only same-category chips).
- The homepage links to `#how-it-works`; `/agents` and `/developers` duplicate tool contract listings.
- Footer is a single 3-column block with only product/developer/company links.

## 4. Registry and information architecture audit

- `packages/tool-registry/categories.ts` defines 25 identifiers, mixing 20 product categories with internal surfaces (`agents`, `api`, `developers`, `workflows`, `workspace`). Only 7 product categories are published.
- Category descriptions are generated placeholders (`Explore Utilora X utilities.`); no subcategories, task groups, icons or grouping metadata exist.
- There is no category search, no editorial collection model, no related-tool model, and no shared tool-icon mapping.
- Popularity data does not exist, so any “popular” or “recently added” surface must be an explicit editorial selection until real usage data exists.

**Decision:** keep one canonical registry. Extend categories with rich metadata, add editorial collections only using published tool IDs, and keep internal surfaces out of the product-category navigation.

## 5. Tool page audit

- All 12 tools share one generic label/textarea layout; raw enum values (`of`, `change`, `decode-bytes`, unit symbols) are shown to users.
- File inputs have no drag/drop affordance, no selected-file summary, no recovery guidance and no explicit local-save action.
- Result is always a `<pre>` except QR SVG; no specialized renderers, no reset, no cancellation, no progress state, no share, no example output, no processing/privacy details, and no developer access disclosure.
- Validation errors surface generic runtime messages; field-level guidance and examples are absent.
- Favorites are a plain secondary button on the tool page; recent activity is recorded without a privacy preference.
- Download/save actions exist but downloads are not tracked and saved outputs cannot be renamed or searched.
- Business logic in the registry is verified and should be preserved; defects to fix are interface-level and local state issues.

## 6. Search audit

- `searchTools()` supports name/description/alias substring search and one-edit typo matching.
- Search exists only inside catalog pages. There is no global search, command palette, keyboard navigation, grouped results, recent/favorite searches, highlighted matches, URL-backed `/search` results page or suggestion fallback.
- Cmd/Ctrl+K focuses only the catalog input when one is mounted.

## 7. Workspace, favorites and privacy audit

- Favorites/recent IDs persist in `localStorage`; saved results persist in IndexedDB (`items` store, max 50).
- Favorites are not searchable/filterable within a dedicated view, recents cannot be removed individually, and history cannot be paused.
- Destructive actions have no confirmation.
- No collections, projects, local file library, download history, workflow run history or local settings exist.
- Workspace has no overview, sidebar, search, sorting, empty-state guidance for most sections, or account boundary explanation.

## 8. Developer portal, Agent Hub and playground audit

- Developer portal omits quickstart, tool detail pages, API reference, nested MCP/SDK pages, authentication, errors, rate limits, changelog, executions and settings.
- MCP page states an unverified local command format (`node apps/mcp-server/index.ts`) rather than the verified package command; examples are not consistently generated from registry metadata.
- No documentation sidebar, page TOC, copy-code controls, previous/next navigation or docs search exists.
- Playground always renders `usage` UI for dashboard/usage sections instead of real execution for dashboard.
- Playground hides request timing/status and only offers raw JSON; no request preview, schema-driven example, response metadata, code examples or clear error state.
- No Agent Hub pages exist; agent-compatible tools are only listed on `/agents` placeholder.

## 9. Workflow, auth, account, pricing and supporting pages audit

- Workflow support is a single runner with no discovery, templates, saved workflows, detail or execution history.
- No authentication/account routes exist. The backend only supports operator-provisioned API keys; end-user accounts are not configured. Auth pages must therefore be guest-first and must not simulate login success.
- `/pricing` is one sentence; there is no plan comparison or configured payment provider.
- Legal/support/company pages are minimal placeholders. No blog, changelog, roadmap, status, accessibility, security, cookie or contact pages exist.

## 10. Mobile application audit

- Five tabs exist (Home, Explore, Search, Workspace, Profile) but Home, Explore and Search all render the same generic catalog component with different titles.
- No tab icons, no branded header treatment, no safe-area-aware styling, no quick actions, no recent/favorite/popular sections, no category shortcuts, no featured collections and no offline-first presentation.
- Tool screen is a single generic form with raw selects, old palette, no reset, no cancel, no related tools, no field validation guidance, no loading skeleton and no explicit privacy copy.
- Workspace has only a two-segment favorites/recent vs saved-results view; no search, rename, confirmation, collections, projects, files, downloads or settings.
- Profile has only theme buttons, static language/help text and no working data-management controls.
- SQLite schema contains `local_tools`, `preferences`, `saved_results`; no collections or recent-search storage.
- App icon/splash config still references the old indigo background.
- No native screenshots can be assumed available; simulator availability must be checked during QA.

## 11. Administrative dashboard audit

- One protected page with inline styles, no sidebar, no design system, no responsive navigation and system font.
- Only registry inspection, feature flags and feedback are present.
- Real admin API capabilities not exposed in UI: API key listing/rotation/revocation, account creation, health/status.
- No routes exist for categories, tool detail, publication, users, roles, sessions, developer accounts, MCP tools, usage, executions, quotas, credits, monetization, content or operations.
- No reusable admin tables, filters, status badges, dialogs, empty/error states or unavailable-capability boundaries.

## 12. Accessibility audit (initial)

- No skip-to-content link, no `aria-current` navigation state, no command palette/dialog focus management, no mobile drawer focus handling.
- Generic tool form errors are not tied to fields with `aria-describedby`; validation summary is absent.
- Mobile Pressables frequently lack roles/labels/selected states; tool card labels combine title and description.
- Reduced motion CSS covers transitions/animations on web, but new components must preserve it.
- E2E accessibility coverage runs only on the homepage; expanded pages need automated axe checks and keyboard tests.

## 13. SEO and route integrity audit

- Dynamic catch-all owns pages with inconsistent metadata and canonical paths.
- Sitemap lists only a subset of developer pages and omits company/support/legal routes; no sitemap entries for new discovery routes.
- No `noindex` policy for auth, account, empty categories, workspace, search or preview pages in metadata except a small list.
- No structured data, no Open Graph defaults per page type, no breadcrumb schema.
- No automated broken-internal-link or registry-route checks exist.

## 14. Performance audit (initial)

- Catalog and every tool page import the full registry (including QR, CSV parser and diff dependencies) into client bundles. Tool-specific execution should be loaded only on the tool experience that needs it where practical.
- No large-catalog pagination/filter state strategy; only 12 tools exist, but the interface must scale to 3,500+.
- Offline service worker caches public pages and static assets only; fine foundation, must be kept updated with new public routes.
- No performance measurements are recorded for new pages; build size and browser timing will be captured in QA.

## 15. Priority fixes for Phase 1

1. Consolidate the canonical visual identity and design tokens; unify web, admin and mobile.
2. Expand the canonical category registry and editorial collections; never fabricate usage data.
3. Build an accessible global header with mega menus, command palette, mobile drawer, footer and breadcrumbs.
4. Rework homepage, `/tools`, `/search`, `/explore`, collection pages and all category templates (live + in-development boundaries).
5. Replace generic tool UI with reusable specialized templates and polished interfaces for all 12 reference tools.
6. Build the full local-first workspace: favorites, recents, saved results, collections, projects, local files, downloads, workflow history, settings.
7. Build the complete developer portal, Agent Hub and improved real API playground.
8. Build workflow, auth/account boundary, pricing, company/support/legal/status/blog/roadmap pages.
9. Rebuild the admin app with grouped sidebar, reusable components, real data where available and explicit capability boundaries elsewhere.
10. Rebuild mobile navigation, Home, Explore, Search, Workspace, Profile and tool screens on the canonical theme.
11. Add unit, route, accessibility, interaction and visual verification; capture screenshots where tooling permits; document verified vs unverified items.

---

## 16. Post-implementation resolution log

The audit above reflects the repository **before** Phase 1 changes. Resolution after implementation:

| Audit area                         | Resolution                                                                                                                                                                                  | Remaining / deferred                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Canonical theme inconsistency      | Live neutral/lime theme mirrored in `@utilora/design-tokens`; web, admin and mobile unified; `docs/DESIGN_SYSTEM.md` rewritten                                                              | —                                                                                    |
| Missing routes                     | All required website/category/workspace/developer/agent/workflow/auth/account/support/admin/mobile routes implemented; see `PAGE_INVENTORY.md`                                              | —                                                                                    |
| Catch-all layout conflicts         | Old `[category]` mixed page removed; explicit routes for search, explore, workspace, workflows, developers, agents, auth, account, company/support/legal; categories statically constrained | —                                                                                    |
| Navigation gaps                    | Desktop mega menus, universal search, Cmd/Ctrl+K palette, mobile drawer, account menu, organized footer, breadcrumbs, related/prev-next navigation implemented                              | —                                                                                    |
| Category metadata placeholder/gaps | 20 product categories with descriptions, groups, subcategories, task groups, templates, topics validated                                                                                    | Planned categories intentionally empty                                               |
| Generic tool UI                    | 12 polished workspaces + 9 active result-renderer template families, friendly labels, validation, examples, cancel, export, support content and developer disclosure                        | Future templates 11–15 remain layout foundations only                                |
| Workspace gaps                     | Local favorites, recents, saved calculations, collections, local files, projects, downloads, workflow history and real settings implemented with confirmations/search/empty/error states    | Cloud sync/account workspace not configured                                          |
| Search gaps                        | Global palette, `/search` page, URL state, highlighting, grouping, recents/favorites, empty alternatives                                                                                    | Server-side search index for 3,500+ tools remains future optimization                |
| Developer/Agent gaps               | Full developer portal + generated contracts/reference + upgraded real playground; Agent Hub with directory/tool schemas/guides/status                                                       | OAuth MCP, deployed API, self-service keys, verified third-party AI clients          |
| Workflow gaps                      | Discovery/templates/new/local saved workflow/runner/execution history                                                                                                                       | Advanced visual editor/triggers/remote workflow API deferred                         |
| Supporting/legal/pricing gaps      | Draft legal pages flagged for review; real status probes; pricing foundations without purchase; FAQ/help/blog/changelog/roadmap/mobile                                                      | Counsel review, verified support/security contact, production business configuration |
| Admin single page                  | Grouped responsive sidebar, themed shell, real registry/flags/feedback/API keys/health pages, boundary pages                                                                                | Aggregates/account/audit endpoints and some browser mutation checks pending          |
| Mobile generic tabs                | Five distinct native screens + polished tool screen + SQLite workspace/collections/preferences; iOS simulator verified                                                                      | Android physical device, tablet/screen-reader audits unverified                      |
| Accessibility gaps                 | Skip link, focus traps/returns, labels, contrast fixes, switch roles, focusable tables, reduced motion; axe 7 pages × 2 viewports pass                                                      | Manual assistive-tech/zoom audits pending                                            |
| Responsive gaps                    | 9 widths × 9 pages zero overflow; mobile filter accessibility fixed; admin/native responsive checked                                                                                        | Firefox/Safari not available                                                         |
| SEO/route gaps                     | Metadata/canonical/OG, noindex private/empty pages, sitemap/robots, 404 status fixed, internal link crawl pass                                                                              | JSON-LD/structured data & production domain not configured                           |
| Performance                        | Static generation, measured local baseline, lazy route-level client islands                                                                                                                 | Lazy-load registry heavy dependencies per tool remains Phase 2                       |
| Ads foundations                    | Config-gated `AdSlot` hidden by default; honest boundaries                                                                                                                                  | Live ad provider/consent not configured                                              |
