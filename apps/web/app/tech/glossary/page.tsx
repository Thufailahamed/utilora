import Link from "next/link";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/primitives";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { TERMS } from "@/lib/tech/glossary";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

export const metadata = techMeta({
  title: "Tech glossary",
  description: `${TERMS.length} hardware terms in plain words, with what each one means for a buyer.`,
  path: "/tech/glossary",
});
export default function GlossaryPage() {
  const groups = [...new Set(TERMS.map((t) => t.group))];
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Tech", href: "/tech" },
            { label: "Glossary", href: "/tech/glossary" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "DefinedTermSet",
            name: "Tech glossary",
            url: absoluteUrl("/tech/glossary"),
            hasDefinedTerm: TERMS.map((t) => ({
              "@type": "DefinedTerm",
              name: t.name,
              description: t.short,
              url: absoluteUrl(`/tech/glossary/${t.id}`),
            })),
          },
        ]}
      />
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Glossary" }]}
      />
      <header className="tc-head">
        <h1>Tech glossary</h1>
        <p className="tc-lead">
          {TERMS.length} terms in plain words, and what each one means when you
          buy.
        </p>
        <PhotoFan photos={coversOf("storage", "lenses", "ram", "cpus")} />
      </header>
      <nav className="tc-jump" aria-label="Groups">
        {groups.map((g) => (
          <a key={g} href={`#${g.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
            {g}
          </a>
        ))}
      </nav>
      {groups.map((g) => (
        <section
          key={g}
          id={g.toLowerCase().replace(/[^a-z]+/g, "-")}
          className="tc-section"
          aria-label={g}
        >
          <div className="grad-head">
            <h2>{g}</h2>
          </div>
          <ul className="tc-rows tc-two">
            {TERMS.filter((t) => t.group === g).map((t) => (
              <li key={t.id}>
                <Link href={`/tech/glossary/${t.id}`} prefetch={false}>
                  <strong>{t.name}</strong>
                  <span>{t.short}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
