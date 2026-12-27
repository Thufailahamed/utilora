import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { toolPageTypeForCategory } from "@utilora/product-infrastructure";
import {
  ArrowUpRight,
  ChevronDown,
  Code2,
  Globe2,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from "lucide-react";
import {
  getCategory,
  getRelatedTools,
  getToolByRoute,
  metadata as toolMetadata,
  registry,
  toolSeo,
  type RegisteredTool,
} from "@utilora/tool-registry";
import {
  Badge,
  Breadcrumbs,
  Callout,
  SectionHeading,
  cx,
} from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { CodeBlock } from "@/components/ui/code-block";
import { FavoriteButton } from "@/components/ui/favorite-button";
import { ShareButton } from "@/components/ui/share-button";
import { CollectionPicker } from "@/components/ui/collection-picker";
import { ToolCard } from "@/components/cards";
import { ToolWorkbench } from "@/components/tool/workbench";
import { ToolSignals } from "@/components/tool/tool-signals";
import { ConverterWorkspace } from "@/components/tool/converter-workspace";
import { DeveloperWorkspace } from "@/components/tool/developer-workspace";
import { GeneratorWorkspace } from "@/components/tool/generator-workspace";
import dynamic from "next/dynamic";

const FinanceLight = dynamic(() =>
  import("@/components/finance/tool-look").then(
    (module) => module.FinanceToolLight,
  ),
);

const DailyWorkspace = dynamic(() =>
  import("@/components/daily/daily-workspace").then(
    (module) => module.DailyWorkspace,
  ),
);

const PdfToolPage = dynamic(() =>
  import("@/components/pdf/pdf-tool-page").then((module) => module.PdfToolPage),
);

const MediaWorkspace = dynamic(() =>
  import("@/components/media/media-workspace").then(
    (module) => module.MediaWorkspace,
  ),
);
import { ToolRows } from "@/components/finance/rows";
import { financeTool } from "@/lib/finance/examples";
import { calculatorTool, groupOf } from "@/lib/calculators/examples";
import { topicLook, topicOf } from "@/lib/finance/topics";
import { JsonLd } from "@/components/seo/json-ld";
import { ImageIcon } from "@/components/image/image-icon";
import { getToolIcon } from "@/lib/tool-icons";
import { subcategoryHref, toolAvailability, toolHref } from "@/lib/format";
import { breadcrumbJsonLd, OG_IMAGE, toolJsonLd } from "@/lib/seo";
import { getLandingPagesForTool, landingPagePath } from "@/lib/landing-pages";
import { exampleText } from "@/lib/example-text";
import { getToolUi, type ToolUiConfig } from "@/lib/tool-ui";
import type { ClientTool } from "@/lib/client-tool";

export const dynamicParams = false;

export function generateStaticParams() {
  return registry.map((tool) => ({
    category: tool.category,
    slug: tool.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}): Promise<Metadata> {
  const { category, slug } = await params;
  const tool = getToolByRoute(category, slug);
  if (!tool) return {};
  const { title, description } = toolSeo(tool);
  return {
    title,
    description,
    alternates: { canonical: `/${tool.category}/${tool.slug}` },
    openGraph: {
      title: `${title} | ZappyKit`,
      description,
      url: `/${tool.category}/${tool.slug}`,
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ZappyKit`,
      description,
      images: [OG_IMAGE.url],
    },
    robots: { index: true, follow: true },
  };
}

function schemaPropertyNames(schema: unknown) {
  if (!schema || typeof schema !== "object") return [];
  const properties = (schema as { properties?: Record<string, unknown> })
    .properties;
  return properties ? Object.keys(properties) : [];
}

function friendlyType(
  field: RegisteredTool["fields"][number],
  config: ToolUiConfig,
) {
  if (field.kind === "select") {
    return (field.options ?? [])
      .map((option) => config.optionLabels?.[field.key]?.[option] ?? option)
      .join(" · ");
  }
  if (field.kind === "number") return "Number";
  if (field.kind === "file") return "Local file";
  return "Text";
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category: categorySlug, slug } = await params;
  const tool = getToolByRoute(categorySlug, slug);
  if (!tool) notFound();
  const category = getCategory(tool.category);
  if (!category) notFound();
  const config = getToolUi(tool.id);
  if (!config) notFound();
  const workbenchTool = JSON.parse(
    JSON.stringify({
      id: tool.id,
      name: tool.name,
      slug: tool.slug,
      category: tool.category,
      fields: tool.fields,
      example: tool.example,
      processing: tool.processing,
      timeoutMs: tool.timeoutMs,
      version: tool.version,
    }),
  ) as ClientTool;
  const meta = toolMetadata(tool);
  const calculators = tool.category === "calculators";
  // Finance and Calculators share their look.
  const finance = tool.category === "finance" || calculators;
  const topic = finance ? topicOf(tool.topics, tool.category) : "";
  const group = calculators ? groupOf(tool) : "";
  const Icon = finance ? topicLook(topic).Icon : getToolIcon(tool.id);
  const nearby = getRelatedTools(tool, registry.length);
  // These two have many topics, so suggestions stay in the topic of the page.
  const related = (
    finance
      ? nearby.filter(
          (item) =>
            item.topics.includes(topic) &&
            (!calculators ||
              (item.category === tool.category && groupOf(item) === group)),
        )
      : nearby
  ).slice(0, 4);
  // The cards show the closest four; the chips above them lead further.
  const alsoUseful = nearby
    .filter((item) => !related.includes(item))
    .slice(0, 6);
  const landingLinks = getLandingPagesForTool(tool.id);
  const inputFields = schemaPropertyNames(meta.inputSchema);
  const outputFields = schemaPropertyNames(meta.outputSchema);
  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";
  const curl = `curl -X POST "${apiBase}/api/v1/tools/${tool.id}/execute" \\
  -H "Authorization: Bearer $UTILORA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${exampleText(tool.example)}'`;
  const mcpCall = exampleText({ name: tool.id, arguments: tool.example }, 2);
  const sdkExample = `import { UtiloraClient } from "@utilora/sdk-typescript";

const client = new UtiloraClient(
  process.env.UTILORA_API_URL!,
  process.env.UTILORA_API_KEY,
);

const result = await client.executeTyped(
  "${tool.id}",
  ${exampleText(tool.example)},
);`;
  const cliExample = `# Local execution (JSON input via --input or stdin)
node packages/cli/index.ts tools execute ${tool.id} --input input.json

# Authenticated remote execution
UTILORA_API_URL=${apiBase} UTILORA_API_KEY=... \\
  node packages/cli/index.ts tools execute ${tool.id} --input input.json --remote`;
  const availablePlatforms = toolAvailability(tool);
  const remoteExecutable = tool.platforms.includes("api");
  const cliDisplay = remoteExecutable
    ? cliExample
    : cliExample.split("\n\n")[0]!;
  const hasFileField = tool.fields.some((field) => field.kind === "file");
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Tools", href: "/tools" },
    { label: category.name, href: `/${category.slug}` },
    { label: tool.name },
  ];
  const adPageType = toolPageTypeForCategory(tool.category);
  const adContentLength = [
    tool.description,
    config.privacy,
    ...config.howTo,
    ...config.limitations,
    ...(config.guide?.details ?? []),
    ...(config.guide?.uses ?? []).map((use) => use.body),
    ...config.faqs.flatMap((faq) => [faq.q, faq.a]),
  ]
    .join(" ")
    .trim().length;
  const topicLinks = tool.topics.flatMap((topicId) => {
    const subcategory = category.subcategories.find(
      (item) => item.id === topicId,
    );
    return subcategory ? [{ topicId, subcategory }] : [];
  });

  if (tool.category === "pdf")
    return (
      <PdfToolPage
        tool={tool}
        clientTool={workbenchTool}
        config={config}
        breadcrumbs={breadcrumbItems}
        jsonLd={[
          breadcrumbJsonLd(breadcrumbItems),
          ...toolJsonLd({ tool, category, faqs: config.faqs }),
        ]}
        snippets={[
          ...(availablePlatforms.includes("API")
            ? [
                { title: "REST API", language: "bash", code: curl },
                {
                  title: "TypeScript",
                  language: "typescript",
                  code: sdkExample,
                },
              ]
            : []),
          { title: "MCP tool call", language: "json", code: mcpCall },
          {
            title: "CLI",
            language: "bash",
            code: availablePlatforms.includes("API")
              ? cliExample
              : cliExample.split("\n\n")[0]!,
          },
        ]}
        contentLength={adContentLength}
      />
    );

  return (
    <div
      className={cx("content-page tool-page", finance && "fin is-calc")}
      style={
        {
          "--tone": finance ? topicLook(topic).tone : category.color,
        } as CSSProperties
      }
    >
      {finance && <FinanceLight />}
      <JsonLd
        data={[
          breadcrumbJsonLd(breadcrumbItems),
          ...toolJsonLd({ tool, category, faqs: config.faqs }),
        ]}
      />
      <Breadcrumbs items={breadcrumbItems} />
      <ToolSignals toolId={tool.id} categoryId={tool.category} />

      <div className="tool-page-layout">
        <div className="tool-page-main">
          <header className="tool-page-header">
            <div className="tool-page-identity">
              {tool.category === "image" ? (
                <ImageIcon id={tool.id} />
              ) : (
                <span className="tool-icon" aria-hidden="true">
                  <Icon size={28} />
                </span>
              )}
              <div>
                <h1>{tool.name}</h1>
                <p>{tool.description}</p>
              </div>
            </div>
            <div className="tool-page-actions">
              <FavoriteButton
                toolId={tool.id}
                toolName={tool.name}
                withLabel
                className="button button-secondary"
              />
              <CollectionPicker toolId={tool.id} toolName={tool.name} />
              <ShareButton
                title={`${tool.name} — ZappyKit`}
                text={tool.description}
              />
            </div>
          </header>

          {tool.category === "daily" && (
            <DailyWorkspace toolId={tool.id} name={tool.name} />
          )}

          {config.media && (
            <MediaWorkspace
              toolId={config.media.toolId}
              name={tool.name}
              category={config.media.category}
              fields={config.media.fields}
            />
          )}

          {config.developer ? (
            <DeveloperWorkspace tool={workbenchTool} config={config} />
          ) : config.generator ? (
            <GeneratorWorkspace tool={workbenchTool} config={config} />
          ) : config.converter ? (
            <ConverterWorkspace tool={workbenchTool} config={config} />
          ) : (
            <ToolWorkbench tool={workbenchTool} config={config} />
          )}

          <AdSlot
            placement="tool_below_result"
            pageType={adPageType}
            categoryId={tool.category}
            contentLength={adContentLength}
          />

          <div className="tool-supporting">
            {hasFileField && (
              <Callout title="Your files stay local" tone="accent">
                Files selected in this tool are read in your browser for this
                execution. They are not uploaded. Use “Save locally” only if you
                explicitly want to keep a copy in your ZappyKit file library on
                this device.
              </Callout>
            )}

            <section className="support-grid" aria-label="How to use this tool">
              <div className="panel panel-flat">
                <p className="eyebrow">How to use</p>
                <h2 style={{ marginTop: 6, fontSize: 24 }}>
                  {tool.name} in three steps
                </h2>
                <ol className="steps-list" style={{ marginTop: 16 }}>
                  {config.howTo.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
              <div className="panel panel-flat">
                <p className="eyebrow">Input & output</p>
                <h2 style={{ marginTop: 6, fontSize: 24 }}>
                  What goes in and what comes out
                </h2>
                <div
                  className="table-wrap"
                  style={{ marginTop: 14 }}
                  tabIndex={0}
                  role="region"
                  aria-label="Scrollable data table"
                >
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Input field</th>
                        <th>Accepted values</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tool.fields.map((field) => (
                        <tr key={field.key}>
                          <td>
                            <strong>{field.label}</strong>
                            <br />
                            <code>{field.key}</code>
                          </td>
                          <td>{friendlyType(field, config)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="muted small" style={{ marginTop: 12 }}>
                  Output fields:{" "}
                  {outputFields.length > 0
                    ? outputFields.map((field) => (
                        <span key={field}>
                          <code>{field}</code>{" "}
                        </span>
                      ))
                    : "JSON result"}
                </p>
                <p className="muted small" style={{ marginTop: 6 }}>
                  Canonical input schema fields:{" "}
                  {inputFields.join(", ") || "input"}. Output is validated
                  against the tool contract before it is shown.
                </p>
              </div>
            </section>

            {config.guide && (
              <section aria-labelledby="guide-heading">
                <SectionHeading
                  id="guide-heading"
                  eyebrow="Practical uses"
                  title={`When to use the ${tool.name}`}
                />
                <div className="support-grid">
                  {config.guide.uses.map((use) => (
                    <div key={use.title} className="panel panel-flat">
                      <h3 style={{ fontSize: 18 }}>{use.title}</h3>
                      <p className="muted" style={{ marginTop: 8 }}>
                        {use.body}
                      </p>
                    </div>
                  ))}
                  <div className="panel panel-flat">
                    <h3 style={{ fontSize: 18 }}>{config.guide.title}</h3>
                    <ul
                      className="check-list"
                      style={{ gridTemplateColumns: "1fr", marginTop: 14 }}
                    >
                      {config.guide.details.map((detail) => (
                        <li key={detail}>{detail}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            )}

            <details className="dev-access">
              <summary>
                <div>
                  <strong>Example input and output</strong>
                  <span>View the sample data and expected result in JSON.</span>
                </div>
                <ChevronDown size={19} aria-hidden="true" />
              </summary>
              <div className="dev-access-body support-grid">
                <div>
                  <p className="eyebrow" style={{ marginBottom: 4 }}>
                    Example input
                  </p>
                  <CodeBlock
                    code={exampleText(tool.example, 2)}
                    language="json"
                    title="input.json"
                  />
                </div>
                <div>
                  <p className="eyebrow" style={{ marginBottom: 4 }}>
                    Example output
                  </p>
                  <CodeBlock
                    code={exampleText(meta.exampleOutput, 2)}
                    language="json"
                    title="output.json"
                  />
                </div>
              </div>
            </details>

            <section
              className="support-grid"
              aria-label="Limitations and privacy"
            >
              <div className="panel panel-flat">
                <p className="eyebrow">Limitations</p>
                <h2 style={{ marginTop: 6, fontSize: 24 }}>
                  Know before you rely on it
                </h2>
                <ul
                  className="check-list"
                  style={{ gridTemplateColumns: "1fr", marginTop: 14 }}
                >
                  {config.limitations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                  <li>
                    Input limit: 4 MB serialized · timeout:{" "}
                    {tool.timeoutMs / 1000} seconds.
                  </li>
                </ul>
              </div>
              <div className="panel panel-flat">
                <p className="eyebrow">Privacy & processing</p>
                <h2 style={{ marginTop: 6, fontSize: 24 }}>
                  Processed in your browser
                </h2>
                <div className="prose" style={{ marginTop: 10 }}>
                  <div className="tool-availability">
                    {availablePlatforms.includes("Web") && (
                      <span>
                        <Globe2 size={14} aria-hidden="true" />
                        Web browser
                      </span>
                    )}
                    {availablePlatforms.includes("Mobile") && (
                      <span>
                        <Smartphone size={14} aria-hidden="true" />
                        iOS & Android
                      </span>
                    )}
                    <span>
                      <WifiOff size={14} aria-hidden="true" />
                      Runs locally in your browser
                    </span>
                    <span>
                      <ShieldCheck size={14} aria-hidden="true" />
                      Free · guest-first
                    </span>
                    <span>v{tool.version}</span>
                  </div>
                  <p>{config.privacy}</p>
                  <p>
                    Remote execution through the API, MCP or SDK is a separate,
                    explicit action. Remote calls require an authorized key and
                    are subject to the documented quota and credit rules.
                  </p>
                  <p>
                    Favorites, recents and saved results are stored on this
                    device. You can remove them at any time in the workspace.
                  </p>
                </div>
              </div>
            </section>

            <section aria-labelledby="faq-heading">
              <SectionHeading
                id="faq-heading"
                eyebrow="Questions"
                title={`${tool.name} FAQ`}
              />
              <div className="faq-list">
                {config.faqs.map((faq) => (
                  <details key={faq.q}>
                    <summary>{faq.q}</summary>
                    <p>{faq.a}</p>
                  </details>
                ))}
              </div>
            </section>

            <AdSlot
              placement="tool_related_content"
              pageType={adPageType}
              categoryId={tool.category}
              contentLength={adContentLength}
            />

            {landingLinks.length > 0 && (
              <section aria-labelledby="task-guides-heading">
                <SectionHeading
                  id="task-guides-heading"
                  eyebrow="Task guides"
                  title="Popular uses for this tool"
                />
                <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                  {landingLinks.map((link) => (
                    <Link
                      key={link.slug}
                      href={landingPagePath(link.slug)}
                      className="chip"
                    >
                      {link.h1}
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section aria-labelledby="related-tools-heading">
              <SectionHeading
                id="related-tools-heading"
                eyebrow="Keep going"
                title="Related tools"
                action={
                  <Link
                    href={`/${category.slug}`}
                    className="button button-ghost button-small"
                  >
                    All {category.name} tools
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                }
              />
              {topicLinks.length > 0 && (
                <div className="tool-topics" aria-label="Tool topics">
                  <span className="muted small">Topics</span>
                  {topicLinks.map(({ topicId, subcategory }) => (
                    <Link
                      key={topicId}
                      href={subcategoryHref(category, topicId)}
                      className="chip"
                    >
                      {subcategory.name}
                    </Link>
                  ))}
                </div>
              )}
              <div className="related-chips" style={{ marginBottom: 16 }}>
                {alsoUseful.map((item) => (
                  <Link
                    key={item.id}
                    href={toolHref(item)}
                    className="related-tool-chip"
                  >
                    {item.name}
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                ))}
              </div>
              {finance ? (
                <ToolRows
                  described
                  tools={related.map((item) =>
                    (calculators ? calculatorTool : financeTool)(
                      item,
                      category,
                    ),
                  )}
                />
              ) : (
                <div className="quick-tools-grid">
                  {related.slice(0, 4).map((item) => (
                    <ToolCard key={item.id} tool={item} />
                  ))}
                </div>
              )}
            </section>

            <details className="dev-access">
              <summary>
                <div>
                  <strong>Use this tool from code and AI agents</strong>
                  <span>
                    {remoteExecutable
                      ? "REST API, MCP tool call, TypeScript SDK and CLI examples generated from this tool’s canonical contract. Click to expand."
                      : "This tool runs locally only (browser, CLI and local MCP). Remote REST API and remote MCP are not offered for it. Click to expand local examples."}
                  </span>
                </div>
                <ChevronDown size={19} aria-hidden="true" />
              </summary>
              <div className="dev-access-body">
                <div className="row" style={{ marginTop: 14 }}>
                  <Badge tone="accent">
                    <Code2 size={13} aria-hidden="true" />
                    Agent-compatible
                  </Badge>
                  <Badge tone="neutral">ID: {tool.id}</Badge>
                  {remoteExecutable ? (
                    <>
                      <Badge tone="neutral">Scope: tools:execute</Badge>
                      <Badge tone="neutral">
                        Credits: {tool.credits} per remote call
                      </Badge>
                    </>
                  ) : (
                    <Badge tone="neutral">Local-only execution</Badge>
                  )}
                </div>
                <p
                  className="muted small"
                  style={{ marginTop: 12, maxWidth: "74ch" }}
                >
                  {remoteExecutable
                    ? "Remote tools use the same validated input and output schemas as this page. Remote execution requires an authorized bearer key; local MCP runs without a network request."
                    : "This tool is not exposed on the remote API or remote MCP because it needs local browser/Node capabilities. Use the browser page, local CLI or local MCP server — the same validated schemas apply."}{" "}
                  See the{" "}
                  <Link
                    href={`/developers/tools/${tool.id}`}
                    style={{ textDecoration: "underline" }}
                  >
                    tool contract
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/developers/mcp"
                    style={{ textDecoration: "underline" }}
                  >
                    MCP setup
                  </Link>{" "}
                  for the full guide.
                </p>
                <div className="dev-access-grid">
                  {remoteExecutable && (
                    <div>
                      <h3>REST API</h3>
                      <CodeBlock
                        code={curl}
                        language="bash"
                        title="HTTP request"
                      />
                    </div>
                  )}
                  <div>
                    <h3>MCP tool call</h3>
                    <CodeBlock
                      code={mcpCall}
                      language="json"
                      title="arguments"
                    />
                  </div>
                  {remoteExecutable && (
                    <div>
                      <h3>TypeScript SDK</h3>
                      <CodeBlock
                        code={sdkExample}
                        language="typescript"
                        title="execute.ts"
                      />
                    </div>
                  )}
                  <div>
                    <h3>CLI</h3>
                    <CodeBlock
                      code={cliDisplay}
                      language="bash"
                      title="terminal"
                    />
                  </div>
                </div>
                <div className="row" style={{ marginTop: 16 }}>
                  <Link
                    href={`/developers/tools/${tool.id}`}
                    className="button button-secondary button-small"
                  >
                    API & MCP contract
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                  {remoteExecutable && (
                    <Link
                      href="/developers/playground"
                      className="button button-ghost button-small"
                    >
                      Open API playground
                    </Link>
                  )}
                </div>
              </div>
            </details>
          </div>
        </div>
        <div className="tool-page-rail">
          <AdSlot
            placement="tool_desktop_sidebar"
            pageType={adPageType}
            categoryId={tool.category}
            contentLength={adContentLength}
          />
        </div>
      </div>
    </div>
  );
}
