# Utilora Information Architecture

**Canonical source:** `packages/tool-registry/categories.ts`, `packages/tool-registry/index.ts`, `packages/tool-registry/collections.ts`.  
**No competing category registry exists in web, mobile, admin or documentation.** Navigation helpers derive labels, counts, icons, tones and status from the canonical registry.

## 1. Product hierarchy

```
Utilora
├── Discovery
│   ├── Home
│   ├── Tools directory (/tools)
│   ├── Search (/search) + command palette
│   ├── Explore (/explore)
│   └── Collections (/collections, /collections/[slug])
├── Product divisions (20)
│   ├── Subcategory pages (/topics/[category]/[topic], 94 populated routes across 10 live divisions)
│   ├── Productivity & files
│   │   ├── PDF (planned)
│   │   ├── Image (live: analyze)
│   │   ├── Video (planned)
│   │   ├── Audio (planned)
│   │   ├── Text (live: count, compare)
│   │   └── Files (live: inspect)
│   ├── Calculations & conversions
│   │   ├── Calculators (live: mathematics, science, engineering, construction, statistics, everyday)
│   │   ├── Converters (live: length, mass, temperature)
│   │   └── Finance (live: 100 calculators across 10 subcategories)
│   ├── Developer & AI
│   │   ├── Developer (live: format/validate, encode/decode, hash)
│   │   └── Generators (live: visual QR, identifiers UUID)
│   ├── Creativity & design
│   │   ├── Creative studio (planned)
│   │   └── Templates (planned)
│   ├── Education & discovery
│   │   ├── Learn (planned interactive lessons; study tools available)
│   │   ├── Games (planned)
│   │   ├── Quizzes (planned)
│   │   └── Explore (discovery hub, live)
│   └── Everyday life
│       ├── Career (planned)
│       ├── Daily (planned)
│       └── Wellness (planned)
├── Personal workspace (/workspace)
│   ├── Overview, Favorites, Recent tools, Saved calculations
│   ├── Collections, Saved files, Projects, Workflows
│   └── Downloads, Settings
├── Automation (/workflows)
│   ├── Discover, Templates, My workflows, New
│   └── Detail + local execution history
├── Developers (/developers)
│   ├── Getting started, Documentation, Quickstart, Authentication
│   ├── Tools + tool contracts, API, API reference, Playground
│   ├── MCP, Local MCP, Remote MCP, Integrations
│   ├── SDKs, TypeScript, Python, CLI
│   └── Errors, Rate limits, Changelog, Dashboard, API keys, Usage, Executions, Settings
├── AI agents (/agents)
│   ├── Overview, Tools + agent tool pages, Get started
│   ├── MCP overview, Local, Remote, Integrations
│   └── Workflows & agents
├── Account & access
│   ├── Login/Register/Forgot/Reset/Verify (disabled boundaries)
│   └── Account: overview, profile, security, devices, preferences, privacy, notifications, subscription, delete
└── Company, support, legal, operations
    ├── About, Contact, Help + articles, Feedback, FAQ
    ├── Privacy, Terms, Cookies, Accessibility, Security
    └── Status, Changelog, Blog + articles, Roadmap, Mobile app
```

## 2. Canonical category model

Each category in `categories.ts` exposes:

`id / slug / name / description / summary / group / icon / color / localizationKey / parent / order / platforms / published / featureFlags / subcategories[] / taskGroups? / template / seo`.

- **20 product categories** are validated by `validateRegistry()`.
- **5 internal surfaces** (`agents`, `api`, `developers`, `workflows`, `workspace`) exist in the same canonical list with `group: "internal"` and are excluded from product navigation.
- **6 public groups** drive Explore, the mega menus and mobile category sections: Productivity & files; Calculations & conversions; Developer & AI; Creativity & design; Education & discovery; Everyday life.
- Each subcategory has `{ id, name, description? }`. Tool definitions declare `topics: string[]`; validation fails if a tool references a topic not declared on its category.
- Task groups on specialized pages (documents, images, calculators, developer, learning) are labels; a task links to its dedicated subcategory page (`/topics/[category]/[topic]`) only when at least one published tool covers it. Categories without task groups render a “Browse by subcategory” section for populated subcategories. Otherwise tasks render as non-interactive `Planned` cards.
- `getSubcategoryRoute(categorySlug, topicId)` and `getSubcategoryRoutes()` derive indexable subcategory routes from the canonical registry; a subcategory route exists only for a published category with at least one published tool on that topic (16 routes currently). `subcategorySeo()` and `categorySeo()` generate canonical metadata for web pages and admin audits.

## 3. Publication and tool taxonomy

- Ten categories are published today: `pdf`, `image`, `text`, `files`, `calculators`, `converters`, `developer`, `generators` and `finance`, exposing 94 populated subcategory pages. Finance adds investing, loans, mortgages, savings, retirement, stocks, income-tax, business, budgeting and percentages; the other divisions keep their existing topic routes.
- 12 validated tools have explicit `topics`:
  - Percentage calculator → everyday, finance
  - Unit converter → length, mass, temperature
  - Word and character counter → count
  - JSON formatter and validator → format, validate
  - QR code generator → visual
  - Image information inspector → analyze
  - SHA-256 checksum generator → hash
  - UUID generator → identifiers
  - Base64 encoder/decoder → encode, decode
  - URL encoder/decoder → encode, decode
  - CSV structure inspector → inspect
  - Text difference analyzer → compare
- Planned categories have curated subcategory lists and template types but zero tool entries. Category pages show a clear in-development boundary, planned preview blocks, real live categories to continue to, and `noindex`.

## 4. Editorial collections

Eight collections are defined in `collections.ts` and validated so every tool ID exists and every collection is non-empty:

Everyday essentials, Student toolkit, Developer toolkit, Business toolkit, Creator toolkit, Document productivity, Image essentials, Finance & percentages.

Collections are explicitly editorial. No usage, popularity or trend statistics are fabricated. Quick-access tools, mega-menu picks and mobile “Editor’s picks” use the same editorial principle.

## 5. URL policy and compatibility

| Pattern                                                                | Purpose                                                                                                                                                               |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                                    | Homepage                                                                                                                                                              |
| `/tools?q=&category=&topic=&platform=&sort=&view=&offline=&favorites=` | Filterable directory; state lives in URL                                                                                                                              |
| `/search?q=&category=&platform=&sort=`                                 | Search results; state lives in URL                                                                                                                                    |
| `/[category]/[slug]`                                                   | Published tool page; stable legacy routes preserved (`/calculators/percentage`, `/converters/length`, `/developer/json-formatter`, `/image/metadata-inspector`, etc.) |
| `/topics/[category]/[topic]`                                           | Populated subcategory page; static, canonical, indexable, 404 for unknown/unpublished topics; 16 routes                                                               |
| `/[category]`                                                          | Product category page for 19 registry divisions; `/explore` has its own explicit page                                                                                 |
| `/collections/[slug]`                                                  | Collection detail                                                                                                                                                     |
| `/workspace/[section]`                                                 | Workspace sections; `/favorites` and `/recent` remain direct legacy URLs                                                                                              |
| `/developers/[...slug]`                                                | Developer docs/contracts; unknown slugs 404                                                                                                                           |
| `/agents/[...slug]`                                                    | Agent Hub pages/tools; unknown slugs 404                                                                                                                              |
| `/workflows/[id]`                                                      | Built-in `json-checksum` or locally saved workflow ID (resolved client-side)                                                                                          |
| `/workflows/[id]/executions`                                           | Local execution metadata history                                                                                                                                      |

Static category routes exclude `explore`; unknown one-segment paths return HTTP 404 because `[category]` is statically constrained with `dynamicParams = false` and no longer reads request search params on the server. Category query links (for example `?topic=analyze`) are read after hydration by the directory client.

## 6. Scaling to 3,500+ tools

- Navigation never renders a flat 3,500-item list: mega menus show groups, live counts and editor picks; full search is registry-driven.
- Tool directory uses search/filter/sort + 24-item pagination with “Show more”; cards are simple components with no per-card data fetching.
- Category pages only render that category’s tools, and task/subcategory counts are precomputed in one pass.
- Subcategory pages are generated only for topics with real published tools; they follow one reusable `SubcategoryPage` template and share canonical metadata helpers, breadcrumbs, JSON-LD and sitemap/offline generation. Empty/planned topics never get indexable pages.
- Search scoring is deterministic O(n) over metadata and remains local; if the catalog grows substantially, move to a static generated index without changing the registry contract.
- Editorial collections are intentionally small; large-scale taxonomy is expressed in categories/subcategories/topics rather than hand-maintained menus.
- Native mobile navigation is preserved but deferred; `/mobile` and `docs/FUTURE_MOBILE_DEVELOPMENT.md` document the future path.

## Open source discovery, December 2026

The Developers menu links to `/opensource`. Public project routes use a constrained GitHub catalog. The workspace links to local repository favorites and follows. See the [implementation and verification report](OPEN_SOURCE_REPORT.md) and [architecture](OPEN_SOURCE_PLATFORM.md) for coverage and outstanding work.

## Discover · December 2026

The website header, universal search and workspace link to /discover. The reviewed resource registry drives static profiles, local filters, curated collections and REST and MCP discovery. See [Discover](DISCOVER.md) for the source registry, publication instructions and outstanding work.

## Deals · December 2026

The website header, the footer and the sitemap link to `/deals`. Offers, stores, categories, collections and countries are read from the Deals API, not from the tool registry. Filtered lists, search and personal pages are not indexed. Staff work at `/deals/desk` and in the admin application under Deals. See [Deals architecture](deals/ARCHITECTURE.md) and [progress](deals/PROGRESS.md).
