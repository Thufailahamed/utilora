import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Hourglass,
  Smartphone,
} from "lucide-react";
import { AdSlot } from "@/components/ads/ad-slot";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
} from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Roadmap",
  description:
    "ZappyKit follows a website-first development strategy. See what is live now, what is next for the website, developer platform and tools, and which native mobile work is deferred.",
  alternates: { canonical: "/roadmap" },
};

const columns = [
  {
    title: "Live now",
    eyebrow: "Website-first foundation",
    tone: "success" as const,
    Icon: CheckCircle2,
    status: "Available",
    items: [
      "Responsive public website: homepage, tools directory, URL-backed search, 7 live category pages, 16 subcategory pages, 8 collections",
      "12 validated local-first tools with specialized interfaces, examples, FAQs and structured data",
      "Local workspace: favorites, recents, saved results, collections, projects, local files, downloads and settings",
      "Reference workflow with local execution history and no payload retention",
      "Developer portal, API reference, real playground, Agent Hub and 12 agent tool pages",
      "REST API, local and remote MCP, TypeScript/Python SDK sources and CLI",
      "Themed admin dashboard with real registry, feature flag, feedback, API key metadata, health, publication and SEO views",
      "Service worker offline cache and installable PWA manifest",
    ],
  },
  {
    title: "Next",
    eyebrow: "Website-first priorities, in order",
    tone: "accent" as const,
    Icon: Clock3,
    status: "In progress next",
    items: [
      "Complete website organization and UI/UX polish",
      "Shared execution and file-processing engines",
      "PDF tools, then image tools",
      "Text tools and file tools",
      "Calculators and converters",
      "Developer utilities and generators",
      "Financial calculators and daily utilities",
      "Video tools and audio tools",
      "Website advertising infrastructure (consent-gated; activates only with configuration and approval)",
      "SEO and organic acquisition",
      "Website testing and public launch readiness",
      "Continued website product expansion",
      "MCP and API ecosystem expansion",
    ],
  },
  {
    title: "Later",
    eyebrow: "Platform maturity",
    tone: "outline" as const,
    Icon: Hourglass,
    status: "Not yet available",
    items: [
      "Self-service accounts, encrypted cloud sync and team administration",
      "OAuth 2.1/PKCE for remote MCP and self-service API key lifecycle",
      "Published SDK packages and expanded API/MCP client guides",
      "Consent-aware analytics and approved subscription foundations",
      "Creative studios, templates, games, quizzes and interactive learning once real engines exist",
      "Visual multi-step workflow editor, triggers and remote workflow execution",
    ],
  },
];

const deferredMobile = [
  "Native iOS and Android development is deferred until explicitly authorized.",
  "The existing Expo app source under apps/mobile is preserved and not deleted; shared tool engines remain cross-platform compatible.",
  "No new native screens, AdMob, store submissions or native-specific redesign work are planned in current phases.",
  "The responsive website and installable PWA are the mobile experience for now.",
];

export default function RoadmapPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Roadmap" }]}
      />
      <PageHeader
        eyebrow="Roadmap"
        title="Website-first: what exists, what is next, and what is deferred."
        description="ZappyKit is built in verified increments. The public website, backend, shared tool engines, developer APIs, MCP servers, developer portal and admin dashboard come first. Native iOS and Android development is deferred."
        actions={
          <Link href="/explore" className="button button-primary">
            Explore current divisions
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        }
      />

      <div className="roadmap-grid">
        {columns.map(({ title, eyebrow, tone, Icon, items, status }) => (
          <section className="panel panel-flat" key={title}>
            <div className="row-between" style={{ alignItems: "flex-start" }}>
              <div>
                <p className="eyebrow">{eyebrow}</p>
                <h2 style={{ fontSize: 24, marginTop: 5 }}>{title}</h2>
              </div>
              <span className="docs-card-icon" aria-hidden="true">
                <Icon size={18} />
              </span>
            </div>
            <ul
              className="check-list"
              style={{ gridTemplateColumns: "1fr", marginTop: 16 }}
            >
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div style={{ marginTop: 12 }}>
              <Badge tone={tone}>{status}</Badge>
            </div>
          </section>
        ))}
      </div>

      <section
        className="panel panel-flat"
        style={{ marginTop: 16 }}
        aria-labelledby="deferred-mobile-heading"
      >
        <div className="row-between" style={{ alignItems: "flex-start" }}>
          <div>
            <p className="eyebrow">Deferred track</p>
            <h2
              id="deferred-mobile-heading"
              style={{ fontSize: 24, marginTop: 5 }}
            >
              Native mobile development is deferred
            </h2>
          </div>
          <span className="docs-card-icon" aria-hidden="true">
            <Smartphone size={18} />
          </span>
        </div>
        <ul
          className="check-list"
          style={{ gridTemplateColumns: "1fr", marginTop: 16 }}
        >
          {deferredMobile.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="row" style={{ marginTop: 14 }}>
          <Badge tone="warning">Deferred until explicitly authorized</Badge>
          <Link href="/mobile" className="button button-ghost button-small">
            Mobile status & future plan
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <div style={{ marginTop: 26 }}>
        <Callout title="A roadmap is not a commitment" tone="warning">
          Priorities can change based on verification, security review and
          product decisions. Nothing on this page should be treated as a
          delivery date or a commercial promise.
        </Callout>
      </div>
      <AdSlot placement="article_end" pageType="article" contentLength={1500} />
    </div>
  );
}
