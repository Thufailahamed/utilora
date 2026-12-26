import type { Metadata } from "next";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Database,
  Globe2,
  KeyRound,
  Megaphone,
  Receipt,
  Server,
} from "lucide-react";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
} from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Status",
  description:
    "Current configuration and reachability checks for the ZappyKit website and configured API. No fabricated uptime history.",
  alternates: { canonical: "/status" },
  robots: { index: false, follow: true },
};

type Probe = { ok: boolean; detail: string };
type ApiServiceBinding = {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
};

function apiServiceBinding(): ApiServiceBinding | null {
  try {
    const context = getCloudflareContext();
    const env = context.env as unknown as {
      API_SERVICE?: ApiServiceBinding;
    };
    return env.API_SERVICE ?? null;
  } catch {
    return null;
  }
}

async function probe(
  path: string,
  label: string,
  base: string,
): Promise<Probe> {
  try {
    const service = apiServiceBinding();
    const response = service
      ? await service.fetch(
          new Request(`https://utilora-api.internal${path}`, {
            signal: AbortSignal.timeout(2500),
          }),
        )
      : await fetch(`${base}${path}`, {
          cache: "no-store",
          signal: AbortSignal.timeout(2500),
        });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok)
      return {
        ok: false,
        detail: `${label} returned HTTP ${response.status}.`,
      };
    const record =
      typeof body === "object" && body !== null
        ? (body as { status?: string; version?: string })
        : {};
    return {
      ok: true,
      detail:
        record.status === "ok"
          ? "Health endpoint responded with status ok."
          : record.status
            ? `API status: ${record.status}${record.version ? ` · version ${record.version}` : ""}.`
            : "Configured endpoint responded successfully.",
    };
  } catch {
    return {
      ok: false,
      detail: `${label} was not reachable from the web server during this check. It may not be running or configured.`,
    };
  }
}

export default async function StatusPage() {
  const base = (
    process.env.UTILORA_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:8787"
  ).replace(/\/$/, "");
  const [health, apiStatus] = await Promise.all([
    probe("/health", "API health endpoint", base),
    probe("/api/v1/status", "API status endpoint", base),
  ]);
  const checkedAt = new Date().toISOString();

  const services = [
    {
      name: "ZappyKit website",
      detail:
        "Operational if this server-rendered page is visible. Client-side features may still depend on your browser and network.",
      state: "operational" as const,
      Icon: Globe2,
    },
    {
      name: "API Worker health",
      detail: health.detail,
      state: health.ok ? ("operational" as const) : ("unreachable" as const),
      Icon: Activity,
    },
    {
      name: "API v1 status endpoint",
      detail: apiStatus.detail,
      state: apiStatus.ok ? ("operational" as const) : ("unreachable" as const),
      Icon: Server,
    },
    {
      name: "D1 database & accounting",
      detail:
        "Not probed directly by this page. Remote API execution, quota and usage depend on the configured D1 binding behind the API Worker.",
      state: "unverified" as const,
      Icon: Database,
    },
    {
      name: "Remote MCP Worker",
      detail:
        "Not probed from this page. It requires a configured remote MCP Worker and a scoped API key; production deployment is not claimed.",
      state: "unverified" as const,
      Icon: Server,
    },
    {
      name: "Accounts & authentication",
      detail:
        "End-user accounts, sign-in and OAuth are not configured in this build.",
      state: "not-configured" as const,
      Icon: KeyRound,
    },
    {
      name: "Payments & subscriptions",
      detail:
        "No payment provider or paid subscription is active. Pricing page shows foundations only.",
      state: "not-configured" as const,
      Icon: Receipt,
    },
    {
      name: "Advertising",
      detail:
        "No advertising provider is configured or enabled. Ad slots remain absent unless explicitly configured.",
      state: "not-configured" as const,
      Icon: Megaphone,
    },
  ];

  const labels = {
    operational: {
      label: "Operational",
      tone: "success" as const,
      Icon: CircleCheck,
    },
    unreachable: {
      label: "Unreachable in check",
      tone: "danger" as const,
      Icon: CircleAlert,
    },
    unverified: {
      label: "Not verified here",
      tone: "outline" as const,
      Icon: CircleAlert,
    },
    "not-configured": {
      label: "Not configured",
      tone: "neutral" as const,
      Icon: CircleAlert,
    },
  };

  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Status" }]}
      />
      <PageHeader
        eyebrow="Service status"
        title="Live checks, not invented uptime."
        description="This page performs real server-side reachability checks against the configured API endpoints whenever it loads. It does not display historical uptime percentages, customer counts or incident history because none are instrumented."
        actions={
          <Badge tone="neutral">
            <Activity size={13} aria-hidden="true" />
            Checked {checkedAt.slice(0, 19).replace("T", " ")} UTC
          </Badge>
        }
      />
      <div style={{ marginBottom: 22 }}>
        <Callout title="What this page can and cannot tell you" tone="neutral">
          A failed check can mean the API is not configured, not running, or not
          reachable from this web server. A successful check is a point-in-time
          reachability signal, not a guarantee of future availability or a
          service-level agreement.
        </Callout>
      </div>
      <div className="status-grid">
        {services.map(({ name, detail, state, Icon }) => {
          const meta = labels[state];
          return (
            <article className="status-service" key={name}>
              <div
                className="row"
                style={{ alignItems: "flex-start", flexWrap: "nowrap" }}
              >
                <span
                  className="trust-card-icon"
                  aria-hidden="true"
                  style={{ marginBottom: 0, flex: "none" }}
                >
                  <Icon size={18} />
                </span>
                <div>
                  <h2>{name}</h2>
                  <p>{detail}</p>
                </div>
              </div>
              <Badge tone={meta.tone}>
                <meta.Icon size={12} aria-hidden="true" />
                {meta.label}
              </Badge>
            </article>
          );
        })}
      </div>
      <div className="row" style={{ marginTop: 24 }}>
        <Link href="/developers/api" className="button button-secondary">
          REST API overview
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
        <Link href="/developers/errors" className="button button-ghost">
          Error codes
        </Link>
        <Link href="/security" className="button button-ghost">
          Security overview
        </Link>
      </div>
    </div>
  );
}
