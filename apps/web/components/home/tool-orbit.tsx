import "./tool-orbit.css";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowUpRight, Asterisk, Pause, Play } from "lucide-react";
import { categoryHref, type publishedCategoryGroups } from "@/lib/catalog";
import { getCategoryIcon } from "@/lib/tool-icons";

// Art direction only. The registry provides availability, labels and URLs.
const positions = [
  ["files", -10, 46],
  ["pdf", 6, 12],
  ["image", -5, 34],
  ["calculators", 5, 0],
  ["text", -6, 36],
  ["developer", 10, 14],
] as const;

export function ToolOrbit({
  categories,
}: {
  categories: ReturnType<typeof publishedCategoryGroups>;
}) {
  return (
    <nav className="home-hero-object" aria-label="Category shortcuts">
      <div className="tool-orbit">
        {positions.map(([id, angle, offset], index) => {
          const category = categories.find(
            (item) => item.id === id && item.toolCount > 0,
          );
          if (!category) return null;
          const Icon = getCategoryIcon(id);
          return (
            <Link
              key={id}
              href={categoryHref(category)}
              prefetch={false}
              aria-label={category.name}
              data-category={id}
              data-pointer={`${category.toolCount} tools ↗`}
              className="orbit-link"
              style={
                {
                  "--tilt": angle + "deg",
                  "--offset": offset + "px",
                  "--delay": index * -0.83 + "s",
                  "--index": index,
                  "--spread": (2.5 - index) * 103 + "%",
                } as CSSProperties
              }
            >
              <span className="tool-icon" aria-hidden="true">
                <Image
                  src={`/gallery/${id}.webp`}
                  alt=""
                  width={508}
                  height={508}
                  unoptimized
                  loading="eager"
                />
                <span className="orbit-label">
                  <Icon size={17} />
                  {category.name}
                </span>
                <ArrowUpRight className="orbit-arrow" size={32} />
              </span>
            </Link>
          );
        })}
      </div>
      <div className="gallery-controls">
        <span className="orbit-core" aria-hidden="true">
          <Asterisk size={23} strokeWidth={3} />
        </span>
        <label className="orbit-pause icon-button">
          <input type="checkbox" aria-label="Pause icon animations" />
          <Pause size={16} aria-hidden="true" />
          <Play size={16} aria-hidden="true" />
        </label>
      </div>
    </nav>
  );
}
