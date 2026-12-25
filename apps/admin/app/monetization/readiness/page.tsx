import type { Metadata } from "next";
import { productCategories, registry } from "@utilora/tool-registry";
import {
  approvalSummary,
  buildAdsenseApprovalChecklist,
  type ApprovalAuditFacts,
  type ApprovalChecklistItem,
} from "@utilora/product-infrastructure";
import { authorized, api } from "../../actions";
import {
  buildPublicationAudit,
  buildSeoAudit,
} from "../../../lib/registry-audit";
import type { AdminOverview, AdminProviders } from "../../../lib/monetization";

export const metadata: Metadata = { title: "AdSense approval readiness" };
export const dynamic = "force-dynamic";

const statusTone = (status: ApprovalChecklistItem["status"]) =>
  status === "satisfied"
    ? "badge-success"
    : status === "blocker"
      ? "badge-danger"
      : "badge-warning";

const statusLabel = (status: ApprovalChecklistItem["status"]) =>
  status === "satisfied"
    ? "Verified in repository"
    : status === "blocker"
      ? "Blocker"
      : "Manual verification";

const categoryLabels: Record<ApprovalChecklistItem["category"], string> = {
  content: "Content quality",
  "site-structure": "Site structure and navigation",
  "legal-privacy": "Legal and policies",
  consent: "Consent management",
  technical: "Technical and SEO",
  account: "AdSense account",
};

export default async function MonetizationReadinessPage() {
  if (!(await authorized())) return null;
  const [publication, seo] = [buildPublicationAudit(), buildSeoAudit()];
  let overview: AdminOverview | null = null;
  let providers: AdminProviders | null = null;
  let apiAvailable = true;
  try {
    [overview, providers] = await Promise.all([
      api<AdminOverview>("monetization/overview"),
      api<AdminProviders>("monetization/providers").catch(() => null),
    ]);
  } catch {
    apiAvailable = false;
  }
  const config = overview?.config;
  const adsenseRow =
    providers?.providers.find((item) => item.adapter.id === "adsense")?.row ??
    null;

  // Website source inventory facts (apps/web/lib/site-content.ts): 3 blog
  // posts and 6 help articles at the time of this audit. These remain explicit
  // source facts, not fabricated analytics.
  const facts: ApprovalAuditFacts = {
    publishedTools: registry.length,
    liveCategories: productCategories.filter((item) => item.published).length,
    blogPosts: 3,
    helpArticles: 6,
    seoErrors: seo.errorCount,
    publicationNotReady: publication.rows.filter(
      (row) => row.failedChecks.length > 0,
    ).length,
    hasAboutPage: true,
    hasContactPage: true,
    hasPrivacyPage: true,
    hasTermsPage: true,
    hasCookiePage: true,
    hasPrivacyChoicesPage: true,
    hasFaqPage: true,
    legalDraftReviewed: false,
    certifiedCmpConfigured: Boolean(
      config &&
      config.privacy.cmpProvider !== "utilora" &&
      config.privacy.cmpScriptUrl,
    ),
    consentModeConfigured: true,
    publisherConfigured: Boolean(config?.provider.publisherId),
    adsTxtRouteReady: Boolean(overview?.adsTxtReady),
    ownershipVerificationReady: false,
    accountApproved: adsenseRow?.status === "approved",
    manualLinkCrawlComplete: false,
    contentRightsReviewed: false,
    mobileQaComplete: false,
    adsEnabled: Boolean(config?.enabled && config.provider.enabled),
  };
  const checklist = buildAdsenseApprovalChecklist(facts);
  const summary = approvalSummary(checklist);
  const categories = Object.keys(
    categoryLabels,
  ) as ApprovalChecklistItem["category"][];

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>AdSense approval readiness</h1>
          <p>
            A transparent audit of repository readiness and a manual checklist
            based on current Google AdSense eligibility, Program Policies,
            Publisher Policies, ownership verification and consent requirements.
            Passing checks here does not guarantee AdSense approval.
          </p>
        </div>
        <span
          className={`badge ${apiAvailable ? "badge-success" : "badge-warning"}`}
        >
          {apiAvailable ? "Live config checked" : "Config unavailable"}
        </span>
      </div>

      <div className="callout callout-warning" style={{ marginBottom: 14 }}>
        <div>
          <strong>No approval guarantee.</strong> Google reviews the entire
          site, content, traffic sources, policies and account details. This
          checklist records what can be verified from the repository and marks
          legal, account, policy and production checks as manual. Review the
          official links before applying.
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>Checklist items</span>
          <strong>{summary.total}</strong>
          <small>Repository and operator checks</small>
        </div>
        <div className="stat-card">
          <span>Verified in repository</span>
          <strong>{summary.satisfied}</strong>
          <small>Deterministic repo facts only</small>
        </div>
        <div className="stat-card">
          <span>Manual verification</span>
          <strong>{summary.manual}</strong>
          <small>Legal, account, production or policy checks</small>
        </div>
        <div className="stat-card">
          <span>Current blockers</span>
          <strong>{summary.blockers}</strong>
          <small>Repository facts missing before review</small>
        </div>
      </div>

      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head">
          <div>
            <h2>Automated audit snapshot</h2>
            <p>
              Real facts read from the canonical registry, admin audits and
              runtime configuration.
            </p>
          </div>
        </div>
        <dl className="kv">
          <dt>Registry</dt>
          <dd>
            {facts.publishedTools} published tools across {facts.liveCategories}{" "}
            live categories; {facts.publicationNotReady} publication invariant
            failures; {facts.seoErrors} SEO audit errors.
          </dd>
          <dt>Content inventory</dt>
          <dd>
            Every published tool page includes how-to steps, input/output
            explanations, examples, FAQ, limitations and privacy notes; source
            also includes {facts.blogPosts} blog posts and {facts.helpArticles}{" "}
            help articles, plus about, contact, FAQ, legal and privacy choices
            pages.
          </dd>
          <dt>Consent</dt>
          <dd>
            Consent Mode v2 defaults denied before scripts; certified CMP
            configured:{" "}
            {facts.certifiedCmpConfigured
              ? "yes"
              : "no (manual requirement in EEA/UK/CH)"}
            .
          </dd>
          <dt>Publisher and ads.txt</dt>
          <dd>
            Publisher configured: {facts.publisherConfigured ? "yes" : "no"};
            /ads.txt ready: {facts.adsTxtRouteReady ? "yes" : "no"}; advertising
            enabled: {facts.adsEnabled ? "yes" : "no"}.
          </dd>
          <dt>Legal drafts</dt>
          <dd>
            Privacy, terms and cookie pages are clearly marked drafts and
            require legal review before production.
          </dd>
        </dl>
      </section>

      {categories.map((category) => (
        <section className="panel" style={{ marginTop: 16 }} key={category}>
          <div className="panel-head">
            <div>
              <h2>{categoryLabels[category]}</h2>
              <p>
                {checklist.filter((item) => item.category === category).length}{" "}
                checklist item(s)
              </p>
            </div>
          </div>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label={`${categoryLabels[category]} checklist`}
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Check</th>
                  <th>Status</th>
                  <th>Evidence / requirement</th>
                  <th>Required action</th>
                  <th>Official reference</th>
                </tr>
              </thead>
              <tbody>
                {checklist
                  .filter((item) => item.category === category)
                  .map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.title}</strong>
                      </td>
                      <td>
                        <span className={`badge ${statusTone(item.status)}`}>
                          {statusLabel(item.status)}
                        </span>
                      </td>
                      <td>
                        <div>{item.requirement}</div>
                        <div
                          style={{
                            marginTop: 4,
                            color: "var(--muted)",
                            fontSize: 12.5,
                          }}
                        >
                          {item.evidence}
                        </div>
                      </td>
                      <td>{item.requiredAction}</td>
                      <td>
                        <a
                          href={item.officialReference}
                          target="_blank"
                          rel="noreferrer"
                          style={{ textDecoration: "underline" }}
                        >
                          Official help
                        </a>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}
