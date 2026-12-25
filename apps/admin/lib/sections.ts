export type AdminSection = {
  slug: string;
  label: string;
  title: string;
  eyebrow: string;
  description: string;
  status: "available" | "boundary" | "not-configured" | "requires-endpoint";
  bullets?: string[];
  endpoints?: { method: string; path: string; purpose: string }[];
};

export const adminNav = [
  {
    title: "Platform",
    items: [
      { href: "/", label: "Overview" },
      { href: "/launch-readiness", label: "Launch readiness" },
      { href: "/categories", label: "Categories" },
      { href: "/tools", label: "Tools" },
      { href: "/tool-versions", label: "Tool versions" },
      { href: "/publication", label: "Publication controls" },
      { href: "/processing", label: "Processing engines" },
      { href: "/feature-flags", label: "Feature flags" },
    ],
  },
  {
    title: "Users",
    items: [
      { href: "/users", label: "Users" },
      { href: "/roles", label: "Roles" },
      { href: "/permissions", label: "Permissions" },
      { href: "/sessions", label: "Sessions" },
      { href: "/feedback", label: "Feedback" },
      { href: "/play", label: "Play games" },
      { href: "/deals", label: "Deals" },
      { href: "/tech", label: "Tech" },
    ],
  },
  {
    title: "Developer & agents",
    items: [
      { href: "/developers", label: "Developer accounts" },
      { href: "/api-keys", label: "API key metadata" },
      { href: "/mcp-tools", label: "MCP tools" },
      { href: "/api-usage", label: "API usage" },
      { href: "/executions", label: "Execution history" },
      { href: "/quotas", label: "Quotas" },
      { href: "/credits", label: "Credits" },
    ],
  },
  {
    title: "Monetization",
    items: [
      { href: "/monetization", label: "Revenue overview" },
      { href: "/monetization/providers", label: "Providers & consent" },
      { href: "/monetization/units", label: "Ad units" },
      { href: "/monetization/placements", label: "Placements" },
      { href: "/monetization/pages", label: "Page rules" },
      { href: "/monetization/categories", label: "Category rules" },
      { href: "/monetization/devices", label: "Device rules" },
      { href: "/monetization/reports", label: "Revenue reports" },
      { href: "/monetization/forecasting", label: "Forecasting" },
      { href: "/monetization/experiments", label: "Experiments" },
      { href: "/monetization/consent", label: "Consent stats" },
      { href: "/monetization/performance", label: "Ad performance" },
      { href: "/monetization/history", label: "Config history" },
      { href: "/monetization/readiness", label: "AdSense readiness" },
      { href: "/subscriptions", label: "Subscriptions" },
    ],
  },
  {
    title: "Content",
    items: [
      { href: "/homepage", label: "Homepage" },
      { href: "/collections", label: "Collections" },
      { href: "/opensource", label: "Open source" },
      { href: "/discover", label: "Discover" },
      { href: "/template-acquisition", label: "Template acquisition" },
      { href: "/home-library", label: "Home library" },
      { href: "/help-articles", label: "Help articles" },
      { href: "/blog", label: "Blog" },
      { href: "/localization", label: "Localization" },
      { href: "/seo", label: "SEO" },
    ],
  },
  {
    title: "Operations",
    items: [
      { href: "/health", label: "System health" },
      { href: "/errors", label: "Errors" },
      { href: "/audit-logs", label: "Audit logs" },
      { href: "/security-events", label: "Security events" },
      { href: "/abuse", label: "Abuse monitoring" },
      { href: "/infrastructure", label: "Infrastructure" },
    ],
  },
] as const;

export const adminSections: Record<string, AdminSection> = {
  "tool-versions": {
    slug: "tool-versions",
    label: "Tool versions",
    title: "Tool versions",
    eyebrow: "Platform",
    description:
      "Every published registry entry declares a semantic version. Version history and rollout controls are not stored in an admin backend yet.",
    status: "boundary",
    bullets: [
      "All 12 published tools currently declare version 1.0.0 in the canonical registry.",
      "The registry version should change whenever an input/output contract or behavior changes.",
      "Dynamic version negotiation and staged rollout are future platform work; no fake version list is shown.",
    ],
  },
  users: {
    slug: "users",
    label: "Users",
    title: "End-user accounts",
    eyebrow: "Users",
    description:
      "End-user accounts, sign-in and profiles are not configured on this deployment. No user records exist to list.",
    status: "not-configured",
    bullets: [
      "The public website is guest-first and stores workspace data in the browser.",
      "The API supports operator-created account IDs for quota/credit accounting, not consumer login accounts.",
      "No user table, identity provider or password store is present; this page does not fabricate users.",
    ],
  },
  roles: {
    slug: "roles",
    label: "Roles",
    title: "Roles",
    eyebrow: "Users",
    description:
      "Operator administration currently uses a single shared ADMIN_ACCESS_TOKEN. Granular role-based access control is not implemented.",
    status: "not-configured",
    bullets: [
      "There is one operator role with access to the admin app and /api/v1/admin routes.",
      "Account-level API keys have scopes, not user roles.",
      "Role separation and per-operator audit identities require a real operator identity system.",
    ],
  },
  permissions: {
    slug: "permissions",
    label: "Permissions",
    title: "Permissions",
    eyebrow: "Users",
    description:
      "API key scopes are implemented and enforced. Operator-level permission management is not configured.",
    status: "available",
    bullets: [
      "API key scopes: tools:execute, usage:read and executions:read.",
      "Scopes are checked by the API before execution, usage lookup and execution lookup.",
      "Local browser tools and local stdio MCP require no API permission.",
    ],
  },
  sessions: {
    slug: "sessions",
    label: "Sessions",
    title: "Sessions",
    eyebrow: "Users",
    description:
      "There is no end-user session store. The admin app uses a one-hour httpOnly operator cookie after token sign-in.",
    status: "not-configured",
    bullets: [
      "Operator cookie: utilora_admin, httpOnly, sameSite=strict, secure in production, maxAge 3600 seconds.",
      "Inspect API key last-used metadata on the API keys page; raw tokens are never stored.",
      "No user-agent/device session list exists; none is fabricated here.",
    ],
  },
  developers: {
    slug: "developers",
    label: "Developer accounts",
    title: "Developer accounts",
    eyebrow: "Developer & agents",
    description:
      "Developer accounts are created by operators through POST /api/v1/admin/accounts. There is no account list endpoint exposed yet.",
    status: "requires-endpoint",
    bullets: [
      "Account creation accepts an operator-supplied UUID, dailyLimit, monthlyLimit, minuteLimit and credits.",
      "A D1 account row is the parent for API keys and atomic quota/credit reservation.",
      "No self-service developer login or billing profile exists.",
    ],
    endpoints: [
      {
        method: "POST",
        path: "/api/v1/admin/accounts",
        purpose: "Create an account with quotas and credits",
      },
      {
        method: "POST",
        path: "/api/v1/admin/api-keys",
        purpose: "Issue a scoped key for an account (token shown once)",
      },
    ],
  },
  "api-usage": {
    slug: "api-usage",
    label: "API usage",
    title: "API usage",
    eyebrow: "Developer & agents",
    description:
      "Per-account usage exists at GET /api/v1/usage behind a key with usage:read. There is no aggregate operator usage endpoint or chart data configured.",
    status: "requires-endpoint",
    bullets: [
      "Usage is derived from reservations grouped by day for the API key's account.",
      "For real usage data, use the Developer portal Usage page with a scoped key.",
      "No aggregate totals or time-series charts are fabricated here.",
    ],
    endpoints: [
      {
        method: "GET",
        path: "/api/v1/usage",
        purpose:
          "Daily execution totals for the account behind a usage:read key",
      },
    ],
  },
  executions: {
    slug: "executions",
    label: "Execution history",
    title: "Execution history",
    eyebrow: "Developer & agents",
    description:
      "Execution metadata is recorded per API execution in D1, but the only lookup route is scoped to a single execution ID and an account key.",
    status: "requires-endpoint",
    bullets: [
      "Recorded metadata: execution ID, account ID, tool ID, interface, state, duration and timestamp.",
      "GET /api/v1/executions/:id requires executions:read and checks account ownership.",
      "There is no operator-wide execution list endpoint, so this page does not show a fake log table.",
    ],
    endpoints: [
      {
        method: "GET",
        path: "/api/v1/executions/:id",
        purpose: "Scoped execution metadata lookup",
      },
    ],
  },
  quotas: {
    slug: "quotas",
    label: "Quotas",
    title: "Quotas",
    eyebrow: "Developer & agents",
    description:
      "Per-account minute, daily and monthly limits are enforced atomically in D1 before tool execution. No account list endpoint exists for an operator quota table.",
    status: "requires-endpoint",
    bullets: [
      "Each account row carries daily_limit, monthly_limit, minute_limit and credits.",
      "Reservations are inserted before execution; limit violations return HTTP 429 QUOTA_EXCEEDED.",
      "Edge rate limiting is optional and only active when Worker rate-limit bindings are configured.",
      "Final production quota values require product and business configuration.",
    ],
  },
  credits: {
    slug: "credits",
    label: "Credits",
    title: "Credits",
    eyebrow: "Developer & agents",
    description:
      "Credits are reserved atomically with quota slots and refunded when an execution fails. No paid credit purchase or account ledger listing is configured.",
    status: "requires-endpoint",
    bullets: [
      "Each published tool declares credits: 1 per remote execution.",
      "Successful execution settles the reservation; failed reservations are refunded idempotently.",
      "Credit packs, purchases, invoices and an operator-wide ledger view are not implemented.",
    ],
  },
  advertisements: {
    slug: "advertisements",
    label: "Advertisements",
    title: "Advertisement configuration",
    eyebrow: "Monetization",
    description:
      "Phase 13 replaces this static boundary with live operator pages. Advertising remains disabled by default until an operator configures credentials, units, placements and explicit visitor consent.",
    status: "available",
    bullets: [
      "Use Monetization → Revenue overview for live status, Monetization → Providers & consent for AdSense, Auto Ads and consent configuration, and the placement/unit/page/category/device pages for runtime controls.",
      "Runtime configuration in D1 can change placements and units without rebuilding tool pages when NEXT_PUBLIC_MONETIZATION_RUNTIME_CONFIG=true is set for the web deployment.",
      "API /api/v1/config reports adsEnabled only when the managed runtime configuration is enabled with a valid provider and publisher.",
      "No live publisher ID, ad requests, revenue or impressions exist in the default repository or tests.",
    ],
  },
  subscriptions: {
    slug: "subscriptions",
    label: "Subscriptions",
    title: "Subscription configuration",
    eyebrow: "Monetization",
    description:
      "No payment provider, price IDs or active subscriptions exist. The pricing page presents foundations only.",
    status: "not-configured",
    bullets: [
      "Plan model in @utilora/product-infrastructure includes free, plus, pro, developer, business and enterprise types.",
      "Only the free guest plan has real behavior today.",
      "Paid plan activation requires payment integration, entitlements enforcement and legal review.",
    ],
  },
  revenue: {
    slug: "revenue",
    label: "Revenue reporting",
    title: "Revenue reporting",
    eyebrow: "Monetization",
    description:
      "Revenue reporting now lives under Monetization → Revenue overview and Revenue reports. Without AdSense OAuth reporting credentials it shows an explicit unavailable state and never fabricates revenue.",
    status: "requires-endpoint",
    bullets: [
      "Google AdSense Management API v2 reporting requires ADSENSE_PUBLISHER_ID plus OAuth client credentials and a refresh token stored as Worker secrets.",
      "Provider-reported ESTIMATED_EARNINGS, page RPM, impression RPM, fill rate and breakdowns are clearly separated from first-party observed analytics and hypothetical forecasts.",
      "First-party analytics and consent/per-placement observations are available under Monetization → Ad performance and Consent stats when collected.",
    ],
  },
  homepage: {
    slug: "homepage",
    label: "Homepage",
    title: "Homepage configuration",
    eyebrow: "Content",
    description:
      "Homepage tools, quick picks and collections are curated in code from the canonical registry. No database-backed homepage editor is configured.",
    status: "boundary",
    bullets: [
      "Quick-access tools are an explicit editorial list, not fabricated popularity data.",
      "Featured collections come from @utilora/tool-registry and only include published tools.",
      "Editing homepage composition happens through reviewed code changes.",
    ],
  },
  "mcp-tools": {
    slug: "mcp-tools",
    label: "MCP tools",
    title: "MCP tools",
    eyebrow: "Developer & agents",
    description:
      "All 12 published tools are registered on both MCP transports with their canonical IDs and schemas. The table below is generated live from the registry.",
    status: "available",
    bullets: [
      "Local stdio and remote Streamable HTTP servers register tool names exactly as shown.",
      "Discovery helpers search_tools, list_categories and get_tool_details are also registered on both servers.",
      "Remote MCP delegates execution to the authenticated REST API, preserving quota and scope checks.",
    ],
  },
  collections: {
    slug: "collections",
    label: "Collections",
    title: "Featured collections",
    eyebrow: "Content",
    description:
      "Editorial collections are defined in @utilora/tool-registry and validated to contain only published tool IDs.",
    status: "available",
    bullets: [
      "Collections are editorially curated, not derived from usage analytics.",
      "validateRegistry() fails if a collection is empty or references an unknown tool.",
      "Collection ordering and featured flags are code-reviewed changes.",
    ],
  },
  templates: {
    slug: "templates",
    label: "Templates",
    title: "Template content",
    eyebrow: "Content",
    description:
      "Phase 15.1 template acquisition and review controls live on the Template acquisition page. The public library contains original and licensed imported templates built from the reviewed registry.",
    status: "available",
    bullets: [
      "Open Content → Template acquisition for source verification, discovery results, license evidence, previews, import jobs and audited lifecycle controls.",
      "Published templates are generated into the canonical registry with attribution, license links, editable-feature notes and conversion limitations.",
      "Templates with missing attribution, conflicting licenses or low quality remain quarantined or rejected and never appear on the public site.",
    ],
  },
  "help-articles": {
    slug: "help-articles",
    label: "Help articles",
    title: "Help articles",
    eyebrow: "Content",
    description:
      "Help articles live as versioned content in the web application. No CMS or database-backed article editor is configured.",
    status: "boundary",
    bullets: [
      "Published help content: getting started, search & shortcuts, favorites & recent, workspace & saved work, offline & privacy, developer API & MCP.",
      "Changes go through code review and are verified with route checks.",
    ],
  },
  blog: {
    slug: "blog",
    label: "Blog",
    title: "Blog",
    eyebrow: "Content",
    description:
      "Blog posts are versioned in the web application source. No CMS, scheduled publishing or comment system is configured.",
    status: "boundary",
    bullets: [
      "Published posts cover Phase 1 product organization, privacy defaults and the canonical registry architecture.",
      "No fabricated author profiles, view counts or engagement analytics are shown.",
    ],
  },
  localization: {
    slug: "localization",
    label: "Localization",
    title: "Localization",
    eyebrow: "Content",
    description:
      "English (US) is the only available interface language. The localization key contract exists, but no translation pipeline or locale switcher is enabled.",
    status: "not-configured",
    bullets: [
      "Category and tool registry entries carry stable localizationKey values.",
      "Translation loading, locale routing and right-to-left layouts are future work.",
      "No language switcher is shown as working before translations exist.",
    ],
  },
  errors: {
    slug: "errors",
    label: "Errors",
    title: "Error tracking",
    eyebrow: "Operations",
    description:
      "The API returns safe error envelopes and never exposes raw internals. No external error tracking service or aggregate error feed is configured.",
    status: "not-configured",
    bullets: [
      "Client-facing error codes are documented in the developer portal.",
      "No error counts, exception trends or stack traces are fabricated in this dashboard.",
    ],
  },
  "audit-logs": {
    slug: "audit-logs",
    label: "Audit logs",
    title: "Audit logs",
    eyebrow: "Operations",
    description:
      "Operator mutations write rows to the D1 audit_log table, but there is no admin API endpoint to list them yet.",
    status: "requires-endpoint",
    bullets: [
      "Recorded actions include account.create, key.create, key.rotate, key.revoke and flag.update.",
      "An operator audit-log read endpoint and UI can be added once it is protected and tested.",
    ],
  },
  "security-events": {
    slug: "security-events",
    label: "Security events",
    title: "Security events",
    eyebrow: "Operations",
    description:
      "No security event feed or SIEM integration is configured. The audit_log table is the only event record, and it is not exposed here yet.",
    status: "not-configured",
    bullets: [
      "API keys store digests only and can be revoked with a timestamp.",
      "Production abuse detection, alerting and incident workflows are pending.",
    ],
  },
  abuse: {
    slug: "abuse",
    label: "Abuse monitoring",
    title: "Abuse monitoring",
    eyebrow: "Operations",
    description:
      "Abuse monitoring is not configured beyond optional Cloudflare rate-limit bindings and account quotas.",
    status: "not-configured",
    bullets: [
      "PUBLIC_RATE_LIMIT and FEEDBACK_RATE_LIMIT are optional Worker bindings.",
      "There is no abuse queue, risk score or automated account suspension system in this repository.",
    ],
  },
  infrastructure: {
    slug: "infrastructure",
    label: "Infrastructure",
    title: "Infrastructure",
    eyebrow: "Operations",
    description:
      "This repository contains development Workers and local configuration. No production deployment, paid resources or production secrets are configured here.",
    status: "boundary",
    bullets: [
      "Web and admin: Next.js apps built for OpenNext Cloudflare Workers.",
      "API: Hono Worker with D1 migrations and optional rate-limit bindings.",
      "Remote MCP: stateless Streamable HTTP Worker delegating to the API Worker.",
      "D1 IDs, domains, operator secrets and API URLs are placeholders until explicitly configured.",
    ],
  },
};

export function sectionStatusLabel(status: AdminSection["status"]) {
  switch (status) {
    case "available":
      return "Available";
    case "requires-endpoint":
      return "No operator endpoint";
    case "not-configured":
      return "Not configured";
    default:
      return "Boundary";
  }
}

export function sectionStatusTone(
  status: AdminSection["status"],
): "success" | "warning" | "danger" | "outline" {
  switch (status) {
    case "available":
      return "success";
    case "requires-endpoint":
      return "warning";
    case "not-configured":
      return "outline";
    default:
      return "outline";
  }
}
