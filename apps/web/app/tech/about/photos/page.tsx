import { techCategory } from "@utilora/tech-engine";
import { Photo } from "@/components/tech/look";
import { Breadcrumbs } from "@/components/ui/primitives";
import { EXAMPLES } from "@/lib/tech/examples";
import { techMeta } from "@/lib/tech/seo";

const TITLE = "Photo credits";
const TEXT =
  "Author, licence and original of every example photo in Tech. All of them come from Wikimedia Commons.";
export const metadata = techMeta({
  title: TITLE,
  description: TEXT,
  path: "/tech/about/photos",
  index: false,
});

export default function PhotoCredits() {
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: TITLE }]}
      />
      <header className="tc-head">
        <h1>{TITLE}</h1>
        <p className="tc-lead">
          {TEXT} They were resized, and the page may crop their edges. A photo
          of the exact product is credited on that product&rsquo;s own page.
        </p>
      </header>
      {Object.entries(EXAMPLES).map(([slug, photos]) => (
        <section key={slug} className="tc-section" aria-labelledby={slug}>
          <div className="grad-head">
            <h2 id={slug}>{techCategory(slug)!.name}</h2>
          </div>
          <ul className="tc-credits">
            {photos.map((p) => (
              <li key={p.id}>
                <span className="tc-pic">
                  <Photo photo={p} alt={p.title} />
                </span>
                <strong>{p.title}</strong>
                <small>
                  {p.author},{" "}
                  <a href={p.url} rel="noopener">
                    {p.license}
                  </a>
                </small>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
