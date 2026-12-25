import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { designFileKey } from "../apps/web/lib/design-media";
import { answer, type EdgeEnv } from "../apps/web/lib/edge-cache";

const web = join(import.meta.dirname, "../apps/web");
const app = vi.fn(async () => new Response("page"));
const stored = new Set([
  "sets.json",
  "effects/img/a.webp",
  "effects/pages/a.html",
]);
const DESIGN_LIBRARY = {
  get: async (key: string) =>
    stored.has(key)
      ? {
          body: new Response("file").body!,
          httpEtag: '"e"',
          size: 4,
          json: async <T>() => ({}) as T,
        }
      : null,
};
const get = (
  path: string,
  init: RequestInit = {},
  env: EdgeEnv = { DESIGN_LIBRARY },
) => answer(new Request(`https://utilora.test${path}`, init), env, app);

describe("design library files", () => {
  it("answers from the bucket and lets the answer be cached", async () => {
    app.mockClear();
    const r = await get("/design/sets.json?v=1");
    expect(r.status).toBe(200);
    expect(await r.text()).toBe("file");
    expect(r.headers.get("content-type")).toBe("application/json");
    expect(r.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    expect(r.headers.get("cloudflare-cdn-cache-control")).toBeNull();
    expect((await get("/design/missing.json")).status).toBe(404);
    expect(app).not.toHaveBeenCalled();
  });

  it("confirms known files, also with a weak tag, and answers HEAD", async () => {
    for (const tag of ['"e"', 'W/"e"'])
      expect(
        (await get("/design/sets.json", { headers: { "if-none-match": tag } }))
          .status,
      ).toBe(304);
    const head = await get("/design/sets.json", { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(head.headers.get("content-length")).toBe("4");
    expect(await head.text()).toBe("");
  });

  it("keeps demo pages sandboxed and shared demo files readable", async () => {
    const page = await get("/design/effects/pages/a.html");
    expect(page.headers.get("content-security-policy")).toMatch(/^sandbox /);
    expect(page.headers.get("content-security-policy")).not.toContain(
      "allow-same-origin",
    );
    expect(page.headers.get("x-robots-tag")).toBe("noindex");
    expect(page.headers.get("access-control-allow-origin")).toBeNull();
    const picture = await get("/design/effects/img/a.webp");
    expect(picture.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("leaves pages, other methods and other hosts to the app", async () => {
    for (const path of ["/design", "/design/icons", "/design/effects/a-b"])
      expect(designFileKey(path)).toBeNull();
    app.mockClear();
    await get("/design/icons/lucide");
    await get("/design/sets.json", { method: "POST" });
    await get("/design/sets.json", {}, {});
    expect(app).toHaveBeenCalledTimes(3);
  });

  it("covers every published file, and none is uploaded with the Worker", () => {
    const base = join(web, "public/design");
    const files = readdirSync(base, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => join(f.parentPath, f.name).slice(base.length + 1));
    expect(files.length).toBeGreaterThan(1000);
    expect(files.filter((f) => designFileKey(`/design/${f}`) !== f)).toEqual(
      [],
    );
    expect(readFileSync(join(web, "public/.assetsignore"), "utf8")).toMatch(
      /^\/design\/$/m,
    );
    const config = JSON.parse(readFileSync(join(web, "wrangler.json"), "utf8"));
    // Named environments do not inherit bindings.
    for (const env of [config, config.env.staging, config.env.production])
      expect(env.r2_buckets).toContainEqual({
        binding: "DESIGN_LIBRARY",
        bucket_name: "utilora-design-library",
      });
  });
});
