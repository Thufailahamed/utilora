// Wikimedia Commons: photographs and plans, chosen by curated categories.
// Run: node --experimental-strip-types scripts/home/commons.ts [topic id...]
import { json, omit, plain, tally } from "../design/lib.ts";
import type {
  HomeFact,
  HomeLicense,
} from "../../packages/tool-registry/home/index.ts";
import { publish, type Draft } from "./lib.ts";
import { TOPICS, type Topic } from "./topics.ts";

export type Info = {
  title: string;
  pageid: number;
  imageinfo?: {
    size: number;
    width: number;
    height: number;
    url: string;
    thumburl: string;
    descriptionurl: string;
    mime: string;
    extmetadata: Record<string, { value: string }>;
  }[];
};
type Reply = {
  continue?: Record<string, string>;
  query?: {
    pages?: Record<string, Info>;
    categorymembers?: { title: string }[];
  };
  error?: { info: string };
};
/** One request at a time with a pause, as the API etiquette asks. */
const rest = (ms: number) => new Promise((r) => setTimeout(r, ms));
let line: Promise<unknown> = Promise.resolve();
export function ask(params: Record<string, string>): Promise<Reply> {
  const run = line.then(async () => {
    const query = new URLSearchParams({
      action: "query",
      format: "json",
      ...params,
    });
    const url = `https://commons.wikimedia.org/w/api.php?${query}`;
    let reply: Reply | undefined;
    for (let attempt = 1; !reply; attempt++) {
      const started = Date.now();
      try {
        reply = await json<Reply>(url);
        // Cached answers return at once and need no pause.
        if (Date.now() - started > 60) await rest(3200);
      } catch (error) {
        if (attempt === 5 || !String(error).includes("429")) throw error;
        await rest(60_000);
      }
    }
    if (reply.error) throw Error(reply.error.info);
    return reply;
  });
  line = run.catch(() => {});
  return run;
}
export const FIELDS = {
  prop: "imageinfo",
  iiprop: "url|size|mime|extmetadata",
  iiurlwidth: "960",
  iiextmetadatalanguage: "en",
  iiextmetadatafilter:
    "ObjectName|Categories|ImageDescription|Artist|License|LicenseShortName|Restrictions|Assessments|DateTimeOriginal",
};
export const licenseOf = (
  code: string,
  short: string,
): HomeLicense | undefined => {
  const c = code.toLowerCase();
  if (c === "cc0") return "CC0-1.0";
  if (c === "pd" && /^public domain$/i.test(short)) return "PD";
  const m = c.match(/^cc-by(-sa)?-(4\.0|3\.0|2\.5|2\.0)$/);
  return m ? (`CC-BY${m[1] ? "-SA" : ""}-${m[2]}` as HomeLicense) : undefined;
};

const BAD =
  /nud(e|ity)|naked|erotic|corpse|execution|holocaust|swastika|nazi|murder|killed|suicide|slaughter|war damage|bomb(ed|ing)|ruins? of|burned|burnt|demolish|graffiti/i;
const PEOPLE =
  /\b(portraits?|people|persons?|women|woman|men|man|girls?|boys?|children|famil(y|ies)|soldiers?|politicians?|president|actors?|weddings?|ceremon(y|ies)|meetings?|visitors|tourists)\b/i;
const NOT_PHOTO =
  /\b(maps?|logos?|coats? of arms|stamps?|newspapers?|manuscripts?|paintings?|postcards?|engravings?|watercolou?rs?|drawings?|illustrations?|book covers?|posters?|advertisements?|scans?|cartoons?|sculptures?|statues?|models? of|dollhouses?|coins?|plaques?|signs?|patents?)\b/i;
const COUNTRIES =
  "Argentina|Australia|Austria|Bangladesh|Belgium|Bolivia|Brazil|Bulgaria|Cambodia|Canada|Chile|China|Colombia|Costa Rica|Croatia|Cuba|Cyprus|Czech Republic|Denmark|Ecuador|Egypt|England|Estonia|Ethiopia|Fiji|Finland|France|Georgia|Germany|Ghana|Greece|Guatemala|Hungary|Iceland|India|Indonesia|Iran|Ireland|Israel|Italy|Japan|Kenya|Latvia|Lebanon|Lithuania|Luxembourg|Madagascar|Malaysia|Maldives|Mali|Malta|Mexico|Morocco|Myanmar|Nepal|Netherlands|New Zealand|Nigeria|Norway|Pakistan|Panama|Peru|Philippines|Poland|Portugal|Romania|Russia|Samoa|Scotland|Senegal|Serbia|Singapore|Slovakia|Slovenia|South Africa|South Korea|Spain|Sri Lanka|Sweden|Switzerland|Taiwan|Tanzania|Thailand|Tunisia|Turkey|Uganda|Ukraine|United Kingdom|United States|Uruguay|Venezuela|Vietnam|Wales|Zambia|Zimbabwe";
const COUNTRY = new RegExp(`\\b(?:in|of|from)(?: the)? (${COUNTRIES})\\b`);
/** Styles are read from category names only, never from the picture. */
export const STYLES: [string, RegExp][] = [
  [
    "Modern",
    /modernis[tm]|modern architecture|international style|functionalis/i,
  ],
  ["Mid-century", /mid-century|midcentury/i],
  ["Bauhaus", /bauhaus/i],
  ["Brutalist", /brutalis/i],
  [
    "Contemporary",
    /contemporary|21st-century|built in 20[012]\d|20[012]\d architecture/i,
  ],
  ["Minimalist", /minimalis/i],
  ["Scandinavian", /scandinavian|danish modern/i],
  [
    "Japanese",
    /minka|machiya|japanese (houses|gardens|architecture)|washitsu|tatami|(houses|interiors|gardens) in japan/i,
  ],
  ["Industrial", /industrial style|\blofts?\b/i],
  ["Tropical", /tropical/i],
  ["Mediterranean", /mediterranean/i],
  ["Art Deco", /art deco/i],
  ["Art Nouveau", /art nouveau|jugendstil|modernisme/i],
  ["Craftsman", /craftsman|arts and crafts|bungalow/i],
  ["Victorian", /victorian|queen anne/i],
  ["Colonial", /colonial/i],
  ["Tudor", /tudor/i],
  [
    "Traditional",
    /traditional|vernacular|half-timbered|thatched|log (houses|buildings)|folk architecture|stilt/i,
  ],
];
const MATERIALS: [string, RegExp][] = [
  ["Brick", /\bbrick\b/i],
  ["Timber", /wooden|timber|\blog (houses|buildings|cabins)/i],
  ["Stone", /\bstone (houses|buildings|walls|architecture)/i],
  ["Concrete", /concrete/i],
  ["Adobe", /adobe|rammed earth|mudbrick/i],
  ["Thatch", /thatch/i],
  ["Glass", /glass (houses|walls|facades)/i],
  ["Straw bale", /straw.bale/i],
  ["Bamboo", /bamboo/i],
];
const WORDS = ["one", "two", "three", "four", "five", "six"];
const num = (v: string) => {
  const at = WORDS.indexOf(v.toLowerCase());
  return at >= 0 ? at + 1 : Number(v);
};
/** Numbers count only when the description states them for the house. */
export function stated(text: string) {
  const beds = text.match(
    /\b(\d|one|two|three|four|five|six)[- ]bed(?:room)?s?\b/i,
  );
  const floors = text.match(
    /\b(\d|one|two|three|four)(?:-and-a-half|½)?[- ]stor(?:e?y|eyed|ied|ey)\b(?! (?:building|apartment))/i,
  );
  const area = text.match(
    /\b(\d{1,2},?\d{3}|\d{2,4})\s*(square feet|sq\.? ?ft|square met(?:er|re)s|m²|sqm)(?=[\s.,;)]|$)/i,
  );
  const value = area && Number(area[1]!.replace(",", ""));
  return {
    bedrooms: beds ? num(beds[1]!) : undefined,
    floors: floors && !/half|½/.test(floors[0]) ? num(floors[1]!) : undefined,
    areaM2:
      area && value! >= 15
        ? Math.round(value! * (/f/i.test(area[2]!) ? 0.09290304 : 1) * 10) / 10
        : undefined,
  };
}
export function tidyName(title: string) {
  return title
    .replace(/^File:|\.\w{3,4}$/g, "")
    .replace(/_/g, " ")
    .replace(
      /\s*[([]?\b(?:\d{8,}|DSC\w?\d+|IMG ?\d+|P\d{6,}|LCCN\d+|HABS\b.*|NRHP\b.*|DD \d+|DLSW)[)\]]?/gi,
      "",
    )
    .replace(/[\s,-]*\(?\b\d{4}-\d{2}-\d{2}\b\)?/g, "")
    .replace(/\(\s*\)|\s-\s*$/g, "")
    .replace(/\s*[-–,(]?\s*\(?\d{1,3}\)?$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 110);
}

export function toDraft(
  p: Info,
  t: Topic,
  via: string,
  no: (why: string) => void,
): (Draft & { rank: number }) | undefined {
  const info = p.imageinfo?.[0];
  if (!info) return;
  const meta = (k: string) => plain(info.extmetadata[k]?.value ?? "");
  const license = licenseOf(meta("License"), meta("LicenseShortName"));
  const author = meta("Artist")
    .replace(/\(talk.*$/i, "")
    .trim()
    .slice(0, 120);
  const cats = meta("Categories").split("|").filter(Boolean);
  const about = `${p.title} ${cats.join(" ")}`;
  const description = meta("ImageDescription")
    .replace(/^(English|en):\s*/i, "")
    .slice(0, 420);
  const plan = t.category === "floor-plans";
  const long = Math.max(info.width, info.height);
  const ratio = info.width / info.height;
  if (!/^image\/(jpeg|png|tiff|webp|svg\+xml)$/.test(info.mime))
    return no("Not a picture");
  if (!plan && info.mime === "image/svg+xml") return no("Not a photograph");
  if (!license) return no("Licence not accepted or unclear");
  if (!author && !["PD", "CC0-1.0"].includes(license))
    return no("Author missing");
  if (meta("Restrictions"))
    return no("Personality, trademark or other restriction");
  if (info.mime !== "image/svg+xml" && long < (plan ? 900 : 1400))
    return no("Too small");
  if (ratio > 2.3 || ratio < 0.42) return no("Extreme shape");
  if (BAD.test(`${about} ${description}`)) return no("Unsuitable subject");
  if (!plan && (PEOPLE.test(about) || NOT_PHOTO.test(about)))
    return no("People, artwork or document");
  if (t.not?.test(`${about} ${description}`)) return no("Outside the topic");
  if (t.need && !t.need.test(`${about} ${description}`))
    return no("Outside the topic");
  const name = tidyName(p.title);
  if (name.replace(/[^\p{L}]/gu, "").length < 6)
    return no("Title says nothing");
  const facts: HomeFact[] = [];
  const styles = new Set(t.styles ?? []);
  for (const s of t.styles ?? [])
    facts.push({ label: "Style", value: s, basis: `Commons category: ${via}` });
  for (const [style, test] of STYLES) {
    const c = cats.find((x) => test.test(x));
    if (c && !styles.has(style)) {
      styles.add(style);
      facts.push({
        label: "Style",
        value: style,
        basis: `Commons category: ${c}`,
      });
    }
  }
  const place = [via, ...cats]
    .map((c) => [c, c.match(COUNTRY)?.[1]] as const)
    .find(([, m]) => m);
  if (place)
    facts.push({
      label: "Country",
      value: place[1]!,
      basis: `Commons category: ${place[0]}`,
    });
  const materials = MATERIALS.flatMap(([m, test]) => {
    const c = cats.find((x) => test.test(x));
    return c ? [[m, c] as const] : [];
  });
  for (const [m, c] of materials)
    facts.push({
      label: "Material",
      value: m,
      basis: `Commons category: ${c}`,
    });
  const built = cats
    .map((c) =>
      c.match(
        /\b(?:built|completed) in (1[5-9]\d\d|20\d\d)\b|^(1[5-9]\d\d|20\d\d) architecture/i,
      ),
    )
    .find(Boolean);
  if (built)
    facts.push({
      label: "Built",
      value: (built[1] ?? built[2])!,
      basis: `Commons category: ${built.input}`,
    });
  const by = cats
    .map((c) =>
      c.match(
        /^(?:Works|Buildings|Houses|Architecture|Interiors?)(?: designed)? by ([A-Z][^()]{4,50})$/,
      ),
    )
    .find(
      (m) =>
        m &&
        !/country|architect|city|type|style|year|material|function/i.test(
          m[1]!,
        ),
    );
  if (by)
    facts.push({
      label: "Architect or designer",
      value: by[1]!,
      basis: `Commons category: ${by.input}`,
    });
  const numbers = ["houses", "floor-plans", "exteriors"].includes(t.category)
    ? stated(description)
    : {};
  const basis = "Stated in the source description";
  if (numbers.bedrooms)
    facts.push({ label: "Bedrooms", value: String(numbers.bedrooms), basis });
  if (numbers.floors)
    facts.push({ label: "Floors", value: String(numbers.floors), basis });
  if (numbers.areaM2)
    facts.push({ label: "Floor area", value: `${numbers.areaM2} m²`, basis });
  facts.push({
    label: t.category === "floor-plans" ? "Plan type" : "Type",
    value: t.kind,
    basis: `Commons category: ${via}`,
  });
  const tags = [
    ...new Set([
      ...materials.map(([m]) => m.toLowerCase()),
      ...(t.tags ?? []),
      ...cats.filter(
        (c) =>
          c.length < 42 &&
          !/\bPD|\bCC\b|quality|featured|images|files|photos?|photograph|pages|taken|self|\d{4}|wiki|upload|valued|licen[cs]e|media|template|cultural heritage|monument|sdc|gfdl|with |flickr|artist|author|creator|location|unidentified|coordinates|structured/i.test(
            c,
          ),
      ),
    ]),
  ].slice(0, 8);
  const assessed = meta("Assessments");
  return {
    key: p.pageid.toString(36),
    category: t.category,
    type: "hosted",
    name: name[0]!.toUpperCase() + name.slice(1),
    author: author || "Unknown author",
    sourceUrl: info.descriptionurl,
    license,
    kind: t.kind,
    styles: [...styles].slice(0, 4),
    country: place?.[1],
    architect: by?.[1],
    ...Object.fromEntries(
      Object.entries(numbers).filter(([, v]) => v !== undefined),
    ),
    tags,
    description: description || undefined,
    width: info.width,
    height: info.height,
    facts,
    image: info.thumburl.split("?")[0]!,
    files: [
      {
        label: "Original",
        url: info.url.split("?")[0]!,
        format: info.mime
          .replace("image/", "")
          .replace("+xml", "")
          .toUpperCase(),
        bytes: info.size,
      },
    ],
    rank:
      (/featured/.test(assessed)
        ? 3
        : /quality/.test(assessed)
          ? 2
          : /valued/.test(assessed)
            ? 1
            : 0) +
      (description.length > 80 ? 0.6 : 0) +
      (styles.size ? 0.5 : 0) +
      (place ? 0.3 : 0) +
      Math.min(0.4, long / 20000),
  };
}

const STOP =
  /by (country|city|state|location|year|architect|name|material|century|continent|photographer)|museum|palace|castle|church|monaster|hotel|restaurant|ship|train|aircraft|school|hospital|people|paintings?|drawings?|videos?|logos?|maps?|historical images|black and white|icons|svg|in art|disused|abandoned|destroyed|demolished|ruins/i;
if (process.argv[1]?.endsWith("commons.ts")) {
  const only = process.argv.slice(2);
  const seen = new Set<number>();
  // Each category is published as soon as it is complete.
  for (const category of new Set(TOPICS.map((t) => t.category))) {
    if (only.length && !only.includes(category)) continue;
    const { rejected, reject } = tally();
    const all: Draft[] = [];
    for (const t of TOPICS.filter((x) => x.category === category)) {
      const found: (Draft & { rank: number })[] = [];
      for (const root of t.from) {
        // Enough to choose from.
        if (found.length >= t.cap * 2.5) break;
        const list = [root];
        if (t.deep) {
          const subs = await ask({
            list: "categorymembers",
            cmtitle: `Category:${root}`,
            cmtype: "subcat",
            cmlimit: "200",
          }).catch(() => ({}) as Reply);
          list.push(
            ...(subs.query?.categorymembers ?? [])
              .map((c) => c.title.slice(9))
              .filter((c) => !STOP.test(c))
              .slice(0, Math.ceil(t.deep / 2)),
          );
        }
        for (const via of list) {
          if (found.length >= t.cap * 2.5) break;
          const reply = await ask({
            ...FIELDS,
            generator: "categorymembers",
            gcmtitle: `Category:${via}`,
            gcmtype: "file",
            gcmlimit: "50",
            gcmsort: "timestamp",
            gcmdir: "desc",
          }).catch(
            (e) =>
              (console.log("skip", via, String(e)), { query: {} }) as Reply,
          );
          for (const p of Object.values(reply.query?.pages ?? {})) {
            if (seen.has(p.pageid)) continue;
            seen.add(p.pageid);
            const d = toDraft(p, t, via, reject);
            if (d) found.push(d);
          }
        }
      }
      // Spread the choice over photographers and subjects.
      const people = new Map<string, number>();
      const subjects = new Map<string, number>();
      const kept: Draft[] = [];
      for (const candidate of found.sort((a, b) => b.rank - a.rank)) {
        const d: Draft = omit(candidate, "rank");
        const subject = d.name.slice(0, 16).toLowerCase();
        if (
          (people.get(d.author) ?? 0) >= (t.perAuthor ?? 5) ||
          (subjects.get(subject) ?? 0) >= 2
        ) {
          reject("Too many from one author or subject");
          continue;
        }
        if (kept.length >= t.cap) {
          reject("Over the limit for this topic");
          continue;
        }
        people.set(d.author, (people.get(d.author) ?? 0) + 1);
        subjects.set(subject, (subjects.get(subject) ?? 0) + 1);
        kept.push(d);
      }
      console.log(
        t.category,
        t.kind,
        (t.styles ?? []).join(),
        "found",
        found.length,
        "kept",
        kept.length,
      );
      all.push(...kept);
    }
    await publish({
      id: "wikimedia-commons",
      name: "Wikimedia Commons",
      url: "https://commons.wikimedia.org",
      method: "MediaWiki API, curated categories",
      license: "CC0, public domain, CC BY or CC BY-SA, per file",
      evidence:
        "License, LicenseShortName, Artist and Restrictions fields of each file page",
      drafts: all,
      rejected,
    });
  }
}
