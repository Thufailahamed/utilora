import "@/components/home/home.css";
import "./pdf-tool.css";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import {
  getRelatedTools,
  registry,
  type RegisteredTool,
} from "@utilora/tool-registry";
import { toolPageTypeForCategory } from "@utilora/product-infrastructure";
import { AdSlot } from "@/components/ads/ad-slot";
import { WeightText } from "@/components/home/weight-text";
import { JsonLd } from "@/components/seo/json-ld";
import { ToolSignals } from "@/components/tool/tool-signals";
import { CodeBlock } from "@/components/ui/code-block";
import { CollectionPicker } from "@/components/ui/collection-picker";
import { FavoriteButton } from "@/components/ui/favorite-button";
import { Breadcrumbs } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import type { ClientTool } from "@/lib/client-tool";
import type { ToolUiConfig } from "@/lib/tool-ui";
import { getLandingPagesForTool, landingPagePath } from "@/lib/landing-pages";
import { PdfIcon } from "./pdf-icon";
import { PdfWorkbench } from "./tool/workbench";

type Snippet = { title: string; language: string; code: string };

/** One frame for all PDF tools: the work first, everything else below it. */
export function PdfToolPage({
  tool,
  clientTool,
  config,
  breadcrumbs,
  jsonLd,
  snippets,
  contentLength,
}: {
  tool: RegisteredTool;
  clientTool: ClientTool;
  config: ToolUiConfig;
  breadcrumbs: { label: string; href?: string }[];
  jsonLd: object[];
  snippets: Snippet[];
  contentLength: number;
}) {
  const siblings = registry
    .filter((item) => item.category === "pdf")
    .map(({ id, name, slug }) => ({ id, name, slug }));
  const related = getRelatedTools(tool, registry.length)
    .filter((item) => item.category === "pdf")
    .slice(0, 8);
  const landingLinks = getLandingPagesForTool(tool.id);
  const ad = {
    pageType: toolPageTypeForCategory(tool.category),
    categoryId: tool.category,
    contentLength,
  };
  return (
    <div className="ut pp">
      <JsonLd data={jsonLd} />
      <Breadcrumbs items={breadcrumbs} />
      <ToolSignals toolId={tool.id} categoryId={tool.category} />

      <PdfWorkbench
        tool={clientTool}
        runLabel={config.runLabel}
        siblings={siblings}
      >
        <header className="pt-head">
          <PdfIcon id={tool.id} />
          <h1>{tool.name}</h1>
          <p>{tool.description}</p>
        </header>
        <div className="pt-actions">
          <FavoriteButton toolId={tool.id} toolName={tool.name} />
          <CollectionPicker toolId={tool.id} toolName={tool.name} />
          <ShareButton
            title={`${tool.name} — ZappyKit`}
            text={tool.description}
          />
        </div>
      </PdfWorkbench>

      <AdSlot placement="tool_below_result" {...ad} />

      <section className="pp-steps" aria-labelledby="pp-steps-title">
        <h2 id="pp-steps-title">
          <WeightText>How it works.</WeightText>
        </h2>
        <ol>
          {config.howTo.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="pp-know" aria-labelledby="pp-know-title">
        <h2 id="pp-know-title">
          <WeightText>Good to know.</WeightText>
        </h2>
        <div>
          <ul>
            {config.limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>{config.privacy}</p>
        </div>
      </section>

      <section className="pp-faq" aria-labelledby="pp-faq-title">
        <h2 id="pp-faq-title">
          <WeightText>Questions.</WeightText>
        </h2>
        <div>
          {config.faqs.map((faq) => (
            <details key={faq.q}>
              <summary>
                {faq.q}
                <Plus aria-hidden="true" />
              </summary>
              <p>{faq.a}</p>
            </details>
          ))}
          <details>
            <summary>
              Use {tool.name} from code or an AI agent
              <Plus aria-hidden="true" />
            </summary>
            <div className="pp-code">
              <p>
                Same inputs, same result as this page. The{" "}
                <Link href={`/developers/tools/${tool.id}`}>tool contract</Link>{" "}
                lists every field, and the{" "}
                <Link href="/developers/mcp">MCP guide</Link> covers agents.
              </p>
              {snippets.map((snippet) => (
                <CodeBlock key={snippet.title} {...snippet} />
              ))}
            </div>
          </details>
        </div>
      </section>

      <AdSlot placement="tool_related_content" {...ad} />

      {landingLinks.length > 0 && (
        <section className="pp-steps" aria-labelledby="pdf-task-guides-title">
          <h2 id="pdf-task-guides-title">
            <WeightText>Task guides.</WeightText>
          </h2>
          <ul>
            {landingLinks.map((link) => (
              <li key={link.slug}>
                <Link href={landingPagePath(link.slug)}>
                  {link.h1} — {link.description}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav className="pp-more" aria-labelledby="pp-more-title">
        <header className="ut-head">
          <h2 id="pp-more-title">
            <WeightText>Often next.</WeightText>
          </h2>
          <Link href="/pdf" className="ut-btn">
            All PDF tools <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </header>
        <ul>
          {related.map((item) => (
            <li key={item.id}>
              <Link href={`/pdf/${item.slug}`}>
                <PdfIcon id={item.id} />
                <strong>{item.name}</strong>
                <span>{item.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
