import { it, expect } from "vitest";
import {
  repos,
  guide,
  search,
  discover,
  growth,
  operations,
} from "../packages/tool-registry/opensource/index.ts";
import { publicName } from "../apps/api/repositories.ts";
it("keeps public identities unique and suppresses stale guides", () => {
  expect(new Set(repos.map((r) => r.id)).size).toBe(repos.length);
  expect(new Set(repos.map((r) => r.name.toLowerCase())).size).toBe(
    repos.length,
  );
  expect(repos.length).toBeGreaterThanOrEqual(1000);
  expect(repos.filter(guide).length).toBeGreaterThanOrEqual(100);
  for (const r of repos.filter(guide)) {
    const g = guide(r)!;
    expect(g.sources[0]).toContain(r.details!.sha);
    for (const url of g.sources) {
      if (
        g.release &&
        url ===
          "https://pypi.org/pypi/" +
            g.release.name +
            "/" +
            g.release.version +
            "/json"
      )
        continue;
      expect(
        url.startsWith(
          "https://github.com/" + r.name + "/blob/" + r.details!.sha + "/",
        ),
      ).toBe(true);
    }
    expect(
      guide({ ...r, details: { ...r.details!, sha: "new" } }),
    ).toBeUndefined();
  }
});
it("requires observed history and applies ranking gates", () => {
  const now = Date.now(),
    week = 7 * 86400000;
  const r = {
    ...repos[0]!,
    fork: false,
    archived: false,
    pushed: new Date(now).toISOString(),
    history: [
      { at: now - week, stars: 35, forks: 0 },
      { at: now, stars: 50, forks: 2 },
    ],
  };
  expect(growth(r, 7, now)).toMatchObject({ stars: 15, forks: 2 });
  expect(growth(r, 30, now)).toBeUndefined();
  expect(growth(r, 7, now + week)).toBeUndefined();
  expect(growth({ ...r, archived: true }, 7, now)?.score).toBe(0);
  expect(growth({ ...r, history: [r.history[1]!] }, 1, now)).toBeUndefined();
});
it("answers discovery intents and enforces bounded comparisons", () => {
  for (const query of [
    "Rust web frameworks",
    "Open-source alternatives to Photoshop",
    "Self-hosted project management software",
    "MCP servers for database management",
  ])
    expect(search({ query }).length).toBeGreaterThan(0);
  for (const op of operations)
    expect(
      discover(op, {
        name: "pallets/flask",
        names: ["pallets/flask", "psf/requests"],
      }),
    ).toBeDefined();
  expect(
    discover(operations[5], { names: ["psf/requests", "psf/requests"] }),
  ).toBeUndefined();
  for (const url of [
    "https://github.com/../x",
    "https://github.com/x/..",
    "https://github.com@evil.com/foo/bar",
    "https://github.com/x/%2e",
    "https://github.com/a/b?token=x",
  ])
    expect(publicName(url)).toBeFalsy();
});

it("reuses matching evidence and rejects stale, paid or unsourced analysis", async () => {
  const { prepareReview } =
    await import("../packages/tool-registry/opensource/enrichment.ts");
  const { readFileSync } = await import("node:fs");
  const proof = JSON.parse(
    readFileSync("docs/opensource-guide-evidence.json", "utf8"),
  )[0];
  const repo = repos.find((r) => r.name === proof.name)!;
  const first = await prepareReview(repo, proof);
  expect(
    await prepareReview(repo, proof, first, {
      version: "editorial-1",
      async analyze() {
        throw Error("cache miss");
      },
    }),
  ).toEqual(first);
  await expect(
    prepareReview(repo, { ...proof, sha: "different" }),
  ).rejects.toThrow();
  await expect(
    prepareReview(repo, proof, first, {
      version: "other",
      async analyze(facts) {
        return {
          ...facts,
          sources: ["https://example.invalid"],
          costMicros: 0,
        };
      },
    }),
  ).rejects.toThrow();
  await expect(
    prepareReview(repo, proof, first, {
      version: "other",
      async analyze(facts) {
        return { ...facts, costMicros: 5 };
      },
    }),
  ).rejects.toThrow();
});

it("binds every published workflow to publisher evidence and exact source lines", async () => {
  const { readFileSync } = await import("node:fs");
  const { prepareReview } =
    await import("../packages/tool-registry/opensource/enrichment.ts");
  const proofs = JSON.parse(
    readFileSync("docs/opensource-guide-evidence.json", "utf8"),
  );
  const rows = repos.filter(guide);
  expect(proofs).toHaveLength(rows.length);
  expect(new Set(rows.map((r) => guide(r)!.configuration)).size).toBe(
    rows.length,
  );
  for (const r of rows) {
    const g = guide(r)!;
    const proof = proofs.find((item: { name: string }) => item.name === r.name);
    expect((await prepareReview(r, proof)).status).toBe("quality_review");
    expect(g.tested).toBe(false);
    expect(g.flow.length).toBeGreaterThanOrEqual(3);
    expect(g.fix.length).toBeGreaterThan(35);
    expect(g.expect.length).toBeGreaterThan(35);
    g.steps.forEach(([, command], i) => {
      const record = proof.steps[i];
      if (g.release && i < 2) {
        expect(record.kind).toBe("publisher-metadata");
        expect(command).toContain(g.release.name);
        if (i === 0) expect(command).toContain("==" + g.release.version);
      } else {
        expect(record.kind).toBe("project-example");
        expect(record.line).toBeGreaterThan(0);
        expect(g.examples[i]).toBe(record.source + "#L" + record.line);
        if (g.release && !g.release.tagged)
          expect(record.releaseLine).toBeGreaterThan(0);
      }
    });
  }
});

it("captures only plain setup commands with their source lines", async () => {
  const { parseReadme, safeCommand, parseManifest } =
    await import("../scripts/capture-opensource-setup.mjs");
  for (const line of [
    "curl https://example.com/install.sh | sh",
    "npm install $(whoami)",
    "pip install x; rm -rf ~",
    "API_KEY=abc npm start",
    "docker run -e TOKEN=abc image",
    "git clone https://example.com/a > log",
    "rm -rf build",
  ])
    expect(safeCommand(line)).toBeUndefined();
  expect(safeCommand("$ npm install demo # latest")).toBe("npm install demo");
  const readme = [
    "# Demo",
    "```sh",
    "npm run outside",
    "```",
    "## Installation",
    "### macOS",
    "```bash",
    "$ brew install demo",
    "curl https://example.com | sh",
    "```",
    "```js",
    "npm.install()",
    "```",
  ].join("\n");
  expect(parseReadme(readme)).toEqual({
    sections: [
      {
        title: "Installation · macOS",
        steps: [["brew install demo", 8]],
        partial: true,
      },
    ],
    topics: [["Installation", 5]],
  });
  expect(parseManifest("package.json", '{"engines":{"node":">=22"}}')).toEqual([
    ["Node.js", ">=22"],
  ]);
});
it("links every captured command to its repository", async () => {
  const { setup } =
    await import("../packages/tool-registry/opensource/setup.ts");
  const { safeCommand } =
    await import("../scripts/capture-opensource-setup.mjs");
  let documented = 0;
  for (const r of repos) {
    const s = setup(r);
    if (!s) continue;
    if (s.sections.length) documented++;
    for (const { command, href } of s.sections.flatMap((x) => x.steps)) {
      expect(safeCommand(command)).toBe(command);
      expect(
        href.startsWith(
          "https://github.com/" + r.name + "/blob/" + s.sha + "/",
        ),
      ).toBe(true);
      expect(href).toMatch(/#L\d+$/);
    }
  }
  expect(documented).toBeGreaterThan(900);
});
it("saves a logo for nearly every project and matches files to the manifest", async () => {
  const { readdirSync } = await import("node:fs");
  const { images } =
    await import("../packages/tool-registry/opensource/images.ts");
  const files = (kind: string) =>
    readdirSync("apps/web/public/opensource/" + kind).sort();
  const ids = (list: typeof repos) => list.map((r) => r.id + ".webp").sort();
  const logos = repos.filter((r) => images(r.id).plate);
  const covers = repos.filter((r) => images(r.id).width);
  expect(files("logo")).toEqual(ids(logos));
  expect(files("cover")).toEqual(ids(covers));
  expect(logos.length / repos.length).toBeGreaterThan(0.94);
  expect(covers.length).toBeGreaterThan(900);
});
it("takes README pictures only from the project's own GitHub files", async () => {
  const { resolveImage, findImages } =
    await import("../scripts/capture-opensource-images.mjs");
  const raw = "https://raw.githubusercontent.com/acme/app/abc/";
  const at = (src: string) =>
    resolveImage(src, "acme/app", "abc", "docs/README.md");
  expect(at("../logo.png")).toBe(raw + "logo.png");
  expect(at("/art/a.png")).toBe(raw + "art/a.png");
  expect(at("https://github.com/acme/app/blob/main/a.png?raw=true")).toBe(
    "https://raw.githubusercontent.com/acme/app/main/a.png",
  );
  expect(at("https://github.com/other/app/blob/main/a.png")).toBeUndefined();
  expect(at("https://example.com/a.png")).toBeUndefined();
  expect(at("data:image/png;base64,AA")).toBeUndefined();
  const found = findImages(
    '<img src="logo.svg" alt="App logo">\n![CI badge](badge.png)\n## Sponsors\n![Big Co](bigco.png)\n## Demo\n![Screenshot](shot.png)',
    "acme/app",
    "abc",
    "README.md",
  );
  expect(found.map((x) => [x.url, x.logo])).toEqual([
    [raw + "logo.svg", true],
    [raw + "shot.png", false],
  ]);
});
