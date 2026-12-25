import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "../components/admin-shell";
import { api, authorized } from "../actions";
import {
  syncTemplateSourcesAction,
  transitionTemplateCandidateAction,
  queueTemplateImportAction,
  takedownTemplateCandidateAction,
  updateTemplateCandidateMetadataAction,
} from "../actions";
import { collectionManifest } from "@utilora/template-acquisition/collection";

export const metadata: Metadata = { title: "Template acquisition" };
export const dynamic = "force-dynamic";

type Candidate = (typeof collectionManifest.candidates)[number];
type Source = (typeof collectionManifest.sources)[number];
type LiveSource = {
  id: string;
  name: string;
  status: string;
  verification_date: string;
  last_checked_at: number | null;
};
type LiveJob = {
  id: string;
  candidate_id: string;
  state: string;
  stage: string | null;
  attempts: number;
  error_code: string | null;
  error_message: string | null;
  created_at: number;
  started_at: number | null;
  finished_at: number | null;
};
type LiveStorage = {
  sources: number;
  candidatesByLifecycle: { lifecycle: string; count: number }[];
  jobsByState: { state: string; count: number }[];
  r2Configured: boolean;
  queueConfigured: boolean;
  storage: { objects: number; bytes: number; truncated: boolean } | null;
  boundary?: string;
  message?: string;
};

const PAGE_SIZE = 24;
const STATE_TONE: Record<string, string> = {
  published: "success",
  approved_for_publication: "accent",
  approved_for_import: "accent",
  converted: "accent",
  quality_review: "warning",
  license_review: "warning",
  quarantined: "warning",
  rejected: "danger",
  takedown: "danger",
  discovered: "neutral",
  downloaded: "neutral",
};
const SOURCE_TONE: Record<string, string> = {
  approved: "success",
  "research-only": "warning",
  rejected: "danger",
  deprecated: "neutral",
};
const QUICK_TRANSITIONS: Record<string, string[]> = {
  discovered: ["license_review", "rejected"],
  license_review: ["approved_for_import", "rejected", "quarantined"],
  approved_for_import: ["downloaded", "rejected", "quarantined"],
  downloaded: ["converted", "rejected", "quarantined"],
  converted: ["quality_review", "rejected", "quarantined"],
  quality_review: ["approved_for_publication", "rejected", "quarantined"],
  approved_for_publication: ["published", "rejected"],
  published: [],
  rejected: ["license_review"],
  quarantined: ["license_review", "rejected"],
  takedown: [],
};
const TRANSITION_LABEL: Record<string, string> = {
  license_review: "Send to license review",
  approved_for_import: "Approve for import",
  downloaded: "Mark downloaded",
  converted: "Mark converted",
  quality_review: "Send to quality review",
  approved_for_publication: "Approve for publication",
  published: "Publish",
  rejected: "Reject",
  quarantined: "Quarantine",
};

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KiB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MiB`;
}
function formatWhen(value: number | string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toISOString().slice(0, 16).replace("T", " ") + " UTC";
}
function candidateSlug(candidate: Candidate) {
  return (
    candidate.metadata?.designId ??
    candidate.designId ??
    candidate.id.replace(/^cand-/, "")
  );
}
function displayTitle(candidate: Candidate) {
  return candidate.metadata?.title ?? candidate.title;
}
function filterHref(params: {
  state?: string;
  source?: string;
  q?: string;
  page?: number;
}) {
  const query = new URLSearchParams();
  if (params.state) query.set("state", params.state);
  if (params.source) query.set("source", params.source);
  if (params.q) query.set("q", params.q);
  if (params.page && params.page > 1) query.set("page", String(params.page));
  const value = query.toString();
  return "/template-acquisition" + (value ? `?${value}` : "");
}

function StatCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string | number;
  note: string;
}) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function SourceSection({
  sources,
  liveSources,
}: {
  sources: Source[];
  liveSources: Map<string, LiveSource>;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Source registry</h2>
          <p>
            Canonical research and acquisition ledger from{" "}
            <code>packages/template-acquisition/sources.ts</code>. Approved
            means a source may be scanned under its stated policy; every file
            still requires per-file license, author and asset verification
            before import.
          </p>
        </div>
        <div className="admin-topbar-actions">
          <span className="badge badge-success">
            {sources.filter((source) => source.status === "approved").length}{" "}
            approved
          </span>
          <form action={syncTemplateSourcesAction}>
            <button
              className="button button-secondary button-small"
              type="submit"
            >
              Sync registry to D1
            </button>
          </form>
        </div>
      </div>
      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Scrollable template source registry table"
      >
        <table className="data-table">
          <thead>
            <tr>
              <th>Source</th>
              <th>Status</th>
              <th>Region / languages</th>
              <th>Methods &amp; limits</th>
              <th>License policy &amp; restrictions</th>
              <th>Terms &amp; verification</th>
              <th>D1 last check</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((source) => {
              const live = liveSources.get(source.id);
              return (
                <tr key={source.id}>
                  <td>
                    <strong>{source.name}</strong>
                    <br />
                    <code>{source.id}</code>
                    <br />
                    <a
                      href={source.homepage}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: "underline" }}
                    >
                      Homepage
                    </a>
                  </td>
                  <td>
                    <span
                      className={`badge badge-${SOURCE_TONE[source.status] ?? "neutral"}`}
                    >
                      {source.status}
                    </span>
                    <br />
                    <small>{source.reason}</small>
                  </td>
                  <td>
                    {source.region}
                    <br />
                    <small>{source.languages.join(", ")}</small>
                  </td>
                  <td>
                    <small>
                      <strong>Methods:</strong>{" "}
                      {source.methods.join(", ") || "none"}
                      <br />
                      <strong>Rate:</strong> {source.rateLimit}
                      <br />
                      <strong>Robots:</strong> {source.robotsPolicy}
                    </small>
                  </td>
                  <td style={{ maxWidth: 320 }}>
                    <small>{source.licensePolicy}</small>
                    <details style={{ marginTop: 6 }}>
                      <summary
                        style={{
                          minHeight: 44,
                          lineHeight: "44px",
                          cursor: "pointer",
                          fontWeight: 600,
                        }}
                      >
                        Rights and asset rules
                      </summary>
                      <small>
                        Commercial: {source.commercialUse} · Modification:{" "}
                        {source.modification} · Redistribution:{" "}
                        {source.redistribution} · Competing use:{" "}
                        {source.competingUse}
                        <br />
                        <strong>Embedded assets:</strong>{" "}
                        {source.embeddedAssetPolicy}
                      </small>
                    </details>
                  </td>
                  <td>
                    <a
                      href={source.termsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: "underline" }}
                    >
                      Terms / license reference
                    </a>
                    <br />
                    <small>Verified {source.verificationDate}</small>
                    {source.notes.length > 0 && (
                      <details style={{ marginTop: 4 }}>
                        <summary
                          style={{
                            minHeight: 44,
                            lineHeight: "44px",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          Research notes ({source.notes.length})
                        </summary>
                        <ul
                          style={{ paddingLeft: 18, display: "grid", gap: 6 }}
                        >
                          {source.notes.map((note) => (
                            <li key={note}>
                              <small>{note}</small>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </td>
                  <td>
                    {live ? (
                      <small>
                        {live.last_checked_at
                          ? formatWhen(live.last_checked_at)
                          : "Not checked yet"}
                      </small>
                    ) : (
                      <small>Sync registry to D1 to enable checks</small>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CandidateActions({ candidate }: { candidate: Candidate }) {
  const nextStates = QUICK_TRANSITIONS[candidate.lifecycle] ?? [];
  const metadata = candidate.metadata;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {nextStates.length > 0 && (
        <form
          action={transitionTemplateCandidateAction}
          style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
        >
          <input type="hidden" name="id" value={candidate.id} />
          <input
            type="hidden"
            name="reason"
            value="Operator action from template acquisition dashboard"
          />
          {nextStates.map((to) => (
            <button
              key={to}
              className={`button button-small ${to === "published" || to === "approved_for_publication" ? "button-primary" : "button-secondary"}`}
              type="submit"
              name="to"
              value={to}
              style={{ minHeight: 44 }}
            >
              {TRANSITION_LABEL[to] ?? to}
            </button>
          ))}
        </form>
      )}
      {candidate.lifecycle !== "takedown" && (
        <form
          action={queueTemplateImportAction}
          style={{
            display: "flex",
            gap: 6,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <input type="hidden" name="id" value={candidate.id} />
          <button
            className="button button-secondary button-small"
            type="submit"
            style={{ minHeight: 44 }}
          >
            Queue import / conversion job
          </button>
          <small>
            Request a bounded isolated-worker job. Heavy conversion never runs
            in a Worker.
          </small>
        </form>
      )}
      <details>
        <summary
          style={{
            minHeight: 44,
            lineHeight: "44px",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          Manual metadata &amp; attribution edit
        </summary>
        <form
          action={updateTemplateCandidateMetadataAction}
          style={{ display: "grid", gap: 8, maxWidth: 540 }}
        >
          <input type="hidden" name="id" value={candidate.id} />
          <label>
            Original author
            <input
              name="author"
              defaultValue={metadata?.originalAuthor ?? candidate.author ?? ""}
              maxLength={160}
              style={{
                display: "block",
                width: "100%",
                minHeight: 44,
                marginTop: 4,
              }}
            />
          </label>
          <label>
            Attribution text
            <textarea
              name="attribution"
              defaultValue={metadata?.attribution?.text ?? ""}
              rows={3}
              maxLength={800}
              style={{ display: "block", width: "100%", marginTop: 4 }}
            />
          </label>
          <label>
            License identifier
            <input
              name="license"
              defaultValue={candidate.license}
              maxLength={40}
              style={{
                display: "block",
                width: "100%",
                minHeight: 44,
                marginTop: 4,
              }}
            />
          </label>
          <label>
            License URL
            <input
              name="licenseUrl"
              type="url"
              defaultValue={candidate.licenseUrl ?? ""}
              maxLength={300}
              style={{
                display: "block",
                width: "100%",
                minHeight: 44,
                marginTop: 4,
              }}
            />
          </label>
          <small>
            Changing the license or license URL requires re-entering license
            review in D1.
          </small>
          <button
            className="button button-secondary button-small"
            type="submit"
            style={{ minHeight: 44 }}
          >
            Save metadata to D1
          </button>
        </form>
      </details>
      {candidate.lifecycle !== "takedown" && (
        <details>
          <summary
            style={{
              minHeight: 44,
              lineHeight: "44px",
              cursor: "pointer",
              fontWeight: 600,
              color: "var(--danger, #b42318)",
            }}
          >
            Takedown / licence concern
          </summary>
          <form
            action={takedownTemplateCandidateAction}
            style={{ display: "grid", gap: 8 }}
          >
            <input type="hidden" name="id" value={candidate.id} />
            <label>
              Takedown reason (required)
              <textarea
                name="reason"
                required
                minLength={3}
                maxLength={800}
                rows={2}
                style={{ display: "block", width: "100%", marginTop: 4 }}
                placeholder="Rights holder request, licence conflict or ownership concern"
              />
            </label>
            <small>
              Records an audited takedown in D1 and removes configured R2
              objects. Static website removal requires rebuilding the reviewed
              registry (see the takedown script).
            </small>
            <button
              className="button button-secondary button-small"
              type="submit"
              style={{ minHeight: 44 }}
            >
              Takedown
            </button>
          </form>
        </details>
      )}
    </div>
  );
}

function CandidateCard({ candidate }: { candidate: Candidate }) {
  const metadata = candidate.metadata;
  const slug = candidateSlug(candidate);
  const published = candidate.lifecycle === "published";
  return (
    <article className="panel" style={{ padding: 16 }}>
      <div
        style={{
          display: "flex",
          gap: 12,
          justifyContent: "space-between",
          flexWrap: "wrap",
          alignItems: "flex-start",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: 17 }}>
            {displayTitle(candidate)}{" "}
            <span
              className={`badge badge-${STATE_TONE[candidate.lifecycle] ?? "neutral"}`}
            >
              {candidate.lifecycle}
            </span>
          </h3>
          <p style={{ margin: "6px 0", fontSize: 12.5 }}>
            <code>{candidate.id}</code>
            {metadata && (
              <>
                {" "}
                · {metadata.category} / {metadata.subcategory} ·{" "}
                {metadata.style} · {metadata.width}×{metadata.height} ·{" "}
                {metadata.pageCount} page(s) · {metadata.language}
              </>
            )}
          </p>
          <p style={{ margin: "4px 0", fontSize: 12.5 }}>
            Source: <strong>{candidate.sourceId}</strong> · License:{" "}
            <strong>{candidate.license}</strong> · Author:{" "}
            <strong>{candidate.author || "not verified"}</strong> · Format:{" "}
            <code>{candidate.format}</code>
            {metadata && (
              <>
                {" "}
                · Quality: <strong>{metadata.qualityScore}/100</strong> (
                {metadata.quality.grade})
              </>
            )}
          </p>
          {(candidate.statusReason ||
            candidate.rejectionReason ||
            candidate.error) && (
            <p
              style={{ margin: "6px 0", fontSize: 12.5, color: "var(--muted)" }}
            >
              {candidate.statusReason ??
                candidate.rejectionReason ??
                candidate.error}
            </p>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a
            className="button button-secondary button-small"
            href={candidate.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Original source
          </a>
        </div>
      </div>
      <details style={{ marginTop: 10 }}>
        <summary
          style={{
            minHeight: 44,
            lineHeight: "44px",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          Preview, license evidence, limitations &amp; actions
        </summary>
        <div style={{ display: "grid", gap: 12 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 260px) minmax(0, 1fr)",
              gap: 16,
            }}
          >
            <div>
              {published ? (
                <img
                  src={`/templates-previews/${slug}.svg`}
                  alt={`Generated preview of ${displayTitle(candidate)}`}
                  loading="lazy"
                  style={{
                    display: "block",
                    maxWidth: "100%",
                    maxHeight: 340,
                    height: "auto",
                    background: "#fff",
                    border: "1px solid var(--line)",
                    borderRadius: 8,
                    padding: 8,
                  }}
                />
              ) : (
                <div
                  style={{
                    border: "1px dashed var(--line-strong)",
                    borderRadius: 8,
                    padding: 14,
                    fontSize: 12.5,
                    color: "var(--muted)",
                  }}
                >
                  No public preview is generated for unpublished candidates.
                  Conversion metadata and evidence remain inspectable here; a
                  local preview artifact is produced by the pipeline before
                  publication review.
                </div>
              )}
              <small>
                {published
                  ? `Preview rendered from the published converted Utilora definition (${slug}).`
                  : "Preview withheld until publication."}
              </small>
            </div>
            <div style={{ display: "grid", gap: 8, fontSize: 12.5 }}>
              {metadata && (
                <>
                  <div>
                    <strong>Description:</strong> {metadata.description}
                  </div>
                  <div>
                    <strong>Attribution:</strong> {metadata.attribution.text}
                  </div>
                  <div>
                    <strong>Editable elements:</strong>{" "}
                    {metadata.editableFeatures.join(", ") || "none"}
                  </div>
                  <div>
                    <strong>Collections:</strong>{" "}
                    {metadata.collections.join(", ") || "—"}
                  </div>
                  <div>
                    <strong>Tags:</strong> {metadata.tags.join(", ")}
                  </div>
                  <details>
                    <summary
                      style={{
                        cursor: "pointer",
                        minHeight: 44,
                        lineHeight: "44px",
                        fontWeight: 600,
                      }}
                    >
                      Conversion limitations (
                      {metadata.conversionLimitations.length})
                    </summary>
                    <ul style={{ paddingLeft: 18, display: "grid", gap: 5 }}>
                      {metadata.conversionLimitations.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </details>
                </>
              )}
              <details>
                <summary
                  style={{
                    cursor: "pointer",
                    minHeight: 44,
                    lineHeight: "44px",
                    fontWeight: 600,
                  }}
                >
                  License evidence &amp; import history
                </summary>
                <div style={{ display: "grid", gap: 5 }}>
                  <div>
                    <strong>Source:</strong>{" "}
                    <a
                      href={candidate.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: "underline" }}
                    >
                      {candidate.sourceUrl}
                    </a>
                  </div>
                  <div>
                    <strong>File:</strong>{" "}
                    <a
                      href={candidate.sourceFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: "underline" }}
                    >
                      {candidate.sourceFileUrl}
                    </a>
                  </div>
                  <div>
                    <strong>License field:</strong>{" "}
                    {candidate.licenseEvidence.sourceField} ={" "}
                    {candidate.licenseEvidence.sourceValue}
                  </div>
                  <div>
                    <strong>Verified:</strong>{" "}
                    {candidate.licenseEvidence.verifiedAt} · URL:{" "}
                    {candidate.licenseEvidence.licenseUrl ?? "—"}
                  </div>
                  <div>
                    <strong>Author evidence:</strong>{" "}
                    {candidate.authorEvidence || "—"}
                  </div>
                  <div>
                    <strong>Conflicts:</strong>{" "}
                    {candidate.licenseEvidence.conflicts.length
                      ? candidate.licenseEvidence.conflicts.join(" ")
                      : "None detected"}
                  </div>
                  {candidate.licenseEvidence.embeddedLicenseNotices.length >
                    0 && (
                    <details>
                      <summary style={{ cursor: "pointer" }}>
                        Embedded license notices (
                        {
                          candidate.licenseEvidence.embeddedLicenseNotices
                            .length
                        }
                        )
                      </summary>
                      <ul style={{ paddingLeft: 18 }}>
                        {candidate.licenseEvidence.embeddedLicenseNotices.map(
                          (notice) => (
                            <li key={notice}>{notice}</li>
                          ),
                        )}
                      </ul>
                    </details>
                  )}
                  {metadata && metadata.quality.flags.length > 0 && (
                    <div>
                      <strong>Quality flags:</strong>{" "}
                      {metadata.quality.flags.join(", ")}
                    </div>
                  )}
                </div>
              </details>
              {metadata && (
                <div>
                  <strong>Source files:</strong>{" "}
                  <code>
                    {metadata.storedSourcePath ?? "not stored (not published)"}
                  </code>
                </div>
              )}
            </div>
          </div>
          <CandidateActions candidate={candidate} />
        </div>
      </details>
    </article>
  );
}

export default async function TemplateAcquisitionPage({
  searchParams,
}: {
  searchParams: Promise<{
    state?: string;
    source?: string;
    q?: string;
    page?: string;
  }>;
}) {
  if (!(await authorized()))
    return (
      <AdminShell>
        <div />
      </AdminShell>
    );
  const params = await searchParams;
  const manifest = collectionManifest;
  const candidates = manifest.candidates as Candidate[];
  const sources = manifest.sources as Source[];
  const stateFilter =
    params.state && STATE_TONE[params.state] ? params.state : "";
  const sourceFilter =
    params.source && sources.some((source) => source.id === params.source)
      ? params.source
      : "";
  const query = (params.q ?? "").trim().toLowerCase().slice(0, 120);
  const pageNumber = Math.max(
    1,
    Math.min(999, Number(params.page ?? "1") || 1),
  );
  const filtered = candidates.filter((candidate) => {
    if (stateFilter && candidate.lifecycle !== stateFilter) return false;
    if (sourceFilter && candidate.sourceId !== sourceFilter) return false;
    if (query) {
      const haystack = [
        candidate.id,
        candidate.title,
        candidate.sourceTitle ?? "",
        candidate.author,
        candidate.license,
        candidate.metadata?.title,
        candidate.metadata?.description,
        candidate.metadata?.category,
        candidate.metadata?.subcategory,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(pageNumber, pageCount);
  const visible = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  let live: {
    sources: LiveSource[];
    jobs: LiveJob[];
    storage: LiveStorage;
  } | null = null;
  try {
    const [liveSources, jobs, storage] = await Promise.all([
      api<LiveSource[]>("templates/sources"),
      api<LiveJob[]>("templates/import-jobs"),
      api<LiveStorage>("templates/storage"),
    ]);
    live = { sources: liveSources, jobs, storage };
  } catch {
    live = null;
  }
  const liveSources = new Map(
    (live?.sources ?? []).map((source) => [source.id, source]),
  );

  const summary = manifest.summary;
  const reasonCounts = new Map<string, number>();
  for (const candidate of candidates) {
    if (!["rejected", "quarantined"].includes(candidate.lifecycle)) continue;
    const raw = (
      candidate.statusReason ??
      candidate.rejectionReason ??
      "Unknown reason"
    )
      .replace(/^Source metadata declares [^,]+,\s*/i, "License conflict: ")
      .slice(0, 150);
    reasonCounts.set(raw, (reasonCounts.get(raw) ?? 0) + 1);
  }
  const topReasons = [...reasonCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const stateCounts = new Map<string, number>();
  for (const candidate of candidates)
    stateCounts.set(
      candidate.lifecycle,
      (stateCounts.get(candidate.lifecycle) ?? 0) + 1,
    );
  const originals = manifest.originalTemplates;
  const publishedImported = summary.importedPublishedTemplates ?? 92;

  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Content · Phase 15.1</p>
          <h1>Template acquisition</h1>
          <p>
            Operator control room for template source discovery, license review,
            conversion, quality gates, import jobs and publication lifecycle.
            Static registry data comes from the reviewed collection manifest;
            queue actions and audit history use the protected API and D1.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span className="badge badge-success">
            {summary.publishedTemplates} published templates
          </span>
          <span className="badge badge-accent">target {manifest.target}+</span>
        </div>
      </div>

      {!live && (
        <div className="callout callout-warning">
          <div>
            <strong>Live D1/queue API unavailable.</strong> The reviewed
            manifest below is still complete and honest, but source sync, import
            jobs, live storage usage and audited lifecycle actions could not be
            loaded from the configured API. Check <code>UTILORA_API_URL</code>{" "}
            and <code>ADMIN_ACCESS_TOKEN</code>.
          </div>
        </div>
      )}
      {live && live.storage.boundary === "STORAGE_NOT_CONFIGURED" && (
        <div className="callout callout-warning">
          <div>
            <strong>
              R2 template storage is not configured in this environment.
            </strong>{" "}
            {live.storage.message} Public previews are served as static site
            assets; heavy conversion remains in the local/isolated pipeline,
            never in the Worker.
          </div>
        </div>
      )}

      <div className="stat-grid">
        <StatCard
          label="Sources researched"
          value={summary.sourcesDiscovered}
          note={`${summary.sourcesApproved} approved · ${summary.sourcesRejected} rejected`}
        />
        <StatCard
          label="Templates discovered"
          value={summary.templatesDiscovered}
          note="Directory listings, reviewed packages and repositories"
        />
        <StatCard
          label="Downloaded"
          value={summary.templatesDownloaded}
          note="Size-capped, signature-checked source files"
        />
        <StatCard
          label="Imported / converted"
          value={summary.templatesImported}
          note="Converted into validated Utilora definitions"
        />
        <StatCard
          label="Published imported"
          value={publishedImported}
          note="Staged at approved_for_publication, then explicitly approved"
        />
        <StatCard
          label="Original templates"
          value={summary.originalTemplates}
          note="Authored with the shared template engine"
        />
        <StatCard
          label="Fully editable"
          value={summary.fullyEditableTemplates}
          note="All published templates contain editable text and shapes"
        />
        <StatCard
          label="Quarantined"
          value={summary.quarantined}
          note={`${summary.licenseConflicts} conflict notices · ${summary.missingAuthor} missing-author`}
        />
        <StatCard
          label="Duplicates removed"
          value={summary.duplicatesRemoved}
          note="File, normalized-content, layout and perceptual checks"
        />
        <StatCard
          label="Conversion failures"
          value={summary.conversionFailures}
          note="Corrupted, macro-bearing or unsupported details rejected"
        />
        <StatCard
          label="Source storage"
          value={formatBytes(summary.storage.sourceBytes)}
          note={`${summary.storage.previewCount} published previews: ${formatBytes(summary.storage.previewBytes)}`}
        />
        <StatCard
          label="Total measured storage"
          value={formatBytes(summary.storage.totalBytes)}
          note="Stored licensed source files + published previews"
        />
      </div>

      <div className="callout">
        <div>
          <strong>Publication lifecycle.</strong> Discovered → License Review →
          Approved for Import → Downloaded → Converted → Quality Review →
          Approved for Publication → Published. Templates with missing
          attribution, conflicting or unclear licensing stay quarantined.
          Discovered templates are never published automatically: the pipeline
          stops at <code>approved_for_publication</code>, and publication
          requires an explicit operator approval. Current static manifest
          counts:{" "}
          {[...stateCounts.entries()]
            .map(([state, count]) => `${state}: ${count}`)
            .join(", ")}
          .
        </div>
      </div>

      {live && (
        <div
          className="grid-2"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 16,
          }}
        >
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Live backend state</h2>
                <p>
                  Read from the protected D1/API endpoints, not fabricated
                  locally.
                </p>
              </div>
              <span className="badge badge-success">API connected</span>
            </div>
            <dl className="kv">
              <dt>D1 sources</dt>
              <dd>
                {live.storage.sources} rows (canonical registry has{" "}
                {sources.length})
              </dd>
              <dt>D1 candidates</dt>
              <dd>
                {live.storage.candidatesByLifecycle.reduce(
                  (sum, row) => sum + row.count,
                  0,
                )}{" "}
                rows
              </dd>
              <dt>Import jobs</dt>
              <dd>
                {live.jobs.length
                  ? live.jobs
                      .map((job) => `${job.state}: ${job.candidate_id}`)
                      .slice(0, 3)
                      .join(" · ")
                  : "No jobs recorded in D1"}
              </dd>
              <dt>Queue binding</dt>
              <dd>
                {live.storage.queueConfigured
                  ? "Configured (D1 + Queue producer)"
                  : "Optional binding not configured"}
              </dd>
              <dt>R2 template storage</dt>
              <dd>
                {live.storage.storage
                  ? `${live.storage.storage.objects} object(s) · ${formatBytes(live.storage.storage.bytes)}${live.storage.storage.truncated ? " (first 10,000 listed)" : ""}`
                  : "STORAGE_NOT_CONFIGURED"}
              </dd>
              <dt>R2 configured</dt>
              <dd>{live.storage.r2Configured ? "Yes" : "No"}</dd>
            </dl>
          </section>
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Import queue</h2>
                <p>
                  Jobs are stored in D1; the local isolated importer performs
                  heavy conversion.
                </p>
              </div>
              <span className="badge badge-neutral">
                {live.jobs.length} recent
              </span>
            </div>
            <form
              action={queueTemplateImportAction}
              style={{ display: "grid", gap: 8, marginBottom: 14 }}
            >
              <label>
                Candidate ID
                <input
                  name="id"
                  required
                  list="template-candidate-ids"
                  pattern="cand-[a-z0-9-]{2,90}"
                  placeholder="cand-lo-gantt-chart"
                  style={{
                    display: "block",
                    width: "100%",
                    minHeight: 44,
                    marginTop: 4,
                  }}
                />
              </label>
              <datalist id="template-candidate-ids">
                {candidates.slice(0, 150).map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {displayTitle(candidate)}
                  </option>
                ))}
              </datalist>
              <button
                className="button button-primary button-small"
                type="submit"
                style={{ minHeight: 44 }}
              >
                Queue import job
              </button>
            </form>
            {live.jobs.length ? (
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Scrollable import job table"
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Job</th>
                      <th>Candidate</th>
                      <th>State</th>
                      <th>Stage</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {live.jobs.slice(0, 12).map((job) => (
                      <tr key={job.id}>
                        <td>
                          <code>{job.id.slice(0, 8)}</code>
                        </td>
                        <td>
                          <code>{job.candidate_id}</code>
                        </td>
                        <td>
                          <span className="badge badge-neutral">
                            {job.state}
                          </span>
                        </td>
                        <td>{job.stage ?? "—"}</td>
                        <td>{formatWhen(job.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: 13, color: "var(--muted)" }}>
                No import jobs queued. Use a candidate action below to request a
                bounded job.
              </p>
            )}
          </section>
        </div>
      )}

      <SourceSection sources={sources} liveSources={liveSources} />

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Discovery results &amp; candidate review</h2>
            <p>
              Every discovered or processed candidate, including rejected and
              quarantined records. Filters apply to the reviewed manifest in
              this rebuild; live lifecycle changes are stored in D1 and audited.
            </p>
          </div>
          <span className="badge badge-neutral">
            {filtered.length} matched of {candidates.length}
          </span>
        </div>
        <form
          method="get"
          action="/template-acquisition"
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "flex-end",
            marginBottom: 14,
          }}
        >
          <label style={{ display: "grid", gap: 4 }}>
            Search
            <input
              type="search"
              name="q"
              defaultValue={params.q ?? ""}
              maxLength={120}
              placeholder="Title, id, author, category"
              style={{ minHeight: 44, padding: "6px 10px", minWidth: 220 }}
            />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            Lifecycle
            <select
              name="state"
              defaultValue={stateFilter}
              style={{ minHeight: 44, padding: "6px 10px" }}
            >
              <option value="">All states</option>
              {Object.keys(STATE_TONE).map((state) => (
                <option key={state} value={state}>
                  {state} ({stateCounts.get(state) ?? 0})
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            Source
            <select
              name="source"
              defaultValue={sourceFilter}
              style={{ minHeight: 44, padding: "6px 10px" }}
            >
              <option value="">All sources</option>
              {sources.map((source) => (
                <option key={source.id} value={source.id}>
                  {source.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button button-secondary button-small"
            type="submit"
            style={{ minHeight: 44 }}
          >
            Apply filters
          </button>
          {(stateFilter || sourceFilter || query) && (
            <Link
              className="button button-ghost button-small"
              href="/template-acquisition"
              style={{ minHeight: 44 }}
            >
              Clear filters
            </Link>
          )}
        </form>
        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            marginBottom: 14,
          }}
        >
          {[
            "published",
            "approved_for_publication",
            "quarantined",
            "rejected",
          ].map((state) => (
            <Link
              key={state}
              className="badge badge-outline"
              href={filterHref({ state, source: sourceFilter, q: query })}
              style={{
                textDecoration: "none",
                minHeight: 36,
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {state}: {stateCounts.get(state) ?? 0}
            </Link>
          ))}
        </div>
        {visible.length ? (
          <div style={{ display: "grid", gap: 12 }}>
            {visible.map((candidate) => (
              <CandidateCard key={candidate.id} candidate={candidate} />
            ))}
          </div>
        ) : (
          <p style={{ fontSize: 13, color: "var(--muted)" }}>
            No candidates match these filters. Clear the filters to inspect all
            records.
          </p>
        )}
        <nav
          aria-label="Candidate pagination"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginTop: 16,
            flexWrap: "wrap",
          }}
        >
          {safePage > 1 ? (
            <Link
              className="button button-secondary button-small"
              href={filterHref({
                state: stateFilter,
                source: sourceFilter,
                q: query,
                page: safePage - 1,
              })}
              style={{ minHeight: 44 }}
            >
              Previous page
            </Link>
          ) : (
            <span
              className="button button-secondary button-small"
              aria-disabled="true"
              style={{ opacity: 0.5, minHeight: 44 }}
            >
              Previous page
            </span>
          )}
          <span aria-live="polite" style={{ fontSize: 13 }}>
            Page {safePage} of {pageCount} · showing {visible.length} of{" "}
            {filtered.length}
          </span>
          {safePage < pageCount ? (
            <Link
              className="button button-secondary button-small"
              href={filterHref({
                state: stateFilter,
                source: sourceFilter,
                q: query,
                page: safePage + 1,
              })}
              style={{ minHeight: 44 }}
            >
              Next page
            </Link>
          ) : (
            <span
              className="button button-secondary button-small"
              aria-disabled="true"
              style={{ opacity: 0.5, minHeight: 44 }}
            >
              Next page
            </span>
          )}
        </nav>
      </section>

      <div
        className="grid-2"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 16,
        }}
      >
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Common rejection &amp; quarantine reasons</h2>
              <p>
                Aggregated from the current manifest; every candidate keeps its
                own evidence.
              </p>
            </div>
          </div>
          {topReasons.length ? (
            <ol
              style={{ paddingLeft: 20, display: "grid", gap: 8, fontSize: 13 }}
            >
              {topReasons.map(([reason, count]) => (
                <li key={reason}>
                  <strong>{count}×</strong> {reason}
                </li>
              ))}
            </ol>
          ) : (
            <p style={{ fontSize: 13, color: "var(--muted)" }}>
              No rejected or quarantined candidates recorded.
            </p>
          )}
        </section>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Original Utilora templates</h2>
              <p>
                Authored in the shared text engine; included in category and
                collection totals.
              </p>
            </div>
            <span className="badge badge-neutral">
              {originals.length} originals
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {originals.map((template) => (
              <span
                key={template.id}
                className="badge badge-outline"
                title={`${template.category} / ${template.subcategory}`}
              >
                {template.title}
              </span>
            ))}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
