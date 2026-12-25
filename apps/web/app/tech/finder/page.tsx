import Link from "next/link";
import { find, FINDERS, techCategory, type Params } from "@utilora/tech-engine";
import { ProductGrid } from "@/components/tech/card";
import { Counted } from "@/components/tech/recent";
import { Breadcrumbs } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { rowsOf } from "@/lib/tech/data";
import { guidesFor } from "@/lib/tech/guides";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf, photosOf } from "@/lib/tech/examples";

export const metadata = techMeta({
  title: "Product finder: answer a few questions",
  description:
    "Tell us what a phone, laptop, processor, graphics card or monitor must do, and get a ranked list with the reasons.",
  path: "/tech/finder",
});
const many = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v : v ? [v] : [];

export default async function FinderPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const q = await searchParams;
  const c = techCategory(many(q.for)[0] ?? "");
  const questions = c && FINDERS[c.slug];
  const chosen = Object.fromEntries(
    (questions ?? []).map((x) => [
      x.id,
      many(q[x.id]).filter((a) => x.answers.some((y) => y.id === a)),
    ]),
  );
  const asked = Object.values(chosen).some((v) => v.length);
  const found =
    c && questions && asked ? find(c, await rowsOf(c.slug), chosen) : null;
  const roles = ["Best match", "Second", "Third"];
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Finder" }]}
      />
      <header className="tc-head">
        <h1>
          {c && questions ? `Find a ${c.one}` : "What are you looking for?"}
        </h1>
        <p className="tc-lead">
          Fixed rules rank the catalogue by your answers. The same answers
          always give the same list, and nobody can pay for a place.
        </p>
        <PhotoFan
          photos={
            c
              ? photosOf(c.slug)
              : coversOf("laptops", "headphones", "monitors", "smartphones")
          }
        />
      </header>
      <ul className="tc-chips" aria-label="Product type">
        {Object.keys(FINDERS).map((s) => (
          <li key={s}>
            <Link
              href={`/tech/finder?for=${s}`}
              aria-current={s === c?.slug ? "page" : undefined}
            >
              {techCategory(s)!.name}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/tech/pc-builder">A complete PC</Link>
        </li>
        <li>
          <Link href="/tech/ai-hardware">Hardware for AI models</Link>
        </li>
      </ul>
      {c && questions && (
        <form
          className="tc-quiz tc-panel"
          style={{ marginTop: 24 }}
          action="/tech/finder#results"
        >
          <input type="hidden" name="for" value={c.slug} />
          {questions.map((x) => (
            <fieldset key={x.id}>
              <legend>{x.ask}</legend>
              <div className="tc-answers">
                {x.answers.map((a) => (
                  <label key={a.id}>
                    <input
                      type={x.many ? "checkbox" : "radio"}
                      name={x.id}
                      value={a.id}
                      defaultChecked={
                        chosen[x.id]!.includes(a.id) ||
                        (!x.many && !chosen[x.id]!.length && a.id === "any")
                      }
                    />
                    {a.label}
                    {a.hint && <small>{a.hint}</small>}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <p className="tc-small" style={{ margin: "24px 0 14px" }}>
            Budget is not a question yet, because no shop has allowed us to show
            its prices.
          </p>
          <button className="grad-cta">Show my list</button>
        </form>
      )}
      {found && c && (
        <section id="results" className="tc-section" aria-labelledby="found">
          <Counted kind="finder" target={c.slug} />
          <div className="grad-head">
            <h2 id="found">
              {found.picks.length
                ? `${found.total.toLocaleString("en")} fit, these fit best`
                : "Nothing fits"}
            </h2>
            <ShareButton title={`Find a ${c.one}`} className="tc-action" />
          </div>
          {found.relaxed.length > 0 && (
            <p className="tc-note" style={{ marginBottom: 14 }}>
              Too few products met every answer, so we left out:{" "}
              {found.relaxed.join(", ")}.
            </p>
          )}
          {found.picks.length ? (
            <ProductGrid
              rows={found.picks.map((p) => p.row)}
              category={c.slug}
              notes={Object.fromEntries(
                found.picks.map((p, i) => [
                  p.row.s,
                  `${roles[i] ? `${roles[i]}. ` : ""}${p.reasons[0] ?? "Meets your answers"}.`,
                ]),
              )}
            />
          ) : (
            <div className="tc-empty">
              <p>Choose “No preference” for one of the questions.</p>
            </div>
          )}
        </section>
      )}
      {c && guidesFor(c.slug).length > 0 && (
        <ul className="tc-chips tc-section">
          {guidesFor(c.slug).map((g) => (
            <li key={g.slug}>
              <Link href={`/tech/guides/${g.slug}`}>{g.title}</Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
