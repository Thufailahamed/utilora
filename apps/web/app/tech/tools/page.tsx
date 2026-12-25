import Link from "next/link";
import { TECH_TOOL_GROUPS, TECH_TOOLS } from "@utilora/calculator-engine/tech";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/primitives";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { listJsonLd, techMeta } from "@/lib/tech/seo";
import { SPECIAL_GROUPS, SPECIAL_TOOLS } from "@/lib/tech/special-tools";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

const all = [...SPECIAL_TOOLS, ...TECH_TOOLS];
export const metadata = techMeta({
  title: "Tech calculators and visual tools",
  description: `${all.length} free calculators for screens, PCs, storage, batteries, cameras and local AI. Each shows its formula and assumptions.`,
  path: "/tech/tools",
});
const NAMES: Record<string, string> = {
  AI: "Local AI",
  Performance: "Performance and upgrades",
  Visual: "See real sizes",
};
const ID = (g: string) => g.toLowerCase().replace(/ /g, "-");
export default function ToolsPage() {
  const groups = [...SPECIAL_GROUPS, ...TECH_TOOL_GROUPS];
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Tech", href: "/tech" },
            { label: "Calculators", href: "/tech/tools" },
          ]),
          listJsonLd(
            "Tech calculators",
            all.map((t) => ({
              name: t.name,
              url: absoluteUrl(`/tech/tools/${t.slug}`),
            })),
          ),
        ]}
      />
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Calculators" }]}
      />
      <header className="tc-head">
        <h1>Tech calculators</h1>
        <p className="tc-lead">
          {all.length} tools for one question each. Every one shows its formula,
          and its result has a link you can share.
        </p>
        <PhotoFan
          photos={coversOf("power-supplies", "lenses", "storage", "monitors")}
        />
      </header>
      <nav className="tc-jump" aria-label="Groups">
        {groups.map((g) => (
          <a key={g} href={`#${ID(g)}`}>
            {NAMES[g] ?? g}
          </a>
        ))}
      </nav>
      {groups.map((g) => (
        <section
          key={g}
          id={ID(g)}
          className="tc-section"
          aria-labelledby={`h-${ID(g)}`}
        >
          <div className="grad-head">
            <h2 id={`h-${ID(g)}`}>{NAMES[g] ?? g}</h2>
          </div>
          <ul className="tc-rows tc-two">
            {all
              .filter((t) => t.group === g)
              .map((t) => (
                <li key={t.slug}>
                  <Link href={`/tech/tools/${t.slug}`} prefetch={false}>
                    <strong>{t.name}</strong>
                    <span>{t.description}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
      <p className="tc-note tc-section">
        Looking for maths, money or unit tools? They are in{" "}
        <Link href="/calculators">Calculators</Link> and{" "}
        <Link href="/converters">Converters</Link>.
      </p>
    </>
  );
}
