import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AdSlot } from "@/components/ads/ad-slot";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
} from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Changelog",
  description:
    "Verified product changes to ZappyKit: the website-first strategy update, Phase 1 product organization and the Phase 0 toolkit foundation.",
  alternates: { canonical: "/changelog" },
};

const entries = [
  {
    date: "21 December 2026",
    label: "Website-first update",
    title: "Website-first strategy, subcategory pages and platform hardening",
    tone: "success" as const,
    summary:
      "Formalized the website-first development strategy, deferred native mobile work, and continued website-only improvements without changing the visual identity or the 12 published tool contracts.",
    bullets: [
      "Documented website-first priorities, the deferred mobile track and future native requirements.",
      "Added 16 static subcategory pages derived from the registry, with canonical URLs, sitemap/offline entries and breadcrumb navigation from category and tool pages.",
      "Added JSON-LD structured data for tools, FAQs, categories, subcategories, collections, blog posts, help articles and website search.",
      "Lazy-loaded QR, CSV and diff dependencies so tool pages and non-tool pages ship a smaller shared JavaScript bundle.",
      "Prepared consent-aware, configuration-gated Google AdSense placements with reserved layout space, settings controls, ads.txt handling and CSP scoping; ads remain inactive by default.",
      "Expanded the PWA manifest with install icons and shortcuts; service worker cache updated for subcategory routes.",
      "Replaced two admin boundary pages with real registry-driven publication-readiness and SEO metadata audits.",
      "Updated the public roadmap, mobile status page and documentation to reflect the website-first strategy.",
    ],
  },
  {
    date: "21 December 2026",
    label: "Phase 1",
    title: "Product UI/UX, page organization and navigation",
    tone: "accent" as const,
    summary:
      "Organized the entire ecosystem around one visual identity and a complete, honest product map without adding fake tools or changing the 12 published tool contracts.",
    bullets: [
      "Canonical category metadata, task groups, subcategories and editorial collections added to the registry.",
      "Universal search, Cmd/Ctrl+K command palette, mega menus, mobile drawer and URL-backed tools/search filters.",
      "Homepage, tools directory, 20 category templates, collections, specialized tool workbenches, workspace, settings and workflow pages.",
      "Developer portal, generated tool contract pages, API reference, real playground, Agent Hub and agent tool directory.",
      "Administrative dashboard reorganized with grouped navigation and explicit boundaries for unconfigured operations.",
      "Native Expo app reorganized around Home, Explore, Search, Workspace and Profile with the canonical neutral/lime theme.",
      "Local workspace expanded with collections, projects, local files, download history and workflow run history.",
      "Documentation drafts, page inventory, screenshots and automated verification updated.",
    ],
  },
  {
    date: "20 December 2026",
    label: "Phase 0",
    title: "Verified toolkit foundation",
    tone: "neutral" as const,
    summary:
      "Established the registry-driven architecture and verified the core execution paths across web, native, API, MCP, SDK, CLI and workflow interfaces.",
    bullets: [
      "12 reference tools with Zod contracts, shared runtime, examples and tests.",
      "Next.js web app, Expo mobile app, Hono API Worker with D1 accounting, admin app and local/remote MCP servers.",
      "Scoped operator-provisioned API keys, quota enforcement, idempotency and credit settlement verified against local D1.",
      "TypeScript and Python REST clients, CLI, sequential JSON format + SHA-256 reference workflow.",
      "Browser and native persistence, offline caching, local execution and Playwright tests.",
    ],
  },
];

export default function ChangelogPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Changelog" }]}
      />
      <PageHeader
        eyebrow="Product changelog"
        title="What changed, verified."
        description="A factual record of product changes. Dates reflect repository work; no release dates are promised for future phases."
        actions={
          <Link
            href="/developers/changelog"
            className="button button-secondary"
          >
            Developer changelog
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        }
      />
      <div className="timeline">
        {entries.map((entry) => (
          <article className="timeline-item" key={entry.label}>
            <p className="eyebrow">
              {entry.date} · {entry.label}
            </p>
            <div className="row" style={{ marginBottom: 8 }}>
              <h2 style={{ fontSize: 26 }}>{entry.title}</h2>
              <Badge tone={entry.tone}>Released in repository</Badge>
            </div>
            <p>{entry.summary}</p>
            <ul
              className="check-list"
              style={{ gridTemplateColumns: "1fr", marginTop: 14 }}
            >
              {entry.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <div style={{ marginTop: 26 }}>
        <Callout title="No production release claimed" tone="neutral">
          These changes are verified in the repository and local builds. No
          production deployment, app-store publication or package publication
          has been performed.
        </Callout>
      </div>
      <AdSlot placement="article_end" pageType="article" contentLength={1500} />
    </div>
  );
}
