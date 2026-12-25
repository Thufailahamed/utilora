import Link from "next/link";
import type { CSSProperties } from "react";
import {
  COLLECTIONS,
  inCollection,
  STUDIO_FAMILIES,
} from "@utilora/tool-registry/gradients";
import { Breadcrumbs } from "@/components/ui/primitives";
import { Gallery } from "@/components/gradients/gallery";
import { GradientArt } from "@/components/gradients/art";
import { Stage } from "@/components/gradients/stage";
import { AdSlot } from "@/components/ads/ad-slot";
import { gradients, gradientSources, indexable } from "@/lib/gradient-data";
import { DesignTiles } from "@/components/design/home-motion";
import { HoverLive } from "@/components/gradients/hover-live";
import "./gradients.css";
import "./home.css";

export const metadata = {
  title: "Free premium gradients: silk, aurora, mesh, grain and glass",
  description:
    "Original animated gradients and openly licensed backgrounds. Export at 4K as PNG or WebP, or copy the CSS. Free, with a clear licence.",
  alternates: { canonical: "/gradients" },
};

const SCENES = [
  "orchid-horizon",
  "lagoon-beams",
  "magma-ember",
  "jade-borealis",
  "ultraviolet-halo",
  "magma-glass",
  "rosewood-silk",
  "cobalt-dither",
];

export default function Page() {
  const categories = [
    ...new Set(gradients.flatMap((g) => g.categories)),
  ].sort();
  const originals = gradients.filter((g) => g.source === "utilora");
  const themes = COLLECTIONS.filter(
    (c) => !c.blurb && gradients.some((g) => inCollection(g, c.slug)),
  );
  return (
    <div className="content-page grad grad-home dsn-home">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Gradients" }]}
      />
      <Stage
        scenes={SCENES.flatMap((id) => originals.filter((g) => g.id === id))}
        originals={originals.length}
        total={gradients.length}
      />

      <section aria-labelledby="grad-packs">
        <div className="grad-head">
          <h2 id="grad-packs">Studio collections</h2>
          <p>Every design moves: hover to play one. Exports go up to 4K.</p>
        </div>
        <ul className="grad-packs">
          {STUDIO_FAMILIES.map((family, i) => {
            const items = originals.filter((g) =>
              g.categories.includes(family.slug),
            );
            // Offset covers so neighbouring packs differ in colour.
            const pick = (n: number) => items[(i * 5 + n) % items.length];
            const cover = pick(0);
            return (
              cover && (
                <li
                  key={family.slug}
                  style={
                    {
                      "--art": `url(${cover.file?.preview})`,
                    } as CSSProperties
                  }
                >
                  <Link href={`/gradients/collections/${family.slug}`}>
                    <HoverLive id={cover.id} className="grad-pack-art">
                      <GradientArt gradient={cover} alt="" />
                    </HoverLive>
                    <strong>{family.title}</strong>
                    <span>{family.blurb}</span>
                    <small>{items.length} designs</small>
                  </Link>
                </li>
              )
            );
          })}
        </ul>
      </section>

      <div className="grad-head" id="library">
        <h2>The library</h2>
        <p>Search by name, mood or the exact colour you need.</p>
      </div>
      <Gallery
        initial={indexable.slice(0, 36)}
        total={gradients.length}
        categories={categories}
        sources={gradientSources}
      />

      <nav aria-label="Gradient collections">
        <h2>Browse by theme</h2>
        <ul className="grad-links">
          {themes.map((c) => (
            <li key={c.slug}>
              <Link href={`/gradients/collections/${c.slug}`}>{c.title}</Link>
            </li>
          ))}
          <li>
            <Link href="/gradients/sources">Sources and licences</Link>
          </li>
          <li>
            <Link href="/generators">Make your own gradient</Link>
          </li>
        </ul>
      </nav>
      <DesignTiles />
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
