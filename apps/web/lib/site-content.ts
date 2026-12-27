import type { ContentSection } from "./developer-content";

export type HelpArticle = {
  slug: string;
  title: string;
  description: string;
  category:
    | "Getting started"
    | "Workspace & data"
    | "Developers & agents"
    | "Privacy & offline";
  updated: string;
  sections: ContentSection[];
};

export const helpArticles: HelpArticle[] = [
  {
    slug: "getting-started",
    title: "Getting started with ZappyKit",
    description:
      "Find a tool, run it locally and keep the tools you use close.",
    category: "Getting started",
    updated: "2026-12-21",
    sections: [
      {
        id: "find-a-tool",
        title: "Find a tool",
        paragraphs: [
          "Use the universal search from the header, press Ctrl/Cmd+K, or browse the tools directory at /tools. Search matches tool names, tasks, aliases and common typos such as “percentagee”.",
          "Every result comes from the canonical published registry. Unfinished or unpublished tools never appear as working results.",
        ],
      },
      {
        id: "run-a-tool",
        title: "Run a tool",
        paragraphs: [
          "Open a tool page, fill in the inputs or choose an example, and select the run button. Validation errors appear next to the fields that need attention.",
          "Published browser tools execute locally. You can copy, download or save the result. Reset restores the example input.",
        ],
      },
      {
        id: "keep-it-close",
        title: "Keep tools close",
        bullets: [
          "Select the star on a card or tool page to add a favorite.",
          "Use “Save to collection” on a tool page to group tools for a project or routine.",
          "Open a tool with the search palette or tools directory whenever you need it again.",
        ],
        links: [
          { label: "Open the tools directory", href: "/tools" },
          { label: "Search ZappyKit", href: "/search" },
        ],
      },
    ],
  },
  {
    slug: "search-and-shortcuts",
    title: "Using universal search and shortcuts",
    description:
      "Open the command palette, move with the keyboard and search faster.",
    category: "Getting started",
    updated: "2026-12-21",
    sections: [
      {
        id: "open-palette",
        title: "Open the command palette",
        paragraphs: [
          "Press Ctrl+K on Windows/Linux or Cmd+K on macOS at any time. On mobile, tap the search icon in the header. The palette searches published tools, live categories and portal pages.",
        ],
      },
      {
        id: "keyboard",
        title: "Keyboard controls",
        bullets: [
          "Arrow Down / Arrow Up move through results.",
          "Enter opens the highlighted result or repeats a recent search.",
          "Escape closes the palette and returns focus to the control that opened it.",
          "On empty search, the palette shows recent searches, recent tools, favorites and quick links from this device.",
        ],
      },
      {
        id: "search-page",
        title: "Full search page",
        paragraphs: [
          "Choose “See all results” in the palette or visit /search. The search page supports category and platform filters, sorting, result counts, highlighting and alternative suggestions when nothing matches.",
        ],
        links: [{ label: "Open search", href: "/search" }],
      },
    ],
  },
  {
    slug: "favorites-and-recent",
    title: "Favorites and recent activity",
    description:
      "How favorites and recent tools work locally, and how to control them.",
    category: "Workspace & data",
    updated: "2026-12-21",
    sections: [
      {
        id: "favorites",
        title: "Favorites",
        paragraphs: [
          "Select the star on any tool card, search result or tool page to add a favorite. The star is filled when the tool is a favorite. Favorites do not require registration and stay in this browser’s local storage.",
          "Remove a favorite by selecting the filled star again, or from the Favorites section in the workspace.",
        ],
        links: [{ label: "Open favorites", href: "/workspace/favorites" }],
      },
      {
        id: "recent",
        title: "Recent tools",
        paragraphs: [
          "Tools you open are recorded locally so they appear on the homepage, in the tools directory and in Recent tools. You can remove individual entries or clear the list at any time.",
          "To stop recording new recent tools, open Settings → Privacy and turn off “Save recent tools”. Existing entries remain until you clear them.",
        ],
        links: [
          { label: "Open recent tools", href: "/workspace/recent" },
          {
            label: "Open privacy settings",
            href: "/settings#settings-privacy",
          },
        ],
      },
    ],
  },
  {
    slug: "workspace-and-saved-work",
    title: "Workspace, saved results and local files",
    description:
      "Understand where saved calculations, collections, projects and files are stored.",
    category: "Workspace & data",
    updated: "2026-12-21",
    sections: [
      {
        id: "what-is-local",
        title: "What is stored in the workspace",
        bullets: [
          "Saved calculations: tool outputs you explicitly save, stored in IndexedDB (up to 50 items).",
          "Collections: named groups of published tools (up to 50 collections).",
          "Projects: named local containers with a description and pinned tools.",
          "Saved files: files you explicitly add up to 1 MB each (up to 25 files), stored as bytes in IndexedDB.",
          "Download history: file name, source tool and time; the exported file itself is not stored by ZappyKit.",
          "Workflow runs: state, duration and time only; workflow inputs and outputs are not retained in history.",
        ],
      },
      {
        id: "editing",
        title: "Editing and deleting",
        paragraphs: [
          "Saved results, files and collections can be searched, renamed and deleted. Destructive actions ask for confirmation first. Deleting local browser data from your browser settings also removes everything ZappyKit stored.",
        ],
        links: [{ label: "Open workspace", href: "/workspace" }],
      },
      {
        id: "no-cloud",
        title: "No cloud sync in this phase",
        paragraphs: [
          "The workspace is local to this browser. There is no account sync or cross-device transfer. Nothing in the workspace pretends to have synced to another device.",
        ],
      },
    ],
  },
  {
    slug: "offline-and-privacy",
    title: "Offline tools and privacy",
    description:
      "What works offline, what stays local and when data leaves your browser.",
    category: "Privacy & offline",
    updated: "2026-12-21",
    sections: [
      {
        id: "offline",
        title: "Offline availability",
        paragraphs: [
          "In the production web build, a service worker caches visited public tool and category pages plus static assets. If you reopen a visited tool page while offline, it can still run because the tool logic is already cached and executes in the browser.",
          "Pages you have never visited, API requests, remote MCP and the API playground require a network connection. Workspace and account pages are not cached by the service worker.",
        ],
      },
      {
        id: "local-processing",
        title: "Local tool processing",
        paragraphs: [
          "Published browser tools process inputs on this device. Inputs and file contents are not uploaded by the tool interface. Files are read in memory; saving a file to the local file library only happens when you select “Save locally”.",
        ],
      },
      {
        id: "remote",
        title: "When a request is remote",
        paragraphs: [
          "The API playground, developer usage lookup and remote API/MCP calls contact the configured API origin with an Authorization header. Your API key stays in the form’s component memory and is never placed in a URL. Feedback is sent to the configured feedback endpoint when you submit it.",
        ],
        links: [
          { label: "Read the privacy draft", href: "/privacy" },
          { label: "Manage local data", href: "/settings#settings-storage" },
        ],
      },
    ],
  },
  {
    slug: "developer-api-and-mcp",
    title: "Using the API, MCP, SDKs and CLI",
    description:
      "Choose the right developer interface and find the exact commands.",
    category: "Developers & agents",
    updated: "2026-12-21",
    sections: [
      {
        id: "choose",
        title: "Choose an interface",
        bullets: [
          "REST API: call POST /api/v1/tools/:id/execute with a bearer API key.",
          "Local MCP: run Node with apps/mcp-server/index.ts over stdio; no key or network required.",
          "Remote MCP: POST to /mcp on the configured remote MCP Worker with a bearer key; execution is delegated to the API.",
          "SDKs and CLI: workspace sources under packages/sdk-typescript, sdks/python and packages/cli. They are not published packages yet.",
        ],
      },
      {
        id: "keys",
        title: "API keys",
        paragraphs: [
          "Keys are operator-provisioned in this phase and shown once at creation or rotation. They have explicit scopes: tools:execute, usage:read and executions:read. Self-service key creation is not enabled yet.",
        ],
        links: [
          { label: "Developer quickstart", href: "/developers/quickstart" },
          { label: "API playground", href: "/developers/playground" },
          { label: "Agent Hub", href: "/agents" },
        ],
      },
    ],
  },
];

export type BlogPost = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  dateLabel: string;
  tag: string;
  readingTime: string;
  sections: ContentSection[];
};

export const blogPosts: BlogPost[] = [
  {
    slug: "phase-1-product-foundation",
    title: "Phase 1: one product, one clear path through it",
    excerpt:
      "How we organized ZappyKit’s navigation, workspace, developer portal, Agent Hub and mobile app without changing the visual identity or inventing tools.",
    date: "2026-12-21",
    dateLabel: "21 December 2026",
    tag: "Product",
    readingTime: "4 min read",
    sections: [
      {
        id: "why-organize",
        title: "Why organization came before more tools",
        paragraphs: [
          "ZappyKit already had twelve validated tools, REST and MCP execution, SDKs, a CLI and local-first web and mobile apps. What it did not have was a complete map. One page handled categories, the workspace and static pages; the developer portal covered nine sections; mobile reused one catalog for three tabs.",
          "Phase 1 focused on the product around the tools: clear information architecture, global navigation, consistent page templates and honest states for everything that is not available yet.",
        ],
      },
      {
        id: "what-changed",
        title: "What changed",
        bullets: [
          "A canonical category registry now describes 20 product divisions, task groups and subcategories, while internal surfaces stay separate.",
          "A universal command palette, mega menus, mobile drawer and URL-backed search make discovery work across the whole catalog.",
          "All twelve reference tools have specialized, accessible interfaces with validation, examples, export actions and supporting guidance.",
          "The workspace gained collections, local files, projects, download history, workflow history and real settings.",
          "The developer portal and Agent Hub now separate verified interfaces from unverified clients and unavailable features.",
        ],
      },
      {
        id: "what-did-not-change",
        title: "What stayed the same",
        paragraphs: [
          "The visual identity is the existing neutral + lime theme with the asterisk wordmark and Geist typography. No new palette was introduced, the logo was not redesigned, and the canonical tool contracts and business logic were preserved.",
        ],
      },
    ],
  },
  {
    slug: "privacy-by-default-not-by-slogan",
    title: "Privacy by default, not by slogan",
    excerpt:
      "Local tools, explicit file saving, local-only history and honest boundaries around the API playground.",
    date: "2026-12-21",
    dateLabel: "21 December 2026",
    tag: "Privacy",
    readingTime: "3 min read",
    sections: [
      {
        id: "local-first",
        title: "Local is a behavior, not a badge",
        paragraphs: [
          "Every published browser tool runs in the browser. Inputs and file contents do not leave the device. Saving a file to the local library is an explicit button, not a side effect of selecting a file.",
          "Favorites, recents, collections, saved results, projects and file bytes live in localStorage or IndexedDB on this device. There is no hidden sync.",
        ],
      },
      {
        id: "remote-is-explicit",
        title: "Remote calls are explicit",
        paragraphs: [
          "The API playground, developer usage lookup and remote MCP/API execution send data when you choose to use them. API keys stay in memory in the browser playground and are masked in request previews. They are never written to shareable URLs.",
          "Workflow execution history stores state, duration and time only. It does not keep the JSON input or the output checksum.",
        ],
      },
      {
        id: "honest-gaps",
        title: "Honest gaps",
        paragraphs: [
          "Accounts, cloud sync, notifications and live ads are not configured. When those systems are introduced, this blog and the privacy draft will need to be updated before they are enabled.",
        ],
      },
    ],
  },
  {
    slug: "building-one-registry-for-humans-and-agents",
    title: "One registry for humans, developers and AI agents",
    excerpt:
      "Why every tool contract powers the web app, native app, REST API, MCP servers, SDKs and CLI at the same time.",
    date: "2026-12-21",
    dateLabel: "21 December 2026",
    tag: "Engineering",
    readingTime: "4 min read",
    sections: [
      {
        id: "canonical",
        title: "One source of truth",
        paragraphs: [
          "Each tool is defined once in packages/tool-registry with an ID, slug, category, Zod input and output schema, example, limits, platforms, environments and metadata. The runtime validates before and after execution.",
          "The web interface, native app, REST gateway, local MCP server, remote MCP server, TypeScript SDK, Python SDK, CLI and documentation all derive from that definition. Documentation drift becomes a type error instead of a support ticket.",
        ],
      },
      {
        id: "similarities-and-differences",
        title: "Same contract, different interfaces",
        bullets: [
          "Humans get a specialized interface: calculators use compact inputs, code tools use monospace editors, file inspectors use explicit local file controls.",
          "Agents get machine-readable names and JSON schemas over MCP and REST.",
          "Local MCP executes through the shared runtime directly; remote MCP forwards to REST so authorization and quota enforcement cannot be bypassed.",
        ],
      },
      {
        id: "whats-next",
        title: "What comes next",
        paragraphs: [
          "As new tool families are added, they must enter through the same registry, pass validation and tests, and only then appear as published cards in category pages and search results.",
        ],
        links: [
          { label: "Developer portal", href: "/developers" },
          { label: "Agent Hub", href: "/agents" },
          { label: "Tool catalog", href: "/tools" },
        ],
      },
    ],
  },
];

export type LegalDraft = {
  slug: "privacy" | "terms" | "cookies" | "accessibility" | "security";
  title: string;
  updated: string;
  intro: string;
  sections: ContentSection[];
};

export const legalDrafts: Record<LegalDraft["slug"], LegalDraft> = {
  privacy: {
    slug: "privacy",
    title: "Privacy policy — draft",
    updated: "24 December 2026",
    intro:
      "This draft describes what the current ZappyKit implementation actually does with data. It is not a finalized or legally reviewed privacy policy and must be reviewed by qualified counsel before production use.",
    sections: [
      {
        id: "summary",
        title: "Summary",
        bullets: [
          "Published browser tools process inputs locally on your device.",
          "Favorites, recents, saved results, local files, collections, projects and settings are stored in your browser.",
          "There are no end-user accounts, live advertisements, or notification providers configured by default. Cloudflare Web Analytics loads only if you allow analytics. Advertising is disabled until an operator configures it and you opt in.",
          "Data is sent to a ZappyKit API only when you explicitly use remote features such as the API playground, developer usage lookup, feedback or a remote API/MCP client.",
        ],
      },
      {
        id: "design-previews",
        title: "Pictures and fonts from publishers",
        paragraphs: [
          "Many previews in the design library load straight from the publisher instead of from ZappyKit: Wikimedia Commons, NASA, the Cleveland Museum of Art, the European Southern Observatory, ESA and the jsDelivr network. Opening those pages gives the publisher your IP address, browser type and the address of this site, as any picture on another site does. Images you add to a mockup or template are not sent to them.",
        ],
      },
      {
        id: "data-you-provide",
        title: "Data you enter into tools",
        paragraphs: [
          "Tool inputs and selected files are processed in your browser to produce a result. The tool interface does not transmit them to ZappyKit. If you select “Save result” or “Save locally”, the output or file bytes are stored on your device in IndexedDB until you delete them or clear browser storage.",
          "If you copy or download a result, the file is created and handled by your browser and device.",
        ],
      },
      {
        id: "local-storage",
        title: "Local storage on your device",
        bullets: [
          "localStorage: theme preference, privacy settings, favorites, recent tools, recent searches, recent categories, collections, projects, download history, workflow definitions and workflow run metadata.",
          "IndexedDB (“utilora.workspace”): saved tool results (values you saved) and files you explicitly added to the local file library.",
          "Cache Storage (production builds): visited public pages and static assets for offline use, under caches prefixed utilora-.",
        ],
        paragraphs: [
          "You can inspect counts and clear these stores in Settings → Local storage. Clearing site data in your browser removes them as well.",
        ],
      },
      {
        id: "remote-processing",
        title: "Remote requests and feedback",
        paragraphs: [
          "The API playground, developer dashboard/usage and execution lookup send requests to the API origin configured for the deployment. The API key you enter is kept in memory for the page view and is not stored by ZappyKit. Remote requests are subject to API authentication, quota and accounting rules.",
          "The feedback form sends the message you submit to the configured feedback endpoint. Do not include sensitive personal, financial or confidential information in feedback.",
          "Remote API and MCP execution involves the inputs you send and execution metadata such as account, tool, state, duration and time, as implemented by the API Worker and D1 schema.",
        ],
      },
      {
        id: "cookies-analytics-ads",
        title: "Cookies, analytics and advertising",
        paragraphs: [
          "The public website does not set first-party tracking cookies. Optional analytics and Google AdSense advertising are off until you allow them. If you allow analytics, Cloudflare Web Analytics receives the address of each page you open, the referring page, loading times and basic browser details. Google Consent Mode signals default to denied and optional scripts load only after you choose Accept all or save custom preferences. Your choice is stored locally under utilora.consent.v2 (legacy utilora.ads-consent is kept in sync) and can be changed or withdrawn in Privacy choices or Settings → Advertising. First-party analytics stores aggregate counts only, including approximate country derived from Cloudflare edge headers, device class, referrer host, tool views and Core Web Vitals — never tool inputs, files, passwords, financial values or precise location. Unique-visitor metrics use a random local identifier hashed with SHA-256 and never store raw identifiers or IP addresses. A Global Privacy Control signal is honored as an opt-out. In the EEA, UK and Switzerland, Google requires a certified consent management platform integrated with IAB TCF for ads; the built-in preferences are not represented as a certified CMP and ads remain off there until an operator configures one. The separate operator admin app uses an essential authentication cookie for its own session. See the cookies draft for detail.",
        ],
      },
      {
        id: "children-rights-contact",
        title: "Children, rights and contact",
        paragraphs: [
          "ZappyKit is a general utility product and is not directed at children. Because the product is in development, formal data-subject request procedures and a verified contact channel are not yet configured. Before production launch, this policy needs legally reviewed contact, retention, lawful-basis, international-transfer and rights procedures.",
        ],
      },
    ],
  },
  terms: {
    slug: "terms",
    title: "Terms of service — draft",
    updated: "23 December 2026",
    intro:
      "This is a development-stage draft describing the current product. It is not legal advice or a finalized agreement and requires legal review before production use.",
    sections: [
      {
        id: "status",
        title: "Development status",
        paragraphs: [
          "ZappyKit is under active development. Features may change, be incomplete or be unavailable. No paid plans, payments, subscriptions or service-level commitments are active.",
        ],
      },
      {
        id: "use",
        title: "Acceptable use",
        bullets: [
          "Use published tools lawfully and verify results before relying on them for financial, legal, medical, safety or other important decisions.",
          "Do not attempt to bypass authentication, quotas, rate limits or security controls.",
          "Do not use the API or MCP servers to distribute malware, infringe rights or violate applicable law.",
          "Keep API keys confidential; you are responsible for activity performed with keys issued to you.",
        ],
      },
      {
        id: "no-warranty",
        title: "No warranty",
        paragraphs: [
          "Tools and documentation are provided on an “as is” and “as available” basis without warranties of any kind to the extent permitted by law. Calculations, conversions and inspections may contain errors. Always verify important outputs independently.",
        ],
      },
      {
        id: "limits-liability",
        title: "Limits and liability",
        paragraphs: [
          "API usage may be limited by quotas, credits, rate limits and feature flags. The final limitation-of-liability, indemnity, termination and dispute-resolution terms have not been drafted for production and must be supplied by counsel.",
        ],
      },
      {
        id: "changes-contact",
        title: "Changes and contact",
        paragraphs: [
          "Material changes will be documented in the product changelog. A verified legal contact channel is not yet configured; until then use the feedback page for general product questions only.",
        ],
      },
    ],
  },
  cookies: {
    slug: "cookies",
    title: "Cookie policy — draft",
    updated: "23 December 2026",
    intro:
      "This draft explains the current use of cookies and similar browser storage. It is pending legal review.",
    sections: [
      {
        id: "public-website",
        title: "Public website",
        paragraphs: [
          "The public ZappyKit website does not set first-party tracking cookies. Optional analytics and advertising are off until you allow them. Only privacy-preserving aggregate analytics and Google AdSense can load, and only after you opt in through the privacy consent banner or Privacy choices page. Google Consent Mode v2 defaults are set to denied before any ad script loads. Rejecting or withdrawing consent unmounts ad slots, stops first-party analytics collection and updates Consent Mode to denied. The site uses localStorage, IndexedDB and Cache Storage for local features and to remember your privacy choice; these are described in the privacy draft.",
        ],
      },
      {
        id: "admin",
        title: "Operator administration",
        paragraphs: [
          "The separate administrative application uses an httpOnly, sameSite=strict cookie named utilora_admin to hold the operator session after sign-in. It is essential for authentication and is not used for tracking.",
        ],
      },
      {
        id: "future",
        title: "If analytics or ads are enabled",
        paragraphs: [
          "Live advertising or analytics must not be activated without configuration, consent handling, a cookie update and legal review. The default build has no ad unit IDs or ad provider configured. After consent, Google AdSense may use cookies or local storage for ad delivery and measurement, and Cloudflare Web Analytics loads its measurement script. Withdrawing consent stops further collection and ad slots, although scripts already loaded in the current page view require a reload to clear. In the EEA, UK and Switzerland, a Google-certified CMP integrated with IAB TCF must be configured before ads can load. This draft must be reviewed and finalized before any operator turns ads on.",
        ],
      },
    ],
  },
  accessibility: {
    slug: "accessibility",
    title: "Accessibility statement — draft",
    updated: "23 December 2026",
    intro:
      "ZappyKit aims to meet WCAG 2.2 AA for applicable website interfaces. This statement reports what has been implemented and what still requires independent verification.",
    sections: [
      {
        id: "measures",
        title: "Measures implemented",
        bullets: [
          "Semantic landmarks, one main content target, a skip-to-content link and visible focus indicators.",
          "Keyboard-operable command palette, mega menus, dialogs, filters and forms, with Escape handling and focus return.",
          "Labels and error associations on tool inputs, aria-live result regions and accessible names for icon-only controls.",
          "Minimum 44px touch targets for primary controls on mobile layouts.",
          "Reduced-motion support through system preferences and an in-app reduce-motion setting.",
          "Light and dark themes built on semantic color tokens with contrast checks on primary text and controls.",
        ],
      },
      {
        id: "verification",
        title: "Verification and known limits",
        bullets: [
          "Automated axe checks cover representative pages in the browser test suite; automated checks do not prove full WCAG conformance.",
          "Manual testing with screen readers, switch access and zoom/reflow across all browsers is not complete.",
          "The native mobile app and administrative dashboard require dedicated assistive-technology testing before a conformance claim is made.",
          "Some legal and informational content is still in draft and may change.",
        ],
      },
      {
        id: "feedback",
        title: "Accessibility feedback",
        paragraphs: [
          "Report an accessibility barrier through the feedback page. Do not include sensitive personal information. A dedicated accessibility contact and formal response timeline are not yet configured.",
        ],
        links: [{ label: "Send feedback", href: "/feedback" }],
      },
    ],
  },
  security: {
    slug: "security",
    title: "Security overview — draft",
    updated: "23 December 2026",
    intro:
      "This overview describes the security design currently present in the repository. It is not a certification, audit report or guarantee and requires security review before production deployment.",
    sections: [
      {
        id: "model",
        title: "Security model",
        bullets: [
          "Local browser tools execute in the user’s browser; they do not upload inputs.",
          "Remote API access requires scoped bearer keys. Only SHA-256 digests of keys are stored; raw keys are shown once at creation or rotation.",
          "Quota and credit reservations are enforced atomically in D1 before tool computation, with conditional failure refunds and idempotency handling.",
          "Remote MCP checks bearer authorization and delegates execution to the REST API, so it cannot bypass API enforcement.",
          "The admin API is protected by a timing-safe comparison of the operator token; the admin app uses an httpOnly, sameSite=strict cookie.",
          "A Content-Security-Policy and related security headers are configured on the web app; tool payloads are not logged.",
        ],
      },
      {
        id: "hardening-pending",
        title: "Hardening still required",
        bullets: [
          "Production identity, OAuth/PKCE for MCP, self-service key lifecycle and role-based operator separation.",
          "Independent penetration test, threat model and production edge rate-limit tuning.",
          "Full secret-management, backup, incident-response and vulnerability-disclosure procedures.",
          "Final legal/privacy review and production infrastructure configuration.",
        ],
      },
      {
        id: "reporting",
        title: "Reporting a concern",
        paragraphs: [
          "A dedicated security disclosure channel is not configured in this development repository. Do not include exploit details, credentials or private data in the public feedback form; use the operator channel provided with your deployment when one exists.",
        ],
      },
    ],
  },
};

export const faqItems: {
  category: string;
  question: string;
  answer: string;
}[] = [
  {
    category: "Using ZappyKit",
    question: "Do I need an account to use the tools?",
    answer:
      "No. Every published browser tool works without registration, and favorites, recents, saved results and local files work as a guest on this device. Account sign-in is not configured in this phase.",
  },
  {
    category: "Using ZappyKit",
    question: "Are the tools free?",
    answer:
      "Yes. Browser tools are free to use, and no paid plan or payment provider is active. Remote API access is governed by operator-issued keys, quotas and credits; commercial pricing is not set.",
  },
  {
    category: "Privacy",
    question: "Do my files get uploaded?",
    answer:
      "No for local tools. Files selected in the image inspector, SHA-256 tool or local file library are read in your browser and are not uploaded. Saving a file to the local library is an explicit action stored in IndexedDB on your device.",
  },
  {
    category: "Privacy",
    question: "Where are my favorites and saved results stored?",
    answer:
      "Favorites, recents, collections, projects and settings are stored in localStorage. Saved results and local files are stored in IndexedDB in this browser. They are removed when you delete them or clear site data.",
  },
  {
    category: "Workspace",
    question: "Does my workspace sync between devices?",
    answer:
      "Not yet. The workspace is local to this browser. Cloud sync and account workspaces are future infrastructure and are not active; the interface does not claim that data is synchronized.",
  },
  {
    category: "Search",
    question: "Can I find tools with the keyboard?",
    answer:
      "Yes. Press Ctrl+K or Cmd+K anywhere on the site to open universal search. Use the arrow keys to move, Enter to open, and Escape to close. Search tolerates common typos and includes aliases such as “qr code maker”.",
  },
  {
    category: "Developers & agents",
    question: "How do I call a tool from my own application or agent?",
    answer:
      "Use the REST API with a scoped bearer key, or connect over MCP. Local MCP uses stdio with no key; remote MCP uses Streamable HTTP with a bearer key and delegates to the API. SDKs and CLI sources are available in the repository but are not yet published packages.",
  },
  {
    category: "Developers & agents",
    question: "Which AI clients are officially supported?",
    answer:
      "No specific third-party AI client is verified or certified. Local and remote MCP servers have been verified with the official MCP SDK in local tests, including remote execution against a local API Worker. Test your client before relying on it.",
  },
  {
    category: "Offline",
    question: "Do tools work offline?",
    answer:
      "In the production web build, visited public tool and category pages are cached by a service worker and can reopen offline. Tools you have never visited, the API playground, remote API/MCP and workspace pages need network access.",
  },
  {
    category: "Support",
    question: "How do I report a bug or request a tool?",
    answer:
      "Use the feedback page to send a message to the configured feedback endpoint. Avoid including private files, credentials or sensitive data. If the API endpoint is not configured in your environment, the form will tell you it could not be sent.",
  },
];
