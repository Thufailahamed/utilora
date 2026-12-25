import Link from "next/link";
import {
  checkBuild,
  llmMemory,
  localCost,
  modelMemory,
  QUANTS,
  rentCost,
  worst,
  type Params,
} from "@utilora/tech-engine";
import { CONTEXTS, gib, isLanguage, words } from "@/lib/tech/ai";
import {
  benchmarks,
  modelBySlug,
  models,
  productBySlug,
  rowsOf,
} from "@/lib/tech/data";
import { productPath, valuesOf } from "@/lib/tech/links";
import { points, ResultBars, ScoreBars } from "../bars";
import { StatusMark } from "../build-report";
import { PairForm } from "../pair-form";

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
const number = (q: Params, k: string, d: number, min: number, max: number) => {
  const v = Number(one(q[k]));
  return one(q[k]) !== "" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : d;
};
export async function LlmMemory({ q }: { q: Params }) {
  const typed = one(q.model).trim().slice(0, 120);
  const list = models.models.filter(isLanguage);
  const own = number(q, "billions", 0, 0, 5000);
  const m = own
    ? undefined
    : (modelBySlug(typed) ??
      list.find((x) => x.name.toLowerCase() === typed.toLowerCase()) ??
      (typed ? undefined : (modelBySlug("qwen-qwen3-8b") ?? list[0])));
  const quant =
    QUANTS.find((x) => x.id === one(q.quant)) ??
    QUANTS.find((x) => x.id === "q4")!;
  const context = CONTEXTS.includes(Number(one(q.context)))
    ? Number(one(q.context))
    : 8192;
  const users = Math.round(number(q, "users", 1, 1, 256));
  const est = m
    ? modelMemory(m, quant.id, context, users)
    : own
      ? llmMemory({
          params: own * 1e9,
          bits: quant.bits,
          context,
          batch: users,
        })
      : null;
  const chips = est
    ? (await rowsOf("gpus"))
        .filter(
          (r) =>
            r.k === "chip" &&
            typeof r.v.vram === "number" &&
            r.v.vram >= est.total &&
            (r.y ?? 0) >= 2020,
        )
        .sort(
          (a, b) =>
            (a.v.vram as number) - (b.v.vram as number) ||
            (b.r ?? 0) - (a.r ?? 0),
        )
        .slice(0, 6)
    : [];
  return (
    <>
      <form className="tc-panel tc-form">
        <div className="tc-pair">
          <label>
            Model
            <input
              name="model"
              list="llms"
              defaultValue={own ? "" : (m?.name ?? typed)}
              autoComplete="off"
            />
          </label>
          <label>
            Or parameters in billions
            <input
              type="number"
              name="billions"
              min={0}
              max={5000}
              step="any"
              defaultValue={own || ""}
            />
          </label>
          <label>
            Precision
            <select name="quant" defaultValue={quant.id}>
              {QUANTS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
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
          </label>
          <label>
            Users at the same time
            <input
              type="number"
              name="users"
              min={1}
              max={256}
              defaultValue={users}
            />
          </label>
        </div>
        <datalist id="llms">
          {list.map((x) => (
            <option key={x.slug} value={x.name} />
          ))}
        </datalist>
        <button className="grad-cta" style={{ justifySelf: "start" }}>
          Calculate
        </button>
      </form>
      {est ? (
        <section
          className="tc-panel tc-answer"
          aria-live="polite"
          aria-label="Result"
        >
          <p className="tc-big">
            {gib(est.total)}
            <small>
              {m?.name ?? `${own} billion parameters`} at {quant.name}
            </small>
          </p>
          <ScoreBars
            items={(
              [
                ["Weights", est.weights],
                ...(est.cache !== null
                  ? [["Conversation cache", est.cache] as const]
                  : []),
                ["Working space", est.overhead],
              ] as [string, number][]
            ).map(([label, v]) => ({
              label: `${label}, ${gib(v)}`,
              value: Math.round((v / est.total) * 100),
            }))}
            suffix="%"
          />
          {est.cache === null && (
            <p className="tc-note">
              The conversation cache is not included.{" "}
              {m
                ? (m.cacheNote ??
                  "The model’s page does not publish the shape we need.")
                : "It depends on the model’s shape, so choose a model from the list to add it."}
            </p>
          )}
          {m?.context !== undefined && context > m.context && (
            <p className="tc-note">
              This model reads at most {m.context.toLocaleString("en")} tokens,
              so we used that.
            </p>
          )}
          {chips.length > 0 ? (
            <div>
              <h3>Cards that hold it</h3>
              <ul className="tc-chips">
                {chips.map((r) => (
                  <li key={r.s}>
                    <Link href={productPath(r.s)} prefetch={false}>
                      {r.n} <small>{r.v.vram} GB</small>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p>
              No single card in the catalogue holds this. It needs several cards
              or main memory.
            </p>
          )}
        </section>
      ) : (
        <p className="tc-note">
          We do not know that model. Choose one from the list, or type its
          number of parameters.
        </p>
      )}
    </>
  );
}
export function AiCost({ q }: { q: Params }) {
  const v = {
    price: number(q, "price", 1800, 0, 1e7),
    years: number(q, "years", 3, 0.1, 20),
    hoursPerDay: number(q, "hours", 4, 0.1, 24),
    watts: number(q, "watts", 450, 1, 1e5),
    perKwh: number(q, "kwh", 0.2, 0, 100),
    tokensPerSecond: number(q, "tps", 40, 0.1, 1e6),
  };
  const [rent, speed] = [
    number(q, "rent", 0.8, 0, 1e4),
    number(q, "rtps", 40, 0.1, 1e6),
  ];
  const mine = localCost(v);
  const theirs = rentCost(rent, speed);
  const money = (n: number) =>
    n.toLocaleString("en", { maximumFractionDigits: n < 10 ? 2 : 0 });
  const saved =
    theirs - v.tokensPerSecond ** -1 * 1e6 * (v.watts / 3.6e6) * v.perKwh;
  const even = saved > 0 ? v.price / saved : null;
  const field = (name: string, label: string, value: number, hint?: string) => (
    <label key={name}>
      {label}
      <input
        type="number"
        name={name}
        min={0}
        step="any"
        defaultValue={value}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
  return (
    <>
      <form className="tc-panel tc-form">
        <h3>Your own hardware</h3>
        <div className="tc-pair">
          {field("price", "Price", v.price)}
          {field("years", "Years of use", v.years)}
          {field("hours", "Hours of work a day", v.hoursPerDay)}
          {field("watts", "Power under load in watts", v.watts)}
          {field("kwh", "Electricity price per kWh", v.perKwh)}
          {field(
            "tps",
            "Tokens per second",
            v.tokensPerSecond,
            "Measure it, or use a published result for your model",
          )}
        </div>
        <h3>Rented hardware</h3>
        <div className="tc-pair">
          {field("rent", "Price per hour", rent)}
          {field("rtps", "Tokens per second", speed)}
        </div>
        <button className="grad-cta" style={{ justifySelf: "start" }}>
          Calculate
        </button>
      </form>
      <section
        className="tc-panel tc-result"
        aria-live="polite"
        aria-label="Result"
      >
        <dl>
          <div className="is-first">
            <dt>Own hardware, per million tokens</dt>
            <dd>{money(mine.perMillion)}</dd>
          </div>
          <div>
            <dt>Rented, per million tokens</dt>
            <dd>{money(theirs)}</dd>
          </div>
          <div>
            <dt>Tokens in {v.years} years</dt>
            <dd>
              {Math.round(mine.tokens / 1e6).toLocaleString("en")} million
            </dd>
          </div>
          <div>
            <dt>Energy cost in that time</dt>
            <dd>{money(mine.energy)}</dd>
          </div>
          <div>
            <dt>Buying is cheaper after</dt>
            <dd>
              {even
                ? `${Math.ceil(even).toLocaleString("en")} million tokens`
                : "It never is"}
            </dd>
          </div>
        </dl>
      </section>
      <p className="tc-small">All money is in the one currency you typed.</p>
    </>
  );
}
export async function ChipCompare({
  q,
  kind,
}: {
  q: Params;
  kind: "cpu" | "gpu";
}) {
  const bench = await benchmarks();
  const category = kind === "cpu" ? "cpus" : "gpus";
  const measured = async (slug: string) => {
    const p = await productBySlug(slug);
    if (!p || p.category !== category) return null;
    const chip = p.specs.chip?.[0];
    const find =
      bench[kind].find((r) => r.s === p.slug) ??
      (typeof chip === "string"
        ? bench[kind].find((r) => r.n.endsWith(chip))
        : undefined);
    return { p, r: find };
  };
  const [d1, d2] = [
    bench[kind].find((r) => r.s && /9700X|RTX 5070$/.test(r.n)),
    bench[kind].find((r) => r.s && /7 9800X3D|RTX 4070$/.test(r.n)),
  ];
  const [a, b] = await Promise.all([
    measured(one(q.a) || (d1?.s ?? "")),
    measured(one(q.b) || (d2?.s ?? "")),
  ]);
  const both = [a, b].flatMap((x) =>
    x?.r ? [{ ...x.r, n: x.p.name, s: x.p.slug }] : [],
  );
  const [x, y] = [...both].sort((m, n) => n.m - m.m);
  return (
    <>
      <PairForm
        path={`/tech/tools/${kind}-comparison`}
        category={category}
        a={a && { slug: a.p.slug, name: a.p.name }}
        b={b && { slug: b.p.slug, name: b.p.name }}
        labels={
          kind === "cpu"
            ? ["First processor", "Second processor"]
            : ["First graphics chip or card", "Second graphics chip or card"]
        }
      />
      {x && y && (
        <section
          className="tc-panel tc-answer"
          aria-live="polite"
          aria-label="Result"
        >
          <p className="tc-big">
            {Math.round((x.m / y.m - 1) * 100)}%
            <small>
              {x.n} is faster in Blender {bench.version}: {points(x.m)} against{" "}
              {points(y.m)}
            </small>
          </p>
          <ResultBars results={[x, y]} />
          {a && b && (
            <Link
              className="tc-action"
              href={`/tech/compare/${[a.p.slug, b.p.slug].sort().join("-vs-")}`}
            >
              Compare every specification
            </Link>
          )}
        </section>
      )}
      {[a, b]
        .filter((s) => s && !s.r)
        .map((s) => (
          <p key={s!.p.slug} className="tc-note">
            {s!.p.name} has fewer than five measured runs, so we show no result.
          </p>
        ))}
    </>
  );
}
export async function Upgrade({ q }: { q: Params }) {
  const [board, cpu] = await Promise.all([
    productBySlug(one(q.a)),
    productBySlug(one(q.b)),
  ]);
  const ready = board?.category === "motherboards";
  const now =
    cpu?.category === "cpus" ? (cpu.bench?.[0]?.median ?? null) : null;
  const part = ready
    ? { s: board.slug, n: board.name, v: valuesOf(board) }
    : null;
  const fits = part
    ? (await rowsOf("cpus"))
        .filter((r) => r.r && (!now || r.r > now * 1.1) && r.s !== cpu?.slug)
        .map((r) => ({
          r,
          status: worst(
            checkBuild({
              board: [part],
              cpu: [{ s: r.s, n: r.n, v: r.v }],
            }).filter(
              (c) => c.parts.includes("cpu") && c.parts.includes("board"),
            ),
          ),
        }))
        .filter((x) => x.status === "ok" || x.status === "conditions")
        .sort((x, y) => y.r.r! - x.r.r!)
        .slice(0, 15)
    : [];
  return (
    <>
      <PairForm
        path="/tech/tools/pc-upgrade"
        a={board && { slug: board.slug, name: board.name }}
        b={cpu && { slug: cpu.slug, name: cpu.name }}
        labels={["Your motherboard", "Your processor, if you know it"]}
      />
      {board && !ready && (
        <p className="tc-note">
          {board.name} is not a motherboard. Choose the board first.
        </p>
      )}
      {ready &&
        (fits.length ? (
          <div
            className="tc-scroll"
            tabIndex={0}
            role="region"
            aria-label="Upgrades"
          >
            <table className="tc-table">
              <thead>
                <tr>
                  <th scope="col">Processor</th>
                  <th scope="col" className="is-num">
                    Blender median
                  </th>
                  {now && (
                    <th scope="col" className="is-num">
                      Against yours
                    </th>
                  )}
                  <th scope="col" className="is-num">
                    Cores
                  </th>
                  <th scope="col" className="is-num">
                    Rated power
                  </th>
                  <th scope="col">Fits</th>
                </tr>
              </thead>
              <tbody>
                {fits.map(({ r, status }) => (
                  <tr key={r.s}>
                    <th scope="row">
                      <Link href={productPath(r.s)} prefetch={false}>
                        {r.n}
                      </Link>
                    </th>
                    <td className="is-num">{points(r.r!)}</td>
                    {now && (
                      <td className="is-num">{(r.r! / now).toFixed(1)}×</td>
                    )}
                    <td className="is-num">{String(r.v.cores ?? "Unknown")}</td>
                    <td className="is-num">
                      {r.v.tdp ? `${r.v.tdp} W` : "Unknown"}
                    </td>
                    <td>
                      <StatusMark status={status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="tc-note">
            No measured processor that fits {board.name} is at least 10% faster.
            A real step up needs a new board, and often new memory.
          </p>
        ))}
      {cpu && now === null && (
        <p className="tc-note">
          We hold no measured result for {cpu.name}, so the list is not limited
          to faster ones.
        </p>
      )}
    </>
  );
}
