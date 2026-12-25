import Link from "next/link";
import { TECH_CATEGORIES } from "@utilora/tech-engine";
import { Breadcrumbs } from "@/components/ui/primitives";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan, Thumb } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

export const metadata = techMeta({
  title: "Electronics rankings from published numbers",
  description:
    "Rankings of phones, laptops, processors, graphics chips and monitors, calculated only from specifications and measured results.",
  path: "/tech/rankings",
});
export default function RankingsPage() {
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Rankings" }]}
      />
      <header className="tc-head">
        <h1>Rankings</h1>
        <p className="tc-lead">
          No opinions and no paid places. A score says where the numbers of a
          product stand among the others in its category.{" "}
          <Link href="/tech/about/scoring">See the method</Link>
        </p>
        <PhotoFan photos={coversOf("cpus", "laptops", "cameras", "gpus")} />
      </header>
      <ul className="tc-rows">
        {TECH_CATEGORIES.filter((c) => c.score).map((c) => (
          <li key={c.slug}>
            <Link href={`/tech/rankings/${c.slug}`}>
              <Thumb category={c.slug} />
              <strong>{c.name}</strong>
              <span>
                Based on {c.score!.map((g) => g.title.toLowerCase()).join(", ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
