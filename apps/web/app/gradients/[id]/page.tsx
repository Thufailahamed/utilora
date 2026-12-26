import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hexToRgb, similar } from "@utilora/tool-registry/gradients";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { JsonLd } from "@/components/seo/json-ld";
import { AdSlot } from "@/components/ads/ad-slot";
import { GradientArt } from "@/components/gradients/art";
import { GradientActions } from "@/components/gradients/detail";
import { gradients } from "@/lib/gradient-data";
import "../gradients.css";

export const dynamicParams = false;
export const generateStaticParams = () => gradients.map((g) => ({ id: g.id }));

const nameCounts = new Map<string, number>();
for (const gradient of gradients)
  nameCounts.set(gradient.name, (nameCounts.get(gradient.name) ?? 0) + 1);
const duplicateNames = new Set(
  [...nameCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([name]) => name),
);

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const g = gradients.find((x) => x.id === id);
  if (!g) return {};
  const displayName = duplicateNames.has(g.name)
    ? `${g.name} ${g.id.endsWith("-aura") ? "Aura" : "Classic"}`
    : g.name;
  return {
    title: `${displayName} ${g.type === "raster" ? "gradient wallpaper" : `${g.type} gradient`} by ${g.creator}`,
    description: `Free ${g.license} gradient ${g.name}: palette ${g.colors.slice(0, 3).join(", ")}. Preview, copy and download.`,
    alternates: { canonical: `/gradients/${g.id}` },
    robots: g.rich ? undefined : { index: false, follow: true },
  };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const g = gradients.find((x) => x.id === id);
  if (!g) notFound();
  // Studio designs are compared with each other, not with plain fades.
  const peers =
    g.source === "utilora"
      ? gradients.filter((x) => x.source === "utilora")
      : gradients;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return (
    <div className="content-page grad">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": g.file ? "ImageObject" : "CreativeWork",
          name: g.name,
          url: `${site}/gradients/${g.id}`,
          contentUrl: g.file ? new URL(g.file.path, site).href : undefined,
          creator: { "@type": "Organization", name: g.creator },
          license: `${site}/gradients/licenses/${g.source}.txt`,
          isBasedOn: g.source === "utilora" ? undefined : g.sourceUrl,
        }}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Gradients", href: "/gradients" },
          { label: g.name },
        ]}
      />
      <PageHeader
        eyebrow={
          g.source === "utilora" ? "Studio original" : `${g.type} gradient`
        }
        title={g.name}
      />
      <GradientActions gradient={g} />
      <h2>Palette</h2>
      <p>Dominant colours sampled from the rendered design.</p>
      <ul className="grad-palette">
        {g.colors.map((c) => (
          <li key={c}>
            <span className="grad-dot" style={{ background: c }} />
            {c} · rgb({hexToRgb(c).join(", ")})
          </li>
        ))}
      </ul>
      <h2>Source and licence</h2>
      <dl>
        <dt>Creator</dt>
        <dd>{g.creator}</dd>
        <dt>Original</dt>
        <dd>
          <a href={g.sourceUrl} rel="noreferrer">
            {g.source === "utilora" ? "ZappyKit Studio" : g.sourceUrl}
          </a>
        </dd>
        <dt>Licence</dt>
        <dd>
          <a href={`/gradients/licenses/${g.source}.txt`}>
            {g.license} (full text)
          </a>
          . Keep this notice when you redistribute the definition or file.
        </dd>
        {g.note && (
          <>
            <dt>Note</dt>
            <dd>{g.note}</dd>
          </>
        )}
        {g.alsoIn && (
          <>
            <dt>Also published by</dt>
            <dd>{g.alsoIn.join(", ")}</dd>
          </>
        )}
        <dt>Resolution</dt>
        <dd>
          {g.source === "utilora"
            ? `${g.file!.width}×${g.file!.height} file. Other sizes are drawn fresh in your browser, so nothing is stretched.`
            : g.file
              ? `${g.file.width}×${g.file.height} original. Larger sizes are not offered.`
              : "Defined in CSS, so it renders at any size."}
        </dd>
        <dt>Categories</dt>
        <dd>{g.categories.join(", ")}</dd>
      </dl>
      <h2>Similar designs</h2>
      <ul className="grad-grid">
        {similar(peers, g).map((other) => (
          <li key={other.id}>
            <Link href={`/gradients/${other.id}`}>
              <GradientArt gradient={other} alt="" />
              <span>{other.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
