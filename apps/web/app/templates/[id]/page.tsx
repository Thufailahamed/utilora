import Link from "next/link";
import { notFound } from "next/navigation";
import { parseProject, issue } from "@utilora/text-engine/templates";
import { project, designs } from "@utilora/tool-registry/templates";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { Art } from "@/components/templates/art";
import { Launch } from "@/components/templates/launch";
import "../templates.css";
export const dynamicParams = false;
export function generateStaticParams() {
  return designs.map((d) => {
    const base = parseProject(JSON.stringify(project(d)), d.id);
    if (
      issue(base) ||
      !base.pages.every((page) => page.layers.some((l) => l.kind === "text"))
    )
      throw Error("Invalid template " + d.id);
    return { id: d.id };
  });
}
type Props = { params: Promise<{ id: string }> };
async function resolve({ params }: Props) {
  const { id } = await params;
  return designs.find((d) => d.id === id) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const d = await resolve(props);
  return {
    title: d.title + " template",
    description: d.description,
    alternates: { canonical: "/templates/" + d.id },
  };
}
export default async function Detail(props: Props) {
  const d = await resolve(props);
  return (
    <div className="content-page tpl">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Templates", href: "/templates" },
          { label: d.title },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CreativeWork",
            name: d.title,
            description: d.description,
            keywords: d.tags,
            isAccessibleForFree: true,
            creativeWorkStatus: "Published",
            ...(d.author
              ? { creator: { "@type": "Person", name: d.author } }
              : {}),
            ...(d.license ? { license: d.licenseUrl ?? d.license } : {}),
            ...(d.sourceUrl ? { isBasedOn: d.sourceUrl } : {}),
            ...(d.attribution ? { creditText: d.attribution } : {}),
          }).replaceAll("<", "\\u003c"),
        }}
      />
      <div className="tpl-detail">
        <div>
          <PageHeader
            eyebrow={d.group + " / " + d.style}
            title={d.title}
            description={d.description}
          />
          <Launch design={d} />
          <p>
            Replace sample text, drag layers or enter coordinates, and adjust
            fonts and colors. Check every page before printing. Projects stay in
            this browser.
          </p>
          <p>
            {d.width} × {d.height} · {d.pages.length} page(s) ·{" "}
            {d.formats.join(", ")}
          </p>
          <dl className="tpl-meta">
            <dt>Category</dt>
            <dd>
              {d.group}
              {d.subcategory ? ` / ${d.subcategory}` : ""}
            </dd>
            <dt>Style</dt>
            <dd>{d.style}</dd>
            <dt>Language</dt>
            <dd>{d.language ?? "en"}</dd>
            <dt>License</dt>
            <dd>
              {d.licenseUrl ? (
                <a
                  href={d.licenseUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {d.license}
                </a>
              ) : (
                d.license
              )}
              {d.attributionRequirement === "credit"
                ? " · attribution required"
                : d.attributionRequirement === "none"
                  ? " · attribution optional"
                  : ""}
            </dd>
            {d.author && (
              <>
                <dt>Original author</dt>
                <dd>{d.author}</dd>
              </>
            )}
            {d.sourceName && (
              <>
                <dt>Source</dt>
                <dd>
                  {d.sourceUrl ? (
                    <a
                      href={d.sourceUrl}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {d.sourceName}
                    </a>
                  ) : (
                    d.sourceName
                  )}
                  {d.sourceFormat
                    ? ` · ${d.sourceFormat.toUpperCase()} source`
                    : ""}
                </dd>
              </>
            )}
            {d.verifiedAt && (
              <>
                <dt>License verified</dt>
                <dd>{d.verifiedAt}</dd>
              </>
            )}
            {typeof d.qualityScore === "number" && (
              <>
                <dt>Conversion review score</dt>
                <dd>{d.qualityScore}/100 (automated, not a guarantee)</dd>
              </>
            )}
            {d.editableFeatures?.length ? (
              <>
                <dt>Editable elements</dt>
                <dd>{d.editableFeatures.join(", ")}</dd>
              </>
            ) : null}
          </dl>
          {d.attribution && (
            <p className="tpl-attribution">
              <strong>Attribution.</strong> {d.attribution}
            </p>
          )}
          {d.conversionLimitations?.length ? (
            <details className="tpl-limits">
              <summary>Conversion notes and limitations</summary>
              <ul>
                {d.conversionLimitations.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </details>
          ) : null}
          {d.group === "Career" && (
            <p>
              Use a simple reading order and check the printed PDF. ATS
              compatibility varies.
            </p>
          )}
          {d.group === "Education" && (
            <p>Update the answer sheet when you change questions.</p>
          )}
          <h2>Related templates</h2>
          {designs
            .filter((a) => a.id !== d.id)
            .sort(
              (a, b) =>
                Number(b.style === d.style || b.width === d.width) -
                Number(a.style === d.style || a.width === d.width),
            )
            .slice(0, 3)
            .map((a) => (
              <p key={a.id}>
                <Link
                  className="button button-secondary"
                  href={"/templates/" + a.id}
                >
                  {a.title}
                </Link>
              </p>
            ))}
        </div>
        <div>
          {d.pages.map((_, index) => (
            <div key={index} className="tpl-proof">
              <Art doc={d} index={index} />
            </div>
          ))}
        </div>
      </div>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
