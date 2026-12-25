// Captures short, cited setup commands from public project READMEs.
// Reads inert text only: nothing is cloned, executed or mirrored.
// Usage: node scripts/capture-opensource-setup.mjs /private/cache [--offline] [--limit=N]
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
const run = promisify(execFile);

const SECTION =
  /\b(install|installation|installing|set ?up|getting started|get started|quick ?start|usage|run|running|build|building|docker|compose|deploy|deployment|develop|development|local|from source)\b|安装|部署|启动|快速开始|使用/i;
const SHELL =
  /^(|ba?sh|zsh|sh|shell|console|terminal|shell-session|text|cmd)$/i;
const TOOLS =
  "npm npx pnpm yarn bun bunx deno pip pip3 pipx uv uvx python python3 poetry conda mamba cargo rustup go docker docker-compose podman git brew port scoop choco winget apt apt-get dnf yum pacman apk snap flatpak nix make cmake ninja meson bazel ./gradlew gradle mvn ./mvnw dotnet flutter dart gem bundle rails composer php swift pod xcodebuild helm kubectl kind minikube cd cp mkdir node just task mix stack cabal opam luarocks code claude gemini codex".split(
    " ",
  );

/** Accepts one plain command from a known tool. Rejects substitution, pipes, redirects and secrets. */
export function safeCommand(line) {
  const text = line.trim().replace(/^(?:[$%>]|PS>)\s+/, "");
  const command = text.replace(/\s+#\s.*$/, "").trim();
  if (command.length < 5 || command.length > 160) return;
  if (/[`|;<>\\]|\$\(|(?<!&)&(?!&)|[^\x20-\x7e]/.test(command)) return;
  if (/(token|secret|password|api[_-]?key)\s*=\s*\S/i.test(command)) return;
  for (const part of command.split("&&")) {
    const words = part.trim().split(/\s+/);
    if (words[0] === "sudo") words.shift();
    if (!TOOLS.includes(words[0])) return;
    if (words.length < 2 && !["make", "yarn"].includes(words[0])) return;
  }
  return command;
}

const plain = (text) =>
  text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/\{#[^}]*\}/g, "")
    .replace(/&[a-z]+;|&#\d+;/gi, " ")
    .replace(/:[a-z_\d]+:/g, "")
    .replace(/[*_`]/g, "")
    .replace(/[^\p{L}\p{N}\p{P} +]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 70);

/**
 * Finds shell commands under setup headings, with one-based source lines.
 * `partial` marks a block with lines that were left out.
 */
export function parseReadme(source) {
  const sections = [];
  const topics = [];
  const seen = new Set();
  const stack = [];
  let current = { title: "", steps: [] };
  let open = false;
  let fence;
  let joined = "";
  let start = 0;
  const close = () => {
    if (current.steps.length) sections.push(current);
  };
  source.split(/\r?\n/).forEach((line, index) => {
    const mark = line.match(/^\s*(```+|~~~+)\s*([\w-]*)/);
    if (mark) {
      joined = "";
      fence = fence
        ? mark[1].startsWith(fence.mark) && !mark[2]
          ? undefined
          : fence
        : { mark: mark[1], shell: SHELL.test(mark[2]) };
      return;
    }
    if (!fence) {
      const heading =
        line.match(/^(#{1,4})\s+(.+?)\s*#*$/) ??
        line
          .match(/^\s*<h([1-4])[^>]*>(.+?)<\/h\1>\s*$/i)
          ?.map((x, i) => (i === 1 ? "#".repeat(Number(x)) : x));
      if (!heading) return;
      const depth = heading[1].length;
      const title = plain(heading[2]);
      close();
      stack.length = Math.min(stack.length, depth);
      stack[depth] = title;
      const parent = stack
        .slice(2, depth)
        .filter((x) => x && SECTION.test(x))
        .at(-1);
      open = SECTION.test(title) || !!parent;
      current = {
        title: parent && title ? parent + " · " + title : title,
        steps: [],
      };
      if (depth === 2 && title && topics.length < 12)
        topics.push([title, index + 1]);
      return;
    }
    if (!fence.shell || !open) return;
    if (!joined) start = index + 1;
    joined += line.trim();
    if (joined.endsWith("\\") && joined.length < 400) {
      joined = joined.slice(0, -1).trimEnd() + " ";
      return;
    }
    const text = joined;
    joined = "";
    if (!text || text.startsWith("#")) return;
    const command = safeCommand(text);
    if (seen.has(command)) return;
    if (!command || current.steps.length >= 6) {
      current.partial = true;
      return;
    }
    seen.add(command);
    current.steps.push([command, start]);
  });
  close();
  return { sections: sections.slice(0, 5), topics };
}

const MANIFESTS = {
  TypeScript: "package.json",
  JavaScript: "package.json",
  Vue: "package.json",
  Svelte: "package.json",
  Python: "pyproject.toml",
  Rust: "Cargo.toml",
  Go: "go.mod",
};
export function parseManifest(name, text) {
  const needs = [];
  const clean = (value) =>
    /^[\w .<>=^~|*,+-]{1,40}$/.test(value ?? "") ? value : undefined;
  if (name === "package.json") {
    try {
      const data = JSON.parse(text);
      if (clean(data.engines?.node)) needs.push(["Node.js", data.engines.node]);
      const manager = String(data.packageManager ?? "").match(
        /^(npm|pnpm|yarn|bun)@([\d.]+)/,
      );
      if (manager) needs.push([manager[1], manager[2]]);
    } catch {
      return [];
    }
  } else {
    const rule = {
      "pyproject.toml": ["Python", /^requires-python\s*=\s*["']([^"']+)["']/m],
      "Cargo.toml": ["Rust", /^rust-version\s*=\s*["']([^"']+)["']/m],
      "go.mod": ["Go", /^go\s+([\d.]+)/m],
    }[name];
    const value = clean(text.match(rule[1])?.[1]);
    if (value) needs.push([rule[0], value]);
  }
  return needs;
}

async function text(url) {
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, {
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
      if (res.status === 404) return null;
      if (res.ok) return (await res.text()).slice(0, 400_000);
    } catch {
      // Retried below.
    }
    await new Promise((done) => setTimeout(done, 1500 * 2 ** i));
  }
  throw Error("Unavailable " + url);
}

async function capture(repo) {
  const { stdout } = await run(
    "git",
    ["ls-remote", "https://github.com/" + repo.name + ".git", "HEAD"],
    { timeout: 30000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } },
  );
  const sha = stdout.slice(0, 40);
  if (!/^[a-f\d]{40}$/.test(sha)) throw Error("No commit");
  const raw =
    "https://raw.githubusercontent.com/" + repo.name + "/" + sha + "/";
  const files = {};
  for (const name of [
    "README.md",
    "readme.md",
    "Readme.md",
    "README.MD",
    "docs/README.md",
    ".github/README.md",
  ]) {
    const body = await text(raw + name);
    if (body === null) continue;
    files.readme = [name, body];
    break;
  }
  const manifest = MANIFESTS[repo.language];
  if (manifest) {
    const body = await text(raw + manifest);
    if (body !== null) files.manifest = [manifest, body];
  }
  return { sha, ...files };
}

async function main() {
  const dir = process.argv[2];
  if (!dir || dir.startsWith("--"))
    throw Error("Pass a private cache directory");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const base = "packages/tool-registry/opensource/";
  const limit =
    Number(process.argv.find((a) => a.startsWith("--limit="))?.slice(8)) ||
    Infinity;
  const repos = JSON.parse(readFileSync(base + "catalog.json", "utf8")).slice(
    0,
    limit,
  );
  const out = {};
  let failed = 0;
  const queue = [...repos];
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      for (let repo; (repo = queue.shift());) {
        const file = dir + "/" + repo.id + ".json";
        let data;
        try {
          if (existsSync(file)) data = JSON.parse(readFileSync(file, "utf8"));
          else if (process.argv.includes("--offline")) continue;
          else {
            data = await capture(repo);
            writeFileSync(file, JSON.stringify(data), { mode: 0o600 });
          }
        } catch {
          failed++;
          continue;
        }
        if (!data.readme) continue;
        const parsed = parseReadme(data.readme[1]);
        const needs = data.manifest ? parseManifest(...data.manifest) : [];
        out[repo.name] = {
          sha: data.sha,
          readme: data.readme[0],
          ...parsed,
          ...(needs.length ? { needs, manifest: data.manifest[0] } : {}),
        };
      }
    }),
  );
  const sorted = Object.fromEntries(
    repos.filter((r) => out[r.name]).map((r) => [r.name, out[r.name]]),
  );
  writeFileSync(
    base + "setup.json",
    JSON.stringify({
      at: new Date().toISOString().slice(0, 10),
      repos: sorted,
    }) + "\n",
  );
  const rows = Object.values(sorted);
  console.log(
    rows.length,
    "READMEs,",
    rows.filter((r) => r.sections.length).length,
    "with commands,",
    rows.filter((r) => r.needs).length,
    "with requirements,",
    failed,
    "failed",
  );
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
