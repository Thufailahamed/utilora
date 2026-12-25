import Link from "next/link";
import { ResultBars } from "@/components/tech/bars";
import { Breadcrumbs } from "@/components/ui/primitives";
import { benchmarks, summary } from "@/lib/tech/data";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

export const metadata = techMeta({
  title: "CPU and GPU benchmarks from real owners",
  description:
    "Median Blender rendering results for processors and graphics chips, with the number of runs and the spread behind every bar.",
  path: "/tech/benchmarks",
});

export default async function BenchmarksPage() {
  const b = await benchmarks();
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Benchmarks" }]}
      />
      <header className="tc-head">
        <h1>Benchmarks</h1>
        <p className="tc-lead">
          One open test, run by thousands of owners: Blender {b.version}. We
          take the median of {summary.benchmarks.runs.toLocaleString("en")} runs
          and leave out chips with fewer than {b.minimum}.{" "}
          <Link href="/tech/about/benchmarks">How we use the data</Link>
        </p>
        <PhotoFan
          photos={coversOf("motherboards", "cpus", "cpu-coolers", "gpus")}
        />
      </header>
      {(["gpu", "cpu"] as const).map((k) => (
        <section
          key={k}
          className="tc-section"
          aria-labelledby={k}
          style={{ marginTop: 32 }}
        >
          <div className="grad-head">
            <h2 id={k}>{k === "gpu" ? "Graphics chips" : "Processors"}</h2>
            <Link href={`/tech/benchmarks/${k}`}>All {b[k].length}</Link>
          </div>
          <ResultBars results={b[k].slice(0, 12)} />
        </section>
      ))}
    </>
  );
}
