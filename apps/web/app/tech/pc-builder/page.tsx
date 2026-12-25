import Link from "next/link";
import { SLOTS, type Params, type SlotId } from "@utilora/tech-engine";
import { PcBuilder } from "@/components/tech/pc-builder";
import { Breadcrumbs } from "@/components/ui/primitives";
import { readPicks } from "@/lib/tech/build-code";
import { exampleBuilds } from "@/lib/tech/data";
import { loadBuild } from "@/lib/tech/parts";
import { techBuild } from "@/lib/tech/remote";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan, Thumb } from "@/components/tech/look";
import { coversOf, photosOf } from "@/lib/tech/examples";

type Props = { searchParams: Promise<Params> };
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
export const generateMetadata = async ({ searchParams }: Props) =>
  techMeta({
    title: "PC builder with compatibility checks",
    description:
      "Choose PC parts and check sockets, memory, clearances, power and plugs as you go. Save, share or export the list.",
    path: "/tech/pc-builder",
    index: !Object.keys(await searchParams).length,
  });
export default async function BuilderPage({ searchParams }: Props) {
  const q = await searchParams;
  const examples = await exampleBuilds();
  const from = one(q.from);
  const base = from
    ? (examples.find((e) => e.slug === from) ?? (await techBuild(from)))
    : null;
  const picks = base
    ? Object.entries(base.parts).flatMap(([slot, l]) =>
        l.map((p) => ({
          slot: slot as SlotId,
          slug: p.slug,
          count: p.count ?? 1,
        })),
      )
    : readPicks(one(q.b));
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "PC builder" }]}
      />
      <header className="tc-head">
        <h1>PC builder</h1>
        <p className="tc-lead">
          Add parts in any order. The picker hides what cannot fit, and unknown
          values are marked as unknown.
        </p>
        <PhotoFan
          photos={coversOf("cases", "motherboards", "cpu-coolers", "gpus")}
        />
      </header>
      <PcBuilder
        key={from}
        initial={await loadBuild(picks)}
        photos={Object.fromEntries(
          SLOTS.map((s) => [
            s.category,
            photosOf(s.category, 1)[0]?.file ?? "",
          ]),
        )}
        title={base?.title ?? ""}
      />
      <section className="tc-section" aria-labelledby="examples">
        <div className="grad-head">
          <h2 id="examples">Start from an example</h2>
        </div>
        <ul className="tc-rows tc-two">
          {examples.map((e, i) => (
            <li key={e.slug}>
              <Link href={`/tech/pc-builder/${e.slug}`}>
                <Thumb category="cases" nth={i} />
                <strong>{e.title}</strong>
                <span>{e.use}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
