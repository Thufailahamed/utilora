import { describe, expect, it, vi } from "vitest";
import {
  availableIn,
  canonicalUrl,
  classifyType,
  dealScore,
  ftsQuery,
  isGenuinelyFree,
  isPublicHost,
  lifecycle,
  linkFlags,
  parsePrice,
  priceFlags,
  rootDomain,
  sameSite,
  slugify,
  titleKey,
  toMinor,
  trendScore,
  type RawOffer,
} from "../packages/deals-engine";
import {
  CATEGORIES,
  COLLECTIONS,
  SECTIONS,
} from "../packages/deals-engine/catalog";
import { NETWORKS, SOURCES } from "../packages/deals-engine/sources";
import { feed, parseCsv } from "../packages/deals-engine/adapters/feed";
import { OFFICIAL_OFFERS } from "../packages/deals-engine/data/official";
import {
  durations,
  figures,
  nameFromDomain,
  openlist,
  percentOff,
  proofAt,
  sentence,
  startupPerks,
  studentRepo,
  aiTools,
  type Entry,
} from "../packages/deals-engine/adapters/openlist";
import { itch } from "../packages/deals-engine/adapters/itch";
import { librivox } from "../packages/deals-engine/adapters/learning";
import { robotsAllow } from "../packages/deals-engine/robots";
import {
  backoffSeconds,
  isPrivateAddress,
  safeFetch,
} from "../packages/deals-engine/safe-fetch";

const now = Date.UTC(2026, 11, 25);
const DAY = 86_400_000;
const offer = (more: Partial<RawOffer>): RawOffer => ({
  externalId: "x",
  title: "Example",
  merchant: { name: "Shop" },
  url: "https://shop.example.com/x",
  evidence: { method: "test", text: "test" },
  ...more,
});

describe("prices", () => {
  it("turns decimal text into exact minor units", () => {
    expect(toMinor("19.99", "USD")).toBe(1999);
    expect(toMinor("0.1", "USD")).toBe(10);
    expect(toMinor("1500", "JPY")).toBe(1500);
    expect(toMinor("1.234", "KWD")).toBe(1234);
  });
  it("returns null instead of guessing", () => {
    for (const value of ["", null, undefined, "from $5", "-3", "1,299"])
      expect(toMinor(value, "USD")).toBeNull();
    expect(parsePrice("$5")).toBeNull();
    expect(parsePrice("free today")).toBeNull();
    expect(parsePrice("£3.50")).toEqual({ amount: "3.50", currency: "GBP" });
  });
  it("flags claims that do not add up", () => {
    expect(priceFlags({ original: 1000, price: 500, pct: 50 })).toEqual([]);
    expect(priceFlags({ original: 1000, price: 900, pct: 50 })).toHaveLength(1);
    expect(priceFlags({ original: 500, price: 900, pct: null })).toHaveLength(
      1,
    );
    expect(priceFlags({ original: null, price: null, pct: null })).toEqual([]);
  });
});

describe("offer types", () => {
  it("never counts a trial or a purchase gift as free", () => {
    expect(isGenuinelyFree("free_trial", 0)).toBe(false);
    expect(isGenuinelyFree("free_with_purchase", 0)).toBe(false);
    expect(isGenuinelyFree("free_product", 0)).toBe(true);
    expect(isGenuinelyFree("free_product", 100)).toBe(false);
  });
  it("reads the type from the facts", () => {
    expect(classifyType(offer({ coupon: "SAVE10", discountPct: 10 }))).toBe(
      "coupon",
    );
    expect(classifyType(offer({ discountPct: 30 }))).toBe("percentage");
  });
});

describe("addresses", () => {
  it("removes tracking and fragments", () => {
    expect(
      canonicalUrl("https://shop.com/a?utm_source=x&id=2&fbclid=9#top"),
    ).toBe("https://shop.com/a?id=2");
  });
  it.each([
    "javascript:alert(1)",
    "file:///etc/passwd",
    "http://127.0.0.1/",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]/",
    "http://2130706433/",
    "http://0x7f000001/",
    "http://localhost/",
    "http://db.internal/",
    "https://user:pass@shop.com/",
  ])("refuses %s", (value) => expect(canonicalUrl(value)).toBeNull());
  it("knows private addresses", () => {
    for (const ip of ["10.0.0.1", "172.20.1.1", "192.168.1.1", "100.64.0.1"])
      expect(isPrivateAddress(ip)).toBe(true);
    for (const ip of ["::1", "fd00::1", "::ffff:10.0.0.1"])
      expect(isPrivateAddress(ip)).toBe(true);
    expect(isPrivateAddress("93.184.216.34")).toBe(false);
    expect(isPublicHost("shop.com")).toBe(true);
  });
  it("compares registrable names", () => {
    expect(rootDomain("https://www.shop.co.uk/a")).toBe("shop.co.uk");
    expect(sameSite("https://a.shop.com", "https://shop.com/x")).toBe(true);
    expect(sameSite("https://shop.com", "https://shop.com.evil.io")).toBe(
      false,
    );
  });
  it("asks a person about risky links", () => {
    expect(linkFlags("https://shop.com/x")).toEqual([]);
    expect(linkFlags("https://bit.ly/x").length).toBeGreaterThan(0);
    expect(linkFlags("https://amazon-gifts.com/").length).toBeGreaterThan(0);
    expect(linkFlags("http://shop.com/").length).toBeGreaterThan(0);
  });
});

describe("safe fetch", () => {
  const answer = (status: number, headers = {}, body = "ok") =>
    new Response(status === 302 ? null : body, { status, headers });
  it("checks every redirect", async () => {
    const f = vi.fn(async () =>
      answer(302, { location: "http://169.254.169.254/" }),
    );
    await expect(
      safeFetch("https://shop.com/", {}, f as typeof fetch),
    ).rejects.toMatchObject({ code: "BLOCKED_ADDRESS" });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("refuses a public name that points inside", async () => {
    const f = vi.fn();
    await expect(
      safeFetch("https://shop.com/", {}, f as typeof fetch, async () => [
        "10.0.0.8",
      ]),
    ).rejects.toMatchObject({ code: "BLOCKED_ADDRESS" });
    expect(f).not.toHaveBeenCalled();
  });
  it("does not carry credentials to another host", async () => {
    const seen: (string | undefined)[] = [];
    const f = vi.fn(async (_url: string, init: RequestInit) => {
      seen.push((init.headers as Record<string, string>).Authorization);
      return seen.length === 1
        ? answer(302, { location: "https://other.com/" })
        : answer(200);
    });
    await safeFetch(
      "https://shop.com/",
      { headers: { Authorization: "secret" } },
      f as unknown as typeof fetch,
    );
    expect(seen).toEqual(["secret", undefined]);
  });
  it("limits the size and reports the requested pause", async () => {
    await expect(
      safeFetch("https://shop.com/", { maxBytes: 3 }, (async () =>
        answer(200, {}, "too long")) as typeof fetch),
    ).rejects.toMatchObject({ code: "TOO_LARGE" });
    await expect(
      safeFetch("https://shop.com/", {}, (async () =>
        answer(429, { "retry-after": "90" })) as typeof fetch),
    ).rejects.toMatchObject({ code: "RATE_LIMITED", retryAfter: 90 });
  });
  it("waits longer after each failure", () => {
    expect([1, 2, 3].map((n) => backoffSeconds(n))).toEqual([30, 120, 480]);
    expect(backoffSeconds(1, 900)).toBe(900);
    expect(backoffSeconds(20)).toBe(43_200);
  });
});

describe("life of an offer", () => {
  const live = { state: "published" as const, last_seen: now, expires: null };
  it("ends on its date, or when the source stops listing it", () => {
    expect(lifecycle(live, 24, now).state).toBe("published");
    expect(lifecycle({ ...live, expires: now }, null, now).state).toBe(
      "expired",
    );
    expect(lifecycle({ ...live, last_seen: now - 2 * DAY }, 24, now)).toEqual({
      state: "expired",
      reason: expect.any(String),
    });
  });
  it("does not claim that unknown availability is worldwide", () => {
    const d = { availability: "unknown" as const, countries: [], excluded: [] };
    expect(availableIn(d, "LK")).toBe("unknown");
    expect(
      availableIn(
        { availability: "global", countries: [], excluded: ["LK"] },
        "LK",
      ),
    ).toBe("no");
  });
});

describe("ranking", () => {
  const base = {
    verification: "source_checked" as const,
    sourceTrust: 80,
    merchantTrust: 60,
    discovered: now - DAY,
    lastVerified: now,
    expires: null,
    isFree: false,
    discountPct: 50,
    up: 0,
    down: 0,
    popularity: 0.5,
    saves: 0,
    clicks: 0,
    availability: "global" as const,
    openReports: 0,
    misleading: false,
    duplicates: 0,
  };
  it("rewards checks and marks down reports", () => {
    const score = (more = {}) => dealScore({ ...base, ...more }, now);
    expect(score({ verification: "merchant_confirmed" })).toBeGreaterThan(
      score(),
    );
    expect(score({ openReports: 3 })).toBeLessThan(score());
    expect(score({ lastVerified: now - 60 * DAY })).toBeLessThan(score());
    expect(score({ sponsored: true, commission: 50 })).toBe(score());
  });
  it("keeps one large catalogue from filling the first page", () => {
    const quiet = { clicks: 0, saves: 0, votes: 0 };
    expect(trendScore(60, quiet, now, now, 20)).toBeLessThan(
      trendScore(55, quiet, now, now, 0),
    );
  });
});

describe("text", () => {
  it("makes stable names and matches", () => {
    expect(slugify("Crème & Café — 50% off!")).toBe("creme-and-cafe-50-off");
    expect(titleKey("Calico (Mobile) Giveaway")).toBe(titleKey("CALICO"));
  });
  it("cannot be used to inject search syntax", () => {
    const q = ftsQuery('notion" OR title:* NEAR(');
    expect(q).not.toMatch(/title:|NEAR\(/);
  });
});

describe("catalogue", () => {
  it("has unique, connected entries", () => {
    const ids = new Set(CATEGORIES.map((c) => c.id));
    expect(ids.size).toBe(CATEGORIES.length);
    for (const c of CATEGORIES) if (c.parent) expect(ids).toContain(c.parent);
    expect(new Set(SECTIONS.map((s) => s.id)).size).toBe(SECTIONS.length);
    expect(new Set(COLLECTIONS.map((c) => c.slug)).size).toBe(
      COLLECTIONS.length,
    );
  });
  it("rests every official offer on wording that can be checked", () => {
    const ids = new Set(CATEGORIES.map((c) => c.id));
    expect(new Set(OFFICIAL_OFFERS.map((o) => o.id)).size).toBe(
      OFFICIAL_OFFERS.length,
    );
    for (const o of OFFICIAL_OFFERS) {
      expect(ids, o.id).toContain(o.category);
      expect(o.proof.length, o.id).toBeGreaterThan(3);
      expect(() => new RegExp(o.proof), o.id).not.toThrow();
      expect(canonicalUrl(o.url), o.id).not.toBeNull();
      if (o.type === "coupon") expect(o.proof, o.id).toContain(o.coupon);
    }
  });
  it("only runs sources with permission", () => {
    for (const s of SOURCES)
      if (s.enabled) expect(s.permission, s.id).toBe("approved");
    expect(NETWORKS.length).toBeGreaterThan(5);
  });
});

describe("partner feeds", () => {
  const awin = SOURCES.find((s) => s.id === "awin")!;
  const run = (text: string, secret?: string, cursor: string | null = null) =>
    feed({
      fetch: async (url) => ({ status: 200, url, text, headers: {} }) as never,
      config: awin.config!,
      secrets: { DEALS_AWIN_FEED_URL: secret },
      cursor,
      now,
    });
  const head =
    "aw_product_id,product_name,merchant_name,aw_deep_link,search_price,rrp_price,currency,description\r\n";
  it("reads quoted cells", () => {
    expect(parseCsv('a,b\r\n"1, ""x""","two\nlines"\r\n')).toEqual([
      { a: '1, "x"', b: "two\nlines" },
    ]);
  });
  it("needs its secret and never names the address", async () => {
    await expect(run(head)).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  });
  it("maps the columns, keeps gaps unknown and asks a person", async () => {
    const page = await run(
      `${head}7,"Desk lamp, black",Lamp Shop,https://www.awin1.com/pclick.php?p=7,19.99,29.99,gbp,A lamp.\r\n8,,Lamp Shop,https://www.awin1.com/pclick.php?p=8,1,,GBP,\r\n9,Shade,Lamp Shop,https://www.awin1.com/pclick.php?p=9,,,,\r\n`,
      "https://feeds.example.com/key",
    );
    expect(page.cursor).toBeNull();
    expect(page.offers.map((o) => o.externalId)).toEqual(["7", "9"]);
    expect(page.offers[0]).toMatchObject({
      title: "Desk lamp, black",
      price: "19.99",
      originalPrice: "29.99",
      currency: "GBP",
      expires: null,
      needsReview: true,
    });
    expect(page.offers[1]).toMatchObject({ price: null, currency: null });
  });
  it("continues where it stopped", async () => {
    const rows = Array.from(
      { length: 250 },
      (_, i) =>
        `${i},Lamp ${i},Lamp Shop,https://www.awin1.com/p?p=${i},1,,GBP,`,
    ).join("\n");
    const first = await run(head + rows, "https://feeds.example.com/key");
    expect([first.offers.length, first.cursor]).toEqual([200, "200"]);
    const second = await run(
      head + rows,
      "https://feeds.example.com/key",
      "200",
    );
    expect([second.offers.length, second.cursor]).toEqual([50, null]);
  });
});

const answer = (text: string, url: string, status = 200) => ({
  status,
  url,
  text,
  headers: new Headers(),
  redirects: [],
});
const reading = (pages: Record<string, string>, more: object = {}) =>
  ({
    now,
    cursor: null,
    config: {},
    fetch: async (url: string) =>
      url in pages ? answer(pages[url]!, url) : answer("", url, 404),
    ...more,
  }) as never;

describe("robots.txt", () => {
  const file =
    "User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow: /private\nAllow: /private/open\nDisallow: /*.pdf$\n";
  it("follows the longest rule for all robots", () => {
    expect(robotsAllow(file, "/pricing")).toBe(true);
    expect(robotsAllow(file, "/private/a")).toBe(false);
    expect(robotsAllow(file, "/private/open/a")).toBe(true);
    expect(robotsAllow(file, "/docs/a.pdf")).toBe(false);
    expect(robotsAllow(file, "/docs/a.pdf.html")).toBe(true);
    expect(robotsAllow("User-agent: *\nDisallow: /", "/")).toBe(false);
    expect(robotsAllow("", "/")).toBe(true);
  });
});

describe("open lists", () => {
  const entry = (claim: string, more: Partial<Entry> = {}): Entry => ({
    id: "a",
    provider: "Acme",
    title: "Acme",
    claim,
    url: "https://acme.example/startups",
    type: "startup",
    category: "software",
    ...more,
  });
  it("compares amounts and times, not their spelling", () => {
    expect([...figures("$5K and 20 % off").keys()]).toEqual(["m5000", "20%"]);
    expect([...figures("$5,000 and €1.50").keys()]).toEqual(["m5000", "m1.5"]);
    expect([...durations("one year, 12 months, 30-day").keys()]).toEqual([
      "12 month",
      "30 day",
    ]);
  });
  it("needs every claimed figure on the provider's page", () => {
    const page = "Startups get $5,000 in credits and 50% off for a year.";
    expect(proofAt(entry("$5K in credits"), page)).not.toBeNull();
    expect(proofAt(entry("$5K in credits, 50% off"), page)).not.toBeNull();
    expect(proofAt(entry("$10K in credits"), page)).toBeNull();
    expect(proofAt(entry("A nice discount"), page)).toBeNull();
    expect(
      proofAt(entry("$5K"), `${page} Applications are closed.`),
    ).toBeNull();
    expect(proofAt(entry("$5K", { student: true }), page)).toBeNull();
    expect(proofAt(entry("Free plan"), "Our free plan has all")).not.toBeNull();
    expect(proofAt(entry("Free plan"), "Feel free to call us")).toBeNull();
  });
  it("states a percentage only when there is one", () => {
    expect(percentOff("50% off for 12 months")).toBe(50);
    expect(percentOff("Up to 50% off")).toBeNull();
    expect(percentOff("10% 15% 20% off, rising")).toBeNull();
    expect(percentOff("Free for a year")).toBeNull();
  });
  it("keeps short claims and names providers", () => {
    expect(sentence("Up to $100k in credits", "Datadog")).toBe(
      "Up to $100k in credits, offered by Datadog.",
    );
    expect(nameFromDomain("biorender.com", "BioRender student")).toBe(
      "BioRender",
    );
    expect(nameFromDomain("wolfram.com", "Mathematica")).toBe("Wolfram");
    expect(nameFromDomain("qatarairways.com", "Qatar Airways Club")).toBe(
      "Qatar Airways",
    );
  });
  it("leaves out loans, prices, scholarships and low confidence", () => {
    const row = {
      key: "k",
      provider: "Acme",
      name: "Acme for Startups",
      benefit_type: "Credits",
      value_text: "$5K in credits",
      source_url: "https://acme.example/startups",
      geographies: ["US"],
    };
    const read = (more: object) =>
      startupPerks({ records: [{ ...row, ...more }] });
    expect(read({})[0]).toMatchObject({ type: "startup", countries: ["US"] });
    expect(read({ confidence: "low" })).toEqual([]);
    expect(read({ application_status: "closed" })).toEqual([]);
    expect(read({ value_text: "Loan up to $5K" })).toEqual([]);
    expect(read({ name: "Tax Incentive for Startups" })).toEqual([]);
    expect(read({ value_text: "Starting at $4,995/year" })).toEqual([]);
    const student = (name: string, what: string) =>
      studentRepo({
        countries: [
          {
            name: "France",
            flag: "\u{1F1EB}\u{1F1F7}",
            offers: [{ name, what, url: "https://acme.example/" }],
          },
        ],
      });
    expect(student("Pass", "20% off")[0]).toMatchObject({
      title: "Pass (France)",
      countries: ["FR"],
      student: true,
    });
    expect(student("Opportunity Tax Credit", "Up to $2,500")).toEqual([]);
    expect(student("Merit scholarship", "$500")).toEqual([]);
    expect(
      aiTools({
        categories: [
          {
            id: "meeting",
            tools: [
              {
                name: "Otter.ai Free",
                url: "https://acme.example/",
                free: "300 minutes",
                description: "Notes.",
              },
            ],
          },
        ],
      })[0],
    ).toMatchObject({ provider: "Otter.ai", type: "freemium" });
  });
  it("publishes only what the page proves and robots.txt allows", async () => {
    const list = "https://list.example/data.json";
    const row = (host: string) => ({
      key: host,
      provider: host,
      name: `${host} for Startups`,
      benefit_type: "Credits",
      value_text: "$5K in credits",
      source_url: `https://${host}.example/startups`,
    });
    const page = "<p>Startups get $5,000 in credits.</p>";
    const result = await openlist(
      reading(
        {
          [list]: JSON.stringify({
            records: ["good", "wrong", "shy", "gone"].map(row),
          }),
          "https://good.example/startups": page,
          "https://wrong.example/startups": "<p>Startups get $500.</p>",
          "https://shy.example/startups": page,
          "https://shy.example/robots.txt": "User-agent: *\nDisallow: /",
        },
        { config: { list: "startupperks", url: list, name: "A list" } },
      ),
    );
    expect(result.offers.map((o) => o.externalId)).toEqual(["good"]);
    expect(result.offers[0]!.evidence!.text).toContain("$5,000 in credits");
    expect(result.skipped!.map((x) => [x.externalId, x.review])).toEqual([
      ["wrong", true],
      ["shy", false],
      ["gone", false],
    ]);
  });
});

describe("open catalogues", () => {
  it("reads itch.io shelves in turn", async () => {
    const asked: string[] = [];
    await itch(
      reading(
        {},
        {
          cursor: "3",
          config: {
            shelves: [
              { feed: "https://itch.io/a.xml", kind: "tool" },
              { feed: "https://itch.io/b.xml", kind: "book" },
            ],
          },
          fetch: async (url: string) => {
            asked.push(url);
            return answer("<rss></rss>", url);
          },
        },
      ),
    );
    expect(asked).toEqual(["https://itch.io/a.xml?page=2"]);
  });
  it("describes LibriVox books in its own words", async () => {
    const result = await librivox(
      reading(
        {},
        {
          fetch: async (url: string) =>
            answer(
              JSON.stringify({
                books: [
                  {
                    id: "1",
                    title: "Emma",
                    language: "English",
                    totaltime: "16:20:00",
                    url_librivox: "http://librivox.org/emma/",
                    authors: [{ first_name: "Jane", last_name: "Austen" }],
                  },
                  { id: "2", title: "Sans temps", language: "French" },
                ],
              }),
              url,
            ),
        },
      ),
    );
    expect(result.offers).toHaveLength(1);
    expect(result.offers[0]).toMatchObject({
      title: "Emma by Jane Austen (audiobook)",
      url: "https://librivox.org/emma/",
      price: "0",
    });
    expect(result.cursor).toBeNull();
  });
});
