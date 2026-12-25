import Link from "next/link";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/primitives";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { GUIDES } from "@/lib/tech/guides";
import { listJsonLd, techMeta } from "@/lib/tech/seo";
import { PhotoFan, Thumb } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

export const metadata = techMeta({
  title: "Buying guides",
  description: `${GUIDES.length} hardware buying guides. The picks follow a published rule, and every number links to its source.`,
  path: "/tech/guides",
});
export default function GuidesPage() {
  const groups = [...new Set(GUIDES.map((g) => g.group))];
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Tech", href: "/tech" },
            { label: "Guides", href: "/tech/guides" },
          ]),
          listJsonLd(
            "Buying guides",
            GUIDES.map((g) => ({
              name: g.title,
              url: absoluteUrl(`/tech/guides/${g.slug}`),
            })),
          ),
        ]}
      />
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Guides" }]}
      />
      <header className="tc-head">
        <h1>Buying guides</h1>
        <p className="tc-lead">
          What matters, what does not, and a list chosen by a rule you can read.
          These guides are based on specifications. We have not held the
          products.
        </p>
        <PhotoFan
          photos={coversOf("lenses", "monitors", "keyboards", "laptops")}
        />
      </header>
      {groups.map((g) => (
        <section key={g} className="tc-section" aria-label={g}>
          <div className="grad-head">
            <h2>{g}</h2>
          </div>
          <ul className="tc-rows tc-two">
            {GUIDES.filter((x) => x.group === g).map((x, i) => (
              <li key={x.slug}>
                <Link href={`/tech/guides/${x.slug}`} prefetch={false}>
                  <Thumb category={x.category} nth={i} />
                  <strong>{x.title}</strong>
                  <span>{x.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
