import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getCategory,
  getTool,
  metadata as toolMetadata,
} from "@utilora/tool-registry";
import { AdminShell } from "../../components/admin-shell";

const WEB_URL = process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:3000";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const tool = getTool(id);
  return { title: tool ? `${tool.name} · Tool` : "Tool" };
}

export default async function AdminToolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tool = getTool(id);
  if (!tool) notFound();
  const meta = toolMetadata(tool);
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Platform · Tool contract</p>
          <h1>{tool.name}</h1>
          <p>{tool.description}</p>
        </div>
        <Link href="/tools" className="button button-secondary">
          Back to tools
        </Link>
      </div>

      <div className="card-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Identity & platform</h2>
              <p>Canonical registry fields.</p>
            </div>
            <span className="badge badge-success">{tool.status}</span>
          </div>
          <dl className="kv">
            <dt>Tool ID</dt>
            <dd>
              <code>{tool.id}</code>
            </dd>
            <dt>Display name</dt>
            <dd>{tool.name}</dd>
            <dt>Category</dt>
            <dd>
              {getCategory(tool.category)?.name ?? tool.category} (
              {tool.category})
            </dd>
            <dt>Route</dt>
            <dd>
              <code>
                /{tool.category}/{tool.slug}
              </code>
            </dd>
            <dt>Version</dt>
            <dd>v{tool.version}</dd>
            <dt>Platforms</dt>
            <dd>{tool.platforms.join(", ")}</dd>
            <dt>Environments</dt>
            <dd>{tool.environments.join(", ")}</dd>
            <dt>Aliases</dt>
            <dd>{tool.aliases.join(", ")}</dd>
            <dt>Topics</dt>
            <dd>{tool.topics.join(", ")}</dd>
            <dt>Side effects</dt>
            <dd>{tool.sideEffects}</dd>
          </dl>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Runtime & agent metadata</h2>
              <p>Derived by the shared metadata() function.</p>
            </div>
          </div>
          <dl className="kv">
            <dt>Credits per remote call</dt>
            <dd>{tool.credits}</dd>
            <dt>Input limit</dt>
            <dd>{tool.maxInputBytes.toLocaleString()} bytes</dd>
            <dt>Output limit</dt>
            <dd>{tool.maxOutputBytes.toLocaleString()} bytes</dd>
            <dt>Timeout</dt>
            <dd>{tool.timeoutMs} ms</dd>
            <dt>Authentication</dt>
            <dd>
              local: {String(meta.authentication.local)} · remote:{" "}
              {String(meta.authentication.remote)}
            </dd>
            <dt>Permissions</dt>
            <dd>{meta.permissions.join(", ") || "None declared"}</dd>
            <dt>Network access</dt>
            <dd>{String(meta.networkAccess)}</dd>
            <dt>File access</dt>
            <dd>{meta.fileAccess}</dd>
            <dt>Accepted file types</dt>
            <dd>{meta.acceptedFileTypes.join(", ") || "None"}</dd>
            <dt>Output formats</dt>
            <dd>{meta.outputFormats.join(", ")}</dd>
            <dt>Idempotent</dt>
            <dd>{String(meta.idempotent)}</dd>
            <dt>Analytics payloads</dt>
            <dd>{String(meta.analytics.payloads)}</dd>
            <dt>Premium</dt>
            <dd>{String(meta.premium)}</dd>
          </dl>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Schemas & examples</h2>
            <p>Generated JSON Schema contracts from Zod.</p>
          </div>
          <div className="toolbar" style={{ margin: 0 }}>
            <a
              href={`${WEB_URL}/developers/tools/${tool.id}`}
              className="button button-secondary button-small"
              target="_blank"
              rel="noreferrer"
            >
              Public contract ↗
            </a>
            <a
              href={`${WEB_URL}/${tool.category}/${tool.slug}`}
              className="button button-ghost button-small"
              target="_blank"
              rel="noreferrer"
            >
              Open tool page ↗
            </a>
          </div>
        </div>
        <div className="card-grid">
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              Input schema
            </p>
            <pre className="code-block">
              {JSON.stringify(meta.inputSchema, null, 2)}
            </pre>
          </div>
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              Output schema
            </p>
            <pre className="code-block">
              {JSON.stringify(meta.outputSchema, null, 2)}
            </pre>
          </div>
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              Example input
            </p>
            <pre className="code-block">
              {JSON.stringify(tool.example, null, 2)}
            </pre>
          </div>
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              Example output
            </p>
            <pre className="code-block">
              {JSON.stringify(meta.exampleOutput, null, 2)}
            </pre>
          </div>
        </div>
      </section>

      <div className="callout">
        <div>
          <strong>Publication:</strong> this contract is public in the registry.
          Runtime API availability can be disabled with the{" "}
          <code>tool_{tool.id}</code> flag on the{" "}
          <Link href="/feature-flags" style={{ textDecoration: "underline" }}>
            Feature flags
          </Link>{" "}
          page.
        </div>
      </div>
    </AdminShell>
  );
}
