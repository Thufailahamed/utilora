import type { Metadata } from "next";
import { AdminShell } from "../components/admin-shell";
import { buildSeoAudit } from "../../lib/registry-audit";
import seoAuditRaw from "../../data/seo-audit-results.json";

type SeoAuditData = {
  generatedAt: string;
  baseUrl: string;
  pagesCrawled: number;
  sitemapFiles: number;
  sitemapUrls: number;
  statusCounts: Record<string, number>;
  issueCounts: Record<string, number>;
  issues: { url: string; type: string; detail: string }[];
  integrations: Record<string, string>;
};
const seoAudit = seoAuditRaw as unknown as SeoAuditData;

export const metadata: Metadata = { title: "SEO audit" };

export default function SeoAuditPage() {
  const audit = buildSeoAudit();
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Content</p>
          <h1>SEO metadata audit</h1>
          <p>
            Computed live from the canonical registry for every indexable tool,
            live category, populated subcategory and editorial collection page.
            No Search Console property or production crawl is configured, so
            this audit checks only repository-controlled metadata.
          </p>
        </div>
        <span
          className={`badge badge-${audit.errorCount === 0 ? "success" : "warning"}`}
        >
          {audit.errorCount === 0
            ? "No metadata errors"
            : `${audit.errorCount} errors`}
        </span>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>Indexable routes audited</span>
          <strong>{audit.entries.length}</strong>
          <small>
            {audit.totals.tool} tools · {audit.totals.category} categories ·{" "}
            {audit.totals.subcategory} subcategories · {audit.totals.collection}{" "}
            collections
          </small>
        </div>
        <div className="stat-card">
          <span>Metadata errors</span>
          <strong>{audit.errorCount}</strong>
          <small>Duplicate, missing or over-long titles/descriptions</small>
        </div>
        <div className="stat-card">
          <span>Optimization suggestions</span>
          <strong>{audit.improveCount}</strong>
          <small>Short descriptions or titles worth expanding</small>
        </div>
        <div className="stat-card">
          <span>Length targets</span>
          <strong>
            {audit.ranges.title[0]}–{audit.ranges.title[1]}
          </strong>
          <small>
            Title chars; description target {audit.ranges.description[0]}–
            {audit.ranges.description[1]} chars
          </small>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Production crawl, sitemaps and search integrations</h2>
            <p>
              Local production-build crawl from{" "}
              <code>scripts/phase14-seo-audit.mjs</code>. External Search
              Console, Bing and analytics metrics are only shown as actual
              numbers when those integrations are configured.
            </p>
          </div>
          <span
            className={`badge ${
              Object.keys(seoAudit.issueCounts).length === 0
                ? "badge-success"
                : "badge-warning"
            }`}
          >
            {seoAudit.pagesCrawled} pages crawled
          </span>
        </div>
        <div className="stat-grid">
          <div className="stat-card">
            <span>Sitemap files / URLs</span>
            <strong>
              {seoAudit.sitemapFiles} / {seoAudit.sitemapUrls}
            </strong>
            <small>
              Index at /sitemap.xml → category, blog, agent and developer
              sitemaps
            </small>
          </div>
          <div className="stat-card">
            <span>HTTP 200 pages</span>
            <strong>{seoAudit.statusCounts["200"] ?? 0}</strong>
            <small>{seoAudit.pagesCrawled} pages crawled</small>
          </div>
          <div className="stat-card">
            <span>Crawl issues</span>
            <strong>
              {Object.values(seoAudit.issueCounts).reduce(
                (sum, count) => sum + (count ?? 0),
                0,
              )}
            </strong>
            <small>
              {Object.entries(seoAudit.issueCounts)
                .map(([type, count]) => `${type}: ${count}`)
                .join(" · ") || "No crawl issues"}
            </small>
          </div>
          <div className="stat-card">
            <span>Last crawl</span>
            <strong>{seoAudit.generatedAt.slice(0, 10)}</strong>
            <small>{seoAudit.baseUrl}</small>
          </div>
        </div>
        <dl className="kv" style={{ marginTop: 16 }}>
          <dt>Google Search Console</dt>
          <dd>
            {seoAudit.integrations.searchConsole} — impressions, clicks, queries
            and indexation unavailable.
          </dd>
          <dt>Site verification</dt>
          <dd>
            {seoAudit.integrations.googleSiteVerification} ·{" "}
            {seoAudit.integrations.bingSiteVerification}
          </dd>
          <dt>IndexNow</dt>
          <dd>{seoAudit.integrations.indexNow}</dd>
          <dt>Analytics</dt>
          <dd>
            {seoAudit.integrations.googleAnalytics} ·{" "}
            {seoAudit.integrations.cloudflareWebAnalytics}
          </dd>
        </dl>
        {seoAudit.issues.length > 0 && (
          <div
            className="table-wrap"
            style={{ marginTop: 14 }}
            tabIndex={0}
            role="region"
            aria-label="Scrollable crawl issues"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>URL</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {seoAudit.issues.slice(0, 40).map((issue, index) => (
                  <tr key={`${issue.url}-${issue.type}-${index}`}>
                    <td>
                      <code>{issue.type}</code>
                    </td>
                    <td>
                      <code>{issue.url}</code>
                    </td>
                    <td>{issue.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {audit.errors.length > 0 && (
        <div className="callout callout-warning">
          <div>
            <strong>Metadata errors need attention.</strong>
            <ul style={{ marginTop: 8, paddingLeft: 18 }}>
              {audit.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {audit.errors.length === 0 && audit.suggestions.length > 0 && (
        <div className="callout">
          <div>
            <strong>
              No errors. {audit.suggestions.length} description suggestions.
            </strong>{" "}
            Short descriptions are still unique and valid; expanding them is
            optional and improves search snippets. Tools with short descriptions
            are listed below with an “Improve” status.
          </div>
        </div>
      )}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Indexable metadata by route</h2>
            <p>
              Titles include the root “| Utilora” template. Unpublished
              categories, search, workspace, auth and account routes are
              intentionally excluded because they are noindex.
            </p>
          </div>
          <span className="badge badge-neutral">
            {audit.entries.length} routes
          </span>
        </div>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Route</th>
                <th>Type</th>
                <th>Title</th>
                <th>Title chars</th>
                <th>Description chars</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {audit.entries.map((entry) => (
                <tr key={`${entry.kind}-${entry.path}`}>
                  <td>
                    <code>{entry.path}</code>
                    <br />
                    <span style={{ color: "var(--muted)", fontSize: 12 }}>
                      {entry.label}
                    </span>
                  </td>
                  <td>{entry.kind}</td>
                  <td>{entry.title}</td>
                  <td>{entry.titleLength}</td>
                  <td>{entry.descriptionLength}</td>
                  <td>
                    <span
                      className={`badge ${
                        entry.status === "ok"
                          ? "badge-success"
                          : entry.status === "improve"
                            ? "badge-neutral"
                            : "badge-danger"
                      }`}
                    >
                      {entry.status === "ok"
                        ? "OK"
                        : entry.status === "improve"
                          ? "Improve"
                          : "Error"}
                    </span>
                    {entry.suggestions.length > 0 && (
                      <div
                        style={{
                          marginTop: 4,
                          color: "var(--muted)",
                          fontSize: 11.5,
                          lineHeight: 1.4,
                        }}
                      >
                        {entry.suggestions.join(" ")}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>What is already wired in the website</h2>
            <p>Repository-controlled SEO foundations from the web app.</p>
          </div>
        </div>
        <ul style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          {[
            "Root metadata template “%s | Utilora”, Open Graph/Twitter metadata with a real 1200×630 og-default.png, Organization JSON-LD and metadataBase from NEXT_PUBLIC_SITE_URL.",
            "Per-page canonical URLs for tools, live categories, subcategories, collections, help articles, blog posts and key company pages.",
            "BreadcrumbList, WebApplication, FAQPage, CollectionPage, ItemList and Article JSON-LD emitted from server components.",
            "Sitemap index at /sitemap.xml with child sitemaps for core pages, category-specific tools, blog/help, Agent Hub and developer docs; canonical indexable URLs only.",
            "robots.ts disallows private/auth/account/workspace/search and developer account routes; unpublished categories emit noindex.",
          ].map((note) => (
            <li
              key={note}
              style={{
                display: "grid",
                gridTemplateColumns: "8px minmax(0, 1fr)",
                gap: 10,
                color: "var(--muted)",
                fontSize: 13.5,
                lineHeight: 1.55,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 7,
                  height: 7,
                  marginTop: 7,
                  borderRadius: "50%",
                  background: "var(--accent)",
                  boxShadow: "0 0 0 1px var(--line-strong)",
                }}
              />
              <span>{note}</span>
            </li>
          ))}
        </ul>
        <div className="callout" style={{ marginTop: 14 }}>
          <div>
            Production Search Console/Bing verification, crawl monitoring and
            ranking data require an authorized deployment and are not fabricated
            here.
          </div>
        </div>
      </section>
    </AdminShell>
  );
}
