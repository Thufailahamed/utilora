import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  Smartphone,
  WifiOff,
} from "lucide-react";
import { AdSlot } from "@/components/ads/ad-slot";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
  SectionHeading,
} from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Mobile status & future plan",
  description:
    "ZappyKit is website-first. The responsive website and installable PWA are the current mobile experience; native iOS and Android development is deferred while existing Expo code is preserved.",
  alternates: { canonical: "/mobile" },
};

const features = [
  "Home, Explore, Search, Workspace and Profile tabs",
  "Recently used, favorites and editor’s pick tools",
  "Local SQLite favorites, recents, saved results and collections",
  "Native document picker for image inspection and SHA-256 hashing",
  "Native share sheet for results and SVG QR exports",
  "Theme follows system or can be set to light or dark",
  "Offline tool execution for bundled local tools",
  "No WebView wrapper for tool screens",
];

const status = [
  [
    "App source",
    "Preserved in apps/mobile; no new native features planned in current phases",
    "deferred",
  ],
  [
    "Native development",
    "Deferred until explicitly authorized under the website-first strategy",
    "deferred",
  ],
  [
    "iOS build",
    "Phase 1 simulator build and Maestro flows passed; not an active development target",
    "deferred",
  ],
  [
    "Android build",
    "Hermes export passed in Phase 1; physical-device run unverified",
    "deferred",
  ],
  [
    "App Store listing",
    "Not submitted or published; no store work planned now",
    "pending",
  ],
  [
    "Google Play listing",
    "Not submitted or published; no store work planned now",
    "pending",
  ],
] as const;

export default function MobilePage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Mobile" }]}
      />
      <PageHeader
        eyebrow="Website-first · Mobile"
        title="Use ZappyKit on your phone today through the responsive website."
        description="Native iOS and Android development is deferred until explicitly authorized. The existing Expo app source is preserved for the future, while the website is now the primary mobile experience."
        actions={
          <>
            <Badge tone="warning">Native development deferred</Badge>
            <Link href="/tools" className="button button-secondary">
              Use tools on the web
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </>
        }
      />

      <Callout title="Website-first development strategy" tone="warning">
        ZappyKit currently prioritizes the public website, backend, shared tool
        engines, developer APIs, MCP servers, developer portal and
        administrative dashboard. Native iOS and Android application development
        is deferred until explicitly authorized. Existing mobile code and shared
        cross-platform engines remain intact and are not being removed or
        redesigned.
      </Callout>

      <div className="home-app-panel" style={{ marginTop: 18 }}>
        <div>
          <p className="eyebrow">Current mobile experience</p>
          <h2>Responsive web first, installable as a PWA.</h2>
          <p>
            Every public website page works on phones, tablets and desktops:
            responsive navigation, touch-friendly controls, mobile-friendly file
            selection, local tool execution and an installable Progressive Web
            App manifest. Use the website now; the native app foundation is
            parked for a future phase.
          </p>
          <ul className="check-list">
            {[
              "Installable PWA manifest with shortcuts to tools, workspace and developers",
              "Offline cache for visited public pages and tool routes",
              "Local-first workspace stored in this browser",
              "All 12 published tools work on mobile browsers",
            ].map((item) => (
              <li key={item}>
                <Check size={16} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <div className="row">
            <Link href="/workspace" className="button button-primary">
              Open web workspace
            </Link>
            <Link href="/roadmap" className="button button-secondary">
              Read the roadmap
            </Link>
          </div>
        </div>
        <div className="phone-preview" aria-hidden="true">
          <div className="phone-screen">
            <div className="phone-status">
              <span>9:41</span>
              <span>ZappyKit</span>
            </div>
            <div className="phone-brand">✳ zappykit</div>
            <div className="phone-search">
              <span>Search tools</span>
            </div>
            <div className="phone-row">
              <span className="phone-row-icon">%</span>
              <div>
                <strong>Percentage calculator</strong>
                <span>Favorite · offline</span>
              </div>
            </div>
            <div className="phone-row">
              <span className="phone-row-icon">{"{}"}</span>
              <div>
                <strong>JSON formatter</strong>
                <span>Recent · offline</span>
              </div>
            </div>
            <div className="phone-row">
              <span className="phone-row-icon">QR</span>
              <div>
                <strong>QR code generator</strong>
                <span>Local export</span>
              </div>
            </div>
            <div className="phone-tabs">
              <span>Home</span>
              <span>Explore</span>
              <span>Search</span>
              <span>Workspace</span>
              <span>Profile</span>
            </div>
          </div>
        </div>
      </div>

      <section className="section" aria-labelledby="mobile-status-heading">
        <SectionHeading
          id="mobile-status-heading"
          eyebrow="Release status"
          title="No fake store badges or download links"
          description="Native development is deferred. The existing app source is preserved, and this page will only link to a store listing after a real, authorized release exists."
        />
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Status</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              {status.map(([item, detail, state]) => (
                <tr key={item}>
                  <td>
                    <strong>{item}</strong>
                  </td>
                  <td>{detail}</td>
                  <td>
                    <Badge tone={state === "pending" ? "outline" : "warning"}>
                      {state === "pending" ? (
                        <CircleAlert size={12} aria-hidden="true" />
                      ) : state === "deferred" ? (
                        <CircleAlert size={12} aria-hidden="true" />
                      ) : (
                        <CircleCheck size={12} aria-hidden="true" />
                      )}
                      {state === "deferred"
                        ? "Deferred"
                        : state === "pending"
                          ? "Pending"
                          : "Available"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 18 }}>
          <Callout title="Future mobile work" tone="neutral">
            When native development resumes, the preserved Expo app covers Home,
            Explore, Search, Workspace and Profile and uses the shared runtime
            and design tokens. Planned future work, required adapters and
            release prerequisites are documented in the repository’s
            FUTURE_MOBILE_DEVELOPMENT guide.
          </Callout>
        </div>
      </section>

      <section
        className="section"
        aria-labelledby="preserved-foundation-heading"
      >
        <SectionHeading
          id="preserved-foundation-heading"
          eyebrow="Preserved foundation"
          title="Existing native app capabilities, parked for later"
          description="These capabilities were built and verified in earlier phases. They are documented for continuity, not presented as an active release target."
        />
        <ul className="check-list">
          {features.map((feature) => (
            <li key={feature}>
              <Check size={16} aria-hidden="true" />
              {feature}
            </li>
          ))}
        </ul>
      </section>

      <section className="section" aria-labelledby="mobile-offline-heading">
        <div className="support-grid">
          <div className="panel panel-flat">
            <p className="eyebrow">
              <WifiOff
                size={13}
                style={{ display: "inline", marginRight: 6 }}
              />
              Offline access today
            </p>
            <h2 style={{ fontSize: 24, marginTop: 6 }}>
              The web app works without a connection after a visit
            </h2>
            <p className="muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
              The production website registers a service worker that caches
              visited public pages, subcategory pages, tools and static assets.
              Tool execution runs locally in the browser. Remote API calls, the
              API playground and remote MCP still require a connection and
              credentials.
            </p>
          </div>
          <div className="panel panel-flat">
            <p className="eyebrow">
              <Smartphone
                size={13}
                style={{ display: "inline", marginRight: 6 }}
              />
              Local data today
            </p>
            <h2 style={{ fontSize: 24, marginTop: 6 }}>
              Your browser keeps the workspace
            </h2>
            <p className="muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
              Favorites, recents, saved results, collections, local files and
              preferences are stored locally in your browser. There is no
              automatic cloud sync, and Settings lets you inspect or clear local
              data at any time.
            </p>
          </div>
        </div>
      </section>
      <AdSlot placement="article_end" pageType="article" contentLength={1500} />
    </div>
  );
}
