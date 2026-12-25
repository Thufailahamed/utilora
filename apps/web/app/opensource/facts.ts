/** Plain-language reference facts for repository pages. */

type License = {
  name: string;
  kind: "Permissive" | "Weak copyleft" | "Copyleft" | "Public domain";
  note: string;
};
const permissive = "Use, change and sell it. Keep the copyright notice.";
const strong =
  "Use and change it. If you distribute it, share your source under the same license.";
const weak =
  "Use it inside larger work. Changes to the licensed files stay under the same license.";
const free = "No conditions. No attribution needed.";
const licenses: Record<string, License> = {
  MIT: { name: "MIT License", kind: "Permissive", note: permissive },
  "Apache-2.0": {
    name: "Apache License 2.0",
    kind: "Permissive",
    note: "Use, change and sell it. Keep notices and state your changes. Includes a patent grant.",
  },
  "BSD-2-Clause": {
    name: "BSD 2-Clause",
    kind: "Permissive",
    note: permissive,
  },
  "BSD-3-Clause": {
    name: "BSD 3-Clause",
    kind: "Permissive",
    note: permissive + " Do not use contributor names to promote your product.",
  },
  ISC: { name: "ISC License", kind: "Permissive", note: permissive },
  Zlib: {
    name: "zlib License",
    kind: "Permissive",
    note: "Use, change and sell it. Mark altered versions and keep the notice in source.",
  },
  "BSL-1.0": {
    name: "Boost Software License 1.0",
    kind: "Permissive",
    note: "Use, change and sell it. Keep the notice in source copies.",
  },
  "GPL-2.0": { name: "GNU GPL v2", kind: "Copyleft", note: strong },
  "GPL-3.0": {
    name: "GNU GPL v3",
    kind: "Copyleft",
    note: strong + " Includes a patent grant.",
  },
  "AGPL-3.0": {
    name: "GNU AGPL v3",
    kind: "Copyleft",
    note: strong + " Running a changed version over a network counts too.",
  },
  "LGPL-2.1": { name: "GNU LGPL v2.1", kind: "Weak copyleft", note: weak },
  "LGPL-3.0": { name: "GNU LGPL v3", kind: "Weak copyleft", note: weak },
  "MPL-2.0": {
    name: "Mozilla Public License 2.0",
    kind: "Weak copyleft",
    note: weak,
  },
  "EPL-2.0": {
    name: "Eclipse Public License 2.0",
    kind: "Weak copyleft",
    note: weak,
  },
  Unlicense: { name: "The Unlicense", kind: "Public domain", note: free },
  "CC0-1.0": { name: "CC0 1.0", kind: "Public domain", note: free },
  "0BSD": { name: "BSD Zero Clause", kind: "Permissive", note: free },
};
export const licenseFacts = (id: string) => licenses[id];

type Starter = {
  manifest: string;
  tool: string;
  site: string;
  steps: string[];
};
const node: Starter = {
  manifest: "package.json",
  tool: "Node.js",
  site: "https://nodejs.org/en/download",
  steps: ["npm install", "npm run"],
};
const jvm: Starter = {
  manifest: "build.gradle or pom.xml",
  tool: "a JDK",
  site: "https://adoptium.net/",
  steps: ["./gradlew build", "./gradlew tasks"],
};
const native: Starter = {
  manifest: "CMakeLists.txt or a Makefile",
  tool: "a compiler and CMake",
  site: "https://cmake.org/download/",
  steps: ["cmake -B build", "cmake --build build"],
};
const starters: Record<string, Starter> = {
  TypeScript: node,
  JavaScript: node,
  Vue: node,
  Svelte: node,
  Java: jvm,
  Kotlin: jvm,
  C: native,
  "C++": native,
  Python: {
    manifest: "pyproject.toml or requirements.txt",
    tool: "Python",
    site: "https://www.python.org/downloads/",
    steps: ["python -m venv .venv", "python -m pip install ."],
  },
  Rust: {
    manifest: "Cargo.toml",
    tool: "Rust",
    site: "https://www.rust-lang.org/tools/install",
    steps: ["cargo build --release", "cargo run"],
  },
  Go: {
    manifest: "go.mod",
    tool: "Go",
    site: "https://go.dev/doc/install",
    steps: ["go build ./...", "go test ./..."],
  },
  "C#": {
    manifest: "a .sln or .csproj file",
    tool: "the .NET SDK",
    site: "https://dotnet.microsoft.com/download",
    steps: ["dotnet restore", "dotnet build"],
  },
  Swift: {
    manifest: "Package.swift or an .xcodeproj",
    tool: "Swift or Xcode",
    site: "https://www.swift.org/install/",
    steps: ["swift build", "swift run"],
  },
  Dart: {
    manifest: "pubspec.yaml",
    tool: "Flutter",
    site: "https://docs.flutter.dev/get-started/install",
    steps: ["flutter pub get", "flutter run"],
  },
  PHP: {
    manifest: "composer.json",
    tool: "PHP and Composer",
    site: "https://getcomposer.org/download/",
    steps: ["composer install"],
  },
  Ruby: {
    manifest: "Gemfile",
    tool: "Ruby",
    site: "https://www.ruby-lang.org/en/downloads/",
    steps: ["bundle install"],
  },
};
export const starter = (language: string): Starter | undefined =>
  Object.hasOwn(starters, language) ? starters[language] : undefined;

export const compact = (n: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
export const full = (n: number) => n.toLocaleString("en-US");
export const day = (value: string | number) =>
  new Date(value).toISOString().slice(0, 10);

/** Whole days between two moments, never below one. */
export const daysBetween = (from: string, to: number) =>
  Math.max(1, Math.round((to - Date.parse(from)) / 86400000));
export function span(days: number) {
  const [n, unit] =
    days < 60
      ? [days, "day"]
      : days < 730
        ? [Math.round(days / 30.4), "month"]
        : [Math.floor(days / 365.25), "year"];
  return n + " " + unit + (n === 1 ? "" : "s");
}
export const topicName = (slug: string) =>
  ({
    llm: "LLMs",
    cli: "Command line",
    "ai-agent": "AI agents",
    "mcp-server": "MCP servers",
    devops: "DevOps",
    ios: "iOS",
    "3d": "3D",
    "self-hosted": "Self-hosted",
    "open-source-alternatives": "Alternatives",
  })[slug] ?? slug[0]!.toUpperCase() + slug.slice(1).replaceAll("-", " ");

const TOOLS: [pattern: RegExp, name: string, site: string][] = [
  [/^(npm|npx|node)$/, "Node.js", "https://nodejs.org/en/download"],
  [/^pnpm$/, "pnpm", "https://pnpm.io/installation"],
  [/^yarn$/, "Yarn", "https://yarnpkg.com/getting-started/install"],
  [/^bunx?$/, "Bun", "https://bun.sh/docs/installation"],
  [
    /^deno$/,
    "Deno",
    "https://docs.deno.com/runtime/getting_started/installation/",
  ],
  [/^(pip3?|python3?|pipx)$/, "Python", "https://www.python.org/downloads/"],
  [/^uvx?$/, "uv", "https://docs.astral.sh/uv/getting-started/installation/"],
  [/^poetry$/, "Poetry", "https://python-poetry.org/docs/#installation"],
  [
    /^(conda|mamba)$/,
    "Conda",
    "https://docs.conda.io/projects/conda/en/stable/user-guide/install/index.html",
  ],
  [/^(cargo|rustup)$/, "Rust", "https://www.rust-lang.org/tools/install"],
  [/^go$/, "Go", "https://go.dev/doc/install"],
  [
    /^docker(-compose)?$/,
    "Docker",
    "https://docs.docker.com/get-started/get-docker/",
  ],
  [/^git$/, "Git", "https://git-scm.com/downloads"],
  [/^brew$/, "Homebrew", "https://brew.sh/"],
  [/^dotnet$/, ".NET SDK", "https://dotnet.microsoft.com/download"],
  [
    /^(flutter|dart)$/,
    "Flutter",
    "https://docs.flutter.dev/get-started/install",
  ],
  [/^(\.\/)?(gradlew?|mvnw?)$/, "JDK", "https://adoptium.net/"],
  [/^composer$/, "Composer", "https://getcomposer.org/download/"],
  [/^(gem|bundle|rails)$/, "Ruby", "https://www.ruby-lang.org/en/downloads/"],
  [/^cmake$/, "CMake", "https://cmake.org/download/"],
  [/^kubectl$/, "kubectl", "https://kubernetes.io/docs/tasks/tools/"],
  [/^helm$/, "Helm", "https://helm.sh/docs/intro/install/"],
];
/** The programs a list of commands calls, in order of first use. */
export function toolsIn(commands: string[]) {
  const found = new Map<string, string>();
  for (const part of commands.flatMap((x) => x.split("&&"))) {
    const word = part
      .trim()
      .replace(/^sudo /, "")
      .split(/\s/)[0]!;
    const hit = TOOLS.find(([pattern]) => pattern.test(word));
    if (hit) found.set(hit[1], hit[2]);
  }
  return [...found];
}
