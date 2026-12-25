// Read documentation as inert text. Only editor-authored commands may be checked.
import { repos, guide } from "../packages/tool-registry/opensource/index.ts";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { format } from "prettier";
import { createHash } from "node:crypto";
import { join } from "node:path";
async function record(file, json) {
  const content = await format(json, { parser: "json", filepath: file });
  if (process.argv.includes("--check")) {
    if (readFileSync(file, "utf8") !== content)
      throw Error("Evidence differs from " + file);
  } else writeFileSync(file, content);
}
const dir = process.argv[2];
if (!dir) throw Error("Provide a private cache directory");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const evidence = [];
const pins = JSON.parse(
  readFileSync("docs/opensource-release-refs.json", "utf8"),
);
const editorial = JSON.parse(
  readFileSync("packages/tool-registry/opensource/python-guides.json", "utf8"),
);
if (
  Object.keys(editorial).length !== Object.keys(pins).length ||
  Object.keys(editorial).some(
    (name) =>
      !repos.some((r) => r.name === name && guide(r)?.release && pins[name]),
  )
)
  throw Error("Missing project or stale release pin");
for (const r of repos.filter(guide)) {
  const g = guide(r);
  const docs = [];
  for (const url of g.sources) {
    const key = createHash("sha256").update(url).digest("hex");
    const file = join(dir, key);
    if (!existsSync(file)) {
      const raw = url
        .replace("https://github.com/", "https://raw.githubusercontent.com/")
        .replace("/blob/", "/");
      if (
        !["https://raw.githubusercontent.com", "https://pypi.org"].includes(
          new URL(raw).origin,
        )
      )
        throw Error("Invalid origin");
      const res = await fetch(raw, {
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw Error("Document unavailable " + res.status);
      const chunks = [];
      let bytes = 0;
      for await (const chunk of res.body) {
        bytes += chunk.length;
        if (bytes > 1000000) throw Error("Document exceeds budget");
        chunks.push(chunk);
      }
      writeFileSync(file, Buffer.concat(chunks), { mode: 0o600 });
    }
    const doc = readFileSync(file, "utf8");
    if (Buffer.byteLength(doc) > 1000000)
      throw Error("Cached document exceeds budget");
    docs.push({
      url,
      doc,
      hash: createHash("sha256").update(doc).digest("hex"),
    });
  }
  const release = g.release;
  const metadata = docs.find((d) => d.url.startsWith("https://pypi.org/"));
  const data = metadata && JSON.parse(metadata.doc);
  const info = data?.info;
  if (release) {
    const pin = pins[r.name];
    const tag = pin.ref.replace(/\^\{\}$/, "");
    const matchesTag = [
      "refs/tags/" + release.version,
      "refs/tags/v" + release.version,
    ].includes(tag);
    if (
      pin.sha !== g.sha ||
      pin.readme !== r.details.readme ||
      matchesTag !== release.tagged
    )
      throw Error("Release ref mismatch for " + r.name);
    const repoURL = "https://github.com/" + r.name.toLowerCase();
    const links = [info.home_page, ...Object.values(info.project_urls ?? {})];
    // The previous LLaMA-Factory URL redirects to LlamaFactory. The other two
    // publishers cite the GitHub repository in their release description.
    if (
      r.name === "hiyouga/LlamaFactory" &&
      links.includes("https://github.com/hiyouga/LLaMA-Factory")
    )
      links.push(repoURL);
    if (
      ["nerfstudio-project/nerfstudio", "lucidrains/vit-pytorch"].includes(
        r.name,
      ) &&
      (info.description.includes(repoURL + "/") ||
        info.description.includes(repoURL + "#"))
    )
      links.push(repoURL);
    const deps = (info.requires_dist ?? [])
      .filter(
        (x) => !x.toLowerCase().includes("extra ==") && !x.includes(" @ "),
      )
      .slice(0, 5);
    if (
      info.name !== release.name ||
      info.version !== release.version ||
      !links.some(
        (link) =>
          link &&
          (link.toLowerCase().replace(/\.git$/, "") + "/").startsWith(
            repoURL + "/",
          ),
      ) ||
      (info.requires_python ?? "") !== release.runtime ||
      !data.urls.some((file) => !file.yanked) ||
      (release.extra && !info.provides_extra?.includes(release.extra)) ||
      JSON.stringify(deps) !== JSON.stringify(release.dependencies)
    )
      throw Error("Publisher mismatch for " + r.name);
  }
  const lineNumber = (text, cmd) =>
    text.split(/\r?\n/).findIndex(
      (line) =>
        line
          .trim()
          .replace(/^(\$ |>>> )/, "")
          .replace(/\s+#.*$/, "")
          .trim() === cmd || line.includes("\u0060" + cmd + "\u0060"),
    ) + 1;
  const steps = g.steps.map(([, cmd], index) => {
    if (release && index < 2) {
      const pkg = info.name + (release.extra ? "[" + release.extra + "]" : "");
      const expected =
        index === 0
          ? 'python -m pip install "' + pkg + "==" + info.version + '"'
          : "python -m pip show " + info.name;
      if (cmd !== expected) throw Error("Invalid package step for " + r.name);
      return {
        step: index + 1,
        source: metadata.url,
        kind: "publisher-metadata",
        syntax:
          "https://pip.pypa.io/en/stable/cli/" +
          (index ? "pip_show" : "pip_install") +
          "/",
      };
    }
    const match = docs.find((d) => d !== metadata && lineNumber(d.doc, cmd));
    if (!match)
      throw Error(
        "Missing command evidence for " + r.name + " step " + (index + 1),
      );
    const line = lineNumber(match.doc, cmd);
    if (release && !release.tagged) {
      const releaseLine = lineNumber(info.description, cmd);
      if (!releaseLine) throw Error("Missing release example for " + r.name);
      return {
        step: index + 1,
        kind: "project-example",
        source: match.url,
        line,
        releaseLine,
      };
    }
    return {
      step: index + 1,
      kind: "project-example",
      source: match.url,
      line,
    };
  });
  if (
    g.python &&
    !docs.some(
      (d) =>
        d.url.endsWith("/pyproject.toml") &&
        d.doc.includes('requires-python = ">=3.' + g.python + '"'),
    )
  )
    throw Error("Runtime mismatch for " + r.name);
  evidence.push({
    name: r.name,
    sha: g.sha,
    version: g.version,
    steps,
    documents: docs.map(({ url, hash }) => ({ url, hash })),
    tested: false,
  });
}
await record(
  "docs/opensource-guide-evidence.json",
  JSON.stringify(evidence, null, 2) + "\n",
);
console.log(
  evidence.length,
  "guides",
  evidence.flatMap((r) => r.steps).length,
  "verified steps including release-derived pip commands",
);
// Compact line references only. Never ship upstream prose to browsers.
await record(
  "packages/tool-registry/opensource/example-lines.json",
  JSON.stringify(
    Object.fromEntries(
      evidence.map((e) => [
        e.name,
        [
          e.sha,
          e.steps.map((s) =>
            s.line
              ? [e.documents.findIndex((d) => d.url === s.source), s.line]
              : null,
          ),
        ],
      ]),
    ),
    null,
    2,
  ) + "\n",
);
