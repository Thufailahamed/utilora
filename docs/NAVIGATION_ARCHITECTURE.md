# Navigation Architecture

## 1. Desktop website header

Implemented in `apps/web/components/site-header.tsx`.

- The sticky 80px header is a 20px tool ticker plus a 60px clear bar. Brand and text navigation sit on the left; search, account menu and workspace button on the right. Menus open as a full-width sheet and scroll on shorter screens.
- Primary navigation groups:
  - **Tools** (mega menu): live tool categories under Create & edit (plus Studio, “In development”), Write & organize, Calculate & convert, and Calculator topics.
  - **Design** (mega menu): design library categories, gradients, templates, folder icons, effects, collections and saved resources.
  - **Home** (mega menu): the nine Utilora Home categories, room planner, calculators, projects and collections.
  - **Developers** (mega menu): portal, quickstart, API reference, playground, dashboard, MCP/local/remote, SDK/CLI and Agent Hub pages.
  - **Agents**: direct link to the Agent Hub.
- `aria-expanded`, `aria-haspopup`, `aria-controls`-equivalent region labelling and `aria-current="page"` are used. Escape closes and returns focus to the trigger; outside pointer-down closes; route change closes.
- Hover-open only on hover-capable devices; click/keyboard toggles everywhere.
- Mobile web (≤1040px) hides the desktop nav and keeps the workspace and search buttons beside the menu button; categories, Design and Home links, account links and the theme toggle move into the drawer.

## 2. Site search entry points

- Desktop header: compact `Search…` trigger (`SearchTrigger`).
- Homepage hero: large search trigger with human placeholder.
- Mobile header and open drawer: Search button in the bar.
- Global shortcut: Ctrl/Cmd+K toggles the command palette from anywhere.
- Search result page `/search` provides the full-page experience with filters and URL state.

`SearchTrigger` uses its visible text as the accessible name (fixes label-in-name mismatches); key hints are `aria-hidden`.

## 3. Command palette

Implemented in `apps/web/components/command-palette.tsx`.

- Modal dialog (`role=dialog`, `aria-modal`) built on shared `Dialog` with focus trap, initial focus and focus return.
- Input is a combobox controlling a `listbox`; arrow keys move, Enter opens, Escape closes, active item scrolls into view.
- Empty query groups: Recent searches, Recent tools, Favorites, Editor’s picks, Jump to.
- Query groups: Tools (registry search with aliases/typo tolerance), Categories (published), Pages, and “See all results for …” linking to `/search`.
- Selecting a result remembers the search (respecting the privacy setting) and navigates client-side. Repeating a recent search fills the input. No unpublished tools appear.

## 4. Mobile web drawer

Implemented in the same header component.

- Trigger: “Open navigation menu” button; right-side sheet ≤430px with backdrop.
- Contains: brand + close, inline search, quick links (All tools, Search, Workspace, Explore), expandable category groups using native `<details>`, editor’s picks, workspace/account links, theme toggle.
- Focus moves to close button on open; focus trap; Escape and backdrop click close; focus returns to the trigger; body scroll locked.
- Planned divisions are only surfaced through the “Explore all product divisions” link, not as fake tool entries.

## 5. Footer

`apps/web/components/site-footer.tsx` contains six link groups sourced from `lib/navigation.ts`:

- Product: All tools, Search, Collections, Workspace, Workflows, Pricing, Mobile app
- Categories: live category pages + Explore all
- Developers: portal, quickstart, API reference, MCP, playground, Agent Hub, Status
- Company: About, Blog, Changelog, Roadmap, Contact
- Support: Help, FAQ, Feedback, Accessibility, Security
- Legal: Privacy, Terms, Cookies

All links were crawled in E2E (`homepage and representative pages have no broken internal links`).

## 6. Contextual navigation

### Website pages

- `Breadcrumbs` on every non-home page, including categories (Home / Tools / Category), tools (Home / Tools / Category / Tool), workspace (Home / Workspace / Section), developer docs, Agent Hub, help, blog, legal and account.
- Category pages: populated task/subcategory cards link to dedicated `/topics/[category]/[topic]` pages (categories without task groups show a “Browse by subcategory” section); “Related categories” provides 4 non-dead-end links; every empty category links to live categories and all tools.
- Subcategory pages: breadcrumbs (Home / Tools / Category / Subcategory), all published tools for the topic, sibling populated subcategories, related live categories and a link back to the full category.
- Tool pages: breadcrumbs, category link, topic chips linking to subcategory pages, 4 related tool chips + related tool cards, collapsed developer links.
- Documentation/Agent pages: sidebar groups, mobile `<details>` nav, previous/next links, table of contents on docs with sections, docs search index.
- Help articles: sidebar list + previous/next; blog posts: back to blog + related posts.
- Workspace: a tab row above every page (scrolls sideways when it does not fit), and overview tiles with live counts linking to each section. `/favorites` and `/recent` render the same pages as their workspace sections.
- 404 and error pages provide multiple onward paths (tools, explore, developer, agent, home).

### Mobile app (deferred, preserved)

> Native iOS/Android development is deferred under the website-first strategy; the responsive website and PWA are the current mobile experience. The existing navigation below is preserved unchanged.

- Five bottom tabs: Home, Explore, Search, Workspace, Profile. Tab icons are custom geometric shapes drawn with React Native views (no emoji).
- Stack screen for tool detail provides native back navigation; related tools open downstream screens in the same stack.
- Home shortcuts pass route params to Explore: `?category=`, `?collection=`, `?filter=offline|favorites`; Explore resets conflicting filters when params change.
- Workspace uses horizontally scrollable segmented tabs (Favorites, Recent, Saved, Collections) with item counts.
- Profile contains all local settings and data controls.

### Admin

- Grouped single sidebar with six groups and 35 destinations; sticky on desktop, horizontal scroll strip ≤980px. Publication controls and SEO are now dedicated registry-driven audit pages rather than boundary stubs.
- Topbar shows operator session status, Dashboard shortcut and Sign out.
- Unauthenticated requests render only the operator sign-in card; no admin navigation leaks.

## 7. Accessibility and keyboard behavior summary

| Interaction       | Behaviour                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------- |
| Tab order         | Skip link → header brand/nav/search/actions → main → footer                               |
| Mega menu         | Enter/Space/click open; Escape closes and restores focus; Tab moves into links            |
| Drawer            | Focus trap + Escape + focus restore                                                       |
| Dialog/Confirm    | Focus trap + Escape + focus restore + labelled title/description                          |
| Command palette   | Combobox/listbox active-descendant; arrows, Enter, Escape                                 |
| Forms             | Visible labels, `aria-describedby` hints/errors, `aria-invalid`, error summary role=alert |
| Tabs/chips        | `aria-pressed`/`aria-selected` and accessible names; never color-only                     |
| Scrollable tables | Wrapped in focusable `region` containers (`tabIndex=0`)                                   |

See `docs/ACCESSIBILITY.md`.

The Design menu includes Templates under Make. Workspace links to the same directory for drafts and favorites.

## Open source discovery, December 2026

The Developers menu links to `/opensource`. Public project routes use a constrained GitHub catalog. The workspace links to local repository favorites and follows. See the [implementation and verification report](OPEN_SOURCE_REPORT.md) and [architecture](OPEN_SOURCE_PLATFORM.md) for coverage and outstanding work.

## Discover · December 2026

The website header, universal search and workspace link to /discover. The reviewed resource registry drives static profiles, local filters, curated collections and REST and MCP discovery. See [Discover](DISCOVER.md) for the source registry, publication instructions and outstanding work.

## Deals · December 2026

The website header, the footer and the sitemap link to `/deals`. Offers, stores, categories, collections and countries are read from the Deals API, not from the tool registry. Filtered lists, search and personal pages are not indexed. Staff work at `/deals/desk` and in the admin application under Deals. See [Deals architecture](deals/ARCHITECTURE.md) and [progress](deals/PROGRESS.md).
