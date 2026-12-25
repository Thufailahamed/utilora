import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight, ArrowUpRight, Layers } from "lucide-react";
import type {
  CatalogCategory as CategoryDefinition,
  CatalogCollection as EditorialCollection,
  CatalogTool as RegisteredTool,
} from "@utilora/tool-registry/catalog";
import {
  categoryHref,
  categoryTone,
  toolAvailability,
  toolHref,
  toolRunsLocally,
} from "@/lib/format";
import { getCategoryIcon, getToolIcon } from "@/lib/tool-icons";
import { FavoriteButton } from "./ui/favorite-button";
import { cx } from "./ui/primitives";

export function ToolCard({
  tool,
  variant = "grid",
  showCategory = true,
  showFavorite = true,
  className,
}: {
  tool: RegisteredTool;
  variant?: "grid" | "list" | "compact";
  showCategory?: boolean;
  showFavorite?: boolean;
  className?: string;
}) {
  const Icon = getToolIcon(tool.id);
  const availability = toolAvailability(tool);
  const local = toolRunsLocally(tool);
  const style = {
    "--tone": categoryTone({ id: tool.category }),
  } as CSSProperties;
  return (
    <article
      className={cx("tool-card", `tool-card-${variant}`, className)}
      data-category={tool.category}
      data-tool={tool.id}
      style={style}
    >
      <div className="tool-card-top">
        <span className="tool-icon" aria-hidden="true">
          <Icon size={variant === "compact" ? 20 : 25} strokeWidth={2} />
        </span>
        {showFavorite && (
          <FavoriteButton toolId={tool.id} toolName={tool.name} />
        )}
      </div>
      <div className="tool-card-body">
        <h3>
          <Link href={toolHref(tool)}>
            {tool.name}
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </h3>
        <p>{tool.description}</p>
      </div>
      <div className="tool-card-meta">
        {showCategory && <span className="meta-category">{tool.category}</span>}
        <span>{availability.join(" · ")}</span>
        {local && <span>Runs locally</span>}
      </div>
    </article>
  );
}

export function CategoryCard({
  category,
  toolCount,
  className,
}: {
  category: CategoryDefinition;
  toolCount: number;
  className?: string;
}) {
  const Icon = getCategoryIcon(category.id);
  const style = { "--tone": category.color } as CSSProperties;
  return (
    <Link
      href={categoryHref(category)}
      className={cx("category-card", className)}
      style={style}
      data-category={category.id}
    >
      <span className="tool-icon category-card-icon" aria-hidden="true">
        <Icon size={24} strokeWidth={1.9} />
      </span>
      <span className="category-card-copy">
        <strong>{category.name}</strong>
        <span>{category.summary}</span>
      </span>
      <span className="category-card-meta">
        {toolCount} {toolCount === 1 ? "tool" : "tools"}
        <ArrowRight size={15} aria-hidden="true" />
      </span>
    </Link>
  );
}

export function CollectionCard({
  collection,
  toolCount,
  variant = "default",
}: {
  collection: EditorialCollection;
  toolCount: number;
  variant?: "default" | "wide";
}) {
  return (
    <Link
      href={`/collections/${collection.slug}`}
      className={cx(
        "collection-card",
        variant === "wide" && "collection-card-wide",
      )}
    >
      <span className="collection-card-icon" aria-hidden="true">
        <Layers size={20} />
      </span>
      <span className="collection-card-body">
        <span className="eyebrow">{collection.label}</span>
        <strong>{collection.name}</strong>
        <span className="collection-card-description">
          {collection.description}
        </span>
      </span>
      <span className="collection-card-meta">
        {toolCount} {toolCount === 1 ? "tool" : "tools"}
        <ArrowUpRight size={16} aria-hidden="true" />
      </span>
    </Link>
  );
}
