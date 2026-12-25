import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { app } from "../apps/api/index.ts";

let server: Server;
let origin = "";
const root = join(import.meta.dirname, "../apps/web/public");
beforeAll(async () => {
  server = createServer(async (request, response) => {
    try {
      response.end(
        await readFile(join(root, new URL(request.url!, "http://x").pathname)),
      );
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(() => server.close());
const get = async (path: string, env: object = { WEB_ORIGIN: origin }) => {
  const response = await app.request(path, {}, env as never);
  return { status: response.status, body: await response.json() };
};

it("searches and reads the library through the REST API", async () => {
  const search = await get("/api/v1/design?category=icons&q=rocket&limit=3");
  expect(search.status).toBe(200);
  expect(search.body.results).toHaveLength(3);
  const icon = await get("/api/v1/design/icons/lucide/rocket");
  expect(icon.body).toMatchObject({ license: "ISC", name: "rocket" });
  const font = await get("/api/v1/design/fonts/inter");
  expect(font.body.originals[0]).toMatch(/^https:\/\//);
});
it("answers bad input, unknown ids and missing setup clearly", async () => {
  expect((await get("/api/v1/design?category=nope")).status).toBe(400);
  expect((await get("/api/v1/design/fonts/none")).status).toBe(404);
  expect((await get("/api/v1/design/fonts/..%2f..%2fx")).status).toBe(404);
  expect((await get("/api/v1/design?category=fonts", {})).status).toBe(503);
  expect(
    (
      await get("/api/v1/design?category=fonts", {
        WEB_ORIGIN: "http://127.0.0.1:9",
      })
    ).status,
  ).toBe(503);
});
