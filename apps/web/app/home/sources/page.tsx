import Link from "next/link";
import { HOME_CATEGORIES, HOME_LICENSES } from "@utilora/tool-registry/home";
import { AdSlot } from "@/components/ads/ad-slot";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { externalTotal, homeSummary, hostedTotal } from "@/lib/home-data";
import "../../gradients/gradients.css";
import "../../design/design.css";
import "../home.css";

export const metadata = {
  title: "ZappyKit Home sources and licences",
  description:
    "Where every house, room, garden, furniture and material entry comes from, how its licence was checked and how to report a problem.",
  alternates: { canonical: "/home/sources" },
};
export default function Page() {
  const n = (v: number) => v.toLocaleString("en");
  return (
    <div className="content-page grad dsn hom">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "ZappyKit Home", href: "/home" },
          { label: "Sources" },
        ]}
      />
      <PageHeader
        title="Sources and licences"
        description={`${n(hostedTotal)} entries are stored here under licences that allow it. ${n(externalTotal)} are links: we keep the title, publisher and address, and nothing else.`}
      />
      <div
        className="hom-table"
        tabIndex={0}
        role="region"
        aria-label="Sources"
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col">Section</th>
              <th scope="col">Published</th>
              <th scope="col">Rejected</th>
              <th scope="col">How the licence is checked</th>
            </tr>
          </thead>
          <tbody>
            {homeSummary.sources
              .filter((s) => s.published)
              .map((s) => (
                <tr key={`${s.id}${s.category}`}>
                  <th scope="row">
                    <a href={s.url} rel="noopener noreferrer">
                      {s.name}
                    </a>
                  </th>
                  <td>
                    {HOME_CATEGORIES.find((c) => c.slug === s.category)!.title}
                  </td>
                  <td>{n(s.published)}</td>
                  <td>{n(Math.max(0, s.found - s.published))}</td>
                  <td>
                    {s.license}. {s.evidence}.
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <section className="hom-notes">
        <div>
          <h2>Licences we accept</h2>
          <ul className="hom-plain">
            {Object.entries(homeSummary.licenses)
              .sort((a, b) => b[1] - a[1])
              .map(([id, count]) => {
                const rule = HOME_LICENSES[id as keyof typeof HOME_LICENSES];
                return (
                  <li key={id}>
                    <a href={rule.url} rel="noopener noreferrer">
                      {rule.label}
                    </a>
                    , {n(count)} entries
                  </li>
                );
              })}
          </ul>
          <p>
            Files that forbid commercial use or changes are never stored. The
            full credit list is in{" "}
            <a href="/home-library/CREDITS.txt">CREDITS.txt</a>.
          </p>
        </div>
        <div>
          <h2>What we changed</h2>
          <p>
            Pictures were resized and saved as WebP. Furniture models were
            simplified and compressed. The original file is linked on every
            page.
          </p>
        </div>
        <div>
          <h2>Report a problem</h2>
          <p>
            If a credit or licence is wrong, or a photo shows something private,{" "}
            <Link href="/contact">send us the page address</Link>. We remove the
            entry while we check it.
          </p>
        </div>
      </section>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
