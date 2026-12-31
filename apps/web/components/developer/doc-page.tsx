import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Breadcrumbs, Callout } from "@/components/ui/primitives";
import { CodeBlock } from "@/components/ui/code-block";
import { developerPages, type ContentSection } from "@/lib/developer-content";
import { DocsShell, DocHeader, type TocItem } from "./docs-shell";

export function ContentSections({ sections }: { sections: ContentSection[] }) {
  return (
    <>
      {sections.map((section) => (
        <section
          className="docs-section"
          id={section.id}
          key={section.id}
          aria-labelledby={`${section.id}-title`}
        >
          <h2 id={`${section.id}-title`}>{section.title}</h2>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {section.callout && (
            <div style={{ margin: "14px 0" }}>
              <Callout
                title={section.callout.title}
                tone={section.callout.tone ?? "neutral"}
              >
                {section.callout.text}
              </Callout>
            </div>
          )}
          {section.steps && (
            <ol className="steps-list" style={{ margin: "14px 0" }}>
              {section.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
          {section.bullets && (
            <ul>
              {section.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          )}
          {section.code?.map((block) => (
            <CodeBlock
              key={block.title}
              code={block.code}
              language={block.language}
              title={block.title}
            />
          ))}
          {section.table && (
            <div
              className="table-wrap"
              style={{ margin: "14px 0" }}
              tabIndex={0}
              role="region"
              aria-label="Scrollable data table"
            >
              <table className="data-table">
                <thead>
                  <tr>
                    {section.table.head.map((cell) => (
                      <th key={cell}>{cell}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.table.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {section.links && (
            <div className="docs-overview-grid" style={{ marginTop: 16 }}>
              {section.links.map((link, index) => (
                <Link
                  key={`doc-link:${index}:${link.label}`}
                  href={link.href}
                  className="docs-card"
                >
                  <h3>{link.label}</h3>
                  <span className="docs-card-link">
                    Open <ArrowUpRight size={14} aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      ))}
    </>
  );
}

export function DeveloperDocView({ slug }: { slug: string }) {
  const page = developerPages[slug];
  if (!page) return null;
  const toc: TocItem[] = page.sections.map((section) => ({
    id: section.id,
    title: section.title,
  }));
  return (
    <DocsShell slug={slug} toc={toc}>
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Developers", href: "/developers" },
          { label: page.title },
        ]}
      />
      <DocHeader title={page.title} lead={page.lead} />
      <div style={{ marginTop: 26 }}>
        <ContentSections sections={page.sections} />
      </div>
    </DocsShell>
  );
}
