import Link from "next/link";
import {
  DESIGN_CATEGORIES,
  DESIGN_LICENSES,
} from "@utilora/tool-registry/design";
import { TRANSITIONS_REPO } from "@utilora/tool-registry/effects";
import { AdSlot } from "@/components/ads/ad-slot";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { designSummary } from "@/lib/design-data";
import { effectCredits, effects, effectSources } from "@/lib/effect-data";
import "../../gradients/gradients.css";
import "../design.css";

export const metadata = {
  title: "Design sources and licences",
  description:
    "Where every icon, font, texture, pattern, mockup and wallpaper comes from, and what each licence allows.",
  alternates: { canonical: "/design/sources" },
};
export default function Page() {
  return (
    <div className="content-page grad dsn dsn-sources">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Design", href: "/design" },
          { label: "Sources" },
        ]}
      />
      <PageHeader
        title="Sources and licences"
        description="A file is published only when its source states a licence that allows commercial use, changes and redistribution."
      />
      <h2>What each licence asks of you</h2>
      <dl className="dsn-facts">
        {Object.values(DESIGN_LICENSES).map((l) => (
          <div key={l.label}>
            <dt>
              <a href={l.url} rel="noopener noreferrer">
                {l.label}
              </a>
            </dt>
            <dd>{l.terms}</dd>
          </div>
        ))}
      </dl>
      <p>
        <a href="/design/licenses/NOTICE.txt">
          Full notices and font copyright lines
        </a>
      </p>
      {DESIGN_CATEGORIES.map((c) => (
        <section key={c.slug}>
          <h2>{c.title}</h2>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label={`${c.title} sources`}
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Source</th>
                  <th scope="col">Licence</th>
                  <th scope="col">Published</th>
                  <th scope="col">Version</th>
                </tr>
              </thead>
              <tbody>
                {designSummary.sources
                  .filter((s) => s.category === c.slug && s.published)
                  .map((s) => (
                    <tr key={s.id}>
                      <td>
                        <a href={s.url} rel="noopener noreferrer">
                          {s.name}
                        </a>
                      </td>
                      <td>{s.license}</td>
                      <td>{s.published.toLocaleString("en")}</td>
                      <td>{s.version.slice(0, 12)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section>
        <h2>Effects</h2>
        <p>
          {effects.filter((e) => e.source === "utilora").length} effects are
          written by ZappyKit under the MIT licence.{" "}
          {effects.filter((e) => e.file).length} are shaders from{" "}
          <a href={TRANSITIONS_REPO} rel="noopener noreferrer">
            GL Transitions
          </a>
          , each with its own author, also under the{" "}
          <a href="/design/effects/licenses/gl-transitions.txt">MIT licence</a>.
          The others come from the open-source projects below. Every effect page
          names the author and links to the original file, and every copy
          carries the licence text.
        </p>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Effects sources"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Licence</th>
                <th scope="col">Published</th>
                <th scope="col">Version</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(effectSources).map(([id, s]) => (
                <tr key={id}>
                  <td>
                    <a href={s.repo} rel="noopener noreferrer">
                      {s.title}
                    </a>
                  </td>
                  <td>
                    <a href={`/design/effects/licenses/${id}.txt`}>
                      {s.license}
                    </a>
                    , {s.holder}
                  </td>
                  <td>
                    {effects
                      .filter((e) => e.source === id)
                      .length.toLocaleString("en")}
                  </td>
                  <td>{s.commit.slice(0, 12)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          We replaced the pictures in these demos and bundled the React ones for
          the browser. The demo pages around the AOS animations are ours. The
          React demos contain{" "}
          <a href="/design/effects/licenses/packages.txt">other packages</a>{" "}
          with their own notices.
        </p>
        <h3>Pictures in the demos</h3>
        <ul className="dsn-credits">
          {effectCredits.map((p) => (
            <li key={p.key}>
              <a href={p.sourceUrl} rel="noopener noreferrer">
                {p.name}
              </a>
              , {p.author}, {DESIGN_LICENSES[p.license as "PD"].label}
            </li>
          ))}
        </ul>
      </section>
      <h2 id="takedown">Something wrong?</h2>
      <p>
        If you own a file here and the licence is not right, tell us which page
        it is on through the <Link href="/contact">contact form</Link>. We
        remove the file first and check afterwards.
      </p>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
