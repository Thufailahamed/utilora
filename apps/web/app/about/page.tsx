import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Compass,
  Layers,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
  Workflow,
} from "lucide-react";
import { productCategories, registry } from "@utilora/tool-registry";
import { AdSlot } from "@/components/ads/ad-slot";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
  SectionHeading,
} from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "About",
  description:
    "ZappyKit is a unified, local-first digital utility ecosystem for people, developers and AI agents. Read what exists today and what is still being built.",
  alternates: { canonical: "/about" },
};

const principles = [
  {
    Icon: LockKeyhole,
    title: "Local by default",
    text: "Published browser tools run on your device, and workspace data stays in this browser unless you explicitly use a remote feature.",
  },
  {
    Icon: Layers,
    title: "One registry, many interfaces",
    text: "The same validated tool contract powers the website, mobile app, REST API, MCP servers, SDKs, CLI and documentation.",
  },
  {
    Icon: ShieldCheck,
    title: "Honest about status",
    text: "Planned tools and missing infrastructure are labelled clearly. We do not show fake cards, fake analytics or simulated successful requests.",
  },
  {
    Icon: Compass,
    title: "Built to scale",
    text: "The information architecture is organized for thousands of tools, with clear product divisions, subcategories and search.",
  },
];

export default function AboutPage() {
  const liveCategories = productCategories.filter(
    (category) => category.published,
  );
  return (
    <div className="content-page">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "About" }]} />
      <PageHeader
        eyebrow="About ZappyKit"
        title="A complete digital toolkit, built one verified piece at a time."
        description="ZappyKit brings everyday utilities into one calm, coherent ecosystem for people, developers and AI agents. The foundation is real: 12 validated tools, local-first web and native apps, a REST API, MCP servers, SDKs, a CLI and one reference workflow. Much more is on the way."
        actions={
          <>
            <Link href="/tools" className="button button-primary">
              Explore the live tools
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/roadmap" className="button button-secondary">
              View the roadmap
            </Link>
          </>
        }
      />

      <div className="row" style={{ marginBottom: 30 }}>
        <Badge tone="accent">{registry.length} published tools</Badge>
        <Badge tone="neutral">{liveCategories.length} live categories</Badge>
        <Badge tone="neutral">
          {productCategories.length} product divisions
        </Badge>
        <Badge tone="outline">Active development</Badge>
      </div>

      <section aria-labelledby="about-what-heading">
        <SectionHeading
          id="about-what-heading"
          eyebrow="What ZappyKit is"
          title="One ecosystem instead of scattered single-purpose sites"
          description="ZappyKit is organized into clear product divisions — productivity and files, calculations, developer and AI tools, creativity, education, and everyday life — with a personal local workspace connecting them."
        />
        <div className="docs-overview-grid">
          {[
            {
              href: "/explore",
              title: "Public website",
              description:
                "Discovery, search, specialized category pages and polished interfaces for every published tool.",
              Icon: Compass,
            },
            {
              href: "/mobile",
              title: "Native mobile app",
              description:
                "Expo Router app for iOS and Android with local SQLite storage, native pickers and offline tools.",
              Icon: Smartphone,
            },
            {
              href: "/workspace",
              title: "Personal workspace",
              description:
                "Favorites, recents, saved calculations, collections, projects, local files and settings on this device.",
              Icon: Layers,
            },
            {
              href: "/developers",
              title: "Developer portal",
              description:
                "REST API, generated tool contracts, SDKs, CLI and a real browser playground.",
              Icon: Workflow,
            },
            {
              href: "/agents",
              title: "Agent Hub",
              description:
                "Canonical schemas over local stdio MCP and remote Streamable HTTP MCP for AI agents.",
              Icon: Bot,
            },
            {
              href: "/workflows",
              title: "Workflow automation",
              description:
                "One verified reference workflow with local execution history; a visual builder is planned.",
              Icon: Workflow,
            },
          ].map(({ href, title, description, Icon }) => (
            <Link key={title} href={href} className="docs-card">
              <span className="docs-card-icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <h2>{title}</h2>
              <p>{description}</p>
              <span className="docs-card-link">
                Open <ArrowRight size={14} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="about-principles-heading">
        <SectionHeading
          id="about-principles-heading"
          eyebrow="Principles"
          title="What guides the product"
        />
        <div className="trust-grid">
          {principles.map(({ Icon, title, text }) => (
            <article className="trust-card" key={title}>
              <span className="trust-card-icon" aria-hidden="true">
                <Icon size={19} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="about-status-heading">
        <SectionHeading
          id="about-status-heading"
          eyebrow="Current state"
          title="What is real today — and what is not"
        />
        <div className="support-grid">
          <div className="panel panel-flat">
            <p className="eyebrow">Available now</p>
            <ul
              className="check-list"
              style={{ gridTemplateColumns: "1fr", marginTop: 14 }}
            >
              <li>12 validated tools across 7 live categories</li>
              <li>
                Local guest workspace with favorites, recents, saved results and
                local files
              </li>
              <li>
                Node/TS REST API Worker with D1 accounting, quotas and scoped
                API keys
              </li>
              <li>Local stdio and remote Streamable HTTP MCP servers</li>
              <li>
                TypeScript and Python SDK sources, CLI and a verified reference
                workflow
              </li>
              <li>Expo iOS and Android app with local SQLite workspace</li>
            </ul>
          </div>
          <div className="panel panel-flat">
            <p className="eyebrow">Not yet available</p>
            <ul
              className="check-list"
              style={{ gridTemplateColumns: "1fr", marginTop: 14 }}
            >
              <li>
                PDF, video, audio, games, quizzes, templates and career/wellness
                tools
              </li>
              <li>End-user accounts, cloud sync and notifications</li>
              <li>OAuth for remote MCP and self-service API key management</li>
              <li>Paid plans, live ads or commercial pricing</li>
              <li>A visual multi-step workflow editor</li>
              <li>Published mobile app store listings or npm/PyPI packages</li>
            </ul>
          </div>
        </div>
        <div style={{ marginTop: 16 }}>
          <Callout title="No invented company metrics" tone="neutral">
            This page intentionally shows only verifiable repository facts. It
            does not claim user counts, uptime, customers, funding, partnerships
            or testimonials that do not exist.
          </Callout>
        </div>
      </section>
      <AdSlot placement="article_end" pageType="article" contentLength={1500} />
    </div>
  );
}
