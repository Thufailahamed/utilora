import { notFound } from "next/navigation";
import {
  checkNeeds,
  GAMES,
  gameBySlug,
  needOf,
  VERDICT_TEXT,
  type Params,
} from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { StatusMark } from "@/components/tech/build-report";
import { NeedTable, TONE } from "@/components/tech/need-table";
import { PcFields, readPc } from "@/components/tech/pc-form";
import { Breadcrumbs } from "@/components/ui/primitives";
import { breadcrumbJsonLd } from "@/lib/seo";
import { chipIndex, makerOf } from "@/lib/tech/chips";
import { machineOf } from "@/lib/tech/machine";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

export const dynamicParams = false;
export const generateStaticParams = () => GAMES.map((g) => ({ slug: g.slug }));
type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Params>;
};
export async function generateMetadata({ params, searchParams }: Props) {
  const g = gameBySlug((await params).slug);
  return g
    ? techMeta({
        title: `${g.name} system requirements and PC check`,
        description: `Published ${g.name} requirements for ${g.tiers.map((t) => t.name.toLowerCase()).join(", ")}, and a check against your own PC.`,
        path: `/tech/games/${g.slug}`,
        index: !Object.keys(await searchParams).length,
      })
    : {};
}
export default async function GamePage({ params, searchParams }: Props) {
  const g = gameBySlug((await params).slug);
  if (!g) notFound();
  const pc = readPc(await searchParams);
  const asked = Object.values(pc).some(Boolean);
  const { names, find } = await chipIndex();
  const machine = await machineOf(pc);
  const results = asked
    ? g.tiers.map((t) => ({
        t,
        r: checkNeeds(
          needOf(
            t,
            { cpu: makerOf(pc.cpu), gpu: makerOf(pc.gpu) },
            (k, n) => find(k, n)?.m,
          ),
          machine,
        ),
      }))
    : [];
  const gb = (v?: number) =>
    v === undefined ? "Not stated" : v < 1 ? `${v * 1024} MB` : `${v} GB`;
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { label: "Tech", href: "/tech" },
          { label: "Can my PC run it", href: "/tech/games" },
          { label: g.name, href: `/tech/games/${g.slug}` },
        ])}
      />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "Can my PC run it", href: "/tech/games" },
          { label: g.name },
        ]}
      />
      <header className="tc-head">
        <h1>Can my PC run {g.name}?</h1>
        <p className="tc-lead">{g.note}</p>
        <PhotoFan photos={coversOf("monitors", "mice", "headphones", "gpus")} />
      </header>
      <form className="tc-panel tc-form" action={`/tech/games/${g.slug}`}>
        <PcFields pc={pc} names={names} />
        <button className="grad-cta" style={{ justifySelf: "start" }}>
          Check my PC
        </button>
      </form>
      {results.map(({ t, r }) => (
        <section key={t.name} className="tc-section" aria-label={t.name}>
          <div className="grad-head">
            <h2>{t.name}</h2>
            <StatusMark
              status={TONE[r.verdict]}
              text={VERDICT_TEXT[r.verdict]}
            />
          </div>
          <NeedTable lines={r.lines} />
        </section>
      ))}
      <section className="tc-section" aria-labelledby="needs">
        <div className="grad-head">
          <h2 id="needs">Published requirements</h2>
        </div>
        <div
          className="tc-scroll"
          tabIndex={0}
          role="region"
          aria-label="Published requirements"
        >
          <table className="tc-table">
            <thead>
              <tr>
                <th scope="col">Level</th>
                <th scope="col">Processor</th>
                <th scope="col">Graphics</th>
                <th scope="col">Video memory</th>
                <th scope="col">Memory</th>
                <th scope="col">Disk</th>
                <th scope="col">System</th>
              </tr>
            </thead>
            <tbody>
              {g.tiers.map((t) => (
                <tr key={t.name}>
                  <th scope="row">
                    {t.name}
                    {t.target && (
                      <small className="tc-small" style={{ display: "block" }}>
                        {t.target}
                      </small>
                    )}
                  </th>
                  <td>
                    {t.cpu.map((c) => c.text).join(" or ") || "See the note"}
                  </td>
                  <td>{t.gpu.map((c) => c.text).join(" or ")}</td>
                  <td>{gb(t.vram)}</td>
                  <td>{gb(t.ram)}</td>
                  <td>
                    {gb(t.disk)}
                    {t.ssd && " SSD"}
                  </td>
                  <td>{t.os.join(" or ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="tc-small" style={{ marginTop: 12 }}>
          Source:{" "}
          <a href={g.source} rel="noopener nofollow">
            {g.maker} support
          </a>
          , checked {g.checked}. {g.name} is a trademark of its owner, who does
          not endorse this page.
        </p>
      </section>
      <p className="tc-note tc-section">
        Chips are compared by measured Blender results, which show rough
        strength and not frame rates.
      </p>
    </>
  );
}
