import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { WeightText } from "./weight-text";

/** Templates on the left, websites on the right. Both move with the scroll. */
export function Shelves({
  sheets,
  sites,
  templateCount,
  siteCount,
}: {
  sheets: { id: string; title: string }[];
  sites: { slug: string; name: string }[];
  templateCount: string;
  siteCount: string;
}) {
  const half = Math.ceil(sites.length / 2);
  return (
    <section className="wd sv" aria-label="Templates and Discover">
      <div className="sv-card is-templates">
        <div className="sv-copy">
          <h2>
            <WeightText>Skip the blank page.</WeightText>
          </h2>
          <p>
            {templateCount} for resumes, slides, invoices, websites and
            diagrams.
          </p>
          <Link className="ut-btn is-solid" href="/templates">
            Open Templates <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        {/* Templates open inside the gallery, so the sheets repeat the button. */}
        <ul className="sv-fan" aria-hidden="true">
          {sheets.map((sheet, i) => (
            <li
              key={sheet.id}
              style={{ "--at": i - (sheets.length - 1) / 2 } as CSSProperties}
            >
              <Link
                href="/templates"
                prefetch={false}
                tabIndex={-1}
                data-cur={sheet.title}
              >
                <img
                  src={`/templates-previews/community/${sheet.id}.webp`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="sv-card is-discover">
        <div className="sv-copy">
          <h2>
            <WeightText>Get lost on purpose.</WeightText>
          </h2>
          <p>
            {siteCount} worth your time, with a screenshot and a few words on
            each.
          </p>
          <Link className="ut-btn is-solid" href="/discover">
            Open Discover <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div className="sv-rows">
          {[sites.slice(0, half), sites.slice(half)].map((row, r) => (
            <ul key={r}>
              {row.map((site) => (
                <li key={site.slug}>
                  <Link
                    href={`/discover/site/${site.slug}`}
                    prefetch={false}
                    data-cur={site.name}
                    aria-label={site.name}
                  >
                    <img
                      src={`/discover/sites/${site.slug}.webp`}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
