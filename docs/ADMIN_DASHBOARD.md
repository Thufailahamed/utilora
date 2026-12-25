# Administrative Dashboard

App: `apps/admin` (Next.js 16 App Router, webpack build). Canonical theme variables, bundled Geist font and inline SVG asterisk brand. No extra icon dependency.

## 1. Authentication and authorization

- Protected by `ADMIN_ACCESS_TOKEN`; `login` server action compares tokens with `timingSafeEqual` and sets `utilora_admin` cookie (`httpOnly`, `sameSite=strict`, `secure` in production, 1 hour).
- Every admin page renders through `AdminShell`, which checks `authorized()` and otherwise renders only the operator sign-in card. Unauthenticated users never see navigation or data.
- Operator admin API calls are proxied through server actions in `app/actions.ts`, which re-check `authorized()` and validate paths/inputs before calling the API with `Authorization: Bearer ADMIN_ACCESS_TOKEN`. Raw tokens are never sent to the browser.
- Minimum token length is not enforced by code; operators must provision a strong random secret (Wrangler secret). MFA/SSO and per-operator identities are not implemented.

## 2. Shell and navigation

- Grouped sidebar (`AdminSidebar`) with 6 groups: Platform (Overview, Categories, Tools, Tool versions, Publication controls, Feature flags); Users (Users, Roles, Permissions, Sessions, Feedback); Developer & agents (Developer accounts, API key metadata, MCP tools, API usage, Execution history, Quotas, Credits); Monetization (Advertisements, Subscriptions, Revenue reporting); Content (Homepage, Collections, Templates, Help articles, Blog, Localization, SEO); Operations (System health, Errors, Audit logs, Security events, Abuse monitoring, Infrastructure).
- Website-first update: **Publication controls** (`/publication`) and **SEO** (`/seo`) are now dedicated registry-driven audit pages (`lib/registry-audit.ts`, `app/publication/page.tsx`, `app/seo/page.tsx`) instead of static boundary pages. Publication evaluates every tool against 8 invariants (status, published category, unique route, schemas, example validation, topics, declared API/MCP surfaces, discovery metadata); all 12 currently pass. SEO audits all 43 indexable registry routes (12 tools, 7 live categories, 16 subcategories, 8 collections) for title/description length, uniqueness and suggestions; 0 errors, with honest short-description suggestions.
- Sticky sidebar on desktop; horizontal scrollable bar ≤980px. Topbar shows operator session badge, cookie description, Dashboard link and Sign out.
- All routes return 200 when authenticated; route sweep covered 35 destinations plus detail/login.

## 3. Real data surfaces

| Page                        | Real source                                                                 | Actions                                                                                                       |
| --------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Overview                    | Registry counts + admin API `feature-flags` and `feedback` (when reachable) | Inspect and navigate; unavailable banner if API unreachable                                                   |
| Categories                  | Canonical category registry                                                 | Client search, group/publication filters, pagination; links to public category via `NEXT_PUBLIC_WEB_URL`      |
| Tools                       | Canonical registry                                                          | Client search, category filter, sorting, pagination; link to detail                                           |
| Tool detail (`/tools/[id]`) | `metadata(tool)`                                                            | Identity, runtime metadata, input/output schemas, examples, platform/agent fields                             |
| Feature flags               | Admin API GET/POST `feature-flags`                                          | List flags, toggle state, create/update any valid flag ID                                                     |
| Feedback                    | Admin API GET `feedback`, POST review                                       | Search, filter new/reviewed, mark reviewed                                                                    |
| API key metadata            | Admin API GET `api-keys`, POST revoke                                       | Search, status filter, revoke with modal confirmation; raw key never shown                                    |
| MCP tools                   | Registry platform flags                                                     | Read-only registration matrix for local/remote MCP/API                                                        |
| Collections                 | Registry `editorialCollections`                                             | Read-only collection/tool mapping                                                                             |
| Publication controls        | `buildPublicationAudit()` over canonical registry                           | Per-tool readiness checks, category counts, zero tools in unpublished categories; no runtime publish mutation |
| SEO audit                   | `buildSeoAudit()` over registry + canonical metadata helpers                | Per-route title/description lengths, uniqueness, status/suggestions; no Search Console data                   |
| System health               | Live server-side probes of API `/health` and `/api/v1/status`               | Read point-in-time reachability; explicit unprobed notes                                                      |

`AdminConfirmSubmit` implements a focusable confirmation modal and submits the parent server-action form only after confirmation. Registry explorer and API key/feedback tables use labelled search inputs, accessible form controls, status text + badges, empty states and pagination where relevant.

## 4. Honest boundaries (no fake data)

The following pages explain their real status instead of showing mock rows/charts:

- **Not configured:** Users, Roles, Sessions (no end-user account/session system), Advertisements (adsEnabled false, no publisher/unit IDs configured; the web app has consent-aware AdSense code prepared and inactive by default), Subscriptions & Revenue (no payment/billing data), Templates (0 published, no CMS), Help articles & Blog (code-versioned content, no CMS), Localization (English only), Errors (no tracking feed), Security events (no SIEM), Abuse (only optional rate limits/quotas).
- **No protected operator endpoint yet:** Developer accounts (creation API exists, no list endpoint), API usage (per-key `/api/v1/usage` exists, no aggregate endpoint), Execution history (per-ID account-scoped endpoint exists, no operator list), Quotas/Credits (stored in D1 per account, no account list endpoint), Audit logs (rows are written on mutations, no read endpoint).
- **Code/policy foundations:** Tool versions, Homepage, Infrastructure. (Publication controls and SEO moved to real audit data in the website-first update.)

No user records, revenue charts, uptime percentages, execution logs, revenue totals or API keys are fabricated.

## 5. Verification (local)

- `pnpm --filter @utilora/admin typecheck` and `build` pass.
- Playwright admin QA ran against local API Worker on port 8788 with local D1 migrations, test token, one test account/key, one feature flag and one feedback message:
  - Login via real form action; session cookie worked.
  - All 35 navigation routes returned HTTP 200; page h1s verified; no overflow at 390px on overview.
  - Feature flags, feedback and API key metadata loaded real local data; revoke uses confirmation UI.
- Screenshots: `docs/screenshots/admin/` (login, overview, categories, tools, feature-flags, feedback, api-keys, health, mcp-tools, collections, overview-mobile).

## 6. Known limitations / Phase 2

- Single shared operator credential; no role separation, operator identity, MFA or session revocation list.
- No UI for API key creation/rotation one-time secret display or account creation (protected API endpoints exist).
- Aggregate usage/execution/ledger/audit endpoints and UI are missing.
- No production configuration, deployment or error/uptime monitoring.
