import Link from "next/link";
import { notFound } from "next/navigation";
import { checkBuild, SLOTS, type SlotId } from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { Checks, PowerPanel, Verdict } from "@/components/tech/build-report";
import { Breadcrumbs } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { breadcrumbJsonLd } from "@/lib/seo";
import { expand } from "@/lib/tech/build-code";
import { exampleBuilds } from "@/lib/tech/data";
import { productPath } from "@/lib/tech/links";
import { loadBuild } from "@/lib/tech/parts";
import { techBuild } from "@/lib/tech/remote";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan, Thumb } from "@/components/tech/look";
import { coversOf } from "@/lib/tech/examples";

type Props = { params: Promise<{ id: string }> };
async function load(id: string) {
  const example = (await exampleBuilds()).find((e) => e.slug === id);
  if (example) return { ...example, example: true };
  const shared = await techBuild(id);
  return (
    shared && {
      title: shared.title,
      use: "A build that someone shared. Prices are not included.",
      parts: shared.parts,
      example: false,
    }
  );
}
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const b = await load(id);
  return b
    ? techMeta({
        title: `${b.title}: parts list with checks`,
        description: b.use,
        path: `/tech/pc-builder/${id}`,
        index: b.example,
      })
    : {};
}
export default async function BuildPage({ params }: Props) {
  const { id } = await params;
  const b = await load(id);
  if (!b) notFound();
  const parts = await loadBuild(
    Object.entries(b.parts).flatMap(([slot, l]) =>
      l.map((p) => ({
        slot: slot as SlotId,
        slug: p.slug,
        count: p.count ?? 1,
      })),
    ),
  );
  const build = expand(parts);
  const checks = checkBuild(build);
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { label: "Tech", href: "/tech" },
          { label: "PC builder", href: "/tech/pc-builder" },
          { label: b.title, href: `/tech/pc-builder/${id}` },
        ])}
      />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "PC builder", href: "/tech/pc-builder" },
          { label: b.title },
        ]}
      />
      <header className="tc-head">
        <h1>{b.title}</h1>
        <p className="tc-lead">{b.use}</p>
        <div className="tc-actions">
          <Link className="grad-cta" href={`/tech/pc-builder?from=${id}`}>
            Change this build
          </Link>
          <ShareButton title={b.title} className="tc-action" />
        </div>
        <PhotoFan
          photos={coversOf("cases", "motherboards", "cpu-coolers", "gpus")}
        />
      </header>
      <div className="tc-builder">
        <ul className="tc-slots">
          {SLOTS.flatMap((s) =>
            (parts[s.id] ?? []).map((p) => (
              <li key={p.s}>
                <span className="tc-pic" aria-hidden="true">
                  <Thumb category={s.category} />
                </span>
                <div>
                  <small>
                    {s.name}
                    {p.count > 1 ? ` × ${p.count}` : ""}
                  </small>
                  <Link href={productPath(p.s)} prefetch={false}>
                    {p.n}
                  </Link>
                  <small>{p.facts?.join(", ")}</small>
                </div>
              </li>
            )),
          )}
        </ul>
        <aside className="tc-panel tc-build-side" aria-label="Checks">
          <Verdict checks={checks} />
          <PowerPanel build={build} />
          <Checks checks={checks} />
        </aside>
      </div>
      <p className="tc-note">
        The photos show an example of each kind of part, not the chosen model.
      </p>
      {b.example && (
        <p className="tc-note tc-section">
          Fixed rules chose these parts from the catalogue. They show a
          combination that fits, not the cheapest or the fastest one, and no
          shop paid for a place. We show no price, because no shop has allowed
          us to publish its prices.
        </p>
      )}
    </>
  );
}
