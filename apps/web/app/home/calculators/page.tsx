import Link from "next/link";
import { AdSlot } from "@/components/ads/ad-slot";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { registry } from "@utilora/tool-registry";
import { toolHref } from "@/lib/catalog";
import { HOME_CALCULATORS } from "@/lib/home-calculators";
import "../../gradients/gradients.css";
import "../../design/design.css";
import "../home.css";

export const metadata = {
  title: "Home building and renovation calculators",
  description:
    "Estimate build cost, renovation budget, concrete, brick, paint, tiles, roofing, soil, solar and moving costs with your own prices.",
  alternates: { canonical: "/home/calculators" },
};
export default function Page() {
  const byHref = new Map(registry.map((t) => [toolHref(t).slice(1), t]));
  return (
    <div className="content-page grad dsn hom">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "ZappyKit Home", href: "/home" },
          { label: "Calculators" },
        ]}
      />
      <PageHeader
        title="Home calculators"
        description="You type the prices, because they differ by town and by month. Every page shows its formula and assumptions, and lets you download the result."
        actions={
          <Link className="button button-primary" href="/home/planner">
            Measure rooms in the planner
          </Link>
        }
      />
      {HOME_CALCULATORS.map((g) => (
        <section key={g.title} className="hom-calcs">
          <h2>{g.title}</h2>
          <ul>
            {g.slugs.map((slug) => {
              const tool = byHref.get(slug);
              return (
                tool && (
                  <li key={slug}>
                    <Link href={`/${slug}`} prefetch={false}>
                      <strong>{tool.name.replace(/ Calculator$/, "")}</strong>
                      <span>{tool.description}</span>
                    </Link>
                  </li>
                )
              );
            })}
          </ul>
        </section>
      ))}
      <section className="hom-notes">
        <div>
          <h2>Estimates, not quotes</h2>
          <p>
            Results depend on the numbers you enter. Get written quotes before
            you sign a contract.
          </p>
        </div>
        <div>
          <h2>Ask a professional</h2>
          <p>
            Foundations, load-bearing walls, roofs, wiring and gas need design
            and approval by qualified people. These tools do not check safety or
            building code.
          </p>
        </div>
      </section>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
