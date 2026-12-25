import Link from "next/link";
import {
  bestFit,
  FIT_TEXT,
  QUANTS,
  type Fit,
  type Params,
  type QuantId,
  type Status,
} from "@utilora/tech-engine";
import { StatusMark } from "@/components/tech/build-report";
import { Counted } from "@/components/tech/recent";
import { Breadcrumbs } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { gib, isLanguage, size, words, CONTEXTS } from "@/lib/tech/ai";
import { modelBySlug, models, rowsOf } from "@/lib/tech/data";
import { productPath } from "@/lib/tech/links";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { photosOf } from "@/lib/tech/examples";

type Props = { searchParams: Promise<Params> };
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
export const generateMetadata = async ({ searchParams }: Props) =>
  techMeta({
    title: "AI hardware: which models can my PC run?",
    description:
      "Enter your video memory and main memory to see which open AI models fit, at which precision, and which graphics cards hold more.",
    path: "/tech/ai-hardware",
    index: !Object.keys(await searchParams).length,
  });
const TONE: Record<Fit, Status> = { gpu: "ok", split: "conditions", no: "no" };
const VRAM = [0, 4, 6, 8, 10, 12, 16, 20, 24, 32, 48, 64, 80, 96, 128, 192];
export default async function AiHardwarePage({ searchParams }: Props) {
  const q = await searchParams;
  const n = (k: string, d: number, max: number) => {
    const v = Number(one(q[k]));
    return one(q[k]) !== "" && Number.isFinite(v)
      ? Math.min(max, Math.max(0, v))
      : d;
  };
  const [vram, ram] = [n("vram", 16, 2048), n("ram", 32, 8192)];
  const context = CONTEXTS.includes(n("context", 8192, 131072))
    ? n("context", 8192, 131072)
    : 8192;
  const floor = (
    ["q8", "q4", "q2"].includes(one(q.quality)) ? one(q.quality) : "q4"
  ) as QuantId;
  const chosen = modelBySlug(one(q.model));
  const results = models.models
    .filter(isLanguage)
    .filter((m) => (m.context ?? context) >= context || !m.context)
    .map((m) => ({ m, f: bestFit(m, vram, ram, context, floor) }));
  const fits = (fit: Fit) => results.filter((r) => r.f.fit === fit);
  const roomy = Math.max(0, ...fits("gpu").map((r) => r.m.params)) / 4;
  const best = fits("gpu")
    .filter((r) => r.m.params >= roomy)
    .sort((a, b) => b.m.downloads - a.m.downloads)
    .slice(0, 20);
  const split = fits("split")
    .sort((a, b) => b.f.share - a.f.share || b.m.downloads - a.m.downloads)
    .slice(0, 10);
  const mine = chosen && bestFit(chosen, vram, ram, context, floor);
  const chips = (await rowsOf("gpus")).filter(
    (r) => r.k === "chip" && typeof r.v.vram === "number" && (r.y ?? 0) >= 2022,
  );
  const steps = [...new Set(chips.map((r) => r.v.vram as number))]
    .filter((v) => v > vram)
    .sort((a, b) => a - b)
    .slice(0, 3);
  const table = (list: typeof results) => (
    <div className="tc-scroll" tabIndex={0} role="region" aria-label="Models">
      <table className="tc-table">
        <thead>
          <tr>
            <th scope="col">Model</th>
            <th scope="col" className="is-num">
              Parameters
            </th>
            <th scope="col">Best precision that fits</th>
            <th scope="col" className="is-num">
              Memory
            </th>
            <th scope="col">Licence</th>
          </tr>
        </thead>
        <tbody>
          {list.map(({ m, f }) => (
            <tr key={m.slug}>
              <th scope="row">
                <Link href={`/tech/ai-models/${m.slug}`} prefetch={false}>
                  {m.name}
                </Link>
              </th>
              <td className="is-num">{size(m.params)}</td>
              <td>
                {QUANTS.find((x) => x.id === f.quant)!.name}
                {f.fit === "split" &&
                  `, ${Math.round(f.share * 100)}% on the card`}
              </td>
              <td className="is-num">
                {gib(f.need.total)}
                {f.need.cache === null && " or more"}
              </td>
              <td>{m.license ?? "Not stated"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <>
      <Counted kind="tool" target="ai-hardware" />
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "AI hardware" }]}
      />
      <header className="tc-head">
        <h1>Which AI models fit my PC?</h1>
        <p className="tc-lead">
          Memory decides it. A model that fits in video memory answers fast. One
          that spills into main memory still works, but slowly.
        </p>
        <PhotoFan photos={photosOf("gpus")} />
      </header>
      <form className="tc-panel tc-form">
        <div className="tc-pair">
          <label>
            Video memory in GB
            <input
              type="number"
              name="vram"
              min={0}
              max={2048}
              step="any"
              list="vram"
              defaultValue={vram}
            />
            <small>On a Mac, use about three quarters of its memory</small>
          </label>
          <label>
            Main memory in GB
            <input
              type="number"
              name="ram"
              min={0}
              max={8192}
              step="any"
              defaultValue={ram}
            />
            <small>A quarter stays free for the system</small>
          </label>
          <label>
            Conversation length
            <select name="context" defaultValue={context}>
              {CONTEXTS.map((c) => (
                <option key={c} value={c}>
                  {words(c)} tokens
                </option>
              ))}
            </select>
            <small>4K tokens is about 3,000 words</small>
          </label>
          <label>
            Lowest quality to accept
            <select name="quality" defaultValue={floor}>
              <option value="q8">8-bit, near original</option>
              <option value="q4">4-bit, common choice</option>
              <option value="q2">2-bit, large loss</option>
            </select>
          </label>
        </div>
        {chosen && <input type="hidden" name="model" value={chosen.slug} />}
        <datalist id="vram">
          {VRAM.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
        <div className="tc-actions">
          <button className="grad-cta">Show models</button>
          <ShareButton title="Models that fit my PC" className="tc-action" />
        </div>
      </form>
      {chosen && mine && (
        <section
          className="tc-panel tc-build-side"
          style={{ marginTop: 16 }}
          aria-label={chosen.name}
        >
          <StatusMark
            status={TONE[mine.fit]}
            text={`${chosen.name}: ${FIT_TEXT[mine.fit].toLowerCase()}`}
          />
          <p>
            {mine.quant
              ? `${QUANTS.find((x) => x.id === mine.quant)!.name} needs ${gib(mine.need.total)}.`
              : `Even the lowest accepted precision needs ${gib(mine.need.total)}.`}
            {mine.need.cache === null &&
              " The conversation cache comes on top."}
          </p>
        </section>
      )}
      <section className="tc-section" aria-labelledby="fast">
        <div className="grad-head">
          <h2 id="fast">
            {fits("gpu").length} models fit in {vram} GB of video memory
          </h2>
          <Link href="/tech/ai-models">All models</Link>
        </div>
        {best.length > 0 && (
          <p className="tc-lead" style={{ marginBottom: 14 }}>
            The most downloaded of the larger ones.
          </p>
        )}
        {best.length ? (
          table(best)
        ) : (
          <p className="tc-lead">
            None at this quality. Accept a lower precision, or a shorter
            conversation.
          </p>
        )}
      </section>
      {split.length > 0 && (
        <section className="tc-section" aria-labelledby="slow">
          <div className="grad-head">
            <h2 id="slow">Work with help from main memory</h2>
          </div>
          {table(split)}
        </section>
      )}
      {steps.length > 0 && (
        <section className="tc-section" aria-labelledby="next">
          <div className="grad-head">
            <h2 id="next">What more memory brings</h2>
          </div>
          <ul className="tc-differences">
            {steps.map((v) => {
              const more = results.filter(
                (r) =>
                  r.f.fit !== "gpu" &&
                  bestFit(r.m, v, ram, context, floor).fit === "gpu",
              ).length;
              return (
                <li key={v} className="is-plain">
                  <strong>{v} GB</strong>
                  <p>
                    {more} more models fit. Chips with it:{" "}
                    {chips
                      .filter((r) => r.v.vram === v)
                      .sort((a, b) => (b.r ?? 0) - (a.r ?? 0))
                      .slice(0, 3)
                      .map((r, i) => (
                        <span key={r.s}>
                          {i > 0 && ", "}
                          <Link href={productPath(r.s)} prefetch={false}>
                            {r.n.replace(
                              /^(NVIDIA|AMD) (GeForce |Radeon )?/,
                              "",
                            )}
                          </Link>
                        </span>
                      ))}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <p className="tc-note tc-section">
        These are estimates from each model’s published shape, not speed tests.
        Programs differ in how much they reserve.{" "}
        <Link href="/tech/tools/llm-vram-calculator">See the formula</Link>, or{" "}
        <Link href="/tech/tools/ai-cost-calculator">
          compare owning with renting
        </Link>
        .
      </p>
    </>
  );
}
