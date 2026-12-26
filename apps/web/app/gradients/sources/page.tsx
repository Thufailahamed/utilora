import { AdSlot } from "@/components/ads/ad-slot";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { gradientReport as report } from "@/lib/gradient-data";
import "../gradients.css";

export const metadata = {
  title: "Gradient sources and licences",
  description:
    "Where every ZappyKit gradient comes from, its licence, and libraries we link to but do not copy.",
  alternates: { canonical: "/gradients/sources" },
};

type Source = {
  id: string;
  name: string;
  creator: string;
  license: string;
  published: number;
  commit?: string;
  repo?: string;
  host?: string;
  folder?: string;
};
const sources = (report.sources as Source[]).filter((s) => s.published);

export default function Page() {
  return (
    <div className="content-page grad">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Gradients", href: "/gradients" },
          { label: "Sources" },
        ]}
      />
      <PageHeader
        eyebrow="Attribution"
        title="Sources and licences"
        description="To report a copyright concern, use the feedback page with the gradient's address."
      />
      <h2>In the library</h2>
      <ul>
        {sources.map((s) => (
          <li key={s.id}>
            {s.repo ? (
              <a
                href={`${s.host ?? "https://github.com"}/${s.repo}${s.folder ? `/-/tree/${s.commit}/${s.folder}` : ""}`}
                rel="noreferrer"
              >
                {s.name}
              </a>
            ) : (
              s.name
            )}{" "}
            by {s.creator}: {s.published} designs,{" "}
            <a href={`/gradients/licenses/${s.id}.txt`}>
              {s.license === "Public domain"
                ? "public domain statement"
                : `${s.license} licence`}
            </a>
          </li>
        ))}
      </ul>
      <h2>Worth visiting, not copied here</h2>
      <p>These are external links only. No previews or files are reused.</p>
      <ul>
        {report.external.map((e) => (
          <li key={e.url}>
            <a href={e.url} rel="noreferrer nofollow">
              {e.name}
            </a>
            : {e.reason}
          </li>
        ))}
      </ul>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
