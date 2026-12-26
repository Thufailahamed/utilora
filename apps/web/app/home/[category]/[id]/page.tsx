import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  HOME_CATEGORIES,
  HOME_LICENSES,
  homePreview,
  isHomeCategory,
  isHomeIndexable,
  relatedHome,
  type HomeResource,
} from "@utilora/tool-registry/home";
import { AdSlot } from "@/components/ads/ad-slot";
import { HomeStage } from "@/components/home/actions";
import { HomeTiles } from "@/components/home/art";
import { CostEstimate } from "@/components/home/cost-estimate";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { getHomeResource, readHomeList } from "@/lib/home-data";
import "../../../gradients/gradients.css";
import "../../../design/design.css";
import "../../home.css";

/** Pages render on their first visit and are then kept. */
export const generateStaticParams = () => [];
type Props = { params: Promise<{ category: string; id: string }> };

async function find({ params }: Props) {
  const { category, id } = await params;
  const item = isHomeCategory(category)
    ? await getHomeResource(category, id)
    : undefined;
  if (!item) notFound();
  return item;
}
const summary = (r: HomeResource) =>
  (
    r.description ??
    (r.type === "external"
      ? `${r.kind} published by ${r.author}. Open the original page to read it.`
      : `${r.kind} by ${r.author}, free to reuse.`)
  )
    .replace(/\s+/g, " ")
    .slice(0, 158);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const item = await find(props);
  return {
    title: `${item.name.slice(0, 70)}: ${item.kind.toLowerCase()}`,
    description: summary(item),
    alternates: { canonical: `/home/${item.category}/${item.id}` },
    robots: isHomeIndexable(item) ? undefined : { index: false, follow: true },
    ...(item.type === "hosted" && {
      openGraph: { images: [homePreview(item)] },
    }),
  };
}

const size = (bytes?: number) =>
  bytes
    ? bytes < 1e6
      ? `, ${Math.round(bytes / 1e3)} KB`
      : `, ${(bytes / 1e6).toFixed(1)} MB`
    : "";

export default async function Page(props: Props) {
  const item = await find(props);
  const { category } = item;
  const rule = item.license && HOME_LICENSES[item.license];
  const related = relatedHome(item, await readHomeList(category));
  const inline = item.category === "houses" || item.category === "floor-plans";
  const stated: [string, string, string?][] = [
    ...(item.architect
      ? [
          ["Architect", item.architect, "Source page"] as [
            string,
            string,
            string,
          ],
        ]
      : []),
    ...(item.bedrooms
      ? [["Bedrooms", String(item.bedrooms)] as [string, string]]
      : []),
    ...(item.floors
      ? [["Storeys", String(item.floors)] as [string, string]]
      : []),
    ...(item.areaM2
      ? [
          [
            "Floor area",
            `${item.areaM2} m² (${Math.round(item.areaM2 * 10.7639)} ft²)`,
          ] as [string, string],
        ]
      : []),
  ];
  const known = new Set(item.facts.map((f) => f.label.toLowerCase()));
  return (
    <div
      className={`content-page grad dsn hom${item.name.length > 34 ? " is-long" : ""}`}
    >
      {isHomeIndexable(item) && rule && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            // Escaped so a title cannot close the script element.
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "ImageObject",
              name: item.name,
              description: item.description,
              contentUrl: item.files[0]?.url,
              thumbnailUrl: homePreview(item),
              creator: { "@type": "Person", name: item.author },
              creditText: item.author,
              license: rule.url,
              acquireLicensePage: item.sourceUrl,
            }).replaceAll("<", "\\u003c"),
          }}
        />
      )}
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "ZappyKit Home", href: "/home" },
          {
            label: HOME_CATEGORIES.find((c) => c.slug === category)!.title,
            href: `/home/${category}`,
          },
          { label: item.name },
        ]}
      />
      <PageHeader
        eyebrow={[item.kind, ...item.styles.slice(0, 2), item.country]
          .filter(Boolean)
          .join(" · ")}
        title={item.name}
        description={item.description}
      />
      <HomeStage item={item} />
      {category === "floor-plans" && (
        <p className="dsn-note">
          This is an inspiration plan. It is not a construction drawing.
        </p>
      )}
      {category === "renovation" && (
        <p className="dsn-note">
          Leave structural, gas, electrical and asbestos work to licensed
          professionals.
        </p>
      )}
      <dl className="dsn-facts">
        <div>
          <dt>{item.type === "external" ? "Publisher" : "Creator"}</dt>
          <dd>{item.author}</dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd>
            <a href={item.sourceUrl} rel="noopener noreferrer">
              {new URL(item.sourceUrl).hostname.replace("www.", "")}
            </a>
          </dd>
        </div>
        <div>
          <dt>Licence</dt>
          <dd>
            {rule ? (
              <>
                <a href={rule.url} rel="noopener noreferrer">
                  {rule.label}
                </a>
                . {rule.terms}
              </>
            ) : (
              "All rights stay with the publisher. We store only the title and link."
            )}
          </dd>
        </div>
        {[
          ...stated.filter(([k]) => !known.has(k.toLowerCase())),
          ...item.facts.map((f): [string, string, string?] => [
            f.label,
            f.value,
            f.basis,
          ]),
        ].map(([k, v, basis]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>
              {v}
              {basis && <small>{basis}</small>}
            </dd>
          </div>
        ))}
        {item.files.length > 0 && (
          <div>
            <dt>Original files</dt>
            <dd>
              {item.files.map((f, i) => (
                <span key={f.url}>
                  {i > 0 && ", "}
                  <a href={f.url} rel="noopener noreferrer">
                    {f.label}
                  </a>{" "}
                  ({f.format}
                  {size(f.bytes)})
                </span>
              ))}
            </dd>
          </div>
        )}
        {item.colors.length > 0 && (
          <div>
            <dt>Palette</dt>
            <dd>
              <ul className="grad-palette">
                {item.colors.map((c) => (
                  <li key={c}>
                    <span className="dsn-dot" style={{ background: c }} />
                    <Link
                      href={`/home/${category}?color=${encodeURIComponent(c)}`}
                      prefetch={false}
                      aria-label={`More in ${c}`}
                    >
                      <code>{c}</code>
                    </Link>
                  </li>
                ))}
              </ul>
              <small>
                Read from the picture. Find{" "}
                <Link
                  href={`/home/materials?color=${encodeURIComponent(item.colors[0]!)}`}
                  prefetch={false}
                >
                  materials in this tone
                </Link>{" "}
                or build a scheme with the{" "}
                <Link href="/image/color-palette" prefetch={false}>
                  colour palette tool
                </Link>
                .
              </small>
            </dd>
          </div>
        )}
      </dl>
      {inline && item.type === "hosted" && (
        <CostEstimate areaM2={item.areaM2} />
      )}
      {related.length > 0 && (
        <>
          <div className="grad-head">
            <h2>Related</h2>
            <Link href={`/home/${category}`}>Browse all</Link>
          </div>
          <HomeTiles items={related} small />
        </>
      )}
      <p className="dsn-note">
        Wrong credit or licence? <Link href="/home/sources">Tell us</Link>.
      </p>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
