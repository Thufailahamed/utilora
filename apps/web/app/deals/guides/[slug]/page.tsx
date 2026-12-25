import type { Metadata } from "next";
import { Glow } from "@/components/deals/look";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs, Prose } from "@/components/ui/primitives";
import { articleJsonLd, breadcrumbJsonLd } from "@/lib/seo";
import { GUIDES } from "@/lib/deals/guides";

export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map(({ slug }) => ({ slug }));
type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  return GUIDES.find((g) => g.slug === slug) ?? notFound();
};
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = await find(params);
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: `/deals/guides/${g.slug}` },
  };
}
export default async function GuidePage({ params }: Props) {
  const g = await find(params);
  const path = `/deals/guides/${g.slug}`;
  const crumbs = [
    { label: "Deals", href: "/deals" },
    { label: "Guides", href: "/deals/guides" },
    { label: g.title, href: path },
  ];
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd(crumbs),
          articleJsonLd({
            title: g.title,
            description: g.description,
            path,
            datePublished: g.updated,
            section: "Deals",
          }),
        ]}
      />
      <Breadcrumbs items={[crumbs[0]!, crumbs[1]!, { label: g.title }]} />
      <Prose className="dl-prose">
        <Glow />
        <h1>{g.title}</h1>
        {g.sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {s.text.map((t) => (
              <p key={t}>{t}</p>
            ))}
            {s.list && (
              <ul>
                {s.list.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <h2>Offers for this</h2>
        <ul>
          {g.links.map((l) => (
            <li key={l.href}>
              <Link href={l.href}>{l.label}</Link>
            </li>
          ))}
        </ul>
      </Prose>
    </>
  );
}
