import Link from "next/link";
import { techCategory } from "@utilora/tech-engine";
import { CompareStart } from "@/components/tech/compare-start";
import { Breadcrumbs } from "@/components/ui/primitives";
import { productsBySlug } from "@/lib/tech/data";
import { pairs } from "@/lib/tech/pairs";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

export const metadata = techMeta({
  title: "Compare electronics side by side",
  description:
    "Put two to six phones, laptops, processors, graphics cards or cameras side by side, with the real differences first.",
  path: "/tech/compare",
});

export default async function ComparePage() {
  const names = new Map(
    (await productsBySlug([...new Set(pairs.flatMap((p) => [p.a, p.b]))])).map(
      (p) => [p.slug, p.name],
    ),
  );
  const kinds = [...new Set(pairs.map((p) => p.category))];
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Compare" }]}
      />
      <header className="tc-head">
        <h1>Compare side by side</h1>
        <p className="tc-lead">
          Choose two to six products of one kind. The largest measurable
          differences come first, and the full table follows.
        </p>
        <PhotoFan
          photos={coversOf("smartphones", "gpus", "cameras", "laptops")}
        />
      </header>
      <CompareStart />
      {kinds.map((k) => (
        <section key={k} className="tc-section" aria-labelledby={k}>
          <div className="grad-head">
            <h2 id={k}>{techCategory(k)!.name}</h2>
            <Link href={`/tech/${k}`}>Browse all</Link>
          </div>
          <ul className="tc-chips">
            {pairs
              .filter((p) => p.category === k)
              .map((p) => (
                <li key={p.href}>
                  <Link href={p.href} prefetch={false}>
                    {names.get(p.a)} vs {names.get(p.b)}
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}
