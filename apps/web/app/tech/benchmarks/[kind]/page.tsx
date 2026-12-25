import Link from "next/link";
import { notFound } from "next/navigation";
import { fold, type Params } from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { points, ResultBars } from "@/components/tech/bars";
import { Breadcrumbs } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { breadcrumbJsonLd } from "@/lib/seo";
import { benchmarks, rowsOf } from "@/lib/tech/data";
import { productPath } from "@/lib/tech/links";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { photosOf } from "@/lib/tech/examples";

type Props = {
  params: Promise<{ kind: string }>;
  searchParams: Promise<Params>;
};
const NAMES: Record<string, { title: string; category: string; one: string }> =
  {
    cpu: {
      title: "Processor benchmark results",
      category: "cpus",
      one: "processor",
    },
    gpu: {
      title: "Graphics benchmark results",
      category: "gpus",
      one: "graphics chip",
    },
  };
const MAKERS = {
  cpu: ["AMD", "Intel", "Apple"],
  gpu: ["NVIDIA", "AMD", "Intel", "Apple"],
};
const SIZE = 60;
const word = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
export async function generateMetadata({ params, searchParams }: Props) {
  const { kind } = await params;
  const n = NAMES[kind];
  if (!n) return {};
  return techMeta({
    title: n.title,
    description: `Every ${n.one} with at least five Blender runs, ranked by the median, with spread, power draw and links to full specifications.`,
    path: `/tech/benchmarks/${kind}`,
    index: !Object.keys(await searchParams).length,
  });
}

export default async function KindPage({ params, searchParams }: Props) {
  const { kind } = await params;
  const n = NAMES[kind];
  if (!n) notFound();
  const k = kind as "cpu" | "gpu";
  const q = await searchParams;
  const [maker, text] = [word(q.maker), word(q.q).slice(0, 60)];
  const page = Math.max(1, Math.floor(Number(word(q.page))) || 1);
  const [bench, rows] = await Promise.all([benchmarks(), rowsOf(n.category)]);
  const all = bench[k].map((r, i) => ({ ...r, rank: i + 1 }));
  const words = fold(text).split(" ").filter(Boolean);
  const found = all.filter(
    (r) =>
      (!maker || r.n.startsWith(maker)) &&
      words.every((w) => fold(r.n).includes(w)),
  );
  const shown = found.slice((page - 1) * SIZE, page * SIZE);
  const link = (o: Record<string, string>) => {
    const p = new URLSearchParams(
      Object.entries({ maker, q: text, ...o }).filter(([, v]) => v),
    );
    return `/tech/benchmarks/${kind}${p.size ? `?${p}` : ""}`;
  };
  const watts = new Map(
    rows.filter((r) => typeof r.v.tdp === "number" && r.r).map((r) => [r.s, r]),
  );
  const dots = all
    .filter((r) => r.s && watts.has(r.s))
    .map((r) => ({
      n: r.n,
      s: r.s!,
      m: r.m,
      w: watts.get(r.s!)!.v.tdp as number,
    }));
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { label: "Tech", href: "/tech" },
          { label: "Benchmarks", href: "/tech/benchmarks" },
          { label: n.title, href: `/tech/benchmarks/${kind}` },
        ])}
      />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "Benchmarks", href: "/tech/benchmarks" },
          { label: k === "cpu" ? "Processors" : "Graphics" },
        ]}
      />
      <header className="tc-head">
        <h1>{n.title}</h1>
        <p className="tc-lead">
          Median Blender {bench.version} score of {all.length} chips. Higher is
          faster. The thin line covers the middle 80% of runs.
        </p>
        <PhotoFan photos={photosOf(`${kind}s`)} />
      </header>
      <form
        className="tc-bar"
        action={`/tech/benchmarks/${kind}`}
        role="search"
      >
        <label>
          <span className="sr-only">Find a chip</span>
          <input
            type="search"
            name="q"
            defaultValue={text}
            placeholder={k === "cpu" ? "Ryzen 7" : "RTX 40"}
          />
        </label>
        {maker && <input type="hidden" name="maker" value={maker} />}
        <button>Find</button>
        <ul className="tc-chips">
          {["", ...MAKERS[k]].map((m) => (
            <li key={m}>
              <Link
                href={link({ maker: m })}
                aria-current={m === maker ? "true" : undefined}
                scroll={false}
              >
                {m || "All makers"}
              </Link>
            </li>
          ))}
        </ul>
        <ShareButton title={n.title} className="tc-action" />
      </form>
      {shown.length ? (
        <ResultBars
          results={shown}
          max={all[0]!.hi}
          start={(page - 1) * SIZE + 1}
        />
      ) : (
        <div className="tc-empty">
          <h2>No result for that</h2>
          <p>
            The chip has fewer than five runs, or the name is written
            differently.
          </p>
          <Link className="grad-cta" href={`/tech/benchmarks/${kind}`}>
            Show all
          </Link>
        </div>
      )}
      {found.length > SIZE && (
        <nav className="tc-pages" aria-label="Pages">
          {page > 1 && (
            <Link
              className="tc-action"
              href={link({ page: page > 2 ? String(page - 1) : "" })}
            >
              Previous
            </Link>
          )}
          <span>
            Page {page} of {Math.ceil(found.length / SIZE)}
          </span>
          {page * SIZE < found.length && (
            <Link className="tc-action" href={link({ page: String(page + 1) })}>
              Next
            </Link>
          )}
        </nav>
      )}
      {dots.length > 5 && !text && page === 1 && (
        <Scatter
          dots={maker ? dots.filter((d) => d.n.startsWith(maker)) : dots}
          one={n.one}
        />
      )}
    </>
  );
}
/** Result against rated power. Up and to the left is more work per watt. */
function Scatter({
  dots,
  one,
}: {
  dots: { n: string; s: string; m: number; w: number }[];
  one: string;
}) {
  if (dots.length < 5) return null;
  const nice = (v: number) => {
    const p = 10 ** Math.floor(Math.log10(v));
    return Math.ceil(v / p) * p;
  };
  const [mx, my] = [
    nice(Math.max(...dots.map((d) => d.w))),
    nice(Math.max(...dots.map((d) => d.m))),
  ];
  const x = (w: number) => 64 + (w / mx) * 710;
  const y = (m: number) => 372 - (m / my) * 340;
  const best = [...dots].sort((a, b) => b.m / b.w - a.m / a.w).slice(0, 5);
  return (
    <section className="tc-section" aria-labelledby="watts">
      <div className="grad-head">
        <h2 id="watts">Speed for each watt</h2>
      </div>
      <p className="tc-lead" style={{ marginBottom: 16 }}>
        Each dot is one {one}. The higher and further left, the more work it
        does for its rated power. Most efficient:{" "}
        {best.map((d) => d.n).join(", ")}.
      </p>
      <figure className="tc-figure tc-panel">
        <svg
          viewBox="0 0 800 420"
          role="group"
          aria-label="Score against rated power"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <path d={`M64 ${y(my * f)}H774`} className="tc-axis" />
              <text x={56} y={y(my * f) + 4} textAnchor="end">
                {points(my * f)}
              </text>
              <text x={x(mx * f)} y={392} textAnchor="middle">
                {Math.round(mx * f)}
              </text>
            </g>
          ))}
          <text x={64} y={14}>
            Score
          </text>
          <text x={774} y={412} textAnchor="end">
            Rated power in watts
          </text>
          {dots.map((d) => (
            <a
              key={d.s}
              href={productPath(d.s)}
              aria-label={`${d.n}: ${points(d.m)} at ${d.w} watts`}
            >
              <circle cx={x(d.w)} cy={y(d.m)} r={5.5} className="tc-dot">
                <title>{`${d.n}: ${points(d.m)} at ${d.w} W`}</title>
              </circle>
            </a>
          ))}
        </svg>
      </figure>
    </section>
  );
}
