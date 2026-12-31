import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  DESIGN_LICENSES,
  isIndexable,
  LISTED,
  previewUrl,
  type ImageResource,
  type ListedBrief,
  type ListedCategory,
  type ListedResource,
} from "@utilora/tool-registry/design";
import { AdSlot } from "@/components/ads/ad-slot";
import { ListedArt } from "@/components/design/art";
import { ListedDetail } from "@/components/design/detail";
import { VectorBrowser } from "@/components/design/vector-browser";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { featured, getListed, vectorSets } from "@/lib/design-data";
import "../../../gradients/gradients.css";
import "../../design.css";

/** Sets are built ahead. The other pages render on their first visit. */
export const generateStaticParams = () =>
  vectorSets.map((s) => ({ category: s.category, id: s.id }));
type Props = { params: Promise<{ category: string; id: string }> };

const isListed = (c: string): c is ListedCategory =>
  (LISTED as readonly string[]).includes(c);
const isPicture = (r: ListedResource): r is ImageResource =>
  !("file" in r) && !("body" in r);
async function find({ params }: Props) {
  const { category, id } = await params;
  if (isListed(category)) {
    const item = await getListed(category, id);
    if (item) return { category, item };
  }
  const set = vectorSets.find((s) => s.id === id && s.category === category);
  if (set) return { category: set.category, set };
  notFound();
}
const summary = (category: string, r: ListedResource) =>
  "file" in r
    ? `${r.name} by ${r.author}: ${r.kind.toLowerCase()} family with ${r.styles} ${r.styles === 1 ? "file" : "files"}${r.variable ? " and variable axes" : ""}. Test your own text and download it free.`
    : `${r.name} by ${r.author}. ${r.description ?? `Free ${category.slice(0, -1)}`}`
        .replace(/\s+/g, " ")
        .slice(0, 158);

function designItemTitle(name: string, kind: string) {
  const full = `${name}, free ${kind}`;
  if (full.length <= 58) return full;
  const clean = name.replace(
    /^\d{4}-\d{2}-\d{2}(?:[ _-]\d{2}-\d{2}-\d{2})?\s+/,
    "",
  );
  const label = kind[0]!.toUpperCase() + kind.slice(1);
  const short = `${clean} ${label}`;
  if (short.length <= 58) return short;
  const cut = clean.slice(0, Math.max(12, 58 - label.length - 1));
  const space = cut.lastIndexOf(" ");
  return `${(space > 12 ? cut.slice(0, space) : cut).trim()} ${label}`;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props);
  if (found.set) {
    const { set } = found;
    return {
      title: `${set.name}: ${set.count.toLocaleString("en")} free SVG ${set.category}`,
      description: `Search and download ${set.name} by ${set.author}. ${DESIGN_LICENSES[set.license].label} licence, as SVG, PNG or code.`,
      alternates: { canonical: `/design/${set.category}/${set.id}` },
    };
  }
  const { item, category } = found;
  const kind = "file" in item ? "font" : category.slice(0, -1);
  return {
    title: designItemTitle(item.name, kind),
    description: summary(category, item),
    alternates: { canonical: `/design/${category}/${item.id}` },
    robots: isIndexable(item) ? undefined : { index: false, follow: true },
    ...(isPicture(item) && {
      openGraph: { images: [previewUrl(category, item, 1280)] },
    }),
  };
}

export default async function Page(props: Props) {
  const found = await find(props);
  const { category } = found;
  const title = category[0]!.toUpperCase() + category.slice(1);
  const trail = [
    { label: "Home", href: "/" },
    { label: "Design", href: "/design" },
    { label: title, href: `/design/${category}` },
  ];
  if (found.set) {
    const { set } = found;
    const rule = DESIGN_LICENSES[set.license];
    return (
      <div className="content-page grad dsn">
        <Breadcrumbs items={[...trail, { label: set.name }]} />
        <PageHeader
          eyebrow={`${set.count.toLocaleString("en")} files, ${set.unique.toLocaleString("en")} designs`}
          title={set.name}
          description={`By ${set.author}. ${rule.label}. ${rule.terms}`}
        />
        <VectorBrowser category={set.category} sets={[set]} only={set.id} />
        {set.trademark && (
          <p className="dsn-note">
            These are brand marks. The drawings are free to copy, but each
            owner&apos;s trademark rules still apply.
          </p>
        )}
        <p className="dsn-note">
          <a href={set.sourceUrl} rel="noopener noreferrer">
            Original source
          </a>{" "}
          · version {set.version.slice(0, 12)} ·{" "}
          <Link href="/design/sources">report a problem</Link>
        </p>
        <AdSlot placement="category_below_content" pageType="directory" />
      </div>
    );
  }
  const { item } = found;
  const rule = DESIGN_LICENSES[item.license];
  const related = (featured[found.category as ListedCategory] ?? [])
    .filter((r) => r.id !== item.id)
    .sort((a, b) => score(b, item) - score(a, item))
    .slice(0, 8);
  const facts: [string, React.ReactNode][] = [
    ["Creator", item.author],
    [
      "Source",
      <a key="s" href={item.sourceUrl} rel="noopener noreferrer">
        {new URL(item.sourceUrl).hostname.replace("www.", "")}
      </a>,
    ],
    [
      "Licence",
      <span key="l">
        <a href={rule.url} rel="noopener noreferrer">
          {rule.label}
        </a>
        . {rule.terms}
      </span>,
    ],
  ];
  if ("file" in item) {
    facts.push(
      ["Weights", item.weights.join(", ") + (item.italic ? ", italics" : "")],
      ["Writing systems", item.subsets.join(", ")],
      ["Copyright", item.copyright || "See the licence file"],
    );
  } else facts.push(["Size", `${item.width} × ${item.height} pixels`]);
  return (
    <div className="content-page grad dsn">
      {isIndexable(item) && isPicture(item) && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            // Escaped so a title cannot close the script element.
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "ImageObject",
              name: item.name,
              description: item.description,
              contentUrl: item.files[0]!.url,
              thumbnailUrl: previewUrl(category, item, 1280),
              creator: { "@type": "Person", name: item.author },
              creditText: item.author,
              license: rule.url,
              acquireLicensePage: item.sourceUrl,
              width: item.width,
              height: item.height,
            }).replaceAll("<", "\\u003c"),
          }}
        />
      )}
      <Breadcrumbs items={[...trail, { label: item.name }]} />
      <PageHeader
        eyebrow={item.kind}
        title={item.name}
        description={
          "file" in item
            ? `By ${item.author}`
            : (item.description ?? `By ${item.author}`)
        }
      />
      <ListedDetail category={found.category as ListedCategory} item={item} />
      <dl className="dsn-facts">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        {"colors" in item && (
          <div>
            <dt>Palette</dt>
            <dd>
              <ul className="grad-palette">
                {item.colors.map((c) => (
                  <li key={c}>
                    <span className="dsn-dot" style={{ background: c }} />
                    <code>{c}</code>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>
      {related.length > 0 && (
        <>
          <div className="grad-head">
            <h2>Related</h2>
          </div>
          <ul className={`grad-grid dsn-grid is-${category}`}>
            {related.map((r) => (
              <li key={r.id}>
                <Link href={`/design/${category}/${r.id}`} prefetch={false}>
                  <ListedArt
                    category={found.category as ListedCategory}
                    item={r}
                  />
                  <span>{r.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
const score = (a: ListedBrief, b: ListedResource) =>
  (a.kind === b.kind ? 3 : 0) + a.tags.filter((t) => b.tags.includes(t)).length;
