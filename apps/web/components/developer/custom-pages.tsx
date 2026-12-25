import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Braces,
  Code2,
  KeyRound,
  Layers,
  Play,
  Terminal,
} from "lucide-react";
import {
  getCategory,
  metadata as toolMetadata,
  registry,
  type RegisteredTool,
} from "@utilora/tool-registry";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
} from "@/components/ui/primitives";
import { CodeBlock } from "@/components/ui/code-block";
import { DocsShell, DocHeader, type TocItem } from "./docs-shell";
import { ApiPlayground } from "./api-playground";
import { ToolEndpoints } from "./tool-endpoints";
import {
  DeveloperDashboardCards,
  ExecutionLookup,
  UsageConsole,
} from "./account-tools";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";
const API = "$UTILORA_API_URL";

function DocsBreadcrumb({ label }: { label: string }) {
  return (
    <Breadcrumbs
      items={[
        { label: "Home", href: "/" },
        { label: "Developers", href: "/developers" },
        { label },
      ]}
    />
  );
}

function schemaFieldSummary(tool: RegisteredTool) {
  return tool.fields.map((field) => `${field.key}: ${field.kind}`).join(" · ");
}

export function DeveloperToolsCatalog() {
  const toc: TocItem[] = [{ id: "catalog", title: "Published tool contracts" }];
  return (
    <DocsShell slug="tools" toc={toc}>
      <DocsBreadcrumb label="Tool catalog" />
      <DocHeader
        title="Tool catalog"
        lead="Every published tool with a stable canonical ID, versioned contract, validated input/output schemas and examples. Each detail page is generated from the registry."
      />
      <section className="docs-section" id="catalog">
        <h2>Published tool contracts</h2>
        <p>
          {registry.length} tools are published across{" "}
          {new Set(registry.map((tool) => tool.category)).size} live categories.{" "}
          {registry.filter((tool) => tool.platforms.includes("api")).length} are
          also exposed through the REST API, remote MCP and remote SDK calls.
          Every tool runs locally in the browser, CLI, SDK runtime or local MCP;
          tools that need Canvas, WASM or local-only network access are marked
          local-only on their contract pages and never listed as remote
          endpoints.
        </p>
        <div className="docs-overview-grid" style={{ marginTop: 16 }}>
          {registry.map((tool) => {
            const meta = toolMetadata(tool);
            return (
              <Link
                key={tool.id}
                href={`/developers/tools/${tool.id}`}
                className="docs-card"
              >
                <div className="row-between">
                  <span className="badge badge-neutral">
                    {getCategory(tool.category)?.name ?? tool.category}
                  </span>
                  <Badge tone="outline">v{tool.version}</Badge>
                </div>
                <h2>{tool.name}</h2>
                <p>{tool.description}</p>
                <p className="mono" style={{ fontSize: 11.5 }}>
                  {schemaFieldSummary(tool)}
                </p>
                <span className="docs-card-link">
                  <Braces size={13} aria-hidden="true" />
                  {meta.inputSchema ? "View contract" : "View tool"}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </DocsShell>
  );
}

export function ToolContractView({ tool }: { tool: RegisteredTool }) {
  const meta = toolMetadata(tool);
  const category = getCategory(tool.category);
  const apiCapable = tool.platforms.includes("api");
  const remoteMcp = tool.platforms.includes("remote-mcp");
  const localOnly = !apiCapable && !remoteMcp;
  const toc: TocItem[] = [
    { id: "overview", title: "Overview" },
    { id: "schema", title: "Schemas" },
    { id: "examples", title: "Examples" },
    { id: "interfaces", title: "Interfaces" },
    { id: "metadata", title: "Runtime metadata" },
    { id: "related", title: "Human & agent pages" },
  ];
  const curl = `curl -X POST "${API_BASE}/api/v1/tools/${tool.id}/execute" \\
  -H "Authorization: Bearer $UTILORA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(tool.example)}'`;
  const ts = `const result = await client.executeTyped(
  "${tool.id}",
  ${JSON.stringify(tool.example)},
);`;
  const python = `result = client.execute(
    "${tool.id}",
    ${JSON.stringify(tool.example).replaceAll("true", "True").replaceAll("false", "False").replaceAll("null", "None")},
)`;
  const mcp = JSON.stringify(
    { name: tool.id, arguments: tool.example },
    null,
    2,
  );
  return (
    <DocsShell slug={`tools/${tool.id}`} toc={toc}>
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Developers", href: "/developers" },
          { label: "Tool catalog", href: "/developers/tools" },
          { label: tool.name },
        ]}
      />
      <DocHeader
        eyebrow={`Tool contract · ${category?.name ?? tool.category}`}
        title={tool.name}
        lead={tool.agentDescription}
      />
      <div className="row">
        <Badge tone="accent">Published</Badge>
        <Badge tone={localOnly ? "neutral" : "accent"}>
          {localOnly ? "Local-only execution" : "Remote API + local execution"}
        </Badge>
        <Badge tone="neutral">ID: {tool.id}</Badge>
        <Badge tone="neutral">v{tool.version}</Badge>
        <Badge tone="neutral">
          {apiCapable
            ? `Credits: ${tool.credits} per remote call`
            : "No remote credits"}
        </Badge>
      </div>

      <section className="docs-section" id="overview">
        <h2>Overview</h2>
        <p>{tool.description}</p>
        <p>
          Canonical tool name for agents and MCP: <code>{tool.id}</code>. Inputs
          and outputs are validated against the schemas below before and after
          execution.
        </p>
      </section>

      <section className="docs-section" id="schema">
        <h2>Schemas</h2>
        <h3>Input schema</h3>
        <CodeBlock
          code={JSON.stringify(meta.inputSchema, null, 2)}
          language="json"
          title="input.schema.json"
        />
        <h3>Output schema</h3>
        <CodeBlock
          code={JSON.stringify(meta.outputSchema, null, 2)}
          language="json"
          title="output.schema.json"
        />
      </section>

      <section className="docs-section" id="examples">
        <h2>Examples</h2>
        <h3>Example input</h3>
        <CodeBlock
          code={JSON.stringify(tool.example, null, 2)}
          language="json"
          title="input.json"
        />
        <h3>Example output</h3>
        <CodeBlock
          code={JSON.stringify(meta.exampleOutput, null, 2)}
          language="json"
          title="output.json"
        />
      </section>

      <section className="docs-section" id="interfaces">
        <h2>Interfaces</h2>
        {localOnly && (
          <Callout title="Local-only tool">
            This tool requires local browser or Node capabilities and is not
            offered on the remote REST API or remote MCP. Use the browser tool,
            CLI or local MCP server; the same validated input/output schemas
            apply everywhere it runs.
          </Callout>
        )}
        <div
          className="table-wrap"
          style={{ marginBottom: 14 }}
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Interface</th>
                <th>Invocation</th>
                <th>Authentication</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Web & native</td>
                <td>Human tool page; native runtime</td>
                <td>None (local)</td>
              </tr>
              <tr>
                <td>REST API</td>
                {apiCapable ? (
                  <>
                    <td>
                      <code>POST /api/v1/tools/{tool.id}/execute</code>
                    </td>
                    <td>Bearer key · tools:execute</td>
                  </>
                ) : (
                  <>
                    <td>Not exposed remotely (local-only)</td>
                    <td>—</td>
                  </>
                )}
              </tr>
              <tr>
                <td>MCP</td>
                <td>
                  Tool name <code>{tool.id}</code>
                </td>
                <td>
                  {remoteMcp
                    ? "Local: none · Remote: bearer key"
                    : "Local MCP only (not registered on the remote server)"}
                </td>
              </tr>
              <tr>
                <td>SDKs & CLI</td>
                <td>
                  <code>tools execute {tool.id}</code>
                  {apiCapable && (
                    <>
                      {" "}
                      / <code>execute(&quot;{tool.id}&quot;, input)</code>
                    </>
                  )}
                </td>
                <td>
                  {apiCapable
                    ? "CLI local or remote with key; SDK uses REST key"
                    : "CLI local only (no remote execution)"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        {apiCapable ? (
          <>
            <h3>REST API · curl</h3>
            <CodeBlock code={curl} language="bash" title="request.sh" />
            <h3>TypeScript SDK</h3>
            <CodeBlock code={ts} language="typescript" title="execute.ts" />
            <h3>Python SDK</h3>
            <CodeBlock code={python} language="python" title="execute.py" />
          </>
        ) : (
          <>
            <h3>CLI · local execution</h3>
            <CodeBlock
              code={`node packages/cli/index.ts tools execute ${tool.id} --input input.json`}
              language="bash"
              title="terminal"
            />
          </>
        )}
        <h3>MCP tool call</h3>
        <CodeBlock code={mcp} language="json" title="tools/call arguments" />
      </section>

      <section className="docs-section" id="metadata">
        <h2>Runtime metadata</h2>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table className="data-table">
            <tbody>
              <tr>
                <th>Platforms</th>
                <td>{tool.platforms.join(", ")}</td>
              </tr>
              <tr>
                <th>Environments</th>
                <td>{tool.environments.join(", ")}</td>
              </tr>
              <tr>
                <th>Side effects</th>
                <td>{tool.sideEffects}</td>
              </tr>
              <tr>
                <th>Authentication</th>
                <td>
                  local: {String(meta.authentication.local)} · remote:{" "}
                  {String(meta.authentication.remote)}
                </td>
              </tr>
              <tr>
                <th>Permissions</th>
                <td>{meta.permissions.join(", ") || "None declared"}</td>
              </tr>
              <tr>
                <th>Network access</th>
                <td>{String(meta.networkAccess)}</td>
              </tr>
              <tr>
                <th>File access</th>
                <td>{meta.fileAccess}</td>
              </tr>
              <tr>
                <th>Accepted file types</th>
                <td>{meta.acceptedFileTypes.join(", ") || "No file input"}</td>
              </tr>
              <tr>
                <th>Output formats</th>
                <td>{meta.outputFormats.join(", ")}</td>
              </tr>
              <tr>
                <th>Limits</th>
                <td>
                  {tool.maxInputBytes.toLocaleString()} bytes input ·{" "}
                  {tool.maxOutputBytes.toLocaleString()} bytes output ·{" "}
                  {tool.timeoutMs} ms timeout
                </td>
              </tr>
              <tr>
                <th>Idempotent</th>
                <td>
                  {String(meta.idempotent)} · cancellation: {meta.cancellation}
                </td>
              </tr>
              <tr>
                <th>Credits per remote call</th>
                <td>{tool.credits}</td>
              </tr>
              <tr>
                <th>Analytics payloads</th>
                <td>{String(meta.analytics.payloads)}</td>
              </tr>
              <tr>
                <th>Premium</th>
                <td>{String(meta.premium)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="related">
        <h2>Human & agent pages</h2>
        <div className="row">
          <Link
            href={`/${tool.category}/${tool.slug}`}
            className="button button-primary"
          >
            <Play size={16} aria-hidden="true" />
            Open tool interface
          </Link>
          <Link
            href={`/agents/tools/${tool.id}`}
            className="button button-secondary"
          >
            <Bot size={16} aria-hidden="true" />
            Agent tool page
          </Link>
          <Link href="/developers/playground" className="button button-ghost">
            <Terminal size={16} aria-hidden="true" />
            Try in playground
          </Link>
        </div>
      </section>
    </DocsShell>
  );
}

export function ApiReferenceView() {
  const remoteTools = registry.filter((tool) => tool.platforms.includes("api"));
  const toc: TocItem[] = [
    { id: "base", title: "Base URL" },
    { id: "auth", title: "Authentication" },
    { id: "endpoints", title: "Endpoints" },
    { id: "execute", title: "Execution endpoint" },
    { id: "tool-endpoints", title: "Tool endpoints" },
    { id: "errors", title: "Errors & idempotency" },
  ];
  return (
    <DocsShell slug="api-reference" toc={toc}>
      <DocsBreadcrumb label="API reference" />
      <DocHeader
        title="API reference"
        lead={`The complete v1 REST surface plus one generated execute endpoint for each of the ${remoteTools.length} API-capable published tools (${registry.length - remoteTools.length} tools are local-only and not exposed remotely).`}
      />

      <section className="docs-section" id="base">
        <h2>Base URL</h2>
        <p>
          Local development: <code>{API_BASE}</code>. Configure your deployment
          origin through environment configuration; no production URL is assumed
          by this portal.
        </p>
      </section>

      <section className="docs-section" id="auth">
        <h2>Authentication</h2>
        <p>
          Public discovery routes need no credential. Authenticated routes use{" "}
          <code>Authorization: Bearer ut_…</code>. See{" "}
          <Link href="/developers/authentication">Authentication</Link> for
          scopes and key provisioning.
        </p>
      </section>

      <section className="docs-section" id="endpoints">
        <h2>Endpoints</h2>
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
                <th>Auth / scope</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["GET", "/health", "Public", "Worker liveness check"],
                ["GET", "/api/v1/status", "Public", "API version and status"],
                ["GET", "/api/v1/categories", "Public", "Published categories"],
                ["GET", "/api/v1/tools", "Public", "Published tool contracts"],
                ["GET", "/api/v1/tools/:id", "Public", "Single tool contract"],
                [
                  "POST",
                  "/api/v1/tools/search",
                  "Public",
                  "Search tools by query",
                ],
                [
                  "GET",
                  "/api/v1/openapi.json",
                  "Public",
                  "Generated OpenAPI 3.1 document",
                ],
                ["GET", "/api/v1/config", "Public", "Client configuration"],
                [
                  "POST",
                  "/api/v1/feedback",
                  "Public",
                  "Submit product feedback",
                ],
                [
                  "GET",
                  "/api/v1/auth/status",
                  "tools:execute",
                  "Check key authorization",
                ],
                [
                  "POST",
                  "/api/v1/tools/:id/execute",
                  "tools:execute",
                  "Execute a tool",
                ],
                ["GET", "/api/v1/usage", "usage:read", "Daily usage totals"],
                [
                  "GET",
                  "/api/v1/executions/:id",
                  "executions:read",
                  "Execution metadata",
                ],
                [
                  "POST",
                  "/api/v1/files",
                  "files:write",
                  "Raw binary upload to temporary R2 storage (STORAGE_NOT_CONFIGURED without R2)",
                ],
                [
                  "GET",
                  "/api/v1/files/:id",
                  "files:read",
                  "Owner-scoped temporary file download",
                ],
                [
                  "POST",
                  "/api/v1/jobs",
                  "jobs:write + tools:execute",
                  "Asynchronous processing job (honest 503 without R2; heavy tools rejected)",
                ],
                ["GET", "/api/v1/jobs/:id", "jobs:read", "Job status"],
                [
                  "GET",
                  "/api/v1/jobs/:id/result",
                  "jobs:read",
                  "Completed job result reference",
                ],
                [
                  "POST",
                  "/api/v1/jobs/:id/cancel",
                  "jobs:write",
                  "Cancel a queued job",
                ],
                [
                  "POST",
                  "/api/v1/analytics/collect",
                  "Public / consent-gated",
                  "First-party aggregate analytics collector",
                ],
                [
                  "GET",
                  "/api/v1/monetization/config",
                  "Public",
                  "Runtime monetization configuration",
                ],
                [
                  "/api/v1/admin/*",
                  "Admin routes",
                  "Operator bearer token",
                  "Accounts, keys, feature flags, feedback, processing and monetization configuration",
                ],
              ].map(([method, path, auth, purpose], index) => (
                <tr key={index}>
                  <td>
                    <code>{method}</code>
                  </td>
                  <td>
                    <code>{path}</code>
                  </td>
                  <td>{auth}</td>
                  <td>{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="execute">
        <h2>Execution endpoint</h2>
        <p>
          <code>POST /api/v1/tools/:id/execute</code> accepts the tool input as
          JSON. The response is the shared runtime result. Quota and credit
          reservation are atomic; a failed execution returns HTTP 422 with an
          error object and refunds the reserved credit.
        </p>
        <CodeBlock
          code={`curl -X POST "${API}/api/v1/tools/percentage_calculator/execute" \\
  -H "Authorization: Bearer $UTILORA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: my-request-001" \\
  -d '{"mode":"of","a":20,"b":150}'`}
          language="bash"
          title="Request with optional idempotency key"
        />
      </section>

      <section className="docs-section" id="tool-endpoints">
        <h2>Tool endpoints</h2>
        <p>
          {remoteTools.length} of {registry.length} published tools have an
          execute endpoint. The remaining {registry.length - remoteTools.length}{" "}
          require local browser/Node capabilities (Canvas, WASM, Office or
          local-only network tools) and are never listed as remote endpoints.
          Expand a row to inspect its example body, or open the contract page
          for full schemas.
        </p>
        <ToolEndpoints
          tools={remoteTools.map(({ id, name, description }) => ({
            id,
            name,
            description,
          }))}
        />
      </section>

      <section className="docs-section" id="errors">
        <h2>Errors & idempotency</h2>
        <div className="row">
          <Link href="/developers/errors" className="button button-secondary">
            <Code2 size={16} aria-hidden="true" />
            Error code reference
          </Link>
          <Link href="/developers/rate-limits" className="button button-ghost">
            <Layers size={16} aria-hidden="true" />
            Rate limits & quotas
          </Link>
          <Link href="/developers/api" className="button button-ghost">
            <KeyRound size={16} aria-hidden="true" />
            REST API guide
          </Link>
        </div>
      </section>
    </DocsShell>
  );
}

export function PlaygroundView() {
  const remote = registry.filter((tool) => tool.platforms.includes("api"));
  const first: RegisteredTool = remote[0]!;
  return (
    <DocsShell slug="playground">
      <DocsBreadcrumb label="API playground" />
      <DocHeader
        title="API playground"
        lead="Inspect a tool contract, edit JSON input, preview the request and execute it for real against the configured API using your own scoped key."
      />
      <div style={{ marginTop: 22 }}>
        <ApiPlayground
          tools={remote.map(({ id, name }) => ({ id, name }))}
          total={registry.length}
          initialTool={{
            id: first.id,
            name: first.name,
            version: first.version,
            example: first.example,
            fields: first.fields,
            inputSchema: toolMetadata(first).inputSchema,
          }}
        />
      </div>
      <div style={{ marginTop: 20 }}>
        <Callout title="Using local development?" tone="neutral">
          Start the API Worker and apply migrations before sending requests. If
          the browser cannot reach the configured API origin, the playground
          shows a real network error — it never fabricates a successful
          response.
        </Callout>
      </div>
    </DocsShell>
  );
}

export function DeveloperDashboardView() {
  return (
    <DocsShell slug="dashboard">
      <DocsBreadcrumb label="Dashboard" />
      <PageHeader
        eyebrow="Developer portal · key-based access"
        title="Developer dashboard"
        description="There is no signed-in developer account in this phase. Use a scoped API key to inspect real usage for its account. Dashboards with API keys, charts, billing or team management are not configured and are not faked."
      />
      <DetailsSection />
    </DocsShell>
  );
}

function DetailsSection() {
  return (
    <>
      <DeveloperDashboardCards />
      <div style={{ marginTop: 22 }}>
        <UsageConsole />
      </div>
      <div style={{ marginTop: 18 }}>
        <Callout title="Account boundary" tone="neutral">
          Developer sign-in, self-service API key creation and billing are not
          configured. Keys are provisioned by operators with the admin API. See{" "}
          <Link href="/developers/api-keys">API keys</Link> and{" "}
          <Link href="/developers/settings">developer settings</Link>.
        </Callout>
      </div>
    </>
  );
}

export function UsageView() {
  return (
    <DocsShell slug="usage">
      <DocsBreadcrumb label="Usage" />
      <DocHeader
        title="Usage"
        lead="Retrieve daily execution totals for the account associated with an API key. Requires the usage:read scope."
      />
      <div style={{ marginTop: 22 }}>
        <UsageConsole
          heading="Usage lookup"
          description="Enter a scoped key to call GET /api/v1/usage and inspect the real response."
          compact
        />
      </div>
    </DocsShell>
  );
}

export function ExecutionsView() {
  return (
    <DocsShell slug="executions">
      <DocsBreadcrumb label="Executions" />
      <DocHeader
        title="Executions"
        lead="Look up execution metadata by ID. Requires a key with executions:read, and only returns executions that belong to the key’s account."
      />
      <div style={{ marginTop: 22 }}>
        <ExecutionLookup />
      </div>
      <div style={{ marginTop: 18 }}>
        <Callout title="What is returned" tone="neutral">
          The API returns execution metadata such as ID, tool ID, state,
          duration and creation time. Private inputs and outputs are not
          returned by this endpoint.
        </Callout>
      </div>
    </DocsShell>
  );
}
