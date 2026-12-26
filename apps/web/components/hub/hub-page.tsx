import "@/components/home/home.css";
import { OG_IMAGE } from "@/lib/seo";
import "@/components/image/image-page.css";
import "@/components/video/video-page.css";
import "./hub-page.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { getCategory, registry } from "@utilora/tool-registry";
import { AdSlot } from "@/components/ads/ad-slot";
import { WeightText } from "@/components/home/weight-text";
import { JsonLd } from "@/components/seo/json-ld";
import { subcategoryHref, toolsInCategory } from "@/lib/catalog";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo";
import type { Tone } from "./glyph";
import { HubIndex, type HubGroup } from "./hub-index";

type CategoryId = "text" | "files" | "generators" | "developer";

export function hubMetadata(
  id: CategoryId,
  title: string,
  description: string,
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: `/${id}` },
    openGraph: {
      title,
      description,
      url: `/${id}`,
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE.url],
    },
    robots: { index: true, follow: true },
  };
}

/** Sorts a category's published tools into groups. New ones land in the last. */
export function toolGroups(
  id: CategoryId,
  groups: {
    title: string;
    description: string;
    tone: Tone;
    /** Tool id to tile text. */
    tools: Record<string, string>;
  }[],
): HubGroup[] {
  const left = new Map(toolsInCategory(id).map((tool) => [tool.id, tool]));
  const sorted = groups.map((group) => ({
    id: group.title.toLowerCase().replace(/\W+/g, "-"),
    title: group.title,
    description: group.description,
    tone: group.tone,
    items: Object.entries(group.tools).flatMap(([toolId, mark]) => {
      const tool = left.get(toolId);
      left.delete(toolId);
      return tool
        ? [
            {
              id: tool.id,
              label: tool.name,
              href: `/${tool.category}/${tool.slug}`,
              words: [tool.description, ...(tool.aliases ?? [])].join(" "),
              mark,
            },
          ]
        : [];
    }),
  }));
  for (const tool of left.values())
    sorted.at(-1)!.items.push({
      id: tool.id,
      label: tool.name,
      href: `/${tool.category}/${tool.slug}`,
      words: tool.description,
      mark: "+",
    });
  return sorted;
}

/** The frame the Write & organize pages share around their own hero. */
export function HubPage({
  id,
  description,
  children,
  index,
  privacy,
  faqs,
  also,
}: {
  id: CategoryId;
  description: string;
  /** Hero and the sections that belong to this page only. */
  children: ReactNode;
  index: {
    title: string;
    description: string;
    placeholder: string;
    noun: string;
    groups: HubGroup[];
  };
  privacy: { title: string; facts: [title: string, text: string][] };
  faqs: { q: string; a: string }[];
  also: ReactNode;
}) {
  const category = getCategory(id)!;
  const tools = toolsInCategory(id);
  const topics = category.subcategories.filter((topic) =>
    tools.some((tool) => tool.topics.includes(topic.id)),
  );
  return (
    <div className={`ut im vd hb is-${id}`}>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Home", href: "/" },
            { label: "Tools", href: "/tools" },
            { label: category.name },
          ]),
          collectionPageJsonLd({
            name: `ZappyKit ${category.name} tools`,
            description,
            path: `/${id}`,
            tools,
          }),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((faq) => ({
              "@type": "Question",
              name: faq.q,
              acceptedAnswer: { "@type": "Answer", text: faq.a },
            })),
          },
        ]}
      />
      {children}
      <AdSlot
        placement="category_infeed"
        pageType="category"
        categoryId={id}
        contentLength={5000}
      />
      <HubIndex {...index} />
      <section className="im-private" aria-labelledby="hub-privacy">
        <h2 id="hub-privacy">
          <WeightText>{privacy.title}</WeightText>
        </h2>
        <dl>
          {privacy.facts.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <AdSlot
        placement="category_below_content"
        pageType="category"
        categoryId={id}
        contentLength={5000}
      />
      <section className="im-faq" aria-labelledby="hub-faq">
        <h2 id="hub-faq">
          <WeightText>Good to know.</WeightText>
        </h2>
        <div className="faq-list">
          {faqs.map((faq) => (
            <details key={faq.q}>
              <summary>{faq.q}</summary>
              <p>{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
      <section
        className="im-end"
        aria-label={`More ${category.name.toLowerCase()} pages`}
      >
        {topics.length > 0 && (
          <nav aria-label={`${category.name} topics`}>
            {topics.map((topic) => (
              <Link
                key={topic.id}
                href={subcategoryHref(category, topic.id)}
                prefetch={false}
              >
                {topic.name}
              </Link>
            ))}
          </nav>
        )}
        <p>
          {also} Or see <Link href="/tools">all {registry.length} tools</Link>.
        </p>
      </section>
    </div>
  );
}
