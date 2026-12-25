import type { Adapter, RawOffer } from "../types.ts";
import { getJson, getText, records, str, texts } from "./common.ts";
import { attributes, blocks, field } from "./xml.ts";

const PATHS: [RegExp, string][] = [
  [
    /artificial-intelligence|machine-learning|generative-ai|natural-language|chatbots|data-(analytics|engineering|visualization|modeling|integration)|databases/,
    "ai-courses",
  ],
  [
    /security|threat|identity|compliance|information-protection|key-management|insider-risk/,
    "security-courses",
  ],
  [
    /business|productivity|automation|marketing|finance|supply|collaboration|customer|process/,
    "business-courses",
  ],
  [/app-development|development|devops/, "coding-courses"],
];
export const mslearn: Adapter = async (ctx) => {
  const data = (await getJson(
    ctx,
    "https://learn.microsoft.com/api/catalog/?locale=en-us&type=learningPaths",
    12_000_000,
  )) as { learningPaths?: unknown };
  const list = records(data.learningPaths)
    .sort((a, b) => Number(b.popularity) - Number(a.popularity))
    .slice(0, Number(ctx.config.limit) || 300);
  const offers = list.map((p): RawOffer => {
    const subjects = texts(p.subjects).join(" ");
    const minutes = Number(p.duration_in_minutes);
    const hours =
      minutes >= 60
        ? `${Math.round(minutes / 60)} hour${Math.round(minutes / 60) === 1 ? "" : "s"}`
        : `${minutes} minutes`;
    const level = texts(p.levels)[0];
    const parts = Number(p.number_of_children);
    return {
      externalId: str(p.uid),
      title: str(p.title),
      merchant: {
        name: "Microsoft Learn",
        url: "https://learn.microsoft.com/training/",
      },
      url: str(p.url),
      sourceUrl: str(p.url),
      summary: str(p.summary),
      body: `A self-paced learning path with ${parts} module${parts === 1 ? "" : "s"}${minutes ? ` that takes about ${hours}` : ""}.${level ? ` Level: ${level}.` : ""}`,
      type: "free_course",
      category:
        PATHS.find(([pattern]) => pattern.test(subjects))?.[1] ??
        "cloud-courses",
      tags: [...texts(p.products), ...texts(p.levels)]
        .map((t) => t.replaceAll("-", " "))
        .slice(0, 6),
      price: "0",
      currency: "USD",
      permanent: null,
      eligibility:
        "Open to everyone. A free Microsoft account is only needed to save progress.",
      terms:
        "Reading and exercises are free. Certification exams are sold separately.",
      redemption:
        "Open the learning path.\nSign in if you want to save progress.\nWork through the modules at your own pace.",
      popularity: Number(p.popularity) || 0,
      evidence: {
        method: "source_api",
        text: "Listed in the official Microsoft Learn catalogue API.",
        url: str(p.url),
      },
      verification: "merchant_confirmed",
    };
  });
  return { offers, cursor: null };
};

export const opentextbooks: Adapter = async (ctx) => {
  const page = Number(ctx.cursor ?? 1);
  const data = (await getJson(
    ctx,
    `https://open.umn.edu/opentextbooks/textbooks.json?page=${page}`,
  )) as { data?: unknown; links?: { next?: unknown } };
  const list = records(data.data);
  const offers: RawOffer[] = [];
  for (const b of list) {
    const link =
      str(b.url) || `https://open.umn.edu/opentextbooks/textbooks/${str(b.id)}`;
    const people = records(b.contributors)
      .map((p) =>
        [p.first_name, p.middle_name, p.last_name]
          .map(str)
          .filter(Boolean)
          .join(" "),
      )
      .filter(Boolean);
    const licence = str(b.license);
    const publisher = str(records(b.publishers)[0]?.name);
    if (!str(b.title) || !licence) continue;
    offers.push({
      externalId: str(b.id),
      title: str(b.title),
      merchant: {
        name: "Open Textbook Library",
        url: "https://open.umn.edu/opentextbooks",
      },
      url: link,
      sourceUrl: link,
      summary: str(b.description),
      body: [
        people.length
          ? `By ${people.slice(0, 4).join(", ")}${people.length > 4 ? " and others" : ""}.`
          : "",
        publisher
          ? `Published by ${publisher}${b.copyright_year ? ` in ${str(b.copyright_year)}` : ""}.`
          : "",
      ]
        .filter(Boolean)
        .join(" "),
      type: "free_product",
      category: "textbooks",
      tags: ["textbook", ...records(b.subjects).map((s) => str(s.name))],
      price: "0",
      currency: "USD",
      permanent: true,
      availability: /attribution|public domain|cc|free documentation/i.test(
        licence,
      )
        ? "global"
        : "unknown",
      terms: `Licence: ${licence}. Printed copies may cost money.`,
      redemption:
        "Open the book's page in the Open Textbook Library.\nChoose a format such as online, PDF or EPUB.\nRead or download it from the publisher.",
      popularity: Math.min(1, (Number(b.rating) || 0) / 5) * 0.6,
      evidence: {
        method: "source_api",
        text: `Listed in the Open Textbook Library with the licence “${licence}”.`,
        url: link,
      },
      verification: "source_checked",
    });
  }
  return {
    offers,
    cursor: data.links?.next || list.length ? String(page + 1) : null,
  };
};

const US_ONLY =
  "Public domain in the United States. Elsewhere, check your local law first.";
export const standardebooks: Adapter = async (ctx) => {
  const xml = await getText(
    ctx,
    "https://standardebooks.org/feeds/atom/new-releases",
  );
  const offers = blocks(xml, "entry").flatMap((entry): RawOffer[] => {
    const url = field(entry, "id");
    const title = field(entry, "title");
    const author = field(entry, "name");
    if (!url || !title || !author) return [];
    return [
      {
        externalId: url,
        title: `${title} by ${author}`,
        merchant: {
          name: "Standard Ebooks",
          url: "https://standardebooks.org",
        },
        url,
        sourceUrl: url,
        summary: field(entry, "summary"),
        type: "free_product",
        category: "classics",
        tags: [
          "ebook",
          ...attributes(entry, "category")
            .filter((c) => c.scheme?.includes("standardebooks"))
            .map((c) => c.term ?? ""),
        ],
        image: attributes(entry, "media:thumbnail")[0]?.url ?? null,
        imageRights: "Cover by Standard Ebooks, CC0",
        price: "0",
        currency: "USD",
        permanent: true,
        eligibility: US_ONLY,
        redemption:
          "Open the ebook's page.\nPick EPUB, Kindle or Kobo.\nCopy the file to your reader.",
        popularity: 0.4,
        evidence: {
          method: "source_feed",
          text: "Listed in the Standard Ebooks new releases feed.",
          url,
        },
        verification: "merchant_confirmed",
      },
    ];
  });
  return { offers, cursor: null };
};

export const gutendex: Adapter = async (ctx) => {
  const page = Number(ctx.cursor ?? 1);
  const data = (await getJson(
    ctx,
    `https://gutendex.com/books/?languages=en&page=${page}`,
  )) as { results?: unknown; next?: unknown };
  const offers = records(data.results)
    .filter((b) => b.copyright === false && b.media_type === "Text")
    .map((b): RawOffer => {
      const url = `https://www.gutenberg.org/ebooks/${str(b.id)}`;
      const author = str(records(b.authors)[0]?.name)
        .split(", ")
        .reverse()
        .join(" ")
        .replace(/\s*\([^)]*\)/g, "");
      const downloads = Number(b.download_count) || 0;
      const title = str(b.title).split(/[;:]/)[0]!.trim();
      return {
        externalId: str(b.id),
        title: author ? `${title} by ${author}` : title,
        merchant: {
          name: "Project Gutenberg",
          url: "https://www.gutenberg.org",
        },
        url,
        sourceUrl: url,
        // The generated summaries are not reused; the catalogue facts are enough.
        summary: `${title}${author ? ` by ${author}` : ""} as a free ebook to read online or download from Project Gutenberg.`,
        type: "free_product",
        category: "classics",
        tags: [
          "ebook",
          ...texts(b.bookshelves)
            .filter((t) => t.startsWith("Category: "))
            .map((t) => t.slice(10)),
        ].slice(0, 5),
        price: "0",
        currency: "USD",
        cardRequired: false,
        permanent: true,
        eligibility: US_ONLY,
        redemption:
          "Open the ebook's page.\nRead it online, or choose EPUB or Kindle.",
        popularity: Math.min(1, Math.log10(1 + downloads) / 6),
        evidence: {
          method: "source_api",
          text: "Catalogue entry marked as not under copyright in the United States.",
          url,
        },
        verification: "source_checked",
      };
    });
  return { offers, cursor: data.next ? String(page + 1) : null };
};

/** Volunteers read public domain books aloud. Facts only; the descriptions are not reused. */
export const librivox: Adapter = async (ctx) => {
  const start = Number(ctx.cursor ?? 0);
  const size = 50;
  const data = (await getJson(
    ctx,
    `https://librivox.org/api/feed/audiobooks?format=json&limit=${size}&offset=${start}&fields={id,title,authors,language,totaltime,url_librivox}`,
  )) as { books?: unknown };
  const list = records(data.books);
  const offers = list.flatMap((b): RawOffer[] => {
    const url = str(b.url_librivox).replace(/^http:/, "https:");
    const [hours = 0, minutes = 0] = str(b.totaltime).split(":").map(Number);
    if (!url || str(b.language) !== "English" || !(hours || minutes)) return [];
    const first = records(b.authors)[0];
    const author = `${str(first?.first_name)} ${str(first?.last_name)}`.trim();
    const title = str(b.title).trim();
    const long = hours
      ? `${hours} hour${hours === 1 ? "" : "s"}`
      : `${minutes} minutes`;
    return [
      {
        externalId: str(b.id),
        title: `${title}${author && author !== "Various" ? ` by ${author}` : ""} (audiobook)`,
        merchant: { name: "LibriVox", url: "https://librivox.org" },
        url,
        sourceUrl: url,
        summary: `${title} read aloud by volunteers, about ${long}. Free to stream or download from LibriVox.`,
        type: "free_product",
        category: "classics",
        tags: ["audiobook"],
        price: "0",
        currency: "USD",
        cardRequired: false,
        permanent: true,
        eligibility: US_ONLY,
        redemption:
          "Open the book's page.\nPlay a chapter, or download the whole book.",
        popularity: 0.35,
        evidence: {
          method: "source_api",
          text: "Listed in the public LibriVox catalogue. All its recordings are in the public domain in the United States.",
          url,
        },
        verification: "source_checked",
      },
    ];
  });
  return {
    offers,
    cursor: list.length === size ? String(start + size) : null,
  };
};
