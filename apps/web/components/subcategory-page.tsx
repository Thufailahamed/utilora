import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight, CheckCircle2, Compass, LockKeyhole } from "lucide-react";
import {
  categoryGroups,
  getSubcategoryRoutes,
  getToolsForTopic,
  productCategories,
  type SubcategoryRoute,
} from "@utilora/tool-registry";
import { Badge, Breadcrumbs, SectionHeading } from "@/components/ui/primitives";
import { FinanceTopicHead } from "@/components/finance/topic-head";
import { TopicTiles } from "@/components/finance/look";
import { ToolRows } from "@/components/finance/rows";
import { financeTool } from "@/lib/finance/examples";
import { calculatorTool } from "@/lib/calculators/examples";
import { AdSlot } from "@/components/ads/ad-slot";
import { ToolCard } from "@/components/cards";
import { JsonLd } from "@/components/seo/json-ld";
import { getCategoryIcon } from "@/lib/tool-icons";
import { subcategoryHref } from "@/lib/format";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo";

export function SubcategoryPage({
  category,
  subcategory,
  tools,
}: SubcategoryRoute) {
  const Icon = getCategoryIcon(category.id);
  const group =
    categoryGroups.find((item) => item.id === category.group)?.name ??
    "ZappyKit";
  const toneStyle = {
    "--tone": category.color,
    "--category-tone": category.color,
  } as CSSProperties;
  const description =
    subcategory.description ??
    `Published ${category.name.toLowerCase()} tools tagged ${subcategory.name}.`;
  const siblingSubcategories = category.subcategories
    .filter((item) => item.id !== subcategory.id)
    .map((item) => ({
      subcategory: item,
      tools: getToolsForTopic(category.id, item.id),
    }))
    .filter((item) => item.tools.length > 0);
  const liveCategories = productCategories.filter(
    (item) => item.published && item.id !== category.id,
  );
  const relatedCategories = [
    ...liveCategories.filter((item) => item.group === category.group),
    ...liveCategories.filter((item) => item.group !== category.group),
  ].slice(0, 4);
  const breadcrumbs = [
    { label: "Home", href: "/" },
    { label: "Tools", href: "/tools" },
    { label: category.name, href: `/${category.slug}` },
    { label: subcategory.name },
  ];
  const siblingRoutes = new Map(
    getSubcategoryRoutes()
      .filter((route) => route.category.id === category.id)
      .map((route) => [route.subcategory.id, route]),
  );

  const calculators = category.id === "calculators";
  // Finance and Calculators share their look.
  const finance = category.id === "finance" || calculators;
  const rows = finance
    ? tools.map((tool) => ({
        ...(calculators ? calculatorTool : financeTool)(tool, category),
        topic: subcategory.id,
      }))
    : [];
  const groups = calculators
    ? [...new Set(rows.map((row) => row.group ?? ""))].map((name) => ({
        name,
        id: `set-${name.toLowerCase().replaceAll(" ", "-")}`,
        rows: rows.filter((row) => row.group === name),
      }))
    : [];

  return (
    <div
      className={finance ? "category-page fin fin-topic" : "category-page"}
      style={toneStyle}
    >
      <JsonLd
        data={[
          breadcrumbJsonLd(breadcrumbs),
          collectionPageJsonLd({
            name: `${subcategory.name} — ${category.name} tools`,
            description,
            path: subcategoryHref(category, subcategory.id),
            tools,
          }),
        ]}
      />
      <Breadcrumbs items={breadcrumbs} />

      {finance ? (
        <FinanceTopicHead
          topic={subcategory.id}
          name={subcategory.name}
          description={description}
          count={tools.length}
          category={category}
        />
      ) : (
        <section className="category-hero">
          <div className="category-hero-main">
            <span className="tool-icon" aria-hidden="true">
              <Icon size={29} />
            </span>
            <div>
              <p className="eyebrow">
                {group} · {category.name} subcategory
              </p>
              <h1>{subcategory.name}</h1>
              <p>{description}</p>
            </div>
          </div>
          <div className="category-hero-side">
            <Badge tone="success">Live</Badge>
            <div className="category-hero-count">
              <strong>{tools.length}</strong> published{" "}
              {tools.length === 1 ? "tool" : "tools"}
            </div>
            <Link
              href={`/${category.slug}`}
              className="button button-secondary button-small"
            >
              All {category.name} tools
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}

      <section
        className="category-section"
        aria-labelledby="subcategory-tools-heading"
      >
        <SectionHeading
          id="subcategory-tools-heading"
          eyebrow={`${subcategory.name} tools`}
          title={
            finance
              ? tools.length === 1
                ? "1 calculator"
                : `${tools.length} calculators`
              : `Use ${subcategory.name.toLowerCase()} tools for ${category.name.toLowerCase()}`
          }
          description={
            finance
              ? "The figure on each card is the answer to the example that the calculator opens with."
              : `Published tools tagged ${subcategory.name} in ${category.name}. Every tool listed here is validated and runs in your browser.`
          }
        />
        {finance ? (
          groups.length > 1 ? (
            <>
              <nav className="fin-jump" aria-label="Groups on this page">
                {groups.map((g) => (
                  <a key={g.id} href={`#${g.id}`}>
                    {g.name} <small>{g.rows.length}</small>
                  </a>
                ))}
              </nav>
              {groups.map((g) => (
                <section
                  key={g.id}
                  id={g.id}
                  className="fin-set"
                  aria-labelledby={`${g.id}-name`}
                >
                  <h3 id={`${g.id}-name`}>{g.name}</h3>
                  <ToolRows tools={g.rows} />
                </section>
              ))}
            </>
          ) : (
            <ToolRows described tools={rows} />
          )
        ) : (
          <div className="tool-grid">
            {tools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        )}
      </section>

      {siblingSubcategories.length > 0 && (
        <section
          className="category-section"
          aria-labelledby="sibling-subcategories-heading"
        >
          <SectionHeading
            id="sibling-subcategories-heading"
            eyebrow="Keep browsing"
            title={
              finance
                ? `Other ${category.name} topics`
                : `Other ${category.name} subcategories`
            }
            description={
              finance
                ? "Each drawing is the example result of a calculator inside."
                : `Related tasks in ${category.name}, each backed by published tools.`
            }
            action={
              <Link
                href={`/${category.slug}`}
                className="button button-ghost button-small"
              >
                All {category.name} tools
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            }
          />
          {finance ? (
            <TopicTiles
              even
              category={category.slug}
              topics={siblingSubcategories.map(
                ({ subcategory: item, tools }) => ({
                  id: item.id,
                  name: item.name,
                  description: item.description,
                  count: tools.length,
                }),
              )}
            />
          ) : (
            <div className="task-grid">
              {siblingSubcategories.map(
                ({ subcategory: item, tools: matches }) => {
                  const route = siblingRoutes.get(item.id);
                  return (
                    <Link
                      key={item.id}
                      href={subcategoryHref(category, item.id)}
                      className="task-card"
                    >
                      <div className="task-card-top">
                        <strong>{item.name}</strong>
                        <Badge tone="success">{matches.length}</Badge>
                      </div>
                      <p>
                        {item.description ?? route?.subcategory.description}
                      </p>
                      <span className="task-card-action">
                        Open{" "}
                        {matches.length === 1
                          ? "tool"
                          : `${matches.length} tools`}
                        <ArrowRight size={13} aria-hidden="true" />
                      </span>
                    </Link>
                  );
                },
              )}
            </div>
          )}
        </section>
      )}

      <section
        className="category-section"
        aria-labelledby="subcategory-about-heading"
      >
        <div className="category-explainer-grid">
          <div className="panel panel-flat">
            <p className="eyebrow">About this subcategory</p>
            <h2
              id="subcategory-about-heading"
              style={{ marginTop: 6, fontSize: 24 }}
            >
              {subcategory.name} in {category.name}
            </h2>
            <div className="prose" style={{ marginTop: 10 }}>
              <p>{description}</p>
              <p>
                These tools are part of{" "}
                <Link
                  href={`/${category.slug}`}
                  style={{ textDecoration: "underline" }}
                >
                  {category.name}
                </Link>{" "}
                and use the same canonical registry contracts as the website,
                REST API, MCP servers, SDKs and CLI.
              </p>
            </div>
          </div>
          <div className="panel panel-flat">
            <p className="eyebrow">Processing & privacy</p>
            <h2 style={{ marginTop: 6, fontSize: 24 }}>
              What happens to your input
            </h2>
            <ul
              className="check-list"
              style={{ gridTemplateColumns: "1fr", margin: "14px 0 0" }}
            >
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                These browser tools process your input on this device.
              </li>
              <li>
                <LockKeyhole size={16} aria-hidden="true" />
                The tool interface does not upload inputs to ZappyKit servers.
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                Remote API execution only happens when you explicitly call the
                API or playground with an authorized key.
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                Favorites, recents and saved results stay in local storage
                unless you choose to share them.
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section
        className="category-section"
        aria-labelledby="subcategory-related-heading"
      >
        <SectionHeading
          id="subcategory-related-heading"
          eyebrow="Keep exploring"
          title="Related live categories"
          action={
            <Link href="/explore" className="button button-ghost button-small">
              <Compass size={15} aria-hidden="true" />
              All divisions
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          }
        />
        <div className="category-related-grid">
          {relatedCategories.map((item) => {
            const RelatedIcon = getCategoryIcon(item.id);
            return (
              <Link
                key={item.id}
                href={`/${item.slug}`}
                className="related-category"
              >
                <span
                  className="tool-icon"
                  style={{ "--tone": item.color } as CSSProperties}
                  aria-hidden="true"
                >
                  <RelatedIcon size={17} />
                </span>
                <span>{item.name}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </section>

      <AdSlot
        placement="category_below_content"
        pageType="subcategory"
        categoryId={category.id}
        contentLength={Math.max(900, tools.length * 140)}
      />
    </div>
  );
}
