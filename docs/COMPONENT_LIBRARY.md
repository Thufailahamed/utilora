# Component Library

Shared components are organized by responsibility. Prefer extending these over creating near-duplicates.

## 1. Web UI primitives (`apps/web/components/ui/`)

| Component                    | File                                | Purpose / key API                                                                                                                                                                  |
| ---------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cx`                         | `primitives.tsx`                    | Conditional class helper                                                                                                                                                           |
| `Badge`                      | `primitives.tsx`                    | Tones: neutral, accent, success, warning, danger, outline                                                                                                                          |
| `Kbd`                        | `primitives.tsx`                    | Keyboard hint chip                                                                                                                                                                 |
| `Breadcrumbs`                | `primitives.tsx`                    | Ordered accessible breadcrumb nav (`items: {label, href?}[]`)                                                                                                                      |
| `PageHeader`                 | `primitives.tsx`                    | Eyebrow, h1, intro, actions, optional children                                                                                                                                     |
| `SectionHeading`             | `primitives.tsx`                    | Eyebrow, h2/h3, description, action, anchor id                                                                                                                                     |
| `EmptyState`                 | `primitives.tsx`                    | Icon, title, description, optional children/suggestions, actions, compact mode                                                                                                     |
| `ErrorState`                 | `primitives.tsx`                    | Alert-style recovery block                                                                                                                                                         |
| `Callout`                    | `primitives.tsx`                    | Neutral/accent/warning informational aside                                                                                                                                         |
| `Skeleton`                   | `primitives.tsx`                    | Line skeleton groups for loading states                                                                                                                                            |
| `Prose`                      | `primitives.tsx`                    | Long-form copy wrapper                                                                                                                                                             |
| `Dialog`                     | `dialog.tsx`                        | Accessible modal with focus trap, Escape, backdrop close, focus return; sizes small/medium/large                                                                                   |
| `ConfirmDialog`              | `dialog.tsx`                        | Destructive confirmation wrapper with busy/error state                                                                                                                             |
| `ToastProvider` / `useToast` | `toast.tsx`                         | Up to 3 stacked status toasts, auto-dismiss, close button, live region                                                                                                             |
| `CopyButton`                 | `copy-button.tsx`                   | Clipboard copy with fallback, success state and toast; text or icon-only                                                                                                           |
| `SearchTrigger`              | `search-trigger.tsx`                | Header/hero/inline button dispatching `utilora:open-search`; visible text is accessible name                                                                                       |
| `FavoriteButton`             | `favorite-button.tsx`               | Reads/writes favorites; icon-only for cards; `withLabel` variant for tool headers                                                                                                  |
| `ShareButton`                | `share-button.tsx`                  | Web Share API with clipboard fallback                                                                                                                                              |
| `CollectionPicker`           | `collection-picker.tsx`             | “Save to collection” dialog; toggle existing collections or create new with tool included                                                                                          |
| `CodeBlock`                  | `code-block.tsx`                    | Title + language header, copy button, horizontally scrollable `<pre>` with `tabIndex=0`                                                                                            |
| `JsonLd`                     | `components/seo/json-ld.tsx`        | Server-rendered schema.org JSON-LD scripts with `<` escaped as `\u003c`                                                                                                            |
| `AdSlot`                     | `components/ads/ad-slot.tsx`        | Client AdSense slot; renders only when flag + valid publisher + slot ID + explicit visitor consent; reserved-height CSS; anchor variant dismissible; default builds render nothing |
| `AdConsentBanner`            | `components/ads/ad-slot.tsx`        | Consent prompt shown only when ads are configured and choice is unset; stores `utilora.ads-consent`                                                                                |
| `AdPreferences`              | `components/ads/ad-preferences.tsx` | Settings → Advertising status/choice control; honest “not configured” boundary by default                                                                                          |

SEO builders live in `apps/web/lib/seo.ts` (`breadcrumbJsonLd`, `websiteJsonLd`, `toolJsonLd`, `collectionPageJsonLd`, `articleJsonLd`, `absoluteUrl`). Ad config/consent helpers live in `apps/web/lib/ads.ts`.

## 2. Web cards

`apps/web/components/cards.tsx`

- `ToolCard` — variants `grid`, `list`, `compact`; icon tile, favorite action, linked title, description, metadata (category, platforms, local processing). Data attributes `data-tool`, `data-category`.
- `CategoryCard` — live category tile with summary and actual tool count.
- `CollectionCard` — collection label, name, description, actual tool count.

## 3. Web navigation and discovery

| Component                     | File                                 | Notes                                                                                                                                                    |
| ----------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SiteHeader`                  | `site-header.tsx`                    | Mega menus, account menu, mobile drawer, command palette mount                                                                                           |
| `MegaPanel` / `NavColumnLink` | `site-header.tsx`                    | Internal render helpers                                                                                                                                  |
| `MobileDrawer`                | `site-header.tsx`                    | Focus-trapped navigation sheet                                                                                                                           |
| `CommandPalette`              | `command-palette.tsx`                | Global search palette                                                                                                                                    |
| `SiteFooter`                  | `site-footer.tsx`                    | 6-group footer + signature                                                                                                                               |
| `ToolsDirectory`              | `tools-directory.tsx`                | URL-synced search/filter/sort/view/pagination; used on `/tools` and category pages                                                                       |
| `SearchExperience`            | `search-experience.tsx`              | Full search page experience                                                                                                                              |
| `HomeRecentlyUsed`            | `components/home/home-recent.tsx`    | Real local recents strip; renders nothing when empty                                                                                                     |
| `ExploreRecent`               | `components/home/explore-recent.tsx` | Recently visited categories when available                                                                                                               |
| `CategoryPage` + helpers      | `components/category-page.tsx`       | Category hero, task/subcategory cards linking to `/topics/...`, tools directory, explainer, related categories, planned preview, JSON-LD                 |
| `SubcategoryPage`             | `components/subcategory-page.tsx`    | Registry-driven populated subcategory template: hero, tool grid, sibling subcategories, privacy explainer, related live categories, JSON-LD, ad boundary |
| `Letters`                     | `app/components/letters.tsx`         | Per-letter accessible heading animation wrapper                                                                                                          |
| `Theme`                       | `app/components/theme.tsx`           | Syncs theme state across storage events                                                                                                                  |
| `OfflineFoundation`           | `app/components/offline.tsx`         | Registers `/sw.js` in production                                                                                                                         |
| `Feedback`                    | `app/components/feedback.tsx`        | Real feedback POST form                                                                                                                                  |

## 4. Tool workbench (`apps/web/components/tool/`)

| Component                | File                                      | Responsibility                                                                                                             |
| ------------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `ToolWorkbench`          | `workbench.tsx`                           | State, validation, file handling, execution, cancellation, export, save, collections, examples                             |
| Result helpers/renderers | `result-renderers.tsx`                    | `formatNumber`, `getResultExport`, `renderToolResult` for all 12 tool output shapes                                        |
| Tool UI config           | `lib/tool-ui.ts`                          | Layout kind, panel copy, run labels, friendly option labels, field hints, examples, how-to, limitations, privacy, FAQs     |
| Tool page                | `app/[category]/[slug]/page.tsx`          | Header, availability, actions, workbench, support sections, related tools, developer access, schema/examples               |
| `FinanceInsights`        | `components/finance/finance-insights.tsx` | Finance-only chart grid, accessible data tables, saved scenarios, local history, CSV/JSON export and PDF report generation |
| `FinanceHub`             | `components/finance/finance-hub.tsx`      | `/finance` search, group filters, popular tools, favorites, recents, collections and finance education                     |

### Image studio (`apps/web/components/image/image-studio.tsx`)

`/image` opens a file first and asks for the task second. Edits listed in
`studio-actions.ts` run in place through `@utilora/tool-runtime`; each result
becomes the input of the next edit and can be undone. Every other compatible
tool comes from `findCompatibleTools()` and opens on its own page through a
local transfer whose `sourceToolId` is `null`, which the workbench loads without
asking again. Pictures live in memory only. The page uses photographs and drawn
icons, not 3D renders.

### Drawn tool icons (`apps/web/components/ui/drawn-icon.tsx`)

Flat 2D icons on a 48-unit grid with one 2-unit ink line and a tile colour per
task group. `PdfIcon` (`components/pdf/pdf-icon.tsx`) and `ImageIcon`
(`components/image/image-icon.tsx`) hold the drawings, keyed by tool ID. A tool
without a drawing falls back to its line icon from `lib/tool-icons.tsx`; add a
drawing whenever a PDF or image tool is published.

## 5. Workspace (`apps/web/components/workspace/` and `lib/`)

| Component                | File                                     | Notes                                                                                                                 |
| ------------------------ | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `WorkspaceFrame`         | `workspace-frame.tsx`                    | Full-width frame and tab row; loads `workspace-page.css`                                                              |
| `WorkspaceSection`       | `workspace-frame.tsx`                    | Section colour banner, title, description and content                                                                 |
| `SectionArt`             | `workspace-frame.tsx`                    | Decorative render from `public/workspace/`                                                                            |
| `WorkspaceNav`           | `workspace-nav.tsx`                      | Tab row built from `WORKSPACE_SECTIONS`                                                                               |
| `WorkspaceOverview`      | `workspace-overview.tsx`                 | Live counts from localStorage + IndexedDB                                                                             |
| `FavoritesView`          | `library-views.tsx`                      | Search, category filter, sort                                                                                         |
| `RecentView`             | `library-views.tsx`                      | Search, filter, remove one, clear with confirm                                                                        |
| `SavedResultsView`       | `saved-results.tsx`                      | IDB list, search/sort, show/hide, copy, download, save-to-download history, rename, delete confirm                    |
| `CollectionsManager`     | `collections-manager.tsx`                | Create/rename/delete/search/add/remove tools                                                                          |
| `LocalFilesManager`      | `files-manager.tsx`                      | Explicit local add ≤1 MB, rename/download/delete                                                                      |
| `ProjectsManager`        | `projects-manager.tsx`                   | Create/edit/delete/search/pin tools                                                                                   |
| `WorkspaceWorkflowsView` | `workflows-downloads.tsx`                | Built-in/saved workflows + run counts                                                                                 |
| `DownloadsView`          | `workflows-downloads.tsx`                | Export metadata search/clear                                                                                          |
| Workspace storage        | `lib/workspace-db.ts`                    | IndexedDB v2 (`items`, `files`), capacities and CRUD                                                                  |
| Local preferences/store  | `lib/local-store.ts`                     | Favorites, recents, searches, collections, projects, downloads, workflows, runs, settings, validation and typed hooks |
| `SettingsPanel`          | `components/settings/settings-panel.tsx` | Real theme/motion/privacy settings, counts, clear actions, offline cache status/controls, honest boundaries           |

## 6. Workflows (`apps/web/components/workflows/`)

- `WorkflowTabs` — section tabs with active state.
- `WorkflowRunner` — local JSON format + SHA-256 runner with examples, cancel, copy and metadata-only history logging.
- `WorkflowDetail`, `WorkflowExecutions`, `NewWorkflowForm`, `WorkflowsOverviewLocal` in `workflow-local.tsx`.

## 7. Developer portal, Agent Hub, content

| Component                                                    | File                                         | Notes                                                                                           |
| ------------------------------------------------------------ | -------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `DeveloperNav`                                               | `components/developer/developer-nav.tsx`     | Collapsible nav + docs search filtered over nav and tool contracts                              |
| `DocsShell`                                                  | `components/developer/docs-shell.tsx`        | 3-column docs grid with TOC, or 2-column when no TOC; mobile `<details>` nav and prev/next      |
| `DocHeader`, `ContentSections`                               | `components/developer/doc-page.tsx`          | Shared title/lead and section renderer (paragraphs, bullets, callouts, tables, code, links)     |
| `ApiPlayground`                                              | `components/developer/api-playground.tsx`    | Real request execution, masked key, schema panel, preview, status/duration, copy, code examples |
| `UsageConsole`, `ExecutionLookup`, `DeveloperDashboardCards` | `components/developer/account-tools.tsx`     | Real scoped API key lookups with explicit errors/empty states                                   |
| Custom developer pages                                       | `components/developer/custom-pages.tsx`      | Tool catalog, tool contracts, API reference, playground, dashboard, usage, executions           |
| `AgentNav`, `AgentShell`                                     | `components/agents/`                         | Grouped Agent Hub navigation; no TOC column                                                     |
| `AgentToolDirectory`                                         | `components/agents/agent-tool-directory.tsx` | Search + category/environment filters + sort over registry agent tools                          |
| `AgentDocView`, `AgentToolDetailView`                        | `components/agents/agent-views.tsx`          | Agent docs and tool schema/permission/cost/limits pages                                         |
| `LegalDraftPage`                                             | `components/content/legal-page.tsx`          | Draft review banner + structured sections                                                       |
| `AuthPreviewPage`                                            | `components/auth/auth-preview.tsx`           | Disabled accessible auth preview forms + guest alternative                                      |

## 8. Admin components (`apps/admin/app/components/`)

- `AdminShell` + `AdminLogin` — authorization boundary and topbar.
- `AdminSidebar` — grouped navigation.
- `AdminBrand` — inline SVG asterisk + wordmark (no icon dependency).
- `AdminConfirmSubmit` — modal confirmation that programmatically submits its parent server-action form.
- `ToolsExplorer`, `CategoriesExplorer` — searchable, filterable, sortable, paginated real registry tables.
- `FeedbackPanel` — real feedback search/status filter + mark-reviewed action.
- `ApiKeysTable` — real key metadata search/status filter + revoke confirmation; never displays secrets.
- `lib/sections.ts` — canonical admin nav and explicit boundary copy for unconfigured/however-available sections.
- `lib/registry-audit.ts` — pure registry-derived `buildPublicationAudit()` and `buildSeoAudit()`; rendered by `app/publication/page.tsx` and `app/seo/page.tsx`.

## 9. Mobile components (`apps/mobile/` — deferred, preserved)

> Native mobile development is deferred under the website-first strategy. These components remain in the repository unchanged for a future track and are not an active development target. See [FUTURE_MOBILE_DEVELOPMENT.md](FUTURE_MOBILE_DEVELOPMENT.md).

| File                                                                            | Responsibility                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `theme.ts`                                                                      | `useTheme()` returns canonical light/dark colors, tones, radius, touch target                                                                                                                                      |
| `preferences.tsx`                                                               | SQLite-backed theme, save-recent-tools and remember-searches context                                                                                                                                               |
| `data.ts`                                                                       | Typed SQLite helpers for local tools, favorites, recents, saved results, collections, recent searches, counts and clears                                                                                           |
| `components/ui.tsx`                                                             | `BrandMark`, `BrandHeader`, geometric `TabIcon`, `TabScreen`, `PageTitle`, `Card`, `Badge`, `ActionButton`, `Chip`, `SectionHeader`, `EmptyState`, `FavoriteStar`, `ToolRow`, highlight helper, glyph/tone helpers |
| `components/tool-result.tsx`                                                    | `NativeResult` renderers and `resultToText` for native tool outputs                                                                                                                                                |
| `screens/home.tsx`, `explore.tsx`, `search.tsx`, `workspace.tsx`, `profile.tsx` | The five tab screens                                                                                                                                                                                               |
| `app/tool/[id].tsx`                                                             | Native tool screen: fields/chips, picker, validation, execution, cancel, output, copy/save/share, favorite, collections, related tools                                                                             |
| `app/(tabs)/_layout.tsx`                                                        | Native tab bar with custom geometric icons, safe-area-aware theme                                                                                                                                                  |

## 10. Adding components

1. Reuse tokens and primitives; if a new variant is needed, add it to the shared component and document it here.
2. Keep client boundaries narrow (`"use client"` only where state/events/browser APIs are required).
3. Server shells own metadata, registry data and static structure; client components own local persistence and interaction.
4. Any destructive local action must use `ConfirmDialog` (web), `Alert` confirmation (mobile) or `AdminConfirmSubmit` (admin).
5. New states must include loading, empty and error variants; no fake success or seed records.
