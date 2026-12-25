import { OFFICIAL_OFFERS } from "../data/official.ts";
import { rootDomain } from "../normalize.ts";
import { robotsAllow } from "../robots.ts";
import type { Adapter, AdapterContext, DealType, RawOffer } from "../types.ts";
import { getJson, records, str, texts, type Json } from "./common.ts";
import { pageText } from "./official.ts";

/**
 * Openly licensed lists of programmes and discounts. A list only says where to
 * look: an entry becomes an offer when the provider's own page opens, allows
 * robots, and shows every amount and percentage the entry claims.
 */
export interface Entry {
  id: string;
  /** Null: use the name the page gives itself. */
  provider: string | null;
  title: string;
  claim: string;
  url: string;
  type: DealType;
  category: string;
  tags?: string[];
  countries?: string[];
  student?: boolean;
  startup?: boolean;
  eligibility?: string | null;
  terms?: string | null;
}
const PER_PAGE = 10;
/** Many makers share these hosts, so the host says nothing about the offer. */
const SHARED =
  /(^|\.)(github\.com|github\.io|huggingface\.co|apps\.apple\.com|play\.google\.com|notion\.site|docs\.google\.com|forms\.gle|typeform\.com|linkedin\.com|facebook\.com|medium\.com|youtube\.com|wikipedia\.org|reddit\.com|apps\.microsoft\.com)$/i;
const CLOSED =
  /\b(applications? (are|is) (now |currently )?closed|no longer (available|accepting|offered)|program(me)? (has ended|is closed|is no longer)|(has|have) been discontinued|domain (is )?for sale|join the waitlist)\b/i;
const MULTIPLY: Record<string, number> = {
  k: 1e3,
  m: 1e6,
  million: 1e6,
};

/** Amounts and percentages as comparable words: "$5K" and "$5,000" are the same. */
export function figures(text: string) {
  const found = new Map<string, number>();
  const put = (key: string, at: number) => {
    if (!found.has(key)) found.set(key, at);
  };
  for (const m of text.matchAll(
    /(?:US|CA|AU|C|A)?([$€£₹]|\bCHF|\bUSD|\bEUR|\bGBP)\s?(\d[\d,.]{0,14})\s?(k|m|million)?\b/gi,
  ))
    put(amount(m[2]!, m[3]), m.index);
  for (const m of text.matchAll(
    /(?<![\d.,])(\d[\d,.]{0,14})\s?(k|m|million)?\s?(€|£|USD\b|EUR\b|GBP\b|CHF\b)/gi,
  ))
    put(amount(m[1]!, m[2]), m.index);
  for (const m of text.matchAll(
    /(?<![\d.,])(\d{1,3}(?:[.,]\d+)?)\s?(?:%|percent\b)/gi,
  ))
    put(`${Number(m[1]!.replace(",", "."))}%`, m.index);
  return found;
}
function amount(digits: string, unit?: string) {
  let plain = digits.replace(/[.,]$/, "");
  // A mark before exactly three digits groups thousands; otherwise it is a decimal mark.
  plain = plain.replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", ".");
  return `m${Number(plain) * (MULTIPLY[unit?.toLowerCase() ?? ""] ?? 1)}`;
}
const NUMBER_WORDS =
  "one two three four five six seven eight nine ten eleven twelve".split(" ");
export function durations(text: string) {
  const found = new Map<string, number>();
  for (const m of text.matchAll(
    /\b(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[\s-]+(?:free[\s-]+)?(day|week|month|year)s?\b/gi,
  )) {
    const word = NUMBER_WORDS.indexOf(m[1]!.toLowerCase());
    let n = word < 0 ? Number(m[1]) : word + 1;
    let unit = m[2]!.toLowerCase();
    if (unit === "year") [n, unit] = [n * 12, "month"];
    if (!found.has(`${n} ${unit}`)) found.set(`${n} ${unit}`, m.index);
  }
  return found;
}
const FREE =
  /\b(free (plan|forever|tier|trial|account|version|edition|access|download|of charge|for (students|teachers|individuals|personal|everyone|life|open))|(for|100%|completely|totally|always|entirely) free|it'?s free|start(ed)? (for )?free|try (it )?(for )?free|free and open[- ]source|open[- ]source)\b|[$€£]0\b(?![.,]\d)/i;
const STUDENT =
  /\b(student|étudiant|estudiant|estudante|studier|studerende|studentes|studenci|studenck|studenti|studentsk|hallgató|diák|öğrenci|opiskelija|mahasiswa|pelajar|under[- ]?2[5-8]|youth|jeune|jugend|jongeren|joven|giovani|teacher|educat|academic)|학생|学生|學生|นักศึกษา|sinh viên|студент|φοιτητ|סטודנט|طلاب|طالب/i;

/** Where the page proves the claim, or null. */
export function proofAt(entry: Entry, text: string): number | null {
  if (CLOSED.test(text)) return null;
  if (entry.student && !STUDENT.test(text)) return null;
  if (entry.startup && !/\bstart-?ups?\b|\bfounders?\b/i.test(text))
    return null;
  const shown = figures(text);
  // "$0" is only another way to write "free".
  const claimed = [...figures(entry.claim).keys()].filter((k) => k !== "m0");
  if (claimed.length) {
    const at = claimed.map((k) => shown.get(k));
    return at.includes(undefined) ? null : at[0]!;
  }
  const length = [...durations(entry.claim).keys()];
  if (length.length) {
    const seen = durations(text);
    const at = length.map((k) => seen.get(k));
    return at.includes(undefined) ? null : at[0]!;
  }
  // Discounts without any figure cannot be checked.
  if (!/\bfree\b|open[- ]source|\$0/i.test(entry.claim)) return null;
  const free = FREE.exec(text);
  return free ? free.index : null;
}
const quoteAt = (text: string, at: number) => {
  const start = Math.max(0, text.lastIndexOf(" ", Math.max(0, at - 45)));
  return text.slice(start, text.indexOf(" ", at + 75) >>> 0).trim();
};
const siteName = (html: string, url: string, title: string) => {
  const tag = /<meta[^>]+property=["']og:site_name["'][^>]*>/i.exec(html)?.[0];
  const name = /content=["']([^"'<>|]{2,40})["']/i.exec(tag ?? "")?.[1]?.trim();
  if (
    name &&
    !/^(home|website)$/i.test(name) &&
    !/^www\.|\.(com|org|gov)$/i.test(name)
  )
    return name;
  return nameFromDomain(rootDomain(url)!, title);
};
/** "turkishairlines.com" with the title "Turkish Airlines student" gives "Turkish Airlines". */
export function nameFromDomain(domain: string, title: string) {
  const label = domain.split(".")[0]!.replace(/-/g, "");
  const words = title.split(/[\s:,()]+/).filter(Boolean);
  for (let from = 0; from < words.length; from++)
    for (let to = from + 1; to <= words.length; to++)
      if (words.slice(from, to).join("").toLowerCase() === label.toLowerCase())
        return words.slice(from, to).join(" ");
  return (
    NAMES[domain] ??
    domain.split(".")[0]![0]!.toUpperCase() + domain.split(".")[0]!.slice(1)
  );
}
/** Names that neither the page nor the title gives. */
const NAMES: Record<string, string> = {
  "pwn.college": "pwn.college",
  "sidefx.com": "SideFX",
  "singaporeair.com": "Singapore Airlines",
  "sncf-connect.com": "SNCF Connect",
};
const audience = (o: { student?: boolean; startup?: boolean }) =>
  o.student ? "student" : o.startup ? "startup" : "all";
const bare = (url: string) => url.replace(/[?#].*$/, "").replace(/\/+$/, "");
const known = new Set(
  OFFICIAL_OFFERS.flatMap((o) => [
    `${rootDomain(o.url)} ${audience(o)}`,
    bare(o.url),
  ]),
);

const TRIAL =
  /\btrial\b|\b(days?|weeks?|months?) (of )?free\b|\bfree for \d+ (days|months)/i;
const plain = (text: string) =>
  text.replace(/\s+/g, " ").replace(/\*+/g, "").trim();
const PERK_CATEGORY: Record<string, string> = {
  "ai-ml": "ai",
  "dev-tools": "developer",
  "cloud-infra": "cloud",
  "databases-data": "developer",
  "productivity-saas": "productivity",
  "marketing-sales": "software",
  "security-legal-hr": "business",
  "banking-fintech": "business",
  "finance-ops": "business",
};
const REGION: Record<string, string> = {
  "United States": "US",
  US: "US",
  USA: "US",
  "United Kingdom": "GB",
  UK: "GB",
  India: "IN",
  Singapore: "SG",
  Nigeria: "NG",
  Australia: "AU",
  Canada: "CA",
  Germany: "DE",
  France: "FR",
  Brazil: "BR",
  "Hong Kong": "HK",
  Ireland: "IE",
  Spain: "ES",
  Italy: "IT",
  Netherlands: "NL",
  Israel: "IL",
  Kenya: "KE",
  Indonesia: "ID",
  Mexico: "MX",
  Japan: "JP",
};
export function startupPerks(data: unknown): Entry[] {
  return records((data as Json).records).flatMap((r) => {
    const kind = str(r.benefit_type);
    const claim = plain(str(r.value_text));
    const provider = plain(str(r.provider));
    const name = plain(str(r.name));
    if (
      !["Free plan", "Credits", "Discount"].includes(kind) ||
      r.confidence === "low" ||
      /closed|paused/.test(str(r.application_status)) ||
      !claim ||
      /\b(loan|lending|line of credit|tax (credits?|incentives?)|grant support|psg grant)\b/i.test(
        `${name} ${claim}`,
      ) ||
      // A price alone is not an offer.
      /^(starting at|starts at|from) [$€£](?!0\b)/i.test(claim)
    )
      return [];
    const startup =
      /start-?up|founder|accelerator/i.test(`${name} ${claim}`) ||
      /VC|ccelerator/.test(str(r.eligibility));
    const regions = texts(r.geographies);
    const countries = regions.flatMap((g) => REGION[g] ?? []);
    const terms = [
      plain(str(r.recurring_or_expiry)),
      plain(str(r.other_requirements)),
      // A region we cannot turn into countries is still told.
      countries.length < regions.length
        ? `Regions: ${regions.join(", ")}.`
        : "",
    ].filter(Boolean);
    const type: DealType = startup
      ? "startup"
      : kind === "Credits"
        ? "limited_promotion"
        : kind === "Discount"
          ? "percentage"
          : TRIAL.test(claim)
            ? "free_trial"
            : /open[- ]source/i.test(claim)
              ? "free_product"
              : "freemium";
    // Without a percentage there is no discount to state.
    if (type === "percentage" && !/\d\s?%/.test(claim)) return [];
    return [
      {
        id: str(r.key),
        provider,
        title: name
          .toLowerCase()
          .includes(provider.toLowerCase().split(" ")[0]!)
          ? name
          : `${provider}: ${name}`,
        claim,
        url: str(r.source_url),
        type,
        category: PERK_CATEGORY[str(r.category)] ?? "software",
        tags: [kind.toLowerCase()],
        countries: countries.length === regions.length ? countries : [],
        startup,
        eligibility: startup
          ? [
              "For startups.",
              Number(r.max_funding_raised_usd)
                ? `At most $${Number(r.max_funding_raised_usd).toLocaleString("en-US")} raised.`
                : "",
              Number(r.max_company_age_years)
                ? `Company not older than ${str(r.max_company_age_years)} year${Number(r.max_company_age_years) === 1 ? "" : "s"}.`
                : "",
            ]
              .filter(Boolean)
              .join(" ")
          : null,
        terms: terms.join(" ") || null,
      },
    ];
  });
}

const STUDENT_CATEGORY: Record<string, string> = {
  ai: "ai",
  dev: "developer",
  design: "design",
  learning: "education",
  productivity: "productivity",
  entertainment: "entertainment",
};
const NOT_A_DEAL =
  /scholar|\btax(es)?\b|\bgrants?\b|universit|tuition|\bloans?\b|bursar|stipend|financial aid|\bfund|\bbolsa|\bbecas?\b|\bISIC\b|erasmus|\bjobs?\b|\bwork\b|\bvisa\b|intern|fellowship|canteen|housing|dorm|insurance|\bbank\b|crypto/i;
const guess = (text: string) =>
  /rail|train|\bbus|metro|transit|transport|flight|airline|ferry|\btram|fare|travel|hostel/i.test(
    text,
  )
    ? "travel"
    : /museum|theat|cinema|opera|gallery|concert|culture|spotify|music|\btv\b|stream|hulu|disney|youtube/i.test(
          text,
        )
      ? "entertainment"
      : /food|pizza|coffee|restaurant|delivery|meal|dash|uber/i.test(text)
        ? "food"
        : /gym|fitness|headspace|calm|sport/i.test(text)
          ? "health"
          : "students";
/** The two letters of a flag are its country code. */
const flagCode = (flag: string) =>
  [...flag]
    .map((c) => (c.codePointAt(0) ?? 0) - 0x1f1e6)
    .filter((n) => n >= 0 && n < 26)
    .map((n) => String.fromCharCode(65 + n))
    .join("");
export function studentRepo(data: unknown): Entry[] {
  const entries: Entry[] = [];
  const add = (
    o: Json,
    place: string,
    category: string | null,
    student: boolean,
    code: string,
    country: string,
  ) => {
    const name = plain(str(o.name));
    // Rough figures in the list are not facts.
    const claim = plain(str(o.what).replace(/\s*\([^)]*~[^)]*\)/g, ""));
    if (
      !str(o.url) ||
      records(o.links).length > 1 ||
      /~|\s·\s/.test(claim) ||
      / \/ |\s·\s/.test(name) ||
      claim.length < 6 ||
      NOT_A_DEAL.test(`${name} ${claim}`)
    )
      return;
    const free = /\bfree\b/i.test(claim);
    if (!free && !figures(claim).size) return;
    entries.push({
      id: `${place}/${name}`.toLowerCase(),
      provider: null,
      title: country && !name.includes(country) ? `${name} (${country})` : name,
      claim,
      url: str(o.url),
      type: student ? "student" : TRIAL.test(claim) ? "free_trial" : "freemium",
      category: category ?? guess(`${name} ${claim}`),
      tags: student ? ["student"] : [],
      countries: /^[A-Z]{2}$/.test(code) && code !== "EU" ? [code] : [],
      student,
      eligibility: student
        ? `For students or young people.${str(o.verify) ? ` Proof: ${plain(str(o.verify))}.` : ""}`
        : null,
    });
  };
  for (const c of records((data as Json).categories)) {
    const id = str(c.id);
    if (!STUDENT_CATEGORY[id]) continue;
    for (const s of records(c.sections))
      for (const o of records(s.offers))
        add(o, id, STUDENT_CATEGORY[id]!, s.kind === "student", "", "");
  }
  for (const c of records((data as Json).countries))
    for (const o of records(c.offers)) {
      const code = flagCode(str(c.flag));
      add(
        o,
        str(c.name),
        null,
        true,
        code,
        code && code !== "EU" ? str(c.name) : "",
      );
    }
  return entries;
}

export function aiTools(data: unknown): Entry[] {
  const kinds: [RegExp, string][] = [
    [
      /dev|code|coding|rag|vector|mcp|observ|agent|llm|open-weight|app-build/,
      "developer",
    ],
    [/image|video|avatar|3d|present|website/, "design"],
    [/productiv|meeting|document|email|data-/, "productivity"],
    [/study|math/, "education"],
  ];
  return records((data as Json).categories).flatMap((c) => {
    const id = str(c.id);
    if (/companion|medical|finance|detection|open-weight/.test(id)) return [];
    return records(c.tools).map((t) => {
      const open =
        /open source|apache|\bmit\b|\bbsd\b|gpl|fully free|100% free/i.test(
          str(t.free),
        );
      // "Otter.ai Free" and "Raycast + Raycast AI" are plans of one maker.
      const name = plain(str(t.name))
        .replace(/ \+ .*$/, "")
        .replace(/ free$/i, "");
      return {
        id: `${str(t.url)}`,
        provider: name,
        title: `${name}: ${open ? "free tool" : "free plan"}`,
        // The figures of a free plan are often behind a login, so only "free" is claimed.
        claim: `${plain(str(t.description))} There is a free version.`,
        url: str(t.url),
        type: open ? "free_product" : "freemium",
        category: "ai",
        tags: ["ai", ...kinds.filter(([re]) => re.test(id)).map(([, k]) => k)],
        terms:
          "Limits of free plans change often. The current limits are on the provider's page.",
      } satisfies Entry;
    });
  });
}
const LISTS: Record<string, (data: unknown) => Entry[]> = {
  startupperks: startupPerks,
  studentrepo: studentRepo,
  aitools: aiTools,
};

/** "Up to 50%" is not a discount of 50%, and "10% 15% 20% off" names no single one. */
export function percentOff(claim: string) {
  if (/\bup to\b/i.test(claim)) return null;
  const first = /(?<![\d.])(\d{1,2})\s?%(\s*(?:off|discount)\b)?/i.exec(claim);
  return first?.[2] ? Number(first[1]) : null;
}
/** Very short claims get the provider's name, so that they read as a sentence. */
export const sentence = (claim: string, name: string) => {
  const words = claim.length < 40 ? claim.replace(/[.!]$/, "") : claim;
  if (words.length < 12) return `${words}, as offered by ${name}.`;
  if (words.length < 40) return `${words}, offered by ${name}.`;
  return /[.!?]$/.test(words) ? words : `${words}.`;
};

async function check(
  ctx: AdapterContext,
  entry: Entry,
  list: string,
): Promise<{ offer: RawOffer } | { reason: string; review: boolean }> {
  const url = new URL(entry.url);
  try {
    const robots = await ctx.fetch(`${url.origin}/robots.txt`, {
      maxBytes: 1_000_000,
      timeoutMs: 10_000,
    });
    if (
      robots.status === 200 &&
      !/^\s*</.test(robots.text) &&
      !robotsAllow(robots.text, url.pathname + url.search)
    )
      return { reason: "The site asks robots to stay away.", review: false };
    const page = await ctx.fetch(entry.url, {
      maxBytes: 6_000_000,
      timeoutMs: 15_000,
    });
    if (page.status !== 200)
      return { reason: `The page answered ${page.status}.`, review: false };
    if (rootDomain(page.url) !== rootDomain(entry.url))
      return { reason: "The page moved to another site.", review: false };
    const text = pageText(page.text);
    const at = proofAt(entry, text);
    if (at === null)
      return {
        reason: "The provider's page does not show this offer.",
        review: true,
      };
    const name = entry.provider ?? siteName(page.text, entry.url, entry.title);
    const pct = percentOff(entry.claim);
    return {
      offer: {
        externalId: entry.id,
        title: entry.title,
        merchant: {
          name,
          url: url.origin,
        },
        url: entry.url,
        sourceUrl: entry.url,
        summary: sentence(entry.claim, name),
        type: entry.type,
        category: entry.category,
        tags: entry.tags,
        discountPct: pct,
        countries: entry.countries,
        student: entry.student,
        startup: entry.startup,
        eligibility: entry.eligibility,
        terms: entry.terms,
        cardRequired: /\bno (credit )?card\b/i.test(entry.claim) ? false : null,
        popularity: 0.4,
        evidence: {
          method: "merchant_page",
          text: `Found in ${list}. The provider's page says: “${quoteAt(text, at)}”`,
          url: entry.url,
        },
        verification: "source_checked",
      },
    };
  } catch (error) {
    return {
      reason:
        error instanceof Error ? error.message : "The page could not be read.",
      review: false,
    };
  }
}
/** Reads one part of a list and opens the page of each entry. */
export const openlist: Adapter = async (ctx) => {
  const list = str(ctx.config.list);
  const seen = new Set<string>();
  const entries = LISTS[list]!(
    await getJson(ctx, str(ctx.config.url), 10_000_000),
  ).filter((e) => {
    const url = URL.canParse(e.url) ? new URL(e.url) : null;
    if (
      !url ||
      url.protocol !== "https:" ||
      SHARED.test(url.hostname) ||
      known.has(`${rootDomain(e.url)} ${audience(e)}`) ||
      known.has(bare(e.url))
    )
      return false;
    const key = e.countries?.length ? e.id : `${rootDomain(e.url)} ${e.title}`;
    return !seen.has(key) && Boolean(seen.add(key));
  });
  const start = Number(ctx.cursor ?? 0);
  const part = entries.slice(start, start + PER_PAGE);
  const results = await Promise.all(
    part.map((e) => check(ctx, e, str(ctx.config.name))),
  );
  const next = start + PER_PAGE;
  return {
    offers: results.flatMap((r) => ("offer" in r ? [r.offer] : [])),
    skipped: results.flatMap((r, i) =>
      "offer" in r ? [] : [{ externalId: part[i]!.id, ...r }],
    ),
    cursor: next < entries.length ? String(next) : null,
  };
};
