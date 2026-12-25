import Link from "next/link";
import {
  checkBuild,
  SLOTS,
  STATUS_TEXT,
  type Build,
  type Params,
  type Status,
} from "@utilora/tech-engine";
import { Checks, StatusMark, Verdict } from "@/components/tech/build-report";
import { PairForm } from "@/components/tech/pair-form";
import { Breadcrumbs } from "@/components/ui/primitives";
import { productBySlug } from "@/lib/tech/data";
import { valuesOf } from "@/lib/tech/links";
import { slotOf } from "@/lib/tech/parts";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

type Props = { searchParams: Promise<Params> };
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
export const generateMetadata = async ({ searchParams }: Props) =>
  techMeta({
    title: "PC part compatibility checker",
    description:
      "Check whether a CPU fits a motherboard, a graphics card fits a case, or a power supply has the right plugs, with the reason.",
    path: "/tech/compatibility",
    index: !Object.keys(await searchParams).length,
  });
const MEANING: Record<Status, string> = {
  ok: "Both records list values that match.",
  conditions:
    "It works if something else is true, such as a newer BIOS. We name the condition.",
  no: "The records rule it out, and we say which value does.",
  unknown: "A value is missing. We do not guess it.",
};
export default async function CompatibilityPage({ searchParams }: Props) {
  const q = await searchParams;
  const [a, b] = await Promise.all([
    productBySlug(one(q.a)),
    productBySlug(one(q.b)),
  ]);
  const [x, y] = [a && slotOf(a.category), b && slotOf(b.category)];
  const build: Build = {};
  for (const [p, s] of [
    [a, x],
    [b, y],
  ] as const)
    if (p && s)
      (build[s] ??= []).push({ s: p.slug, n: p.name, v: valuesOf(p) });
  const checks =
    x && y
      ? checkBuild(build).filter(
          (c) =>
            (c.id === "psu-watts" && [x, y].includes("psu")) ||
            (c.parts.includes(x) && c.parts.includes(y)),
        )
      : [];
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Compatibility" }]}
      />
      <header className="tc-head">
        <h1>Do these two fit?</h1>
        <p className="tc-lead">
          Choose two PC parts. For a whole computer, use the{" "}
          <Link href="/tech/pc-builder">PC builder</Link>.
        </p>
        <PhotoFan
          photos={coversOf("motherboards", "ram", "cpu-coolers", "cpus")}
        />
      </header>
      <PairForm
        path="/tech/compatibility"
        a={a && { slug: a.slug, name: a.name }}
        b={b && { slug: b.slug, name: b.name }}
      />
      {a && b && (
        <section
          className="tc-panel tc-build-side"
          style={{ marginTop: 16 }}
          aria-live="polite"
          aria-label="Result"
        >
          {!x || !y ? (
            <p>
              The rules cover{" "}
              {SLOTS.map((s) => s.name.toLowerCase()).join(", ")}. One of these
              products is something else.
            </p>
          ) : checks.length ? (
            <>
              <Verdict checks={checks} />
              <Checks checks={checks} />
            </>
          ) : (
            <p>
              These two parts do not touch each other in a PC, so there is
              nothing to check between them.
            </p>
          )}
        </section>
      )}
      <section className="tc-section" aria-labelledby="four">
        <div className="grad-head">
          <h2 id="four">Four possible answers</h2>
        </div>
        <ul className="tc-differences">
          {(Object.keys(STATUS_TEXT) as Status[]).map((s) => (
            <li key={s} className="is-plain">
              <StatusMark status={s} />
              <p>{MEANING[s]}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
