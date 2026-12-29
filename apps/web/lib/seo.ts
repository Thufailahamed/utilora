import type {
  CategoryDefinition,
  RegisteredTool,
} from "@utilora/tool-registry";

export type Crumb = { label: string; href?: string };

export const OG_IMAGE = {
  url: "/og-default.png",
  width: 1200,
  height: 630,
  alt: "ZappyKit — Everyday tools. One place.",
};

export function defaultOgImages() {
  return [OG_IMAGE];
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "ZappyKit",
    url: absoluteUrl("/"),
    logo: absoluteUrl("/icon-512.png"),
    description:
      "A guest-first universal toolkit of browser tools for PDF, images, text, files, calculators, converters, developer utilities, generators, finance, daily tasks, video and audio, with an API, MCP servers, SDKs and CLI.",
  };
}

export function siteOrigin() {
  const fallback =
    process.env.NODE_ENV === "production"
      ? "https://zappykit.com"
      : "http://localhost:3000";
  return (process.env.NEXT_PUBLIC_SITE_URL ?? fallback).replace(/\/$/, "");
}

export function absoluteUrl(path: string) {
  return `${siteOrigin()}${path.startsWith("/") ? path : `/${path}`}`;
}

export function breadcrumbJsonLd(items: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: absoluteUrl(item.href) } : {}),
    })),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "ZappyKit",
    url: absoluteUrl("/"),
    description:
      "A universal toolkit for humans, developers and AI agents with browser tools, a REST API, MCP servers, SDKs and a CLI.",
    inLanguage: "en",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl("/search")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function toolJsonLd({
  tool,
  category,
  faqs,
}: {
  tool: RegisteredTool;
  category: CategoryDefinition;
  faqs: { q: string; a: string }[];
}) {
  const url = absoluteUrl(`/${tool.category}/${tool.slug}`);
  const items: Record<string, unknown>[] = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: tool.name,
      description: tool.description,
      url,
      applicationCategory: `${category.name} tool`,
      applicationSubCategory: "Utility",
      operatingSystem: "Any (web browser)",
      browserRequirements: "Requires JavaScript. Runs locally in the browser.",
      isAccessibleForFree: true,
      inLanguage: "en",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      softwareVersion: tool.version,
      publisher: {
        "@type": "Organization",
        name: "ZappyKit",
        url: absoluteUrl("/"),
      },
    },
  ];
  if (faqs.length > 0) {
    items.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.a,
        },
      })),
    });
  }
  return items;
}

export function articleJsonLd({
  title,
  description,
  path,
  datePublished,
  section,
}: {
  title: string;
  description: string;
  path: string;
  datePublished: string;
  section: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description,
    url: absoluteUrl(path),
    mainEntityOfPage: absoluteUrl(path),
    datePublished,
    dateModified: datePublished,
    articleSection: section,
    inLanguage: "en",
    author: {
      "@type": "Organization",
      name: "ZappyKit",
      url: absoluteUrl("/"),
    },
    publisher: {
      "@type": "Organization",
      name: "ZappyKit",
      url: absoluteUrl("/"),
    },
  };
}

export function collectionPageJsonLd({
  name,
  description,
  path,
  tools,
}: {
  name: string;
  description: string;
  path: string;
  tools: Pick<RegisteredTool, "name" | "category" | "slug">[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url: absoluteUrl(path),
    inLanguage: "en",
    isPartOf: { "@type": "WebSite", name: "ZappyKit", url: absoluteUrl("/") },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: tools.length,
      itemListElement: tools.map((tool, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: tool.name,
        url: absoluteUrl(`/${tool.category}/${tool.slug}`),
      })),
    },
  };
}
