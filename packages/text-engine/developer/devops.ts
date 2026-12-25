/** Group I: DevOps and configuration capabilities. */
import {
  ok,
  optionalNumber,
  optionalString,
  parseJson,
  parseYaml,
  requireString,
  stringifyYaml,
  table,
} from "./core.ts";
import type { DeveloperInput, DeveloperOutput } from "./types.ts";

function safeImage(value: string): string {
  if (
    !/^[a-z0-9][a-z0-9._/-]*(?::[A-Za-z0-9._-]+)?(?:@sha256:[a-f0-9]{64})?$/i.test(
      value,
    )
  )
    throw new Error(`Invalid container image reference “${value}”.`);
  return value;
}
function safeName(value: string): string {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value))
    throw new Error(
      `Invalid name “${value}”. Use lowercase letters, digits and hyphens.`,
    );
  return value;
}

export function dockerfileBuilder(input: DeveloperInput): DeveloperOutput {
  const base = safeImage(optionalString(input, "base", "node:22-alpine"));
  const workdir = optionalString(input, "workdir", "/app");
  if (!workdir.startsWith("/"))
    throw new Error("Workdir must be an absolute path.");
  const install = optionalString(
    input,
    "install",
    "pnpm install --frozen-lockfile",
  );
  const build = optionalString(input, "build", "pnpm build");
  const start = optionalString(input, "start", "pnpm start");
  const port = optionalNumber(input, "port", 3000, 1, 65535);
  const multiStage = optionalString(input, "multiStage", "yes") === "yes";
  const lines = multiStage
    ? [
        `# syntax=docker/dockerfile:1`,
        `FROM ${base} AS deps`,
        `WORKDIR ${workdir}`,
        `COPY package.json pnpm-lock.yaml* ./`,
        `RUN ${install}`,
        ``,
        `FROM ${base} AS builder`,
        `WORKDIR ${workdir}`,
        `COPY --from=deps ${workdir}/node_modules ./node_modules`,
        `COPY . .`,
        `RUN ${build}`,
        ``,
        `FROM ${base} AS runner`,
        `WORKDIR ${workdir}`,
        `ENV NODE_ENV=production`,
        `COPY --from=builder ${workdir} .`,
        `EXPOSE ${port}`,
        `CMD ["sh", "-c", ${JSON.stringify(start)}]`,
      ]
    : [
        `FROM ${base}`,
        `WORKDIR ${workdir}`,
        `COPY . .`,
        `RUN ${install}`,
        `RUN ${build}`,
        `EXPOSE ${port}`,
        `CMD ["sh", "-c", ${JSON.stringify(start)}]`,
      ];
  return ok(
    lines.join("\n"),
    "dockerfile",
    { stages: multiStage ? 3 : 1, port },
    {
      warnings: [
        "The generated file does not deploy anything. Review base-image provenance, user permissions and secrets before building.",
      ],
    },
  );
}

export async function composeBuilder(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const project = safeName(optionalString(input, "project", "utilora-app"));
  const servicesText = optionalString(
    input,
    "services",
    "web=nginx:alpine:8080\ndb=postgres:16:5432",
  );
  const services: Record<string, unknown> = {};
  for (const line of servicesText.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const separator = line.indexOf("=");
    if (separator <= 0)
      throw new Error(`Invalid service line “${line}”. Use name=image:port.`);
    const name = line.slice(0, separator).trim();
    const imageAndPort = line.slice(separator + 1).trim();
    const portMatch = /^(.*?)(?::(\d{1,5}))?$/.exec(imageAndPort);
    const image = portMatch?.[1] ?? imageAndPort;
    const port = Number(portMatch?.[2] ?? 0);
    if (port < 0 || port > 65535)
      throw new Error("Service port must be 0–65535.");
    services[safeName(name)] = {
      image: safeImage(image),
      ...(port ? { ports: [`${port}:${port}`] } : {}),
      restart: "unless-stopped",
    };
  }
  if (Object.keys(services).length === 0)
    throw new Error("Add at least one service.");
  const data = { name: project, services };
  const output = await stringifyYaml(data);
  return ok(
    output,
    "yaml",
    { services: Object.keys(services).length },
    {
      warnings: [
        "This is a local template only. It does not deploy, pull images or provision infrastructure.",
      ],
    },
  );
}

export async function kubernetesBuilder(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const app = safeName(optionalString(input, "app", "utilora-web"));
  const image = safeImage(optionalString(input, "image", "nginx:1.27-alpine"));
  const replicas = optionalNumber(input, "replicas", 2, 1, 100);
  const port = optionalNumber(input, "port", 8080, 1, 65535);
  const namespace = safeName(optionalString(input, "namespace", "default"));
  const deployment = {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: { name: app, namespace, labels: { app } },
    spec: {
      replicas,
      selector: { matchLabels: { app } },
      template: {
        metadata: { labels: { app } },
        spec: {
          containers: [
            {
              name: app,
              image,
              ports: [{ containerPort: port }],
              resources: {
                requests: { cpu: "100m", memory: "128Mi" },
                limits: { cpu: "500m", memory: "512Mi" },
              },
              readinessProbe: {
                httpGet: { path: "/", port },
                initialDelaySeconds: 5,
              },
            },
          ],
        },
      },
    },
  };
  const service = {
    apiVersion: "v1",
    kind: "Service",
    metadata: { name: app, namespace },
    spec: {
      selector: { app },
      ports: [{ port: 80, targetPort: port }],
      type: "ClusterIP",
    },
  };
  const output = `${await stringifyYaml(deployment)}---\n${await stringifyYaml(service)}`;
  return ok(
    output,
    "yaml",
    { replicas, port, documents: 2 },
    {
      warnings: [
        "Manifests describe desired state only. Nothing is applied to a cluster.",
      ],
    },
  );
}

const GIT_COMMANDS: Record<string, { template: string; explanation: string }> =
  {
    status: {
      template: "git status --short --branch",
      explanation: "Show the working tree and branch state.",
    },
    "switch-branch": {
      template: "git switch {branch}",
      explanation: "Switch to an existing branch safely.",
    },
    "create-branch": {
      template: "git switch -c {branch}",
      explanation: "Create and switch to a new branch.",
    },
    commit: {
      template: "git commit -m {message}",
      explanation: "Record staged changes.",
    },
    log: {
      template: "git log --oneline --decorate -n {count}",
      explanation: "Show recent commits compactly.",
    },
    diff: {
      template: "git diff {path}",
      explanation: "Show unstaged changes.",
    },
    stash: {
      template: "git stash push -m {message}",
      explanation: "Save uncommitted work temporarily.",
    },
    "cherry-pick": {
      template: "git cherry-pick {commit}",
      explanation: "Apply one commit onto the current branch.",
    },
    rebase: {
      template: "git rebase {branch}",
      explanation: "Replay commits on another base (rewrites history).",
    },
    "reset-soft": {
      template: "git reset --soft HEAD~{count}",
      explanation: "Move HEAD back while keeping changes staged.",
    },
    "find-large-files": {
      template:
        "git rev-list --objects --all | git cat-file --batch-check='%(objecttype) %(objectname) %(objectsize) %(rest)' | sort -k3 -n -r | head -{count}",
      explanation: "List the largest objects in history.",
    },
  };

export function gitBuilder(input: DeveloperInput): DeveloperOutput {
  const command = optionalString(input, "command", "status");
  const found = GIT_COMMANDS[command];
  if (!found)
    throw new Error(
      `Unknown Git command “${command}”. Choose: ${Object.keys(GIT_COMMANDS).join(", ")}.`,
    );
  const branch = optionalString(input, "branch", "feature/work").replace(
    /[^A-Za-z0-9._/-]/g,
    "-",
  );
  const message = optionalString(
    input,
    "message",
    "Describe the change",
  ).replace(/["`$\\]/g, "");
  const count = optionalNumber(input, "count", 5, 1, 100);
  const commit = optionalString(input, "commit", "HEAD~1").replace(
    /[^A-Za-z0-9._/~^-]/g,
    "",
  );
  const path = optionalString(input, "path", ".").replace(
    /[^A-Za-z0-9._/-]/g,
    "",
  );
  const commandText = found.template
    .replaceAll("{branch}", branch)
    .replaceAll("{message}", JSON.stringify(message))
    .replaceAll("{count}", String(count))
    .replaceAll("{commit}", commit)
    .replaceAll("{path}", path);
  return ok(
    `${commandText}\n\n# ${found.explanation}`,
    "bash",
    { command },
    {
      table: table(
        ["Command", "Purpose"],
        Object.entries(GIT_COMMANDS)
          .slice(0, 8)
          .map(([key, item]) => [key, item.explanation]),
      ),
      warnings: [
        "Commands run on your machine, not in Utilora. Review destructive commands before running them.",
      ],
    },
  );
}

export function envEditor(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "Env file");
  const mode = optionalString(input, "mode", "format");
  const entries: [string, string][] = [];
  for (const [index, line] of source.split(/\r?\n/).entries()) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) throw new Error(`Invalid env line ${index + 1}.`);
    let value = match[2]!.trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    )
      value = value.slice(1, -1);
    entries.push([match[1]!, value]);
  }
  if (mode === "to-json")
    return ok(JSON.stringify(Object.fromEntries(entries), null, 2), "json", {
      entries: entries.length,
    });
  if (mode === "from-json") {
    const data = parseJson(source) as Record<string, unknown>;
    const output = Object.entries(data)
      .map(([key, value]) => `${key}=${JSON.stringify(String(value))}`)
      .join("\n");
    return ok(output, "env", { entries: Object.keys(data).length });
  }
  let edited = entries;
  if (mode === "sort")
    edited = [...entries].sort(([a], [b]) => a.localeCompare(b));
  else if (mode === "dedupe") {
    const map = new Map(entries);
    edited = [...map.entries()];
  } else if (mode === "redact") {
    edited = entries.map(([key, value]) => [
      key,
      /(SECRET|TOKEN|PASSWORD|KEY|CREDENTIAL)/i.test(key)
        ? "***REDACTED***"
        : // postgres://user:password@host
          value.replace(/(:\/\/[^:@/\s]*:)[^\s]+(?=@)/g, "$1***REDACTED***"),
    ]);
  } else if (mode !== "format")
    throw new Error(
      "Mode must be format, sort, dedupe, redact, to-json or from-json.",
    );
  const duplicates = entries.length - new Set(entries.map(([key]) => key)).size;
  const output = edited
    .map(
      ([key, value]) =>
        `${key}=${/[\s#"']/.test(value) ? JSON.stringify(value) : value}`,
    )
    .join("\n");
  return ok(
    output,
    "env",
    { entries: edited.length, duplicates },
    {
      warnings: duplicates
        ? [
            `${duplicates} duplicate key(s); later values usually win in dotenv loaders.`,
          ]
        : [],
      assumptions: ["Values are shown. Use redact mode before sharing a file."],
    },
  );
}

const GITIGNORE_TEMPLATES: Record<string, string[]> = {
  node: [
    "node_modules/",
    ".next/",
    "dist/",
    "coverage/",
    "*.log",
    ".env",
    ".env.*",
  ],
  python: [
    "__pycache__/",
    "*.py[cod]",
    ".venv/",
    "dist/",
    "*.egg-info/",
    ".pytest_cache/",
  ],
  go: ["bin/", "*.test", "*.out", "vendor/"],
  rust: ["target/", "Cargo.lock"],
  java: ["target/", "*.class", ".gradle/", "build/"],
  macos: [".DS_Store", "._*"],
  windows: ["Thumbs.db", "Desktop.ini"],
  linux: ["*~", ".directory"],
  ide: [".idea/", ".vscode/", "*.swp"],
};

export function gitignoreGenerator(input: DeveloperInput): DeveloperOutput {
  const selected = optionalString(input, "stacks", "node,macos,env,ide")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const lines = new Set<string>();
  for (const stack of selected) {
    if (stack === "env") {
      lines.add(".env");
      lines.add(".env.*");
      lines.add("!.env.example");
      continue;
    }
    const template = GITIGNORE_TEMPLATES[stack];
    if (!template)
      throw new Error(
        `Unknown template “${stack}”. Choose: ${[...Object.keys(GITIGNORE_TEMPLATES), "env"].join(", ")}.`,
      );
    for (const line of template) lines.add(line);
  }
  const extra = optionalString(input, "extra", "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  for (const line of extra) lines.add(line);
  const output = [...lines].join("\n");
  return ok(output, "text", { lines: lines.size, templates: selected.length });
}

export async function githubActions(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const name = optionalString(input, "name", "CI");
  const branch = optionalString(input, "branch", "main").replace(
    /[^A-Za-z0-9._/-]/g,
    "",
  );
  const nodeVersion = optionalNumber(input, "nodeVersion", 22, 18, 30);
  const packageManager = optionalString(input, "packageManager", "pnpm");
  if (!["pnpm", "npm", "yarn"].includes(packageManager))
    throw new Error("Package manager must be pnpm, npm or yarn.");
  const install =
    packageManager === "pnpm"
      ? "pnpm install --frozen-lockfile"
      : packageManager === "npm"
        ? "npm ci"
        : "yarn install --immutable";
  const workflow = {
    name,
    on: { push: { branches: [branch] }, pull_request: { branches: [branch] } },
    permissions: { contents: "read" },
    jobs: {
      test: {
        "runs-on": "ubuntu-latest",
        steps: [
          { uses: "actions/checkout@v4" },
          ...(packageManager === "pnpm"
            ? [{ uses: "pnpm/action-setup@v4", with: { version: 10 } }]
            : []),
          {
            uses: "actions/setup-node@v4",
            with: { "node-version": nodeVersion, cache: packageManager },
          },
          { name: "Install", run: install },
          {
            name: "Typecheck",
            run:
              packageManager === "npm"
                ? "npm run typecheck --if-present"
                : `${packageManager} typecheck`,
          },
          {
            name: "Test",
            run:
              packageManager === "npm" ? "npm test" : `${packageManager} test`,
          },
          {
            name: "Build",
            run:
              packageManager === "npm"
                ? "npm run build --if-present"
                : `${packageManager} build`,
          },
        ],
      },
    },
  };
  const output = await stringifyYaml(workflow);
  return ok(
    output,
    "yaml",
    { jobs: 1, nodeVersion },
    {
      warnings: [
        "The workflow is a template. Pin actions to commit SHAs and review permissions before enabling it.",
      ],
    },
  );
}

export async function openapiValidate(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const text = requireString(input, "input", "OpenAPI document");
  const data = (
    text.trim().startsWith("{") ? parseJson(text) : await parseYaml(text)
  ) as Record<string, unknown>;
  const issues: string[] = [];
  if (!data || typeof data !== "object")
    throw new Error("OpenAPI document must be an object.");
  const openapi = String(data.openapi ?? data.swagger ?? "");
  if (!/^3\.(0|1)\.\d+$/.test(openapi) && !/^2\.0$/.test(openapi))
    issues.push("openapi must be 3.0.x, 3.1.x or swagger 2.0.");
  if (!data.info || typeof data.info !== "object")
    issues.push("info object is required.");
  else {
    if (!(data.info as Record<string, unknown>).title)
      issues.push("info.title is required.");
    if (!(data.info as Record<string, unknown>).version)
      issues.push("info.version is required.");
  }
  if (
    data.paths !== undefined &&
    (typeof data.paths !== "object" || data.paths === null)
  )
    issues.push("paths must be an object.");
  const paths = (data.paths ?? {}) as Record<string, Record<string, unknown>>;
  let operations = 0;
  for (const [path, methods] of Object.entries(paths)) {
    if (!path.startsWith("/")) issues.push(`Path “${path}” must start with /.`);
    for (const [method, operation] of Object.entries(methods ?? {})) {
      if (
        [
          "get",
          "post",
          "put",
          "patch",
          "delete",
          "head",
          "options",
          "trace",
        ].includes(method.toLowerCase())
      ) {
        operations += 1;
        if (!operation || typeof operation !== "object")
          issues.push(`${method.toUpperCase()} ${path} must be an object.`);
        else if (!("responses" in operation))
          issues.push(`${method.toUpperCase()} ${path} needs responses.`);
      }
    }
  }
  const refs = new Set<string>();
  const walk = (value: unknown, depth = 0) => {
    if (depth > 64) return;
    if (Array.isArray(value)) {
      for (const item of value) walk(item, depth + 1);
      return;
    }
    if (value && typeof value === "object")
      for (const [key, item] of Object.entries(value)) {
        if (key === "$ref" && typeof item === "string") refs.add(item);
        else walk(item, depth + 1);
      }
  };
  walk(data);
  for (const ref of refs) {
    if (!ref.startsWith("#/")) continue;
    let node: unknown = data;
    for (const segment of ref.slice(2).split("/")) {
      const key = segment.replace(/~1/g, "/").replace(/~0/g, "~");
      node =
        node && typeof node === "object"
          ? (node as Record<string, unknown>)[key]
          : undefined;
    }
    if (node === undefined) issues.push(`Unresolved local $ref: ${ref}`);
  }
  return ok(
    issues.length
      ? `Issues found:\n${issues.map((issue) => `- ${issue}`).join("\n")}`
      : "OpenAPI document passed structural validation.",
    "text",
    {
      valid: issues.length === 0,
      paths: Object.keys(paths).length,
      operations,
      refs: refs.size,
    },
    { warnings: issues },
  );
}

export async function openapiViewer(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const text = requireString(input, "input", "OpenAPI document");
  const data = (
    text.trim().startsWith("{") ? parseJson(text) : await parseYaml(text)
  ) as Record<string, unknown>;
  const info = (data.info ?? {}) as Record<string, unknown>;
  const paths = (data.paths ?? {}) as Record<
    string,
    Record<string, Record<string, unknown>>
  >;
  const rows: string[][] = [];
  for (const [path, methods] of Object.entries(paths))
    for (const [method, operation] of Object.entries(methods ?? {})) {
      if (!operation || typeof operation !== "object") continue;
      rows.push([
        method.toUpperCase(),
        path,
        String(operation.summary ?? operation.operationId ?? ""),
        Object.keys((operation.responses as object) ?? {}).join(", "),
      ]);
    }
  const output = [
    `${info.title ?? "Untitled API"} ${info.version ?? ""}`,
    String(info.description ?? ""),
    `OpenAPI ${String(data.openapi ?? data.swagger ?? "")}`,
    `Servers: ${((data.servers as { url?: string }[] | undefined) ?? []).map((server) => server.url).join(", ") || "(none)"}`,
    `Operations: ${rows.length}`,
  ].join("\n");
  return ok(
    output,
    "text",
    { operations: rows.length },
    {
      table: table(["Method", "Path", "Summary", "Responses"], rows),
    },
  );
}

const TOML_KEY = /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/;
export function tomlTool(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "TOML");
  const lines = source.split(/\r?\n/);
  const errors: string[] = [];
  const tables = new Set<string>();
  let entries = 0;
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const tableMatch =
      /^\[([^\]]+)\]$/.exec(line) ?? /^\[\[([^\]]+)\]\]$/.exec(line);
    if (tableMatch) {
      const name = tableMatch[1]!.trim();
      if (!name.split(".").every((part) => TOML_KEY.test(part)))
        errors.push(`Line ${index + 1}: invalid table name.`);
      if (tables.has(name))
        errors.push(`Line ${index + 1}: duplicate table [${name}].`);
      tables.add(name);
      continue;
    }
    const pair = /^([^=]+?)\s*=\s*(.+)$/.exec(line);
    if (!pair) {
      errors.push(`Line ${index + 1}: expected key = value.`);
      continue;
    }
    if (!TOML_KEY.test(pair[1]!.trim()))
      errors.push(`Line ${index + 1}: invalid key.`);
    const value = pair[2]!.trim();
    if (
      !/^("(?:[^"\\]|\\.)*"|'[^']*'|true|false|[-+]?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?|\[[\s\S]*\]|\d{4}-\d{2}-\d{2}(?:T[^\s]+)?)$/.test(
        value,
      )
    )
      errors.push(`Line ${index + 1}: unsupported or invalid value.`);
    entries += 1;
  }
  if (errors.length) throw new Error(`Invalid TOML:\n${errors.join("\n")}`);
  const formatted: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (formatted.at(-1) !== "") formatted.push("");
      continue;
    }
    if (trimmed.startsWith("#") || trimmed.startsWith("["))
      formatted.push(trimmed);
    else {
      const index = trimmed.indexOf("=");
      formatted.push(
        `${trimmed.slice(0, index).trim()} = ${trimmed.slice(index + 1).trim()}`,
      );
    }
  }
  const output = `${formatted
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()}\n`;
  return ok(
    output,
    "toml",
    { tables: tables.size, entries },
    {
      assumptions: [
        "This is a bounded TOML syntax checker and formatter. It validates common key/value, table, array and date forms but is not a full TOML 1.0 parser.",
      ],
    },
  );
}
