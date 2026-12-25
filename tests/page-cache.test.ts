import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { answer } from "../apps/web/lib/edge-cache";

const web = join(import.meta.dirname, "../apps/web");
const stored = async (path: string, headers: Record<string, string> = {}) =>
  (
    await answer(
      new Request(`https://utilora.test${path}`, { headers }),
      {},
      async () =>
        new Response("x", {
          headers: { "cache-control": "s-maxage=31536000" },
        }),
    )
  ).headers.get("cloudflare-cdn-cache-control") !== "no-store";

it("keeps router data out of the shared cache", async () => {
  // Both use the address of the page, so a stored copy could replace it.
  expect(await stored("/about")).toBe(true);
  expect(await stored("/about?utm=1")).toBe(true);
  expect(await stored("/about", { rsc: "1" })).toBe(false);
  expect(await stored("/about?_rsc=1a2b")).toBe(false);
});

it("gives every environment the page bucket and its own folder", () => {
  const config = JSON.parse(readFileSync(join(web, "wrangler.json"), "utf8"));
  for (const part of [config, config.env.staging, config.env.production])
    expect(part.r2_buckets).toContainEqual({
      binding: "NEXT_INC_CACHE_R2_BUCKET",
      bucket_name: "utilora-page-cache",
    });
  const folder = (name: string) =>
    config.env[name].vars.NEXT_INC_CACHE_R2_PREFIX;
  expect([folder("staging"), folder("production")]).toEqual([
    "staging",
    "production",
  ]);
});
