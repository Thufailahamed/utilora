import { notFound } from "next/navigation";
import {
  repos,
  repository,
  guide,
  pages,
  pathFor,
} from "@utilora/tool-registry/opensource";
import { Breadcrumbs } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { Detail } from "../detail";
import { Directory } from "../library";
import { Board, Rising, Showcase } from "../showcase";
import "../style.css";
type Props = {
  params: Promise<{ parts?: string[] }>;
};
export const dynamicParams = false;
export function generateStaticParams() {
  return [
    ...Object.keys(pages).map((k) => ({ parts: k === "home" ? [] : [k] })),
    ...repos.map((r) => ({ parts: ["repo", ...r.name.split("/")] })),
  ];
}
function resolve(parts: string[] = []) {
  if (parts.length === 3 && parts[0] === "repo") {
    const r = repository(parts.slice(1).join("/"));
    if (!r || r.name !== parts.slice(1).join("/")) notFound();
    return { r, title: r.name, page: "repo", path: pathFor(r) };
  }
  const page = parts[0] ?? "home";
  if (parts.length > 1 || parts[0] === "home" || !Object.hasOwn(pages, page))
    notFound();
  return {
    page,
    path: "/opensource" + (parts.length ? "/" + page : ""),
    title: pages[page]!,
  };
}
export async function generateMetadata({ params }: Props) {
  const { r, page, title, path } = resolve((await params).parts);
  const g = r && guide(r);
  return {
    title: g
      ? "How to install " + title + " · Setup and architecture"
      : r
        ? title + " · Setup, license and activity"
        : title + " · GitHub repositories",
    description:
      g?.summary ??
      (r?.description
        ? r.description.slice(0, 110) +
          " See setup steps, license and activity for " +
          title +
          "."
        : undefined) ??
      "Browse " +
        title +
        " on ZappyKit. Discover GitHub projects, compare licenses and read sourced setup guides.",
    alternates: { canonical: path },
    robots: { index: !!g || page === "home", follow: true },
  };
}
export default async function Page({ params }: Props) {
  const { r, page, title } = resolve((await params).parts);
  const g = r && guide(r);
  const crumbs = (
    <Breadcrumbs
      items={[
        { label: "Home", href: "/" },
        ...(page === "home"
          ? []
          : [{ label: "Open source", href: "/opensource" }]),
        { label: title },
      ]}
    />
  );
  return (
    <div className="os">
      {g && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "TechArticle",
              headline: "How to install " + title,
              description: g.summary,
              citation: g.sources,
            }).replaceAll("<", "\\u003c"),
          }}
        />
      )}
      {r ? (
        <Detail key={r.id} r={r} crumbs={crumbs} />
      ) : (
        <Directory
          key={page}
          page={page}
          crumbs={crumbs}
          board={page === "home" && <Board />}
        >
          {page === "home" ? (
            <Showcase />
          ) : page === "trending" ? (
            <Rising />
          ) : null}
        </Directory>
      )}
      {!r && page === "home" && (
        <AdSlot placement="category_below_content" pageType="directory" />
      )}
    </div>
  );
}
