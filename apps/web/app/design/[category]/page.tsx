import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  DESIGN_CATEGORIES,
  DESIGN_LICENSES,
  isVectorPattern,
  type FontBrief,
  type ImageBrief,
  type ListedCategory,
  type Vector,
  type VectorSet,
} from "@utilora/tool-registry/design";
import { AdSlot } from "@/components/ads/ad-slot";
import { VectorArt } from "@/components/design/art";
import { DesignTiles } from "@/components/design/home-motion";
import {
  PatternHero,
  TextureHero,
  WallpaperHero,
} from "@/components/design/heroes";
import {
  FontHero,
  IconHero,
  MockupHero,
  StickerHero,
} from "@/components/design/graphic-heroes";
import { ListedBrowser } from "@/components/design/listed-browser";
import { VectorBrowser } from "@/components/design/vector-browser";
import { Breadcrumbs } from "@/components/ui/primitives";
import {
  designSummary,
  featured,
  vectorSamples,
  vectorSets,
} from "@/lib/design-data";
import "../../gradients/gradients.css";
import "../design.css";
import "../../gradients/home.css";
import "./home.css";

export const dynamicParams = false;
export const generateStaticParams = () =>
  DESIGN_CATEGORIES.map((c) => ({ category: c.slug }));
type Props = { params: Promise<{ category: string }> };

const COPY: Record<string, [title: string, description: string]> = {
  icons: [
    "Free SVG icons",
    "Search open icon sets at once. Change size, colour and line width, then copy SVG, React or Vue.",
  ],
  fonts: [
    "Free fonts for commercial use",
    "See your own words in every family, compare up to four, and download the original files.",
  ],
  illustrations: [
    "Free SVG illustrations",
    "Emoji, science diagrams, characters and spot drawings as clean, editable SVG.",
  ],
  textures: [
    "Free seamless textures",
    "Photographed and procedural materials in resolutions up to 8K and beyond, free of copyright.",
  ],
  patterns: [
    "Free patterns",
    "Recolour repeating vector tiles in the browser, or browse textiles from a museum collection.",
  ],
  mockups: [
    "Free device mockups",
    "Place a screenshot in a phone, tablet, watch, TV or car display. It never leaves your browser.",
  ],
  wallpapers: [
    "Free high-resolution wallpapers",
    "Landscapes, wildlife, architecture, space and paintings at 1920 pixels or more, with previews for your screen.",
  ],
};

/** Artwork for the live hero of each page. */
const HEROES = {
  fonts: [
    "abril-fatface",
    "alfa-slab-one",
    "amatic-sc",
    "acme",
    "azeret-mono",
    "aladin",
    "aboreto",
    "agbalumo",
    "architects-daughter",
    "alegreya",
    "courier-prime",
    "abel",
  ],
  mockups: [
    "macbook-air-15-inch-m5-midnight",
    "pixel-tablet",
    "pixel-10",
    "wearos-xl-round",
  ],
  textures: [
    "rock-064-rock064",
    "metal-064-metal064",
    "wood-099-wood099",
    "blue-floor-tiles-01-blue-floor-tiles-01",
    "metal-walkway-014-metalwalkway014",
    "fabric-087-fabric087",
    "scattered-leaves-009-scatteredleaves009",
    "onyx-015-onyx015",
  ],
  patterns: [
    "waves-7-pattern-monster",
    "cutout-hero-patterns",
    "circles-6-pattern-fills",
    "overcast-hero-patterns",
    "diagonal-stripe-3-pattern-fills",
    "jupiter-hero-patterns",
    "waves-6-pattern-monster",
    "formal-invitation-hero-patterns",
    "circles-9-pattern-fills",
    "yyy-hero-patterns",
    "chevron-3-pattern-monster",
    "squares-hero-patterns",
    "topography-hero-patterns",
  ],
  wallpapers: [
    "bringing-hidden-stars-to-light-potm2612a",
    "aletschgletscher-mit-pinus-cembra1-3sg93",
    "2018-may-salzach-river-at-night-in-salzburg-2ej1ry",
    "journey-to-the-centre-of-a-galaxy-cluster-potm2605a",
    "alcazaba-antequera-cr1ul",
    "doradus-nebula-pia04200",
    "the-biglin-brothers-turning-the-stake-397k",
  ],
};

/** One-colour icons for the field. Brand marks and flags stay out. */
const iconField = (sets: VectorSet[]): Vector[] =>
  sets
    .filter((set) => set.mono && !/Brand|Flag/.test(set.style))
    .flatMap((set) =>
      Object.values(vectorSamples[set.id] ?? {})
        .filter((v) => v.b.length < 900)
        .slice(0, 3),
    );

const STICKERS: Record<string, string[]> = {
  "streamline-stickies-color": ["backpack", "cursor", "eiffel-tower", "labtop"],
  "streamline-emojis": ["2", "bread", "fishing-pole", "minibus"],
  "iconsouk-illustrated": ["dj", "forest", "hippo", "origami-crane"],
  "fluent-emoji-flat": ["man-supervillain", "jeans"],
  "streamline-kameleon-color": ["dartboard", "keyboard-duo", "medicine"],
  "streamline-cyber-color": ["bicycle-1", "fishes", "3d-glasses"],
  "streamline-freehand-color": ["night-club-disco-ball-1"],
  noto: ["guitar"],
  twemoji: ["hamburger", "disguised-face", "butter"],
  bioicons: ["cell-cuboid-1", "cyst-eminuta"],
};
/** Dealt one set at a time, so a small screen still shows every style. */
const stickers = () =>
  [0, 1, 2, 3].flatMap((round) =>
    Object.entries(STICKERS).flatMap(([set, names]) => {
      const name = names[round];
      const vector = name && vectorSamples[set]?.[name];
      return vector ? [{ set, vector }] : [];
    }),
  );

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const [title, description] = COPY[category] ?? [];
  return {
    title,
    description,
    alternates: { canonical: `/design/${category}` },
  };
}

export default async function Page({ params }: Props) {
  const { category } = await params;
  const entry = DESIGN_CATEGORIES.find((c) => c.slug === category);
  if (!entry) notFound();
  const count = designSummary.counts[entry.slug];
  const [title, description] = COPY[category]!;
  const packed = category === "icons" || category === "illustrations";
  const sets = vectorSets.filter((s) => s.category === category);
  // Illustration styles mostly hold one set, so they share a single grid.
  const styleOf = (s: (typeof sets)[number]) =>
    category === "icons" ? s.style : "Sets";
  const styles = [...new Set(sets.map(styleOf))];
  const chosen = HEROES[category as keyof typeof HEROES]?.flatMap(
    (id) =>
      featured[category as ListedCategory].find((item) => item.id === id) ?? [],
  );
  const copy = {
    title,
    description,
    browse: `Browse ${count.toLocaleString("en")} ${entry.title.toLowerCase()}`,
    note: packed
      ? `${count.toLocaleString("en")} files, ${designSummary.uniqueVectors[category].toLocaleString("en")} different designs`
      : category === "fonts"
        ? `${count.toLocaleString("en")} families, ${designSummary.fontStyles.toLocaleString("en")} files`
        : undefined,
  };
  // These two open with a dark stage behind the breadcrumb.
  const dark = category === "textures" || category === "wallpapers";
  return (
    <div
      className={`content-page grad dsn grad-home dsn-home dsn-rich is-${category}${dark ? "" : " is-open"}`}
    >
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Design", href: "/design" },
          { label: entry.title },
        ]}
      />
      {category === "textures" ? (
        <TextureHero items={chosen as ImageBrief[]} {...copy} />
      ) : category === "patterns" ? (
        <PatternHero items={chosen!.filter(isVectorPattern)} {...copy} />
      ) : category === "wallpapers" ? (
        <WallpaperHero items={chosen as ImageBrief[]} {...copy} />
      ) : category === "icons" ? (
        <IconHero items={iconField(sets)} {...copy} />
      ) : category === "illustrations" ? (
        <StickerHero items={stickers()} {...copy} />
      ) : category === "fonts" ? (
        <FontHero items={chosen as FontBrief[]} {...copy} />
      ) : (
        <MockupHero items={chosen as ImageBrief[]} {...copy} />
      )}
      {packed ? (
        <>
          <VectorBrowser category={category as "icons"} sets={sets} />
          {styles.map((style) => (
            <section key={style}>
              <h2 className="dsn-style">{style}</h2>
              <ul className="dsn-sets">
                {sets
                  .filter((s) => styleOf(s) === style)
                  .map((s) => (
                    <li key={s.id}>
                      <Link href={`/design/${category}/${s.id}`}>
                        <span className="dsn-set-art">
                          {Object.entries(vectorSamples[s.id] ?? {})
                            .slice(0, 8)
                            .map(([name, v]) => (
                              <VectorArt key={name} vector={v} size={32} />
                            ))}
                        </span>
                        <strong>{s.name}</strong>
                        <small>
                          {s.count.toLocaleString("en")} ·{" "}
                          {DESIGN_LICENSES[s.license].label}
                        </small>
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </>
      ) : (
        <ListedBrowser
          category={category as ListedCategory}
          initial={(featured[category as ListedCategory] ?? []).slice(0, 36)}
          total={count}
        />
      )}
      <p className="dsn-note">
        <Link href="/design/sources">Sources, licences and takedowns</Link>
      </p>
      <DesignTiles />
      <AdSlot placement="category_below_content" pageType="category" />
    </div>
  );
}
