// Lowers the memory use of the website Worker. Wrangler runs this before each
// upload (see "build" in wrangler.json). It rewrites the OpenNext output only
// where the result means the same, and fails if that output has changed shape.
//
// 1. One character above U+00FF makes the engine store the whole script with
//    two bytes per character. esbuild escapes such characters in strings but
//    not in regular expressions, so they are escaped here.
// 2. The list of prebuilt pages repeats a few shapes thousands of times, and
//    the router and the server each held their own copy. It is stored once per
//    shape and both share one copy.
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { pathToFileURL } from "node:url";

const MARK = "/* utilora: shrunk */";
const WIDE = /[^\0-\xff]/;

/** Escapes characters above U+00FF in the regular expressions of a script. */
export function escapeRegexes(code, { parse, Lang }) {
  if (!WIDE.test(code)) return code;
  const patterns = parse(Lang.JavaScript, code)
    .root()
    .findAll({ rule: { kind: "regex_pattern", regex: "[^\\x00-\\x{ff}]" } });
  let out = "";
  let end = 0;
  for (const pattern of patterns) {
    const { start, end: stop } = pattern.range();
    const text = code.slice(start.index, stop.index);
    if (text !== pattern.text()) throw new Error("Regex position is wrong.");
    // An escaped character (backslash first) means the character itself.
    const safe = text.replace(/\\[^]|[^]/g, (part) =>
      WIDE.test(part)
        ? `\\u${part
            .charCodeAt(part.length - 1)
            .toString(16)
            .padStart(4, "0")}`
        : part,
    );
    out += code.slice(end, start.index) + safe;
    end = stop.index;
  }
  out += code.slice(end);
  const left = WIDE.exec(out);
  if (left)
    throw new Error(
      `A wide character is outside a regular expression: ${out.slice(Math.max(0, left.index - 60), left.index + 20)}`,
    );
  return out;
}

/** Groups the pages of a prerender manifest by the shape of their entry. */
export function packPages(manifest) {
  const shapes = new Map();
  for (const [path, { htmlSize, ...rest }] of Object.entries(manifest.routes)) {
    const usual = rest.dataRoute === `${path}.rsc`;
    if (usual) delete rest.dataRoute;
    // The cache tags of generated files end with their own path.
    const tags = rest.initialHeaders?.["x-next-cache-tags"];
    const tagged = !!tags?.endsWith(path);
    if (tagged)
      rest.initialHeaders = {
        ...rest.initialHeaders,
        "x-next-cache-tags": tags.slice(0, -path.length),
      };
    const sized = htmlSize !== undefined;
    const key = JSON.stringify([rest, usual, tagged, sized]);
    let shape = shapes.get(key);
    if (!shape) shapes.set(key, (shape = [rest, usual, tagged, [], []]));
    shape[3].push(path);
    if (sized) shape[4].push(htmlSize);
  }
  return { ...manifest, routes: [...shapes.values()] };
}

/** Undoes packPages. Runs in the Worker, so it must not use outside names. */
export function unpackPages(packed) {
  const routes = {};
  for (const [rest, usual, tagged, paths, sizes] of packed.routes)
    paths.forEach((path, i) => {
      const entry = { ...rest };
      if (usual) entry.dataRoute = `${path}.rsc`;
      if (tagged) {
        entry.initialHeaders = { ...rest.initialHeaders };
        entry.initialHeaders["x-next-cache-tags"] += path;
      }
      if (sizes.length) entry.htmlSize = sizes[i];
      routes[path] = entry;
    });
  return { ...packed, routes };
}

function replaceOnce(code, from, to) {
  const at = code.indexOf(from);
  if (at < 0 || code.indexOf(from, at + 1) >= 0)
    throw new Error(`Expected this once in the OpenNext output: ${from}`);
  return code.slice(0, at) + to + code.slice(at + from.length);
}

const SHARED = 'globalThis[Symbol.for("utilora.pages")]';

/** Lets the router build the shared page list. It loads before the server. */
export function shrinkRouter(code, manifest) {
  const start = "\nvar PrerenderManifest = ";
  const from = code.indexOf(start);
  const to = code.indexOf(";\nvar ", from + 1);
  if (from < 0 || to < 0) throw new Error("The router has no page list.");
  if (
    !isDeepStrictEqual(
      JSON.parse(code.slice(from + start.length, to)),
      manifest,
    )
  )
    throw new Error("The router's page list is not the one of this build.");
  const packed = JSON.stringify(packPages(manifest));
  if (!isDeepStrictEqual(unpackPages(JSON.parse(packed)), manifest))
    throw new Error("The packed page list differs from the original.");
  return `${code.slice(0, from + start.length)}${SHARED} ??= (${unpackPages})(JSON.parse(${JSON.stringify(packed)}))${code.slice(to)}`;
}

/** Lets the server use the page list of the router. */
export function shrinkServer(code, manifest) {
  const text = JSON.stringify(manifest);
  const start = 'if(path3.endsWith("/prerender-manifest.json"))return';
  const from = code.indexOf(start) + start.length;
  if (from < start.length) throw new Error("The server has no page list.");
  // The list is a string literal: find its end, then compare its value.
  const quote = code[from];
  let to = from + 1;
  while (code[to] !== quote) to += code[to] === "\\" ? 2 : 1;
  const value = code
    .slice(from + 1, to)
    .replace(/\\(?:u([\da-f]{4})|x([\da-f]{2})|([^a-z\d]))/gi, (_, u, x, c) =>
      c ? c : String.fromCharCode(parseInt(u ?? x, 16)),
    );
  if (value !== text)
    throw new Error("The server's page list is not the one of this build.");
  return replaceOnce(
    `${code.slice(0, from)} ${SHARED}${code.slice(to + 1)}`,
    "manifest=JSON.parse(manifest)",
    'typeof manifest=="string"&&(manifest=JSON.parse(manifest))',
  );
}

function main() {
  const web = join(import.meta.dirname, "..");
  const out = join(web, ".open-next");
  const router = join(out, "middleware/handler.mjs");
  const server = join(out, "server-functions/default/apps/web/handler.mjs");
  if (!existsSync(router) || !existsSync(server))
    throw new Error("Run `pnpm build:worker` first.");
  const { parse, Lang } = createRequire(
    realpathSync(join(web, "node_modules/@opennextjs/cloudflare/package.json")),
  )("@ast-grep/napi");
  const manifest = JSON.parse(
    readFileSync(
      join(
        out,
        "server-functions/default/apps/web/.next/prerender-manifest.json",
      ),
      "utf8",
    ),
  );
  // Work out both files before writing one, so that a failure changes nothing.
  const done = [
    [router, shrinkRouter],
    [server, shrinkServer],
  ].flatMap(([file, shrink]) => {
    const code = readFileSync(file, "utf8");
    if (code.endsWith(MARK)) return [];
    const small = escapeRegexes(shrink(code, manifest), { parse, Lang });
    return [[file, `${small}\n${MARK}`, code.length]];
  });
  for (const [file, code, before] of done) {
    writeFileSync(file, code);
    console.log(
      `${file.slice(out.length + 1)}: ${(before / 1e6).toFixed(1)} MB to ${(code.length / 1e6).toFixed(1)} MB`,
    );
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
