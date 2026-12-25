import Link from "next/link";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  LockKeyhole,
  Wrench,
} from "lucide-react";
import {
  categoryGroups,
  editorialCollections,
  getTool,
  productCategories,
  registry,
  type CategoryDefinition,
  type RegisteredTool,
} from "@utilora/tool-registry";
import {
  Badge,
  Breadcrumbs,
  Callout,
  EmptyState,
  SectionHeading,
} from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { CategoryCard, ToolCard } from "@/components/cards";
import { ToolsDirectory } from "@/components/tools-directory";
import { UniversalConversionSearch } from "@/components/converters/universal-conversion-search";
import { ConverterActivity } from "@/components/converters/converter-activity";
import { ConverterWorkspace } from "@/components/tool/converter-workspace";
import { DeveloperToolbox } from "@/components/converters/developer-toolbox";
import { GeneratorToolbox } from "@/components/generators/generator-toolbox";
import { FinanceHub } from "@/components/finance/finance-hub";
import { DailyHub } from "@/components/daily/daily-hub";
import {
  DEVELOPER_CAPABILITIES,
  DEVELOPER_GROUPS,
} from "@utilora/text-engine/developer";
import {
  GENERATOR_CAPABILITIES,
  GENERATOR_GROUPS,
} from "@utilora/text-engine/generator";
import { DAILY_CAPABILITIES } from "@utilora/calculator-engine/daily/catalog";
import { getToolUi } from "@/lib/tool-ui";
import type { ClientTool } from "@/lib/client-tool";
import { JsonLd } from "@/components/seo/json-ld";
import { getCategoryIcon } from "@/lib/tool-icons";
import { subcategoryHref, toolsInCategory } from "@/lib/catalog";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo";
import type { DirectoryFilters } from "@/lib/filters";

function categoryGroupLabel(category: CategoryDefinition) {
  return (
    categoryGroups.find((group) => group.id === category.group)?.name ??
    "Utilora"
  );
}

function relatedCategories(category: CategoryDefinition) {
  const sameGroup = productCategories.filter(
    (item) =>
      item.id !== category.id &&
      item.group === category.group &&
      item.published,
  );
  const otherLive = productCategories.filter(
    (item) =>
      item.id !== category.id &&
      item.group !== category.group &&
      item.published,
  );
  return [...sameGroup, ...otherLive].slice(0, 4);
}

const previewCopy: Record<
  string,
  {
    title: string;
    description: string;
    slots?: { name: string; description: string }[];
  }
> = {
  studio: {
    title: "An application-style workspace, not another form",
    description:
      "Creative studios need canvases, layers, persistent assets and clear export steps. The layout foundation below shows the planned workspace areas; nothing in this section is interactive or published.",
    slots: [
      {
        name: "Image studio",
        description: "Open an image, make adjustments and export a copy.",
      },
      {
        name: "Layers & assets",
        description: "Keep reusable elements and edit history together.",
      },
      {
        name: "Document studio",
        description: "Compose, polish and export structured documents.",
      },
    ],
  },
  games: {
    title: "Game discovery foundations",
    description:
      "This discovery layout is ready for categories, recently played games and favorites. No games are published, so no playable previews or history are shown.",
  },
  templates: {
    title: "A template gallery that never shows placeholders as products",
    description:
      "The gallery supports previews, categories, formats and editing availability. It stays in an explicit empty state until real templates are published.",
  },
  learning: {
    title: "Learning layouts with honest empty states",
    description:
      "Subject areas, simulations and practice experiences will live here. Today you can use the published study tools below while the interactive lessons are being built.",
  },
  documents: {
    title: "Built around document tasks",
    description:
      "PDF tools will be organized around the task you are trying to finish — convert, edit, organize, compress, extract or protect. None of these tasks are available yet.",
  },
};

function PlannedPreview({ category }: { category: CategoryDefinition }) {
  const copy = previewCopy[category.template] ?? {
    title: `${category.name} foundations`,
    description:
      "The product structure for this division is ready. It will show real tools only after they are implemented, validated and published to the registry.",
  };
  const slots =
    copy.slots ??
    category.subcategories.map((subcategory) => ({
      name: subcategory.name,
      description:
        subcategory.description ?? "Planned capability for this division.",
    }));

  return (
    <section className="category-section" aria-labelledby="preview-heading">
      <SectionHeading
        id="preview-heading"
        eyebrow="Planned experience"
        title={copy.title}
        description={copy.description}
      />
      {category.template === "games" && (
        <div className="gallery-shell" style={{ marginBottom: 14 }}>
          <div className="row-between">
            <div>
              <p className="eyebrow">Your games</p>
              <h3 style={{ marginTop: 4 }}>Recently played & favorites</h3>
            </div>
            <Badge tone="outline">0 games published</Badge>
          </div>
          <div style={{ marginTop: 14 }}>
            <EmptyState
              compact
              icon={<Wrench size={20} />}
              title="No games published yet"
              description="Recently played games and favorites will appear here from real activity once games launch."
            />
          </div>
        </div>
      )}
      {category.template === "templates" && (
        <div className="gallery-shell" style={{ marginBottom: 14 }}>
          <div className="row-between">
            <div>
              <p className="eyebrow">Template gallery</p>
              <h3 style={{ marginTop: 4 }}>Browse by category</h3>
            </div>
            <Badge tone="outline">0 templates published</Badge>
          </div>
          <div
            className="gallery-filter-row"
            aria-label="Planned template filters"
          >
            <span className="chip">All formats (0)</span>
            {category.subcategories.map((subcategory) => (
              <span className="chip" key={subcategory.id}>
                {subcategory.name} (0)
              </span>
            ))}
          </div>
          <EmptyState
            compact
            icon={<Wrench size={20} />}
            title="No templates to show yet"
            description="Template previews will appear here only after editable, tested templates are available."
          />
        </div>
      )}
      <div className="preview-layout">
        {slots.map((slot) => (
          <div className="preview-slot" key={slot.name}>
            <div className="preview-slot-top">
              <span className="eyebrow">Planned</span>
              <Wrench size={16} aria-hidden="true" />
            </div>
            <div>
              <h3>{slot.name}</h3>
              <p>{slot.description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function CategoryExplainer({ category }: { category: CategoryDefinition }) {
  return (
    <section
      className="category-section"
      aria-labelledby="about-category-heading"
    >
      <div className="category-explainer-grid">
        <div className="panel panel-flat">
          <p className="eyebrow">About this division</p>
          <h2
            id="about-category-heading"
            style={{ marginTop: 6, fontSize: 24 }}
          >
            {category.name} on Utilora
          </h2>
          <div className="prose" style={{ marginTop: 10 }}>
            <p>{category.description}</p>
            <p>
              Published tools in this division follow the same canonical
              contracts across the web app, API, MCP, SDKs and CLI. Category
              pages only list tools that pass registry validation and are marked
              as published.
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
              Browser tools in this directory run on this device.
            </li>
            <li>
              <LockKeyhole size={16} aria-hidden="true" />
              The tool interface does not upload inputs to Utilora servers.
            </li>
            <li>
              <CheckCircle2 size={16} aria-hidden="true" />
              Remote API execution only happens when you explicitly call the API
              or playground with an authorized key.
            </li>
            <li>
              <CheckCircle2 size={16} aria-hidden="true" />
              Favorites, recents and saved results stay in local storage unless
              you choose to share a result.
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function RelatedCategories({ category }: { category: CategoryDefinition }) {
  const related = relatedCategories(category);
  return (
    <section
      className="category-section"
      aria-labelledby="related-categories-heading"
    >
      <SectionHeading
        id="related-categories-heading"
        eyebrow="Keep exploring"
        title="Related categories"
        action={
          <Link href="/explore" className="button button-ghost button-small">
            <Compass size={15} aria-hidden="true" />
            All divisions
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        }
      />
      <div className="category-related-grid">
        {related.map((item) => {
          const Icon = getCategoryIcon(item.id);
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
                <Icon size={17} />
              </span>
              <span>{item.name}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function StudyTools() {
  const tools = ["percentage_calculator", "unit_converter", "word_counter"]
    .map((id) => getTool(id))
    .filter((tool): tool is RegisteredTool => Boolean(tool));
  return (
    <section className="category-section" aria-labelledby="study-tools-heading">
      <SectionHeading
        id="study-tools-heading"
        eyebrow="Available now"
        title="Study helpers you can use today"
        description="These published tools are useful while the interactive learning experiences are being prepared."
      />
      <div className="tool-grid">
        {tools.map((tool) => (
          <ToolCard key={tool.id} tool={tool} />
        ))}
      </div>
    </section>
  );
}

export function CategoryPage({ category }: { category: CategoryDefinition }) {
  const tools = toolsInCategory(category.id);
  const Icon = getCategoryIcon(category.id);
  const group = categoryGroupLabel(category);
  const toneStyle = {
    "--tone": category.color,
    "--category-tone": category.color,
  } as CSSProperties;
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Tools", href: "/tools" },
    { label: category.name },
  ];
  const subcategoryLinks = category.published
    ? category.subcategories
        .map((subcategory) => ({
          subcategory,
          matches: tools.filter((tool) => tool.topics.includes(subcategory.id)),
        }))
        .filter((item) => item.matches.length > 0)
    : [];
  const quickTool =
    category.id === "converters" ? getTool("unit_converter") : undefined;
  const quickConfig = quickTool ? getToolUi(quickTool.id) : undefined;
  const quickClientTool: ClientTool | null =
    quickTool && quickConfig
      ? (JSON.parse(
          JSON.stringify({
            id: quickTool.id,
            name: quickTool.name,
            slug: quickTool.slug,
            category: quickTool.category,
            fields: quickTool.fields,
            example: quickTool.example,
            processing: quickTool.processing,
            timeoutMs: quickTool.timeoutMs,
            version: quickTool.version,
          }),
        ) as ClientTool)
      : null;
  const converterLinks = registry
    .filter((tool) => tool.category === "converters")
    .map((tool) => ({
      id: tool.id,
      name: tool.name,
      href: `/converters/${tool.slug}`,
    }));
  const popularPairs = [
    ["Inches to centimeters", "/converters/length"],
    ["Kilograms to pounds", "/converters/length"],
    ["Celsius to Fahrenheit", "/converters/length"],
    ["Acres to perches", "/converters/construction"],
    ["Square feet to square meters", "/converters/construction"],
    ["Cups to grams", "/converters/cooking"],
    ["MB to GB", "/converters/digital"],
    ["Binary to decimal", "/converters/digital"],
  ] as const;
  const developerCatalog =
    category.id === "developer"
      ? DEVELOPER_CAPABILITIES.flatMap((capability) => {
          const tool = getTool(capability.toolId);
          if (!tool) return [];
          const group = DEVELOPER_GROUPS.find(
            (item) => item.id === capability.group,
          );
          return [
            {
              id: capability.id,
              label: capability.label,
              group: capability.group,
              groupName: group?.shortName ?? capability.group,
              toolId: tool.id,
              toolName: tool.name,
              toolHref: `/${tool.category}/${tool.slug}`,
              description: capability.description,
              keywords: [...capability.keywords],
            },
          ];
        })
      : [];
  const generatorCatalog =
    category.id === "generators"
      ? GENERATOR_CAPABILITIES.flatMap((capability) => {
          const tool = getTool(capability.toolId);
          if (!tool) return [];
          const group = GENERATOR_GROUPS.find(
            (item) => item.id === capability.group,
          );
          return [
            {
              id: capability.id,
              label: capability.label,
              group: capability.group,
              groupName: group?.shortName ?? capability.group,
              toolId: tool.id,
              toolName: tool.name,
              toolHref: `/${tool.category}/${tool.slug}`,
              description: capability.description,
              keywords: [...capability.keywords],
              formats: [...capability.formats],
            },
          ];
        })
      : [];
  const financeGroups =
    category.id === "finance"
      ? category.subcategories.map((subcategory) => ({
          id: subcategory.id,
          name: subcategory.name,
          description: subcategory.description ?? "",
          count: tools.filter((tool) => tool.topics.includes(subcategory.id))
            .length,
        }))
      : [];
  const financeTools =
    category.id === "finance"
      ? tools.map((tool) => {
          const topic =
            category.subcategories.find((subcategory) =>
              tool.topics.includes(subcategory.id),
            ) ?? category.subcategories[0];
          return {
            id: tool.id,
            name: tool.name,
            slug: tool.slug,
            description: tool.description,
            topic: topic?.id ?? "budgeting",
            topicName: topic?.name ?? "Finance",
          };
        })
      : [];
  const dailyGroups =
    category.id === "daily"
      ? category.subcategories.map((subcategory) => ({
          id: subcategory.id,
          name: subcategory.name,
          description: subcategory.description ?? "",
          count: tools.filter((tool) => tool.topics.includes(subcategory.id))
            .length,
        }))
      : [];
  const dailyTools =
    category.id === "daily"
      ? tools.map((tool) => {
          const topic =
            category.subcategories.find((subcategory) =>
              tool.topics.includes(subcategory.id),
            ) ?? category.subcategories[0];
          return {
            id: tool.id,
            name: tool.name,
            slug: tool.slug,
            description: tool.description,
            topic: topic?.id ?? "time",
            topicName: topic?.name ?? "Daily",
            href: `/daily/${tool.slug}`,
          };
        })
      : [];
  const dailyReused =
    category.id === "daily"
      ? DAILY_CAPABILITIES.filter(
          (capability) => !capability.href.startsWith("/daily/"),
        ).map((capability) => ({
          id: capability.specId,
          label: capability.label,
          description: capability.description,
          href: capability.href,
        }))
      : [];
  const hasCustomHub = category.id === "finance" || category.id === "daily";
  const jsonLd = category.published
    ? [
        breadcrumbJsonLd(breadcrumbItems),
        collectionPageJsonLd({
          name: `${category.name} tools`,
          description: category.summary,
          path: `/${category.slug}`,
          tools,
        }),
      ]
    : breadcrumbJsonLd(breadcrumbItems);

  if (!category.published) {
    const live = productCategories.filter((item) => item.published);
    return (
      <div className="category-page" style={toneStyle}>
        <JsonLd data={jsonLd} />
        <Breadcrumbs items={breadcrumbItems} />
        <section className="category-hero">
          <div className="category-hero-main">
            <span className="tool-icon" aria-hidden="true">
              <Icon size={29} />
            </span>
            <div>
              <p className="eyebrow">{group} · In development</p>
              <h1>{category.name}</h1>
              <p>{category.description}</p>
            </div>
          </div>
          <div className="category-hero-side">
            <Badge tone="outline">In development</Badge>
            <div className="category-hero-count">
              <strong>0</strong> published tools
            </div>
          </div>
        </section>

        <div className="category-section">
          <Callout
            title="Nothing is published in this division yet"
            tone="warning"
          >
            This page describes the planned structure for {category.name}. It
            intentionally shows no tool cards and no working controls until a
            real tool is implemented, validated and published. This page is
            excluded from search indexing.
          </Callout>
        </div>

        {category.template === "learning" && <StudyTools />}
        <PlannedPreview category={category} />

        <section
          className="category-section"
          aria-labelledby="available-elsewhere-heading"
        >
          <SectionHeading
            id="available-elsewhere-heading"
            eyebrow="Available today"
            title={`${live.length} categories are live right now`}
            description="Continue with a published category. Every tool listed there is validated and usable immediately."
            action={
              <Link
                href="/tools"
                className="button button-secondary button-small"
              >
                Browse all {registry.length} tools
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            }
          />
          <div className="category-grid-modern category-grid-modern-4">
            {live.slice(0, 8).map((item) => (
              <CategoryCard
                key={item.id}
                category={item}
                toolCount={toolsInCategory(item.id).length}
              />
            ))}
          </div>
        </section>

        <RelatedCategories category={category} />
      </div>
    );
  }

  const initialFilters: DirectoryFilters = {
    q: "",
    category: category.id,
    topic: "",
    platform: "",
    sort: "relevance",
    view: "grid",
    offline: false,
    favorites: false,
  };

  const tasks = (category.taskGroups ?? []).map((task) => {
    const subcategory = category.subcategories.find(
      (item) => item.name.toLowerCase() === task.toLowerCase(),
    );
    const matches = subcategory
      ? tools.filter((tool) => tool.topics.includes(subcategory.id))
      : [];
    return { task, subcategory, matches };
  });

  return (
    <div className="category-page" style={toneStyle}>
      <JsonLd data={jsonLd} />
      <Breadcrumbs items={breadcrumbItems} />
      <section className="category-hero">
        <div className="category-hero-main">
          <span className="tool-icon" aria-hidden="true">
            <Icon size={29} />
          </span>
          <div>
            <p className="eyebrow">{group}</p>
            <h1>{category.name}</h1>
            <p>{category.description}</p>
          </div>
        </div>
        <div className="category-hero-side">
          <Badge tone="success">Live</Badge>
          <div className="category-hero-count">
            <strong>{tools.length}</strong> published{" "}
            {tools.length === 1 ? "tool" : "tools"}
          </div>
          {editorialCollections.some((collection) =>
            collection.toolIds.some((id) =>
              tools.some((tool) => tool.id === id),
            ),
          ) && (
            <Link
              href="/collections"
              className="button button-secondary button-small"
            >
              Featured in collections
            </Link>
          )}
        </div>
      </section>

      {category.id === "finance" && financeTools.length > 0 && (
        <FinanceHub tools={financeTools} groups={financeGroups} />
      )}

      {category.id === "converters" && (
        <>
          <section
            className="category-section"
            aria-labelledby="universal-conversion-heading"
          >
            <SectionHeading
              id="universal-conversion-heading"
              eyebrow="Universal search"
              title="Convert anything you can name"
              description="Type a value, a source unit and a target unit. The parser is deterministic and runs locally; no AI service is required."
            />
            <UniversalConversionSearch />
          </section>

          <section
            className="category-section"
            aria-labelledby="popular-pairs-heading"
          >
            <SectionHeading
              id="popular-pairs-heading"
              eyebrow="Popular conversions"
              title="Start with a common pair"
              description="Open a converter family with the units you need already supported."
            />
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              {popularPairs.map(([label, href]) => (
                <Link key={label} href={href} className="chip">
                  {label}
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>

          {quickClientTool && quickConfig?.converter && (
            <section
              className="category-section"
              aria-labelledby="quick-conversion-heading"
            >
              <SectionHeading
                id="quick-conversion-heading"
                eyebrow="Quick workspace"
                title="Try a conversion now"
                description="Pick a capability, enter a value and see the result update instantly."
              />
              <ConverterWorkspace tool={quickClientTool} config={quickConfig} />
            </section>
          )}

          <ConverterActivity tools={converterLinks} />
        </>
      )}

      {category.id === "developer" && developerCatalog.length > 0 && (
        <DeveloperToolbox capabilities={developerCatalog} />
      )}

      {category.id === "generators" && generatorCatalog.length > 0 && (
        <GeneratorToolbox capabilities={generatorCatalog} />
      )}

      {category.id === "daily" && dailyTools.length > 0 && (
        <DailyHub
          tools={dailyTools}
          groups={dailyGroups}
          reused={dailyReused}
        />
      )}

      {hasCustomHub && (
        <AdSlot
          placement="category_infeed"
          pageType="category"
          categoryId={category.id}
          contentLength={Math.max(1200, tools.length * 140)}
        />
      )}

      {!hasCustomHub && tasks.length > 0 && (
        <section
          className="category-section"
          aria-labelledby="task-groups-heading"
        >
          <SectionHeading
            id="task-groups-heading"
            eyebrow="Browse by task"
            title={`What do you need to do in ${category.name}?`}
            description="Tasks with published tools open a dedicated subcategory page. Planned tasks are clearly labelled and have no tool cards."
          />
          <div className="task-grid">
            {tasks.map(({ task, subcategory, matches }) =>
              matches.length > 0 && subcategory ? (
                <Link
                  key={task}
                  href={subcategoryHref(category, subcategory.id)}
                  className="task-card"
                >
                  <div className="task-card-top">
                    <strong>{task}</strong>
                    <Badge tone="success">{matches.length}</Badge>
                  </div>
                  <p>{subcategory.description}</p>
                  <span className="task-card-action">
                    Open{" "}
                    {matches.length === 1 ? "tool" : `${matches.length} tools`}
                    <ArrowRight size={13} aria-hidden="true" />
                  </span>
                </Link>
              ) : (
                <div key={task} className="task-card is-planned">
                  <div className="task-card-top">
                    <strong>{task}</strong>
                    <Badge tone="outline">Planned</Badge>
                  </div>
                  <p>
                    {subcategory?.description ??
                      "No published tool covers this task yet."}
                  </p>
                </div>
              ),
            )}
          </div>
        </section>
      )}

      {!hasCustomHub && tasks.length === 0 && subcategoryLinks.length > 0 && (
        <section
          className="category-section"
          aria-labelledby="subcategory-links-heading"
        >
          <SectionHeading
            id="subcategory-links-heading"
            eyebrow="Browse by subcategory"
            title={`Explore ${category.name.toLowerCase()} by topic`}
            description="Each subcategory page collects the published tools for that task and links back to the rest of the division."
          />
          <div className="task-grid">
            {subcategoryLinks.map(({ subcategory, matches }) => (
              <Link
                key={subcategory.id}
                href={subcategoryHref(category, subcategory.id)}
                className="task-card"
              >
                <div className="task-card-top">
                  <strong>{subcategory.name}</strong>
                  <Badge tone="success">{matches.length}</Badge>
                </div>
                <p>{subcategory.description}</p>
                <span className="task-card-action">
                  Open{" "}
                  {matches.length === 1 ? "tool" : `${matches.length} tools`}
                  <ArrowRight size={13} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!hasCustomHub && (
        <section
          className="category-section"
          aria-labelledby="category-tools-heading"
        >
          <SectionHeading
            id="category-tools-heading"
            eyebrow={`${category.name} tools`}
            title={`All ${category.name.toLowerCase()} tools`}
            description="Search within this category, narrow by subcategory and open a tool to run it."
          />
          <ToolsDirectory
            initialFilters={initialFilters}
            lockedCategory={category.id}
            categoryMode
            adPageType="category"
            adCategoryId={category.id}
            adContentLength={Math.max(1200, tools.length * 140)}
          />
        </section>
      )}

      <CategoryExplainer category={category} />
      <RelatedCategories category={category} />
      <AdSlot
        placement="category_below_content"
        pageType="category"
        categoryId={category.id}
        contentLength={Math.max(1200, tools.length * 140)}
      />
    </div>
  );
}
