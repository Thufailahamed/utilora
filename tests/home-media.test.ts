import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("../apps/web/node_modules/@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: { HOME_LIBRARY: { get } } }),
}));
import { GET } from "../apps/web/app/home-library/[folder]/[file]/route";

const ask = (folder: string, file: string, headers?: HeadersInit) =>
  GET(new Request("https://utilora.test/x", { headers }), {
    params: Promise.resolve({ folder, file }),
  });

describe("home library files from R2", () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation(async (key: string) =>
      key === "houses/a-1.webp"
        ? { body: new Response("img").body, httpEtag: '"e1"', size: 3 }
        : null,
    );
  });
  it("streams a stored file with its type and tag", async () => {
    const r = await ask("houses", "a-1.webp");
    expect(r.status).toBe(200);
    expect(await r.text()).toBe("img");
    expect(r.headers.get("content-type")).toBe("image/webp");
    expect(r.headers.get("etag")).toBe('"e1"');
  });
  it("answers 304 when the browser already has it", async () => {
    const r = await ask("houses", "a-1.webp", { "if-none-match": '"e1"' });
    expect(r.status).toBe(304);
  });
  it("answers 404 for a missing file", async () => {
    expect((await ask("houses", "b.webp")).status).toBe(404);
  });
  it("never asks the bucket for a malformed name", async () => {
    for (const [a, b] of [
      ["houses", "../secret.webp"],
      ["..", "a.webp"],
      ["houses", "a.json"],
      ["houses", "a.webp.txt"],
    ] as const)
      expect((await ask(a, b)).status).toBe(404);
    expect(get).not.toHaveBeenCalled();
  });
});
