import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { expect, it } from "vitest";

// The full registry holds every schema, example and executor. A client
// component that imports it directly sends megabytes to the browser and puts
// a second copy into the Worker, which has a size limit. import() is fine.
const root = join(import.meta.dirname, "..");
const web = join(root, "apps/web");
const registry = join(root, "packages/tool-registry/index.ts");

function resolve(from: string, spec: string): string | undefined {
  const own = /^@utilora\/([^/]+)(\/.+)?$/.exec(spec);
  if (own) {
    const dir = join(root, "packages", own[1]!);
    const { exports } = JSON.parse(
      readFileSync(join(dir, "package.json"), "utf8"),
    ) as { exports: string | Record<string, string> };
    const file =
      typeof exports === "string" ? exports : exports[`.${own[2] ?? ""}`];
    return typeof file === "string" ? join(dir, file) : undefined;
  }
  const base = spec.startsWith("@/")
    ? join(web, spec.slice(2))
    : spec.startsWith(".")
      ? join(dirname(from), spec)
      : undefined;
  return ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
    .map((end) => `${base}${end}`)
    .find((file) => base && existsSync(file) && statSync(file).isFile());
}

const known = new Map<string, string[]>();
function imports(file: string): string[] {
  let list = known.get(file);
  if (!list) {
    const text = /\.tsx?$/.test(file) ? readFileSync(file, "utf8") : "";
    list = [
      ...text.matchAll(
        /^(?:import|export)\s+(?!type\b)([^"';]*?)["']([^"']+)["']/gm,
      ),
    ]
      .filter(([, names]) => {
        const inner = /^\{([^}]*)\}\s*from\s*$/.exec(names!)?.[1];
        return !inner
          ?.split(",")
          .filter((name) => name.trim())
          .every((name) => name.trim().startsWith("type "));
      })
      .flatMap(([, , spec]) => resolve(file, spec!) ?? []);
    known.set(file, list);
  }
  return list;
}

function pathToRegistry(start: string) {
  const queue = [[start]];
  const seen = new Set([start]);
  for (const path of queue)
    for (const next of imports(path.at(-1)!)) {
      if (next === registry)
        return [...path, next].map((f) => relative(root, f)).join(" > ");
      if (!seen.has(next)) {
        seen.add(next);
        queue.push([...path, next]);
      }
    }
  return undefined;
}

it("keeps the full registry out of client components", () => {
  const clients = ["app", "components", "lib"]
    .flatMap((dir) =>
      readdirSync(join(web, dir), { recursive: true }).map((f) =>
        join(web, dir, String(f)),
      ),
    )
    .filter(
      (f) =>
        /\.tsx?$/.test(f) &&
        /^["']use client["']/m.test(readFileSync(f, "utf8").slice(0, 600)),
    );
  expect(clients.length).toBeGreaterThan(100);
  expect(clients.flatMap((f) => pathToRegistry(f) ?? [])).toEqual([]);
}, 60_000);
