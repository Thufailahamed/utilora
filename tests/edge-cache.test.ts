import { describe, expect, it, vi } from "vitest";
import { answer, type EdgeEnv } from "../apps/web/lib/edge-cache";

const ask = (
  init: ResponseInit,
  path = "/home",
  request: RequestInit = {},
  env: EdgeEnv = {},
) =>
  answer(
    new Request(`https://utilora.test${path}`, request),
    env,
    async () => new Response("page", init),
  );
const rule = (value: string, more = {}) => ({
  headers: { "cache-control": value, ...more },
});
const blocked = (r: Response) =>
  r.headers.get("cloudflare-cdn-cache-control") === "no-store";

describe("edge cache rules", () => {
  it("lets public pages be stored and keeps their headers", async () => {
    const r = await ask(rule("s-maxage=31536000", { vary: "rsc" }));
    expect(blocked(r)).toBe(false);
    expect(r.headers.get("cache-control")).toBe("s-maxage=31536000");
    expect(r.headers.get("vary")).toBe("rsc");
    expect(await r.text()).toBe("page");
  });

  it("blocks private, cookie, failed and unmarked answers", async () => {
    for (const init of [
      {},
      rule("private, no-cache, no-store, max-age=0"),
      rule("public, max-age=0, must-revalidate"),
      rule("s-maxage=60", { "set-cookie": "a=1" }),
      { ...rule("s-maxage=60"), status: 404 },
      { ...rule("s-maxage=60"), status: 500 },
    ])
      expect(blocked(await ask(init))).toBe(true);
  });

  it("blocks signed and API requests", async () => {
    const init = rule("public, max-age=60");
    expect(blocked(await ask(init, "/api/monetization/config"))).toBe(true);
    expect(
      blocked(
        await ask(init, "/home", { headers: { authorization: "Bearer x" } }),
      ),
    ).toBe(true);
  });

  it("answers library files without the app", async () => {
    const app = vi.fn();
    const HOME_LIBRARY = {
      get: async (key: string) =>
        key === "houses/a.webp"
          ? { body: new Response("img").body!, httpEtag: '"e"', size: 3 }
          : null,
    };
    const get = (name: string, headers = {}) =>
      answer(
        new Request(`https://utilora.test/home-library/houses/${name}`, {
          headers,
        }),
        { HOME_LIBRARY, UTILORA_NOINDEX: "true" },
        app,
      );
    const found = await get("a.webp");
    expect(await found.text()).toBe("img");
    expect(blocked(found)).toBe(false);
    expect(found.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect((await get("a.webp", { "if-none-match": '"e"' })).status).toBe(304);
    const missing = await get("b.webp");
    expect(missing.status).toBe(404);
    expect(blocked(missing)).toBe(true);
    expect(app).not.toHaveBeenCalled();
  });

  it("shares public deals pages for a minute and nothing personal", async () => {
    const html = rule("private, no-store", { "content-type": "text/html" });
    const open = await ask(html, "/deals/browse?country=LK");
    expect(open.headers.get("cache-control")).toContain("s-maxage=60");
    expect(blocked(open)).toBe(false);
    for (const path of [
      "/deals/saved",
      "/deals/alerts",
      "/deals/desk",
      "/deals/profile",
      "/deals/merchant",
      "/search",
    ])
      expect(blocked(await ask(html, path)), path).toBe(true);
    expect(blocked(await ask(html, "/deals", { headers: { rsc: "1" } }))).toBe(
      true,
    );
    expect(blocked(await ask({ ...html, status: 404 }, "/deals/x"))).toBe(true);
    const cookie = rule("private", {
      "content-type": "text/html",
      "set-cookie": "a=1",
    });
    expect(blocked(await ask(cookie, "/deals"))).toBe(true);
  });
});
