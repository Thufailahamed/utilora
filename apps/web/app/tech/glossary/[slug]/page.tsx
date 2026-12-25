import Link from "next/link";
import { notFound } from "next/navigation";
import { TECH_TOOLS } from "@utilora/calculator-engine/tech";
import { TECH_CATEGORIES } from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/primitives";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { GLOSSARY, TERMS } from "@/lib/tech/glossary";
import { techMeta } from "@/lib/tech/seo";
import { SPECIAL_TOOLS } from "@/lib/tech/special-tools";

export const dynamicParams = false;
export const generateStaticParams = () => TERMS.map((t) => ({ slug: t.id }));
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const t = GLOSSARY[slug];
  return t
    ? techMeta({
        title: `What is ${t.name}?`,
        description: `${t.short} ${t.more}`
          .slice(0, 158)
          .replace(/\s+\S*$/, ""),
        path: `/tech/glossary/${slug}`,
      })
    : {};
}
export default async function TermPage({ params }: Props) {
  const { slug } = await params;
  const t = GLOSSARY[slug];
  if (!t) notFound();
  const used = TECH_CATEGORIES.flatMap((c) =>
    c.specs.filter((s) => s.term === slug).map((s) => ({ c, s })),
  );
  const tools = [...SPECIAL_TOOLS, ...TECH_TOOLS].filter(
    (x) => x.term === slug,
  );
  const see = [
    ...new Set([
      ...(t.see ?? []),
      ...TERMS.filter((x) => x.see?.includes(slug)).map((x) => x.id),
    ]),
  ].filter((id) => GLOSSARY[id]);
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Tech", href: "/tech" },
            { label: "Glossary", href: "/tech/glossary" },
            { label: t.name, href: `/tech/glossary/${slug}` },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "DefinedTerm",
            name: t.name,
            description: t.short,
            url: absoluteUrl(`/tech/glossary/${slug}`),
            inDefinedTermSet: absoluteUrl("/tech/glossary"),
          },
        ]}
      />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "Glossary", href: "/tech/glossary" },
          { label: t.name },
        ]}
      />
      <article className="tc-prose">
        <h1>{t.name}</h1>
        <p className="tc-lead">{t.short}</p>
        <p>{t.more}</p>
      </article>
      {used.length > 0 && (
        <section className="tc-section" aria-labelledby="where">
          <div className="grad-head">
            <h2 id="where">Where you see it</h2>
          </div>
          <ul className="tc-chips">
            {used.map(({ c, s }) => (
              <li key={c.slug + s.key}>
                <Link href={`/tech/${c.slug}`} prefetch={false}>
                  {c.name} <small>{s.label}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {tools.length > 0 && (
        <section className="tc-section" aria-labelledby="tools">
          <div className="grad-head">
            <h2 id="tools">Work it out</h2>
          </div>
          <ul className="tc-chips">
            {tools.map((x) => (
              <li key={x.slug}>
                <Link href={`/tech/tools/${x.slug}`} prefetch={false}>
                  {x.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {see.length > 0 && (
        <section className="tc-section" aria-labelledby="see">
          <div className="grad-head">
            <h2 id="see">Read next</h2>
          </div>
          <ul className="tc-rows tc-two">
            {see.map((id) => (
              <li key={id}>
                <Link href={`/tech/glossary/${id}`} prefetch={false}>
                  <strong>{GLOSSARY[id]!.name}</strong>
                  <span>{GLOSSARY[id]!.short}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
