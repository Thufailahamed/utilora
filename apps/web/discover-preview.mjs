// Private review server. The capture directory is outside public/ and ignored by git.
import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import next from "next";

const directory = new URL("./.discover-homepages/", import.meta.url);
const catalog = JSON.parse(
  await readFile(
    new URL(
      "../../packages/tool-registry/discover/catalog.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const slugs = catalog.map((site) => site.slug);
const host = "127.0.0.1";
const port = 5491;
const app = next({
  dir: fileURLToPath(new URL("./", import.meta.url)),
  dev: process.argv.includes("--dev"),
  hostname: host,
  port,
});
await app.prepare();
const handle = app.getRequestHandler();
createServer(async (req, res) => {
  if (req.headers.host !== host + ":" + port) {
    res.writeHead(403).end();
    return;
  }
  if (!req.url.startsWith("/discover/homepages/")) return handle(req, res);
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  if (req.url === "/discover/homepages/index.json") {
    res.setHeader("Content-Type", "application/json");
    const files = new Set(await readdir(directory).catch(() => []));
    return res.end(
      JSON.stringify(slugs.filter((slug) => files.has(slug + ".webp"))),
    );
  }
  const slug = req.url.slice("/discover/homepages/".length, -5);
  if (!req.url.endsWith(".webp") || !slugs.includes(slug))
    return res.writeHead(404).end();
  try {
    const image = await readFile(new URL(slug + ".webp", directory));
    res.setHeader("Content-Type", "image/webp");
    res.end(image);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, host, () =>
  console.log("Discover review at http://" + host + ":" + port + "/discover"),
);
