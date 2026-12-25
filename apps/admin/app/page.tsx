import Link from "next/link";
import {
  categories,
  editorialCollections,
  productCategories,
  registry,
} from "@utilora/tool-registry";
import { AdminShell } from "./components/admin-shell";
import { api, authorized } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminOverview({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  if (!(await authorized())) {
    return (
      <AdminShell loginError={Boolean(params.error)}>
        <div />
      </AdminShell>
    );
  }

  let flags: { id: string; enabled: number }[] = [];
  let feedback: { id: string; message: string; reviewed_at: number | null }[] =
    [];
  let apiAvailable = true;
  try {
    [flags, feedback] = await Promise.all([
      api<typeof flags>("feature-flags"),
      api<typeof feedback>("feedback"),
    ]);
  } catch {
    apiAvailable = false;
  }
  const liveCategories = productCategories.filter((item) => item.published);
  const unreviewed = feedback.filter((item) => !item.reviewed_at).length;
  const enabledFlags = flags.filter((item) => item.enabled).length;

  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Overview</p>
          <h1>Utilora administration</h1>
          <p>
            Operator view of the canonical registry and configured backend.
            Pages without a configured backend show an explicit boundary instead
            of fabricated data.
          </p>
        </div>
        <Link href="/tools" className="button button-primary">
          Inspect registry
        </Link>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>Published tools</span>
          <strong>{registry.length}</strong>
          <small>Validated in the canonical registry</small>
        </div>
        <div className="stat-card">
          <span>Live categories</span>
          <strong>{liveCategories.length}</strong>
          <small>of {productCategories.length} product divisions</small>
        </div>
        <div className="stat-card">
          <span>Collections</span>
          <strong>{editorialCollections.length}</strong>
          <small>All reference published tools only</small>
        </div>
        <div className="stat-card">
          <span>Feature flags</span>
          <strong>{apiAvailable ? flags.length : "—"}</strong>
          <small>
            {apiAvailable ? `${enabledFlags} enabled` : "Admin API unavailable"}
          </small>
        </div>
      </div>

      {!apiAvailable && (
        <div className="callout callout-warning">
          <div>
            <strong>Operational API unavailable.</strong> Registry information
            is available, but feature flags and feedback could not be loaded
            from the configured API. Check UTILORA_API_URL and
            ADMIN_ACCESS_TOKEN.
          </div>
        </div>
      )}

      <div className="card-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Platform snapshot</h2>
              <p>Real registry information and loadable backend data.</p>
            </div>
            <span className="badge badge-success">Registry online</span>
          </div>
          <dl className="kv">
            <dt>Canonical categories</dt>
            <dd>
              {categories.length} definitions (including internal surfaces)
            </dd>
            <dt>Live product divisions</dt>
            <dd>{liveCategories.map((item) => item.name).join(", ")}</dd>
            <dt>Feedback received</dt>
            <dd>
              {apiAvailable
                ? `${feedback.length} messages · ${unreviewed} unreviewed`
                : "Not loaded"}
            </dd>
            <dt>Backend state</dt>
            <dd>
              {apiAvailable
                ? "Operator API authenticated successfully"
                : "Operator API not reachable or unauthorized"}
            </dd>
            <dt>Security model</dt>
            <dd>Single operator token; no end-user accounts configured</dd>
          </dl>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Managing with real data</h2>
              <p>These sections read or mutate configured backend state.</p>
            </div>
          </div>
          <div className="card-grid">
            <Link href="/tools" className="nav-card">
              <h3>Tools & contracts</h3>
              <p>
                Search the {registry.length} validated tools and inspect
                schemas, limits and agent metadata.
              </p>
            </Link>
            <Link href="/categories" className="nav-card">
              <h3>Categories</h3>
              <p>
                Review all canonical categories, publication state and tool
                counts.
              </p>
            </Link>
            <Link href="/feature-flags" className="nav-card">
              <h3>Feature flags</h3>
              <p>Read and update live flags through the protected admin API.</p>
            </Link>
            <Link href="/feedback" className="nav-card">
              <h3>Feedback inbox</h3>
              <p>Review real messages and mark them reviewed.</p>
            </Link>
            <Link href="/processing" className="nav-card">
              <h3>Processing engines</h3>
              <p>
                Engine availability, capabilities, live temporary file counts
                and remote job states.
              </p>
            </Link>
            <Link href="/publication" className="nav-card">
              <h3>Publication readiness</h3>
              <p>
                Evaluate every tool against registry, schema, topic and example
                invariants.
              </p>
            </Link>
            <Link href="/seo" className="nav-card">
              <h3>SEO metadata audit</h3>
              <p>
                Check titles, descriptions and uniqueness for every indexable
                registry route.
              </p>
            </Link>
          </div>
        </section>
      </div>

      <div className="card-grid card-grid-3">
        <Link href="/api-keys" className="nav-card">
          <span className="badge badge-warning">Requires API</span>
          <h3>API key metadata</h3>
          <p>
            Inspect scopes, expiry and last-used timestamps; revoke active keys
            with confirmation.
          </p>
        </Link>
        <Link href="/mcp-tools" className="nav-card">
          <span className="badge badge-success">Registry live</span>
          <h3>MCP tools</h3>
          <p>See every tool exposed through local and remote MCP transports.</p>
        </Link>
        <Link href="/health" className="nav-card">
          <span className="badge badge-neutral">Live probes</span>
          <h3>System health</h3>
          <p>
            Check API and page reachability. No uptime history or fake charts.
          </p>
        </Link>
      </div>

      <div className="callout">
        <div>
          <strong>No fabricated analytics.</strong> This dashboard does not
          display revenue, active users, uptime percentages or usage charts
          because no analytics, billing or aggregate usage endpoint is
          configured. User, role, session, subscription and revenue pages
          explain their boundaries instead.
        </div>
      </div>
    </AdminShell>
  );
}
