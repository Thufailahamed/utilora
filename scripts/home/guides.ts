// External listings: title, publisher and link only. No text or picture from
// the publisher is stored. Each address comes from the publisher's own index.
import { download, plain, tally } from "../design/lib.ts";
import type { HomeCategory } from "../../packages/tool-registry/home/index.ts";
import { publish, type Draft } from "./lib.ts";

const { rejected, reject } = tally();
const link = (o: {
  key: string;
  category: HomeCategory;
  name: string;
  author: string;
  url: string;
  kind: string;
  tags: string[];
  country?: string;
  about: string;
}): Draft => ({
  key: o.key,
  category: o.category,
  type: "external",
  name: o.name,
  author: o.author,
  sourceUrl: o.url,
  kind: o.kind,
  styles: [],
  tags: o.tags,
  country: o.country,
  description: o.about,
  facts: [
    {
      label: "Publisher",
      value: o.author,
      basis: "Publisher's own index page",
    },
  ],
  colors: [],
  image: "",
  files: [],
});
const page = async (url: string) =>
  (await download(url, { max: 5_000_000 })).toString("utf8");

const nps = await page("https://www.nps.gov/orgs/1739/preservation-briefs.htm");
const briefs = new Map<string, Draft>();
for (const m of nps.matchAll(
  /href="(\/orgs\/1739\/upload\/preservation-brief-(\d+)[^"]*\.pdf)"[^>]*>([^<]{8,160})/g,
)) {
  const name = plain(m[3]!).replace(/\.$/, "");
  if (!briefs.has(m[2]!))
    briefs.set(
      m[2]!,
      link({
        key: `nps${m[2]}`,
        category: "renovation",
        name,
        author: "US National Park Service",
        url: `https://www.nps.gov${m[1]}`,
        kind: "Repair guide",
        country: "United States",
        tags: ["guide", "historic homes", "repair", "pdf"],
        about: `Preservation Brief ${Number(m[2])} from the US National Park Service. Opens the original PDF.`,
      }),
    );
}
await publish({
  id: "nps-briefs",
  name: "National Park Service Preservation Briefs",
  url: "https://www.nps.gov/orgs/1739/preservation-briefs.htm",
  method: "Links from the public index",
  license: "External link",
  evidence: "Title, number and address only",
  drafts: [...briefs.values()],
  rejected: {},
});

const pp = await page(
  "https://www.planningportal.co.uk/permission/common-projects",
);
const projects = new Map<string, Draft>();
for (const m of pp.matchAll(
  /href="(\/permission\/common-projects\/([a-z0-9-]+))"/g,
)) {
  const words = m[2]!.replaceAll("-", " ");
  projects.set(
    m[2]!,
    link({
      key: "pp",
      category: "renovation",
      name: `${words[0]!.toUpperCase()}${words.slice(1)}: planning rules`,
      author: "Planning Portal",
      url: `https://www.planningportal.co.uk${m[1]}`,
      kind: "Planning rules",
      country: "United Kingdom",
      tags: ["planning permission", "building regulations", "guide", words],
      about:
        "Planning permission and building regulations for this type of project in England and Wales. Opens the official page.",
    }),
  );
}
await publish({
  id: "planning-portal",
  name: "Planning Portal, common projects",
  url: "https://www.planningportal.co.uk/permission/common-projects",
  method: "Links from the public index",
  license: "External link",
  evidence: "Title and address only",
  drafts: [...projects.values()],
  rejected: {},
});

for (const feed of [
  { id: "dezeen", name: "Dezeen", url: "https://feeds.feedburner.com/dezeen" },
  { id: "archdaily", name: "ArchDaily", url: "https://www.archdaily.com/feed" },
]) {
  const text = await page(feed.url).catch(() => "");
  const drafts: Draft[] = [];
  for (const m of text.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const get = (t: string) =>
      plain(
        (
          m[1]!.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))?.[1] ?? ""
        ).replace(/<!\[CDATA\[|\]\]>/g, ""),
      );
    const [name, url] = [get("title"), get("link").split("?")[0]!];
    const host = url && new URL(url).hostname.replace(/^www\./, "");
    if (!name || !["dezeen.com", "archdaily.com"].includes(host)) {
      reject("Address outside the publisher");
      continue;
    }
    const interior =
      /interior|apartment|kitchen|living room|bathroom|bedroom|loft/i.test(
        name,
      );
    if (
      !interior &&
      !/\b(house|home|villa|residence|cabin|cottage|dwelling|bungalow|casa)\b/i.test(
        name,
      )
    ) {
      reject("Not about homes");
      continue;
    }
    drafts.push(
      link({
        key: feed.id,
        category: interior ? "interiors" : "houses",
        name: name.slice(0, 140),
        author: feed.name,
        url,
        kind: "Project feature",
        tags: ["article", "architecture"],
        about: `Project feature published by ${feed.name}. Opens the original article.`,
      }),
    );
  }
  if (drafts.length)
    await publish({
      id: feed.id,
      name: `${feed.name}, headlines`,
      url: feed.url,
      method: "Public RSS feed",
      license: "External link",
      evidence:
        "Headline and address only; article text and pictures are not copied",
      drafts,
      rejected,
    });
}
