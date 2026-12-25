import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  editorialCollections,
  getTool,
  registry,
} from "@utilora/tool-registry";
import { AdminShell } from "../components/admin-shell";
import {
  adminSections,
  sectionStatusLabel,
  sectionStatusTone,
} from "../../lib/sections";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(adminSections).map((section) => ({ section }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const entry = adminSections[section];
  return { title: entry?.label ?? "Admin" };
}

export default async function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const entry = adminSections[section];
  if (!entry) notFound();
  const tone = sectionStatusTone(entry.status);

  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">{entry.eyebrow}</p>
          <h1>{entry.title}</h1>
          <p>{entry.description}</p>
        </div>
        <span className={`badge badge-${tone}`}>
          {sectionStatusLabel(entry.status)}
        </span>
      </div>

      {entry.status !== "available" && (
        <div
          className={`callout ${entry.status === "not-configured" ? "callout-warning" : ""}`}
        >
          <div>
            <strong>No fabricated data on this page.</strong>{" "}
            {entry.status === "requires-endpoint"
              ? "The backend capability exists only partially or through another scoped interface. A protected operator endpoint and UI can be added after it is implemented and tested."
              : entry.status === "not-configured"
                ? "The integration or data source is not configured in this repository. This page explains the real boundary instead of showing placeholder charts, users or records."
                : "This area is managed through reviewed code or another documented interface. There is no database-backed editor here."}
          </div>
        </div>
      )}

      {section === "mcp-tools" && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Registered MCP tools</h2>
              <p>Generated live from the canonical registry platform flags.</p>
            </div>
            <span className="badge badge-success">{registry.length} tools</span>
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
                  <th>Tool name</th>
                  <th>Display name</th>
                  <th>Local MCP</th>
                  <th>Remote MCP</th>
                  <th>API</th>
                  <th>Environments</th>
                  <th>Credits</th>
                </tr>
              </thead>
              <tbody>
                {registry.map((tool) => (
                  <tr key={tool.id}>
                    <td>
                      <code>{tool.id}</code>
                    </td>
                    <td>{tool.name}</td>
                    <td>
                      <span
                        className={`badge ${tool.platforms.includes("local-mcp") ? "badge-success" : "badge-outline"}`}
                      >
                        {tool.platforms.includes("local-mcp")
                          ? "Registered"
                          : "No"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${tool.platforms.includes("remote-mcp") ? "badge-success" : "badge-outline"}`}
                      >
                        {tool.platforms.includes("remote-mcp")
                          ? "Registered"
                          : "No"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${tool.platforms.includes("api") ? "badge-success" : "badge-outline"}`}
                      >
                        {tool.platforms.includes("api") ? "Available" : "No"}
                      </span>
                    </td>
                    <td>{tool.environments.join(", ")}</td>
                    <td>{tool.credits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {section === "collections" && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Editorial collections</h2>
              <p>
                Read directly from the registry. Invalid tool IDs fail registry
                validation.
              </p>
            </div>
            <span className="badge badge-neutral">
              {editorialCollections.length} collections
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
                  <th>Collection</th>
                  <th>Label</th>
                  <th>Featured</th>
                  <th>Tools</th>
                  <th>Tool IDs</th>
                </tr>
              </thead>
              <tbody>
                {editorialCollections.map((collection) => (
                  <tr key={collection.slug}>
                    <td>
                      <strong>{collection.name}</strong>
                      <br />
                      <code>{collection.slug}</code>
                    </td>
                    <td>{collection.label}</td>
                    <td>
                      <span
                        className={`badge ${collection.featured ? "badge-accent" : "badge-outline"}`}
                      >
                        {collection.featured ? "Featured" : "Standard"}
                      </span>
                    </td>
                    <td>{collection.toolIds.length}</td>
                    <td>
                      {collection.toolIds
                        .map((id) => getTool(id)?.name ?? id)
                        .join(" · ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {entry.bullets && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Implementation notes</h2>
              <p>What this page is based on in the current repository.</p>
            </div>
          </div>
          <ul style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {entry.bullets.map((bullet) => (
              <li
                key={bullet}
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
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {entry.endpoints && entry.endpoints.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Related protected endpoints</h2>
              <p>Real admin API routes implemented in apps/api/admin.ts.</p>
            </div>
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
                  <th>Method</th>
                  <th>Path</th>
                  <th>Purpose</th>
                </tr>
              </thead>
              <tbody>
                {entry.endpoints.map((endpoint) => (
                  <tr key={endpoint.method + endpoint.path}>
                    <td>
                      <code>{endpoint.method}</code>
                    </td>
                    <td>
                      <code>{endpoint.path}</code>
                    </td>
                    <td>{endpoint.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="callout" style={{ marginTop: 14 }}>
            <div>
              Admin API routes are protected with the operator token and write
              audit records on mutations. See{" "}
              <Link href="/api-keys" style={{ textDecoration: "underline" }}>
                API key metadata
              </Link>{" "}
              for the live key listing and revocation UI.
            </div>
          </div>
        </section>
      )}
    </AdminShell>
  );
}
