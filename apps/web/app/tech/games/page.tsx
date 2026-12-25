import Link from "next/link";
import {
  checkNeeds,
  GAMES,
  VERDICT_TEXT,
  type Need,
  type Params,
} from "@utilora/tech-engine";
import { StatusMark } from "@/components/tech/build-report";
import { NeedTable, TONE } from "@/components/tech/need-table";
import { PcFields, readPc } from "@/components/tech/pc-form";
import { Breadcrumbs } from "@/components/ui/primitives";
import { chipIndex, makerOf } from "@/lib/tech/chips";
import { machineOf } from "@/lib/tech/machine";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

type Props = { searchParams: Promise<Params> };
export const generateMetadata = async ({ searchParams }: Props) =>
  techMeta({
    title: "Can my PC run it?",
    description:
      "Check your PC against a game's or program's published requirements, part by part, with measured results where we have them.",
    path: "/tech/games",
    index: !Object.keys(await searchParams).length,
  });
export default async function GamesPage({ searchParams }: Props) {
  const q = await searchParams;
  const pc = readPc(q);
  const want = readPc(
    Object.fromEntries(
      Object.entries(q)
        .filter(([k]) => k.startsWith("need-"))
        .map(([k, v]) => [k.slice(5), v]),
    ),
  );
  const { names, find } = await chipIndex();
  const asked = Object.values(want).some(Boolean);
  const machine = await machineOf(pc);
  const chip = (kind: "cpu" | "gpu", name: string) => {
    const r = find(kind, name);
    return {
      name: r?.n ?? name,
      ...(r && { bench: r.m }),
      maker: makerOf(r?.n ?? name),
    };
  };
  const need: Need = {
    ...(want.cpu && { cpu: chip("cpu", want.cpu) }),
    ...(want.gpu && { gpu: chip("gpu", want.gpu) }),
    ...(want.vram && { vram: Number(want.vram) }),
    ...(want.ram && { ram: Number(want.ram) }),
    ...(want.disk && { disk: Number(want.disk) }),
    ...(want.os && { os: [want.os] }),
  };
  const result = asked ? checkNeeds(need, machine) : null;
  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "Can my PC run it" },
        ]}
      />
      <header className="tc-head">
        <h1>Can my PC run it?</h1>
        <p className="tc-lead">
          Pick a game with published requirements, or type the requirements of
          any game or program from its store page.
        </p>
        <PhotoFan photos={coversOf("monitors", "mice", "headphones", "gpus")} />
      </header>
      <ul className="tc-rows tc-two">
        {GAMES.map((g) => (
          <li key={g.slug}>
            <Link href={`/tech/games/${g.slug}`}>
              <strong>{g.name}</strong>
              <span>
                {g.maker}, {g.tiers.length} published levels
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <section className="tc-section" aria-labelledby="own">
        <div className="grad-head">
          <h2 id="own">Any other game or program</h2>
        </div>
        <form className="tc-panel tc-form" action="/tech/games#result">
          <h3>It needs</h3>
          <PcFields pc={want} prefix="need-" />
          <h3>You have</h3>
          <PcFields pc={pc} names={names} />
          <button className="grad-cta" style={{ justifySelf: "start" }}>
            Check
          </button>
        </form>
      </section>
      {result && (
        <section id="result" className="tc-section" aria-labelledby="answer">
          <div className="grad-head">
            <h2 id="answer">
              <StatusMark
                status={TONE[result.verdict]}
                text={VERDICT_TEXT[result.verdict]}
              />
            </h2>
          </div>
          <NeedTable lines={result.lines} />
        </section>
      )}
      <p className="tc-note tc-section">
        We compare chips by their measured Blender results. That shows rough
        strength, not frame rates, so results within 20% are left undecided. We
        show no frame rate estimates, because we have no licensed game
        measurements.
      </p>
    </>
  );
}
