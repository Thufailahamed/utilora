/** Group B: code formatting, minification and highlighting. */
import { escapeHtml, ok, optionalString, requireString } from "./core.ts";
import type { DeveloperInput, DeveloperOutput } from "./types.ts";

type PrettierParser =
  | "babel"
  | "typescript"
  | "html"
  | "css"
  | "scss"
  | "json"
  | "yaml"
  | "markdown"
  | "graphql";

async function prettierFormat(
  text: string,
  parser: PrettierParser,
  printWidth = 80,
): Promise<string> {
  const prettier = await import("prettier/standalone");
  const plugins = [];
  if (parser === "babel") {
    plugins.push((await import("prettier/plugins/babel")).default);
    plugins.push((await import("prettier/plugins/estree")).default);
  } else if (parser === "typescript") {
    plugins.push((await import("prettier/plugins/typescript")).default);
    plugins.push((await import("prettier/plugins/estree")).default);
  } else if (parser === "html") {
    plugins.push((await import("prettier/plugins/html")).default);
  } else if (parser === "css" || parser === "scss") {
    plugins.push((await import("prettier/plugins/postcss")).default);
  } else if (parser === "markdown") {
    plugins.push((await import("prettier/plugins/markdown")).default);
  } else if (parser === "yaml") {
    plugins.push((await import("prettier/plugins/yaml")).default);
  } else if (parser === "graphql") {
    plugins.push((await import("prettier/plugins/graphql")).default);
  }
  try {
    return await prettier.format(text, {
      parser,
      plugins,
      printWidth: Math.max(40, Math.min(160, printWidth)),
    });
  } catch (cause) {
    throw new Error(
      `Could not format ${parser}: ${cause instanceof Error ? cause.message : "syntax error"}`,
    );
  }
}

function formatResult(
  source: string,
  parser: PrettierParser,
): Promise<DeveloperOutput> {
  return prettierFormat(source, parser).then((output) =>
    ok(output, parser, {
      inputBytes: new TextEncoder().encode(source).length,
      outputBytes: new TextEncoder().encode(output).length,
    }),
  );
}

export function jsFormat(input: DeveloperInput) {
  return formatResult(requireString(input, "input", "JavaScript"), "babel");
}
export function tsFormat(input: DeveloperInput) {
  return formatResult(
    requireString(input, "input", "TypeScript"),
    "typescript",
  );
}
export function htmlFormat(input: DeveloperInput) {
  return formatResult(requireString(input, "input", "HTML"), "html");
}
export function cssFormat(input: DeveloperInput) {
  return formatResult(requireString(input, "input", "CSS"), "css");
}
export function scssFormat(input: DeveloperInput) {
  return formatResult(requireString(input, "input", "SCSS"), "scss");
}
export function xmlFormat(input: DeveloperInput) {
  const text = requireString(input, "input", "XML");
  // Safe structural formatting using the bounded XML reader.
  const { parseXml } = requireCore();
  const node = parseXml(text);
  const render = (item: ReturnType<typeof parseXml>, depth = 0): string => {
    const indent = "  ".repeat(depth);
    if (item.type === "text") return `${indent}${item.value.trim()}`;
    const attributes = Object.entries(item.attributes)
      .map(([key, value]) => ` ${key}="${escapeHtml(value)}"`)
      .join("");
    const children = item.children.filter(
      (child) => child.type === "element" || child.value.trim(),
    );
    if (children.length === 0) return `${indent}<${item.name}${attributes}/>`;
    return [
      `${indent}<${item.name}${attributes}>`,
      ...children.map((child) => render(child, depth + 1)),
      `${indent}</${item.name}>`,
    ].join("\n");
  };
  return ok(render(node), "xml", {});
}
function requireCore() {
  // Kept as a function so the XML formatter shares the same parser module.
  return { parseXml: (text: string) => xmlParse(text) };
}
import { parseXml as xmlParse } from "./core.ts";
export function yamlFormat(input: DeveloperInput) {
  return formatResult(requireString(input, "input", "YAML"), "yaml");
}
export function markdownFormat(input: DeveloperInput) {
  return formatResult(requireString(input, "input", "Markdown"), "markdown");
}
export function graphqlFormat(input: DeveloperInput) {
  return formatResult(requireString(input, "input", "GraphQL"), "graphql");
}

const SQL_KEYWORDS = new Set([
  "select",
  "from",
  "where",
  "join",
  "left",
  "right",
  "inner",
  "outer",
  "full",
  "on",
  "group",
  "by",
  "order",
  "having",
  "limit",
  "offset",
  "union",
  "all",
  "insert",
  "into",
  "values",
  "update",
  "set",
  "delete",
  "create",
  "table",
  "alter",
  "drop",
  "with",
  "as",
  "and",
  "or",
  "case",
  "when",
  "then",
  "else",
  "end",
  "asc",
  "desc",
  "distinct",
  "returning",
  "primary",
  "key",
  "foreign",
  "references",
  "not",
  "null",
  "default",
  "index",
  "constraint",
  "unique",
]);

export function sqlFormat(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "SQL");
  if (source.length > 200_000) throw new Error("SQL is too long.");
  const keywords = [...SQL_KEYWORDS]
    .sort((a, b) => b.length - a.length)
    .join("|");
  const keywordPattern = new RegExp(`\\b(${keywords})\\b`, "gi");
  let output = "";
  let depth = 0;
  let inString: string | null = null;
  let line = "";
  const flush = () => {
    const trimmed = line.replace(/\s+/g, " ").trim();
    if (trimmed) output += `${"  ".repeat(depth)}${trimmed}\n`;
    line = "";
  };
  const tokens =
    source.match(
      /'(?:''|[^'])*'|"(?:[^"]|"")*"|`[^`]*`|\/\*[\s\S]*?\*\/|--[^\n]*|\s+|[^\s]+/g,
    ) ?? [];
  for (const token of tokens) {
    if (!inString && token.startsWith("--")) continue;
    if (!inString && token.startsWith("/*")) continue;
    if (inString) {
      line += token;
      if (token === inString) inString = null;
      continue;
    }
    if (
      token.startsWith("'") ||
      token.startsWith('"') ||
      token.startsWith("`")
    ) {
      line += token;
      if (token.length === 1 || token.at(-1) !== token[0]) inString = token[0]!;
      continue;
    }
    if (/\s+/.test(token)) {
      line += " ";
      continue;
    }
    const upper = token.toUpperCase();
    if (upper === "(") {
      depth += 1;
      line += token;
      continue;
    }
    if (upper === ")") {
      depth = Math.max(0, depth - 1);
      line += token;
      continue;
    }
    if (SQL_KEYWORDS.has(token.toLowerCase())) {
      const isContinuation = [
        "and",
        "or",
        "on",
        "by",
        "all",
        "outer",
        "join",
        "then",
        "else",
        "end",
        "asc",
        "desc",
      ].includes(token.toLowerCase());
      if (!isContinuation) flush();
      line += `${upper} `;
    } else {
      line += `${token} `;
    }
  }
  flush();
  output = output
    .replace(keywordPattern, (match) => match.toUpperCase())
    .trim();
  return ok(output, "sql", {
    statements: (output.match(/;/g) ?? []).length + (output.trim() ? 1 : 0),
  });
}

export function pythonFormat(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "Python");
  const lines = source
    .replaceAll("\r\n", "\n")
    .split("\n")
    .map((line) => {
      const withoutTrailing = line.replace(/[ \t]+$/, "");
      const expanded = withoutTrailing.replace(/^\t+/, (tabs) =>
        "    ".repeat(tabs.length),
      );
      return expanded;
    });
  const output = `${lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trimEnd()}\n`;
  return ok(
    output,
    "python",
    {},
    {
      assumptions: [
        "This is a conservative whitespace normalizer, not a full Python parser. It does not re-indent or validate syntax.",
      ],
    },
  );
}

/* Conservative token-aware JavaScript minifier. */
export function jsMinify(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "JavaScript");
  let output = "";
  let index = 0;
  const isIdent = (character: string) => /[A-Za-z0-9_$]/.test(character);
  while (index < source.length) {
    const character = source[index]!;
    if (character === '"' || character === "'" || character === "`") {
      const quote = character;
      output += quote;
      index += 1;
      while (index < source.length) {
        const next = source[index]!;
        output += next;
        index += 1;
        if (next === "\\") {
          output += source[index] ?? "";
          index += 1;
          continue;
        }
        if (next === quote) break;
      }
      continue;
    }
    if (character === "/" && source[index + 1] === "/") {
      while (index < source.length && source[index] !== "\n") index += 1;
      continue;
    }
    if (character === "/" && source[index + 1] === "*") {
      index += 2;
      while (
        index < source.length &&
        !(source[index] === "*" && source[index + 1] === "/")
      )
        index += 1;
      index += 2;
      continue;
    }
    if (/\s/.test(character)) {
      while (index < source.length && /\s/.test(source[index]!)) index += 1;
      const previous = output.at(-1) ?? "";
      const next = source[index] ?? "";
      if (isIdent(previous) && isIdent(next)) output += " ";
      continue;
    }
    output += character;
    index += 1;
  }
  return ok(
    output.trim(),
    "javascript",
    {
      originalBytes: new TextEncoder().encode(source).length,
      minifiedBytes: new TextEncoder().encode(output.trim()).length,
    },
    {
      warnings: [
        "This is a conservative whitespace/comment minifier, not a renaming or tree-shaking bundler.",
      ],
    },
  );
}

export function cssMinify(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "CSS");
  let output = "";
  let index = 0;
  while (index < source.length) {
    const character = source[index]!;
    if (character === "/" && source[index + 1] === "*") {
      index += 2;
      while (
        index < source.length &&
        !(source[index] === "*" && source[index + 1] === "/")
      )
        index += 1;
      index += 2;
      continue;
    }
    if (character === '"' || character === "'") {
      const quote = character;
      output += quote;
      index += 1;
      while (index < source.length) {
        const next = source[index]!;
        output += next;
        index += 1;
        if (next === "\\") {
          output += source[index] ?? "";
          index += 1;
          continue;
        }
        if (next === quote) break;
      }
      continue;
    }
    if (/\s/.test(character)) {
      while (index < source.length && /\s/.test(source[index]!)) index += 1;
      const previous = output.at(-1) ?? "";
      const next = source[index] ?? "";
      if (!/[{}:;,>~+]/.test(previous) && !/[{}:;,>~+]/.test(next))
        output += " ";
      continue;
    }
    if ("{}:;,>".includes(character)) {
      output = output.trimEnd() + character;
      index += 1;
      while (index < source.length && /\s/.test(source[index]!)) index += 1;
      continue;
    }
    output += character;
    index += 1;
  }
  return ok(output.trim(), "css", {
    originalBytes: new TextEncoder().encode(source).length,
    minifiedBytes: new TextEncoder().encode(output.trim()).length,
  });
}

export function htmlMinify(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "HTML");
  const protectedBlocks: string[] = [];
  let output = source.replace(
    /<(pre|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,
    (block) => {
      protectedBlocks.push(block);
      return `\u0000${protectedBlocks.length - 1}\u0000`;
    },
  );
  output = output
    .replace(/<!--(?!\[if)[\s\S]*?-->/g, "")
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .trim();
  output = output.replace(
    /\u0000(\d+)\u0000/g,
    (_, index: string) => protectedBlocks[Number(index)]!,
  );
  return ok(output, "html", {
    originalBytes: new TextEncoder().encode(source).length,
    minifiedBytes: new TextEncoder().encode(output).length,
  });
}

function highlightJson(source: string): string {
  return escapeHtml(source).replace(
    /(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)/gi,
    (
      match,
      stringToken: string | undefined,
      colon: string | undefined,
      literal: string | undefined,
      number: string | undefined,
    ) => {
      if (stringToken)
        return `<span class="tok-${colon ? "key" : "string"}">${stringToken}</span>${colon ?? ""}`;
      if (literal) return `<span class="tok-literal">${match}</span>`;
      if (number) return `<span class="tok-number">${number}</span>`;
      return match;
    },
  );
}

function highlightGeneric(source: string): string {
  const escaped = escapeHtml(source);
  return escaped
    .replace(
      /(&quot;(?:[^&]|&(?!quot;))*?&quot;|'(?:\\.|[^'\\])*')|\b(const|let|var|function|return|if|else|for|while|class|new|await|async|import|export|from|type|interface|public|private|def|SELECT|FROM|WHERE|JOIN|INSERT|UPDATE|DELETE)\b|(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|\b(\d+(?:\.\d+)?)\b/g,
      (
        match,
        stringToken: string | undefined,
        keyword: string | undefined,
        comment: string | undefined,
        number: string | undefined,
      ) => {
        if (stringToken)
          return `<span class="tok-string">${stringToken}</span>`;
        if (keyword) return `<span class="tok-keyword">${keyword}</span>`;
        if (comment) return `<span class="tok-comment">${comment}</span>`;
        if (number) return `<span class="tok-number">${number}</span>`;
        return match;
      },
    )
    .replace(/\n/g, "<br />");
}

export function syntaxHighlight(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "Source");
  const language = optionalString(input, "language", "auto");
  const detected =
    language !== "auto"
      ? language
      : /^\s*[\[{]/.test(source)
        ? "json"
        : /^\s*</.test(source)
          ? "html"
          : /^\s*(select|insert|update|delete|create)\b/i.test(source)
            ? "sql"
            : "javascript";
  const html =
    detected === "json" ? highlightJson(source) : highlightGeneric(source);
  return ok(
    html,
    "html",
    { language: detected },
    {
      preview: { kind: "html", value: html },
      warnings: [
        "The highlighted HTML is generated from escaped input with a fixed token allowlist.",
      ],
    },
  );
}
