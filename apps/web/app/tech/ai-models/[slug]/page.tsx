import Link from "next/link";
import { notFound } from "next/navigation";
import { modelMemory, QUANTS, type Row } from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { ScoreBars } from "@/components/tech/bars";
import { Breadcrumbs } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { breadcrumbJsonLd } from "@/lib/seo";
import { CONTEXTS, gib, isLanguage, size, TASKS, words } from "@/lib/tech/ai";
import { modelBySlug, models, rowsOf } from "@/lib/tech/data";
import { productPath } from "@/lib/tech/links";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const m = modelBySlug((await params).slug);
  if (!m) return {};
  const need = isLanguage(m)
    ? ` It needs about ${gib(modelMemory(m, "q4", 8192).total)} at 4-bit precision.`
    : "";
  return techMeta({
    title: `${m.name}: memory and hardware needed`,
    description: `${m.name} has ${size(m.params)} parameters.${need} See every precision, context length and matching graphics chips.`,
    path: `/tech/ai-models/${m.slug}`,
    index: isLanguage(m),
  });
}
export default async function ModelPage({ params }: Props) {
  const m = modelBySlug((await params).slug);
  if (!m) notFound();
  const lang = isLanguage(m);
  const est = modelMemory(m, "q4", 8192);
  const contexts =
    est.cache === null
      ? [8192]
      : CONTEXTS.filter((c) => c <= (m.context ?? 32768)).slice(0, 5);
  const gpus = (await rowsOf("gpus")).filter(
    (r) => r.k === "chip" && typeof r.v.vram === "number",
  );
  const smallest = (need: number): Row[] => {
    const fits = gpus
      .filter((r) => (r.v.vram as number) >= need)
      .sort(
        (a, b) =>
          (a.v.vram as number) - (b.v.vram as number) ||
          (b.y ?? 0) - (a.y ?? 0) ||
          (b.r ?? 0) - (a.r ?? 0),
      );
    return fits.filter((r) => r.v.vram === fits[0]?.v.vram).slice(0, 6);
  };
  const four = smallest(est.total);
  const related = models.models
    .filter((x) => x.family === m.family && x.slug !== m.slug)
    .sort((a, b) => b.downloads - a.downloads)
    .slice(0, 12);
  const rows: [string, string | undefined][] = [
    ["Does", TASKS[m.task]],
    ["Parameters", size(m.params)],
    [
      "Longest context",
      m.context === undefined
        ? undefined
        : `${m.context.toLocaleString("en")} tokens`,
    ],
    ["Architecture", m.architecture?.replace(/For.*$/, "")],
    ["Layers", m.layers?.toString()],
    [
      "Experts",
      m.experts
        ? `${m.expertsActive ?? "Some"} of ${m.experts} active`
        : undefined,
    ],
    ["Licence", m.license ?? "Not stated"],
    ["Access", m.gated ? "Ask for access on the model page" : "Open download"],
    ["Published", m.created],
  ];
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { label: "Tech", href: "/tech" },
          { label: "AI models", href: "/tech/ai-models" },
          { label: m.name, href: `/tech/ai-models/${m.slug}` },
        ])}
      />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "AI models", href: "/tech/ai-models" },
          { label: m.name },
        ]}
      />
      <header className="tc-head">
        <h1>{m.name}</h1>
        <p className="tc-lead">
          {lang
            ? `Plan for about ${gib(est.total)} of memory at 4-bit precision${est.cache === null ? ", before the conversation cache" : " with an 8K context"}.`
            : `${size(m.params)} parameters. Models of this kind need working memory that depends on the output size, so we show the weights only.`}
        </p>
        <div className="tc-actions">
          {lang && (
            <Link
              className="grad-cta"
              href={`/tech/ai-hardware?model=${m.slug}`}
            >
              Check my PC
            </Link>
          )}
          <a
            className="tc-action"
            href={`https://huggingface.co/${m.id}`}
            rel="noopener nofollow"
          >
            Model page
          </a>
          <ShareButton title={m.name} className="tc-action" />
        </div>
        <PhotoFan photos={coversOf("servers", "cpus", "ram", "gpus")} />
      </header>
      <div className="tc-body">
        <section aria-labelledby="facts">
          <h2 id="facts">Facts</h2>
          <div className="tc-specs">
            <section>
              <dl>
                {rows
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
              </dl>
            </section>
          </div>
        </section>
        <section aria-labelledby="memory">
          <h2 id="memory">
            {lang ? "Memory by precision" : "Weights by precision"}
          </h2>
          <div
            className="tc-scroll"
            tabIndex={0}
            role="region"
            aria-label="Memory needed"
          >
            <table className="tc-table">
              <thead>
                <tr>
                  <th scope="col">Precision</th>
                  {lang ? (
                    contexts.map((c) => (
                      <th key={c} scope="col" className="is-num">
                        {est.cache === null
                          ? "Without cache"
                          : `${words(c)} context`}
                      </th>
                    ))
                  ) : (
                    <th scope="col" className="is-num">
                      Weights
                    </th>
                  )}
                  <th scope="col">Quality</th>
                </tr>
              </thead>
              <tbody>
                {QUANTS.map((x) => (
                  <tr key={x.id}>
                    <th scope="row">{x.name}</th>
                    {lang ? (
                      contexts.map((c) => (
                        <td key={c} className="is-num">
                          {gib(modelMemory(m, x.id, c).total)}
                        </td>
                      ))
                    ) : (
                      <td className="is-num">
                        {gib(modelMemory(m, x.id, 0).weights)}
                      </td>
                    )}
                    <td>{x.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tc-small" style={{ marginTop: 12 }}>
            {lang
              ? est.cache === null
                ? `The conversation cache is not included. ${m.cacheNote ?? "The model's page does not publish the shape we need to work it out."} Real use will be higher.`
                : `Weights, conversation cache for one user and ${est.overhead} GB of working space.`
              : ""}{" "}
            <Link href="/tech/tools/llm-vram-calculator">See the formula</Link>
          </p>
        </section>
        {lang && est.cache !== null && (
          <section aria-labelledby="split">
            <h2 id="split">Where the memory goes</h2>
            <ScoreBars
              items={[
                ["Weights", est.weights],
                ["Conversation cache, 8K", est.cache],
                ["Working space", est.overhead],
              ].map(([label, v]) => ({
                label: `${label}, ${gib(v as number)}`,
                value: Math.round(((v as number) / est.total) * 100),
              }))}
              suffix="%"
            />
          </section>
        )}
        {lang && (
          <section aria-labelledby="cards">
            <h2 id="cards">
              {four.length
                ? `Smallest single cards that hold it: ${four[0]!.v.vram} GB`
                : "No single card in the catalogue holds it"}
            </h2>
            {four.length ? (
              <ul className="tc-chips">
                {four.map((r) => (
                  <li key={r.s}>
                    <Link href={productPath(r.s)} prefetch={false}>
                      {r.n}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tc-lead">
                At 4-bit precision it needs several cards, a server, or a lot of
                slower main memory.
              </p>
            )}
          </section>
        )}
        {related.length > 0 && (
          <section aria-labelledby="family">
            <h2 id="family">More {m.family} models</h2>
            <ul className="tc-chips">
              {related.map((x) => (
                <li key={x.slug}>
                  <Link href={`/tech/ai-models/${x.slug}`} prefetch={false}>
                    {x.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="tc-small">
          Facts from the public model page, checked {models.checked}.
        </p>
      </div>
    </>
  );
}
