import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/primitives";
import { brands } from "@/lib/tech/data";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

export const metadata = techMeta({
  title: "Electronics brands",
  description:
    "Every maker in the catalogue, from phones to power supplies, with product counts and release history.",
  path: "/tech/brands",
});
export default async function BrandsPage() {
  const all = await brands();
  const letters = new Map<string, typeof all>();
  for (const b of [...all].sort((x, y) =>
    x.name.localeCompare(y.name, "en", { sensitivity: "base" }),
  )) {
    const l = /^[a-z]/i.test(b.name) ? b.name[0]!.toUpperCase() : "0 to 9";
    letters.set(l, [...(letters.get(l) ?? []), b]);
  }
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Brands" }]}
      />
      <header className="tc-head">
        <h1>Brands</h1>
        <p className="tc-lead">
          {all.length.toLocaleString("en")} makers. The largest come first, then
          everyone from A to Z.
        </p>
        <PhotoFan photos={coversOf("cameras", "gpus", "printers", "laptops")} />
      </header>
      <ul className="tc-chips">
        {all.slice(0, 24).map((b) => (
          <li key={b.slug}>
            <Link href={`/tech/brands/${b.slug}`} prefetch={false}>
              {b.name} <small>{b.total.toLocaleString("en")}</small>
            </Link>
          </li>
        ))}
      </ul>
      <div className="tc-az">
        {[...letters].map(([l, list]) => (
          <section key={l} aria-labelledby={`l-${l[0]}`}>
            <h2 id={`l-${l[0]}`}>{l}</h2>
            <ul>
              {list.map((b) => (
                <li key={b.slug}>
                  <Link href={`/tech/brands/${b.slug}`} prefetch={false}>
                    {b.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
